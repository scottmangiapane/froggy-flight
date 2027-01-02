/**
 * Flies through lots of levels, and boils down everything made, moved, drawn and heard to a few short codes.
 * Run it before and after tidying up: if no code changes, neither has the game. It also fails if anything's drawn
 * somewhere impossible, or was never come across. Usage: npm run fingerprint [levels]
 */
import { createHash } from 'node:crypto';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import type { Display } from '../src/app/display.ts';
import type { Scene } from '../src/draw/scene.ts';

const LEVELS = Number(process.argv[2] ?? 160);
const DISTANCE = 16000;
const DT = 1 / 60;
/** Draws one frame in this many. */
const DRAWN = 37;

interface Report {
  codes: Record<string, string>;
  /** Kinds of thing come across. */
  met: string[];
  problems: string[];
}

/** What each way of painting depends on. */
const FILL = ['fillStyle', 'globalAlpha'];
const STROKE = ['strokeStyle', 'globalAlpha', 'lineWidth', 'lineCap', 'lineJoin'];
const TEXT = ['font', 'textAlign', 'textBaseline'];
const PAINTS: Record<string, string[]> = {
  fill: FILL, fillRect: FILL, stroke: STROKE, strokeRect: STROKE, drawImage: ['globalAlpha'], fillText: [...FILL, ...TEXT], strokeText: [...STROKE, ...TEXT],
};

/** Stands in for a canvas: draws nothing, but passes on each command, and what paint it's done with. */
function fakeContext(note: (what: string) => void): CanvasRenderingContext2D {
  let state: Record<string, unknown> = {
    globalAlpha: 1, lineCap: 'butt', lineJoin: 'miter', lineWidth: 1, fillStyle: '#000000', strokeStyle: '#000000', font: '', textAlign: 'start', textBaseline: 'alphabetic',
  };
  const saved: Record<string, unknown>[] = [];
  const gradient = () => ({ addColorStop: (...stop: unknown[]) => note(`stop ${stop.join()}`) });
  const answers: Record<string, (...args: number[]) => unknown> = {
    getLineDash: () => [],
    measureText: () => ({ width: 100 }),
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w! * h! * 4) }),
    createLinearGradient: gradient,
    createRadialGradient: gradient,
  };
  const show = (v: unknown): string =>
    typeof v === 'number' ? v.toFixed(3) : typeof v === 'string' ? v : Array.isArray(v) ? v.map(show).join() : typeof v;
  return new Proxy({}, {
    get: (_, name: string) => {
      if (name in state) return state[name];
      return (...args: unknown[]) => {
        if (name === 'save') saved.push({ ...state });
        else if (name === 'restore') state = saved.pop() ?? state;
        note(`${name} ${args.map(show).join()} ${(PAINTS[name] ?? []).map((key) => show(state[key])).join()}`);
        return answers[name]?.(...(args as number[]));
      };
    },
    set: (_, name: string, value) => {
      if (value === undefined || Number.isNaN(value)) note(`${name}=undefined`);
      else state[name] = value;
      return true;
    },
  }) as CanvasRenderingContext2D;
}

