/*
 * The voice: the page listens to a hum and finds its note.
 *
 * The microphone is only asked for inside start(), which must be called
 * from a click. What it hears goes to one place only: a meter that reads
 * the sound many times a second. It is never played back, never recorded,
 * never kept and never sent anywhere. stop() lets the microphone go.
 *
 * Finding the note is plain arithmetic (detectPitch), so it can be tested
 * anywhere, with no browser and no microphone.
 *
 * This file and tone.ts lean on each other: this one asks that one for the
 * names of notes, and that one asks this one for the pitch of a recording.
 * That is safe because neither file does anything when loaded.
 */
import { hzToDegree } from "./tone";

/* The lowest and highest notes listened for. A low hum to a high sung note. */
const LOWEST_HZ = 70;
const HIGHEST_HZ = 1000;
/* Anything quieter than this is treated as silence. */
const QUIET = 0.004;
/* How sure the page must be, 0 to 1, before it calls a sound a note. */
const CLEAR = 0.6;
/* Of all the pitches a sound might be, the first one nearly as strong as the strongest is taken. This is what stops a note being heard an octave out. */
const NEARLY = 0.9;

/* The listener looks this often, in milliseconds: about 15 times a second. */
const LOOK_EVERY_MS = 65;
/* A note is only told once it has stayed within this many cents for this long. */
const STEADY_CENTS = 40;
const STEADY_MS = 250;
/* This long with no clear note counts as silence. */
const SILENCE_MS = 400;
/* How many of the latest readings are kept, to smooth over the odd wild one. */
const KEPT = 5;

/**
 * Find the pitch in a window of sound. Pure, no audio objects, so it can be
 * tested anywhere. Returns null when there is no clear single pitch. Range
 * about 70 Hz to 1000 Hz.
 *
 * The way it works: slide the sound along itself and see how well it lines
 * up at each shift. A note repeats, so it lines up best when the shift is
 * one whole wave. (This is the McLeod pitch method.)
 */
export function detectPitch(samples: Float32Array, sampleRate: number): { hz: number; clarity: number } | null {
  const size = samples.length;
  if (!(sampleRate > 0) || size < 64) return null;

  // Take away any steady offset, then see how loud the window is.
  let mean = 0;
  for (let i = 0; i < size; i++) mean += samples[i];
  mean /= size;
  const x = new Float32Array(size);
  let power = 0;
  for (let i = 0; i < size; i++) {
    x[i] = samples[i] - mean;
    power += x[i] * x[i];
  }
  if (!(Math.sqrt(power / size) >= QUIET)) return null;

  // The longest shift worth trying: one wave of a note a little below the lowest.
  const last = Math.min(Math.ceil(sampleRate / (LOWEST_HZ * 0.97)) + 2, Math.floor(size / 2));
  if (last < 4) return null;

  // How well the sound lines up with itself at each shift: 1 is perfectly, 0 is not at all.
  const match = new Float32Array(last + 1);
  match[0] = 1;
  let both = 2 * power;
  for (let shift = 1; shift <= last; shift++) {
    both -= x[shift - 1] * x[shift - 1] + x[size - shift] * x[size - shift];
    let across = 0;
    for (let i = 0, end = size - shift; i < end; i++) across += x[i] * x[i + shift];
    match[shift] = both > 0 ? (2 * across) / both : 0;
  }

  // A sound always lines up with itself at no shift at all. Walk past that first rise.
  let shift = 1;
  while (shift < last && match[shift] > 0) shift++;

  // After that, note the top of every rise.
  const tops: number[] = [];
  let highest = 0;
  while (shift < last) {
    while (shift < last && match[shift] <= 0) shift++;
    let top = 0;
    while (shift < last && match[shift] > 0) {
      const isTop = match[shift] > match[shift - 1] && match[shift] >= match[shift + 1];
      if (isTop && (top === 0 || match[shift] > match[top])) top = shift;
      shift++;
    }
    if (top > 0) {
      tops.push(top);
      highest = Math.max(highest, match[top]);
    }
  }
  if (highest < CLEAR) return null;

  // The first top nearly as high as the highest is one whole wave.
  let chosen = 0;
  for (const top of tops) {
    if (match[top] >= NEARLY * highest) {
      chosen = top;
      break;
    }
  }
  if (chosen === 0) return null;

  // The true top lies between the points measured. A curve through three of them finds it.
  const before = match[chosen - 1];
  const at = match[chosen];
  const after = match[chosen + 1];
  const bend = before - 2 * at + after;
  const nudge = bend < 0 ? (0.5 * (before - after)) / bend : 0;
  const clarity = Math.min(1, at - 0.25 * (before - after) * nudge);
  const hz = sampleRate / (chosen + nudge);

  if (clarity < CLEAR || hz < LOWEST_HZ * 0.97 || hz > HIGHEST_HZ * 1.05) return null;
  return { hz, clarity };
}

