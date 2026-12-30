import { blend, type Palette } from './palettes.ts';
import { box, circle, type Ctx, line, polygon } from './shapes.ts';
import { FLOOR, type Solid } from './world.ts';

/** Furniture that belongs to one kind of room: piano, speakers, baskets, planters and trunks. */
export function drawRoomSolid(ctx: Ctx, s: Solid, p: Palette, dark: boolean, time: number): void {
  const pale = dark ? p.decor2 : '#fff8e6';
  ctx.fillStyle = p.solid;
  switch (s.kind) {
    case 'piano': {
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
      break;
    }
    case 'speaker': {
      box(ctx, s.x, s.y, s.w, s.h, 8);
      ctx.fill();
      // The cones thump along.
      const thump = Math.max(0, Math.sin(time * 9)) ** 4;
      const middle = s.x + s.w / 2;
      // The second fills whatever's left above the first, and only the tallest have room for a third.
      const left = s.h - 96;
      const cones = s.h > 232 ? [[s.y + s.h - 62, 42], [s.y + s.h - 148, 34], [s.y + 32, 16]] as const
        : [[s.y + s.h - 56, 40], [s.y + left / 2 + 2, Math.max(10, Math.min(34, left / 2 - 10))]] as const;
      for (const [y, r] of cones) {
        ctx.fillStyle = p.accent;
        circle(ctx, middle, y, r);
        ctx.fillStyle = blend(p.solid, '#ffffff', dark ? 0.05 : 0.14);
        circle(ctx, middle, y, r * (0.76 + thump * 0.07));
        ctx.fillStyle = p.accent;
        circle(ctx, middle, y, r * (0.3 + thump * 0.09));
      }
      break;
    }
    case 'basket': {
      // Wicker, heaped with washing that stays below its rim.
      polygon(ctx, [[s.x + 1, s.y + 8], [s.x + s.w - 1, s.y + 8], [s.x + s.w - 10, FLOOR], [s.x + 10, FLOOR]]);
      ctx.save();
      ctx.clip();
      ctx.fillStyle = p.accent;
      ctx.fillRect(s.x, s.y + 14, s.w, s.h - 22);
      // Woven: strands pass over and under the uprights.
      ctx.strokeStyle = p.solid;
      ctx.lineWidth = 3.5;
      for (let row = 0; row * 13 + 34 < s.h; row++) {
        ctx.beginPath();
        for (let i = 0; i <= 32; i++) ctx.lineTo(s.x + (i * s.w) / 32, s.y + 22 + row * 13 + Math.sin((i * Math.PI) / 4 + row * Math.PI) * 3.5);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = p.solid;
      box(ctx, s.x - 4, s.y, s.w + 8, 14, 7);
      ctx.fill();
      break;
    }
    case 'planter': {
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
      const crop = (dark ? ['#3a3a5e', '#3a3a5e', '#3a3a5e', '#3a3a5e'] : ['#ff8c42', '#e63946', '#9b5de5', '#f6e7cb'])[s.look! % 4]!;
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
      break;
    }
    case 'trunk': {
      box(ctx, s.x, s.y, s.w, s.h, [16, 16, 4, 4]);
      ctx.fill();
      ctx.fillStyle = s.look! % 2 ? p.accent : blend(p.accent, p.solid, 0.35);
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
      if (s.look! % 3 === 0) circle(ctx, s.x + s.w - 52, s.y + s.h - 24, 10);
      else polygon(ctx, [[s.x + 44, s.y + s.h - 13], [s.x + 56, s.y + s.h - 35], [s.x + 68, s.y + s.h - 13]]);
      break;
    }
    default:
  }
}
