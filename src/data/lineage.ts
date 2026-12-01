/*
 * The time machine: every version of this place, oldest first.
 *
 * Each earlier version is kept as it was and can still be opened from the
 * preview, so that anything in an older one that is missed can be found
 * again. The list shows on the preview only, in the panel its badge opens. The site at its own address
 * shows the newest version and nothing else.
 *
 * `path` is where a version lives under the preview's own address; the one
 * with `now: true` is this one. `open: false` hides a stop that does not exist
 * yet. The names match the lab's list of what is published
 * (scripts/preview-stops.txt, in the lab).
 */
export interface Stop {
  id: string;
  label: string;
  note: string;
  /** The day it was made, as words. */
  when: string;
  path: string;
  now?: boolean;
  open: boolean;
}

export const lineage: {
  confirmed: boolean;
  /** The words on a link to the list. */
  button: string;
  title: string;
  lead: string;
  here: string;
  later: string;
  close: string;
  stops: Stop[];
} = {
  confirmed: false,
  button: "Earlier versions",
  title: "The time machine",
  lead: "Every version of this place, oldest first. Each one is kept as it was.",
  here: "You are here",
  later: "Not yet",
  close: "Close",
  stops: [
    {
      id: "first-draft",
      label: "The first draft",
      note: "One page, written on the day of the call.",
      when: "28 November 2026",
      path: "earlier/first-draft/",
      open: true,
    },
    {
      id: "first-ride",
      label: "The first ride",
      note: "The first whole site: the car, the three hours, the lookout and the Room.",
      when: "28 November 2026",
      path: "earlier/first-ride/",
      open: true,
    },
    {
      id: "second-pass",
      label: "The second pass",
      note: "New type and colour, more of what was said on the call, and places kept for Rhebe.",
      when: "29 November 2026",
      path: "earlier/second-pass/",
      open: true,
    },
    {
      id: "third-pass",
      label: "The third pass",
      note: "A bar that stays at the top, the lookout on a page of its own, the scene on a phone, and a switch for the road.",
      when: "1 December 2026",
      path: "",
      now: true,
      open: true,
    },
    {
      id: "own",
      label: "Rhebe's own address",
      note: "When Rhebe says go.",
      when: "",
      path: "",
      open: false,
    },
  ],
};
