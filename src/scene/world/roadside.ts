/*
 * What stands along the road: white edge-marker posts every fifty metres,
 * each with a reflector (red on the left, white on the right); cat's-eyes
 * down the middle; and wire fences on wooden posts along both verges.
 *
 * The reflectors and cat's-eyes do what the real ones do: they send the
 * lamps' light back toward the lamps, so they shine for whoever sits in the
 * car and hardly at all for someone standing on the verge.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LineSegments,
  Matrix4,
  Points,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";
import type { Quality } from "../contract";
import { ROAD } from "../contract";
import { LIGHT_GLSL, SKY_GLSL, type Shared } from "./glsl";
import { landUniforms } from "./land";
import { mulberry } from "./num";
import { LAKE, PLACE, centreAt, cuttingAt, groundAt, headingAt, lakeReach, levelAt } from "./route";

const POST_VERTEX = /* glsl */ `
attribute vec3 aPost;
uniform float uSink;
varying vec3 vPos;
varying vec3 vN;
varying vec3 vLocal;
varying vec3 vPost;
void main() {
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  wp.y -= uSink * smoothstep(4.7, 46.0, abs(aPost.x));
  vPos = wp.xyz;
  vN = mat3(modelMatrix) * mat3(instanceMatrix) * normal;
  vLocal = position;
  vPost = aPost;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const POST_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vPos;
varying vec3 vN;
varying vec3 vLocal;
varying vec3 vPost;
${SKY_GLSL}
${LIGHT_GLSL}
void main() {
  vec3 n = normalize(vN);
  float grain = texture2D(uNoise, vec2(vLocal.x * 3.0 + vPost.z * 7.0, vLocal.y * 0.9 + vPost.z * 3.0)).b;
  vec3 alb;
  if (vPost.y > 0.5) {
    /* a marker post: white, a little weathered, darker at the foot */
    alb = vec3(0.55, 0.55, 0.52) * (0.8 + 0.3 * grain) * (0.55 + 0.45 * smoothstep(0.0, 0.25, vLocal.y));
  } else {
    /* a fence post: split timber gone grey */
    alb = vec3(0.115, 0.098, 0.082) * (0.55 + 0.9 * grain);
  }
  vec3 toSun = normalize(vec3(uDawnDir.x, 0.22, uDawnDir.z));
  vec3 light = uAmbient * 0.8 + uSkyLight * (0.3 + 0.7 * max(dot(n, toSun), 0.0));
  vec3 col = alb * (light + lampLight(vPos, n, 0.25) + doorLight(vPos, n));
  col = atmos(col, vPos);
  gl_FragColor = vec4(col, 1.0);
}
`;

const DOT_VERTEX = /* glsl */ `
attribute vec4 aDot;
uniform float uPx;
uniform float uScale;
varying vec3 vCol;
${SKY_GLSL}
${LIGHT_GLSL}
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec4 mv = viewMatrix * wp;
  gl_Position = projectionMatrix * mv;
  float dist = max(-mv.z, 0.1);
  /* its true size on the screen, but never smaller than a point the eye can hold: then dimmer instead */
  float size = aDot.x * uScale / dist;
  /* a glint, never a blob: small even when the car is right on it */
  float shown = clamp(size, 1.7 * uPx, 4.2 * uPx);
  float keep = min(1.0, (size * size) / (shown * shown) * 6.0);
  float back = lampBack(wp.xyz);
  vec3 tint = aDot.y < 0.5 ? vec3(1.0, 0.97, 0.9) : aDot.y < 1.5 ? vec3(1.0, 0.07, 0.04) : vec3(1.0, 0.98, 0.92);
  /* it brightens as the lamps find it, up to a point of light and no further */
  vec3 light = min(uLampCol * back * aDot.z * keep * 0.5, vec3(3.2));
  /* in daylight a cat's-eye is only a pale stud */
  light += tint * uSkyLight * 0.25 * step(aDot.y, 0.5) * keep;
  float l = max(light.r, max(light.g, light.b));
  vCol = atmos(tint * light, wp.xyz) - atmos(vec3(0.0), wp.xyz);
  gl_PointSize = shown * (1.0 + min(l, 3.0) * 0.07);
  if (l < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const DOT_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vCol;
void main() {
  vec2 q = (gl_PointCoord - 0.5) * 2.0;
  float r2 = dot(q, q);
  /* round, with a soft edge */
  float a = exp(-r2 * 4.4) * (1.0 - smoothstep(0.6, 1.0, r2));
  gl_FragColor = vec4(vCol * a, 1.0);
}
`;

/*
 * A lamp far down the road is smaller than a pixel, but it is still the
 * brightest thing in the night: so each lamp also gets a point of light, as a
 * star does, bright in proportion to how squarely the lamp is aimed at the eye.
 * Beside or behind the car it is nothing.
 */
