import type { Sound } from '../audio/sound.ts';
import type { SoundName } from '../audio/synth.ts';
import { onFullScreenButton, onModeSwitch, onPauseButton, onPrivacyButton, onSoundButton } from '../draw/interface.ts';
import { render, shelfEnd } from '../draw/render.ts';
import { type Choice, RESTART_DELAY, viewOf } from '../draw/scene.ts';
import { drawPleaseTurn } from '../draw/title.ts';
import { hitsAt } from '../flight/hits.ts';
import { LANDED, LAUNCH_SECONDS } from '../flight/intro.ts';
import { HOP_OUT, HOP_REACH } from '../flight/recovery.ts';
import { type Catch, createRun, FLIGHT_Y, type Run, score, stepRun } from '../flight/run.ts';
import { extendWorld } from '../level/level.ts';
import { type Past, remember } from '../level/past.ts';
import { FALL } from '../world/fall.ts';
import type { BedKind } from '../world/furniture.ts';
import { FLOOR, type Theme } from '../world/space.ts';
import { stepWorld, trimWorld } from '../world/world.ts';
import type { Display } from './display.ts';
import type { Input } from './input.ts';
import { platform } from './platform.ts';
import type { Counter } from './tally.ts';

/** Launching, pausing, crashing, restarting and saving the best score. */

/** Physics runs in steps no longer than this, so it feels the same at any refresh rate. */
const MAX_PHYSICS_STEP = 1 / 120;

const WIPE_SECONDS = 0.3;
const TRAIL_SECONDS = 0.7;

/** The trail's pieces are at least this long, so fast screens don't have to draw twice as many. */
const TRAIL_PIECE = 0.0155;

/** While paused, it's only drawn again this often, in case the browser lost it. In milliseconds. */
const REDRAW_EVERY = 1000;

/** Its height is noted this often, for as long as anything it passed is on screen. */
const HEIGHT_EVERY = 30;

const HEIGHTS_KEPT = 50;

/** Anyone who has never scored this is still learning. */
const BEGINNER = 100;

/** How far their plane flies level by itself. */
const COAST = 800;

/** Scoring this once, the usual way, unlocks Unfrogiving. */
const UNLOCKS = 2000;

/** A best score has to be this good for beating it to be a treat. */
const WORTH_CHEERING = 30;

/** The usual way to fly, or Unfrogiving. Each keeps its own scores. */
export type Mode = 'usual' | 'unfrogiving';

/** What each way of flying has saved, and the names it's saved under. */
export interface Scores {
  best: number;
  readonly counter: Counter;
  readonly saves: { readonly best: string; readonly tally: string };
}

export class Game {
  run: Run;
  private opening: Theme;
  /** Waiting is the frog in its terrarium; launching is its leap into the plane. */
  private state: 'waiting' | 'launching' | 'flying' | 'crashed' = 'waiting';
  private paused = false;
  private launchTime = 0;
  private time = 0;
  private crashTime = 0;
  private crash = { x: 0, y: 0, vx: 0, vy: 0, angle: 0, rest: 0, side: 1 };
  private trail: { x: number; y: number; t: number }[] = [];
  private heights: { x: number; y: number }[] = [];
  private wipe = 0;
  private popups: (Catch & { t: number })[] = [];
  /** The button picked out with the arrow keys, or null for the usual: fly. */
  private chosen: Choice = null;
  /** Where and when the best score was beaten. */
  private passed: { x: number; at: number } | null = null;
  /** Seconds in the air, not counting pauses. */
  private flown = 0;
  /** Whether the button's been used since taking off. */
  private steered = false;
  private mode: Mode = 'usual';
  /** Whether the last flight is what unlocked Unfrogiving. */
  private unlocked = false;

