import { drawCarton } from './draw-garage.ts';
import { FROG } from './draw-frog.ts';
import { drawBricks } from './draw-outside.ts';
import { drawOverheadSolid } from './draw-overhead.ts';
import { drawRoomSolid } from './draw-rooms.ts';
import { scatter } from './maths.ts';
import { blend, CORD_IN_DARK, type Palette } from './palettes.ts';
import type { Wake } from './scene.ts';
import { box, circle, type Ctx, curve, drawGlow, line, type Point, polygon } from './shapes.ts';
import { BAG, CEILING, FLOOR, type Plant, type Shower, SHOWER_HEAD, type Solid, type Swing, SWING_RADIUS, swingPose } from './world.ts';

/** Furniture, ornaments and plants. */

/** Lampshades are paler than other furniture in the dark, as they hang where you fly. */
const shadeIn = (p: Palette, dark: boolean): string => (dark ? blend(p.accent, CORD_IN_DARK, 0.5) : p.accent);

export function drawSwing(ctx: Ctx, s: Swing, p: Palette, worldTime: number, dark: boolean): void {
  const pose = swingPose(s, worldTime);
  ctx.lineCap = 'butt';
  ctx.strokeStyle = dark ? CORD_IN_DARK : p.solid;
  ctx.lineWidth = 6;
  line(ctx, [[s.x, CEILING], [pose.x, pose.y]]);
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.rotate(-pose.angle);
  if (s.kind === 'bag') {
    const { half, radius } = BAG;
    // Straps, the bag, then bands of tape.
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 5;
    line(ctx, [[-radius + 8, -half + 6], [0, -half - 26], [radius - 8, -half + 6]]);
    ctx.fillStyle = p.accent;
    box(ctx, -radius, -half, radius * 2, half * 2, [14, 14, 20, 20]);
    ctx.fill();
    ctx.fillStyle = p.solid;
    ctx.fillRect(-radius, -half + 20, radius * 2, 9);
    ctx.fillRect(-radius, half - 36, radius * 2, 9);
    ctx.restore();
    return;
  }
  const r = SWING_RADIUS;
  if (!dark) {
    drawGlow(ctx, 0, r - 10, 85, '#fff3bf');
    ctx.fillStyle = '#fff3bf';
    circle(ctx, 0, r - 18, 17);
  }
  // A dome shade with a rim.
  ctx.fillStyle = shadeIn(p, dark);
  ctx.beginPath();
  ctx.arc(0, r - 20, r + 3, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = p.solid;
  box(ctx, -r - 7, r - 24, r * 2 + 14, 10, 5);
  ctx.fill();
  box(ctx, -11, -r + 10, 22, 16, 5);
  ctx.fill();
  ctx.restore();
}

/** Something to watch: 0 pong, 1 a bouncing frog, 2 a tiny flight, 3 fish, 4 typing, 5 a chart. */
function drawScreen(ctx: Ctx, x: number, y: number, w: number, h: number, show: number, time: number): void {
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
      ctx.fillRect(6, Math.max(0, Math.min(h - 26, follow(1 - bx / w))), 5, 26);
      ctx.fillRect(w - 11, Math.max(0, Math.min(h - 26, follow(bx / w))), 5, 26);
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
      ctx.fillStyle = '#1b1b2f';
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
        ctx.fillStyle = '#1b1b2f';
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

/** One ornament: books, vase, globe, trophy, picture or cactus. */
function drawTrinket(ctx: Ctx, s: Solid, p: Palette, rock: number): void {
  ctx.save();
  ctx.translate(s.x + s.w / 2, s.y + s.h);
  ctx.rotate(rock * 0.14);
  const { w, h } = s;
  switch (s.look) {
    case 0:
      for (const [i, color] of [p.accent, p.solid, p.bright].entries()) {
        ctx.fillStyle = color;
        box(ctx, -w / 2 + i * 4, -h / 3 - (i * h) / 3, w - i * 8, h / 3, 3);
        ctx.fill();
      }
      break;
    case 1:
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.34, w / 2, h * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-6, -h, 12, h * 0.5);
      ctx.fillStyle = p.solid;
      box(ctx, -10, -h, 20, 6, 3);
      ctx.fill();
      break;
    case 2:
      ctx.fillStyle = p.solid;
      box(ctx, -13, -6, 26, 6, 3);
      ctx.fill();
      circle(ctx, 0, -h + 22, 22);
      ctx.fillStyle = p.bright;
      circle(ctx, 0, -h + 22, 17);
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.ellipse(-4, -h + 18, 9, 6, 0.6, 0, Math.PI * 2);
      ctx.fill();
      circle(ctx, 8, -h + 29, 5);
      ctx.fillStyle = p.solid;
      ctx.fillRect(-3, -9, 6, 6);
      break;
    case 3:
      ctx.fillStyle = p.solid;
      box(ctx, -12, -9, 24, 9, 2);
      ctx.fill();
      ctx.fillRect(-3, -20, 6, 14);
      ctx.fillStyle = p.accent;
      box(ctx, -w / 2 + 4, -h, w - 8, h * 0.6, [3, 3, 13, 13]);
      ctx.fill();
      ctx.fillStyle = p.bright;
      circle(ctx, 0, -h + 11, 5);
      break;
    case 4:
      ctx.fillStyle = p.solid;
      box(ctx, -w / 2, -h, w, h, 4);
      ctx.fill();
      ctx.fillStyle = p.decor2;
      ctx.fillRect(-w / 2 + 6, -h + 6, w - 12, h - 12);
      ctx.fillStyle = FROG;
      circle(ctx, 0, -h / 2 + 5, 9);
      circle(ctx, -6, -h / 2 - 4, 4.5);
      circle(ctx, 6, -h / 2 - 4, 4.5);
      break;
    default:
      ctx.fillStyle = blend(p.accent, '#2f9e5a', 0.75);
      box(ctx, -8, -h, 16, h - 10, 8);
      ctx.fill();
      box(ctx, -15, -h + 14, 8, 15, 4);
      ctx.fill();
      box(ctx, 7, -h + 8, 8, 15, 4);
      ctx.fill();
      ctx.fillStyle = p.solid;
      polygon(ctx, [[-14, -18], [14, -18], [10, 0], [-10, 0]]);
  }
  ctx.restore();
}

/** Harmless, but wet. */
export function drawShower(ctx: Ctx, s: Shower, p: Palette, time: number): void {
  const middle = s.x + s.w / 2;
  ctx.save();
  ctx.lineCap = 'round';
  // A pale glass cubicle, a tray and the pipe.
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.16;
  ctx.fillRect(s.x, CEILING + 30, s.w, FLOOR - CEILING - 30);
  ctx.globalAlpha = 1;
  ctx.fillStyle = p.decor;
  ctx.fillRect(s.x - 5, CEILING + 30, 8, FLOOR - CEILING - 30);
  ctx.fillRect(s.x + s.w - 3, CEILING + 30, 8, FLOOR - CEILING - 30);
  box(ctx, s.x - 12, FLOOR - 9, s.w + 24, 12, 5);
  ctx.fill();
  ctx.fillRect(middle - 6, CEILING, 12, SHOWER_HEAD - CEILING - 10);
  box(ctx, middle - 58, SHOWER_HEAD - 16, 116, 18, [16, 16, 4, 4]);
  ctx.fill();
  ctx.strokeStyle = '#4f9be8';
  ctx.lineWidth = 4;
  const fall = FLOOR - SHOWER_HEAD;
  for (let i = 0; i < 38; i++) {
    const u = (time * 1.7 + i * 0.381) % 1;
    const across = scatter(i) - 0.5;
    const y = SHOWER_HEAD + 6 + u * (fall - 34);
    // Spreads out quickly, then falls straight.
    const x = middle + across * (100 + Math.min(1, u * 3) * (s.w - 116));
    ctx.globalAlpha = 0.75;
    line(ctx, [[x, y], [x, y + 24]]);
  }
  ctx.fillStyle = '#4f9be8';
  for (let i = 0; i < 9; i++) {
    const u = (time * 2.3 + i * 0.381) % 1;
    ctx.globalAlpha = 0.7 * (1 - u);
    circle(ctx, s.x + 14 + ((i * 0.618) % 1) * (s.w - 28), FLOOR - 10 - Math.sin(u * Math.PI) * 20, 4);
  }
  // Steam.
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 6; i++) {
    const u = (time * 0.22 + i * 0.381) % 1;
    ctx.globalAlpha = 0.28 * Math.sin(u * Math.PI);
    circle(ctx, s.x + ((i * 0.618) % 1) * s.w + Math.sin(time + i) * 14, FLOOR - 60 - u * 370, 18 + u * 26);
  }
  ctx.restore();
}

