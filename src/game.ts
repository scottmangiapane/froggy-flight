import type { Display } from './display.ts';
import type { Input } from './input.ts';
import { LANDED, LAUNCH_SECONDS } from './intro.ts';
import { platform } from './platform.ts';
import { onPauseButton, render } from './render.ts';
import { type Catch, createRun, score, stepRun, type Run } from './run.ts';
import { extendWorld, FLOOR, stepWorld, type Theme, trimWorld } from './world.ts';

/** Physics runs in steps no longer than this, so it feels the same at any refresh rate. */
const MAX_PHYSICS_STEP = 1 / 120;
/** Ignores presses just after a crash, so a panicked tap doesn't skip it. */
const RESTART_DELAY = 0.35;
const WIPE_SECONDS = 0.3;
const TRAIL_SECONDS = 0.7;

export class Game {
  run: Run = newRun();
  private opening = openingOf(this.run);
  /** Waiting is the frog in its terrarium; launching is its leap into the plane. */
  private state: 'waiting' | 'launching' | 'flying' | 'crashed' = 'waiting';
  private paused = false;
  private launchTime = 0;
  private time = 0;
  private crashTime = 0;
  private crash = { x: 0, y: 0, vx: 0, vy: 0, angle: 0 };
  private trail: { x: number; y: number; t: number }[] = [];
  private wipe = 0;
  private popups: (Catch & { t: number })[] = [];

  constructor(
    private readonly display: Display,
    private readonly input: Input,
    private best: number,
  ) {
    input.onTap = (x, y) => {
      if (!this.canPause || !onPauseButton(display, x, y)) return false;
      this.pause();
      return true;
    };
    input.onPauseKey = () => {
      if (this.paused) this.paused = false;
      else this.pause();
    };
  }

  private get canPause(): boolean {
    return !this.paused && (this.state === 'flying' || this.state === 'launching');
  }

  /** Freezes everything until the next press, e.g. after switching apps. */
  pause(): void {
    this.input.release();
    if (this.canPause) this.paused = true;
  }

  /** The back button pauses a flight. Otherwise it's left to close the app. */
  back(): boolean {
    if (!this.canPause) return false;
    this.pause();
    return true;
  }

  /** dt is the time since the last frame, in seconds. */
  update(dt: number): void {
    if (this.paused) {
      if (!this.input.consumePress()) return;
      this.paused = false;
    }
    this.time += dt;
    this.wipe = Math.max(0, this.wipe - dt / WIPE_SECONDS);
    this.popups = this.popups.filter((p) => this.time - p.t < 0.9);
    const pressed = this.input.consumePress();

    if (this.state === 'waiting' && pressed) {
      this.state = 'launching';
      this.launchTime = 0;
    } else if (this.state === 'launching') {
      const landed = this.launchTime >= LANDED;
      this.launchTime += dt;
      if (!landed && this.launchTime >= LANDED) platform.haptic();
      if (this.launchTime >= LAUNCH_SECONDS) this.state = 'flying';
    } else if (this.state === 'crashed') {
      this.crashTime += dt;
      this.fall(dt);
      stepWorld(this.run.world, this.run.plane, dt);
      if (pressed && this.crashTime > RESTART_DELAY) this.restart();
    }
    if (this.state === 'flying') this.fly(dt);
  }

  render(): void {
    render(this.display, {
      run: this.run,
      time: this.time,
      trail: this.trail,
      popups: this.popups,
      score: score(this.run),
      best: this.best,
      intro: this.state === 'waiting' ? 0 : this.state === 'launching' ? this.launchTime : null,
      paused: this.paused,
      crashTime: this.state === 'crashed' ? this.crashTime : null,
      crashPose: this.crash,
      wipe: this.wipe,
    });
  }

  private fly(dt: number): void {
    const { run } = this;
    const { lastCatch, lastScare, bounces, flips, pops } = run;
    const steps = Math.ceil(dt / MAX_PHYSICS_STEP);
    for (let i = 0; i < steps && !run.crashed; i++) stepRun(run, this.input.down, dt / steps);

    const { plane, world } = run;
    this.trail.push({ x: plane.x, y: plane.y, t: this.time });
    this.trail = this.trail.filter((p) => this.time - p.t < TRAIL_SECONDS);
    extendWorld(world, plane.x + 4000);
    trimWorld(world, plane.x - 1500);
    if (run.lastScare && run.lastScare !== lastScare) {
      this.popups.push({ ...run.lastScare, t: this.time });
    }
    if (run.lastCatch && run.lastCatch !== lastCatch) {
      this.popups.push({ ...run.lastCatch, t: this.time });
      platform.haptic();
    }
    if (run.bounces > bounces || run.flips > flips || run.pops > pops) platform.haptic();
    if (run.crashed) this.end();
  }

  private end(): void {
    const { plane } = this.run;
    this.state = 'crashed';
    this.crashTime = 0;
    // Being caught means being crumpled and tossed away.
    const [vx, vy] = this.run.caught ? [-190, -480] : [-70, -160];
    this.crash = { x: plane.x, y: plane.y, vx, vy, angle: -plane.angle };
    platform.haptic('heavy');
    const final = score(this.run);
    if (final > this.best) {
      this.best = final;
      void platform.save('best', String(final));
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
      return;
    }
    c.vy += 1100 * dt;
    c.x += c.vx * dt;
    c.y = Math.min(ground, c.y + c.vy * dt);
    // Tips forward, nose first.
    c.angle += (0.55 - c.angle) * Math.min(1, dt * 4);
  }

  private restart(): void {
    this.run = newRun(this.opening);
    this.opening = openingOf(this.run);
    this.trail = [];
    this.popups = [];
    this.wipe = 1;
    this.state = 'flying';
  }
}

/** A random course that opens in a different kind of room from the last one. */
function newRun(lastOpening?: Theme): Run {
  for (;;) {
    const run = createRun(Math.floor(Math.random() * 2 ** 32));
    if (openingOf(run) !== lastOpening) return run;
  }
}

/** Only valid at the start of a run: rooms left behind are forgotten. */
const openingOf = (run: Run): Theme => run.world.rooms[0]!.theme;
