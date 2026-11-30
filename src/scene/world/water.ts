/*
 * The lake at the end of the road: still water that mirrors the sky.
 *
 * It mirrors the sky's own light by working out, for each point of water,
 * which way a ray leaves it, and asking the sky for that way (the same sums
 * the dome uses). The far hills and ranges are mirrored as a dark shape, from
 * a skyline measured once at start-up. The stars themselves are drawn a
 * second time, upside down, only where the water is (the water marks the
 * picture for them).
 */
import {
  AlwaysStencilFunc,
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  Matrix3,
  Mesh,
  RedFormat,
  RepeatWrapping,
  ReplaceStencilOp,
  ShaderMaterial,
  type Texture,
} from "three";
import { LIGHT_GLSL, NOISE_GLSL, SKY_GLSL, type Shared, type Uniforms } from "./glsl";
import { RANGES, landUniforms, rangeHeight } from "./land";
import { TAU } from "./num";
import { LAKE, PLACE, centreAt, groundAt } from "./route";
import { SKY_LIT_GLSL } from "./sky";

const VERTEX = /* glsl */ `
varying vec3 vPos;
varying vec3 vRoute;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vPos = wp.xyz;
  vRoute = position;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vPos;
varying vec3 vRoute;
uniform mat3 uDomeInv;
uniform sampler2D uSkyline;
uniform float uYaw;
${NOISE_GLSL}
${SKY_GLSL}
${SKY_LIT_GLSL}
${LIGHT_GLSL}
void main() {
  vec3 v = normalize(vPos - cameraPosition);
  /* nearly still: the faintest long swell, enough to tell water from sky */
  vec2 swell = texture2D(uNoise, vRoute.xz * 0.013 + uTime * 0.002).gb - 0.5;
  vec2 fine = texture2D(uNoise, vRoute.xz * 0.11 - uTime * 0.004).ba - 0.5;
  vec3 n = normalize(vec3(swell.x * 0.012 + fine.x * 0.004, 1.0, swell.y * 0.012 + fine.y * 0.004));
  vec3 r = reflect(v, n);
  r.y = abs(r.y) + 0.002;
  r = normalize(r);
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(-v, n), 0.0), 5.0);
  vec3 sky = skyLit(r, uDomeInv * r, 0.0);
  /* the land beyond, upside down: a dark shape with the haze of distance on it */
  float az = atan(r.x, -r.z) + uYaw;
  float landTop = texture2D(uSkyline, vec2(az / 6.2831853 + 0.5, 0.5)).r;
  float inLand = 1.0 - smoothstep(landTop - 0.004, landTop + 0.004, asin(r.y));
  vec3 haze = skyBase(normalize(vec3(r.x, 0.02, r.z)));
  vec3 landCol = mix(haze * 0.32, uDayHaze * 0.78, uDay);
  vec3 mirror = mix(sky, landCol, inLand);
  vec3 deep = mix(vec3(0.0015, 0.003, 0.006), vec3(0.06, 0.09, 0.1), uDay);
  vec3 col = mix(deep, mirror * 0.9, clamp(fres + 0.62, 0.0, 1.0));
  col = atmos(col, vPos);
  gl_FragColor = vec4(col, 1.0);
}
`;

/** How high the land stands above the water, seen from the lookout, all the way round. Radians, by bearing. */
function measureSkyline(): Texture {
  const steps = 720;
  const data = new Uint16Array(steps);
  /* the eye of the lookout, mirrored below the water */
  const eyeR = PLACE.stop + 7;
  const eyeX = centreAt(PLACE.stop) - 4.4;
  const eyeY = LAKE.level - 4.6;
  for (let i = 0; i < steps; i++) {
    /* a bearing in the land's own frame: 0 along the road, a quarter turn to the right */
    const az = (i / steps - 0.5) * TAU;
    const sx = Math.sin(az);
    const sr = Math.cos(az);
    let top = -0.2;
    /* water mirrors only what stands beyond it: nothing counts until the ray has crossed the lake */
    let crossed = false;
    for (let d = 12; d < 3000; d *= 1.04) {
      const r = eyeR + sr * d;
      if (r < PLACE.from || r > PLACE.to) break;
      const lat = eyeX + sx * d - centreAt(r);
      if (Math.abs(lat) > 1500) break;
      const h = groundAt(lat, r);
      if (h <= LAKE.level + 0.02) {
        crossed = true;
        continue;
      }
      if (crossed) top = Math.max(top, Math.atan2(h - eyeY, d));
    }
    /* the ranges are built round a circle of their own: bring the bearing to their count */
    const t = (((Math.atan2(-sr, sx) / TAU) % 1) + 1) % 1;
    for (const layer of RANGES) top = Math.max(top, Math.atan2(rangeHeight(layer, t) - eyeY, layer.radius));
    data[i] = DataUtils.toHalfFloat(top);
  }
  const texture = new DataTexture(data, steps, 1, RedFormat, HalfFloatType);
  texture.wrapS = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export interface Water {
  readonly mesh: Mesh;
  /** What the upside-down stars need, to stay out of the mirrored hills. */
  readonly skyline: Texture;
  readonly domeInverse: { value: Matrix3 };
  readonly yaw: { value: number };
  dispose(): void;
}

export function createWater(shared: Shared, skyLit: Uniforms): Water {
  const skyline = measureSkyline();
  const domeInverse = { value: new Matrix3() };
  const yaw = { value: 0 };
  /* a flat oval a little larger than the lake; the shore hides its edge */
  const segments = 72;
  const position = new Float32Array((segments + 1) * 3);
  const index: number[] = [];
  position.set([LAKE.x, LAKE.level, -LAKE.r], 0);
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * TAU;
    position.set([LAKE.x + Math.cos(a) * LAKE.acrossRadius * 1.3, LAKE.level, -(LAKE.r + Math.sin(a) * LAKE.alongRadius * 1.3)], (i + 1) * 3);
    index.push(0, 1 + i, 1 + ((i + 1) % segments));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  const material = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: { ...landUniforms(shared), ...skyLit, uDomeInv: domeInverse, uSkyline: { value: skyline }, uYaw: yaw },
    /* the water marks the picture, so the upside-down stars are drawn on it and nowhere else */
    stencilWrite: true,
    stencilRef: 1,
    stencilFunc: AlwaysStencilFunc,
    stencilZPass: ReplaceStencilOp,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = "lake";
  mesh.renderOrder = 800;
  return {
    mesh,
    skyline,
    domeInverse,
    yaw,
    dispose() {
      geometry.dispose();
      material.dispose();
      skyline.dispose();
    },
  };
}
