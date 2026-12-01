/*
 * A mesh while it is still being worked: points with normals, and faces.
 *
 * The one tool that matters is split(): cut the mesh along the line where a
 * function crosses zero, and get both sides back with a clean shared edge.
 * That is how a window, a door, a lamp and a wheel arch are taken out of the
 * same continuous skin, so each of them keeps the body's own curvature.
 */

import { BufferGeometry, Float32BufferAttribute } from "three";

export type Measure = (x: number, y: number, z: number) => number;
export type NormalAt = (x: number, y: number, z: number, out: number[], at: number) => void;

export class Soup {
  pos: number[] = [];
  nrm: number[] = [];
  idx: number[] = [];
  /** Optional colour per point (r, g, b), for the parts that carry their light with them. */
  col: number[] | null = null;
  /** Optional: how much light reaches each point (1 all of it), for folds and channels. */
  reach: number[] | null = null;

  get count(): number {
    return this.pos.length / 3;
  }

  get faces(): number {
    return this.idx.length / 3;
  }

  add(x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
    this.pos.push(x, y, z);
    this.nrm.push(nx, ny, nz);
    return this.pos.length / 3 - 1;
  }

  distance(a: number, b: number): number {
    const p = this.pos;
    return Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]);
  }

  /** Add a face, wound so that it faces the way its points' normals do. Faces with no area are dropped. */
  face(a: number, b: number, c: number) {
    if (a === b || b === c || a === c) return;
    const p = this.pos;
    const n = this.nrm;
    const ux = p[b * 3] - p[a * 3];
    const uy = p[b * 3 + 1] - p[a * 3 + 1];
    const uz = p[b * 3 + 2] - p[a * 3 + 2];
    const vx = p[c * 3] - p[a * 3];
    const vy = p[c * 3 + 1] - p[a * 3 + 1];
    const vz = p[c * 3 + 2] - p[a * 3 + 2];
    const gx = uy * vz - uz * vy;
    const gy = uz * vx - ux * vz;
    const gz = ux * vy - uy * vx;
    if (gx * gx + gy * gy + gz * gz < 1e-18) return;
    const facing =
      gx * (n[a * 3] + n[b * 3] + n[c * 3]) + gy * (n[a * 3 + 1] + n[b * 3 + 1] + n[c * 3 + 1]) + gz * (n[a * 3 + 2] + n[b * 3 + 2] + n[c * 3 + 2]);
    if (facing >= 0) this.idx.push(a, b, c);
    else this.idx.push(a, c, b);
  }

  /** Add a face exactly as given. */
  raw(a: number, b: number, c: number) {
    this.idx.push(a, b, c);
  }

  clone(): Soup {
    const s = new Soup();
    s.pos = this.pos.slice();
    s.nrm = this.nrm.slice();
    s.idx = this.idx.slice();
    s.col = this.col ? this.col.slice() : null;
    s.reach = this.reach ? this.reach.slice() : null;
    return s;
  }

  /** Move every point along its normal. Negative goes inward. */
  offset(d: number | ((x: number, y: number, z: number) => number)): this {
    const p = this.pos;
    const n = this.nrm;
    for (let i = 0; i < p.length; i += 3) {
      const by = typeof d === "number" ? d : d(p[i], p[i + 1], p[i + 2]);
      p[i] += n[i] * by;
      p[i + 1] += n[i + 1] * by;
      p[i + 2] += n[i + 2] * by;
    }
    return this;
  }

  /** Turn the mesh inside out. */
  flip(): this {
    for (let i = 0; i < this.nrm.length; i++) this.nrm[i] = -this.nrm[i];
    for (let i = 0; i < this.idx.length; i += 3) {
      const t = this.idx[i + 1];
      this.idx[i + 1] = this.idx[i + 2];
      this.idx[i + 2] = t;
    }
    return this;
  }

  /** Apply a function to every point and its normal (for a part that is built in place and then moved). */
  move(fn: (p: number[], at: number, n: number[]) => void): this {
    for (let i = 0; i < this.pos.length; i += 3) fn(this.pos, i, this.nrm);
    return this;
  }

  append(other: Soup): this {
    const base = this.count;
    if (this.col || other.col) {
      if (!this.col) this.col = new Array<number>(this.pos.length).fill(1);
      const from = other.col ?? new Array<number>(other.pos.length).fill(1);
      for (let i = 0; i < from.length; i++) this.col.push(from[i]);
    }
    if (this.reach || other.reach) {
      if (!this.reach) this.reach = new Array<number>(this.count).fill(1);
      const from = other.reach ?? new Array<number>(other.count).fill(1);
      for (let i = 0; i < from.length; i++) this.reach.push(from[i]);
    }
    for (let i = 0; i < other.pos.length; i++) {
      this.pos.push(other.pos[i]);
      this.nrm.push(other.nrm[i]);
    }
    for (let i = 0; i < other.idx.length; i++) this.idx.push(other.idx[i] + base);
    return this;
  }

  /** Paint every point with one colour, or with a colour worked out from where it is and which way it faces. */
  paint(fn: (x: number, y: number, z: number, nx: number, ny: number, nz: number, out: number[]) => void): this {
    const out = [0, 0, 0];
    this.col = new Array<number>(this.pos.length);
    for (let i = 0; i < this.pos.length; i += 3) {
      fn(this.pos[i], this.pos[i + 1], this.pos[i + 2], this.nrm[i], this.nrm[i + 1], this.nrm[i + 2], out);
      this.col[i] = out[0];
      this.col[i + 1] = out[1];
      this.col[i + 2] = out[2];
    }
    return this;
  }

  /**
   * Cut along measure = 0. Returns [the part where it is negative, the part where it is positive].
   * Points made on the cut lie on the cut to well under a millimetre; `normalAt`, when given, sets their normals exactly.
   */
  split(measure: Measure, normalAt?: NormalAt): [Soup, Soup] {
    const p = this.pos;
    const n = this.nrm;
    const count = this.count;
    const g = new Float64Array(count);
    for (let i = 0; i < count; i++) {
      let v = measure(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
      if (Math.abs(v) < 1e-7) v = v < 0 ? -1e-7 : 1e-7;
      g[i] = v;
    }
    const sides: [Soup, Soup] = [new Soup(), new Soup()];
    const seen: [Int32Array, Int32Array] = [new Int32Array(count).fill(-1), new Int32Array(count).fill(-1)];
    const keep = (side: 0 | 1, i: number): number => {
      let at = seen[side][i];
      if (at < 0) {
        at = sides[side].add(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], n[i * 3], n[i * 3 + 1], n[i * 3 + 2]);
        seen[side][i] = at;
      }
      return at;
    };
    const cuts = new Map<number, [number, number]>();
    const tmp = [0, 0, 0];
    const cut = (a: number, b: number): [number, number] => {
      const key = a < b ? a * count + b : b * count + a;
      const had = cuts.get(key);
      if (had) return had;
      /* close in on the crossing along the edge */
      let ta = 0;
      let tb = 1;
      let ga = g[a];
      let gb = g[b];
      let t = ga / (ga - gb);
      let x = 0;
      let y = 0;
      let z = 0;
      for (let pass = 0; pass < 4; pass++) {
        x = p[a * 3] + (p[b * 3] - p[a * 3]) * t;
        y = p[a * 3 + 1] + (p[b * 3 + 1] - p[a * 3 + 1]) * t;
        z = p[a * 3 + 2] + (p[b * 3 + 2] - p[a * 3 + 2]) * t;
        const gt = measure(x, y, z);
        if (Math.abs(gt) < 2e-5) break;
        if (gt < 0 === ga < 0) {
          ta = t;
          ga = gt;
        } else {
          tb = t;
          gb = gt;
        }
        t = ta + ((tb - ta) * ga) / (ga - gb);
      }
      if (normalAt) normalAt(x, y, z, tmp, 0);
      else {
        tmp[0] = n[a * 3] + (n[b * 3] - n[a * 3]) * t;
        tmp[1] = n[a * 3 + 1] + (n[b * 3 + 1] - n[a * 3 + 1]) * t;
        tmp[2] = n[a * 3 + 2] + (n[b * 3 + 2] - n[a * 3 + 2]) * t;
        const len = Math.hypot(tmp[0], tmp[1], tmp[2]) || 1;
        tmp[0] /= len;
        tmp[1] /= len;
        tmp[2] /= len;
      }
      const made: [number, number] = [sides[0].add(x, y, z, tmp[0], tmp[1], tmp[2]), sides[1].add(x, y, z, tmp[0], tmp[1], tmp[2])];
      cuts.set(key, made);
      return made;
    };

    for (let f = 0; f < this.idx.length; f += 3) {
      let a = this.idx[f];
      let b = this.idx[f + 1];
      let c = this.idx[f + 2];
      const na = g[a] < 0 ? 1 : 0;
      const nb = g[b] < 0 ? 1 : 0;
      const nc = g[c] < 0 ? 1 : 0;
      const neg = na + nb + nc;
      if (neg === 3) sides[0].raw(keep(0, a), keep(0, b), keep(0, c));
      else if (neg === 0) sides[1].raw(keep(1, a), keep(1, b), keep(1, c));
      else {
        /* turn the face so that `a` is the point that is alone on its side */
        const lone = neg === 1 ? 1 : 0;
        if ((g[a] < 0 ? 1 : 0) !== lone) {
          if ((g[b] < 0 ? 1 : 0) === lone) [a, b, c] = [b, c, a];
          else [a, b, c] = [c, a, b];
        }
        const mine: 0 | 1 = lone === 1 ? 0 : 1;
        const theirs: 0 | 1 = mine === 0 ? 1 : 0;
        const ab = cut(a, b);
        const ac = cut(a, c);
        sides[mine].raw(keep(mine, a), ab[mine], ac[mine]);
        sides[theirs].raw(ab[theirs], keep(theirs, b), keep(theirs, c));
        sides[theirs].raw(ab[theirs], keep(theirs, c), ac[theirs]);
      }
    }
    return sides;
  }

  /** The open edges of the mesh, chained into loops and walked the way the faces are wound. */
  loops(): number[][] {
    const count = this.count;
    const used = new Map<number, number>();
    for (let f = 0; f < this.idx.length; f += 3) {
      for (let e = 0; e < 3; e++) {
        const a = this.idx[f + e];
        const b = this.idx[f + ((e + 1) % 3)];
        const key = a < b ? a * count + b : b * count + a;
        used.set(key, (used.get(key) ?? 0) + 1);
      }
    }
    const next = new Map<number, number[]>();
    for (let f = 0; f < this.idx.length; f += 3) {
      for (let e = 0; e < 3; e++) {
        const a = this.idx[f + e];
        const b = this.idx[f + ((e + 1) % 3)];
        const key = a < b ? a * count + b : b * count + a;
        if (used.get(key) === 1) {
          const list = next.get(a);
          if (list) list.push(b);
          else next.set(a, [b]);
        }
      }
    }
    const loops: number[][] = [];
    for (const start of Array.from(next.keys())) {
      while ((next.get(start)?.length ?? 0) > 0) {
        const loop: number[] = [start];
        let at = next.get(start)!.pop()!;
        let guard = 0;
        while (at !== start && guard++ < 200000) {
          loop.push(at);
          const list = next.get(at);
          if (!list || list.length === 0) break;
          at = list.pop()!;
        }
        if (loop.length > 2) loops.push(loop);
      }
    }
    return loops;
  }

  /** Where a loop is, roughly: the average of its points. */
  centre(loop: number[]): [number, number, number] {
    let x = 0;
    let y = 0;
    let z = 0;
    for (const i of loop) {
      x += this.pos[i * 3];
      y += this.pos[i * 3 + 1];
      z += this.pos[i * 3 + 2];
    }
    return [x / loop.length, y / loop.length, z / loop.length];
  }

  /**
   * A band that starts on an open edge and turns in under the skin: the edge
   * of a door, the reveal of a window, the lip of a wheel arch. `depth` is how
   * far it goes in; `steps` above 1 rolls it.
   */
  band(loop: number[], depth: number, steps = 1, lean = 0, start = 0): Soup {
    const out = new Soup();
    const p = this.pos;
    const n = this.nrm;
    const m = loop.length;
    const rows: number[][] = [];
    for (let s = 0; s <= steps; s++) rows.push([]);
    for (let i = 0; i < m; i++) {
      const before = loop[(i + m - 1) % m];
      const here = loop[i];
      const after = loop[(i + 1) % m];
      let tx = p[after * 3] - p[before * 3];
      let ty = p[after * 3 + 1] - p[before * 3 + 1];
      let tz = p[after * 3 + 2] - p[before * 3 + 2];
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl;
      ty /= tl;
      tz /= tl;
      const nx = n[here * 3];
      const ny = n[here * 3 + 1];
      const nz = n[here * 3 + 2];
      /* toward the opening: the edge runs with the faces on its left, seen from outside */
      let ox = ty * nz - tz * ny;
      let oy = tz * nx - tx * nz;
      let oz = tx * ny - ty * nx;
      const ol = Math.hypot(ox, oy, oz) || 1;
      ox /= ol;
      oy /= ol;
      oz /= ol;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        /* rolled: start along the skin's normal, finish facing the opening */
        const a = steps > 1 ? (1 - t) * (Math.PI / 2) : 0;
        const bx = steps > 1 ? ox * Math.cos(a) + nx * Math.sin(a) : ox;
        const by = steps > 1 ? oy * Math.cos(a) + ny * Math.sin(a) : oy;
        const bz = steps > 1 ? oz * Math.cos(a) + nz * Math.sin(a) : oz;
        const d = start + (depth - start) * t;
        const side = lean * t;
        rows[s].push(out.add(p[here * 3] - nx * d + ox * side, p[here * 3 + 1] - ny * d + oy * side, p[here * 3 + 2] - nz * d + oz * side, bx, by, bz));
      }
    }
    for (let s = 0; s < steps; s++) {
      for (let i = 0; i < m; i++) {
        const j = (i + 1) % m;
        out.face(rows[s][i], rows[s][j], rows[s + 1][j]);
        out.face(rows[s][i], rows[s + 1][j], rows[s + 1][i]);
      }
    }
    return out;
  }

  /** Fill a loop with a fan from its centre, facing `nx, ny, nz`. */
  lid(loop: number[], nx: number, ny: number, nz: number, inset = 0): Soup {
    const out = new Soup();
    const [cx, cy, cz] = this.centre(loop);
    const hub = out.add(cx - nx * inset, cy - ny * inset, cz - nz * inset, nx, ny, nz);
    const rim = loop.map((i) => out.add(this.pos[i * 3] - nx * inset, this.pos[i * 3 + 1] - ny * inset, this.pos[i * 3 + 2] - nz * inset, nx, ny, nz));
    for (let i = 0; i < rim.length; i++) out.face(hub, rim[i], rim[(i + 1) % rim.length]);
    return out;
  }

  /** Extra numbers per point, worked out from where each point is. */
  attribute(size: number, fn: (x: number, y: number, z: number, out: number[]) => void): Float32Array {
    const data = new Float32Array(this.count * size);
    const out = new Array<number>(size).fill(0);
    for (let i = 0; i < this.count; i++) {
      fn(this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2], out);
      for (let k = 0; k < size; k++) data[i * size + k] = out[k];
    }
    return data;
  }

  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new Float32BufferAttribute(this.nrm, 3));
    if (this.col) g.setAttribute("color", new Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    return g;
  }
}
