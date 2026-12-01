/*
 * The director: for a place in the journey, where the camera stands, where
 * the car is and what state it is in, how the sky is turned, and how the
 * picture is exposed. It is a pure function, so scrolling back retraces the
 * ride exactly.
 *
 * Angles: `yaw` is a compass bearing in degrees in the picture's own frame,
 * 0 looking down the road (-Z), 90 looking across it to the right (+X).
 * `pitch` is degrees above level.
 */
import { Matrix4, Quaternion, Vector3 } from "three";
import { CAR_PLAN, ROAD, type CarAnchors } from "../contract";
import { RAD, clamp, clamp01, mix, smooth } from "./num";
import { centreAt, climbAt, distanceAt, headingAt, levelAt } from "./route";

export interface Shot {
  /** The car's place on the route: metres along, and the road's bearing and climb there. */
  r: number;
  heading: number;
  /** Where the world's origin (route coordinates) sits in the picture, and how the world is turned about the vertical. */
  worldYaw: number;
  worldOffset: Vector3;
  carPos: Vector3;
  carPitch: number;
  door: number;
  lamps: number;
  cabin: number;
  ghost: number;
  view: "outside" | "ride";
  eye: Vector3;
  yaw: number;
  pitch: number;
  /** Vertical field of view in degrees, already fitted to the shape of the screen. */
  fov: number;
  /** The dome's turn, in the picture's frame. */
  dome: Quaternion;
  exposure: number;
  flash: number;
  /** Metres the land has fallen away. */
  sink: number;
  /** 0 to 1: the first blue of dawn (in the night scheme). */
  dawn: number;
  /** Bearing of the first light, in the picture's frame. */
  dawnYaw: number;
  /** 0 to 1: how much the glow-worms show. */
  glow: number;
  /** 0 to 1: how much the land is drawn at all (the hour after has only sky). */
  land: number;
  /** 1 while the camera sits in the car. */
  riding: number;
  /** How far the pointer may lean the camera here, 0 to 1. */
  lean: number;
  /** How much of a turn toward the figure in focus is allowed here, 0 to 1. */
  turn: number;
}

/** A direction from a bearing and a height above level. */
export function direction(yawDeg: number, pitchDeg: number, out = new Vector3()): Vector3 {
  const a = yawDeg * RAD;
  const p = pitchDeg * RAD;
  return out.set(Math.sin(a) * Math.cos(p), Math.sin(p), -Math.cos(a) * Math.cos(p));
}

/**
 * Turn the dome so the Milky Way's centre stands at a bearing and height, with
 * the band leaving it at `tilt` degrees (90 straight up, more than 90 leaning left).
 */
export function domeTurn(centreYaw: number, centreUp: number, tilt: number, out = new Quaternion()): Quaternion {
  const f = direction(centreYaw, centreUp);
  const right = new Vector3(-f.z, 0, f.x).normalize();
  const up = right.clone().cross(f);
  const t = right.multiplyScalar(Math.cos(tilt * RAD)).addScaledVector(up, Math.sin(tilt * RAD)).normalize();
  const n = t.clone().cross(f);
  return out.setFromRotationMatrix(new Matrix4().makeBasis(f, n, t));
}

/* The three ways the sky is composed. The cut through the door hides the first turn; the last comes on slowly down the hill. */
const DOME_ROADSIDE = domeTurn(114, 12.5, 112);
const DOME_RIDE = domeTurn(1.5, 12.5, 93);
const DOME_LOOKOUT = domeTurn(1, 11, 100);

/** The roadside camera, for wide screens and for tall ones. */
function roadsideEye(aspect: number) {
  const tall = smooth(1.25, 0.62, aspect);
  return {
    /*
     * On a wide screen the page's words keep the left 46 percent, so the picture is a wide one from well back on
     * the verge: the car small and to the right (nose at the middle of the frame, the lit doorway at about 72
     * percent), the road and the lamps' pool below the words, and most of the frame sky.
     */
    eye: new Vector3(mix(-15.1, -10.3, tall), 1.75, mix(-3.0, 1.9, tall)),
    yaw: mix(87.8, 86, tall),
    /* On a tall screen the words fill the upper half and the way in is at the foot, so the car is held between them. */
    pitch: mix(8.5, 4, tall),
    fov: mix(56, 70, tall),
  };
}

