import { clamp } from '../../maths.ts';
import type { Solid, SolidKind } from '../../world/furniture.ts';
import { blend, CORD_IN_DARK, INK, type Palette } from '../palettes.ts';
import type { Wake } from '../scene.ts';
import { box, circle, type Ctx, line, type Point, polygon } from '../shapes.ts';

/** What furniture's artwork is made with. */

/** Lampshades are paler than other furniture in the dark, as they hang where you fly. */
export const shadeIn = (p: Palette, dark: boolean): string => (dark ? blend(p.accent, CORD_IN_DARK, 0.5) : p.accent);

/** Something to watch: 0 pong, 1 a bouncing frog, 2 a tiny flight, 3 fish, 4 typing, 5 a chart. */
export function drawScreen(ctx: Ctx, x: number, y: number, w: number, h: number, show: number, time: number): void {
  /** Bounces between 0 and 1. */
  const pingpong = (t: number) => Math.abs(((t % 2) + 2) % 2 - 1);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(x, y);
  ctx.fillStyle = ['#1b1b3a', '#231942', '#7bdff2', '#0077b6', '#1e2a38', '#fdf6e3'][show]!;
  ctx.fillRect(0, 0, w, h);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  switch (show) {
    case 0: {
      const bx = 14 + pingpong(time * 0.9) * (w - 28);
      const by = 8 + pingpong(time * 0.67 + 0.3) * (h - 16);
      ctx.fillStyle = '#5c5c8a';
      for (let k = 4; k < h; k += 14) ctx.fillRect(w / 2 - 1.5, k, 3, 7);
      ctx.fillStyle = '#ffffff';
      // Each bat only hurries once the ball is coming its way.
      const follow = (near: number) => h / 2 + (by - h / 2) * (0.45 + 0.55 * near) - 13;
      ctx.fillRect(6, clamp(follow(1 - bx / w), 0, h - 26), 5, 26);
      ctx.fillRect(w - 11, clamp(follow(bx / w), 0, h - 26), 5, 26);
      circle(ctx, bx, by, 4.5);
      break;
    }
    case 1: {
      const fx = 24 + pingpong(time * 0.37) * (w - 48);
      const fy = 26 + pingpong(time * 0.53) * (h - 44);
      ctx.fillStyle = ['#5fd068', '#ffd166', '#ff6b9d', '#6cc4f5'][Math.floor(time * 0.37) % 4]!;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 20, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const side of [-10, 10]) circle(ctx, fx + side, fy - 12, 8);
      ctx.fillStyle = '#ffffff';
      for (const side of [-10, 10]) circle(ctx, fx + side, fy - 13, 5);
      ctx.fillStyle = INK;
      for (const side of [-10, 10]) circle(ctx, fx + side + 1, fy - 13, 2.5);
      break;
    }
    case 2: {
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 3; i++) {
        const cx = w + 30 - ((time * 26 + i * 90) % (w + 60));
        circle(ctx, cx, 20 + i * 13, 9);
        circle(ctx, cx + 11, 22 + i * 13, 7);
      }
      ctx.fillStyle = '#5fd068';
      for (let i = 0; i < 4; i++) circle(ctx, w + 50 - ((time * 60 + i * 80) % (w + 100)), h + 26, 48);
      const py = h * 0.45 + Math.sin(time * 1.8) * h * 0.2;
      ctx.translate(w * 0.4, py);
      ctx.rotate(Math.cos(time * 1.8) * 0.4);
      ctx.fillStyle = '#ffffff';
      polygon(ctx, [[18, 0], [-15, -10], [-8, 1]]);
      ctx.fillStyle = '#a9b8d0';
      polygon(ctx, [[18, 0], [-8, 1], [-12, 9]]);
      break;
    }
    case 3: {
      ctx.fillStyle = '#e9c46a';
      ctx.fillRect(0, h - 10, w, 10);
      ctx.strokeStyle = '#2a9d8f';
      ctx.lineWidth = 5;
      for (const wx of [0.12, 0.2, 0.86]) {
        const bend = Math.sin(time * 1.6 + wx * 9) * 6;
        ctx.beginPath();
        ctx.moveTo(w * wx, h - 6);
        ctx.quadraticCurveTo(w * wx - bend, h - 28, w * wx + bend, h - 50);
        ctx.stroke();
      }
      const fish = [['#ff7b00', 34, 0.3, 11], ['#ffd166', 24, 0.55, 8], ['#ff6b9d', 42, 0.72, 9]] as const;
      for (const [color, speed, depth, r] of fish) {
        const fx = w + 24 - ((time * speed + depth * 200) % (w + 48));
        const fy = h * depth + Math.sin(time * 2 + speed) * 4;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(fx, fy, r * 1.5, r, 0, 0, Math.PI * 2);
        ctx.fill();
        polygon(ctx, [[fx + r, fy], [fx + r * 2.4, fy - r * 0.8], [fx + r * 2.4, fy + r * 0.8]]);
        ctx.fillStyle = INK;
        circle(ctx, fx - r * 0.8, fy - 2, 2);
      }
      break;
    }
    case 4: {
      const colors = ['#ff6b9d', '#ffd166', '#6cc4f5', '#5fd068'];
      const typed = time * 9;
      const lineLength = 13;
      const rows = Math.floor(h / 12) - 1;
      const current = Math.floor(typed / lineLength);
      for (let row = 0; row <= rows; row++) {
        const n = current - rows + row;
        if (n < 0) continue;
        const full = 5 + ((n * 7) % 8);
        const shown = n === current ? Math.min(full, typed % lineLength) : full;
        const indent = ((n * 3) % 4) * 9;
        ctx.fillStyle = colors[((n % 4) + 4) % 4]!;
        box(ctx, 9 + indent, 7 + row * 12, Math.max(4, shown * 6.5), 5, 2.5);
        ctx.fill();
      }
      break;
    }
    default: {
      ctx.strokeStyle = '#d8cfb8';
      ctx.lineWidth = 2;
      for (let k = 1; k < 4; k++) line(ctx, [[8, (h * k) / 4], [w - 8, (h * k) / 4]]);
      ctx.strokeStyle = '#ef476f';
      ctx.lineWidth = 5;
      const points: Point[] = [];
      const u = Math.min(1, (time % 5) / 3.5);
      for (let k = 0; k <= 20 * u; k++) {
        points.push([10 + (k * (w - 20)) / 20, h * 0.78 - k * h * 0.028 + Math.sin(k * 1.1) * h * 0.09]);
      }
      if (points.length > 1) line(ctx, points);
    }
  }
  ctx.restore();
}

/** What furniture's drawing depends on, besides where it is. */
export interface Setting {
  p: Palette;
  dark: boolean;
  time: number;
  wake: Wake;
  planeX: number;
}

export type SolidArtist = (ctx: Ctx, s: Solid, setting: Setting) => void;
export type SolidArt = Partial<Record<SolidKind, SolidArtist>>;
