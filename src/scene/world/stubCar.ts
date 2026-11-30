/*
 * A stand-in for the car, so every shot can be composed before the real one
 * arrives. It is a dark, smooth, car-sized shape of polished metal with the
 * planned box and anchor points, two lamps, a door that opens and a warm
 * door-shaped light behind it. It honours the whole of CarState.
 *
 * It is not a design. No part of it is meant to be seen on the site.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Material,
} from "three";
import { CAR_PLAN, type Car, type CarState, type CreateCarOptions } from "../contract";

/** One slice across the body: where along the car, half its width, its underside and its top. */
type Slice = [z: number, halfWidth: number, bottom: number, top: number];

/** A smooth skin drawn over a row of slices, closed to a point at each end. */
function loft(slices: Slice[], around = 28, power = 2.6): BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  for (const [z, w, bottom, top] of slices) {
    const mid = (bottom + top) / 2;
    const h = (top - bottom) / 2;
    for (let i = 0; i < around; i++) {
      const a = (i / around) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      position.push(Math.sign(c) * Math.pow(Math.abs(c), 2 / power) * w, mid + Math.sign(s) * Math.pow(Math.abs(s), 2 / power) * h, z);
    }
  }
  const rings = slices.length;
  for (let j = 0; j < rings - 1; j++) {
    for (let i = 0; i < around; i++) {
      const a = j * around + i;
      const b = j * around + ((i + 1) % around);
      const c = a + around;
      const d = b + around;
      index.push(a, c, b, b, c, d);
    }
  }
  /* the two ends */
  const first = slices[0];
  const last = slices[rings - 1];
  const nose = position.length / 3;
  position.push(0, (first[2] + first[3]) / 2, first[0] - 0.03);
  const tail = nose + 1;
  position.push(0, (last[2] + last[3]) / 2, last[0] + 0.03);
  for (let i = 0; i < around; i++) {
    index.push(nose, i, (i + 1) % around);
    const o = (rings - 1) * around;
    index.push(tail, o + ((i + 1) % around), o + i);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const LAMP_VERTEX = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
/* a lamp is far brighter to an eye it is pointed at than to one beside it */
const LAMP_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec3 uColour;
uniform vec3 uAhead;
uniform float uPower;
uniform float uThrow;
uniform float uOpacity;
varying vec3 vWorld;
void main() {
  vec3 toEye = normalize(cameraPosition - vWorld);
  float toward = dot(toEye, uAhead);
  float facing = max(toward, 0.0);
  /* from behind, a lamp is only a dark glass */
  float light = uPower * (0.03 + 5.0 * smoothstep(-0.15, 0.3, toward) + uThrow * pow(facing, 5.0));
  gl_FragColor = vec4(uColour * light * uOpacity, uOpacity);
}
`;

const DOORWAY_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
/* the lit inside of the car, seen through the door: warm, brightest in the middle, darker at the sill */
const DOORWAY_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec3 uColour;
uniform float uPower;
uniform float uOpacity;
varying vec2 vUv;
void main() {
  vec2 q = vUv - vec2(0.5, 0.58);
  float glow = exp(-dot(q, q) * 3.2);
  float sill = smoothstep(0.0, 0.3, vUv.y);
  gl_FragColor = vec4(uColour * uPower * (0.35 + 0.9 * glow) * (0.5 + 0.5 * sill) * uOpacity, uOpacity);
}
`;

export function createStubCar(options: CreateCarOptions): Car {
  const group = new Group();
  group.name = "stub-car";
  const state: CarState = { door: 0, lamps: 0.5, cabin: 0, ghost: 0, view: "outside", scheme: options.scheme, breath: 0 };
  const P = CAR_PLAN;
  const materials: Material[] = [];
  const geometries: BufferGeometry[] = [];

  const paint = new MeshStandardMaterial({ color: new Color("#c5cad3"), metalness: 1, roughness: 0.17 });
  const dark = new MeshStandardMaterial({ color: new Color("#08090b"), metalness: 0.1, roughness: 0.85 });
  const bright = new MeshStandardMaterial({ color: new Color("#d6d9de"), metalness: 1, roughness: 0.28 });
  materials.push(paint, dark, bright);

  /* the body: long bonnet, low tail */
  const hull = loft([
    [P.noseZ, 0.4, 0.44, 0.8],
    [P.noseZ + 0.22, 0.62, 0.35, 0.89],
    [-2.7, 0.86, 0.27, 0.96],
    [-1.7, 0.98, 0.24, 1.0],
    [-0.8, 1.02, 0.24, 1.02],
    [0.4, 1.025, 0.24, 1.0],
    [1.6, 1.02, 0.25, 0.98],
    [2.5, 0.93, 0.3, 0.92],
    [P.tailZ - 0.2, 0.72, 0.38, 0.83],
    [P.tailZ, 0.46, 0.46, 0.74],
  ]);
  const body = new Mesh(hull, paint);
  /* the closed roof */
  const top = loft(
    [
      [-0.78, 0.8, 0.9, 1.0],
      [-0.2, 0.93, 0.9, 1.32],
      [0.5, 0.97, 0.9, P.height],
      [1.5, 0.97, 0.9, P.height - 0.01],
      [2.15, 0.9, 0.9, 1.26],
      [2.6, 0.78, 0.9, 0.99],
    ],
    28,
    3.2,
  );
  const cabin = new Mesh(top, paint);
  geometries.push(hull, top);
  group.add(body, cabin);

  /* wheels */
  const tyre = new CylinderGeometry(P.wheelRadius, P.wheelRadius, 0.25, 28);
  tyre.rotateZ(Math.PI / 2);
  const hub = new CylinderGeometry(P.wheelRadius * 0.56, P.wheelRadius * 0.56, 0.27, 20);
  hub.rotateZ(Math.PI / 2);
  geometries.push(tyre, hub);
  const wheels = new Group();
  for (const z of [P.frontAxleZ, P.rearAxleZ]) {
    for (const x of [-0.92, 0.92]) {
      const w = new Mesh(tyre, dark);
      w.position.set(x, P.wheelRadius, z);
      const h = new Mesh(hub, bright);
      h.position.copy(w.position);
      wheels.add(w, h);
    }
  }
  group.add(wheels);

  /* lamps */
  const lens = new SphereGeometry(0.125, 20, 14);
  geometries.push(lens);
  const ahead = new Vector3(0, 0, -1);
  const behind = new Vector3(0, 0, 1);
  const lampMaterial = new ShaderMaterial({
    vertexShader: LAMP_VERTEX,
    fragmentShader: LAMP_FRAGMENT,
    uniforms: { uColour: { value: new Color(1.0, 0.9, 0.74) }, uAhead: { value: ahead }, uPower: { value: 0 }, uThrow: { value: 150 }, uOpacity: { value: 1 } },
    transparent: true,
  });
  const tailMaterial = new ShaderMaterial({
    vertexShader: LAMP_VERTEX,
    fragmentShader: LAMP_FRAGMENT,
    uniforms: { uColour: { value: new Color(1.0, 0.05, 0.03) }, uAhead: { value: behind }, uPower: { value: 0 }, uThrow: { value: 5 }, uOpacity: { value: 1 } },
    transparent: true,
  });
  materials.push(lampMaterial, tailMaterial);
  const lamps = new Group();
  for (const at of [P.lampLeft, P.lampRight]) {
    const l = new Mesh(lens, lampMaterial);
    l.position.set(at[0], at[1], at[2]);
    l.scale.set(1, 1, 0.55);
    lamps.add(l);
  }
  for (const x of [-0.62, 0.62]) {
    const l = new Mesh(lens, tailMaterial);
    l.position.set(x, 0.66, P.tailZ - 0.06);
    l.scale.set(0.5, 0.42, 0.3);
    lamps.add(l);
  }
  group.add(lamps);

  /* the door, hinged at its rear edge, and the lit doorway behind it */
  const doorWidth = 1.1;
  const doorHigh = 0.98;
  const doorX = -1.035;
  const hingeZ = P.doorCentre[2] + doorWidth / 2;
  const leafGeometry = new PlaneGeometry(doorWidth, doorHigh);
  leafGeometry.translate(-doorWidth / 2, 0, 0);
  const doorwayGeometry = new PlaneGeometry(doorWidth, doorHigh);
  geometries.push(leafGeometry, doorwayGeometry);
  const doorwayMaterial = new ShaderMaterial({
    vertexShader: DOORWAY_VERTEX,
    fragmentShader: DOORWAY_FRAGMENT,
    uniforms: { uColour: { value: new Color("#f4b96e").convertSRGBToLinear() }, uPower: { value: 0 }, uOpacity: { value: 1 } },
    transparent: true,
    side: DoubleSide,
  });
  const liningMaterial = new ShaderMaterial({
    vertexShader: DOORWAY_VERTEX,
    fragmentShader: DOORWAY_FRAGMENT,
    uniforms: { uColour: { value: new Color("#f9dcae").convertSRGBToLinear() }, uPower: { value: 0 }, uOpacity: { value: 1 } },
    transparent: true,
  });
  materials.push(doorwayMaterial, liningMaterial);
  const doorway = new Mesh(doorwayGeometry, doorwayMaterial);
  doorway.position.set(doorX + 0.012, P.doorCentre[1], P.doorCentre[2]);
  doorway.rotation.y = -Math.PI / 2;
  const hinge = new Group();
  hinge.position.set(doorX - 0.012, P.doorCentre[1], hingeZ);
  /* outside: paint. inside: the lining, lit by the cabin */
  const outer = new Mesh(leafGeometry, paint);
  outer.rotation.y = -Math.PI / 2;
  const inner = new Mesh(leafGeometry, liningMaterial);
  inner.rotation.y = Math.PI / 2;
  inner.scale.x = -1;
  const leaf = new Group();
  leaf.add(outer, inner);
  hinge.add(leaf);
  group.add(doorway, hinge);

  /* the small star on the prow */
  const starGeometry = new OctahedronGeometry(0.045, 0);
  const starMaterial = new MeshStandardMaterial({ color: new Color("#efe9dc"), emissive: new Color("#f9dcae"), emissiveIntensity: 1.2, metalness: 0.6, roughness: 0.3 });
  geometries.push(starGeometry);
  materials.push(starMaterial);
  const star = new Mesh(starGeometry, starMaterial);
  star.position.set(P.star[0], P.star[1], P.star[2]);
  star.scale.set(0.5, 0.8, 0.2);
  group.add(star);

  const fading: MeshStandardMaterial[] = [paint, dark, bright, starMaterial];

  function apply() {
    const solid = 1 - Math.min(1, Math.max(0, state.ghost));
    group.visible = solid > 0.012;
    for (const m of fading) {
      m.transparent = solid < 0.995;
      m.opacity = solid;
      m.depthWrite = solid > 0.5;
    }
    const day = state.scheme === "daybreak" ? 1 : 0;
    const breath = 1 + 0.05 * state.breath;
    lampMaterial.uniforms.uPower.value = state.lamps * (1 - 0.55 * day);
    lampMaterial.uniforms.uThrow.value = 60 + 220 * state.lamps;
    lampMaterial.uniforms.uOpacity.value = solid;
    tailMaterial.uniforms.uPower.value = state.lamps > 0.02 ? 1.3 : 0;
    tailMaterial.uniforms.uOpacity.value = solid;
    doorwayMaterial.uniforms.uPower.value = state.cabin * 2.6 * breath * (1 - 0.35 * day);
    doorwayMaterial.uniforms.uOpacity.value = solid;
    liningMaterial.uniforms.uPower.value = state.cabin * 0.7 * breath;
    liningMaterial.uniforms.uOpacity.value = solid;
    starMaterial.emissiveIntensity = (0.9 + 0.5 * state.breath) * (1 - 0.6 * day);
    leaf.rotation.y = state.door * (70 * Math.PI) / 180;
    /* from the seat, nothing of the roof, the door or the wheels may stand in the way of the road */
    const riding = state.view === "ride";
    cabin.visible = !riding;
    hinge.visible = !riding;
    doorway.visible = !riding;
    wheels.visible = !riding;
  }
  apply();

  return {
    group,
    anchors: CAR_PLAN,
    set(next) {
      Object.assign(state, next);
      apply();
    },
    update() {
      /* nothing in the stand-in moves by itself */
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
