/*
 * The tone: every sound the site makes, all tuned from one root note.
 *
 * Sound is off until a visitor turns it on. Loading this file does nothing:
 * the audio is only made inside start(), which must be called from a click
 * or a key press. After that there is a low held tone, like one hummed note,
 * a soft struck note for each star, quiet voices that answer someone singing, and a
 * bell for the end of a sit.
 *
 * No framework here, and no sound files of its own. The one file it may
 * fetch is the owner's recorded note, from this same site (useNote).
 *
 * This file and voice.ts lean on each other: the listener asks this file for
 * the names of notes, and useNote asks that file for the pitch of a
 * recording. That is safe because neither file does anything when loaded.
 */
import { pitchOfBuffer } from "./voice";

/** Semitone steps of the scale within one octave: major pentatonic. */
export const SCALE_STEPS: readonly number[] = [0, 2, 4, 7, 9];

const NOTE_NAMES: readonly string[] = [
  "C",
  "C sharp",
  "D",
  "D sharp",
  "E",
  "F",
  "F sharp",
  "G",
  "G sharp",
  "A",
  "A sharp",
  "B",
];

/* How many semitones above the root a whole scale degree sits. */
function semitonesOf(degree: number): number {
  const size = SCALE_STEPS.length;
  const octave = Math.floor(degree / size);
  return 12 * octave + SCALE_STEPS[degree - octave * size];
}

/** The pitch of a scale degree. Degree 0 is the root; 5 is the root an octave up; negatives go down. */
export function degreeToHz(rootHz: number, degree: number): number {
  return rootHz * Math.pow(2, semitonesOf(Math.round(degree)) / 12);
}

/**
 * The nearest scale degree to a pitch (any octave), how far off it is in
 * cents, and the note's plain name such as "D" or "F sharp". The cents are
 * above zero when the pitch is sharp of the degree. The name is the name of
 * the pitch itself, so a note between two degrees is still named truly.
 */
export function hzToDegree(rootHz: number, hz: number): { degree: number; cents: number; name: string } {
  if (!(rootHz > 0) || !(hz > 0) || !Number.isFinite(rootHz) || !Number.isFinite(hz)) {
    return { degree: 0, cents: 0, name: "" };
  }
  const semitones = 12 * Math.log2(hz / rootHz);
  const size = SCALE_STEPS.length;
  const octave = Math.floor(semitones / 12);
  let degree = 0;
  let gap = Infinity;
  // Try this octave, and the one step either side of it.
  for (let d = octave * size - 1; d <= (octave + 1) * size; d++) {
    const off = semitones - semitonesOf(d);
    if (Math.abs(off) < Math.abs(gap)) {
      degree = d;
      gap = off;
    }
  }
  return { degree, cents: gap * 100, name: noteName(hz) };
}

/** The plain name of any pitch: "A", "C sharp". Equal temperament, A = 440. */
export function noteName(hz: number): string {
  if (!(hz > 0) || !Number.isFinite(hz)) return "";
  const key = Math.round(69 + 12 * Math.log2(hz / 440));
  return NOTE_NAMES[((key % 12) + 12) % 12];
}

export interface Tone {
  /** Call from a click or key press. Makes the audio context and fades the master up. Safe to call twice. */
  start(): Promise<void>;
  /** Fade everything out and suspend. */
  stop(): void;
  readonly running: boolean;
  /** The AudioContext once started, else null (the listener shares it). */
  readonly context: AudioContext | null;
  getRoot(): number;
  /** Retune everything, gliding over about a second. */
  setRoot(hz: number): void;
  /** The held tone on or off, with a slow fade (about 3 s). */
  hold(on: boolean): void;
  /** 0 to 1, called every frame while the page breathes; the held tone swells very slightly with it. */
  setBreath(level: number): void;
  /** Strike one star. velocity 0 to 1 (default 0.6). pan -1 to 1 (default 0). */
  strike(degree: number, velocity?: number, pan?: number): void;
  /** Strike a run of degrees one after another, gapMs apart (default 220). Returns a function that cancels what has not sounded yet. */
  phrase(degrees: number[], gapMs?: number): () => void;
  /** Soft sustained voices at these degrees (the answering chord). An empty list lets them fade. Calling again glides to the new notes. */
  chord(degrees: number[]): void;
  /** A soft bell for the end of a sit. */
  bell(): void;
  /** Use a recording as the held tone. Fetches and decodes the file, finds its pitch, loops it with a crossfade, and resolves with the pitch in hertz (or null if no clear pitch). Does not change the root by itself. */
  useNote(url: string): Promise<number | null>;
  dispose(): void;
}

