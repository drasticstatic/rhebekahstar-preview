/*
 * The lamps and the star.
 *
 * A headlamp is a polished bowl behind the lens, a small hot core, and a
 * soft round glow that is only there when the lamp is seen from in front.
 * No rays, no star-shaped flare. Two plain spotlights, without shadows, put
 * the beams on the road.
 *
 * The star on the prow is eight plain points, cut like a stone so its faces
 * catch the sky, and softly lit from within.
 */

import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  ShaderMaterial,
  SpotLight,
  type Vector3Tuple,
} from "three";
import { SIZE } from "./form";
import { Soup } from "./soup";

const LAMP_COLOUR = new Color(1.0, 0.86, 0.68);
const STAR_COLOUR = new Color(1.0, 0.9, 0.74);

/** The bowl behind a lens, opening forward (toward -z). */
function bowl(cx: number, cy: number, mouth: number, radius: number, deep: number, steps: number): Soup {
  const soup = new Soup();
  const rings = 7;
  for (let k = 0; k <= rings; k++) {
    const r = (k / rings) * radius;
    const z = mouth + deep * (1 - (r / radius) * (r / radius));
    /* slope of the bowl, for the normal: it faces the mouth and the axis */
    const dz = (-2 * deep * r) / (radius * radius);
    const nl = Math.hypot(1, dz);
    for (let s = 0; s < steps; s++) {
      const a = (s / steps) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      soup.add(cx + r * ca, cy + r * sa, z, (dz / nl) * ca, (dz / nl) * sa, -1 / nl);
    }
  }
  for (let k = 0; k < rings; k++) {
    for (let s = 0; s < steps; s++) {
      const a = k * steps + s;
      const b = k * steps + ((s + 1) % steps);
      soup.face(a, b, b + steps);
      soup.face(a, b + steps, a + steps);
    }
  }
  return soup;
}

/** The light in a bowl: a hot core and a soft fall-off to the rim. Colour is brightness. */
function burn(cx: number, cy: number, z: number, radius: number, steps: number): Soup {
  const soup = new Soup();
  soup.col = [];
  const rings = [0, 0.16, 0.3, 0.5, 0.75, 1];
  const level = [1, 1, 0.42, 0.16, 0.06, 0.0];
  for (let k = 0; k < rings.length; k++) {
    for (let s = 0; s < steps; s++) {
      const a = (s / steps) * Math.PI * 2;
      soup.add(cx + rings[k] * radius * Math.cos(a), cy + rings[k] * radius * Math.sin(a), z, 0, 0, -1);
      soup.col.push(level[k], level[k], level[k]);
    }
  }
  for (let k = 0; k < rings.length - 1; k++) {
    for (let s = 0; s < steps; s++) {
      const a = k * steps + s;
      const b = k * steps + ((s + 1) % steps);
      soup.face(a, b, b + steps);
      soup.face(a, b + steps, a + steps);
    }
  }
  return soup;
}

/** Eight plain points, faceted. Long and short points alternate. It stands in the plane across the car. */
function star(centre: Vector3Tuple, long: number, short: number, waist: number, thick: number): Soup {
  const soup = new Soup();
  const rim: [number, number][] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 === 1 ? waist : i % 4 === 0 ? long : short;
    rim.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 16; i++) {
      const [ax, ay] = rim[i];
      const [bx, by] = rim[(i + 1) % 16];
      /* one flat face: centre (proud), and two points of the rim */
      const ux = ax;
      const uy = ay;
      const uz = -side * thick;
      const vx = bx;
      const vy = by;
      const vz = -side * thick;
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;
      if (nz * side < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const c = soup.add(centre[0], centre[1], centre[2] + side * thick, nx, ny, nz);
      const a = soup.add(centre[0] + ax, centre[1] + ay, centre[2], nx, ny, nz);
      const b = soup.add(centre[0] + bx, centre[1] + by, centre[2], nx, ny, nz);
      soup.face(c, a, b);
    }
  }
  /* a short stem down to the prow */
  const foot = centre[1] - long - 0.02;
  const steps = 8;
  const base = soup.count;
  for (let s = 0; s < steps; s++) {
    const a = (s / steps) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    soup.add(centre[0] + 0.0045 * ca, centre[1] - waist * 0.8, centre[2] + 0.0045 * sa, ca, 0, sa);
    soup.add(centre[0] + 0.007 * ca, foot, centre[2] + 0.007 * sa, ca, 0, sa);
  }
  for (let s = 0; s < steps; s++) {
    const a = base + s * 2;
    const b = base + ((s + 1) % steps) * 2;
    soup.face(a, b, b + 1);
    soup.face(a, b + 1, a + 1);
  }
  return soup;
}

