/*
 * The silver car. Plain three.js: every surface and every texture is made
 * here, in code, when createCar() is called. Nothing is loaded.
 *
 *   form.ts        the shape, as one smooth field
 *   skin.ts        a regular net cast over the shape
 *   outlines.ts    where the windows, doors, lamps and wheel openings are
 *   coachwork.ts   the skin cut along the outlines into body, glass, door
 *   cabin.ts       the lining and the benches, carrying their own light
 *   wheels.ts      tyres, discs, wheel houses
 *   lamps.ts       head lamps, their beams, and the star on the prow
 *   road.ts        the shadow under the car and the light from its door
 *   materials.ts   silver, glass, and the rest
 *
 * It reflects whatever scene.environment is. It asks nothing else of the scene.
 */

import { Color, Group, Mesh, type BufferGeometry, type Material } from "three";
import type { Car, CarAnchors, CarState, CreateCarOptions, Quality } from "../contract";
import { buildHeader, buildInstruments, buildMirror, buildSeats, litGeometry, MIRROR_STAR } from "./cabin";
import { buildCoachwork, dressSilver } from "./coachwork";
import { createForm, SIZE } from "./form";
import { buildLamps } from "./lamps";
import { chrome, createShared, fade, glass, glow, lit, rubber, shade, silver, watch } from "./materials";
import { createOutlines, HEADER_Y } from "./outlines";
import { buildOnTheRoad, DOOR_SWING } from "./road";
import { buildWheels } from "./wheels";

/** What was built. The scene reads these, not the plan. */
export const CAR: CarAnchors = {
  length: 6.6,
  width: 2.05,
  height: 1.42,
  wheelbase: 4.1,
  noseZ: SIZE.noseZ,
  tailZ: SIZE.tailZ,
  frontAxleZ: SIZE.frontAxleZ,
  rearAxleZ: SIZE.rearAxleZ,
  wheelRadius: SIZE.wheelRadius,
  /* The bonnet is 45 percent of the car, so the windscreen, and the eye behind it, sit further back than first planned. */
  rideEye: [-0.28, 1.235, 0.2],
  doorCentre: [-1.0, 0.82, 0.95],
  seatEye: [-0.42, 1.08, 1.0],
  star: [0, 1.036, -3.405],
  lampLeft: [-SIZE.lampX, SIZE.lampY, -3.16],
  lampRight: [SIZE.lampX, SIZE.lampY, -3.16],
};

const NET: Record<Quality, { stations: number; half: number; detail: number }> = {
  high: { stations: 228, half: 90, detail: 1 },
  mid: { stations: 140, half: 56, detail: 0.6 },
  low: { stations: 84, half: 34, detail: 0.36 },
};

const POOL_COLOUR = new Color(1.0, 0.8, 0.56);
const TAIL_COLOUR = new Color(1.0, 0.045, 0.02);

