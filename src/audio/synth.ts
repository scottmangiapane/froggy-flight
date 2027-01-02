/**
 * Every sound in the game, made from scratch: no recordings, so nothing to
 * download or credit. Each recipe layers a few tones and bursts of noise.
 */

/** Pitches, spread evenly over the length of the sound. */
type Glide = number | readonly number[];

interface Shape {
  /** Seconds after the sound begins. */
  at?: number;
  attack?: number;
  /** How much of it stays at full volume before fading, from 0 to 1. */
  hold?: number;
  filter?: [type: BiquadFilterType, frequency: Glide, q?: number];
  /** Wobbles the pitch: times a second, and by how many hertz. */
  vibrato?: [rate: number, depth: number];
  /** Wobbles the volume: times a second. */
  tremble?: number;
}

const list = (g: Glide): readonly number[] => (typeof g === 'number' ? [g] : g);

let hiss: { rate: number; buffer: AudioBuffer } | null = null;

/** Two seconds of white noise, shared by everything. */
export function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  if (hiss?.rate !== ctx.sampleRate) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    hiss = { rate: ctx.sampleRate, buffer };
  }
  return hiss.buffer;
}

/** Steady noises are made at half the usual rate, as they're soft, and it's twice as quick. */
const SOFT_RATE = 22050;

/** Seconds before they come round again: long enough not to notice. */
const ROUND = 8;

/** Noise with less hiss the higher it goes, like most noise outdoors. White noise has the same of everything, so it sounds like static. */
function softNoise(shape: (seconds: number) => number): Float32Array<ArrayBuffer> {
  const length = ROUND * SOFT_RATE;
  const join = SOFT_RATE / 10;
  const data = new Float32Array(length);
  let [a, b, c] = [0, 0, 0];
  for (let i = 0; i < length + join; i++) {
    // Three smoothings, added up, come close to the real slope.
    const white = Math.random() * 2 - 1;
    a = 0.997 * a + 0.03 * white;
    b = 0.963 * b + 0.09 * white;
    c = 0.57 * c + 0.32 * white;
    // The end fades into the start, so there's no click as it comes round.
    const fade = i < join ? i / join : i < length ? 1 : 1 - (i - length) / join;
    data[i % length]! += (a + b + c + 0.055 * white) * Math.sqrt(fade) * shape((i % length) / SOFT_RATE);
  }
  return data;
}

function bufferOf(data: Float32Array<ArrayBuffer>): AudioBuffer {
  const buffer = new AudioBuffer({ length: data.length, sampleRate: SOFT_RATE });
  buffer.copyToChannel(data, 0);
  return buffer;
}

/** Wind, which swells and drops without any pattern. Each part of that fits the whole length exactly. */
function makeWind(): AudioBuffer {
  const turn = (Math.PI * 2) / ROUND;
  return bufferOf(softNoise((t) => 0.8 + 0.2 * Math.sin(t * turn * 3) + 0.15 * Math.sin(t * turn * 7 + 1) + 0.1 * Math.sin(t * turn * 13 + 4)));
}

/** Rain: a soft rush from far off, and the patter of the nearest drops. */
function makeRain(): AudioBuffer {
  const data = softNoise(() => 0.7);
  for (let n = 0; n < ROUND * 110; n++) {
    const start = Math.floor(Math.random() * data.length);
    // Most are faint, and a few are close by.
    const volume = 0.12 + 0.75 * Math.random() ** 5;
    const fade = Math.exp(-1 / ((0.0012 + Math.random() * 0.0035) * SOFT_RATE));
    const dull = 0.25 + Math.random() * 0.5;
    let [loud, last] = [volume, 0];
    for (let i = 0; loud > volume * 0.02; i++) {
      last += ((Math.random() * 2 - 1) * loud - last) * dull;
      data[(start + i) % data.length]! += last;
      loud *= fade;
    }
  }
  return bufferOf(data);
}

const made: Partial<Record<'wind' | 'rain', AudioBuffer>> = {};

export const windBuffer = () => (made.wind ??= makeWind());
export const rainBuffer = () => (made.rain ??= makeRain());

