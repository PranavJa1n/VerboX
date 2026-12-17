"""Run manually with the backend virtual environment to check the configured cache."""

from backend.dedup.connect_redis import ConnectRedis


def main():
    with ConnectRedis.get_client() as client:
        if not client.ping():
            raise SystemExit("Redis did not return a valid response.")
        print("Redis ping successful.")


if __name__ == "__main__":
    main()
