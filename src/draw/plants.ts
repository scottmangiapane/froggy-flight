import type { ClutterKind, Plant } from '../world/furniture.ts';
import { CEILING, FLOOR } from '../world/space.ts';
import { blend, type Palette } from './palettes.ts';
import type { Wake } from './scene.ts';
import { box, circle, type Ctx, curve, line, polygon } from './shapes.ts';

/** Plants, and what garages have instead. */

export function drawPlant(ctx: Ctx, plant: Plant, p: Palette, dark: boolean, time: number, wake: Wake): void {
  // Soft greens and a pale pot: background, like everything you can fly through.
  const mix = dark ? 0.12 : 0.66;
  const leaf = blend(p.decor, '#4dba78', mix);
  const leafDark = blend(p.decor, '#36995f', mix + 0.04);
  const pot = p.decor2;
  const rim = p.decor;
  const hanging = plant.kind === 'hanging';
  const sway = wake(plant.x, hanging ? 230 : 520) + Math.sin(time * 1.1 + plant.x) * 0.05;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.translate(plant.x, hanging ? CEILING : FLOOR);
  ctx.scale(plant.size, plant.size);
  const blade = (x: number, y: number, angle: number, length: number, width: number, color: string) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-width, -length * 0.55, 0, -length);
    ctx.quadraticCurveTo(width, -length * 0.55, 0, 0);
    ctx.fill();
    ctx.restore();
  };

  if (hanging) {
    ctx.rotate(-sway * 0.3);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 4;
    line(ctx, [[-30, 118], [0, 0], [30, 118]]);
    // A tuft in the top of the pot.
    for (let i = 0; i < 7; i++) blade((i - 3) * 9, 114, (i - 3) * 0.36, 34 - Math.abs(i - 3) * 2, 13, i % 2 ? leaf : leafDark);
    // Trailing vines with paired leaves. They start behind the pot, close enough together that none shows beside it.
    for (const [x, length] of [[-22, 120], [-9, 165], [7, 135], [21, 175]] as const) {
      ctx.strokeStyle = leafDark;
      const swing = -sway * 34;
      ctx.beginPath();
      ctx.moveTo(x, 135);
      ctx.quadraticCurveTo(x * 1.1, 135 + length * 0.5, x * 1.8 + swing, 135 + length);
      ctx.stroke();
      for (let d = 0.25; d <= 1; d += 0.25) {
        const lx = x * (1 + 0.2 * d + 0.6 * d * d) + swing * d * d;
        blade(lx, 135 + length * d, 2.2, 24, 11, leaf);
        blade(lx, 135 + length * d, -2.2, 24, 11, leafDark);
      }
    }
    ctx.fillStyle = pot;
    box(ctx, -38, 112, 76, 48, [8, 8, 26, 26]);
    ctx.fill();
    ctx.fillStyle = rim;
    box(ctx, -42, 108, 84, 12, 6);
    ctx.fill();
    ctx.restore();
    return;
  }

  const top = -62;
  if (plant.kind === 'snake') {
    for (const [x, a, length] of [[-16, -0.24, 118], [16, 0.22, 128], [-6, -0.08, 160], [8, 0.1, 146]] as const) {
      blade(x, top + 6, a + sway * 0.22, length, 17, leafDark);
      blade(x, top + 6, a + sway * 0.22, length * 0.9, 8, leaf);
    }
  } else if (plant.kind === 'fern') {
    for (let i = 0; i < 9; i++) {
      const a = (i - 4) * 0.34;
      blade(0, top + 6, a + sway * (0.3 + Math.abs(a) * 0.15), 118 - Math.abs(i - 4) * 7, 15, i % 2 ? leaf : leafDark);
    }
  } else {
    // A rubber plant: one stem with big round leaves.
    const bend = (h: number) => sway * 42 * (h / 190) ** 2;
    ctx.strokeStyle = leafDark;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, top);
    ctx.quadraticCurveTo(0, top - 100, bend(190), top - 190);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const h = 40 + i * 29;
      const side = i % 2 ? 1 : -1;
      blade(bend(h), top - h, side * (1.05 - i * 0.07) + sway * 0.3, 74 - i * 3, 27, i % 2 ? leaf : leafDark);
    }
    blade(bend(190), top - 185, sway * 0.4, 58, 20, leaf);
  }
  ctx.fillStyle = pot;
  polygon(ctx, [[-36, top + 8], [36, top + 8], [27, 0], [-27, 0]]);
  ctx.fillStyle = rim;
  box(ctx, -41, top, 82, 15, 6);
  ctx.fill();
  ctx.restore();
}

