import { clamp } from '../maths.ts';
import { blend, INK, type Palette } from './palettes.ts';
import { box, circle, type Ctx, line, outline, oval, type Point, polygon } from './shapes.ts';

/** The garden's dog, and the puppy that takes after it. */
export const DOG = { fur: '#e2c799', tan: '#c98a54', saddle: '#4b444d', ear: '#3d363f', fold: '#5d5560', tongue: '#f0708f' };

/** Scruffy fur around a head: the way each tuft points, how far it reaches from the middle, and half its width as an angle. */
type Tuft = readonly [angle: number, reach: number, half: number];

/** Each tuft is its own triangle, as TVs are slow at shapes with inward corners. */
export const tufts = (r: number, all: readonly Tuft[]): Point[][] =>
  all.map(([a, reach, half]) => [
    [Math.cos(a - half) * r, Math.sin(a - half) * r], [Math.cos(a) * reach, Math.sin(a) * reach], [Math.cos(a + half) * r, Math.sin(a + half) * r],
  ]);

/** Dim, but still plainly the same dog. */
export const furIn = (color: string, dark: boolean) => (dark ? blend(color, '#1c2450', 0.5) : color);

/** Every cat in the game is the same one: brown, with dark ears, legs and tail, white paws, and a black patch over one eye. */
export const CAT = { fur: '#b0937f', dark: '#51423f', patch: '#2b2530', cream: '#fbe8d0', eye: '#b9e0f2', pink: '#ff9fb0' };

/** A cat's leg, which ends in a white paw. */
export function drawCatLeg(ctx: Ctx, p: Palette, dark: boolean, from: Point, to: Point, width = 12): void {
  ctx.lineCap = 'round';
  for (const [color, w] of [[p.solid, width + 7], [furIn(CAT.dark, dark), width]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    line(ctx, [from, to]);
  }
  ctx.fillStyle = furIn(CAT.cream, dark);
  circle(ctx, to[0], to[1], width / 2);
}

/**
 * A collar below a head at 0, 0, this far from its middle at its outer edge. Way is where the neck is from there.
 * It ends exactly at the edges of the body, whatever shape that is, so there's no gap and nothing sticks out.
 */
export function drawCollar(ctx: Ctx, color: string, reach: number, way: number, inBody: (x: number, y: number) => boolean): void {
  const at = (r: number, a: number): Point => [Math.cos(a) * r, Math.sin(a) * r];
  if (!inBody(...at(reach, way))) return;
  /** How far round it can go before it leaves the body. */
  const edge = (r: number, side: number) => {
    let [inside, outside] = [0, 1.7];
    for (let i = 0; i < 9; i++) {
      const middle = (inside + outside) / 2;
      if (inBody(...at(r, way + side * middle))) inside = middle;
      else outside = middle;
    }
    return way + side * inside;
  };
  const [from, to] = [edge(reach, -1), edge(reach, 1)];
  // The rest of it is behind the head.
  const inwards = [0.91, 0.82, 0.7].map((part) => part * reach);
  ctx.fillStyle = color;
  polygon(ctx, [
    ...Array.from({ length: 13 }, (_, i) => at(reach, from + ((to - from) * i) / 12)),
    ...inwards.map((r) => at(r, edge(r, 1))),
    ...[...inwards].reverse().map((r) => at(r, edge(r, -1))),
  ]);
}

/** A cat's pink collar, for a head at 0, 0. */
export const drawCatCollar = (ctx: Ctx, dark: boolean, way: number, inBody: (x: number, y: number) => boolean): void =>
  drawCollar(ctx, furIn(CAT.pink, dark), 31.5, way, inBody);

/** The round tag on it, when it's sitting up. */
export function drawCatTag(ctx: Ctx, p: Palette, dark: boolean): void {
  for (const [color, r] of [[p.solid, 8.5], [furIn(CAT.pink, dark), 5.5], [furIn('#ffffff', dark), 2.5]] as const) {
    ctx.fillStyle = color;
    circle(ctx, -3, 32, r);
  }
}

/**
 * Every cat has this head, facing left. It's the same size and has the same face wherever it turns up.
 * Gaze is where it's looking, from -1 to 1 each way. Eyes are half shut when open is 0.5.
 */
export function drawCatHead(ctx: Ctx, p: Palette, dark: boolean, [gx, gy]: readonly [number, number], open = 1): void {
  const ears = [-1, 1].map((side): Point[] => [[side * 20.5, -5], [side * 19, -33], [side * 3.5, -19]]);
  ctx.fillStyle = ctx.strokeStyle = p.solid;
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  circle(ctx, 0, 0, 25.5);
  for (const ear of ears) outline(ctx, ear);
  ctx.fillStyle = furIn(CAT.dark, dark);
  for (const ear of ears) polygon(ctx, ear);
  ctx.fillStyle = furIn(CAT.pink, dark);
  for (const side of [-1, 1]) polygon(ctx, [[side * 17.5, -14], [side * 17, -26], [side * 10, -19]]);
  ctx.fillStyle = furIn(CAT.fur, dark);
  circle(ctx, 0, 0, 22);
  // A pale face, with black over one eye.
  ctx.fillStyle = furIn(CAT.cream, dark);
  circle(ctx, -3, 3.5, 17);
  ctx.fillStyle = furIn(CAT.patch, dark);
  oval(ctx, 9, -0.5, 11.5, 12.5);
  for (const side of [-1, 1]) {
    const x = side * 8.5 - 2.5;
    ctx.fillStyle = CAT.eye;
    circle(ctx, x, -3, 6.4);
    ctx.fillStyle = INK;
    circle(ctx, x + clamp(gx, -1, 1) * 2.2, -3 + clamp(gy, -1, 1) * 2.2, 3.9);
    // The lids.
    if (open < 1) {
      const low = 13 * (1 - open) - 7;
      const edge = Math.asin(low / 7);
      ctx.fillStyle = furIn(side < 0 ? CAT.fur : CAT.patch, dark);
      ctx.beginPath();
      ctx.arc(x, -3, 7, Math.PI - edge, Math.PI * 2 + edge);
      ctx.fill();
      // A firm, flat edge, for looking unimpressed. The black patch only needs one once the eye's shut.
      if (side > 0 && open > 0) continue;
      ctx.fillStyle = side < 0 ? INK : furIn(CAT.fur, dark);
      const half = Math.max(5, Math.cos(edge) * 7.5);
      ctx.fillRect(x - half, low - 4.2, half * 2, 2.6);
    }
  }
  ctx.fillStyle = CAT.pink;
  polygon(ctx, [[-6, 5.5], [1, 5.5], [-2.5, 9.5]]);
}

/** A sock, by its ankle. */
export function drawSock(ctx: Ctx, color: string): void {
  for (const [c, w] of [['#26324a', 27], [color, 20]] as const) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.lineCap = ctx.lineJoin = 'round';
    line(ctx, [[-5, -14], [-5, 9], [10, 11]]);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-15, -17, 20, 6);
  ctx.fillRect(-15, -6, 20, 4);
}

