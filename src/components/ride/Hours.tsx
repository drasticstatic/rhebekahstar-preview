"use client";
import { useEffect, useMemo, useRef } from "react";
import { motion, useMotionValueEvent, useScroll, useTransform, useVelocity, type MotionValue } from "framer-motion";
import type { ride } from "@/data/session";
import { createRoad, type Road } from "@/engines/road";
import { lights, rainbow, scheme } from "@/stores/dash";
import { useMotionOk } from "@/components/motion/shared";
import { mulberry } from "@/util/prng";
import Fermata from "@/components/Fermata";

type Words = typeof ride;

/** The small italic mark a score would carry beside a heading, with its plain meaning. */
function Mark({ mark }: { mark: { it: string; en: string } }) {
  if (!mark.it) return null;
  return (
    <>
      <i className="mark" lang="it">
        {mark.it}
      </i>
      <span className="gloss">{mark.en}</span>
    </>
  );
}

const between = (v: number) => Math.min(1, Math.max(0, v));
/** The roadside wakes through the second hour. */
const wake = (throughTwo: number) => ({ wonder: between((throughTwo - 0.25) / 0.6) });
/** The path of light, and then the first light at the horizon, come in the third. */
const lightUp = (throughThree: number) => ({ path: between((throughThree - 0.08) / 0.62), dawn: between((throughThree - 0.45) / 0.5) });

/**
 * The ride: three hours as three scenes, each held in place while the page
 * moves through it, with the road ahead along the bottom.
 *
 * Hour one has words. In hour two the words run out in front of the reader,
 * and then there is a long stretch with almost nothing on it. In hour three
 * a path of light draws itself down the road.
 *
 * Without motion (reduced motion, lights down, or no script at all) the same
 * words are simply set out one after another, with nothing hidden.
 */
export default function Hours({ words, breathe, gems }: { words: Words; breathe: string; gems: string }) {
  const live = useMotionOk();
  const section = useRef<HTMLElement>(null);
  const two = useRef<HTMLDivElement>(null);
  const three = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const road = useRef<Road | null>(null);
  const worn = scheme.use();
  const lamps = lights.use();
  const warriors = rainbow.use();

  const { scrollY } = useScroll();
  const speed = useVelocity(scrollY);
  const whole = useScroll({ target: section, offset: ["start end", "end end"] }).scrollYProgress;
  const inTwo = useScroll({ target: two, offset: ["start start", "end end"] }).scrollYProgress;
  const inThree = useScroll({ target: three, offset: ["start start", "end end"] }).scrollYProgress;

  useEffect(() => {
    if (!canvas.current) return;
    const made = createRoad(canvas.current);
    road.current = made;
    const fit = () => made.resize();
    window.addEventListener("resize", fit);
    return () => {
      window.removeEventListener("resize", fit);
      made.destroy();
      road.current = null;
    };
  }, []);

  useEffect(() => road.current?.set({ scheme: worn, lights: lamps, rainbow: warriors, motion: live }), [worn, lamps, warriors, live]);
  /*
   * Without motion the road is shown whole: the roadside awake and the path
   * drawn. With motion each follows how far through its hour the page is, and
   * is set from where the page is the moment motion comes on (the page is
   * always sent out without it).
   */
  useEffect(() => {
    if (!live) road.current?.set({ wonder: 1, path: 1, dawn: 0.6 });
    else road.current?.set({ ...wake(inTwo.get()), ...lightUp(inThree.get()) });
  }, [live, inTwo, inThree]);

  useMotionValueEvent(scrollY, "change", (y) => road.current?.set({ travelled: y, speed: speed.get() }));
  useMotionValueEvent(inTwo, "change", (v) => {
    if (live) road.current?.set(wake(v));
  });
  useMotionValueEvent(inThree, "change", (v) => {
    if (live) road.current?.set(lightUp(v));
  });

  const roadIn = useTransform(whole, [0, 0.07], [0, 1]);

  return (
    <section id="ride" ref={section} className="ride-sec" aria-labelledby="ride-h" data-live={live ? "" : undefined}>
      <div className="shell">
        <div className="col ride-open">
          <h2 id="ride-h">{words.heading}</h2>
          <p className="lead">{words.lead}</p>
        </div>
      </div>

      <motion.div className="ride-road" aria-hidden="true" style={live ? { opacity: roadIn } : undefined}>
        <canvas ref={canvas} />
      </motion.div>

      <HourOne words={words.one} live={live} />

      <div ref={two} className="scene scene-two" data-beat="hour-two">
        <div className="scene-pin shell">
          <HourTwo words={words.two} breathe={breathe} gems={gems} progress={inTwo} live={live} />
        </div>
      </div>

      <div ref={three} className="scene scene-three" data-beat="hour-three">
        <div className="scene-pin shell">
          <HourThree words={words.three} progress={inThree} live={live} />
        </div>
      </div>
    </section>
  );
}

