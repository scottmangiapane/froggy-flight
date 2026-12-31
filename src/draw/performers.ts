import { clamp01, scatter } from '../maths.ts';
import { BOOK_RADIUS, CASE_WIDTH, type Domino, DOMINO_WOBBLE, dominoPoses, dominoSway, flungBooks } from '../world/dominoes.ts';
import { DISH_RADIUS, dishPose, type Dishwasher } from '../world/people.ts';
import {
  BALL_RADIUS, ballPose, catBookPose, cuckooPose, DRYER_REACH, dryerPose, type Performer, performerPose, PILLOW_RADIUS, pillowChild,
  pillowPose, PLATE_RADIUS, TOSS, TUCKED,
} from '../world/performers.ts';
import { CEILING, CHILD, FLOOR, LOOKS } from '../world/space.ts';
import { drawCat } from './animals.ts';
import { drawBookcase } from './furniture/lounge.ts';
import { blend, clothIn, DEEP_NIGHT, INK, moonlit, type Palette, whiteIn } from './palettes.ts';
import {
  blinking, crashFace, drawArm, drawHead, drawPersonBody, drawSleeve, drawSurprise, features, figure, GASP_SECONDS, hairIn, skinIn,
  TROUSERS, type Watched,
} from './people.ts';
import { STILL } from './scene.ts';
import { box, circle, type Ctx, drawGlow, line, outline, type Point, polygon } from './shapes.ts';
import { DARK_AIR, softSpray } from './soft.ts';

/** People with something to do, and what they do it with. */

/** What the painter has done so far. */
export function drawFreshPaint(ctx: Ctx, a: Performer, p: Palette): void {
  ctx.fillStyle = blend(p.wall, p.accent, 0.3);
  for (const [i, drop] of [[0, 0], [1, 14], [2, 4]] as const) {
    box(ctx, a.x - 50 + i * 94, 160, 100, 98 + drop, 7);
    ctx.fill();
  }
}

/** What a performer's drawn with. */
interface Stage {
  p: Palette;
  dark: boolean;
  plane: Watched;
  worldTime: number;
  /** World time they last got a fright, or -1 once they're over it. */
  startledAt: number;
  /** Draws them, but not their arms. */
  body: () => void;
  /** Arms are drawn apart from the body, in the same clothes. */
  arm: (look: number, from: Point, to: Point, bend: number) => void;
  /** A child standing at x, with both hands given in world units. */
  child: (x: number, feet: number, look: number, hands: [Point, Point], walk?: number) => void;
}

/** How someone who's working out looks. */
function athlete(a: Performer, dark: boolean, worldTime: number) {
  const look = features(a.look);
  const fright = (worldTime - a.startledAt) / GASP_SECONDS;
  return {
    look,
    blink: blinking(a.look, worldTime),
    skin: skinIn(look.skin, dark),
    hair: hairIn(look.hair, dark),
    shirt: clothIn(look.shirt, dark),
    shorts: clothIn(TROUSERS[a.look % 4]!, dark),
    shoe: clothIn('#1f2233', dark),
    fright,
    startled: fright >= 0 && fright < 1,
  };
}

