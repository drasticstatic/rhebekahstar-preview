"use client";
import { useEffect } from "react";
import { useAnimationFrame, useReducedMotion } from "framer-motion";
import { breathAt } from "@/engines/breath";
import { breath, leanX, leanY } from "./shared";

/**
 * Keeps the shared breath and the pointer's lean up to date. It draws nothing.
 * One of these sits in the shell, so there is one clock and one listener for
 * the whole page.
 */
export default function Pulse() {
  const reduced = useReducedMotion();

  useAnimationFrame((time) => {
    if (reduced) return;
    breath.set(breathAt(time).level);
  });

  useEffect(() => {
    if (reduced) {
      breath.set(0.5);
      leanX.set(0);
      leanY.set(0);
      return;
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      leanX.set(e.clientX / Math.max(1, window.innerWidth) - 0.5);
      leanY.set(e.clientY / Math.max(1, window.innerHeight) - 0.5);
    };
    const leave = () => {
      leanX.set(0);
      leanY.set(0);
    };
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
    };
  }, [reduced]);

  return null;
}
