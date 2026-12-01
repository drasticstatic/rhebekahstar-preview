"use client";
import { useEffect, useRef, useState } from "react";
import { audio } from "@/stores/audio";
import { stage } from "@/stores/stage";
import { mark } from "@/stores/createStore";
import { found } from "@/components/chrome/Finds";

interface Light {
  key: string;
  name: string;
  note: string;
  /** Its name in te reo Māori, and what that name means or covers. */
  mi?: string;
  gloss?: string;
}

/**
 * The lookout: choose a light and the sky brings it forward, draws its lines
 * and tells its note. With sound on, the figure plays its stars one after
 * another; every star is tuned to the one root, so it is always in tune.
 *
 * While this part of the page is on the screen every figure's lines are
 * drawn. The words arrive as props.
 */
export default function Lookout({
  heading,
  lead,
  imagined,
  choose,
  lights,
  hitchhiker,
  first = false,
}: {
  heading: string;
  lead: string;
  imagined: string;
  choose: string;
  lights: Light[];
  hitchhiker: boolean;
  /** Is this the first thing on its page? Then its heading is the page's own. */
  first?: boolean;
}) {
  const [chosen, setChosen] = useState<string | null>(null);
  const section = useRef<HTMLElement>(null);
  const current = lights.find((l) => l.key === chosen) ?? null;

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const watch = new IntersectionObserver(
      (entries) => {
        const here = entries.some((e) => e.isIntersecting);
        stage.sky?.setAllLines(here);
        if (!here) {
          stage.sky?.setFocus(null);
          stage.scene?.set({ focus: null });
          setChosen(null);
        }
      },
      { threshold: 0.35 },
    );
    watch.observe(el);
    return () => {
      watch.disconnect();
      stage.sky?.setAllLines(false);
      stage.sky?.setFocus(null);
    };
  }, []);

  const pick = (key: string) => {
    const next = chosen === key ? null : key;
    setChosen(next);
    stage.sky?.setFocus(next);
    stage.scene?.set({ focus: next });
    if (!next) return;
    audio.phrase(stage.sky?.degreesOf(next) ?? [], 200);
    if (next === "sirius") stage.sky?.flash("sirius");
    if (next === "hitchhiker" && hitchhiker) {
      /* The car has seen you: its light answers, wherever on the page you are. */
      found("hitchhiker");
      mark("seen", "");
      window.setTimeout(() => mark("seen", null), 2600);
    }
  };

  return (
    <section id="lookout" ref={section} className={first ? "lookout lookout-first" : "lookout"} aria-labelledby="lookout-h" data-beat="lookout">
      <div className="shell">
        <div className="col">
          {first ? <h1 id="lookout-h">{heading}</h1> : <h2 id="lookout-h">{heading}</h2>}
          <p className="lead">{lead}</p>
          <p className="aside">{imagined}</p>

          <div className="lights" role="group" aria-label={choose}>
            {lights.map((l) => (
              <button key={l.key} type="button" aria-pressed={chosen === l.key} onClick={() => pick(l.key)}>
                <span className="light-name">{l.name}</span>
                {l.mi ? (
                  <span className="light-mi" lang="mi">
                    {l.mi}
                  </span>
                ) : null}
              </button>
            ))}
          </div>

          <div className="field-note" aria-live="polite" aria-atomic="true">
            {current ? (
              <>
                <p className="field-name">{current.name}</p>
                <p>{current.note}</p>
                {current.mi && current.gloss ? (
                  <p className="gloss">
                    <span lang="mi">{current.mi}</span>: {current.gloss}
                  </p>
                ) : null}
              </>
            ) : (
              <p className="field-empty instr">{choose}</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
