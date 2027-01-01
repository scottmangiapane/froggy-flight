import { type Plane, rattlePlane } from '../../flight/plane.ts';
import { clamp, clamp01, mix } from '../../maths.ts';
import { airTime } from '../fall.ts';
import { FLOOR, rush } from '../space.ts';
import { along, beat, type Curve, disc, type Gadget, headroom, person, type Rules, type Shape, type Spot, spray } from './gadget.ts';

/** How everything that moves in the garden between houses behaves. */

/** Two barks, then a breath. */
const BARKS = { every: 2.4, at: [0.25, 0.6], seconds: 0.26 };

export const barksSoFar = (g: Gadget): number =>
  g.t < 0 ? 0 : BARKS.at.reduce((n, at) => n + Math.floor((g.t - at) / BARKS.every + 1), 0);

/** How loud the dog's bark is, 0 to 1. */
export function barkPower(g: Gadget): number {
  if (g.t < 0) return 0;
  const t = g.t % BARKS.every;
  return BARKS.at.reduce((most, at) => Math.max(most, t > at && t < at + BARKS.seconds ? Math.sin(((t - at) / BARKS.seconds) * Math.PI) : 0), 0);
}

/** Its mouth, when facing the way it's aiming. */
const barkFrom = (g: Gadget, aim: number) => ({ x: g.x + (Math.cos(aim) > 0 ? 62 : -62), y: FLOOR - g.size - 66 });

/** A bark is a wave that spreads from its mouth, aimed at where the plane is going. Climb or dive to get out of its way. */
export const BARK = { reach: 390, speed: 430, spread: 0.24 };

/** The barks in the air, with how far each has got. */
export function barkWaves(g: Gadget): { x: number; y: number; aim: number; r: number }[] {
  const { aim } = g;
  if (g.t < 0 || aim === undefined) return [];
  return BARKS.at.flatMap((at) => {
    const age = (g.t - at) % BARKS.every;
    const r = 24 + age * BARK.speed;
    return age >= 0 && r < BARK.reach ? [{ ...barkFrom(g, aim), aim, r }] : [];
  });
}

/** Aims each pair of barks, and rattles a plane that one reaches. */
function stepBarks(g: Gadget, plane: Plane, dt: number): void {
  const age = g.t - BARKS.at[0]!;
  if (age >= 0 && age % BARKS.every < dt) {
    // Where the plane will be when it arrives. Both go the same way, so moving at the first avoids the second.
    const from = barkFrom(g, plane.x > g.x + 20 ? 0 : Math.PI);
    let x = plane.x;
    for (let n = 0; n < 4; n++) x = plane.x + (Math.hypot(x - from.x, plane.y - from.y) / BARK.speed) * plane.speed * Math.cos(plane.angle);
    g.aim = Math.atan2(plane.y - from.y, x - from.x);
  }
  for (const w of barkWaves(g)) {
    const [dx, dy] = [plane.x - w.x, plane.y - w.y];
    const off = Math.atan2(dy, dx) - w.aim;
    if (Math.abs(Math.hypot(dx, dy) - w.r) < 20 && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < BARK.spread) rattlePlane(plane);
  }
}

const THROW = 0.12;

/** The middle of an umbrella's canopy: held up, flung into the wind, then upside down on the grass. */
export function umbrellaPose(g: Gadget, time: number): { x: number; y: number; angle: number; held: boolean } {
  const [x, y] = [g.x + 34, g.y - 164];
  if (g.t < THROW) return { x, y, angle: -0.05 + Math.sin(time * 2.4 + g.phase * 6) * 0.04, held: true };
  const t = (g.t - THROW) / 1.15;
  const u = Math.min(1, t);
  const rocking = t > 1 ? Math.sin((t - 1) * 7) * 0.22 * Math.exp(-(t - 1) * 0.5) + Math.sin(time * 3) * 0.05 : 0;
  return { x: x + u * 310, y: mix(y, FLOOR - 42, u) - u * (1 - u) * 880, angle: -0.05 + u * (Math.PI - 0.19) + rocking, held: false };
}

/** How high the molehill in the mower's way is. */
export const MOLEHILL = 26;

