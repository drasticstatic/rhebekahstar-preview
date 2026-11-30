/*
 * The outlines drawn on the skin: where a window, a door, a lamp or a wheel
 * opening begins. Each is a function that is negative inside its outline and
 * positive outside, in metres near the line, so the skin can be cut along it
 * (soup.ts) or a fine dark line can be drawn there (materials.ts).
 *
 * Side outlines are drawn on the side elevation (z, y), the windscreen on the
 * front elevation (x, y), the rear glass and the boot on the plan (x, z).
 */

import { rounded, SIZE, trim, type Form } from "./form";

export type Outline = (x: number, y: number, z: number) => number;

/** Where the lining stops above the windscreen, on the centre line. */
export const HEADER_Y = 1.36;

export interface Outlines {
  /** Both front openings and both rear ones, with the strip of floor under each wheel. */
  wheels: Outline;
  frontWheel: Outline;
  rearWheel: Outline;
  /** The two lamp lenses at the front of the wings, and the bright rim round each. */
  lens: Outline;
  lensRim: Outline;
  /** All the glass, and the openings in the lining behind it. */
  glass: Outline;
  liningGlass: Outline;
  sideGlass: Outline;
  screen: Outline;
  rearGlass: Outline;
  /** The rear-left door, glass and all. */
  door: Outline;
  /** The same door on either side, the front doors, the bonnet, the boot and the spats: lines only. */
  rearDoor: Outline;
  frontDoor: Outline;
  bonnet: Outline;
  boot: Outline;
  spat: Outline;
  /** The polished shield on the prow. */
  shield: Outline;
  /** The two thin lamps at the stern. */
  tailLamp: Outline;
  /** The coach line: distance above (positive) or below the line; and how much of it is shown here, 0 to 1. */
  coach: Outline;
  coachShown: Outline;
  /** The part of the car that has a lining: from the scuttle to behind the rear seat. */
  lined: Outline;
  /** The height of the bottom of the glass, and of the top of the side glass at z. */
  belt: number;
  rail(z: number): number;
}

