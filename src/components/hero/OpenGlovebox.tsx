"use client";
import { SlidersHorizontal } from "lucide-react";
import { openGlovebox } from "@/stores/dash";

/**
 * On the first screen, beside "Get in": the way to the glovebox, where the
 * ride is set before it starts (the sky, the lights, the sound, the road,
 * Rainbow Warriors). The words arrive from the server side.
 */
export default function OpenGlovebox({ label, hint }: { label: string; hint: string }) {
  return (
    <button type="button" className="quiet-link open-glovebox" aria-haspopup="dialog" title={hint} onClick={() => openGlovebox(true)}>
      <SlidersHorizontal aria-hidden="true" />
      {label}
    </button>
  );
}
