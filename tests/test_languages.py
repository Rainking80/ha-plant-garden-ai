"""Language registry, catalog parity and backend-text fallbacks."""

import json
from pathlib import Path

import pytest

from custom_components.plant_garden.ai.prompts import research as research_prompts
from custom_components.plant_garden.languages import (
    CATALOG_LANGUAGES,
    LANGUAGE_NAMES,
    SUPPORTED_LANGUAGES,
    language_instruction,
    localized_system,
    resolve_ai_language,
    resolve_catalog,
    resolve_request_language,
    template_language,
)
from custom_components.plant_garden.localized_text import (
    alert_message,
    alert_title,
    plant_task_title,
    planned_tag,
)


def test_resolve_ai_language():
    assert resolve_ai_language("de") == "de"
    assert resolve_ai_language("de-CH") == "de"
    assert resolve_ai_language("pt-BR") == "pt"
    assert resolve_ai_language("es-419") == "es"
    assert resolve_ai_language("zh-Hans") == "zh"
    assert resolve_ai_language("zh-Hant") == "zh"
    assert resolve_ai_language("nn") == "nb"
    assert resolve_ai_language("xx") == "en"
    assert resolve_ai_language(None) == "en"
    assert resolve_ai_language("") == "en"


def test_resolve_catalog():
    assert resolve_catalog("de") == "de"
    assert resolve_catalog("pt-BR") == "pt"
    assert resolve_catalog("zh-Hans") == "zh-Hans"
    assert resolve_catalog("zh-Hant") == "zh-Hant"
    assert resolve_catalog("zh-TW") == "zh-Hant"
    assert resolve_catalog("zh") == "zh-Hans"
    assert resolve_catalog("en-GB") == "en"
    assert resolve_catalog("xx") == "en"


def test_template_language_and_instruction():
    assert template_language("de") == "de"
    assert template_language("ru") == "en"
    assert "Russian (ru)" in language_instruction("ru")
    assert "German" in language_instruction("de")
    templates = {"de": "Antworte auf Deutsch.", "en": "Answer in English."}
    assert localized_system(templates, "de") == "Antworte auf Deutsch."
    assert localized_system(templates, "en") == "Answer in English."
    other = localized_system(templates, "ru")
    assert other.startswith("Answer in English.")
    assert "Russian (ru)" in other


def test_resolve_request_language_prefers_the_caller():
    assert resolve_request_language("ru", "de") == "ru"
    assert resolve_request_language("pt-BR", "de") == "pt"
    assert resolve_request_language(None, "de") == "de"
    assert resolve_request_language(None, None) == "en"


@pytest.mark.parametrize("code", SUPPORTED_LANGUAGES)
def test_research_prompts_work_in_every_language(code):
    # Regression: TIDY_EXTRA / LABELS only know de and en; every other
    # language must fall back to the English template, not raise KeyError.
    plant = {"name": "Rose", "scientific_name": "Rosa", "category": "shrub"}
    assert research_prompts.tidy_system(code, web=True)
    assert research_prompts.tidy_system(code, web=False)
    assert research_prompts.research_text(code, plant, "summer")
    assert research_prompts.tidy_text(code, plant, "summer", "notes")
    if code not in ("de", "en"):
        assert f"({code})" in research_prompts.tidy_system(code, web=True)


def test_every_language_has_a_name():
    for code in (*SUPPORTED_LANGUAGES, *CATALOG_LANGUAGES):
        assert LANGUAGE_NAMES[code], code


def test_backend_translation_key_parity():
    folder = Path(__file__).resolve().parents[1] / "custom_components/plant_garden/translations"

    def flatten(value, prefix=""):
        out = {}
        for key, item in value.items():
            path = f"{prefix}.{key}" if prefix else key
            if isinstance(item, dict):
                out.update(flatten(item, path))
            else:
                out[path] = item
        return out

    reference = flatten(json.loads((folder / "en.json").read_text(encoding="utf-8")))
    for path in sorted(folder.glob("*.json")):
        values = flatten(json.loads(path.read_text(encoding="utf-8")))
        assert set(values) == set(reference), path.name
        assert all(isinstance(v, str) and v.strip() for v in values.values()), path.name


def test_backend_texts_fall_back_to_english():
    for language in ("de", "en", "ru", "ja", "xx"):
        assert alert_title(language, "frost")
        assert alert_message(language, "frost")
        assert "{value}" in alert_message(language, "frost")
        assert "{day}" in alert_message(language, "frost")
        assert plant_task_title(language, "Rose")
        assert plant_task_title(language, "Rose", dream=True)
        assert planned_tag(language)
    assert plant_task_title("de", "Rose") == "Rose pflanzen"
    assert plant_task_title("en", "Rose") == "Plant Rose"
