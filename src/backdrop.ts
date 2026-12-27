import { CEILING, FLOOR, type Room, type Theme, type World } from './world.ts';

/** Which background shapes each kind of room has, and where they fit on its walls. */

const KINDS: Record<Theme, readonly number[]> = {
    outside: [],
    living: [0, 1, 4, 3], bedroom: [6, 1, 0, 3], workshop: [5, 3, 7], kitchen: [11, 8, 0, 12, 3],
    gym: [9, 3, 10],
    bathroom: [13, 14, 1],
    office: [15, 3, 0, 5],
    library: [16, 17, 16, 0],
    playroom: [18, 19, 20, 0],
    music: [21, 22, 23, 1],
    laundry: [24, 25, 13],
    greenhouse: [26, 27, 28],
    attic: [29, 30, 31, 29, 32],
  };

/** Background shapes that stand on the floor. */
const ON_FLOOR = [4, 16, 17, 20, 27, 30, 32];
const FIREPLACE = 17;

/** Whatever hangs on the wall was drawn for a taller one, so it's moved down by this. */
const DROP = 66;

type Area = readonly [left: number, top: number, right: number, bottom: number];

/** The space each shape takes up, by kind. */
const AREAS: readonly Area[] = [
  [0, 150, 190, 380], [0, 170, 220, 310], [0, 340, 200, 672], [18, 168, 142, 292], [0, 340, 200, 672], [0, 204, 260, 314],
  [5, 140, 205, 340], [11, 181, 219, 363], [0, 150, 270, 296], [0, 188, 260, 322], [0, 130, 300, 460], [0, 199, 280, 324],
  [0, 180, 230, 316], [0, 206, 240, 356], [4, 144, 196, 336], [0, 150, 290, 340], [0, 196, 410, 672], [60, 168, 340, 672],
  [-2, 155, 282, 314], [26, 126, 174, 351], [12, 136, 185, 672], [10, 96, 234, 368], [0, 120, 278, 318], [-3, 152, 315, 293],
  [0, 174, 260, 284], [0, 130, 270, 296], [-6, 58, 247, 256], [-15, 252, 254, 677], [0, 170, 285, 314], [18, 128, 202, 312],
  [6, 248, 455, 672], [20, 110, 170, 300], [-27, 267, 436, 674],
];

/** Everything else that's fixed to a wall, or hangs right in front of one, between two places. */
export function fixtures(w: World, from: number, to: number): Area[] {
  const areas: Area[] = [];
  const add = (left: number, top: number, right: number, bottom: number) => {
    if (right > from && left < to) areas.push([left, top, right, bottom]);
  };
  for (const s of w.storms) add(s.x, CEILING, s.x + s.w, FLOOR);
  for (const m of w.mirrors) add(m.x - 10, m.y - 10, m.x + m.w + 10, m.y + m.h + 10);
  for (const s of w.showers) add(s.x - 12, CEILING, s.x + s.w + 12, FLOOR);
  for (const a of w.performers) if (a.kind === 'painter') add(a.x - 50, 160, a.x + 238, 275);
  for (const p of w.plants) if (p.kind === 'hanging') add(p.x - 62 * p.size, CEILING, p.x + 62 * p.size, CEILING + 325 * p.size);
  for (const s of w.solids) {
    if (s.kind === 'shelf' || s.kind === 'trinket' || s.kind === 'cabinet' || s.kind === 'tv' || s.kind === 'hood') {
      add(s.x, s.y, s.x + s.w, s.y + s.h);
    }
  }
  return areas;
}

const GAP = 12;
const overlap = (a: Area, b: Area) =>
  a[0] < b[2] + GAP && a[2] > b[0] - GAP && a[1] < b[3] + GAP && a[3] > b[1] - GAP;

export interface Placed {
  kind: number;
  /** Where to draw it: across, and how far down to move it. */
  x: number;
  drop: number;
  area: Area;
}

/**
 * The background shapes on part of a room's wall. Each has a stretch of wall to
 * itself, and moves along it, or gives way to another, to keep clear of fixtures.
 */
export function backdrop(w: World, room: Room, from: number, to: number): Placed[] {
  const attic = room.theme === 'attic';
  // An attic's shapes go between its rafters.
  const [stretch, margin] = attic ? [520, 24] : [430, 5];
  const kinds = KINDS[room.theme];
  const placed: Placed[] = [];
  const start = Math.max(from, room.x0);
  const end = Math.min(to, room.x1);
  for (let i = Math.floor(start / stretch); i * stretch < end; i++) {
    const left = Math.max(i * stretch + margin, room.x0 + 34);
    const right = Math.min((i + 1) * stretch - margin, room.x1 - 34);
    const fixed = fixtures(w, left, right);
    const fires = w.plants.filter((p) => p.kind !== 'hanging' && p.x > left - 60 && p.x < right + 60)
      .map((p): Area => [p.x - 55 * p.size, FLOOR - 230, p.x + 55 * p.size, FLOOR]);
    const spot = (kind: number): Placed | null => {
      const [x0, y0, x1, y1] = AREAS[kind]!;
      const drop = ON_FLOOR.includes(kind) ? 0 : DROP;
      const slack = right - left - (x1 - x0);
      // From the middle of its stretch outwards.
      for (let step = 0; step * 12 <= slack / 2; step++) {
        for (const side of step === 0 ? [1] : [1, -1]) {
          const x = left + slack / 2 + side * step * 12 - x0;
          const area: Area = [x + x0, y0 + drop, x + x1, y1 + drop];
          const inWay = kind === FIREPLACE ? [...fixed, ...fires] : fixed;
          if (!inWay.some((f) => overlap(area, f))) return { kind, x, drop, area };
        }
      }
      return null;
    };
    for (let k = 0; k < kinds.length; k++) {
      const found = spot(kinds[(((i + k) % kinds.length) + kinds.length) % kinds.length]!);
      if (!found) continue;
      placed.push(found);
      break;
    }
  }
  return placed;
}