/* ------------------------------------------------------------------ */
/* How it sounds. The numbers a person might want to change live here. */
/* ------------------------------------------------------------------ */

/* The root used if the one given makes no sense: the D below middle C. */
const HOME_HZ = 146.83;

/* How loud the whole site is, in decibels below full. Gentle. */
const MASTER_DB = -16;
/*
 * The safety limiter. It only starts to work when many sounds pile up, and
 * then it holds the loudest moments to about -9 dB. A browser's limiter also
 * lifts everything by a set amount that follows from the first three of
 * these settings (measured in Chromium: 11.05 dB). The master is turned down
 * by the same amount, so the two together come to MASTER_DB. Change one of
 * the three and the lift must be measured again.
 */
const LIMITER = { threshold: -24, knee: 10, ratio: 12, attack: 0.004, release: 0.3 } as const;
const LIMITER_LIFT_DB = 11.05;

/*
 * The held tone never goes below this pitch. A laptop or a phone cannot
 * sound much under a hundred hertz, so with the usual root (the D below
 * middle C) the tone is held on that D itself, not an octave under it.
 */
const HELD_FLOOR_HZ = 110;
const HELD_FILTER_HZ = 900;
/* The pace at which the held tone comes or goes. It is two thirds of the way after this many seconds, and all but there after three times as long. */
const HELD_FADE = 1;
/* The breath moves the held tone by this many decibels each way, at most. */
const BREATH_DB = 1.5;
/* How loud a recorded note is played, so that it sits where the made tone sat. */
const NOTE_LEVEL = 0.18;

const detune = (cents: number) => Math.pow(2, cents / 1200);
/* The held tone: two pure tones a hair apart, a quiet fifth and a very quiet octave. */
const HELD_PARTS: readonly { ratio: number; level: number }[] = [
  { ratio: detune(-4), level: 0.28 },
  { ratio: detune(4), level: 0.28 },
  { ratio: 1.5, level: 0.12 },
  { ratio: 2, level: 0.08 },
];

/* One part of a struck sound: how far above the note, how loud, and how long it lasts beside the main part. */
interface Part {
  ratio: number;
  level: number;
  life: number;
}
/* A star: like struck glass. */
const STRIKE_PARTS: readonly Part[] = [
  { ratio: 1, level: 1, life: 1 },
  { ratio: 2.76, level: 0.22, life: 0.45 },
  { ratio: 5.4, level: 0.08, life: 0.2 },
];
/* The bell: the same glass, with a twin a hair above so it slowly shimmers, and an octave for body. */
const BELL_PARTS: readonly Part[] = [
  { ratio: 1, level: 1, life: 1 },
  { ratio: 1.0035, level: 0.5, life: 1 },
  { ratio: 2, level: 0.3, life: 0.7 },
  { ratio: 2.76, level: 0.22, life: 0.5 },
  { ratio: 5.4, level: 0.07, life: 0.25 },
];

/* Struck notes are kept between these two pitches by moving them whole octaves. */
const STRIKE_LOW_HZ = 140;
const STRIKE_HIGH_HZ = 1500;
const STRIKE_PEAK = 0.6;
const STRIKE_ATTACK = 0.005;
/* No more than this many struck notes at once. A new one quietly ends the oldest. */
const MAX_STRIKES = 12;

const BELL_LOW_HZ = 100;
const BELL_HIGH_HZ = 200;
const BELL_PEAK = 0.42;
const BELL_SECONDS = 6;