export function createOutlines(form: Form): Outlines {
  const BELT = SIZE.beltY - 0.007;
  const rail = (z: number) => form.line("roof", z) - 0.092;
  /* the front edge of the side glass leans with the windscreen */
  const pillarA = (y: number) => -0.31 + 1.2 * (y - BELT);

  const inboard = (x: number) => 0.62 - Math.abs(x);
  /* each opening follows its tyre: fullest a little above the sill, and drawn in again at the sill */
  const frontWheel: Outline = (x, y, z) => Math.max(rounded(z - SIZE.frontAxleZ, y - 0.3, 0.44, 0.245, 2.4), inboard(x));
  const rearWheel: Outline = (x, y, z) => Math.max(rounded(z - SIZE.rearAxleZ, y - 0.165, 0.405, 0.135, 2.6), inboard(x));
  const wheels: Outline = (x, y, z) => Math.min(frontWheel(x, y, z), rearWheel(x, y, z));

  const lens: Outline = (x, y, z) => Math.max(Math.hypot(Math.abs(x) - SIZE.lampX, y - SIZE.lampY) - SIZE.lampRadius, z + 2.95);
  const lensRim: Outline = (x, y, z) => Math.max(Math.hypot(Math.abs(x) - SIZE.lampX, y - SIZE.lampY) - SIZE.lampRadius - 0.011, z + 2.95);

  const sideGlass: Outline = (x, y, z) => {
    let d = trim(BELT - y, y - rail(z), 0.04);
    d = trim(d, (pillarA(y) - z) * 0.64, 0.04);
    d = trim(d, z - (SIZE.doorRearZ - 0.025), 0.08);
    return Math.max(d, 0.03 - Math.abs(z - SIZE.pillarZ));
  };

  const screenTo =
    (top: number): Outline =>
    (x, y, z) => {
      const ax = Math.abs(x);
      let d = trim(0.02 - form.cabinLead(x, y, z), y - (top - 0.05 * (ax / 0.85) * (ax / 0.85)), 0.05);
      d = trim(d, ax - (0.8 - 0.26 * (y - 0.95)), 0.06);
      return Math.max(d, z - 0.2);
    };
  const screen = screenTo(1.348);
  /* inside, the lining stops higher up, so that from the seat the header is a thin edge and not a band */
  const liningScreen = screenTo(HEADER_Y);

  const rearGlass: Outline = (x, y, z) => {
    let d = trim(1.9 - z, z - 2.4, 0.07);
    d = trim(d, Math.abs(x) - (0.5 - 0.12 * (z - 1.9)), 0.07);
    return Math.max(d, 1.0 - y);
  };

  const glass: Outline = (x, y, z) => Math.min(sideGlass(x, y, z), screen(x, y, z), rearGlass(x, y, z));
  const liningGlass: Outline = (x, y, z) => Math.min(sideGlass(x, y, z), liningScreen(x, y, z), rearGlass(x, y, z));

  const rearDoor: Outline = (x, y, z) => {
    let d = trim(SIZE.pillarZ + 0.012 - z, z - SIZE.doorRearZ, 0.03);
    d = trim(d, 0.225 - y, 0.03);
    return trim(d, y - (rail(z) + 0.035), 0.07);
  };
  const door: Outline = (x, y, z) => Math.max(rearDoor(x, y, z), x + 0.3);

  const frontDoor: Outline = (x, y, z) => {
    const across = trim(SIZE.frontDoorZ - z, z - (SIZE.pillarZ - 0.012), 0.03);
    const lower = trim(across, trim(0.225 - y, y - (BELT + 0.02), 0.02), 0.03);
    let upper = trim(BELT - 0.03 - y, y - (rail(z) + 0.035), 0.07);
    upper = trim(upper, (pillarA(y) - 0.045 - z) * 0.64, 0.05);
    upper = trim(upper, z - (SIZE.pillarZ - 0.012), 0.03);
    return Math.min(lower, upper);
  };

  /* the bonnet opens along a line a hand's breadth down its sides, and across in front of the windscreen */
  const bonnet: Outline = (x, y, z) => {
    const side = form.line("bonnetTop", z) - (0.085 + 0.01 * Math.max(0, z + 3)) - y;
    const d = trim(side, z + 0.76, 0.05);
    return Math.max(d, Math.abs(x) - (form.line("bonnetHalf", z) * 1.25 + 0.07), -3.3 - z);
  };

  const boot: Outline = (x, y, z) => {
    let d = trim(2.5 - z, z - 3.02, 0.05);
    d = trim(d, Math.abs(x) - (0.56 - 0.72 * (z - 2.5)), 0.06);
    return Math.max(d, 0.6 - y);
  };

  const spat: Outline = (x, y, z) => Math.max(rounded(z - SIZE.rearAxleZ, y - 0.165, 0.5, 0.56, 2.5), 0.7 - Math.abs(x));

  const shield: Outline = (x, y, z) => {
    const ax = Math.abs(x);
    const width = 0.128 * Math.min(1, Math.pow(Math.max(0, (y - 0.43) / 0.22), 0.7));
    const d = trim(ax - width, y - (0.955 - 0.14 * ax), 0.012);
    return Math.max(d, 0.43 - y, z + 3.2);
  };

  const tailLamp: Outline = (x, y, z) => {
    const ax = Math.abs(x);
    const d = trim(Math.abs(y - 0.705) - 0.009, Math.max(0.07 - ax, ax - 0.3), 0.006);
    return Math.max(d, 2.85 - z);
  };

  const coach: Outline = (x, y, z) => y - (form.shoulder(z) - 0.024);
  const ramp = (v: number, a: number, b: number) => Math.min(1, Math.max(0, (v - a) / (b - a)));
  const coachShown: Outline = (x, y, z) => ramp(z, -2.3, -2.1) * ramp(z, 2.92, 2.7) * ramp(Math.abs(x), 0.45, 0.6);

  const lined: Outline = (x, y, z) => Math.max(-0.78 - z, z - 2.46);

  return { wheels, frontWheel, rearWheel, lens, lensRim, glass, liningGlass, sideGlass, screen, rearGlass, door, rearDoor, frontDoor, bonnet, boot, spat, shield, tailLamp, coach, coachShown, lined, belt: BELT, rail };
}
