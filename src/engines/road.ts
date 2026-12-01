/*
 * The road ahead, as a passenger sees it: over the long bonnet and its small
 * star, down the centre line to the place where the road meets the sky.
 *
 * The centre line streams past at the pace of the scroll. From the second
 * hour the roadside comes alive: fern fronds unroll and small lights show in
 * the banks, the way glow-worms answer the stars. In the third hour a path of
 * light draws itself down the middle of the road.
 *
 * No framework here. The page tells it how far along the ride it is.
 */
import { breathAt } from "./breath";
import { mulberry } from "@/util/prng";

export interface RoadState {
  /** How far the page has scrolled, in pixels: this is what moves the centre line. */
  travelled: number;
  /** How fast, in pixels a second. */
  speed: number;
  /** 0 to 1: how alive the roadside is (it grows through the second hour). */
  wonder: number;
  /** 0 to 1: how much of the path of light is drawn (the third hour). */
  path: number;
  /** 0 to 1: the first light at the horizon (the end of the ride). */
  dawn: number;
  scheme: "night" | "daybreak";
  lights: "down" | "dipped" | "full";
  rainbow: boolean;
  motion: boolean;
}

export interface Road {
  set(next: Partial<RoadState>): void;
  resize(): void;
  destroy(): void;
}

const SPECTRUM = ["#ff6b87", "#ffb454", "#f6ef7a", "#62e3a4", "#5cc8ff", "#b391ff"];
const TAU = Math.PI * 2;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

interface Glow {
  side: number;
  across: number;
  along: number;
  up: number;
  phase: number;
  colour: string;
}
interface Frond {
  side: number;
  across: number;
  along: number;
  size: number;
  lean: number;
}