/* The answering voices. Quiet: they sit under a human voice. */
const SUNG_LEVEL = 0.16;
const SUNG_LOW_HZ = 80;
const SUNG_HIGH_HZ = 2000;
const SUNG_MOST = 6;
/* Arrives in about 600 ms, leaves in about 1.5 s. */
const SUNG_ARRIVE = 0.2;
const SUNG_LEAVE = 1.5;

/* A retune glides: nearly there in about a second. */
const GLIDE = 0.3;
/* The room the struck notes ring in: seconds of echo, and how much of each sound is sent there. */
const ROOM_SECONDS = 2.8;
const ROOM_LEVEL = 1;
const ROOM_SEND = { struck: 0.35, sung: 0.25, held: 0.1 } as const;

/* Each note of a phrase is handed to the audio clock this many seconds early, so the gaps stay even. */
const PHRASE_AHEAD = 0.06;

const gainOf = (decibels: number) => Math.pow(10, decibels / 20);
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const usable = (hz: number) => Number.isFinite(hz) && hz >= 20 && hz <= 5000;

/* Move a pitch by whole octaves until it sits between two bounds. */
function fold(hz: number, low: number, high: number): number {
  if (!(hz > 0) || !Number.isFinite(hz)) return low;
  let out = hz;
  while (out < low) out *= 2;
  while (out > high) out /= 2;
  return out;
}

/* The held tone sits an octave below the root, unless that would be too low to hear. */
function heldHz(root: number): number {
  let hz = root / 2;
  while (hz < HELD_FLOOR_HZ) hz *= 2;
  return hz;
}

/*
 * The sound of a room, made from hiss that dies away. The hiss is dulled
 * more and more as it fades, as a real room does. No file is needed.
 */
function roomSound(ctx: BaseAudioContext): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(ROOM_SECONDS * rate);
  const sound = ctx.createBuffer(2, length, rate);
  const wait = Math.floor(0.012 * rate);
  const rise = 0.02 * rate;
  for (let side = 0; side < 2; side++) {
    const data = sound.getChannelData(side);
    let soft = 0;
    for (let i = wait; i < length; i++) {
      const through = (i - wait) / (length - wait);
      const open = 0.5 * Math.pow(0.1, through);
      soft += (Math.random() * 2 - 1 - soft) * open;
      const even = soft / Math.sqrt(open / (2 - open));
      data[i] = even * Math.pow(10, -3 * through) * Math.min(1, (i - wait) / rise);
    }
  }
  return sound;
}

/*
 * Turn a recording of one held note into a piece that can go round and
 * round without a bump. The ragged start and end are left out. The last
 * part is blended into the first, and when the pitch is known the join is
 * made a whole number of waves along, so the two parts meet in step.
 */
function loopOf(recording: AudioBuffer, hz: number | null): { loop: AudioBuffer; level: number } {
  const rate = recording.sampleRate;
  const channels: Float32Array[] = [];
  for (let c = 0; c < Math.min(2, recording.numberOfChannels); c++) channels.push(recording.getChannelData(c));
  const first = channels[0];

  let trim = Math.floor(Math.min(0.4 * rate, recording.length * 0.12));
  const kept = recording.length - 2 * trim;
  let blend = Math.floor(Math.min(rate, kept * 0.25));
  let length = kept - blend;
  let inStep = false;

  if (length < 64 || blend < 16) {
    // Too short to shape. Play it as it is.
    trim = 0;
    blend = 0;
    length = recording.length;
  } else if (hz) {
    const wave = rate / hz;
    const span = Math.min(blend, 4096);
    const centre = Math.floor(length / wave - 0.5) * wave;
    if (centre > wave * 2) {
      // Slide the join about by half a wave each way and keep where the two parts match best.
      let bestAt = -1;
      let bestMatch = 0;
      for (let at = Math.ceil(centre - wave / 2); at <= centre + wave / 2; at++) {
        let match = 0;
        let a = 0;
        let b = 0;
        for (let i = 0; i < span; i++) {
          const x = first[trim + i];
          const y = first[trim + at + i];
          match += x * y;
          a += x * x;
          b += y * y;
        }
        const score = a > 0 && b > 0 ? match / Math.sqrt(a * b) : 0;
        if (score > bestMatch) {
          bestMatch = score;
          bestAt = at;
        }
      }
      if (bestAt > 0 && bestMatch > 0.5) {
        length = bestAt;
        inStep = true;
      }
    }
  }

  const loop = new AudioBuffer({ length, numberOfChannels: channels.length, sampleRate: rate });
  let power = 0;
  let peak = 0;
  channels.forEach((data, c) => {
    const out = loop.getChannelData(c);
    for (let i = 0; i < length; i++) {
      let sample = data[trim + i];
      if (i < blend) {
        // Parts in step are blended evenly. Parts out of step keep their strength with a rounder blend.
        const t = i / blend;
        const up = inStep ? t : Math.sin((t * Math.PI) / 2);
        const down = inStep ? 1 - t : Math.cos((t * Math.PI) / 2);
        sample = sample * up + data[trim + length + i] * down;
      }
      out[i] = sample;
      power += sample * sample;
      peak = Math.max(peak, Math.abs(sample));
    }
  });
  const loudness = Math.sqrt(power / (length * channels.length));
  // A quiet recording is lifted and a loud one lowered, within reason.
  const level = loudness > 0 ? Math.min(NOTE_LEVEL / loudness, 8, 0.9 / peak) : 0;
  return { loop, level };
}

