import { airTime, FALL } from './fall.ts';
import { clamp01, mix } from './maths.ts';
import { type Plane, rattlePlane } from './plane.ts';
import { duckPose, parrotPose, SPOUT, stepParrot, type SurpriseKind, surpriseShapes } from './surprises.ts';
import { CEILING, CHILD, FLOOR, jet, rush, type Wind } from './world.ts';

/**
 * Everything that has its own little routine: toys, instruments, plants, ghosts.
 * Each is a pure function of time, plus (for some) when it noticed the plane.
 * This says how they move and what they hit; draw-gadgets.ts draws them.
 */
export type GadgetKind =
  // Playroom
  | 'train' | 'jackbox' | 'balloon' | 'mobile' | 'block'
  // Music room
  | 'tuba' | 'trombone' | 'metronome' | 'disco'
  // Laundry
  | 'washing' | 'washer' | 'bubble'
  // Greenhouse
  | 'flytrap' | 'sprinkler' | 'beehive' | 'gnome'
  // Attic
  | 'ghost' | 'bat' | 'spider' | 'knight'
  // Outside
  | 'dog' | 'umbrella' | 'mower' | 'pond' | 'pinwheel' | 'line' | 'bin' | 'owl' | 'hose' | 'tubeman'
  // Hanging from ceilings
  | 'chandelier' | 'lanterns' | 'flowers' | 'pinata' | 'canoe' | 'exitsign' | 'rings'
  // Coming down from them
  | 'screen' | 'ladder' | 'paperplanes' | 'yoyo' | 'airer'
  // Up in the garden's sky
  | 'kite' | 'geese'
  // Doorways
  | 'catflap'
  // Elsewhere
  | 'fish' | 'chef' | 'drone' | 'skipper' | 'sheep'
  // Things that throw things
  | 'hoops' | 'cannon' | 'pool'
  // Garage
  | 'car' | 'motorbike' | 'tyre' | 'engine' | 'bicycle' | 'rollerdoor' | 'bikes' | 'pingpong' | 'repair' | 'workbench' | 'sawyer'
  // Somewhere to hide
  | 'cattree'
  // Birds, and things that pop up
  | SurpriseKind;

export interface Gadget {
  kind: GadgetKind;
  x: number;
  /** Depends on the kind: what it stands on, hangs from, or floats around. */
  y: number;
  /** Depends on the kind: a length, height or reach. */
  size: number;
  period: number;
  phase: number;
  /** Picks a person, letter, garment or colour. */
  look: number;
  /** Seconds since it noticed the plane, or -1. */
  t: number;
  /** World time it last got a fright, or -9. */
  startledAt: number;
  /** World time it was popped, or -9. */
  poppedAt: number;
  /** Which way a dog is barking, or a cat is swiping. */
  aim?: number;
  /** Which side of its tree a cat is swiping at: -1 before it, 1 after. */
  side?: -1 | 1;
  /** How fast a miscued pool ball goes along, and up. */
  shot?: { speed: number; lift: number };
}

/** Only these wait for the plane, from this far away. */
const NOTICES: Partial<Record<GadgetKind, number>> = {
  rollerdoor: 980, canoe: 740, motorbike: 740, pool: 790, jackbox: 400, bat: 520, knight: 330, dog: 620, umbrella: 620, bin: 720, owl: 620, pond: 420, catflap: 820, drone: 420, screen: 700, ladder: 660, geese: 560,
  parrot: 780, tinbird: 620, pigeons: 300,
};

/** Harmless: they pop and give the plane a nudge. */
export const pops = (g: Gadget) => g.kind === 'balloon' || g.kind === 'bubble';
export const POP_POINTS = 5;
export const POP_LIFT = 95;

/** Passing close to one of these is worth something. */
const SCARY: readonly GadgetKind[] = [
  'train', 'jackbox', 'mobile', 'tuba', 'trombone', 'metronome', 'flytrap', 'beehive', 'ghost', 'bat', 'spider', 'knight',
  'fish', 'chef', 'drone', 'skipper', 'sheep', 'dog', 'umbrella',
  'line', 'hose', 'tubeman', 'owl', 'hoops', 'cannon', 'pool', 'cattree', 'mower', 'bin',
  'motorbike', 'tyre', 'engine', 'rollerdoor', 'pingpong', 'canoe', 'sawyer', 'screen', 'ladder', 'kite', 'geese', 'paperplanes',
  'yoyo', 'airer',
  'parrot', 'hummingbird', 'tinbird', 'pigeons', 'popupbook', 'duck', 'jukebox', 'toolbox',
];
export const isScary = (g: Gadget) => SCARY.includes(g.kind);

/** A thick line. When both ends are the same, it's a circle. */
export type Shape = [x0: number, y0: number, x1: number, y1: number, r: number];

/** A curve's two ends, with its control points between them. */
export type Curve = [[number, number], [number, number], [number, number], [number, number]];

/** Part of a curve as short thick lines. */
function along([a, b, c, d]: Curve, from: number, to: number, r: number): Shape[] {
  const at = (t: number, i: 0 | 1) =>
    a[i] * (1 - t) ** 3 + 3 * b[i] * (1 - t) ** 2 * t + 3 * c[i] * (1 - t) * t * t + d[i] * t ** 3;
  return Array.from({ length: 6 }, (_, k): Shape => {
    const [t, u] = [from + ((to - from) * k) / 6, from + ((to - from) * (k + 1)) / 6];
    return [at(t, 0), at(t, 1), at(u, 0), at(u, 1), r];
  });
}

const ease = (u: number) => u * u * (3 - 2 * u);
/** 0 to 1 through its routine. */
export const beat = (g: Gadget, time: number) => (((time / g.period + g.phase) % 1) + 1) % 1;

export const TRAIN = { half: 250, length: 176, height: 48 };

/** The front of the train, which comes out of the right-hand tunnel and leaves by the left. */
export const trainX = (g: Gadget, time: number) =>
  g.x + TRAIN.half - beat(g, time) * (TRAIN.half * 2 + TRAIN.length + 120);

const JACK_WIND = 0.55;
/** Out of its box from 0 to 1, with a wobble. */
export function jackPose(g: Gadget): { x: number; y: number; out: number; winding: number } {
  const t = g.t - JACK_WIND;
  const top = FLOOR - 78;
  if (t <= 0) return { x: g.x, y: top, out: 0, winding: g.t < 0 ? 0 : g.t / JACK_WIND };
  const out = 1 - Math.exp(-t * 14) * Math.cos(t * 17);
  return { x: g.x + Math.sin(t * 7) * 34 * Math.exp(-t * 0.8), y: top - out * g.size, out: Math.min(1, out), winding: 0 };
}

/** How the ornaments on a cot mobile are spaced as it turns. Depth is -1 at the back to 1 at the front. */
export function mobilePoses(g: Gadget, time: number): { x: number; y: number; depth: number }[] {
  return [0, 1, 2, 3].map((i) => {
    const a = beat(g, time) * Math.PI * 2 + (i * Math.PI) / 2;
    return { x: g.x + Math.sin(a) * 125, y: g.y + (i % 2) * 48, depth: Math.cos(a) };
  });
}

/** How far out a slow ceiling fan's blades reach, and how far down each paper plane hangs from one. */
export const FAN_PLANES = { reach: 100, drops: [54, 92, 72] };
/** Paper planes going round under a fan. Turn is which way each faces: 1 to the right, -1 to the left, 0 straight at you or away. */
export function fanPlanes(g: Gadget, time: number): { x: number; y: number; turn: number; depth: number }[] {
  return FAN_PLANES.drops.map((drop, i) => {
    const a = beat(g, time) * Math.PI * 2 + (i * Math.PI * 2) / 3;
    return { x: g.x + Math.sin(a) * FAN_PLANES.reach, y: g.y + drop + Math.sin(time * 1.7 + i * 2) * 4, turn: Math.cos(a), depth: Math.cos(a) };
  });
}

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
  const lean = Math.max(-1, Math.min(1, -Math.sin(a) * 3));
  const rise = (g.size - 50) * 4;
  // It crosses the molehill a quarter and three quarters of the way round.
  const u = (((b + 0.25 + TAKEOFF / g.period) % 0.5) * g.period) / airTime(rise);
  const up = u < 1;
  return { x: g.x + Math.cos(a) * g.size, lean, lift: up ? rise * u * (1 - u) : 0, tilt: up ? -0.3 * lean * Math.sin(u * Math.PI * 2) : 0 };
}

