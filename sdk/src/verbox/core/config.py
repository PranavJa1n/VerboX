import importlib.util
import os
from pathlib import Path
from types import ModuleType
from dotenv import load_dotenv

_parents = Path(__file__).resolve().parents
_monorepo_env = (_parents[4] if len(_parents) > 4 else _parents[-1]) / ".env"

if _monorepo_env.exists():
    load_dotenv(dotenv_path=_monorepo_env, override=True)
else:
    load_dotenv()


def _find_user_config() -> Path | None:
    cwd = Path.cwd().resolve()
    for base in (cwd, *cwd.parents):
        candidate = base / ".verbox" / "config.py"
        if candidate.is_file():
            return candidate
    return None


def _load_module(path: Path) -> ModuleType | None:
    spec = importlib.util.spec_from_file_location("verbox_user_config", path)
    if spec is None or spec.loader is None:
        return None
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _resolve_policy_files(config_path: Path | None, mod: ModuleType | None) -> list[Path]:
    if config_path is None or mod is None:
        return []
    raw = getattr(mod, "POLICY_FILES", None)
    if raw is None:
        single = getattr(mod, "RULES_PATH", None)
        raw = [single] if single else []
    if isinstance(raw, (str, Path)):
        raw = [raw]

    verbox_dir = config_path.parent
    project_root = verbox_dir.parent
    resolved: list[Path] = []
    for item in raw:
        p = Path(item)
        if p.is_absolute():
            resolved.append(p)
        elif (verbox_dir / p).exists():
            resolved.append((verbox_dir / p).resolve())
        else:
            resolved.append((project_root / p).resolve())
    return resolved


_user_config_path = _find_user_config()
_user_config_mod = _load_module(_user_config_path) if _user_config_path else None


class SDKConfig:
    config_file: Path | None = _user_config_path
    policy_files: list[Path] = _resolve_policy_files(_user_config_path, _user_config_mod)
    backend_base_url: str = (
        os.getenv("VERBOX_BACKEND_URL")
        or getattr(_user_config_mod, "BACKEND_URL", None)
        or "https://verbox-backend.blackpond-d6fc90cf.eastus.azurecontainerapps.io/api/v1"
    ).rstrip("/")
    api_key: str = os.getenv("VERBOX_KEY") or os.getenv("VERBOX_API_KEY", "")
    project_name: str = (
        os.getenv("PROJECT_NAME")
        or os.getenv("VERBOX_PROJECT")
        or getattr(_user_config_mod, "PROJECT_NAME", None)
        or "default"
    ).strip() or "default"
    timeout_seconds: float = float(
        os.getenv("VERBOX_TIMEOUT_SECONDS")
        or getattr(_user_config_mod, "TIMEOUT_SECONDS", 5.0)
    )
    fail_mode: bool = (
        os.getenv("VERBOX_FAIL_OPEN")
        or str(getattr(_user_config_mod, "FAIL_OPEN", "true"))
    ).lower() == "true"


config = SDKConfig()
