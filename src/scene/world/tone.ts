/*
 * The film: one tone curve (ACES filmic), written twice, once for the final
 * pass and once here in plain numbers.
 *
 * The copy in numbers is what lets a colour be chosen by how it will look on
 * the screen: fromScreen("#04050b") answers with the light the scene has to
 * give off so that, after the curve, the screen shows exactly that ink.
 */

export type RGB = [number, number, number];

const srgbToLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

export function hexToLinear(hex: string): RGB {
  const n = parseInt(hex.replace("#", ""), 16);
  return [srgbToLinear(((n >> 16) & 255) / 255), srgbToLinear(((n >> 8) & 255) / 255), srgbToLinear((n & 255) / 255)];
}

const fit = (v: number) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);

/** Scene light to screen light (both linear), the same sums as the final pass. */
export function film(c: RGB): RGB {
  const r = c[0] / 0.6;
  const g = c[1] / 0.6;
  const b = c[2] / 0.6;
  const x = fit(0.59719 * r + 0.35458 * g + 0.04823 * b);
  const y = fit(0.076 * r + 0.90834 * g + 0.01566 * b);
  const z = fit(0.0284 * r + 0.13383 * g + 0.83777 * b);
  return [
    Math.min(1, Math.max(0, 1.60475 * x - 0.53108 * y - 0.07367 * z)),
    Math.min(1, Math.max(0, -0.10208 * x + 1.10813 * y - 0.00605 * z)),
    Math.min(1, Math.max(0, -0.00327 * x - 0.07276 * y + 1.07602 * z)),
  ];
}

/** The scene light that the film turns into this screen colour. */
export function fromScreen(hex: string, gain = 1): RGB {
  const want = hexToLinear(hex);
  const x: RGB = [want[0] * 2 + 0.01, want[1] * 2 + 0.01, want[2] * 2 + 0.01];
  /* Each channel is nudged by how far off it came out, a little at a time, until the film gives the colour asked for. */
  for (let i = 0; i < 240; i++) {
    const got = film(x);
    for (let c = 0; c < 3; c++) x[c] = Math.min(60, x[c] * ((want[c] + 2e-6) / (got[c] + 2e-6)) ** 0.5);
  }
  return [x[0] * gain, x[1] * gain, x[2] * gain];
}

export const scale = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
export const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const add3 = (a: RGB, b: RGB): RGB => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** The same curve for the final pass. */
export const FILM_GLSL = /* glsl */ `
vec3 filmFit(vec3 v) {
  vec3 a = v * (v + 0.0245786) - 0.000090537;
  vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
  return a / b;
}
vec3 film(vec3 c) {
  const mat3 inM = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
  const mat3 outM = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
  c = inM * (c / 0.6);
  c = filmFit(c);
  return clamp(outM * c, 0.0, 1.0);
}
vec3 toScreen(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
`;