/** Where its middle is now, for things that travel along the ground. */
export function middleOf(g: Gadget, time: number): number {
  if (g.kind === 'bin') return binPose(g, time).x;
  if (g.kind === 'parrot') return parrotPose(g).x;
  if (g.kind !== 'mower') return g.x;
  // Its handle sticks out behind.
  const { x, lean } = mowerPose(g, time);
  return x - lean * 42;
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

/** A bunch of paper lanterns: how far along, how far up from the lowest, and how big. */
export const LANTERNS = [{ dx: -76, up: 52, r: 33 }, { dx: 0, up: 0, r: 40 }, { dx: 74, up: 34, r: 30 }] as const;

export const pinataAngle = (g: Gadget, time: number) => Math.sin(beat(g, time) * Math.PI * 2) * 0.3;

/** Gymnastic rings: how far either side of the middle, and how big. */
export const RING = { apart: 52, r: 33 };
export const ringAngle = (g: Gadget, time: number) => Math.sin(beat(g, time) * Math.PI * 2) * 0.09;

/** A pet's flap swings when the plane pushes through. Before that, the puppy has a look. */
export function flapPose(g: Gadget, time: number): { angle: number; peek: number; pup: number } {
  const peek = g.t > 0 && g.t < 1 ? Math.min(1, Math.sin(g.t * Math.PI) * 1.6) : 0;
  // It fades into the dark behind the door, taking a little longer than the door does to shut.
  const pup = g.t > 0 ? Math.min(clamp01(g.t / 0.2), clamp01((1.2 - g.t) / 0.45)) : 0;
  if (g.poppedAt < 0) return { angle: -0.42 * peek, peek, pup };
  const u = time - g.poppedAt;
  return { angle: 1.5 * Math.min(1, u / 0.07) * Math.exp(-u * 1.5) * Math.cos(Math.max(0, u - 0.07) * 6), peek: 0, pup };
}

export const PUFF = 0.42;
/** How hard the tuba is blowing, 0 to 1. */
export const tubaPower = (g: Gadget, time: number) => {
  const b = beat(g, time);
  return b < PUFF ? Math.min(1, Math.sin((b / PUFF) * Math.PI) * 1.7) : 0;
};
/** Just above a tuba's bell. */
export const tubaBell = (g: Gadget) => ({ x: g.x - 62, y: g.y - 150 });

/** The far end of a trombone's slide. */
export const slideEnd = (g: Gadget, time: number) => g.x - 125 - 125 * ease(0.5 - 0.5 * Math.cos(beat(g, time) * Math.PI * 2));

export const metronomeAngle = (g: Gadget, time: number) => 0.62 * Math.sin(beat(g, time) * Math.PI * 2);

const TRAP_LUNGE = 0.09;
/** Three flytraps in a pot: which way each faces, how far out and how much higher than the first, its size, how far it lunges, and when. */
const TRAPS = [
  { side: 1, out: 52, up: 30, scale: 1, reach: 0.9, turn: 0.5 },
  { side: -1, out: 48, up: 0, scale: 1, reach: 1, turn: 0 },
  { side: -1, out: 112, up: -58, scale: 0.55, reach: 0.1, turn: 0.7 },
] as const;
export interface Trap {
  side: 1 | -1;
  x: number;
  y: number;
  scale: number;
  /** How far it's lunged, how shut it is, and how ready it is to go, each from 0 to 1. */
  out: number;
  shut: number;
  ready: number;
  /** From the pot up to its hinge. */
  stem: Curve;
}
/** Where each flytrap in a pot is. They take turns. */
export const trapPoses = (g: Gadget, time: number): Trap[] => TRAPS.map(({ side, out: aside, up, scale, reach, turn }) => {
  const b = (beat(g, time) + turn) % 1;
  let out = 0;
  let shut = 0;
  if (b > 0.5 && b < 0.5 + TRAP_LUNGE) out = ease((b - 0.5) / TRAP_LUNGE);
  else if (b >= 0.5 + TRAP_LUNGE) out = 1 - ease(clamp01((b - 0.68) / 0.25));
  if (b > 0.5 + TRAP_LUNGE * 0.7) shut = 1 - ease(clamp01((b - 0.9) / 0.1));
  const ready = b < 0.5 ? clamp01((b - 0.3) / 0.2) : 0;
  const sway = Math.sin(time * 1.7 + (g.phase + turn) * 9) * 6 * (1 - out) * scale;
  const x = g.x + side * (aside + 62 * out * reach - 8 * ready * scale) + sway;
  const y = g.y - up + ready * 14 * scale - g.size * out * reach;
  return {
    side, x, y, scale, out, shut, ready,
    stem: [[g.x + side * 10, FLOOR - 40], [g.x + side * 4, FLOOR - 95], [x - side * 48 * scale, y + 66 * scale], [x - side * 30 * scale, y + 5]],
  };
});

/** Which way the sprinkler points: 0 is straight up. */
export const sprinklerAim = (g: Gadget, time: number) => 0.95 * Math.sin(beat(g, time) * Math.PI * 2);
export const SPRAY = 360;

export function beePoses(g: Gadget, time: number): { x: number; y: number; dir: number }[] {
  return Array.from({ length: g.look }, (_, i) => {
    const a = beat(g, time) * Math.PI * 2 + (i * Math.PI * 2) / g.look;
    const r = 92 + 22 * Math.sin(time * 1.6 + i * 2.1);
    return { x: g.x + Math.cos(a) * r, y: g.y + 10 + Math.sin(a) * r * 0.8, dir: -Math.sin(a) };
  });
}

/** A ghost fades in and out as it drifts. It can only be hit when it's nearly all there. */
export function ghostPose(g: Gadget, time: number): { x: number; y: number; there: number } {
  const b = beat(g, time);
  const there = clamp01(0.5 + 1.5 * Math.sin(b * Math.PI * 2));
  return { x: g.x + Math.sin(time * 0.9 + g.phase * 6) * 46, y: g.y + Math.sin(time * 1.35 + g.phase * 9) * g.size, there };
}

const BAT_WAKE = 0.42;
export function batPose(g: Gadget): { x: number; y: number; flying: boolean; stirring: number } {
  const t = g.t - BAT_WAKE;
  if (t <= 0) return { x: g.x, y: g.y, flying: false, stirring: g.t < 0 ? 0 : g.t / BAT_WAKE };
  // Down, along, and back up to the rafters.
  const u = Math.min(1, t / 1.25);
  return { x: g.x - 330 * t, y: g.y + g.size * Math.sin(u * Math.PI) + Math.sin(t * 16) * 5, flying: true, stirring: 0 };
}

export const SPIDER_RADIUS = 23;
/** Lowers itself, waits, then hauls itself back up, until its strand is cut and it drops to the floor. */
export function spiderY(g: Gadget, time: number): number {
  if (g.poppedAt >= 0 && time > g.poppedAt) {
    return Math.min(FLOOR - SPIDER_RADIUS - 3, spiderY(g, g.poppedAt) + (FALL / 2) * (time - g.poppedAt) ** 2);
  }
  const b = beat(g, time);
  const down = b < 0.35 ? ease(b / 0.35) : b < 0.55 ? 1 : b < 0.85 ? 1 - ease((b - 0.55) / 0.3) : 0;
  return g.y + g.size * down;
}

const AXE_RAISE = 0.42;
const AXE_FALL = 0.2;
export const AXE = 176;
/** Angle of a suit of armour's axe: 0 is upright, and it comes down to the left. */
export function axeAngle(g: Gadget): number {
  if (g.t < 0) return 0;
  if (g.t < AXE_RAISE) return 0.3 * ease(g.t / AXE_RAISE) + Math.sin(g.t * 50) * 0.012;
  const u = clamp01((g.t - AXE_RAISE) / AXE_FALL);
  if (u < 1) return mix(0.3, -1.62, u * u);
  const since = g.t - AXE_RAISE - AXE_FALL;
  const back = ease(clamp01((since - 1.1) / 1.4));
  return -1.62 * (1 - back) + 0.09 * Math.exp(-since * 7) * Math.abs(Math.sin(since * 24));
}
export const axeGrip = (g: Gadget) => ({ x: g.x - 38, y: FLOOR - 190 });

/** Either end of a goldfish's leap. */
export const BOWL = { apart: 135, radius: 42 };
export function fishPose(g: Gadget, time: number): { x: number; y: number; angle: number; f: number; from: -1 | 1; swim: number } {
  const b = beat(g, time) * 2;
  const from = b < 1 ? -1 : 1;
  const u = b % 1;
  // About as long in the bowl as out of it, which is time to slip by.
  const dip = 1 - airTime(g.size * 4) / (g.period / 2);
  const f = clamp01((u - dip) / (1 - dip));
  const start = g.y - 40;
  const slope = -g.size * 4 * (1 - 2 * f);
  return {
    x: g.x + from * -1 * BOWL.apart * (2 * f - 1),
    y: start - g.size * 4 * f * (1 - f),
    angle: Math.atan2(slope, BOWL.apart * 2),
    f,
    from,
    swim: u < dip ? u / dip : 0,
  };
}

/** The pancake, going round over the pan. */
export function pancakePose(g: Gadget, time: number): { x: number; y: number; f: number; flick: number } {
  const b = beat(g, time);
  const toss = 1 - airTime(g.size * 4) / g.period;
  const f = clamp01((b - toss) / (1 - toss));
  return { x: g.x - 98, y: FLOOR - 146 - g.size * 4 * f * (1 - f), f, flick: b < toss ? clamp01((b - toss) / 0.14 + 1) : 0 };
}

/** How far the basket is from the player. */
export const HOOP = 350;
/** Worked out when needed, as FLOOR isn't there yet when this file loads. */
export const rimY = () => FLOOR - 150;
/** The basketball: bounced on the spot, then thrown. f is 0 until it leaves their hands, and past 1 as it drops out of the net. */
export function hoopsPose(g: Gadget, time: number): { x: number; y: number; f: number; there: number } {
  const c = beat(g, time) * g.period;
  // One ball fades out by the hoop as the next fades in, by the player.
  const there = Math.min(1, c / 0.2, (g.period - c) / 0.2);
  const flight = airTime(1020);
  const hold = g.period - flight - 0.6;
  if (c < hold) {
    // Dribbles, then brings it up to throw.
    const up = clamp01((c - hold + 0.35) / 0.35);
    const bounce = Math.abs(Math.sin((c / 0.36) * Math.PI));
    return { x: g.x - 50, y: mix(FLOOR - 20 - bounce * 120, g.y - 112, ease(up)), f: 0, there };
  }
  const f = (c - hold) / flight;
  if (f <= 1) return { x: g.x - 50 - (HOOP - 50) * f, y: mix(g.y - 112, rimY() - 12, f) - 1020 * f * (1 - f), f, there };
  return { x: g.x - HOOP, y: Math.min(FLOOR - 20, rimY() - 12 + (FALL / 2) * ((f - 1) * flight) ** 2 + 120 * (f - 1)), f, there };
}

export const CANNON = { reach: 470, ball: 17, hinge: { x: 10, up: 42 }, wheel: 21, prop: 78 };
/** How far its barrel's tipped up from level: exactly the way its ball sets off. */
export const cannonAim = (g: Gadget): number => Math.atan2(g.size * 4 + CANNON.ball - CANNON.hinge.up, CANNON.reach + CANNON.hinge.x);
/** The ball, in the air or bouncing off across the floor, or null while it's loading. there fades as it goes. */
export function cannonBall(g: Gadget, time: number): { x: number; y: number; f: number; there: number } | null {
  const flight = airTime(g.size * 4);
  const c = beat(g, time) * g.period - (g.period - flight - 0.5);
  if (c < 0) return null;
  const f = c / flight;
  const { hinge } = CANNON;
  // From the barrel's hinge, so it's hidden until it's out of the end.
  if (f <= 1) return { x: mix(g.x + hinge.x, g.x - CANNON.reach, f), y: mix(FLOOR - hinge.up, FLOOR - CANNON.ball, f) - g.size * 4 * f * (1 - f), f, there: 1 };
  const u = c - flight;
  return { x: g.x - CANNON.reach - u * 250, y: FLOOR - CANNON.ball - Math.max(0, 300 * u - (FALL / 2) * u * u), f, there: clamp01((0.5 - u) / 0.15) };
}
/** 0 to 1 as the fuse burns down. */
export const cannonFuse = (g: Gadget, time: number) => clamp01((beat(g, time) * g.period) / (g.period - airTime(g.size * 4) - 0.5));

/** A cat in a box on a post. It takes a swipe as you arrive, then turns round and takes another from behind. */
export const TREE = { half: 58, box: 92, reach: 126 };
const SWIPE = { notice: 270, wait: 0.42, again: 0.24, out: 0.1, hold: 0.1, back: 0.25 };
/** How long it wriggles first. It's quicker the second time. */
const wriggle = (g: Gadget) => (g.side === 1 ? SWIPE.again : SWIPE.wait);
/** How far its paw is out, from 0 to 1, and where the paw is. */
export function treePose(g: Gadget): { out: number; wiggle: number; x: number; y: number; holeY: number } {
  const holeY = FLOOR - g.size + TREE.box / 2;
  const t = g.t - wriggle(g);
  const out = g.t < 0 || t < 0 ? 0 : t < SWIPE.out ? ease(t / SWIPE.out) : ease(clamp01(1 - (t - SWIPE.out - SWIPE.hold) / SWIPE.back));
  const aim = g.aim ?? -0.8;
  return { out, wiggle: g.t >= 0 && t < 0 ? g.t / wriggle(g) : 0, x: g.x + Math.cos(aim) * TREE.reach * out, y: holeY + Math.sin(aim) * TREE.reach * out, holeY };
}
/** Goes for where the plane's heading, first in front of the tree and then behind it. */
function stepTree(g: Gadget, plane: Plane, dt: number): void {
  if (g.t < 0 && plane.x > g.x - SWIPE.notice) {
    g.t = 0;
    g.side = -1;
  }
  if (g.side === -1 && g.t > SWIPE.wait + SWIPE.out + SWIPE.hold + SWIPE.back && plane.x > g.x - 25) {
    g.t = 0;
    g.side = 1;
  }
  const wait = wriggle(g);
  if (g.t < wait || g.t - dt >= wait) return;
  const { holeY } = treePose(g);
  const x = plane.x + Math.cos(plane.angle) * plane.speed * SWIPE.out * 0.5;
  const y = plane.y - Math.sin(plane.angle) * plane.speed * SWIPE.out * 0.5;
  // Up and to this side only, as the box is in the way of the rest.
  const side = g.side ?? 1;
  const up = Math.max(-1.5, Math.min(0.2, Math.atan2(y - holeY, Math.max(1, (x - g.x) * side))));
  g.aim = side === 1 ? up : Math.PI - up;
}

/** A pool table, measured back from whoever's playing: its ends, and where the cue ball sits. */
export const POOL = { from: 345, to: 55, spot: 165, height: 112, ball: 13 };
/** Seconds spent pulling the cue right back, then from the miscue to where the ball meets the plane. */
// This leaves about 0.3 s to react to a miscue. At a rise of 0.62 it was under 0.2, which is quicker than people are.
const MISCUE = { ready: 0.5, rise: 0.72 };
/** Draw is how far back the cue is. F is 0 until the ball's hit, 1 as it lands, and more as it bounces off. */
export function poolPose(g: Gadget, time: number): { x: number; y: number; f: number; draw: number } {
  const rest = FLOOR - POOL.height - POOL.ball;
  const spot = g.x - POOL.spot;
  // Little practice strokes, until there's a plane to be put off by.
  if (g.t < 0) return { x: spot, y: rest, f: 0, draw: 9 - 9 * Math.cos((time + g.phase * 9) * 6) };
  const t = g.t - MISCUE.ready;
  if (t < 0 || !g.shot) {
    const u = clamp01(g.t / MISCUE.ready);
    return { x: spot, y: rest, f: 0, draw: u < 0.9 ? mix(9, 46, ease(u / 0.9)) : mix(46, -8, (u - 0.9) / 0.1) };
  }
  const { speed, lift } = g.shot;
  const floor = FLOOR - POOL.ball;
  const lands = (lift + Math.sqrt(lift ** 2 + 2 * FALL * (floor - rest))) / FALL;
  const f = t / lands;
  const x = spot + speed * t;
  if (f <= 1) return { x, y: rest - lift * t + (FALL / 2) * t * t, f, draw: -8 };
  const u = t - lands;
  return { x, y: floor - Math.max(0, 260 * u - (FALL / 2) * u * u), f, draw: -8 };
}
/** Hits the ball to wherever the plane is heading, so carrying on the same way is the one thing that won't do. */
function stepPool(g: Gadget, plane: Plane, dt: number): void {
  if (g.t < MISCUE.ready || g.t - dt >= MISCUE.ready) return;
  const x = plane.x + Math.cos(plane.angle) * plane.speed * MISCUE.rise;
  const y = Math.max(CEILING + 60, Math.min(FLOOR - 230, plane.y - Math.sin(plane.angle) * plane.speed * 0.3));
  g.shot = {
    speed: Math.max(-900, Math.min(-170, (x - g.x + POOL.spot) / MISCUE.rise)),
    lift: (FLOOR - POOL.height - POOL.ball - y) / MISCUE.rise + (FALL / 2) * MISCUE.rise,
  };
}

/** How long, and how fast, the child with the drone runs. A little slower than a plane. */
export const KID = { fright: 0.35, seconds: 3, speed: 215 };
export const kidSpeed = (g: Gadget): number =>
  g.kind !== 'drone' ? 0 : KID.speed * clamp01((g.t - KID.fright) / 0.35) * clamp01((KID.fright + KID.seconds - g.t) / 0.35);
/** The drone keeps ahead of whoever's flying it. */
export function dronePose(g: Gadget, time: number): { x: number; y: number; tilt: number } {
  const a = beat(g, time) * Math.PI * 2;
  return { x: g.x + 135 + Math.sin(a) * 75, y: g.y + Math.sin(a * 2) * g.size, tilt: Math.cos(a) * 0.2 };
}

/** Height of the middle of a skipping rope, and of the feet hopping over it. */
export function skipPose(g: Gadget, time: number): { rope: number; hop: number; front: boolean } {
  const a = beat(g, time) * Math.PI * 2;
  const hop = 34 * Math.max(0, -Math.cos(a)) ** 0.7;
  const middle = FLOOR - 150;
  return { rope: middle - Math.cos(a) * (Math.cos(a) > 0 ? 200 : 146), hop, front: Math.sin(a) > 0 };
}

/** The rope from hand to hand. */
export function skipRope(g: Gadget, time: number): Curve {
  const { rope, hop } = skipPose(g, time);
  const turn = Math.sin(beat(g, time) * Math.PI * 2) * 7;
  const [reach, y] = [66 - turn * 0.4, g.y + 12 - hop + turn];
  const c = (8 * rope - 2 * y) / 6;
  return [[g.x - reach, y], [g.x - 92, c], [g.x + 92, c], [g.x + reach, y]];
}

/** Sheep, one after another, over a sleeping head. there fades at both ends. */
export function sheepPoses(g: Gadget, time: number): { x: number; y: number; angle: number; there: number }[] {
  const b = beat(g, time);
  return [0, 0.5].map((offset) => {
    const f = clamp01(((b + offset) % 1) / 0.78);
    return {
      x: g.x + 215 - 430 * f,
      y: g.y - g.size * 4 * f * (1 - f),
      angle: 0.55 * (1 - 2 * f),
      there: f <= 0 || f >= 1 ? 0 : Math.min(1, f / 0.12, (1 - f) / 0.12),
    };
  });
}

export const balloonPose = (g: Gadget, time: number) => ({
  x: g.x + Math.sin(time * 0.8 + g.phase * 7) * 7,
  y: g.y + Math.sin(time * 1.5 + g.phase * 12) * 13,
});

const circle = (x: number, y: number, r: number): Shape => [x, y, x, y, r];

const GARMENTS = ['shirt', 'trousers', 'towel', 'pyjamas', 'dress'] as const;
/** What's hanging from this bit of the line. */
export const garment = (g: Gadget) => GARMENTS[g.look % GARMENTS.length]!;

/** Seconds an alarm goes on for, once someone's landed on the car. */
export const ALARM_SECONDS = 3.6;
/** Whether its lights are on, as they flash. */
export const alarmOn = (g: Gadget, time: number): boolean =>
  time - g.startledAt < ALARM_SECONDS && ((time - g.startledAt) * 2.4) % 1 < 0.55;

type Spot = [x: number, y: number];
export const WHEEL = 36;
/** Seconds a motorbike revs for as you come near, and rides at you for, and how fast. */
const RIDE = { rev: 0.5, seconds: 1.25, speed: 250 };
/**
 * Someone on a motorbike: tucked down as it ticks over, then hanging back off the bars as they pull a wheelie.
 * Everything's as if it faced right, though it's really turned to face you.
 */
export function bikePose(g: Gadget, time: number) {
  // Revving first, so it's no surprise.
  const revving = g.t >= 0 && g.t < RIDE.rev;
  const t = Math.max(0, g.t - RIDE.rev);
  const [riding, slowing] = [Math.min(t, RIDE.seconds), Math.min(0.5, Math.max(0, t - RIDE.seconds))];
  const up = ease(clamp01(riding / 0.3)) * (1 - ease(clamp01(slowing / 0.35)));
  /** How far it's ridden, getting up to speed and then braking. */
  const along = RIDE.speed * ((riding < 0.3 ? (riding * riding) / 0.6 : riding - 0.15) + slowing - slowing * slowing);
  const angle = up * (1.02 + Math.sin(time * 5) * 0.05);
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const shake = Math.sin(time * 60) * (revving ? 2 : 0.8);
  /** A point on the bike, so far ahead of its back wheel and above it. */
  const on = (ahead: number, above: number): Spot =>
    [g.x + along + ahead * cos - above * sin, FLOOR - WHEEL - ahead * sin - above * cos + (above > 0 ? shake : 0)];
  const from = ([x, y]: Spot, dx: number, dy: number): Spot => [x + dx, y - dy];
  const hip = from(on(28, 66), 4 * up, 24 * up);
  const shoulder = from(hip, mix(48, -24, up), mix(52, 71, up));
  const head = from(shoulder, mix(22, 5, up), mix(30, 37, up));
  return { up, revving, along, angle, on, hip, shoulder, head, front: on(158, 0), bar: on(112, 78), peg: on(58, 6) };
}

/** A tyre being pumped up until it gets away. */
export const TYRE = {
  radius: 34,
  pump: 2,
  hops: 2,
  speed: 190,
  /** Where it's pumped up, from the child doing it. */
  from: -78,
  /** A whole turn, with hops this high. */
  cycle: (height: number): number => TYRE.pump + TYRE.hops * airTime(height * 4) + 0.5,
};
/** Full is how pumped up it is, there how solid. Height and spin are for while it's bouncing. */
export function tyrePose(g: Gadget, time: number): { x: number; y: number; r: number; full: number; there: number; hop: number; spin: number } {
  const t = beat(g, time) * g.period;
  const full = clamp01(t / TYRE.pump);
  // It gets there in jerks, one for each push.
  const r = TYRE.radius * mix(0.55, 1, (Math.floor(full * 5) + ease(clamp01((full * 5) % 1))) / 5);
  const rest = { x: g.x + TYRE.from, y: FLOOR - r, r, full, there: clamp01(t / 0.35), hop: 0, spin: 0 };
  if (t < TYRE.pump) return rest;
  const air = airTime(g.size * 4);
  const hops = (t - TYRE.pump) / air;
  const f = hops % 1;
  const x = rest.x - TYRE.speed * (t - TYRE.pump);
  const spin = (x - rest.x) / TYRE.radius;
  // Rolls away once it's run out of bounce.
  if (hops >= TYRE.hops) return { ...rest, x, spin, hop: TYRE.hops + 1, there: clamp01(1 - (hops - TYRE.hops) * air / 0.35) };
  return { ...rest, x, y: rest.y - g.size * 4 * f * (1 - f), spin, hop: Math.floor(hops) + 1, there: 1 };
}

/** How far an engine on a chain is swinging. */
export const engineAngle = (g: Gadget, time: number): number => Math.sin(beat(g, time) * Math.PI * 2) * 0.27;
/** Half its width, and its height. */
export const ENGINE = { half: 50, height: 88 };

/** A bicycle slung from the ceiling: how far apart its wheels are, each side of its middle, and how big. */
export const BICYCLE = { apart: 57, radius: 38 };

/** Everything solid about a bicycle this big, with its wheels' hubs at this height. */
const bicycleShapes = (x: number, hub: number, size = 1): Shape[] => {
  const at = (dx: number, dy: number): Spot => [x + dx * size, hub + dy * size];
  const { apart, radius } = BICYCLE;
  return [
    circle(...at(-apart, 0), radius * size), circle(...at(apart, 0), radius * size), [...at(-30, -22), ...at(34, -22), 22 * size],
    // Its pedals.
    [...at(-20, 24), ...at(12, 24), 4 * size],
    [...at(-38, -60), ...at(-20, -60), 6 * size], [...at(38, -62), ...at(38, -40), 6 * size],
  ];
};
/** Where the child's bike is, next to the grown-up's, and how much smaller. */
export const SMALL_BIKE = { along: 172, size: 0.7 };

/** A game of ping pong: half the table and how high it is, where the players stand, and where they hit the ball. */
export const PING_PONG = { half: 156, table: 112, player: 230, hitX: 168, hitUp: 272, ball: 11, paddle: 21 };
/** Seconds for each part of a lob this high above the floor: up, down to the table, then up again to be hit. */
function lobTimes(size: number): [up: number, down: number, again: number] {
  const { table, hitUp, ball } = PING_PONG;
  const drop = (height: number) => airTime(height * 4) / 2;
  return [drop(size - hitUp), drop(size - table - ball), drop(hitUp - table - ball)];
}
/** Seconds for the ball to go there and back. */
export const rallyTime = (size: number): number => 2 * lobTimes(size).reduce((a, b) => a + b);
/** Where the ball is, how many times it's been hit or bounced, and each player's paddle, left then right. */
export function pingPong(g: Gadget, time: number): { x: number; y: number; knocks: number; paddles: [Spot, Spot] } {
  const { half, table, hitX, hitUp, ball } = PING_PONG;
  const [up, down, again] = lobTimes(g.size);
  const lob = g.period / 2;
  const at = (time / g.period + g.phase) * 2;
  const way = Math.floor(at) % 2 ? -1 : 1;
  const t = (at % 1) * lob;
  const bounced = t > up + down;
  const land = half * 0.6;
  // Highest at the top of the lob, and again just as it's hit.
  const fallen = bounced ? t - lob : t - up;
  const x = bounced ? mix(land, hitX, (t - up - down) / again) : mix(-hitX, land, t / (up + down));
  const y = FLOOR - (bounced ? hitUp : g.size) + (FALL / 2) * fallen * fallen;
  const paddle = (side: 1 | -1): Spot => {
    const since = way === -side ? t : t + lob;
    const until = g.period - since;
    const [ready, hit, high] = [[hitX - 18, 208], [hitX, hitUp], [hitX - 6, 326]] as const;
    const between = (a: readonly [number, number], b: readonly [number, number], u: number): Spot =>
      [g.x + side * mix(a[0], b[0], u), FLOOR - mix(a[1], b[1], u)];
    if (until < 0.18) return between(ready, hit, ease(1 - until / 0.18));
    if (since < 0.12) return between(hit, high, since / 0.12);
    return between(high, ready, ease(clamp01((since - 0.35) / 0.4)));
  };
  return { x: g.x + way * x, y: Math.min(y, FLOOR - table - ball), knocks: Math.floor(at) * 2 + (bounced ? 1 : 0), paddles: [paddle(-1), paddle(1)] };
}

/** The bottom edge of a door as it rolls down. */
export const shutterY = (g: Gadget): number => g.y + 24 + (g.size - 24) * clamp01((g.t - 0.35) / g.period);

/** A canoe that hangs from two ropes: half its length, where and how high up they're tied, how far it ends up tilting, and how far back whoever's holding it is, with the rope in their hands. */
export const CANOE = { half: 122, hangs: 86, tied: 50, tilt: 0.27, person: 330, rope: 284 };
/**
 * The bottom of a canoe, which comes down by its size, and the end of the rope that held it up.
 * There's a knot in that, which jams in the pulley, though the far end keeps going for a bit.
 * Without a size, it just hangs there. At gives a place on it, across from its middle and up from its bottom.
 */
export function canoePose(g: Gadget): { y: number; end: number; tilt: number; slipped: boolean; at: (dx: number, up: number) => Spot } {
  const u = clamp01((g.t - 0.2) / 0.75);
  const jolt = (since: number) => (g.size > 0 && since > 0 ? Math.exp(-5 * since) * Math.abs(Math.sin(since * 11)) : 0);
  const y = g.y - g.size * (1 - u * u) - 9 * jolt(g.t - 0.95);
  const more = clamp01((g.t - 0.9) / 0.32);
  const tilt = g.size > 0 ? CANOE.tilt * more * more - 0.05 * jolt(g.t - 1.22) : 0;
  const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
  // It turns about the rope at its near end.
  const at = (dx: number, up: number): Spot => {
    const [along, below] = [dx + CANOE.hangs, CANOE.tied - up];
    return [g.x - CANOE.hangs + along * cos - below * sin, y - CANOE.tied + along * sin + below * cos];
  };
  return { y, end: mix(FLOOR - 12, CEILING + 30, u * u), tilt, slipped: u > 0, at };
}

/** A projector's screen: half its width, how much of it shows while it's rolled up, how far back the projector is, and how much further on its light lands without a screen. */
export const SCREEN = { half: 122, case: 34, peek: 16, projector: 226, past: 64 };
/** The bottom of the screen, which rolls down as the plane gets near, then sways. */
export const screenY = (g: Gadget): number =>
  mix(CEILING + SCREEN.case + SCREEN.peek, g.y, ease(clamp01((g.t - 0.15) / 0.8))) + (g.t > 0.95 ? -7 * Math.exp(-5 * (g.t - 0.95)) * Math.abs(Math.sin((g.t - 0.95) * 11)) : 0);

/** A loft ladder: how steep it ends up, and how wide its hatch is. */
export const LADDER = { slope: 0.95, hatch: 118 };
/** It swings down from its hinge, then its lower half slides out. */
export function ladderPose(g: Gadget): { angle: number; length: number; foot: Spot } {
  const full = (g.y - CEILING) / Math.sin(LADDER.slope);
  const angle = LADDER.slope * ease(clamp01((g.t - 0.12) / 0.45));
  const length = full * mix(0.52, 1, ease(clamp01((g.t - 0.5) / 0.4)));
  return { angle, length, foot: [g.x + Math.cos(angle) * length, CEILING + Math.sin(angle) * length] };
}

/** A child leaning out of the loft with a yo-yo: where their hand is from their middle and below the ceiling, and how big the yo-yo is. */
export const YOYO = { across: 36, hand: 78, r: 21 };
/** It drops, spins at the end of its string for a while, then climbs back into their hand. Spin is how far round it's gone. */
export function yoyoPose(g: Gadget, time: number): { x: number; y: number; spin: number } {
  const u = beat(g, time);
  const top = CEILING + YOYO.hand + YOYO.r + 5;
  const out = u < 0.24 ? (u / 0.24) ** 2 : u < 0.6 ? 1 - 0.05 * Math.exp(-(u - 0.24) * 22) * Math.abs(Math.sin((u - 0.24) * 45)) : u < 0.82 ? 1 - ease((u - 0.6) / 0.22) : 0;
  return { x: g.x + YOYO.across, y: mix(top, g.y, out), spin: u < 0.82 ? time * 19 : 0 };
}

/** Clothes drying on a rack, with a basket on the other end of its rope: half the rack's width, how far apart its ropes and garments are, how long the garments are, and how far on the basket is. */
export const AIRER = { half: 122, ropes: 88, apart: 78, drop: 88, basket: 296, wide: 52, deep: 60 };
/** The bottoms of both. As one goes down, the other comes up. */
export function airerPose(g: Gadget, time: number): { clothes: number; basket: number; sway: number } {
  const a = beat(g, time) * Math.PI * 2;
  return { clothes: g.y + Math.sin(a) * g.size, basket: g.y - Math.sin(a) * g.size, sway: Math.cos(a) * 4 };
}
/** What's on it, each as if it were on a line of its own. */
export const airerClothes = (g: Gadget, bottom: number): Gadget[] =>
  [-1, 0, 1].map((i) => ({ ...g, kind: 'washing', x: g.x + i * AIRER.apart, y: bottom - AIRER.drop, size: AIRER.drop - (i === 0 ? 10 : 0), look: g.look + i + 1 }));

/** A kite that's got away. It swoops up and down on the wind, with its tail streaming out behind. */
export function kitePose(g: Gadget, time: number): { x: number; y: number; tilt: number; tail: Spot[] } {
  const a = beat(g, time) * Math.PI * 2;
  const [x, y] = [g.x + Math.sin(a * 2) * 34, g.y + Math.sin(a) * g.size];
  const tail = [0, 1, 2, 3, 4, 5].map((i): Spot => [x + 12 + i * 21, y + 42 + Math.sin(time * 7 - i * 0.9) * (2 + i * 2.2) - Math.cos(a) * i * 5]);
  return { x, y, tilt: Math.cos(a) * 0.3, tail };
}

/** Geese on their way south, whatever's coming the other way: how far behind the leader each is, and how far above. */
const FLOCK = [[0, 0], [84, 44], [92, -40], [172, 58]] as const;
export const geesePoses = (g: Gadget, time: number): { x: number; y: number; flap: number }[] =>
  FLOCK.map(([behind, up], i) => ({
    x: g.x + 640 - Math.max(0, g.t) * 250 + behind, y: g.y - up + Math.sin(time * 5 + i * 1.7) * 5, flap: Math.sin(time * 11 + i * 1.3),
  }));

export const BENCH = { half: 128, tall: 126 };

/** Where someone's cutting a plank, how high up it is, and how long their saw is. */
export const SAW = { cut: 84, plank: 100, blade: 118 };
/** The handle of the saw and which way it points: back and forth through the plank, then held up high. */
export function sawPose(g: Gadget, time: number): { x: number; y: number; angle: number; sawing: boolean; strokes: number } {
  const b = beat(g, time);
  const up = b < 0.56 ? 0 : b < 0.68 ? ease((b - 0.56) / 0.12) : b < 0.86 ? 1 : 1 - ease((b - 0.86) / 0.14);
  const strokes = Math.min(b / 0.56, 1) * 4;
  const along = 24 * Math.sin(strokes * Math.PI * 2);
  const angle = 0.72;
  return {
    x: g.x + mix(44 + along * Math.cos(angle), 56, up), y: FLOOR - mix(142 - along * Math.sin(angle), 298, up),
    angle: mix(angle, -1.2, up), sawing: b < 0.56, strokes,
  };
}

/** Someone at full height, with this chest height. */
const person = (x: number, chest: number, feet = FLOOR): Shape[] => [
  circle(x, chest - 95, 31),
  [x, chest - 36, x, chest + 50, 33],
  [x, chest + 60, x, feet - 26, 26],
];

/** Everything about it that the plane can hit. */
export function shapesOf(g: Gadget, time: number): Shape[] {
  switch (g.kind) {
    case 'balloon':
    case 'bubble': {
      if (g.poppedAt >= 0) return [];
      const { x, y } = balloonPose(g, time);
      return [circle(x, y, g.size)];
    }
    case 'train': {
      const shapes: Shape[] = [
        [g.x - TRAIN.half - 20, g.y + 8, g.x + TRAIN.half + 20, g.y + 8, 8],
        ...[g.y + 46, FLOOR - 40].map((y): Shape => [g.x - TRAIN.half + 34, y, g.x + TRAIN.half - 34, y, 40]),
        [g.x - TRAIN.half - 14, g.y - 34, g.x - TRAIN.half - 14, g.y - 10, 30],
        [g.x + TRAIN.half + 14, g.y - 34, g.x + TRAIN.half + 14, g.y - 10, 30],
      ];
      const front = trainX(g, time);
      const from = Math.max(front, g.x - TRAIN.half);
      const to = Math.min(front + TRAIN.length, g.x + TRAIN.half);
      if (to - from > 20) shapes.push([from + 20, g.y - 26, Math.max(from + 20, to - 20), g.y - 26, 22]);
      return shapes;
    }
    case 'jackbox': {
      const { x, y, out } = jackPose(g);
      const crate: Shape = [g.x - 12, FLOOR - 36, g.x + 12, FLOOR - 36, 38];
      return out > 0.1 ? [crate, circle(x, y, 32), [g.x, FLOOR - 78, x, y, 11]] : [crate];
    }
    case 'mobile':
      return [[g.x, CEILING, g.x, g.y - 70, 5], ...mobilePoses(g, time).map((o) => circle(o.x, o.y, 21))];
    case 'paperplanes':
      return fanPlanes(g, time).map((o): Shape => [o.x - 14 * o.turn, o.y, o.x + 16 * o.turn, o.y, 9]);
    case 'block':
      return [[g.x - 14, g.y - 45, g.x + 14, g.y - 45, 17], [g.x - 14, g.y - 17, g.x + 14, g.y - 17, 17]];
    case 'tuba': {
      const bell = tubaBell(g);
      return [...person(g.x, g.y), [bell.x - 22, bell.y + 12, bell.x + 22, bell.y + 12, 14], [bell.x, bell.y + 24, bell.x + 8, g.y + 20, 24]];
    }
    case 'dog': {
      const top = FLOOR - g.size;
      return [
        [g.x - 34, top + 32, g.x - 34, FLOOR - 32, 32], [g.x + 34, top + 32, g.x + 34, FLOOR - 32, 32],
        [g.x - 22, top - 36, g.x + 34, top - 36, 22], circle(g.x - 40, top - 66, 22),
      ];
    }
    case 'umbrella': {
      const { x, y, angle } = umbrellaPose(g, time);
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      return [...person(g.x, g.y), [x - cos * 58, y - sin * 58, x + cos * 58, y + sin * 58, 14], circle(x + sin * 18, y - cos * 18, 20)];
    }
    case 'pond':
    case 'catflap':
      return [];
    // Only what's on the roof is soft.
    case 'car':
      return [
        [g.x - 172, FLOOR - 72, g.x + 168, FLOOR - 72, 33], [g.x - 180, FLOOR - 42, g.x + 176, FLOOR - 42, 23],
        [g.x - 38, FLOOR - 146, g.x + 152, FLOOR - 146, 25], [g.x - 62, FLOOR - 118, g.x + 168, FLOOR - 118, 20],
      ];
    case 'motorbike': {
      const { on, hip, shoulder, head, front, bar } = bikePose(g, time);
      return [
        circle(...on(0, 0), WHEEL), circle(...front, WHEEL), [...on(20, 34), ...on(112, 44), 24], [...front, ...bar, 7],
        [...hip, ...shoulder, 22], circle(...head, 27),
        // Their legs, down to the pegs, and the silencer.
        [...hip, ...on(58, 6), 13], [...on(48, 2), ...on(-26, 10), 7],
      ].map(([x0, y0, x1, y1, r]): Shape => [2 * g.x - x0!, y0!, 2 * g.x - x1!, y1!, r!]);
    }
    case 'tyre': {
      const { x, y, r, there } = tyrePose(g, time);
      return [
        ...(there > 0.5 ? [circle(x, y, r)] : []),
        circle(g.x, FLOOR - 262 * CHILD, 31 * CHILD), [g.x, FLOOR - 200 * CHILD, g.x, FLOOR - 118 * CHILD, 33 * CHILD], [g.x, FLOOR - 105 * CHILD, g.x, FLOOR - 28 * CHILD, 26 * CHILD],
      ];
    }
    case 'engine': {
      const a = engineAngle(g, time);
      const at = (along: number, across: number): Spot =>
        [g.x + Math.sin(a) * along + Math.cos(a) * across, CEILING + Math.cos(a) * along - Math.sin(a) * across];
      return [
        [g.x, CEILING, ...at(g.size, 0), 5],
        ...[20, ENGINE.height / 2, ENGINE.height - 20].map((dy): Shape => [...at(g.size + dy, -ENGINE.half + 20), ...at(g.size + dy, ENGINE.half - 20), 20]),
      ];
    }
    case 'bicycle': {
      const hub = g.y - BICYCLE.radius;
      return [...bicycleShapes(g.x, hub), [g.x - 30, CEILING, g.x - 30, hub - 60, 4], [g.x + 38, CEILING, g.x + 38, hub - 60, 4]];
    }
    case 'bikes':
      return [
        ...bicycleShapes(g.x, FLOOR - BICYCLE.radius),
        ...bicycleShapes(g.x + SMALL_BIKE.along, FLOOR - BICYCLE.radius * SMALL_BIKE.size, SMALL_BIKE.size),
      ];
    case 'pingpong': {
      const { half, table, player, ball, paddle } = PING_PONG;
      const { x, y, paddles } = pingPong(g, time);
      return [
        circle(x, y, ball), [g.x - half + 10, FLOOR - table + 10, g.x + half - 10, FLOOR - table + 10, 10], [g.x, FLOOR - table, g.x, FLOOR - table - 20, 4],
        ...[74, 44, 16].map((up): Shape => [g.x - half + 34, FLOOR - up, g.x + half - 34, FLOOR - up, 16]),
        ...([-1, 1] as const).flatMap((side, i): Shape[] => {
          const px = g.x + side * player;
          return [
            circle(px, FLOOR - 262, 31), [px, FLOOR - 200, px, FLOOR - 118, 33], [px, FLOOR - 105, px, FLOOR - 28, 26],
            circle(...paddles[i]!, paddle), [px - side * 27, FLOOR - 214, ...paddles[i]!, 8],
          ];
        }),
      ];
    }
    case 'repair':
      return [
        [g.x - 112, FLOOR - 86, g.x + 112, FLOOR - 86, 36], [g.x - 30, FLOOR - 146, g.x + 46, FLOOR - 146, 36],
        [g.x - 66, FLOOR - 124, g.x - 128, FLOOR - 196, 7], [g.x - 90, FLOOR - 50, g.x - 90, FLOOR, 14], [g.x + 94, FLOOR - 36, g.x + 94, FLOOR - 36, 34],
        [g.x + 120, FLOOR - 20, g.x + 226, FLOOR - 20, 15], [g.x + 226, FLOOR - 24, g.x + 226, FLOOR - 42, 11],
      ];
    case 'rollerdoor':
      // Its motor sticks out on the inside.
      return [[g.x, g.y, g.x, shutterY(g) - 11, 11], [g.x - 37, g.y - 36, g.x - 37, g.y - 14, 20]];
    case 'chandelier':
      return [
        [g.x, CEILING, g.x, g.y - 60, 4], [g.x - 70, g.y - 34, g.x + 70, g.y - 34, 20], circle(g.x, g.y - 23, 22),
        ...[-80, -40, 0, 40, 80].map((dx): Shape => [g.x + dx, g.y - 90, g.x + dx, g.y - 58, 10]),
      ];
    case 'lanterns':
      return LANTERNS.flatMap(({ dx, up, r }): Shape[] => [[g.x + dx, CEILING, g.x + dx, g.y - up - r, 3], circle(g.x + dx, g.y - up - r, r)]);
    case 'flowers':
      return ([[-62, 0], [62, 30]] as const).flatMap(([dx, up]): Shape[] => [
        [g.x + dx, CEILING, g.x + dx, g.y - up - 100, 3],
        [g.x + dx - 32, g.y - up - 60, g.x + dx + 32, g.y - up - 60, 22],
        [g.x + dx - 16, g.y - up - 20, g.x + dx + 16, g.y - up - 20, 19],
      ]);
    case 'canoe': {
      const { end, at } = canoePose(g);
      const px = g.x - CANOE.person;
      return [
        [...at(-60, 24), ...at(60, 24), 22], [...at(-92, 48), ...at(92, 48), 14], circle(...at(g.t > 0.95 ? 16 : -24, 72), 20),
        ...[-1, 1].flatMap((side): Shape[] => [
          [...at(side * 108, 62), ...at(side * 116, 76), 9], [g.x + side * CANOE.hangs, CEILING, ...at(side * CANOE.hangs, CANOE.tied), 4],
        ]),
        ...(g.size > 0 ? [
          circle(px, FLOOR - 195, 31), [px, FLOOR - 136, px, FLOOR - 50, 33], [px - 25, FLOOR - 18, px + 25, FLOOR - 18, 18],
          [g.x - CANOE.rope, CEILING, g.x - CANOE.rope, end, 5],
        ] satisfies Shape[] : []),
      ];
    }
    case 'workbench': {
      const { half, tall } = BENCH;
      return [
        [g.x - half + 10, FLOOR - tall + 10, g.x + half - 10, FLOOR - tall + 10, 10], [g.x - half - 11, FLOOR - tall + 5, g.x - half - 11, FLOOR - tall + 32, 11],
        ...[88, 54, 22].map((up): Shape => [g.x - half + 32, FLOOR - up, g.x + half - 32, FLOOR - up, 20]),
        [g.x - 9, FLOOR - tall - 7, g.x + 61, FLOOR - tall - 7, 8], circle(g.x, FLOOR - tall - 24, 11),
        [g.x - 84, FLOOR - tall - 14, g.x - 60, FLOOR - tall - 14, 13], [g.x - 88, FLOOR - tall - 44, g.x - 56, FLOOR - tall - 44, 8], circle(g.x - 72, FLOOR - tall - 60, 9), [g.x + 49, FLOOR - tall - 12, g.x + 58, FLOOR - tall - 33, 10],
      ];
    }
    case 'sawyer': {
      const { x, y, angle } = sawPose(g, time);
      const top = FLOOR - SAW.plank;
      return [
        ...person(g.x, FLOOR - 167), [x, y, x + Math.cos(angle) * SAW.blade, y + Math.sin(angle) * SAW.blade, 9], [g.x + 27, FLOOR - 214, x, y, 10],
        [g.x + 34, top + 8, g.x + 260, top + 8, 8], ...[70, 42, 16].map((up): Shape => [g.x + 148, FLOOR - up, g.x + 232, FLOOR - up, 16]),
      ];
    }
    case 'screen': {
      const bottom = screenY(g);
      const rows = Math.ceil((bottom - CEILING) / 34);
      const projector: Shape = [g.x - SCREEN.projector - 14, CEILING + 33, g.x - SCREEN.projector + 14, CEILING + 33, 17];
      return [projector, ...Array.from({ length: rows }, (_, i): Shape => {
        const y = CEILING + 17 + (i * (bottom - CEILING - 34)) / Math.max(1, rows - 1);
        return [g.x - SCREEN.half + 17, y, g.x + SCREEN.half - 17, y, 17];
      })];
    }
    case 'yoyo': {
      const { x, y } = yoyoPose(g, time);
      return [
        circle(g.x - 8, CEILING + 36, 24), [g.x + 14, CEILING, x, CEILING + YOYO.hand, 8],
        [x, CEILING + YOYO.hand, x, y, 3], circle(x, y, YOYO.r),
      ];
    }
    case 'airer': {
      const { clothes, basket } = airerPose(g, time);
      const rail = clothes - AIRER.drop;
      const bx = g.x + AIRER.basket;
      return [
        ...[-1, 1].map((side): Shape => [g.x + side * AIRER.ropes, CEILING, g.x + side * AIRER.ropes, rail, 4]),
        [g.x - AIRER.half + 7, rail, g.x + AIRER.half - 7, rail, 7], ...airerClothes(g, clothes).flatMap((one) => shapesOf(one, time)),
        [bx, CEILING, bx, basket - AIRER.deep - 62, 4], circle(bx, basket - AIRER.deep - 23, 26),
        [bx - AIRER.wide + 18, basket - AIRER.deep + 18, bx + AIRER.wide - 18, basket - AIRER.deep + 18, 18], [bx - AIRER.wide + 25, basket - 17, bx + AIRER.wide - 25, basket - 17, 17],
      ];
    }
    case 'ladder': {
      if (g.t <= 0.12) return [];
      const { foot } = ladderPose(g);
      return [[g.x, CEILING, ...foot, 11]];
    }
    case 'kite': {
      const { x, y, tail } = kitePose(g, time);
      return [[x, y - 32, x, y + 34, 12], [x - 20, y - 6, x + 20, y - 6, 13], ...tail.slice(1).map((to, i): Shape => [...tail[i]!, ...to, 5])];
    }
    case 'geese':
      return geesePoses(g, time).flatMap(({ x, y }): Shape[] => [[x - 14, y, x + 22, y, 14], [x - 24, y - 6, x - 48, y - 14, 7]]);
    case 'exitsign':
      return [
        ...[-59, 59].map((dx): Shape => [g.x + dx, CEILING, g.x + dx, g.y - 80, 3]),
        ...[-16, -41, -66].map((dy): Shape => [g.x - 72, g.y + dy, g.x + 72, g.y + dy, 16]),
      ];
    case 'rings': {
      const a = ringAngle(g, time);
      const y = g.y - CEILING - RING.r;
      return [-1, 1].flatMap((side): Shape[] => {
        const top = g.x + side * RING.apart;
        const [x1, y1] = [top + Math.sin(a) * y, CEILING + Math.cos(a) * y];
        return [[top, CEILING, x1, y1, 6], circle(x1, y1, RING.r)];
      });
    }
    case 'pinata': {
      const a = pinataAngle(g, time);
      const y = g.y - CEILING - 44;
      const at = (dx: number, dy: number): [number, number] =>
        [g.x + dx * Math.cos(a) + (y + dy) * Math.sin(a), CEILING - dx * Math.sin(a) + (y + dy) * Math.cos(a)];
      return [[g.x, CEILING, ...at(0, 0), 3], [...at(-18, 0), ...at(18, 0), 24], [...at(-60, -43), ...at(-46, -40), 15], [...at(-29, 34), ...at(31, 34), 10]];
    }
    case 'mower': {
      const { x, lean, lift, tilt } = mowerPose(g, time);
      const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
      /** A point on the mower, from the ground beneath it. */
      const at = (dx: number, dy: number): [number, number] => [x + dx * c - dy * s, FLOOR - lift + dx * s + dy * c];
      return [
        [...at(-34, -28), ...at(34, -28), 17], [...at(0, -48), ...at(0, -48), 20], [...at(-lean * 20, -32), ...at(-lean * 84, -102), 6],
        [g.x - 22, FLOOR - 6, g.x + 22, FLOOR - 6, MOLEHILL - 8],
      ];
    }
    case 'pinwheel':
      return [[g.x, FLOOR, g.x, FLOOR - g.size, 4], circle(g.x, FLOOR - g.size, 28)];
    case 'line':
      return [
        [g.x - LINE, g.y, g.x + LINE, g.y, 3],
        ...[0, 1].flatMap((i) => {
          const { x, shift, drop } = billow(g, time, i);
          return [-40, -13, 13, 40].map((dx): Shape => [x + dx, g.y + 14, x + dx + shift * 0.9, g.y + Math.max(16, drop - 14), 15]);
        }),
      ];
    case 'bin': {
      const { x, lid } = binPose(g, time);
      return [
        [x - 9, FLOOR - 92, x - 6, FLOOR - 28, 25], [x + 11, FLOOR - 92, x + 8, FLOOR - 28, 25],
        [x + 34, FLOOR - 118, x + 34 - Math.cos(lid) * 74, FLOOR - 118 - Math.sin(lid) * 74, 6],
      ];
    }
    case 'owl': {
      const { x, y } = owlPose(g);
      return [[x, y - 24, x, y + 6, 26]];
    }
    case 'hose':
      return [...along(hoseCurve(g, time), 0, 1, 9), [g.x + 120, FLOOR - 66, g.x + 120, FLOOR, 11]];
    case 'tubeman': {
      const { curve, shoulder, arms } = tubeMan(g, time);
      return [
        ...along(curve, 0, 1, 25), [g.x - 24, FLOOR - 24, g.x + 24, FLOOR - 24, 18],
        ...arms.flatMap(({ elbow, hand }): Shape[] => [[...shoulder, ...elbow, 9], [...elbow, ...hand, 9]]),
      ];
    }
    case 'trombone':
      return [...person(g.x, g.y), circle(g.x - 98, g.y - 118, 22), [g.x - 80, g.y - 117, g.x - 30, g.y - 117, 6], [slideEnd(g, time), g.y - 82, g.x - 30, g.y - 82, 9]];
    case 'metronome': {
      const a = metronomeAngle(g, time);
      const at = (along: number): [number, number] => [g.x + Math.sin(a) * along, g.y - 14 - Math.cos(a) * along];
      return [[g.x, g.y - 24, g.x, g.y - 60, 30], [...at(0), ...at(g.size), 4], [...at(g.size * 0.74), ...at(g.size * 0.74), 17]];
    }
    case 'disco':
      return [[g.x, CEILING, g.x, g.y, 4], circle(g.x, g.y, g.size)];
    case 'washing':
      switch (garment(g)) {
        case 'shirt':
          return [[g.x - 15, g.y + 20, g.x + 15, g.y + 20, 17], [g.x, g.y + 26, g.x, g.y + g.size - 21, 22]];
        case 'dress':
          return [
            [g.x, g.y + 15, g.x, g.y + g.size * 0.45, 15], [g.x, g.y + g.size * 0.6, g.x, g.y + g.size - 20, 20],
            [g.x - 18, g.y + g.size - 13, g.x + 18, g.y + g.size - 13, 13],
          ];
        case 'towel':
          return [[g.x - 14, g.y + 16, g.x - 14, g.y + g.size - 16, 16], [g.x + 14, g.y + 16, g.x + 14, g.y + g.size - 16, 16]];
        default:
          return [
            [g.x - 11, g.y + 14, g.x + 11, g.y + 14, 14],
            [g.x - 13, g.y + 14, g.x - 17, g.y + g.size - 12, 11], [g.x + 13, g.y + 14, g.x + 17, g.y + g.size - 12, 11],
          ];
      }
    case 'washer':
      return [[g.x - 22, FLOOR - 88, g.x + 22, FLOOR - 88, 34], [g.x - 22, FLOOR - 34, g.x + 22, FLOOR - 34, 34]];
    case 'flytrap': {
      return [...trapPoses(g, time).flatMap(({ x, y, scale, stem }) => [circle(x, y, 38 * scale), ...along(stem, 0, 1, 4 + 3 * scale)]), [g.x - 12, FLOOR - 24, g.x + 12, FLOOR - 24, 26]];
    }
    case 'sprinkler':
      return [circle(g.x, FLOOR - 14, 16)];
    case 'beehive':
      return [[g.x, CEILING, g.x, g.y - 40, 4], circle(g.x, g.y - 1, 39), [g.x, g.y - 28, g.x, g.y + 26, 22], ...beePoses(g, time).map((b) => circle(b.x, b.y, 10))];
    case 'gnome':
      return [[g.x, FLOOR - 30, g.x, FLOOR - 74, 30], [g.x, FLOOR - 90, g.x + 5, FLOOR - 142, 12]];
    case 'ghost': {
      const { x, y, there } = ghostPose(g, time);
      return there > 0.75 ? [[x, y - 14, x, y + 22, 33]] : [];
    }
    case 'bat': {
      const { x, y } = batPose(g);
      return [circle(x, y, 17)];
    }
    case 'spider': {
      const y = spiderY(g, time);
      // The strand only snaps.
      return [circle(g.x, y, SPIDER_RADIUS)];
    }
    case 'knight': {
      const a = axeAngle(g);
      const grip = axeGrip(g);
      const at = (along: number, ahead = 0): [number, number] =>
        [grip.x + Math.sin(a) * along - Math.cos(a) * ahead, grip.y - Math.cos(a) * along - Math.sin(a) * ahead];
      return [
        circle(g.x, FLOOR - 262, 28), [g.x, FLOOR - 205, g.x, FLOOR - 30, 32],
        [...at(-60), ...at(AXE), 6], [...at(AXE - 34, 19), ...at(AXE - 14, 19), 19],
      ];
    }
    case 'fish': {
      const pose = fishPose(g, time);
      const bowls: Shape[] = [-1, 1].flatMap((side): Shape[] => {
        const x = g.x + side * BOWL.apart;
        return [circle(x, g.y - BOWL.radius + 4, BOWL.radius), [x - 46, g.y + 8, x + 46, g.y + 8, 8], [x, g.y + 34, x, FLOOR - 34, 34]];
      });
      return pose.f > 0 && pose.f < 1 ? [...bowls, circle(pose.x, pose.y, 16)] : bowls;
    }
    case 'chef': {
      const { x, y } = pancakePose(g, time);
      return [...person(g.x, g.y), [g.x, g.y - 130, g.x, g.y - 150, 24], [x - 12, y, x + 12, y, 9], [x - 30, FLOOR - 133, x + 30, FLOOR - 133, 7]];
    }
    case 'drone': {
      const { x, y } = dronePose(g, time);
      return [
        [x - 40, y - 8, x + 40, y - 8, 8], circle(x, y + 2, 18),
        circle(g.x, FLOOR - 262 * CHILD, 31 * CHILD), [g.x, FLOOR - 200 * CHILD, g.x, FLOOR - 118 * CHILD, 33 * CHILD], [g.x, FLOOR - 105 * CHILD, g.x, FLOOR - 28 * CHILD, 26 * CHILD],
      ];
    }
    case 'skipper': {
      const { hop } = skipPose(g, time);
      return [...person(g.x, g.y - hop, FLOOR - hop), ...along(skipRope(g, time), 0.15, 0.85, 4)];
    }
    case 'hoops': {
      const ball = hoopsPose(g, time);
      const rim = rimY();
      return [
        ...person(g.x, g.y), ...(ball.there > 0.5 ? [circle(ball.x, ball.y, 19)] : []),
        [g.x - HOOP - 34, rim, g.x - HOOP - 34, rim - 56, 6], [g.x - HOOP - 46, rim - 20, g.x - HOOP - 46, FLOOR, 7],
        circle(g.x - HOOP + 30, rim, 4),
      ];
    }
    case 'cattree': {
      const { out, x, y, holeY } = treePose(g);
      return [
        [g.x - TREE.half + 24, holeY - 22, g.x + TREE.half - 24, holeY - 22, 24], [g.x - TREE.half + 24, holeY + 22, g.x + TREE.half - 24, holeY + 22, 24],
        [g.x, holeY + 40, g.x, FLOOR - 10, 17], [g.x - 50, FLOOR - 10, g.x + 50, FLOOR - 10, 10],
        ...(out > 0.1 ? [[g.x, holeY, x, y, 11] as Shape] : []),
      ];
    }
    case 'pool': {
      const ball = poolPose(g, time);
      const [a, b] = [g.x - POOL.from, g.x - POOL.to];
      const top = FLOOR - POOL.height;
      return [
        ...person(g.x, g.y), [a + 16, top + 16, b - 16, top + 16, 16], [a + 46, FLOOR - 38, b - 46, FLOOR - 38, 36],
        ...(ball.f < 1.2 ? [circle(ball.x, ball.y, POOL.ball)] : []),
      ];
    }
    case 'cannon': {
      const ball = cannonBall(g, time);
      const [x, y, aim] = [g.x + CANNON.hinge.x, FLOOR - CANNON.hinge.up, cannonAim(g)];
      return [
        [x - Math.cos(aim) * 68, y - Math.sin(aim) * 68, x, y, 23], circle(g.x + 4, FLOOR - CANNON.wheel, CANNON.wheel),
        [x, y, g.x + CANNON.prop, FLOOR - 6, 6],
        ...(ball && ball.there > 0.5 ? [circle(ball.x, ball.y, CANNON.ball)] : []),
      ];
    }
    case 'sheep':
      return sheepPoses(g, time).flatMap((s): Shape[] => (s.there > 0.7 ? [[s.x - 14, s.y, s.x + 14, s.y, 21]] : []));
    default:
      return surpriseShapes(g as Gadget & { kind: SurpriseKind }, time);
  }
}

/** Distance from a point to the nearest part of it, or less than 0 inside. */
export function distanceTo(g: Gadget, time: number, x: number, y: number): number {
  let nearest = Infinity;
  for (const shape of shapesOf(g, time)) nearest = Math.min(nearest, toShape(shape, x, y));
  return nearest;
}

export function toShape([x0, y0, x1, y1, r]: Shape, x: number, y: number): number {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const length = dx * dx + dy * dy;
  const u = length === 0 ? 0 : clamp01(((x - x0) * dx + (y - y0) * dy) / length);
  return Math.hypot(x - x0 - dx * u, y - y0 - dy * u) - r;
}

/** Adds whatever it's blowing, spraying or bubbling. */
export function gadgetWind(g: Gadget, time: number, x: number, y: number, wind: Wind): void {
  if (Math.abs(x - g.x) > SPRAY + 20) return;
  const room = clamp01((y - CEILING) / 140);
  if (g.kind === 'tuba') {
    const bell = tubaBell(g);
    if (Math.abs(x - bell.x) < 75 && y < bell.y + 10) wind.up += 560 * tubaPower(g, time) * rush(bell.y, y, bell.y - CEILING) * room;
  } else if (g.kind === 'mower') {
    const mower = mowerPose(g, time);
    if (Math.abs(x - mower.x) < 72) wind.up += 450 * rush(FLOOR - 50 - mower.lift, y) * room;
  } else if (g.kind === 'hose') {
    const [, , c, d] = hoseCurve(g, time);
    const aim = Math.atan2(d[0] - c[0], c[1] - d[1]);
    const [dx, dy] = [x - d[0], y - d[1]];
    const along = dx * Math.sin(aim) - dy * Math.cos(aim);
    const across = Math.abs(dx * Math.cos(aim) + dy * Math.sin(aim));
    if (along > 0 && along < SPRAY && across < 14 + along * 0.17) {
      wind.rain += 1.1;
      wind.up += 130 * Math.cos(aim) * jet(along, SPRAY);
    }
  } else if (g.kind === 'duck') {
    const duck = duckPose(g, time);
    if (duck.up > 0.1 && Math.abs(x - g.x) < SPOUT + 14 && y > duck.y) {
      wind.rain += 1.1;
      wind.up += 320;
    }
  } else if (g.kind === 'washer') {
    if (Math.abs(x - g.x) < 88) wind.up += 400 * rush(g.y - 122, y) * room;
  } else if (g.kind === 'drone') {
    const drone = dronePose(g, time);
    if (Math.abs(x - drone.x) < 55 && y > drone.y) wind.up -= 190 * clamp01(1 - (y - drone.y) / 260);
  } else if (g.kind === 'sprinkler') {
    const aim = sprinklerAim(g, time);
    const [dx, dy] = [x - g.x, y - (FLOOR - 26)];
    const along = dx * Math.sin(aim) - dy * Math.cos(aim);
    const across = Math.abs(dx * Math.cos(aim) + dy * Math.sin(aim));
    if (along > 0 && along < SPRAY && across < 16 + along * 0.17) {
      wind.rain += 1.1;
      wind.up += 60 * Math.cos(aim) * jet(along, SPRAY);
    }
  }
}

export function stepGadget(g: Gadget, plane: Plane, dt: number, time: number): void {
  if (g.kind === 'catflap' && g.poppedAt < 0 && plane.x + 28 > g.x) g.poppedAt = time;
  if (g.t >= 0) g.t += dt;
  else {
    const notice = NOTICES[g.kind];
    if (notice && g.x > plane.x && g.x - plane.x < notice) g.t = 0;
  }
  g.x += kidSpeed(g) * dt;
  if (g.kind === 'parrot') stepParrot(g, plane, dt);
  if (g.kind === 'dog') stepBarks(g, plane, dt);
  if (g.kind === 'cattree') stepTree(g, plane, dt);
  if (g.kind === 'pool') stepPool(g, plane, dt);
}
