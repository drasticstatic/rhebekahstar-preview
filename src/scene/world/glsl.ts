/*
 * The pieces of shader that every part of the world shares, and the one set
 * of numbers they all read (so the sky, the land, the road and the water
 * agree about the hour, the lamps and the air).
 */
import { Color, Matrix4, Vector3, Vector4, type IUniform, type Texture } from "three";

export type Uniforms = Record<string, IUniform>;

/** One object per value, handed by reference to every material that needs it. */
export function makeShared() {
  return {
    uTime: { value: 0 },
    uBreath: { value: 0 },
    uDay: { value: 0 },
    uDawn: { value: 0 },
    uAdapt: { value: 0 },
    uRich: { value: 0.5 },
    /* the sky's own colours, as light */
    uZen: { value: new Color() },
    uHor: { value: new Color() },
    uAir: { value: new Color() },
    uDawnCol: { value: new Color() },
    uDawnWarm: { value: new Color() },
    uDawnDir: { value: new Vector3(0, 0, -1) },
    uDayZen: { value: new Color() },
    uDayMid: { value: new Color() },
    uDayHor: { value: new Color() },
    uDayPearl: { value: new Color() },
    uDayHaze: { value: new Color() },
    /* the air */
    uFog: { value: 0.00035 },
    uMist: { value: new Vector4(0, 0, 8, 0) }, // density, base height, thickness, glow
    uMistCol: { value: new Color() },
    /* the land's own light */
    uAmbient: { value: new Color() },
    uSkyLight: { value: new Color() },
    uLand: { value: 1 },
    /* metres the land has fallen away from the road (hour two) */
    uSink: { value: 0 },
    /* how wet the road looks, and the size of a device pixel on a CSS pixel */
    uWet: { value: 1 },
    uPx: { value: 1 },
    /* the lamps */
    uLampPos: { value: [new Vector3(), new Vector3()] },
    uLampFwd: { value: new Vector3(0, 0, -1) },
    uLampRight: { value: new Vector3(1, 0, 0) },
    uLampUp: { value: new Vector3(0, 1, 0) },
    uLampCol: { value: new Color(0, 0, 0) },
    uLampShape: { value: new Vector4(0.035, 0.03, 0.42, 0.3) },
    /* the car: where it is, its door, the light inside */
    uCarInv: { value: new Matrix4() },
    uCarSolid: { value: 1 },
    uCarBox: { value: new Vector4(1.05, 3.3, -0.15, 0) }, // half width, half length, middle z
    uCabinCol: { value: new Color(0, 0, 0) },
    uDoorOpen: { value: 0 },
    uDoorSrc: { value: new Vector3(-0.2, 1.22, 0.85) },
    uDoorBox: { value: new Vector4(0.3, 1.4, 0.36, 1.34) }, // front z, hinge z, sill y, top y
    uDoorX: { value: -1.03 },
    uDoorLen: { value: 1.1 },
    /* 1 where the world draws the door's light and the car's shade on the ground itself; 0 when the car brings its own */
    uGroundDoor: { value: 1 },
    uGroundShade: { value: 1 },
    /* noise, made in code */
    uNoise: { value: null as Texture | null },
  } satisfies Uniforms;
}
export type Shared = ReturnType<typeof makeShared>;

export const NOISE_GLSL = /* glsl */ `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
vec3 hash33(vec3 p3) {
  p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yxx) * p3.zyx);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    s += a * vnoise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 11.7;
    a *= 0.5;
  }
  return s / 0.96875;
}
float fbm3(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    s += a * vnoise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 5.3;
    a *= 0.5;
  }
  return s / 0.875;
}
float ridged(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  float prev = 1.0;
  for (int i = 0; i < 5; i++) {
    float n = 1.0 - abs(vnoise(p) * 2.0 - 1.0);
    n *= n;
    s += a * n * prev;
    prev = n;
    p = mat2(1.7, 1.1, -1.1, 1.7) * p + 3.1;
    a *= 0.5;
  }
  return s / 0.96875;
}
`;

/*
 * The sky without its stars: the night's gradient, the airglow, the first
 * blue of dawn, and the morning. The land uses the same sums for its haze, so
 * a far hill fades into exactly the sky that is behind it.
 */
