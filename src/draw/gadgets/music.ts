import { clamp } from '../../maths.ts';
import { metronomeAngle, slideEnd, tubaBell, tubaPower } from '../../world/gadgets/music.ts';
import { CEILING } from '../../world/space.ts';
import { night, whiteIn } from '../palettes.ts';
import { features, skinIn } from '../people.ts';
import { box, circle, curve, line, oval, polygon } from '../shapes.ts';
import { softSpray } from '../soft.ts';
import { airIn, type Artist, body, type GadgetArt, limb } from './kit.ts';

/** How everything that moves in music rooms looks. */

/** Spots of light wander over the wall. In the dark they stay faint and flat, so they aren't taken for bugs. */
export const drawDiscoSpots: Artist = (ctx, g, { p, now }) => {
  ctx.fillStyle = p.decor2;
  for (let i = 0; i < 16; i++) {
    const a = now * 0.35 + i * 2.4;
    const reach = 95 + ((i * 67) % 210);
    const y = g.y + Math.sin(a) * reach * 0.75;
    if (y > CEILING + 14) oval(ctx, g.x + Math.cos(a) * reach, y, 12, 9, a);
  }
};

const drawTuba: Artist = (ctx, g, light) => {
  const { p, dark, now } = light;
  const power = tubaPower(g, now);
  const bell = tubaBell(g);
  const brass = night('#f2b632', dark);
  const shine = night('#ffd977', dark);
  if (power > 0) {
    // Its note rolls up to the ceiling.
    if (!dark) softSpray(ctx, bell.x, bell.y, [58, 92, bell.y - CEILING], 0.4 * power);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      const u = (now * 1.6 + i / 4) % 1;
      ctx.globalAlpha = power * airIn(dark) * Math.sin(u * Math.PI);
      const y = bell.y - u * (bell.y - CEILING);
      curve(ctx, [bell.x - 40 - u * 16, y], [bell.x, y - 22], [bell.x + 40 + u * 16, y]);
    }
    ctx.globalAlpha = 1;
  }
  body(ctx, g, light);
  const puff = 1 + power * 0.09;
  // Wound tubing, then the bell.
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 34;
  const tube = () => {
    ctx.beginPath();
    ctx.moveTo(bell.x, bell.y + 24);
    ctx.lineTo(bell.x + 6, g.y);
    ctx.quadraticCurveTo(bell.x + 14, g.y + 48, g.x - 6, g.y + 36);
    ctx.quadraticCurveTo(g.x + 32, g.y + 18, g.x + 8, g.y - 16);
    ctx.stroke();
  };
  tube();
  ctx.strokeStyle = brass;
  ctx.lineWidth = 26;
  tube();
  ctx.strokeStyle = shine;
  ctx.lineWidth = 6;
  line(ctx, [[bell.x - 6, bell.y + 40], [bell.x - 1, g.y - 4]]);
  ctx.fillStyle = brass;
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(bell.x - 40 * puff, bell.y + 6);
  ctx.quadraticCurveTo(bell.x - 14, bell.y + 24, bell.x - 13, bell.y + 60);
  ctx.lineTo(bell.x + 14, bell.y + 60);
  ctx.quadraticCurveTo(bell.x + 14, bell.y + 24, bell.x + 40 * puff, bell.y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = shine;
  oval(ctx, bell.x, bell.y + 6, 40 * puff, 9);
  ctx.stroke();
  ctx.fillStyle = p.solid;
  oval(ctx, bell.x, bell.y + 7, 22, 4);
  // Mouthpiece, valves, puffed-out cheeks.
  ctx.strokeStyle = brass;
  ctx.lineWidth = 7;
  curve(ctx, [g.x - 22, g.y - 10], [g.x - 36, g.y - 60], [g.x - 8, g.y - 74]);
  for (const i of [0, 1, 2]) {
    ctx.fillStyle = shine;
    const press = Math.sin(now * 6 + i * 2) > 0.2 && power > 0 ? 6 : 0;
    box(ctx, g.x - 22 + i * 15, g.y - 10 + press, 10, 22, 4);
    ctx.fill();
  }
  if (power > 0) {
    ctx.fillStyle = skinIn(features(g.look).skin, dark);
    for (const side of [-1, 1]) circle(ctx, g.x + side * 21, g.y - 80, 14 * power);
  }
  limb(ctx, g, light, [g.x - 27, g.y - 47], [bell.x + 8, g.y - 20], -12);
  limb(ctx, g, light, [g.x + 27, g.y - 47], [g.x + 14, g.y - 6], 22);
};

