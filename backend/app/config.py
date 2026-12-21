from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Values from the environment or the `.env` file."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    mongodb_url: str
    db_name: str = "fixpoint"
    secret_key: str = Field(min_length=32)

    cors_origins: str = "http://localhost:5173"  # comma separated
    frontend_url: str = "http://localhost:5173"
    admin_url: str = ""  # the admin panel's own address, if it has one (e.g. a subdomain)

    admin_login_hours: int = 12
    # Your own computer only: open the admin panel without a password
    admin_auto_login: bool = False
    # Files are saved on this server. MongoDB only keeps their links.
    upload_dir: str = "uploads"
    backend_url: str = "http://localhost:8000"  # where the website reaches this API
    # The built website (for the blog pages' tags and the sitemap). Empty: found automatically.
    frontend_dir: str = ""

    # Optional: the backend creates this admin when it starts, if it doesn't exist yet.
    admin_email: str = ""
    admin_password: str = ""

    # Optional: email the admin about new orders (see README)
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    mail_from: str = ""

    show_docs: bool = True
    postcode_lookup: bool = True

    @property
    def origins(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