export const SKY_GLSL = /* glsl */ `
uniform float uDay;
uniform float uDawn;
uniform vec3 uZen;
uniform vec3 uHor;
uniform vec3 uAir;
uniform vec3 uDawnCol;
uniform vec3 uDawnWarm;
uniform vec3 uDawnDir;
uniform vec3 uDayZen;
uniform vec3 uDayMid;
uniform vec3 uDayHor;
uniform vec3 uDayPearl;
uniform vec3 uDayHaze;

float airmass(float up) {
  return 1.0 / (up + 0.025 * exp(-11.0 * up));
}
vec3 skyBase(vec3 d) {
  float up = clamp(d.y, 0.0, 1.0);
  float toward = dot(normalize(d.xz + vec2(1e-5)), uDawnDir.xz);
  /* night: near black overhead, lifting to ink at the horizon */
  float h = 1.0 - up;
  float h2 = h * h;
  vec3 night = mix(uZen, uHor, h2 * h * sqrt(h));
  /* airglow: a thin shining layer high up, seen edge-on near the horizon and dimmed again by the thick air at the very bottom */
  float layer = 1.0 / sqrt(1.0 - 0.9723 * (1.0 - up * up)) - 1.0;
  night += uAir * layer * exp(-0.2 * (airmass(up) - 1.0));
  /* the first blue: low, ahead, and wide */
  float side = 0.22 + 0.78 * pow(max(toward * 0.5 + 0.5, 0.0), 2.4);
  night += uDawnCol * side * (exp(-up / 0.13) + 0.25 * exp(-up / 0.42));
  night += uDawnWarm * pow(max(toward, 0.0), 5.0) * exp(-up / 0.04);
  /* morning */
  /* gold at the horizon, rose just above it, then a pearl grey, then blue-grey: the rose never meets the blue, so nothing goes lilac */
  float sun = max(toward * 0.5 + 0.5, 0.0);
  float low = mix(0.6, 1.25, sun);
  vec3 day = mix(uDayHor, uDayMid, smoothstep(0.0, 0.1 * low, up));
  day = mix(day, uDayPearl, smoothstep(0.05 * low, 0.26 * low, up));
  day = mix(day, uDayZen, smoothstep(0.16, 0.5, up));
  day *= mix(0.86, 1.0, sun) + 0.36 * pow(sun, 6.0) * exp(-up / 0.2);
  return mix(night, day, uDay);
}
`;

/*
 * Light on the ground and on anything that stands on it: the two lamps, the
 * light out of the open door, the shade under the car, and the air between
 * the eye and the thing. Positions are in the frame the picture is drawn in
 * (the car near the middle).
 */
