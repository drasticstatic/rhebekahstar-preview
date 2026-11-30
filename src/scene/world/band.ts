/*
 * The Milky Way, painted once at start-up into a texture (no picture file).
 *
 * It is laid out flat in the band's own frame: across is the way round the
 * band, up is the way off it. What is painted is light, not a gradient: the
 * crowd of far stars thick along the mid-line and swelling gold toward the
 * centre in Sagittarius, mottled into star clouds; then dust in front of it,
 * in lanes and feathers, which takes the blue first and so leaves brown.
 * By Antares, the colours of the cloud around Rho Ophiuchi. Further round,
 * the two Magellanic Clouds and the Coalsack.
 *
 * rgb: the light. a: how thick the unresolved stars are there (the sky uses
 * it to scatter its faintest points).
 */
import {
  ClampToEdgeWrapping,
  HalfFloatType,
  LinearFilter,
  Mesh,
  NoBlending,
  OrthographicCamera,
  PlaneGeometry,
  RGBAFormat,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  WebGLRenderTarget,
  type WebGLRenderer,
} from "three";
import type { Quality } from "../contract";
import { NOISE_GLSL } from "./glsl";

const BAKE_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
${NOISE_GLSL}

float vnoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float a = mix(hash13(i), hash13(i + vec3(1.0, 0.0, 0.0)), u.x);
  float b = mix(hash13(i + vec3(0.0, 1.0, 0.0)), hash13(i + vec3(1.0, 1.0, 0.0)), u.x);
  float c = mix(hash13(i + vec3(0.0, 0.0, 1.0)), hash13(i + vec3(1.0, 0.0, 1.0)), u.x);
  float d = mix(hash13(i + vec3(0.0, 1.0, 1.0)), hash13(i + vec3(1.0, 1.0, 1.0)), u.x);
  return mix(mix(a, b, u.y), mix(c, d, u.y), u.z);
}
float fbmS(vec3 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 6; i++) {
    s += a * vnoise3(p);
    p = p * 2.03 + vec3(17.1, 5.3, 9.7);
    a *= 0.5;
  }
  return s / 0.984;
}
float ridgeS(vec3 p) {
  float s = 0.0;
  float a = 0.5;
  float prev = 1.0;
  for (int i = 0; i < 6; i++) {
    float n = 1.0 - abs(vnoise3(p) * 2.0 - 1.0);
    n = n * n;
    s += a * n * prev;
    prev = n;
    p = p * 2.07 + vec3(3.1, 11.9, 7.3);
    a *= 0.5;
  }
  return s / 0.984;
}
float wrapDeg(float d) {
  return mod(d + 180.0, 360.0) - 180.0;
}
/* a soft blot at a place on the sky, sizes in degrees */
float blot(float ld, float bd, float lc, float bc, float rl, float rb) {
  float dl = wrapDeg(ld - lc) * cos(radians(bc));
  float db = bd - bc;
  return exp(-0.5 * (dl * dl / (rl * rl) + db * db / (rb * rb)));
}
/* distance in degrees from a short line on the sky */
float lineDist(float ld, float bd, vec2 a, vec2 b) {
  vec2 p = vec2(wrapDeg(ld - a.x), bd - a.y);
  vec2 ab = vec2(wrapDeg(b.x - a.x), b.y - a.y);
  float t = clamp(dot(p, ab) / dot(ab, ab), 0.0, 1.0);
  return length(p - ab * t);
}

