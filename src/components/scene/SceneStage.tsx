"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import type { Quality, RideScene, SkyMapInput } from "@/scene/contract";
import { ARRIVES_FIRST, SCENE_PLAN, loadScene } from "@/scene/load";
import { adapt } from "@/stores/adapt";
import { effects, lights, rainbow, scheme } from "@/stores/dash";
import { stage } from "@/stores/stage";
import { mark } from "@/stores/createStore";
import { breath, leanX, leanY } from "@/components/motion/shared";

/**
 * The stage for the scene drawn in three.js (src/scene): one canvas fixed
 * behind the front page. This part owns the frame loop and tells the scene
 * four things: how far down the road the reader is (the journey, worked out
 * from where the page is scrolled to), the arrival, and what the dashboard
 * and the breath say.
 *
 * It is a ladder with two rungs. Everyone starts on the drawn sky and the
 * drawn car, which need nothing. A computer that can run the scene well gets
 * it once the page is idle; it comes up over the drawing when its first frame
 * is ready, and steps back down if anything goes wrong. A phone or a tablet
 * is offered the scene and gets it when the visitor asks (SceneAsk). Reduced
 * motion, a small-memory device, data-saver and a browser without WebGL keep
 * the drawing.
 *
 * Where the scene is on its way the drawn car is kept off the road
 * (html[data-car="away"]), so the scene's car arrives on an empty one. The
 * mark comes off whenever the scene is not coming, or has stepped down.
 *
 * The journey (DESIGN.md): each stretch of the page is one beat.
 *   0 the roadside   1 getting in   2 hour one   3 hour two   4 hour three
 *   5 the lookout    6 and on: the sky alone, behind the programme
 */

/** The parts of the page whose tops mark where each beat begins, in order. */
const BEATS = [".hero", ".get-in-stretch", ".ride-sec", ".scene-two", ".scene-three", ".lookout", ".programme"];

const ARRIVAL_MS = 7200;

/** A quality to run at; "ask" for a device that waits to be asked; or nothing. */
function canRun(): Quality | "ask" | null {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return null;
  if (nav.deviceMemory !== undefined && nav.deviceMemory < 4) return null;
  try {
    if (!document.createElement("canvas").getContext("webgl2")) return null;
  } catch {
    return null;
  }
  /* Phones and tablets keep the drawing until the visitor asks: the scene has not been timed on one yet. */
  if (window.matchMedia("(pointer: coarse)").matches) return "ask";
  if (SCENE_PLAN.rehearse && new URLSearchParams(window.location.search).has("phone")) return "ask";
  return "mid";
}

