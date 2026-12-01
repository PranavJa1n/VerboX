import os
import sys
from pathlib import Path
from dotenv import load_dotenv

# Load backend .env where Redis credentials live
# backend_env = Path(__file__).resolve().parents[1] / "backend" / ".env"
load_dotenv()

host = os.getenv("REDIS_HOST", "localhost")
port = int(os.getenv("REDIS_PORT", 6379))
username = os.getenv("REDIS_USERNAME", "default")
password = os.getenv("REDIS_PASSWORD")

print(f"Connecting to Redis at {host}:{port} (user: {username})...")

try:
    import redis

    client = redis.Redis(
        host=host,
        port=port,
        username=username,
        password=password,
        decode_responses=True,
        socket_connect_timeout=5,
        socket_timeout=5,
    )

    # 1. Test ping
    pong = client.ping()
    print(f"✅ Redis Ping successful: {pong}")

    # 2. Test write & read
    test_key = "verbox:test:ping"
    client.set(test_key, "working_properly", ex=30)
    val = client.get(test_key)
    print(f"✅ Set/Get verified (key='{test_key}', value='{val}')")

    # 3. Check stats counter
    counter = client.get("verbox:stats:duplicates_prevented")
    print(f"📊 Current duplicates_prevented counter: {counter or 0}")

    print("\n🎉 Redis is 100% REACHABLE and working properly!")

except Exception as e:
    print(f"\n❌ Redis Connection FAILED: {type(e).__name__}: {e}")
    sys.exit(1)
