"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useMotionValueEvent, useReducedMotion, useTransform } from "framer-motion";
import { Mic, MicOff } from "lucide-react";
import type { room } from "@/data/room";
import type { voice } from "@/data/voice";
import type { BreathPhase } from "@/engines/breath";
import { breathAt } from "@/engines/breath";
import { createListener, type Heard, type Listener } from "@/engines/voice";
import { audio } from "@/stores/audio";
import { stage } from "@/stores/stage";
import { breath } from "@/components/motion/shared";

type Words = typeof room;
type Sing = (typeof voice)["sing"];
type Way = "arrive" | "sit" | "stay";

/**
 * The Room: almost nothing on the page. The sky turns slowly about the pole,
 * a light breathes 4-7-8, and there are three quiet choices: arrive before a
 * ride, sit a while, or stay after one.
 *
 * While someone sits, the stars leave trails, so the sky itself shows how
 * long the room has been held. Nothing counts down. At the end the page says
 * the one thing Rhebe asks: have a big glass of water.
 */
export default function RoomView({ words, sing, hasNote }: { words: Words; sing: Sing | null; hasNote: boolean }) {
  const reduced = useReducedMotion();
  const [way, setWay] = useState<Way>("arrive");
  const [minutes, setMinutes] = useState(words.sit.lengths[0]?.minutes ?? 5);
  const [sitting, setSitting] = useState(false);
  const [held, setHeld] = useState<number | null>(null);
  const [phase, setPhase] = useState<BreathPhase>("in");
  const began = useRef(0);
  const timer = useRef(0);

  /* The word beside the light: in, hold, out. It changes three times a breath, and never counts. */
  useMotionValueEvent(breath, "change", () => {
    const now = breathAt(performance.now()).phase;
    setPhase((was) => (was === now ? was : now));
  });
  useEffect(() => {
    if (!reduced) return;
    const id = window.setInterval(() => setPhase(breathAt(performance.now()).phase), 500);
    return () => window.clearInterval(id);
  }, [reduced]);

  const size = useTransform(breath, [0, 1], [0.62, 1]);
  const glow = useTransform(breath, [0, 1], [0.35, 0.95]);

  const end = () => {
    window.clearTimeout(timer.current);
    stage.sky?.endSit();
    const mins = Math.max(1, Math.round((performance.now() - began.current) / 60_000));
    setSitting(false);
    setHeld(mins);
    audio.tone?.bell();
  };

  const begin = (length: number) => {
    setHeld(null);
    setSitting(true);
    began.current = performance.now();
    stage.sky?.beginSit();
    window.clearTimeout(timer.current);
    if (length > 0) timer.current = window.setTimeout(end, length * 60_000);
  };

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      stage.sky?.endSit();
    },
    [],
  );

  const heldFor = (mins: number) => words.held.replace("{minutes}", mins === 1 ? "a minute" : `${mins} minutes`);

  return (
    <div className="room" data-sitting={sitting ? "" : undefined} data-phase={phase}>
      <div className="room-light" aria-hidden="true">
        <motion.span className="room-glow" style={reduced ? undefined : { scale: size, opacity: glow }} />
        {/* The fermata: the sign for "hold", over the hold. */}
        <svg className="fermata" viewBox="0 0 64 40" data-on={phase === "hold" ? "" : undefined}>
          <path d="M6 34C6 16 18 6 32 6s26 10 26 28" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="32" cy="29" r="3.6" fill="currentColor" />
        </svg>
      </div>

      <div className="room-words shell">
        <div className="col">
          <h1>{words.title}</h1>
          <p className="lead">{words.lead}</p>
          <p className="aside">{words.notLive}</p>

          <p className="breath-word instr" aria-live="off">
            {phase === "in" ? words.breath.in : phase === "hold" ? words.breath.hold : words.breath.out}
          </p>

          {sitting ? (
            <button type="button" className="btn btn-quiet instr" onClick={end}>
              {words.stop}
            </button>
          ) : (
            <>
              <div className="ways instr" role="group" aria-label={words.title}>
                {(["arrive", "sit", "stay"] as const).map((w) => (
                  <button key={w} type="button" aria-pressed={way === w} onClick={() => setWay(w)}>
                    {words[w].name}
                  </button>
                ))}
              </div>

              <div className="way">
                <p>{words[way].text}</p>
                {way === "sit" ? (
                  <>
                    <div className="lengths instr" role="group" aria-label={words.sit.name}>
                      {words.sit.lengths.map((l) => (
                        <button key={l.label} type="button" aria-pressed={minutes === l.minutes} onClick={() => setMinutes(l.minutes)}>
                          {l.label}
                        </button>
                      ))}
                    </div>
                    <button type="button" className="btn btn-main" onClick={() => begin(minutes)}>
                      {words.begin}
                    </button>
                  </>
                ) : null}
                {way === "stay" ? (
                  <button type="button" className="btn btn-main" onClick={() => begin(words.stay.minutes)}>
                    {words.begin}
                  </button>
                ) : null}
              </div>
            </>
          )}

          <div role="status" className="room-end">
            {held !== null ? (
              <>
                <p className="water">{words.water}</p>
                <p className="aside">{heldFor(held)}</p>
              </>
            ) : null}
          </div>

          {sing ? <SingToTheSky words={sing} /> : null}

          {!hasNote ? (
            <p className="note-kept instr">
              <svg viewBox="0 0 64 40" aria-hidden="true">
                <path d="M6 34C6 16 18 6 32 6s26 10 26 28" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                <circle cx="32" cy="29" r="3.6" fill="currentColor" />
              </svg>
              <span className="kept-line" aria-hidden="true" />
              {words.kept}
            </p>
          ) : null}

          <p className="instr">
            <Link href="/" className="quiet-link">
              {words.back}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * Sing to the sky. Press, hold a note, and the star that sounds that note
 * brightens while two soft voices join in above it. The microphone is heard
 * on this page only: nothing is recorded, kept or sent.
 */
function SingToTheSky({ words }: { words: Sing }) {
  const [state, setState] = useState<"off" | "on" | "refused">("off");
  const [note, setNote] = useState("");
  const ear = useRef<Listener | null>(null);

  const answer = (heard: Heard | null) => {
    stage.sky?.answer(heard ? heard.degree : null);
    audio.tone?.chord(heard ? [heard.degree + 2, heard.degree + 3] : []);
    setNote(heard ? heard.name : "");
  };

  const stop = () => {
    ear.current?.stop();
    ear.current = null;
    answer(null);
    setState("off");
  };

  const start = async () => {
    try {
      await audio.on();
      ear.current = createListener({ getRoot: audio.getRoot, onHeard: answer, context: audio.tone?.context ?? null });
      await ear.current.start();
      setState("on");
    } catch {
      ear.current = null;
      setState("refused");
    }
  };

  useEffect(
    () => () => {
      ear.current?.stop();
      stage.sky?.answer(null);
      audio.tone?.chord([]);
    },
    [],
  );

  return (
    <div className="sing instr">
      <p className="sing-name">{words.name}</p>
      <button type="button" className="btn btn-quiet" onClick={() => (state === "on" ? stop() : void start())} aria-pressed={state === "on"}>
        {state === "on" ? <MicOff aria-hidden="true" /> : <Mic aria-hidden="true" />}
        {state === "on" ? words.stop : words.ask}
      </button>
      <p className="hum-note" role="status">
        {state === "on" ? (note ? words.heard.replace("{note}", note) : words.listening) : state === "refused" ? words.refused : words.promise}
      </p>
    </div>
  );
}