/** How long before the middle of the molehill the mower takes off. */
const TAKEOFF = 0.3;

/** A lawnmower with a mind of its own. lean is which way it's going, -1 to 1. It leaps off a molehill in the middle of its lawn, higher the bigger that is. */
export function mowerPose(g: Gadget, time: number): { x: number; lean: number; lift: number; tilt: number } {
  const b = beat(g, time);
  const a = b * Math.PI * 2;
  const lean = clamp(-Math.sin(a) * 3, -1, 1);
  const rise = (g.size - 50) * 4;
  // It crosses the molehill a quarter and three quarters of the way round.
  const u = (((b + 0.25 + TAKEOFF / g.period) % 0.5) * g.period) / airTime(rise);
  const up = u < 1;
  return { x: g.x + Math.cos(a) * g.size, lean, lift: up ? rise * u * (1 - u) : 0, tilt: up ? -0.3 * lean * Math.sin(u * Math.PI * 2) : 0 };
}

/** Whether the frogs on the pond have seen who's coming. */
export const waving = (g: Gadget) => g.t >= 0 && g.t < 3.5;

/** Half the length of a washing line, and half the width of a sheet. */
export const LINE = 170;

export const SHEET = 58;

/** One of the two sheets on a line: how far its hem hangs down, and blows across. */
export function billow(g: Gadget, time: number, i: number): { x: number; shift: number; drop: number } {
  const gust = Math.max(0, Math.sin((beat(g, time) - i * 0.12) * Math.PI * 2));
  const a = 0.12 + 1.05 * gust;
  return { x: g.x + (i ? 72 : -84), shift: Math.sin(a) * g.size * 0.6, drop: Math.cos(a) * g.size };
}

/** Rocks where it stands, then the wind carries it off. The lid's angle is 0 when shut. */
export function binPose(g: Gadget, time: number): { x: number; lid: number; lean: number } {
  const flap = Math.abs(Math.sin(time * 5 + g.phase * 6));
  if (g.t < 0.5) return { x: g.x, lid: 0.12 + flap * 0.25, lean: Math.sin(time * 9) * 0.03 };
  const slowing = Math.exp(-(g.t - 0.5) * 0.6);
  // The wind takes a moment to throw the lid right open.
  const caught = clamp01((g.t - 0.5) / 0.35);
  return {
    x: g.x + 400 * (1 - slowing),
    lid: 0.12 + flap * mix(0.25, 0.2 + 0.9 * slowing, caught),
    lean: mix(Math.sin(time * 9) * 0.03, 0.1 * slowing + Math.sin(time * 13) * 0.05 * slowing, caught),
  };
}

const OWL_WAKE = 0.65;

export function owlPose(g: Gadget): { x: number; y: number; flying: boolean; stirring: number } {
  const t = g.t - OWL_WAKE;
  if (t <= 0) return { x: g.x, y: g.y, flying: false, stirring: g.t < 0 ? 0 : g.t / OWL_WAKE };
  // One long swoop, and away over the rooftops.
  const y = t < 1.5 ? g.y + g.size * Math.sin((t / 1.5) * Math.PI) : g.y - (t - 1.5) * 260;
  return { x: g.x - 290 * t, y, flying: true, stirring: 1 };
}

/** A loose hose, from the grass to its nozzle. */
export function hoseCurve(g: Gadget, time: number): Curve {
  const t = time + g.phase * 9;
  const x = g.x + Math.sin(t * 2.1) * 88;
  // Rears up, then flops nearly flat.
  const y = FLOOR - g.size * (0.52 + 0.48 * Math.sin(t * 3.3));
  const whip = Math.sin(t * 2.1 - 0.9) * 100;
  return [[g.x + 40, FLOOR - 8], [g.x - 40 - whip * 0.5, FLOOR - 14], [g.x + whip * 0.75, FLOOR - (FLOOR - y) * 0.62], [x, y]];
}

export const TUBE_WAIST = 44;

interface TubeMan {
  curve: Curve;
  shoulder: [number, number];
  arms: { elbow: [number, number]; hand: [number, number] }[];
}

