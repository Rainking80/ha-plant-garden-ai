// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Shape } from "../src/api/types";
import { sunColor, type PgGardenCanvas } from "../src/components/garden-canvas";
import { GardenStore } from "../src/state/garden-store";
import "../src/views/garden-view";
import type { PgGardenView } from "../src/views/garden-view";
import { planToGeo } from "../src/util/wms";
import { deepGet, deepQuery, deepText, fakeBackend, makePlant, type FakeBackend } from "./fixtures";

const BED: Shape = {
  id: "01JSHAPE0000000000000000AA",
  kind: "bed",
  geometry: { type: "rect", cx: 5, cy: 0, w: 4, h: 2, rotation: 0 },
  label: "Beet Süd",
  plant_id: null,
  soil_type: null,
  locked: false,
  z: -2,
};

async function mount(backend: FakeBackend): Promise<{ view: PgGardenView; store: GardenStore }> {
  const store = new GardenStore(() => backend.hass);
  await store.refresh();
  const view = document.createElement("pg-garden-view") as PgGardenView;
  view.hass = backend.hass;
  view.store = store;
  document.body.append(view);
  await view.updateComplete;
  const canvas = canvasOf(view);
  await canvas.updateComplete;
  return { view, store };
}

const canvasOf = (view: PgGardenView) => deepGet<PgGardenCanvas>(view, "pg-garden-canvas");

function pointer(type: string, target: Element, x: number, y: number, pointerType = "mouse") {
  target.dispatchEvent(
    new PointerEvent(type, {
      clientX: x,
      clientY: y,
      pointerId: 1,
      pointerType,
      button: 0,
      bubbles: true,
      composed: true,
    }),
  );
}

const calls = (backend: FakeBackend, type: string) =>
  backend.callWS.mock.calls
    .map(([msg]) => msg as Record<string, unknown> & { type: string })
    .filter((msg) => msg.type === type);

/** Click a button by title or text, once it is enabled (e.g. undo after a save). */
async function clickButton(view: PgGardenView, label: string): Promise<void> {
  const find = () =>
    [...(view.shadowRoot?.querySelectorAll("button") ?? [])].find(
      (b) => b.getAttribute("title") === label || b.textContent?.trim() === label,
    );
  await vi.waitFor(() => {
    const button = find();
    if (!button) throw new Error(`no button ${label}`);
    expect(button.disabled).toBe(false);
  });
  find()?.click();
  await view.updateComplete;
}

beforeEach(() => {
  // a known viewport: 40 m wide on the 800 px fallback size -> 0.05 m per px,
  // plan (0, 0) at screen (400, 300)
  localStorage.setItem("plant-garden.viewport.v1", JSON.stringify({ cx: 0, cy: 0, width: 40 }));
  localStorage.setItem("plant-garden.snap.v1", JSON.stringify(0.25));
});

afterEach(() => {
  document.body.innerHTML = "";
  localStorage.clear();
});