const drawTrombone: Artist = (ctx, g, light) => {
  const { p, dark, now } = light;
  const end = slideEnd(g, now);
  const y = g.y - 82;
  const brass = night('#f2b632', dark);
  // One tube runs past the far side of their head, from the bell to the bend at the back.
  for (const [color, w] of [[p.solid, 16], [brass, 9]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    line(ctx, [[g.x - 52, y - 35], [g.x + 34, y - 37]]);
  }
  body(ctx, g, light);
  for (const [color, w] of [[p.solid, 15], [brass, 9]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    line(ctx, [[g.x - 12, y], [g.x - 98, y]]);
    // Up and over to the bell.
    ctx.beginPath();
    ctx.moveTo(g.x + 34, y - 10);
    ctx.bezierCurveTo(g.x + 66, y - 8, g.x + 62, y - 42, g.x + 30, y - 37);
    ctx.stroke();
  }
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 17;
  line(ctx, [[end, y], [g.x - 86, y]]);
  ctx.strokeStyle = night('#ffd977', dark);
  ctx.lineWidth = 10;
  line(ctx, [[end, y], [g.x - 86, y]]);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 3;
  line(ctx, [[end + 4, y], [g.x - 86, y]]);
  // The bell points at you.
  ctx.fillStyle = brass;
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(g.x - 118, y - 60);
  ctx.quadraticCurveTo(g.x - 98, y - 40, g.x - 44, y - 40);
  ctx.lineTo(g.x - 44, y - 30);
  ctx.quadraticCurveTo(g.x - 98, y - 30, g.x - 118, y - 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = night('#ffd977', dark);
  oval(ctx, g.x - 118, y - 36, 8, 24);
  ctx.stroke();
  limb(ctx, g, light, [g.x + 27, g.y - 47], [g.x - 40, y + 4], 26);
  limb(ctx, g, light, [g.x - 27, g.y - 47], [Math.max(end + 42, g.x - 150), y + 6], 10);
  // Notes drift out.
  ctx.fillStyle = ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  for (const i of [0, 1]) {
    const u = (now * 0.55 + i / 2) % 1;
    ctx.globalAlpha = Math.sin(u * Math.PI) * 0.9 * airIn(dark);
    const [nx, ny] = [g.x - 140 - u * 70, y - 60 - u * 70 + Math.sin(u * 9) * 8];
    oval(ctx, nx, ny, 8, 6, -0.4);
    line(ctx, [[nx + 7, ny], [nx + 7, ny - 26], [nx + 17, ny - 20]]);
  }
};

const drawMetronome: Artist = (ctx, g, { p, dark, now }) => {
  const a = metronomeAngle(g, now);
  const pivot = g.y - 14;
  ctx.fillStyle = p.solid;
  polygon(ctx, [[g.x - 34, g.y], [g.x - 20, g.y - 92], [g.x + 20, g.y - 92], [g.x + 34, g.y]]);
  ctx.fillStyle = p.accent;
  polygon(ctx, [[g.x - 25, g.y - 10], [g.x - 14, g.y - 84], [g.x + 14, g.y - 84], [g.x + 25, g.y - 10]]);
  ctx.fillStyle = p.decor2;
  for (let i = 0; i < 5; i++) ctx.fillRect(g.x - 6, g.y - 76 + i * 11, 12, 3);
  ctx.save();
  ctx.translate(g.x, pivot);
  ctx.rotate(a);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 8;
  line(ctx, [[0, 0], [0, -g.size]]);
  ctx.fillStyle = p.solid;
  polygon(ctx, [[-17, -g.size * 0.74 - 17], [17, -g.size * 0.74 - 17], [12, -g.size * 0.74 + 17], [-12, -g.size * 0.74 + 17]]);
  ctx.fillStyle = night(p.bright, dark);
  polygon(ctx, [[-11, -g.size * 0.74 - 12], [11, -g.size * 0.74 - 12], [8, -g.size * 0.74 + 12], [-8, -g.size * 0.74 + 12]]);
  ctx.restore();
  // A tick at either end.
  if (Math.abs(a) > 0.56) {
    ctx.strokeStyle = whiteIn(dark);
    ctx.lineWidth = 4;
    const side = Math.sign(a);
    for (const spread of [0.16, 0.28]) {
      const at = side * (0.62 + spread);
      line(ctx, [
        [g.x + Math.sin(at) * g.size * 0.8, pivot - Math.cos(at) * g.size * 0.8],
        [g.x + Math.sin(at) * g.size * 0.93, pivot - Math.cos(at) * g.size * 0.93],
      ]);
    }
  }
};

const drawDisco: Artist = (ctx, g, { p, dark, now }) => {
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 7;
  line(ctx, [[g.x, CEILING], [g.x, g.y - g.size]]);
  ctx.fillStyle = p.solid;
  circle(ctx, g.x, g.y, g.size);
  ctx.save();
  ctx.beginPath();
  ctx.arc(g.x, g.y, g.size - 4, 0, Math.PI * 2);
  ctx.clip();
  // Rows of mirrors, narrower towards the edges as it turns.
  const colors = ['#dfe7ff', '#b9c6f2', p.accent, '#ffffff', p.bright];
  const turn = (now * 0.8) % 1;
  for (let row = -4; row < 4; row++) {
    const y0 = row * 12;
    const half = Math.sqrt(Math.max(0, g.size ** 2 - Math.min(Math.abs(y0), Math.abs(y0 + 12)) ** 2));
    for (let k = -5; k < 5; k++) {
      const edge = (n: number) => Math.sin(clamp((n + turn) / 5, -1, 1) * (Math.PI / 2)) * half;
      const tile = Math.floor(now * 0.8) - k;
      const color = colors[(((tile * 7 + row * 3) % 5) + 5) % 5]!;
      const glint = Math.sin(now * 5 + tile * 2 + row) > 0.86;
      ctx.fillStyle = glint ? '#ffffff' : night(color, dark, 0.6);
      ctx.fillRect(g.x + edge(k) + 1, g.y + y0 + 1, Math.max(0, edge(k + 1) - edge(k) - 2), 10);
    }
  }
  ctx.restore();
  ctx.fillStyle = p.solid;
  box(ctx, g.x - 11, g.y - g.size - 8, 22, 13, 4);
  ctx.fill();
};

export const MUSIC_ART = {
  tuba: drawTuba,
  trombone: drawTrombone,
  metronome: drawMetronome,
  disco: drawDisco,
} satisfies GadgetArt;
