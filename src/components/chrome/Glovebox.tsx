"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import type { dash } from "@/data/dash";
import { audio } from "@/stores/audio";
import { effects, glovebox, lights, rainbow, scheme, sound, type Lights, type Scheme } from "@/stores/dash";

type Words = typeof dash;

/**
 * The glovebox: everything in one place, for anyone who would rather have it
 * all at once. It opens with full beam or from the dashboard, and closes with
 * its own button, a click outside it, or Escape. It is a real dialog, so the
 * keyboard stays inside it while it is open.
 */
export default function Glovebox({ words, facts, absent = [] }: { words: Words; facts: string[]; absent?: string[] }) {
  const open = glovebox.use();
  const worn = scheme.use();
  const lamps = lights.use();
  const on = sound.use();
  const fx = effects.use();
  const warriors = rainbow.use();
  const box = useRef<HTMLDialogElement>(null);
  const g = words.glovebox;

  /* Full beam opens it. */
  useEffect(() => {
    if (lamps === "full") glovebox.set(true);
  }, [lamps]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  /* Parts that are not on the page (a prayer switched off, an about with nothing in it) are left out of the list. */
  const all: [string, string][] = [
    ["/#top", words.nav.road],
    ["/#ride", words.nav.ride],
    ["/#lookout", words.nav.lookout],
    ["/#offering", words.nav.offering],
    ["/#rules", words.nav.rules],
    ["/#drives", words.nav.drives],
    ["/#after", words.nav.after],
    ["/#circles", words.nav.circles],
    ["/#prayer", words.nav.prayer],
    ["/#about", words.nav.about],
    ["/room/", words.nav.room],
  ];
  const jump = all.filter(([href]) => !absent.includes(href));

  return (
    <dialog
      id="glovebox"
      ref={box}
      className="glovebox instr"
      aria-labelledby="glovebox-title"
      onClose={() => glovebox.set(false)}
      onClick={(e) => {
        if (e.target === box.current) glovebox.set(false);
      }}
    >
      <div className="glovebox-inner">
        <div className="glovebox-top">
          <div>
            <h2 id="glovebox-title">{g.title}</h2>
            <p>{g.lead}</p>
          </div>
          <button type="button" className="icon-btn" onClick={() => glovebox.set(false)} aria-label={g.close}>
            <X aria-hidden="true" />
          </button>
        </div>

        <div className="glovebox-cols">
          <section aria-labelledby="gb-facts">
            <h3 id="gb-facts">{g.facts}</h3>
            <ul className="gb-facts">
              {facts.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="gb-switches">
            <h3 id="gb-switches">{g.switches}</h3>
            <Choice<Scheme>
              legend={words.sky.label}
              value={worn}
              onChange={(v) => scheme.set(v)}
              options={[
                ["night", words.sky.night],
                ["daybreak", words.sky.daybreak],
              ]}
            />
            <Choice<Lights>
              legend={words.lights.label}
              value={lamps}
              onChange={(v) => lights.set(v)}
              options={[
                ["down", words.lights.down],
                ["dipped", words.lights.dipped],
                ["full", words.lights.full],
              ]}
            />
            <Toggle label={words.sound.label} on={on} onChange={() => audio.toggle()} />
            <Toggle label={g.motion} on={fx.motion} onChange={(v) => effects.update((e) => ({ ...e, motion: v }))} />
            <Toggle label={g.trail} on={fx.trail} onChange={(v) => effects.update((e) => ({ ...e, trail: v }))} />
            <Toggle label={g.names} on={fx.names} onChange={(v) => effects.update((e) => ({ ...e, names: v }))} />
            <Toggle label={g.rainbow} hint={g.rainbowHint} on={warriors} onChange={(v) => rainbow.set(v)} />
          </section>

          <section aria-labelledby="gb-jump">
            <h3 id="gb-jump">{g.jump}</h3>
            <ul className="gb-jump">
              {jump.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} onClick={() => glovebox.set(false)}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
            <h3>{g.keys}</h3>
            <dl className="gb-keys">
              {g.keyList.map((k) => (
                <div key={k.key}>
                  <dt>
                    <kbd>{k.key}</kbd>
                  </dt>
                  <dd>{k.does}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
    </dialog>
  );
}

function Toggle({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="gb-toggle" onClick={() => onChange(!on)}>
      <span>
        {label}
        {hint ? <small>{hint}</small> : null}
      </span>
      <span className="gb-knob" aria-hidden="true" />
    </button>
  );
}

function Choice<T extends string>({
  legend,
  value,
  onChange,
  options,
}: {
  legend: string;
  value: T;
  onChange: (value: T) => void;
  options: [T, string][];
}) {
  return (
    <fieldset className="gb-choice">
      <legend>{legend}</legend>
      <div>
        {options.map(([key, label]) => (
          <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
