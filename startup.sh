#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

COMPOSE_FILE="$ROOT_DIR/pixos/tests/floci_docker/docker-compose.yaml"
PYTHON_BIN="$ROOT_DIR/.venv/bin/python"
DB_FILE="$ROOT_DIR/pixos/src/pixos/data/pixos_system.db"

if [ ! -x "$PYTHON_BIN" ]; then
  echo "Error: $PYTHON_BIN not found. Create the root .venv first."
  exit 1
fi

cleanup_state() {
  echo ""
  echo "[startup.sh] Cleaning up Floci Docker, local SQLite DB, and logs..."
  docker compose -f "$COMPOSE_FILE" down -v --remove-orphans >/dev/null 2>&1 || true
  docker rm -f floci_docker-floci-1 >/dev/null 2>&1 || true
  rm -f "$DB_FILE" "${DB_FILE}-wal" "${DB_FILE}-shm" "$ROOT_DIR/logs.txt"
}

on_exit() {
  trap - EXIT INT TERM
  cleanup_state
  echo "[startup.sh] Cleanup complete. Exiting."
}

trap on_exit EXIT INT TERM

reset_and_seed_env() {
  echo "[startup.sh] Initializing SQLite DB, seeding FinOps budgets, and provisioning Floci..."
  "$PYTHON_BIN" -m pixos.data.pixos_system >/dev/null
  "$PYTHON_BIN" -m pixos.bootstrap.finance_seed >/dev/null
  "$PYTHON_BIN" -m pixos.bootstrap.provision_cloud
}

echo "[startup.sh] Resetting previous state..."
cleanup_state

echo "[startup.sh] Starting Floci container on http://localhost:4566..."
docker compose -f "$COMPOSE_FILE" up -d

echo "[startup.sh] Waiting for Floci to become ready..."
for i in $(seq 1 30); do
  if curl -sS -o /dev/null http://localhost:4566/ 2>/dev/null; then
    echo "[startup.sh] Floci is ready."
    break
  fi
  if [ "$i" -eq 30 ]; then
    echo "[startup.sh] Error: Floci did not respond on port 4566 in time."
    exit 1
  fi
  sleep 1
done

echo "[startup.sh] Warming up Azure verboX backend..."
curl -sS --max-time 30 https://verbox-backend.blackpond-d6fc90cf.eastus.azurecontainerapps.io/health || true
echo ""

echo "[startup.sh] Syncing Pixos policy rules from pixos/.verbox/config.py..."
(cd "$ROOT_DIR/pixos" && "$ROOT_DIR/.venv/bin/verbox" push) || true

RUN_COUNT=0
while true; do
  RUN_COUNT=$((RUN_COUNT + 1))
  echo "=========================================="
  echo "[startup.sh] Starting Pixos Run #$RUN_COUNT (Press Ctrl+C to stop & clean up)"
  echo "=========================================="

  # Reset Floci cloud state & DB per run so ASG capacity and metrics start fresh
  docker compose -f "$COMPOSE_FILE" restart >/dev/null 2>&1 || true
  for i in $(seq 1 20); do
    if curl -sS -o /dev/null http://localhost:4566/ 2>/dev/null; then
      break
    fi
    sleep 1
  done
  reset_and_seed_env

  "$PYTHON_BIN" -m pixos.agents.orchestrator

  echo "[startup.sh] Run #$RUN_COUNT finished. Sleeping 5s before next showcase run..."
  sleep 5
done
