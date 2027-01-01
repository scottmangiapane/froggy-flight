import type { Door } from '../world/furniture.ts';
import { CEILING, FLOOR, WALL_WIDTH } from '../world/space.ts';
import { SHELTER, skyFlash, updraft, updraftAge, updraftWarning } from '../world/weather.ts';
import { type Room, roomAt, type World } from '../world/world.ts';
import { blend, type Palette, paletteFor } from './palettes.ts';
import { box, circle, type Ctx, drawGlow, line, type Point, polygon } from './shapes.ts';
import { softAir } from './soft.ts';

/** The stormy garden between houses, and their front doors. */

/** Always the same number from 0 to 1 for the same i. */
const evenly = (i: number) => (((i * 0.7549) % 1) + 1) % 1;

/** Which numbered things are in view, when there's one every so often. */
function* spaced(from: number, to: number, spacing: number): Generator<[i: number, x: number]> {
  for (let i = Math.floor(from / spacing) - 1; i * spacing < to + spacing; i++) yield [i, i * spacing];
}

/** The neighbours, whose lights are mostly on. They're shifted along by so much. */
function drawHouses(ctx: Ctx, x0: number, x1: number, shift: number, ground: number, colors: { house: string; lamplight: string; unlit: string }): void {
  for (const [i, x] of spaced(x0 - shift, x1 - shift, 360)) {
    const at = x + shift + evenly(i) * 90;
    const w = 130 + evenly(i * 5) * 50;
    const h = 120 + evenly(i * 7) * 60;
    ctx.fillStyle = colors.house;
    ctx.fillRect(at, ground - h, w, h);
    ctx.fillRect(at + w * 0.68, ground - h - 62, 20, 50);
    polygon(ctx, [[at - 16, ground - h], [at + w / 2, ground - h - 66], [at + w + 16, ground - h]]);
    for (const [k, dx] of [0.2, 0.62].entries()) {
      ctx.fillStyle = evenly(i * 11 + k * 3) < 0.6 ? colors.lamplight : colors.unlit;
      ctx.fillRect(at + w * dx, ground - h + 22, 26, 30);
    }
  }
}

function drawFence(ctx: Ctx, x0: number, x1: number, shift: number, ground: number, color: string): void {
  ctx.fillStyle = color;
  for (const dy of [82, 40]) ctx.fillRect(x0, ground - dy, x1 - x0 + 1, 9);
  for (const [, x] of spaced(x0 - shift, x1 - shift, 38)) {
    ctx.fillRect(x + shift, ground - 96, 17, 96);
    polygon(ctx, [[x + shift, ground - 95], [x + shift + 8.5, ground - 108], [x + shift + 17, ground - 95]]);
  }
}

/** The colour of lightning: a cold, pale blue. */
export const FLASH = '#dbe8ff';

/** A bolt that fades along with its flash. */
export function drawBolt(ctx: Ctx, x: number, y: number, flash: number): void {
  if (flash === 0) return;
  ctx.save();
  ctx.fillStyle = FLASH;
  ctx.globalAlpha = Math.min(1, flash * 2);
  polygon(ctx, [[x, y], [x + 36, y], [x + 16, y + 92], [x + 42, y + 92], [x - 20, y + 245], [x - 2, y + 122], [x - 26, y + 122]]);
  ctx.restore();
}

