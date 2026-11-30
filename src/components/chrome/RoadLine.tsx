"use client";
import { useEffect, useRef } from "react";

/**
 * The road line: a dashed line down the side of the page with a small lamp on
 * it, showing how far through the three hours the reader is. Three short
 * ticks mark where each hour begins. It is there only while the ride is on
 * the screen, and it is decoration: the headings say the same thing in words.
 */
export default function RoadLine() {
  const line = useRef<HTMLDivElement>(null);
  const lamp = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = line.current;
    const ride = document.getElementById("ride");
    if (!el || !ride) return;
    const ticks = Array.from(el.querySelectorAll<HTMLElement>("i"));
    let top = 0;
    let height = 1;
    let frame = 0;

    const measure = () => {
      const box = ride.getBoundingClientRect();
      top = box.top + window.scrollY;
      height = Math.max(1, box.height - window.innerHeight);
      const scenes = Array.from(ride.querySelectorAll<HTMLElement>(".scene"));
      scenes.forEach((scene, i) => {
        const at = (scene.getBoundingClientRect().top + window.scrollY - top) / height;
        if (ticks[i]) ticks[i].style.top = `${Math.min(1, Math.max(0, at)) * 100}%`;
      });
      place();
    };
    const place = () => {
      const p = (window.scrollY - top) / height;
      if (p > -0.02 && p < 1.02) el.dataset.on = "";
      else delete el.dataset.on;
      if (lamp.current) lamp.current.style.top = `${Math.min(1, Math.max(0, p)) * 100}%`;
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(place);
    };

    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(ride);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      watch.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measure);
    };
  }, []);

  return (
    <div ref={line} className="road-line" aria-hidden="true">
      <i />
      <i />
      <i />
      <b ref={lamp} />
    </div>
  );
}
