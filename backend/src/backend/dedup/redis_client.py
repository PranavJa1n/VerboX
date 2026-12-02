from backend.dedup.connect_redis import ConnectRedis

class RedisClient:
    def __init__(self):
        self.conn = ConnectRedis.get_client()
        
    def setnx(self, key, value, timeout=60):
        # Uses SET with NX and EX to set atomically and avoid deadlocks if the claiming agent crashes
        return self.conn.set(key, value, nx=True, ex=timeout)
        
    def set(self, key, data):
        self.conn.set(key, data)
        
    def get(self, key):
        return self.conn.get(key)
        
    def increment_duplicate_counter(self, username: str = "default", project: str = "default"):
        # Atomically increments the dashboard counter without locking
        # Key format: {username}:{project}:verbox:stats:duplicates_prevented
        return self.conn.incr(f"{username}:{project}:verbox:stats:duplicates_prevented")

    def get_duplicate_counter(self, username: str = "default", project: str | None = None) -> int:
        if project and project.strip().lower() != "all":
            val = self.conn.get(f"{username}:{project.strip().lower()}:verbox:stats:duplicates_prevented")
            return int(val or 0)
        total = int(self.conn.get(f"{username}:verbox:stats:duplicates_prevented") or 0)
        for key in self.conn.scan_iter(match=f"{username}:*:verbox:stats:duplicates_prevented"):
            total += int(self.conn.get(key) or 0)
        return total