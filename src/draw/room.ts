import { CEILING, FLOOR, type Theme } from '../world/space.ts';
import type { Room } from '../world/world.ts';
import { backdrop, DEPTH, drift } from './backdrop.ts';
import { drawDecor } from './decor/index.ts';
import { drawGlasshouse, drawOutside, glassSky } from './outside.ts';
import { blend, INK, type Palette, paletteFor } from './palettes.ts';
import type { Frame } from './render.ts';
import { circle, type Ctx, oval, polygon } from './shapes.ts';

/** An empty room: its wall and what's painted on it, wall art, ceiling and floor. */
export function drawRoom(frame: Frame, room: Room): void {
  const { ctx, scene, world, left, right, middle, top, height, now, time } = frame;
  const { dark, theme } = room;
  const p = paletteFor(room.palette, dark);
  const x0 = Math.max(room.x0, left - 20);
  const x1 = Math.min(room.x1, right + 20);
  const y0 = top - 20;
  const y1 = top + height + 20;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, x1 - x0 + 0.5, y1 - y0);
  ctx.clip();
  if (theme === 'outside') {
    drawOutside(ctx, room, p, [x0, x1, y0, y1], left, time, now);
    ctx.restore();
    return;
  }
  ctx.fillStyle = p.wall;
  ctx.fillRect(x0, y0, x1 - x0 + 1, y1 - y0);

  // Whatever's on the wall is squeezed towards the middle of the view, which makes it go by slower.
  const behind = (draw: (x0: number, x1: number) => void) => {
    ctx.save();
    ctx.translate(middle * DEPTH, 0);
    ctx.scale(1 - DEPTH, 1);
    draw((x0 - middle * DEPTH) / (1 - DEPTH), (x1 - middle * DEPTH) / (1 - DEPTH));
    ctx.restore();
  };

  if (TILED.includes(theme)) behind((x0, x1) => drawTiles(ctx, theme, p, x0, x1));
  else if (theme === 'greenhouse') {
    // Glass from floor to ceiling, with the same storm beyond it as everywhere else.
    drawGlasshouse(ctx, p, [x0, x1, y0], left, right, dark, time, now);
    ctx.fillStyle = glassFrame(p, dark);
    behind((x0, x1) => {
      for (let i = Math.floor(x0 / 215); i * 215 < x1; i++) ctx.fillRect(i * 215, y0, 13, FLOOR - y0);
    });
    for (const y of [CEILING + 120, FLOOR - 150]) ctx.fillRect(x0, y, x1 - x0 + 1, 11);
  } else if (theme === 'attic') behind((x0, x1) => drawRafters(ctx, p, x0, x1));
  else {
    // Skirting board, behind everything.
    ctx.fillStyle = p.decor2;
    ctx.fillRect(x0, FLOOR - 24, x1 - x0 + 1, 24);
    ctx.fillStyle = p.decor;
    ctx.fillRect(x0, FLOOR - 28, x1 - x0 + 1, 5);
  }

  if (theme === 'garage') {
    // The bottom of the wall is painted, with a chequered stripe along the top.
    ctx.fillStyle = blend(p.wall, p.decor2, 0.6);
    ctx.fillRect(x0, FLOOR - 152, x1 - x0 + 1, 124);
    ctx.fillStyle = p.decor2;
    ctx.fillRect(x0, FLOOR - 172, x1 - x0 + 1, 24);
    ctx.fillStyle = p.decor;
    behind((x0, x1) => {
      for (let i = Math.floor(x0 / 12); i * 12 < x1; i++) ctx.fillRect(i * 12, FLOOR - 172 + (((i % 2) + 2) % 2) * 12, 12, 12);
    });
  }

  // Against the night, a room's own colours would look solid enough to hit.
  const sky = glassSky(p, dark);
  const faded = theme === 'greenhouse' && !dark ? { ...p, decor: blend(p.decor, sky, 0.5), decor2: blend(p.decor2, sky, 0.5) } : p;
  for (const { kind, x, drop, area } of backdrop(world, room, x0 - 120, x1 + 120)) {
    const by = drift((area[0] + area[2]) / 2, middle);
    // A mirror has to know where it really is.
    const mirror = kind === 'gymMirror';
    ctx.save();
    ctx.translate(mirror ? 0 : by, drop);
    drawDecor(ctx, mirror ? x + by : x, kind, { p: faded, dark, time, scene });
    ctx.restore();
  }

  behind((x0, x1) => drawCeiling(ctx, room, p, dark, x0, x1, y0));
  drawFloor(ctx, room, p, x0, x1, y1);
  ctx.restore();
}