/** One playing of a sound. */
export class Voice {
  /** When its last part ends. */
  end: number;

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly out: AudioNode,
    private readonly start: number,
    /** Multiplies every pitch. */
    private readonly pitch = 1,
  ) {
    this.end = start;
  }

  tone(type: OscillatorType, glide: Glide, seconds: number, volume: number, shape: Shape = {}): void {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    const t = this.start + (shape.at ?? 0);
    this.slide(osc.frequency, list(glide).map((f) => f * this.pitch), t, seconds);
    if (shape.vibrato) this.wobble(shape.vibrato[0], shape.vibrato[1] * this.pitch, osc.frequency, t, seconds);
    this.play(osc, t, seconds, volume, shape);
  }

  noise(seconds: number, volume: number, shape: Shape = {}): void {
    const source = this.ctx.createBufferSource();
    source.buffer = noiseBuffer(this.ctx);
    source.loop = true;
    this.play(source, this.start + (shape.at ?? 0), seconds, volume, shape);
  }

  private slide(param: AudioParam, points: readonly number[], t: number, seconds: number): void {
    param.setValueAtTime(points[0]!, t);
    points.slice(1).forEach((f, i) => param.exponentialRampToValueAtTime(f, t + (seconds * (i + 1)) / (points.length - 1)));
  }

  private wobble(rate: number, depth: number, param: AudioParam, t: number, seconds: number): void {
    const lfo = this.ctx.createOscillator();
    const amount = this.ctx.createGain();
    lfo.frequency.value = rate;
    amount.gain.value = depth;
    lfo.connect(amount).connect(param);
    lfo.start(t);
    lfo.stop(t + seconds);
  }

  private play(source: OscillatorNode | AudioBufferSourceNode, t: number, seconds: number, volume: number, shape: Shape): void {
    const gain = this.ctx.createGain();
    // Silent from the very beginning: it's 1 otherwise, and a sound that starts a hair before its volume is set pops.
    gain.gain.value = 0;
    const attack = Math.min(shape.attack ?? 0.004, seconds / 2);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + attack);
    const fade = Math.max(t + attack, t + seconds * (shape.hold ?? 0));
    gain.gain.setValueAtTime(volume, fade);
    gain.gain.exponentialRampToValueAtTime(0.0005, t + seconds);
    let last: AudioNode = source;
    if (shape.filter) {
      const [type, frequency, q = 1] = shape.filter;
      const filter = this.ctx.createBiquadFilter();
      filter.type = type;
      filter.Q.value = q;
      this.slide(filter.frequency, list(frequency), t, seconds);
      last = last.connect(filter);
    }
    if (shape.tremble) {
      const shake = this.ctx.createGain();
      shake.gain.value = 0.55;
      this.wobble(shape.tremble, 0.45, shake.gain, t, seconds);
      last = last.connect(shake);
    }
    last.connect(gain).connect(this.out);
    // A random start, so no two bursts of noise are the same.
    if (source instanceof AudioBufferSourceNode) source.start(t, Math.random() * 1.9);
    else source.start(t);
    source.stop(t + seconds + 0.01);
    this.end = Math.max(this.end, t + seconds);
  }
}

/** Everything musical is in C, on the five notes that never clash. */
const SCALE = [0, 2, 4, 7, 9];

export const note = (step: number) =>
  261.63 * 2 ** (Math.floor(step / 5) + SCALE[((step % 5) + 5) % 5]! / 12);

/** The player piano's tune, as steps of the scale. Null is a rest. */
const TUNE = [5, 7, 8, 7, 5, null, 3, 5, 7, null, 5, 3, 2, 3, 5, null, 8, 9, 10, 9, 8, null, 7, 5, 3, 5, 2, null, 0, 2, 3, null];

/** The jukebox's, the same way. */
const ROCK = [5, null, 7, 8, null, 8, 7, null, 8, 9, null, 8, 6, null, 5, null, 5, null, 7, 8, null, 10, 8, null, 9, 8, 6, null, 6, 7, 6, null];

/**
 * A frog's croak is a run of quick clicks, too fast to count but slow enough to
 * sound rough, ringing in its throat. The throat gives it the "ri" and "bit".
 */
function croak(v: Voice, at: number, seconds: number, clicks: Glide, throat: readonly [number, number], volume: number): void {
  const shape = { at, attack: 0.015, hold: 0.7 };
  v.tone('sawtooth', clicks, seconds, 1.4 * volume, { ...shape, filter: ['bandpass', throat, 5] });
  v.tone('sawtooth', clicks, seconds, volume, { ...shape, filter: ['bandpass', throat.map((f) => f * 2.3), 7] });
}