export function createCar(options: CreateCarOptions): Car {
  const net = NET[options.quality];
  const group = new Group();
  group.name = "silver-car";

  const form = createForm();
  const outlines = createOutlines(form);
  const work = buildCoachwork(form, outlines, net);
  const wheels = buildWheels(net.detail);
  const seats = buildSeats(net.detail);
  const lamps = buildLamps({ left: CAR.lampLeft, right: CAR.lampRight, star: CAR.star, mirror: MIRROR_STAR }, net.detail);
  const road = buildOnTheRoad(form, { hinge: work.hinge, rail: outlines.rail });

  const shared = createShared();
  shared.uPool.value = road.pool;
  shared.uPoolBox.value = road.poolBox;

  const materials = {
    silver: silver(shared, "body"),
    bright: chrome(),
    glass: glass(shared, 0.58, "pane"),
    lens: glass(shared, 0.1, "lens"),
    dark: shade(),
    rubber: rubber(),
    lit: lit(shared, "cabin"),
    tail: glow(),
    dials: glow(true),
  };
  materials.dials.vertexColors = true;
  const geometries: BufferGeometry[] = [];
  const mesh = (name: string, geometry: BufferGeometry, material: Material, parent: Group = group) => {
    const m = new Mesh(geometry, material);
    m.name = name;
    geometries.push(geometry);
    parent.add(m);
    return m;
  };

  /* the fixed car */
  const keepWatch = watch(shared, group);
  const body = mesh("skin-body", dressSilver(work.body, form, outlines, work.bodySkin), materials.silver);
  body.onBeforeRender = keepWatch;
  work.bright.append(lamps.bowls).append(wheels.discs);
  mesh("bright", work.bright.geometry(), materials.bright);
  work.dark.append(wheels.houses).append(buildMirror());
  mesh("dark", work.dark.geometry(), materials.dark);
  /* the header rail lies along the edge of the lining above the windscreen */
  const header = buildHeader((x) => {
    const want = HEADER_Y - 0.05 * (x / 0.85) * (x / 0.85);
    const n = [0, 1, 0];
    let lo = -0.4;
    let hi = 0.2;
    let at: [number, number, number] = [x, want, 0];
    for (let pass = 0; pass < 18; pass++) {
      const z = (lo + hi) / 2;
      const y = form.top(z, x);
      form.normal(x, y, z, n, 0);
      at = [x - 0.047 * n[0], y - 0.047 * n[1], z - 0.047 * n[2]];
      if (at[1] < want) lo = z;
      else hi = z;
    }
    return at;
  });
  wheels.tyres.append(header);
  mesh("soft-black", wheels.tyres.geometry(), materials.rubber);
  mesh("stern-lamps", work.tail.geometry(), materials.tail);
  mesh(
    "cabin",
    litGeometry([
      [work.lining, "lining"],
      [work.jamb, "paint"],
      [wheels.covers, "lining"],
      [seats.leather, "leather"],
      [seats.scuttle, "scuttle"],
    ]),
    materials.lit,
  );
  const dials = mesh("instruments", buildInstruments().geometry(), materials.dials);
  dials.renderOrder = 2;
  const panes = mesh("glass", work.glass.geometry(), materials.glass);
  panes.renderOrder = 1;
  const lenses = mesh("lenses", work.lenses.geometry(), materials.lens);
  lenses.renderOrder = 1;

  /* the rear-left door, on its hinge */
  const hinge = new Group();
  hinge.name = "door";
  hinge.position.set(work.hinge[0], work.hinge[1], work.hinge[2]);
  group.add(hinge);
  const hang = (name: string, geometry: BufferGeometry, material: Material) => {
    geometry.translate(-work.hinge[0], -work.hinge[1], -work.hinge[2]);
    return mesh(name, geometry, material, hinge);
  };
  /* its outlines are worked out where it hangs when shut, before it is moved to the hinge */
  const doorSkin = hang("skin-door", dressSilver(work.doorSkin, form, outlines, work.doorSkinOnly), materials.silver);
  doorSkin.onBeforeRender = keepWatch;
  hang("door-dark", work.doorDark.geometry(), materials.dark);
  hang(
    "door-card",
    litGeometry([
      [work.doorCard, "lining"],
      [seats.doorRest, "leather"],
    ]),
    materials.lit,
  );
  const doorPane = hang("door-glass", work.doorGlass.geometry(), materials.glass);
  doorPane.renderOrder = 1;

  group.add(lamps.group);
  group.add(road.group);

  const state: CarState = { door: 0, lamps: 0.5, cabin: 1, ghost: 0, view: "outside", scheme: options.scheme, breath: 0.5 };
  const solidOnes: Material[] = [materials.silver, materials.bright, materials.dark, materials.rubber, materials.lit, materials.tail];
  let dirty = true;

  function apply() {
    dirty = false;
    const day = state.scheme === "daybreak" ? 1 : 0;
    const solid = 1 - Math.min(1, Math.max(0, state.ghost));
    /* the lamps and the star are the last of the car to go */
    const late = 1 - Math.min(1, Math.max(0, (state.ghost - 0.72) / 0.28));
    const swell = 1 + 0.05 * (state.breath - 0.5) * 2;
    const door = Math.min(1, Math.max(0, state.door));

    hinge.rotation.y = door * DOOR_SWING;

    for (const m of solidOnes) fade(m, solid);
    fade(lamps.starMaterial, late);
    shared.uFade.value = solid;

    /* the cabin lamp, weaker against the dawn */
    const cabin = Math.max(0, state.cabin) * (day ? 0.6 : 1) * swell;
    shared.uCabin.value = cabin;
    if (day) shared.uAmbient.value.setRGB(0.62, 0.6, 0.6);
    else shared.uAmbient.value.setRGB(0.007, 0.008, 0.012);

    /* the light from the door, on the road and mirrored in the silver */
    const spill = cabin * door * door * solid * (day ? 0.5 : 1);
    road.light.color.copy(POOL_COLOUR).multiplyScalar(0.3 * spill);
    shared.uPoolTint.value.copy(POOL_COLOUR).multiplyScalar(0.3 * spill);
    road.shadow.opacity = solid * (day ? 0.92 : 0.8);

    lamps.set(state.lamps, late, day, state.breath);
    const stern = (0.05 + 2.6 * state.lamps * state.lamps * (day ? 0.6 : 1)) * late;
    materials.tail.color.copy(TAIL_COLOUR).multiplyScalar(stern);
    /* the instruments: only ever a faint glow */
    materials.dials.color.setScalar((day ? 0.03 : 0.06) * late * swell);

    /* from the seat, the glass would only be in the way */
    const riding = state.view === "ride";
    panes.visible = !riding;
    doorPane.visible = !riding;
  }

  apply();

  return {
    group,
    anchors: CAR,
    set(next) {
      Object.assign(state, next);
      dirty = true;
    },
    update() {
      if (dirty) apply();
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of Object.values(materials)) m.dispose();
      lamps.dispose();
      road.dispose();
      group.clear();
    },
  };
}