export function drawPlant(ctx: Ctx, plant: Plant, p: Palette, dark: boolean, time: number, wake: Wake): void {
  // Soft greens and a pale pot: background, like everything you can fly through.
  const mix = dark ? 0.12 : 0.66;
  const leaf = blend(p.decor, '#4dba78', mix);
  const leafDark = blend(p.decor, '#36995f', mix + 0.04);
  const pot = p.decor2;
  const rim = p.decor;
  const hanging = plant.kind === 'hanging';
  const sway = wake(plant.x, hanging ? 230 : 520) + Math.sin(time * 1.1 + plant.x) * 0.05;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.translate(plant.x, hanging ? CEILING : FLOOR);
  ctx.scale(plant.size, plant.size);
  const blade = (x: number, y: number, angle: number, length: number, width: number, color: string) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-width, -length * 0.55, 0, -length);
    ctx.quadraticCurveTo(width, -length * 0.55, 0, 0);
    ctx.fill();
    ctx.restore();
  };

  if (hanging) {
    ctx.rotate(-sway * 0.3);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 4;
    line(ctx, [[-30, 118], [0, 0], [30, 118]]);
    // Trailing vines with paired leaves.
    for (const [x, length] of [[-28, 120], [-12, 165], [8, 135], [26, 175]] as const) {
      ctx.strokeStyle = leafDark;
      const swing = -sway * 34;
      ctx.beginPath();
      ctx.moveTo(x, 135);
      ctx.quadraticCurveTo(x * 1.5, 135 + length * 0.5, x * 1.5 + swing, 135 + length);
      ctx.stroke();
      for (let d = 0.25; d <= 1; d += 0.25) {
        const lx = x * (1 + 0.5 * d) + swing * d * d;
        blade(lx, 135 + length * d, 2.2, 24, 11, leaf);
        blade(lx, 135 + length * d, -2.2, 24, 11, leafDark);
      }
    }
    ctx.fillStyle = pot;
    box(ctx, -38, 112, 76, 48, [8, 8, 26, 26]);
    ctx.fill();
    ctx.fillStyle = rim;
    box(ctx, -42, 108, 84, 12, 6);
    ctx.fill();
    ctx.restore();
    return;
  }

  const top = -62;
  if (plant.kind === 'snake') {
    for (const [x, a, length] of [[-16, -0.24, 118], [16, 0.22, 128], [-6, -0.08, 160], [8, 0.1, 146]] as const) {
      blade(x, top + 6, a + sway * 0.22, length, 17, leafDark);
      blade(x, top + 6, a + sway * 0.22, length * 0.9, 8, leaf);
    }
  } else if (plant.kind === 'fern') {
    for (let i = 0; i < 9; i++) {
      const a = (i - 4) * 0.34;
      blade(0, top + 6, a + sway * (0.3 + Math.abs(a) * 0.15), 118 - Math.abs(i - 4) * 7, 15, i % 2 ? leaf : leafDark);
    }
  } else {
    // A rubber plant: one stem with big round leaves.
    const bend = (h: number) => sway * 42 * (h / 190) ** 2;
    ctx.strokeStyle = leafDark;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, top);
    ctx.quadraticCurveTo(0, top - 100, bend(190), top - 190);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const h = 40 + i * 29;
      const side = i % 2 ? 1 : -1;
      blade(bend(h), top - h, side * (1.05 - i * 0.07) + sway * 0.3, 74 - i * 3, 27, i % 2 ? leaf : leafDark);
    }
    blade(bend(190), top - 185, sway * 0.4, 58, 20, leaf);
  }
  ctx.fillStyle = pot;
  polygon(ctx, [[-36, top + 8], [36, top + 8], [27, 0], [-27, 0]]);
  ctx.fillStyle = rim;
  box(ctx, -41, top, 82, 15, 6);
  ctx.fill();
  ctx.restore();
}

