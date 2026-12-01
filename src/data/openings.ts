/*
 * The coming week's spaces. Empty until Rhebe posts them.
 *
 * To add one, remove the two slashes from the example line and change the
 * date and the space. `date` is the day in New Zealand, written year-month-day.
 * `space` is "Morning", "Afternoon" or "Evening" (the names in session.ts).
 * A space that has been taken is removed from the list.
 */
export interface Opening {
  date: string;
  space: "Morning" | "Afternoon" | "Evening";
}

export const openings: Opening[] = [
  // { date: "2026-12-08", space: "Morning" },
];
