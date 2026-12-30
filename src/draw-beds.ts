import { drawMattress } from './draw-garage.ts';
import { blend, type Palette } from './palettes.ts';
import { box, circle, type Ctx, line, type Point, polygon } from './shapes.ts';
import { type Bed, bedGive, bedTop, FLOOR } from './world.ts';

/** Everything that can be bounced on. */

/** Dust knocked out of the furniture by a landing. */
function drawDust(ctx: Ctx, b: Bed, worldTime: number): void {
  const u = (worldTime - b.hitAt) / 0.75;
  if (u >= 1 || b.kind === 'ball') return;
  const top = Math.min(FLOOR, bedTop(b, b.hitX));
  const out = 1 - (1 - u) ** 3;
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.75 * (1 - u);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (1.04 + (i / 8) * 0.92);
    const reach = out * (46 + ((i * 37) % 40));
    circle(ctx, b.hitX + Math.cos(a) * reach * 1.5, top + Math.sin(a) * reach * 0.8, (7 + ((i * 5) % 8)) * (0.5 + out * 0.7));
  }
  ctx.restore();
}

export function drawBed(ctx: Ctx, b: Bed, p: Palette, worldTime: number, dark: boolean, landed: number): void {
  drawDust(ctx, b, worldTime);
  const since = Math.min(worldTime - b.hitAt, landed);
  const squash = bedGive(since);
  const y = b.y + squash;
  const middle = b.x + b.w / 2;
  if (b.kind === 'mattress') return drawMattress(ctx, b, p, dark, squash);
  if (b.kind === 'ball') {
    const r = b.w / 2;
    ctx.save();
    ctx.translate(middle, FLOOR);
    ctx.scale(1 + squash / 260, 1 - squash / 130);
    ctx.fillStyle = p.accent;
    circle(ctx, 0, -r, r);
    // Its edge, ribs around it, and a shine.
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.45;
    for (const rx of [1, 0.68, 0.3]) {
      ctx.beginPath();
      ctx.ellipse(0, -r, (r - 2) * rx, r - 2, Math.PI / 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = dark ? 0.15 : 0.7;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-r * 0.42, -r * 1.5, 17, 9, -0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  if (b.kind === 'foam') {
    // Sheets of it, piled up anyhow.
    const tall = (FLOOR - y) / 4;
    for (const [i, [dx, less, color]] of ([[0, 0, '#8ec5ff'], [7, 9, '#ffd166'], [0, 4, '#ff8fa3'], [0, 0, '#8ec5ff']] as const).entries()) {
      ctx.fillStyle = p.solid;
      box(ctx, b.x + dx, y + i * tall, b.w - dx - less, tall + 2, 9);
      ctx.fill();
      ctx.fillStyle = dark ? blend(color, '#0a0d22', 0.76) : color;
      box(ctx, b.x + dx + 5, y + i * tall + 5, b.w - dx - less - 10, tall - 7, 5);
      ctx.fill();
    }
    return;
  }
  if (b.kind === 'chair') {
    // A swivel chair: a fat cushion on a star base with castors.
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    line(ctx, [[middle, b.y + 40], [middle, FLOOR - 22]]);
    ctx.lineWidth = 9;
    line(ctx, [[middle - 46, FLOOR - 13], [middle, FLOOR - 25], [middle + 46, FLOOR - 13]]);
    ctx.fillStyle = p.solid;
    for (const x of [-46, 0, 46]) circle(ctx, middle + x, FLOOR - 7, 7);
    box(ctx, b.x + 14, b.y + 38, b.w - 28, 12, 6);
    ctx.fill();
    ctx.fillStyle = p.accent;
    box(ctx, b.x - squash / 3, y, b.w + (squash * 2) / 3, b.y + 44 - y, 22);
    ctx.fill();
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.4;
    line(ctx, [[b.x + 16, b.y + 30 + squash * 0.3], [b.x + b.w - 16, b.y + 30 + squash * 0.3]]);
    ctx.globalAlpha = 1;
    return;
  }
  if (b.kind === 'tub') {
    // A rubber duck bobs in the foam.
    ctx.save();
    ctx.translate(b.x + b.w * 0.72, y + 6 + Math.sin(worldTime * 2.2) * 3 - squash);
    ctx.rotate(Math.sin(worldTime * 1.7) * 0.09);
    ctx.fillStyle = dark ? blend('#ffd43b', '#0a0d22', 0.6) : '#ffd43b';
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -14, 24, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    circle(ctx, -13, -33, 13);
    ctx.fillStyle = '#ff7b00';
    polygon(ctx, [[-24, -37], [-37, -31], [-24, -28]]);
    ctx.fillStyle = '#1b1b2f';
    circle(ctx, -16, -36, 2.6);
    ctx.restore();
    // Foam heaped along the top, then the tub on its feet.
    ctx.fillStyle = dark ? p.decor2 : '#ffffff';
    box(ctx, b.x + 6, y, b.w - 12, b.y + 38 - y, [24, 24, 0, 0]);
    ctx.fill();
    for (let i = 0; i < 9; i++) {
      circle(ctx, b.x + 28 + (i * (b.w - 56)) / 8, y + 13 + Math.sin(i * 2.4 + worldTime * 1.3) * 2, 14 + ((i * 5) % 7));
    }
    ctx.fillStyle = p.solid;
    for (const foot of [b.x + 48, b.x + b.w - 48]) circle(ctx, foot, FLOOR - 10, 10);
    ctx.fillStyle = p.accent;
    box(ctx, b.x + 6, b.y + 34, b.w - 12, FLOOR - 12 - b.y - 34, [4, 4, 34, 34]);
    ctx.fill();
    ctx.fillStyle = p.solid;
    box(ctx, b.x, b.y + 28, b.w, 13, 7);
    ctx.fill();
    return;
  }
  if (b.kind === 'lilypad') {
    // On a springy stalk, with a turned-up rim and a flower.
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 16;
    ctx.lineCap = 'butt';
    line(ctx, [[middle, y + 20], [middle, FLOOR]]);
    ctx.fillStyle = p.solid;
    box(ctx, b.x, y, b.w, 26, 13);
    ctx.fill();
    ctx.fillStyle = '#4cb963';
    box(ctx, b.x + 5, y + 5, b.w - 10, 16, 8);
    ctx.fill();
    ctx.fillStyle = '#7ed67f';
    box(ctx, b.x + 12, y + 5, b.w - 24, 6, 3);
    ctx.fill();
    for (const [dx, h] of [[-15, 15], [15, 15], [-8, 22], [8, 22], [0, 25]] as const) {
      ctx.fillStyle = dx === 0 ? '#ffd6e6' : '#f783ac';
      polygon(ctx, [[b.x + b.w - 34, y + 5], [b.x + b.w - 34 + dx - 6, y - h * 0.55], [b.x + b.w - 34 + dx, y - h], [b.x + b.w - 34 + dx + 6, y - h * 0.55]]);
    }
    return;
  }
  if (b.kind === 'trampoline') {
    // A net skirt, padded rim, and a mat that dips. Rain has pooled on it.
    ctx.fillStyle = p.solid;
    for (const x of [b.x + 14, middle - 6, b.x + b.w - 26]) ctx.fillRect(x, b.y + 14, 12, FLOOR - b.y - 14);
    ctx.fillStyle = blend(p.solid, p.decor2, 0.35);
    ctx.fillRect(b.x + 26, b.y + 20, b.w - 52, FLOOR - b.y - 34);
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 3;
    ctx.lineCap = 'butt';
    for (let x = b.x + 42; x < b.x + b.w - 30; x += 16) line(ctx, [[x, b.y + 20], [x, FLOOR - 14]]);
    if (squash > 0) {
      ctx.fillStyle = p.solid;
      ctx.beginPath();
      ctx.ellipse(middle, b.y + 16, b.w * 0.36, squash * 2, 0, 0, Math.PI);
      ctx.fill();
    }
    ctx.fillStyle = p.solid;
    box(ctx, b.x, b.y, b.w, 24, 9);
    ctx.fill();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#ffb703' : '#2ec4b6';
      ctx.fillRect(b.x + 6 + (i * (b.w - 12)) / 6, b.y + 6, (b.w - 12) / 6, 12);
    }
    ctx.fillStyle = '#8ec5ff';
    if (since < 0.9) {
      for (let i = 0; i < 12; i++) {
        const side = (i - 5.5) / 5.5;
        ctx.globalAlpha = 1 - since / 0.9;
        circle(ctx, b.hitX + side * since * 230, b.y - (1 - Math.abs(side) * 0.5) * 420 * since + 620 * since * since, 5 + (i % 3) * 2);
      }
      ctx.globalAlpha = 1;
    }
    return;
  }
  if (b.kind === 'drum') {
    // Shell, hoops and pegs, all squashed by a hit.
    ctx.save();
    ctx.translate(0, FLOOR);
    ctx.scale(1, (FLOOR - y) / (FLOOR - b.y));
    ctx.translate(0, -FLOOR);
    ctx.fillStyle = p.solid;
    box(ctx, b.x, b.y, b.w, FLOOR - b.y, 8);
    ctx.fill();
    ctx.fillStyle = p.accent;
    ctx.fillRect(b.x + 7, b.y + 17, b.w - 14, FLOOR - b.y - 30);
    ctx.strokeStyle = p.decor2;
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    line(ctx, Array.from({ length: 9 }, (_, i): Point => [b.x + 11 + (i * (b.w - 22)) / 8, i % 2 ? b.y + 24 : FLOOR - 20]));
    ctx.fillStyle = dark ? p.decor2 : '#fff8e6';
    box(ctx, b.x + 4, b.y + 3, b.w - 8, 11, 5);
    ctx.fill();
    ctx.restore();
    if (squash !== 0) {
      // It rings.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.globalAlpha = Math.max(0, 1 - since / 0.6);
      for (const side of [-1, 1]) {
        for (const r of [16, 32]) {
          ctx.beginPath();
          ctx.arc(middle + side * (b.w / 2 + 4 + since * 40), b.y + 10, r, side < 0 ? 2.5 : -0.65, side < 0 ? 3.8 : 0.65);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
    return;
  }
  if (b.kind === 'beanbag' || b.kind === 'pouf' || b.kind === 'toadstool') {
    ctx.save();
    ctx.translate(0, FLOOR);
    ctx.scale(1, (FLOOR - y) / (FLOOR - b.y));
    ctx.translate(0, -FLOOR);
    ctx.fillStyle = p.accent;
    if (b.kind === 'toadstool') {
      // A fat stalk under a spotted cap. The outline goes on last, so nothing spills over it.
      const rim = FLOOR - 46;
      const foot = FLOOR - 2.5;
      ctx.strokeStyle = p.solid;
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.fillStyle = dark ? p.decor2 : '#fff3df';
      ctx.beginPath();
      ctx.moveTo(middle - 30, rim);
      ctx.quadraticCurveTo(middle - 25, FLOOR - 18, middle - 38, foot);
      ctx.lineTo(middle + 38, foot);
      ctx.quadraticCurveTo(middle + 25, FLOOR - 18, middle + 30, rim);
      ctx.fill();
      ctx.stroke();
      // From where the dome meets the rim on one side to where it does on the other.
      const reach = (b.w / 2) * (1 - (46 / (FLOOR - b.y)) ** 2.6) ** (1 / 2.6);
      const cap = () => {
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) {
          const x = middle - reach * Math.cos((i / 48) * Math.PI);
          ctx.lineTo(x, bedTop(b, x));
        }
        ctx.quadraticCurveTo(middle, rim + 20, middle - reach, rim);
        ctx.closePath();
      };
      cap();
      ctx.fillStyle = dark ? p.accent : '#e63946';
      ctx.fill();
      ctx.fillStyle = dark ? p.decor2 : '#ffffff';
      for (const [dx, dy, r] of [[-58, 43, 12], [-20, 23, 15], [19, 50, 11], [43, 27, 12], [-24, 62, 8], [62, 54, 10]] as const) {
        circle(ctx, middle + dx, b.y + dy, r);
      }
      cap();
      ctx.stroke();
      ctx.restore();
      return;
    }
    ctx.beginPath();
    ctx.moveTo(b.x + 16, FLOOR);
    ctx.quadraticCurveTo(b.x, FLOOR, b.x + 0.5, bedTop(b, b.x + 0.5));
    for (let i = 1; i < 40; i++) {
      // Closer together near the edges, where it's steepest.
      const x = middle - (b.w / 2) * Math.cos((i / 40) * Math.PI);
      ctx.lineTo(x, bedTop(b, x));
    }
    ctx.lineTo(b.x + b.w - 0.5, bedTop(b, b.x + b.w - 0.5));
    ctx.quadraticCurveTo(b.x + b.w, FLOOR, b.x + b.w - 16, FLOOR);
    ctx.fill();
    ctx.strokeStyle = p.solid;
    ctx.fillStyle = p.solid;
    ctx.lineCap = 'round';
    if (b.kind === 'beanbag') {
      // Chunky stripes right across, as wide as it is at each height, and a loop to carry it by.
      const height = FLOOR - b.y;
      const reach = (up: number) => (b.w / 2) * (1 - (up / height) ** 2.6) ** (1 / 2.6);
      ctx.fillStyle = dark ? p.decor2 : '#fff8e6';
      for (const top of [0.86, 0.5]) {
        const ups = [0, 1, 2, 3, 4].map((i) => height * (top - i * 0.045));
        polygon(ctx, [
          ...ups.map((up): Point => [middle - reach(up), FLOOR - up]),
          ...[...ups].reverse().map((up): Point => [middle + reach(up), FLOOR - up]),
        ]);
      }
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(middle, b.y + 1, 10, Math.PI, 0);
      ctx.stroke();
    } else {
      // Polka dots, like the quilts, with a dimple where it's buttoned.
      ctx.save();
      ctx.clip();
      ctx.fillStyle = p.decor2;
      for (let row = 0; row < 3; row++) {
        for (let k = -4; k <= 4; k++) circle(ctx, middle + (k + (row % 2) / 2) * 34, b.y + 16 + row * 25, 6);
      }
      ctx.restore();
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(middle - 24, b.y + 2);
      ctx.quadraticCurveTo(middle, b.y + 14, middle + 24, b.y + 2);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  ctx.fillStyle = p.solid;
  ctx.fillRect(b.x + 14, FLOOR - 16, 14, 16);
  ctx.fillRect(b.x + b.w - 28, FLOOR - 16, 14, 16);
  if (b.kind === 'bed') {
    box(ctx, b.x, FLOOR - 40, b.w, 28, 8);
    ctx.fill();
    ctx.fillStyle = dark ? p.decor2 : '#ffffff';
    box(ctx, b.x + 4, y, b.w - 8, FLOOR - 36 - y, 16);
    ctx.fill();
    // Quilt, leaving the pillow end white.
    ctx.fillStyle = p.accent;
    box(ctx, b.x + 4, y, b.w - 90, FLOOR - 28 - y, [16, 4, 4, 4]);
    ctx.fill();
    ctx.fillStyle = p.bright;
    for (let x = b.x + 34; x < b.x + b.w - 110; x += 44) circle(ctx, x, y + 26, 7);
  } else {
    // Matches bedTop.
    const round = b.kind === 'armchair' ? 36 : 28;
    box(ctx, b.x, y, b.w, FLOOR - 12 - y, [round, round, 14, 14]);
    ctx.fill();
    ctx.fillStyle = p.accent;
    const seats = b.kind === 'armchair' ? 1 : 3;
    const cushion = (b.w - 32 - (seats - 1) * 4) / seats;
    for (let i = 0; i < seats; i++) {
      const left = i === 0 ? 24 : 12;
      const right = i === seats - 1 ? 24 : 12;
      box(ctx, b.x + 16 + i * (cushion + 4), y + 7, cushion, 58, [left, right, 12, 12]);
      ctx.fill();
    }
  }
}
