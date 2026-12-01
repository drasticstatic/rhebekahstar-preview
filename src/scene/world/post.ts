/*
 * The lens and the film.
 *
 * The scene is drawn as light (bright things far brighter than white) into a
 * buffer. Then: the brightest light only (lamps, the brightest stars) is
 * spread a little, at half size, as it spreads in a lens; the film's curve
 * turns light into the screen's colours; a fine grain and a soft darkening
 * toward the corners go on last. The grain is also what keeps the dark
 * gradients of a night sky from showing steps.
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
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  type Camera,
  type WebGLRenderer,
} from "three";
import { FILM_GLSL } from "./tone";

const QUAD_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/* keep only what is bright enough to glare, with a soft start so nothing pops */
const BRIGHT_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tMap;
uniform vec2 uTexel;
uniform float uThreshold;
vec3 bright(vec2 uv) {
  vec3 c = min(texture2D(tMap, uv).rgb, vec3(60.0));
  float l = max(c.r, max(c.g, c.b));
  float soft = clamp(l - uThreshold + 0.5, 0.0, 1.0);
  soft = soft * soft * 0.5;
  float k = max(soft, l - uThreshold) / max(l, 1e-4);
  return c * k;
}
void main() {
  /* four taps, weighted against a single hot pixel so a star does not flicker as it crosses pixels */
  vec3 a = bright(vUv + uTexel * vec2(-0.5, -0.5));
  vec3 b = bright(vUv + uTexel * vec2(0.5, -0.5));
  vec3 c = bright(vUv + uTexel * vec2(-0.5, 0.5));
  vec3 d = bright(vUv + uTexel * vec2(0.5, 0.5));
  float wa = 1.0 / (1.0 + max(a.r, max(a.g, a.b)));
  float wb = 1.0 / (1.0 + max(b.r, max(b.g, b.b)));
  float wc = 1.0 / (1.0 + max(c.r, max(c.g, c.b)));
  float wd = 1.0 / (1.0 + max(d.r, max(d.g, d.b)));
  gl_FragColor = vec4((a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd), 1.0);
}
`;

const DOWN_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tMap;
uniform vec2 uTexel;
void main() {
  vec3 s = texture2D(tMap, vUv).rgb * 4.0;
  s += texture2D(tMap, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
  s += texture2D(tMap, vUv + uTexel * vec2(1.0, -1.0)).rgb;
  s += texture2D(tMap, vUv + uTexel * vec2(-1.0, 1.0)).rgb;
  s += texture2D(tMap, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  gl_FragColor = vec4(s / 8.0, 1.0);
}
`;

