/*
 * The coachwork as one smooth field.
 *
 * The body is not drawn panel by panel. It is a handful of volumes (a low
 * hull whose deck is the shoulder, two front wings, a long bonnet that begins
 * at the prow, and an upright cabin whose roof falls into a boat tail) joined
 * with fillets, the way clay is added to a buck. The field is negative inside
 * the car and positive outside, in metres, so the skin is where it is zero
 * and its slope is the surface normal.
 *
 * Space: metres, +Y up, the nose toward -Z, the left side at -X.
 * Every profile is a handful of knots eased into one curve, so changing the
 * car means changing numbers in LINES below and nothing else.
 */

export const SIZE = {
  noseZ: -3.45,
  tailZ: 3.15,
  frontAxleZ: -2.25,
  rearAxleZ: 1.85,
  wheelRadius: 0.39,
  /** Half the track, to the middle of a tyre. */
  trackHalf: 0.815,
  tyreWidth: 0.275,
  /** The opening round a front wheel. */
  archRadius: 0.452,
  /** The glass starts here (the belt) and the side glass ends here (the cant rail). */
  beltY: 0.935,
  /** The front door, the pillar between the doors, and the rear door, which is hinged at its rear edge. */
  frontDoorZ: -0.6,
  pillarZ: 0.46,
  doorRearZ: 1.42,
  lampX: 0.725,
  lampY: 0.7,
  lampRadius: 0.108,
} as const;

type Knots = ReadonlyArray<readonly [number, number]>;

const Z_LO = -3.9;
const Z_HI = 3.6;
const COUNT = 1200;
const PER_METRE = (COUNT - 1) / (Z_HI - Z_LO);

/** A curve through the knots that never overshoots them, sampled and then softened so its curvature is continuous. */
function table(knots: Knots, soften: number): Float32Array {
  const n = knots.length;
  const h: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    h.push(knots[i + 1][0] - knots[i][0]);
    slope.push((knots[i + 1][1] - knots[i][1]) / h[i]);
  }
  const m = new Array<number>(n).fill(0);
  m[0] = slope[0];
  m[n - 1] = slope[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (slope[i - 1] * slope[i] <= 0) m[i] = 0;
    else {
      const a = 2 * h[i] + h[i - 1];
      const b = h[i] + 2 * h[i - 1];
      m[i] = (a + b) / (a / slope[i - 1] + b / slope[i]);
    }
  }
  const raw = new Float32Array(COUNT);
  let k = 0;
  for (let i = 0; i < COUNT; i++) {
    const z = Z_LO + i / PER_METRE;
    if (z <= knots[0][0]) raw[i] = knots[0][1] + (z - knots[0][0]) * m[0];
    else if (z >= knots[n - 1][0]) raw[i] = knots[n - 1][1] + (z - knots[n - 1][0]) * m[n - 1];
    else {
      while (z > knots[k + 1][0]) k++;
      const t = (z - knots[k][0]) / h[k];
      const t2 = t * t;
      const t3 = t2 * t;
      raw[i] =
        (2 * t3 - 3 * t2 + 1) * knots[k][1] +
        (t3 - 2 * t2 + t) * h[k] * m[k] +
        (-2 * t3 + 3 * t2) * knots[k + 1][1] +
        (t3 - t2) * h[k] * m[k + 1];
    }
  }
  if (soften <= 0) return raw;
  const reach = Math.ceil(3 * soften * PER_METRE);
  const weights: number[] = [];
  let total = 0;
  for (let j = -reach; j <= reach; j++) {
    const w = Math.exp(-0.5 * (j / (soften * PER_METRE)) ** 2);
    weights.push(w);
    total += w;
  }
  const out = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    let sum = 0;
    for (let j = -reach; j <= reach; j++) {
      const at = Math.max(0, Math.min(COUNT - 1, i + j));
      sum += raw[at] * weights[j + reach];
    }
    out[i] = sum / total;
  }
  return out;
}

/*
 * The lines of the car. Each is [z, value]. Heights are above the road.
 * Read them as a coachbuilder's side elevation and plan.
 */