/** The same street, seen from indoors through a window. Sway is how far the wind bends the trees. */
export function drawView(ctx: Ctx, x0: number, x1: number, ground: number, left: number, sky: string, flash: number, sway: number): void {
  const shade = (dark: number) => blend(blend(sky, '#141c3c', dark), FLASH, flash * 0.3);
  const far = left * 0.75;
  ctx.fillStyle = shade(0.2);
  for (const [i, x] of spaced(x0 - far, x1 - far, 300)) circle(ctx, x + far, ground + 120 + (i & 1) * 35, 270);
  const street = left * 0.6;
  drawHouses(ctx, x0, x1, street, ground, { house: shade(0.42), lamplight: blend('#ffe6a3', sky, 0.25), unlit: shade(0.24) });
  // A tree in each gap between them.
  for (const [i, x] of spaced(x0 - street, x1 - street, 360)) {
    const at = x + street + 315 + evenly(i) * 30;
    const h = 150 + evenly(i * 13) * 60;
    ctx.fillStyle = shade(0.55);
    polygon(ctx, [[at - 8, ground], [at - 5 + sway * 0.6, ground - h], [at + 5 + sway * 0.6, ground - h], [at + 8, ground]]);
    for (const [dx, dy, r] of [[-26, 0, 34], [24, -6, 36], [-4, -36, 38]] as const) circle(ctx, at + dx + sway, ground - h + dy, r);
  }
  drawFence(ctx, x0, x1, left * 0.45, ground, shade(0.3));
}

/** The colour of the night beyond a wall of glass. Mostly blue, as any more of a yellow room's own colour makes it muddy. */
export const glassSky = (p: Palette, dark: boolean): string => blend(p.decor2, dark ? '#1f2a52' : '#7385ba', dark ? 0.5 : 0.8);

/** The storm as seen through a wall of glass. Paler than being out in it, so what's indoors stands out. */
export function drawGlasshouse(ctx: Ctx, p: Palette, [x0, x1, y0]: [number, number, number], left: number, right: number, dark: boolean, time: number, now: number): void {
  const flash = skyFlash(now);
  const night = glassSky(p, dark);
  const sky = blend(night, FLASH, flash * 0.3);
  ctx.fillStyle = sky;
  ctx.fillRect(x0, y0, x1 - x0 + 1, FLOOR - y0);
  ctx.fillStyle = blend(sky, '#1d2647', 0.2);
  ctx.fillRect(x0, y0, x1 - x0 + 1, CEILING - 12 - y0);
  drawBolt(ctx, left + 300 + ((Math.floor(now / 7.3) * 197) % 700), CEILING + 20, flash);
  const cloud = left * 0.85;
  for (const [i, x] of spaced(x0 - cloud, x1 - cloud, 150)) circle(ctx, x + cloud + Math.sin(time * 0.25 + i) * 12, CEILING - 12 + evenly(i) * 14, 76 + evenly(i * 3) * 18);
  drawView(ctx, x0, x1, FLOOR, left, blend(night, '#ffffff', dark ? 0 : 0.12), flash, Math.sin(time * 1.6) * 5);

  // Rain beyond the glass, then drops running down it.
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'butt';
  ctx.lineWidth = 3;
  ctx.globalAlpha = dark ? 0.16 : 0.3;
  const height = FLOOR - y0;
  const span = right - left + 160;
  for (let i = 0; i < 44; i++) {
    const u = (time * (1.4 + evenly(i * 3) * 0.5) + i * 0.381) % 1;
    const drift = i * 137.3 + u * 110 - left * 0.4;
    const x = left - 80 + (((drift % span) + span) % span);
    if (x < x0 || x > x1 - 9) continue;
    const y = y0 + u * (height - 27);
    line(ctx, [[x, y], [x + 9, y + 27]]);
  }
  ctx.fillStyle = '#ffffff';
  for (const [i, x] of spaced(x0, x1, 74)) {
    const at = x + evenly(i) * 50;
    const u = (time * (0.1 + evenly(i * 3) * 0.12) + evenly(i * 7)) % 1;
    const y = y0 + u * (height - 10);
    const trail = 18 + evenly(i * 5) * 30;
    ctx.fillRect(at - 1.5, y - trail, 3, trail);
    circle(ctx, at, y, 4);
  }
  ctx.globalAlpha = 1;
}

