import { scatter } from '../../maths.ts';
import type { Solid } from '../../world/furniture.ts';
import { CEILING, FLOOR } from '../../world/space.ts';
import { FROG } from '../frog.ts';
import { blend, type Palette } from '../palettes.ts';
import type { Wake } from '../scene.ts';
import { box, circle, type Ctx, drawGlow, line, polygon } from '../shapes.ts';
import type { SolidArt } from './kit.ts';
import { drawScreen } from './screens.ts';

/** Furniture for living rooms, bedrooms and libraries. */

/** One ornament: books, vase, globe, trophy, picture or cactus. */
function drawTrinket(ctx: Ctx, s: Solid, p: Palette, rock: number): void {
  ctx.save();
  ctx.translate(s.x + s.w / 2, s.y + s.h);
  ctx.rotate(rock * 0.14);
  const { w, h } = s;
  switch (s.look) {
    case 0:
      for (const [i, color] of [p.accent, p.solid, p.bright].entries()) {
        ctx.fillStyle = color;
        box(ctx, -w / 2 + i * 4, -h / 3 - (i * h) / 3, w - i * 8, h / 3, 3);
        ctx.fill();
      }
      break;
    case 1:
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.34, w / 2, h * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-6, -h, 12, h * 0.5);
      ctx.fillStyle = p.solid;
      box(ctx, -10, -h, 20, 6, 3);
      ctx.fill();
      break;
    case 2:
      ctx.fillStyle = p.solid;
      box(ctx, -13, -6, 26, 6, 3);
      ctx.fill();
      circle(ctx, 0, -h + 22, 22);
      ctx.fillStyle = p.bright;
      circle(ctx, 0, -h + 22, 17);
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.ellipse(-4, -h + 18, 9, 6, 0.6, 0, Math.PI * 2);
      ctx.fill();
      circle(ctx, 8, -h + 29, 5);
      ctx.fillStyle = p.solid;
      ctx.fillRect(-3, -9, 6, 6);
      break;
    case 3:
      ctx.fillStyle = p.solid;
      box(ctx, -12, -9, 24, 9, 2);
      ctx.fill();
      ctx.fillRect(-3, -20, 6, 14);
      ctx.fillStyle = p.accent;
      box(ctx, -w / 2 + 4, -h, w - 8, h * 0.6, [3, 3, 13, 13]);
      ctx.fill();
      ctx.fillStyle = p.bright;
      circle(ctx, 0, -h + 11, 5);
      break;
    case 4:
      ctx.fillStyle = p.solid;
      box(ctx, -w / 2, -h, w, h, 4);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      ctx.fillRect(-w / 2 + 6, -h + 6, w - 12, h - 12);
      ctx.fillStyle = FROG;
      circle(ctx, 0, -h / 2 + 5, 9);
      circle(ctx, -6, -h / 2 - 4, 4.5);
      circle(ctx, 6, -h / 2 - 4, 4.5);
      break;
    default:
      ctx.fillStyle = blend(p.accent, '#2f9e5a', 0.75);
      box(ctx, -8, -h, 16, h - 10, 8);
      ctx.fill();
      box(ctx, -15, -h + 14, 8, 15, 4);
      ctx.fill();
      box(ctx, 7, -h + 8, 8, 15, 4);
      ctx.fill();
      ctx.fillStyle = p.solid;
      polygon(ctx, [[-14, -18], [14, -18], [10, 0], [-10, 0]]);
  }
  ctx.restore();
}

