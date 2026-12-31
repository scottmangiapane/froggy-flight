import { hitBy } from '../flight/hits.ts';
import { type Run, score } from '../flight/run.ts';
import type { World } from '../world/world.ts';

/**
 * Counts what's met and what ends each flight, to find what's unfair or too easy.
 * It's only ever kept on the device.
 */
interface Tally {
  flights: number;
  /** For each kind of thing, how many were passed, and how many ended the flight. */
  things: Record<string, [met: number, hit: number]>;
  /** The latest flights: what ended each and where, how many seconds it lasted and what it scored. Early ones lack those two. */
  last: [what: string, x: number, y: number, seconds?: number, score?: number][];
}

const KEPT = 500;

/** The same kind of thing this close together counts as one. */
const APART = 260;

const LISTS = [
  'solids', 'beds', 'vacuums', 'cats', 'birds', 'swings', 'toasters', 'stoves', 'people', 'performers', 'dishwashers', 'dominoes', 'gadgets',
] as const satisfies readonly (keyof World)[];

interface Thing {
  x: number;
  w?: number;
  kind?: string;
  look?: number;
  grabs?: boolean;
}

function nameOf(list: (typeof LISTS)[number], o: Thing): string {
  if (list === 'people') return o.grabs ? 'grabber' : 'bystander';
  if (o.kind === 'wall') return o.look === 1 ? 'front door' : 'doorway';
  return o.kind && list !== 'toasters' ? o.kind : list;
}

function* things(world: World): Generator<[list: (typeof LISTS)[number], thing: Thing]> {
  for (const list of LISTS) for (const o of world[list] as Thing[]) yield [list, o];
}

/** What a crashed plane is touching. */
function culprit(run: Run): string {
  const nothing = Object.fromEntries(LISTS.map((list) => [list, []]));
  if (hitBy(run.plane, { ...run.world, ...nothing })) return 'floor';
  for (const [list, o] of things(run.world)) {
    if (Math.abs(o.x + (o.w ?? 0) / 2 - run.plane.x) > 600 + (o.w ?? 0) / 2) continue;
    if (hitBy(run.plane, { ...run.world, ...nothing, [list]: [o] })) return nameOf(list, o);
  }
  return 'unknown';
}

export class Counter {
  private readonly tally: Tally;
  private metAt = new Map<string, number>();

  constructor(saved: string | null) {
    let tally: Tally = { flights: 0, things: {}, last: [] };
    try {
      if (saved) tally = { ...tally, ...(JSON.parse(saved) as Partial<Tally>) };
    } catch {
      // Starts again.
    }
    this.tally = tally;
  }

  /** Everything the plane went past on its way from one x to another. */
  passed(world: World, from: number, to: number): void {
    for (const [list, o] of things(world)) {
      const middle = o.x + (o.w ?? 0) / 2;
      if (middle > from && middle <= to) this.meet(nameOf(list, o), middle);
    }
  }

  /** Counts the end of a flight, and returns everything so far, to save. */
  ended(run: Run, seconds: number): string {
    const what = culprit(run);
    const { x, y } = run.plane;
    this.meet(what, x);
    this.tally.things[what]![1]++;
    this.tally.flights++;
    const flight: Tally['last'][number] = [what, Math.round(x), Math.round(y), Math.round(seconds * 10) / 10, score(run)];
    this.tally.last = [...this.tally.last, flight].slice(-KEPT);
    this.metAt.clear();
    return JSON.stringify(this.tally);
  }

  private meet(name: string, x: number): void {
    const before = this.metAt.get(name);
    this.metAt.set(name, x);
    if (before !== undefined && Math.abs(x - before) < APART) return;
    (this.tally.things[name] ??= [0, 0])[0]++;
  }
}
