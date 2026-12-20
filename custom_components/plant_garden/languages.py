"""The languages Autogarden ships: one registry for UI, backend and AI.

English is the source language of every catalog. German keeps its own prompt
templates; every other language uses the English prompt template plus an
explicit language instruction (see ``localized_system``), so adding a
language never means translating prompts. Chinese is catalogued in both
scripts (``zh-Hans`` / ``zh-Hant``); every other regional code resolves to its
base language (``pt-BR`` -> ``pt``, ``es-419`` -> ``es``, ``en-GB`` -> ``en``).
"""

from __future__ import annotations

# AI languages: one entry per language, Chinese counted once.
SUPPORTED_LANGUAGES: tuple[str, ...] = (
    "de", "en", "fr", "es", "pt", "it", "nl", "pl", "cs", "sk", "sl", "hr",
    "hu", "ro", "bg", "el", "da", "sv", "fi", "nb", "uk", "ru",
    "zh", "ja", "ko", "hi", "bn", "vi", "th", "id", "ms", "ar", "tr",
)

# UI catalogs: Chinese split into its two scripts.
CATALOG_LANGUAGES: tuple[str, ...] = (
    "de", "en", "fr", "es", "pt", "it", "nl", "pl", "cs", "sk", "sl", "hr",
    "hu", "ro", "bg", "el", "da", "sv", "fi", "nb", "uk", "ru",
    "zh-Hans", "zh-Hant", "ja", "ko", "hi", "bn", "vi", "th", "id", "ms",
    "ar", "tr",
)

LANGUAGE_NAMES: dict[str, str] = {
    "de": "German",
    "en": "English",
    "fr": "French",
    "es": "Spanish",
    "pt": "Portuguese",
    "it": "Italian",
    "nl": "Dutch",
    "pl": "Polish",
    "cs": "Czech",
    "sk": "Slovak",
    "sl": "Slovenian",
    "hr": "Croatian",
    "hu": "Hungarian",
    "ro": "Romanian",
    "bg": "Bulgarian",
    "el": "Greek",
    "da": "Danish",
    "sv": "Swedish",
    "fi": "Finnish",
    "nb": "Norwegian",
    "uk": "Ukrainian",
    "ru": "Russian",
    "zh": "Chinese",
    "zh-Hans": "Chinese (Simplified)",
    "zh-Hant": "Chinese (Traditional)",
    "ja": "Japanese",
    "ko": "Korean",
    "hi": "Hindi",
    "bn": "Bengali",
    "vi": "Vietnamese",
    "th": "Thai",
    "id": "Indonesian",
    "ms": "Malay",
    "ar": "Arabic",
    "tr": "Turkish",
}

NATIVE_NAMES: dict[str, str] = {
    "de": "Deutsch",
    "en": "English",
    "fr": "Français",
    "es": "Español",
    "pt": "Português",
    "it": "Italiano",
    "nl": "Nederlands",
    "pl": "Polski",
    "cs": "Čeština",
    "sk": "Slovenčina",
    "sl": "Slovenščina",
    "hr": "Hrvatski",
    "hu": "Magyar",
    "ro": "Română",
    "bg": "Български",
    "el": "Ελληνικά",
    "da": "Dansk",
    "sv": "Svenska",
    "fi": "Suomi",
    "nb": "Norsk",
    "uk": "Українська",
    "ru": "Русский",
    "zh": "中文",
    "zh-Hans": "简体中文",
    "zh-Hant": "繁體中文",
    "ja": "日本語",
    "ko": "한국어",
    "hi": "हिन्दी",
    "bn": "বাংলা",
    "vi": "Tiếng Việt",
    "th": "ภาษาไทย",
    "id": "Indonesia",
    "ms": "Bahasa Melayu",
    "ar": "العربية",
    "tr": "Türkçe",
}


def _base(value: str) -> str:
    return value.strip().lower().replace("_", "-").split("-", 1)[0]


def resolve_ai_language(value: str | None) -> str:
    """Normalise any HA language code to a supported AI language (base code)."""
    if not value:
        return "en"
    lowered = value.strip().lower().replace("_", "-")
    if lowered.startswith("zh-"):
        return "zh"
    base = lowered.split("-", 1)[0]
    if base == "nn":  # Nynorsk uses the Bokmal catalog
        return "nb"
    return base if base in SUPPORTED_LANGUAGES else "en"


def resolve_catalog(value: str | None) -> str:
    """Normalise any HA language code to a shipped UI catalog (scripts kept)."""
    if not value:
        return "en"
    lowered = value.strip().lower().replace("_", "-")
    if lowered.startswith("zh-hant") or lowered in ("zh-tw", "zh-hk", "zh-mo"):
        return "zh-Hant"
    if lowered.startswith("zh-hans") or lowered == "zh":
        return "zh-Hans"
    base = lowered.split("-", 1)[0]
    if base == "nn":
        return "nb"
    return base if base in CATALOG_LANGUAGES else "en"


def template_language(language: str | None) -> str:
    """Which prompt template to use: German keeps its own, all else is English."""
    return "de" if resolve_ai_language(language) == "de" else "en"


def resolve_request_language(value: str | None, fallback: str | None) -> str:
    """The language a user-facing call asks for, else the system language.

    Interactive calls carry the panel's UI language (the per-user HA language);
    background jobs have no user context and pass nothing, so the system
    language decides there.
    """
    return resolve_ai_language(value or fallback)


def language_instruction(language: str | None) -> str:
    """Explicit output-language instruction for languages without own prompts."""
    code = resolve_ai_language(language)
    return (
        f"Required response language: {LANGUAGE_NAMES[code]} ({code}). "
        "Write all generated natural-language content in this language, even if "
        "the search term, region, existing catalog or examples use another language. "
        "Preserve Latin botanical names, machine codes and existing catalog names."
    )


def localized_system(templates: dict[str, str], language: str | None) -> str:
    """Pick the de/en template and, for other languages, add the instruction."""
    system = templates[template_language(language)]
    if resolve_ai_language(language) in ("de", "en"):
        return system
    return system + "\n\n" + language_instruction(language)
