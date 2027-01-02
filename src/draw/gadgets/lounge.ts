import { clamp01 } from '../../maths.ts';
import { BOWL, fishPose, POOL, poolPose, sheepPoses, TREE, treePose } from '../../world/gadgets/lounge.ts';
import { CHILD, FLOOR } from '../../world/space.ts';
import { INK, moonlit, night, whiteIn } from '../palettes.ts';
import { crashFace, drawHead, drawPersonBody, type Face, features, figure, GASP_SECONDS, hairIn, skinIn } from '../people.ts';
import { CAT, drawCatCollar, drawCatHead, drawCatLeg, furIn } from '../pets.ts';
import { box, circle, FONT, line, outline, oval, type Point, polygon } from '../shapes.ts';
import { type Artist, type GadgetArt, limb } from './kit.ts';

/** How everything that moves in living rooms and bedrooms looks. */

const drawFish: Artist = (ctx, g, { p, dark, now }) => {
  const pose = fishPose(g, now);
  const orange = night('#ff8c1a', dark);
  const goldfish = (fx: number, fy: number, angle: number, facing: number) => {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.scale(facing, 1);
    ctx.rotate(angle);
    const flick = Math.sin(now * 18) * 6;
    const tail: Point[] = [[-10, 0], [-28, -12 + flick], [-22, 0], [-28, 12 + flick]];
    // The border goes all the way round the tail, however it bends.
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    outline(ctx, tail);
    for (const [color, grow] of [[p.solid, 3], [orange, 0]] as const) {
      ctx.fillStyle = color;
      polygon(ctx, tail);
      oval(ctx, 0, 0, 18 + grow, 12 + grow);
    }
    ctx.fillStyle = night('#ffb54d', dark);
    oval(ctx, -2, 5, 9, 4);
    ctx.fillStyle = '#ffffff';
    circle(ctx, 9, -3, 5);
    ctx.fillStyle = INK;
    circle(ctx, 10.5, -3, 2.6);
    ctx.restore();
  };
  const cy = g.y - BOWL.radius + 4;
  const leaping = pose.f > 0 && pose.f < 1;
  const facing = -pose.from;
  for (const side of [-1, 1]) {
    const x = g.x + side * BOWL.apart;
    ctx.fillStyle = p.solid;
    ctx.fillRect(x - 36, g.y + 8, 72, FLOOR - g.y - 8);
    ctx.fillStyle = p.accent;
    box(ctx, x - 27, g.y + 26, 54, FLOOR - g.y - 38, 5);
    ctx.fill();
    ctx.fillStyle = p.solid;
    box(ctx, x - 54, g.y, 108, 16, 6);
    ctx.fill();
    // Water, then whoever's home, then the glass.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, cy, BOWL.radius - 3, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = whiteIn(dark);
    ctx.globalAlpha = dark ? 0.1 : 0.5;
    ctx.fillRect(x - 50, cy - 50, 100, 100);
    ctx.globalAlpha = 1;
    ctx.fillStyle = dark ? '#24407a' : '#5bc0eb';
    const splash = side === pose.from && pose.swim > 0 ? Math.exp(-pose.swim * 5) * 8 : 0;
    ctx.beginPath();
    ctx.moveTo(x - 50, cy + 50);
    for (let i = 0; i <= 10; i++) ctx.lineTo(x - 50 + i * 10, cy - 15 + Math.sin(i * 1.2 + now * 4) * (2 + splash));
    ctx.lineTo(x + 50, cy + 50);
    ctx.fill();
    ctx.fillStyle = p.accent;
    ctx.fillRect(x - 50, cy + 29, 100, 14);
    if (!leaping && side === pose.from) {
      // It circles down, then lines up its run.
      const dip = Math.sin(pose.swim * Math.PI);
      goldfish(x - facing * 4 + Math.sin(pose.swim * Math.PI * 2) * 12, cy + 2 + dip * 12, pose.swim > 0.75 ? -0.6 : 0.1, facing);
    }
    ctx.restore();
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, cy, BOWL.radius - 2, -1.0, Math.PI + 1.0);
    ctx.stroke();
    ctx.lineWidth = 7;
    line(ctx, [[x - 25, cy - 36], [x + 25, cy - 36]]);
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = dark ? 0.25 : 0.8;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, cy, BOWL.radius - 13, Math.PI * 1.02, Math.PI * 1.25);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (leaping) {
    goldfish(pose.x, pose.y, pose.angle, facing);
    ctx.fillStyle = dark ? '#6f8fdc' : '#4c9be8';
    ctx.strokeStyle = p.solid;
    for (const i of [1, 2, 3]) {
      const f = pose.f - i * 0.045;
      if (f > 0) circle(ctx, g.x + facing * BOWL.apart * (2 * f - 1), g.y - 40 - g.size * 4 * f * (1 - f) + i * 7, 5.5 - i);
    }
  }
};

