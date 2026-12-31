import { clamp01, ease, mix } from '../../maths.ts';
import { FALL } from '../fall.ts';
import { FLOOR } from '../space.ts';
import { beat, disc, type Gadget, type Rules } from './gadget.ts';

/** How everything that moves in attics behaves. */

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

/** Whatever lurks up there. */
export const ATTIC_RULES = {
  ghost: {
    scary: true,
    shapes(g, time) {
      const { x, y, there } = ghostPose(g, time);
      return there > 0.75 ? [[x, y - 14, x, y + 22, 33]] : [];
    },
  },
  bat: {
    notices: 520,
    scary: true,
    shapes(g) {
      const { x, y } = batPose(g);
      return [disc(x, y, 17)];
    },
  },
  spider: {
    scary: true,
    shapes(g, time) {
      const y = spiderY(g, time);
      // The strand only snaps.
      return [disc(g.x, y, SPIDER_RADIUS)];
    },
  },
  knight: {
    notices: 330,
    scary: true,
    shapes(g) {
      const a = axeAngle(g);
      const grip = axeGrip(g);
      const at = (along: number, ahead = 0): [number, number] =>
        [grip.x + Math.sin(a) * along - Math.cos(a) * ahead, grip.y - Math.cos(a) * along - Math.sin(a) * ahead];
      return [
        disc(g.x, FLOOR - 262, 28), [g.x, FLOOR - 205, g.x, FLOOR - 30, 32],
        [...at(-60), ...at(AXE), 6], [...at(AXE - 34, 19), ...at(AXE - 14, 19), 19],
      ];
    },
  },
} satisfies Partial<Rules>;
