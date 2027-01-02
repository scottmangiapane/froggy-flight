import type { Display } from '../app/display.ts';
import { introPose, LAUNCH_SECONDS, SHELF, TERRARIUM } from '../flight/intro.ts';
import { clamp01, ease } from '../maths.ts';
import { WORLD_HEIGHT, WORLD_TOP } from '../world/space.ts';
import { drawFrog, drawFrogHaunch, drawFrogLegs, drawPlane, EAGER, FROG_DARK } from './frog.ts';
import { drawSolid } from './furniture/index.ts';
import { blend, type Palette } from './palettes.ts';
import { type Scene, scaleOf, type Wake } from './scene.ts';
import { box, circle, type Ctx, FONT, polygon } from './shapes.ts';

/** The title screen: the shelf, the escape from the terrarium, and how to play. */

/** Wordless "press": a fingertip pushing down, with ripples. */
export function drawHint(ctx: Ctx, x: number, y: number, time: number): void {
  const u = (time * 0.8) % 1;
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.globalAlpha = 1 - u;
  ctx.beginPath();
  ctx.arc(x, y, 18 + u * 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  circle(ctx, x, y, 17 - Math.sin(u * Math.PI) * 4);
  ctx.restore();
}

/** All there is on a phone held upright: one turning on its side, which stands the frog on it upright. */
export function drawPleaseTurn({ ctx, width, height }: Display, time: number): void {
  const t = time % 2.8;
  const u = clamp01((t - 0.7) / 0.7);
  const turn = ease(u);
  ctx.save();
  // Matches the page behind.
  ctx.fillStyle = '#ffe066';
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = Math.min(1, t / 0.25, (2.8 - t) / 0.25);
  ctx.translate(width / 2, height / 2);
  ctx.scale(width / 150, width / 150);
  ctx.rotate((-turn * Math.PI) / 2);
  ctx.fillStyle = '#26324a';
  box(ctx, -23, -40, 46, 80, 9);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  box(ctx, -18, -33, 36, 66, 4);
  ctx.fill();
  ctx.rotate(Math.PI / 2);
  ctx.translate(0, 12);
  ctx.scale(0.75, 0.75);
  drawFrog(ctx, { ...EAGER, time });
  drawFrogHaunch(ctx);
  ctx.restore();
}

/** How far down the screen the terrarium's lid is. */
const lidOf = (display: Display): number =>
  (TERRARIUM.y - 20 - WORLD_TOP) * scaleOf(display) + (display.height - WORLD_HEIGHT * scaleOf(display)) / 2;

/** Where the title goes, and how big, with the way to start below it and, if there is one, the other way to fly below that. */
export function titlePlace(display: Display, shelfEnd: number, both: boolean): { x: number; y: number; size: number; hintY: number; modeX: number; modeY: number } {
  const { width, height, safe } = display;
  // Beside the shelf if there's room, otherwise above it.
  const room = width - safe.right - shelfEnd;
  const beside = room > height * 0.9;
  const x = beside ? shelfEnd + room / 2 : width / 2;
  // Above, it has to fit between the best score and the terrarium.
  const size = Math.min(84, (beside ? room : width) / 7.2, beside ? Infinity : (lidOf(display) - 60) / 1.2);
  // A phone only just has the height for it all.
  const tight = both && height < 520;
  const y = beside ? height * (tight ? 0.33 : 0.4) : Math.min(safe.top + Math.max(size * 1.9, height * 0.17), lidOf(display) - size * 0.68);
  const hintY = beside ? y + size * (tight ? 1.4 : 1.55) : height - safe.bottom - height * 0.1;
  // The switch keeps clear of the terrarium, where there's room.
  const modeX = !beside && room > 345 ? shelfEnd + room / 2 : x;
  return { x, y, size, hintY, modeX, modeY: beside ? Math.min(hintY + 92, height - safe.bottom - 62) : y + size * 1.35 };
}

export function drawTitle(display: Display, shelfEnd: number, both: boolean, time: number, alpha: number): void {
  const { ctx } = display;
  if (alpha === 0) return;
  const { x, y, size, hintY } = titlePlace(display, shelfEnd, both);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.strokeStyle = FROG_DARK;
  ctx.lineWidth = size * 0.22;
  ctx.strokeText('Froggy Flight', x, y);
  ctx.fillStyle = '#d9f99d';
  ctx.fillText('Froggy Flight', x, y);
  if (alpha === 1) drawHint(ctx, x, hintY, time);
  ctx.restore();
}

/** The shelf by the first flight, with the terrarium the frog escaped from. */
export function drawShelf(ctx: Ctx, scene: Scene, p: Palette, wake: Wake): void {
  const { x, y, w, h } = TERRARIUM;
  const pose = introPose(scene.intro ?? LAUNCH_SECONDS, scene.time);
  drawSolid(ctx, { kind: 'bookcase', ...SHELF }, { p, dark: false, time: scene.time, wake, planeX: scene.run.plane.x });
  ctx.save();
  ctx.lineCap = 'round';
  // Inside, from the back: misty glass, plants, soil and a pool.
  ctx.save();
  box(ctx, x, y, w, h, 12);
  ctx.clip();
  ctx.fillStyle = blend(p.wall, '#e6fff4', 0.62);
  ctx.fillRect(x, y, w, h);
  const leaf = (lx: number, angle: number, length: number, color: string) => {
    ctx.save();
    ctx.translate(lx, y + h - 24);
    ctx.rotate(angle + Math.sin(scene.time * 1.3 + lx) * 0.03);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-11, -length * 0.55, 0, -length);
    ctx.quadraticCurveTo(11, -length * 0.55, 0, 0);
    ctx.fill();
    ctx.restore();
  };
  for (const [lx, a, length] of [[20, -0.35, 62], [26, 0.05, 82], [32, 0.4, 58], [124, -0.3, 54], [131, 0.12, 70]] as const) {
    leaf(x + lx, a, length, length > 60 ? '#4dba78' : '#36995f');
  }
  ctx.fillStyle = '#8a5a3c';
  ctx.fillRect(x, y + h - 28, w, 28);
  ctx.fillStyle = '#6f452d';
  for (let i = 0; i < 9; i++) circle(ctx, x + 9 + i * 17, y + h - 10 - (i % 3) * 5, 3);
  ctx.fillStyle = '#6cc4f5';
  ctx.beginPath();
  ctx.ellipse(x + 112, y + h - 27, 25, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b9b4c7';
  for (const [sx, r] of [[84, 6], [140, 7]] as const) circle(ctx, x + sx, y + h - 27, r);
  ctx.restore();

  if (pose.frog.phase === 'home') {
    const { frog } = pose;
    ctx.save();
    ctx.translate(frog.x, frog.y);
    ctx.scale(2 - frog.squash, frog.squash);
    drawFrog(ctx, { ...EAGER, cross: scene.mode.flatOut, time: scene.time });
    drawFrogHaunch(ctx);
    ctx.restore();
  }

  // The front pane, the frame and the lid, which gets flung open.
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.3;
  polygon(ctx, [[x + 14, y + 74], [x + 58, y + 14], [x + 76, y + 14], [x + 14, y + 98]]);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 7;
  box(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.save();
  ctx.translate(x - 2, y - 5);
  // Overshoots, then falls back.
  ctx.rotate(-2.7 * (1 - (1 - pose.lid) ** 3));
  ctx.fillStyle = p.accent;
  box(ctx, 0, -7, w + 4, 12, 5);
  ctx.fill();
  ctx.fillStyle = p.solid;
  box(ctx, w / 2 - 13, -14, 30, 8, 4);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

/** The plane on the shelf, and the frog on its way into it. */
export function drawEscape(ctx: Ctx, scene: Scene, p: Palette): void {
  const t = scene.intro!;
  const { planeX, frog } = introPose(t, scene.time);
  ctx.save();
  ctx.translate(planeX, 0);
  if (planeX < -4) {
    // A shadow while it's still on the shelf.
    ctx.fillStyle = p.solid;
    ctx.globalAlpha = 0.25;
    ctx.fillRect(-24, SHELF.y - 2, 50, 4);
    ctx.globalAlpha = 1;
  }
  drawPlane(ctx, scene, 0, frog.phase === 'aboard' ? frog : null);
  ctx.restore();
  if (frog.phase !== 'jump') return;
  ctx.save();
  ctx.translate(frog.x, frog.y);
  ctx.rotate(frog.angle);
  // Tucks its legs in before it lands.
  drawFrogLegs(ctx, frog.angle < -0.1 ? 1 : Math.max(0, 1 - (frog.angle + 0.1) * 2));
  drawFrog(ctx, { ...EAGER, open: true, cross: scene.mode.flatOut, time: scene.time });
  ctx.restore();
}

/** A fly buzzing over the plane, which makes off as the frog gives chase. */
export function temptingPose(from: { x: number; y: number }, t: number, time: number): { x: number; y: number } {
  const u = Math.min(1, t / LAUNCH_SECONDS);
  const away = ease(u);
  const x = -72 + Math.sin(time * 1.7) * 42;
  const y = SHELF.y - 103 + Math.sin(time * 3.4) * 15;
  return { x: x + (from.x - x) * away, y: y + (from.y - y) * away };
}
