/*
 * The coachwork: the one skin from skin.ts, cut along the outlines into the
 * pieces a car is made of. Because every piece is cut from the same skin, the
 * glass, the door, the lenses and the shield keep the body's own curvature and
 * meet it without a step that was not meant.
 */

import { BufferAttribute, type BufferGeometry } from "three";
import type { Form } from "./form";
import { SIZE } from "./form";
import type { Outline, Outlines } from "./outlines";
import { castSkin, type SkinOptions } from "./skin";
import { Soup, type NormalAt } from "./soup";

export interface Coachwork {
  /** Silver: the fixed body with the lips of its wheel openings; the skin and the edges of the rear-left door. */
  body: Soup;
  doorSkin: Soup;
  /** Glass: fixed, the door's, and the two lamp lenses. */
  glass: Soup;
  doorGlass: Soup;
  lenses: Soup;
  /** Polished: the shield on the prow and the rims of the lamps. */
  bright: Soup;
  /** The two thin lamps at the stern. */
  tail: Soup;
  /** Dark: the reveals of the windows and the returns of the wheel openings; and the same on the door. */
  dark: Soup;
  doorDark: Soup;
  /** Inside: the lining of the cabin, the frame of the doorway, and the inner panel of the door. */
  lining: Soup;
  jamb: Soup;
  doorCard: Soup;
  /** Where the door is hinged: a point on its rear edge, on the ground. */
  hinge: [number, number, number];
  /** How many points of `body` and of `doorSkin` are skin proper; the rest are the turned-in edges, which carry no lines. */
  bodySkin: number;
  doorSkinOnly: number;
}

const GLASS_SET = 0.006;
const LINING_SET = 0.045;
const DOOR_THICK = 0.085;

/**
 * The two thin lamps at the stern. They are thinner than the net is fine, so
 * they are not cut from it: each is a ribbon laid on the skin, found point by point.
 */
function sternLamps(form: Form): Soup {
  const soup = new Soup();
  const n = [0, 0, 0];
  const steps = 16;
  for (const side of [-1, 1]) {
    const rows: number[][] = [[], []];
    for (let k = 0; k <= steps; k++) {
      const x = side * (0.07 + (0.23 * k) / steps);
      [0.696, 0.714].forEach((y, row) => {
        let inside = 2.6;
        let outside = 3.4;
        for (let pass = 0; pass < 24; pass++) {
          const mid = (inside + outside) / 2;
          if (form.field(x, y, mid) < 0) inside = mid;
          else outside = mid;
        }
        const z = (inside + outside) / 2;
        form.normal(x, y, z, n, 0);
        rows[row].push(soup.add(x + n[0] * 0.002, y + n[1] * 0.002, z + n[2] * 0.002, n[0], n[1], n[2]));
      });
    }
    for (let k = 0; k < steps; k++) {
      soup.face(rows[0][k], rows[0][k + 1], rows[1][k + 1]);
      soup.face(rows[0][k], rows[1][k + 1], rows[1][k]);
    }
  }
  return soup;
}