describe("pg-garden-view", () => {
  it("draws shapes and placed plants only", async () => {
    const backend = fakeBackend({
      plants: [
        makePlant({ id: "A", name: "Rose", position: { x: 0, y: 0 } }),
        makePlant({ id: "B", name: "Minze" }),
      ],
      shapes: [BED],
    });
    const { view } = await mount(backend);
    const canvas = canvasOf(view);
    expect(canvas.shadowRoot?.querySelectorAll("[data-plant-id]")).toHaveLength(1);
    expect(canvas.shadowRoot?.querySelector("[data-shape-id] text")?.textContent).toBe("Beet Süd");
    expect(canvas.viewport).toEqual({ cx: 0, cy: 0, width: 40 });
  });

  it("shows everything at a sensible scale even before the plan has a height", async () => {
    // first visit, and the panel is not laid out yet: width known, height still 0
    localStorage.removeItem("plant-garden.viewport.v1");
    const rect = vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
      ...{ x: 0, y: 0, left: 0, top: 0, right: 1024, bottom: 0, width: 1024, height: 0 },
      toJSON: () => ({}),
    });
    try {
      const { view } = await mount(fakeBackend({ shapes: [BED] }));
      await vi.waitFor(() => expect(canvasOf(view).hasViewport).toBe(true));
      // the 4 m bed plus a margin, not zoomed out to the 5 km maximum
      expect(canvasOf(view).viewport.width).toBeLessThan(10);
    } finally {
      rect.mockRestore();
    }
  });

  it("shows the tray in edit mode and places a plant by tapping", async () => {
    const backend = fakeBackend({ plants: [makePlant({ id: "B", name: "Minze" })] });
    const { view, store } = await mount(backend);
    expect(deepQuery(view, ".tray")).toBeNull();

    await clickButton(view, "Bearbeiten");
    expect(deepText(view)).toContain("Noch nicht im Plan");

    const item = deepGet<HTMLElement>(view, ".tray-item");
    pointer("pointerdown", item, 10, 10);
    pointer("pointerup", window as unknown as Element, 10, 10);
    await view.updateComplete;
    expect(deepText(view)).toContain("Tippe auf den Standort von Minze");

    const svg = deepGet<SVGSVGElement>(canvasOf(view), "svg");
    pointer("pointerdown", svg, 460, 320);
    pointer("pointerup", svg, 460, 320);
    await vi.waitFor(() => expect(calls(backend, "plant_garden/plants/move")).toHaveLength(1));
    // (460, 320) is 3 m east and 1 m south of the centre
    expect(calls(backend, "plant_garden/plants/move")[0]?.moves).toEqual([
      { plant_id: "B", position: { x: 3, y: 1 } },
    ]);
    expect(store.getPlant("B")?.position).toEqual({ x: 3, y: 1 });

    // undo takes it off the plan again
    await clickButton(view, "Rückgängig");
    await vi.waitFor(() => expect(store.getPlant("B")?.position).toBeNull());
    expect(calls(backend, "plant_garden/plants/move")[1]?.moves).toEqual([
      { plant_id: "B", position: null },
    ]);
  });

  it("moves plants only in edit mode, snapped to the grid", async () => {
    const backend = fakeBackend({ plants: [makePlant({ id: "A", position: { x: 0, y: 0 } })] });
    const { view, store } = await mount(backend);
    const canvas = canvasOf(view);
    const plant = () => deepGet<SVGElement>(canvas, '[data-plant-id="A"] .crown');

    // view mode: dragging pans, the plant stays
    pointer("pointerdown", plant(), 400, 300);
    pointer("pointermove", plant(), 440, 300);
    pointer("pointerup", plant(), 440, 300);
    expect(calls(backend, "plant_garden/plants/move")).toHaveLength(0);
    expect(canvas.viewport.cx).toBeCloseTo(-2);

    // edit mode: the same gesture moves the plant (now at screen x = 440)
    canvas.viewport = { cx: 0, cy: 0, width: 40 };
    await clickButton(view, "Bearbeiten");
    pointer("pointerdown", plant(), 400, 300);
    pointer("pointermove", plant(), 431, 300);
    pointer("pointerup", plant(), 431, 300);
    await vi.waitFor(() => expect(store.getPlant("A")?.position).toEqual({ x: 1.5, y: 0 }));
  });

  it("creates, changes and deletes shapes with undo", async () => {
    const backend = fakeBackend({ shapes: [BED] });
    const { view, store } = await mount(backend);
    const canvas = canvasOf(view);
    await clickButton(view, "Bearbeiten");

    canvas.dispatchEvent(
      new CustomEvent("create-shape", {
        detail: { geometry: { type: "circle", cx: 1, cy: 1, r: 2 } },
      }),
    );
    await vi.waitFor(() => expect(store.layout?.shapes).toHaveLength(2));
    const created = calls(backend, "plant_garden/layout/shapes/save")[0]?.shape as Shape;
    expect(created.kind).toBe("bed");
    expect(created.id).toMatch(/^[0-9A-Z]{26}$/);

    canvas.dispatchEvent(
      new CustomEvent("change-shape", {
        detail: {
          shapeId: BED.id,
          from: BED.geometry,
          to: { ...BED.geometry, cx: 7 },
        },
      }),
    );
    await vi.waitFor(() => expect(store.getShape(BED.id)?.geometry).toMatchObject({ cx: 7 }));
    await clickButton(view, "Rückgängig");
    await vi.waitFor(() => expect(store.getShape(BED.id)?.geometry).toMatchObject({ cx: 5 }));

    canvas.dispatchEvent(
      new CustomEvent("select", { detail: { selection: { type: "shape", id: BED.id } } }),
    );
    await view.updateComplete;
    expect(deepText(view)).toContain("Fläche löschen");
    await clickButton(view, "Fläche löschen");
    await vi.waitFor(() => expect(store.getShape(BED.id)).toBeUndefined());
    expect(calls(backend, "plant_garden/layout/shapes/delete")).toHaveLength(1);
    await clickButton(view, "Rückgängig");
    await vi.waitFor(() => expect(store.getShape(BED.id)).toBeDefined());
  });

  it("grabs the dashed property boundary by its line, not by its inside", async () => {
    const boundary: Shape = {
      ...BED,
      id: "01JSHAPE0000000000000000BB",
      kind: "boundary",
      label: null,
      z: -10,
      geometry: {
        type: "polygon",
        points: [
          [-10, -8],
          [10, -8],
          [10, 8],
          [-10, 8],
        ],
      },
    };
    const backend = fakeBackend({ shapes: [boundary] });
    const { view, store } = await mount(backend);
    await clickButton(view, "Bearbeiten");
    const canvas = canvasOf(view);
    const svg = deepGet<SVGSVGElement>(canvas, "svg");

    // dragging inside the boundary pans the map and leaves the boundary alone
    pointer("pointerdown", svg, 400, 300);
    pointer("pointermove", svg, 440, 300);
    pointer("pointerup", svg, 440, 300);
    expect(canvas.viewport.cx).toBeCloseTo(-2);
    expect(calls(backend, "plant_garden/layout/shapes/save")).toHaveLength(0);
    canvas.viewport = { cx: 0, cy: 0, width: 40 };

    // the line has a wide invisible grip: (-10, -8) is at screen (200, 140)
    const grip = deepGet<SVGElement>(canvas, `[data-shape-id="${boundary.id}"] .outline-hit`);
    pointer("pointerdown", grip, 200, 140);
    pointer("pointerup", grip, 200, 140);
    await vi.waitFor(() => expect(deepText(view)).toContain("Fläche löschen"));

    pointer("pointerdown", grip, 200, 140);
    pointer("pointermove", grip, 240, 140);
    pointer("pointerup", grip, 240, 140);
    await vi.waitFor(() =>
      expect(store.getShape(boundary.id)?.geometry).toMatchObject({
        points: [
          [-8, -8],
          [12, -8],
          [12, 8],
          [-8, 8],
        ],
      }),
    );

    await clickButton(view, "Fläche löschen");
    await vi.waitFor(() => expect(store.getShape(boundary.id)).toBeUndefined());
    expect(calls(backend, "plant_garden/layout/shapes/delete")).toHaveLength(1);
  });

  it("draws a rectangle by dragging with the rectangle tool", async () => {
    const backend = fakeBackend();
    const { view, store } = await mount(backend);
    await clickButton(view, "Bearbeiten");
    await clickButton(view, "Rechteck");
    const svg = deepGet<SVGSVGElement>(canvasOf(view), "svg");
    pointer("pointerdown", svg, 400, 300);
    pointer("pointermove", svg, 480, 340);
    pointer("pointerup", svg, 480, 340);
    await vi.waitFor(() => expect(store.layout?.shapes).toHaveLength(1));
    expect(store.layout?.shapes[0]?.geometry).toEqual({
      type: "rect",
      cx: 2,
      cy: 1,
      w: 4,
      h: 2,
      rotation: 0,
    });
  });

  it("draws an area freehand, smoothed and closed", async () => {
    const backend = fakeBackend();
    const { view, store } = await mount(backend);
    await clickButton(view, "Bearbeiten");
    await clickButton(view, "Freihand zeichnen");
    expect(deepText(view)).toContain("Fläche umfahren");
    const svg = deepGet<SVGSVGElement>(canvasOf(view), "svg");
    // a 4 x 2 m rectangle traced in 2 px steps, slightly shaky
    const trace: [number, number][] = [];
    for (let x = 400; x <= 480; x += 2) trace.push([x, 300 + (x % 4 ? 0.4 : 0)]);
    for (let y = 300; y <= 340; y += 2) trace.push([480, y]);
    for (let x = 480; x >= 400; x -= 2) trace.push([x, 340]);
    for (let y = 340; y >= 302; y -= 2) trace.push([400, y]);
    pointer("pointerdown", svg, 400, 300);
    for (const [x, y] of trace) pointer("pointermove", svg, x, y);
    pointer("pointerup", svg, 400, 302);
    await vi.waitFor(() => expect(store.layout?.shapes).toHaveLength(1));
    const geometry = store.layout?.shapes[0]?.geometry;
    expect(geometry?.type).toBe("polygon");
    const points = geometry?.type === "polygon" ? geometry.points : [];
    expect(points).toHaveLength(4); // the corners survive the smoothing
    expect(points.map(([x, y]) => [Math.round(x), Math.round(y)])).toEqual([
      [0, 0],
      [4, 0],
      [4, 2],
      [0, 2],
    ]);

    // a short scribble encloses nothing and is dropped
    await clickButton(view, "Freihand zeichnen");
    pointer("pointerdown", svg, 300, 200);
    pointer("pointermove", svg, 306, 200);
    pointer("pointerup", svg, 306, 200);
    await view.updateComplete;
    expect(store.layout?.shapes).toHaveLength(1);
  });

  it("draws a plant as an area: a whole hedge instead of single plants", async () => {
    const backend = fakeBackend({
      plants: [makePlant({ id: "H", name: "Rotbuchenhecke", category: "hedge" })],
      water: {
        configured: true,
        updated: null,
        sources: [],
        weather: [],
        plants: {
          H: {
            depletion: 30,
            taw: 50,
            raw: 25,
            needs_water: true,
            frost: null,
            soil: "loam",
            root_depth_m: 0.6,
            sheltered: false,
            days: [],
          },
        },
      },
    });
    const { view, store } = await mount(backend);
    await clickButton(view, "Bearbeiten");
    expect(deepText(view)).toContain("Noch nicht im Plan");
    await clickButton(view, "Rotbuchenhecke als Fläche zeichnen");
    expect(deepText(view)).toContain("Zeichne die Fläche von Rotbuchenhecke");
    const svg = deepGet<SVGSVGElement>(canvasOf(view), "svg");
    pointer("pointerdown", svg, 400, 300);
    for (const [x, y] of [
      [440, 300],
      [480, 300],
      [480, 310],
      [440, 310],
      [400, 310],
    ]) {
      pointer("pointermove", svg, x as number, y as number);
    }
    pointer("pointerup", svg, 400, 301);
    await vi.waitFor(() => expect(store.layout?.shapes).toHaveLength(1));
    const hedge = store.layout?.shapes[0];
    expect(hedge).toMatchObject({ kind: "hedge", plant_id: "H" });
    expect(calls(backend, "plant_garden/layout/shapes/save")[0]?.shape).toMatchObject({
      plant_id: "H",
    });
    await view.updateComplete;
    expect(deepText(view)).not.toContain("Noch nicht im Plan");

    // on the plan the area carries the plant's name and its watering state
    await clickButton(view, "Ansicht");
    const canvas = canvasOf(view);
    await canvas.updateComplete;
    const area = deepGet<SVGGElement>(canvas, `[data-shape-id="${hedge?.id}"]`);
    expect([...area.classList]).toEqual(expect.arrayContaining(["planting", "thirsty"]));
    expect(area.querySelector(".shape-label")?.textContent).toBe("Rotbuchenhecke");
    // tapping it shows the plant, not the area
    const body = area.querySelector(".body") as Element;
    pointer("pointerdown", body, 440, 305, "touch");
    pointer("pointerup", body, 440, 305, "touch");
    await vi.waitFor(() => expect(deepQuery(view, ".info.pinned")).not.toBeNull());
    expect(deepText(deepGet(view, ".info.pinned"))).toContain("Rotbuchenhecke");
    expect(deepText(deepGet(view, ".info.pinned"))).toContain("Details");
  });

  it("shows an info card with details for a tapped plant", async () => {
    const backend = fakeBackend({
      plants: [makePlant({ id: "A", name: "Rose", age_months_now: 14, position: { x: 0, y: 0 } })],
    });
    const { view } = await mount(backend);
    const plant = deepGet<SVGElement>(canvasOf(view), '[data-plant-id="A"] .crown');
    pointer("pointerdown", plant, 400, 300, "touch");
    pointer("pointerup", plant, 400, 300, "touch");
    await vi.waitFor(() => expect(deepQuery(view, ".info.pinned")).not.toBeNull());
    expect(deepText(view)).toContain("1 Jahr, 2 Monate");
    expect(deepText(view)).toContain("Details");
  });

  it("reports save errors and rolls back", async () => {
    const backend = fakeBackend({ plants: [makePlant({ id: "A", position: { x: 0, y: 0 } })] });
    const { view, store } = await mount(backend);
    backend.callWS.mockRejectedValueOnce({ code: "unknown_error", message: "offline" });
    canvasOf(view).dispatchEvent(
      new CustomEvent("move-plant", {
        detail: { plantId: "A", from: { x: 0, y: 0 }, to: { x: 5, y: 5 } },
      }),
    );
    await vi.waitFor(() => expect(deepText(view)).toContain("Speichern fehlgeschlagen: offline"));
    expect(store.getPlant("A")?.position).toEqual({ x: 0, y: 0 });
  });
});

