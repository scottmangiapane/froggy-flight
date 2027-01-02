import type { Plane } from '../flight/plane.ts';
import { clamp } from '../maths.ts';
import { roomAt, type World } from '../world/world.ts';
import { bandNear, type Hums, humsAround, Listener, loudness, type View } from './listen.ts';
import { Music } from './music.ts';
import { type Hum, type HumName, HUMS, noiseBuffer, rainBuffer, type SoundName, SOUNDS, Voice, windBuffer } from './synth.ts';

/** Plays everything: sounds, hums and music. Silent until the first touch or key, as browsers insist. */

const VOLUME = 1.3;

/** Brings the whole mix up to about -16 LUFS, which is usual for phone games. Measure it again after changing any volumes. */
const LOUDNESS = 1.65;

/** Peaks are rounded off between these, as anything over 1 would crackle. */
const [ROUNDED, LOUDEST] = [0.6, 0.88];

/** The house is quieter than the frog. */
const HOUSE = 0.75;

/** The music stays well behind everything else. */
const MUSIC = 0.38;

/** More than this at once is only noise, so the extras are dropped. */
const MOST_VOICES = 18;

interface Playing {
  /** Stops it for good. */
  stop: () => void;
  /** When it was last wanted. */
  at: number;
  gain: GainNode;
  pan: StereoPannerNode;
  filter: BiquadFilterNode;
}

/** Seconds for everything but the frog to fade out after a crash. */
const QUIETEN = 2;

/** Seconds for a hum to fade right out, once it's not wanted. */
const FADED = 1.5;

export class Sound {
  private ctx: BaseAudioContext | null = null;
  private master: GainNode | null = null;
  private music: { lazy: Music; fierce: Music; tone: BiquadFilterNode; gain: GainNode } | null = null;
  private hums = new Map<HumName, Playing>();
  private ends: number[] = [];
  private listener = new Listener();
  private asleep = false;
  private asleepAt = 0;
  /** When the plane was last in the air. */
  private flewAt = -Infinity;
  private musicOn: boolean;
  /** Whether the player had their own music on, last time we looked. */
  private othersPlaying = false;

  /** WantsMusic is what the player last chose. */
  constructor(private on: boolean, private wantsMusic = true) {
    this.musicOn = wantsMusic;
    for (const event of ['pointerdown', 'pointerup', 'keydown'] as const) {
      window.addEventListener(event, () => this.wake(), { capture: true });
    }
    // These take long enough to drop a frame, so they're made on the title screen rather than during a flight.
    window.setTimeout(windBuffer, 300);
    window.setTimeout(rainBuffer, 500);
  }

  get enabled(): boolean {
    return this.on;
  }

