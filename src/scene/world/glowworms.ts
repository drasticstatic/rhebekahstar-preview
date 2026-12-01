/*
 * Glow-worms on the banks of the cutting: thousands of tiny, steady,
 * blue-green points an arm's length from the car window, gathered in drifts
 * and pockets the way they gather on a damp bank. A galaxy on the ground,
 * just before the land falls away and there is only the one overhead.
 *
 * They do not flicker. Each is far smaller than a pixel, so it is drawn as
 * the smallest point the eye can hold and dimmed by its distance instead.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial } from "three";
import type { Quality } from "../contract";
import { ROAD } from "../contract";
import type { Shared } from "./glsl";
import { fbm2, mulberry } from "./num";
import { PLACE, centreAt, cuttingAt, groundAt } from "./route";

const VERTEX = /* glsl */ `
attribute vec3 aWorm;
uniform float uSink;
uniform float uGlow;
uniform float uPx;
uniform float uScale;
varying vec3 vCol;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  wp.y -= uSink * smoothstep(4.7, 46.0, abs(aWorm.x));
  vec4 mv = viewMatrix * wp;
  gl_Position = projectionMatrix * mv;
  float dist = max(-mv.z, 0.3);
  /* near ones are a little larger and much brighter; far ones are dust */
  float near = clamp(30.0 / (dist * dist), 0.0, 1.0);
  float size = clamp(0.04 * uScale / dist, 1.6 * uPx, 3.8 * uPx);
  float light = uGlow * aWorm.y * (0.2 + 1.9 * near);
  vCol = mix(vec3(0.30, 1.0, 0.72), vec3(0.42, 0.95, 1.0), aWorm.z) * light;
  gl_PointSize = size;
  if (light < 0.004 || mv.z > -0.3) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vCol;
void main() {
  vec2 q = (gl_PointCoord - 0.5) * 2.0;
  float a = exp(-dot(q, q) * 3.4);
  gl_FragColor = vec4(vCol * a, 1.0);
}
`;

export const WORM_COUNT: Record<Quality, number> = { low: 4000, mid: 8000, high: 12000 };

export interface GlowWorms {
  readonly points: Points;
  set(glow: number, pixelsPerUnit: number): void;
  setBudget(fraction: number): void;
  dispose(): void;
}

export function createGlowWorms(shared: Shared, quality: Quality): GlowWorms {
  const count = WORM_COUNT[quality];
  const rand = mulberry(31337);
  const half = ROAD.width / 2;
  const position = new Float32Array(count * 3);
  const worm = new Float32Array(count * 3);
  let made = 0;
  let tries = 0;
  while (made < count && tries++ < count * 60) {
    const r = PLACE.cutIn + 5 + rand() * (PLACE.cutOut - PLACE.cutIn - 70);
    const cut = cuttingAt(r);
    if (cut < 0.3) continue;
    const side = rand() < 0.5 ? -1 : 1;
    /* on the face of the bank, from its foot to its lip */
    const a = half + 0.9 + Math.pow(rand(), 1.15) * 1.55;
    const lat = side * a;
    /* drifts: where the bank is damp there are hundreds together, and bare earth between */
    const drift = fbm2(r / 7.5 + side * 31, a * 1.9, 3, 91);
    const pocket = fbm2(r / 1.6 + side * 7, a * 5.5, 2, 93);
    if (rand() > Math.pow(Math.max(0, drift - 0.4) * 4.2, 2) * (0.25 + 1.5 * pocket * pocket)) continue;
    const y = groundAt(lat, r);
    /* a hand's breadth off the earth, so none is lost in it */
    position.set([centreAt(r) + lat - side * 0.06, y + 0.05, -r], made * 3);
    worm.set([lat, 0.35 + rand() * 0.65, rand()], made * 3);
    made++;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(position, 3));
  geometry.setAttribute("aWorm", new BufferAttribute(worm, 3));
  geometry.setDrawRange(0, made);
  const glow = { value: 0 };
  const scale = { value: 1000 };
  const material = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: { uSink: shared.uSink, uPx: shared.uPx, uGlow: glow, uScale: scale },
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  points.name = "glow-worms";
  points.renderOrder = 35;
  points.visible = false;
  return {
    points,
    set(amount, pixelsPerUnit) {
      glow.value = amount;
      scale.value = pixelsPerUnit;
      points.visible = amount > 0.004;
    },
    setBudget(fraction) {
      geometry.setDrawRange(0, Math.round(made * fraction));
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
