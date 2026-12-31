import { SPRAY } from '../../world/gadgets/gadget.ts';
import { beePoses, sprinklerAim, type Trap, trapPoses } from '../../world/gadgets/greenhouse.ts';
import { CEILING, FLOOR } from '../../world/space.ts';
import { INK, moonlit, night, type Palette, whiteIn } from '../palettes.ts';
import { skinIn } from '../people.ts';
import { box, circle, type Ctx, curve, line, oval, type Point, polygon } from '../shapes.ts';
import { softSpray } from '../soft.ts';
import type { Artist, GadgetArt } from './kit.ts';

/** How everything that moves in greenhouses looks. */

/** Two leaves hinged like a clam, pink inside, with stubby lashes that lock together as they shut. */
function drawTrap(ctx: Ctx, trap: Trap, p: Palette, dark: boolean, now: number): void {
  const { side, x, y, scale, out, shut, ready } = trap;
  ctx.save();
  ctx.translate(x, y);
  // As if it faced left.
  ctx.scale(-side * scale, scale);
  ctx.translate(32, 0);
  ctx.lineCap = 'round';
  ctx.rotate(0.28 + out * 0.4 + ready * 0.12 + Math.sin(now * 40) * 0.02 * ready);
  const gape = 0.07 + (0.42 + Math.sin(now * 2.2 + side) * 0.04) * (1 - shut) + ready * 0.14;
  const leaf = () => {
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.bezierCurveTo(-4, -32, -62, -40, -76, 0);
    ctx.closePath();
  };
  const each = (draw: (half: number) => void) => {
    for (const half of [1, -1]) {
      ctx.save();
      ctx.scale(1, half);
      ctx.rotate(gape);
      draw(half);
      ctx.restore();
    }
  };
  each(() => {
    // Rounded at the tips.
    ctx.lineJoin = 'round';
    leaf();
    for (const [color, w] of [[p.solid, 13], [night('#7cc95a', dark), 4]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.stroke();
    }
    ctx.fillStyle = night('#7cc95a', dark);
    ctx.fill();
    // Its pink lining, showing along the edge.
    ctx.fillStyle = night('#ff8fa3', dark);
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.quadraticCurveTo(-38, -20 + shut * 15, -72, 0);
    ctx.fill();
    // Freckles.
    ctx.fillStyle = night('#58a63f', dark);
    circle(ctx, -25, -18, 3);
    circle(ctx, -38, -22, 2.2);
    circle(ctx, -51, -19, 2.7);
  });
  each((half) => {
    for (let i = 0; i < 6; i++) {
      const at = -15 - i * 10.5 - (half > 0 ? 0 : 5.2);
      // They tuck in as it shuts.
      const long = (8 + i * 0.8) * (1 - shut * 0.6);
      for (const [color, w] of [[p.solid, 7.5], [dark ? '#aab4dd' : '#eef8c4', 4]] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        curve(ctx, [at, -1], [at - 1, long * 0.6], [at - 3, long]);
      }
    }
  });
  ctx.restore();
}

const drawFlytrap: Artist = (ctx, g, { p, dark, now }) => {
  const green = night('#3f9b57', dark);
  const traps = trapPoses(g, now);
  for (const trap of traps) {
    const [from, c0, c1, to] = trap.stem;
    for (const [color, w] of [[p.solid, 9 + 8 * trap.scale], [green, 4 + 6 * trap.scale]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(...from);
      ctx.bezierCurveTo(...c0, ...c1, ...to);
      ctx.stroke();
    }
    drawTrap(ctx, trap, p, dark, now);
  }
  // Leaves spilling over the pot.
  for (const [dx, up, long, tilt] of [[-30, 60, 31, 0.5], [32, 60, 31, -0.5], [2, 60, 20, 0.05]] as const) {
    ctx.fillStyle = p.solid;
    oval(ctx, g.x + dx, FLOOR - up, long + 4, 13, tilt);
    ctx.fillStyle = green;
    oval(ctx, g.x + dx, FLOOR - up, long, 9, tilt);
  }
  // Pot.
  ctx.fillStyle = p.solid;
  polygon(ctx, [[g.x - 38, FLOOR - 50], [g.x + 38, FLOOR - 50], [g.x + 28, FLOOR], [g.x - 28, FLOOR]]);
  ctx.fillStyle = p.accent;
  polygon(ctx, [[g.x - 29, FLOOR - 37], [g.x + 29, FLOOR - 37], [g.x + 22, FLOOR - 6], [g.x - 22, FLOOR - 6]]);
  ctx.fillStyle = p.solid;
  box(ctx, g.x - 42, FLOOR - 54, 84, 13, 5);
  ctx.fill();
};

const drawSprinkler: Artist = (ctx, g, { p, dark, now }) => {
  const aim = sprinklerAim(g, now);
  const nozzle = FLOOR - 26;
  ctx.save();
  ctx.translate(g.x, nozzle);
  ctx.rotate(aim);
  // Water, falling away at its far end.
  if (!dark) softSpray(ctx, 0, 0, [14, 26 + SPRAY * 0.2, SPRAY + 13], 0.4);
  ctx.strokeStyle = dark ? '#6f8fdc' : '#4c9be8';
  ctx.lineWidth = 4;
  for (let i = 0; i < 26; i++) {
    const u = (now * 1.9 + i * 0.219) % 1;
    const lane = Math.sin(i * 7.3);
    ctx.globalAlpha = Math.min(1, 3 * (1 - u)) * 0.85;
    const at = (d: number): Point => [lane * (6 + d * 0.17), -d];
    line(ctx, [at(u * SPRAY), at(u * SPRAY + 13)]);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = p.accent;
  box(ctx, -8, -8, 16, 22, 4);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = p.solid;
  box(ctx, g.x - 26, FLOOR - 12, 52, 12, [6, 6, 0, 0]);
  ctx.fill();
  circle(ctx, g.x, FLOOR - 16, 11);
  // Its hose trails off along the floor.
  ctx.strokeStyle = night('#3f9b57', dark);
  ctx.lineWidth = 7;
  curve(ctx, [g.x + 24, FLOOR - 5], [g.x + 60, FLOOR - 26], [g.x + 104, FLOOR - 4]);
};

const drawBeehive: Artist = (ctx, g, { p, dark, now }) => {
  const swing = Math.sin(now * 1.4) * 0.025;
  ctx.save();
  ctx.translate(g.x, CEILING);
  ctx.rotate(swing);
  ctx.translate(-g.x, -CEILING);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 7;
  line(ctx, [[g.x, CEILING], [g.x, g.y - 44]]);
  const honey = night('#f2a93b', dark);
  const layers = [[-37, 22], [-20, 33], [-1, 38], [18, 34], [35, 23]] as const;
  ctx.fillStyle = p.solid;
  for (const [dy, half] of layers) {
    box(ctx, g.x - half - 4, g.y + dy - 14, half * 2 + 8, 28, 14);
    ctx.fill();
  }
  for (const [i, [dy, half]] of layers.entries()) {
    ctx.fillStyle = i % 2 ? night('#ffc857', dark) : honey;
    box(ctx, g.x - half, g.y + dy - 9.5, half * 2, 19, 9.5);
    ctx.fill();
  }
  ctx.fillStyle = INK;
  circle(ctx, g.x - 6, g.y + 12, 10);
  ctx.restore();
  for (const [i, bee] of beePoses(g, now).entries()) {
    ctx.save();
    ctx.translate(bee.x, bee.y);
    // Not for eating, so it doesn't glow like the ones that are.
    ctx.scale(bee.dir < 0 ? 1 : -1, 1);
    ctx.fillStyle = whiteIn(dark);
    ctx.globalAlpha = 0.85;
    const flap = Math.sin(now * 60 + i) * 0.4;
    oval(ctx, 2, -11, 6, 10, 0.3 + flap);
    oval(ctx, 9, -9, 5, 9, 0.9 + flap);
    ctx.globalAlpha = 1;
    ctx.fillStyle = INK;
    polygon(ctx, [[12, -4], [21, 0], [12, 4]]);
    oval(ctx, 0, 0, 15, 11);
    ctx.fillStyle = moonlit('#ffc300', dark);
    oval(ctx, 0, 0, 12.5, 8.5);
    ctx.fillStyle = INK;
    ctx.fillRect(-1, -8, 4, 16);
    ctx.fillRect(6, -6, 3.5, 12);
    circle(ctx, -7, -2, 2.4);
    // Cross eyebrow.
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    line(ctx, [[-12, -5], [-5, -6]]);
    ctx.restore();
  }
};

const drawGnome: Artist = (ctx, g, { p, dark, plane, now }) => {
  const { x } = g;
  const skin = skinIn('#f6c9a4', dark);
  const white = whiteIn(dark);
  if (g.look === 0) {
    // Fishing for flies.
    const bob = Math.sin(now * 1.8) * 4;
    ctx.strokeStyle = p.decor;
    ctx.lineWidth = 3;
    line(ctx, [[x - 92, FLOOR - 178 + bob], [x - 92, FLOOR - 120 + bob]]);
    ctx.lineWidth = 6;
    curve(ctx, [x - 24, FLOOR - 66], [x - 56, FLOOR - 160], [x - 92, FLOOR - 178 + bob]);
  }
  ctx.fillStyle = p.solid;
  box(ctx, x - 33, FLOOR - 84, 66, 84, [26, 26, 8, 8]);
  ctx.fill();
  ctx.fillStyle = night(['#3a6ea5', '#2a9d8f', '#7b4fa3', '#ef476f', '#3a6ea5'][g.look % 5]!, dark);
  box(ctx, x - 28, FLOOR - 78, 56, 68, [22, 22, 4, 4]);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.fillRect(x - 28, FLOOR - 32, 56, 8);
  ctx.fillStyle = night('#ffc300', dark);
  box(ctx, x - 7, FLOOR - 35, 14, 14, 2);
  ctx.fill();
  // Face, beard, nose and hat.
  ctx.fillStyle = skin;
  circle(ctx, x, FLOOR - 84, 23);
  ctx.fillStyle = white;
  ctx.beginPath();
  ctx.moveTo(x - 25, FLOOR - 84);
  ctx.quadraticCurveTo(x - 24, FLOOR - 50, x, FLOOR - 36);
  ctx.quadraticCurveTo(x + 24, FLOOR - 50, x + 25, FLOOR - 84);
  ctx.quadraticCurveTo(x, FLOOR - 70, x - 25, FLOOR - 84);
  ctx.fill();
  ctx.fillStyle = INK;
  const glance = Math.sign(plane.x - x) * 1.5;
  for (const side of [-1, 1]) circle(ctx, x + side * 9 + glance, FLOOR - 88, 3);
  ctx.fillStyle = night('#f4977a', dark);
  oval(ctx, x, FLOOR - 78, 8, 7);
  ctx.fillStyle = p.solid;
  polygon(ctx, [[x - 31, FLOOR - 91], [x + 7, FLOOR - 160], [x + 31, FLOOR - 91]]);
  ctx.fillStyle = night('#e63946', dark);
  polygon(ctx, [[x - 24, FLOOR - 95], [x + 6, FLOOR - 149], [x + 24, FLOOR - 95]]);
};

export const GREENHOUSE_ART = {
  flytrap: drawFlytrap,
  sprinkler: drawSprinkler,
  beehive: drawBeehive,
  gnome: drawGnome,
} satisfies GadgetArt;
