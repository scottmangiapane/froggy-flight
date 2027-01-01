import { scatter } from '../../maths.ts';
import type { Solid } from '../../world/furniture.ts';
import { CEILING, FLOOR } from '../../world/space.ts';
import { blend, INK, night, type Palette } from '../palettes.ts';
import { box, circle, type Ctx, drawGlow, FONT, line, oval, type Point, polygon } from '../shapes.ts';
import type { SolidArt } from './kit.ts';
import { drawScreen } from './screens.ts';

/** Furniture for workshops, gyms and offices. */

/** Some crates say which way up they go, and some say there's glass inside. */
function drawStamp(ctx: Ctx, s: Solid, p: Palette): void {
  const which = Math.floor(scatter(Math.round(s.x + s.y * 3)) * 4);
  if (which > 1) return;
  const [x, y] = [s.x + s.w / 2, s.y + s.h / 2];
  ctx.fillStyle = p.accent;
  ctx.fillRect(x - 17, y - 20, 34, 40);
  ctx.fillStyle = p.solid;
  if (which === 0) {
    for (const dx of [-8, 8]) {
      polygon(ctx, [[x + dx - 7, y - 2], [x + dx, y - 13], [x + dx + 7, y - 2]]);
      ctx.fillRect(x + dx - 2, y - 3, 4, 15);
    }
    return;
  }
  polygon(ctx, [[x - 10, y - 14], [x + 10, y - 14], [x + 7, y - 1], [x + 2, y + 3], [x - 2, y + 3], [x - 7, y - 1]]);
  ctx.fillRect(x - 2, y, 4, 12);
  ctx.fillRect(x - 8, y + 11, 16, 3);
}