type Recipe = (v: Voice, step: number) => void;
const recipe = <T extends Record<string, Recipe>>(r: T): Record<keyof T, Recipe> => r;

/**
 * Phone speakers barely play anything below 300 Hz, so every deep sound has a
 * brighter layer that carries it.
 *
 * Step is a counter that musical sounds use to choose their note.
 */
export const SOUNDS = recipe({
  // The frog and its plane.
  ribbit: (v) => {
    croak(v, 0, 0.12, [78, 92], [820, 1050], 1);
    croak(v, 0.165, 0.17, [95, 150], [1050, 1750], 1.25);
  },
  // The same call, but slow and sinking.
  sadRibbit: (v) => {
    croak(v, 0, 0.2, [66, 58], [780, 700], 0.9);
    croak(v, 0.29, 0.5, [62, 30], [820, 480], 1);
  },
  leap: (v) => v.tone('triangle', [380, 980], 0.2, 0.3, { attack: 0.02 }),
  lid: (v) => {
    v.tone('square', [340, 260], 0.05, 0.12, { filter: ['lowpass', 1400] });
    v.noise(0.05, 0.2, { filter: ['bandpass', 2400, 2] });
  },
  paper: (v) => {
    v.noise(0.09, 0.34, { filter: ['bandpass', [2600, 1500], 1.2] });
    v.noise(0.16, 0.2, { at: 0.06, filter: ['highpass', 2200], tremble: 38 });
  },
  gulp: (v, step) => {
    // Tongue, swallow, then a note that climbs with the streak.
    v.noise(0.03, 0.22, { filter: ['bandpass', 3000, 2] });
    v.tone('sine', [420, 190, 520], 0.11, 0.42, { at: 0.02 });
    v.tone('triangle', note(5 + step), 0.34, 0.32, { at: 0.09 });
    v.tone('sine', note(10 + step), 0.28, 0.13, { at: 0.09 });
  },
  treat: (v, step) => {
    for (const i of [0, 1, 2, 3]) v.tone('triangle', note(6 + step + i * 2), 0.32, 0.2, { at: 0.12 + i * 0.065 });
  },
  nearMiss: (v) => {
    v.tone('triangle', note(9), 0.1, 0.15);
    v.tone('triangle', note(11), 0.22, 0.17, { at: 0.07 });
  },
  crumple: (v) => {
    for (const [at, f] of [[0, 1500], [0.05, 2400], [0.11, 1800], [0.19, 3000], [0.27, 2100]] as const) {
      v.noise(0.09, 0.5, { at, filter: ['bandpass', [f, f * 0.7], 1.3], tremble: 55 });
    }
    v.tone('triangle', [480, 170], 0.16, 0.5);
  },
  fanfare: (v) => {
    for (const [i, s] of [5, 7, 8, 10].entries()) {
      v.tone('triangle', note(s), i === 3 ? 0.6 : 0.16, 0.28, { at: i * 0.12, hold: 0.3 });
      v.tone('square', note(s), i === 3 ? 0.5 : 0.14, 0.06, { at: i * 0.12, hold: 0.3, filter: ['lowpass', 2400] });
    }
  },
  swoosh: (v) => v.noise(0.32, 0.55, { attack: 0.1, filter: ['bandpass', [500, 2200], 1] }),

  // Bounces.
  puff: (v) => {
    v.noise(0.2, 0.55, { filter: ['bandpass', [1300, 500], 0.8] });
    v.tone('triangle', [300, 520], 0.16, 0.32);
  },
  boing: (v) => {
    v.tone('triangle', [300, 760, 480, 680], 0.34, 0.4, { vibrato: [17, 40] });
    v.tone('sine', [600, 1500], 0.2, 0.12);
  },
  drum: (v) => {
    v.tone('triangle', [330, 150], 0.34, 0.55);
    v.tone('triangle', [660, 400], 0.12, 0.3);
    v.noise(0.1, 0.6, { filter: ['bandpass', 1500, 0.8] });
  },
  splash: (v) => {
    v.noise(0.4, 0.3, { filter: ['bandpass', [1800, 700], 0.8] });
    v.tone('sine', [300, 720], 0.13, 0.25, { at: 0.04 });
  },
  quack: (v) => v.tone('sawtooth', [620, 520], 0.16, 0.45, { at: 0.1, filter: ['bandpass', [1100, 1700, 1100], 4], hold: 0.5 }),

  // Around the house.
  click: (v) => {
    v.noise(0.02, 0.5, { filter: ['bandpass', 3200, 2] });
    v.tone('square', [900, 500], 0.035, 0.12, { at: 0.03 });
  },
  tick: (v) => v.tone('square', [1500, 1100], 0.035, 0.2, { filter: ['bandpass', 1600, 2] }),
  tock: (v) => v.tone('square', [1050, 800], 0.04, 0.2, { filter: ['bandpass', 1100, 2] }),
  thud: (v) => {
    v.tone('triangle', [230, 90], 0.2, 0.5);
    v.tone('triangle', [520, 260], 0.09, 0.3);
    v.noise(0.11, 0.65, { filter: ['bandpass', [900, 500], 0.8] });
  },
  smash: (v) => {
    v.noise(0.26, 0.4, { filter: ['highpass', 3000] });
    for (const [i, f] of [2300, 3100, 1900, 2700].entries()) v.tone('triangle', [f, f * 0.94], 0.16, 0.13, { at: i * 0.035 });
  },
  clatter: (v) => {
    for (const at of [0, 0.09, 0.15]) v.tone('square', [760, 520], 0.05, 0.28, { at, filter: ['bandpass', 1300, 1] });
  },
  clink: (v) => {
    v.tone('triangle', 1870, 0.24, 0.13);
    v.tone('sine', 2790, 0.18, 0.08);
  },
  whoosh: (v) => {
    v.noise(0.75, 0.9, { attack: 0.07, filter: ['bandpass', [600, 1500, 500], 0.7], tremble: 13 });
  },
  sizzle: (v) => v.noise(0.55, 0.13, { attack: 0.08, filter: ['highpass', 4200], tremble: 31 }),
  toast: (v) => {
    v.tone('square', [380, 720], 0.05, 0.16, { filter: ['lowpass', 2200] });
    v.tone('triangle', note(12), 0.3, 0.12, { at: 0.02 });
  },
  flick: (v) => v.noise(0.17, 0.6, { attack: 0.03, filter: ['bandpass', [900, 2600], 1.4] }),
  creak: (v) => v.tone('sawtooth', [170, 230, 190], 0.28, 0.42, { attack: 0.05, hold: 0.4, filter: ['bandpass', [900, 1300], 3], tremble: 29 }),
  /** A wet paint roller, up or down the wall. */
  roll: (v) => v.noise(0.5, 0.5, { attack: 0.12, hold: 0.3, filter: ['bandpass', [700, 1100], 1.2], tremble: 16 }),
  thunder: (v) => {
    // A moment after the flash, it tears across the sky, never evenly, and a boom swells up out of that.
    // Anything sudden with a falling note, or on its own, sounds like a drum.
    const after = 0.35;
    let tear = after;
    for (let i = 0; i < 11; i++) {
      v.noise(0.06 + Math.random() * 0.12, (0.2 + Math.random() * 0.4) * (1 - i / 16), {
        at: tear, attack: 0.004 + Math.random() * 0.02, filter: ['bandpass', [2400 - i * 110, 800 - i * 30], 0.6],
      });
      tear += 0.015 + Math.random() * 0.075;
    }
    v.noise(1.6, 0.75, { at: after + 0.05, attack: 0.3, hold: 0.3, filter: ['lowpass', [900, 200], 0.7] });
    // One long rumble, darker all the time. Swelling up and down would sound like waves on a beach.
    v.noise(4.4, 1.3, { at: after + 0.05, attack: 0.35, hold: 0.25, filter: ['lowpass', [480, 260, 150], 0.8] });
    // Knocks within it as it rolls away, never evenly.
    let at = after + 0.5;
    for (let i = 0; i < 7; i++) {
      const far = i / 7;
      v.noise(0.5 + Math.random() * 0.5, (1.9 - far * 1.1) * (0.6 + Math.random() * 0.4), { at, attack: 0.03 + far * 0.06, filter: ['lowpass', [620 - far * 300, 160], 0.9] });
      at += 0.16 + Math.random() * 0.42;
    }
  },
  gasp: (v) => {
    v.noise(0.24, 0.2, { attack: 0.09, filter: ['bandpass', [900, 2300], 3] });
    v.tone('triangle', [420, 760], 0.2, 0.13, { attack: 0.06 });
  },
  cuckoo: (v) => {
    v.tone('triangle', note(6), 0.2, 0.32, { attack: 0.02, hold: 0.5 });
    v.tone('triangle', note(4), 0.34, 0.32, { at: 0.24, attack: 0.02, hold: 0.4 });
  },

  // Animals.
  meow: (v) => v.tone('sawtooth', [480, 760, 690, 430], 0.4, 0.6, { attack: 0.05, hold: 0.5, filter: ['bandpass', [800, 1900, 1500, 800], 3] }),
  /** A ping pong ball: on a paddle, then a little higher on the table. */
  pock: (v, step) => {
    const f = step % 2 ? 1500 : 1080;
    v.tone('sine', [f, f * 0.86], 0.07, 0.42);
    v.noise(0.025, 0.4, { filter: ['bandpass', f * 1.7, 1.4] });
  },
  chirp: (v) => {
    for (const at of [0, 0.09, 0.2]) v.tone('sine', [2300, 3300, 2700], 0.07, 0.16, { at });
  },
  squawk: (v) => {
    v.tone('sawtooth', [900, 1500, 1050], 0.2, 0.34, { attack: 0.01, hold: 0.5, vibrato: [34, 160], filter: ['bandpass', [1500, 2600, 1700], 2] });
  },
  coo: (v) => {
    v.tone('sine', [430, 520, 440], 0.22, 0.34, { attack: 0.05, hold: 0.5, vibrato: [24, 22] });
    v.tone('sine', [470, 560, 400], 0.34, 0.34, { at: 0.26, attack: 0.05, hold: 0.5, vibrato: [24, 24] });
  },
  bark: (v) => {
    v.tone('sawtooth', [330, 520, 250], 0.17, 0.55, { attack: 0.012, hold: 0.35, filter: ['bandpass', [700, 1500, 800], 1.6] });
    v.noise(0.09, 0.3, { filter: ['bandpass', [1600, 900], 1.2] });
  },
  yip: (v) => v.tone('sawtooth', [620, 1050, 560], 0.11, 0.42, { attack: 0.01, hold: 0.3, filter: ['bandpass', [1100, 2300, 1300], 1.6] }),
  hoot: (v) => {
    v.tone('sine', [430, 400], 0.13, 0.5, { attack: 0.03, hold: 0.5 });
    v.tone('sine', [440, 465, 370], 0.42, 0.55, { at: 0.2, attack: 0.05, hold: 0.6, vibrato: [7, 9] });
  },
  squeak: (v) => {
    for (const at of [0, 0.08]) v.tone('sine', [2500, 3400], 0.055, 0.12, { at });
  },
  baa: (v) => v.tone('sawtooth', [340, 390, 330], 0.5, 0.5, { attack: 0.04, hold: 0.6, vibrato: [11, 16], tremble: 11, filter: ['bandpass', [1000, 1300], 2.4] }),
  flutter: (v) => v.noise(0.4, 0.6, { hold: 0.4, filter: ['bandpass', 900, 1], tremble: 21 }),
  plip: (v) => v.tone('sine', [420, 1150], 0.09, 0.26),
  plop: (v) => {
    v.tone('sine', [820, 260, 560], 0.15, 0.3);
    v.noise(0.12, 0.12, { filter: ['bandpass', 1500, 1] });
  },
  chomp: (v) => {
    v.noise(0.05, 0.45, { filter: ['bandpass', 1300, 1.5] });
    v.tone('square', [520, 220], 0.09, 0.28, { filter: ['lowpass', 1800] });
  },

  // Toys, instruments, and things that go bump in the attic.
  whistle: (v) => {
    for (const at of [0, 0.24]) {
      for (const f of [740, 932]) v.tone('triangle', [f * 0.96, f], at ? 0.4 : 0.16, 0.12, { at, attack: 0.02, hold: 0.6 });
    }
  },
  chug: (v, step) => v.noise(0.1, step % 4 === 0 ? 0.6 : 0.35, { filter: ['bandpass', 900, 1.2] }),
  windup: (v) => {
    for (let i = 0; i < 6; i++) v.tone('triangle', note(7 + [0, 1, 2, 1, 3, 4][i]!), 0.09, 0.16, { at: i * 0.085 });
  },
  spring: (v) => {
    v.tone('triangle', [320, 1050, 560, 880, 680], 0.6, 0.4, { vibrato: [23, 45] });
    v.tone('square', [900, 1500], 0.09, 0.08);
  },
  pop: (v) => {
    v.noise(0.05, 0.55, { filter: ['bandpass', 1500, 0.8] });
    v.tone('triangle', [520, 160], 0.07, 0.42);
  },
  /** A taut strand of silk giving way. */
  snip: (v) => {
    v.noise(0.03, 0.4, { filter: ['bandpass', 3800, 2] });
    v.tone('triangle', [1400, 420], 0.16, 0.3, { at: 0.02, vibrato: [30, 60] });
  },
  bubble: (v) => v.tone('sine', [620, 1500], 0.07, 0.34),
  musicBox: (v, step) => {
    const f = note(10 + [0, 2, 4, 3, 1, 3, 2, 5][step % 8]!);
    v.tone('sine', f, 0.6, 0.14);
    v.tone('sine', f * 3, 0.16, 0.03);
  },
  tuba: (v, step) => {
    const f = note([-10, -7, -8, -7][step % 4]!);
    v.tone('sawtooth', [f * 0.94, f, f], 0.7, 0.3, { attack: 0.05, hold: 0.65, filter: ['lowpass', [600, 1700, 900]] });
    v.tone('sawtooth', f * 2, 0.65, 0.16, { attack: 0.06, hold: 0.6, filter: ['lowpass', [700, 1900, 1000]] });
  },
  tromboneUp: (v) => v.tone('sawtooth', [note(-3), note(0), note(2)], 0.8, 0.24, { attack: 0.06, hold: 0.7, vibrato: [5.5, 4], filter: ['lowpass', [700, 1700, 1100]] }),
  tromboneDown: (v) => v.tone('sawtooth', [note(2), note(0), note(-3)], 0.8, 0.24, { attack: 0.06, hold: 0.7, vibrato: [5.5, 4], filter: ['lowpass', [1500, 900]] }),
  piano: (v, step) => {
    const s = TUNE[step % TUNE.length];
    if (s === null || s === undefined) return;
    v.tone('triangle', note(s), 0.5, 0.17);
    v.tone('sine', note(s) * 2, 0.22, 0.06);
    if (step % 4 === 0) v.tone('triangle', note(s - 5), 0.6, 0.11);
  },
  thump: (v, step) => {
    // Bass that you feel, coming up from under a kick drum. It has to last, as anything short is only a blip.
    const f = note([-10, -10, -7, -11][step % 4]!);
    v.tone('sine', [f * 2.6, f, f], 0.3, 0.3, { attack: 0.006, hold: 0.3 });
    v.tone('sine', f, 0.62, 0.17, { attack: 0.03, hold: 0.55 });
    // Small speakers can't play that, but its overtones are enough for ears to fill it in.
    v.tone('sawtooth', f, 0.6, 0.3, { attack: 0.02, hold: 0.5, filter: ['lowpass', [900, 380, 260], 1.5] });
    v.noise(0.03, 0.18, { filter: ['bandpass', 1000, 0.9] });
  },
  /** Rock and roll, a quaver at a time. */
  jukebox: (v, step) => {
    const beat = step % 8;
    const root = 130.81 * 2 ** ([0, 5, 0, 7][Math.floor(step / 8) % 4]! / 12);
    for (const semitones of [0, beat % 4 < 2 ? 7 : 9]) v.tone('sawtooth', root * 2 ** (semitones / 12), 0.15, 0.17, { hold: 0.4, filter: ['lowpass', [1500, 700]] });
    if (beat % 4 === 2) v.noise(0.09, 0.2, { filter: ['bandpass', 1900, 0.8] });
    const s = ROCK[step % ROCK.length];
    if (s === null || s === undefined) return;
    v.tone('triangle', note(s), 0.24, 0.2, { hold: 0.3 });
    v.tone('square', note(s), 0.16, 0.05, { hold: 0.3, filter: ['lowpass', 2600] });
  },
  boo: (v) => {
    for (const [f, vol] of [[1, 0.2], [1.006, 0.14]] as const) {
      v.tone('sine', [330 * f, 520 * f, 440 * f, 290 * f], 1.1, vol, { attack: 0.25, hold: 0.4, vibrato: [5, 9] });
    }
  },
  slideDown: (v) => v.tone('sine', [1250, 480], 0.5, 0.12, { attack: 0.05, hold: 0.6, vibrato: [8, 12] }),
  slideUp: (v) => v.tone('sine', [480, 1150], 0.6, 0.08, { attack: 0.05, hold: 0.6, vibrato: [8, 12] }),
  clang: (v) => {
    for (const [f, vol] of [[523, 0.24], [811, 0.18], [1290, 0.12], [2110, 0.07]] as const) v.tone('triangle', [f, f * 0.99], 0.7, vol);
    v.noise(0.06, 0.4, { filter: ['bandpass', 2300, 1] });
  },
  honk: (v) => {
    for (const f of [415, 523]) v.tone('sawtooth', f, 0.22, 0.17, { attack: 0.012, hold: 0.8, filter: ['bandpass', 1100, 0.9] });
  },
  goose: (v) => v.tone('sawtooth', [330, 520, 400], 0.17, 0.34, { attack: 0.015, hold: 0.5, filter: ['bandpass', [900, 1500, 1000], 2.2] }),
  rev: (v) => {
    v.tone('sawtooth', [120, 330, 210, 420], 0.75, 0.4, { attack: 0.03, hold: 0.7, filter: ['bandpass', [600, 1500, 900, 1700], 1.2], tremble: 31 });
    v.noise(0.6, 0.12, { attack: 0.05, hold: 0.5, filter: ['bandpass', 1100, 1], tremble: 31 });
  },
  /** One slat of a metal door going round its roller. */
  slat: (v) => {
    v.noise(0.07, 0.42, { filter: ['bandpass', [1900, 1100], 1.8] });
    v.tone('triangle', [310, 240], 0.06, 0.2);
  },
  slap: (v) => v.noise(0.06, 0.65, { filter: ['bandpass', 1250, 1.4] }),
});