export const LIGHT_GLSL = /* glsl */ `
uniform float uTime;
uniform float uFog;
uniform vec4 uMist;
uniform vec3 uMistCol;
uniform vec3 uAmbient;
uniform vec3 uSkyLight;
uniform float uLand;
uniform vec3 uLampPos[2];
uniform vec3 uLampFwd;
uniform vec3 uLampRight;
uniform vec3 uLampUp;
uniform vec3 uLampCol;
uniform vec4 uLampShape;
uniform mat4 uCarInv;
uniform float uCarSolid;
uniform vec4 uCarBox;
uniform vec3 uCabinCol;
uniform float uDoorOpen;
uniform vec3 uDoorSrc;
uniform vec4 uDoorBox;
uniform float uDoorX;
uniform float uDoorLen;
uniform float uGroundDoor;
uniform float uGroundShade;
uniform sampler2D uNoise;

/* the shape of one beam toward a point: a hot middle aimed a little down, and a wide low flood */
float lampBeam(vec3 dir) {
  float f = dot(dir, uLampFwd);
  if (f <= 0.02) return 0.0;
  float ah = dot(dir, uLampRight) / f;
  float av = dot(dir, uLampUp) / f + uLampShape.x;
  float hw = uLampShape.z;
  float hot = exp(-(ah * ah) / (0.22 * hw * hw) - (av * av) / (2.0 * uLampShape.y * uLampShape.y));
  float flood = exp(-(ah * ah) / (2.0 * hw * hw)) * smoothstep(0.03, -0.035, av) * exp(-max(-av - 0.35, 0.0) * 2.5);
  return (hot + flood * uLampShape.w) * smoothstep(0.02, 0.22, f);
}
/* light from both lamps on a surface */
vec3 lampLight(vec3 p, vec3 n, float wrap) {
  float sum = 0.0;
  for (int i = 0; i < 2; i++) {
    vec3 toP = p - uLampPos[i];
    float d2 = dot(toP, toP);
    vec3 dir = toP * inversesqrt(max(d2, 1e-4));
    float ndl = clamp((dot(n, -dir) + wrap) / (1.0 + wrap), 0.0, 1.0);
    sum += lampBeam(dir) * ndl / (1.0 + d2 * 0.011);
  }
  return uLampCol * sum;
}
/* what a reflector sends straight back to an eye that sits near the lamps */
float lampBack(vec3 p) {
  float sum = 0.0;
  for (int i = 0; i < 2; i++) {
    vec3 toP = p - uLampPos[i];
    float d2 = dot(toP, toP);
    vec3 dir = toP * inversesqrt(max(d2, 1e-4));
    vec3 toEye = normalize(cameraPosition - p);
    float back = pow(max(dot(-dir, toEye), 0.0), 60.0);
    sum += lampBeam(dir) * back / (1.0 + d2 * 0.0018);
  }
  return sum;
}
/* the warm light that falls out of the open door, with the door itself shading its rear side */
vec3 doorLight(vec3 p, vec3 n) {
  if (uDoorOpen < 0.003) return vec3(0.0);
  vec3 q = (uCarInv * vec4(p, 1.0)).xyz;
  vec3 v = q - uDoorSrc;
  float reach = uDoorX - uDoorSrc.x;
  if (v.x > reach) return vec3(0.0);
  float t = reach / v.x;
  vec3 h = uDoorSrc + v * t;
  float soft = 0.025 + 0.11 * (1.0 - t);
  float ang = uDoorOpen * 1.2217;
  vec2 edge = vec2(uDoorX - sin(ang) * uDoorLen, uDoorBox.y - cos(ang) * uDoorLen);
  float te = reach / min(edge.x - uDoorSrc.x, -1e-3);
  float rear = min(uDoorBox.y, uDoorSrc.z + (edge.y - uDoorSrc.z) * te);
  /* the three colours leave the edge a hair apart, as light does past a bevel */
  vec3 hz = vec3(h.z) + vec3(-0.2, 0.0, 0.2) * soft;
  vec3 inZ = smoothstep(vec3(uDoorBox.x - soft), vec3(uDoorBox.x + soft), hz) * (1.0 - smoothstep(vec3(rear - soft), vec3(rear + soft), hz.zyx));
  float inY = smoothstep(uDoorBox.z - soft, uDoorBox.z + soft, h.y) * (1.0 - smoothstep(uDoorBox.w - soft, uDoorBox.w + soft * 2.0, h.y));
  float d2 = dot(v, v);
  float ndl = clamp(dot(n, -normalize(v)) * 0.85 + 0.15, 0.0, 1.0);
  return uCabinCol * inZ * inY * ndl / (0.5 + d2 * 0.3);
}
/* 1 in the open, falling toward 0 under the car */
float carShade(vec3 p) {
  vec3 q = (uCarInv * vec4(p, 1.0)).xyz;
  vec2 d = abs(q.xz - vec2(0.0, uCarBox.z)) - uCarBox.xy;
  float sd = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
  float sh = smoothstep(-0.35, 0.8, sd);
  return mix(1.0, 0.06 + 0.94 * sh, uCarSolid * uGroundShade * smoothstep(1.2, 0.0, abs(q.y)));
}
/* the air between the eye and a thing */
vec3 atmos(vec3 col, vec3 p) {
  vec3 v = p - cameraPosition;
  float d = length(v);
  vec3 dir = v / max(d, 1e-3);
  vec3 haze = skyBase(normalize(vec3(dir.x, 0.02, dir.z)));
  /* by day far land goes to a pale blue-grey, cooler than the gold sky behind it, so it stands as a soft silhouette */
  haze = mix(haze, uDayHaze, uDay * 0.94);
  float f = 1.0 - exp(-d * uFog);
  col = mix(col, haze, f);
  /* mist lies in the low ground */
  float low = exp(-max(p.y - uMist.y, 0.0) / uMist.z);
  float eyeLow = exp(-max(cameraPosition.y - uMist.y, 0.0) / uMist.z);
  float m = 1.0 - exp(-d * uMist.x * (low * 0.88 + eyeLow * 0.12));
  col = mix(col, mix(haze, uMistCol, 0.6) * (1.0 + uMist.w), m);
  /* at the very edge of the world the land is the sky's own colour, so there is no line where they meet */
  /* (low ground gives way sooner, so a plain of mist has no edge either) */
  col = mix(col, skyBase(normalize(vec3(dir.x, 0.004, dir.z))), max(smoothstep(2200.0, 5200.0, d), low * smoothstep(400.0, 3200.0, d)));
  return col;
}
`;
