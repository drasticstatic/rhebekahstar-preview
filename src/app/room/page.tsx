import type { Metadata } from "next";
import Holding from "@/components/Holding";
import RoomView from "@/components/room/RoomView";
import { room } from "@/data/room";
import { voice } from "@/data/voice";
import { show } from "@/util/face";

export const metadata: Metadata = show ? { title: room.title } : {};

/* The Room: the quiet page. While the site is not ready it shows the holding page, like every other address. */
export default function RoomPage() {
  if (!show) return <Holding />;
  return <RoomView words={room} sing={voice.singToTheSky ? voice.sing : null} hasNote={voice.note !== ""} />;
}