/*
 * Some sound cards run very fast, which would make the sums four times the
 * work for nothing. This folds neighbouring samples together until the rate
 * is near the usual one.
 */
function stepFor(sampleRate: number): number {
  return Math.max(1, Math.round(sampleRate / 48000));
}

function thin(from: Float32Array, start: number, step: number, into: Float32Array): Float32Array {
  for (let i = 0; i < into.length; i++) {
    let sum = 0;
    for (let k = 0; k < step; k++) sum += from[start + i * step + k];
    into[i] = sum / step;
  }
  return into;
}

function middleOf(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

export interface Heard {
  hz: number;
  /** 0 to 1: how sure the page is. */
  clarity: number;
  /** Nearest scale degree to the note, from the current root. */
  degree: number;
  cents: number;
  /** "D", "F sharp". */
  name: string;
}

export interface Listener {
  /** Call from a click. Asks for the microphone. Rejects if it is refused or unavailable. */
  start(): Promise<void>;
  stop(): void;
  readonly active: boolean;
}

export function createListener(options: {
  /** The current root, read each time, so retuning is followed. */
  getRoot: () => number;
  /** Called about 15 times a second with a steady note, or null when there is silence or no clear note. */
  onHeard: (heard: Heard | null) => void;
  /** An existing AudioContext to share; one is made if absent. */
  context?: AudioContext | null;
}): Listener {
  let active = false;
  /* Goes up at every start and stop, so a slow answer to an old start is thrown away. */
  let turn = 0;
  let starting: Promise<void> | null = null;

  let ctx: AudioContext | null = null;
  /* True when this listener made the audio context itself, and so must close it. */
  let ours = false;
  let stream: MediaStream | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let ear: AnalyserNode | null = null;
  let timer = 0;
  let step = 1;
  let raw = new Float32Array(0);
  let folded = new Float32Array(0);

  /* The latest clear readings, the pitch the voice has settled on, and what was last told. */
  let recent: { hz: number; clarity: number }[] = [];
  let lastClear = 0;
  let settled = 0;
  let settledAt = 0;
  let told: Heard | null = null;

  function forget(): void {
    recent = [];
    settled = 0;
  }

  /* One look at the sound. */
  function look(): void {
    if (!ctx || !ear) return;
    const now = performance.now();
    let reading: { hz: number; clarity: number } | null = null;
    // If the audio has been put to sleep the meter shows only old sound, so it is not read.
    if (ctx.state === "running") {
      ear.getFloatTimeDomainData(raw);
      reading = detectPitch(step > 1 ? thin(raw, 0, step, folded) : raw, ctx.sampleRate / step);
    }

    if (!reading) {
      // A short gap is let pass. A long one is silence, said once.
      if (now - lastClear > SILENCE_MS) {
        forget();
        if (told) {
          told = null;
          options.onHeard(null);
        }
      }
      return;
    }

    lastClear = now;
    recent.push(reading);
    if (recent.length > KEPT) recent.shift();
    const hz = middleOf(recent.map((one) => one.hz));

    // Has the voice moved to a new note? Then the wait for it to settle starts again.
    if (settled === 0 || Math.abs(1200 * Math.log2(hz / settled)) > STEADY_CENTS) {
      settled = hz;
      settledAt = now;
    }
    if (now - settledAt < STEADY_MS) return;

    let clarity = 0;
    for (const one of recent) clarity += one.clarity;
    told = { hz, clarity: clarity / recent.length, ...hzToDegree(options.getRoot(), hz) };
    options.onHeard(told);
  }

  /* Let go of everything: the timer, the meter, the microphone. */
  function stop(): void {
    turn++;
    starting = null;
    if (timer) window.clearInterval(timer);
    timer = 0;
    if (source) source.disconnect();
    if (stream) {
      for (const track of stream.getTracks()) {
        track.onended = null;
        track.stop();
      }
    }
    if (ours && ctx) ctx.close().catch(() => {});
    source = null;
    ear = null;
    stream = null;
    ctx = null;
    ours = false;
    active = false;
    forget();
    if (told) {
      told = null;
      options.onHeard(null);
    }
  }

  /* Only ever called from start(), so only ever from a click. */
  async function begin(): Promise<void> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("The microphone is not available here.");
    }
    const mine = ++turn;

    // Make or wake the audio first, while the click still counts.
    const shared = options.context && options.context.state !== "closed" ? options.context : null;
    const audio = shared ?? new AudioContext();
    const made = !shared;
    if (audio.state !== "running") audio.resume().catch(() => {});

    let mic: MediaStream | null = null;
    try {
      mic = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false },
      });
      if (mine !== turn) {
        // stop() was called while the browser was still asking. Let the microphone go again and say no more.
        for (const track of mic.getTracks()) track.stop();
        if (made) audio.close().catch(() => {});
        return;
      }

      // The microphone goes into the meter and nowhere else. The meter is joined to nothing.
      const from = audio.createMediaStreamSource(mic);
      const meter = audio.createAnalyser();
      step = stepFor(audio.sampleRate);
      meter.fftSize = Math.min(32768, 4096 * step);
      meter.smoothingTimeConstant = 0;
      from.connect(meter);

      // If the microphone is taken away (unplugged, or permission withdrawn), stop cleanly.
      for (const track of mic.getTracks()) track.onended = () => stop();

      ctx = audio;
      ours = made;
      stream = mic;
      source = from;
      ear = meter;
      raw = new Float32Array(meter.fftSize);
      folded = new Float32Array(meter.fftSize / step);
      forget();
      told = null;
      lastClear = performance.now();
      timer = window.setInterval(look, LOOK_EVERY_MS);
      active = true;
    } catch (error) {
      if (mic) for (const track of mic.getTracks()) track.stop();
      if (made) audio.close().catch(() => {});
      throw error;
    }
  }

  function start(): Promise<void> {
    if (active) return Promise.resolve();
    if (!starting) {
      const job = begin().finally(() => {
        if (starting === job) starting = null;
      });
      starting = job;
    }
    return starting;
  }

  return {
    start,
    stop,
    get active() {
      return active;
    },
  };
}

