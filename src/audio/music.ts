import { Voice } from './synth.ts';

/**
 * "Lily Pad", the background music: a lazy bossa nova. Made in code like the
 * sounds, and in C like them, so that catching bugs never clashes with it.
 *
 * Unfrogiving has a remix: the same melody, but fast, with drums, and over
 * minor chords. Those use the same notes as C, so bugs still fit.
 */

/** Seconds in a beat. */
const BEAT = 60 / 108;
const FAST_BEAT = 60 / 162;

/** Eighth notes in a bar. */
const STEPS = 8;

/** Where to pick it up from after a break: the next group of this many bars. */
const PHRASE = 4;

/** Eight bars each. In the melody, - holds a note and . is a rest. Dark is the remix's chords. */
const SECTIONS = {
  A: {
    chords: 'Cmaj7|Cmaj7|Am7|Am7|Dm7|G7|Cmaj7|G7',
    dark: 'Am7|Am7|Fmaj7|Fmaj7|Dm7|Em7|Am7|Em7',
    melody: `E5 - G5 - - E5 - D5 | C5 - - A4 - - G4 - | A4 - C5 - - E5 - D5 | C5 - - - . . . . |
      D5 - F5 - - D5 - C5 | B4 - - G4 - - A4 - | C5 - - E5 - - D5 - | D5 - - - . . G4 A4`,
  },
  B: {
    chords: 'Fmaj7|Em7|Am7|Am7|Dm7|G7|Cmaj7|G7',
    dark: 'Fmaj7|Em7|Am7|Am7|Dm7|G7|Am7|Em7',
    melody: `A5 - - G5 - F5 - - | G5 - - E5 - - . . | E5 - G5 - A5 - G5 - | E5 - - - . . . . |
      F5 - - E5 - D5 - - | D5 - - B4 - - . . | C5 - D5 - E5 - G5 - | D5 - - - . . . .`,
  },
};

const FORM = [SECTIONS.A, SECTIONS.A, SECTIONS.B, SECTIONS.A];

const CHORDS: Record<string, number[]> = { maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], '7': [0, 4, 7, 10] };

/** Semitones above middle C, and the other way about. */
const semitone = (name: string) => 'C D EF G A B'.indexOf(name[0]!);

const pitch = (semitones: number) => 261.63 * 2 ** (semitones / 12);

interface Bar {
  root: number;
  chord: number[];
  /** The melody note starting on each step, if there is one. */
  melody: (number | null)[];
}

const barsOf = (which: 'chords' | 'dark'): Bar[] => FORM.flatMap((section) => {
  const lines = section.melody.split('|').map((bar) => bar.trim().split(/\s+/));
  return section[which].split('|').map((name, i) => {
    const root = semitone(name);
    return {
      root: pitch(root > 7 ? root - 24 : root - 12),
      // Kept close together around middle C, so the chords move smoothly.
      chord: CHORDS[name.slice(1)]!.map((n) => (root + n) % 12).sort((a, b) => a - b).map(pitch),
      melody: lines[i]!.map((n) => (n === '-' || n === '.' ? null : pitch(semitone(n) + 12 * (Number(n[1]) - 4)))),
    };
  });
});

const marimba = (v: Voice, f: number, volume: number) => {
  v.tone('sine', f, 0.55, volume);
  v.tone('sine', f * 4, 0.09, volume * 0.3);
};

const pluck = (v: Voice, f: number, volume: number, at: number) => {
  v.tone('triangle', f, 0.42, volume, { at });
  v.tone('sawtooth', f, 0.17, volume * 0.35, { at, filter: ['lowpass', [2600, 700]] });
};

const bass = (v: Voice, f: number, beats: number, volume: number) => {
  v.tone('triangle', f, beats * BEAT, volume, { hold: 0.3 });
  // So that small speakers play some of it too.
  v.tone('triangle', f * 2, beats * BEAT * 0.6, volume * 0.4);
};

/** Plays one eighth note. Index counts bars from the start. */
type PlayStep = (v: Voice, bar: Bar, index: number, step: number) => void;

const playLazily: PlayStep = (v, bar, index, step) => {
  const answer = index % 2 === 1;
  const note = bar.melody[step];
  if (note) marimba(v, note, 0.3);
  if (step === 0) bass(v, bar.root, 1.4, 0.34);
  if (step === 3) bass(v, bar.root * 1.5, 0.5, 0.2);
  if (step === 4) bass(v, bar.root * 1.5, 1.4, 0.28);
  // The strings and the woodblock answer themselves every other bar.
  if ((answer ? [1, 4, 6] : [0, 3, 6]).includes(step)) bar.chord.forEach((f, i) => pluck(v, f, 0.075, i * 0.011));
  if ((answer ? [2, 4] : [0, 3, 6]).includes(step)) v.tone('sine', [1180, 944], 0.05, 0.07);
  v.noise(0.05, step % 2 ? 0.05 : 0.09, { attack: 0.012, filter: ['highpass', 5200] });
};

