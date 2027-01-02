import { clamp, scatter } from '../../maths.ts';
import { INK } from '../palettes.ts';
import { CAT } from '../pets.ts';
import { box, circle, type Ctx, line, oval, type Point, polygon } from '../shapes.ts';

/** What's on television, and on everybody's computer. */

/** Draws one moment of it, on a screen this big with its top left corner at 0, 0. */
type Show = (ctx: Ctx, w: number, h: number, time: number) => void;

/** Bounces between 0 and 1. */
const pingpong = (t: number) => Math.abs(((t % 2) + 2) % 2 - 1);

/** Goes from 0 to 1 over and over, once in this many seconds. */
const loop = (time: number, seconds: number) => (((time / seconds) % 1) + 1) % 1;

function face(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.fillStyle = '#5fd068';
  oval(ctx, x, y, r * 1.35, r);
  for (const side of [-1, 1]) circle(ctx, x + side * r * 0.7, y - r * 0.8, r * 0.52);
  ctx.fillStyle = INK;
  for (const side of [-1, 1]) circle(ctx, x + side * r * 0.7, y - r * 0.85, r * 0.26);
}

/** Where the snake goes: round and about, on a grid of 12 by 7, and back to where it began. */
const SNAKE: Point[] = ([
  [[1, 1], [7, 1]], [[8, 1], [8, 3]], [[7, 3], [3, 3]], [[3, 4], [3, 5]], [[4, 5], [10, 5]], [[10, 4], [10, 1]], [[10, 0], [0, 0]], [[0, 1], [0, 1]],
] as const).flatMap(([[x0, y0], [x1, y1]]): Point[] => {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  return Array.from({ length: steps + 1 }, (_, i): Point => [x0 + Math.sign(x1 - x0) * i, y0 + Math.sign(y1 - y0) * i]);
});

/** Chess pieces, as boxes on a square 10 wide: across, down, width and height. Each stands on the same base. */
const PIECES = {
  pawn: [[3.5, 3.4, 3, 2.6], [4.2, 6, 1.6, 1.5]],
  rook: [[2.4, 2.2, 1.3, 1.8], [4.35, 2.2, 1.3, 1.8], [6.3, 2.2, 1.3, 1.8], [2.9, 4, 4.2, 3.5]],
  knight: [[2, 3.4, 2.5, 1.9], [3.6, 2, 3.2, 3.3], [4.3, 5.3, 2.9, 2.2]],
  bishop: [[4.3, 1.4, 1.4, 1.5], [3.4, 2.9, 3.2, 2.8], [4.2, 5.7, 1.6, 1.8]],
  queen: [[2, 1.8, 1.3, 2.2], [4.35, 1.2, 1.3, 2.8], [6.7, 1.8, 1.3, 2.2], [2.4, 4, 5.2, 3.5]],
  king: [[4.4, 0.4, 1.2, 3.1], [3.3, 1.2, 3.4, 1.1], [2.7, 3.5, 4.6, 4]],
} as const;

const BACK_ROW = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'] as const;

/** The Bongcloud, a famously bad opening: both kings stroll out at once. All in the kings' column, from one row to another. */
const MOVES = [[6, 4], [1, 3], [7, 6], [0, 1]] as const;