/** A stormy night over somebody's garden. The nearer something is, the faster it goes by. */
export function drawOutside(ctx: Ctx, room: Room, p: Palette, [x0, x1, y0, y1]: [number, number, number, number], left: number, time: number, now: number): void {
  const flash = skyFlash(now);
  const lit = (color: string) => blend(color, FLASH, flash * 0.3);
  ctx.fillStyle = lit(p.wall);
  ctx.fillRect(x0, y0, x1 - x0 + 1, y1 - y0);

  drawBolt(ctx, left + 300 + ((Math.floor(now / 7.3) * 197) % 700), CEILING + 40, flash);

  // Low cloud, which is as high as a paper plane can go.
  const sky = left * 0.8;
  ctx.fillStyle = lit(blend(p.wall, p.solid, 0.3));
  ctx.fillRect(x0, y0, x1 - x0 + 1, CEILING - 12 - y0);
  for (const [i, x] of spaced(x0 - sky, x1 - sky, 150)) {
    circle(ctx, x + sky + Math.sin(time * 0.25 + i) * 12, CEILING - 12 + evenly(i) * 14, 76 + evenly(i * 3) * 18);
  }

  // Hills, then the neighbours, still up.
  const far = left * 0.6;
  ctx.fillStyle = lit(blend(p.wall, p.decor, 0.6));
  for (const [i, x] of spaced(x0 - far, x1 - far, 380)) circle(ctx, x + far, FLOOR + 150 + (i & 1) * 45, 330);
  const street = left * 0.4;
  drawHouses(ctx, x0, x1, street, FLOOR, { house: lit(p.decor), lamplight: blend(p.accent, p.decor, 0.45), unlit: lit(p.decor2) });

  // A picket fence.
  drawFence(ctx, x0, x1, 0, FLOOR, lit(p.decor2));

  // Grass, leaning with the wind.
  ctx.fillStyle = lit(p.floor);
  ctx.fillRect(x0, FLOOR, x1 - x0 + 1, y1 - FLOOR);
  const stir = updraftWarning(now) + updraft(now);
  for (const [i, x] of spaced(x0, x1, 27)) {
    const lean = 7 + Math.sin(time * 3 + i) * 3 + Math.sin(time * 21 + i * 2) * 4 * stir;
    const h = 13 + evenly(i) * 13;
    polygon(ctx, [[x - 6, FLOOR + 1], [x + lean, FLOOR - h], [x + 6, FLOOR + 1]]);
  }

  // The updraft's haze goes behind everything, unlike the rest of it.
  const w = room.x1 - SHELTER - room.x0;
  // Rounded, as each different fade is kept for good.
  const right = Math.round(15000 / w) / 50;
  softAir(ctx, [room.x0, CEILING, w, FLOOR - CEILING], 0.22 * updraft(now), { left: 0, right, top: 0.25, bottom: 0.05 });
}

