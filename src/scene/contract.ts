/*
 * The scene's contract: what the page asks of the scene, and what the world
 * and the car agree on. The design notes are kept in the lab, not here:
 * everything in this folder is published with the site.
 *
 * The scene is plain three.js, drawn outside React. The page owns the frame
 * loop and calls frame(); the scene never starts a loop of its own, never
 * reads the DOM beyond its canvas, never touches storage or the network, and
 * imports nothing from src/data (words arrive through set()).
 *
 * Space: metres. +Y is up. The car faces -Z, so the road runs toward -Z.
 * New Zealand drives on the left: the car keeps to the left lane (x < 0) and
 * its kerb side is its left side (-X). The hitchhiker stands on the left verge.
 */

import type { Group, Vector3Tuple } from "three";

export type Scheme = "night" | "daybreak";
export type Lights = "down" | "dipped" | "full";
export type Quality = "low" | "mid" | "high";

/** The road. Its centre line is x = 0. */
export const ROAD = {
  width: 7,
  laneWidth: 3.5,
  /** Where the car stands in the roadside beat: just onto the left shoulder. */
  carRest: [-2.35, 0, 0] as Vector3Tuple,
} as const;

/**
 * The car's box and the points the camera uses, in the car's own space
 * (origin on the ground under the middle of the car, nose toward -Z).
 * The car module is the authority: it exports the same shape with the values
 * it actually built, and the world reads those. These are the starting values
 * both sides design to.
 */
export const CAR_PLAN = {
  length: 6.6,
  width: 2.05,
  height: 1.42,
  wheelbase: 4.1,
  noseZ: -3.45,
  tailZ: 3.15,
  frontAxleZ: -2.25,
  rearAxleZ: 1.85,
  wheelRadius: 0.39,
  /** The eye for the ride: just behind the windscreen, a little left of centre, looking down the bonnet. */
  rideEye: [-0.28, 1.17, -0.3] as Vector3Tuple,
  /** The middle of the rear-left door opening. The door is hinged at its rear edge and swings out and back. */
  doorCentre: [-1.0, 0.84, 0.85] as Vector3Tuple,
  /** A seat inside, where the step-in ends before the cut to the ride. */
  seatEye: [-0.42, 1.08, 1.0] as Vector3Tuple,
  /** The small eight-point star on the prow. */
  star: [0, 1.02, -3.3] as Vector3Tuple,
  lampLeft: [-0.72, 0.74, -3.2] as Vector3Tuple,
  lampRight: [0.72, 0.74, -3.2] as Vector3Tuple,
} as const;

export type CarAnchors = { [K in keyof typeof CAR_PLAN]: (typeof CAR_PLAN)[K] };

export interface CarState {
  /** The rear-left door: 0 shut, 1 open (about 70 degrees). */
  door: number;
  /** Head and tail lamps: 0 out, 0.5 dipped, 1 full. */
  lamps: number;
  /** The warm light inside: 0 dark, 1 full. */
  cabin: number;
  /** 0 solid, 1 gone: the car fades to nothing in hour two (it is a ghost). */
  ghost: number;
  /** "outside": whole car. "ride": seen from rideEye, so anything that would block or clip that view is hidden. */
  view: "outside" | "ride";
  scheme: Scheme;
  /** 0 to 1 on the 4-7-8 clock; the cabin light and the star breathe with it, a little. */
  breath: number;
}

export interface Car {
  /** Add this to the scene. Origin and facing as described above. */
  readonly group: Group;
  /** What was actually built. */
  readonly anchors: CarAnchors;
  set(state: Partial<CarState>): void;
  /** Called once a frame, before the render. */
  update(dtMs: number): void;
  dispose(): void;
}

export interface CreateCarOptions {
  quality: Quality;
  scheme: Scheme;
}