/** An inflatable man, forever collapsing and springing back up. */
export function tubeMan(g: Gadget, time: number): TubeMan {
  const t = time + g.phase * 9;
  const h = g.size * (0.82 + 0.18 * Math.sin(t * 2.7));
  const base = FLOOR - TUBE_WAIST;
  const [belly, head] = [Math.sin(t * 3.1 + 1.3) * 46, Math.sin(t * 3.1) * 62];
  const curve: Curve = [[g.x, base], [g.x, base - h * 0.35], [g.x + belly, base - h * 0.6], [g.x + head, base - h]];
  const at = (i: 0 | 1) => curve[0][i] * 0.027 + curve[1][i] * 0.189 + curve[2][i] * 0.441 + curve[3][i] * 0.343;
  const shoulder: [number, number] = [at(0), at(1)];
  const arms = [-1, 1].map((side) => {
    const a = Math.sin(t * 4.3 + side) * 0.95;
    const b = a + Math.sin(t * 6.1 + side * 2) * 0.7;
    const elbow: [number, number] = [shoulder[0] + side * Math.cos(a) * 64, shoulder[1] - Math.sin(a) * 64];
    return { elbow, hand: [elbow[0] + side * Math.cos(b) * 46, elbow[1] - Math.sin(b) * 46] as [number, number] };
  });
  return { curve, shoulder, arms };
}

/** A pet's flap swings when the plane pushes through. Before that, the puppy has a look. */
export function flapPose(g: Gadget, time: number): { angle: number; peek: number; pup: number } {
  const peek = g.t > 0 && g.t < 1 ? Math.min(1, Math.sin(g.t * Math.PI) * 1.6) : 0;
  // It fades into the dark behind the door, taking a little longer than the door does to shut.
  const pup = g.t > 0 ? Math.min(clamp01(g.t / 0.2), clamp01((1.2 - g.t) / 0.45)) : 0;
  if (g.poppedAt < 0) return { angle: -0.42 * peek, peek, pup };
  const u = time - g.poppedAt;
  return { angle: 1.5 * Math.min(1, u / 0.07) * Math.exp(-u * 1.5) * Math.cos(Math.max(0, u - 0.07) * 6), peek: 0, pup };
}

/** A kite that's got away. It swoops up and down on the wind, with its tail streaming out behind. */
export function kitePose(g: Gadget, time: number): { x: number; y: number; tilt: number; tail: Spot[] } {
  const a = beat(g, time) * Math.PI * 2;
  const [x, y] = [g.x + Math.sin(a * 2) * 34, g.y + Math.sin(a) * g.size];
  const tail = [0, 1, 2, 3, 4, 5].map((i): Spot => [x + 12 + i * 21, y + 42 + Math.sin(time * 7 - i * 0.9) * (2 + i * 2.2) - Math.cos(a) * i * 5]);
  return { x, y, tilt: Math.cos(a) * 0.3, tail };
}

/** Geese on their way south, whatever's coming the other way: how far behind the leader each is, and how far above. All of them fit below the top of the screen. */
const FLOCK = [[0, 0], [118, 17], [236, 34]] as const;

export const geesePoses = (g: Gadget, time: number): { x: number; y: number; flap: number }[] =>
  FLOCK.map(([behind, up], i) => ({
    x: g.x + 640 - Math.max(0, g.t) * 250 + behind, y: g.y - up + Math.sin(time * 5 + i * 1.7) * 5, flap: Math.sin(time * 11 + i * 1.3),
  }));

