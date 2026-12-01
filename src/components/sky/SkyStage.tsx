"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useMotionValueEvent, useReducedMotion, useScroll, useVelocity } from "framer-motion";
import type { Figure } from "@/data/sky";
import { createSky, type Sky } from "@/engines/sky";
import { effects, lights, rainbow, scheme } from "@/stores/dash";
import { stage } from "@/stores/stage";
import { adapt, watchTheDark } from "@/stores/adapt";

/**
 * The sky behind the whole page: one canvas, fixed in place, drawn by the sky
 * engine. This part only passes the engine what it needs to know. The figures
 * arrive as a prop from the server side, so no words are carried in here.
 */
export default function SkyStage({ figures, label }: { figures: Figure[]; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const sky = useRef<Sky | null>(null);
  const reduced = useReducedMotion();
  const path = usePathname();
  const worn = scheme.use();
  const lamps = lights.use();
  const warriors = rainbow.use();
  const fx = effects.use();
  const { scrollY } = useScroll();
  const speed = useVelocity(scrollY);

  useEffect(() => {
    if (!canvas.current) return;
    const made = createSky(canvas.current, figures);
    sky.current = made;
    stage.setSky(made);
    let frame = 0;
    const resize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => made.resize());
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "mouse") made.setPointer(e.clientX, e.clientY);
    };
    const gone = () => made.setPointer(null, null);
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", gone);
    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", gone);
      cancelAnimationFrame(frame);
      stage.setSky(null);
      made.destroy();
      sky.current = null;
    };
  }, [figures]);

  useEffect(() => {
    /* The stylesheet has to settle on the scheme's colours before the canvas reads them. */
    const id = requestAnimationFrame(() => sky.current?.setScheme(worn));
    return () => cancelAnimationFrame(id);
  }, [worn]);
  useEffect(() => sky.current?.setLights(lamps), [lamps]);
  /* Night vision: the sky gives more to someone who stays. Without motion it is simply all there. */
  useEffect(() => {
    const stop = watchTheDark(!!reduced);
    const tell = () => sky.current?.setAdapt(adapt.get());
    tell();
    const unsubscribe = adapt.subscribe(tell);
    return () => {
      unsubscribe();
      stop();
    };
  }, [reduced]);
  useEffect(() => sky.current?.setRainbow(warriors), [warriors]);
  useEffect(() => sky.current?.setNames(fx.names), [fx.names]);
  useEffect(() => sky.current?.setMotion(!reduced && fx.motion && lamps !== "down"), [reduced, fx.motion, lamps]);
  /* While the scene in three.js is up it covers this sky, so this one stops drawing; it starts again if the scene steps down. */
  useEffect(
    () =>
      stage.onScene(() => {
        sky.current?.setMotion(stage.scene ? false : !reduced && effects.get().motion && lights.get() !== "down");
      }),
    [reduced],
  );
  useEffect(() => sky.current?.setMode(path.replace(/\/+$/, "").endsWith("/room") ? "room" : "road"), [path]);

  useMotionValueEvent(scrollY, "change", (y) => sky.current?.setScroll(y, speed.get()));

  return (
    <div className="sky-stage" role="img" aria-label={label}>
      <canvas ref={canvas} aria-hidden="true" />
    </div>
  );
}
