"use client";
import { useEffect } from "react";
import { useAnimationFrame } from "framer-motion";
import { audio } from "@/stores/audio";
import { sound } from "@/stores/dash";
import { stage } from "@/stores/stage";
import { breath } from "@/components/motion/shared";
import { asset } from "@/util/base";

const INTERACTIVE = "a,button,input,select,textarea,label,summary,dialog,[role=dialog],[role=slider],[data-stage]";

/**
 * Sound draws nothing. While sound is on it lets the held tone breathe with
 * the page, and sounds a star when the pointer touches one. The root note and
 * (if there is one) the owner's own recorded note arrive as props.
 */
export default function Sound({ rootHz, note }: { rootHz: number; note: string }) {
  const on = sound.use();

  useEffect(() => audio.setRoot(rootHz), [rootHz]);

  /* The owner's own note: the held tone becomes that recording, and the whole sky retunes to it. */
  useEffect(() => {
    if (!on || !note) return;
    let live = true;
    audio.tone
      ?.useNote(asset(note))
      .then((hz) => {
        if (live && hz) audio.setRoot(hz);
      })
      .catch(() => {
        /* The note could not be fetched or read. The site keeps its own tone. */
      });
    return () => {
      live = false;
    };
  }, [on, note]);

  useAnimationFrame(() => {
    if (on) audio.tone?.setBreath(breath.get());
  });

  useEffect(() => {
    if (!on) return;
    let lastStar = "";
    const over = (target: EventTarget | null) => !!(target as Element | null)?.closest?.(INTERACTIVE);
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || over(e.target)) return;
      const hit = stage.sky?.hit(e.clientX, e.clientY);
      const key = hit ? `${hit.figure}/${hit.star}` : "";
      if (hit && key !== lastStar) audio.strike(hit.degree, 0.28, hit.pan);
      lastStar = key;
    };
    const down = (e: PointerEvent) => {
      if (over(e.target)) return;
      const hit = stage.sky?.hit(e.clientX, e.clientY);
      if (hit) audio.strike(hit.degree, 0.75, hit.pan);
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", down);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", down);
    };
  }, [on]);

  return null;
}