  constructor(
    private readonly display: Display,
    private readonly input: Input,
    private readonly sound: Sound,
    private readonly records: Readonly<{ [M in Mode]: Scores }>,
    /** What earlier flights met, either way of flying. */
    private past: Past,
  ) {
    this.run = newRun(this.beginner, false, this.past);
    this.opening = openingOf(this.run);
    // Nobody can turn or fold a phone and fly at the same time.
    display.onTurn = () => this.pause();
    input.canWait = () => this.paused || this.state === 'waiting' || this.state === 'crashed';
    input.onTap = (x, y) => {
      if (this.showsSound && onSoundButton(display, x, y)) {
        this.nextSound();
        return true;
      }
      if (this.showsSound && platform.fullScreen && onFullScreenButton(display, x, y)) {
        platform.fullScreen.toggle();
        return true;
      }
      if (this.state === 'waiting' && onPrivacyButton(display, x, y)) {
        openPrivacy();
        return true;
      }
      const side = this.showsMode ? onModeSwitch(display, this.state === 'waiting' ? shelfEnd(display, { intro: 0, run: this.run }) : null, x, y) : null;
      if (side === 'near') return true;
      if (side === this.other) {
        this.switchMode();
        return true;
      }
      // Pressing the side that's lit flies again, like anywhere else.
      if (!this.canPause || !onPauseButton(display, x, y)) return false;
      this.pause();
      return true;
    };
    // Without a pointer, e.g. on a TV: left and right choose a button, and pressing uses it.
    input.onSideKey = (side) => {
      if (!this.showsSound) return false;
      const choices = CHOICES.filter((c) => (c !== 'fullScreen' || platform.fullScreen) && (c !== 'mode' || this.showsMode)
        && (c !== 'privacy' || this.state === 'waiting'));
      const at = choices.indexOf(this.chosen) + side;
      this.chosen = choices[(at + choices.length) % choices.length]!;
      return true;
    };
    input.onDownKey = () => {
      this.chosen = null;
    };
    input.onPressKey = () => {
      if (!this.showsSound || !this.chosen) return false;
      if (this.chosen === 'privacy') openPrivacy('#chosen');
      else if (this.chosen === 'mode') this.switchMode();
      else if (this.chosen === 'fullScreen') platform.fullScreen?.toggle();
      else this.nextSound();
      return true;
    };
    input.onPad = () => sound.wake();
    input.onSoundKey = () => this.toggleSound();
    input.onMusicKey = () => this.toggleMusic();
    input.onFullScreenKey = () => platform.fullScreen?.toggle();
    input.onPauseKey = () => {
      this.chosen = null;
      if (this.paused) this.paused = false;
      else this.pause();
    };
  }

  private get record(): Scores {
    return this.records[this.mode];
  }

  private get best(): number {
    return this.record.best;
  }

  private get other(): Mode {
    return this.mode === 'usual' ? 'unfrogiving' : 'usual';
  }

  private get beginner(): boolean {
    return this.records.usual.best < BEGINNER;
  }

  /** The button to fly the other way is there between flights, once it's been earned. */
  private get showsMode(): boolean {
    return this.showsSound && !this.paused && this.records.usual.best >= UNLOCKS;
  }

  /** Flies the other way, at once. */
  private switchMode(): void {
    this.mode = this.other;
    this.chosen = null;
    if (this.state !== 'waiting') return this.restart();
    // The same room, but with different things in it.
    this.run = createRun(this.run.seed, false, this.mode === 'unfrogiving', this.past);
    this.wipe = 1;
    this.launch();
  }

  /** The frog's leap into the plane. */
  private launch(): void {
    this.state = 'launching';
    this.chosen = null;
    this.launchTime = 0;
    this.sound.play('lid');
    this.sound.play('ribbit');
    this.sound.play('leap', { volume: 0.7 });
  }

  /** The buttons in the corner are only there when nothing's happening. */
  private get showsSound(): boolean {
    return this.paused || this.state === 'waiting' || (this.state === 'crashed' && this.crashTime > RESTART_DELAY);
  }