function drawTable(ctx: Ctx, s: Solid, p: Palette, dark: boolean): void {
  ctx.fillStyle = p.solid;
  if (s.look === 1) {
    // Laid for dinner, with a cloth to the floor.
    ctx.fillRect(s.x + 10, s.y + 8, s.w - 20, s.h - 8);
    const cloth = dark ? p.decor2 : '#fff8e6';
    ctx.fillStyle = cloth;
    ctx.fillRect(s.x + 16, s.y + 12, s.w - 32, s.h - 40);
    const count = Math.round((s.w - 32) / 38);
    const step = (s.w - 32) / count;
    for (let i = 0; i < count; i++) circle(ctx, s.x + 16 + (i + 0.5) * step, s.y + s.h - 28, step / 2);
    ctx.fillStyle = p.accent;
    ctx.fillRect(s.x + 16, s.y + s.h - 54, s.w - 32, 9);
    for (let i = 1; i < count; i++) ctx.fillRect(s.x + 14 + i * step, s.y + 18, 4, s.h - 78);
  } else {
    // Drawers, two deep if there's the height.
    ctx.fillRect(s.x + 10, s.y + 8, s.w - 20, s.h - 8);
    const across = Math.max(1, Math.round((s.w - 28) / 95));
    const down = s.h > 130 ? 2 : 1;
    const [w, h] = [(s.w - 28) / across, (s.h - 34) / down];
    for (let i = 0; i < across; i++) {
      for (let k = 0; k < down; k++) {
        const [x, y] = [s.x + 14 + i * w, s.y + 21 + k * h];
        ctx.fillStyle = p.accent;
        box(ctx, x + 4, y + 3, w - 8, h - 6, 5);
        ctx.fill();
        ctx.fillStyle = p.solid;
        box(ctx, x + w / 2 - 14, y + h / 2 - 4, 28, 8, 4);
        ctx.fill();
      }
    }
  }
  ctx.fillStyle = p.solid;
  box(ctx, s.x, s.y, s.w, 17, 8);
  ctx.fill();
}