/** A front door standing open, with the light on. The wall it's in is drawn apart. */
export function drawDoor(ctx: Ctx, o: Door, world: World): void {
  const { out } = o;
  const p = paletteFor(roomAt(world, o.x + WALL_WIDTH / 2 + out * 60).palette);
  const house = paletteFor(roomAt(world, o.x + WALL_WIDTH / 2 - out * 60).palette);
  const edge = out > 0 ? o.x + WALL_WIDTH : o.x;
  /** So far away from the wall, on the outside. */
  const at = (away: number) => edge + out * away;
  ctx.save();
  // Light pours out of it and onto the grass. It's the brightest thing in view, as that's where everyone flies.
  ctx.save();
  ctx.beginPath();
  ctx.rect(Math.min(edge, at(420)), o.y, 420, FLOOR - o.y);
  ctx.clip();
  drawGlow(ctx, edge, (o.y + FLOOR) / 2, (FLOOR - o.y) / 2, '#ffe6a3');
  ctx.fillStyle = '#ffe6a3';
  for (const [reach, alpha] of [[340, 0.2], [190, 0.22]] as const) {
    ctx.globalAlpha = alpha;
    polygon(ctx, [[edge, o.y], [at(reach), FLOOR], [edge, FLOOR]]);
  }
  ctx.restore();

  // The opening, as deep as the wall. It's lit up, and has no bricks, so it can't be taken for more wall.
  ctx.fillStyle = blend('#ffe6a3', '#ffffff', 0.25);
  ctx.fillRect(o.x, o.y, WALL_WIDTH, FLOOR - o.y);
  ctx.fillStyle = blend('#ffe6a3', '#ffb347', 0.35);
  ctx.fillRect(o.x, o.y, WALL_WIDTH, 9);
  // The doorstep runs under both.
  ctx.fillStyle = blend(p.decor2, '#ffffff', 0.25);
  box(ctx, Math.min(at(-WALL_WIDTH), at(142)), FLOOR - 4, WALL_WIDTH + 142, 14, 3);
  ctx.fill();

  /** The door itself. It always opens away from the plane: swung towards it, it looked shut. */
  const drawSwungDoor = () => {
    const hinge = o.x + WALL_WIDTH;
    const beyond = roomAt(world, hinge + 60);
    const { wall } = paletteFor(beyond.palette, beyond.dark);
    const slab = (from: number, to: number, top: number, bottom: number): Point[] => {
      const slope = (away: number) => (away / 128) * 12;
      return [[hinge + from, top + slope(from)], [hinge + to, top + slope(to)], [hinge + to, bottom - slope(to)], [hinge + from, bottom - slope(from)]];
    };
    ctx.fillStyle = blend(house.accent, wall, 0.5);
    polygon(ctx, slab(0, 128, o.y + 2, FLOOR));
    ctx.fillStyle = blend(house.accent, wall, 0.72);
    polygon(ctx, slab(20, 108, o.y + 178, FLOOR - 28));
    ctx.fillStyle = blend('#ffe6a3', wall, 0.35);
    for (const from of [22, 68]) polygon(ctx, slab(from, from + 38, o.y + 26, o.y + 108));
    ctx.fillStyle = blend('#ffd43b', wall, 0.4);
    box(ctx, hinge + 44, o.y + 138, 40, 10, 4);
    ctx.fill();
    circle(ctx, hinge + 116, o.y + 172, 7);

    // Its frame, and the hinges that hold it there.
    ctx.fillStyle = blend('#fff8e6', p.wall, 0.3);
    ctx.fillRect(Math.min(at(-7), at(5)), o.y, 12, FLOOR - o.y);
    ctx.fillStyle = p.solid;
    for (const y of [o.y + 34, o.y + 165, FLOOR - 50]) {
      box(ctx, hinge - 5, y, 24, 11, 4);
      ctx.fill();
    }

    // Doormat.
    ctx.fillStyle = blend(house.floor, p.wall, 0.3);
    box(ctx, Math.min(at(14), at(120)), FLOOR - 5, 106, 8, 3);
    ctx.fill();
  };
  /** A garage's door rolls up instead, and has a drive. */
  const drawDrive = () => {
    ctx.fillStyle = blend(p.decor2, '#ffffff', 0.12);
    polygon(ctx, [[edge, FLOOR - 4], [at(330), FLOOR - 4], [at(372), FLOOR + 8], [edge, FLOOR + 8]]);
    ctx.fillStyle = p.decor;
    for (const away of [110, 220]) ctx.fillRect(at(away), FLOOR - 4, 4, 12);
    // The rail it runs in, as pale as any other doorframe.
    ctx.fillStyle = blend('#fff8e6', p.wall, 0.3);
    ctx.fillRect(Math.min(at(-7), at(5)), o.y, 12, FLOOR - o.y);
  };
  if (roomAt(world, o.x + WALL_WIDTH / 2 - out * 60).theme === 'garage') drawDrive();
  else drawSwungDoor();

  // Roof. There's no lamp over the door, as people flew at that instead.
  ctx.fillStyle = house.floor;
  polygon(ctx, [[at(-WALL_WIDTH), CEILING - 54], [at(96), CEILING + 14], [at(96), CEILING + 28], [at(-WALL_WIDTH), CEILING + 28]]);
  ctx.restore();
}

/** The wall of a house, seen end on. */
export function drawBricks(ctx: Ctx, x: number, y: number, h: number, p: Palette): void {
  ctx.fillStyle = blend(p.solid, '#ffffff', 0.17);
  for (let row = 0; row * 18 < h - 24; row++) {
    const wide = row % 2 === 0;
    ctx.fillRect(x + 4, y + 4 + row * 18, wide ? 16 : 7, 12);
    ctx.fillRect(x + (wide ? 23 : 14), y + 4 + row * 18, wide ? 7 : 16, 12);
  }
}

