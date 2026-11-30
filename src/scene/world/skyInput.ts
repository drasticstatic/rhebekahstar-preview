/*
 * From the page's star data to what the scene takes.
 *
 * The scene imports nothing from src/data, so the page calls this with the
 * figures from src/data/sky.ts and hands the result to createRideScene() as
 * `options.sky`. It is a pure function: shapes in, shapes out, and the words
 * (names, notes) are left behind.
 */
import type { SkyFigureInput, SkyMapInput } from "../contract";

/** The parts of a figure in src/data/sky.ts that the scene needs. The data's own type fits this as it stands. */
export interface FigureShape {
  key: string;
  group: "summer" | "winter" | "road";
  lead: string;
  stars: readonly { id: string; ra: number; dec: number; mag: number; warm?: boolean }[];
  lines: readonly (readonly [string, string])[];
}

export function toSkyInput(figures: readonly FigureShape[]): SkyMapInput {
  const out: SkyFigureInput[] = [];
  for (const f of figures) {
    const known = new Set(f.stars.map((s) => s.id));
    out.push({
      key: f.key,
      group: f.group,
      lead: known.has(f.lead) ? f.lead : (f.stars[0]?.id ?? ""),
      stars: f.stars.map((s) => ({ id: s.id, ra: s.ra, dec: s.dec, mag: s.mag, warm: s.warm === true })),
      /* A line to a star that is not in the figure is dropped, so one slip in the data cannot break the sky. */
      lines: f.lines.filter(([a, b]) => known.has(a) && known.has(b)).map(([a, b]) => [a, b] as [string, string]),
    });
  }
  return { figures: out };
}
