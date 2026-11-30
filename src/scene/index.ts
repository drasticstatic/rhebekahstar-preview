/*
 * The scene: a night road under the southern sky, drawn as one continuous
 * picture that follows the page's scroll. Read contract.ts first (the design
 * notes are kept in the lab).
 *
 * This file holds it together: it makes the renderer, the sky, the land and
 * the car, and for every frame asks the director (world/shots.ts) where
 * everything is, sets the light, and draws.
 *
 * It is plain three.js. It starts no loop of its own, reads nothing from the
 * page beyond its canvas, and imports nothing from src/data.
 */
import {
  Color,
  Group,
  LinearSRGBColorSpace,
  NoToneMapping,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import type { Car, CreateSceneOptions, Lights, Quality, RideScene, SceneDeps, SceneState, SceneStats } from "./contract";
import { makeShared } from "./world/glsl";
import { createGlowWorms } from "./world/glowworms";
import { createLand, makeNoiseTexture } from "./world/land";
import { RAD, clamp, clamp01, mix, smooth } from "./world/num";
import { createPlants } from "./world/plants";
import { createPost } from "./world/post";
import { createRoadside } from "./world/roadside";
import { shotAt } from "./world/shots";
import { PLACE } from "./world/route";
import { createSky, domeInverse } from "./world/sky";
import { fromScreen, hexToLinear, lerp3, scale, type RGB } from "./world/tone";
import { createWater } from "./world/water";

export { createStubCar } from "./world/stubCar";
export { toSkyInput } from "./world/skyInput";

/** What each step of quality costs: sharpness, smoothing of edges, and how much is drawn. */
const LEVELS: Record<Quality, { ratio: number; samples: number; stars: number }> = {
  low: { ratio: 1.1, samples: 0, stars: 1 },
  mid: { ratio: 1.5, samples: 4, stars: 1 },
  high: { ratio: 2, samples: 4, stars: 1 },
};

const NIGHT = {
  zenith: fromScreen("#04050b"),
  horizon: fromScreen("#0c1330"),
  air: [0.002, 0.003, 0.0012] as RGB,
  dawn: fromScreen("#16345e"),
  dawnWarm: fromScreen("#3a4a5e"),
};
const DAY = {
  zenith: fromScreen("#9fb4c9"),
  mid: fromScreen("#e8cfc4"),
  horizon: fromScreen("#f8e2b6"),
  pearl: fromScreen("#d3d6d3"),
  haze: fromScreen("#96b0c3"),
  mist: fromScreen("#e4e5e0"),
};
const LAMP = hexToLinear("#f4b96e");

const setColour = (c: Color, v: RGB) => c.setRGB(v[0], v[1], v[2], LinearSRGBColorSpace);

export function createRideScene(options: CreateSceneOptions, deps: SceneDeps): RideScene {
  const { canvas } = options;
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
    if (!renderer.capabilities.isWebGL2) throw new Error("WebGL 2 is needed");
  } catch (error) {
    const failed = Promise.reject(error instanceof Error ? error : new Error("WebGL will not run"));
    /* the page decides what to do about it; an unheard rejection must not shout in the console */
    failed.catch(() => undefined);
    return {
      ready: failed,
      resize() {},
      set() {},
      frame() {},
      project: () => null,
      degraded: true,
      dispose() {},
    };
  }
  renderer.toneMapping = NoToneMapping;
  renderer.setClearColor(0x000000, 1);
  renderer.info.autoReset = false;

  const quality: Quality = options.quality;
  let degraded = false;
  const still = options.still;

  const shared = makeShared();
  const noise = makeNoiseTexture();
  shared.uNoise.value = noise;

  const scene = new Scene();
  const camera = new PerspectiveCamera(46, 16 / 9, 0.08, 9000);
  camera.rotation.order = "YXZ";

  const sky = createSky(renderer, shared, options.sky, quality);
  scene.add(sky.group);

  const world = new Group();
  world.name = "world";
  const land = createLand(shared);
  const roadside = createRoadside(shared, quality);
  const plants = createPlants(shared, quality);
  const worms = createGlowWorms(shared, quality);
  const water = createWater(shared, sky.lit);
  world.add(land.group, land.far, roadside.group, plants.group, worms.points, water.mesh);
  scene.add(world, roadside.glare, sky.mirror);

  const car: Car = deps.createCar({ quality, scheme: options.scheme });
  scene.add(car.group);
  /*
   * A car may lay its own shade and its own door light on the road, as thin sheets under itself (the real car
   * does, and names them). Then the world leaves the ground to it, and only lights what stands up: grass, posts.
   */
  shared.uGroundDoor.value = car.group.getObjectByName("door-light") ? 0 : 1;
  shared.uGroundShade.value = car.group.getObjectByName("contact-shadow") ? 0 : 1;

  const post = createPost(renderer, LEVELS[quality].samples);

  const state: SceneState = {
    journey: 0,
    arrival: 1,
    adapt: 0,
    scheme: options.scheme,
    lights: options.lights,
    rainbow: 0,
    pointer: { x: 0, y: 0 },
    breath: 0,
    focus: null,
    ringing: {},
    trailMinutes: 0,
  };

  /* things that ease: the scheme, the lights, the spectrum, the lean of the head */
  const eased = {
    day: options.scheme === "daybreak" ? 1 : 0,
    lampLevel: lampLevelOf(options.lights),
    rich: richOf(options.lights),
    rainbow: 0,
    leanX: 0,
    leanY: 0,
    leanVX: 0,
    leanVY: 0,
    turnYaw: 0,
    turnPitch: 0,
  };

  let cssWidth = 1;
  let cssHeight = 1;
  let ratio = 1;
  let lastTime = -1;
  let alive = true;

  /* the cube the car reflects is redrawn only when the sky has changed enough to show */
  const env = { adapt: -1, day: -1, rich: -1, rainbow: -1, dawn: -1, dome: new Quaternion(), at: -1e9, made: false };

  /* the slow-frame guard */
  const gaps: number[] = [];
  let slowRuns = 0;
  let step = 0;
  let cpuMs = 0;
  let frameMs = 0;

  const tmp = {
    v: new Vector3(),
    q: new Quaternion(),
    yAxis: new Vector3(0, 1, 0),
    place: new Vector3(),
  };

  function lampLevelOf(l: Lights) {
    return l === "down" ? 0 : l === "dipped" ? 0.5 : 1;
  }
  function richOf(l: Lights) {
    return l === "down" ? 0.3 : l === "dipped" ? 0.5 : 1;
  }

  function applySize() {
    const level = LEVELS[quality];
    const scaleDown = step === 0 ? 1 : step === 1 ? 0.85 : 0.7;
    ratio = Math.min(Math.max(ratio0, 0.5), level.ratio) * scaleDown;
    const w = Math.max(2, Math.round(cssWidth * ratio));
    const h = Math.max(2, Math.round(cssHeight * ratio));
    renderer.setPixelRatio(1);
    renderer.setSize(w, h, false);
    post.resize(w, h, step === 0 ? level.samples : 0);
    camera.aspect = cssWidth / cssHeight;
    sky.setStarBudget(step >= 2 ? 0.5 : level.stars);
    worms.setBudget(step >= 2 ? 0.5 : 1);
  }
  let ratio0 = 1;

  function stepDown() {
    if (step >= 2) return;
    step++;
    degraded = true;
    applySize();
  }

  function ease(current: number, target: number, dt: number, seconds: number) {
    if (still || seconds <= 0) return target;
    const k = 1 - Math.exp(-dt / (seconds / 3));
    const next = current + (target - current) * k;
    return Math.abs(next - target) < 0.0005 ? target : next;
  }

  function frame(timeMs: number) {
    if (!alive) return;
    const began = typeof performance !== "undefined" ? performance.now() : 0;
    const gap = lastTime < 0 ? 16.7 : timeMs - lastTime;
    lastTime = timeMs;
    const dt = clamp(gap / 1000, 0, 0.1);
    const time = still ? 0 : timeMs / 1000;

    /* watch the frames: if they run long for a while, give something up */
    if (!still && gap > 0 && gap < 250) {
      gaps.push(gap);
      if (gaps.length >= 48) {
        const sorted = gaps.slice().sort((a, b) => a - b);
        frameMs = sorted[sorted.length >> 1];
        gaps.length = 0;
        if (frameMs > 24) {
          slowRuns++;
          if (slowRuns >= 2) {
            slowRuns = 0;
            stepDown();
          }
        } else slowRuns = 0;
      }
    }

    eased.day = ease(eased.day, state.scheme === "daybreak" ? 1 : 0, dt, 1.6);
    eased.lampLevel = ease(eased.lampLevel, lampLevelOf(state.lights), dt, 0.7);
    eased.rich = ease(eased.rich, richOf(state.lights), dt, 1.2);
    eased.rainbow = ease(eased.rainbow, clamp01(state.rainbow), dt, 1.6);
    const day = eased.day;
    const adapt = clamp01(state.adapt);
    const breath = clamp01(state.breath);
    const aspect = cssWidth / cssHeight;

    const shot = shotAt(state.journey, state.arrival, aspect, car.anchors);

    /* the world under the car */
    world.rotation.set(0, shot.worldYaw, 0);
    world.position.copy(shot.worldOffset);
    world.visible = shot.land > 0.002;
    /* where the car is on the route, for the far things that keep pace with it */
    tmp.place.copy(shot.worldOffset).multiplyScalar(-1).applyAxisAngle(tmp.yAxis, -shot.worldYaw);
    land.far.position.set(tmp.place.x, 0, tmp.place.z);
    world.updateMatrixWorld(true);

    /* the car */
    const down = state.lights === "down" ? 1 : 0;
    /* at daybreak the lamps are all but out: there is no dark left for them, and they must not colour the road */
    const lampsOn = clamp(eased.lampLevel * shot.lamps, 0, 1) * (1 - 0.92 * eased.day);
    const cabin = shot.cabin * (1 - 0.55 * down);
    car.group.position.copy(shot.carPos);
    car.group.rotation.set(shot.carPitch, 0, 0);
    car.set({ door: shot.door, lamps: lampsOn, cabin, ghost: shot.ghost, view: shot.view, scheme: state.scheme, breath });
    car.update(dt * 1000);
    car.group.updateMatrixWorld(true);

    /* the lamps and the door, for everything they fall on */
    const solid = 1 - shot.ghost;
    const A = car.anchors;
    shared.uLampPos.value[0].set(...A.lampLeft).applyMatrix4(car.group.matrixWorld);
    shared.uLampPos.value[1].set(...A.lampRight).applyMatrix4(car.group.matrixWorld);
    tmp.q.setFromRotationMatrix(car.group.matrixWorld);
    shared.uLampFwd.value.set(0, 0, -1).applyQuaternion(tmp.q);
    shared.uLampRight.value.set(1, 0, 0).applyQuaternion(tmp.q);
    shared.uLampUp.value.set(0, 1, 0).applyQuaternion(tmp.q);
    const beam = clamp01((lampsOn - 0.5) * 2);
    /* at first light the lamps are still on, but there is little dark left for them to show in */
    const power = lampsOn <= 0 ? 0 : mix(30, 78, beam) * Math.min(1, lampsOn * 2) * solid * (1 - day) * (1 - day);
    shared.uLampCol.value.setRGB(1.0 * power, 0.88 * power, 0.68 * power, LinearSRGBColorSpace);
    shared.uLampShape.value.set(mix(0.06, 0.014, beam), mix(0.032, 0.038, beam), mix(0.44, 0.36, beam), mix(0.34, 0.22, beam));
    shared.uCarInv.value.copy(car.group.matrixWorld).invert();
    shared.uCarSolid.value = solid;
    shared.uCarBox.value.set(A.width / 2 + 0.02, A.length / 2, (A.noseZ + A.tailZ) / 2, 0);
    const warm = cabin * solid * 9 * (1 + 0.06 * breath) * (1 - 0.6 * day);
    shared.uCabinCol.value.setRGB(LAMP[0] * warm, LAMP[1] * warm, LAMP[2] * warm, LinearSRGBColorSpace);
    shared.uDoorOpen.value = shot.door;
    /* the lamp inside sits toward the back seat, so its light leaves the door forward and outward */
    shared.uDoorSrc.value.set(A.doorCentre[0] + 0.8, A.doorCentre[1] + 0.4, A.doorCentre[2] + 0.42);
    shared.uDoorBox.value.set(A.doorCentre[2] - 0.55, A.doorCentre[2] + 0.55, A.doorCentre[1] - 0.47, A.doorCentre[1] + 0.5);
    shared.uDoorX.value = A.doorCentre[0] - 0.035;

    /* the hour */
    const glowUp = 0.86 + 0.24 * adapt + 0.03 * breath;
    setColour(shared.uZen.value, scale(NIGHT.zenith, glowUp));
    setColour(shared.uHor.value, scale(NIGHT.horizon, glowUp * (0.92 + 0.16 * eased.rich)));
    setColour(shared.uAir.value, scale(NIGHT.air, (0.5 + 0.7 * adapt) * (0.8 + 0.5 * eased.rich) * (1 + 0.05 * breath)));
    const dawn = shot.dawn;
    setColour(shared.uDawnCol.value, scale(NIGHT.dawn, dawn * 2.3));
    setColour(shared.uDawnWarm.value, scale(NIGHT.dawnWarm, dawn * 1.4));
    setColour(shared.uDayZen.value, DAY.zenith);
    setColour(shared.uDayMid.value, DAY.mid);
    setColour(shared.uDayHor.value, DAY.horizon);
    setColour(shared.uDayPearl.value, DAY.pearl);
    setColour(shared.uDayHaze.value, DAY.haze);
    const dawnA = shot.dawnYaw * RAD;
    shared.uDawnDir.value.set(Math.sin(dawnA), 0, -Math.cos(dawnA));
    shared.uDay.value = day;
    shared.uDawn.value = dawn;
    shared.uAdapt.value = adapt;
    shared.uRich.value = eased.rich;
    shared.uBreath.value = breath;
    shared.uTime.value = time;
    shared.uSink.value = shot.sink;
    shared.uWet.value = 0.8 + 0.5 * eased.rich;
    shared.uPx.value = ratio;
    /* light on the land: starlight by night (more of it as the eyes open), the whole pale sky by day */
    const nightAmbient: RGB = scale([0.1, 0.135, 0.215], (0.2 + 0.8 * adapt) * (1 - 0.65 * down) + dawn * 0.9);
    const dayAmbient: RGB = [0.3, 0.38, 0.5];
    setColour(shared.uAmbient.value, lerp3(nightAmbient, dayAmbient, day));
    setColour(shared.uSkyLight.value, lerp3([dawn * 0.02, dawn * 0.035, dawn * 0.07], [0.3, 0.27, 0.26], day));
    shared.uFog.value = mix(0.00058, 0.0011, day);
    shared.uMist.value.set(mix(dawn * 0.0012, 0.0075, day), mix(-6, -9, day), mix(5, 4.5, day), 0.06 * day);
    setColour(shared.uMistCol.value, lerp3(scale(NIGHT.dawn, 1.4), DAY.mist, day));

    /* the eye */
    const leanAmount = shot.lean * (still ? 0 : 1);
    if (still) {
      eased.leanX = 0;
      eased.leanY = 0;
    } else {
      /* a spring, so the head follows the hand and settles */
      const k = 26;
      const c = 9.5;
      eased.leanVX += (k * (state.pointer.x - eased.leanX) - c * eased.leanVX) * dt;
      eased.leanVY += (k * (state.pointer.y - eased.leanY) - c * eased.leanVY) * dt;
      eased.leanX += eased.leanVX * dt;
      eased.leanY += eased.leanVY * dt;
    }
    /* turning toward the figure in focus, at the lookout and after */
    let wantYaw = 0;
    let wantPitch = 0;
    if (state.focus !== null && shot.turn > 0) {
      const d = sky.middle(state.focus, tmp.v, shot.dome);
      if (d) {
        const bearing = Math.atan2(d.x, -d.z) / RAD;
        const height = Math.asin(clamp(d.y, -1, 1)) / RAD;
        /*
         * On a wide screen the page's words keep the left 45 percent, so the figure is brought to the middle of
         * what is left (72 percent across, a little above half way up): its lines never run behind the words.
         * On a tall screen it is brought to the middle.
         */
        const wideScreen = 1 - smooth(1.25, 0.62, aspect);
        const halfHeight = Math.tan((shot.fov * RAD) / 2);
        const aside = (Math.atan(0.44 * halfHeight * aspect) / RAD) * wideScreen;
        const above = Math.atan(0.2 * halfHeight) / RAD;
        let off = bearing - aside - shot.yaw;
        while (off > 180) off -= 360;
        while (off < -180) off += 360;
        wantYaw = clamp(off, -55, 55) * shot.turn;
        wantPitch = clamp(height - above - shot.pitch, -18, 16) * shot.turn;
      }
    }
    eased.turnYaw = ease(eased.turnYaw, wantYaw, dt, 1.6);
    eased.turnPitch = ease(eased.turnPitch, wantPitch, dt, 1.6);

    camera.fov = shot.fov;
    camera.position.copy(shot.eye);
    camera.rotation.set(
      (shot.pitch + eased.turnPitch - eased.leanY * 1.1 * leanAmount) * RAD,
      -(shot.yaw + eased.turnYaw + eased.leanX * 1.7 * leanAmount) * RAD,
      0,
    );
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);

    /* the sky */
    sky.setFocus(state.focus);
    const pxPerUnit = (cssHeight * ratio) / (2 * Math.tan((shot.fov * RAD) / 2));
    roadside.setScale(pxPerUnit);
    worms.set(shot.glow * (1 - 0.92 * day), pxPerUnit);
    /* the lake, and the stars in it */
    const lakeNear = shot.r > PLACE.crest - 320 && shot.land > 0.002;
    water.mesh.visible = lakeNear;
    water.yaw.value = shot.worldYaw;
    domeInverse(shot.dome, water.domeInverse.value);
    sky.mirror.visible = lakeNear && day < 0.97;
    sky.setMirror(water.skyline, shot.worldYaw);
    sky.update({
      eye: camera.position,
      dome: shot.dome,
      time,
      twinkle: still ? 0 : 1,
      adapt,
      day,
      rich: eased.rich,
      rainbow: eased.rainbow,
      breath,
      px: ratio,
      width: cssWidth * ratio,
      height: cssHeight * ratio,
      trailMinutes: state.trailMinutes,
      dt,
      still,
    });

    /* the cube for the car's reflections */
    const moved = env.dome.angleTo(shot.dome) > 2.2 * RAD;
    const changed =
      !env.made ||
      moved ||
      Math.abs(env.adapt - adapt) > 0.06 ||
      Math.abs(env.day - day) > 0.03 ||
      Math.abs(env.rich - eased.rich) > 0.05 ||
      Math.abs(env.rainbow - eased.rainbow) > 0.05 ||
      Math.abs(env.dawn - dawn) > 0.08;
    renderer.info.reset();
    if (changed && solid > 0.02 && (still || !env.made || timeMs - env.at > 160)) {
      scene.environment = sky.renderEnvironment(renderer);
      env.adapt = adapt;
      env.day = day;
      env.rich = eased.rich;
      env.rainbow = eased.rainbow;
      env.dawn = dawn;
      env.dome.copy(shot.dome);
      env.at = timeMs;
      env.made = true;
    }
    scene.environmentIntensity = mix(1.0 + 0.5 * eased.rich, 0.9, day);

    renderer.setRenderTarget(post.target);
    renderer.clear(true, true, true);
    renderer.render(scene, camera);
    post.render(renderer, {
      exposure: shot.exposure,
      bloom: 0.085,
      flash: shot.flash,
      grain: 0.011,
      vignette: 0.26,
      seed: still ? 0.37 : (timeMs * 0.06) % 97,
      dim: 1,
    });
    if (typeof performance !== "undefined") cpuMs = performance.now() - began;
  }

  const projected = new Vector3();
  const api: RideScene = {
    ready: Promise.resolve(),
    resize(w, h, pixelRatio) {
      cssWidth = Math.max(1, w);
      cssHeight = Math.max(1, h);
      ratio0 = pixelRatio;
      applySize();
    },
    set(next) {
      Object.assign(state, next);
      if (next.pointer) state.pointer = { x: clamp(next.pointer.x, -1, 1), y: clamp(next.pointer.y, -1, 1) };
      if (next.ringing) sky.setRinging(next.ringing);
    },
    frame,
    project(id) {
      const d = sky.direction(id, projected);
      if (!d) return null;
      const up = d.y;
      projected.add(camera.position).project(camera);
      const inFront = projected.z < 1;
      const x = (projected.x * 0.5 + 0.5) * cssWidth;
      const y = (-projected.y * 0.5 + 0.5) * cssHeight;
      const visible = inFront && up > 0.02 && Math.abs(projected.x) <= 1 && Math.abs(projected.y) <= 1 && eased.day < 0.6;
      return { x, y, visible };
    },
    get degraded() {
      return degraded;
    },
    dispose() {
      if (!alive) return;
      alive = false;
      scene.environment = null;
      sky.dispose();
      land.dispose();
      roadside.dispose();
      plants.dispose();
      worms.dispose();
      water.dispose();
      car.dispose();
      post.dispose();
      noise.dispose();
      renderer.dispose();
    },
    stats(): SceneStats {
      return {
        quality: step === 0 ? quality : step === 1 && quality !== "low" ? (quality === "high" ? "mid" : "low") : "low",
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        points: renderer.info.render.points,
        frameMs,
        cpuMs,
      };
    },
  };
  /* a first size, so a frame asked for before resize() still draws */
  api.resize(canvas.clientWidth || 1280, canvas.clientHeight || 720, 1);
  return api;
}