const CLUTTER: Record<ClutterKind, (ctx: Ctx, tint: (color: string) => string, p: Palette) => void> = {
  // Leaning on the wall, beside a bucket.
  broom: (ctx, tint, p) => {
    ctx.strokeStyle = tint('#b98a55');
    ctx.lineWidth = 8;
    line(ctx, [[-22, -36], [2, -208]]);
    ctx.fillStyle = tint('#d9534f');
    polygon(ctx, [[-42, -46], [-6, -41], [-8, -28], [-46, -33]]);
    ctx.fillStyle = tint('#e0b45c');
    polygon(ctx, [[-46, -33], [-8, -28], [-3, 0], [-60, 0]]);
    ctx.strokeStyle = p.decor;
    ctx.lineWidth = 4;
    curve(ctx, [10, -48], [34, -92], [58, -48]);
    ctx.fillStyle = tint('#7fa3c7');
    polygon(ctx, [[8, -50], [60, -50], [52, 0], [16, 0]]);
    ctx.fillStyle = p.decor;
    box(ctx, 5, -54, 58, 9, 4);
    ctx.fill();
  },
  // Every colour the house has ever been.
  tins: (ctx, tint, p) => {
    for (const [x, y, color, drip] of [[-34, 0, '#e76f51', 14], [30, 0, '#2a9d8f', 24], [-4, -58, '#f2b84b', 18]] as const) {
      ctx.fillStyle = p.decor;
      box(ctx, x - 29, y - 56, 58, 56, 5);
      ctx.fill();
      ctx.fillStyle = tint(color);
      ctx.fillRect(x - 29, y - 42, 58, 26);
      box(ctx, x - 20, y - 56, 13, drip, [0, 0, 6, 6]);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      box(ctx, x - 31, y - 58, 62, 7, 3);
      ctx.fill();
    }
  },
  // Nobody knows where these came from.
  cones: (ctx, tint, p) => {
    for (const [x, y] of [[-26, 0], [-26, -22], [-26, -44], [40, 0]] as const) {
      ctx.fillStyle = tint('#f0803c');
      polygon(ctx, [[x - 21, y - 8], [x - 6, y - 78], [x + 6, y - 78], [x + 21, y - 8]]);
      ctx.fillStyle = p.decor2;
      polygon(ctx, [[x - 15, y - 36], [x - 11, y - 54], [x + 11, y - 54], [x + 15, y - 36]]);
      ctx.fillStyle = tint('#d9662a');
      box(ctx, x - 30, y - 9, 60, 9, 3);
      ctx.fill();
    }
  },
  can: (ctx, tint) => {
    const green = tint('#4dba78');
    ctx.strokeStyle = green;
    ctx.lineWidth = 9;
    line(ctx, [[-26, -22], [-62, -70]]);
    curve(ctx, [30, -62], [70, -58], [32, -14]);
    ctx.lineWidth = 7;
    curve(ctx, [-24, -66], [2, -104], [28, -66]);
    ctx.fillStyle = green;
    polygon(ctx, [[-76, -66], [-54, -84], [-50, -72], [-68, -58]]);
    box(ctx, -32, -68, 64, 68, [6, 6, 10, 10]);
    ctx.fill();
    ctx.fillStyle = tint('#36995f');
    ctx.fillRect(-32, -48, 64, 6);
    ctx.fillRect(-32, -20, 64, 6);
  },
  // Outgrown, but nobody's admitted it.
  scooter: (ctx, tint, p) => {
    ctx.strokeStyle = tint('#4dabf7');
    ctx.lineWidth = 9;
    line(ctx, [[-52, -15], [30, -15], [44, -30], [28, -128]]);
    ctx.strokeStyle = p.decor;
    ctx.lineWidth = 8;
    line(ctx, [[8, -126], [46, -132]]);
    for (const x of [-56, 48]) {
      ctx.fillStyle = p.decor;
      circle(ctx, x, -13, 13);
      ctx.fillStyle = p.decor2;
      circle(ctx, x, -13, 5);
    }
  },
  // Stood on end, wheels out.
  skateboard: (ctx, tint, p) => {
    ctx.rotate(0.13);
    ctx.fillStyle = tint('#7b4fa3');
    box(ctx, -19, -136, 38, 134, 19);
    ctx.fill();
    ctx.fillStyle = p.decor2;
    polygon(ctx, [[4, -96], [-11, -66], [-1, -66], [-5, -42], [11, -74], [1, -74]]);
    ctx.fillStyle = p.decor;
    for (const y of [-112, -26]) {
      ctx.fillRect(-20, y - 3, 40, 6);
      for (const x of [-20, 20]) circle(ctx, x, y, 7);
    }
  },
};

export const isClutter = (plant: Plant): plant is Plant & { kind: ClutterKind } => plant.kind in CLUTTER;

/** What garages have where other rooms have plants. As faint as those are, as it's just as harmless. */
export function drawClutter(ctx: Ctx, plant: Plant & { kind: ClutterKind }, p: Palette, dark: boolean): void {
  ctx.save();
  ctx.translate(plant.x, FLOOR);
  ctx.scale(plant.size, plant.size);
  ctx.lineCap = ctx.lineJoin = 'round';
  CLUTTER[plant.kind](ctx, (color) => blend(p.decor, color, dark ? 0.12 : 0.42), p);
  ctx.restore();
}