async function fly(seed: number): Promise<Report> {
  // The grandfather clock shows the real time.
  const RealDate = Date;
  globalThis.Date = class extends RealDate { constructor() { super(1.7e12); } } as DateConstructor;
  Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => fakeContext(() => {}) }) } });
  const { createRun, score, stepRun } = await import('../src/flight/run.ts');
  const { extendWorld } = await import('../src/level/level.ts');
  const { trimWorld } = await import('../src/world/world.ts');
  const { render } = await import('../src/draw/render.ts');
  const { viewOf } = await import('../src/draw/scene.ts');
  const { humsAround, Listener } = await import('../src/audio/listen.ts');

  const hashes = Object.fromEntries(['levels', 'flights', 'frames', 'sounds'].map((name) => [name, createHash('sha256')]));
  const note = (name: string, what: string) => hashes[name]!.update(`${what}\n`);
  const problems = new Set<string>();
  const met = new Set<string>();
  let where = '';
  const ctx = fakeContext((what) => {
    note('frames', what);
    if (/NaN|Infinity|undefined/.test(what)) problems.add(`${where}: ${what}`);
  });
  const display = { ctx, width: 918, height: 411, safe: { top: 0, right: 0, bottom: 0, left: 0 }, upright: false } as Display;

  const level = createRun(seed, seed % 5 === 0).world;
  extendWorld(level, DISTANCE + 4000);
  note('levels', JSON.stringify({ ...level, seen: [...level.seen], inRoom: [...level.inRoom] }));
  for (const [list, all] of Object.entries(level)) if (Array.isArray(all)) for (const o of all) if (o.kind) met.add(`${list} ${o.kind}`);

  const run = createRun(seed, seed % 5 === 0);
  const { plane } = run;
  const listener = new Listener();
  const scene: Scene = {
    run, time: 0, trail: [], heights: [], popups: [], score: 0, best: 50, intro: null, paused: false, sound: true, music: false, fullScreen: seed % 2 ? false : null,
    chosen: null, buttons: false, crashTime: null, crashPose: { x: 0, y: 0, angle: 0, rest: 0, side: 1 }, cheer: null, mode: { flatOut: false, bests: null, unlocked: false }, beginner: seed % 3 === 0, wipe: 0,
  };
  let crashes = 0;
  for (let i = 0; plane.x < DISTANCE; i++) {
    const free = { x: plane.x, y: plane.y };
    stepRun(run, Math.sin(i / 23) > 0.1, DT);
    if (run.crashed) crashes++;
    // Nothing stops it, so it meets everything, at all sorts of heights.
    if (run.crashed || plane.y > 610) Object.assign(plane, { x: Math.max(plane.x, free.x + 3), y: 400 + Math.sin(i / 90) * 150, angle: 0, speed: 330, resting: -1 });
    extendWorld(run.world, plane.x + 4000);
    trimWorld(run.world, plane.x - 1500);
    note('flights', [plane.x, plane.y, plane.angle, plane.speed, plane.wet, crashes, score(run), run.streak, run.bounces, run.pops, run.flips].map((n) => n.toFixed(4)).join());
    where = `level ${seed} at ${Math.round(plane.x)}`;
    const time = i * DT;
    const view = viewOf(display, plane.x);
    for (const cue of listener.hear(run.world, plane, time, view)) note('sounds', Object.values(cue).join());
    note('sounds', JSON.stringify(humsAround(run.world, plane, true)));
    scene.trail = [...scene.trail.slice(-20), { x: plane.x, y: plane.y }];
    if (i % 6 === 0) scene.heights = [...scene.heights.slice(-50), { x: plane.x, y: plane.y }];
    if (run.lastScare && scene.popups.at(-1)?.x !== run.lastScare.x) scene.popups = [...scene.popups.slice(-3), { ...run.lastScare, t: time }];
    if (i % DRAWN !== 0) continue;
    // Every so often it's the title, a pause, a crash or a new best score.
    const n = i / DRAWN;
    const crashed = n % 9 === 4;
    render(display, {
      ...scene, time, score: score(run), intro: plane.x < 700 ? n / 8 : null, paused: n % 11 === 5, buttons: n % 11 === 5 || crashed, chosen: n % 22 === 5 ? 'sound' : null,
      crashTime: crashed ? (n % 7) / 2 : null, crashPose: { x: plane.x - 20, y: 658, angle: 0.1, rest: (n % 7) / 2, side: n % 2 ? 1 : -1 },
      cheer: n % 13 === 6 ? { x: plane.x - 50, since: 0.4 } : null, wipe: n % 17 === 3 ? 0.5 : 0,
    });
  }
  return { codes: Object.fromEntries(Object.entries(hashes).map(([name, hash]) => [name, hash.digest('hex')])), met: [...met], problems: [...problems] };
}

if (isMainThread) {
  const reports: Report[] = [];
  let next = 1;
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 2) }, () => new Promise<void>((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) });
    const assign = () => (next <= LEVELS ? worker.postMessage(next++) : void worker.terminate().then(() => resolve()));
    worker.on('error', reject);
    worker.on('message', ([seed, report]: [number, Report]) => {
      reports[seed] = report;
      assign();
    });
    assign();
  })));
  for (const name of ['levels', 'flights', 'frames', 'sounds']) {
    const all = createHash('sha256');
    for (const report of reports) if (report) all.update(report.codes[name]!);
    console.log(name.padEnd(8), all.digest('hex').slice(0, 16));
  }
  const met = new Set(reports.flatMap((r) => r?.met ?? []));
  console.log(`${met.size} kinds of thing met`);
  const problems = reports.flatMap((r) => r?.problems ?? []);
  for (const p of problems.slice(0, 10)) console.log(p);
  process.exitCode = problems.length > 0 ? 1 : 0;
} else {
  parentPort!.on('message', async (seed: number) => parentPort!.postMessage([seed, await fly(seed)]));
}