const PERFORMERS: Record<Performer['kind'], (ctx: Ctx, a: Performer, stage: Stage) => void> = {
  /** A pale rack stands behind; the bench and everything on it is solid. */
  bench(ctx, a, { p, dark, plane, worldTime }) {
    const { look, blink, skin, hair, shirt, shorts, shoe, fright, startled } = athlete(a, dark, worldTime);
    const { u, y } = performerPose(a, worldTime);
    ctx.strokeStyle = p.decor;
    ctx.lineWidth = 12;
    line(ctx, [[a.x + 34, FLOOR - 6], [a.x + 34, a.y - 96], [a.x + 20, a.y - 104]]);
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 12;
    line(ctx, [[a.x - 62, a.y + 14], [a.x - 62, FLOOR - 6]]);
    line(ctx, [[a.x + 72, a.y + 14], [a.x + 72, FLOOR - 6]]);
    ctx.fillStyle = p.solid;
    box(ctx, a.x - 92, a.y, 194, 18, 8);
    ctx.fill();
    // Lying back, knees bent, feet on the floor.
    ctx.strokeStyle = skin;
    ctx.lineWidth = 19;
    line(ctx, [[a.x - 124, a.y - 14], [a.x - 120, FLOOR - 18]]);
    ctx.fillStyle = shoe;
    box(ctx, a.x - 142, FLOOR - 16, 36, 15, [9, 6, 3, 3]);
    ctx.fill();
    ctx.strokeStyle = shorts;
    ctx.lineWidth = 27;
    line(ctx, [[a.x - 74, a.y - 16], [a.x - 122, a.y - 18]]);
    ctx.fillStyle = shirt;
    box(ctx, a.x - 82, a.y - 38, 128, 38, [12, 20, 12, 12]);
    ctx.fill();
    ctx.save();
    ctx.translate(a.x + 72, a.y - 27);
    ctx.rotate(Math.PI / 2);
    ctx.scale(0.86, 0.86);
    const seen = crashFace(plane, a.x + 72, a.y - 27, a.look);
    const push = Math.cos((worldTime / a.period + a.phase) * Math.PI * 2 - Math.PI / 2) > 0;
    drawHead(ctx, 0, skin, hair, look.style === 1, {
      mouth: startled ? 'gasp' : push ? 'frown' : 'smile',
      ...seen,
      // They're lying down, so everything's a quarter turn round.
      gaze: seen ? seen.gaze - Math.PI / 2 : Math.PI,
      blink,
    });
    if (startled) drawSurprise(ctx, 0, fright, dark);
    ctx.restore();
    // The bar is end-on, so its plates are what you see.
    drawArm(ctx, [a.x + 22, a.y - 20], [a.x, y], 16 * (1 - u), 0, p.solid, shirt, skin);
    for (const [r, color] of [[PLATE_RADIUS, p.solid], [PLATE_RADIUS - 8, p.accent], [18, p.solid], [7, p.decor2]] as const) {
      ctx.fillStyle = color;
      circle(ctx, a.x, y, r);
    }
  },
  /** Legs tucked back, with the soles showing. */
  chinups(ctx, a, { p, dark, plane, worldTime }) {
    const { look, blink, skin, hair, shirt, shorts, shoe, fright, startled } = athlete(a, dark, worldTime);
    const { u, y } = performerPose(a, worldTime);
    for (const side of [-1, 1]) {
      const kick = Math.sin(worldTime * 5 + side) * 3;
      ctx.strokeStyle = skin;
      ctx.lineWidth = 18;
      line(ctx, [[a.x + side * 14, y + 88], [a.x + side * 14 + kick, y + TUCKED - 20]]);
      ctx.strokeStyle = shorts;
      ctx.lineWidth = 25;
      line(ctx, [[a.x + side * 13, y + 62], [a.x + side * 14, y + 92]]);
      ctx.fillStyle = shoe;
      box(ctx, a.x + side * 14 - 13 + kick, y + TUCKED - 24, 26, 24, 9);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(a.x, y);
    ctx.fillStyle = shorts;
    box(ctx, -31, 38, 62, 36, [0, 0, 12, 12]);
    ctx.fill();
    ctx.fillStyle = hair;
    if (look.style === 0) {
      box(ctx, -38, -121, 76, 74, [34, 34, 14, 14]);
      ctx.fill();
    }
    ctx.fillStyle = shirt;
    box(ctx, -33, -62, 66, 112, [26, 26, 8, 8]);
    ctx.fill();
    ctx.fillStyle = skin;
    box(ctx, -10, -74, 20, 20, 6);
    ctx.fill();
    drawHead(ctx, -95, skin, hair, false, {
      gaze: Math.atan2(plane.y - (y - 95), plane.x - a.x),
      mouth: startled ? 'gasp' : u > 0.8 ? 'smile' : 'frown',
      ...crashFace(plane, a.x, y - 95, a.look),
      blink,
    });
    if (startled) drawSurprise(ctx, -95, fright, dark);
    ctx.restore();
    // The bar goes in front, so their chin comes up over it.
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 11;
    line(ctx, [[a.x - 60, CEILING], [a.x - 60, a.y], [a.x + 60, a.y], [a.x + 60, CEILING]]);
    for (const side of [-1, 1]) {
      drawArm(ctx, [a.x + side * 27, y - 47], [a.x + side * 46, a.y], side * (6 + u * 26), 0, p.solid, shirt, skin);
    }
  },
  /** The treadmill, then a runner who gets nowhere. */
  runner(ctx, a, { p, dark, plane, worldTime }) {
    const { skin, shirt, startled } = athlete(a, dark, worldTime);
    ctx.fillStyle = p.solid;
    box(ctx, a.x - 118, FLOOR - 26, 236, 22, 10);
    ctx.fill();
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 13;
    line(ctx, [[a.x + 96, FLOOR - 20], [a.x + 88, FLOOR - 146]]);
    ctx.fillStyle = p.accent;
    box(ctx, a.x + 66, FLOOR - 166, 46, 26, 7);
    ctx.fill();
    // How it's going: up and down, and not very far.
    ctx.fillStyle = '#c4f1ff';
    box(ctx, a.x + 71, FLOOR - 161, 36, 16, 3);
    ctx.fill();
    ctx.fillStyle = '#e63946';
    [5, 9, 6, 11].forEach((h, i) => ctx.fillRect(a.x + 75 + i * 7.5, FLOOR - 147 - h, 5, h));
    if (dark) drawGlow(ctx, a.x + 89, FLOOR - 153, 58, '#a5e8ff');
    ctx.fillStyle = p.decor2;
    for (let i = 0; i < 7; i++) {
      const along = (((i * 32 - worldTime * 260) % 224) + 224) % 224;
      ctx.fillRect(a.x - 112 + along, FLOOR - 18, 10, 6);
    }
    const lift = FLOOR - 167 - a.y;
    ctx.translate(0, -lift);
    const person = figure({ x: a.x, y: a.y + lift, walk: 1, look: a.look, startledAt: startled ? a.startledAt : -1 });
    drawPersonBody(ctx, person, dark, plane, worldTime, 12);
    const pump = Math.sin(worldTime * 12) * 22;
    for (const side of [-1, 1]) {
      const hand: Point = [a.x + side * 34 + 6, person.y - 6 + side * pump];
      drawArm(ctx, [a.x + side * 27, person.y - 47], hand, side * 16, 0, p.solid, shirt, skin);
    }
  },
  jumper(_, a, { worldTime, child }) {
    const { u, y } = performerPose(a, worldTime);
    // Arms fly up on the way.
    const handY = y - 100 - u * 95;
    child(a.x, y, a.look, [[a.x - 34 - u * 8, handY], [a.x + 34 + u * 8, handY]], 1);
  },
  pillows(ctx, a, { p, worldTime, dark, child }) {
    const pillow = pillowPose(a);
    for (const side of [-1, 1] as const) {
      const { x, feet } = pillowChild(a, side);
      // Hugs the pillow, flings both arms up to throw it, and keeps them up, waving, until it comes back.
      const up = pillow.from === side ? clamp01(pillow.f / 0.16) : 1 - clamp01((pillow.f - 0.84) / 0.16);
      const wave = Math.sin(worldTime * 9 + side) * 5 * up;
      const held = pillow.f > 0 ? feet - 112 : pillow.y + 6;
      const handY = held + (feet - 214 - held) * up;
      child(x, feet, (a.look + (side + 1) * 56) % LOOKS, [[x - 27 - 19 * up + wave, handY], [x + 27 + 19 * up + wave, handY]]);
    }
    const r = PILLOW_RADIUS;
    ctx.translate(pillow.x, pillow.y);
    ctx.rotate(pillow.angle);
    ctx.beginPath();
    ctx.moveTo(-r - 8, -r + 1);
    ctx.quadraticCurveTo(0, -r + 5, r + 8, -r + 1);
    ctx.quadraticCurveTo(r + 1, 0, r + 8, r - 1);
    ctx.quadraticCurveTo(0, r - 5, -r - 8, r - 1);
    ctx.quadraticCurveTo(-r - 1, 0, -r - 8, -r + 1);
    ctx.closePath();
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = whiteIn(dark);
    ctx.fill();
    ctx.fillStyle = p.accent;
    for (const x of [-15, 0, 15]) circle(ctx, x, 0, 4);
  },
  painter(ctx, a, { p, dark, worldTime, arm, body }) {
    const { u, y } = performerPose(a, worldTime);
    const gripX = a.x - 46;
    const gripY = a.y - 40 - u * 34;
    // Pale, like anything else you can fly through.
    ctx.strokeStyle = blend(p.decor, dark ? DEEP_NIGHT : '#a0703c', dark ? 0.2 : 0.4);
    ctx.lineWidth = 9;
    line(ctx, [[gripX, gripY + 92], [gripX, y + 34], [a.x, y + 22], [a.x, y]]);
    body();
    arm(a.look, [a.x + 27, a.y - 47], [gripX + 4, gripY + 62], 8);
    arm(a.look, [a.x - 27, a.y - 47], [gripX, gripY - 22], -14);
    ctx.fillStyle = p.solid;
    box(ctx, a.x - 55, y - 15, 110, 30, 11);
    ctx.fill();
    ctx.fillStyle = p.accent;
    box(ctx, a.x - 48, y - 10, 96, 20, 8);
    ctx.fill();
    // A pot of the same paint.
    ctx.fillStyle = p.decor2;
    box(ctx, a.x + 74, FLOOR - 34, 40, 34, [3, 3, 6, 6]);
    ctx.fill();
    ctx.fillStyle = p.accent;
    box(ctx, a.x + 72, FLOOR - 38, 44, 10, 5);
    ctx.fill();
  },
  dryer(ctx, a, { p, dark, worldTime, arm, body }) {
    const { x, y, aim } = dryerPose(a, worldTime);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-aim);
    // The gust, fanning out from the nozzle and past their head.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    for (let i = 0; i < 9; i++) {
      const v = (worldTime * 1.5 + i * 0.381) % 1;
      const lane = ((i * 4) % 9) / 4 - 1;
      ctx.globalAlpha = 0.9 * (dark ? DARK_AIR : 1) * Math.sin(v * Math.PI);
      ctx.beginPath();
      for (let k = 0; k <= 7; k++) {
        const along = 26 + v * (DRYER_REACH - 90) + k * 9;
        ctx.lineTo(lane * (12 + along * 0.22) + Math.sin(along * 0.06 + i) * 5, -along);
      }
      ctx.stroke();
    }
    if (!dark) softSpray(ctx, 0, -14, [16, 36 + DRYER_REACH * 0.27, DRYER_REACH + 10], 0.36);
    ctx.restore();
    // Their hair streams out behind them.
    ctx.fillStyle = hairIn(features(a.look).hair, dark);
    for (let i = 0; i < 4; i++) {
      const up = a.y - 120 + i * 11;
      const tip = Math.sin(worldTime * 17 + i * 1.7) * 6 - 8 * Math.cos(aim);
      polygon(ctx, [[a.x - 14, up - 9], [a.x - 42, up - 8 + tip * 0.3], [a.x - 64 + i * 3, up + tip], [a.x - 42, up + 6 + tip * 0.3], [a.x - 14, up + 9]]);
    }
    body();
    arm(a.look, [a.x - 27, a.y - 47], [a.x - 40, a.y + 48], -14);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-aim);
    ctx.fillStyle = p.solid;
    box(ctx, -42, -8, 42, 16, 7);
    ctx.fill();
    ctx.fillStyle = p.accent;
    circle(ctx, 0, 0, 19);
    box(ctx, -13, -28, 26, 30, 5);
    ctx.fill();
    ctx.fillStyle = p.solid;
    box(ctx, -16, -31, 32, 8, 4);
    ctx.fill();
    ctx.restore();
    arm(a.look, [a.x + 27, a.y - 47], [x - Math.cos(aim) * 31, y + Math.sin(aim) * 31], 22);
  },
  tosser(ctx, a, { dark, plane, worldTime, startledAt, arm }) {
    const ball = ballPose(a, worldTime);
    drawPersonBody(ctx, figure({ x: a.x, y: a.y, standing: false, look: a.look, startledAt }), dark, plane, worldTime);
    arm(a.look, [a.x + 27, a.y - 47], [a.x + 34, a.y - 2], 14);
    // Picks one up, aims, throws, and leaves the hand up to admire it.
    const raised = ball.f > 0 ? Math.max(0, 1 - Math.max(0, ball.f - 0.45) * 3) : ball.windup;
    const hand: Point = [a.x - 38 - raised * 14, a.y - 6 - raised * 92];
    arm(a.look, [a.x - 27, a.y - 47], hand, -14);
    const paper = (x: number, y: number, turn: number) => {
      const r = BALL_RADIUS;
      const lumps: Point[] = [[-r, -4], [-5, -r], [7, -r + 2], [r, -2], [r - 5, r - 4], [-2, r], [-r + 3, 7]];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(turn);
      ctx.strokeStyle = '#26324a';
      ctx.lineWidth = 4;
      outline(ctx, lumps);
      ctx.fillStyle = moonlit('#ffffff', dark);
      polygon(ctx, lumps);
      ctx.fillStyle = moonlit('#c3cee0', dark);
      polygon(ctx, [[-5, -r], [2, 0], [-r + 3, 7], [-r, -4]]);
      ctx.restore();
    };
    // Not every throw has gone in.
    for (const x of [-TOSS - 62, -TOSS + 52, -TOSS + 88]) paper(a.x + x, FLOOR - BALL_RADIUS, x);
    if (ball.f === 0) {
      ctx.globalAlpha = Math.min(1, ball.windup * 4);
      paper(hand[0], hand[1] - 12, 0);
      ctx.globalAlpha = 1;
    } else if (ball.f < 1) {
      paper(ball.x, ball.y, -ball.f * 9);
    }
  },
  bookcat(ctx, a, { p, dark, plane, worldTime, startledAt }) {
    const book = catBookPose(a, worldTime);
    // Next in line, stacked behind the cat.
    const colors = [p.accent, p.bright, p.accent, p.bright];
    const turn = Math.floor(worldTime / a.period + a.phase);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = p.solid;
      box(ctx, a.x + 34 + (i % 2) * 5, a.y - 17 * (i + 1), 68, 17, 4);
      ctx.fill();
      ctx.fillStyle = moonlit(colors[i]!, dark);
      box(ctx, a.x + 36.5 + (i % 2) * 5, a.y - 17 * (i + 1) + 2.5, 63, 12, 3);
      ctx.fill();
      ctx.fillStyle = dark ? '#3a4270' : '#fff8e6';
      ctx.fillRect(a.x + 90 + (i % 2) * 5, a.y - 17 * (i + 1) + 5, 10, 7);
    }
    const color = colors[Math.abs(turn) % 2]!;
    if (book.landed > 0) {
      ctx.save();
      ctx.globalAlpha = book.landed;
      drawFlyingBook(ctx, { x: a.x - 142, y: FLOOR - 9, angle: 0 }, colors[Math.abs(turn - 1) % 2]!, dark);
      ctx.restore();
    }
    if (book.f > 0 && book.f < 1) drawFlyingBook(ctx, book, color, dark);
    else if (book.f === 0) {
      ctx.save();
      ctx.globalAlpha = book.there;
      ctx.translate(book.x, book.y);
      // Tips as it reaches the edge.
      ctx.rotate(-0.3 * Math.max(0, book.push - 0.8) * 5);
      ctx.fillStyle = '#26324a';
      box(ctx, -23, -9, 46, 18, 4);
      ctx.fill();
      ctx.fillStyle = color;
      box(ctx, -20.5, -6.5, 41, 13, 3);
      ctx.fill();
      ctx.restore();
    }
    const annoyed = startledAt >= 0 && worldTime - startledAt < 2.2;
    drawCat(ctx, { x: a.x - 6, y: a.y, jump: 0, t: -1 }, p, worldTime, worldTime, annoyed ? { x: 0, y: 140 } : null, [(plane.x - a.x) / 150, (plane.y - a.y + 60) / 150], plane.down !== undefined);
    // The paw doing the pushing.
    ctx.strokeStyle = p.cat;
    ctx.lineWidth = 12;
    const paw = book.f > 0 ? Math.max(0, 1 - book.f * 3) : 1;
    line(ctx, [[a.x - 22, a.y - 30], [a.x - 30 + (book.x + 30 - a.x + 30) * paw, a.y - 14]]);
  },
  cuckoo(ctx, a, { p, dark, worldTime }) {
    const { y, out, warning } = cuckooPose(a, worldTime);
    const shake = warning > 0 ? Math.sin(worldTime * 60) * 3 * warning : 0;
    if (warning > 0) {
      // The hatch rattles as it's about to go.
      ctx.fillStyle = p.accent;
      box(ctx, a.x - 24 + shake, a.y - 5 - warning * 7, 48, 9, 4);
      ctx.fill();
    }
    if (out <= 0) return;
    ctx.strokeStyle = p.solid;
    ctx.lineWidth = 5;
    ctx.beginPath();
    const length = a.y + 10 - y;
    for (let i = 0; i <= 30; i++) ctx.lineTo(a.x + Math.sin((i / 30) * Math.PI * 9) * 11, a.y + 10 - (length * i) / 30);
    ctx.stroke();
    // Facing whoever is coming.
    const bird = (grow: number) => {
      circle(ctx, a.x, y - 3, 17 + grow);
      ctx.beginPath();
      ctx.ellipse(a.x + 5, y + 9, 21 + grow, 14 + grow, 0, 0, Math.PI * 2);
      ctx.fill();
      polygon(ctx, tail);
    };
    const tail: Point[] = [[a.x + 18, y - 2], [a.x + 36, y - 10], [a.x + 34, y + 8], [a.x + 18, y + 14]];
    ctx.strokeStyle = '#26324a';
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    outline(ctx, tail);
    ctx.fillStyle = '#26324a';
    bird(3.5);
    ctx.fillStyle = moonlit(p.bright, dark);
    bird(0);
    const open = out > 0.9 ? 7 : 2;
    ctx.fillStyle = moonlit('#ff7b00', dark);
    ctx.strokeStyle = '#26324a';
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      const beak: Point[] = [[a.x - 14, y - 2 + side * 2], [a.x - 33, y - 2 + side * open], [a.x - 14, y - 2 + side * 9]];
      outline(ctx, beak);
      polygon(ctx, beak);
    }
    ctx.fillStyle = '#ffffff';
    circle(ctx, a.x - 5, y - 9, 6);
    ctx.fillStyle = INK;
    circle(ctx, a.x - 7, y - 9, 3);
  },
};