/** Rain and wind, in front of everything. */
export function drawWeather(ctx: Ctx, room: Room, [left, right, top]: [number, number, number], time: number, now: number): void {
  const x0 = Math.max(room.x0, left - 20);
  const x1 = Math.min(room.x1, right + 20);
  const height = FLOOR - CEILING;
  const power = updraft(now);
  const calm = room.x1 - SHELTER;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, top, x1 - x0, FLOOR - top);
  ctx.clip();

  // Rain, on its own way down as the plane goes through it.
  ctx.strokeStyle = '#a9c8ff';
  // Round ends on this many see-through lines are too slow for phones.
  ctx.lineCap = 'butt';
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.5;
  const span = right - left + 160;
  // It falls from above whatever's in view, however much sky that is, and is just as fast and thick on any screen.
  const fall = FLOOR - top + 30;
  const taller = fall / 534;
  for (let i = 0; i < Math.round(64 * taller); i++) {
    const u = ((time * (1.5 + evenly(i * 3) * 0.5)) / taller + i * 0.381) % 1;
    const drift = i * 137.3 + u * 130 * taller - left * 1;
    const x = left - 80 + (((drift % span) + span) % span);
    const y = top - 30 + u * fall;
    line(ctx, [[x, y], [x + 9, y + 27]]);
  }

  ctx.lineCap = 'round';
  ctx.strokeStyle = '#ffffff';
  // The tailwind.
  ctx.lineWidth = 4;
  for (const [i, x] of spaced(x0, x1, 290)) {
    const u = (time * 0.7 + evenly(i)) % 1;
    const y = CEILING + 70 + evenly(i * 3) * (height - 190);
    ctx.globalAlpha = 0.4 * Math.sin(u * Math.PI) * (1 - power);
    ctx.beginPath();
    for (let k = 0; k <= 6; k++) ctx.lineTo(x + u * 260 + k * 14, y + Math.sin(k * 0.7 + i) * 6);
    ctx.stroke();
  }

  // The updraft.
  if (power > 0) {
    ctx.lineWidth = 5;
    for (const [i, x] of spaced(x0, Math.min(x1, calm - 190), 125)) {
      if (x > calm - 120) continue;
      const u = (time * 1.3 + evenly(i)) % 1;
      const y = FLOOR - 20 - u * (height - 130);
      ctx.globalAlpha = 0.85 * power * Math.sin(u * Math.PI);
      ctx.beginPath();
      for (let k = 0; k <= 6; k++) ctx.lineTo(x + Math.sin(k * 0.6 + i) * 9, y - k * 14);
      ctx.stroke();
    }
  }

  // Leaves tremble on the grass, whirl up, then flutter down again.
  ctx.globalAlpha = 1;
  const age = updraftAge(now);
  const warning = updraftWarning(now);
  for (const [i, x] of spaced(x0, x1, 88)) {
    if (x > calm - 60) continue;
    const most = 130 + evenly(i * 7) * 330;
    const up = age <= 0 ? 0 : Math.sin(Math.min(1, age * (1.05 + evenly(i) * 0.25)) ** 0.7 * Math.PI);
    const flying = Math.min(1, up * 6);
    ctx.save();
    ctx.translate(x + Math.sin(age * 9 + i) * 34 * flying, FLOOR - 5 - most * up - Math.abs(Math.sin(now * 23 + i)) * 7 * warning);
    ctx.rotate(Math.sin(i * 3) + age * 9 * flying * (i % 2 ? 1 : -1) + Math.sin(now * 31 + i) * 0.35 * warning);
    ctx.fillStyle = ['#e9a23b', '#d9643a', '#c9c04a'][((i % 3) + 3) % 3]!;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.quadraticCurveTo(0, -9, 10, 0);
    ctx.quadraticCurveTo(0, 9, -10, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