/** Rooms with tiles on their walls and floor. */
const TILED: readonly Theme[] = ['kitchen', 'bathroom', 'laundry'];

function drawTiles(ctx: Ctx, theme: Theme, p: Palette, x0: number, x1: number): void {
  // Tiles along the lower wall.
  const rows = theme === 'kitchen' ? 4 : theme === 'laundry' ? 3 : 6;
  const tile = 44;
  const from = FLOOR - rows * tile;
  ctx.fillStyle = p.decor2;
  ctx.fillRect(x0, from, x1 - x0 + 1, rows * tile);
  ctx.fillStyle = blend(p.decor2, p.decor, 0.55);
  for (let row = 0; row < rows; row++) {
    for (let i = Math.floor(x0 / tile); i * tile < x1; i++) {
      if ((i + row) % 2 === 0) ctx.fillRect(i * tile, from + row * tile, tile, tile);
    }
  }
  ctx.fillStyle = p.decor;
  ctx.fillRect(x0, from - 10, x1 - x0 + 1, 10);
}

function drawRafters(ctx: Ctx, p: Palette, x0: number, x1: number): void {
  // Boards along the walls, and rafters.
  ctx.fillStyle = blend(p.wall, p.decor, 0.45);
  for (let y = CEILING + 62; y < FLOOR; y += 74) ctx.fillRect(x0, y, x1 - x0 + 1, 4);
  ctx.fillStyle = p.decor;
  for (let i = Math.floor(x0 / 520) - 1; i * 520 < x1 + 200; i++) {
    const x = i * 520;
    ctx.fillRect(x - 13, CEILING, 26, FLOOR - CEILING);
    polygon(ctx, [[x, CEILING + 128], [x, CEILING + 98], [x - 92, CEILING], [x - 128, CEILING]]);
    polygon(ctx, [[x, CEILING + 128], [x, CEILING + 98], [x + 92, CEILING], [x + 128, CEILING]]);
  }
}

const glassFrame = (p: Palette, dark: boolean): string => (dark ? blend(p.decor2, '#ffffff', 0.08) : p.wall);

/** Pale, as it does no harm. Matching the floor made the pair look like a phone's own menu bars. */
function drawCeiling(ctx: Ctx, room: Room, p: Palette, dark: boolean, x0: number, x1: number, y0: number): void {
  const w = x1 - x0 + 1;
  if (room.theme === 'greenhouse') {
    // The roof is glass too, so there's only a beam to show how high a plane can go.
    ctx.fillStyle = glassFrame(p, dark);
    ctx.fillRect(x0, CEILING - 14, w, 16);
    return;
  }
  const timber = room.theme === 'attic';
  ctx.fillStyle = timber ? p.decor : p.decor2;
  ctx.fillRect(x0, y0, w, CEILING - y0);
  if (timber) return;
  // A moulding, with a tooth every so often.
  ctx.fillStyle = blend(p.decor2, p.decor, 0.5);
  ctx.fillRect(x0, CEILING - 5, w, 5);
  ctx.fillStyle = p.decor2;
  for (let i = Math.floor(x0 / 30); i * 30 < x1; i++) ctx.fillRect(i * 30, CEILING, 17, 8);
  ctx.fillStyle = p.decor;
  ctx.fillRect(x0, CEILING - 9, w, 4);
}