  /** What the button does: everything, then only sounds, then nothing. */
  private nextSound(): void {
    if (this.sound.enabled && this.sound.musicEnabled) return this.toggleMusic();
    this.toggleSound();
    if (this.sound.enabled && !this.sound.musicEnabled) this.toggleMusic();
  }

  toggleSound(): void {
    // Lets it be heard, even while paused.
    this.sound.sleep(false);
    if (this.paused) this.sound.hush();
    this.sound.toggle();
    void platform.save('sound', this.sound.enabled ? 'on' : 'off');
  }

  toggleMusic(): void {
    // Nobody could tell.
    if (!this.sound.enabled) return;
    this.sound.sleep(false);
    if (this.paused) this.sound.hush();
    this.sound.toggleMusic();
    void platform.save('music', this.sound.musicEnabled ? 'on' : 'off');
  }

  private get canPause(): boolean {
    return !this.paused && (this.state === 'flying' || this.state === 'launching');
  }

  /** Freezes everything until the next press, e.g. after switching apps. */
  pause(): void {
    this.input.release();
    if (!this.canPause) return;
    this.chosen = null;
    this.paused = true;
    this.sound.sleep(true);
  }

  /** The back button pauses a flight. Otherwise it's left to close the app. */
  back(): boolean {
    if (!this.canPause) return false;
    this.pause();
    return true;
  }

  /** Whether the screen has to stay on, as a flight can go a while between touches. */
  get busy(): boolean {
    return !this.display.upright && this.canPause;
  }

  /** dt is the time since the last frame, in seconds. */
  update(dt: number): void {
    this.input.poll();
    // Nothing works until the phone's turned.
    if (this.display.upright) {
      this.input.release();
      this.sound.sleep(true);
      return;
    }
    if (this.paused) {
      if (!this.input.consumePress()) return;
      this.paused = false;
    }
    this.sound.sleep(false);
    this.time += dt;
    this.wipe = Math.max(0, this.wipe - dt / WIPE_SECONDS);
    this.popups = this.popups.filter((p) => this.time - p.t < 0.9);
    const pressed = this.input.consumePress();

    if (this.state === 'waiting' && pressed) this.launch();
    else if (this.state === 'launching') {
      const landed = this.launchTime >= LANDED;
      this.launchTime += dt;
      if (!landed && this.launchTime >= LANDED) {
        platform.haptic();
        this.sound.play('paper');
      }
      if (this.launchTime >= LAUNCH_SECONDS) this.state = 'flying';
    } else if (this.state === 'crashed') {
      this.crashTime += dt;
      this.fall(dt);
      stepWorld(this.run.world, this.run.plane, dt);
      this.sound.update(this.run.world, this.run.plane, false, this.time, undefined, viewOf(this.display, this.run.plane.x));
      if (pressed && this.crashTime > RESTART_DELAY) this.restart();
    }
    if (this.state === 'flying') this.fly(dt);
    if (this.state === 'launching' || this.state === 'flying') this.sound.playMusic(this.run.world, this.run.plane);
  }

  render(): void {
    if (this.display.upright) {
      drawPleaseTurn(this.display, performance.now() / 1000);
      return;
    }
    this.input.showPointer(this.canPause);
    if (this.alreadyDrawn()) return;
    render(this.display, {
      run: this.run,
      time: this.time,
      trail: this.trail,
      heights: this.heights,
      popups: this.popups,
      score: score(this.run),
      best: this.best,
      intro: this.state === 'waiting' ? 0 : this.state === 'launching' ? this.launchTime : null,
      paused: this.paused,
      sound: this.sound.enabled,
      music: this.sound.musicEnabled,
      fullScreen: platform.fullScreen?.on ?? null,
      chosen: this.chosen,
      buttons: this.showsSound,
      mode: {
        flatOut: this.mode === 'unfrogiving',
        bests: this.showsMode ? { usual: this.records.usual.best, unfrogiving: this.records.unfrogiving.best } : null,
        unlocked: this.unlocked,
      },
      crashTime: this.state === 'crashed' ? this.crashTime : null,
      crashPose: this.crash,
      wipe: this.wipe,
      cheer: this.passed && { x: this.passed.x, since: this.time - this.passed.at },
      beginner: this.beginner,
    });
  }

