import type { Display } from './display.ts';
import { FROG, FROG_DARK } from './draw-frog.ts';
import type { Palette } from './palettes.ts';
import { MAX_STREAK } from './run.ts';
import { CHEER_SECONDS, type Scene } from './scene.ts';
import { box, circle, type Ctx, FONT, line, outline, type Point, polygon } from './shapes.ts';

/** The score, the buttons, and whatever pops up in front. */

export function drawConfetti(ctx: Ctx, x: number, since: number): void {
  if (since > CHEER_SECONDS) return;
  ctx.save();
  for (let i = 0; i < 34; i++) {
    const a = i * 2.399;
    const reach = 90 + ((i * 53) % 260);
    const out = 1 - Math.exp(-since * 4);
    ctx.globalAlpha = Math.min(1, (CHEER_SECONDS - since) * 2);
    ctx.fillStyle = ['#ffd43b', '#ff6b9d', '#4cc9f0', '#7ed67f', '#ffffff'][i % 5]!;
    ctx.save();
    // Drifts along with the plane, so it's not left behind at once.
    ctx.translate(x + 60 + since * 300 + Math.cos(a) * reach * out, 330 + Math.sin(a) * reach * 0.7 * out + since * since * 130);
    ctx.rotate(since * 7 + i);
    ctx.fillRect(-7, -4, 14, 8);
    ctx.restore();
  }
  ctx.restore();
}

export function drawPopups(ctx: Ctx, scene: Scene, p: Palette): void {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 8;
  ctx.strokeStyle = p.solid;
  ctx.fillStyle = '#ffffff';
  for (const { x, y, points, t } of scene.popups) {
    const u = (scene.time - t) / 0.9;
    ctx.globalAlpha = Math.min(1, 2 - 2 * u);
    ctx.font = `800 ${26 + points * 0.4}px ${FONT}`;
    ctx.strokeText(String(points), x, y - 80 - u * 50);
    ctx.fillText(String(points), x, y - 80 - u * 50);
  }
  ctx.restore();
}

/** Top left, where a thumb is least likely to be. Sizes are in screen pixels. */
const pauseButton = ({ safe }: Display) => ({ x: safe.left + 38, y: safe.top + 38, r: 21 });

export function onPauseButton(display: Display, x: number, y: number): boolean {
  const button = pauseButton(display);
  // Easier to hit than it looks.
  return Math.hypot(x - button.x, y - button.y) < button.r + 17;
}

export const soundButton = ({ safe, width }: Display) => ({ x: width - safe.right - 38, y: safe.top + 38, r: 21 });

export function onSoundButton(display: Display, x: number, y: number): boolean {
  const button = soundButton(display);
  return Math.hypot(x - button.x, y - button.y) < button.r + 17;
}

/** A ring around the button that pressing would use. */
export function drawChosen(ctx: Ctx, { x, y, r }: { x: number; y: number; r: number }): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r + 3.5, 0, Math.PI * 2);
  ctx.strokeStyle = FROG_DARK;
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = '#ffd43b';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
}

/** A loudspeaker, with waves coming out of it or a line through it. */
export function drawSoundButton(display: Display, p: Palette, on: boolean): void {
  const { ctx } = display;
  const { x, y, r } = soundButton(display);
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = p.solid;
  circle(ctx, x, y, r);
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.lineCap = ctx.lineJoin = 'round';
  polygon(ctx, [[x - 11, y - 3.5], [x - 6.5, y - 3.5], [x - 1, y - 8.5], [x - 1, y + 8.5], [x - 6.5, y + 3.5], [x - 11, y + 3.5]]);
  if (on) {
    for (const reach of [5, 9.5]) {
      ctx.beginPath();
      ctx.arc(x + 0.5, y, reach, -0.8, 0.8);
      ctx.stroke();
    }
  } else {
    line(ctx, [[x + 4, y - 4], [x + 11, y + 4]]);
    line(ctx, [[x + 11, y - 4], [x + 4, y + 4]]);
  }
  ctx.restore();
}

export const musicButton = (display: Display) => {
  const { x, y, r } = soundButton(display);
  return { x: x - 56, y, r };
};

export function onMusicButton(display: Display, x: number, y: number): boolean {
  const button = musicButton(display);
  return Math.hypot(x - button.x, y - button.y) < button.r + 7;
}