export const LOUNGE_SOLIDS = {
  table(ctx, s, { p, dark }) {
    drawTable(ctx, s, p, dark);
  },
  bookcase(ctx, s, { p, wake }) {
    drawBookcase(ctx, s, p, wake);
  },
  books(ctx, s, { p, dark, time, wake }) {
    const colors = [p.accent, p.bright, p.solid];
    const count = Math.round(s.h / 26);
    for (let i = 0; i < count; i++) {
      // From the bottom up, swaying more towards the top.
      const y = FLOOR - (i + 1) * 26;
      const lean = (i / count) ** 2 * (Math.sin(time * 1.6 + s.x) * 5 + wake(s.x + s.w / 2, s.y) * 34);
      const inset = scatter(i + (s.look ?? 0)) * 14;
      const x = s.x + inset / 2 + (scatter(i * 3 + (s.look ?? 0)) - 0.5) * 8 + lean;
      const color = colors[(i + (s.look ?? 0)) % 3]!;
      ctx.fillStyle = p.solid;
      box(ctx, x, y, s.w - inset, 26, 6);
      ctx.fill();
      ctx.fillStyle = color === p.solid ? blend(p.solid, '#ffffff', dark ? 0.06 : 0.22) : color;
      box(ctx, x + 3, y + 3, s.w - inset - 6, 20, 4);
      ctx.fill();
      ctx.fillStyle = dark ? '#3a4270' : '#fff8e6';
      ctx.fillRect(x + s.w - inset - 14, y + 7, 11, 12);
    }
  },
  globe(ctx, s, { p, dark, planeX }) {
    drawGlobe(ctx, s, p, dark, planeX);
  },
  clock(ctx, s, { p, dark, time }) {
    const middle = s.x + s.w / 2;
    box(ctx, s.x, s.y + 24, s.w, s.h - 24, [8, 8, 4, 4]);
    ctx.fill();
    polygon(ctx, [[s.x - 6, s.y + 30], [middle - 26, s.y], [middle + 26, s.y], [s.x + s.w + 6, s.y + 30]]);
    ctx.fillStyle = dark ? p.accent : '#fff8e6';
    circle(ctx, middle, s.y + 72, 33);
    // It tells the right time.
    const now = new Date();
    const minutes = now.getMinutes() + now.getSeconds() / 60;
    ctx.strokeStyle = dark ? '#c9d2ff' : p.solid;
    ctx.lineCap = 'round';
    for (const [turn, length, width] of [[(now.getHours() % 12) / 12 + minutes / 720, 16, 6], [minutes / 60, 25, 4]] as const) {
      ctx.lineWidth = width;
      line(ctx, [[middle, s.y + 72], [middle + Math.sin(turn * Math.PI * 2) * length, s.y + 72 - Math.cos(turn * Math.PI * 2) * length]]);
    }
    // The pendulum, behind glass.
    const glass = s.h - 160;
    ctx.fillStyle = blend(p.solid, '#ffffff', dark ? 0.06 : 0.2);
    box(ctx, s.x + 16, s.y + 120, s.w - 32, glass, 8);
    ctx.fill();
    const swing = Math.sin(time * 3.2) * 0.17;
    const drop = glass - 34;
    ctx.strokeStyle = ctx.fillStyle = p.accent;
    ctx.lineWidth = 5;
    line(ctx, [[middle, s.y + 124], [middle + Math.sin(swing) * drop, s.y + 124 + Math.cos(swing) * drop]]);
    circle(ctx, middle + Math.sin(swing) * drop, s.y + 124 + Math.cos(swing) * drop, 14);
  },
  media(ctx, s, { p }) {
    box(ctx, s.x, s.y, s.w, s.h - 8, 6);
    ctx.fill();
    ctx.fillRect(s.x + 16, FLOOR - 10, 12, 10);
    ctx.fillRect(s.x + s.w - 28, FLOOR - 10, 12, 10);
    ctx.fillStyle = p.accent;
    box(ctx, s.x + 10, s.y + 12, 74, s.h - 32, 4);
    ctx.fill();
    box(ctx, s.x + s.w - 84, s.y + 12, 74, s.h - 32, 4);
    ctx.fill();
    // A games console, with its light on.
    ctx.fillStyle = p.decor2;
    box(ctx, s.x + 102, s.y + 34, 66, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#5ad17a';
    circle(ctx, s.x + 158, s.y + 42, 3);
  },
  tv(ctx, s, { dark, time }) {
    ctx.fillRect(s.x + s.w / 2 - 30, s.y + s.h - 14, 60, 14);
    box(ctx, s.x, s.y, s.w, s.h - 10, 9);
    ctx.fill();
    if (dark) drawGlow(ctx, s.x + s.w / 2, s.y + s.h / 2, 190, '#a5e8ff');
    drawScreen(ctx, [s.x + 8, s.y + 8, s.w - 16, s.h - 26], 'television', s.look ?? 0, time);
  },
  /** On a pole from the ceiling, as in a waiting room. */
  hungtv(ctx, s, { dark, time }) {
    // Over the cord it's made with, which would be pale in the dark.
    ctx.fillRect(s.x + s.w / 2 - 8, CEILING, 16, s.y - CEILING + 4);
    box(ctx, s.x, s.y, s.w, s.h, 9);
    ctx.fill();
    if (dark) drawGlow(ctx, s.x + s.w / 2, s.y + s.h / 2, 170, '#a5e8ff');
    drawScreen(ctx, [s.x + 8, s.y + 8, s.w - 16, s.h - 16], 'television', s.look ?? 0, time);
  },
  wardrobe(ctx, s, { p, dark }) {
    box(ctx, s.x, s.y, s.w, s.h - 10, [10, 10, 4, 4]);
    ctx.fill();
    ctx.fillRect(s.x + 12, FLOOR - 12, 18, 12);
    ctx.fillRect(s.x + s.w - 30, FLOOR - 12, 18, 12);
    const door = (s.w - 30) / 2;
    for (const x of [s.x + 11, s.x + 19 + door]) {
      ctx.fillStyle = p.accent;
      box(ctx, x, s.y + 16, door, s.h - 84, 6);
      ctx.fill();
      box(ctx, x, FLOOR - 58, door, 36, 6);
      ctx.fill();
      ctx.fillStyle = p.solid;
      circle(ctx, x + door / 2, FLOOR - 40, 5);
    }
    ctx.fillStyle = p.solid;
    for (const x of [-12, 12]) box(ctx, s.x + s.w / 2 + x - 3, s.y + s.h * 0.4, 6, 34, 3), ctx.fill();
    // A sleeve caught in the door.
    ctx.fillStyle = p.bright;
    if (dark) ctx.fillStyle = p.decor2;
    box(ctx, s.x + s.w / 2 - 7, s.y + s.h * 0.62, 24, 44, [3, 3, 9, 9]);
    ctx.fill();
  },
  shelf(ctx, s, { p }) {
    box(ctx, s.x, s.y, s.w, s.h, 6);
    ctx.fill();
    // Brackets are background.
    ctx.fillStyle = p.decor;
    for (const x of [s.x + 34, s.x + s.w - 34]) polygon(ctx, [[x - 5, s.y + s.h], [x + 5, s.y + s.h], [x + 5, s.y + s.h + 30]]);
  },
  trinket(ctx, s, { p, wake }) {
    drawTrinket(ctx, s, p, wake(s.x, s.y));
  },
} satisfies SolidArt;

/** Rows of books, standing on the floor unless it's been knocked over. */
export function drawBookcase(ctx: Ctx, s: Pick<Solid, 'x' | 'y' | 'w' | 'h'>, p: Palette, wake: Wake): void {
  ctx.fillStyle = p.solid;
  box(ctx, s.x, s.y, s.w, s.h, [10, 10, 0, 0]);
  ctx.fill();
  const colors = [p.accent, p.bright, p.wall];
  for (let y = s.y + 14, row = 0; y + 62 < s.y + s.h; y += 72, row++) {
    for (let x = s.x + 14, i = 0; x + 13 <= s.x + s.w - 12; x += 17, i++) {
      const h = 38 + ((i * 5 + row * 3) % 4) * 6;
      ctx.fillStyle = colors[(i + row) % 3]!;
      // Books rock on their shelf, each a little differently.
      ctx.save();
      ctx.translate(x + 6.5, y + 58);
      ctx.rotate(wake(s.x + i * 9, s.y - 40) * (0.12 + ((i * 3 + row) % 4) * 0.06));
      ctx.fillRect(-6.5, -h, 13, h);
      ctx.restore();
    }
  }
}

/** Continents, as [longitude, latitude, width, height] in turns and fractions of the radius. */
const CONTINENTS = [
  [0.02, -0.42, 0.95, 0.62], [0.09, 0.02, 0.5, 0.4], [0.15, 0.46, 0.55, 0.62], [0.36, -0.5, 0.6, 0.4], [0.47, -0.3, 1.05, 0.66],
  [0.45, 0.28, 0.62, 0.72], [0.62, -0.42, 0.9, 0.5], [0.74, 0.44, 0.66, 0.42], [0.86, -0.12, 0.3, 0.24],
] as const;

/** Spins as the plane goes by. Its angle depends only on where the plane is. */
function drawGlobe(ctx: Ctx, s: Solid, p: Palette, dark: boolean, planeX: number): void {
  const r = s.w / 2;
  const [x, y] = [s.x + r, s.y + r];
  const past = planeX - x + 280;
  const turn = past < 0 ? 0 : 3.5 * (1 - Math.exp(-((past / 420) ** 2)));
  ctx.save();
  // It's a night light as well.
  if (dark) drawGlow(ctx, x, y, r * 1.7, '#8fd0ff');
  ctx.lineCap = 'round';
  ctx.strokeStyle = ctx.fillStyle = p.solid;
  box(ctx, x - 34, y + r + 6, 68, 12, 6);
  ctx.fill();
  // The arm that holds it, from pole to pole.
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(x, y, r + 7, -1.15, 1.99);
  ctx.stroke();
  ctx.translate(x, y);
  ctx.rotate(0.41);
  circle(ctx, 0, 0, r);
  ctx.beginPath();
  ctx.arc(0, 0, r - 4, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = dark ? '#4590cf' : '#5bb8f0';
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.fillStyle = dark ? '#62b27a' : '#6cc56b';
  for (const [lon, lat, w, h] of CONTINENTS) {
    const a = ((((lon + turn) % 1) + 1) % 1) * Math.PI * 2;
    // Only the near side shows, narrowing towards the edges.
    if (Math.cos(a) < -0.25) continue;
    const across = Math.sqrt(1 - lat * lat);
    ctx.beginPath();
    ctx.ellipse(Math.sin(a) * r * across, lat * r, Math.max(1, (w / 2) * r * (0.25 + 0.75 * Math.max(0, Math.cos(a)))), (h / 2) * r, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = dark ? 0.05 : 0.22;
  ctx.beginPath();
  ctx.ellipse(-r * 0.35, -r * 0.45, r * 0.3, r * 0.2, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