export function drawPerformer(ctx: Ctx, a: Performer, p: Palette, dark: boolean, plane: Watched, worldTime: number): void {
  const startledAt = worldTime - a.startledAt < GASP_SECONDS ? a.startledAt : -1;
  const arm: Stage['arm'] = (look, from, to, bend) => drawSleeve(ctx, look, from, to, bend, p, dark);
  const stage: Stage = {
    p, dark, plane, worldTime, startledAt, arm,
    body: () => drawPersonBody(ctx, figure({ x: a.x, y: a.y, look: a.look, startledAt }), dark, plane, worldTime),
    child(x, feet, look, hands, walk = 0) {
      const y = FLOOR - 167;
      const local = ([hx, hy]: Point): Point => [x + (hx - x) / CHILD, FLOOR + (hy - feet) / CHILD];
      ctx.save();
      ctx.translate(x, feet);
      ctx.scale(CHILD, CHILD);
      ctx.translate(-x, -FLOOR);
      drawPersonBody(ctx, figure({ x, y, look, startledAt, walk }), dark, plane, worldTime, 9);
      arm(look, [x - 27, y - 47], local(hands[0]), -12);
      arm(look, [x + 27, y - 47], local(hands[1]), 12);
      ctx.restore();
    },
  };
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  PERFORMERS[a.kind](ctx, a, stage);
  ctx.restore();
}