  /** What the last frame showed, if it was paused, and when that was. */
  private still = { shows: '', at: 0 };
  /** Nothing moves while it's paused, so drawing it all again would only use up the battery. */
  private alreadyDrawn(): boolean {
    const shows = this.paused ? [this.sound.enabled, this.sound.musicEnabled, platform.fullScreen?.on, this.chosen].join() : '';
    const now = performance.now();
    if (shows && shows === this.still.shows && !this.display.cleared && now - this.still.at < REDRAW_EVERY) return true;
    this.still = { shows, at: now };
    this.display.cleared = false;
    return false;
  }

  private fly(dt: number): void {
    const { run, sound } = this;
    const { lastCatch, lastScare, bounces, landings, flips, pops } = run;
    const from = run.plane.x;
    this.flown += dt;
    const steps = Math.ceil(dt / MAX_PHYSICS_STEP);
    for (let i = 0; i < steps && !run.crashed; i++) stepRun(run, this.input.down, dt / steps);
    this.steered ||= this.input.down;
    // Gives beginners a moment to see what to do, rather than diving straight into the floor.
    if (this.beginner && !this.steered && run.plane.x < COAST) Object.assign(run.plane, { y: FLIGHT_Y, angle: 0, lift: 0 });

    const { plane, world } = run;
    const [older, newest] = this.trail.slice(-2);
    if (older && newest && newest.t - older.t < TRAIL_PIECE) this.trail.pop();
    this.trail.push({ x: plane.x, y: plane.y, t: this.time });
    this.trail = this.trail.filter((p) => this.time - p.t < TRAIL_SECONDS);
    if (plane.x - (this.heights.at(-1)?.x ?? -Infinity) > HEIGHT_EVERY) this.heights = [...this.heights.slice(-HEIGHTS_KEPT), { x: plane.x, y: plane.y }];
    this.record.counter.passed(world, from, plane.x);
    if (!this.passed && this.best > WORTH_CHEERING && score(run) > this.best) {
      this.passed = { x: plane.x, at: this.time };
      sound.play('fanfare', { volume: 0.7 });
      sound.play('ribbit');
      platform.haptic();
    }
    extendWorld(world, plane.x + 4000);
    trimWorld(world, plane.x - 1500);
    if (run.lastScare && run.lastScare !== lastScare) {
      this.popups.push({ ...run.lastScare, t: this.time });
    }
    if (run.lastCatch && run.lastCatch !== lastCatch) {
      this.popups.push({ ...run.lastCatch, t: this.time });
      platform.haptic();
      const step = Math.min(run.streak, 9) - 1;
      sound.play('gulp', { step });
      if (run.lastCatch.kind === 'dragonfly' || run.lastCatch.kind === 'butterfly') sound.play('treat', { step });
    }
    if (run.bounces > bounces) {
      const bed = world.beds.find((b) => b.hitAt === world.time) ?? world.beds.reduce((a, b) => (b.hitAt > a.hitAt ? b : a));
      for (const name of BOUNCES[bed.kind]) sound.play(name);
    }
    if (run.landings > landings) for (const name of ['plop', 'treat'] as const) sound.play(name);
    if (run.flips > flips) sound.play('click');
    if (run.pops === pops && run.bounces === bounces && run.landings === landings && run.lastScare !== lastScare) sound.play('nearMiss');
    if (run.bounces > bounces || run.landings > landings || run.flips > flips || run.pops > pops) platform.haptic();
    sound.update(world, plane, true, this.time, undefined, viewOf(this.display, this.run.plane.x));
    if (run.crashed) this.end();
  }