function HourOne({ words, live }: { words: Words["one"]; live: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const progress = useScroll({ target: ref, offset: ["start start", "end end"] }).scrollYProgress;
  const head = useTransform(progress, [0, 0.12], [0, 1]);
  const first = useTransform(progress, [0.1, 0.3], [0, 1]);
  const second = useTransform(progress, [0.34, 0.56], [0, 1]);
  const out = useTransform(progress, [0.84, 1], [1, 0]);
  const fades = [first, second];
  return (
    <div ref={ref} className="scene scene-one" data-beat="hour-one">
      <div className="scene-pin shell">
        <motion.div className="col hour" style={live ? { opacity: out } : undefined}>
          <motion.p className="hour-name instr" style={live ? { opacity: head } : undefined}>
            <span>{words.name}</span>
            <Mark mark={words.mark} />
          </motion.p>
          <motion.h3 style={live ? { opacity: head } : undefined}>{words.title}</motion.h3>
          {words.paragraphs.map((p, i) => (
            <motion.p key={p} style={live ? { opacity: fades[i] ?? second } : undefined}>
              {p}
            </motion.p>
          ))}
        </motion.div>
      </div>
    </div>
  );
}

function HourTwo({
  words,
  breathe,
  gems,
  progress,
  live,
}: {
  words: Words["two"];
  breathe: string;
  gems: string;
  progress: MotionValue<number>;
  live: boolean;
}) {
  const list = useMemo(() => words.fading.split(" "), [words.fading]);
  /* The order the words leave in: scattered, and the same on every visit. */
  const order = useMemo(() => {
    const rand = mulberry(4078);
    const idx = list.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    const rank = new Array<number>(list.length);
    idx.forEach((wordIndex, place) => (rank[wordIndex] = place));
    return rank;
  }, [list]);

  const head = useTransform(progress, [0, 0.05, 0.3, 0.38], [0, 1, 1, 0]);
  const hold = useTransform(progress, [0.36, 0.41, 0.44, 0.48], [0, 1, 1, 0]);
  const breatheIn = useTransform(progress, [0.5, 0.56, 0.63, 0.7], [0, 1, 1, 0]);
  const gemsIn = useTransform(progress, [0.76, 0.84, 0.94, 1], [0, 1, 1, 0]);
  const potency = useTransform(progress, [0.82, 0.9, 0.94, 1], [0, 1, 1, 0]);

  return (
    <div className="col hour hour-two">
      <motion.p className="hour-name instr" style={live ? { opacity: head } : undefined}>
        <span>{words.name}</span>
        <Mark mark={words.mark} />
      </motion.p>
      <motion.h3 style={live ? { opacity: head } : undefined}>{words.title}</motion.h3>

      {/* Read aloud whole; shown word by word so each can leave in its own time. */}
      <p className="sr-only">{words.fading}</p>
      <p className="fading" aria-hidden="true">
        {list.map((word, i) => (
          <Word key={`${word}-${i}`} word={word} rank={order[i]} of={list.length} progress={progress} live={live} />
        ))}
      </p>

      {/* The long quiet stretch: a fermata, and the word a score writes under one. */}
      <motion.p className="long-hold instr" style={live ? { opacity: hold } : undefined}>
        <Fermata />
        <span>
          <Mark mark={words.hold} />
        </span>
      </motion.p>
      <motion.blockquote className="light-phrase phrase-breathe" style={live ? { opacity: breatheIn } : undefined}>
        <p>{breathe}</p>
      </motion.blockquote>

      <motion.blockquote className="light-phrase phrase-gems" style={live ? { opacity: gemsIn } : undefined}>
        <p>{gems}</p>
      </motion.blockquote>
      <motion.p className="potency" style={live ? { opacity: potency } : undefined}>
        {words.potency}
      </motion.p>
    </div>
  );
}

function Word({ word, rank, of, progress, live }: { word: string; rank: number; of: number; progress: MotionValue<number>; live: boolean }) {
  const from = 0.09 + (rank / of) * 0.25;
  const opacity = useTransform(progress, [from, from + 0.035], [1, 0]);
  const blur = useTransform(progress, [from, from + 0.035], ["blur(0px)", "blur(5px)"]);
  return (
    <motion.span style={live ? { opacity, filter: blur } : undefined}>
      {word}{" "}
    </motion.span>
  );
}

function HourThree({ words, progress, live }: { words: Words["three"]; progress: MotionValue<number>; live: boolean }) {
  const head = useTransform(progress, [0.02, 0.1], [0, 1]);
  const first = useTransform(progress, [0.1, 0.22], [0, 1]);
  const second = useTransform(progress, [0.28, 0.4], [0, 1]);
  const body = useTransform(progress, [0.56, 0.64], [1, 0]);
  const ending = useTransform(progress, [0.62, 0.72], [0, 1]);
  const water = useTransform(progress, [0.76, 0.86], [0, 1]);
  const waterRise = useTransform(progress, [0.76, 0.9], [18, 0]);
  const fades = [first, second];

  return (
    <div className="col hour hour-three">
      <motion.div style={live ? { opacity: body } : undefined}>
        <motion.p className="hour-name instr" style={live ? { opacity: head } : undefined}>
          <span>{words.name}</span>
          <Mark mark={words.mark} />
        </motion.p>
        <motion.h3 style={live ? { opacity: head } : undefined}>{words.title}</motion.h3>
        {words.paragraphs.map((p, i) => (
          <motion.p key={p} style={live ? { opacity: fades[i] ?? second } : undefined}>
            {p}
          </motion.p>
        ))}
      </motion.div>
      <div className="hour-end">
        <motion.p style={live ? { opacity: ending } : undefined}>{words.ending}</motion.p>
        <motion.p className="water" style={live ? { opacity: water, y: waterRise } : undefined}>
          {words.water}
        </motion.p>
        <motion.p className="later" style={live ? { opacity: water } : undefined}>
          {words.later}
        </motion.p>
      </div>
    </div>
  );
}
