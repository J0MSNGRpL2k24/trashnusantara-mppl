from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "TrashNusantara Management API"
    DATABASE_URL: str = "sqlite:///./trashnusantara.db"
    JWT_SECRET_KEY: str = "trashnusantara-dev-secret-key-2026"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 1440
    # Valid 32-byte URL-safe base64 Fernet key untuk dev lokal
    PRICE_ENCRYPTION_KEY: str = "7KkOaWRE-NDbTsvGjRA7NlqSAMP0u5rQ2IS1PmFfi0w="

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