/** A puppy's fluff: a tuft on top, and cheeks that stick out. */
const PUP_FLUFF = tufts(23, [
  [-1.95, 30, 0.28], [-1.5, 34, 0.28], [-1.1, 30, 0.28],
  ...[0, 1].flatMap((side) => [0.12, 0.55, 0.98].map((a): Tuft => [side ? Math.PI - a : a, 31 - a, 0.27])),
]);

/** A puppy's head, looking up at whatever it has thrown. Flap is how far its ears fly up, from 0 to 1. */
export function drawPupHead(ctx: Ctx, p: Palette, dark: boolean, [gx, gy]: readonly [number, number], flap: number): void {
  // They stick out sideways, and fold over at the tips.
  const ears = [-1, 1].map((side): Point[] => [
    [side * 8, -22], [side * (27 - flap * 2), -32 - flap * 7], [side * 24, -6],
  ]);
  const tips = [-1, 1].map((side): Point[] => [
    [side * (17 - flap), -27.5 - flap * 4], [side * (27 - flap * 2), -32 - flap * 7], [side * (38 - flap), -9 - flap * 20], [side * (26 - flap), -18 - flap * 4],
  ]);
  ctx.fillStyle = ctx.strokeStyle = p.solid;
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  circle(ctx, 0, 0, 29);
  for (const shape of [...ears, ...tips, ...PUP_FLUFF]) outline(ctx, shape);
  ctx.fillStyle = furIn(DOG.ear, dark);
  for (const shape of ears) polygon(ctx, shape);
  ctx.fillStyle = furIn(DOG.fold, dark);
  for (const shape of tips) polygon(ctx, shape);
  ctx.fillStyle = furIn(DOG.fur, dark);
  circle(ctx, 0, 0, 25);
  for (const shape of PUP_FLUFF) polygon(ctx, shape);
  // A tan muzzle, paler at the front, with a dark smudge above the nose.
  ctx.fillStyle = furIn(DOG.tan, dark);
  box(ctx, -18, 0, 36, 22, 11);
  ctx.fill();
  ctx.fillStyle = furIn(DOG.fur, dark);
  box(ctx, -11, 5, 22, 15, 7.5);
  ctx.fill();
  ctx.fillStyle = furIn(DOG.saddle, dark);
  box(ctx, -3.5, -7, 7, 12, 3.5);
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.fillStyle = dark ? '#dfe4ff' : '#ffffff';
    circle(ctx, side * 11, -5, 7.5);
    ctx.fillStyle = INK;
    circle(ctx, side * 11 + clamp(gx, -1, 1) * 2.4, -5 + clamp(gy, -1, 1) * 2.4, 4.6);
    ctx.fillStyle = '#ffffff';
    circle(ctx, side * 11 + clamp(gx, -1, 1) * 2.4 - 1.4, -6.8 + clamp(gy, -1, 1) * 2.4, 1.5);
  }
  ctx.fillStyle = furIn(DOG.tongue, dark);
  box(ctx, -4.5, 13, 9, 11, [1, 1, 4.5, 4.5]);
  ctx.fill();
  ctx.fillStyle = INK;
  box(ctx, -7.5, 1, 15, 10, 5);
  ctx.fill();
}
