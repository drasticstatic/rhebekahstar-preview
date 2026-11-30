import * as THREE from "three";

/*
 * Coachwork, the way it is shaped in a workshop: a row of cross-sections set
 * along the car, and a smooth skin stretched over them. Each section says how
 * wide and how tall the body is at that point and how square its corners are;
 * the skin in between is eased, so a bonnet tapers and a roof falls away
 * without a single flat panel.
 */
export interface Section {
  /** Where along the car, in metres (the front is at the larger numbers). */
  x: number;
  /** The bottom and the top of the body here. */
  bottom: number;
  top: number;
  /** Half its width here. */
  half: number;
  /** How square the corners are: 2 is an oval, 5 is nearly a box. */
  square?: number;
}

const ease = (a: number, b: number, c: number, d: number, t: number) => {
  /* A curve that passes through b and c, taking its direction from a and d. */
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
};

export function loft(sections: Section[], around = 44, between = 7): THREE.BufferGeometry {
  /* Ease extra sections in between the ones given. */
  const rings: Required<Section>[] = [];
  const at = (i: number) => sections[Math.max(0, Math.min(sections.length - 1, i))];
  for (let i = 0; i < sections.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const steps = i === sections.length - 2 ? between + 1 : between;
    for (let s = 0; s < steps; s++) {
      const t = s / between;
      rings.push({
        x: b.x + (c.x - b.x) * t,
        bottom: ease(a.bottom, b.bottom, c.bottom, d.bottom, t),
        top: ease(a.top, b.top, c.top, d.top, t),
        half: Math.max(0.01, ease(a.half, b.half, c.half, d.half, t)),
        square: ease(a.square ?? 3, b.square ?? 3, c.square ?? 3, d.square ?? 3, t),
      });
    }
  }

  const positions: number[] = [];
  const index: number[] = [];
  for (const r of rings) {
    const cy = (r.top + r.bottom) / 2;
    const ry = (r.top - r.bottom) / 2;
    const power = 2 / r.square;
    for (let j = 0; j < around; j++) {
      const a = (j / around) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      positions.push(r.x, cy + ry * Math.sign(s) * Math.pow(Math.abs(s), power), r.half * Math.sign(c) * Math.pow(Math.abs(c), power));
    }
  }
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < around; j++) {
      const a = i * around + j;
      const b = i * around + ((j + 1) % around);
      const c = (i + 1) * around + j;
      const d = (i + 1) * around + ((j + 1) % around);
      index.push(a, c, b, b, c, d);
    }
  }
  /* Close the two ends. */
  for (const [ring, flip] of [
    [0, false],
    [rings.length - 1, true],
  ] as const) {
    const r = rings[ring];
    const centre = positions.length / 3;
    positions.push(r.x, (r.top + r.bottom) / 2, 0);
    for (let j = 0; j < around; j++) {
      const a = ring * around + j;
      const b = ring * around + ((j + 1) % around);
      if (flip) index.push(centre, a, b);
      else index.push(centre, b, a);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A wing over a wheel: a flattened tube swept along a curve that lies in one upright plane. */
export function sweep(points: [number, number][], thick: number, wide: number, z: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const g = new THREE.TubeGeometry(curve, 48, thick, 14, false);
  g.scale(1, 1, wide / thick);
  g.translate(0, 0, z);
  g.computeVertexNormals();
  return g;
}

/** An eight-point star, flat, for the top of the bonnet. */
export function starShape(outer: number, inner: number): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 2;
    const long = i % 4 === 0;
    const r = i % 2 === 0 ? (long ? outer : outer * 0.62) : inner;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

/** The body's size at any point along it: the same easing the skin itself uses. */
export function sampler(sections: Section[]): (x: number) => Required<Section> {
  const at = (i: number) => sections[Math.max(0, Math.min(sections.length - 1, i))];
  return (x) => {
    let i = 0;
    while (i < sections.length - 2 && x > sections[i + 1].x) i++;
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const t = Math.max(0, Math.min(1, (x - b.x) / Math.max(1e-6, c.x - b.x)));
    return {
      x,
      bottom: ease(a.bottom, b.bottom, c.bottom, d.bottom, t),
      top: ease(a.top, b.top, c.top, d.top, t),
      half: Math.max(0.01, ease(a.half, b.half, c.half, d.half, t)),
      square: ease(a.square ?? 3, b.square ?? 3, c.square ?? 3, d.square ?? 3, t),
    };
  };
}

/**
 * A panel that lies on the body's side, a hair proud of it: a window, or the
 * lit doorway. `from` and `to` give its front and rear edges at each height
 * (0 at the bottom of the panel, 1 at the top), so an edge can slope.
 */
export function sidePanel(
  sections: Section[],
  low: number,
  high: number,
  from: (t: number) => number,
  to: (t: number) => number,
  side: 1 | -1,
  proud = 0.004,
  across = 12,
  up = 10,
): THREE.BufferGeometry {
  const body = sampler(sections);
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= up; j++) {
    const t = j / up;
    const y = low + (high - low) * t;
    for (let i = 0; i <= across; i++) {
      const u = i / across;
      const x = from(t) + (to(t) - from(t)) * u;
      const r = body(x);
      const cy = (r.top + r.bottom) / 2;
      const ry = Math.max(1e-4, (r.top - r.bottom) / 2);
      const s = Math.max(-0.999, Math.min(0.999, (y - cy) / ry));
      const sin = Math.pow(Math.abs(s), r.square / 2);
      const cos = Math.sqrt(Math.max(0, 1 - sin * sin));
      const z = r.half * Math.pow(cos, 2 / r.square) + proud;
      positions.push(x, y, side * z);
      uvs.push(u, t);
    }
  }
  const row = across + 1;
  for (let j = 0; j < up; j++) {
    for (let i = 0; i < across; i++) {
      const a = j * row + i;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      if (side > 0) index.push(a, b, c, b, d, c);
      else index.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A panel that wraps over the top of the body between two angles: the windscreen, the rear glass. */
export function topPanel(sections: Section[], x0: number, x1: number, a0: number, a1: number, proud = 0.004, along = 8, round = 16): THREE.BufferGeometry {
  const body = sampler(sections);
  const positions: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= along; i++) {
    const x = x0 + ((x1 - x0) * i) / along;
    const r = body(x);
    const cy = (r.top + r.bottom) / 2;
    const ry = (r.top - r.bottom) / 2;
    const power = 2 / r.square;
    for (let j = 0; j <= round; j++) {
      const a = a0 + ((a1 - a0) * j) / round;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const y = cy + ry * Math.sign(s) * Math.pow(Math.abs(s), power);
      const z = r.half * Math.sign(c) * Math.pow(Math.abs(c), power);
      positions.push(x, y + proud * Math.abs(s), z + proud * Math.sign(c) * Math.abs(c));
    }
  }
  const row = round + 1;
  for (let i = 0; i < along; i++) {
    for (let j = 0; j < round; j++) {
      const a = i * row + j;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      index.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
