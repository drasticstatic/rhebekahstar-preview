"use client";
import { useEffect } from "react";
import { effects, lights, scheme } from "@/stores/dash";
import { motionAllowed } from "@/hooks/media";

const SPECTRUM = ["#ff6b87", "#ffb454", "#f6ef7a", "#62e3a4", "#5cc8ff", "#b391ff"];
const INTERACTIVE = "a,button,input,select,textarea,label,summary,dialog,[role=dialog]";

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  life: number;
  r: number;
  colour: string;
}

/**
 * Stardust: a trace of the spectrum behind the pointer, gone in under a
 * second. Mouse only. It steps aside for reduced motion, for lights-down, for
 * its own switch in the glovebox, and whenever the tab is hidden; and it only
 * runs a frame loop while there is dust in the air.
 */
export default function Stardust() {
  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    let canvas: HTMLCanvasElement | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let motes: Mote[] = [];
    let raf = 0;
    let dpr = 1;
    let last: { x: number; y: number } | null = null;
    let turn = 0;

    const wanted = () => effects.get().trail && lights.get() !== "down" && motionAllowed() && !document.hidden;

    const fit = () => {
      if (!canvas || !ctx) return;
      dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const ensure = () => {
      if (canvas) return;
      canvas = document.createElement("canvas");
      canvas.className = "stardust";
      canvas.setAttribute("aria-hidden", "true");
      document.body.appendChild(canvas);
      ctx = canvas.getContext("2d");
      fit();
    };

    const frame = (now: number) => {
      raf = 0;
      if (!ctx || !canvas) return;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      const day = scheme.get() === "daybreak";
      ctx.globalCompositeOperation = day ? "source-over" : "lighter";
      motes = motes.filter((m) => now - m.born < m.life);
      for (const m of motes) {
        const t = (now - m.born) / m.life;
        m.x += m.vx;
        m.y += m.vy;
        m.vy += 0.012;
        ctx.globalAlpha = (1 - t) * (day ? 0.75 : 0.9);
        ctx.fillStyle = m.colour;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r * (1 - t * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      if (motes.length) raf = requestAnimationFrame(frame);
    };

    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !wanted()) {
        last = null;
        return;
      }
      if ((e.target as Element | null)?.closest?.(INTERACTIVE)) {
        last = { x: e.clientX, y: e.clientY };
        return;
      }
      const travelled = last ? Math.hypot(e.clientX - last.x, e.clientY - last.y) : 0;
      last = { x: e.clientX, y: e.clientY };
      if (travelled < 5) return;
      ensure();
      const now = performance.now();
      const many = Math.min(3, 1 + Math.floor(travelled / 34));
      for (let i = 0; i < many && motes.length < 90; i++) {
        turn = (turn + 1) % SPECTRUM.length;
        motes.push({
          x: e.clientX + (Math.random() - 0.5) * 8,
          y: e.clientY + (Math.random() - 0.5) * 8,
          vx: (Math.random() - 0.5) * 0.5,
          vy: (Math.random() - 0.7) * 0.5,
          born: now,
          life: 520 + Math.random() * 420,
          r: 0.7 + Math.random() * 1.5,
          colour: Math.random() < 0.3 ? "#fff6e4" : SPECTRUM[turn],
        });
      }
      if (!raf) raf = requestAnimationFrame(frame);
    };

    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("resize", fit);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("resize", fit);
      cancelAnimationFrame(raf);
      canvas?.remove();
    };
  }, []);

  return null;
}