function drawTable(ctx: Ctx, s: Solid, p: Palette, dark: boolean): void {
  ctx.fillStyle = p.solid;
  if (s.look === 1) {
    // Laid for dinner, with a cloth to the floor.
    ctx.fillRect(s.x + 10, s.y + 8, s.w - 20, s.h - 8);
    const cloth = dark ? p.decor2 : '#fff8e6';
    ctx.fillStyle = cloth;
    ctx.fillRect(s.x + 16, s.y + 12, s.w - 32, s.h - 40);
    const count = Math.round((s.w - 32) / 38);
    const step = (s.w - 32) / count;
    for (let i = 0; i < count; i++) circle(ctx, s.x + 16 + (i + 0.5) * step, s.y + s.h - 28, step / 2);
    ctx.fillStyle = p.accent;
    ctx.fillRect(s.x + 16, s.y + s.h - 54, s.w - 32, 9);
    for (let i = 1; i < count; i++) ctx.fillRect(s.x + 14 + i * step, s.y + 18, 4, s.h - 78);
  } else {
    // Drawers, two deep if there's the height.
    ctx.fillRect(s.x + 10, s.y + 8, s.w - 20, s.h - 8);
    const across = Math.max(1, Math.round((s.w - 28) / 95));
    const down = s.h > 130 ? 2 : 1;
    const [w, h] = [(s.w - 28) / across, (s.h - 34) / down];
    for (let i = 0; i < across; i++) {
      for (let k = 0; k < down; k++) {
        const [x, y] = [s.x + 14 + i * w, s.y + 21 + k * h];
        ctx.fillStyle = p.accent;
        box(ctx, x + 4, y + 3, w - 8, h - 6, 5);
        ctx.fill();
        ctx.fillStyle = p.solid;
        box(ctx, x + w / 2 - 14, y + h / 2 - 4, 28, 8, 4);
        ctx.fill();
      }
    }
  }
  ctx.fillStyle = p.solid;
  box(ctx, s.x, s.y, s.w, 17, 8);
  ctx.fill();
}

/** Somebody's drawing of a frog, stuck to the fridge. */
function drawMagnets(ctx: Ctx, s: Solid, dark: boolean): void {
  const lit = (color: string) => (dark ? blend(color, '#0a0d22', 0.6) : color);
  ctx.fillStyle = lit('#ff6b9d');
  circle(ctx, s.x + 96, s.y + 32, 7);
  ctx.fillStyle = lit('#4cc9f0');
  box(ctx, s.x + 70, s.y + 42, 13, 13, 3);
  ctx.fill();
  ctx.save();
  ctx.translate(s.x + 84, s.y + s.h * 0.3 + 34);
  ctx.rotate(0.06);
  ctx.fillStyle = lit('#ffffff');
  ctx.fillRect(-27, 0, 54, 60);
  ctx.fillStyle = lit(FROG);
  box(ctx, -17, 24, 34, 24, 11);
  ctx.fill();
  for (const dx of [-9, 9]) circle(ctx, dx, 23, 7.5);
  ctx.fillStyle = lit('#1b1b2f');
  for (const dx of [-9, 9]) circle(ctx, dx, 22, 2.6);
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  curve(ctx, [-9, 35], [0, 45], [9, 35]);
  ctx.fillStyle = lit('#ffd43b');
  circle(ctx, 0, 3, 6);
  ctx.restore();
}