/** Bold, as touching it ends the run. What it's made of goes by with the room. */
function drawFloor(ctx: Ctx, room: Room, p: Palette, x0: number, x1: number, y1: number): void {
  const w = x1 - x0 + 1;
  const { theme } = room;
  const light = blend(p.floor, '#ffffff', 0.16);
  const deep = blend(p.floor, INK, 0.22);
  ctx.fillStyle = p.floor;
  ctx.fillRect(x0, FLOOR, w, y1 - FLOOR);
  const across = (spacing: number, each: (x: number, i: number) => void, shift = 0) => {
    for (let i = Math.floor((x0 - shift) / spacing) - 1; i * spacing + shift < x1; i++) each(i * spacing + shift, i);
  };
  if (TILED.includes(theme)) {
    // Tiles, seen from low down.
    ctx.fillStyle = light;
    for (let y = FLOOR, row = 0; y < y1; y += 22, row++) across(92, (x, i) => (i + row) % 2 === 0 && ctx.fillRect(x, y, 92, 22));
    ctx.fillStyle = deep;
    ctx.fillRect(x0, FLOOR, w, 3);
  } else if (theme === 'greenhouse') {
    // Earth, with pebbles in it and shoots coming up.
    ctx.fillStyle = light;
    for (let y = FLOOR + 10; y < y1; y += 17) across(47, (x, i) => circle(ctx, x + ((i * 29 + y) % 31), y + ((i * 13) % 7), 2.5 + (((i * 7) % 3) + 3) % 3), (y * 3) % 47);
    ctx.fillStyle = p.floor;
    across(64, (x, i) => {
      const at = x + ((i * 23) % 40);
      polygon(ctx, [[at - 5, FLOOR + 1], [at - 8, FLOOR - 9], [at, FLOOR - 3], [at + 7, FLOOR - 11], [at + 5, FLOOR + 1]]);
    });
  } else if (theme === 'bedroom' || theme === 'playroom') {
    // Deep carpet, with a tufted edge.
    across(15, (x) => circle(ctx, x, FLOOR + 2, 8.5));
    ctx.fillStyle = light;
    for (let y = FLOOR + 11; y < y1; y += 14) across(30, (x) => ctx.fillRect(x, y, 9, 4), (y % 28) - 11);
  } else if (theme === 'garage') {
    // Slabs of concrete, with stains that never came out.
    ctx.fillStyle = light;
    ctx.fillRect(x0, FLOOR, w, 6);
    ctx.fillStyle = blend(p.floor, INK, 0.1);
    across(410, (x, i) => {
      oval(ctx, x + 130 + ((i * 53) % 90), FLOOR + 34, 58, 9);
      oval(ctx, x + 196 + ((i * 53) % 90), FLOOR + 48, 20, 4);
    });
    ctx.fillStyle = deep;
    across(300, (x) => ctx.fillRect(x, FLOOR, 6, y1 - FLOOR));
  } else if (theme === 'gym' || theme === 'office' || theme === 'workshop') {
    // Mats, butted together.
    ctx.fillStyle = light;
    ctx.fillRect(x0, FLOOR, w, 5);
    ctx.fillStyle = deep;
    across(210, (x) => ctx.fillRect(x, FLOOR, 5, y1 - FLOOR));
    for (let y = FLOOR + 12; y < y1; y += 13) across(35, (x) => ctx.fillRect(x, y, 5, 5), 15 + (y % 26));
  } else {
    // Floorboards.
    ctx.fillStyle = light;
    ctx.fillRect(x0, FLOOR, w, 4);
    ctx.fillStyle = deep;
    for (let y = FLOOR, row = 0; y < y1; y += 20, row++) {
      if (row > 0) ctx.fillRect(x0, y, w, 3);
      across(170, (x, i) => {
        ctx.fillRect(x, y + 4, 4, 16);
        // Nails either side of the join, and a bit of grain.
        for (const dx of [-9, 10]) ctx.fillRect(x + dx, y + 10, 4, 4);
        ctx.fillRect(x + 48 + ((i * 31) % 40), y + 11, 34, 3);
      }, (row % 2) * 85);
    }
  }
}
