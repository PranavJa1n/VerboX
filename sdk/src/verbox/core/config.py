import os
from pathlib import Path
from dotenv import load_dotenv

_parents = Path(__file__).resolve().parents
_monorepo_env = (_parents[4] if len(_parents) > 4 else _parents[-1]) / ".env"

if _monorepo_env.exists():
    load_dotenv(dotenv_path=_monorepo_env, override=True)
else:
    load_dotenv()


class SDKConfig:
    backend_base_url: str = os.getenv("VERBOX_BACKEND_URL", "http://localhost:8000/api/v1").rstrip("/")
    api_key: str = os.getenv("VERBOX_KEY") or os.getenv("VERBOX_API_KEY", "")
    timeout_seconds: float = float(os.getenv("VERBOX_TIMEOUT_SECONDS", "5.0"))
    fail_mode: bool = os.getenv("VERBOX_FAIL_OPEN", "true").lower() == "true"


config = SDKConfig()