describe("pg-garden-view M3: markers, background, calibration", () => {
  const ZISTERNE = {
    entity_id: "sensor.zisterne",
    state: "73",
    attributes: { unit_of_measurement: "%", friendly_name: "Zisterne" },
    last_changed: "2026-11-08T10:00:00Z",
  };
  const IMAGE_BG = {
    type: "image" as const,
    image_id: "01JIMAGE0000000000000000AA",
    width_px: 800,
    height_px: 400,
    x: -10,
    y: -5,
    width_m: 20,
    rotation: 0,
    opacity: 0.8,
    url: "/bg.jpg?authSig=x",
  };

  it("shows markers with their live value", async () => {
    const backend = fakeBackend({
      markers: [{ id: "M1", entity_id: "sensor.zisterne", x: 2, y: 2, label: null }],
      states: { "sensor.zisterne": ZISTERNE },
    });
    const { view } = await mount(backend);
    const marker = deepGet<SVGElement>(canvasOf(view), '[data-marker-id="M1"]');
    expect(marker.textContent).toContain("73 %");
  });

  it("places a new sensor marker after picking an entity", async () => {
    const backend = fakeBackend({ states: { "sensor.zisterne": ZISTERNE } });
    const { view, store } = await mount(backend);
    await clickButton(view, "Bearbeiten");
    deepGet(view, "pg-entity-picker").dispatchEvent(
      new CustomEvent("entity-picked", { detail: { entityId: "sensor.zisterne" } }),
    );
    await view.updateComplete;
    expect(deepText(view)).toContain("Tippe auf die Stelle für Zisterne");

    const svg = deepGet<SVGSVGElement>(canvasOf(view), "svg");
    pointer("pointerdown", svg, 440, 300);
    pointer("pointerup", svg, 440, 300);
    await vi.waitFor(() => expect(store.layout?.markers).toHaveLength(1));
    const saved = calls(backend, "plant_garden/layout/markers/save")[0]?.marker as Record<
      string,
      unknown
    >;
    expect(saved).toMatchObject({ entity_id: "sensor.zisterne", x: 2, y: 0 });
  });

  it("opens Home Assistant's more-info dialog from a marker card", async () => {
    const backend = fakeBackend({
      markers: [{ id: "M1", entity_id: "sensor.zisterne", x: 0, y: 0, label: "Regenwasser" }],
      states: { "sensor.zisterne": ZISTERNE },
    });
    const { view } = await mount(backend);
    canvasOf(view).dispatchEvent(
      new CustomEvent("select", { detail: { selection: { type: "marker", id: "M1" } } }),
    );
    await vi.waitFor(() => expect(deepText(view)).toContain("Letzte 24 Stunden"));
    expect(deepText(view)).toContain("Regenwasser");
    const moreInfo = vi.fn();
    view.addEventListener("hass-more-info", moreInfo);
    await clickButton(view, "Details");
    expect(moreInfo.mock.calls[0]?.[0].detail).toEqual({ entityId: "sensor.zisterne" });
  });

  it("sets an image background, can undo it and calibrates the scale", async () => {
    const backend = fakeBackend();
    const { view, store } = await mount(backend);
    await clickButton(view, "Bearbeiten");
    deepGet(view, "pg-background-dialog").dispatchEvent(
      new CustomEvent("background-change", { detail: { background: IMAGE_BG } }),
    );
    await vi.waitFor(() =>
      expect(deepQuery(canvasOf(view), "image.backdrop")?.getAttribute("href")).toBe(
        "/bg.jpg?authSig=x",
      ),
    );
    // the signed URL is never sent to the backend
    const sent = calls(backend, "plant_garden/layout/set_background")[0]?.background as Record<
      string,
      unknown
    >;
    expect(sent.url).toBeUndefined();

    // calibrate: two taps 2 m apart (40 px), which are really 4 m apart
    await clickButton(view, "Maßstab kalibrieren");
    const svg = deepGet<SVGSVGElement>(canvasOf(view), "svg");
    pointer("pointerdown", svg, 400, 300);
    pointer("pointerup", svg, 400, 300);
    pointer("pointerdown", svg, 440, 300);
    pointer("pointerup", svg, 440, 300);
    const input = await vi.waitFor(() => deepGet<HTMLInputElement>(view, "pg-number-dialog input"));
    input.value = "4";
    input.dispatchEvent(new Event("input"));
    deepGet<HTMLFormElement>(view, "pg-number-dialog form").requestSubmit();
    await vi.waitFor(() => expect(store.layout?.background).toMatchObject({ width_m: 40 }));
    expect(store.layout?.background).toMatchObject({ x: -20, y: -10 });

    await clickButton(view, "Rückgängig");
    await vi.waitFor(() => expect(store.layout?.background).toMatchObject({ width_m: 20 }));
    await clickButton(view, "Rückgängig");
    await vi.waitFor(() => expect(store.layout?.background).toBeNull());
  });

  it("hides the background behind grey on request, remembered per device", async () => {
    // only offered when there is a background
    const plain = await mount(fakeBackend());
    expect(
      [...(plain.view.shadowRoot?.querySelectorAll("button") ?? [])].some(
        (b) => b.title === "Hintergrund grau",
      ),
    ).toBe(false);
    document.body.innerHTML = "";

    const backend = fakeBackend({ background: { ...IMAGE_BG } });
    const { view } = await mount(backend);
    const svg = () => deepGet<SVGSVGElement>(canvasOf(view), "svg");
    const image = () => deepQuery<SVGImageElement>(canvasOf(view), "image.backdrop");
    expect(image()).not.toBeNull();
    expect(svg().classList.contains("with-backdrop")).toBe(true);

    await clickButton(view, "Hintergrund grau");
    await canvasOf(view).updateComplete;
    expect(image()).toBeNull();
    expect(svg().classList.contains("grey-backdrop")).toBe(true);
    expect(svg().classList.contains("with-backdrop")).toBe(false);
    expect(localStorage.getItem("plant-garden.grey-background.v1")).toBe("true");
    // nothing is saved for the garden: it is a setting of this device
    expect(calls(backend, "plant_garden/layout/set_background")).toHaveLength(0);

    // calibrating needs the picture: shown while that tool is active
    await clickButton(view, "Bearbeiten");
    await clickButton(view, "Maßstab kalibrieren");
    await canvasOf(view).updateComplete;
    expect(image()).not.toBeNull();
    document.body.innerHTML = "";

    // a new visit keeps it
    const again = await mount(fakeBackend({ background: { ...IMAGE_BG } }));
    const button = [...(again.view.shadowRoot?.querySelectorAll("button") ?? [])].find(
      (b) => b.title === "Hintergrund grau",
    );
    expect(button?.getAttribute("aria-pressed")).toBe("true");
    expect(deepQuery(canvasOf(again.view), "image.backdrop")).toBeNull();

    await clickButton(again.view, "Hintergrund grau");
    await canvasOf(again.view).updateComplete;
    expect(deepQuery(canvasOf(again.view), "image.backdrop")).not.toBeNull();
    expect(localStorage.getItem("plant-garden.grey-background.v1")).toBe("false");
  });

  it("loads no aerial imagery and shows no attribution while it is hidden", async () => {
    const requests: string[] = [];
    vi.stubGlobal(
      "Image",
      class {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        set src(href: string) {
          requests.push(href);
        }
      },
    );
    try {
      localStorage.setItem("plant-garden.grey-background.v1", "true");
      const backend = fakeBackend({ background: { type: "wms", preset: "ni", opacity: 1 } });
      const { view } = await mount(backend);
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(requests).toEqual([]);
      expect(deepQuery(canvasOf(view), ".attribution")).toBeNull();

      await clickButton(view, "Hintergrund grau");
      await vi.waitFor(() => expect(requests).toHaveLength(1));
      await canvasOf(view).updateComplete;
      expect(deepGet(canvasOf(view), ".attribution").textContent).toContain("LGLN");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("pg-garden-view: garden location", () => {
  const HOME = { latitude: 52.4, longitude: 13.06 };

  it("offers to move the location when far away, keeps everything in place and can undo", async () => {
    localStorage.setItem(
      "plant-garden.viewport.v1",
      JSON.stringify({ cx: 2000, cy: 0, width: 40 }),
    );
    const backend = fakeBackend({
      plants: [makePlant({ id: "A", position: { x: 2005, y: 0 } })],
      shapes: [BED],
    });
    const { view, store } = await mount(backend);
    expect(deepText(view)).not.toContain("vom Garten-Standort entfernt"); // only when editing
    await clickButton(view, "Bearbeiten");
    expect(deepText(view)).toContain("Du bist 2 km vom Garten-Standort entfernt.");

    await clickButton(view, "Standort hierher verlegen");
    const dialog = deepGet<HTMLElement>(view, "pg-origin-dialog");
    await vi.waitFor(() => expect(deepText(dialog)).toContain("2 km vom bisherigen Standort"));
    deepGet<HTMLFormElement>(dialog, "form").requestSubmit();

    await vi.waitFor(() =>
      expect(calls(backend, "plant_garden/layout/set_origin")).toHaveLength(1),
    );
    const sent = calls(backend, "plant_garden/layout/set_origin")[0];
    const center = planToGeo(HOME, { x: 2000, y: 0 });
    expect(sent?.latitude).toBeCloseTo(center.latitude, 5);
    expect(sent?.longitude).toBeCloseTo(center.longitude, 5);
    expect(sent?.move_content).toBe(false);

    // same place on the map, new numbers; the view stays where it was
    await vi.waitFor(() => expect(store.getPlant("A")?.position?.x).toBeCloseTo(5, 0));
    expect(store.getShape(BED.id)?.geometry).toMatchObject({ type: "rect", w: 4, h: 2 });
    expect((store.getShape(BED.id)?.geometry as { cx: number }).cx).toBeCloseTo(-1995, 0);
    await vi.waitFor(() => expect(canvasOf(view).viewport.cx).toBeCloseTo(0, 0));
    await vi.waitFor(() => expect(deepText(view)).not.toContain("vom Garten-Standort entfernt"));

    await clickButton(view, "Rückgängig");
    await vi.waitFor(() => expect(store.layout?.origin).toEqual(HOME));
    await vi.waitFor(() => expect(canvasOf(view).viewport.cx).toBeCloseTo(2000, 0));
    expect(store.getPlant("A")?.position?.x).toBeCloseTo(2005, 1);
  });

  it("moves the drawing along when asked to", async () => {
    const backend = fakeBackend({ plants: [makePlant({ id: "A", position: { x: 3, y: 4 } })] });
    const { view, store } = await mount(backend);
    await clickButton(view, "Bearbeiten");
    await clickButton(view, "Garten-Standort");
    const dialog = deepGet<HTMLElement>(view, "pg-origin-dialog");
    const lat = await vi.waitFor(() => deepGet<HTMLInputElement>(dialog, "input[inputmode]"));
    // a pair pasted into the first field fills both
    lat.value = "48.13743, 11.57549";
    lat.dispatchEvent(new Event("input"));
    deepGet<HTMLInputElement>(dialog, 'input[type="radio"]:not(:checked)').click();
    await view.updateComplete;
    deepGet<HTMLFormElement>(dialog, "form").requestSubmit();

    await vi.waitFor(() => expect(store.layout?.origin?.latitude).toBe(48.13743));
    expect(calls(backend, "plant_garden/layout/set_origin")[0]).toMatchObject({
      latitude: 48.13743,
      longitude: 11.57549,
      move_content: true,
    });
    expect(store.getPlant("A")?.position).toEqual({ x: 3, y: 4 });
  });

  it("checks the coordinates before sending them", async () => {
    const backend = fakeBackend();
    const { view } = await mount(backend);
    await clickButton(view, "Bearbeiten");
    await clickButton(view, "Garten-Standort");
    const dialog = deepGet<HTMLElement>(view, "pg-origin-dialog");
    const lat = await vi.waitFor(() => deepGet<HTMLInputElement>(dialog, "input[inputmode]"));
    lat.value = "Berlin";
    lat.dispatchEvent(new Event("input"));
    deepGet<HTMLFormElement>(dialog, "form").requestSubmit();
    await vi.waitFor(() => expect(deepText(dialog)).toContain("als Dezimalzahlen"));
    expect(calls(backend, "plant_garden/layout/set_origin")).toHaveLength(0);
  });

  it("refuses to save beyond 10 km and explains why", async () => {
    const backend = fakeBackend();
    const { view, store } = await mount(backend);
    await clickButton(view, "Bearbeiten");
    canvasOf(view).dispatchEvent(
      new CustomEvent("create-shape", {
        detail: {
          geometry: {
            type: "polygon",
            points: [
              [20560, 0],
              [20575, 0],
              [20570, 12],
            ],
          },
        },
      }),
    );
    await vi.waitFor(() =>
      expect(deepText(view)).toContain("Zu weit vom Garten-Standort entfernt (höchstens 10 km)"),
    );
    expect(store.layout?.shapes).toEqual([]);
    expect(calls(backend, "plant_garden/layout/shapes/save")).toHaveLength(0);
  });

  it("explains when moving the location would leave things behind", async () => {
    const backend = fakeBackend();
    const { view } = await mount(backend);
    await clickButton(view, "Bearbeiten");
    backend.callWS.mockRejectedValueOnce({ code: "out_of_range", message: "too far" });
    deepGet(view, "pg-origin-dialog").dispatchEvent(
      new CustomEvent("origin-change", {
        detail: { latitude: 48.1, longitude: 11.5, moveContent: false },
      }),
    );
    await vi.waitFor(() => expect(deepText(view)).toContain("Wähle „wandert mit“"));
  });
});

describe("pg-garden-view: sun and shade", () => {
  const HOUSE: Shape = {
    id: "01JSHAPE0000000000000000HH",
    kind: "house",
    geometry: { type: "rect", cx: 0, cy: 0, w: 10, h: 6, rotation: 0 },
    label: "Haus",
    plant_id: null,
    soil_type: null,
    locked: false,
    z: 0,
    height_m: null,
  };
  const MAP = {
    month: 6,
    x: -7,
    y: -5,
    cell: 7,
    cols: 2,
    rows: 2,
    hours: [0, 7.5, 15, 15],
    day_hours: 15,
  };
  const chooseLayer = async (view: PgGardenView, value: string, index = 0) => {
    const select =
      view.shadowRoot?.querySelectorAll<HTMLSelectElement>(".layer-select select")[index];
    if (!select) throw new Error("no layer select");
    select.value = value;
    select.dispatchEvent(new Event("change"));
    await view.updateComplete;
  };

  it("colours places from shade to sun", () => {
    expect(sunColor(0, 15)).toBe("hsl(225 35% 32%)");
    expect(sunColor(15, 15)).toBe("hsl(48 95% 62%)");
    expect(sunColor(99, 15)).toBe(sunColor(15, 15));
    expect(sunColor(3, 0)).toBe(sunColor(0, 15));
  });

  it("draws the sun map of the chosen month with a legend", async () => {
    const backend = fakeBackend({ shapes: [HOUSE], sunMap: MAP });
    const { view } = await mount(backend);
    expect(deepQuery(canvasOf(view), ".sun-map")).toBeNull();

    await chooseLayer(view, "sun");
    await vi.waitFor(() =>
      expect(canvasOf(view).shadowRoot?.querySelectorAll(".sun-map rect")).toHaveLength(4),
    );
    const month = new Date().getMonth() + 1;
    expect(calls(backend, "plant_garden/sun/map")[0]?.month).toBe(month);
    const cells = [...(canvasOf(view).shadowRoot?.querySelectorAll(".sun-map rect") ?? [])];
    expect(cells.map((cell) => cell.getAttribute("fill"))).toEqual([
      sunColor(0, 15),
      sunColor(7.5, 15),
      sunColor(15, 15),
      sunColor(15, 15),
    ]);
    expect(cells[3]?.getAttribute("x")).toBe("0");
    expect(cells[3]?.getAttribute("y")).toBe("2");
    expect(deepText(view)).toContain("Sonnenstunden an einem klaren Tag im");
    expect(deepText(view)).toContain("15 h");
    expect(localStorage.getItem("plant-garden.layer.v1")).toBe('"sun"');

    // another month is another map (in December the other month is June)
    const other = month === 12 ? 6 : 12;
    await chooseLayer(view, String(other), 1);
    await vi.waitFor(() => expect(calls(backend, "plant_garden/sun/map")).toHaveLength(2));
    expect(calls(backend, "plant_garden/sun/map")[1]?.month).toBe(other);
    await vi.waitFor(() =>
      expect(deepText(view)).toContain(other === 12 ? "im Dezember" : "im Juni"),
    );

    // back on the plan the map is gone
    await chooseLayer(view, "plan");
    await canvasOf(view).updateComplete;
    expect(deepQuery(canvasOf(view), ".sun-map")).toBeNull();
  });

  it("takes the height of an area for its shadow", async () => {
    const backend = fakeBackend({ shapes: [HOUSE] });
    const { view } = await mount(backend);
    await clickButton(view, "Bearbeiten");
    canvasOf(view).dispatchEvent(
      new CustomEvent("select", { detail: { selection: { type: "shape", id: HOUSE.id } } }),
    );
    await view.updateComplete;
    const input = deepGet<HTMLInputElement>(view, 'input[max="200"]');
    expect(input.placeholder).toBe("6"); // a house without a height counts as 6 m
    input.value = "8,5";
    input.dispatchEvent(new Event("change"));
    await vi.waitFor(() =>
      expect(calls(backend, "plant_garden/layout/shapes/save")[0]?.shape).toMatchObject({
        id: HOUSE.id,
        height_m: 8.5,
      }),
    );
  });
});

describe("pg-garden-view: what fits here?", () => {
  const PLAN = {
    id: "PL1",
    x: 0,
    y: 0,
    site: {
      sun_hours_season: 3.4,
      light: "partial_shade" as const,
      soil: "loam" as const,
      free_radius_m: 1.2,
      irrigated: true,
      under_a_roof: false,
    },
    note: "Halbschattig, frischer Boden.",
    suggestions: [
      {
        id: "S1",
        name: "Elfenblume",
        scientific_name: "Epimedium x versicolor",
        category: "perennial" as const,
        reason: "Verträgt trockenen Schatten.",
        light: "shade" as const,
        water_need: "low" as const,
        height_cm: 30,
        width_cm: 40,
        min_temperature_c: -25,
        planting_months: [3, 4, 9],
        neighbours: "Passt zu Farnen.",
        caution: "Schwach giftig.",
      },
    ],
  };

  it("asks for a place, shows the suggestions and takes one over", async () => {
    const backend = fakeBackend({ placePlan: PLAN });
    const { view } = await mount(backend);
    await clickButton(view, "Was passt hier hin?");
    expect(deepText(view)).toContain("Tippe auf die Stelle, für die du Pflanzvorschläge möchtest.");

    // tap 2 m east of the middle
    const svg = deepGet<SVGSVGElement>(canvasOf(view), "svg");
    pointer("pointerdown", svg, 440, 300);
    pointer("pointerup", svg, 440, 300);
    const planner = deepGet(view, "pg-place-planner");
    await vi.waitFor(() => expect(deepText(planner)).toContain("Vorschläge holen"));
    // nothing is asked before the button is pressed
    expect(calls(backend, "plant_garden/assistant/plan")).toHaveLength(0);

    const wish = deepGet<HTMLInputElement>(planner, "input");
    wish.value = "für Bienen";
    wish.dispatchEvent(new Event("input"));
    deepGet<HTMLFormElement>(planner, "form").requestSubmit();
    await vi.waitFor(() => expect(deepText(planner)).toContain("Elfenblume"));
    expect(calls(backend, "plant_garden/assistant/plan")[0]).toMatchObject({
      x: 2,
      y: 0,
      wish: "für Bienen",
    });
    const text = deepText(planner);
    expect(text).toContain("3,4 h Sonne am Tag · Halbschatten");
    expect(text).toContain("Lehm");
    expect(text).toContain("1,2 m frei");
    expect(text).toContain("bewässert");
    expect(text).toContain("Epimedium x versicolor");
    expect(text).toContain("pflanzen: Mär, Apr, Sep");
    expect(text).toContain("Schwach giftig.");

    deepGet<HTMLButtonElement>(planner, ".suggestion button").click();
    await vi.waitFor(() => expect(deepText(planner)).toContain("eingeplant"));
    expect(calls(backend, "plant_garden/assistant/plan/accept")[0]).toMatchObject({
      plan_id: "PL1",
      suggestion_id: "S1",
    });
  });

  it("says when no AI is set up", async () => {
    const { view } = await mount(fakeBackend());
    await clickButton(view, "Was passt hier hin?");
    const svg = deepGet<SVGSVGElement>(canvasOf(view), "svg");
    pointer("pointerdown", svg, 400, 300);
    pointer("pointerup", svg, 400, 300);
    const planner = deepGet(view, "pg-place-planner");
    await vi.waitFor(() => deepGet<HTMLFormElement>(planner, "form"));
    deepGet<HTMLFormElement>(planner, "form").requestSubmit();
    await vi.waitFor(() => expect(deepText(planner)).toContain("No AI provider is set up"));
  });
});

describe("pg-garden-view: a plan from a picture", () => {
  const BG = {
    type: "image" as const,
    image_id: "01JIMAGE0000000000000000AA",
    width_px: 800,
    height_px: 400,
    x: -10,
    y: -5,
    width_m: 20,
    rotation: 0,
    opacity: 0.8,
    url: "/bg.jpg?authSig=x",
  };
  const SKETCH = {
    model: "claude-opus-5-5",
    note: "Die Hecke war nicht klar zu erkennen.",
    shapes: [
      {
        kind: "lawn" as const,
        label: "Rasen",
        area_m2: 100,
        geometry: {
          type: "polygon" as const,
          points: [
            [-10, -5],
            [0, -5],
            [0, 5],
            [-10, 5],
          ] as [number, number][],
        },
      },
      {
        kind: "house" as const,
        label: null,
        area_m2: 42,
        geometry: {
          type: "polygon" as const,
          points: [
            [2, -3],
            [8, -3],
            [8, 3],
            [2, 3],
          ] as [number, number][],
        },
      },
    ],
  };

  it("offers the tool only with an uploaded picture", async () => {
    const { view } = await mount(fakeBackend());
    await clickButton(view, "Bearbeiten");
    expect(
      [...(view.shadowRoot?.querySelectorAll("button") ?? [])].some(
        (b) => b.title === "Flächen aus dem Bild erkennen",
      ),
    ).toBe(false);
  });

  it("takes the chosen areas over in one undoable step", async () => {
    const backend = fakeBackend({ background: { ...BG }, sketch: SKETCH });
    const { view, store } = await mount(backend);
    await clickButton(view, "Bearbeiten");
    await clickButton(view, "Flächen aus dem Bild erkennen");
    const dialog = deepGet(view, "pg-sketch-import");
    // nothing is asked before the button is pressed
    expect(calls(backend, "plant_garden/assistant/sketch")).toHaveLength(0);
    deepGet<HTMLButtonElement>(dialog, ".dialog-body button").click();
    await vi.waitFor(() => expect(deepText(dialog)).toContain("100 m²"));
    const text = deepText(dialog);
    expect(text).toContain("„Rasen“");
    expect(text).toContain("Haus");
    expect(text).toContain("Die Hecke war nicht klar zu erkennen.");
    expect(text).toContain("2 übernehmen");

    // leave the house out
    dialog.shadowRoot?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')[1]?.click();
    await vi.waitFor(() => expect(deepText(dialog)).toContain("1 übernehmen"));
    deepGet<HTMLButtonElement>(dialog, "button.take").click();
    await vi.waitFor(() => expect(store.layout?.shapes).toHaveLength(1));
    const saved = calls(backend, "plant_garden/layout/shapes/save")[0]?.shape as Shape;
    expect(saved).toMatchObject({ kind: "lawn", label: "Rasen", z: -6 });
    expect(saved.geometry).toEqual(SKETCH.shapes[0]?.geometry);

    await clickButton(view, "Rückgängig");
    await vi.waitFor(() => expect(store.layout?.shapes).toHaveLength(0));
  });
});
