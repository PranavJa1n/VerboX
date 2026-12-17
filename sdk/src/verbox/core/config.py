import ast
import os
from pathlib import Path
from types import ModuleType
from dotenv import find_dotenv, load_dotenv

# Resolve project settings relative to the process, including installed wheels.
_env_path = find_dotenv(usecwd=True)
if _env_path:
    load_dotenv(dotenv_path=_env_path, override=False)


def _find_user_config() -> Path | None:
    cwd = Path.cwd().resolve()
    for base in (cwd, *cwd.parents):
        candidate = base / ".verbox" / "config.py"
        if candidate.is_file():
            return candidate
    return None


def _load_module(path: Path) -> ModuleType | None:
    # Configuration is data. Never execute a file discovered in a parent directory.
    mod = ModuleType("verbox_user_config")
    for statement in ast.parse(path.read_text(encoding="utf-8")).body:
        if isinstance(statement, ast.Assign) and len(statement.targets) == 1:
            target = statement.targets[0]
            if isinstance(target, ast.Name) and target.id in {
                "POLICY_FILES",
                "RULES_PATH",
                "PROJECT_NAME",
                "TIMEOUT_SECONDS",
            }:
                setattr(mod, target.id, ast.literal_eval(statement.value))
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
        os.getenv("VERBOX_TIMEOUT_SECONDS") or getattr(_user_config_mod, "TIMEOUT_SECONDS", 5.0)
    )


config = SDKConfig()
