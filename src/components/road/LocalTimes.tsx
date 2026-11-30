"use client";
import { useSyncExternalStore } from "react";

/** How far a time zone is ahead of universal time at one moment, in milliseconds. */
function ahead(zone: string, at: number): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(at));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second")) - at;
}

/** The moment that a clock in `zone` reads this day and hour. */
export function momentIn(zone: string, year: number, month: number, day: number, hour: number): Date {
  const wall = Date.UTC(year, month - 1, day, hour);
  let at = wall;
  for (let i = 0; i < 3; i++) at = wall - ahead(zone, at);
  return new Date(at);
}

const worked = new Map<string, string[] | null>();
const never = () => () => {};

function work(zone: string, hours: number[], template: string): string[] | null {
  const key = `${zone}|${hours.join(",")}|${template}`;
  if (worked.has(key)) return worked.get(key) ?? null;
  let lines: string[] | null = null;
  try {
    const now = Date.now();
    const mine = -new Date().getTimezoneOffset() * 60_000;
    if (mine !== ahead(zone, now)) {
      /* Tomorrow in New Zealand, so the day named is one that has not passed. */
      const there = new Date(now + ahead(zone, now) + 86_400_000);
      lines = hours.map((hour) => {
        const at = momentIn(zone, there.getUTCFullYear(), there.getUTCMonth() + 1, there.getUTCDate(), hour);
        const parts = new Intl.DateTimeFormat("en-NZ", { hour: "numeric", minute: "2-digit", hour12: true }).formatToParts(at);
        const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
        const time = `${get("hour")}.${get("minute")} ${get("dayPeriod").toLowerCase()}`;
        const other = dayGap(at, zone);
        return template.replace("{time}", `${time}${other < 0 ? ", the day before" : other > 0 ? ", the day after" : ""}`);
      });
    }
  } catch {
    lines = null;
  }
  worked.set(key, lines);
  return lines;
}

/**
 * "For you, that starts at ...": each space of the day, turned into the
 * visitor's own clock. It is worked out in the browser from the device's own
 * time zone; nothing is asked of any server. Where the visitor is on New
 * Zealand time already, it says nothing.
 */
export default function LocalTimes({ zone, hours, template }: { zone: string; hours: number[]; template: string }) {
  const lines = useSyncExternalStore(
    never,
    () => work(zone, hours, template),
    () => null,
  );
  if (!lines) return null;
  return (
    <ul className="yours instr">
      {lines.map((l, i) => (
        <li key={i}>{l}</li>
      ))}
    </ul>
  );
}

/** The visitor's calendar day against New Zealand's at one moment: -1 the day before, 0 the same day, 1 the day after. */
function dayGap(at: Date, zone: string): number {
  const mine = new Date(at.getTime() - at.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  const theirs = new Date(at.getTime() + ahead(zone, at.getTime())).toISOString().slice(0, 10);
  return mine < theirs ? -1 : mine > theirs ? 1 : 0;
}
