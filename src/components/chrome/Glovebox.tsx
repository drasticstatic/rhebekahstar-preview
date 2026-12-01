"use client";
import { useEffect, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import ScrollJump from "@/components/chrome/ScrollJump";
import type { dash } from "@/data/dash";
import { audio } from "@/stores/audio";
import { chooseView, effects, glovebox, lights, rainbow, scheme, sound, view, type Lights, type Scheme, type View } from "@/stores/dash";
import { stage, type SceneOffer } from "@/stores/stage";

type Words = typeof dash;

const noOffer = (): SceneOffer => "no";

/**
 * The glovebox: everything in one place, for anyone who would rather have it
 * all at once. It opens from the dashboard or the first screen, and closes with
 * its own button, a click outside it, or Escape. It is a real dialog, so the
 * keyboard stays inside it while it is open.
 */
export default function Glovebox({
  words,
  facts,
  places,
  jump,
}: {
  words: Words;
  facts: string[];
  /** Every place there is to go: the pages, and the parts of them. */
  places: { href: string; label: string }[];
  jump: { bottom: string; top: string };
}) {
  const open = glovebox.use();
  const worn = scheme.use();
  const lamps = lights.use();
  const on = sound.use();
  const fx = effects.use();
  const warriors = rainbow.use();
  const road = view.use();
  const offer = useSyncExternalStore(stage.onOffer, () => stage.offer, noOffer);
  const box = useRef<HTMLDialogElement>(null);
  const g = words.glovebox;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);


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
            {offer !== "no" ? (
              <Choice<View>
                legend={words.road.label}
                value={road}
                onChange={(v) => chooseView(v)}
                options={[
                  ["3d", words.road.in3d],
                  ["2d", words.road.in2d],
                ]}
              />
            ) : null}
            <Toggle label={words.sound.label} on={on} onChange={() => audio.toggle()} />
            <Toggle label={g.motion} on={fx.motion} onChange={(v) => effects.update((e) => ({ ...e, motion: v }))} />
            <Toggle label={g.trail} on={fx.trail} onChange={(v) => effects.update((e) => ({ ...e, trail: v }))} />
            <Toggle label={g.names} on={fx.names} onChange={(v) => effects.update((e) => ({ ...e, names: v }))} />
            <Toggle label={g.rainbow} hint={g.rainbowHint} on={warriors} onChange={(v) => rainbow.set(v)} />
          </section>

          <section aria-labelledby="gb-facts">
            <h3 id="gb-facts">{g.facts}</h3>
            <ul className="gb-facts">
              {facts.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="gb-jump">
            <h3 id="gb-jump">{g.jump}</h3>
            <ul className="gb-jump">
              {places.map((p) => (
                <li key={p.href}>
                  <Link href={p.href} onClick={() => glovebox.set(false)}>
                    {p.label}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* The keys run across the panel. A phone or a tablet has no keys to press, so it is not shown them. */}
        <section className="gb-keys-row" aria-labelledby="gb-keys">
          <h3 id="gb-keys">{g.keys}</h3>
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
        <ScrollJump labels={jump} />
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
