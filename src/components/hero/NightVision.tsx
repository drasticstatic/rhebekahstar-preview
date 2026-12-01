"use client";
import { adapt } from "@/stores/adapt";

/**
 * Said by the page to someone who stays on the first screen: the sky is
 * giving more, because their eyes are getting used to the dark. One line while
 * it happens, one when the stars are out, then nothing. It is not announced
 * to screen readers: it describes a picture, and the picture has its own label.
 */
export default function NightVision({ stay, there }: { stay: string; there: string }) {
  const level = adapt.use();
  const phase = level < 0.14 ? "none" : level < 0.8 ? "stay" : level < 0.97 ? "there" : "none";
  return (
    <p className="night-vision" aria-hidden="true">
      {phase === "there" ? <span data-on="">{there}</span> : <span data-on={phase === "stay" ? "" : undefined}>{stay}</span>}
    </p>
  );
}