const drawCattree: Artist = (ctx, g, light) => {
  const { p, dark, plane, now } = light;
  const { out, wiggle, x, y, holeY, headX, headY } = treePose(g);
  const side = g.side ?? 1;
  const top = holeY - TREE.box / 2;
  const rope = night('#e0b98a', dark);
  // The post, wound with rope.
  ctx.fillStyle = p.solid;
  ctx.fillRect(g.x - 18, top + TREE.box - 6, 36, FLOOR - top - TREE.box);
  ctx.fillStyle = rope;
  ctx.fillRect(g.x - 13, top + TREE.box, 26, FLOOR - top - TREE.box - 14);
  ctx.fillStyle = night('#b98a5a', dark);
  for (let ry = top + TREE.box + 8; ry < FLOOR - 24; ry += 11) ctx.fillRect(g.x - 13, ry, 26, 3);
  ctx.fillStyle = p.solid;
  box(ctx, g.x - 62, FLOOR - 20, 124, 20, [9, 9, 3, 3]);
  ctx.fill();
  // A toy to bat about, when there are no planes.
  const swing = Math.sin(now * 2.2 + g.phase * 6) * 7;
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 3;
  line(ctx, [[g.x - 42, top + TREE.box - 4], [g.x - 42 + swing, top + TREE.box + 34]]);
  ctx.fillStyle = p.solid;
  circle(ctx, g.x - 42 + swing, top + TREE.box + 40, 10);
  ctx.fillStyle = night(p.bright, dark);
  circle(ctx, g.x - 42 + swing, top + TREE.box + 40, 7);

  // The box shivers as the cat gets ready.
  ctx.save();
  ctx.translate(Math.sin(now * 55) * 2.5 * wiggle, 0);
  ctx.fillStyle = p.solid;
  box(ctx, g.x - TREE.half, top, TREE.half * 2, TREE.box, 18);
  ctx.fill();
  ctx.fillStyle = p.accent;
  box(ctx, g.x - TREE.half + 6, top + 6, TREE.half * 2 - 12, TREE.box - 12, 13);
  ctx.fill();
  ctx.fillStyle = p.solid;
  circle(ctx, g.x, holeY, 35);
  ctx.fillStyle = '#0b0d1c';
  circle(ctx, g.x, holeY, 31);
  if (g.t < 0) {
    // Just two eyes in the dark, following you.
    const look = Math.atan2(plane.y - holeY, plane.x - g.x);
    const shut = (now + g.phase * 9) % 3.7 < 0.13;
    for (const eye of [-1, 1]) {
      ctx.fillStyle = CAT.eye;
      if (shut) ctx.fillRect(g.x + eye * 11 - 7, holeY - 1, 14, 3);
      else {
        circle(ctx, g.x + eye * 11, holeY, 7.5);
        ctx.fillStyle = INK;
        circle(ctx, g.x + eye * 11 + Math.cos(look) * 2.6, holeY + Math.sin(look) * 2.6, 4.4);
      }
    }
  } else {
    // Out it leans, with its arm behind its shoulder.
    const [dx, dy] = [headX - g.x, headY - holeY];
    if (out > 0) {
      const from: Point = [g.x + dx * 0.45, holeY + dy * 0.45 + 8];
      // Claws, and the paw they're on.
      const aim = Math.atan2(y - from[1], x - from[0]);
      const claws = [-0.6, 0, 0.6].map((turn): Point[] => {
        const [cx, cy] = [Math.cos(aim + turn), Math.sin(aim + turn)];
        return [[x + cx * 9 - cy * 4, y + cy * 9 + cx * 4], [x + cx * 23, y + cy * 23], [x + cx * 9 + cy * 4, y + cy * 9 - cx * 4]];
      });
      ctx.strokeStyle = p.solid;
      ctx.lineWidth = 6;
      ctx.lineJoin = 'round';
      for (const claw of claws) outline(ctx, claw);
      drawCatLeg(ctx, p, dark, from, [x, y], 21);
      ctx.fillStyle = whiteIn(dark);
      for (const claw of claws) polygon(ctx, claw);
    }
    ctx.lineCap = 'round';
    const far = Math.hypot(dx, dy);
    const shoulders = 22;
    for (const [color, w] of [[p.solid, shoulders * 2 + 7], [furIn(CAT.fur, dark), shoulders * 2]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      line(ctx, [[g.x, holeY + 2], [g.x + dx * 0.6, holeY + 2 + dy * 0.6]]);
    }
    // Its other paw rests on the rim.
    const resting = Math.min(1, far / 24);
    drawCatLeg(ctx, p, dark, [g.x + dx * 0.5, holeY + 8 + dy * 0.5], [g.x + side * 4 * resting, holeY + 8 + 20 * resting], 13);
    ctx.save();
    ctx.translate(headX, headY);
    // Along its neck, then across it.
    drawCatCollar(ctx, dark, Math.atan2(2 - dy, -dx), (cx, cy) => {
      const t = clamp01(((cx + dx) * dx + (cy + dy - 2) * dy) / Math.max(1, far * far) / 0.6) * 0.6;
      return Math.hypot(cx + dx - dx * t, cy + dy - 2 - dy * t) < shoulders;
    });
    ctx.restore();
    // Looking whichever way you are.
    ctx.save();
    ctx.translate(headX, headY);
    ctx.scale(-side, 1);
    drawCatHead(ctx, p, dark, [((headX - plane.x) * side) / 160, (plane.y - headY) / 160]);
    ctx.restore();
  }
  ctx.restore();
};

const drawPool: Artist = (ctx, g, light) => {
  const { p, dark, now } = light;
  const { x, y, f, draw } = poolPose(g, now);
  const [a, b] = [g.x - POOL.from, g.x - POOL.to];
  const top = FLOOR - POOL.height;
  // Bent on getting this one right, until it goes wrong.
  const headY = g.y - 95;
  const face: Face = {
    gaze: Math.atan2(y - headY, x - g.x),
    mouth: f === 0 ? 'focus' : f < 0.75 ? 'gasp' : 'frown',
  };
  drawPersonBody(ctx, figure({ x: g.x, y: g.y, look: g.look, startledAt: f > 0 && f < 1 ? now - f * GASP_SECONDS : -1 }), dark, light.plane, now, 7, face);

  // The cabinet reaches the floor, on stubby feet.
  ctx.fillStyle = p.solid;
  box(ctx, a, top, b - a, 34, 9);
  ctx.fill();
  ctx.fillRect(a + 14, top + 28, b - a - 28, POOL.height - 40);
  for (const foot of [a + 14, b - 48]) ctx.fillRect(foot, FLOOR - 16, 34, 16);
  ctx.fillRect(a + 48, FLOOR - 14, b - a - 96, 6);
  ctx.fillStyle = p.accent;
  box(ctx, a + 24, top + 42, b - a - 48, 42, 5);
  ctx.fill();
  // Felt along the top, with a pocket at each end and one in the middle.
  ctx.fillStyle = night('#2fa866', dark);
  box(ctx, a + 6, top + 4, b - a - 12, 10, 4);
  ctx.fill();
  ctx.fillStyle = INK;
  for (const px of [a + 20, (a + b) / 2, b - 20]) {
    box(ctx, px - 9, top + 4, 18, 13, 5);
    ctx.fill();
  }
  // What they were aiming for.
  const colors = ['#ffc300', '#e63946', '#3a86ff'];
  colors.forEach((color, i) => {
    ctx.fillStyle = INK;
    circle(ctx, a + 52 + i * 21, top - 8, 11);
    ctx.fillStyle = night(color, dark);
    circle(ctx, a + 52 + i * 21, top - 8, 8.5);
    ctx.fillStyle = whiteIn(dark);
    circle(ctx, a + 50 + i * 21, top - 10, 3);
  });

  // The cue slides through one hand, pushed by the other.
  const tip: Point = [g.x - POOL.spot + 15 + draw, top - 10 - (f > 0 ? Math.min(1, f * 6) * 16 : 0)];
  const butt: Point = [g.x + 78 + draw, g.y + 6];
  const along = (u: number): Point => [tip[0] + (butt[0] - tip[0]) * u, tip[1] + (butt[1] - tip[1]) * u];
  ctx.lineCap = 'round';
  for (const [color, w] of [[p.solid, 10], [night('#d9a066', dark), 5]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    line(ctx, [tip, butt]);
  }
  ctx.strokeStyle = night('#7a3e1d', dark);
  ctx.lineWidth = 5;
  line(ctx, [along(0.72), butt]);
  ctx.strokeStyle = whiteIn(dark);
  line(ctx, [tip, along(0.03)]);
  const front = along((g.x - 74 - tip[0]) / (butt[0] - tip[0]));
  limb(ctx, g, light, [g.x - 27, g.y - 47], front, -10);
  limb(ctx, g, light, [g.x + 27, g.y - 47], along(0.86), 16);

  // The cue ball.
  ctx.save();
  ctx.globalAlpha = clamp01((1.3 - f) / 0.1);
  ctx.fillStyle = INK;
  circle(ctx, x, y, POOL.ball + 1.5);
  ctx.fillStyle = whiteIn(dark);
  circle(ctx, x, y, POOL.ball - 1.5);
  ctx.fillStyle = moonlit('#e63946', dark);
  circle(ctx, x + Math.cos(f * 11) * 5, y + Math.sin(f * 11) * 5, 2.4);
  ctx.restore();
};

const drawSheep: Artist = (ctx, g, { p, dark, now, plane }) => {
  const look = features(g.look);
  // A child, fast asleep with their head on the pillow.
  const breath = Math.sin(now * 1.6) * 2;
  // A crash opens one sleepy eye.
  const peek = crashFace(plane, g.x + 148, FLOOR - 70, g.look);
  const shut = peek ? [11] : [-12, 11];
  ctx.save();
  ctx.translate(g.x + 148, FLOOR - 70 - breath * 0.3);
  ctx.rotate(0.18);
  ctx.scale(CHILD, CHILD);
  drawHead(ctx, 0, skinIn(look.skin, dark), hairIn(look.hair, dark), look.style === 1, { gaze: (peek?.gaze ?? 0) - 0.18, mouth: 'smile' });
  // Closed eyes over the open ones.
  ctx.fillStyle = skinIn(look.skin, dark);
  for (const ex of shut) circle(ctx, ex, 2, 8.6);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  for (const ex of shut) {
    ctx.beginPath();
    ctx.arc(ex, 1, 6, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  ctx.restore();
  // Tucked in.
  ctx.fillStyle = p.accent;
  box(ctx, g.x + 64, FLOOR - 92 - breath, 62, 64 + breath, [20, 26, 6, 6]);
  ctx.fill();
  ctx.fillStyle = whiteIn(dark);
  ctx.font = `800 22px ${FONT}`;
  ctx.textAlign = 'center';
  for (const i of [0, 1, 2]) {
    const u = (now * 0.32 + i / 3) % 1;
    ctx.globalAlpha = Math.sin(u * Math.PI) * 0.9;
    ctx.fillText('z', g.x + 176 + u * 34 + Math.sin(u * 8) * 5, FLOOR - 104 - u * 62);
  }
  for (const s of sheepPoses(g, now)) {
    if (s.there <= 0) continue;
    ctx.save();
    ctx.globalAlpha = s.there;
    ctx.translate(s.x, s.y);
    // They're heading left.
    ctx.scale(-1, 1);
    ctx.rotate(-s.angle);
    const kick = s.angle * 16;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    for (const [lx, dir] of [[-17, -1], [-9, -1], [11, 1], [19, 1]] as const) line(ctx, [[lx, 14], [lx + dir * 7 + kick, 30]]);
    for (const [color, grow] of [[INK, 3], [whiteIn(dark), 0]] as const) {
      // All in one go, or its lumps would show through each other as it fades.
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const [cx, cy, r] of [[-20, 0, 13], [-9, -11, 14], [9, -11, 14], [19, 0, 13], [8, 9, 13], [-9, 9, 13], [0, 0, 16]] as const) {
        ctx.moveTo(cx + r + grow, cy);
        ctx.arc(cx, cy, r + grow, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    ctx.fillStyle = INK;
    oval(ctx, 32, -7, 11, 9, 0.35);
    oval(ctx, 24, -14, 7, 4, -0.5);
    ctx.fillStyle = '#ffffff';
    circle(ctx, 33, -9, 3.6);
    ctx.fillStyle = INK;
    circle(ctx, 34, -9, 1.8);
    ctx.restore();
  }
};

export const LOUNGE_ART = {
  fish: drawFish,
  cattree: drawCattree,
  pool: drawPool,
  sheep: drawSheep,
} satisfies GadgetArt;