/** What's outside. */
export const GARDEN_RULES = {
  dog: {
    notices: 620,
    scary: true,
    shapes(g) {
      const top = FLOOR - g.size;
      return [
        [g.x - 34, top + 32, g.x - 34, FLOOR - 32, 32], [g.x + 34, top + 32, g.x + 34, FLOOR - 32, 32],
        [g.x - 22, top - 36, g.x + 34, top - 36, 22], disc(g.x - 40, top - 66, 22),
      ];
    },
    step: stepBarks,
  },
  umbrella: {
    notices: 620,
    scary: true,
    shapes(g, time) {
      const { x, y, angle } = umbrellaPose(g, time);
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      return [...person(g.x, g.y), [x - cos * 58, y - sin * 58, x + cos * 58, y + sin * 58, 14], disc(x + sin * 18, y - cos * 18, 20)];
    },
  },
  mower: {
    scary: true,
    shapes(g, time) {
      const { x, lean, lift, tilt } = mowerPose(g, time);
      const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
      /** A point on the mower, from the ground beneath it. */
      const at = (dx: number, dy: number): [number, number] => [x + dx * c - dy * s, FLOOR - lift + dx * s + dy * c];
      return [
        [...at(-34, -28), ...at(34, -28), 17], [...at(0, -48), ...at(0, -48), 20], [...at(-lean * 20, -32), ...at(-lean * 84, -102), 6],
        [g.x - 22, FLOOR - 6, g.x + 22, FLOOR - 6, MOLEHILL - 8],
      ];
    },
    middle(g, time) {
      const { x, lean } = mowerPose(g, time);
      // Its handle sticks out behind.
      return x - lean * 42;
    },
    wind(g, time, x, y, wind) {
      const mower = mowerPose(g, time);
      if (Math.abs(x - mower.x) < 72) wind.up += 450 * rush(FLOOR - 50 - mower.lift, y) * headroom(y);
    },
  },
  pond: {
    notices: 420,
    shapes: () => [],
  },
  pinwheel: {
    shapes: (g) => [[g.x, FLOOR, g.x, FLOOR - g.size, 4], disc(g.x, FLOOR - g.size, 28)],
  },
  line: {
    scary: true,
    shapes: (g, time) => [
      [g.x - LINE, g.y, g.x + LINE, g.y, 3],
      ...[0, 1].flatMap((i) => {
        const { x, shift, drop } = billow(g, time, i);
        return [-40, -13, 13, 40].map((dx): Shape => [x + dx, g.y + 14, x + dx + shift * 0.9, g.y + Math.max(16, drop - 14), 15]);
      }),
    ],
  },
  bin: {
    notices: 720,
    scary: true,
    shapes(g, time) {
      const { x, lid } = binPose(g, time);
      return [
        [x - 9, FLOOR - 92, x - 6, FLOOR - 28, 25], [x + 11, FLOOR - 92, x + 8, FLOOR - 28, 25],
        [x + 34, FLOOR - 118, x + 34 - Math.cos(lid) * 74, FLOOR - 118 - Math.sin(lid) * 74, 6],
      ];
    },
    middle: (g, time) => binPose(g, time).x,
  },
  owl: {
    notices: 620,
    scary: true,
    shapes(g) {
      const { x, y } = owlPose(g);
      return [[x, y - 24, x, y + 6, 26]];
    },
  },
  hose: {
    scary: true,
    shapes: (g, time) => [...along(hoseCurve(g, time), 0, 1, 9), [g.x + 120, FLOOR - 66, g.x + 120, FLOOR, 11]],
    wind(g, time, x, y, wind) {
      const [, , c, d] = hoseCurve(g, time);
      spray(wind, [x - d[0], y - d[1]], Math.atan2(d[0] - c[0], c[1] - d[1]), 14, 130);
    },
  },
  tubeman: {
    scary: true,
    shapes(g, time) {
      const { curve, shoulder, arms } = tubeMan(g, time);
      return [
        ...along(curve, 0, 1, 25), [g.x - 24, FLOOR - 24, g.x + 24, FLOOR - 24, 18],
        ...arms.flatMap(({ elbow, hand }): Shape[] => [[...shoulder, ...elbow, 9], [...elbow, ...hand, 9]]),
      ];
    },
  },
  kite: {
    scary: true,
    shapes(g, time) {
      const { x, y, tail } = kitePose(g, time);
      return [[x, y - 32, x, y + 34, 12], [x - 20, y - 6, x + 20, y - 6, 13], ...tail.slice(1).map((to, i): Shape => [...tail[i]!, ...to, 5])];
    },
  },
  geese: {
    notices: 560,
    scary: true,
    shapes: (g, time) => geesePoses(g, time).flatMap(({ x, y }): Shape[] => [[x - 14, y, x + 22, y, 14], [x - 24, y - 6, x - 48, y - 14, 7]]),
  },
} satisfies Partial<Rules>;