export function buildCoachwork(form: Form, o: Outlines, net: SkinOptions): Coachwork {
  const skin = castSkin(form, net);
  const exact: NormalAt = (x, y, z, out, at) => form.normal(x, y, z, out, at);

  /* cut, in order: wheels, lenses, glass, the door, the shield, the stern lamps */
  const [, shell] = skin.split(o.wheels, exact);
  const [lamp, noLamp] = shell.split(o.lensRim, exact);
  const [lenses, rims] = lamp.split(o.lens, exact);
  const noLens = noLamp;
  const [glassAll, metal] = noLens.split(o.glass, exact);
  const [doorSkin, fixed] = metal.split(o.door, exact);
  const [doorGlass, glass] = glassAll.split(o.door, exact);
  const [shield, noShield] = fixed.split(o.shield, exact);
  const body = noShield;
  const tail = sternLamps(form);

  const dark = new Soup();
  const bright = new Soup();
  const jamb = new Soup();
  const lips = new Soup();

  /* which outline an open edge lies on */
  const on = (soup: Soup, loop: number[], outline: Outline) => {
    let worst = 0;
    const step = Math.max(1, Math.floor(loop.length / 7));
    for (let k = 0; k < loop.length; k += step) {
      const i = loop[k] * 3;
      worst = Math.max(worst, Math.abs(outline(soup.pos[i], soup.pos[i + 1], soup.pos[i + 2])));
    }
    return worst < 0.004;
  };

  for (const loop of body.loops()) {
    if (on(body, loop, o.wheels)) {
      /* the skin rolls in round the opening, then a dark return carries on to the wheel house */
      lips.append(body.band(loop, 0.02, 3, 0.004));
      dark.append(body.band(loop, 0.085, 1, 0.006, 0.02));
    } else if (on(body, loop, o.lensRim)) {
      bright.append(body.band(loop, 0.03, 2));
    } else if (on(body, loop, o.glass)) {
      dark.append(body.band(loop, LINING_SET + 0.012));
    } else if (on(body, loop, o.door)) {
      jamb.append(body.band(loop, 0.11));
    }
  }
  const bodySkin = body.count;
  body.append(lips);

  /* the door: its skin, the faces of its edges, the reveal of its window, and its inner panel */
  const doorDark = new Soup();
  const doorCard = doorSkin.clone().offset(-DOOR_THICK).flip();
  const edges = new Soup();
  for (const loop of doorSkin.loops()) {
    if (on(doorSkin, loop, o.door)) edges.append(doorSkin.band(loop, DOOR_THICK));
    else doorDark.append(doorSkin.band(loop, DOOR_THICK));
  }
  const doorSkinOnly = doorSkin.count;
  doorSkin.append(edges);

  /* the shield stands a hair proud, with a skirt so nothing shows under it */
  shield.offset(0.003);
  const skirt = new Soup();
  for (const loop of shield.loops()) skirt.append(shield.band(loop, 0.007));
  bright.append(shield).append(skirt);

  /* the rims of the lamps: the same skin, polished, a hair proud */
  rims.offset(0.002);
  bright.append(rims);

  glass.offset(-GLASS_SET);
  doorGlass.offset(-GLASS_SET);
  lenses.offset(-0.004);

  /* the lining: the same skin, set in, turned to face the cabin, with the windows and the doorway left open */
  const [zone] = skin.split(o.lined, exact);
  zone.offset(-LINING_SET).flip();
  const ends = zone.loops();
  const [, noWindows] = zone.split(o.liningGlass);
  const [, lining] = noWindows.split(o.door);
  for (const loop of ends) {
    const front = zone.centre(loop)[2] < 0;
    lining.append(zone.lid(loop, 0, 0, front ? 1 : -1));
  }

  const hinge: [number, number, number] = [-(form.halfWidth(SIZE.doorRearZ, 0.6) - 0.012), 0, SIZE.doorRearZ];

  return { body, doorSkin, glass, doorGlass, lenses, bright, tail, dark, doorDark, lining, jamb, doorCard, hinge, bodySkin, doorSkinOnly };
}

/** Silver's geometry: the skin with the distances its shut lines and coach line are drawn from. */
export function dressSilver(soup: Soup, form: Form, o: Outlines, skinPoints = Infinity): BufferGeometry {
  const g = soup.geometry();
  const clamp = (v: number) => Math.max(-0.06, Math.min(0.06, v));
  const seam = soup.attribute(4, (x, y, z, out) => {
    out[0] = clamp(o.bonnet(x, y, z));
    out[1] = clamp(o.frontDoor(x, y, z));
    out[2] = clamp(o.rearDoor(x, y, z));
    out[3] = clamp(Math.min(o.boot(x, y, z), o.spat(x, y, z)));
  });
  /* a turned-in edge lies along an outline all the way down: it is not a line, it is metal */
  for (let i = Math.min(soup.count, skinPoints) * 4; i < seam.length; i++) seam[i] = 0.06;
  g.setAttribute("aSeam", new BufferAttribute(seam, 4));
  const line = new Float32Array(soup.count * 3);
  for (let i = 0; i < soup.count; i++) {
    const x = soup.pos[i * 3];
    const y = soup.pos[i * 3 + 1];
    const z = soup.pos[i * 3 + 2];
    line[i * 3] = clamp(o.coach(x, y, z));
    line[i * 3 + 1] = o.coachShown(x, y, z);
    /* underneath is not polished */
    const down = Math.min(1, Math.max(0, (-soup.nrm[i * 3 + 1] - 0.35) / 0.4));
    const low = Math.min(1, Math.max(0, (form.line("under", z) + 0.07 - y) / 0.05));
    line[i * 3 + 2] = down * low;
  }
  g.setAttribute("aLine", new BufferAttribute(line, 3));
  return g;
}