/** Their body goes behind the worktop. */
export function drawDishwasherBody(ctx: Ctx, d: Dishwasher, dark: boolean, plane: Watched, worldTime: number): void {
  const startledAt = d.t >= 0 ? worldTime - d.t : -1;
  drawPersonBody(ctx, figure({ x: d.x, y: d.y, look: d.look, grabs: d.t >= 0, startledAt }), dark, plane, worldTime);
}

/** The tap, the suds, their arms and the plate. */
export function drawDishwashing(ctx: Ctx, d: Dishwasher, p: Palette, dark: boolean, time: number): void {
  const look = features(d.look);
  const sleeve = clothIn(look.shirt, dark);
  const skin = skinIn(look.skin, dark);
  const china = dark ? '#aab4dd' : '#ffffff';
  const dish = dishPose(d);
  const top = d.y + 63;
  ctx.save();
  ctx.lineCap = 'round';
  // Tap and running water, off to the side.
  ctx.strokeStyle = '#4f9be8';
  ctx.lineWidth = 5;
  line(ctx, [[d.x + 34, top - 30], [d.x + 34, top - 4]]);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(d.x + 60, top);
  ctx.lineTo(d.x + 60, top - 34);
  ctx.quadraticCurveTo(d.x + 58, top - 48, d.x + 34, top - 40);
  ctx.stroke();

  const plate = (x: number, y: number, angle: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    // Tumbling edge over edge.
    ctx.scale(1, dish.phase === 'air' ? 0.55 + 0.45 * Math.abs(Math.cos(angle)) : 1);
    ctx.fillStyle = p.solid;
    circle(ctx, 0, 0, DISH_RADIUS + 3);
    ctx.fillStyle = china;
    circle(ctx, 0, 0, DISH_RADIUS);
    ctx.fillStyle = p.accent;
    circle(ctx, 0, 0, DISH_RADIUS - 8);
    ctx.fillStyle = china;
    circle(ctx, 0, 0, DISH_RADIUS - 11);
    ctx.restore();
  };
  if (dish.phase === 'smashed') {
    const out = 1 - Math.exp(-dish.since * 7);
    for (let i = 0; i < 7; i++) {
      const across = (i - 3) * 13 * out;
      const hop = Math.max(0, Math.sin(Math.min(1, dish.since * 2.4) * Math.PI)) * (18 + ((i * 13) % 30));
      ctx.save();
      ctx.translate(dish.x + across, FLOOR - 6 - hop);
      ctx.rotate(i * 1.3 + out * 2);
      ctx.fillStyle = i % 2 ? china : p.accent;
      polygon(ctx, [[-9, 5], [8, 6], [1, -8]]);
      ctx.restore();
    }
  } else {
    plate(dish.x, dish.y, dish.angle);
  }

  const shoulder = d.y - 47;
  const cheeks = dish.phase === 'held' ? 0 : Math.min(1, dish.since / 0.15);
  // Hands to cheeks for a moment, then back to the sink.
  const calm = d.t > 2.2 ? Math.min(1, (d.t - 2.2) / 0.3) : 0;
  const up = cheeks * (1 - calm);
  const scrub = d.t < 0 ? Math.sin(time * 9) * 7 : 0;
  const mixTo = (a: number, b: number) => a + (b - a) * up;
  drawArm(ctx, [d.x + 27, shoulder], [mixTo(d.x - 18 + scrub, d.x + 31), mixTo(d.y + 32 + scrub * 0.5, d.y - 74)], 16, 0, p.solid, sleeve, skin);
  drawArm(ctx, [d.x - 27, shoulder], [mixTo(d.x - 62, d.x - 31), mixTo(d.y + 44, d.y - 74)], -14, 0, p.solid, sleeve, skin);
  // Suds heaped in the sink, with a few drifting off.
  ctx.fillStyle = dark ? p.decor2 : '#ffffff';
  for (let i = 0; i < 6; i++) circle(ctx, d.x - 52 + i * 17, top - 2, 10 + ((i * 5) % 6));
  for (let i = 0; i < 4; i++) {
    const u = (time * 0.35 + i * 0.27) % 1;
    ctx.globalAlpha = 0.7 * (1 - u);
    circle(ctx, d.x - 40 + i * 22 + Math.sin(time * 2 + i) * 8, top - 14 - u * 110, 4 + (i % 3) * 2);
  }
  ctx.restore();
}