export type SoundName = keyof typeof SOUNDS;

/** Sounds that carry on for as long as something is near. */
export interface Hum {
  /** The sound's volume when it's right beside the plane. */
  volume: number;
  /** A tone, or which noise. */
  tone: [type: OscillatorType, frequency: number] | 'wind' | 'rain' | 'hiss';
  filter: [type: BiquadFilterType, frequency: number, q: number];
  /** How much higher the filter goes as it gets louder, as wind does. */
  rises?: number;
  /** Wobbles the volume: times a second. */
  tremble?: number;
}

export const HUMS = {
  /** Air going past the plane, and streams of it. */
  air: { volume: 0.12, tone: 'wind', filter: ['bandpass', 420, 0.6], rises: 0.9 },
  gust: { volume: 0.19, tone: 'wind', filter: ['bandpass', 380, 0.9], rises: 0.7 },
  rain: { volume: 0.12, tone: 'rain', filter: ['highpass', 900, 0.5] },
  water: { volume: 0.14, tone: 'rain', filter: ['highpass', 1500, 0.5] },
  fan: { volume: 0.08, tone: 'hiss', filter: ['bandpass', 420, 1.6], tremble: 19 },
  dryer: { volume: 0.1, tone: 'hiss', filter: ['bandpass', 1500, 1.4] },
  vacuum: { volume: 0.05, tone: ['sawtooth', 212], filter: ['bandpass', 900, 1.2] },
  washer: { volume: 0.1, tone: ['triangle', 118], filter: ['lowpass', 900, 1], tremble: 6.5 },
  bees: { volume: 0.06, tone: ['sawtooth', 236], filter: ['bandpass', 1050, 2], tremble: 13 },
  drone: { volume: 0.045, tone: ['sawtooth', 342], filter: ['bandpass', 1300, 2], tremble: 27 },
  treadmill: { volume: 0.06, tone: ['triangle', 146], filter: ['lowpass', 1200, 1], tremble: 5 },
} satisfies Record<string, Hum>;

export type HumName = keyof typeof HUMS;