const UP_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tMap;
uniform sampler2D tAdd;
uniform vec2 uTexel;
uniform float uSpread;
void main() {
  vec3 s = texture2D(tMap, vUv).rgb * 4.0;
  s += texture2D(tMap, vUv + uTexel * vec2(-1.0, 0.0)).rgb * 2.0;
  s += texture2D(tMap, vUv + uTexel * vec2(1.0, 0.0)).rgb * 2.0;
  s += texture2D(tMap, vUv + uTexel * vec2(0.0, -1.0)).rgb * 2.0;
  s += texture2D(tMap, vUv + uTexel * vec2(0.0, 1.0)).rgb * 2.0;
  s += texture2D(tMap, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
  s += texture2D(tMap, vUv + uTexel * vec2(1.0, -1.0)).rgb;
  s += texture2D(tMap, vUv + uTexel * vec2(-1.0, 1.0)).rgb;
  s += texture2D(tMap, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  gl_FragColor = vec4(texture2D(tAdd, vUv).rgb + s / 16.0 * uSpread, 1.0);
}
`;

const FINAL_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tMap;
uniform sampler2D tBloom;
uniform vec2 uSize;
uniform float uBloom;
uniform float uExposure;
uniform float uFlash;
uniform vec3 uFlashCol;
uniform vec3 uFlashEdge;
uniform float uGrain;
uniform float uVignette;
uniform float uSeed;
uniform float uDim;
${FILM_GLSL}
float rnd(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
void main() {
  vec3 c = texture2D(tMap, vUv).rgb;
  c += texture2D(tBloom, vUv).rgb * uBloom;
  /* the corners fall off a little, as through a real lens */
  vec2 q = (vUv - 0.5) * vec2(uSize.x / max(uSize.x, uSize.y), uSize.y / max(uSize.x, uSize.y)) * 2.0;
  float fall = 1.0 - uVignette * smoothstep(0.35, 1.5, dot(q, q));
  c *= uExposure * fall * uDim;
  /*
   * Stepping into the car: the cabin's own light takes the frame. It is the lamp's amber, going to warm white
   * only where the eye is looking, so the frame is never a plain white; and it is over within a second of scroll.
   */
  c *= 1.0 + uFlash * uFlash * 5.0;
  c = film(c);
  vec2 fq = (vUv - vec2(0.5, 0.54)) * vec2(uSize.x / uSize.y, 1.0);
  float heart = exp(-dot(fq, fq) * 2.6);
  vec3 lampLight = mix(uFlashEdge * (0.62 + 0.38 * heart), uFlashCol, heart * heart * (0.25 + 0.6 * uFlash));
  c = mix(c, lampLight, uFlash * uFlash * (3.0 - 2.0 * uFlash));
  c = toScreen(c);
  /* grain: fine, a touch stronger in the dark; it is also the dither */
  vec2 px = vUv * uSize;
  float n = rnd(px + uSeed * vec2(17.3, 9.1)) + rnd(px * 1.37 - uSeed * vec2(5.7, 13.9)) - 1.0;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c += n * (uGrain * (0.55 + 0.45 * (1.0 - l)) + 0.6 / 255.0);
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;

export interface PostFrame {
  exposure: number;
  bloom: number;
  flash: number;
  grain: number;
  vignette: number;
  seed: number;
  dim: number;
}

export interface Post {
  /** Where the scene is drawn. */
  readonly target: WebGLRenderTarget;
  resize(width: number, height: number, samples: number): void;
  render(renderer: WebGLRenderer, frame: PostFrame): void;
  dispose(): void;
}

const LEVELS = 5;

export function createPost(renderer: WebGLRenderer, samples: number): Post {
  const floats = renderer.extensions.has("EXT_color_buffer_float") || renderer.extensions.has("EXT_color_buffer_half_float");
  const type = floats ? HalfFloatType : UnsignedByteType;
  const make = (w: number, h: number, depth: boolean, msaa: number) =>
    new WebGLRenderTarget(Math.max(1, w), Math.max(1, h), {
      type,
      format: RGBAFormat,
      depthBuffer: depth,
      stencilBuffer: depth,
      samples: msaa,
      magFilter: LinearFilter,
      minFilter: LinearFilter,
      wrapS: ClampToEdgeWrapping,
      wrapT: ClampToEdgeWrapping,
      generateMipmaps: false,
    });
  let target = make(2, 2, true, samples);
  const down: WebGLRenderTarget[] = [];
  const up: WebGLRenderTarget[] = [];
  for (let i = 0; i < LEVELS; i++) {
    down.push(make(2, 2, false, 0));
    up.push(make(2, 2, false, 0));
  }

  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const scene = new Scene();
  const geometry = new PlaneGeometry(2, 2);
  const quad = new Mesh(geometry);
  quad.frustumCulled = false;
  scene.add(quad);
  const pass = (fragmentShader: string, uniforms: ShaderMaterial["uniforms"]) =>
    new ShaderMaterial({ vertexShader: QUAD_VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: NoBlending });

  const bright = pass(BRIGHT_FRAGMENT, { tMap: { value: null }, uTexel: { value: new Vector2() }, uThreshold: { value: 1.35 } });
  const downM = pass(DOWN_FRAGMENT, { tMap: { value: null }, uTexel: { value: new Vector2() } });
  const upM = pass(UP_FRAGMENT, { tMap: { value: null }, tAdd: { value: null }, uTexel: { value: new Vector2() }, uSpread: { value: 1 } });
  const finalM = pass(FINAL_FRAGMENT, {
    tMap: { value: null },
    tBloom: { value: null },
    uSize: { value: new Vector2(1, 1) },
    uBloom: { value: 0.5 },
    uExposure: { value: 1 },
    uFlash: { value: 0 },
    /* warm white and the lamp's amber, as the screen shows them (before its curve) */
    uFlashCol: { value: new Vector3(1.0, 0.9, 0.74) },
    uFlashEdge: { value: new Vector3(0.905, 0.485, 0.155) },
    uGrain: { value: 0.012 },
    uVignette: { value: 0.3 },
    uSeed: { value: 0 },
    uDim: { value: 1 },
  });

  const draw = (r: WebGLRenderer, material: ShaderMaterial, to: WebGLRenderTarget | null) => {
    quad.material = material;
    r.setRenderTarget(to);
    r.render(scene, camera);
  };

  let width = 2;
  let height = 2;

  return {
    get target() {
      return target;
    },
    resize(w, h, msaa) {
      width = w;
      height = h;
      if (target.samples !== msaa) {
        target.dispose();
        target = make(w, h, true, msaa);
      } else {
        target.setSize(w, h);
      }
      let lw = Math.max(2, Math.round(w / 2));
      let lh = Math.max(2, Math.round(h / 2));
      for (let i = 0; i < LEVELS; i++) {
        down[i].setSize(lw, lh);
        up[i].setSize(lw, lh);
        lw = Math.max(2, Math.round(lw / 2));
        lh = Math.max(2, Math.round(lh / 2));
      }
    },
    render(r, f) {
      /* the glare: bright light only, at half size, spread through a few smaller copies and gathered back up */
      bright.uniforms.tMap.value = target.texture;
      (bright.uniforms.uTexel.value as Vector2).set(1 / width, 1 / height);
      draw(r, bright, down[0]);
      for (let i = 1; i < LEVELS; i++) {
        downM.uniforms.tMap.value = down[i - 1].texture;
        (downM.uniforms.uTexel.value as Vector2).set(1 / down[i - 1].width, 1 / down[i - 1].height);
        draw(r, downM, down[i]);
      }
      let from = down[LEVELS - 1];
      for (let i = LEVELS - 2; i >= 0; i--) {
        upM.uniforms.tMap.value = from.texture;
        upM.uniforms.tAdd.value = down[i].texture;
        (upM.uniforms.uTexel.value as Vector2).set(1 / from.width, 1 / from.height);
        upM.uniforms.uSpread.value = 0.92;
        draw(r, upM, up[i]);
        from = up[i];
      }
      finalM.uniforms.tMap.value = target.texture;
      finalM.uniforms.tBloom.value = up[0].texture;
      (finalM.uniforms.uSize.value as Vector2).set(width, height);
      finalM.uniforms.uBloom.value = f.bloom;
      finalM.uniforms.uExposure.value = f.exposure;
      finalM.uniforms.uFlash.value = f.flash;
      finalM.uniforms.uGrain.value = f.grain;
      finalM.uniforms.uVignette.value = f.vignette;
      finalM.uniforms.uSeed.value = f.seed;
      finalM.uniforms.uDim.value = f.dim;
      draw(r, finalM, null);
    },
    dispose() {
      target.dispose();
      for (const t of [...down, ...up]) t.dispose();
      geometry.dispose();
      for (const m of [bright, downM, upM, finalM]) m.dispose();
    },
  };
}

/** For anything that needs the picture's camera type without importing three's whole camera. */
export type AnyCamera = Camera;
