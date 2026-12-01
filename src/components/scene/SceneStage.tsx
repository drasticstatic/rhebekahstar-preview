"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import type { Quality, RideScene, SkyMapInput } from "@/scene/contract";
import { ARRIVES_FIRST, SCENE_PLAN, loadScene } from "@/scene/load";
import { adapt } from "@/stores/adapt";
import { effects, lights, rainbow, scheme, view, viewChosen } from "@/stores/dash";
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
 * It is a ladder with two rungs, and the visitor can step between them: the
 * dashboard has a switch for the road, 3D or 2D. Everyone starts on the drawn
 * sky and the drawn car, which need nothing. A device that can run the scene
 * is given it once the page is idle, a phone or a tablet at the lightest
 * setting; it comes up over the drawing when its first frame is ready, and
 * steps back down if anything goes wrong. Reduced motion, a small-memory
 * device and data-saver start on the drawing, and are given the scene only if
 * the visitor asks for it. A browser without WebGL keeps the drawing, and is
 * shown no switch.
 *
 * Where the scene is on its way the drawn car is kept off the road
 * (html[data-car="away"]), so the scene's car arrives on an empty one. The
 * mark comes off whenever the scene is not coming, or has stepped down.
 *
 * The journey (DESIGN.md): each stretch of the page is one beat.
 *   0 the roadside   1 getting in   2 hour one   3 hour two   4 hour three
 *   5 the road's end: the camera lifts to the sky   6 the sign-off: the sky alone
 */

/** The parts of the page whose tops mark where each beat begins, in order. */
const BEATS = [".hero", ".get-in-stretch", ".ride-sec", ".scene-two", ".scene-three", ".roads-end", ".sign-off"];

const ARRIVAL_MS = 7200;

