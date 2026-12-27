import type { Display } from './display.ts';
import type { Input } from './input.ts';
import { platform } from './platform.ts';
import { render } from './render.ts';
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
  private state: 'waiting' | 'flying' | 'crashed' = 'waiting';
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
  ) {}

  /** Holds the plane still until the next press, e.g. after switching apps. */
  pause(): void {
    this.input.release();
    if (this.state === 'flying') this.state = 'waiting';
  }

  /** dt is the time since the last frame, in seconds. */
  update(dt: number): void {
    this.time += dt;
    this.wipe = Math.max(0, this.wipe - dt / WIPE_SECONDS);
    this.popups = this.popups.filter((p) => this.time - p.t < 0.9);
    const pressed = this.input.consumePress();

    if (this.state === 'waiting' && pressed) {
      this.state = 'flying';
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
      waiting: this.state === 'waiting',
      crashTime: this.state === 'crashed' ? this.crashTime : null,
      crashPose: this.crash,
      wipe: this.wipe,
    });
  }

  private fly(dt: number): void {
    const { run } = this;
    const { lastCatch, lastScare, bounces, flips } = run;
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
    if (run.bounces > bounces || run.flips > flips) platform.haptic();
    if (run.crashed) this.end();
  }

  private end(): void {
    const { plane } = this.run;
    this.state = 'crashed';
    this.crashTime = 0;
    // Being caught means being crumpled and tossed away.
    const [vx, vy] = this.run.caught ? [-190, -480] : [-70, -160];
    this.crash = { x: plane.x, y: plane.y, vx, vy, angle: -plane.angle };
    platform.haptic();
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
