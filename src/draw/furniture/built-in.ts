import { CEILING, FLOOR } from '../../world/space.ts';
import { drawBricks } from '../outside.ts';
import { blend, CORD_IN_DARK, night } from '../palettes.ts';
import { box, circle, curve, drawGlow, line, oval, polygon } from '../shapes.ts';
import { shadeIn, type SolidArt } from './kit.ts';

/** Parts of the building: walls, pipes and beams. */

export const BUILT_IN_SOLIDS = {
  wall(ctx, s, { p }) {
    ctx.fillRect(s.x, s.y, s.w, s.h);
    if (s.look === 1) drawBricks(ctx, s.x, s.y, s.h, p);
    // Trim marks the opening.
    ctx.fillStyle = p.accent;
    ctx.fillRect(s.x, s.y === CEILING ? s.y + s.h - 12 : s.y, s.w, 12);
  },
  cord(ctx, s, { dark }) {
    if (dark) ctx.fillStyle = CORD_IN_DARK;
    ctx.fillRect(s.x, s.y, s.w, s.h);
  },
  lamp(ctx, s, { p, dark }) {
    if (!dark) {
      drawGlow(ctx, s.x + s.w / 2, s.y + s.h, 90, '#fff3bf');
      ctx.fillStyle = '#fff3bf';
      circle(ctx, s.x + s.w / 2, s.y + s.h - 6, 17);
    }
    ctx.fillStyle = shadeIn(p, dark);
    polygon(ctx, [[s.x + 26, s.y], [s.x + s.w - 26, s.y], [s.x + s.w, s.y + s.h - 8], [s.x, s.y + s.h - 8]]);
    ctx.fillStyle = p.solid;
    box(ctx, s.x, s.y + s.h - 10, s.w, 10, 5);
    ctx.fill();
  },
  blades(ctx, s, { p, time }) {
    // Drawn with the paper planes hanging from it.
    if (s.look === 1) return;
    // Seen from the side, turning blades grow and shrink.
    const middle = s.x + s.w / 2;
    ctx.fillStyle = p.accent;
    // A blur shows how far they really reach.
    ctx.globalAlpha = 0.45;
    box(ctx, s.x, s.y + 3, s.w, 9, 4);
    ctx.fill();
    ctx.globalAlpha = 1;
    for (const offset of [0, Math.PI / 2]) {
      const reach = Math.max(14, Math.abs(Math.cos(time * 11 + offset)) * (s.w / 2));
      box(ctx, middle - reach, s.y + 2, reach * 2, 11, 5);
      ctx.fill();
    }
    ctx.fillStyle = p.solid;
    box(ctx, middle - 24, s.y - 8, 48, 28, 12);
    ctx.fill();
  },
  duct(ctx, s) {
    box(ctx, s.x, s.y, s.w, s.h, [0, 0, 6, 6]);
    ctx.fill();
  },
  /** Down, round and back up, with a tap that drips. */
  pipes(ctx, s, { p, dark, time }) {
    const bottom = s.y + s.h;
    const middle = s.x + s.w / 2;
    const copper = night('#d98452', dark);
    const r = 17;
    const [l, right] = [s.x + r + 4, s.x + s.w - r - 4];
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    for (const [color, w] of [[p.solid, r * 2 + 8], [copper, r * 2 - 4]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      line(ctx, [[l, CEILING], [l, bottom - r - 4], [right, bottom - r - 4], [right, CEILING]]);
    }
    ctx.fillStyle = p.solid;
    for (const x of [l, right]) for (const y of [CEILING + 26, bottom - 74]) if (y > CEILING + 20) ctx.fillRect(x - r - 7, y, r * 2 + 14, 13);
    ctx.fillRect(middle - 5, bottom - 74, 10, 40);
    ctx.fillStyle = night('#e63946', dark);
    box(ctx, middle - 21, bottom - 80, 42, 12, 6);
    ctx.fill();
    ctx.fillStyle = dark ? '#5a78b8' : '#4c9be8';
    const u = (time * 0.7 + s.x) % 1;
    if (u < 0.45) oval(ctx, middle, bottom + 2 + u * 6, 4, 3 + u * 10);
    else oval(ctx, middle, bottom + 6 + ((u - 0.45) / 0.55) ** 2 * (FLOOR - bottom - 10), 4, 8);
  },
  /** An old timber, with a cobweb in the corner. */
  beam(ctx, s, { p, dark }) {
    const bottom = s.y + s.h;
    const middle = s.x + s.w / 2;
    ctx.strokeStyle = dark ? p.decor2 : '#ffffff';
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 2;
    for (const reach of [70, 48, 26]) curve(ctx, [s.x - reach, CEILING], [s.x - reach * 0.3, CEILING + reach * 0.3], [s.x, CEILING + reach]);
    line(ctx, [[s.x, CEILING], [s.x - 46, CEILING + 46]]);
    ctx.globalAlpha = 1;
    ctx.fillStyle = p.solid;
    box(ctx, s.x, s.y, s.w, s.h, [0, 0, 5, 5]);
    ctx.fill();
    ctx.fillStyle = blend(night('#a0673c', dark), p.solid, 0.25);
    ctx.fillRect(s.x + 6, s.y, s.w - 12, s.h - 6);
    ctx.fillStyle = p.solid;
    for (let y = s.y + 24, i = 0; y < bottom - 40; y += 58, i++) ctx.fillRect(s.x + 14 + (i % 2) * (s.w - 34), y, 4, 34);
    for (const y of [bottom - 26, bottom - 44]) circle(ctx, middle, y, 4);
  },
} satisfies SolidArt;