const GLARE_VERTEX = /* glsl */ `
attribute float aLamp;
uniform float uPx;
varying vec3 vCol;
varying float vSize;
${SKY_GLSL}
${LIGHT_GLSL}
void main() {
  vec3 p = aLamp < 0.5 ? uLampPos[0] : uLampPos[1];
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vec3 toEye = cameraPosition - p;
  float d2 = dot(toEye, toEye);
  float beam = lampBeam(toEye * inversesqrt(max(d2, 1e-4)));
  float l = beam * 9.0 / (1.0 + d2 * 0.00035);
  vec3 light = uLampCol * l;
  float peak = max(light.r, max(light.g, light.b));
  vCol = atmos(light, p) - atmos(vec3(0.0), p);
  vSize = 5.0 + 16.0 * sqrt(clamp(peak / 400.0, 0.0, 1.0));
  gl_PointSize = vSize * uPx;
  if (peak < 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const GLARE_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vCol;
varying float vSize;
void main() {
  vec2 q = (gl_PointCoord - 0.5) * vSize;
  float r2 = dot(q, q);
  float a = exp(-r2 / 1.6) + 0.05 / (1.0 + r2 * 0.25);
  a *= 1.0 - smoothstep(vSize * 0.3, vSize * 0.5, sqrt(r2));
  gl_FragColor = vec4(min(vCol, vec3(60.0)) * a, 1.0);
}
`;

const WIRE_VERTEX = /* glsl */ `
attribute float aLat;
uniform float uSink;
varying vec3 vPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  wp.y -= uSink * smoothstep(4.7, 46.0, abs(aLat));
  vPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const WIRE_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vPos;
${SKY_GLSL}
${LIGHT_GLSL}
void main() {
  float dist = length(vPos - cameraPosition);
  /* a wire is thinner than a pixel a little way off, so it fades instead of crawling */
  float thin = clamp(14.0 / dist, 0.0, 1.0);
  vec3 toEye = normalize(cameraPosition - vPos);
  vec3 light = uAmbient * 0.6 + uSkyLight * 0.6 + lampLight(vPos, toEye, 0.6) * 1.5 + doorLight(vPos, toEye);
  vec3 col = vec3(0.30, 0.30, 0.29) * light;
  col = atmos(col, vPos);
  gl_FragColor = vec4(col, thin * (0.5 + 0.5 * uDay));
}
`;

export interface Roadside {
  readonly group: Group;
  /** The lamps as points of light, for the scene itself (they go with the car, not the land). */
  readonly glare: Points;
  /** The reflectors need to know how many pixels a metre is at a metre's distance. */
  setScale(pixelsPerUnit: number): void;
  dispose(): void;
}