/** Some crates say which way up they go, and some say there's glass inside. */
function drawStamp(ctx: Ctx, s: Solid, p: Palette): void {
  const which = Math.floor(scatter(Math.round(s.x + s.y * 3)) * 4);
  if (which > 1) return;
  const [x, y] = [s.x + s.w / 2, s.y + s.h / 2];
  ctx.fillStyle = p.accent;
  ctx.fillRect(x - 17, y - 20, 34, 40);
  ctx.fillStyle = p.solid;
  if (which === 0) {
    for (const dx of [-8, 8]) {
      polygon(ctx, [[x + dx - 7, y - 2], [x + dx, y - 13], [x + dx + 7, y - 2]]);
      ctx.fillRect(x + dx - 2, y - 3, 4, 15);
    }
    return;
  }
  polygon(ctx, [[x - 10, y - 14], [x + 10, y - 14], [x + 7, y - 1], [x + 2, y + 3], [x - 2, y + 3], [x - 7, y - 1]]);
  ctx.fillRect(x - 2, y, 4, 12);
  ctx.fillRect(x - 8, y + 11, 16, 3);
}

export function drawSolid(ctx: Ctx, s: Solid, p: Palette, time: number, dark: boolean, wake: Wake): void {
  ctx.fillStyle = p.solid;
  switch (s.kind) {
    case 'cord':
      if (dark) ctx.fillStyle = CORD_IN_DARK;
      ctx.fillRect(s.x, s.y, s.w, s.h);
      break;
    case 'table':
      drawTable(ctx, s, p, dark);
      break;
    case 'lamp':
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
      break;
    case 'counter':
    case 'stove': {
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = p.accent;
      if (s.kind === 'stove') {
        box(ctx, s.x + 22, s.y + 38, s.w - 44, 54, 8);
        ctx.fill();
        ctx.fillStyle = p.wall;
        for (let i = 0; i < 4; i++) circle(ctx, s.x + 46 + i * 36, s.y + 22, 6);
      } else {
        const doors = Math.max(1, Math.round(s.w / 100));
        const door = (s.w - 10) / doors - 10;
        for (let i = 0; i < doors; i++) {
          box(ctx, s.x + 10 + i * (door + 10), s.y + 22, door, s.h - 34, 6);
          ctx.fill();
        }
      }
      break;
    }
    case 'toaster':
      ctx.fillStyle = p.bright;
      if (dark) ctx.fillStyle = p.accent;
      box(ctx, s.x, s.y, s.w, s.h, [18, 18, 6, 6]);
      ctx.fill();
      ctx.fillStyle = p.solid;
      box(ctx, s.x + 10, s.y, s.w - 20, 6, 3);
      ctx.fill();
      ctx.fillRect(s.x, s.y + s.h - 8, s.w, 8);
      box(ctx, s.x - 7, s.y + 16, 12, 8, 4);
      ctx.fill();
      break;
    case 'kettle':
      ctx.strokeStyle = p.solid;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(s.x + 32, s.y + 14, 22, Math.PI, 0);
      ctx.stroke();
      polygon(ctx, [[s.x + 50, s.y + 26], [s.x + 72, s.y + 4], [s.x + 78, s.y + 10], [s.x + 60, s.y + 46]]);
      ctx.fillStyle = p.accent;
      box(ctx, s.x, s.y + 12, 64, s.h - 12, [26, 26, 8, 8]);
      ctx.fill();
      ctx.fillStyle = p.solid;
      ctx.fillRect(s.x, s.y + s.h - 8, 64, 8);
      break;
    case 'fridge':
      box(ctx, s.x, s.y, s.w, s.h, [16, 16, 0, 0]);
      ctx.fill();
      ctx.fillStyle = p.accent;
      box(ctx, s.x + 9, s.y + 9, s.w - 18, s.h * 0.3, 8);
      ctx.fill();
      box(ctx, s.x + 9, s.y + s.h * 0.3 + 18, s.w - 18, s.h * 0.7 - 28, 8);
      ctx.fill();
      ctx.fillStyle = dark ? p.solid : '#ffffff';
      box(ctx, s.x + 20, s.y + s.h * 0.3 - 26, 8, 26, 4);
      ctx.fill();
      box(ctx, s.x + 20, s.y + s.h * 0.3 + 32, 8, 44, 4);
      ctx.fill();
      drawMagnets(ctx, s, dark);
      break;
    case 'carton':
      drawCarton(ctx, s, p, dark, time);
      break;
    case 'crate':
      box(ctx, s.x + 1, s.y + 1, s.w - 2, s.h - 2, 6);
      ctx.fill();
      ctx.fillStyle = p.accent;
      for (let i = 0; i < 3; i++) ctx.fillRect(s.x + 9, s.y + 10 + i * 19, s.w - 18, 14);
      drawStamp(ctx, s, p);
      break;
    case 'bin':
      polygon(ctx, [[s.x, s.y], [s.x + s.w, s.y], [s.x + s.w - 8, FLOOR], [s.x + 8, FLOOR]]);
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = 3;
      for (let i = 1; i < 5; i++) line(ctx, [[s.x + i * 11, s.y + 14], [s.x + 8 + i * 8, FLOOR - 7]]);
      ctx.fillStyle = p.solid;
      box(ctx, s.x - 3, s.y, s.w + 6, 9, 4);
      ctx.fill();
      break;
    case 'basin':
      ctx.strokeStyle = p.solid;
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x + s.w - 14, s.y + s.h);
      ctx.lineTo(s.x + s.w - 14, s.y + 12);
      ctx.quadraticCurveTo(s.x + s.w - 18, s.y + 3, s.x + s.w - 38, s.y + 5);
      ctx.stroke();
      ctx.fillStyle = dark ? p.decor2 : '#ffffff';
      ctx.lineWidth = 5;
      box(ctx, s.x + 3, s.y + 13, s.w - 32, s.h - 13, [4, 4, 20, 20]);
      ctx.stroke();
      ctx.fill();
      break;
    case 'post':
      // Wound with rope.
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = p.decor;
      for (let y = s.y + 8; y < FLOOR - 16; y += 11) ctx.fillRect(s.x + 3, y, s.w - 6, 5);
      ctx.fillStyle = p.solid;
      box(ctx, s.x - 30, FLOOR - 12, s.w + 60, 12, [6, 6, 0, 0]);
      ctx.fill();
      break;
    case 'perch':
      ctx.fillStyle = p.accent;
      box(ctx, s.x, s.y, s.w, s.h, 8);
      ctx.fill();
      break;
    case 'duct':
      box(ctx, s.x, s.y, s.w, s.h, [0, 0, 6, 6]);
      ctx.fill();
      break;
    case 'hood':
      box(ctx, s.x, s.y, s.w, s.h, [20, 20, 6, 6]);
      ctx.fill();
      ctx.fillStyle = p.accent;
      ctx.fillRect(s.x, s.y + s.h - 15, s.w, 9);
      ctx.fillStyle = '#fff3bf';
      for (const x of [46, s.w - 46]) circle(ctx, s.x + x, s.y + s.h - 1, 6);
      if (dark) {
        // One wide beam, right down to the stove: two little glows looked like bugs.
        const [from, to] = [s.y + s.h, FLOOR - 104];
        ctx.globalAlpha = 0.08;
        for (const spread of [30, 6]) polygon(ctx, [[s.x + 24, from], [s.x + s.w - 24, from], [s.x + s.w + spread - 24, to], [s.x - spread + 24, to]]);
        ctx.globalAlpha = 1;
      }
      break;
    case 'pan': {
      // Left rocking once the plane has gone by.
      const r = s.w / 2;
      ctx.save();
      ctx.translate(s.x + r, CEILING);
      ctx.rotate(-wake(s.x, s.y) * 0.16);
      ctx.translate(-s.x - r, -CEILING);
      ctx.fillRect(s.x + r - 6, s.y - 46, 12, 52);
      circle(ctx, s.x + r, s.y + r, r);
      ctx.fillStyle = s.look! % 2 ? p.bright : p.accent;
      if (dark) ctx.fillStyle = p.accent;
      circle(ctx, s.x + r, s.y + r, r - 7);
      ctx.fillStyle = p.solid;
      ctx.globalAlpha = 0.25;
      circle(ctx, s.x + r, s.y + r, r - 16);
      ctx.restore();
      break;
    }
    case 'plates':
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? p.solid : dark ? p.decor2 : '#ffffff';
        box(ctx, s.x + (i % 2) * 3, s.y + s.h - 9 - i * 8.7, s.w - (i % 2) * 6, 9, 4);
        ctx.fill();
      }
      break;
    case 'media':
      box(ctx, s.x, s.y, s.w, s.h - 8, 6);
      ctx.fill();
      ctx.fillRect(s.x + 16, FLOOR - 10, 12, 10);
      ctx.fillRect(s.x + s.w - 28, FLOOR - 10, 12, 10);
      ctx.fillStyle = p.accent;
      box(ctx, s.x + 10, s.y + 12, 74, s.h - 32, 4);
      ctx.fill();
      box(ctx, s.x + s.w - 84, s.y + 12, 74, s.h - 32, 4);
      ctx.fill();
      // A games console, with its light on.
      ctx.fillStyle = p.decor2;
      box(ctx, s.x + 102, s.y + 34, 66, 16, 4);
      ctx.fill();
      ctx.fillStyle = '#5ad17a';
      circle(ctx, s.x + 158, s.y + 42, 3);
      break;
    case 'tv':
      ctx.fillRect(s.x + s.w / 2 - 30, s.y + s.h - 14, 60, 14);
      box(ctx, s.x, s.y, s.w, s.h - 10, 9);
      ctx.fill();
      if (dark) drawGlow(ctx, s.x + s.w / 2, s.y + s.h / 2, 190, '#a5e8ff');
      drawScreen(ctx, s.x + 8, s.y + 8, s.w - 16, s.h - 26, s.look ?? 0, time);
      break;
    case 'monitor':
      ctx.fillRect(s.x + s.w / 2 - 7, s.y + s.h - 26, 14, 22);
      box(ctx, s.x + s.w / 2 - 30, s.y + s.h - 7, 60, 7, 3);
      ctx.fill();
      box(ctx, s.x, s.y, s.w, s.h - 22, 8);
      ctx.fill();
      if (dark) drawGlow(ctx, s.x + s.w / 2, s.y + 45, 150, '#a5e8ff');
      drawScreen(ctx, s.x + 7, s.y + 7, s.w - 14, s.h - 36, [4, 5, 0, 1, 2][s.look ?? 0]!, time);
      break;
    case 'wardrobe': {
      box(ctx, s.x, s.y, s.w, s.h - 10, [10, 10, 4, 4]);
      ctx.fill();
      ctx.fillRect(s.x + 12, FLOOR - 12, 18, 12);
      ctx.fillRect(s.x + s.w - 30, FLOOR - 12, 18, 12);
      const door = (s.w - 30) / 2;
      for (const x of [s.x + 11, s.x + 19 + door]) {
        ctx.fillStyle = p.accent;
        box(ctx, x, s.y + 16, door, s.h - 84, 6);
        ctx.fill();
        box(ctx, x, FLOOR - 58, door, 36, 6);
        ctx.fill();
        ctx.fillStyle = p.solid;
        circle(ctx, x + door / 2, FLOOR - 40, 5);
      }
      ctx.fillStyle = p.solid;
      for (const x of [-12, 12]) box(ctx, s.x + s.w / 2 + x - 3, s.y + s.h * 0.4, 6, 34, 3), ctx.fill();
      // A sleeve caught in the door.
      ctx.fillStyle = p.bright;
      if (dark) ctx.fillStyle = p.decor2;
      box(ctx, s.x + s.w / 2 - 7, s.y + s.h * 0.62, 24, 44, [3, 3, 9, 9]);
      ctx.fill();
      break;
    }
    case 'shelf':
      box(ctx, s.x, s.y, s.w, s.h, 6);
      ctx.fill();
      // Brackets are background.
      ctx.fillStyle = p.decor;
      for (const x of [s.x + 34, s.x + s.w - 34]) polygon(ctx, [[x - 5, s.y + s.h], [x + 5, s.y + s.h], [x + 5, s.y + s.h + 30]]);
      break;
    case 'trinket':
      drawTrinket(ctx, s, p, wake(s.x, s.y));
      break;
    case 'toilet':
      // Bowl, seat and foot.
      ctx.fillStyle = dark ? p.decor2 : '#ffffff';
      ctx.strokeStyle = p.solid;
      ctx.lineWidth = 6;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x + 6, s.y + 14);
      ctx.quadraticCurveTo(s.x + 10, s.y + 52, s.x + 36, s.y + 56);
      ctx.lineTo(s.x + 30, FLOOR - 3);
      ctx.lineTo(s.x + 84, FLOOR - 3);
      ctx.lineTo(s.x + 84, s.y + 14);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
      ctx.fillStyle = p.accent;
      box(ctx, s.x, s.y, s.w, 15, 7);
      ctx.fill();
      break;
    case 'cistern':
      ctx.fillStyle = dark ? p.decor2 : '#ffffff';
      ctx.strokeStyle = p.solid;
      ctx.lineWidth = 6;
      box(ctx, s.x + 4, s.y + 12, s.w - 8, s.h - 15, 6);
      ctx.stroke();
      ctx.fill();
      ctx.fillStyle = p.solid;
      box(ctx, s.x, s.y, s.w, 14, 5);
      ctx.fill();
      box(ctx, s.x - 4, s.y + 26, 16, 7, 3);
      ctx.fill();
      break;
    case 'printer':
      box(ctx, s.x, s.y, s.w, s.h, [12, 12, 5, 5]);
      ctx.fill();
      ctx.fillStyle = p.accent;
      box(ctx, s.x + 8, s.y + 26, s.w - 16, 12, 4);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      if (dark) ctx.fillStyle = p.decor2;
      ctx.fillRect(s.x + 24, s.y + 31, s.w - 48, 11);
      break;
    case 'filing':
      box(ctx, s.x + 1, s.y, s.w - 2, s.h, [8, 8, 0, 0]);
      ctx.fill();
      for (let y = s.y + 9; y + 60 < FLOOR; y += 72) {
        ctx.fillStyle = p.accent;
        box(ctx, s.x + 9, y, s.w - 18, 63, 5);
        ctx.fill();
        ctx.fillStyle = p.solid;
        box(ctx, s.x + s.w / 2 - 15, y + 32, 30, 7, 3);
        ctx.fill();
        ctx.fillStyle = p.decor2;
        ctx.fillRect(s.x + s.w / 2 - 12, y + 12, 24, 12);
      }
      break;
    case 'cooler': {
      box(ctx, s.x, s.y + 92, s.w, s.h - 92, [8, 8, 4, 4]);
      ctx.fill();
      ctx.fillStyle = dark ? '#33507f' : '#6cc4f5';
      ctx.strokeStyle = p.solid;
      ctx.lineWidth = 5;
      box(ctx, s.x + 5, s.y + 3, s.w - 10, 80, [20, 20, 10, 10]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = p.solid;
      ctx.fillRect(s.x + 20, s.y + 80, s.w - 40, 16);
      // Glug.
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.8;
      for (let i = 0; i < 3; i++) {
        const u = (time * 0.5 + i * 0.37) % 1;
        circle(ctx, s.x + 24 + i * 11, s.y + 74 - u * 56, 3 + i);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = p.accent;
      box(ctx, s.x + 14, s.y + 112, s.w - 28, 34, 5);
      ctx.fill();
      break;
    }
    case 'rack': {
      // A frame with rows of dumbbells.
      ctx.fillRect(s.x, s.y, 12, s.h);
      ctx.fillRect(s.x + s.w - 12, s.y, 12, s.h);
      const colors = [p.accent, p.bright];
      for (let y = s.y + 54, row = 0; y < FLOOR; y += 62, row++) {
        ctx.fillStyle = p.solid;
        box(ctx, s.x, y - 4, s.w, 14, 4);
        ctx.fill();
        const count = Math.floor((s.w - 30) / 66);
        const pitch = (s.w - 24) / count;
        for (let i = 0; i < count; i++) {
          const x = s.x + 12 + pitch * (i + 0.5);
          ctx.fillStyle = p.solid;
          ctx.fillRect(x - 14, y - 26, 28, 8);
          ctx.fillStyle = colors[(i + row) % 2]!;
          for (const end of [-26, 10]) {
            box(ctx, x + end, y - 41, 16, 37, 5);
            ctx.fill();
          }
        }
      }
      break;
    }
    case 'cabinet': {
      box(ctx, s.x, s.y, s.w, s.h, s.y === CEILING ? [0, 0, 10, 10] : [10, 10, 0, 0]);
      ctx.fill();
      ctx.fillStyle = p.accent;
      const door = (s.w - 36) / 2;
      for (const x of [s.x + 12, s.x + 24 + door]) {
        box(ctx, x, s.y + 12, door, s.h - 24, 6);
        ctx.fill();
      }
      ctx.fillStyle = p.bright;
      for (const x of [-14, 14]) circle(ctx, s.x + s.w / 2 + x, s.y + s.h / 2, 5);
      break;
    }
    case 'blades': {
      // Drawn with the paper planes hanging from it.
      if (s.look === 1) break;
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
      break;
    }
    case 'fan': {
      const r = s.w / 2;
      const x = s.x + r;
      const y = s.y + r;
      ctx.fillRect(x - 6, y, 12, r + 14);
      circle(ctx, x, y, r);
      ctx.fillStyle = p.accent;
      for (let i = 0; i < 3; i++) {
        const a = time * 13 + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * 19, y + Math.sin(a) * 19, 18, 11, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      circle(ctx, x, y, 7);
      break;
    }
    case 'bookcase':
      drawBookcase(ctx, s, p, wake);
      break;
    case 'globe':
      // Drawn apart, as it needs to know where the plane is.
      break;
    case 'books': {
      const colors = [p.accent, p.bright, p.solid];
      const count = Math.round(s.h / 26);
      for (let i = 0; i < count; i++) {
        // From the bottom up, swaying more towards the top.
        const y = FLOOR - (i + 1) * 26;
        const lean = (i / count) ** 2 * (Math.sin(time * 1.6 + s.x) * 5 + wake(s.x + s.w / 2, s.y) * 34);
        const inset = scatter(i + s.look!) * 14;
        const x = s.x + inset / 2 + (scatter(i * 3 + s.look!) - 0.5) * 8 + lean;
        const color = colors[(i + s.look!) % 3]!;
        ctx.fillStyle = p.solid;
        box(ctx, x, y, s.w - inset, 26, 6);
        ctx.fill();
        ctx.fillStyle = color === p.solid ? blend(p.solid, '#ffffff', dark ? 0.06 : 0.22) : color;
        box(ctx, x + 3, y + 3, s.w - inset - 6, 20, 4);
        ctx.fill();
        ctx.fillStyle = dark ? '#3a4270' : '#fff8e6';
        ctx.fillRect(x + s.w - inset - 14, y + 7, 11, 12);
      }
      break;
    }
    case 'clock': {
      const middle = s.x + s.w / 2;
      box(ctx, s.x, s.y + 24, s.w, s.h - 24, [8, 8, 4, 4]);
      ctx.fill();
      polygon(ctx, [[s.x - 6, s.y + 30], [middle - 26, s.y], [middle + 26, s.y], [s.x + s.w + 6, s.y + 30]]);
      ctx.fillStyle = dark ? p.accent : '#fff8e6';
      circle(ctx, middle, s.y + 72, 33);
      // It tells the right time.
      const now = new Date();
      const minutes = now.getMinutes() + now.getSeconds() / 60;
      ctx.strokeStyle = dark ? '#c9d2ff' : p.solid;
      ctx.lineCap = 'round';
      for (const [turn, length, width] of [[(now.getHours() % 12) / 12 + minutes / 720, 16, 6], [minutes / 60, 25, 4]] as const) {
        ctx.lineWidth = width;
        line(ctx, [[middle, s.y + 72], [middle + Math.sin(turn * Math.PI * 2) * length, s.y + 72 - Math.cos(turn * Math.PI * 2) * length]]);
      }
      // The pendulum, behind glass.
      const glass = s.h - 160;
      ctx.fillStyle = blend(p.solid, '#ffffff', dark ? 0.06 : 0.2);
      box(ctx, s.x + 16, s.y + 120, s.w - 32, glass, 8);
      ctx.fill();
      const swing = Math.sin(time * 3.2) * 0.17;
      const drop = glass - 34;
      ctx.strokeStyle = ctx.fillStyle = p.accent;
      ctx.lineWidth = 5;
      line(ctx, [[middle, s.y + 124], [middle + Math.sin(swing) * drop, s.y + 124 + Math.cos(swing) * drop]]);
      circle(ctx, middle + Math.sin(swing) * drop, s.y + 124 + Math.cos(swing) * drop, 14);
      break;
    }
    case 'piano':
    case 'speaker':
    case 'basket':
    case 'planter':
    case 'trunk':
      drawRoomSolid(ctx, s, p, dark, time);
      break;
    case 'pipes':
    case 'beam':
      drawOverheadSolid(ctx, s, p, dark, time);
      break;
    default:
      ctx.fillRect(s.x, s.y, s.w, s.h);
      if (s.kind === 'wall') {
        if (s.look === 1) drawBricks(ctx, s.x, s.y, s.h, p);
        // Trim marks the opening.
        ctx.fillStyle = p.accent;
        const y = s.y === CEILING ? s.y + s.h - 12 : s.y;
        ctx.fillRect(s.x, y, s.w, 12);
      }
  }
}

/** Rows of books, standing on the floor unless it's been knocked over. */
export function drawBookcase(ctx: Ctx, s: Pick<Solid, 'x' | 'y' | 'w' | 'h'>, p: Palette, wake: Wake): void {
  ctx.fillStyle = p.solid;
  box(ctx, s.x, s.y, s.w, s.h, [10, 10, 0, 0]);
  ctx.fill();
  const colors = [p.accent, p.bright, p.wall];
  for (let y = s.y + 14, row = 0; y + 62 < s.y + s.h; y += 72, row++) {
    for (let x = s.x + 14, i = 0; x + 13 <= s.x + s.w - 12; x += 17, i++) {
      const h = 38 + ((i * 5 + row * 3) % 4) * 6;
      ctx.fillStyle = colors[(i + row) % 3]!;
      // Books rock on their shelf, each a little differently.
      ctx.save();
      ctx.translate(x + 6.5, y + 58);
      ctx.rotate(wake(s.x + i * 9, s.y - 40) * (0.12 + ((i * 3 + row) % 4) * 0.06));
      ctx.fillRect(-6.5, -h, 13, h);
      ctx.restore();
    }
  }
}

/** Continents, as [longitude, latitude, width, height] in turns and fractions of the radius. */
const CONTINENTS = [
  [0.02, -0.42, 0.95, 0.62], [0.09, 0.02, 0.5, 0.4], [0.15, 0.46, 0.55, 0.62], [0.36, -0.5, 0.6, 0.4], [0.47, -0.3, 1.05, 0.66],
  [0.45, 0.28, 0.62, 0.72], [0.62, -0.42, 0.9, 0.5], [0.74, 0.44, 0.66, 0.42], [0.86, -0.12, 0.3, 0.24],
] as const;

/** Spins as the plane goes by. Its angle depends only on where the plane is. */
export function drawGlobe(ctx: Ctx, s: Solid, p: Palette, dark: boolean, planeX: number): void {
  const r = s.w / 2;
  const [x, y] = [s.x + r, s.y + r];
  const past = planeX - x + 280;
  const turn = past < 0 ? 0 : 3.5 * (1 - Math.exp(-((past / 420) ** 2)));
  ctx.save();
  // It's a night light as well.
  if (dark) drawGlow(ctx, x, y, r * 1.7, '#8fd0ff');
  ctx.lineCap = 'round';
  ctx.strokeStyle = ctx.fillStyle = p.solid;
  box(ctx, x - 34, y + r + 6, 68, 12, 6);
  ctx.fill();
  // The arm that holds it, from pole to pole.
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(x, y, r + 7, -1.15, 1.99);
  ctx.stroke();
  ctx.translate(x, y);
  ctx.rotate(0.41);
  circle(ctx, 0, 0, r);
  ctx.beginPath();
  ctx.arc(0, 0, r - 4, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = dark ? '#4590cf' : '#5bb8f0';
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.fillStyle = dark ? '#62b27a' : '#6cc56b';
  for (const [lon, lat, w, h] of CONTINENTS) {
    const a = ((((lon + turn) % 1) + 1) % 1) * Math.PI * 2;
    // Only the near side shows, narrowing towards the edges.
    if (Math.cos(a) < -0.25) continue;
    const across = Math.sqrt(1 - lat * lat);
    ctx.beginPath();
    ctx.ellipse(Math.sin(a) * r * across, lat * r, Math.max(1, (w / 2) * r * (0.25 + 0.75 * Math.max(0, Math.cos(a)))), (h / 2) * r, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = dark ? 0.05 : 0.22;
  ctx.beginPath();
  ctx.ellipse(-r * 0.35, -r * 0.45, r * 0.3, r * 0.2, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
