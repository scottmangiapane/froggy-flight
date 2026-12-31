import { HOOP, hoopsPose, pancakePose, rimY, skipPose, skipRope } from '../../world/gadgets/busy.ts';
import { FLOOR } from '../../world/space.ts';
import { blend, moonlit, night, whiteIn } from '../palettes.ts';
import { box, circle, line, type Point } from '../shapes.ts';
import { type Artist, body, type GadgetArt, limb } from './kit.ts';

/** People and animals with their hands full: how they look. */

/** The chef, but not the arm that's tossing. */
export const drawChefBody: Artist = (ctx, g, light) => {
  const { p, dark } = light;
  body(ctx, g, light);
  // Apron, and a tall hat.
  ctx.fillStyle = whiteIn(dark);
  box(ctx, g.x - 25, g.y - 26, 50, 110, 8);
  ctx.fill();
  ctx.fillRect(g.x - 25, g.y - 146, 50, 26);
  for (const [dx, r] of [[-19, 17], [0, 21], [19, 17]] as const) circle(ctx, g.x + dx, g.y - 153, r);
  ctx.fillStyle = blend(whiteIn(dark), p.decor, 0.5);
  ctx.fillRect(g.x - 25, g.y - 126, 50, 5);
};

const drawChef: Artist = (ctx, g, light) => {
  const { p, dark, now } = light;
  const { x, y, f, flick } = pancakePose(g, now);
  const panY = FLOOR - 138 - flick * 13 + (f > 0.96 ? 3 : 0);
  limb(ctx, g, light, [g.x + 27, g.y - 47], [g.x + 40, g.y + 26], 14);
  // The pan, and a pancake that isn't always in it.
  ctx.save();
  ctx.translate(x, panY);
  ctx.rotate(flick * 0.16);
  ctx.fillStyle = p.solid;
  box(ctx, -38, -4, 76, 17, [3, 3, 14, 14]);
  ctx.fill();
  box(ctx, 34, -3, 42, 9, 4);
  ctx.fill();
  ctx.restore();
  limb(ctx, g, light, [g.x - 27, g.y - 47], [x + 72, panY + 2 + flick * 10], -8);
  const cakeY = f > 0 && f < 1 ? y : panY - 6;
  ctx.save();
  ctx.translate(x, cakeY);
  ctx.rotate(f * Math.PI * 4);
  ctx.fillStyle = moonlit('#8a4b20', dark);
  box(ctx, -25, -9, 50, 18, 9);
  ctx.fill();
  ctx.fillStyle = moonlit('#f0b768', dark);
  box(ctx, -21, -5.5, 42, 9, 5);
  ctx.fill();
  ctx.restore();
};

const drawHoops: Artist = (ctx, g, light) => {
  const { p, dark, now } = light;
  const ball = hoopsPose(g, now);
  const hoop = g.x - HOOP;
  const rim = rimY();
  // Pole and backboard, behind the ball.
  ctx.fillStyle = p.solid;
  ctx.fillRect(hoop - 52, rim - 22, 12, FLOOR - rim + 22);
  box(ctx, hoop - 82, FLOOR - 14, 70, 14, [8, 8, 0, 0]);
  ctx.fill();
  box(ctx, hoop - 40, rim - 62, 12, 68, 3);
  ctx.fill();
  const spin = ball.f > 0 ? -ball.f * 7 : 0;
  body(ctx, g, light);
  ctx.save();
  ctx.translate(ball.x, ball.y);
  ctx.globalAlpha = ball.there;
  ctx.rotate(spin);
  ctx.fillStyle = p.solid;
  circle(ctx, 0, 0, 20);
  ctx.fillStyle = moonlit('#f4803a', dark);
  circle(ctx, 0, 0, 16.5);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 2.5;
  line(ctx, [[-16, 0], [16, 0]]);
  line(ctx, [[0, -16], [0, 16]]);
  ctx.restore();
  // The net, in front of it.
  const swish = ball.f > 0.97 ? Math.sin((ball.f - 0.97) * 30) * 5 * Math.max(0, 1.4 - ball.f) : 0;
  ctx.strokeStyle = whiteIn(dark);
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 4; i++) {
    const x = -24 + i * 16;
    line(ctx, [[hoop + x, rim], [hoop + x * 0.6 + 8 + swish, rim + 22], [hoop + x * 0.6 - 2 + swish, rim + 42]]);
    line(ctx, [[hoop + x, rim], [hoop + x * 0.6 - 8 + swish, rim + 22], [hoop + x * 0.6 + 2 + swish, rim + 42]]);
  }
  ctx.fillStyle = night('#e63946', dark);
  box(ctx, hoop - 32, rim - 4, 66, 8, 4);
  ctx.fill();
  // Both hands follow the ball until it's gone, then stay up to watch.
  const hand: Point = ball.f > 0 ? [g.x - 48, g.y - 116] : [ball.x + 8, Math.min(ball.y, g.y + 32) - 6];
  limb(ctx, g, light, [g.x - 27, g.y - 47], hand, -14);
  limb(ctx, g, light, [g.x + 27, g.y - 47], ball.f > 0 ? [g.x - 14, g.y - 128] : [g.x + 40, g.y + 40], ball.f > 0 ? -18 : 12);
};

const drawSkipper: Artist = (ctx, g, light) => {
  const { p, dark, now } = light;
  const { hop, front } = skipPose(g, now);
  const [left, c0, c1, right] = skipRope(g, now);
  const swing = () => {
    for (const [color, w] of [[p.solid, 9], [p.accent, 4]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(...left);
      ctx.bezierCurveTo(...c0, ...c1, ...right);
      ctx.stroke();
    }
  };
  if (!front) swing();
  body(ctx, g, light, hop);
  // A sweatband, for the serious skipper.
  ctx.fillStyle = night(p.bright, dark);
  box(ctx, g.x - 33, g.y - hop - 118, 66, 9, 4);
  ctx.fill();
  limb(ctx, g, light, [g.x - 27, g.y - 47 - hop], left, -18);
  limb(ctx, g, light, [g.x + 27, g.y - 47 - hop], right, 18);
  if (front) swing();
};

export const BUSY_ART = {
  chef: drawChef,
  skipper: drawSkipper,
  hoops: drawHoops,
} satisfies GadgetArt;