  toggle(): void {
    this.on = !this.on;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.on ? VOLUME : 0, this.ctx.currentTime, 0.02);
    if (this.on) this.play('ribbit');
  }

  get musicEnabled(): boolean {
    return this.musicOn;
  }

  toggleMusic(): void {
    this.musicOn = !this.musicOn;
    this.wantsMusic = this.musicOn;
    if (this.musicOn) this.play('musicBox', { step: 1, volume: 1.6 });
    else this.fadeMusic();
  }

  /**
   * Switches our music off when the player's own starts, and back when it stops. In between, the button has the last word.
   * Coming back to the game always starts afresh, whatever the button last said.
   */
  makeWay(othersPlaying: boolean, afresh: boolean): void {
    if (othersPlaying === this.othersPlaying && !afresh) return;
    this.othersPlaying = othersPlaying;
    this.musicOn = this.wantsMusic && !othersPlaying;
    if (!this.musicOn) this.fadeMusic();
  }

  /** Call every frame of a flight. */
  playMusic(world: World, plane: Plane, at = this.ctx?.currentTime ?? 0): void {
    if (!this.music || !this.on || !this.musicOn) return;
    const { lazy, fierce, tone, gain } = this.music;
    const dark = roomAt(world, plane.x)?.dark ?? false;
    // Makes way for anyone playing their own, and sounds far off in the dark.
    gain.gain.setTargetAtTime(MUSIC * (1 - 0.85 * bandNear(world, plane)), at, 0.25);
    tone.frequency.setTargetAtTime(dark ? 750 : 12000, at, 0.3);
    // They never overlap, as it's always silent for a moment between flights.
    (world.flatOut ? fierce : lazy).play(at);
  }

  private fadeMusic(at = this.ctx?.currentTime ?? 0): void {
    this.music?.gain.gain.setTargetAtTime(0, at, 0.12);
  }

  /** Stops everything at once, for a pause or when the app is in the background. */
  sleep(asleep: boolean): void {
    if (asleep === this.asleep) return;
    this.asleep = asleep;
    this.asleepAt = performance.now();
    if (!(this.ctx instanceof AudioContext)) return;
    if (asleep) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  /** Certain to be making no sound at all, and to have stopped a while ago. */
  get silent(): boolean {
    return !this.ctx || (this.asleep && performance.now() - this.asleepAt > 700);
  }

  /** Call for any press, as sound can't start before one. */
  wake(): void {
    if (!this.ctx) this.connect(new AudioContext({ latencyHint: 'interactive' }));
    if (this.ctx instanceof AudioContext && this.ctx.state !== 'running' && !this.asleep) void this.ctx.resume();
  }

  /** Also lets a recording be made without any speakers. */
  connect(ctx: BaseAudioContext): void {
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.on ? VOLUME : 0;
    // Evens out pile-ups, so a busy room never distorts.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.16;
    // The shaper only takes numbers up to 1, so everything is made smaller first.
    const boost = ctx.createGain();
    boost.gain.value = LOUDNESS / SHAPED;
    const shaper = ctx.createWaveShaper();
    shaper.curve = roundedPeaks();
    this.master.connect(limiter).connect(boost).connect(shaper).connect(ctx.destination);
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 12000;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    tone.connect(gain).connect(this.master);
    this.music = { lazy: new Music(ctx, tone, 'lazy'), fierce: new Music(ctx, tone, 'fierce'), tone, gain };
  }

  /** dx is how far it is ahead of the plane, for things around the house. */
  play(name: SoundName, { step = 0, volume = 1, dx = 0, pitch = 1, delay = 0, at = this.ctx?.currentTime ?? 0 } = {}): void {
    if (!this.ctx || !this.master || !this.on) return;
    this.ends = this.ends.filter((end) => end > at);
    if (volume < 0.02 || this.ends.length >= MOST_VOICES) return;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = panOf(dx);
    gain.connect(pan).connect(this.master);
    const voice = new Voice(this.ctx, gain, at + delay, pitch);
    SOUNDS[name](voice, step);
    this.ends.push(voice.end);
    // Unplugs it afterwards, or silent wiring would build up.
    if (this.ctx instanceof AudioContext) window.setTimeout(() => pan.disconnect(), (voice.end - at + 0.3) * 1000);
  }

  /** Call every frame with whatever is around the plane. */
  update(world: World, plane: Plane, flying: boolean, clock = world.time, at = this.ctx?.currentTime ?? 0, view?: View): void {
    // Keeps listening while muted, so nothing goes off late when it's turned back on.
    const cues = this.listener.hear(world, plane, clock, view);
    // After a crash, the house goes quiet.
    if (flying) this.flewAt = clock;
    const loud = Math.max(0, 1 - (clock - this.flewAt) / QUIETEN);
    if (!this.ctx) return;
    // Lets hums stop, rather than playing on where nobody can hear.
    if (!this.on) return this.hum({}, null, at);
    for (const { name, x, volume, step } of cues) {
      const dx = x - plane.x;
      this.play(name, { step, dx, volume: volume * loudness(dx) * HOUSE * loud, at });
    }
    this.hum(humsAround(world, plane, flying), plane, at, loud);
    if (!flying) this.fadeMusic(at);
  }

  /** Fades out anything steady, e.g. on the title screen. */
  hush(): void {
    if (this.ctx) this.hum({}, null, this.ctx.currentTime);
    this.fadeMusic();
  }

  private hum(wanted: Hums, plane: Plane | null, at: number, loud = 1): void {
    for (const name of Object.keys(HUMS) as HumName[]) {
      const want = wanted[name];
      let playing = this.hums.get(name);
      // Even silence takes work to play.
      if (playing && !want && at - playing.at > FADED) {
        playing.stop();
        this.hums.delete(name);
        continue;
      }
      if (!playing) {
        if (!want) continue;
        playing = this.startHum(HUMS[name], at);
        this.hums.set(name, playing);
      }
      if (want) playing.at = at;
      const { volume, filter: [, frequency], rises = 0 }: Hum = HUMS[name];
      if (want && rises) playing.filter.frequency.setTargetAtTime(frequency * (1 + rises * want.volume), at, 0.15);
      playing.gain.gain.setTargetAtTime(want ? want.volume * volume * loud : 0, at, 0.09);
      if (want && plane) playing.pan.pan.setTargetAtTime(panOf(want.x - plane.x), at, 0.09);
    }
  }

  private startHum({ tone, filter: [type, frequency, q], tremble }: Hum, at: number): Playing {
    const ctx = this.ctx!;
    let source: OscillatorNode | AudioBufferSourceNode;
    if (Array.isArray(tone)) {
      source = ctx.createOscillator();
      [source.type, source.frequency.value] = tone;
    } else {
      source = ctx.createBufferSource();
      source.buffer = tone === 'wind' ? windBuffer() : tone === 'rain' ? rainBuffer() : noiseBuffer(ctx);
      source.loop = true;
    }
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const shake = ctx.createGain();
    const sources = [source];
    if (tremble) {
      const lfo = ctx.createOscillator();
      sources.push(lfo);
      const depth = ctx.createGain();
      lfo.frequency.value = tremble;
      depth.gain.value = 0.3;
      shake.gain.value = 0.7;
      lfo.connect(depth).connect(shake.gain);
      lfo.start(at);
    }
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const pan = ctx.createStereoPanner();
    source.connect(filter).connect(shake).connect(gain).connect(pan).connect(this.master!);
    source.start(at);
    const stop = () => {
      for (const s of sources) s.stop();
      pan.disconnect();
    };
    return { gain, pan, filter, stop, at };
  }
}

/** The loudest that goes into the shaper. */
const SHAPED = 4;

/** Leaves quiet sound exactly as it is, and eases loud sound towards a ceiling. */
function roundedPeaks(): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(4097);
  const room = LOUDEST - ROUNDED;
  for (let i = 0; i < curve.length; i++) {
    const x = ((i / (curve.length - 1)) * 2 - 1) * SHAPED;
    const over = Math.abs(x) - ROUNDED;
    curve[i] = over <= 0 ? x : Math.sign(x) * (ROUNDED + room * Math.tanh(over / room));
  }
  return curve;
}

const panOf = (dx: number) => clamp(dx / 900, -0.7, 0.7);
