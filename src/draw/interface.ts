import type { Display } from '../app/display.ts';
import type { Mode } from '../app/game.ts';
import { MAX_STREAK } from '../flight/run.ts';
import { clamp01, ease, mix } from '../maths.ts';
import { FROG, FROG_DARK } from './frog.ts';
import type { Palette } from './palettes.ts';
import { CHEER_SECONDS, OVER_AT, RESTART_DELAY, type Scene } from './scene.ts';
import { box, circle, type Ctx, FONT, line, outline, type Point, polygon } from './shapes.ts';
import { titlePlace } from './title.ts';

/** The score, the buttons, and whatever pops up in front. */

/** It drifts along with the plane, so it's not left behind at once. */
export const drawConfetti = (ctx: Ctx, x: number, since: number): void => burst(ctx, x + 60 + since * 300, 330, since);

function burst(ctx: Ctx, x: number, y: number, since: number): void {
  if (since > CHEER_SECONDS) return;
  ctx.save();
  for (let i = 0; i < 34; i++) {
    const a = i * 2.399;
    const reach = 90 + ((i * 53) % 260);
    const out = 1 - Math.exp(-since * 4);
    ctx.globalAlpha = Math.min(1, (CHEER_SECONDS - since) * 2);
    ctx.fillStyle = ['#ffd43b', '#ff6b9d', '#4cc9f0', '#7ed67f', '#ffffff'][i % 5]!;
    ctx.save();
    ctx.translate(x + Math.cos(a) * reach * out, y + Math.sin(a) * reach * 0.7 * out + since * since * 130);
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

/** One button for everything that's heard: a loudspeaker with a note when it's all on, waves when it's only sounds, or a cross. */
export function drawSoundButton(display: Display, p: Palette, on: boolean, music: boolean): void {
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
  const left = on && music ? x - 2 : x;
  polygon(ctx, [[left - 11, y - 3.5], [left - 6.5, y - 3.5], [left - 1, y - 8.5], [left - 1, y + 8.5], [left - 6.5, y + 3.5], [left - 11, y + 3.5]]);
  if (on && music) {
    ctx.beginPath();
    ctx.ellipse(x + 5, y + 6, 3.9, 3, -0.4, 0, Math.PI * 2);
    ctx.fill();
    line(ctx, [[x + 7.8, y + 5], [x + 7.8, y - 8], [x + 12.5, y - 4]]);
  } else if (on) {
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

export const fullScreenButton = (display: Display) => {
  const { x, y, r } = soundButton(display);
  return { x: x - 56, y, r };
};

export function onFullScreenButton(display: Display, x: number, y: number): boolean {
  const button = fullScreenButton(display);
  return Math.hypot(x - button.x, y - button.y) < button.r + 7;
}

/** Four corners, pointing outwards to fill the screen or inwards to stop. */
export function drawFullScreenButton(display: Display, p: Palette, on: boolean): void {
  const { ctx } = display;
  const { x, y, r } = fullScreenButton(display);
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = p.solid;
  circle(ctx, x, y, r);
  ctx.globalAlpha = 0.95;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.lineCap = ctx.lineJoin = 'round';
  const [corner, end] = on ? [3.5, 9.5] : [9, 3.5];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) line(ctx, [[x + sx * end, y + sy * corner], [x + sx * corner, y + sy * corner], [x + sx * corner, y + sy * end]]);
  ctx.restore();
}

/** In the bottom corner of the title screen, as app stores want the privacy policy to be reachable from inside the game. */
const privacyButton = ({ safe, width, height }: Display) => ({ x: width - safe.right - 51, y: height - safe.bottom - 27, w: 74, h: 28 });

export function onPrivacyButton(display: Display, x: number, y: number): boolean {
  const button = privacyButton(display);
  return Math.abs(x - button.x) < button.w / 2 + 10 && Math.abs(y - button.y) < button.h / 2 + 10;
}

export function drawPrivacyButton(display: Display, p: Palette, chosen: boolean): void {
  const { ctx } = display;
  const { x, y, w, h } = privacyButton(display);
  ctx.save();
  if (chosen) {
    for (const [edge, color] of [[7, FROG_DARK], [5.5, '#ffd43b'], [1.5, FROG_DARK]] as const) {
      ctx.fillStyle = color;
      box(ctx, x - w / 2 - edge, y - h / 2 - edge, w + edge * 2, h + edge * 2, h / 2 + edge);
      ctx.fill();
    }
  }
  ctx.globalAlpha = chosen ? 1 : 0.55;
  ctx.fillStyle = p.solid;
  box(ctx, x - w / 2, y - h / 2, w, h, h / 2);
  ctx.fill();
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Privacy', x, y + 1);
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

/** Over whatever's behind while nothing's happening. */
const SHADE = '#14161f';

const bigButton = (height: number) => Math.min(58, height * 0.15);

/** A big green button, ready for something white in the middle. */
function drawBigButton(ctx: Ctx, r: number): void {
  ctx.fillStyle = FROG_DARK;
  circle(ctx, 0, 0, r + 6);
  ctx.fillStyle = FROG;
  circle(ctx, 0, 0, r);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = r * 0.16;
  ctx.lineCap = ctx.lineJoin = 'round';
}

/** From 0 to 1 as the end of a flight takes over the screen. */
const overness = ({ crashTime }: Scene): number => {
  const u = crashTime === null ? 0 : clamp01((crashTime - OVER_AT) / (RESTART_DELAY - OVER_AT));
  return ease(u);
};

/** Dims the room a little once a flight's over. The frog, which has more to do yet, is drawn again on top. */
export function drawOver({ ctx, width, height }: Display, scene: Scene): void {
  const over = overness(scene);
  if (over === 0) return;
  ctx.save();
  ctx.fillStyle = SHADE;
  ctx.globalAlpha = 0.28 * over;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

/** An arrow going round, to go again. It appears just when a press would work. */
export function drawAgain({ ctx, width, height }: Display, scene: Scene): void {
  const t = (scene.crashTime ?? 0) - RESTART_DELAY;
  if (t < 0) return;
  if (scene.cheer) burst(ctx, width / 2, height * 0.25, t);
  const r = bigButton(height) * 0.68;
  ctx.save();
  ctx.translate(width / 2, height * 0.54);
  // Pops up, then breathes gently.
  const size = 1 - Math.exp(-t * 14) * Math.cos(t * 20) + 0.03 * Math.sin(t * 3.2) * clamp01(t - 0.5);
  ctx.scale(size, size);
  drawBigButton(ctx, r);
  const [reach, end] = [r * 0.43, -0.5];
  ctx.beginPath();
  ctx.arc(0, 0, reach, end + 1.15, end + Math.PI * 2 - 0.1);
  ctx.stroke();
  // Its head, at the end of the arc and pointing along it.
  ctx.rotate(end);
  const head: Point[] = [[reach - r * 0.2, -r * 0.06], [reach + r * 0.2, -r * 0.06], [reach - r * 0.03, r * 0.2]];
  ctx.lineWidth = r * 0.08;
  polygon(ctx, head);
  outline(ctx, head);
  ctx.restore();
}

/** A switch between the two ways to fly, each side with its best score. Sizes are in screen pixels. */
const MODE = { side: 164, h: 56 };

/** Presses this close to the switch do nothing, as anywhere else flies again the same way. */
const MODE_MISS = 20;

const MODES: readonly { mode: Mode; name: string; color: string; edge: string }[] = [
  { mode: 'usual', name: 'Froggy Flight', color: FROG, edge: FROG_DARK },
  { mode: 'unfrogiving', name: 'Unfrogiving', color: '#e5484d', edge: '#6e1a22' },
];

/** Under the title, or under the button to go again. */
const modeSwitch = (display: Display, shelfEnd: number | null): { x: number; y: number } => {
  const { width, height, safe } = display;
  if (shelfEnd === null) return { x: width / 2, y: Math.min(height * 0.54 + bigButton(height) * 0.68 + 60, height - safe.bottom - 52) };
  const { modeX, modeY } = titlePlace(display, shelfEnd, true);
  return { x: modeX, y: modeY };
};

/** Which side was pressed, 'near' for a near miss, or null. */
export function onModeSwitch(display: Display, shelfEnd: number | null, x: number, y: number): Mode | 'near' | null {
  const at = modeSwitch(display, shelfEnd);
  const [dx, dy] = [Math.abs(x - at.x), Math.abs(y - at.y)];
  if (dx < MODE.side + 5 && dy < MODE.h / 2 + 5) return x < at.x ? 'usual' : 'unfrogiving';
  return dx < MODE.side + MODE_MISS && dy < MODE.h / 2 + MODE_MISS ? 'near' : null;
}

/** The side that's lit is how this flight's flown, and pressing the other flies that way. */
export function drawModeSwitch(display: Display, scene: Scene, shelfEnd: number | null, p: Palette): void {
  const { bests, flatOut, unlocked } = scene.mode;
  if (!bests) return;
  const { ctx } = display;
  const { x, y } = modeSwitch(display, shelfEnd);
  const { side, h } = MODE;
  const t = scene.crashTime === null ? 9 : scene.crashTime - RESTART_DELAY;
  ctx.save();
  ctx.translate(x, y);
  // Pops up with the button to go again, and hops if it's new.
  const size = (1 - Math.exp(-t * 14) * Math.cos(t * 20)) * (unlocked ? 1 + 0.04 * Math.abs(Math.sin(t * 5)) : 1);
  ctx.scale(size, size);
  ctx.fillStyle = p.solid;
  box(ctx, -side - 5, -h / 2 - 5, side * 2 + 10, h + 10, h / 2 + 5);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (const { mode, name, color, edge } of MODES) {
    const lit = (mode === 'unfrogiving') === flatOut;
    const middle = mode === 'usual' ? -side / 2 : side / 2;
    const chosen = !lit && scene.chosen === 'mode';
    if (lit || chosen) {
      ctx.fillStyle = chosen ? '#ffd43b' : edge;
      box(ctx, middle - side / 2, -h / 2, side, h, h / 2);
      ctx.fill();
      ctx.fillStyle = lit ? color : p.solid;
      box(ctx, middle - side / 2 + 4, -h / 2 + 4, side - 8, h - 8, h / 2 - 4);
      ctx.fill();
    }
    ctx.globalAlpha = lit || chosen ? 1 : 0.75;
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 19px ${FONT}`;
    ctx.fillText(name, middle, -9);
    const best = bests[mode];
    if (best === 0) {
      ctx.font = `700 13px ${FONT}`;
      ctx.fillText('As hard as it gets', middle, 12);
    } else {
      ctx.font = `700 16px ${FONT}`;
      const text = String(best);
      ctx.fillText(text, middle + 10, 12);
      ctx.fillStyle = '#ffd43b';
      polygon(ctx, crownAt(middle + 10 - ctx.measureText(text).width / 2 - 13, 4, 0.62));
    }
    ctx.globalAlpha = 1;
  }
  if (unlocked) {
    ctx.font = `700 16px ${FONT}`;
    ctx.strokeStyle = p.solid;
    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 5;
    const text = 'Unfrogiving unlocked! Full difficulty from the start';
    ctx.strokeText(text, 0, h / 2 + 22);
    ctx.fillText(text, 0, h / 2 + 22);
  }
  ctx.restore();
}

/** It marks best scores. */
const crownAt = (x: number, y: number, size = 1): Point[] =>
  [[-11, 19], [-13, 4], [-6, 10], [0, 1], [6, 10], [13, 4], [11, 19]].map(([cx, cy]) => [x + cx! * size, y + cy! * size]);

export function drawPaused({ ctx, width, height }: Display): void {
  ctx.save();
  ctx.fillStyle = SHADE;
  ctx.globalAlpha = 0.5;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 1;
  const r = bigButton(height);
  ctx.translate(width / 2, height / 2);
  drawBigButton(ctx, r);
  const play: Point[] = [[-r * 0.24, -r * 0.38], [r * 0.42, 0], [-r * 0.24, r * 0.38]];
  polygon(ctx, play);
  outline(ctx, play);
  ctx.restore();
}

export function drawScore({ ctx, width, safe }: Display, scene: Scene, p: Palette): void {
  const x = width / 2;
  // It grows once it's over.
  const over = overness(scene);
  const size = mix(40, 76, over);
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
    ctx.font = `800 ${ended ? size : 40 + hop}px ${FONT}`;
    ctx.lineWidth = mix(8, 10, over);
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
  if ((over > 0 || (scene.intro === 0 && !scene.mode.bests)) && scene.best > 0) {
    ctx.save();
    if (ended) ctx.globalAlpha = over;
    const by = y + (ended ? size * 1.12 : 0);
    ctx.font = `700 24px ${FONT}`;
    ctx.lineWidth = 6;
    const text = String(scene.best);
    const crownX = x - ctx.measureText(text).width / 2 - 12;
    ctx.strokeText(text, x + 10, by);
    ctx.fillText(text, x + 10, by);
    // A crown marks the best score, as gold as beating it.
    const crown = crownAt(crownX, by);
    outline(ctx, crown);
    ctx.fillStyle = '#ffd43b';
    polygon(ctx, crown);
    ctx.restore();
  }
}
