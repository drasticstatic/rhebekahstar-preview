"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { createTone, type Tone } from "@/engines/tone";
import { createListener, type Heard, type Listener } from "@/engines/voice";

interface Words {
  ask: string;
  listening: string;
  promise: string;
  stop: string;
  refused: string;
}

/**
 * The hum, on the holding page: press, hum a note, and the sky answers. The
 * star takes the note, the far lamps brighten, and two soft voices join in
 * above so that one voice becomes a chord.
 *
 * The microphone is heard on this page only. Nothing is recorded, kept or
 * sent, and the promise is on the page before the browser asks.
 */
export default function Hum({ words, rootHz }: { words: Words; rootHz: number }) {
  const [state, setState] = useState<"off" | "on" | "refused">("off");
  const tone = useRef<Tone | null>(null);
  const ear = useRef<Listener | null>(null);

  const answer = (heard: Heard | null) => {
    /* The stylesheet does the rest: how brightly the star and the lamps glow. */
    document.documentElement.style.setProperty("--hum", heard ? "1" : "0");
    tone.current?.chord(heard ? [heard.degree + 2, heard.degree + 3] : []);
  };

  const stop = () => {
    ear.current?.stop();
    ear.current = null;
    answer(null);
    tone.current?.stop();
    setState("off");
  };

  const start = async () => {
    try {
      tone.current ??= createTone(rootHz);
      await tone.current.start();
      ear.current = createListener({ getRoot: () => tone.current?.getRoot() ?? rootHz, onHeard: answer, context: tone.current.context });
      await ear.current.start();
      setState("on");
    } catch {
      ear.current = null;
      tone.current?.stop();
      setState("refused");
    }
  };

  useEffect(
    () => () => {
      ear.current?.stop();
      tone.current?.dispose();
      document.documentElement.style.removeProperty("--hum");
    },
    [],
  );

  return (
    <div className="hum instr">
      <button type="button" className="btn btn-quiet" onClick={() => (state === "on" ? stop() : void start())} aria-pressed={state === "on"}>
        {state === "on" ? <MicOff aria-hidden="true" /> : <Mic aria-hidden="true" />}
        {state === "on" ? words.stop : words.ask}
      </button>
      <p className="hum-note" role="status">
        {state === "on" ? words.listening : state === "refused" ? words.refused : words.promise}
      </p>
    </div>
  );
}
