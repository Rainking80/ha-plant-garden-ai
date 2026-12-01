# Contributing to Autogarden

Bug reports, ideas, translations and pull requests are welcome – in English or
German.

## Reporting a problem

Open an [issue](https://github.com/Rainking80/ha-plant-garden-ai/issues/new/choose)
and attach the diagnostics (integration menu → *Download diagnostics*). They
contain no keys, coordinates or entity ids.

## Development setup

Home Assistant does not run natively on Windows; use Linux, WSL2 or the
devcontainer.

```bash
bash scripts/setup              # Python venv (outside the repo) + npm packages
bash scripts/develop            # local Home Assistant on http://localhost:8123
uv run python scripts/demo.py   # onboard it and fill a demo garden
bash scripts/test               # backend tests with coverage
bash scripts/lint               # ruff, mypy, eslint, prettier, tsc (--fix to apply fixes)
cd frontend && npm run dev      # rebuild the panel on every change
```

How the parts fit together: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Why
things are the way they are: [docs/DECISIONS.md](docs/DECISIONS.md).

## Pull requests

- For anything larger than a fix, open an issue first so we can agree on the
  direction.
- `bash scripts/test` and `bash scripts/lint` must pass.
- After a frontend change run `npm run build` in `frontend/` and commit the
  bundle in `custom_components/plant_garden/frontend/` – CI checks that it
  matches the sources.
- New texts go into both `en` and `de` (`frontend/src/i18n/` and
  `custom_components/plant_garden/translations/`).
- Autogarden never switches anything and sends nothing anywhere without the user
  asking for it. Please keep it that way.
- No vendor SDKs for AI or weather providers – plain HTTP through Home
  Assistant's aiohttp session – and no blocking I/O in the event loop.

## Translations

The interface exists in English and German. For another language, copy
`frontend/src/i18n/en.ts` and
`custom_components/plant_garden/translations/en.json`, translate them, add the
new dictionary to `DICTIONARIES` in `frontend/src/i18n/index.ts` and open a pull
request.