void main() {
  float l = (vUv.x - 0.5) * 6.2831853;
  float b = (vUv.y - 0.5) * 3.1415927;
  float ld = degrees(l);
  float bd = degrees(b);
  float al = abs(ld);
  vec3 P = vec3(cos(b) * cos(l), cos(b) * sin(l), sin(b));

  /* the mid-line wanders a little */
  float wander = (fbmS(P * vec3(2.4, 2.4, 1.2) + 3.1) - 0.5) * 6.0;
  float bb = bd - wander * 0.55 - 1.1 * sin(l * 2.0 + 0.6);

  /* how much light along the band: most at the centre, a lift at Carina and at the far northern arm */
  float along = 0.075 + 0.9 * exp(-pow(al / 58.0, 1.55)) + 0.2 * exp(-pow((ld + 73.0) / 15.0, 2.0)) + 0.09 * exp(-pow((ld - 72.0) / 20.0, 2.0)) + 0.1 * exp(-pow((ld + 48.0) / 12.0, 2.0));
  float thick = 2.9 + 4.4 * exp(-pow(al / 26.0, 2.0));
  float disc = along * exp(-pow(abs(bb) / thick, 1.45));
  float veil = along * 0.1 * exp(-abs(bb) / 13.0);
  float core = 1.35 * exp(-0.5 * (ld * ld / (7.5 * 7.5) + (bd + 0.5) * (bd + 0.5) / (5.0 * 5.0))) + 0.34 * exp(-0.5 * (ld * ld / (15.0 * 15.0) + bd * bd / (8.0 * 8.0)));

  /* star clouds: the light itself is lumpy, at three sizes */
  vec3 warp = vec3(fbmS(P * 7.0 + 11.0), fbmS(P * 7.0 + 23.0), fbmS(P * 7.0 + 37.0)) - 0.5;
  float c1 = fbmS(P * vec3(10.0, 10.0, 15.0) + 7.3 + warp);
  float c2 = fbmS(P * vec3(25.0, 25.0, 33.0) + 1.7 + warp * 1.5);
  float c3 = fbmS(P * vec3(80.0, 80.0, 90.0) + 4.4);
  float clouds = (0.55 + 1.05 * smoothstep(0.3, 0.72, c1)) * (0.75 + 0.5 * c2);
  /* toward its edges the band has no outline: it thins into the field of stars */
  float edge = smoothstep(0.12, 0.7, disc / max(along, 1e-3));
  clouds = mix(1.0, clouds, edge);

  /*
   * dust: one broad lane along the mid-line, thickest toward the centre. Its
   * edge is ragged (clumps push it in and out), it is knotted inside, and it
   * has a fine grain. Round, not combed: nothing here is stretched along the band.
   */
  float laneMid = 0.7 + 3.0 * (fbmS(P * vec3(3.2, 3.2, 2.0) + 5.9) - 0.5) + 1.1 * exp(-pow(al / 30.0, 2.0));
  float laneWide = 1.25 + 2.5 * exp(-pow(al / 42.0, 2.0));
  float clump = fbmS(P * vec3(14.0, 14.0, 19.0) + warp * 1.6 + 13.0);
  float clump2 = fbmS(P * vec3(36.0, 36.0, 44.0) + warp * 2.4 + 3.0);
  float fine = fbmS(P * vec3(120.0, 120.0, 130.0) + 9.0);
  float across = abs(bb - laneMid) / laneWide;
  float body = 1.0 - smoothstep(0.25, 1.15, across + (clump - 0.5) * 1.7 + (clump2 - 0.5) * 1.3 + (fine - 0.5) * 0.9);
  float knots = smoothstep(0.4, 0.66, clump2 * 0.65 + clump * 0.35);
  float dustAlong = 0.2 + 0.8 * exp(-pow(al / 80.0, 2.0));
  float tau = dustAlong * body * (0.75 + 1.7 * knots) * (0.7 + 0.6 * fine);
  /* clouds of it that stand off the lane */
  float outlying = smoothstep(0.52, 0.74, clump * 0.5 + clump2 * 0.3 + fine * 0.2) * exp(-pow(abs(bb - laneMid) / 5.5, 2.0));
  tau += 0.6 * outlying * dustAlong * (0.5 + 1.0 * fine);
  /* and a few thin wisps */
  float wisp = ridgeS(P * vec3(26.0, 26.0, 36.0) + warp * 3.0 + 9.1);
  tau += 0.4 * smoothstep(0.42, 0.8, wisp) * exp(-pow(abs(bb) / 6.0, 2.0)) * dustAlong;
  /* feathers that climb off the lane toward Rho Ophiuchi */
  float feather = exp(-pow((ld + 2.0) / 15.0, 2.0)) * smoothstep(1.0, 6.0, bd) * (1.0 - smoothstep(9.0, 19.0, bd));
  tau += feather * 1.5 * smoothstep(0.5, 0.68, fbmS(P * vec3(19.0, 19.0, 23.0) + warp * 2.0 + 31.0)) * (0.6 + 0.8 * fine);
  /* the dark river from Rho Ophiuchi down to the band */
  /* (its course wanders, so it never shows as a ruled stroke) */
  float river = lineDist(ld + 5.0 * (clump - 0.5) + 2.0 * (clump2 - 0.5), bd + 4.0 * warp.z, vec2(-6.0, 16.0), vec2(1.5, 6.5));
  tau += 0.9 * exp(-pow(river / 1.5, 2.0)) * (0.15 + 1.7 * clump2 * fine * 1.6);
  /* the Coalsack, by the Southern Cross */
  tau += 2.6 * blot(ld, bd, -57.0, -0.4, 2.3, 2.0) * (0.55 + 0.8 * c2);

  vec3 pass = exp(-tau * vec3(0.72, 1.0, 1.5));

  /* colour of the starlight: gold at the centre, warm white along the disc, cooler in the far arms */
  vec3 discCol = mix(vec3(1.0, 0.93, 0.80), vec3(0.88, 0.93, 1.0), smoothstep(40.0, 110.0, al));
  vec3 coreCol = vec3(1.0, 0.78, 0.48);
  float grain = 0.72 + 0.56 * c3;
  vec3 light = (discCol * (disc * clouds + veil) + coreCol * core * (0.72 + 0.5 * c2)) * grain;
  float density = (disc * clouds + veil * 0.6 + core) * dot(pass, vec3(0.3333));
  vec3 col = light * pass;

  /* the cloud by Antares: blue where dust mirrors a hot star, amber round Antares itself, a little magenta of glowing gas */
  float tex = 0.45 + 1.1 * fbmS(P * 55.0 + 2.0);
  col += vec3(0.26, 0.44, 1.0) * 0.17 * blot(ld, bd, -6.4, 17.7, 1.25, 1.05) * tex;
  col += vec3(1.0, 0.60, 0.20) * 0.2 * blot(ld, bd, -8.05, 15.06, 1.5, 1.3) * tex;
  col += vec3(1.0, 0.25, 0.50) * 0.12 * blot(ld, bd, -8.8, 17.0, 1.05, 0.95) * tex;
  col += vec3(0.95, 0.22, 0.34) * 0.03 * blot(ld, bd, 6.3, 23.6, 4.6, 4.0) * tex;
  /* glowing gas along the band, small and rose: Carina, the Lagoon and its neighbours, the Cat's Paw */
  vec3 rose = vec3(1.0, 0.30, 0.42);
  col += rose * 0.42 * blot(ld, bd, -72.4, -0.6, 1.1, 0.85) * tex;
  col += rose * 0.5 * blot(ld, bd, 6.0, -1.2, 0.5, 0.38);
  col += rose * 0.3 * blot(ld, bd, 7.0, -0.3, 0.26, 0.26);
  col += rose * 0.34 * (blot(ld, bd, 15.1, -0.7, 0.32, 0.3) + blot(ld, bd, 17.0, 0.8, 0.32, 0.3));
  col += rose * 0.3 * (blot(ld, bd, -6.9, 0.8, 0.42, 0.36) + blot(ld, bd, -8.9, 0.7, 0.4, 0.34));
  /* the Magellanic Clouds */
  float lmc = blot(ld + (bd + 32.9) * 0.5, bd, -79.5, -32.9, 2.7, 1.25) + 0.42 * blot(ld, bd, -79.5, -32.9, 4.6, 3.9);
  float smc = blot(ld, bd, -57.2, -44.3, 1.9, 1.15) + 0.3 * blot(ld, bd, -57.2, -44.3, 3.0, 2.2);
  col += vec3(0.86, 0.92, 1.0) * (0.52 * lmc + 0.36 * smc) * (0.6 + 0.8 * c2) * grain;
  col += rose * 0.3 * blot(ld, bd, -80.6, -31.7, 0.3, 0.3);
  density += 0.5 * lmc + 0.35 * smc;

  gl_FragColor = vec4(max(col, 0.0), clamp(density * 0.75, 0.0, 1.0));
}
`;

const QUAD_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const BAND_SIZE: Record<Quality, [number, number]> = { low: [1024, 512], mid: [2048, 1024], high: [2048, 1024] };

/** Paint the band. The texture wraps round the sky, and never repeats up and down. */
export function bakeBand(renderer: WebGLRenderer, quality: Quality): WebGLRenderTarget {
  const [w, h] = BAND_SIZE[quality];
  const floats = renderer.capabilities.isWebGL2 && renderer.extensions.has("EXT_color_buffer_float");
  const target = new WebGLRenderTarget(w, h, {
    type: floats ? HalfFloatType : UnsignedByteType,
    format: RGBAFormat,
    depthBuffer: false,
    stencilBuffer: false,
    magFilter: LinearFilter,
    minFilter: LinearFilter,
    wrapS: RepeatWrapping,
    wrapT: ClampToEdgeWrapping,
    generateMipmaps: false,
  });
  const scene = new Scene();
  const material = new ShaderMaterial({ vertexShader: QUAD_VERTEX, fragmentShader: BAKE_FRAGMENT, depthTest: false, depthWrite: false, blending: NoBlending });
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  scene.add(quad);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  renderer.setRenderTarget(before);
  quad.geometry.dispose();
  material.dispose();
  return target;
}
