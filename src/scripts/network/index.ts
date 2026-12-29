import type {
  NetworkColumn,
  NetworkLayout,
  NetworkPaint,
  NetworkShade,
  NetworkTargets,
  NetworkViewport,
  NetworkZone,
} from "../../../types/network.ts";
import { draw } from "./draw.ts";
import { createLayout, grow, seeded, seedOf } from "./layout.ts";
import { createMotion } from "./motion.ts";

const CLEARANCE = 20;
const FRAME_MS = 1000 / 40;
/** Changes of width or of a zone below these keep the drawing as it is. */
const WIDTH_SLACK = 40;
const ZONE_SLACK = 24;

/**
 * Draws one network behind the whole document on a canvas fixed to the viewport. It reads:
 *
 * - The parts of the page named by `targets`.
 * - On the canvas, `color` (accent) and `border-top-color` (lines), and the custom properties
 *   `--network-line-alpha`, `--network-node-alpha`, `--network-deep` and `--network-column`.
 * - On the header, `--network-strength` and `--network-events`; on the canvas,
 *   `--network-events-deep` for the events further down.
 */
export function mountNetwork(canvas: HTMLCanvasElement, targets: NetworkTargets): void {
  const context = canvas.getContext("2d")!;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const header = document.querySelector<HTMLElement>(targets.top);
  const column = document.querySelector(targets.quiet);
  const covered = [...document.querySelectorAll(targets.clear)];
  let quiet: NetworkColumn | undefined;
  const seed = seedOf(window.location.pathname);
  const motion = createMotion(seeded(seed));
  const pointer = { x: -1e4, y: -1e4 };
  const client = { x: -1e4, y: -1e4 };
  const view: NetworkViewport = { width: 0, height: 0, scrollY: 0 };
  const shade: NetworkShade = { width: 0, topHeight: 0, top: 1, deep: 0.5, column: 1120 };
  const paint: NetworkPaint = { line: "", accent: "", lineAlpha: 0.34, nodeAlpha: 0.7 };
  const events = { top: 0, deep: 5 };
  let layout: NetworkLayout | undefined;
  let zones: NetworkZone[] = [];
  let frame = 0;
  let last = 0;
  let ratio = 0;

  const styles = (): void => {
    const style = getComputedStyle(canvas);
    const number = (from: CSSStyleDeclaration, name: string, fallback: number): number => {
      const value = Number.parseFloat(from.getPropertyValue(name));
      return Number.isFinite(value) ? value : fallback;
    };
    paint.line = style.borderTopColor;
    paint.accent = style.color;
    paint.lineAlpha = number(style, "--network-line-alpha", 0.34);
    paint.nodeAlpha = number(style, "--network-node-alpha", 0.7);
    shade.deep = number(style, "--network-deep", 0.5);
    shade.column = number(style, "--network-column", 1120);
    events.deep = number(style, "--network-events-deep", 5);
    const above = header && getComputedStyle(header);
    shade.top = above ? number(above, "--network-strength", 1) : 1;
    events.top = above ? number(above, "--network-events", 11) : events.deep;
  };

  /** Events per screen: those of the header at the top, fewer once it is left behind. */
  const wanted = (): number => {
    const past = shade.topHeight ? Math.min(1, view.scrollY / shade.topHeight) : 1;
    const count = events.top + (events.deep - events.top) * past;
    return Math.round(view.width < 700 ? count * 0.55 : count);
  };

  const render = (): void => {
    if (!layout) return;
    draw(context, {
      layout,
      view,
      paint,
      shade,
      pointer,
      pulses: still.matches ? [] : motion.pulses,
      glow: motion.glow,
      quiet,
    });
  };

  const advance = (now: number): void => {
    pointer.x = client.x;
    pointer.y = client.y + view.scrollY;
    motion.step(Math.max(0, Math.min(64, now - last)), view, pointer, wanted());
    last = now;
    render();
  };

  const tick = (now: number): void => {
    frame = requestAnimationFrame(tick);
    if (now - last >= FRAME_MS - 2) advance(now);
  };

  const update = (): void => {
    const running = !document.hidden && !still.matches;
    if (running && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    } else if (!running && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };

  /** The marked content in document coordinates, with some room around it. */
  const measure = (): NetworkZone[] =>
    covered.map((element) => {
      const area = element.getBoundingClientRect();
      return {
        left: Math.round(area.left) - CLEARANCE,
        top: Math.round(area.top + window.scrollY) - CLEARANCE,
        right: Math.round(area.right) + CLEARANCE,
        bottom: Math.round(area.bottom + window.scrollY) + CLEARANCE,
      };
    });

  const moved = (next: NetworkZone[]): boolean =>
    next.some((zone, index) =>
      (["left", "top", "right", "bottom"] as const).some(
        (key) => Math.abs(zone[key] - (zones[index]?.[key] ?? Infinity)) > ZONE_SLACK,
      ),
    );

  const sync = (): void => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const density = Math.min(2, window.devicePixelRatio || 1);
    if (width !== view.width || height !== view.height || density !== ratio) {
      view.width = shade.width = width;
      view.height = height;
      ratio = density;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    view.scrollY = window.scrollY;
    shade.topHeight = header ? header.getBoundingClientRect().bottom + view.scrollY : 0;
    const next = measure();
    quiet = column?.getBoundingClientRect();
    let current = layout;
    if (!current || Math.abs(width - current.width) > WIDTH_SLACK || moved(next)) {
      zones = next;
      current = createLayout(seed, width, zones);
    }
    const grown = grow(current, Math.max(document.body.offsetHeight, height));
    if (grown !== layout) {
      layout = grown;
      motion.load(layout);
      if (!still.matches) motion.step(0, view, pointer, wanted());
    }
    render();
  };

  const sizes = new ResizeObserver(sync);
  for (const element of [canvas, document.body, ...covered, header, column]) {
    if (element) sizes.observe(element);
  }
  void document.fonts.ready.then(sync);
  new MutationObserver(() => {
    styles();
    render();
  }).observe(document.documentElement, { attributeFilter: ["data-theme"] });
  document.addEventListener("visibilitychange", update);
  still.addEventListener("change", () => {
    update();
    render();
  });
  window.addEventListener(
    "scroll",
    () => {
      view.scrollY = window.scrollY;
      if (frame) advance(performance.now());
      else render();
    },
    { passive: true },
  );
  window.addEventListener(
    "pointermove",
    (event) => {
      client.x = event.clientX;
      client.y = event.clientY;
    },
    { passive: true },
  );
  styles();
  sync();
  update();
}