const kick = (v: Voice) => {
  v.tone('sine', [170, 50], 0.16, 0.4, { attack: 0.006 });
  // The knock is all that phone speakers play of it.
  v.tone('triangle', [1100, 220], 0.035, 0.18);
};

const snare = (v: Voice, volume: number, at = 0) => {
  v.noise(0.13, volume, { at, filter: ['bandpass', 2100, 0.7] });
  v.tone('triangle', [260, 170], 0.08, volume * 0.6, { at });
};

const playFiercely: PlayStep = (v, bar, index, step) => {
  const answer = index % 2 === 1;
  /** A sixteenth note, for whatever goes twice as fast. */
  const half = FAST_BEAT / 4;
  const note = bar.melody[step];
  if (note) {
    marimba(v, note, 0.26);
    v.tone('square', note, 0.36, 0.1, { attack: 0.01, hold: 0.35, filter: ['lowpass', [3600, 1400]], vibrato: [6, note * 0.006] });
  }
  const kicks = (answer ? [0, 3, 5] : [0, 5]).includes(step);
  // The bass never lets up, and jumps an octave off the beat. It makes way for the kick, as both at once were loud enough to crackle.
  const deep = kicks ? 0.12 : 0.2;
  const low = bar.root > 140 ? bar.root / 2 : bar.root;
  const f = low * [1, 1, 2, 1, 1, 2, 1, 2][step]!;
  v.tone('sawtooth', f, 0.16, deep, { attack: 0.01, hold: 0.3, filter: ['lowpass', [1300, 300], 3] });
  v.tone('triangle', f, 0.17, deep, { attack: 0.01, hold: 0.3 });
  // The same rhythm as the lazy strings, but stabbed.
  if ((answer ? [1, 4, 6] : [0, 3, 6]).includes(step)) {
    for (const n of bar.chord) v.tone('sawtooth', n, 0.13, 0.055, { attack: 0.008, filter: ['lowpass', [3000, 700]] });
  }
  // Runs up and down the chord all through the second half of each 16 bars.
  if (index % 16 >= 8) {
    for (const i of [0, 1]) v.tone('square', bar.chord[[0, 1, 2, 3, 2, 1][(step * 2 + i) % 6]!]! * 2, 0.07, 0.028, { at: i * half, attack: 0.008, filter: ['lowpass', 4200] });
  }
  // Every eight bars end in a roll on the snare.
  const roll = index % 8 === 7 && step >= 4;
  if (kicks) kick(v);
  if (roll) for (const i of [0, 1]) snare(v, 0.1 + (step - 4 + i / 2) * 0.05, i * half);
  else if (step === 2 || step === 6) snare(v, 0.3);
  if (index % 8 === 0 && step === 0) v.noise(0.9, 0.13, { filter: ['highpass', 4200] });
  for (const i of [0, 1]) v.noise(0.035, i ? 0.045 : step % 2 ? 0.12 : 0.08, { at: i * half, filter: ['highpass', 7000] });
};

/** The remix is a little louder, but not so much that it drowns out what's coming. */
const TUNES = {
  lazy: { volume: 1, beat: BEAT, bars: barsOf('chords'), playStep: playLazily },
  fierce: { volume: 0.7, beat: FAST_BEAT, bars: barsOf('dark'), playStep: playFiercely },
};

/** Plays it round and round, a moment ahead of time so that it never stutters. */
export class Music {
  private step = 0;
  private next = -Infinity;

  constructor(private readonly ctx: BaseAudioContext, private readonly out: AudioNode, private readonly tune: keyof typeof TUNES) {}

  /** Call every frame while it should be playing. */
  play(now: number): void {
    const { volume, beat, bars, playStep } = TUNES[this.tune];
    if (this.next < now) {
      const phrase = PHRASE * STEPS;
      // Moves on after a break, or a run of quick crashes would only ever hear the start.
      if (now - this.next > 1) this.step = Math.ceil(this.step / phrase) * phrase;
      this.next = now + 0.04;
    }
    while (this.next < now + 0.3) {
      const out = this.ctx.createGain();
      out.gain.value = volume;
      out.connect(this.out);
      const voice = new Voice(this.ctx, out, this.next);
      const index = Math.floor(this.step / STEPS) % bars.length;
      playStep(voice, bars[index]!, index, this.step % STEPS);
      // Unplugs it afterwards, or silent wiring would build up.
      if (this.ctx instanceof AudioContext) window.setTimeout(() => out.disconnect(), (voice.end - now + 0.3) * 1000);
      this.step++;
      this.next += beat / 2;
    }
  }
}