/** A pair of notes, crossed out when the music is off. */
export function drawMusicButton(display: Display, p: Palette, on: boolean): void {
  const { ctx } = display;
  const { x, y, r } = musicButton(display);
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = p.solid;
  circle(ctx, x, y, r);
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [nx, ny] of [[-6, 7], [6, 4.5]] as const) {
    ctx.beginPath();
    ctx.ellipse(x + nx, y + ny, 4, 3.1, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  line(ctx, [[x - 2.6, y + 6], [x - 2.6, y - 7], [x + 9.4, y - 9.5], [x + 9.4, y + 3.5]]);
  if (!on) {
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 7;
    line(ctx, [[x - 11, y - 10], [x + 11, y + 11]]);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    line(ctx, [[x - 11, y - 10], [x + 11, y + 11]]);
  }
  ctx.restore();
}

export function drawPauseButton(display: Display, p: Palette): void {
  const { ctx } = display;
  const { x, y, r } = pauseButton(display);
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = p.solid;
  circle(ctx, x, y, r);
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = '#ffffff';
  for (const side of [-1, 1]) {
    box(ctx, x + side * 5.5 - 2.5, y - 8, 5, 16, 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawPaused({ ctx, width, height }: Display): void {
  ctx.save();
  ctx.fillStyle = '#14161f';
  ctx.globalAlpha = 0.5;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 1;
  const r = Math.min(58, height * 0.15);
  ctx.translate(width / 2, height / 2);
  ctx.fillStyle = FROG_DARK;
  circle(ctx, 0, 0, r + 6);
  ctx.fillStyle = FROG;
  circle(ctx, 0, 0, r);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = r * 0.16;
  ctx.lineJoin = 'round';
  const play: Point[] = [[-r * 0.24, -r * 0.38], [r * 0.42, 0], [-r * 0.24, r * 0.38]];
  polygon(ctx, play);
  outline(ctx, play);
  ctx.restore();
}

export function drawScore({ ctx, width, safe }: Display, scene: Scene, p: Palette): void {
  const x = width / 2;
  const y = safe.top + 18;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  // Outlined, so it stays readable over any room.
  ctx.lineJoin = 'round';
  ctx.strokeStyle = p.solid;
  // It turns gold, with a hop, on beating the best score.
  ctx.fillStyle = scene.cheer ? '#ffd43b' : '#ffffff';
  const hop = scene.cheer ? Math.round(18 * Math.max(0, 1 - scene.cheer.since * 2.5)) : 0;
  const ended = scene.crashTime !== null;
  const waiting = scene.intro !== null;
  if (!waiting) {
    ctx.font = `800 ${ended ? 60 : 40 + hop}px ${FONT}`;
    ctx.lineWidth = 8;
    ctx.strokeText(String(scene.score), x, y);
    ctx.fillText(String(scene.score), x, y);
  }
  if (!ended && !waiting && scene.run.streak > 0) {
    // One little fly per bug in the streak.
    const count = Math.min(scene.run.streak, MAX_STREAK);
    for (let i = 0; i < count; i++) {
      const px = x + (i - (count - 1) / 2) * 24;
      ctx.fillStyle = p.solid;
      circle(ctx, px, y + 57, 11);
      ctx.fillStyle = '#ffffff';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(px + side * 4, y + 53, 3, 5.5, side * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = p.bright;
      circle(ctx, px, y + 59, 4.5);
    }
    ctx.strokeStyle = p.solid;
  }
  if ((ended || scene.intro === 0) && scene.best > 0) {
    const by = y + (ended ? 72 : 0);
    ctx.font = `700 24px ${FONT}`;
    ctx.lineWidth = 6;
    const text = String(scene.best);
    const crownX = x - ctx.measureText(text).width / 2 - 12;
    ctx.strokeText(text, x + 10, by);
    ctx.fillText(text, x + 10, by);
    // A crown marks the best score, as gold as beating it.
    const crown: Point[] = [[-11, 19], [-13, 4], [-6, 10], [0, 1], [6, 10], [13, 4], [11, 19]].map(([cx, cy]) => [crownX + cx!, by + cy!]);
    outline(ctx, crown);
    ctx.fillStyle = '#ffd43b';
    polygon(ctx, crown);
  }
}