export default function SceneStage({ sky }: { sky: SkyMapInput }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const path = usePathname();
  /* The front page only. (The path is given without the folder the site is served from.) */
  const home = path === "/";

  useEffect(() => {
    const el = canvas.current;
    if (!home || !el) return;
    const able = canRun();
    if (!able) {
      mark("car", null);
      return;
    }
    /* A phone runs the scene at its lightest. */
    const quality: Quality = able === "ask" ? "low" : able;

    let scene: RideScene | null = null;
    let gone = false;
    let frame = 0;
    let timer = 0;
    let tops: number[] = [];
    let arrivalFrom = 0;
    let arrival = 1;
    /* Is the scene the picture just now? Otherwise the drawn sky is, and the scene rests. */
    let shown = false;
    /*
     * The slow-frame guard. A device that cannot draw the scene at a decent
     * rate must not be left with a page that stutters: the frames drawn in
     * each window of time are counted, and if they are too few the scene
     * steps down for the rest of the visit and the drawn sky comes back.
     */
    let windowFrom = 0;
    let windowFrames = 0;
    let strikes = 0;
    /* Frames drawn so far. The first one can take a while (the graphics chip is given its shaders), so the arrival's clock starts after it. */
    let drawn = 0;
    const unsubscribe: (() => void)[] = [];

    /* Where each beat begins, in page pixels. Measured on load and whenever the page changes height. */
    const measure = () => {
      tops = BEATS.map((sel) => {
        const part = document.querySelector<HTMLElement>(sel);
        /* A part that is not laid out (the stretch for getting in, before the scene is up) has no place on the road. */
        return part && part.getClientRects().length > 0 ? part.getBoundingClientRect().top + window.scrollY : NaN;
      });
    };
    /* The journey for where the page is now: beat i, plus how far through it. A part that is not on the page is skipped. */
    const journey = () => {
      const y = window.scrollY;
      let j = 0;
      for (let i = 0; i < tops.length; i++) {
        const start = tops[i];
        if (Number.isNaN(start) || y < start) continue;
        let end = NaN;
        for (let k = i + 1; k < tops.length && Number.isNaN(end); k++) end = tops[k];
        const length = Number.isNaN(end) ? window.innerHeight : Math.max(1, end - start);
        j = i + Math.min(1, (y - start) / length);
      }
      return j;
    };
    /* While the programme's plain ground covers the whole screen there is nothing to draw. */
    const covered = () => {
      const programme = document.querySelector<HTMLElement>(".programme");
      if (!programme) return false;
      const box = programme.getBoundingClientRect();
      return box.top <= 0 && box.bottom >= window.innerHeight;
    };

    const fit = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, quality === "low" ? 1.25 : 1.75);
      scene?.resize(el.clientWidth, el.clientHeight, ratio);
      measure();
    };
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (!scene) return;
      const j = journey();
      const want = j >= SCENE_PLAN.from && SCENE_PLAN.schemes.includes(scheme.get());
      if (want !== shown) {
        shown = want;
        mark("scene", want ? "3d" : null);
        stage.setScene(want ? scene : null);
      }
      if (!shown || document.hidden || covered()) {
        windowFrom = 0;
        return;
      }
      if (SCENE_PLAN.guard) {
        if (!windowFrom) {
          /* The first frame of a stretch may be busy making its shaders; counting starts after it. */
          windowFrom = now;
          windowFrames = 0;
        } else if (now - windowFrom >= 1500) {
          const rate = (windowFrames * 1000) / (now - windowFrom);
          strikes = rate < 20 ? strikes + 1 : 0;
          windowFrom = now;
          windowFrames = 0;
          if (strikes >= 2) {
            down();
            return;
          }
        } else {
          windowFrames += 1;
        }
      }
      if (arrival < 1) {
        if (drawn < 2) arrivalFrom = now;
        const t = Math.min(1, (now - arrivalFrom) / ARRIVAL_MS);
        arrival = t * t * (3 - 2 * t);
      }
      /* If a graphics chip refuses a shader or loses its way mid-frame, the drawn sky comes back. */
      try {
        scene.set({
          journey: j,
          arrival,
          adapt: adapt.get(),
          breath: breath.get(),
          pointer: effects.get().motion ? { x: leanX.get() * 2, y: leanY.get() * 2 } : { x: 0, y: 0 },
        });
        scene.frame(now);
        drawn += 1;
      } catch {
        down();
      }
    };
    /* The arrival is the one thing the page plays by itself. Any sign that the visitor wants to get on ends it. */
    const hurry = () => {
      if (arrival < 1) arrivalFrom = performance.now() - ARRIVAL_MS * 0.92;
    };
    /* Step down to the drawn sky. The page keeps the road's layout unless it is leaving, so nothing jumps under the reader. */
    const down = (leaving = false) => {
      scene?.dispose();
      scene = null;
      shown = false;
      stage.setScene(null);
      stage.setOffer("no");
      mark("scene", null);
      mark("car", null);
      if (leaving) mark("road", null);
    };
    const lost = () => down();

    const start = async () => {
      const makers = await loadScene().catch(() => null);
      if (gone) return;
      if (!makers) return down();
      try {
        scene = makers.createRideScene(
          { canvas: el, quality, scheme: scheme.get(), lights: lights.get(), still: false, sky },
          { createCar: makers.createCar },
        );
        await scene.ready;
      } catch {
        down();
        return;
      }
      if (gone) return down(true);

      fit();
      /* At the top of the page, and only there, the car arrives. Anywhere else it is already at rest. */
      arrival = SCENE_PLAN.arrival && window.scrollY < 8 ? 0 : 1;
      arrivalFrom = performance.now();
      scene.set({ scheme: scheme.get(), lights: lights.get(), rainbow: rainbow.get() ? 1 : 0, arrival });

      unsubscribe.push(
        scheme.subscribe(() => scene?.set({ scheme: scheme.get() })),
        lights.subscribe(() => scene?.set({ lights: lights.get() })),
        rainbow.subscribe(() => scene?.set({ rainbow: rainbow.get() ? 1 : 0 })),
      );
      window.addEventListener("resize", fit);
      window.addEventListener("wheel", hurry, { passive: true });
      window.addEventListener("touchmove", hurry, { passive: true });
      window.addEventListener("keydown", hurry);
      window.addEventListener("pointerdown", hurry);
      el.addEventListener("webglcontextlost", lost);
      const watch = new ResizeObserver(measure);
      watch.observe(document.body);
      unsubscribe.push(() => watch.disconnect());

      /* The page is told the road is there (which lays out the stretch for getting in), and the road is measured again.
         Whether the scene is the picture is decided frame by frame, from how far along the reader is. */
      mark("road", "3d");
      stage.setOffer("no");
      measure();
      frame = requestAnimationFrame(loop);
    };

    /* The words and the drawing paint first; the heavy part is fetched once the page is idle. */
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const soon = () => {
      timer = window.setTimeout(() => (idle ? idle(() => void start(), { timeout: 1500 }) : void start()), 600);
    };
    if (able === "ask") {
      /* The drawing stays, and the offer is made. Asked for, the scene is fetched at once. */
      mark("car", null);
      stage.setOffer("yes", () => {
        stage.setOffer("coming");
        if (ARRIVES_FIRST) mark("car", "away");
        void start();
      });
    } else {
      /* On a page reached from another of the site's pages, nothing has kept the drawn car off the road yet. */
      if (ARRIVES_FIRST) mark("car", "away");
      if (document.readyState === "complete") soon();
      else window.addEventListener("load", soon, { once: true });
    }

    return () => {
      gone = true;
      window.clearTimeout(timer);
      window.removeEventListener("load", soon);
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", fit);
      window.removeEventListener("wheel", hurry);
      window.removeEventListener("touchmove", hurry);
      window.removeEventListener("keydown", hurry);
      window.removeEventListener("pointerdown", hurry);
      el.removeEventListener("webglcontextlost", lost);
      unsubscribe.forEach((stop) => stop());
      down(true);
    };
  }, [home, sky]);

  if (!home) return null;
  return (
    <div className="scene-stage" aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
