"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { finds } from "@/data/finds";
import { audio } from "@/stores/audio";
import { chooseView, glovebox, nextLights, openGlovebox, openPanel, panel, rainbow, scheme, view } from "@/stores/dash";
import { stage } from "@/stores/stage";

type Switches = typeof finds;

const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];

/** Tell the rest of the page that a find happened (the car and the lookout raise their own). */
export function found(name: keyof Switches["words"]) {
  window.dispatchEvent(new CustomEvent("ride:find", { detail: name }));
}

/**
 * The small hidden things, and the keys. Each find has its own switch in
 * src/data/finds.ts. Whatever happens is also said, once and quietly, for
 * anyone using a screen reader.
 */
export default function Finds({ switches }: { switches: Switches }) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const [said, setSaid] = useState("");
  const [robin, setRobin] = useState(false);
  const [glass, setGlass] = useState(false);
  const visits = useRef(0);

  /* Keys: the single letters of the dashboard, the typed words, and the old code. */
  useEffect(() => {
    let typed = "";
    let code: string[] = [];
    let rainbowTimer = 0;
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
          e.preventDefault();
          openPanel("goto");
        }
        return;
      }
      /* While a panel is open the keys belong to it: the list of places listens for letters. The glovebox is not one of these, since its switches are the same keys. */
      if (panel.get()) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;

      code = [...code, k].slice(-KONAMI.length);
      if (switches.rainbowKeys && code.length === KONAMI.length && code.every((c, i) => c === KONAMI[i].toLowerCase() || c === KONAMI[i])) {
        code = [];
        const was = rainbow.get();
        rainbow.set(true);
        setSaid(switches.words.rainbow);
        window.clearTimeout(rainbowTimer);
        if (!was) rainbowTimer = window.setTimeout(() => rainbow.set(false), 10_000);
        return;
      }

      if (k.length === 1 && k >= "a" && k <= "z") {
        typed = (typed + k).slice(-8);
        if (switches.sirius && typed.endsWith("sirius")) {
          typed = "";
          stage.sky?.flash("sirius");
          audio.phrase([0, 2, 4, 5, 7, 9], 90);
          setSaid(switches.words.sirius);
          return;
        }
        if (switches.water && typed.endsWith("water")) {
          typed = "";
          setGlass(true);
          setSaid(switches.words.water);
          window.setTimeout(() => setGlass(false), 6000);
          return;
        }
      }

      /* The dashboard's keys. None of them is a letter in "sirius" or "water", so typing a word never trips one. */
      if (k === "l") nextLights();
      else if (k === "k") scheme.set(scheme.get() === "night" ? "daybreak" : "night");
      else if (k === "m") audio.toggle();
      else if (k === "d") {
        if (stage.offer !== "no") chooseView(view.get() === "3d" ? "2d" : "3d");
      }
      else if (k === "g") openGlovebox(!glovebox.get());
      else if (k === "h") router.push("/room/");
      else if (k === "/") {
        e.preventDefault();
        openPanel("goto");
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      window.clearTimeout(rainbowTimer);
    };
  }, [router, switches]);

  /* Finds raised elsewhere on the page. */
  useEffect(() => {
    const hear = (e: Event) => {
      const name = (e as CustomEvent<keyof Switches["words"]>).detail;
      if (switches.words[name]) setSaid(switches.words[name]);
    };
    window.addEventListener("ride:find", hear);
    return () => window.removeEventListener("ride:find", hear);
  }, [switches]);

  /* Stillness: stay still for a while and a small robin comes to sit. It goes a little after you move again. */
  useEffect(() => {
    if (!switches.robin) return;
    let idle = 0;
    let leave = 0;
    const arm = () => {
      window.clearTimeout(idle);
      idle = window.setTimeout(() => {
        if (document.hidden || visits.current >= 3) return;
        visits.current += 1;
        setRobin(true);
        setSaid(switches.words.robin);
      }, switches.robinAfter * 1000);
    };
    const stir = () => {
      arm();
      window.clearTimeout(leave);
      leave = window.setTimeout(() => setRobin(false), 3500);
    };
    arm();
    const events = ["pointermove", "pointerdown", "keydown", "scroll", "touchstart"] as const;
    events.forEach((n) => window.addEventListener(n, stir, { passive: true }));
    return () => {
      events.forEach((n) => window.removeEventListener(n, stir));
      window.clearTimeout(idle);
      window.clearTimeout(leave);
    };
  }, [switches]);

  return (
    <>
      <p className="sr-only" role="status" aria-live="polite">
        {said}
      </p>

      <AnimatePresence>
        {robin ? (
          <motion.div
            key="robin"
            className="find-robin"
            aria-hidden="true"
            initial={reduced ? { opacity: 0 } : { opacity: 0, x: -46, y: 6 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, x: [-46, -30, -30, -12, -12, 0], y: [6, -10, 0, -9, 0, 0] }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, x: 60, y: -40 }}
            transition={{ duration: reduced ? 0.3 : 1.5, ease: "easeOut" }}
          >
            <svg viewBox="0 0 64 64" width="46" height="46">
              <path d="M27 50v9M35 50v9M24 59h6M32 59h6" stroke="#d8cdb8" strokeWidth="1.3" fill="none" strokeLinecap="round" />
              <ellipse cx="30" cy="36" rx="14" ry="15" fill="#3d4352" />
              <path d="M21 35c0 9 4 14 10 14s9-5 9-13c-3 4-7 5-10 5s-7-2-9-6z" fill="#efe6d2" />
              <circle cx="38" cy="21" r="9" fill="#3d4352" />
              <path d="M46 20l8 2-8 3z" fill="#1c1e27" />
              <circle cx="41" cy="19" r="1.7" fill="#0c0d12" />
              <circle cx="41.6" cy="18.4" r="0.55" fill="#fff" />
              <path d="M17 34c-7 3-10 9-11 14 5-1 10-5 13-9z" fill="#2f3440" />
            </svg>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {glass ? (
          <motion.div
            key="glass"
            className="find-glass"
            aria-hidden="true"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.4 }}
          >
            <svg viewBox="0 0 60 84" width="52" height="73">
              <defs>
                <clipPath id="glass-inside">
                  <path d="M10 8h40l-5 68H15z" />
                </clipPath>
              </defs>
              <g clipPath="url(#glass-inside)">
                <motion.rect
                  x="0"
                  width="60"
                  fill="#5cc8ff"
                  fillOpacity="0.55"
                  initial={{ y: 80, height: 0 }}
                  animate={{ y: 20, height: 60 }}
                  transition={{ duration: reduced ? 0 : 2.6, ease: "easeInOut" }}
                />
              </g>
              <path d="M10 8h40l-5 68H15z" fill="none" stroke="#f1f4f9" strokeWidth="2" strokeLinejoin="round" />
              <path d="M16 14l3 54" stroke="#f1f4f9" strokeOpacity="0.5" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