const SHOWS = {
  pong: ['#1b1b3a', (ctx, w, h, time) => {
    const bx = 14 + pingpong(time * 0.9) * (w - 28);
    const by = 8 + pingpong(time * 0.67 + 0.3) * (h - 16);
    ctx.fillStyle = '#5c5c8a';
    for (let k = 4; k < h; k += 14) ctx.fillRect(w / 2 - 1.5, k, 3, 7);
    ctx.fillStyle = '#ffffff';
    // Each bat only hurries once the ball is coming its way.
    const follow = (near: number) => h / 2 + (by - h / 2) * (0.45 + 0.55 * near) - 13;
    ctx.fillRect(6, clamp(follow(1 - bx / w), 0, h - 26), 5, 26);
    ctx.fillRect(w - 11, clamp(follow(bx / w), 0, h - 26), 5, 26);
    circle(ctx, bx, by, 4.5);
  }],
  /** A frog that never quite hits the corner. */
  screensaver: ['#231942', (ctx, w, h, time) => {
    const fx = 24 + pingpong(time * 0.37) * (w - 48);
    const fy = 26 + pingpong(time * 0.53) * (h - 44);
    ctx.fillStyle = ['#5fd068', '#ffd166', '#ff6b9d', '#6cc4f5'][Math.floor(time * 0.37) % 4]!;
    ctx.beginPath();
    ctx.ellipse(fx, fy, 20, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const side of [-10, 10]) circle(ctx, fx + side, fy - 12, 8);
    ctx.fillStyle = '#ffffff';
    for (const side of [-10, 10]) circle(ctx, fx + side, fy - 13, 5);
    ctx.fillStyle = INK;
    for (const side of [-10, 10]) circle(ctx, fx + side + 1, fy - 13, 2.5);
  }],
  flight: ['#7bdff2', (ctx, w, h, time) => {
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
  }],
  fish: ['#0077b6', (ctx, w, h, time) => {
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
      ctx.fillStyle = INK;
      circle(ctx, fx - r * 0.8, fy - 2, 2);
    }
  }],
  /** Somebody hard at work, though nobody is there. */
  typing: ['#1e2a38', (ctx, _, h, time) => {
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
  }],
  chart: ['#fdf6e3', (ctx, w, h, time) => {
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
  }],
  rocket: ['#141433', (ctx, w, h, time) => {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 12; i++) ctx.fillRect(scatter(i) * w, scatter(i + 40) * h * 0.8, 2, 2);
    ctx.fillStyle = '#5c5c8a';
    ctx.fillRect(0, h - 9, w, 9);
    // Waits on its pad, then goes faster and faster.
    const u = loop(time, 5.5);
    const t = Math.max(0, u - 0.3) / 0.7;
    const [x, y] = [w / 2, h - 32 - t * t * (h + 60)];
    if (u > 0.18) {
      ctx.fillStyle = '#c9c9e8';
      const puff = Math.min(1, (u - 0.18) * 5);
      for (const [dx, r] of [[-26, 9], [-12, 12], [12, 12], [26, 9]] as const) circle(ctx, x + dx * puff, h - 8, r * puff);
      ctx.fillStyle = '#ff9f1c';
      const flame = 20 + Math.sin(time * 40) * 5;
      polygon(ctx, [[x - 7, y + 17], [x + 7, y + 17], [x, y + 17 + flame]]);
    }
    ctx.fillStyle = '#ef476f';
    polygon(ctx, [[x - 9, y + 4], [x - 18, y + 20], [x + 18, y + 20], [x + 9, y + 4]]);
    ctx.fillStyle = '#ffffff';
    box(ctx, x - 10, y - 22, 20, 40, [10, 10, 3, 3]);
    ctx.fill();
    ctx.fillStyle = '#5fd068';
    circle(ctx, x, y - 6, 5);
  }],
  snake: ['#13301f', (ctx, w, h, time) => {
    const size = Math.min(w / 12, h / 7);
    const [left, top] = [(w - size * 12) / 2 + size / 2, (h - size * 7) / 2 + size / 2];
    const head = Math.floor(time * 7);
    const spot = (i: number): Point => {
      const [x, y] = SNAKE[((i % SNAKE.length) + SNAKE.length) % SNAKE.length]!;
      return [left + x * size, top + y * size];
    };
    const cell = (i: number, inset: number) => {
      const [x, y] = spot(i);
      ctx.fillRect(x - size / 2 + inset, y - size / 2 + inset, size - inset * 2, size - inset * 2);
    };
    // A fly every eight steps, which is gone once it's got there.
    ctx.fillStyle = '#ff6b9d';
    cell(Math.ceil((head + 1) / 8) * 8, 3);
    ctx.fillStyle = '#5fd068';
    for (let i = 1; i < 9; i++) cell(head - i, 1);
    ctx.fillStyle = '#b8f2a5';
    cell(head, 0.5);
  }],
  chess: ['#1e1b3a', (ctx, w, h, time) => {
    const size = h / 8;
    const left = (w - h) / 2;
    const fill = (color: string, column: number, row: number) => {
      ctx.fillStyle = color;
      ctx.fillRect(left + column * size, row * size, size, size);
    };
    ctx.fillStyle = '#b9b3ea';
    ctx.fillRect(left, 0, h, h);
    for (let i = 0; i < 32; i++) fill('#6a62b3', (i % 4) * 2 + (i % 8 < 4 ? 1 : 0), Math.floor(i / 4));
    // A move every 0.8 seconds, then time to take in what they've done.
    const at = loop(time, 5.6) * 7 - 0.6;
    const last = Math.min(Math.floor(at), MOVES.length - 1);
    if (last >= 0) for (const row of MOVES[last]!) fill('#ffd166', 4, row);
    for (let i = 0; i < 32; i++) {
      const column = i % 8;
      const home = [0, 1, 6, 7][Math.floor(i / 8)]!;
      let row: number = home;
      const move = MOVES.findIndex(([from]) => column === 4 && from === home);
      if (move >= 0) row += (MOVES[move]![1] - home) * clamp((at - move) / 0.4, 0, 1);
      ctx.fillStyle = home < 4 ? INK : '#ffffff';
      const kind = home === 0 || home === 7 ? BACK_ROW[column]! : 'pawn';
      for (const [x, y, across, down] of [...PIECES[kind], [2.2, 7.5, 5.6, 1.5]]) {
        ctx.fillRect(left + (column + x! / 10) * size, row * size + (y! / 10) * size, (across! / 10) * size, (down! / 10) * size);
      }
    }
  }],
  /** Rain tonight, rain tomorrow, and rain the day after. */
  forecast: ['#4d96d9', (ctx, w, h, time) => {
    const size = Math.min(1, w / 190);
    const today = Math.floor(time / 1.6) % 3;
    for (const i of [0, 1, 2]) {
      const [x, y] = [w * (0.19 + i * 0.31), h * 0.42];
      ctx.fillStyle = i === today ? '#2f6fb0' : '#3f84c6';
      box(ctx, x - w * 0.14, 8, w * 0.28, h - 16, 6);
      ctx.fill();
      ctx.fillStyle = '#d9ecff';
      for (const k of [0, 1, 2]) {
        const u = loop(time + k * 0.37 + i * 0.2, 0.8);
        ctx.fillRect(x + (k * 11 - 12) * size, y + 6 + u * h * 0.24, 3, 9 * size);
      }
      ctx.fillStyle = '#ffffff';
      for (const [dx, dy, r] of [[-10, 0, 9], [2, -6, 12], [12, 1, 8]] as const) circle(ctx, x + dx * size, y + dy * size, r * size);
    }
  }],
  race: ['#5fd068', (ctx, w, h, time) => {
    ctx.fillStyle = '#7bdff2';
    ctx.fillRect(0, 0, w, h * 0.36);
    const far = h * 0.36;
    ctx.fillStyle = '#4a4a68';
    polygon(ctx, [[w / 2 - 9, far], [w / 2 + 9, far], [w * 0.96, h], [w * 0.04, h]]);
    // Everything grows as it gets nearer.
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 5; i++) {
      const u = loop(time + i * 0.2, 1) ** 2;
      const near = far + u * (h - far);
      ctx.fillRect(w / 2 - 1 - u * 4, near, 2 + u * 8, 2 + u * 13);
    }
    ctx.fillStyle = '#2a9d5c';
    for (let i = 0; i < 4; i++) {
      const u = loop(time * 0.7 + i * 0.25, 1) ** 2;
      const side = i % 2 ? 1 : -1;
      circle(ctx, w / 2 + side * (18 + u * w * 0.62), far - 2 + u * (h - far) * 0.9, 3 + u * 19);
    }
    const x = w / 2 + Math.sin(time * 1.4) * w * 0.17;
    ctx.fillStyle = INK;
    for (const dx of [-19, 11]) ctx.fillRect(x + dx, h - 16, 8, 11);
    ctx.fillStyle = '#ef476f';
    box(ctx, x - 17, h - 24, 34, 15, 4);
    ctx.fill();
    box(ctx, x - 11, h - 34, 22, 13, 5);
    ctx.fill();
    ctx.fillStyle = '#d6f0ff';
    ctx.fillRect(x - 7, h - 30, 14, 7);
  }],
  football: ['#3fa65a', (ctx, w, h, time) => {
    ctx.fillStyle = '#4cb468';
    for (let i = 0; i < 4; i++) ctx.fillRect((i * w) / 4, 0, w / 8, h);
    ctx.strokeStyle = '#d9f5df';
    ctx.lineWidth = 2;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    line(ctx, [[w / 2, 6], [w / 2, h - 6]]);
    // Passed about, always to somebody who's ready for it.
    const spots: Point[] = [[0.2, 0.3], [0.42, 0.7], [0.66, 0.3], [0.84, 0.62], [0.55, 0.52], [0.3, 0.75]];
    const at = (i: number): Point => {
      const [x, y] = spots[i % spots.length]!;
      return [x * w + Math.sin(time * 1.3 + (i % spots.length) * 2) * 6, y * h + Math.cos(time * 1.7 + (i % spots.length)) * 5];
    };
    const pass = time * 1.25;
    const i = Math.floor(pass);
    const u = Math.min(1, (pass - i) * 1.5);
    spots.forEach((_, k) => {
      const [x, y] = at(k);
      ctx.fillStyle = k % 3 === 2 ? '#ffd166' : '#ef476f';
      circle(ctx, x, y, 6.5);
    });
    const [[x0, y0], [x1, y1]] = [at(i), at(i + 1)];
    ctx.fillStyle = '#ffffff';
    circle(ctx, x0 + (x1 - x0) * u + 5, y0 + (y1 - y0) * u + 5, 4);
  }],
  /** From one lily pad to the next. */
  pond: ['#2b8fb8', (ctx, w, h, time) => {
    const hops = time * 1.1;
    const u = Math.min(1, (hops % 1) / 0.6);
    const gap = w * 0.36;
    // The view follows it.
    const along = (Math.floor(hops) + u) * gap;
    const water = h * 0.72;
    ctx.fillStyle = '#237a9e';
    ctx.fillRect(0, water, w, h - water);
    ctx.fillStyle = '#4cc27a';
    for (let i = Math.floor(along / gap) - 1; i * gap - along < w; i++) oval(ctx, w * 0.35 + i * gap - along, water + 7, 23, 6);
    face(ctx, w * 0.35, water - 7 - Math.sin(u * Math.PI) * h * 0.36, 11);
  }],
  /** A meeting. One of them's a cat. */
  meeting: ['#20233a', (ctx, w, h, time) => {
    const [cw, ch] = [w / 2, h / 2];
    const people = [['#f6c9a4', '#7a3e1d', '#3a6ea5'], ['#8a5535', '#1d2440', '#f4803c'], [CAT.cream, CAT.dark, '#7b4fa3'], ['#c98d5f', '#e0a030', '#2a9d8f']] as const;
    const talking = Math.floor(time / 2.3) % 4;
    people.forEach(([skin, hair, wall], i) => {
      const [x0, y0] = [(i % 2) * cw, Math.floor(i / 2) * ch];
      if (i === talking) {
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(x0, y0, cw, ch);
      }
      ctx.fillStyle = wall;
      ctx.fillRect(x0 + 3, y0 + 3, cw - 6, ch - 6);
      const [x, y] = [x0 + cw / 2, y0 + ch / 2 + 3 + Math.sin(time * 1.7 + i * 2) * 1.2];
      ctx.fillStyle = hair;
      if (i === 2) for (const side of [-1, 1]) polygon(ctx, [[x + side * 11, y - 1], [x + side * 10, y - 17], [x + side * 2, y - 9]]);
      else circle(ctx, x, y - 3, 12);
      ctx.fillStyle = skin;
      circle(ctx, x, y, 11);
      if (i === 2) {
        ctx.fillStyle = CAT.patch;
        circle(ctx, x + 5, y - 1, 5.5);
        ctx.fillStyle = CAT.eye;
        for (const side of [-1, 1]) circle(ctx, x + side * 4, y - 1, 3);
      }
      ctx.fillStyle = INK;
      for (const side of [-1, 1]) circle(ctx, x + side * 4, y - 1, 1.8);
      ctx.fillStyle = i === 2 ? '#ff8fab' : '#7a2331';
      if (i === talking) oval(ctx, x, y + 5, 3.5, 1 + Math.abs(Math.sin(time * 9)) * 2.5);
      else ctx.fillRect(x - 3, y + 4.5, 6, 1.6);
    });
  }],
  /** Won at last, and the cards go bouncing off. */
  cards: ['#1f7a4d', (ctx, w, h, time) => {
    const u = loop(time, 3.6);
    const which = Math.floor(time / 3.6);
    const way = which % 2 ? -1 : 1;
    const from = way > 0 ? 6 : w - 24;
    const steps = Math.floor(u * 34);
    for (let i = Math.max(0, steps - 22); i <= steps; i++) {
      const x = from + way * i * (w / 30);
      // Each bounce is lower than the last.
      const fall = i / 9;
      const y = h - 26 - Math.abs(Math.cos(fall * Math.PI * 0.75)) * (h - 32) * Math.exp(-fall * 0.35);
      ctx.fillStyle = INK;
      ctx.fillRect(x - 1, y - 1, 20, 27);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, 18, 25);
      ctx.fillStyle = which % 3 ? '#ef476f' : INK;
      polygon(ctx, [[x + 9, y + 6], [x + 14, y + 12.5], [x + 9, y + 19], [x + 4, y + 12.5]]);
    }
  }],
} satisfies Record<string, [background: string, show: Show]>;

type ShowName = keyof typeof SHOWS;

const TELEVISION: readonly ShowName[] = ['pong', 'rocket', 'screensaver', 'forecast', 'flight', 'race', 'fish', 'football', 'pond', 'snake', 'chess'];
const COMPUTER: readonly ShowName[] = ['typing', 'meeting', 'chart', 'cards', 'pong', 'snake', 'screensaver', 'chess', 'flight', 'forecast'];

/** Something to watch. Look picks what. */
export function drawScreen(ctx: Ctx, [x, y, w, h]: [number, number, number, number], on: 'television' | 'computer', look: number, time: number): void {
  const shows = on === 'television' ? TELEVISION : COMPUTER;
  const [background, show] = SHOWS[shows[look % shows.length]!];
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(x, y);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, w, h);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  show(ctx, w, h, time);
  ctx.restore();
}