const GLOW_VERTEX = /* glsl */ `
  attribute vec3 aCentre;
  attribute vec4 aLook;
  attribute vec4 aTint;
  varying vec2 vAt;
  varying vec3 vTint;
  void main() {
    vAt = position.xy;
    vec4 mv = modelViewMatrix * vec4(aCentre, 1.0);
    vec3 toEye = normalize(-mv.xyz);
    /* seen from in front, the glow is whole; from the side it is nearly gone; from behind there is none */
    float aimed = step(0.5, length(aLook.xyz));
    vec3 ahead = normalize((modelViewMatrix * vec4(aLook.xyz, 0.0)).xyz + vec3(0.0, 0.0, 1e-5));
    float seen = aimed > 0.5 ? smoothstep(0.0, 0.8, dot(ahead, toEye)) : 1.0;
    vTint = aTint.rgb * seen;
    /* stand a little toward the eye, so the glow is not cut by what it sits on */
    mv.xyz += toEye * aLook.w;
    mv.xy += position.xy * aTint.a;
    gl_Position = projectionMatrix * mv;
  }
`;

const GLOW_FRAGMENT = /* glsl */ `
  uniform float uLevel;
  varying vec2 vAt;
  varying vec3 vTint;
  void main() {
    float d = length(vAt);
    float soft = exp(-d * d * 7.0) * (1.0 - smoothstep(0.55, 1.0, d));
    float tight = exp(-d * d * 110.0);
    gl_FragColor = vec4(vTint * uLevel * (soft * 0.22 + tight * 0.78), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export interface Lamps {
  group: Group;
  /** The polished bowls, to be drawn with the other bright work. */
  bowls: Soup;
  /**
   * level: 0 out, 0.5 dipped, 1 full. late: 1 solid, 0 gone (the lamps and the star fade last).
   * day: 0 night, 1 daybreak. breath: 0 to 1.
   */
  set(level: number, late: number, day: number, breath: number): void;
  starMaterial: MeshStandardMaterial;
  dispose(): void;
}

export function buildLamps(tips: { left: Vector3Tuple; right: Vector3Tuple; star: Vector3Tuple; mirror: Vector3Tuple }, detail: number): Lamps {
  const group = new Group();
  group.name = "lamps";
  const steps = Math.max(12, Math.round(36 * detail));

  const bowls = new Soup();
  const burning = new Soup();
  const mouth = tips.left[2] + 0.075;
  for (const x of [-SIZE.lampX, SIZE.lampX]) {
    bowls.append(bowl(x, SIZE.lampY, mouth, SIZE.lampRadius * 0.93, 0.07, steps));
    burning.append(burn(x, SIZE.lampY, mouth - 0.004, SIZE.lampRadius * 0.9, steps));
  }
  const burnMaterial = new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false });
  burnMaterial.color.setScalar(0);
  const burnGeometry = burning.geometry();
  const burnMesh = new Mesh(burnGeometry, burnMaterial);
  burnMesh.name = "lamp-light";
  burnMesh.renderOrder = 2;
  group.add(burnMesh);

  /* the star */
  const starSoup = star(tips.star, 0.05, 0.031, 0.0135, 0.0085);
  const starMaterial = new MeshStandardMaterial({ color: 0xe6e8ee, metalness: 1, roughness: 0.16, emissive: STAR_COLOUR.clone(), emissiveIntensity: 0.3, flatShading: false });
  const starGeometry = starSoup.geometry();
  const starMesh = new Mesh(starGeometry, starMaterial);
  starMesh.name = "star";
  group.add(starMesh);

  /* the glows: a sheet each for the two lamps, the star, and the one star in the mirror, always turned to the eye */
  const sheets: { centre: Vector3Tuple; look: [number, number, number, number]; size: number }[] = [
    { centre: [tips.left[0], tips.left[1], tips.left[2] - 0.01], look: [0, 0, -1, 0.45], size: 0.28 },
    { centre: [tips.right[0], tips.right[1], tips.right[2] - 0.01], look: [0, 0, -1, 0.45], size: 0.28 },
    { centre: tips.star, look: [0, 0, 0, 0.03], size: 0.1 },
    { centre: tips.mirror, look: [0, 0, 1, 0.006], size: 0.0075 },
  ];
  const corners = [-1, -1, 1, -1, 1, 1, -1, 1];
  const pos = new Float32Array(sheets.length * 12);
  const centre = new Float32Array(sheets.length * 12);
  const look = new Float32Array(sheets.length * 16);
  const tint = new Float32Array(sheets.length * 16);
  const index: number[] = [];
  sheets.forEach((sheet, s) => {
    for (let k = 0; k < 4; k++) {
      pos.set([corners[k * 2], corners[k * 2 + 1], 0], (s * 4 + k) * 3);
      centre.set(sheet.centre, (s * 4 + k) * 3);
      look.set(sheet.look, (s * 4 + k) * 4);
      tint.set([0, 0, 0, sheet.size], (s * 4 + k) * 4);
    }
    index.push(s * 4, s * 4 + 1, s * 4 + 2, s * 4, s * 4 + 2, s * 4 + 3);
  });
  const glowGeometry = new BufferGeometry();
  glowGeometry.setAttribute("position", new BufferAttribute(pos, 3));
  glowGeometry.setAttribute("aCentre", new BufferAttribute(centre, 3));
  glowGeometry.setAttribute("aLook", new BufferAttribute(look, 4));
  const tintAttribute = new BufferAttribute(tint, 4);
  glowGeometry.setAttribute("aTint", tintAttribute);
  glowGeometry.setIndex(index);
  const glowMaterial = new ShaderMaterial({
    vertexShader: GLOW_VERTEX,
    fragmentShader: GLOW_FRAGMENT,
    uniforms: { uLevel: { value: 1 } },
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const glowMesh = new Mesh(glowGeometry, glowMaterial);
  glowMesh.name = "lamp-glow";
  glowMesh.frustumCulled = false;
  glowMesh.renderOrder = 3;
  group.add(glowMesh);

  /* the beams */
  const beams: SpotLight[] = [];
  const targets: Object3D[] = [];
  for (const [name, tip] of [
    ["beam-left", tips.left],
    ["beam-right", tips.right],
  ] as const) {
    const beam = new SpotLight(LAMP_COLOUR, 0, 90, 0.34, 1, 2);
    beam.name = name;
    beam.castShadow = false;
    beam.position.set(tip[0], tip[1], tip[2] - 0.02);
    const target = new Object3D();
    target.position.set(tip[0] * 0.85, -0.6, tip[2] - 24);
    beam.target = target;
    group.add(beam, target);
    beams.push(beam);
    targets.push(target);
  }

  return {
    group,
    bowls,
    starMaterial,
    set(level, late, day, breath) {
      const swell = 1 + 0.06 * (breath - 0.5) * 2;
      const dawn = 1 - 0.55 * day;
      const on = level * level * late * dawn;
      burnMaterial.color.setRGB(LAMP_COLOUR.r * 22 * on, LAMP_COLOUR.g * 22 * on, LAMP_COLOUR.b * 22 * on);
      glowMaterial.uniforms.uLevel.value = late;
      const lampGlow = 1.5 * on;
      const starGlow = 0.2 * swell * (1 - 0.6 * day);
      const eyes = 3.2 * swell;
      for (let k = 0; k < 8; k++) tint.set([LAMP_COLOUR.r * lampGlow, LAMP_COLOUR.g * lampGlow, LAMP_COLOUR.b * lampGlow], k * 4);
      for (let k = 8; k < 12; k++) tint.set([STAR_COLOUR.r * starGlow, STAR_COLOUR.g * starGlow, STAR_COLOUR.b * starGlow], k * 4);
      for (let k = 12; k < 16; k++) tint.set([STAR_COLOUR.r * eyes, STAR_COLOUR.g * eyes, STAR_COLOUR.b * eyes], k * 4);
      tintAttribute.needsUpdate = true;
      starMaterial.emissiveIntensity = 0.34 * swell * (1 - 0.5 * day);
      for (const beam of beams) beam.intensity = 2600 * on;
    },
    dispose() {
      burnGeometry.dispose();
      burnMaterial.dispose();
      starGeometry.dispose();
      starMaterial.dispose();
      glowGeometry.dispose();
      glowMaterial.dispose();
      for (const beam of beams) beam.dispose();
    },
  };
}