/** Workshops, gyms, offices and garages. */
export const WORK_SOLIDS = {
  crate(ctx, s, { p }) {
    box(ctx, s.x + 1, s.y + 1, s.w - 2, s.h - 2, 6);
    ctx.fill();
    ctx.fillStyle = p.accent;
    for (let i = 0; i < 3; i++) ctx.fillRect(s.x + 9, s.y + 10 + i * 19, s.w - 18, 14);
    drawStamp(ctx, s, p);
  },
  carton(ctx, s, { p, dark, time }) {
    drawCarton(ctx, s, p, dark, time);
  },
  rack(ctx, s, { p }) {
    // A frame with rows of dumbbells.
    ctx.fillRect(s.x, s.y, 12, s.h);
    ctx.fillRect(s.x + s.w - 12, s.y, 12, s.h);
    const colors = [p.accent, p.bright];
    for (let y = s.y + 54, row = 0; y < FLOOR; y += 62, row++) {
      ctx.fillStyle = p.solid;
      box(ctx, s.x, y - 4, s.w, 14, 4);
      ctx.fill();
      const count = Math.floor((s.w - 30) / 66);
      const pitch = (s.w - 24) / count;
      for (let i = 0; i < count; i++) {
        const x = s.x + 12 + pitch * (i + 0.5);
        ctx.fillStyle = p.solid;
        ctx.fillRect(x - 14, y - 26, 28, 8);
        ctx.fillStyle = colors[(i + row) % 2]!;
        for (const end of [-26, 10]) {
          box(ctx, x + end, y - 41, 16, 37, 5);
          ctx.fill();
        }
      }
    }
  },
  bin(ctx, s, { p }) {
    polygon(ctx, [[s.x, s.y], [s.x + s.w, s.y], [s.x + s.w - 8, FLOOR], [s.x + 8, FLOOR]]);
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 3;
    for (let i = 1; i < 5; i++) line(ctx, [[s.x + i * 11, s.y + 14], [s.x + 8 + i * 8, FLOOR - 7]]);
    ctx.fillStyle = p.solid;
    box(ctx, s.x - 3, s.y, s.w + 6, 9, 4);
    ctx.fill();
  },
  monitor(ctx, s, { dark, time }) {
    ctx.fillRect(s.x + s.w / 2 - 7, s.y + s.h - 26, 14, 22);
    box(ctx, s.x + s.w / 2 - 30, s.y + s.h - 7, 60, 7, 3);
    ctx.fill();
    box(ctx, s.x, s.y, s.w, s.h - 22, 8);
    ctx.fill();
    if (dark) drawGlow(ctx, s.x + s.w / 2, s.y + 45, 150, '#a5e8ff');
    drawScreen(ctx, [s.x + 7, s.y + 7, s.w - 14, s.h - 36], 'computer', s.look ?? 0, time);
  },
  printer(ctx, s, { p, dark }) {
    box(ctx, s.x, s.y, s.w, s.h, [12, 12, 5, 5]);
    ctx.fill();
    ctx.fillStyle = p.accent;
    box(ctx, s.x + 8, s.y + 26, s.w - 16, 12, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    if (dark) ctx.fillStyle = p.decor2;
    ctx.fillRect(s.x + 24, s.y + 31, s.w - 48, 11);
  },
  filing(ctx, s, { p }) {
    box(ctx, s.x + 1, s.y, s.w - 2, s.h, [8, 8, 0, 0]);
    ctx.fill();
    for (let y = s.y + 9; y + 60 < FLOOR; y += 72) {
      ctx.fillStyle = p.accent;
      box(ctx, s.x + 9, y, s.w - 18, 63, 5);
      ctx.fill();
      ctx.fillStyle = p.solid;
      box(ctx, s.x + s.w / 2 - 15, y + 32, 30, 7, 3);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      ctx.fillRect(s.x + s.w / 2 - 12, y + 12, 24, 12);
    }
  },
  cooler(ctx, s, { p, dark, time }) {
    box(ctx, s.x, s.y + 92, s.w, s.h - 92, [8, 8, 4, 4]);
    ctx.fill();
    ctx.fillStyle = dark ? '#33507f' : '#6cc4f5';
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 5;
    box(ctx, s.x + 5, s.y + 3, s.w - 10, 80, [20, 20, 10, 10]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = p.solid;
    ctx.fillRect(s.x + 20, s.y + 80, s.w - 40, 16);
    // Glug.
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.8;
    for (let i = 0; i < 3; i++) {
      const u = (time * 0.5 + i * 0.37) % 1;
      circle(ctx, s.x + 24 + i * 11, s.y + 74 - u * 56, 3 + i);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.accent;
    box(ctx, s.x + 14, s.y + 112, s.w - 28, 34, 5);
    ctx.fill();
  },
  cabinet(ctx, s, { p }) {
    box(ctx, s.x, s.y, s.w, s.h, s.y === CEILING ? [0, 0, 10, 10] : [10, 10, 0, 0]);
    ctx.fill();
    ctx.fillStyle = p.accent;
    const door = (s.w - 36) / 2;
    for (const x of [s.x + 12, s.x + 24 + door]) {
      box(ctx, x, s.y + 12, door, s.h - 24, 6);
      ctx.fill();
    }
    ctx.fillStyle = p.bright;
    for (const x of [-14, 14]) circle(ctx, s.x + s.w / 2 + x, s.y + s.h / 2, 5);
  },
  fan(ctx, s, { p, time }) {
    const r = s.w / 2;
    const x = s.x + r;
    const y = s.y + r;
    ctx.fillRect(x - 6, y, 12, r + 14);
    circle(ctx, x, y, r);
    ctx.fillStyle = p.accent;
    for (let i = 0; i < 3; i++) {
      const a = time * 13 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * 19, y + Math.sin(a) * 19, 18, 11, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    circle(ctx, x, y, 7);
  },
} satisfies SolidArt;

const LABELS = ['XMAS', 'MISC', 'MISC 2', 'FRAGILE'] as const;
const LIGHTS = ['#ff4d4d', '#ffd43b', '#51cf66', '#4dabf7'] as const;

/** A cardboard box that nobody has opened in years. */
export function drawCarton(ctx: Ctx, s: Solid, p: Palette, dark: boolean, time: number): void {
  const card = night('#c98f55', dark);
  ctx.fillStyle = p.solid;
  box(ctx, s.x, s.y, s.w, s.h, 5);
  ctx.fill();
  ctx.fillStyle = card;
  ctx.fillRect(s.x + 4, s.y + 4, s.w - 8, s.h - 8);
  ctx.fillStyle = night('#e3b981', dark);
  ctx.fillRect(s.x + s.w / 2 - 9, s.y + 4, 18, s.h * 0.3);
  ctx.fillRect(s.x + 4, s.y + 4, s.w - 8, 7);
  const label = LABELS[(s.look ?? 0) % LABELS.length]!;
  ctx.fillStyle = dark ? '#8e98d8' : '#5a3a1e';
  ctx.font = `900 19px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, s.x + s.w / 2, s.y + s.h * 0.62);
  if (label !== 'XMAS') return;
  // The lights were never switched off.
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 3;
  ctx.lineCap = 'butt';
  const at = (u: number): Point => [s.x + 10 + u * (s.w - 20), s.y + 12 + 34 * u * (1 - u) + Math.sin(u * 9) * 2];
  line(ctx, Array.from({ length: 11 }, (_, i) => at(i / 10)));
  for (let i = 0; i < 5; i++) {
    const [x, y] = at(0.08 + i * 0.21);
    const lit = Math.floor(time * 1.6 + i) % 2 === 0;
    if (lit && dark) drawGlow(ctx, x, y + 4, 26, LIGHTS[i % 4]!);
    ctx.fillStyle = lit ? LIGHTS[i % 4]! : blend(LIGHTS[i % 4]!, INK, 0.6);
    oval(ctx, x, y + 5, 4, 6);
  }
}