/** A book in the air, flapping open. */
function drawFlyingBook(ctx: Ctx, at: { x: number; y: number; angle: number }, color: string, dark: boolean): void {
  const flap = 0.35 + 0.3 * Math.sin(at.angle * 3);
  const r = BOOK_RADIUS;
  const sides = [-1, 1].map((side) => {
    const tip: Point = [side * r * 1.35, -r * flap - 4];
    const cover: Point[] = [[0, -r + 5], [tip[0], tip[1] - r + 5], [tip[0], tip[1] + r + 3], [0, r + 3]];
    return { tip, cover };
  });
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 5;
  ctx.translate(at.x, at.y);
  ctx.rotate(at.angle);
  for (const { tip, cover } of sides) {
    ctx.strokeStyle = '#26324a';
    outline(ctx, cover);
    ctx.fillStyle = moonlit(color, dark);
    polygon(ctx, cover);
    ctx.fillStyle = moonlit('#fff8e6', dark);
    polygon(ctx, [[0, -r + 2], [tip[0] * 0.86, tip[1] - r + 4], [tip[0] * 0.86, tip[1] + r - 3], [0, r - 3]]);
  }
  ctx.restore();
}

/** Someone who should have used a taller ladder. */
export function drawDominoes(ctx: Ctx, o: Domino, p: Palette, dark: boolean, plane: Watched, worldTime: number): void {
  const poses = dominoPoses(o);
  const falling = o.t - DOMINO_WOBBLE;
  // Those behind lean on the ones in front, so they go on top.
  for (let i = poses.length - 1; i >= 0; i--) {
    const { x, angle } = poses[i]!;
    const rattle = i === 0 && o.t > 0 && falling < 0 ? Math.sin(o.t * 45) * 0.012 : 0;
    ctx.save();
    ctx.translate(x, FLOOR);
    ctx.rotate(angle + rattle);
    drawBookcase(ctx, { x: -CASE_WIDTH, y: -o.height, w: CASE_WIDTH, h: o.height }, p, STILL);
    ctx.restore();
  }
  // Dust, as the last one lands.
  const last = poses.at(-1)!;
  const dust = falling - (o.count - 1) * 0.41 - 0.75;
  if (dust > 0 && dust < 0.7) {
    ctx.save();
    ctx.fillStyle = p.decor2;
    ctx.globalAlpha = 0.9 * (1 - dust / 0.7);
    for (let i = 0; i < 9; i++) {
      circle(ctx, last.x + 30 + i * (o.height / 8), FLOOR - 8 - dust * (50 + scatter(i) * 70), 9 + dust * 30 * (0.5 + scatter(i + 9)));
    }
    ctx.restore();
  }
  const colors = [p.accent, p.bright, p.accent];
  for (const b of flungBooks(o)) {
    ctx.globalAlpha = b.there;
    drawFlyingBook(ctx, b, colors[b.look % 3]!, dark);
  }
  ctx.globalAlpha = 1;

  // The stepladder, and whoever is on it.
  const step = FLOOR - 167 - o.y;
  const top = FLOOR - step;
  ctx.save();
  ctx.lineCap = 'round';
  const { ladder, body: sway } = dominoSway(o, worldTime);
  ctx.translate(o.x, FLOOR);
  ctx.rotate(ladder);
  ctx.translate(-o.x, -FLOOR);
  ctx.strokeStyle = p.solid;
  ctx.lineWidth = 9;
  for (const side of [-1, 1]) line(ctx, [[o.x + side * 30, top + 6], [o.x + side * 44, FLOOR - 5]]);
  for (let y = top + 34; y < FLOOR - 14; y += 30) {
    const half = 30 + (14 * (y - top)) / step;
    line(ctx, [[o.x - half, y], [o.x + half, y]]);
  }
  ctx.fillStyle = p.solid;
  box(ctx, o.x - 39, top, 78, 11, 5);
  ctx.fill();
  ctx.translate(o.x, top);
  ctx.rotate(sway);
  ctx.translate(-o.x, -top);
  const startledAt = worldTime - o.startledAt < GASP_SECONDS ? o.startledAt : -1;
  ctx.save();
  ctx.translate(0, -step);
  drawPersonBody(ctx, figure({ x: o.x, y: o.y + step, look: o.look, startledAt }), dark, plane, worldTime);
  ctx.restore();
  const { shirt, skin } = features(o.look);
  const sleeve = clothIn(shirt, dark);
  const hand = skinIn(skin, dark);
  const flail = o.t < 0 ? 0 : falling < 0 ? o.t / DOMINO_WOBBLE : Math.max(0, 1 - Math.max(0, falling - 0.9) / 0.6);
  const wave = Math.sin(worldTime * 19) * 20 * flail;
  // One arm stretches for the top shelf until there's no longer a shelf there.
  const letGo = falling < 0 ? 0 : Math.min(1, falling / 0.2);
  const reach: Point = [o.x + 86 - letGo * 14, FLOOR - o.height + 12 - letGo * 30 + wave * letGo];
  const settled = falling < 0 ? 0 : 1 - flail;
  const near = (from: number, to: number) => from + (to - from) * settled;
  drawArm(ctx, [o.x + 27, o.y - 47], [near(reach[0], o.x + 31), near(reach[1], o.y - 74)], -8, 0.8 * (1 - settled), p.solid, sleeve, hand);
  drawArm(
    ctx, [o.x - 27, o.y - 47],
    [near(o.x - 42 - flail * 34, o.x - 31), near(o.y + 40 - flail * 105 - wave, o.y - 74)],
    -12, flail * (1 - settled), p.solid, sleeve, hand,
  );
  ctx.restore();
}