export function createRoadside(shared: Shared, quality: Quality): Roadside {
  const group = new Group();
  group.name = "roadside";
  const uniforms = landUniforms(shared);
  const disposables: { dispose(): void }[] = [];
  const rand = mulberry(40026);
  const half = ROAD.width / 2;
  const m4 = new Matrix4();
  const q = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const one = new Vector3(1, 1, 1);
  const at = new Vector3();

  /* where fences run: not through the cutting, and not between the road and the lake */
  const fenced = (lat: number, r: number) => {
    if (cuttingAt(r) > 0.08) return false;
    if (lakeReach(centreAt(r) + lat, r) < 1.22) return false;
    if (lat < 0 && r > PLACE.stop - 120 && r < LAKE.r + LAKE.alongRadius) return false;
    return r > PLACE.from + 200 && r < PLACE.to - 300;
  };

  interface Post {
    lat: number;
    r: number;
    kind: number;
    height: number;
    lean: number;
    turn: number;
  }
  const posts: Post[] = [];
  /* marker posts */
  for (let r = Math.ceil((PLACE.from + 150) / 50) * 50; r < PLACE.to - 200; r += 50) {
    for (const side of [-1, 1]) {
      /* in the cutting there is no verge: the posts stand at the edge of the seal */
      const out = cuttingAt(r + 14) > 0.05 ? 0.5 : 1.25;
      posts.push({ lat: side * (half + out), r: r + 14, kind: 1, height: 1, lean: (rand() - 0.5) * 0.05, turn: 0 });
    }
  }
  /* fence posts, and the wire between each pair */
  const fenceGap = 4.6;
  const wires: number[] = [];
  const wireLat: number[] = [];
  const wireHeights = [0.26, 0.48, 0.7, 0.92, 1.12];
  for (const side of [-1, 1]) {
    let last: { x: number; y: number; z: number; lat: number } | null = null;
    for (let r = PLACE.from + 200; r < PLACE.to - 300; r += fenceGap) {
      const lat = side * (half + (side < 0 ? 13.6 : 9.4) + 0.7 * Math.sin(r / 61 + side) + (rand() - 0.5) * 0.12);
      if (!fenced(lat, r)) {
        last = null;
        continue;
      }
      const lean = (rand() - 0.5) * 0.09;
      posts.push({ lat, r, kind: 0, height: 0.96 + rand() * 0.1, lean, turn: rand() * 3 });
      const here = { x: centreAt(r) + lat, y: groundAt(lat, r), z: -r, lat };
      if (last) {
        for (const h of wireHeights) {
          wires.push(last.x, last.y + h, last.z, here.x, here.y + h, here.z);
          wireLat.push(last.lat, here.lat);
        }
      }
      last = here;
    }
  }

  {
    const g = new BoxGeometry(1, 1, 1);
    g.translate(0, 0.5, 0);
    const mesh = new InstancedMesh(g, new ShaderMaterial({ vertexShader: POST_VERTEX, fragmentShader: POST_FRAGMENT, uniforms }), posts.length);
    const extra = new Float32Array(posts.length * 3);
    posts.forEach((p, i) => {
      at.set(centreAt(p.r) + p.lat, groundAt(p.lat, p.r) - 0.05, -p.r);
      q.setFromAxisAngle(up, -headingAt(p.r) + p.turn);
      m4.compose(at, q, one);
      const size = p.kind === 1 ? new Vector3(0.1, 1.05, 0.035) : new Vector3(0.12, p.height * 1.32, 0.12);
      m4.multiply(new Matrix4().makeRotationZ(p.lean)).scale(size);
      mesh.setMatrixAt(i, m4);
      extra.set([p.lat, p.kind, rand()], i * 3);
    });
    g.setAttribute("aPost", new InstancedBufferAttribute(extra, 3));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.name = "posts";
    disposables.push(g, mesh.material as ShaderMaterial);
    group.add(mesh);
  }

  {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(wires), 3));
    g.setAttribute("aLat", new BufferAttribute(new Float32Array(wireLat), 1));
    const m = new ShaderMaterial({ vertexShader: WIRE_VERTEX, fragmentShader: WIRE_FRAGMENT, uniforms, transparent: true, depthWrite: false });
    const mesh = new LineSegments(g, m);
    mesh.frustumCulled = false;
    mesh.name = "wires";
    mesh.renderOrder = 20;
    disposables.push(g, m);
    group.add(mesh);
  }

  /* points of returned light: cat's-eyes every ten metres down the middle, and one reflector to a marker post */
  const dots: number[] = [];
  const dotInfo: number[] = [];
  const eyeGap = quality === "low" ? 20 : 10;
  for (let r = Math.ceil((PLACE.from + 150) / eyeGap) * eyeGap; r < PLACE.to - 200; r += eyeGap) {
    dots.push(centreAt(r + 6.5), levelAt(r + 6.5) + 0.02, -(r + 6.5));
    dotInfo.push(0.05, 0, 1, 0);
  }
  for (const p of posts) {
    if (p.kind !== 1) continue;
    dots.push(centreAt(p.r) + p.lat, groundAt(p.lat, p.r) + 0.86, -p.r);
    dotInfo.push(0.08, p.lat < 0 ? 1 : 2, p.lat < 0 ? 1.6 : 1.3, 0);
  }
  const dotScale = { value: 1000 };
  {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(dots), 3));
    g.setAttribute("aDot", new BufferAttribute(new Float32Array(dotInfo), 4));
    const m = new ShaderMaterial({
      vertexShader: DOT_VERTEX,
      fragmentShader: DOT_FRAGMENT,
      uniforms: { ...uniforms, uScale: dotScale },
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
    const mesh = new Points(g, m);
    mesh.frustumCulled = false;
    mesh.name = "reflectors";
    mesh.renderOrder = 30;
    disposables.push(g, m);
    group.add(mesh);
  }

  /* the two lamps, as points of light for an eye they are aimed at. These go with the car, not the ground. */
  const glare = new Points(
    new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(6), 3)).setAttribute("aLamp", new BufferAttribute(new Float32Array([0, 1]), 1)),
    new ShaderMaterial({ vertexShader: GLARE_VERTEX, fragmentShader: GLARE_FRAGMENT, uniforms, blending: AdditiveBlending, transparent: true, depthWrite: false }),
  );
  glare.frustumCulled = false;
  glare.name = "lamp-glare";
  glare.renderOrder = 40;
  disposables.push(glare.geometry, glare.material as ShaderMaterial);

  return {
    group,
    glare,
    setScale(pixelsPerUnit) {
      dotScale.value = pixelsPerUnit;
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
