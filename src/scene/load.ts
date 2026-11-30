/*
 * The seam between the page and the scene. The page asks here for the scene's
 * two makers; everything heavy (three.js, the world, the car) is fetched only
 * when this is called, so a device that keeps the drawn sky never pays for it.
 *
 * Until the world and the car are in the lane this resolves to null, and the
 * page keeps the drawn sky and the drawn car.
 */
import type { Car, CreateCarOptions, CreateSceneOptions, RideScene } from "./contract";

export interface SceneMakers {
  createRideScene(options: CreateSceneOptions, deps: { createCar(options: CreateCarOptions): Car }): RideScene;
  createCar(options: CreateCarOptions): Car;
}

export async function loadScene(): Promise<SceneMakers | null> {
  return null;
}
