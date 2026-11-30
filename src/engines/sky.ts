/*
 * The sky, drawn on one canvas that sits behind the whole page.
 *
 * Far to near: the sky's own colour, the faint stars, the Milky Way, then the
 * bright stars and the figures they make. Sirius flickers through the
 * spectrum, as it does low on a real horizon. Everything that glows rises and
 * falls on the one breath.
 *
 * No framework here. The page tells the sky what it needs to know (the scroll,
 * the pointer, the scheme, the lamps) and the sky draws.
 */
import type { Figure } from "@/data/sky";
import { breathAt } from "./breath";
import { mapGroups, milkyWayInWinter, place, type Placement } from "./skyMap";
import { bell, mulberry } from "@/util/prng";

export type SkyScheme = "night" | "daybreak";
export type SkyLights = "down" | "dipped" | "full";
export type SkyMode = "road" | "room";

/** A star under the pointer: which it is, and the note it sounds. */
export interface StarHit {
  figure: string;
  star: string;
  degree: number;
  /** -1 (left of the screen) to 1 (right). */
  pan: number;
  x: number;
  y: number;
}

export interface Sky {
  resize(): void;
  setScheme(scheme: SkyScheme): void;
  setLights(lights: SkyLights): void;
  /** Night vision, 0 to 1: how used to the dark the visitor's eyes are. The faint stars and the band come up with it. */
  setAdapt(level: number): void;
  setRainbow(on: boolean): void;
  setNames(on: boolean): void;
  setMotion(on: boolean): void;
  setScroll(y: number, velocity: number): void;
  setPointer(x: number | null, y: number | null): void;
  /** Bring one figure forward and draw its lines. null lets them all rest. */
  setFocus(key: string | null): void;
  /** Draw every figure's lines (the lookout) or only the ones the pointer is near. */
  setAllLines(on: boolean): void;
  setMode(mode: SkyMode): void;
  /** The Room: start and stop leaving trails. */
  beginSit(): void;
  endSit(): void;
  /** Make one figure's lead star flash its whole spectrum. */
  flash(key: string): void;
  /** Sing to the sky: brighten the stars that sound this degree. null lets go. */
  answer(degree: number | null): void;
  /** The star nearest a point, if one is close. */
  hit(x: number, y: number): StarHit | null;
  /** The figure the pointer is nearest, if any. */
  figureAt(x: number, y: number): string | null;
  /** The notes of a figure, in the order its lines are drawn. */
  degreesOf(key: string): number[];
  /** Where a figure's lead star is on the screen right now. */
  where(key: string): { x: number; y: number } | null;
  /** Called when the figure under the pointer changes. */
  onHover: ((key: string | null) => void) | null;
  destroy(): void;
}

const SPECTRUM = ["#ff6b87", "#ffb454", "#f6ef7a", "#62e3a4", "#5cc8ff", "#b391ff"];
const TAU = Math.PI * 2;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

interface DrawnStar {
  figure: string | null;
  id: string;
  name?: string;
  mag: number;
  warm: boolean;
  /** Where it sits before any movement. */
  x: number;
  y: number;
  r: number;
  alpha: number;
  phase: number;
  speed: number;
  degree: number;
  /** 0 to 1: how much it is lit up just now (hover, an answer, a flash). */
  lit: number;
}

interface DrawnFigure {
  key: string;
  name: string;
  lead: number;
  stars: number[];
  lines: [number, number][];
  lengths: number[];
  total: number;
  cx: number;
  cy: number;
  radius: number;
  /** How much of its lines are drawn, 0 to 1, and where that is heading. */
  drawn: number;
}

function sprite(inner: string, outer: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.18, outer);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

