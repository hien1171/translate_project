from __future__ import annotations

import json
from functools import lru_cache
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from .config import get_settings

TRANSLATION_PAIRS: dict[tuple[str, str], dict[str, str]] = {
    (
        "vi",
        "en",
    ): {
        "xin chào": "hello",
        "chào": "hello",
        "tạm biệt": "goodbye",
        "cảm ơn": "thank you",
        "bạn khỏe không": "how are you",
        "tôi khỏe": "i am fine",
        "vâng": "yes",
        "không": "no",
        "hẹn gặp lại": "see you again",
    },
    (
        "en",
        "vi",
    ): {
        "hello": "xin chào",
        "hi": "chào",
        "goodbye": "tạm biệt",
        "thank you": "cảm ơn",
        "how are you": "bạn khỏe không",
        "i am fine": "tôi khỏe",
        "yes": "vâng",
        "no": "không",
        "see you again": "hẹn gặp lại",
    },
}

WORD_FALLBACKS: dict[tuple[str, str], dict[str, str]] = {
    (
        "vi",
        "en",
    ): {
        "xin": "hello",
        "chào": "hello",
        "cảm": "thank",
        "ơn": "you",
        "tôi": "i",
        "bạn": "you",
        "khỏe": "fine",
        "không": "not",
    },
    (
        "en",
        "vi",
    ): {
        "hello": "xin chào",
        "hi": "chào",
        "thank": "cảm ơn",
        "you": "bạn",
        "i": "tôi",
        "fine": "khỏe",
        "not": "không",
    },
}


def _apply_phrase_map(text: str, phrase_map: dict[str, str]) -> str:
    lowered = text.lower().strip()
    if lowered in phrase_map:
        return phrase_map[lowered]
    return text


def _apply_word_fallback(text: str, word_map: dict[str, str]) -> str:
    words = text.split()
    translated_words: list[str] = []
    for word in words:
        normalized = word.strip(".,!?;:").lower()
        translated_words.append(word_map.get(normalized, word))
    translated = " ".join(translated_words)
    return translated[:1].upper() + translated[1:] if translated else translated


def _translate_via_libretranslate(text: str, source_lang: str, target_lang: str) -> str | None:
    settings = get_settings()
    payload = {
        "q": text,
        "source": source_lang,
        "target": target_lang,
        "format": "text",
    }
    if settings.translator_api_key.strip():
        payload["api_key"] = settings.translator_api_key.strip()

    request = Request(
        settings.translator_api_url,
        data=urlencode(payload).encode("utf-8"),
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST",
    )

    try:
        with urlopen(request, timeout=settings.translator_timeout_seconds) as response:
            raw_body = response.read().decode("utf-8")
            data: dict[str, Any] = json.loads(raw_body)
            translated_text = data.get("translatedText")
            if isinstance(translated_text, str) and translated_text.strip():
                return translated_text
    except (HTTPError, URLError, TimeoutError, ValueError, json.JSONDecodeError):
        return None

    return None


@lru_cache(maxsize=1)
def _should_try_api() -> bool:
    settings = get_settings()
    return bool(settings.translator_api_url.strip())


def translate_text(text: str, source_lang: str, target_lang: str) -> str:
    if not text.strip() or source_lang == target_lang:
        return text

    if _should_try_api():
        translated_text = _translate_via_libretranslate(text, source_lang, target_lang)
        if translated_text:
            return translated_text

    phrase_map = TRANSLATION_PAIRS.get((source_lang, target_lang), {})
    word_map = WORD_FALLBACKS.get((source_lang, target_lang), {})

    phrase_translated = _apply_phrase_map(text, phrase_map)
    if phrase_translated != text:
        return phrase_translated

    if word_map:
        return _apply_word_fallback(text, word_map)

    return text