const LINES = {
  /* The underside: sills low between the wheels, rising under the chin and under the tail. */
  under: [[-3.45, 0.4], [-3.2, 0.29], [-2.95, 0.2], [-2.65, 0.165], [2.25, 0.165], [2.6, 0.23], [2.9, 0.36], [3.15, 0.5]],

  /* The hull: the low body that carries everything. Its deck is the shoulder, one line from wing to tail. */
  hullHalf: [[-3.12, 0.95], [-2.8, 1.0], [-2.25, 1.025], [-1.7, 1.015], [-1.1, 0.998], [-0.6, 0.992], [0.2, 0.998], [1.2, 1.004], [1.85, 1.012], [2.3, 0.94], [2.65, 0.74], [2.9, 0.5], [3.05, 0.32], [3.15, 0.2]],
  hullDeck: [[-3.12, 0.6], [-2.9, 0.66], [-2.25, 0.76], [-1.8, 0.82], [-1.2, 0.875], [-0.6, 0.9], [0.5, 0.9], [1.3, 0.904], [1.85, 0.915], [2.3, 0.898], [2.7, 0.85], [3.0, 0.797], [3.15, 0.775]],

  /* The front wings: they rise out of the deck beside the bonnet, fullest over the wheels, and sweep back and down into the shoulder. */
  wingX: [[-3.12, 0.725], [-2.25, 0.74], [-1.0, 0.82], [-0.3, 0.84]],
  wingTop: [[-3.12, 0.9], [-2.8, 0.935], [-2.25, 0.966], [-1.6, 0.948], [-1.1, 0.92], [-0.6, 0.9], [0, 0.895]],
  wingRun: [[-3.12, 0.3], [-2.25, 0.36], [-1.2, 0.42], [-0.3, 0.42]],

  /* The bonnet: long and nearly level, with one crease from the prow to the windscreen. In plan it is a bow. */
  bonnetHalf: [[-3.45, 0.12], [-3.3, 0.16], [-3.05, 0.235], [-2.7, 0.3], [-2.25, 0.35], [-1.5, 0.45], [-0.9, 0.55], [-0.45, 0.62], [0, 0.64]],
  bonnetTop: [[-3.45, 0.975], [-3.3, 0.985], [-2.6, 1.0], [-1.6, 1.02], [-0.6, 1.035], [0, 1.035]],
  bonnetFoot: [[-3.45, 0.39], [-3.3, 0.31], [-3.1, 0.25], [-2.8, 0.25], [0, 0.3]],
  bonnetPitch: [[-3.45, 0.14], [-2.4, 0.12], [-0.6, 0.085]],
  bonnetEdge: [[-3.45, 0.05], [-2.6, 0.1], [-0.6, 0.16]],

  /* The cabin: glass that leans in, a windscreen with a raked curve, a roof that runs level and then flows into the tail. Half-width is at the belt. */
  cabinHalf: [[-0.75, 0.82], [-0.45, 0.885], [0, 0.93], [0.6, 0.945], [1.2, 0.94], [1.6, 0.905], [2.0, 0.82], [2.4, 0.67], [2.75, 0.48], [3.0, 0.3], [3.12, 0.19]],
  roof: [[-0.72, 0.88], [-0.6, 1.03], [-0.42, 1.2], [-0.25, 1.325], [-0.1, 1.392], [0.1, 1.414], [0.6, 1.42], [1.2, 1.415], [1.6, 1.39], [1.95, 1.315], [2.3, 1.185], [2.65, 1.025], [2.95, 0.885], [3.15, 0.795]],
  cabinCorner: [[-0.6, 0.1], [-0.1, 0.13], [0.3, 0.2], [1.5, 0.2], [2.2, 0.18], [3.1, 0.1]],
  cabinBow: [[-0.6, -0.2], [-0.1, -0.16], [0.5, 0], [1.2, 0.04], [1.9, 0.26], [3.1, 0.2]],
} satisfies Record<string, Knots>;

export type LineName = keyof typeof LINES;

/** How much each line is softened, in metres. The shoulder is a long, slow line; the roof keeps its corners. */
const SOFTEN: Partial<Record<LineName, number>> = { roof: 0.06, hullDeck: 0.1, hullHalf: 0.09, wingTop: 0.09, under: 0.09, bonnetTop: 0.04, bonnetFoot: 0.05, bonnetHalf: 0.035 };

const NAMES = Object.keys(LINES) as LineName[];
const INDEX = Object.fromEntries(NAMES.map((name, i) => [name, i])) as Record<LineName, number>;

/* Smooth joins. `join` adds material with a fillet of about k; `trim` takes it away. Both keep curvature continuous. */
function join(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * h * k * (1 / 6);
}
function trim(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * h * k * (1 / 6);
}

/**
 * Distance, to first order, from a rounded section: (|x|/a)^p + (|y|/b)^p = 1.
 * p = 2 is an ellipse; higher is squarer. The curvature is continuous all the way round.
 */