/** Decode a whole recording and return the pitch it mostly holds, or null. Used for the owner's own note. */
export function pitchOfBuffer(buffer: AudioBuffer): number | null {
  const step = stepFor(buffer.sampleRate);
  const rate = buffer.sampleRate / step;
  // A window of about a twelfth of a second, as a power of two.
  const size = Math.pow(2, Math.ceil(Math.log2(rate * 0.08)));
  const length = Math.floor(buffer.length / step);
  if (length < size) return null;

  const channels: Float32Array[] = [];
  for (let c = 0; c < buffer.numberOfChannels; c++) channels.push(buffer.getChannelData(c));

  // Up to 48 windows, spread evenly from the start of the recording to the end.
  const windows = Math.min(48, 1 + Math.floor((length - size) / (size / 2)));
  const hop = windows > 1 ? (length - size) / (windows - 1) : 0;
  const mixed = new Float32Array(size);
  const part = new Float32Array(size);
  const found: number[] = [];
  for (let w = 0; w < windows; w++) {
    const start = Math.floor(w * hop) * step;
    mixed.fill(0);
    for (const channel of channels) {
      thin(channel, start, step, part);
      for (let i = 0; i < size; i++) mixed[i] += part[i] / channels.length;
    }
    const heard = detectPitch(mixed, rate);
    // Pitches are compared as octaves, so that an equal step up or down counts the same.
    if (heard && heard.clarity >= 0.8) found.push(Math.log2(heard.hz));
  }
  if (found.length < 3) return null;

  // Take the middle pitch, then average the ones within half a semitone of it.
  const middle = middleOf(found);
  const near = found.filter((value) => Math.abs(value - middle) <= 50 / 1200);
  if (near.length < found.length / 2) return null;
  let sum = 0;
  for (const value of near) sum += value;
  return Math.pow(2, sum / near.length);
}
