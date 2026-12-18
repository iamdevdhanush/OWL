from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    owl_env: str = "development"
    owl_secret_key: str = "owl-dev-secret-key-change-in-production-32chars"
    owl_encryption_key: str = ""
    owl_database_url: str = "sqlite+aiosqlite:///./owl.db"

    owl_api_url: str = "http://localhost:8000"
    owl_web_url: str = "http://localhost:3000"

    openai_api_key: str = ""
    anthropic_api_key: str = ""
    ollama_base_URL: str = "http://localhost:11434"
    owl_default_model: str = "openai:gpt-4o-mini"

    github_token: str = ""
    fi_api_key: str = ""
    fi_base_url: str = ""

    sonar_host_url: str = "http://localhost:9000"
    sonar_token: str = ""

    owl_runner_name: str = "local-runner-1"
    owl_runner_token: str = "dev-runner-token"
    owl_sandbox_mode: str = "subprocess"
    owl_workspaces_dir: str = str(Path.cwd() / ".owl_workspaces")

    # Execution budget defaults
    default_max_duration_seconds: int = 21600  # 6 hours
    default_max_retries: int = 3
    default_max_iterations: int = 25
    default_max_file_modifications: int = 50
    max_concurrent_workflows: int = 4


@lru_cache
def get_settings() -> Settings:
    return Settings()