/** Read a colour the stylesheet worked out (it may be a mix of the six tone values) as plain red, green and blue. */
function readColour(name: string, fallback: [number, number, number]): [number, number, number] {
  try {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    if (!value) return fallback;
    const probe = document.createElement("canvas");
    probe.width = probe.height = 1;
    const g = probe.getContext("2d", { willReadFrequently: true })!;
    /* If the browser cannot read the value, the fill stays as this marker and the fallback is used. */
    g.fillStyle = "#010203";
    g.fillStyle = value;
    if (g.fillStyle === "#010203") return fallback;
    g.fillRect(0, 0, 1, 1);
    const d = g.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2]];
  } catch {
    return fallback;
  }
}
const rgb = (c: [number, number, number], a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

export function createSky(canvas: HTMLCanvasElement, figuresIn: Figure[]): Sky {
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const groups = mapGroups(figuresIn);
  const band0 = milkyWayInWinter();

  let w = 0;
  let h = 0;
  let dpr = 1;
  let scheme: SkyScheme = "night";
  let lights: SkyLights = "dipped";
  let adapt = 1;
  let rainbow = false;
  let names = false;
  let motion = true;
  let mode: SkyMode = "road";
  let allLines = false;
  let focus: string | null = null;
  let hover: string | null = null;
  let scrollY = 0;
  let velocity = 0;
  let pointer: { x: number; y: number } | null = null;
  const lean = { x: 0, y: 0 };
  const pan = { x: 0, y: 0 };
  let answering: number | null = null;
  let flashing: { key: string; until: number } | null = null;
  let sitting = false;
  let turned = 0;
  let lastStamp = 0;
  let lastStampAngle = 0;
  let raf = 0;
  let last = 0;
  let alive = true;
  let dirty = true;
  let activeUntil = 0;
  let skip = false;

  let stops: [number, number, number][] = [];
  let far: HTMLCanvasElement | null = null;
  let band: HTMLCanvasElement | null = null;
  let trail: HTMLCanvasElement | null = null;
  let pad = 0;
  let stars: DrawnStar[] = [];
  let figs: DrawnFigure[] = [];
  let trailers: { x: number; y: number; a: number }[] = [];
  let bandLine = { x: 0, y: 0, dx: 0, dy: 1 };
  let pole = { x: 0, y: 0 };
  let sparkle = { colour: "", until: 0 };

  const glow = {
    white: sprite("rgba(255,250,238,1)", "rgba(255,244,222,0.42)"),
    cool: sprite("rgba(238,243,255,1)", "rgba(206,222,246,0.36)"),
    warm: sprite("rgba(255,226,196,1)", "rgba(255,170,120,0.42)"),
  };

  function placements(): Record<"summer" | "winter" | "road", Placement> {
    const wide = w >= 900;
    const want = wide ? (135 * Math.PI) / 180 : (118 * Math.PI) / 180;
    const turn = want - band0.angle;
    if (mode === "room") {
      const s = clamp(Math.min(w, h) * 0.011, 4.5, 11);
      return {
        winter: { cx: w * (w >= 900 ? 0.72 : 0.6), cy: h * 0.26, scale: s, turn },
        summer: { cx: w * (w >= 900 ? 0.64 : 0.5), cy: h * 0.74, scale: s * 0.95, turn: -0.2 },
        road: { cx: -9999, cy: -9999, scale: 1, turn: 0 },
      };
    }
    if (wide) {
      return {
        winter: { cx: w * 0.81, cy: h * 0.3, scale: clamp(w * 0.0082, 6.5, 13), turn },
        summer: { cx: w * 0.565, cy: h * 0.33, scale: clamp(h * 0.0112, 6, 11), turn: -0.2 },
        road: { cx: w * 0.44, cy: h * 0.56, scale: clamp(h * 0.04, 22, 40), turn: 0 },
      };
    }
    return {
      winter: { cx: w * 0.7, cy: h * 0.2, scale: clamp(w * 0.016, 4.2, 8), turn },
      summer: { cx: w * 0.28, cy: h * 0.3, scale: clamp(w * 0.0145, 4, 7.5), turn: -0.2 },
      road: { cx: w * 0.84, cy: h * 0.5, scale: clamp(h * 0.03, 16, 30), turn: 0 },
    };
  }

  function build() {
    dpr = Math.min(1.5, window.devicePixelRatio || 1);
    w = canvas.clientWidth || window.innerWidth;
    h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    pad = Math.round(Math.max(90, Math.min(w, h) * 0.14));
    pole = { x: w * 0.5, y: h * 0.42 };

    const put = placements();
    const rand = mulberry(281126);

    /* The bright stars and their figures. */
    stars = [];
    figs = [];
    for (const group of groups) {
      const p = put[group.key];
      for (const s of group.stars) {
        const at = place(s.x, s.y, p);
        const bright = clamp((4.6 - s.mag) / 6, 0.12, 1);
        stars.push({
          figure: s.figure,
          id: s.id,
          name: s.name,
          mag: s.mag,
          warm: s.warm,
          x: at.x,
          y: at.y,
          r: 1.1 + bright * (group.key === "road" ? 1.6 : 3.4),
          alpha: group.key === "road" ? 0.34 + bright * 0.3 : 0.62 + bright * 0.38,
          phase: rand() * TAU,
          speed: 0.5 + rand() * 1.3,
          degree: clamp(Math.round((s.mag + 1.5) * 1.6), 0, 12),
          lit: 0,
        });
      }
    }
    for (const f of figuresIn) {
      const index = (id: string) => stars.findIndex((s) => s.figure === f.key && s.id === id);
      const own = stars.map((s, i) => (s.figure === f.key ? i : -1)).filter((i) => i >= 0);
      const lines = f.lines.map(([a, b]) => [index(a), index(b)] as [number, number]).filter(([a, b]) => a >= 0 && b >= 0);
      const lengths = lines.map(([a, b]) => Math.hypot(stars[a].x - stars[b].x, stars[a].y - stars[b].y));
      const cx = own.reduce((t, i) => t + stars[i].x, 0) / Math.max(1, own.length);
      const cy = own.reduce((t, i) => t + stars[i].y, 0) / Math.max(1, own.length);
      const radius = own.reduce((t, i) => Math.max(t, Math.hypot(stars[i].x - cx, stars[i].y - cy)), 0);
      const before = figs.find((x) => x.key === f.key);
      figs.push({
        key: f.key,
        name: f.name,
        lead: index(f.lead),
        stars: own,
        lines,
        lengths,
        total: lengths.reduce((t, l) => t + l, 0),
        cx,
        cy,
        radius,
        drawn: before?.drawn ?? 0,
      });
    }

    /* A scattering of middling stars that belong to no figure, so the figures do not stand alone. */
    const extra = w >= 900 ? 54 : 30;
    for (let i = 0; i < extra; i++) {
      stars.push({
        figure: null,
        id: `field-${i}`,
        mag: 3 + rand() * 1.4,
        warm: rand() < 0.14,
        x: rand() * w,
        y: rand() * h * 0.92,
        r: 0.7 + rand() * 1.1,
        alpha: 0.3 + rand() * 0.4,
        phase: rand() * TAU,
        speed: 0.4 + rand() * 1.4,
        degree: Math.floor(rand() * 10),
        lit: 0,
      });
    }

    /* The Milky Way's line across the screen, through its centre in the winter group. */
    const g = place(band0.x, band0.y, put.winter);
    const angle = band0.angle + put.winter.turn;
    bandLine = { x: g.x, y: g.y, dx: Math.cos(angle), dy: Math.sin(angle) };

    buildFar(rand);
    buildBand(rand);
    trail = null;
    dirty = true;
  }

  function buildFar(rand: () => number) {
    const room = mode === "room";
    const size = room ? Math.ceil(Math.hypot(w, h) * 1.25) : 0;
    const fw = room ? size : w + pad * 2;
    const fh = room ? size : h + pad * 2;
    const c = document.createElement("canvas");
    c.width = Math.round(fw * dpr);
    c.height = Math.round(fh * dpr);
    const g = c.getContext("2d")!;
    g.scale(dpr, dpr);
    const count = clamp(Math.round((fw * fh) / 1500), 320, room ? 2600 : 1300);
    trailers = [];
    for (let i = 0; i < count; i++) {
      const x = rand() * fw;
      const y = rand() * fh;
      const big = i % 41 === 0;
      const r = big ? 1.05 + rand() * 0.5 : 0.28 + rand() * 0.62;
      const a = big ? 0.75 : 0.16 + rand() * 0.6;
      g.globalAlpha = a;
      g.fillStyle = i % 9 === 0 ? "#ffd9c2" : i % 4 === 0 ? "#d6dcff" : "#fff5e2";
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
      if (room && (big || i % 11 === 0)) trailers.push({ x: x - fw / 2, y: y - fh / 2, a: big ? 0.5 : 0.22 });
    }
    /* The Milky Way's own crowd of small stars, thick along its line and thinning to either side. */
    const ox = room ? fw / 2 - pole.x : pad;
    const oy = room ? fh / 2 - pole.y : pad;
    const reach = Math.hypot(fw, fh);
    const width = Math.min(w, h) * (w >= 900 ? 0.15 : 0.2);
    const crowd = w >= 900 ? 3600 : 1700;
    for (let i = 0; i < crowd; i++) {
      const t = (rand() - 0.5) * reach * 1.25;
      const across = bell(rand) * width * 1.3;
      const px = bandLine.x + bandLine.dx * t - bandLine.dy * across + ox;
      const py = bandLine.y + bandLine.dy * t + bandLine.dx * across + oy;
      if (px < 0 || py < 0 || px > fw || py > fh) continue;
      g.globalAlpha = 0.12 + rand() * 0.5;
      g.fillStyle = i % 7 === 0 ? "#ffd7c9" : i % 3 === 0 ? "#cfd6ff" : "#fff3dc";
      g.beginPath();
      g.arc(px, py, 0.3 + rand() * 0.62, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
    far = c;
  }

  function buildBand(rand: () => number) {
    const room = mode === "room";
    const size = room ? Math.ceil(Math.hypot(w, h) * 1.25) : 0;
    const bw = room ? size : w + pad * 2;
    const bh = room ? size : h + pad * 2;
    /*
     * The band is soft, so it is made at a third of the size and stretched. It is
     * added up as plain numbers and written to the canvas once, with a little
     * random grain. (Laying hundreds of faint washes over each other lets the
     * browser's own smoothing pattern build up into a visible mesh.)
     */
    const q = 1 / 3;
    const cw = Math.max(2, Math.round(bw * q));
    const ch = Math.max(2, Math.round(bh * q));
    const red = new Float32Array(cw * ch);
    const green = new Float32Array(cw * ch);
    const blue = new Float32Array(cw * ch);
    const dust = new Float32Array(cw * ch).fill(1);
    const ox = room ? bw / 2 - pole.x : pad;
    const oy = room ? bh / 2 - pole.y : pad;
    const reach = Math.hypot(bw, bh);
    const width = Math.min(w, h) * (w >= 900 ? 0.15 : 0.2);
    const { x, y, dx, dy } = bandLine;
    const nx = -dy;
    const ny = dx;
    /* Warm and neutral, as the band is: cream star clouds, gold toward the centre, a cool grey. No purple. */
    const tints: [number, number, number][] = [
      [196, 186, 170],
      [214, 188, 156],
      [150, 162, 180],
      [234, 206, 162],
      [178, 174, 182],
    ];
    const splat = (px: number, py: number, r: number, each: (i: number, f: number) => void) => {
      const cx = px * q;
      const cy = py * q;
      const cr = r * q;
      const x0 = Math.max(0, Math.floor(cx - cr));
      const x1 = Math.min(cw - 1, Math.ceil(cx + cr));
      const y0 = Math.max(0, Math.floor(cy - cr));
      const y1 = Math.min(ch - 1, Math.ceil(cy + cr));
      for (let yy = y0; yy <= y1; yy++) {
        for (let xx = x0; xx <= x1; xx++) {
          const t = 1 - Math.hypot(xx - cx, yy - cy) / cr;
          if (t > 0) each(yy * cw + xx, t * t * (3 - 2 * t));
        }
      }
    };

    for (let i = 0; i < 240; i++) {
      const t = (rand() - 0.5) * reach * 1.2;
      const core = Math.exp(-((t / (reach * 0.2)) ** 2));
      const across = bell(rand) * width * (0.9 + core * 0.5);
      const r = (50 + rand() * 150) * (0.8 + core * 0.7);
      const tint = core > 0.55 && rand() < 0.5 ? tints[3] : tints[Math.floor(rand() * tints.length)];
      const a = 0.022 + rand() * 0.036 + core * 0.032;
      splat(x + dx * t + nx * across + ox, y + dy * t + ny * across + oy, r, (k, f) => {
        red[k] += tint[0] * a * f;
        green[k] += tint[1] * a * f;
        blue[k] += tint[2] * a * f;
      });
    }
    /* The dark lanes of dust down its middle: a wandering line of small shadows, not round holes. */
    for (let i = 0; i < 110; i++) {
      const t = (rand() - 0.5) * reach * 1.0;
      const across = (Math.sin(t * 0.006) * 0.16 + bell(rand) * 0.2) * width;
      splat(x + dx * t + nx * across + ox, y + dy * t + ny * across + oy, 16 + rand() * 40, (k, f) => {
        dust[k] *= 1 - 0.2 * f;
      });
    }

    const c = document.createElement("canvas");
    c.width = cw;
    c.height = ch;
    const g = c.getContext("2d")!;
    const image = g.createImageData(cw, ch);
    for (let k = 0; k < cw * ch; k++) {
      const grain = rand() - 0.5;
      image.data[k * 4] = Math.max(0, Math.min(255, red[k] * dust[k] + grain));
      image.data[k * 4 + 1] = Math.max(0, Math.min(255, green[k] * dust[k] + grain));
      image.data[k * 4 + 2] = Math.max(0, Math.min(255, blue[k] * dust[k] + grain));
      image.data[k * 4 + 3] = 255;
    }
    g.putImageData(image, 0, 0);
    band = c;
  }

  function readScheme() {
    const night: [number, number, number][] = [
      [5, 4, 14],
      [11, 10, 32],
      [23, 20, 60],
      [40, 30, 84],
    ];
    const day: [number, number, number][] = [
      [183, 182, 228],
      [220, 217, 240],
      [243, 201, 196],
      [248, 227, 180],
    ];
    const fallback = scheme === "night" ? night : day;
    stops = [0, 1, 2, 3].map((i) => readColour(`--sky-${i}`, fallback[i]));
  }

  /*
   * How far a plane has moved: the further away, the less. The drift with the
   * scroll eases off after a little way, so the figures stay in view however
   * far down the page someone is. The whole sky also slides a little to bring
   * a chosen figure towards the middle of the open side of the screen.
   */
  function shift(depth: number) {
    const reach = pad * 4.2 * depth;
    const s = motion ? -reach * Math.tanh((scrollY * depth) / Math.max(1, reach)) : 0;
    /* Never further than the spare margin the planes were drawn with, so no edge can show. */
    const edge = pad * 0.94;
    return {
      x: clamp(lean.x * depth * 120 + pan.x, -edge, edge),
      y: clamp(s + lean.y * depth * 80 + pan.y, -edge, edge),
    };
  }

  function turnAbout(x: number, y: number, angle: number) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const rx = x - pole.x;
    const ry = y - pole.y;
    return { x: pole.x + rx * c - ry * s, y: pole.y + rx * s + ry * c };
  }

  function at(s: DrawnStar) {
    if (mode === "room") return turnAbout(s.x, s.y, turned);
    const m = shift(0.085);
    return { x: s.x + m.x, y: s.y + m.y };
  }

  function draw(now: number) {
    const day = scheme === "daybreak";
    const quiet = lights === "down";
    const breath = motion || quiet ? breathAt(now).level : 0.5;
    const seconds = now / 1000;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    /* The sky's own colour. */
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, rgb(stops[0]));
    sky.addColorStop(0.42, rgb(stops[1]));
    sky.addColorStop(0.78, rgb(stops[2]));
    sky.addColorStop(1, rgb(stops[3]));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const dim = (quiet ? 0.82 : 1) * (lights === "full" ? 1.08 : 1);
    /* Night vision: the faint stars first, the band after them. */
    const faint = day ? 1 : 0.16 + 0.84 * adapt;
    const bandUp = day ? 1 : adapt * adapt * (3 - 2 * adapt);

    /* The faint stars and the Milky Way. */
    if (mode === "room") {
      ctx.save();
      ctx.translate(pole.x, pole.y);
      ctx.rotate(turned);
      if (band) {
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = (day ? 0.16 : 0.92) * dim * bandUp * (0.94 + breath * 0.06);
        const size = far ? far.width / dpr : 0;
        ctx.drawImage(band, -size / 2, -size / 2, size, size);
        ctx.globalCompositeOperation = "source-over";
      }
      if (far) {
        ctx.globalAlpha = (day ? 0.3 : 1) * dim * faint;
        const size = far.width / dpr;
        ctx.drawImage(far, -size / 2, -size / 2, size, size);
      }
      ctx.restore();
      if (trail && !day) {
        ctx.globalAlpha = 0.9;
        ctx.drawImage(trail, 0, 0, w, h);
      }
    } else {
      if (far) {
        const m = shift(0.03);
        ctx.globalAlpha = (day ? 0.28 : 1) * dim * faint;
        ctx.drawImage(far, m.x - pad, m.y - pad, w + pad * 2, h + pad * 2);
        /* Moving fast, the faintest stars stretch a little. */
        const stretch = motion ? clamp(Math.abs(velocity) * 0.012, 0, 16) : 0;
        if (stretch > 1.2) {
          ctx.globalAlpha *= 0.4;
          ctx.drawImage(far, m.x - pad, m.y - pad - stretch, w + pad * 2, h + pad * 2);
          ctx.drawImage(far, m.x - pad, m.y - pad + stretch, w + pad * 2, h + pad * 2);
        }
      }
      if (band) {
        const m = shift(0.055);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = (day ? 0.14 : 0.95) * dim * bandUp * (0.93 + breath * 0.07);
        ctx.drawImage(band, m.x - pad, m.y - pad, w + pad * 2, h + pad * 2);
        ctx.globalCompositeOperation = "source-over";
      }
    }

    if (rainbow && !quiet) drawAurora(seconds, day);

    /* The figures' lines. */
    for (const f of figs) {
      if (f.total === 0) continue;
      const chosen = focus === f.key;
      ctx.globalAlpha = 1;
      ctx.lineCap = "round";
      /* Each figure is always there, very faintly, so the sky can be read. The Hitchhiker stays hidden until found. */
      if (f.key !== "hitchhiker" && !quiet) {
        ctx.lineWidth = 1;
        ctx.strokeStyle = day ? "rgba(22,28,52,0.22)" : "rgba(232,228,216,0.17)";
        ctx.beginPath();
        for (const [i, j] of f.lines) {
          const a = at(stars[i]);
          const b = at(stars[j]);
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
        }
        ctx.stroke();
      }
      if (f.drawn <= 0.002) continue;
      ctx.lineWidth = chosen ? 1.5 : 1;
      ctx.strokeStyle = day
        ? `rgba(22,28,52,${chosen ? 0.72 : 0.44})`
        : chosen
          ? "rgba(248,217,168,0.92)"
          : "rgba(232,228,216,0.6)";
      let left = f.drawn * f.total;
      ctx.beginPath();
      for (let i = 0; i < f.lines.length && left > 0; i++) {
        const a = at(stars[f.lines[i][0]]);
        const b = at(stars[f.lines[i][1]]);
        const part = Math.min(1, left / Math.max(1, f.lengths[i]));
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(a.x + (b.x - a.x) * part, a.y + (b.y - a.y) * part);
        left -= f.lengths[i];
      }
      ctx.stroke();
    }

    /* The bright stars. */
    for (const s of stars) {
      const p = at(s);
      if (p.x < -40 || p.x > w + 40 || p.y < -40 || p.y > h + 40) continue;
      const twinkle = motion && !quiet ? 0.82 + 0.18 * Math.sin(seconds * s.speed + s.phase) : 0.94;
      const lit = s.lit;
      const road = s.figure === "hitchhiker";
      const shown = road ? 0.35 + (figs.find((f) => f.key === "hitchhiker")?.drawn ?? 0) * 0.65 + lit : 1 + lit * 0.6;
      const dayFade = day ? clamp(1.25 - s.mag * 0.36, 0.12, 0.9) : 1;
      const a = clamp(s.alpha * twinkle * shown * dayFade * dim, 0, 1);
      const size = (s.r * 8 + lit * 18) * (0.94 + breath * 0.1);
      ctx.globalCompositeOperation = day ? "source-over" : "lighter";
      ctx.globalAlpha = a * (day ? 0.85 : 0.9);
      ctx.drawImage(s.warm ? glow.warm : s.mag < 1.2 ? glow.cool : glow.white, p.x - size / 2, p.y - size / 2, size, size);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = clamp(a + 0.15, 0, 1);
      ctx.fillStyle = "#fffdf6";
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.6, s.r * 0.55), 0, TAU);
      ctx.fill();
    }

    drawSirius(now, breath, day, quiet);

    /* Names, when they are wanted, or for the figure brought forward. */
    ctx.globalCompositeOperation = "source-over";
    ctx.font = '500 12px var(--font-text-face), "Hanken Grotesk", system-ui, sans-serif';
    ctx.textBaseline = "middle";
    for (const f of figs) {
      const showing = names || focus === f.key;
      if (!showing || f.lead < 0) continue;
      const p = at(stars[f.lead]);
      if (p.x < 0 || p.x > w) continue;
      ctx.globalAlpha = focus === f.key ? 0.95 : 0.62;
      ctx.fillStyle = day ? "rgba(15,19,33,1)" : "rgba(244,237,221,1)";
      const label = f.name;
      const width = ctx.measureText(label).width;
      const x = p.x + 14 + width > w - 8 ? p.x - 14 - width : p.x + 14;
      ctx.fillText(label, x, p.y + 1);
    }
    ctx.globalAlpha = 1;
  }

  function drawSirius(now: number, breath: number, day: boolean, quiet: boolean) {
    const f = figs.find((x) => x.key === "sirius");
    if (!f || f.lead < 0) return;
    const s = stars[f.lead];
    const p = at(s);
    if (p.x < -80 || p.x > w + 80 || p.y < -80 || p.y > h + 80) return;
    const flash = flashing && flashing.key === "sirius" && now < flashing.until ? (flashing.until - now) / 2600 : 0;
    const big = (w >= 900 ? 96 : 68) * (0.9 + breath * 0.16) * (1 + flash * 0.9) * (lights === "full" ? 1.12 : 1);

    /* Its colour flickers: most of the time white, and now and then one clear colour of the spectrum. */
    if (motion && !quiet && now > sparkle.until) {
      const often = rainbow || flash > 0 ? 0.92 : 0.5;
      sparkle = {
        colour: Math.random() < often ? SPECTRUM[Math.floor(Math.random() * SPECTRUM.length)] : "",
        until: now + (flash > 0 ? 60 : 70 + Math.random() * 150),
      };
    }
    const colour = motion && !quiet ? sparkle.colour : "";

    ctx.globalCompositeOperation = day ? "source-over" : "lighter";
    ctx.globalAlpha = day ? 0.9 : 0.95;
    ctx.drawImage(glow.cool, p.x - big / 2, p.y - big / 2, big, big);
    if (colour) {
      const r = big * 0.42;
      const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      halo.addColorStop(0, `${colour}cc`);
      halo.addColorStop(0.5, `${colour}44`);
      halo.addColorStop(1, `${colour}00`);
      ctx.globalAlpha = day ? 0.6 : 0.8;
      ctx.fillStyle = halo;
      ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    }
    /* Four fine rays, as a bright star shows through any lens. */
    const ray = big * (0.5 + s.lit * 0.2);
    ctx.lineCap = "round";
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.12;
      const grad = ctx.createLinearGradient(p.x, p.y, p.x + Math.cos(a) * ray, p.y + Math.sin(a) * ray);
      const tint = colour && flash > 0 ? SPECTRUM[(i + Math.floor(now / 90)) % SPECTRUM.length] : colour || "#fff6e4";
      grad.addColorStop(0, `${tint}${day ? "cc" : "dd"}`);
      grad.addColorStop(1, `${tint}00`);
      ctx.strokeStyle = grad;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(a) * ray, p.y + Math.sin(a) * ray);
      ctx.stroke();
    }
    if (flash > 0) {
      /* The find: its whole spectrum at once, as rings. */
      for (let i = 0; i < SPECTRUM.length; i++) {
        ctx.globalAlpha = flash * 0.7;
        ctx.strokeStyle = SPECTRUM[i];
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, big * (0.3 + i * 0.09) * (1.4 - flash * 0.5), 0, TAU);
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.3, 0, TAU);
    ctx.fill();
  }

  /* Rainbow Warriors: ribbons of colour lying along the Milky Way. */
  function drawAurora(seconds: number, day: boolean) {
    const m = mode === "room" ? { x: 0, y: 0 } : shift(0.055);
    const { x, y, dx, dy } = bandLine;
    const nx = -dy;
    const ny = dx;
    const reach = Math.hypot(w, h);
    ctx.save();
    if (mode === "room") {
      ctx.translate(pole.x, pole.y);
      ctx.rotate(turned);
      ctx.translate(-pole.x, -pole.y);
    }
    ctx.globalCompositeOperation = day ? "source-over" : "lighter";
    ctx.lineCap = "round";
    for (let k = 0; k < 3; k++) {
      const start = { x: x - dx * reach + m.x, y: y - dy * reach + m.y };
      const end = { x: x + dx * reach + m.x, y: y + dy * reach + m.y };
      const grad = ctx.createLinearGradient(start.x, start.y, end.x, end.y);
      SPECTRUM.forEach((c, i) => grad.addColorStop((i + ((seconds * 0.03 + k * 0.2) % 1)) / SPECTRUM.length % 1, c));
      ctx.strokeStyle = grad;
      for (const [width, alpha] of [
        [46, 0.05],
        [22, 0.08],
        [7, 0.13],
      ] as const) {
        ctx.lineWidth = width;
        ctx.globalAlpha = alpha * (day ? 0.9 : 1);
        ctx.beginPath();
        for (let t = -reach; t <= reach; t += 28) {
          const wave =
            Math.sin(t * 0.0042 + seconds * (motion ? 0.34 : 0) + k * 2.1) * 54 +
            Math.sin(t * 0.011 - seconds * (motion ? 0.21 : 0) + k) * 18 +
            (k - 1) * 46;
          const px = x + dx * t + nx * wave + m.x;
          const py = y + dy * t + ny * wave + m.y;
          if (t === -reach) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /* The Room: each bright star leaves the arc it has travelled. */
  function stamp(from: number, to: number) {
    if (!trail) {
      trail = document.createElement("canvas");
      trail.width = Math.round(w * dpr);
      trail.height = Math.round(h * dpr);
    }
    const g = trail.getContext("2d")!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.lineCap = "round";
    g.lineWidth = 0.9;
    const line = (x: number, y: number, a: number) => {
      const p0 = turnAbout(x, y, from);
      const p1 = turnAbout(x, y, to);
      if (p1.x < -20 || p1.x > w + 20 || p1.y < -20 || p1.y > h + 20) return;
      g.strokeStyle = `rgba(255,246,228,${a})`;
      g.beginPath();
      g.moveTo(p0.x, p0.y);
      g.lineTo(p1.x, p1.y);
      g.stroke();
    };
    for (const s of stars) line(s.x, s.y, 0.2 + s.alpha * 0.4);
    for (const t of trailers) line(pole.x + t.x, pole.y + t.y, t.a);
  }

  function step(now: number) {
    if (!alive) return;
    raf = requestAnimationFrame(step);
    if (document.hidden) return;
    const dt = Math.min(0.1, (now - (last || now)) / 1000);
    last = now;

    /* The pointer leans the whole sky a little; it eases there and back. */
    const wantX = pointer && motion ? pointer.x / Math.max(1, w) - 0.5 : 0;
    const wantY = pointer && motion ? pointer.y / Math.max(1, h) - 0.5 : 0;
    lean.x += (wantX - lean.x) * Math.min(1, dt * 3);
    lean.y += (wantY - lean.y) * Math.min(1, dt * 3);

    /* The sky slides to bring the chosen figure forward, and back when it is let go. */
    let moving = false;
    const chosen = focus && mode === "road" ? figs.find((f) => f.key === focus) : null;
    const wide = w >= 900;
    const wantPanX = chosen ? clamp(((wide ? w * 0.68 : w * 0.5) - chosen.cx) * 0.7, -pad * 0.8, pad * 0.8) : 0;
    const wantPanY = chosen ? clamp(((wide ? h * 0.42 : h * 0.26) - chosen.cy) * 0.7, -pad * 0.7, pad * 0.7) : 0;
    if (Math.abs(wantPanX - pan.x) > 0.3 || Math.abs(wantPanY - pan.y) > 0.3) {
      const k = motion ? Math.min(1, dt * 2.2) : 1;
      pan.x += (wantPanX - pan.x) * k;
      pan.y += (wantPanY - pan.y) * k;
      moving = true;
    }

    /* Lines draw themselves in, and let go more slowly. */
    for (const f of figs) {
      const want = focus === f.key || hover === f.key || (allLines && f.key !== "hitchhiker") ? 1 : 0;
      if (Math.abs(want - f.drawn) > 0.002) {
        f.drawn += (want - f.drawn) * Math.min(1, dt * (want ? 2.6 : 1.4));
        moving = true;
      } else f.drawn = want;
    }
    for (const s of stars) {
      const answered = answering !== null && s.figure !== null && ((s.degree - answering) % 5 + 5) % 5 === 0;
      const want = answered ? 1 : s.figure && (s.figure === focus || s.figure === hover) ? 0.45 : 0;
      if (Math.abs(want - s.lit) > 0.004) {
        s.lit += (want - s.lit) * Math.min(1, dt * 4);
        moving = true;
      } else s.lit = want;
    }

    if (mode === "room" && motion) {
      /* One full turn in an hour: a long exposure, speeded up to fit a stay. */
      const next = turned + dt * ((TAU / 3600) * 1);
      if (sitting && now - lastStamp > 400) {
        stamp(lastStampAngle, next);
        lastStampAngle = next;
        lastStamp = now;
      }
      turned = next;
      moving = true;
    }

    const breathing = motion || lights === "down";
    const busy = moving || now < activeUntil || (flashing !== null && now < flashing.until);
    if (!breathing && !busy && !dirty) return;
    /* Nothing asking for attention: draw every other frame, and the breath is still smooth. */
    if (!busy && !dirty) {
      skip = !skip;
      if (skip) return;
    }
    dirty = false;
    draw(now);
  }

  const wake = () => {
    activeUntil = performance.now() + 1200;
  };

  const sky: Sky = {
    resize() {
      build();
    },
    setScheme(next) {
      scheme = next;
      readScheme();
      dirty = true;
    },
    setAdapt(level) {
      adapt = clamp(level, 0, 1);
      if (!motion) draw(performance.now());
    },
    setLights(next) {
      lights = next;
      dirty = true;
    },
    setRainbow(on) {
      rainbow = on;
      dirty = true;
    },
    setNames(on) {
      names = on;
      dirty = true;
    },
    setMotion(on) {
      motion = on;
      dirty = true;
    },
    setScroll(y, v) {
      scrollY = y;
      velocity = v;
      wake();
    },
    setPointer(x, y) {
      pointer = x === null || y === null ? null : { x, y };
      const key = pointer ? sky.figureAt(pointer.x, pointer.y) : null;
      if (key !== hover) {
        hover = key;
        sky.onHover?.(key);
      }
      wake();
    },
    setFocus(key) {
      focus = key;
      wake();
    },
    setAllLines(on) {
      allLines = on;
      wake();
    },
    setMode(next) {
      if (next === mode) return;
      mode = next;
      turned = 0;
      build();
    },
    beginSit() {
      sitting = true;
      lastStamp = performance.now();
      lastStampAngle = turned;
      trail = null;
    },
    endSit() {
      sitting = false;
    },
    flash(key) {
      flashing = { key, until: performance.now() + 2600 };
      wake();
    },
    answer(degree) {
      answering = degree;
      wake();
    },
    hit(x, y) {
      let best: StarHit | null = null;
      let near = 26;
      for (const s of stars) {
        if (!s.figure) continue;
        const p = at(s);
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < near) {
          near = d;
          best = { figure: s.figure, star: s.id, degree: s.degree, pan: clamp((p.x / Math.max(1, w)) * 2 - 1, -1, 1), x: p.x, y: p.y };
        }
      }
      return best;
    },
    figureAt(x, y) {
      let best: string | null = null;
      let near = Infinity;
      for (const f of figs) {
        if (f.stars.length === 0) continue;
        const c = mode === "room" ? turnAbout(f.cx, f.cy, turned) : { x: f.cx + shift(0.085).x, y: f.cy + shift(0.085).y };
        const d = Math.hypot(c.x - x, c.y - y);
        if (d < f.radius + 36 && d < near) {
          near = d;
          best = f.key;
        }
      }
      return best;
    },
    degreesOf(key) {
      const f = figs.find((x) => x.key === key);
      if (!f) return [];
      const seen: number[] = [];
      const order: number[] = [];
      for (const [a, b] of f.lines) {
        for (const i of [a, b]) {
          if (seen.includes(i)) continue;
          seen.push(i);
          order.push(stars[i].degree);
        }
      }
      return order;
    },
    where(key) {
      const f = figs.find((x) => x.key === key);
      if (!f || f.lead < 0) return null;
      return at(stars[f.lead]);
    },
    onHover: null,
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
    },
  };

  build();
  readScheme();
  raf = requestAnimationFrame(step);
  return sky;
}
