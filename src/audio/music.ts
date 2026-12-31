import { Voice } from './synth.ts';

/**
 * "Lily Pad", the background music: a lazy bossa nova. Made in code like the
 * sounds, and in C like them, so that catching bugs never clashes with it.
 */
const BPM = 108;

const BEAT = 60 / BPM;

/** Eighth notes in a bar. */
const STEPS = 8;

/** Where to pick it up from after a break: the next group of this many bars. */
const PHRASE = 4;

/** Eight bars each. In the melody, - holds a note and . is a rest. */
const SECTIONS = {
  A: {
    chords: 'Cmaj7|Cmaj7|Am7|Am7|Dm7|G7|Cmaj7|G7',
    melody: `E5 - G5 - - E5 - D5 | C5 - - A4 - - G4 - | A4 - C5 - - E5 - D5 | C5 - - - . . . . |
      D5 - F5 - - D5 - C5 | B4 - - G4 - - A4 - | C5 - - E5 - - D5 - | D5 - - - . . G4 A4`,
  },
  B: {
    chords: 'Fmaj7|Em7|Am7|Am7|Dm7|G7|Cmaj7|G7',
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

const BARS: Bar[] = FORM.flatMap(({ chords, melody }) => {
  const lines = melody.split('|').map((bar) => bar.trim().split(/\s+/));
  return chords.split('|').map((name, i) => {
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

function playStep(v: Voice, index: number, step: number): void {
  const bar = BARS[index]!;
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
}

/** Plays it round and round, a moment ahead of time so that it never stutters. */
export class Music {
  private step = 0;
  private next = -Infinity;

  constructor(private readonly ctx: BaseAudioContext, private readonly out: AudioNode) {}

  /** Call every frame while it should be playing. */
  play(now: number): void {
    if (this.next < now) {
      const phrase = PHRASE * STEPS;
      // Moves on after a break, or a run of quick crashes would only ever hear the start.
      if (now - this.next > 1) this.step = Math.ceil(this.step / phrase) * phrase;
      this.next = now + 0.04;
    }
    while (this.next < now + 0.3) {
      const out = this.ctx.createGain();
      out.connect(this.out);
      const voice = new Voice(this.ctx, out, this.next);
      playStep(voice, Math.floor(this.step / STEPS) % BARS.length, this.step % STEPS);
      // Unplugs it afterwards, or silent wiring would build up.
      if (this.ctx instanceof AudioContext) window.setTimeout(() => out.disconnect(), (voice.end - now + 0.3) * 1000);
      this.step++;
      this.next += BEAT / 2;
    }
  }
}
