"use client";
import { useSyncExternalStore } from "react";
import { stage, type SceneOffer } from "@/stores/stage";

const none = (): SceneOffer => "no";

/**
 * On a phone or a tablet the page keeps the drawn sky and the drawn car,
 * which need nothing. A device that could show the scene in three.js is
 * offered it here, and is given it only when the visitor asks. Nothing is
 * shown until the stage has looked at the device (SceneStage), so a browser
 * without scripts never sees an offer it cannot take up.
 */
export default function SceneAsk({ label, coming }: { label: string; coming: string }) {
  const offer = useSyncExternalStore(stage.onOffer, () => stage.offer, none);
  if (offer === "no") return null;
  return (
    <p className="scene-ask">
      <button type="button" className="quiet-link" disabled={offer === "coming"} onClick={() => stage.askForScene()}>
        {offer === "coming" ? coming : label}
      </button>
    </p>
  );
}