/* Everything that exists once the sound has been turned on. */
interface Rig {
  ctx: AudioContext;
  /** The overall level, and the fade for turning on and off. */
  master: GainNode;
  /** Where struck notes and the bell go. */
  struck: GainNode;
  /** Where the answering voices go. */
  sung: GainNode;
  held: {
    oscs: OscillatorNode[];
    filter: BiquadFilterNode;
    /** The made tone. Turned down to nothing once a recording takes its place. */
    made: GainNode;
    /** The slight swell with the breath. */
    swell: GainNode;
    /** On or off, slowly. */
    level: GainNode;
    /** Down to nothing while the page is hidden. */
    awake: GainNode;
    /** The recording now playing as the held tone, if there is one. */
    note: { source: AudioBufferSourceNode; fade: GainNode } | null;
  };
}

/* One struck note while it rings. Times are on the audio clock, in seconds. */
interface Struck {
  from: number;
  until: number;
  hz: number;
  oscs: OscillatorNode[];
  ratios: number[];
  out: GainNode;
  last: AudioNode;
}

/* One answering voice. */
interface Sung {
  osc: OscillatorNode;
  level: GainNode;
  hz: number;
}

/* Sound one struck note: a few pure tones, each rising fast and dying away at its own pace. */
function ring(
  rig: Rig,
  hz: number,
  peak: number,
  attack: number,
  life: number,
  parts: readonly Part[],
  pan: number,
  when: number,
): Struck {
  const ctx = rig.ctx;
  const out = ctx.createGain();
  let last: AudioNode = out;
  if (pan !== 0 && typeof ctx.createStereoPanner === "function") {
    const side = ctx.createStereoPanner();
    side.pan.value = pan;
    out.connect(side);
    last = side;
  }
  last.connect(rig.struck);

  const oscs: OscillatorNode[] = [];
  const ratios: number[] = [];
  let until = when;
  for (const part of parts) {
    const top = peak * part.level;
    const end = when + attack + life * part.life;
    const osc = ctx.createOscillator();
    osc.frequency.value = hz * part.ratio;
    const shape = ctx.createGain();
    shape.gain.value = 0;
    shape.gain.setValueAtTime(0, when);
    shape.gain.linearRampToValueAtTime(top, when + attack);
    shape.gain.exponentialRampToValueAtTime(top / 1000, end);
    shape.gain.linearRampToValueAtTime(0, end + 0.05);
    osc.connect(shape);
    shape.connect(out);
    osc.start(when);
    osc.stop(end + 0.06);
    oscs.push(osc);
    ratios.push(part.ratio);
    until = Math.max(until, end + 0.06);
  }
  // The first part lasts longest. When it ends, the note is taken out of the way.
  oscs[0].onended = () => last.disconnect();
  return { from: when, until, hz, oscs, ratios, out, last };
}

