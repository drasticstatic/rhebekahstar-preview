/*
 * The seam between the page and the scene. The page asks here for the scene's
 * two makers; everything heavy (three.js, the world, the car) is fetched only
 * when this is called, so a device that keeps the drawn sky never pays for it.
 *
 * The world is in, and the silver car with it. SCENE_PLAN says which parts of
 * the journey the scene is shown for while both are being finished.
 */
import type { Car, CreateCarOptions, CreateSceneOptions, RideScene, Scheme } from "./contract";

/*
 * Where the scene is shown. Where it is not, the drawn sky and the drawn car are.
 *
 *   from     the scene comes up once the reader is this far along the journey.
 *            0 is the roadside, the first screen.
 *   schemes  the schemes it is shown in.
 *   arrival  whether the car's arrival is played, once, at the top of the page.
 *   guard    the slow-frame guard (SceneStage): a device that cannot keep a
 *            decent rate is given the drawing back.
 *
 *   rehearse `?phone` on the address treats the device as a phone, so the
 *            offer a phone gets can be looked at on a computer.
 *
 * Reduced motion, data-saver and a browser without WebGL 2 keep the drawing
 * whatever this says, and a phone or a tablet keeps it until the visitor asks
 * for the scene (SceneStage decides all of that).
 *
 * NEXT_PUBLIC_SCENE_ALL=1 makes a look-at-everything build with the guard
 * off, for photographing the scene on a machine with no graphics chip. It is
 * never set for a build that is published.
 */
const ALL = process.env.NEXT_PUBLIC_SCENE_ALL === "1";

export const SCENE_PLAN: { from: number; schemes: Scheme[]; arrival: boolean; guard: boolean; rehearse: boolean } = {
  from: 0,
  schemes: ["night", "daybreak"],
  arrival: true,
  guard: !ALL,
  rehearse: ALL,
};

/** Is the car's arrival the first thing the scene shows? Then the drawn car keeps off the road until it has (Hero). */
export const ARRIVES_FIRST = SCENE_PLAN.from === 0 && SCENE_PLAN.arrival;

export interface SceneMakers {
  createRideScene(options: CreateSceneOptions, deps: { createCar(options: CreateCarOptions): Car }): RideScene;
  createCar(options: CreateCarOptions): Car;
}

export async function loadScene(): Promise<SceneMakers | null> {
  const [scene, car] = await Promise.all([import("./index"), import("./car")]);
  return { createRideScene: scene.createRideScene, createCar: car.createCar };
}