/** Whether this device can run the scene, at what quality, and whether it is given it without being asked. */
function canRun(): { quality: Quality; auto: boolean } | null {
  try {
    if (!document.createElement("canvas").getContext("webgl2")) return null;
  } catch {
    return null;
  }
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const careful =
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    !!nav.connection?.saveData ||
    (nav.deviceMemory !== undefined && nav.deviceMemory < 4);
  /* A phone or a tablet runs the scene at its lightest. */
  const small =
    window.matchMedia("(pointer: coarse)").matches ||
    (SCENE_PLAN.rehearse && new URLSearchParams(window.location.search).has("phone"));
  return { quality: small ? "low" : "mid", auto: !careful };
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
      stage.setOffer("no");
      return;
    }
    const quality = able.quality;
    /* How sharp the scene is drawn. A device that cannot keep up is first given a softer picture, and only then the drawing. */
    const sharpness = quality === "low" ? [1.25, 1, 0.8] : [1.75, 1.25, 1];
    let soften = 0;

    let scene: RideScene | null = null;
    let gone = false;
    /* Has the scene been asked for (fetched, or being fetched)? */
    let started = false;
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
     * each window of time are counted, and if they are too few the scene is
     * drawn less sharply, and at the last steps down to the drawing. A panel
     * open over the page (the glovebox, any dialog) is not the scene's doing,
     * so nothing is counted while one is.
     */
    let windowFrom = 0;
    let windowFrames = 0;
    let strikes = 0;
    /* Frames drawn so far. The first one can take a while (the graphics chip is given its shaders), so the arrival's clock starts after it. */
    let drawn = 0;
    /* This stage changing the switch itself, which is not the visitor asking. */
    let stepping = false;
    let unsubscribe: (() => void)[] = [];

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
    /*
     * The road's layout changes with the switch (the stretch for getting in is only there in 3D). Whatever part the
     * reader is looking at stays where it is on the screen while the page around it changes length.
     */
    const keepPlace = (change: () => void) => {
      const parts = Array.from(document.querySelectorAll<HTMLElement>(".hero, .scene-one, .scene-two, .scene-three, .roads-end, .sign-off"));
      const at = parts.find((p) => p.getBoundingClientRect().bottom > 96);
      const before = at ? at.getBoundingClientRect().top : 0;
      change();
      if (at) window.scrollBy({ top: at.getBoundingClientRect().top - before, behavior: "instant" });
      measure();
    };

    const fit = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, sharpness[soften]);
      scene?.resize(el.clientWidth, el.clientHeight, ratio);
      measure();
    };
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (!scene) return;
      const j = journey();
      const want = view.get() === "3d" && j >= SCENE_PLAN.from && SCENE_PLAN.schemes.includes(scheme.get());
      if (want !== shown) {
        shown = want;
        mark("scene", want ? "3d" : null);
        stage.setScene(want ? scene : null);
      }
      if (!shown || document.hidden) {
        windowFrom = 0;
        return;
      }
      if (SCENE_PLAN.guard) {
        if (document.documentElement.dataset.modal) {
          windowFrom = 0;
        } else if (!windowFrom) {
          /* The first frame of a stretch may be busy making its shaders; counting starts after it. */
          windowFrom = now;
          windowFrames = 0;
        } else if (now - windowFrom >= 1500) {
          const rate = (windowFrames * 1000) / (now - windowFrom);
          strikes = rate < 20 ? strikes + 1 : 0;
          windowFrom = now;
          windowFrames = 0;
          if (strikes >= 2) {
            strikes = 0;
            if (soften < sharpness.length - 1) {
              soften += 1;
              fit();
            } else {
              down();
              return;
            }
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
    const lost = () => down();
    const quiet = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", fit);
      window.removeEventListener("wheel", hurry);
      window.removeEventListener("touchmove", hurry);
      window.removeEventListener("keydown", hurry);
      window.removeEventListener("pointerdown", hurry);
      el.removeEventListener("webglcontextlost", lost);
      unsubscribe.forEach((stop) => stop());
      unsubscribe = [];
    };
    /*
     * Step down to the drawn sky. The page keeps the road's layout unless it is leaving, so nothing jumps under the
     * reader. The switch then reads 2D, and pressing it asks for the scene again.
     */
    const down = (leaving = false) => {
      quiet();
      scene?.dispose();
      scene = null;
      started = false;
      shown = false;
      drawn = 0;
      stage.setScene(null);
      stage.setOffer(leaving ? "no" : "yes");
      mark("scene", null);
      mark("car", null);
      if (leaving) mark("road", null);
      else {
        stepping = true;
        view.set("2d");
        stepping = false;
      }
    };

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
      if (view.get() === "3d") keepPlace(() => mark("road", "3d"));
      else measure();
      stage.setOffer("yes");
      frame = requestAnimationFrame(loop);
    };

    /* The words and the drawing paint first; the heavy part is fetched once the page is idle. Asked for, it is fetched at once. */
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const soon = () => {
      timer = window.setTimeout(() => (idle ? idle(() => void start(), { timeout: 1500 }) : void start()), 600);
    };
    const begin = (atOnce: boolean) => {
      if (started) return;
      started = true;
      soften = 0;
      strikes = 0;
      /* On a page reached from another of the site's pages, nothing has kept the drawn car off the road yet. */
      if (ARRIVES_FIRST) mark("car", "away");
      if (atOnce) {
        stage.setOffer("coming");
        void start();
      } else if (document.readyState === "complete") soon();
      else window.addEventListener("load", soon, { once: true });
    };

    /* The switch on the dashboard. */
    const stopView = view.subscribe(() => {
      if (stepping) return;
      if (view.get() === "3d") {
        if (!started) begin(true);
        else if (scene) keepPlace(() => mark("road", "3d"));
      } else {
        /* The drawing, and the page laid out for it. If the scene was still on its way, it comes up at rest behind the drawing. */
        shown = false;
        stage.setScene(null);
        keepPlace(() => {
          mark("scene", null);
          mark("car", null);
          mark("road", null);
        });
      }
    });

    stage.setOffer("yes");
    const wants3d = viewChosen.get() ? view.get() === "3d" : able.auto;
    if (wants3d) {
      begin(false);
    } else {
      mark("car", null);
      stepping = true;
      view.set("2d");
      stepping = false;
    }

    return () => {
      gone = true;
      stopView();
      window.clearTimeout(timer);
      window.removeEventListener("load", soon);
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
