<!-- readme-standard: 2026-11-02 -->
<div align="center">

<img src="assets/banner.svg" width="100%" alt="The ride: a road with three stops under a night sky, in ink blue. A preview of a site for Rhebe.">

# The ride

*A preview of a site for Rhebe: a silver car, a night road, and room for silence.*

![Status](https://img.shields.io/badge/Status-a_preview-1f2a55?style=flat-square)
![Kind](https://img.shields.io/badge/Kind-not_yet_Rhebe's-04050b?style=flat-square)
![Listed](https://img.shields.io/badge/Search_engines-not_listed-3b4a7a?style=flat-square)
![For](https://img.shields.io/badge/For-Rhebe-64748b?style=flat-square)

<img src="assets/icons/map-pin.svg" width="16" height="16" alt=""> **You are here:** drasticstatic lab › the ride · a preview · written by a machine from the lab, never edited here

</div>

## <img src="assets/icons/compass.svg" width="24" height="24" alt=""> TL;DR

1. <img src="assets/icons/sprout.svg" width="16" height="16" alt=""> **What this is.** A preview of a website. Christopher W, a friend, set it up as a gift. It is not yet Rhebe's, and Rhebe decides what stays.
2. <img src="assets/icons/heart.svg" width="16" height="16" alt=""> **Whose words these are.** The words are a draft from one conversation, written about Rhebe and never as Rhebe. Each one waits for Rhebe's yes.
3. <img src="assets/icons/users-round.svg" width="16" height="16" alt=""> **Who it is for.** Rhebe, to look at and change. Search engines are told not to list it.
4. <img src="assets/icons/footprints.svg" width="16" height="16" alt=""> **Do this first.** Nothing. Look, if you like.

## <img src="assets/icons/list-checks.svg" width="24" height="24" alt=""> What it does, and what it never does

It shows a night sky with the real shapes of Scorpius, Sagittarius, Orion and Sirius, a silver car with its door open, three hours of road, and a quiet room.

- It asks a visitor's browser for files from this site and from nowhere else: no trackers, no analytics, no outside fonts, pictures or scripts.
- It keeps nothing: no cookies and no storage. A choice (the sky, the lights, the sound) lasts for the visit.
- It has no forms. Writing to Rhebe opens the visitor's own email, and the address is empty until Rhebe gives one.
- Sound is off until someone asks for it, and it is made in the browser.
- "Sing to the sky" and "Hum a note" listen through the microphone only when pressed, on the page only. Nothing is recorded, kept or sent.
- The car is original, as a drawing and as a model. It carries no maker's name, badge or mascot.
- On a computer that can draw it well, the car, the road, the land and the sky are a scene drawn in 3D, in both schemes. It is fetched only where it will run, and the road stands empty until its car arrives. A phone or a tablet keeps the drawing and is offered the scene ("See the road in 3D" on the first screen, "3D" on the dashboard): it is fetched only when asked for. A slower machine and reduced motion keep the drawing, and the scene steps back to the drawing by itself if it cannot keep up.
- A wrong address is not a dead end. It shows "Off the road", a page that says so and sets out every way on. The same page has an address of its own, in the top bar.
- "Support" and "Source on GitHub" stay on a thin strip above the dashboard on every page, and are at the foot of each page too.
- Earlier versions of the site are kept as they were. "Earlier versions", in the ribbon across the top of the preview, lists them.
- A place kept for Rhebe to fill (a photograph, a note, a link) shows on the preview as a dashed box. On the site itself an empty place is simply not there.

## <img src="assets/icons/git-pull-request.svg" width="24" height="24" alt=""> Every word lives in `src/data`

To change what the site says, change the words between the quote marks in `src/data/` and nothing else. Lines marked `confirmed: false` are waiting for Rhebe to read them.

| File | Holds |
|---|---|
| `site.ts` | the name, the colours, the holding page, and the switches (`ready`, `indexable`) |
| `session.ts` | the three hours, the rules, when Rhebe drives |
| `offering.ts` | how a ride is offered, and the way to write to Rhebe |
| `sky.ts` | the stars, their figures and the note for each |
| `room.ts`, `voice.ts` | the Room, the quoted phrases, the note the site is tuned to |
| `circles.ts`, `openings.ts`, `finds.ts`, `dash.ts` | the groups, the coming week's spaces, the small hidden things, the dashboard's words |
| `chrome.ts`, `support.ts` | the top bar, the panels that open over a page, the foot of a page, the thin strip that stays above the dashboard, the page a wrong address lands on ("Off the road"), and the support window |
| `prayer.ts`, `about.ts` | a prayer, and the places kept for Rhebe's own words and pictures |
| `reo.ts` | the few everyday words of te reo Māori the site uses, and where each was checked |
| `lineage.ts` | the earlier versions of the site that are kept |

## What it is built with

| Package | Why | What it loads |
|---|---|---|
| `next`, `react`, `react-dom`, `tailwindcss` | the pages, built once into plain files | scripts and styles from this site itself |
| `framer-motion` | the scenes that follow the scroll | one script, from this site itself |
| `three` | a scene drawn in 3D, on devices that can run it | one script, from this site itself, fetched only where it will run |
| `lucide-react` | the small icons on the dashboard | drawn into the pages |
| `@playwright/test`, `@types/three` (development only) | the tests, and types | nothing in the built site |

Two typefaces, Sorts Mill Goudy and Ysabeau Office, are fetched once when the site is built and then served from the site itself.

## Checks

```sh
npm ci
npm run lint
npm run build:faces          # the holding page into out-holding/, the preview into out/ (and its links checked as served from a folder)
python3 -I scripts/check-links.py out
python3 -I scripts/check-links.py out-holding
node scripts/tripwire.mjs out
node scripts/tripwire.mjs out-holding --teaser
npm run test:smoke
```

To look at it on your own computer: `npm run build:preview`, then `node scripts/serve-out.mjs`, then open the address it prints. Stop it with Ctrl-C.

The picture a link to the site shows when it is shared is `public/og/the-road.jpg`, a still of the first screen. When the first screen changes, make it again: `npm run build:faces`, then `node scripts/make-og.mjs`, and look at it before it is committed.

## Suggest a change

This copy is written by a machine and any edit made here is overwritten. Tell Christopher W ([@drasticstatic](https://github.com/drasticstatic)) in your own words, or open an issue.

<sub>This front door follows the living [README standard](https://github.com/drasticstatic/my-template/blob/main/README-STANDARD.md). Icons: Phosphor duotone (MIT).</sub>