const lerpAngle = (a: number, b: number, t: number) => a + (b - a) * t;

/** How far the ride's eye moves, in metres, between a wide screen and a tall one. */
const RIDE_TALL = { forward: 0.5, up: 0.03 };

export function shotAt(journey: number, arrival: number, aspect: number, anchors: CarAnchors = CAR_PLAN): Shot {
  const j = Math.max(0, journey);
  const wide = clamp(aspect, 0.4, 2.6);
  const shot: Shot = {
    r: 0,
    heading: 0,
    worldYaw: 0,
    worldOffset: new Vector3(),
    carPos: new Vector3(),
    carPitch: 0,
    door: 1,
    lamps: 1,
    cabin: 1,
    ghost: 0,
    view: "outside",
    eye: new Vector3(),
    yaw: 0,
    pitch: 0,
    fov: 46,
    dome: new Quaternion(),
    exposure: 1,
    flash: 0,
    sink: 0,
    dawn: 0,
    dawnYaw: 62,
    glow: 0,
    land: 1,
    riding: 0,
    lean: 1,
    turn: 0,
  };

  if (j < 1.6) {
    /* ---- the roadside, and the step through the door ---- */
    const a = mix(clamp01(arrival), 1, smooth(0, 0.6, j));
    /* the car comes up the road from behind the left shoulder, quick at first, then slowing to a stop */
    const u = clamp01(a / 0.8);
    const away = 150 * Math.pow(1 - u, 2.2);
    const lane = mix(-ROAD.laneWidth / 2, ROAD.carRest[0], smooth(0.5, 0.98, u));
    shot.carPos.set(lane, -0.03, ROAD.carRest[2] + away);
    shot.door = smooth(0.8, 0.97, a);
    shot.cabin = mix(0.12, 1, smooth(0.78, 1, a));
    /* full beam far off, dipped as it nears someone on the verge */
    shot.lamps = mix(2, 1, smooth(0.3, 0.6, a));
    shot.dome.copy(DOME_ROADSIDE);

    const base = roadsideEye(wide);
    /* the hitchhiker's head turns with the car: first looking back up the road, then round to the open door */
    const toCar = new Vector3(shot.carPos.x - base.eye.x, 0, shot.carPos.z + 0.4 - base.eye.z);
    const bearing = Math.atan2(toCar.x, -toCar.z) / RAD;
    const restBearing = Math.atan2(ROAD.carRest[0] - base.eye.x, -(ROAD.carRest[2] + 0.4 - base.eye.z)) / RAD;
    const lead = mix(9.5, base.yaw - restBearing, smooth(0.08, 0.92, a));
    const yaw0 = bearing + lead;
    const pitch0 = mix(2.2, base.pitch, smooth(0.2, 1, a));

    /* scrolling pushes in toward the door, then through it */
    const door = new Vector3(ROAD.carRest[0] + anchors.doorCentre[0], anchors.doorCentre[1], ROAD.carRest[2] + anchors.doorCentre[2]);
    const seat = new Vector3(ROAD.carRest[0] + anchors.seatEye[0], anchors.seatEye[1], ROAD.carRest[2] + anchors.seatEye[2]);
    const close = new Vector3(door.x - 2.7, 1.42, door.z - 0.55);
    const push = smooth(0, 1, j);
    const through = smooth(1, 1.6, j);
    const eye = base.eye.clone().lerp(close, push);
    const inside = door.clone().lerp(seat, smooth(0.45, 1, through));
    eye.lerp(new Vector3(door.x - 0.25, door.y + 0.12, door.z), smooth(0, 0.55, through)).lerp(inside, smooth(0.45, 1, through));
    shot.eye.copy(eye);
    const toDoor = new Vector3(seat.x + 0.5 - eye.x, 0, seat.z - eye.z);
    const doorBearing = Math.atan2(toDoor.x, -toDoor.z) / RAD;
    shot.yaw = lerpAngle(yaw0, doorBearing, smooth(0.1, 1, j));
    shot.pitch = mix(pitch0, -5, smooth(0.15, 1, j));
    shot.fov = mix(base.fov, base.fov - 5, push);
    /* the exposure runs away as the eye enters the light; the cut to the ride is made inside the white */
    shot.flash = smooth(1.36, 1.6, j);
    shot.lean = 1 - smooth(1.0, 1.4, j);
    shot.dawnYaw = 62;
    return shot;
  }

  /* ---- in the car ---- */
  const r = distanceAt(j);
  const heading = headingAt(r);
  const climb = climbAt(r);
  shot.r = r;
  shot.heading = heading;
  shot.riding = 1;
  /* the car keeps the middle of the picture's frame; the world is moved and turned to bring the road under it */
  const lane = -ROAD.laneWidth / 2;
  const place = new Vector3(centreAt(r) + lane * Math.cos(heading), levelAt(r), -r + lane * Math.sin(heading));
  shot.worldYaw = heading;
  shot.worldOffset.copy(place).multiplyScalar(-1).applyAxisAngle(new Vector3(0, 1, 0), heading);
  shot.carPos.set(0, -0.02, 0);
  shot.carPitch = Math.atan(climb);
  shot.view = "ride";
  shot.door = 0;
  shot.cabin = 0.16 * (1 - smooth(3.2, 3.5, j)) + 0.1 * smooth(4.3, 5, j);
  /* the light lets go quickly: the road is there by 1.8 */
  shot.flash = 1 - smooth(1.6, 1.8, j);

  /* hour two: the lamps die and the car goes, then both come back for the last hour */
  const gone = smooth(3.4, 3.62, j) * (1 - smooth(4.04, 4.32, j));
  shot.ghost = gone;
  shot.lamps = 1 - smooth(3.26, 3.58, j) * (1 - smooth(4.14, 4.42, j) * 0.8);
  shot.sink = 330 * Math.pow(smooth(3.42, 3.66, j) * (1 - smooth(3.98, 4.14, j)), 1.6);
  shot.glow = smooth(2.96, 3.1, j) * (1 - smooth(3.46, 3.62, j));
  shot.dawn = 0.9 * smooth(3.92, 5, j);
  shot.dawnYaw = 6;

  /* the eye: just behind the windscreen, looking down the bonnet */
  const pitchCar = shot.carPitch;
  const tall = smooth(1.25, 0.62, wide);
  /* a tall screen sees further up and down: the eye moves up to the windscreen, so the roof above it and the scuttle below stay out of the frame */
  const rideEye = new Vector3(anchors.rideEye[0], anchors.rideEye[1] + RIDE_TALL.up * tall, anchors.rideEye[2] - RIDE_TALL.forward * tall);
  rideEye.applyAxisAngle(new Vector3(1, 0, 0), pitchCar).add(shot.carPos);
  const rideFov = mix(50, 72, tall);
  /* in the silence the eye leaves the road a little and takes in more sky */
  const quiet = smooth(3.45, 3.7, j) * (1 - smooth(3.95, 4.2, j));
  const ridePitch = pitchCar / RAD + mix(3.2, 5.5, tall) + 2.2 * quiet;

  /* the lookout: the camera lifts out of the car and up to the sky, the lake below */
  const lift = smooth(5, 6, j);
  const after = smooth(6, 6.6, j);
  const out = new Vector3(mix(0, -2.6, lift), mix(0, 3.4, lift) + 3 * after, mix(0, -7.5, lift));
  shot.eye.copy(rideEye).add(out);
  shot.yaw = mix(0, -27, smooth(5, 5.9, j)) - 6 * after;
  shot.pitch = mix(ridePitch, mix(26, 30, tall), smooth(5.05, 6, j)) + mix(26, 18, tall) * after;
  shot.fov = mix(rideFov, mix(68, 76, tall), lift);
  shot.view = j > 5.02 ? "outside" : "ride";
  shot.riding = 1 - smooth(5, 5.3, j);
  shot.land = 1 - smooth(6.25, 6.6, j);
  shot.exposure = mix(1, 0.62, smooth(6.05, 6.7, j));
  shot.turn = smooth(5.5, 6, j);
  shot.lean = mix(1, 0.6, lift);

  /* the sky: composed for the ride, then turned for the lookout as the car comes down to the water */
  const turned = smooth(4.35, 5.45, j);
  shot.dome.copy(DOME_RIDE).slerp(DOME_LOOKOUT, turned);
  /* the dome is the world's, so it turns with the road */
  shot.dome.premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), heading * (1 - turned)));
  return shot;
}
