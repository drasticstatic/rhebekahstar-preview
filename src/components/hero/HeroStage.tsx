"use client";
import { useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useReducedMotion } from "framer-motion";
import { Box } from "lucide-react";
import { lights, rainbow, scheme } from "@/stores/dash";
import { found } from "@/components/chrome/Finds";

const CarScene = dynamic(() => import("@/components/three/CarScene"), { ssr: false, loading: () => null });

type Tier = "still" | "webgl";

/** Can this device draw 3D at all? Asked once, and remembered for the visit. */
let can3d: boolean | null = null;
function canDraw3d(): boolean {
  if (can3d !== null) return can3d;
  try {
    const c = document.createElement("canvas");
    can3d = !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    can3d = false;
  }
  return can3d;
}
const never = () => () => {};

/** Phones, small-memory devices and data-saver keep the drawing; the 3D car is one press away. */
let light: boolean | null = null;
function keepsDrawing(): boolean {
  if (light !== null) return light;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  light =
    window.matchMedia("(pointer: coarse)").matches ||
    (nav.deviceMemory !== undefined && nav.deviceMemory < 4) ||
    !!nav.connection?.saveData;
  return light;
}

/**
 * The stage the car stands on. A ladder with two rungs:
 *
 *   the drawn car   what everyone sees first, and all that a phone, a slow
 *                   connection, or a browser without 3D or scripts ever needs
 *   the 3D car      loaded once the page is idle, on devices that will run it
 *                   well; it fades in over the drawing when its first frame is
 *                   ready, and steps back down if anything goes wrong
 *
 * The drawing arrives as children from the server side, so it is in the page
 * before any script runs.
 */
export default function HeroStage({
  children,
  in3d,
  carLabel,
  wink,
}: {
  children: ReactNode;
  in3d: string;
  carLabel: string;
  wink: boolean;
}) {
  const [tier, setTier] = useState<Tier>("still");
  const [failed, setFailed] = useState(false);
  /* False on the server side and until the page is in a browser, so the first draw always matches. */
  const able = useSyncExternalStore(never, canDraw3d, () => false) && !failed;
  const offer = useSyncExternalStore(never, keepsDrawing, () => false);
  const [ready, setReady] = useState(false);
  const [winking, setWinking] = useState(0);
  const reduced = useReducedMotion();
  const lamps = lights.use();
  const worn = scheme.use();
  const warriors = rainbow.use();

  useEffect(() => {
    if (!canDraw3d()) return;
    if (keepsDrawing()) return;
    let done = false;
    const go = () => {
      if (!done) {
        done = true;
        setTier("webgl");
      }
    };
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number })
      .requestIdleCallback;
    /* The words and the drawing paint first, and the arrival plays, before the heavy part is fetched. */
    const start = () => window.setTimeout(() => (idle ? idle(go, { timeout: 2000 }) : go()), 2600);
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      done = true;
    };
  }, []);

  const fail = useCallback(() => {
    setTier("still");
    setReady(false);
    setFailed(true);
  }, []);

  const doWink = () => {
    if (!wink) return;
    setWinking((n) => n + 1);
    found("wink");
  };

  return (
    <div className="hero-stage" data-stage data-tier={tier} data-ready={ready ? "" : undefined} data-winking={winking % 2 === 1 ? "a" : winking ? "b" : undefined}>
      <div className="car-drawn">{children}</div>

      {tier === "webgl" ? (
        <div className="car-3d">
          <CarScene
            label={carLabel}
            lights={lamps}
            scheme={worn}
            rainbow={warriors}
            reduced={!!reduced}
            wink={winking}
            onWink={doWink}
            onReady={() => setReady(true)}
            onFail={fail}
          />
        </div>
      ) : null}

      {/* Where the open door is, for the step through it. */}
      <span className="door-at" data-door-at aria-hidden="true" />
      {/* The light from the door, across the road. */}
      <span className="door-light" aria-hidden="true" />
      {/* The star on the bonnet. Pressing it is one of the finds, for a pointer only. */}
      {wink && !ready ? <button type="button" className="bonnet-star" tabIndex={-1} aria-hidden="true" onClick={doWink} /> : null}

      {able && offer && tier === "still" ? (
        <button type="button" className="btn btn-quiet in-3d instr" onClick={() => setTier("webgl")}>
          <Box aria-hidden="true" />
          {in3d}
        </button>
      ) : null}
    </div>
  );
}