/** Everything the page can tell the scene. All fields are optional in set(). */
export interface SceneState {
  /** The journey, 0 and up: 0 the roadside, 1 getting in, 2 to 4 the three hours, 5 the lookout, 6 and on the sky alone. */
  journey: number;
  /** The arrival film: 0 two lamps far down the road, 1 the car at rest with its door open. The page plays it once. */
  arrival: number;
  /** Night vision: 0 eyes fresh from the light, 1 fully used to the dark. */
  adapt: number;
  scheme: Scheme;
  lights: Lights;
  /** The spectrum let loose (the "Rainbow Warriors" switch): 0 or 1, eased inside. */
  rainbow: number;
  /** The pointer, -1 to 1 on each axis from the middle of the view. The scene leans a little, on a spring. */
  pointer: { x: number; y: number };
  /** 0 to 1 on the 4-7-8 clock. */
  breath: number;
  /** A figure or star to turn toward and draw (an id from the sky map), or null. */
  focus: string | null;
  /** Ids of stars the visitor's voice is touching, each with a strength 0 to 1. */
  ringing: Record<string, number>;
  /** How long the visitor has sat in the Room, in minutes: star trails grow with it. 0 for none. */
  trailMinutes: number;
}

export interface CreateSceneOptions {
  canvas: HTMLCanvasElement;
  quality: Quality;
  scheme: Scheme;
  lights: Lights;
  /** Under reduced motion the scene draws still frames: no drift, no flicker, no film. */
  still: boolean;
  /**
   * The star map (added by the world). The page makes it from src/data/sky.ts with
   * toSkyInput() in src/scene/world/skyInput.ts. Without it the sky still draws, with no figures.
   */
  sky?: SkyMapInput;
}

/** One star of the map. For the "road" group ra and dec are a small drawing (across and up), not sky positions. */
export interface SkyStarInput {
  id: string;
  /** Right ascension, hours. */
  ra: number;
  /** Declination, degrees. */
  dec: number;
  /** Brightness: smaller is brighter. */
  mag: number;
  /** An amber star. */
  warm?: boolean;
}

/** One figure: its stars, and the pairs of star ids to join, in the order the lines are drawn. */
export interface SkyFigureInput {
  key: string;
  group: "summer" | "winter" | "road";
  /** The star the eye goes to; project(key) answers with this star's place. */
  lead: string;
  stars: SkyStarInput[];
  lines: [string, string][];
}

/** The star map as the scene takes it: shapes only, no words. */
export interface SkyMapInput {
  figures: SkyFigureInput[];
}

/** What the page hands to createRideScene() beside the options: the car's maker. */
export interface SceneDeps {
  createCar(options: CreateCarOptions): Car;
}

/** What the scene can say about its own cost (for the harness and the slow-frame guard; the page may ignore it). */
export interface SceneStats {
  quality: Quality;
  drawCalls: number;
  triangles: number;
  points: number;
  /** The middle interval between the last frames, in milliseconds. */
  frameMs: number;
  /** Time spent inside frame() itself, in milliseconds (submitting the work, not the GPU drawing it). */
  cpuMs: number;
}

export interface RideScene {
  /** Resolves when the first frame can be drawn. Rejects if WebGL will not run; the page then shows stills. */
  readonly ready: Promise<void>;
  resize(cssWidth: number, cssHeight: number, pixelRatio: number): void;
  set(state: Partial<SceneState>): void;
  /** Draw one frame. The page calls this from its own loop and stops calling it when the canvas is covered or hidden. */
  frame(timeMs: number): void;
  /** Where a star or figure is on screen, in CSS pixels, for the page's own labels and buttons. Null when unknown. */
  project(id: string): { x: number; y: number; visible: boolean } | null;
  /** The last frame took too long too often: the scene has lowered its own quality. The page may show nothing. */
  readonly degraded: boolean;
  dispose(): void;
  /** Added by the world: the cost of the last frame. Optional, so a stand-in scene need not have it. */
  stats?(): SceneStats;
}
