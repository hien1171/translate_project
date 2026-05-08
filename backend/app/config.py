from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "translation-chat-mvp"
    mongodb_uri: str = "mongodb://localhost:27017"
    mongodb_db: str = "translation_chat_mvp"
    cors_origins: str = "*"
    translator_api_url: str = "https://libretranslate.com/translate"
    translator_api_key: str = ""
    translator_timeout_seconds: float = 8.0

    @property
    def cors_origin_list(self) -> list[str]:
        if self.cors_origins.strip() == "*":
            return ["*"]
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
