import { clamp } from '../../maths.ts';
import { FLOOR } from '../../world/space.ts';
import { drawNotes } from '../notes.ts';
import { blend } from '../palettes.ts';
import { box, circle, line, polygon } from '../shapes.ts';
import type { SolidArt } from './kit.ts';

/** Furniture for playrooms, music rooms, greenhouses and attics. */

export const PLAY_SOLIDS = {
  piano(ctx, s, { p, dark, time }) {
    // An upright, playing itself.
    box(ctx, s.x, s.y, s.w, s.h, [10, 10, 4, 4]);
    ctx.fill();
    ctx.fillStyle = blend(p.solid, '#ffffff', dark ? 0.06 : 0.16);
    box(ctx, s.x + 14, s.y + 14, s.w - 28, 38, 5);
    ctx.fill();
    box(ctx, s.x + 24, s.y + 92, s.w - 48, s.h - 100, 5);
    ctx.fill();
    const keys = 16;
    const w = (s.w - 16) / keys;
    for (let i = 0; i < keys; i++) {
      const down = Math.sin(time * 5 + i * 2.7) > 0.86;
      ctx.fillStyle = down ? p.accent : dark ? '#8e98d8' : '#ffffff';
      ctx.fillRect(s.x + 8 + i * w, s.y + 62 + (down ? 3 : 0), w - 2, 23);
    }
    ctx.fillStyle = p.solid;
    for (let i = 1; i < keys; i++) if (i % 7 !== 3 && i % 7 !== 0) ctx.fillRect(s.x + 7 + i * w - 4, s.y + 62, 8, 13);
    // Clear of whatever's standing on it.
    drawNotes(ctx, s.x + 40, s.y - 22, time, dark);
  },
  speaker(ctx, s, { p, dark, time }) {
    box(ctx, s.x, s.y, s.w, s.h, 8);
    ctx.fill();
    // The cones thump along.
    const thump = Math.max(0, Math.sin(time * 9)) ** 4;
    const middle = s.x + s.w / 2;
    // The second fills whatever's left above the first, and only the tallest have room for a third.
    const left = s.h - 96;
    const cones = s.h > 232 ? [[s.y + s.h - 62, 42], [s.y + s.h - 148, 34], [s.y + 32, 16]] as const
      : [[s.y + s.h - 56, 40], [s.y + left / 2 + 2, clamp(left / 2 - 10, 10, 34)]] as const;
    for (const [y, r] of cones) {
      ctx.fillStyle = p.accent;
      circle(ctx, middle, y, r);
      ctx.fillStyle = blend(p.solid, '#ffffff', dark ? 0.05 : 0.14);
      circle(ctx, middle, y, r * (0.76 + thump * 0.07));
      ctx.fillStyle = p.accent;
      circle(ctx, middle, y, r * (0.3 + thump * 0.09));
    }
    drawNotes(ctx, middle, s.y - 22, time, dark);
  },
  planter(ctx, s, { p, dark, time }) {
    // A raised bed of vegetables, tops and all, inside its outline.
    box(ctx, s.x, s.y + 6, s.w, s.h - 6, 5);
    ctx.fill();
    ctx.fillStyle = p.accent;
    for (let y = s.y + 34; y < FLOOR - 12; y += 24) {
      box(ctx, s.x + 7, y, s.w - 14, Math.min(19, FLOOR - 6 - y), 3);
      ctx.fill();
    }
    ctx.fillStyle = dark ? '#0f0f24' : '#6b4226';
    ctx.fillRect(s.x + 6, s.y + 14, s.w - 12, 15);
    const crop = (dark ? ['#3a3a5e', '#3a3a5e', '#3a3a5e', '#3a3a5e'] : ['#ff8c42', '#e63946', '#9b5de5', '#f6e7cb'])[(s.look ?? 0) % 4]!;
    for (let i = 0; i < 4; i++) {
      const x = s.x + 17 + i * 23;
      ctx.strokeStyle = dark ? '#24423a' : '#3f9b57';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      const sway = Math.sin(time * 1.8 + i + s.x) * 2;
      for (const lean of [-7, 0, 7]) line(ctx, [[x, s.y + 13], [x + lean + sway, s.y + 1 + Math.abs(lean) * 0.4]]);
      ctx.fillStyle = crop;
      circle(ctx, x, s.y + 17, 8);
    }
  },
  trunk(ctx, s, { p, dark }) {
    const pale = dark ? p.decor2 : '#fff8e6';
    box(ctx, s.x, s.y, s.w, s.h, [16, 16, 4, 4]);
    ctx.fill();
    ctx.fillStyle = (s.look ?? 0) % 2 ? p.accent : blend(p.accent, p.solid, 0.35);
    box(ctx, s.x + 6, s.y + 6, s.w - 12, 22, [11, 11, 2, 2]);
    ctx.fill();
    box(ctx, s.x + 6, s.y + 33, s.w - 12, s.h - 39, 3);
    ctx.fill();
    ctx.fillStyle = p.solid;
    for (const x of [s.x + 24, s.x + s.w - 34]) ctx.fillRect(x, s.y, 10, s.h);
    ctx.fillStyle = dark ? '#8e98d8' : '#ffd166';
    box(ctx, s.x + s.w / 2 - 9, s.y + 22, 18, 21, 4);
    ctx.fill();
    ctx.fillStyle = p.solid;
    circle(ctx, s.x + s.w / 2, s.y + 32, 3);
    // Stickers from its travels.
    ctx.fillStyle = pale;
    if ((s.look ?? 0) % 3 === 0) circle(ctx, s.x + s.w - 52, s.y + s.h - 24, 10);
    else polygon(ctx, [[s.x + 44, s.y + s.h - 13], [s.x + 56, s.y + s.h - 35], [s.x + 68, s.y + s.h - 13]]);
  },
  post(ctx, s, { p }) {
    // Wound with rope.
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = p.decor;
    for (let y = s.y + 8; y < FLOOR - 16; y += 11) ctx.fillRect(s.x + 3, y, s.w - 6, 5);
    ctx.fillStyle = p.solid;
    box(ctx, s.x - 30, FLOOR - 12, s.w + 60, 12, [6, 6, 0, 0]);
    ctx.fill();
  },
  perch(ctx, s, { p }) {
    ctx.fillStyle = p.accent;
    box(ctx, s.x, s.y, s.w, s.h, 8);
    ctx.fill();
  },
} satisfies SolidArt;
