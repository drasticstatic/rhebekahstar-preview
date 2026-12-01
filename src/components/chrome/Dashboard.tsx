"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Box, Lightbulb, Moon, PanelBottomOpen, Sunrise, Volume2, VolumeX } from "lucide-react";
import type { dash } from "@/data/dash";
import { audio } from "@/stores/audio";
import { glovebox, lights, nextLights, scheme, sound } from "@/stores/dash";
import { stage, type SceneOffer } from "@/stores/stage";

type Words = typeof dash;

/**
 * The dashboard: the strip along the bottom of every page of the ride. Three
 * controls, each a button that steps to its next setting and says where it
 * is: the sky (the scheme), the lights (the car's lamps, and how much is going
 * on), and sound. Then the hour where Rhebe is, and the glovebox.
 *
 * On a phone or a tablet that could show the scene in three.js there is a
 * fourth, for as long as the offer stands: it asks for the scene (SceneAsk
 * makes the same offer in words on the first screen).
 */
const noOffer = (): SceneOffer => "no";

export default function Dashboard({ words, zone }: { words: Words; zone: string }) {
  const worn = scheme.use();
  const lamps = lights.use();
  const on = sound.use();
  const open = glovebox.use();
  const offer = useSyncExternalStore(stage.onOffer, () => stage.offer, noOffer);
  const clock = useClock(zone, words.clock);

  const lampWord = lamps === "down" ? words.lights.down : lamps === "full" ? words.lights.full : words.lights.dipped;
  const lampHint =
    lamps === "down" ? words.lights.downHint : lamps === "full" ? words.lights.fullHint : words.lights.dippedHint;

  return (
    <div className="dashboard instr" role="group" aria-label={words.label} data-lights={lamps}>
      <div className="dashboard-row shell">
        <button
          type="button"
          className="dash-btn"
          onClick={() => scheme.set(worn === "night" ? "daybreak" : "night")}
          data-control="sky"
        >
          {worn === "night" ? <Moon aria-hidden="true" /> : <Sunrise aria-hidden="true" />}
          <span className="dash-label">{words.sky.label}</span>
          <span className="dash-value">{worn === "night" ? words.sky.night : words.sky.daybreak}</span>
        </button>

        <button type="button" className="dash-btn" onClick={nextLights} title={lampHint} data-control="lights">
          <Lightbulb aria-hidden="true" />
          <span className="dash-label">{words.lights.label}</span>
          <span className="dash-value">{lampWord}</span>
          <span className="lamp-dots" aria-hidden="true">
            <i data-on={lamps === "down"} />
            <i data-on={lamps === "dipped"} />
            <i data-on={lamps === "full"} />
          </span>
        </button>

        <button type="button" className="dash-btn" onClick={() => audio.toggle()} aria-pressed={on} data-control="sound">
          {on ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
          <span className="dash-label">{words.sound.label}</span>
          <span className="dash-value">{on ? words.sound.on : words.sound.off}</span>
        </button>

        {offer !== "no" ? (
          <button
            type="button"
            className="dash-btn"
            onClick={() => stage.askForScene()}
            disabled={offer === "coming"}
            aria-label={offer === "coming" ? words.in3dComing : words.in3d}
            title={offer === "coming" ? words.in3dComing : words.in3d}
            data-control="road"
          >
            <Box aria-hidden="true" />
            <span className="dash-value">{words.in3dShort}</span>
          </button>
        ) : null}

        <p className="dash-clock" aria-live="off">
          {clock}
        </p>

        <button
          type="button"
          className="dash-btn dash-glovebox"
          onClick={() => glovebox.set(!open)}
          aria-expanded={open}
          aria-controls="glovebox"
          data-control="glovebox"
        >
          <PanelBottomOpen aria-hidden="true" />
          <span className="dash-value">{open ? words.glovebox.close : words.glovebox.open}</span>
        </button>
      </div>
    </div>
  );
}

/** The day and the hour in one time zone, worked out in the browser and kept up to the minute. */
function useClock(zone: string, template: string): string {
  const [now, setNow] = useState("");
  useEffect(() => {
    const read = () => {
      try {
        const parts = new Intl.DateTimeFormat("en-NZ", {
          timeZone: zone,
          weekday: "long",
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        }).formatToParts(new Date());
        const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
        const time = `${get("hour")}.${get("minute")} ${get("dayPeriod").toLowerCase()}`;
        setNow(template.replace("{day}", get("weekday")).replace("{time}", time));
      } catch {
        setNow("");
      }
    };
    read();
    const id = window.setInterval(read, 20_000);
    return () => window.clearInterval(id);
  }, [zone, template]);
  return now;
}
