"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import type { Quality, RideScene } from "@/scene/contract";
import { loadScene } from "@/scene/load";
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
 * drawn car, which need nothing. A device that can run the scene well gets
 * it once the page is idle; it comes up over the drawing when its first frame
 * is ready, and steps back down if anything goes wrong. Reduced motion, a
 * small-memory device, data-saver and a browser without WebGL keep the
 * drawing.
 *
 * The journey (DESIGN.md): each stretch of the page is one beat.
 *   0 the roadside   1 getting in   2 hour one   3 hour two   4 hour three
 *   5 the lookout    6 and on: the sky alone, behind the programme
 */

/** The parts of the page whose tops mark where each beat begins, in order. */
const BEATS = [".hero", ".get-in-stretch", ".ride-sec", ".scene-two", ".scene-three", ".lookout", ".programme"];

const ARRIVAL_MS = 7200;

function canRun(): Quality | null {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return null;
  if (nav.deviceMemory !== undefined && nav.deviceMemory < 4) return null;
  try {
    if (!document.createElement("canvas").getContext("webgl2")) return null;
  } catch {
    return null;
  }
  return window.matchMedia("(pointer: coarse)").matches ? "low" : "mid";
}

export default function SceneStage() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const path = usePathname();
  /* The front page only. (The path is given without the folder the site is served from.) */
  const home = path === "/";

  useEffect(() => {
    const el = canvas.current;
    if (!home || !el) return;
    const quality = canRun();
    if (!quality) return;

    let scene: RideScene | null = null;
    let gone = false;
    let frame = 0;
    let timer = 0;
    let tops: number[] = [];
    let arrivalFrom = 0;
    let arrival = 1;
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
      if (!scene || document.hidden || covered()) return;
      if (arrival < 1) {
        const t = Math.min(1, (now - arrivalFrom) / ARRIVAL_MS);
        arrival = t * t * (3 - 2 * t);
      }
      scene.set({
        journey: journey(),
        arrival,
        adapt: adapt.get(),
        breath: breath.get(),
        pointer: effects.get().motion ? { x: leanX.get() * 2, y: leanY.get() * 2 } : { x: 0, y: 0 },
      });
      scene.frame(now);
    };
    /* The arrival is the one thing the page plays by itself. Any sign that the visitor wants to get on ends it. */
    const hurry = () => {
      if (arrival < 1) arrivalFrom = performance.now() - ARRIVAL_MS * 0.92;
    };
    const down = () => {
      scene?.dispose();
      scene = null;
      stage.setScene(null);
      mark("scene", null);
    };

    const start = async () => {
      const makers = await loadScene().catch(() => null);
      if (!makers || gone) return;
      try {
        scene = makers.createRideScene(
          { canvas: el, quality, scheme: scheme.get(), lights: lights.get(), still: false },
          { createCar: makers.createCar },
        );
        await scene.ready;
      } catch {
        down();
        return;
      }
      if (gone) return down();

      fit();
      /* At the top of the page, and only there, the car arrives. Anywhere else it is already at rest. */
      arrival = window.scrollY < 8 ? 0 : 1;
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
      el.addEventListener("webglcontextlost", down);
      const watch = new ResizeObserver(measure);
      watch.observe(document.body);
      unsubscribe.push(() => watch.disconnect());

      stage.setScene(scene);
      mark("scene", "3d");
      /* Marking the page lays out the stretch for getting in, so the road is measured again. */
      measure();
      frame = requestAnimationFrame(loop);
    };

    /* The words and the drawing paint first; the heavy part is fetched once the page is idle. */
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const soon = () => {
      timer = window.setTimeout(() => (idle ? idle(() => void start(), { timeout: 1500 }) : void start()), 600);
    };
    if (document.readyState === "complete") soon();
    else window.addEventListener("load", soon, { once: true });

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
      el.removeEventListener("webglcontextlost", down);
      unsubscribe.forEach((stop) => stop());
      down();
    };
  }, [home]);

  if (!home) return null;
  return (
    <div className="scene-stage" aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