  private end(): void {
    const { plane } = this.run;
    this.state = 'crashed';
    this.crashTime = 0;
    // Being caught means being crumpled and tossed away.
    const [vx, vy] = this.run.caught ? [-190, -480] : [-70, -160];
    this.crash = { x: plane.x, y: plane.y, vx, vy, angle: -plane.angle, rest: 0, side: 1 };
    platform.haptic('heavy');
    this.sound.play('crumple');
    const final = score(this.run);
    const { record } = this;
    this.past = remember(this.past, this.run.world, this.run.plane.x);
    void platform.save('past', JSON.stringify(this.past));
    void platform.save(record.saves.tally, record.counter.ended(this.run, this.flown));
    this.unlocked = this.mode === 'usual' && record.best < UNLOCKS && final >= UNLOCKS;
    if (final > this.best) {
      this.sound.play('fanfare', { delay: 0.55 });
      record.best = final;
      void platform.save(record.saves.best, String(final));
    } else {
      this.sound.play('sadRibbit', { delay: 0.5 });
    }
  }

  /** The crumpled plane drops to the floor. */
  private fall(dt: number): void {
    const c = this.crash;
    const ground = FLOOR - 14;
    if (c.y >= ground && c.vy >= 0) {
      c.y = ground;
      // Flops flat.
      c.angle -= c.angle * Math.min(1, dt * 16);
      const before = c.rest;
      c.rest += dt;
      if (before < HOP_OUT && c.rest >= HOP_OUT) {
        // Hops out forwards, unless that's straight into something.
        const blocked = (side: number) => [0.5, 1].some((u) => hitsAt(this.run.world, c.x + side * HOP_REACH * u, ground - 12, 14));
        c.side = blocked(1) && !blocked(-1) ? -1 : 1;
        this.sound.play('ribbit', { volume: 0.8 });
        this.sound.play('leap', { volume: 0.5 });
      }
      return;
    }
    c.vy += FALL * dt;
    c.x += c.vx * dt;
    c.y = Math.min(ground, c.y + c.vy * dt);
    // Tips forward, nose first.
    c.angle += (0.55 - c.angle) * Math.min(1, dt * 4);
  }

  private restart(): void {
    this.chosen = null;
    this.run = newRun(this.beginner, this.mode === 'unfrogiving', this.past, this.opening);
    this.unlocked = false;
    this.passed = null;
    this.flown = 0;
    this.steered = false;
    this.opening = openingOf(this.run);
    this.trail = [];
    this.heights = [];
    this.popups = [];
    this.wipe = 1;
    this.sound.play('swoosh');
    this.state = 'flying';
  }
}

/** In the order they're reached by going right from flying. */
const CHOICES: readonly Choice[] = [null, 'mode', 'fullScreen', 'sound', 'privacy'];

/** It comes with the game, so it opens without a connection. Coming back loads the game again, so it's only offered before the first flight. */
const openPrivacy = (hash: '' | '#chosen' = ''): void => window.location.assign(`privacy.html${hash}`);

/** What each soft thing sounds like. */
const BOUNCES: Record<BedKind, SoundName[]> = {
  bed: ['puff', 'boing'],
  sofa: ['puff'],
  armchair: ['puff'],
  beanbag: ['puff'],
  foam: ['puff', 'boing'],
  chair: ['boing', 'creak'],
  ball: ['boing'],
  toadstool: ['boing'],
  drum: ['drum'],
  tub: ['splash', 'quack'],
  lilypad: ['boing', 'plop'],
  trampoline: ['boing', 'splash'],
  mattress: ['boing', 'puff'],
};

/** A random course that opens in a different kind of room from the last one. */
function newRun(gentle: boolean, flatOut: boolean, past: Past, lastOpening?: Theme): Run {
  for (;;) {
    const run = createRun(Math.floor(Math.random() * 2 ** 32), gentle, flatOut, past);
    if (openingOf(run) !== lastOpening) return run;
  }
}

/** Only valid at the start of a run: rooms left behind are forgotten. */
const openingOf = (run: Run): Theme => run.world.rooms[0]!.theme;