/* End a ringing note early with a very short fade, so there is no click. */
function hush(note: Struck, when: number): void {
  if (when + 0.04 >= note.until) return; // it will have ended by itself before then
  note.out.gain.setValueAtTime(1, when);
  note.out.gain.linearRampToValueAtTime(0, when + 0.03);
  for (const osc of note.oscs) osc.stop(when + 0.04);
  note.until = when + 0.04;
}

/* Take away a note that has not begun to sound. */
function drop(note: Struck, now: number): void {
  for (const osc of note.oscs) osc.stop(now);
  note.last.disconnect();
  note.until = now;
}

export function createTone(rootHz: number): Tone {
  let root = usable(rootHz) ? rootHz : HOME_HZ;
  let rig: Rig | null = null;
  let on = false;
  let gone = false;
  let holding = false;
  let breath = 0.5;
  let breathAt = -1;
  let sleep = 0;
  let strikes: Struck[] = [];
  let bells: Struck[] = [];
  let sung: Sung[] = [];
  let sungKey = "";
  /* Phrases still playing, each as the function that cancels it. */
  const phrases = new Set<() => void>();
  /* The owner's note, once fetched: the piece that loops, how loud to play it, and its pitch. */
  let note: { url: string; loop: AudioBuffer; level: number; hz: number | null } | null = null;
  let fetching: { url: string; job: Promise<number | null> } | null = null;

  /* Build everything. Only ever called from start(), so only ever from a click or key press. */
  function build(): Rig {
    const ctx = new AudioContext();

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = LIMITER.threshold;
    limiter.knee.value = LIMITER.knee;
    limiter.ratio.value = LIMITER.ratio;
    limiter.attack.value = LIMITER.attack;
    limiter.release.value = LIMITER.release;
    limiter.connect(ctx.destination);

    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(limiter);

    const room = ctx.createConvolver();
    room.buffer = roomSound(ctx);
    const roomOut = ctx.createGain();
    roomOut.gain.value = ROOM_LEVEL;
    room.connect(roomOut);
    roomOut.connect(master);

    // A place for each kind of sound to gather, with a share of it sent on to the room.
    const gather = (send: number) => {
      const here = ctx.createGain();
      here.connect(master);
      const share = ctx.createGain();
      share.gain.value = send;
      here.connect(share);
      share.connect(room);
      return here;
    };
    const struck = gather(ROOM_SEND.struck);
    const sungBus = gather(ROOM_SEND.sung);
    const heldBus = gather(ROOM_SEND.held);

    const awake = ctx.createGain();
    awake.gain.value = document.hidden ? 0 : 1;
    awake.connect(heldBus);
    const level = ctx.createGain();
    level.gain.value = 0;
    level.connect(awake);
    const swell = ctx.createGain();
    swell.connect(level);
    const made = ctx.createGain();
    made.gain.value = note ? 0 : 1;
    made.connect(swell);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = HELD_FILTER_HZ;
    filter.Q.value = -3; // no bump at the turning point
    filter.connect(made);

    const base = heldHz(root);
    const oscs = HELD_PARTS.map((part) => {
      const osc = ctx.createOscillator();
      osc.frequency.value = base * part.ratio;
      const share = ctx.createGain();
      share.gain.value = part.level;
      osc.connect(share);
      share.connect(filter);
      osc.start();
      return osc;
    });

    return { ctx, master, struck, sung: sungBus, held: { oscs, filter, made, swell, level, awake, note: null } };
  }

  /* Start the recorded note going round, and let it take over from the made tone. */
  function playNote(r: Rig): void {
    if (!note) return;
    const now = r.ctx.currentTime;
    const old = r.held.note;
    if (old) {
      old.fade.gain.setTargetAtTime(0, now, 0.6);
      old.source.stop(now + 4);
    }
    const source = r.ctx.createBufferSource();
    source.buffer = note.loop;
    source.loop = true;
    const fade = r.ctx.createGain();
    fade.gain.value = 0;
    fade.gain.setTargetAtTime(note.level, now, 0.6);
    source.connect(fade);
    fade.connect(r.held.swell);
    source.onended = () => fade.disconnect();
    source.start(now);
    r.held.made.gain.setTargetAtTime(0, now, 0.6);
    r.held.note = { source, fade };
  }

  /* When the page is hidden the held tone fades away. It comes back when the page does. */
  function onVisibility(): void {
    if (!rig) return;
    const hidden = document.hidden;
    rig.held.awake.gain.setTargetAtTime(hidden ? 0 : 1, rig.ctx.currentTime, hidden ? 0.15 : 0.5);
  }

  async function start(): Promise<void> {
    if (gone) return;
    if (typeof window === "undefined" || typeof AudioContext === "undefined") {
      throw new Error("This browser cannot make sound.");
    }
    if (!rig) {
      rig = build();
      document.addEventListener("visibilitychange", onVisibility);
      if (note) playNote(rig);
    }
    const r = rig;
    window.clearTimeout(sleep);
    on = true;
    const now = r.ctx.currentTime;
    r.master.gain.setTargetAtTime(gainOf(MASTER_DB - LIMITER_LIFT_DB), now, 0.15);
    r.held.level.gain.setTargetAtTime(holding ? 1 : 0, now, HELD_FADE);
    if (r.ctx.state !== "running") await r.ctx.resume();
  }

  function stop(): void {
    if (!rig || !on) return;
    on = false;
    const r = rig;
    const now = r.ctx.currentTime;
    for (const cancel of [...phrases]) cancel();
    r.master.gain.setTargetAtTime(0, now, 0.12);
    // Whatever is ringing ends under the fade, so nothing is left over to sound when the page is turned on again.
    for (const struck of [...strikes, ...bells]) {
      if (struck.from > now) drop(struck, now);
      else hush(struck, now + 0.6);
    }
    strikes = [];
    bells = [];
    for (const voice of sung) letGo(r, voice, 0.5);
    sung = [];
    sungKey = "";
    // The room is given time to fall silent before the audio is put to sleep.
    sleep = window.setTimeout(() => {
      if (!on && rig === r) r.ctx.suspend().catch(() => {});
    }, 3500);
  }

  function setRoot(hz: number): void {
    if (!usable(hz) || hz === root) return;
    const ratio = hz / root;
    root = hz;
    if (!rig) return;
    const now = rig.ctx.currentTime;
    const base = heldHz(root);
    rig.held.oscs.forEach((osc, i) => osc.frequency.setTargetAtTime(base * HELD_PARTS[i].ratio, now, GLIDE));
    // Notes already sounding move by the same amount, so they stay in tune as they fade.
    for (const struck of [...strikes, ...bells]) {
      struck.hz *= ratio;
      struck.oscs.forEach((osc, i) => osc.frequency.setTargetAtTime(struck.hz * struck.ratios[i], now, GLIDE));
    }
    for (const voice of sung) {
      voice.hz *= ratio;
      voice.osc.frequency.setTargetAtTime(voice.hz, now, GLIDE);
    }
    // A recorded note is never bent. The site is tuned to it, not it to the site.
  }

  function hold(wanted: boolean): void {
    holding = wanted;
    if (rig) rig.held.level.gain.setTargetAtTime(wanted ? 1 : 0, rig.ctx.currentTime, HELD_FADE);
  }

  function setBreath(level: number): void {
    breath = clamp(Number.isFinite(level) ? level : 0.5, 0, 1);
    if (!rig || !on) return;
    const now = rig.ctx.currentTime;
    // Called every frame, but the ear needs far fewer changes than the eye.
    if (now - breathAt < 0.05) return;
    breathAt = now;
    const lean = breath * 2 - 1;
    rig.held.swell.gain.setTargetAtTime(gainOf(lean * BREATH_DB), now, 0.1);
    rig.held.filter.frequency.setTargetAtTime(HELD_FILTER_HZ * (1 + 0.12 * lean), now, 0.1);
  }

  /* Strike at a set time on the audio clock. Returns the note, or null if nothing sounded. */
  function strikeAt(degree: number, velocity: number, pan: number, when: number): Struck | null {
    if (!rig || !on || !Number.isFinite(degree)) return null;
    const force = clamp(Number.isFinite(velocity) ? velocity : 0.6, 0, 1);
    if (force <= 0) return null;
    const now = rig.ctx.currentTime;
    const hz = fold(degreeToHz(root, degree), STRIKE_LOW_HZ, STRIKE_HIGH_HZ);
    // 0 for the lowest note, 1 for the highest. Low notes ring longer, and high ones are played a little softer.
    const height = clamp(Math.log2(hz / STRIKE_LOW_HZ) / Math.log2(STRIKE_HIGH_HZ / STRIKE_LOW_HZ), 0, 1);
    const life = 4 - 1.5 * height;
    const peak = STRIKE_PEAK * Math.pow(force, 1.2) * (1 - 0.4 * height);

    strikes = strikes.filter((struck) => struck.until > now);
    const sounding = strikes.filter((s) => s.from <= when && s.until > when).sort((a, b) => a.from - b.from);
    for (let i = 0; i <= sounding.length - MAX_STRIKES; i++) hush(sounding[i], when);

    const side = clamp(Number.isFinite(pan) ? pan : 0, -1, 1);
    const struck = ring(rig, hz, peak, STRIKE_ATTACK, life, STRIKE_PARTS, side, when);
    strikes.push(struck);
    return struck;
  }

  function strike(degree: number, velocity = 0.6, pan = 0): void {
    if (rig) strikeAt(degree, velocity, pan, rig.ctx.currentTime);
  }

  function phrase(degrees: number[], gapMs = 220): () => void {
    if (!rig || !on || degrees.length === 0) return () => {};
    const ctx = rig.ctx;
    const gap = Math.max(20, Number.isFinite(gapMs) ? gapMs : 220) / 1000;
    const first = ctx.currentTime + 0.03;
    const timers: number[] = [];
    const struck: Struck[] = [];
    let done = false;

    const cancel = () => {
      if (done) return;
      done = true;
      phrases.delete(cancel);
      for (const timer of timers) window.clearTimeout(timer);
      const now = ctx.currentTime;
      for (const one of struck) if (one.from > now) drop(one, now);
    };

    degrees.forEach((degree, i) => {
      const at = first + i * gap;
      const wait = Math.max(0, (i * gap - PHRASE_AHEAD) * 1000);
      timers.push(
        window.setTimeout(() => {
          if (done) return;
          const now = ctx.currentTime;
          // If the page was asleep and this note is long overdue, it is let go, not played in a heap.
          if (now - at < 0.3) {
            const one = strikeAt(degree, 0.6, 0, Math.max(at, now));
            if (one) struck.push(one);
          }
          if (i === degrees.length - 1) phrases.delete(cancel);
        }, wait),
      );
    });
    phrases.add(cancel);
    return cancel;
  }

  /* Begin one answering voice: a soft, rounded tone that swells in. */
  function sing(r: Rig, hz: number, loud: number): Sung {
    const now = r.ctx.currentTime;
    const osc = r.ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = hz;
    const soft = r.ctx.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.value = 1400;
    soft.Q.value = -3;
    const level = r.ctx.createGain();
    level.gain.value = 0;
    level.gain.setTargetAtTime(loud, now, SUNG_ARRIVE);
    osc.connect(soft);
    soft.connect(level);
    level.connect(r.sung);
    osc.onended = () => level.disconnect();
    osc.start(now);
    return { osc, level, hz };
  }

  /* Let one answering voice fade over about this many seconds, then end it. */
  function letGo(r: Rig, voice: Sung, seconds: number): void {
    const now = r.ctx.currentTime;
    voice.level.gain.setTargetAtTime(0, now, seconds / 4);
    voice.osc.stop(now + seconds * 1.6);
  }

  function chord(degrees: number[]): void {
    if (!rig || !on) return;
    const wanted = degrees.filter((degree) => Number.isFinite(degree)).slice(0, SUNG_MOST);
    // Asked for the same notes again, as happens many times a second while someone sings: nothing to do.
    const key = wanted.join(",");
    if (key === sungKey) return;
    sungKey = key;
    const r = rig;
    const now = r.ctx.currentTime;
    const loud = wanted.length ? SUNG_LEVEL / Math.sqrt(wanted.length) : 0;
    wanted.forEach((degree, i) => {
      const hz = fold(degreeToHz(root, degree), SUNG_LOW_HZ, SUNG_HIGH_HZ);
      const voice = sung[i];
      if (voice) {
        voice.hz = hz;
        voice.osc.frequency.setTargetAtTime(hz, now, 0.08);
        voice.level.gain.setTargetAtTime(loud, now, SUNG_ARRIVE);
      } else {
        sung.push(sing(r, hz, loud));
      }
    });
    for (const voice of sung.splice(wanted.length)) letGo(r, voice, SUNG_LEAVE);
  }

  function bell(): void {
    if (!rig || !on) return;
    const now = rig.ctx.currentTime;
    bells = bells.filter((one) => one.until > now);
    // Two bells may overlap. A third ends the oldest.
    while (bells.length >= 2) {
      const oldest = bells.shift();
      if (oldest) hush(oldest, now);
    }
    const hz = fold(root, BELL_LOW_HZ, BELL_HIGH_HZ);
    bells.push(ring(rig, hz, BELL_PEAK, 0.012, BELL_SECONDS, BELL_PARTS, 0, now));
  }

  async function fetchNote(address: string): Promise<number | null> {
    const reply = await fetch(address, { mode: "same-origin", credentials: "omit" });
    if (!reply.ok) throw new Error(`The note could not be fetched (${reply.status}).`);
    const bytes = await reply.arrayBuffer();
    // Before the sound is on there is nothing to decode with, so a silent stand-in is used. It can make no sound and needs no click.
    const decoder: BaseAudioContext = rig ? rig.ctx : new OfflineAudioContext(1, 1, 48000);
    const recording = await decoder.decodeAudioData(bytes);
    if (recording.length < 2) throw new Error("The note is empty.");
    const hz = pitchOfBuffer(recording);
    // Only the latest note asked for is used, and none at all once the tone has been disposed of.
    if (!gone && fetching && fetching.url === address) {
      note = { url: address, hz, ...loopOf(recording, hz) };
      if (rig) playNote(rig);
    }
    return hz;
  }

  function useNote(url: string): Promise<number | null> {
    if (gone || typeof window === "undefined") {
      return Promise.reject(new Error("There is no page to play the note on."));
    }
    let address: string;
    try {
      const target = new URL(url, window.location.href);
      if (target.origin !== window.location.origin) throw new Error("elsewhere");
      address = target.href;
    } catch {
      return Promise.reject(new Error("The note has to be a file on this site."));
    }
    // The same file asked for again is not fetched again.
    if (note && note.url === address) return Promise.resolve(note.hz);
    if (fetching && fetching.url === address) return fetching.job;
    const mine: { url: string; job: Promise<number | null> } = { url: address, job: Promise.resolve(null) };
    fetching = mine;
    mine.job = fetchNote(address).finally(() => {
      if (fetching === mine) fetching = null;
    });
    return mine.job;
  }

  function dispose(): void {
    if (gone) return;
    gone = true;
    on = false;
    fetching = null;
    for (const cancel of [...phrases]) cancel();
    if (!rig) return;
    const r = rig;
    rig = null;
    window.clearTimeout(sleep);
    document.removeEventListener("visibilitychange", onVisibility);
    // A very short fade, then the audio is closed for good.
    r.master.gain.setTargetAtTime(0, r.ctx.currentTime, 0.02);
    window.setTimeout(() => {
      r.ctx.close().catch(() => {});
    }, 150);
  }

  return {
    start,
    stop,
    get running() {
      return on;
    },
    get context() {
      return rig ? rig.ctx : null;
    },
    getRoot: () => root,
    setRoot,
    hold,
    setBreath,
    strike,
    phrase,
    chord,
    bell,
    useNote,
    dispose,
  };
}
