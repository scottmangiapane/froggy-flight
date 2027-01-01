import { clamp01, ease, mix } from '../../maths.ts';
import { CEILING } from '../space.ts';
import { beat, disc, type Gadget, type Rules, type Shape, type Spot } from './gadget.ts';

/** What hangs from ceilings and fills doorways, so staying high isn't always the answer: how it behaves. */

/** How far out a slow ceiling fan's blades reach, and how far down each paper plane hangs from one. */
const FAN_PLANES = { reach: 100, drops: [92, 150, 120] };

/** Paper planes going round under a fan. Turn is which way each faces: 1 to the right, -1 to the left, 0 straight at you or away. */
export function fanPlanes(g: Gadget, time: number): { x: number; y: number; turn: number; depth: number }[] {
  return FAN_PLANES.drops.map((drop, i) => {
    const a = beat(g, time) * Math.PI * 2 + (i * Math.PI * 2) / 3;
    return { x: g.x + Math.sin(a) * FAN_PLANES.reach, y: g.y + drop + Math.sin(time * 1.7 + i * 2) * 4, turn: Math.cos(a), depth: Math.cos(a) };
  });
}

/** A bunch of paper lanterns: how far along, how far up from the lowest, and how big. */
export const LANTERNS = [{ dx: -76, up: 52, r: 33 }, { dx: 0, up: 0, r: 40 }, { dx: 74, up: 34, r: 30 }] as const;

export const pinataAngle = (g: Gadget, time: number) => Math.sin(beat(g, time) * Math.PI * 2) * 0.3;

/** Gymnastic rings: how far either side of the middle, and how big. */
export const RING = { apart: 52, r: 33 };

export const ringAngle = (g: Gadget, time: number) => Math.sin(beat(g, time) * Math.PI * 2) * 0.09;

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

/**
 * A plant in a wide bowl (still `flowers` in the code, as the tally counts it by that name): half the bowl's width, how far its rim
 * is above the lowest leaf, and its vines, each from a spot on the rim to how far along and below that its last leaf starts.
 */
export const PLANT = {
  half: 66,
  rim: 92,
  vines: [{ from: -50, to: [-64, 66] }, { from: 52, to: [68, 36] }],
} as const;

/** What hangs from ceilings or comes down from them, and the flap in the door. */
export const OVERHEAD_RULES = {
  chandelier: {
    shapes: (g) => [
      [g.x, CEILING, g.x, g.y - 60, 4], [g.x - 70, g.y - 34, g.x + 70, g.y - 34, 20], disc(g.x, g.y - 23, 22),
      ...[-80, -40, 0, 40, 80].map((dx): Shape => [g.x + dx, g.y - 90, g.x + dx, g.y - 58, 10]),
    ],
  },
  lanterns: {
    shapes: (g) => LANTERNS.flatMap(({ dx, up, r }): Shape[] => [[g.x + dx, CEILING, g.x + dx, g.y - up - r, 3], disc(g.x + dx, g.y - up - r, r)]),
  },
  flowers: {
    shapes(g) {
      const rim = g.y - PLANT.rim;
      return [
        ...[-1, 1].map((side): Shape => [g.x, CEILING, g.x + side * (PLANT.half - 6), rim, 3]),
        [g.x - 60, rim - 16, g.x + 60, rim - 16, 24], [g.x - 42, rim + 16, g.x + 42, rim + 16, 22],
        ...PLANT.vines.map(({ from, to: [x, down] }): Shape => [g.x + from, rim, g.x + x, rim + down + 10, 11]),
      ];
    },
  },
  pinata: {
    shapes(g, time) {
      const a = pinataAngle(g, time);
      const y = g.y - CEILING - 44;
      const at = (dx: number, dy: number): [number, number] =>
        [g.x + dx * Math.cos(a) + (y + dy) * Math.sin(a), CEILING - dx * Math.sin(a) + (y + dy) * Math.cos(a)];
      return [[g.x, CEILING, ...at(0, 0), 3], [...at(-18, 0), ...at(18, 0), 24], [...at(-60, -43), ...at(-46, -40), 15], [...at(-29, 34), ...at(31, 34), 10]];
    },
  },
  exitsign: {
    shapes: (g) => [
      ...[-59, 59].map((dx): Shape => [g.x + dx, CEILING, g.x + dx, g.y - 80, 3]),
      ...[-16, -41, -66].map((dy): Shape => [g.x - 72, g.y + dy, g.x + 72, g.y + dy, 16]),
    ],
  },
  rings: {
    shapes(g, time) {
      const a = ringAngle(g, time);
      const y = g.y - CEILING - RING.r;
      return [-1, 1].flatMap((side): Shape[] => {
        const top = g.x + side * RING.apart;
        const [x1, y1] = [top + Math.sin(a) * y, CEILING + Math.cos(a) * y];
        return [[top, CEILING, x1, y1, 6], disc(x1, y1, RING.r)];
      });
    },
  },
  screen: {
    notices: 700,
    scary: true,
    shapes(g) {
      const bottom = screenY(g);
      const rows = Math.ceil((bottom - CEILING) / 34);
      const projector: Shape = [g.x - SCREEN.projector - 14, CEILING + 33, g.x - SCREEN.projector + 14, CEILING + 33, 17];
      return [projector, ...Array.from({ length: rows }, (_, i): Shape => {
        const y = CEILING + 17 + (i * (bottom - CEILING - 34)) / Math.max(1, rows - 1);
        return [g.x - SCREEN.half + 17, y, g.x + SCREEN.half - 17, y, 17];
      })];
    },
  },
  ladder: {
    notices: 660,
    scary: true,
    shapes(g) {
      if (g.t <= 0.12) return [];
      const { foot } = ladderPose(g);
      return [[g.x, CEILING, ...foot, 11]];
    },
  },
  paperplanes: {
    scary: true,
    shapes: (g, time) => fanPlanes(g, time).map((o): Shape => [o.x - 14 * o.turn, o.y, o.x + 16 * o.turn, o.y, 9]),
  },
  yoyo: {
    scary: true,
    shapes(g, time) {
      const { x, y } = yoyoPose(g, time);
      return [
        disc(g.x - 8, CEILING + 36, 24), [g.x + 14, CEILING, x, CEILING + YOYO.hand, 8],
        [x, CEILING + YOYO.hand, x, y, 3], disc(x, y, YOYO.r),
      ];
    },
  },
  catflap: {
    notices: 820,
    shapes: () => [],
    step(g, plane, _, time) {
      if (g.poppedAt < 0 && plane.x + 28 > g.x) g.poppedAt = time;
    },
  },
} satisfies Partial<Rules>;
