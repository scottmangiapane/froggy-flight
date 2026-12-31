import { FROG } from '../frog.ts';
import { blend, DEEP_NIGHT, INK } from '../palettes.ts';
import { circle, curve, FONT, oval } from '../shapes.ts';
import type { DecorArt } from './kit.ts';

/** Posters, which can turn up in several kinds of room. */

export const POSTERS_DECOR = {
  /** LOST: one frog. Somebody has torn off a phone number or two. */
  lostFrog(ctx, x, { p, dark }) {
    const paper = blend(p.decor2, '#ffffff', dark ? 0.12 : 0.6);
    const ink = blend(p.decor, dark ? DEEP_NIGHT : INK, 0.3);
    const skin = blend(FROG, p.decor2, dark ? 0.72 : 0.4);
    const middle = x + 68;
    ctx.save();
    ctx.translate(middle, 150);
    ctx.rotate(-0.035);
    ctx.translate(-middle, -150);
    ctx.fillStyle = paper;
    ctx.fillRect(x + 4, 156, 128, 146);
    // Strips to tear off, along the bottom.
    for (const i of [0, 1, 3, 4]) {
      ctx.fillStyle = paper;
      ctx.fillRect(x + 4 + i * 26, 302, 24, 28);
      ctx.fillStyle = p.decor;
      for (const dx of [7, 14]) ctx.fillRect(x + 4 + i * 26 + dx, 307, 3, 18);
    }
    ctx.fillStyle = p.decor;
    ctx.fillRect(middle - 19, 149, 38, 14);
    ctx.fillStyle = ink;
    ctx.font = `900 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LOST', middle, 184);
    ctx.fillStyle = skin;
    oval(ctx, middle, 258, 41, 28);
    for (const dx of [-20, 20]) circle(ctx, middle + dx, 233, 16);
    ctx.fillStyle = paper;
    for (const dx of [-20, 20]) circle(ctx, middle + dx, 232, 10.5);
    ctx.fillStyle = ink;
    for (const dx of [-20, 20]) circle(ctx, middle + dx + 1, 233, 5.5);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    curve(ctx, [middle - 20, 261], [middle, 276], [middle + 20, 261]);
    ctx.restore();
  },
} satisfies DecorArt;