export function rounded(dx: number, dy: number, a: number, b: number, p: number): number {
  const X = Math.abs(dx) / a;
  const Y = Math.abs(dy) / b;
  const u = Math.pow(X, p);
  const v = Math.pow(Y, p);
  const s = u + v;
  if (s < 1e-12) return -Math.min(a, b);
  const rho = Math.pow(s, 1 / p);
  const gx = X > 1e-7 ? u / (X * a) : 0;
  const gy = Y > 1e-7 ? v / (Y * b) : 0;
  const g = (rho / s) * Math.hypot(gx, gy);
  return (rho - 1) / g;
}

/** Smooth joins, for the outlines drawn on the skin too. */
export { join, trim };

export interface Form {
  /** The field: negative inside the coachwork. */
  field(x: number, y: number, z: number): number;
  /** The outward normal at a point on (or near) the skin, written into `out` at `at`. */
  normal(x: number, y: number, z: number, out: Float32Array | number[], at: number): void;
  /** How far the cabin stands proud of everything else at this point: positive on the glasshouse and roof. */
  cabinLead(x: number, y: number, z: number): number;
  /** How far the bonnet stands proud of the wings and hull: positive on the bonnet and the prow. */
  bonnetLead(x: number, y: number, z: number): number;
  /** One of the car's lines at z. */
  line(name: LineName, z: number): number;
  /** The widest the body is at z, at the height of the flank. */
  halfWidth(z: number, y?: number): number;
  /** The height of the shoulder line (where the side turns in) at z. */
  shoulder(z: number): number;
  /** The height of the skin on the centre line, or at x, looking down from above. */
  top(z: number, x?: number): number;
}

