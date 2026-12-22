"""Application settings loaded from environment with safe offline defaults."""

from __future__ import annotations

from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = BACKEND_DIR.parent
DEFAULT_JWT_SECRET = "stratos-local-dev-jwt-secret-change-in-prod-2026"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(ROOT_DIR / ".env"), str(BACKEND_DIR / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "StratOS ESS/DSS"
    api_v1_prefix: str = "/api/v1"
    database_url: str = "postgresql+psycopg://stratos:stratos@127.0.0.1:5432/stratos"
    test_database_url: str = ""

    jwt_secret: str = DEFAULT_JWT_SECRET
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 720
    pbkdf2_iterations: int = 120_000

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    frontend_dist_dir: str = ""
    demo_login_enabled: bool = True
    advisor_online_enabled: bool = False
    advisor_cache_ttl_seconds: int = 1800
    runtime_state_dir: str = ""

    # Optional external LLM endpoint for Decision Advisor (falls back offline automatically)
    llm_api_key: str = ""
    llm_base_url: str = ""
    llm_model: str = ""
    llm_fallback_models: str = ""
    llm_reasoning_effort: str = ""
    llm_timeout_seconds: float = 6.0

    @field_validator("jwt_secret", mode="before")
    @classmethod
    def _fallback_blank_jwt_secret(cls, value: object) -> str:
        if isinstance(value, str) and value.strip():
            return value.strip()
        return DEFAULT_JWT_SECRET

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def llm_model_chain(self) -> list[str]:
        candidates = [self.llm_model, *self.llm_fallback_models.split(",")]
        chain: list[str] = []
        seen: set[str] = set()
        for raw in candidates:
            name = raw.strip()
            if name and name not in seen:
                seen.add(name)
                chain.append(name)
        return chain


settings = Settings()
