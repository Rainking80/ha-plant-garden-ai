# Autogarden – the AI gardener for Home Assistant

[![Release](https://img.shields.io/github/v/release/Rainking80/ha-plant-garden-ai)](https://github.com/Rainking80/ha-plant-garden-ai/releases)
[![Validate](https://github.com/Rainking80/ha-plant-garden-ai/actions/workflows/validate.yml/badge.svg)](https://github.com/Rainking80/ha-plant-garden-ai/actions/workflows/validate.yml)
[![License: MIT](https://img.shields.io/github/license/Rainking80/ha-plant-garden-ai)](LICENSE)

[![Open your Home Assistant instance and open this repository in the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Rainking80&repository=ha-plant-garden-ai&category=integration)

**AI first.** Photograph your plants and the AI names them, fills in their care,
watches their health and plans what to plant where. Smart algorithms do the daily
thinking – soil water for every plant, sun and shade, watering advice, weather
warnings – and Home Assistant automates the rest. Garden care and planning
become fun.

![A tour of Autogarden: the garden plan, hours of sun for every place, the plant list, a plant's page, water and weather, and the AI costs](https://raw.githubusercontent.com/Rainking80/ha-plant-garden-ai/main/docs/images/demo.gif)

**What the AI does for you**
- **Dream garden**: upload a photo of your garden, tell the AI what you wish for
  and get a planting concept that fits your soil, sun and climate - and, if you
  like, a picture of how it could look, with a before/after slider.
- **Garden walk**: photograph one plant after the other – each photo becomes a
  plant, placed on the plan by its GPS, identified and named.
- **A plan from a picture**: the AI traces house, lawn, beds and paths from your
  sketch or site plan.
- **What fits here?**: tap a free place and get plants that suit its sun, soil,
  room and neighbours – one click plans them, with a task to plant.
- **Plant doctor**: diagnosis from photos, a weekly look at your garden camera,
  photo comparisons that open a problem when something is wrong.
- **Plant knowledge**: care, pests, toxicity and a care calendar researched for
  every plant, turned into tasks.
- **Garden assistant**: a chat on every page that knows your garden, explains the
  software, searches the web and does what you ask - "create a lavender", "what
  is to do today?" - with an undo for everything it changed.
- **Talk to the garden**: ask your voice assistant what needs water, log a
  watering, add or tick off tasks.

**Smart without AI – free and local**
- A soil water balance per plant from rain, evaporation, soil and irrigation,
  corrected by your soil moisture sensors; a week's outlook of who needs water
  when.
- Sun and shade computed from your buildings, hedges and trees, for every place
  and month.
- Irrigation tracked per plant, with a recommended run time per zone that takes
  the coming rain into account.
- Weather warnings with what to do: frost, heat, storm, fungal weather, slugs.
- A daily camera picture per plant and a time-lapse of the season.

**Made for automations**
- Sensors, binary sensors, events, actions and a to-do list for everything
  above – "irrigation recommended", "needs water", "task due", "problem
  detected" – ready for your own automations and dashboards.

You choose the AI: one already set up in Home Assistant, Claude, OpenAI, Gemini,
OpenRouter or a local model. Every AI call happens on your request or by an
option you switch on, with every token and cent on record – and everything in
"Smart without AI" works with no AI at all.

> **Status:** early development, version 0.6.1. Changes are listed in the
> [changelog](CHANGELOG.md).

Autogarden never switches anything. It reads the state of your valves and
sensors and offers recommendations as entities for your own automations.

![The garden plan: lawn, terrace, beds, buildings, a beech hedge drawn as one plant, plants with their names, sprinklers watering the lawn and drip lines along the hedge and the beds; dashed amber outlines mark plants that need water](https://raw.githubusercontent.com/Rainking80/ha-plant-garden-ai/main/docs/images/plan.png)

<sub>The demo garden in view mode, shown here without its aerial background.</sub>

## Features

**Garden plan**
- A to-scale plan of your garden in metres, anchored at its real location.
- Background: official aerial imagery of 12 German states (with the required
  attribution), any WMS service, or your own site plan or sketch, calibrated with
  two known points. It can be hidden behind plain grey, so the plan stands out.
- Areas as rectangles, circles, polygons or drawn freehand: beds, raised beds,
  lawn, hedges, terrace, paths, buildings, greenhouses, roofs, ponds, the property
  boundary. Grid snapping, undo/redo, everything saved immediately.
- Plants as round photo avatars in their crown size – or drawn as an area, so a
  whole beech hedge or the lawn is one plant, not a hundred.
- Rings at a glance: needs water, frost expected, pruning due, open problem.
  Layers for the soil water deficit, the irrigation coverage and sun and shade
  (hours of direct sun per month, from the shadows of buildings, hedges and trees).
- Markers that show live values of any Home Assistant entity (soil moisture,
  temperature, …) with a 24 h history.
- View mode for looking (nothing moves by accident), edit mode for changing;
  mouse, pen and touch.

![The sun and shade layer for June: hours of direct sun for every place, computed from the shadows of the house, the sheds, hedges and trees](https://raw.githubusercontent.com/Rainking80/ha-plant-garden-ai/main/docs/images/sun.png)

**Plants and photos**
- Name, botanical name, variety, family, category, location, light, water need,
  frost limit, soil, root depth, status, tags, notes – every field marked with
  where it came from (you, the AI with its confidence, a default).
- Age from a planting date or an estimate ("about 3 years old in May 2026").
- Height and width as measurements over time, with a growth chart.
- Photos from file or camera, a timeline per plant. Capture dates are read from
  the photo; GPS and all other metadata are removed.
- Crop and turn each photo after the upload, with a suggested frame around the
  plant; the upload is kept, so a crop can always be changed or undone.
- A camera per plant takes its picture every day; a plant's photos play as a
  time-lapse of the season.
- A care profile per plant: watering, fertilising, pruning.
- Garden walk: photograph one plant after the other; every photo becomes a
  plant, placed on the plan by the photo's GPS and - if you like - identified
  and named by the AI.
- One-time import of plant names from an existing to-do list.

**Irrigation (tracking, not switching)**
- Place sprinklers with their symbol and the area they water – drag the arc for
  angle and reach –, circular sprinklers, drip lines laid point by point as blue
  pipes, or draw any irrigation area.
- Link each to the `valve`, `switch`, `input_boolean` or `binary_sensor` that
  waters it, optionally a `timer` (remaining time on the plan) and a water meter
  (real litres instead of an estimate).
- Spray heads, rotors, drip lines, drippers per plant or by hand, with typical
  efficiencies.
- Every run becomes an event with litres per plant – also across restarts, with
  gaps filled from the recorder. Stuck valves raise a repair notice.
- Watering with a can is logged on the plant page or with an action.

![Edit mode: a sprinkler with a 165° arc over the lawn, its handles at both ends of the arc and in its middle, the plants it reaches ringed in blue, a drip line around a bed; on the right the sprinkler's reach, angle, direction, emitter and rate](https://raw.githubusercontent.com/Rainking80/ha-plant-garden-ai/main/docs/images/irrigation.png)

**Weather and water balance**
- Weather from your own sensors, [Open-Meteo](https://open-meteo.com) (worldwide)
  or [Bright Sky](https://brightsky.dev) / German Weather Service (Germany).
- Evapotranspiration after FAO-56 (Penman-Monteith or Hargreaves) where no source
  provides it.
- A soil water bucket per plant from rain, evaporation, soil, root depth, water
  need and irrigation; "needs water" per plant and "irrigation recommended" with a
  run time per zone, taking expected rain into account.
- Soil moisture sensors linked to plants replace the calculated soil water with
  the measured one; their scale between wet and dry is learned.
- A week's outlook: which plants need water on which of the next seven days,
  with the forecast rain – shown as clouds of plants above the weather chart.

**Tasks and problems**
- Tasks (water, fertilise, prune, repot, check for pests, harvest, take a photo,
  other) with due date, repetition every N days or weeks and optional season
  months. They are also Home Assistant's to-do list **Garden tasks** – tick them
  off there or on your phone.
- Problems from "Report a problem" or a photo tagged `problem`, with status and a
  log of what was done.

**AI (optional)**
- Providers: an AI you already set up in Home Assistant (AI Task), any
  OpenAI-compatible API (OpenAI, OpenRouter, Ollama, LM Studio, custom URL),
  Anthropic Claude, Google Gemini, and Pl@ntNet for species candidates.
- Identification from 1–3 photos: species, size, age, care – every suggestion is
  taken over or dismissed on its own and never replaces what you entered.
- Diagnosis of a problem: symptoms, possible causes with confidence and evidence,
  what to do and how urgent, warnings.
- Tips for a plant or the whole garden, with tasks you take over in one click; a
  chat about the garden or one plant; an optional weekly garden check.
- Plant knowledge: the assistant researches care, pests, toxicity and more for
  each plant - on the web with Claude, Gemini or OpenRouter (with sources), else
  from Wikipedia - and keeps it on the plant page. You choose how often it
  researches on its own (off by default); a plant is researched only once. Its
  care calendar becomes yearly tasks with one click.
- Weather warnings with what to do: frost, heat, storm, heavy rain, and weather
  for fungal diseases and slugs - for the plants at risk, as a notification too
  (rules, no AI).
- A plan from a picture: the AI traces house, lawn, beds and paths from an
  uploaded sketch or site plan; you choose which areas to take over.
- What fits here?: tap a free place on the plan and the AI proposes plants for
  its sun, soil, room and neighbours; one click plans a plant there, with a task.
- Photo comparison: the AI compares a new photo with an earlier one and opens a
  problem when something is wrong (by hand, or after every upload if you want).
- Hedges in Germany: pruning tasks point out the cutting ban from March to
  September (§ 39 BNatSchG).
- Talk to the garden: a tool set for Home Assistant's voice assistants - ask what
  needs water, log a watering, add or tick off tasks by voice.
- A **Tech** page for administrators: requests, tokens and costs per day, model,
  feature and plant, a request log with CSV export, editable prices, a monthly
  budget that warns and can stop.

**Moving and backups**
- All data lives in your Home Assistant configuration folder and is part of every
  Home Assistant backup.
- Export the garden as a JSON file and import it into another Home Assistant – at
  the same place on the map.

The interface is available in 34 languages (English, German, French, Spanish, Portuguese, Italian, Dutch, Polish, Czech, Slovak, Slovenian, Croatian, Hungarian, Romanian, Bulgarian, Greek, Danish, Swedish, Finnish, Norwegian, Ukrainian, Russian, Chinese (Simplified and Traditional), Japanese, Korean, Hindi, Bengali, Vietnamese, Thai, Indonesian, Malay, Arabic and Turkish). AI answers follow the language of your Home Assistant profile, using a single English prompt template with an explicit language instruction.

| Plants | A plant's page | Water & weather | AI costs |
|---|---|---|---|
| [![The plant list with photos, botanical names, age and status filters](https://raw.githubusercontent.com/Rainking80/ha-plant-garden-ai/main/docs/images/plants.png)](https://raw.githubusercontent.com/Rainking80/ha-plant-garden-ai/main/docs/images/plants.png) | [![A plant's page with its photo, details, growth and soil water](https://raw.githubusercontent.com/Rainking80/ha-plant-garden-ai/main/docs/images/plant.png)](https://raw.githubusercontent.com/Rainking80/ha-plant-garden-ai/main/docs/images/plant.png) | [![Rain and evaporation of the last two weeks with the forecast, and the soil water of every plant](https://raw.githubusercontent.com/Rainking80/ha-plant-garden-ai/main/docs/images/water.png)](https://raw.githubusercontent.com/Rainking80/ha-plant-garden-ai/main/docs/images/water.png) | [![The Tech page: AI requests, tokens and costs per day and model, with a log of every request](https://raw.githubusercontent.com/Rainking80/ha-plant-garden-ai/main/docs/images/tech.png)](https://raw.githubusercontent.com/Rainking80/ha-plant-garden-ai/main/docs/images/tech.png) |

## Requirements

- Home Assistant **2026.9.0** or newer
- For the recommended installation: the Marketplace (built into Home Assistant
  2026.11 and newer) or [HACS](https://hacs.xyz) on older versions

## Installation

### With the Marketplace or HACS (recommended)

[![Open your Home Assistant instance and open this repository in the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Rainking80&repository=ha-plant-garden-ai&category=integration)

The button opens this repository in your Home Assistant; choose **Download** and
restart Home Assistant. Or by hand:

- **Home Assistant 2026.11 and newer:** **Settings → Marketplace → Add from
  link**, enter `https://github.com/Rainking80/ha-plant-garden-ai`.
- **Older versions with HACS:** HACS → menu (⋮) → **Custom repositories**, add
  the same address with the type **Integration**.

Then search for **Autogarden**, choose **Download** and restart Home Assistant.

### Manually

1. Download this repository (or the latest release) and copy the folder
   `custom_components/plant_garden` into the `custom_components` folder of your
   Home Assistant configuration (create it if it does not exist), for example with
   the Samba share, SSH or Studio Code Server add-on.
2. Restart Home Assistant.

To update, replace the folder and restart again.

### Set up

1. **Settings → Devices & services → Add integration → Autogarden.**
2. Give your garden a name. A new sidebar entry **Autogarden** appears.

## First steps

1. **Plants** tab: add your plants (name and category are enough to start).
2. **Garden plan** tab → **Edit**:
   - check the location: the plan starts at Home Assistant's home location; if
     your garden is elsewhere (an allotment), move the plan to it,
   - choose a background (aerial imagery is suggested where available),
   - draw the beds, lawn, hedges and buildings,
   - drag the plants from the list on the right onto the plan, or draw a plant as
     an area (✎ next to it).
3. For irrigation: in the edit tool bar under **Irrigation**, place sprinklers or
   drip lines (or draw an irrigation area), then link the valve that waters them.
4. For the water balance: **Settings → Devices & services → Autogarden → Add
   weather source**.
5. Optional, for the AI: **Add AI provider** in the same place.

The [user guide](docs/USER_GUIDE.md) ([Deutsch](docs/USER_GUIDE.de.md)) explains
every part in detail.

## Configuration

Everything is set up in the user interface; there is no YAML.

**Weather sources** (Autogarden → *Add weather source*): your own sensors (rain,
ET₀, temperature, humidity, wind, solar radiation, a weather entity for the
forecast), Open-Meteo or Bright Sky. Your own sensors win; services fill the gaps.
Nothing is fetched before you add a source, and the services only receive the
garden's location rounded to about 1 km.

**AI providers** (Autogarden → *Add AI provider*):

| Provider | Key | Notes |
|---|---|---|
| Home Assistant AI Task | none | uses an AI already set up in Home Assistant; it reports no tokens, so costs show as unknown |
| Anthropic Claude | [platform.claude.com/settings/keys](https://platform.claude.com/settings/keys) | |
| OpenAI | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) | |
| Google Gemini | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) | |
| OpenRouter | [openrouter.ai/settings/keys](https://openrouter.ai/settings/keys) | reports the cost of every call itself |
| Ollama, LM Studio | none | local models; set a price of 0 on the Tech page |
| Pl@ntNet | [my.plantnet.org](https://my.plantnet.org) | species candidates; 500 free identifications a day, failed requests count too; use your own account |

Keys are checked when you add them and are only ever shown masked.

**Options** (Autogarden → *Configure*): warning limit for long irrigation runs;
which AI to use for photos and for text; monthly AI budget (notice at 80 %,
optionally stop at 100 %); a fixed US dollar to euro rate; identify new plants
after a photo upload; weekly garden check; how much garden data the AI may
receive per feature; a debug log of prompts; how long single AI calls are kept.

## Entities, actions and events

| Device | Entities |
|---|---|
| each plant | water received (L, long-term statistics), water today (mm), last watering, soil water deficit (mm), open tasks, *needs water*, *problem*; health (disabled by default) |
| each irrigation zone | run time today (min), water today (L), recommended run time (min), *irrigation recommended* |
| the garden | ET₀ today, rain today, rain tomorrow, AI costs this month, AI tokens this month, AI requests today, the to-do list **Garden tasks** |

Actions: `plant_garden.log_watering`, `plant_garden.refresh_weather`,
`plant_garden.identify_plant`, `plant_garden.ask_assistant` (returns the answer),
`plant_garden.create_task`, `plant_garden.add_photo` (file in an allowed folder or
a camera snapshot).

Events: `plant_garden_irrigation_finished`, `plant_garden_task_due`,
`plant_garden_problem_detected`, `plant_garden_weather_alert`.

Example – a notification when a garden task is due:

```yaml
triggers:
  - trigger: event
    event_type: plant_garden_task_due
actions:
  - action: notify.mobile_app_phone
    data:
      message: "Garden: {{ trigger.event.data.title }}"
```

## Privacy and costs

- Everything stays in Home Assistant: `<config>/plant_garden/` (database, photos
  in three sizes, plan backgrounds) and `.storage/plant_garden.*`.
- Nothing is sent anywhere until you add a weather source or an AI provider, and
  the AI only runs when you start it (or the weekly check and the plant research,
  if you switch them on).
- AI providers receive only what a feature needs: the photos you choose
  (re-encoded, without metadata), plant details, the month and the hemisphere,
  and for tips, diagnosis and the chat a compact summary of soil water, weather,
  irrigation, tasks and problems. Never your location, your plant notes, names of
  people, entity ids or keys. The plant research sends the plant's name and
  botany; without web search, Wikipedia receives the plant's name.
- Aerial imagery is loaded by your browser directly from the survey offices,
  which therefore see the map area you look at.
- AI costs are usually a few cents per identification or diagnosis; every call is
  logged with tokens and costs on the Tech page, and a monthly budget can stop
  further calls.

## FAQ

- **Does it work without AI?** Yes. Plan, photos, irrigation, water balance and
  tasks need no AI provider.
- **Does it work outside Germany?** Yes. Aerial imagery presets exist for German
  states; elsewhere add your country's WMS service or upload a site plan. Weather
  comes from Open-Meteo worldwide.
- **My valves have no flow meter.** Enter the precipitation rate or the flow of
  the zone; Autogarden estimates the litres from the run time.
- **How do I move my garden to another Home Assistant?** Tech tab → *Export as
  JSON*, then in the other Home Assistant Tech tab → *Import a file* (into an
  empty garden). Photos and history stay behind; they are in your backups.
- **How do I remove everything?** Remove the integration – the garden data is
  kept, so a re-install finds it. To delete it as well, stop Home Assistant and
  delete `<config>/plant_garden/` and `.storage/plant_garden.*`.
- **Where do I report a problem?** In the
  [issue tracker](https://github.com/Rainking80/ha-plant-garden-ai/issues);
  please attach the diagnostics (integration menu → *Download diagnostics*), which
  contain no keys, coordinates or entity ids.

<!-- ha-marketplace:exclude-start -->
## Development

Home Assistant does not run natively on Windows; use Linux, WSL2 or the
devcontainer.

```bash
bash scripts/setup              # Python venv (outside the repo) + npm packages
bash scripts/test               # backend tests with coverage
bash scripts/test-min-version   # backend tests against the oldest supported HA
bash scripts/lint               # ruff, mypy, eslint, prettier, tsc (--fix to apply fixes)
bash scripts/develop            # local Home Assistant on http://localhost:8123
uv run python scripts/demo.py   # onboard it and fill a demo garden
bash scripts/smoke              # end-to-end check against a throw-away Home Assistant
cd frontend && npm run dev      # rebuild the panel on every change
```

Alternatively `docker compose up` starts Home Assistant with the integration
mounted. Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md); design
decisions: [docs/DECISIONS.md](docs/DECISIONS.md). Contributions are welcome – see
[CONTRIBUTING.md](CONTRIBUTING.md).
<!-- ha-marketplace:exclude-end -->

## Deutsch

**KI zuerst.** Autogarten ist der KI-Gärtner für Home Assistant: Pflanzen
fotografieren, und die KI benennt sie, füllt ihre Pflege aus, behält ihre
Gesundheit im Blick und plant, was wohin passt. Schlaue Algorithmen übernehmen das
tägliche Rechnen, Home Assistant automatisiert den Rest – so machen Gartenpflege
und Planung Spaß.

Was die KI übernimmt:

- **Traumgarten**: ein Foto des Gartens hochladen, Wünsche nennen und ein
  Pflanzkonzept passend zu Boden, Sonne und Klima bekommen - auf Wunsch mit einem
  Bild, wie es aussehen könnte, samt Vorher-Nachher-Schieber,
- **Garten-Rundgang**: eine Pflanze nach der anderen fotografieren – jedes Foto
  wird zur Pflanze, per GPS auf dem Plan platziert, bestimmt und benannt,
- **Plan aus einem Bild**: Haus, Rasen, Beete und Wege aus Skizze oder Lageplan,
- **Was passt hier hin?**: Pflanzvorschläge für eine Stelle nach Sonne, Boden,
  Platz und Nachbarn, mit einem Klick eingeplant,
- **Pflanzendoktor**: Diagnose aus Fotos, wöchentlicher Blick auf die
  Gartenkamera, Fotovergleich,
- **Pflanzenwissen**: Pflege, Schädlinge, Giftigkeit und Pflegekalender je
  Pflanze, als Aufgaben übernehmbar,
- **Garten-Assistent**: ein Chat auf jeder Seite, der den Garten kennt, die
  Software erklärt, im Web sucht und Aufträge ausführt - „Leg einen Lavendel an“,
  „Was ist heute zu tun?“ - mit Rückgängig für alles, was er geändert hat,
- **Mit dem Garten sprechen**: per Sprachassistent fragen, was Wasser braucht,
  Gießen erfassen, Aufgaben anlegen und abhaken.

Schlau auch ohne KI, kostenlos und lokal:

- Bodenwasser je Pflanze aus Regen, Verdunstung, Boden und Bewässerung,
  korrigiert durch Bodenfeuchtesensoren, mit Wochenausblick,
- Sonne und Schatten aus Gebäuden, Hecken und Bäumen, für jede Stelle und jeden
  Monat,
- Bewässerung pro Pflanze (ohne selbst zu schalten) und empfohlene Laufzeit je
  Zone, die den kommenden Regen berücksichtigt,
- Wetterwarnungen mit Handlungstipps, tägliches Kamerabild und Zeitraffer,
- Sensoren, Ereignisse, Aktionen und eine To-do-Liste für eigene Automationen.

Den KI-Anbieter wählst du selbst (eine KI aus Home Assistant, Claude, OpenAI,
Gemini, OpenRouter oder ein lokales Modell); jeder Aufruf geschieht auf Wunsch
oder per Option, mit Übersicht über Tokens und Kosten.

Die Oberfläche gibt es auf Deutsch und Englisch. Installation wie oben
beschrieben (Marketplace ab Home Assistant 2026.11, davor HACS als
benutzerdefiniertes Repository, oder manuell), mindestens
Home Assistant 2026.9.0. Ausführliche Anleitung:
[docs/USER_GUIDE.de.md](docs/USER_GUIDE.de.md).

## Acknowledgements

Aerial imagery © the German state survey offices (attribution on the plan),
weather data from [Open-Meteo](https://open-meteo.com) (CC BY 4.0) and
[Bright Sky](https://brightsky.dev) / Deutscher Wetterdienst, species candidates
from [Pl@ntNet](https://plantnet.org).

## License

MIT
