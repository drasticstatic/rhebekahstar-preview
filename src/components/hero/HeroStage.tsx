"use client";
import { useState, type ReactNode } from "react";
import { found } from "@/components/chrome/Finds";

/**
 * The stage the drawn car stands on. The drawing arrives as children from the
 * server side, so it is in the page before any script runs. Where the scene
 * in three.js is running, the stylesheet hides all of this and the scene's
 * own car takes its place (html[data-scene="3d"]).
 */
export default function HeroStage({ children, wink }: { children: ReactNode; wink: boolean }) {
  const [winking, setWinking] = useState(0);

  const doWink = () => {
    if (!wink) return;
    setWinking((n) => n + 1);
    found("wink");
  };

  return (
    <div className="hero-stage" data-stage data-winking={winking % 2 === 1 ? "a" : winking ? "b" : undefined}>
      <div className="car-drawn">{children}</div>
      {/* Where the open door is, for the step through it. */}
      <span className="door-at" data-door-at aria-hidden="true" />
      {/* The light from the door, across the road. */}
      <span className="door-light" aria-hidden="true" />
      {/* The star on the bonnet. Pressing it is one of the finds, for a pointer only. */}
      {wink ? <button type="button" className="bonnet-star" tabIndex={-1} aria-hidden="true" onClick={doWink} /> : null}
    </div>
  );
}
