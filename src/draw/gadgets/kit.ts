import type { Gadget, GadgetKind } from '../../world/gadgets/gadget.ts';
import { INK, type Palette } from '../palettes.ts';
import { drawPersonBody, drawSleeve, figure, GASP_SECONDS, type Watched } from '../people.ts';
import { circle, type Ctx, type Point, polygon, tracePath } from '../shapes.ts';
import { DARK_AIR } from '../soft.ts';

/** What gadgets' artwork is made with. */

/** What the artwork needs to know about its surroundings. */
export interface Light {
  p: Palette;
  dark: boolean;
  plane: Watched;
  /** The world's clock, which everything dangerous follows. */
  now: number;
}

/** With the lights off, moving air is only just visible. */
export const airIn = (dark: boolean) => (dark ? DARK_AIR : 1);

export const frightened = (g: Gadget, now: number) => now - g.startledAt < GASP_SECONDS;

/** A pair of eyes looking along an angle. */
export function eyes(ctx: Ctx, x: number, y: number, apart: number, r: number, gaze: number): void {
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#ffffff';
    circle(ctx, x + side * apart, y, r);
    ctx.fillStyle = INK;
    circle(ctx, x + side * apart + Math.cos(gaze) * r * 0.4, y + Math.sin(gaze) * r * 0.4, r * 0.52);
  }
}

export function star(ctx: Ctx, x: number, y: number, r: number, turn = 0): void {
  polygon(ctx, Array.from({ length: 10 }, (_, i): Point => {
    const a = turn - Math.PI / 2 + (i * Math.PI) / 5;
    const reach = i % 2 === 0 ? r : r * 0.48;
    return [x + Math.cos(a) * reach, y + Math.sin(a) * reach];
  }));
}

/** Someone's arm, in their own clothes. */
export function limb(ctx: Ctx, g: Gadget, { p, dark }: Light, from: Point, to: Point, bend: number): void {
  ctx.lineCap = 'round';
  drawSleeve(ctx, g.look, from, to, bend, p, dark);
}

export function body(ctx: Ctx, g: Gadget, light: Light, lift = 0): void {
  ctx.save();
  ctx.translate(0, -lift);
  drawPersonBody(
    ctx,
    figure({ x: g.x, y: g.y, look: g.look, startledAt: frightened(g, light.now) ? g.startledAt : -1 }),
    light.dark, light.plane, light.now,
  );
  ctx.restore();
}

export type Artist = (ctx: Ctx, g: Gadget, light: Light) => void;

/** How to draw some of the kinds. */
export type GadgetArt = Partial<Record<GadgetKind, Artist>>;

export const EDGE = 7;

/** Fills the shape just traced, with an outline the same thickness all round. */
export function inked(ctx: Ctx, p: Palette, fill: string): void {
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = EDGE;
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function ovalPath(ctx: Ctx, x: number, y: number, rx: number, ry: number, angle = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
}

export function shape(ctx: Ctx, points: Point[]): void {
  tracePath(ctx, points);
  ctx.closePath();
}

export function eye(ctx: Ctx, x: number, y: number, r: number, gaze = Math.PI): void {
  ctx.fillStyle = '#ffffff';
  circle(ctx, x, y, r);
  ctx.fillStyle = INK;
  circle(ctx, x + Math.cos(gaze) * r * 0.35, y + Math.sin(gaze) * r * 0.35, r * 0.55);
}