export function createRoad(canvas: HTMLCanvasElement): Road {
  const ctx = canvas.getContext("2d")!;
  const state: RoadState = {
    travelled: 0,
    speed: 0,
    wonder: 0,
    path: 0,
    dawn: 0,
    scheme: "night",
    lights: "dipped",
    rainbow: false,
    motion: true,
    };
  let w = 0;
  let h = 0;
  let dpr = 1;
  let raf = 0;
  let alive = true;
  let dirty = true;
  let seen = false;

  /* The roadside is laid out once along a loop of road, and the loop comes round again. */
  const LOOP = 60;
  const rand = mulberry(41128);
  const glows: Glow[] = Array.from({ length: 420 }, () => ({
    side: rand() < 0.5 ? -1 : 1,
    across: 1.12 + rand() * rand() * 5.5,
    along: rand() * LOOP,
    up: rand() * 0.5,
    phase: rand() * TAU,
    colour: rand() < 0.78 ? "#9ff5e0" : SPECTRUM[Math.floor(rand() * SPECTRUM.length)],
  }));
  const fronds: Frond[] = Array.from({ length: 44 }, () => ({
    side: rand() < 0.5 ? -1 : 1,
    across: 1.14 + rand() * 1.9,
    along: rand() * LOOP,
    size: 0.8 + rand() * 0.9,
    lean: (rand() - 0.5) * 0.5,
  }));

  function fit() {
    dpr = Math.min(1.5, window.devicePixelRatio || 1);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    dirty = true;
  }

  function draw(now: number) {
    const day = state.scheme === "daybreak";
    const quiet = state.lights === "down";
    const breath = breathAt(now).level;
    const seconds = now / 1000;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (w < 2 || h < 2) return;

    /* Where the road meets the sky, and how wide it is at our feet. */
    const horizon = h * 0.3;
    const vx = w * (w >= 900 ? 0.6 : 0.5);
    const nearX = w * (w >= 900 ? 0.56 : 0.5);
    const half = Math.max(w * 0.34, 260);
    const depth = h - horizon;
    /* A point `along` the road (1 is at our feet, bigger is further) and `across` it (in road half-widths). */
    const at = (along: number, across: number, up = 0) => {
      const k = 1 / along;
      return { x: vx + (nearX - vx) * k + across * half * k, y: horizon + depth * k - up * depth * k, k };
    };

    /* Ink-blue at night; blue-grey in the morning. No purple (DESIGN.md). */
    const land = day ? [88, 100, 118] : [5, 6, 12];
    const landFar = day ? [158, 170, 186] : [12, 15, 28];
    const road = day ? [104, 112, 126] : [13, 15, 24];

    /* The first light at the horizon. */
    if (state.dawn > 0.01 || day) {
      /* A low wide glow that has faded to nothing before the top of this picture, so it meets the sky without an edge. */
      const a = day ? 0.5 : state.dawn * 0.55;
      const reach = horizon * 0.96;
      const wide = (w * 0.75) / reach;
      ctx.save();
      ctx.translate(vx, horizon);
      ctx.scale(wide, 1);
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, reach);
      glow.addColorStop(0, `rgba(248,227,180,${a})`);
      glow.addColorStop(0.4, `rgba(243,201,196,${a * 0.42})`);
      glow.addColorStop(1, "rgba(243,201,196,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(-w, -reach, w * 2, reach + 4);
      ctx.restore();
    }

    /* The far hills, and the land. */
    ctx.fillStyle = `rgb(${landFar.join(",")})`;
    ctx.beginPath();
    ctx.moveTo(0, horizon + 2);
    const ridge = [0.9, 0.62, 0.78, 0.4, 0.66, 0.3, 0.5, 0.18, 0.34, 0.1, 0.42, 0.22, 0.6, 0.36, 0.5, 0.7, 0.58, 0.95];
    ridge.forEach((r, i) => ctx.lineTo((i / (ridge.length - 1)) * w, horizon - r * h * 0.085));
    ctx.lineTo(w, horizon + 2);
    ctx.closePath();
    ctx.fill();

    const ground = ctx.createLinearGradient(0, horizon, 0, h);
    ground.addColorStop(0, `rgb(${landFar.join(",")})`);
    ground.addColorStop(0.18, `rgb(${land.join(",")})`);
    ground.addColorStop(1, `rgb(${land.map((c) => Math.round(c * 0.7)).join(",")})`);
    ctx.fillStyle = ground;
    ctx.fillRect(0, horizon, w, depth);

    /* The road. */
    const farL = at(60, -1);
    const farR = at(60, 1);
    const nearL = at(1, -1);
    const nearR = at(1, 1);
    const tar = ctx.createLinearGradient(0, horizon, 0, h);
    tar.addColorStop(0, `rgba(${road.join(",")},0.2)`);
    tar.addColorStop(0.25, `rgb(${road.join(",")})`);
    tar.addColorStop(1, `rgb(${road.map((c) => Math.round(c * 1.25)).join(",")})`);
    ctx.fillStyle = tar;
    ctx.beginPath();
    ctx.moveTo(farL.x, farL.y);
    ctx.lineTo(farR.x, farR.y);
    ctx.lineTo(nearR.x, nearR.y);
    ctx.lineTo(nearL.x, nearL.y);
    ctx.closePath();
    ctx.fill();

    /* The lamps on the road ahead. */
    if (!day) {
      const reach = state.lights === "full" ? 0.9 : quiet ? 0 : 0.55;
      if (reach > 0) {
        const pool = ctx.createRadialGradient(nearX, h * 1.02, 0, nearX, h * 1.02, depth * (0.75 + reach * 0.5));
        pool.addColorStop(0, `rgba(255,240,210,${0.2 * reach + breath * 0.02})`);
        pool.addColorStop(1, "rgba(255,240,210,0)");
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(farL.x, farL.y);
        ctx.lineTo(farR.x, farR.y);
        ctx.lineTo(nearR.x + 60, nearR.y);
        ctx.lineTo(nearL.x - 60, nearL.y);
        ctx.closePath();
        ctx.clip();
        ctx.fillStyle = pool;
        ctx.fillRect(0, horizon, w, depth);
        ctx.restore();
      }
    }

    /* Its edges. */
    ctx.strokeStyle = day ? "rgba(255,255,255,0.55)" : "rgba(226,230,238,0.3)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(farL.x, farL.y);
    ctx.lineTo(nearL.x, nearL.y);
    ctx.moveTo(farR.x, farR.y);
    ctx.lineTo(nearR.x, nearR.y);
    ctx.stroke();

    /* The centre line, streaming past. One dash and one gap is four units of road. */
    const moved = state.motion ? state.travelled * 0.014 : 0;
    const pitch = 2.7;
    const shift = ((moved % pitch) + pitch) % pitch;
    ctx.fillStyle = day ? "rgba(255,250,235,0.85)" : "rgba(243,222,190,0.7)";
    for (let i = 0; i < 24; i++) {
      const a0 = 1 + i * pitch - shift;
      const a1 = a0 + 1.15;
      if (a1 <= 1.02) continue;
      const p0 = at(Math.max(1.02, a0), 0);
      const p1 = at(a1, 0);
      const w0 = half * p0.k * 0.022;
      const w1 = half * p1.k * 0.022;
      ctx.globalAlpha = clamp(1.3 - i * 0.055, 0.12, 1);
      ctx.beginPath();
      ctx.moveTo(p0.x - w0, p0.y);
      ctx.lineTo(p0.x + w0, p0.y);
      ctx.lineTo(p1.x + w1, p1.y);
      ctx.lineTo(p1.x - w1, p1.y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    /* The roadside: fronds unrolling, and the small lights in the banks. */
    const wonder = clamp(state.wonder, 0, 1);
    if (wonder > 0.01) {
      const run = ((moved % LOOP) + LOOP) % LOOP;
      const fern = day ? "rgba(34,44,58,0.9)" : "rgba(62,92,104,0.85)";
      for (const f of fronds) {
        const along = 1 + ((((f.along - run) % LOOP) + LOOP) % LOOP) * 0.5;
        if (along > 26) continue;
        const base = at(along, f.side * f.across);
        const size = half * base.k * 0.3 * f.size;
        if (size < 3) continue;
        drawFrond(base.x, base.y, size, f.side, f.lean, wonder, fern, day);
      }
      ctx.globalCompositeOperation = day ? "source-over" : "lighter";
      for (const g of glows) {
        const along = 1.4 + ((((g.along - run) % LOOP) + LOOP) % LOOP) * 0.6;
        if (along > 36) continue;
        const p = at(along, g.side * g.across, g.up * 0.16);
        const pulse = state.motion && !quiet ? 0.6 + 0.4 * Math.sin(seconds * 0.9 + g.phase) : 0.8;
        const a = wonder * pulse * clamp(1.3 - along * 0.03, 0.2, 1) * (0.85 + breath * 0.15);
        const r = clamp(half * p.k * 0.009, 0.5, 2.6);
        ctx.globalAlpha = a * (day ? 0.55 : 0.9);
        ctx.fillStyle = state.rainbow ? SPECTRUM[Math.floor(g.phase * 0.95) % SPECTRUM.length] : g.colour;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, TAU);
        ctx.fill();
        if (!day && r > 1.2) {
          ctx.globalAlpha = a * 0.25;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r * 3.2, 0, TAU);
          ctx.fill();
        }
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }

    /* The path of light, drawing itself away down the road. */
    const path = clamp(state.path, 0, 1);
    if (path > 0.005) {
      const far = 1 + path * path * 59;
      ctx.lineCap = "round";
      ctx.globalCompositeOperation = day ? "source-over" : "lighter";
      const steps = 46;
      for (const [width, alpha] of [
        [0.11, 0.1],
        [0.045, 0.24],
        [0.014, 0.9],
      ] as const) {
        for (let i = 0; i < steps; i++) {
          const t0 = i / steps;
          const t1 = (i + 1) / steps;
          const a0 = 1.02 + (far - 1.02) * t0 * t0;
          const a1 = 1.02 + (far - 1.02) * t1 * t1;
          const p0 = at(a0, 0.5 * Math.sin(a0 * 0.16) * 0.2);
          const p1 = at(a1, 0.5 * Math.sin(a1 * 0.16) * 0.2);
          ctx.strokeStyle = state.rainbow ? SPECTRUM[i % SPECTRUM.length] : day ? "#fff6dd" : "#f8d9a8";
          ctx.globalAlpha = alpha * (0.85 + breath * 0.15);
          ctx.lineWidth = Math.max(0.6, half * p0.k * width);
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }

    /* The bonnet in front of us: long, narrowing to the nose, with the star standing at its far end. */
    const bw = Math.min(w * 0.4, 500);
    const bx = nearX;
    const top = h * 0.7;
    const tip = bw * 0.12;
    const paint = ctx.createLinearGradient(bx - bw * 0.5, 0, bx + bw * 0.5, 0);
    if (day) {
      paint.addColorStop(0, "#8a929e");
      paint.addColorStop(0.3, "#eceef0");
      paint.addColorStop(0.5, "#c6cad1");
      paint.addColorStop(0.7, "#f6f7f8");
      paint.addColorStop(1, "#8a929e");
    } else {
      paint.addColorStop(0, "#0c0e14");
      paint.addColorStop(0.28, "#8a909c");
      paint.addColorStop(0.5, "#444a56");
      paint.addColorStop(0.72, "#aeb4be");
      paint.addColorStop(1, "#0c0e14");
    }
    ctx.fillStyle = paint;
    ctx.beginPath();
    ctx.moveTo(bx - bw * 0.5, h + 2);
    ctx.bezierCurveTo(bx - bw * 0.44, h - (h - top) * 0.6, bx - bw * 0.22, top + 4, bx - tip, top);
    ctx.quadraticCurveTo(bx, top - 6, bx + tip, top);
    ctx.bezierCurveTo(bx + bw * 0.22, top + 4, bx + bw * 0.44, h - (h - top) * 0.6, bx + bw * 0.5, h + 2);
    ctx.closePath();
    ctx.fill();
    /* The night lying over it, deepest at our end. */
    const shade = ctx.createLinearGradient(0, top, 0, h);
    shade.addColorStop(0, day ? "rgba(52,62,80,0)" : "rgba(6,6,16,0.1)");
    shade.addColorStop(1, day ? "rgba(52,62,80,0.3)" : "rgba(6,6,16,0.62)");
    ctx.fillStyle = shade;
    ctx.fill();
    /* The hinge down its middle. */
    ctx.strokeStyle = day ? "rgba(30,38,54,0.4)" : "rgba(240,244,250,0.4)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx, top - 2);
    ctx.lineTo(bx, h);
    ctx.stroke();
    /* A line of the spectrum along each shoulder, where the starlight catches it. */
    if (!quiet) {
      ctx.lineWidth = 1.4;
      for (const side of [-1, 1]) {
        const sheen = ctx.createLinearGradient(bx + side * tip, top, bx + side * bw * 0.44, h);
        SPECTRUM.forEach((c, i) => sheen.addColorStop(i / (SPECTRUM.length - 1), c));
        ctx.strokeStyle = sheen;
        ctx.globalAlpha = (state.rainbow ? 0.85 : 0.36) * (0.7 + breath * 0.3);
        ctx.beginPath();
        ctx.moveTo(bx + side * (bw * 0.47), h + 2);
        ctx.bezierCurveTo(bx + side * bw * 0.42, h - (h - top) * 0.6, bx + side * bw * 0.21, top + 6, bx + side * tip, top + 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    const sx = bx;
    const sy = top - 9;
    const sr = 9 + breath * 1.5;
    ctx.fillStyle = "#fffaf0";
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU - Math.PI / 2;
      const r = i % 2 === 0 ? sr : sr * 0.24;
      ctx.lineTo(sx + Math.cos(a) * r * (i % 4 === 0 ? 1 : 0.62), sy + Math.sin(a) * r * (i % 4 === 0 ? 1 : 0.62));
    }
    ctx.closePath();
    ctx.fill();
    if (!day) {
      const halo = ctx.createRadialGradient(sx, sy, 0, sx, sy, 34);
      halo.addColorStop(0, `rgba(255,246,228,${0.35 + breath * 0.2})`);
      halo.addColorStop(1, "rgba(255,246,228,0)");
      ctx.fillStyle = halo;
      ctx.fillRect(sx - 34, sy - 34, 68, 68);
    }
  }

  /* A fern frond: a stem that is curled tight like a fist and opens as the roadside wakes. */
  function drawFrond(x: number, y: number, size: number, side: number, lean: number, open: number, colour: string, day: boolean) {
    const curl = (1 - open) * 2.6;
    ctx.strokeStyle = colour;
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(0.8, size * 0.035);
    let px = x;
    let py = y;
    let angle = -Math.PI / 2 + lean - side * 0.35;
    const joints = 14;
    ctx.beginPath();
    ctx.moveTo(px, py);
    const spine: { x: number; y: number; a: number }[] = [];
    for (let i = 0; i < joints; i++) {
      const t = i / joints;
      const step = (size / joints) * (1 - t * 0.35);
      angle += side * (0.05 + t * t * (0.12 + curl * 0.55));
      px += Math.cos(angle) * step;
      py += Math.sin(angle) * step;
      ctx.lineTo(px, py);
      spine.push({ x: px, y: py, a: angle });
    }
    ctx.stroke();
    ctx.lineWidth = Math.max(0.6, size * 0.02);
    ctx.beginPath();
    spine.forEach((s, i) => {
      const t = i / joints;
      const len = size * 0.2 * (1 - t) * open;
      if (len < 1) return;
      for (const d of [-1, 1]) {
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x + Math.cos(s.a + d * 1.15) * len, s.y + Math.sin(s.a + d * 1.15) * len);
      }
    });
    ctx.stroke();
    void day;
  }

  function step(now: number) {
    if (!alive) return;
    raf = requestAnimationFrame(step);
    if (!seen || document.hidden) return;
    /* With motion on it draws every frame, so the small lights and the breath are smooth. Otherwise only on a change. */
    if (!dirty && !state.motion && state.lights !== "down") return;
    dirty = false;
    draw(now);
  }

  /* It only works while it is on the screen. */
  const watch = new IntersectionObserver((entries) => {
    seen = entries.some((e) => e.isIntersecting);
    dirty = true;
  });
  watch.observe(canvas);

  fit();
  raf = requestAnimationFrame(step);

  return {
    set(next) {
      Object.assign(state, next);
      dirty = true;
    },
    resize: fit,
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      watch.disconnect();
    },
  };
}