export function createForm(): Form {
  const tabs = NAMES.map((name) => table(LINES[name], SOFTEN[name] ?? 0.06));

  /* One place along the car at a time: seek(z), then read any line. */
  let cell = 0;
  let w0 = 0;
  let w1 = 0;
  let w2 = 0;
  let w3 = 0;
  function seek(z: number) {
    const f = Math.max(1, Math.min(COUNT - 3, (z - Z_LO) * PER_METRE));
    cell = Math.floor(f);
    const t = f - cell;
    const t2 = t * t;
    const t3 = t2 * t;
    w0 = -0.5 * t3 + t2 - 0.5 * t;
    w1 = 1.5 * t3 - 2.5 * t2 + 1;
    w2 = -1.5 * t3 + 2 * t2 + 0.5 * t;
    w3 = 0.5 * t3 - 0.5 * t2;
  }
  function read(i: number): number {
    const tab = tabs[i];
    return tab[cell - 1] * w0 + tab[cell] * w1 + tab[cell + 1] * w2 + tab[cell + 2] * w3;
  }
  /* The roof is read on its own, because the windscreen and the rear glass are bowed across the car. */
  const roofTab = tabs[INDEX.roof];
  function roofAt(z: number): number {
    const f = Math.max(1, Math.min(COUNT - 3, (z - Z_LO) * PER_METRE));
    const c = Math.floor(f);
    const t = f - c;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      roofTab[c - 1] * (-0.5 * t3 + t2 - 0.5 * t) + roofTab[c] * (1.5 * t3 - 2.5 * t2 + 1) + roofTab[c + 1] * (-1.5 * t3 + 2 * t2 + 0.5 * t) + roofTab[c + 2] * (0.5 * t3 - 0.5 * t2)
    );
  }

  /* The section at the last z asked for. */
  let atZ = NaN;
  let under = 0;
  let hullHalf = 0;
  let hullDeck = 0;
  let wingX = 0;
  let wingRise = 0;
  let wingRun = 1;
  let bonnetOn = false;
  let bonnetHalf = 0;
  let bonnetTop = 0;
  let bonnetFoot = 0;
  let bonnetPitch = 0;
  let bonnetEdge = 0;
  let cabinOn = false;
  let cabinHalf = 0;
  let cabinCorner = 0;
  let cabinBow = 0;

  const FULL_Y = 0.44;
  const TUCK = 0.07;
  const SIDE_CROWN = 0.034;
  const WING_CROWN = 0.03;
  const SHOULDER_DROP = 0.05;
  const FACET_COS = Math.cos((52 * Math.PI) / 180);
  const FACET_SIN = Math.sin((52 * Math.PI) / 180);
  const NOSE_Z = -2.78;
  const NOSE_LONG = 0.38;
  const BELT = SIZE.beltY;

  function section(z: number) {
    if (z === atZ) return;
    atZ = z;
    seek(z);
    under = read(INDEX.under);

    /* Hull */
    hullHalf = read(INDEX.hullHalf);
    hullDeck = read(INDEX.hullDeck);

    /* Wings: a rise in the deck, outboard, highest over the wheel. */
    wingX = read(INDEX.wingX);
    wingRun = read(INDEX.wingRun);
    wingRise = Math.max(0, read(INDEX.wingTop) - hullDeck);

    /* Bonnet: runs back under the cabin and stops there. */
    bonnetOn = z < 0;
    if (bonnetOn) {
      bonnetHalf = read(INDEX.bonnetHalf);
      bonnetTop = read(INDEX.bonnetTop);
      bonnetFoot = read(INDEX.bonnetFoot);
      bonnetPitch = read(INDEX.bonnetPitch);
      bonnetEdge = read(INDEX.bonnetEdge);
    }

    /* Cabin */
    cabinOn = z > -0.95 && z < 3.3;
    if (cabinOn) {
      cabinHalf = read(INDEX.cabinHalf);
      cabinCorner = read(INDEX.cabinCorner);
      cabinBow = read(INDEX.cabinBow);
    }
  }

  const VEE = (48 * Math.PI) / 180;
  const VEE_COS = Math.cos(VEE);
  const VEE_SIN = Math.sin(VEE);
  const STEM = 0.007;
  const CREASE = 0.006;
  const STERN = (24 * Math.PI) / 180;
  const STERN_COS = Math.cos(STERN);
  const STERN_SIN = Math.sin(STERN);
  const STERN_ROUND = 0.026;

  let lastCabin = 9;
  let lastBonnet = 9;
  let lastLow = 9;
  let lastRest = 9;

  function field(x: number, y: number, z: number): number {
    section(z);
    const ax = Math.abs(x);

    /* The top of the hull: the deck, with a wing rising out of it outboard. */
    let deck = hullDeck;
    let slope = 0;
    const crown = WING_CROWN * Math.min(1, wingRise / 0.1);
    if (wingRise > 0) {
      const t = (wingX - ax) / wingRun;
      if (t <= 0) {
        const u = Math.min(1, (ax - wingX) / Math.max(0.05, hullHalf - wingX));
        deck += wingRise - crown * u * u;
      } else if (t < 1) {
        const c = Math.cos((Math.PI / 2) * t);
        deck += wingRise * c * c;
        slope = ((wingRise * Math.PI) / (2 * wingRun)) * Math.sin(Math.PI * t);
      }
    }
    const top = (y - deck) / Math.sqrt(1 + slope * slope);

    /* The side: fullest at knee height, tucked under at the sill, a soft crown up to the shoulder line. */
    const shoulder = hullDeck + wingRise - crown - SHOULDER_DROP;
    let sideX = hullHalf;
    const full = Math.max(FULL_Y, under + 0.12);
    if (y < full) {
      const u = Math.min(1.3, (full - y) / (full - under));
      sideX -= TUCK * Math.pow(u, 2.4);
    } else {
      const u = Math.min(1.4, (y - full) / Math.max(0.05, shoulder - full));
      sideX -= SIDE_CROWN * u * u;
    }
    const side = ax - sideX;
    /* Above the shoulder line the skin turns in on a narrow face that catches the sky. */
    const facet = (ax - (hullHalf - SIDE_CROWN)) * FACET_COS + (y - shoulder) * FACET_SIN;
    /* the line is crisp along the flank and softens away over the front wing, so it never ends in a pinch */
    const soft = Math.min(1, Math.max(0, (-1.55 - z) / 0.8));
    const ease = soft * soft * (3 - 2 * soft);
    let d = trim(trim(side, facet, 0.016 + 0.1 * ease), top, 0.03 + 0.07 * ease);
    d = trim(d, under - y, 0.06);

    /* The front of the hull: a low, rounded apron between the wings, behind the prow. */
    if (z < -2.3) {
      const X = Math.min(0.999, ax / 0.98);
      const q = Math.pow(X, 2.6);
      const plan = 1 - Math.pow(1 - q, 1 / 2.6);
      const steep = Math.min(6, (0.42 / 0.98) * Math.pow(X, 1.6) * Math.pow(1 - q, 1 / 2.6 - 1));
      const lift = y - 0.46;
      const face = -3.0 + 0.42 * plan + 0.7 * lift * lift;
      d = trim(d, (face - z) / Math.sqrt(1 + steep * steep), 0.13);
    }

    /* The wings' noses: each wing tapers forward, in plan and in height, to a rounded housing for its lamp. */
    if (z < -2.18) {
      const lx = ax - SIZE.lampX;
      const ly = y - SIZE.lampY;
      const lz = z - NOSE_Z;
      const rx = lx > 0 ? 0.266 : 0.225;
      const ry = ly > 0 ? 0.225 : 0.36;
      const rz = lz < 0 ? NOSE_LONG : 0.62;
      const ex = lx / rx;
      const ey = ly / ry;
      const ez = lz / rz;
      const k0 = Math.sqrt(ex * ex + ey * ey + ez * ez);
      const k1 = Math.sqrt((ex * ex) / (rx * rx) + (ey * ey) / (ry * ry) + (ez * ez) / (rz * rz));
      const nose = k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -0.2;
      d = join(d, nose, 0.085);
    }
    lastLow = d;

    /* Bonnet and prow: upright sides, a pitched top with one crease, and a veed face that ends in the stem. */
    lastBonnet = 9;
    if (bonnetOn) {
      const side = (ax - bonnetHalf * (1 + 0.9 * Math.min(0.26, Math.max(0, bonnetTop - y)))) * 0.97;
      const top = (y - (bonnetTop - bonnetPitch * (Math.sqrt(x * x + CREASE * CREASE) - CREASE))) * 0.99;
      let b = trim(side, top, bonnetEdge);
      b = trim(b, bonnetFoot - y, 0.08);
      const lean = (y - 0.68) / 0.3;
      const stem = SIZE.noseZ + 0.024 * lean * lean;
      const vee = (stem - z) * VEE_COS + (Math.sqrt(x * x + STEM * STEM) - STEM) * VEE_SIN;
      b = trim(b, vee, 0.02);
      if (z > -0.2) b = Math.max(b, (z + 0.2) * 0.9);
      lastBonnet = b;
      d = join(d, b, 0.12);
    }

    /* Cabin: leaning glass, a crowned roof, and the two joined by a rounded cant rail. */
    lastRest = d;
    lastCabin = 9;
    if (cabinOn && y > 0.7) {
      const rise = Math.max(-0.12, y - BELT);
      const side = (ax - (cabinHalf - 0.2 * rise - 0.5 * rise * rise)) * 0.975;
      const across = Math.min(1.3, ax / cabinHalf);
      const zr = z + cabinBow * across * across;
      const crown = roofAt(zr);
      const fall = (roofAt(zr + 0.02) - crown) / 0.02;
      const top = (y - (crown - 0.045 * across * across)) / Math.sqrt(1 + fall * fall);
      const k = trim(side, top, cabinCorner);
      lastCabin = k;
      d = join(d, k, 0.05);
    }

    /* The stern: the tail is closed to a small upright edge. */
    if (z > 2.6) {
      const stern = (z - SIZE.tailZ) * STERN_COS + (Math.sqrt(x * x + STERN_ROUND * STERN_ROUND) - STERN_ROUND) * STERN_SIN;
      d = trim(d, stern, 0.07);
    }
    return d;
  }

  const H = 0.0012;
  function normal(x: number, y: number, z: number, out: Float32Array | number[], at: number) {
    const nx = field(x + H, y, z) - field(x - H, y, z);
    const ny = field(x, y + H, z) - field(x, y - H, z);
    const nz = field(x, y, z + H) - field(x, y, z - H);
    const len = Math.hypot(nx, ny, nz) || 1;
    out[at] = nx / len;
    out[at + 1] = ny / len;
    out[at + 2] = nz / len;
  }

  function cabinLead(x: number, y: number, z: number): number {
    field(x, y, z);
    return lastRest - lastCabin;
  }

  function bonnetLead(x: number, y: number, z: number): number {
    field(x, y, z);
    return lastLow - lastBonnet;
  }

  function line(name: LineName, z: number): number {
    seek(z);
    return read(INDEX[name]);
  }

  function halfWidth(z: number, y = 0.6): number {
    let lo = 0;
    let hi = 1.5;
    if (field(0, y, z) > 0) return 0;
    for (let i = 0; i < 28; i++) {
      const mid = (lo + hi) / 2;
      if (field(mid, y, z) < 0) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  function top(z: number, x = 0): number {
    let lo = 0.3;
    let hi = 1.8;
    if (field(x, lo, z) > 0) return 0;
    /* walk down from above to the first skin */
    let y = hi;
    while (y > lo && field(x, y, z) > 0) y -= 0.02;
    lo = y;
    hi = y + 0.02;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      if (field(x, mid, z) < 0) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  function shoulder(z: number): number {
    seek(z);
    const deck = read(INDEX.hullDeck);
    const rise = Math.max(0, read(INDEX.wingTop) - deck);
    return deck + rise - WING_CROWN * Math.min(1, rise / 0.1) - SHOULDER_DROP;
  }

  return { field, normal, cabinLead, bonnetLead, line, halfWidth, shoulder, top };
}
