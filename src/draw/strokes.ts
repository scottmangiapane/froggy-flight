import { clamp } from '../maths.ts';

/**
 * Draws lines a way that TVs can keep up with.
 *
 * The graphics chips in TV sticks are slow at curved and round-ended lines, but
 * quick at short straight ones and circles. Made of those, lines look the same
 * and a Chromecast draws nearly twice as many frames. Tilted ovals are slow too,
 * but not upright ones on a tilted canvas, and so are shapes with corners that
 * point inwards, unless they're cut into triangles.
 */

/** Whether this is an Android TV. Phones and tablets all have touchscreens. */
export const onTv = (): boolean => /Android/.test(navigator.userAgent) && navigator.maxTouchPoints === 0;

/** Enough pieces for a curve of this length to look smooth. */
const piecesFor = (length: number): number => clamp(Math.ceil(length / 13), 4, 32);

const ARC_PIECE = 0.22;

/** More corners than this are left to the browser. */
const MOST_CORNERS = 14;

/**
 * Cuts a shape with inward corners into triangles, as corner numbers in threes.
 * Null if it has none, or is too complicated.
 */
function triangles(p: readonly number[]): number[] | null {
  let n = p.length / 2;
  if (n > 1 && p[0] === p[2 * n - 2] && p[1] === p[2 * n - 1]) n--;
  if (n < 4 || n > MOST_CORNERS) return null;
  /** Which way a corner turns, and how sharply. */
  const turn = (a: number, b: number, c: number) =>
    (p[2 * b]! - p[2 * a]!) * (p[2 * c + 1]! - p[2 * a + 1]!) - (p[2 * b + 1]! - p[2 * a + 1]!) * (p[2 * c]! - p[2 * a]!);
  let area = 0;
  for (let i = 1; i < n - 1; i++) area += turn(0, i, i + 1);
  const way = Math.sign(area);
  let inward = false;
  for (let i = 0; i < n; i++) if (turn(i, (i + 1) % n, (i + 2) % n) * way < -1e-6) inward = true;
  if (!inward) return null;

  // Takes off one outward corner at a time, if nothing else is in the way.
  const left = Array.from({ length: n }, (_, i) => i);
  const cut: number[] = [];
  while (left.length > 3) {
    const m = left.length;
    const k = left.findIndex((b, i) => {
      const a = left[(i + m - 1) % m]!;
      const c = left[(i + 1) % m]!;
      if (turn(a, b, c) * way <= 0) return false;
      return !left.some(
        (q) => q !== a && q !== b && q !== c && turn(a, b, q) * way >= 0 && turn(b, c, q) * way >= 0 && turn(c, a, q) * way >= 0,
      );
    });
    if (k < 0) return null;
    cut.push(left[(k + m - 1) % m]!, left[k]!, left[(k + 1) % m]!);
    left.splice(k, 1);
  }
  return [...cut, left[0]!, left[1]!, left[2]!];
}

/** Changes how one canvas draws lines. */
export function useSimpleStrokes(ctx: CanvasRenderingContext2D): void {
  const raw = {
    beginPath: ctx.beginPath.bind(ctx),
    moveTo: ctx.moveTo.bind(ctx),
    lineTo: ctx.lineTo.bind(ctx),
    quadraticCurveTo: ctx.quadraticCurveTo.bind(ctx),
    bezierCurveTo: ctx.bezierCurveTo.bind(ctx),
    arc: ctx.arc.bind(ctx),
    closePath: ctx.closePath.bind(ctx),
    stroke: ctx.stroke.bind(ctx),
    fill: ctx.fill.bind(ctx),
    clip: ctx.clip.bind(ctx),
    ellipse: ctx.ellipse.bind(ctx),
  };
  /** The path so far, as runs of x, y, x, y… */
  let runs: { points: number[]; closed: boolean }[] = [];
  let run: { points: number[]; closed: boolean } | null = null;
  /** Whether it has a shape in it that's left to the browser. */
  let other = false;

  /** Whether any of it's curved, rather than having corners. */
  let curved = false;
  /** Whether it has only part of an oval in it. */
  let arced = false;
  /** Whether it has straight-sided shapes in it. */
  let sided = false;
  /** A whole tilted oval, if that's all there is in the path. */
  let oval: Parameters<typeof ctx.ellipse> | null = null;
  /** Whether drawing a line has replaced the canvas's own path. */
  let stale = false;
  const refresh = () => {
    if (!stale) return;
    stale = false;
    raw.beginPath();
    if (oval) {
      raw.ellipse(...oval);
      oval = null;
      other = true;
    }
    for (const { points: p, closed } of runs) {
      raw.moveTo(p[0]!, p[1]!);
      for (let i = 2; i < p.length; i += 2) raw.lineTo(p[i]!, p[i + 1]!);
      if (closed) raw.closePath();
    }
  };

  const add = (x: number, y: number) => {
    if (!run) runs.push((run = { points: [], closed: false }));
    run.points.push(x, y);
  };
  const last = (x: number, y: number): [number, number] => {
    const p = run?.points;
    return p && p.length > 1 ? [p[p.length - 2]!, p[p.length - 1]!] : [x, y];
  };

  ctx.beginPath = () => {
    runs = [];
    run = null;
    other = false;
    curved = false;
    sided = false;
    arced = false;
    oval = null;
    stale = false;
    raw.beginPath();
  };
  ctx.moveTo = (x, y) => {
    refresh();
    run = null;
    add(x, y);
    raw.moveTo(x, y);
  };
  ctx.lineTo = (x, y) => {
    refresh();
    add(x, y);
    raw.lineTo(x, y);
  };
  ctx.quadraticCurveTo = (ax, ay, x, y) => {
    refresh();
    curved = true;
    const [x0, y0] = last(ax, ay);
    const pieces = piecesFor(Math.hypot(ax - x0, ay - y0) + Math.hypot(x - ax, y - ay));
    for (let i = 1; i <= pieces; i++) {
      const t = i / pieces;
      const u = 1 - t;
      add(u * u * x0 + 2 * u * t * ax + t * t * x, u * u * y0 + 2 * u * t * ay + t * t * y);
    }
    raw.quadraticCurveTo(ax, ay, x, y);
  };
  ctx.bezierCurveTo = (ax, ay, bx, by, x, y) => {
    refresh();
    curved = true;
    const [x0, y0] = last(ax, ay);
    const pieces = piecesFor(Math.hypot(ax - x0, ay - y0) + Math.hypot(bx - ax, by - ay) + Math.hypot(x - bx, y - by));
    for (let i = 1; i <= pieces; i++) {
      const t = i / pieces;
      const u = 1 - t;
      const [p, q, r, s] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      add(p * x0 + q * ax + r * bx + s * x, p * y0 + q * ay + r * by + s * y);
    }
    raw.bezierCurveTo(ax, ay, bx, by, x, y);
  };
  ctx.arc = (x, y, r, from, to, backwards = false) => {
    refresh();
    curved = true;
    const turn = Math.PI * 2;
    let sweep = to - from;
    // Whole circles are already quick.
    if (Math.abs(sweep) >= turn - 1e-6) other = true;
    else {
      if (backwards && sweep > 0) sweep -= turn;
      if (!backwards && sweep < 0) sweep += turn;
      const pieces = Math.max(3, Math.ceil(Math.abs(sweep) / ARC_PIECE));
      for (let i = 0; i <= pieces; i++) {
        const a = from + (sweep * i) / pieces;
        add(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
    }
    raw.arc(x, y, r, from, to, backwards);
  };
  ctx.closePath = () => {
    refresh();
    if (run) {
      add(run.points[0]!, run.points[1]!);
      run.closed = true;
      const [x, y] = last(0, 0);
      run = null;
      add(x, y);
    }
    raw.closePath();
  };
  for (const name of ['rect', 'roundRect', 'arcTo'] as const) {
    const draw = ctx[name].bind(ctx) as (...args: unknown[]) => void;
    (ctx as unknown as Record<string, unknown>)[name] = (...args: unknown[]) => {
      refresh();
      other = true;
      sided = true;
      draw(...args);
    };
  }

  ctx.ellipse = (...args) => {
    refresh();
    const [, , , , tilt, from, to] = args;
    if (tilt !== 0 && Math.abs(to - from) >= Math.PI * 2 - 1e-6 && runs.length === 0 && !other) {
      oval = args;
      stale = true;
    } else {
      other = true;
      if (Math.abs(to - from) < Math.PI * 2 - 1e-6) arced = true;
      raw.ellipse(...args);
    }
  };
  /** Outlines shapes that are joined up, so have no ends to be rounded. Asking for round ones anyway is slow. */
  const drawJoined = () => {
    const { lineCap, lineJoin } = ctx;
    ctx.lineCap = 'butt';
    if (!sided) ctx.lineJoin = 'miter';
    raw.stroke();
    ctx.lineCap = lineCap;
    ctx.lineJoin = lineJoin;
  };
  /** Draws the tilted oval, if there is one. */
  const drawOval = (how: 'fill' | 'stroke'): boolean => {
    if (!oval) return false;
    const [x, y, rx, ry, tilt] = oval;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    raw.beginPath();
    raw.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    if (how === 'fill') raw.fill();
    else drawJoined();
    ctx.restore();
    return true;
  };

  /** Draws a shape with inward corners, if that's all there is. */
  const drawPieces = (): boolean => {
    const only = runs[0];
    if (!only || other || curved || ctx.globalAlpha < 1 || typeof ctx.fillStyle !== 'string' || !ctx.fillStyle.startsWith('#')) return false;
    if (runs.some((r, i) => i > 0 && r.points.length > 2)) return false;
    const p = only.points;
    const cut = triangles(p);
    if (!cut) return false;
    const { strokeStyle, lineWidth, lineCap } = ctx;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 1;
    ctx.lineCap = 'butt';
    stale = true;
    for (let i = 0; i < cut.length; i += 3) {
      const [a, b, c] = [cut[i]! * 2, cut[i + 1]! * 2, cut[i + 2]! * 2];
      raw.beginPath();
      raw.moveTo(p[a]!, p[a + 1]!);
      raw.lineTo(p[b]!, p[b + 1]!);
      raw.lineTo(p[c]!, p[c + 1]!);
      raw.fill();
      if (i + 3 >= cut.length) break;
      // Hides the join with the next piece.
      raw.beginPath();
      raw.moveTo(p[a]!, p[a + 1]!);
      raw.lineTo(p[c]!, p[c + 1]!);
      raw.stroke();
    }
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = lineCap;
    return true;
  };

  for (const name of ['fill', 'clip'] as const) {
    ctx[name] = (...args: unknown[]) => {
      if (name === 'fill' && args.length === 0 && (drawOval('fill') || drawPieces())) return;
      refresh();
      (raw[name] as (...args: unknown[]) => void)(...args);
    };
  }

  ctx.stroke = (path?: Path2D) => {
    if (path) return raw.stroke(path);
    if (ctx.getLineDash().length === 0 && drawOval('stroke')) return;
    const dashed = ctx.getLineDash().length > 0;
    if (other || dashed) {
      refresh();
      const open = arced || runs.some((r) => r.points.length > 2 && !r.closed);
      return dashed || open ? raw.stroke() : drawJoined();
    }
    const { lineCap, lineWidth } = ctx;
    const round = lineCap === 'round';
    // Pieces mustn't overlap if they're see-through, as it would show.
    const solid = ctx.globalAlpha === 1;
    const dots: number[] = [];
    if (round) ctx.lineCap = 'butt';
    stale = true;
    for (const { points: p, closed } of runs) {
      const end = p.length - 2;
      let [dx, dy] = [0, 0];
      for (let i = 0; i < end; i += 2) {
        let x0 = p[i]!;
        let y0 = p[i + 1]!;
        let x1 = p[i + 2]!;
        let y1 = p[i + 3]!;
        const length = Math.hypot(x1 - x0, y1 - y0);
        if (length === 0) continue;
        const ux = (x1 - x0) / length;
        const uy = (y1 - y0) / length;
        // A dot fills the gap at a corner, unless it's too slight to see.
        const bend = Math.abs(ux * dy - uy * dx) + (ux * dx + uy * dy < 0 ? 1 : 0);
        if (solid && i > 0 && bend * lineWidth > 1.2) dots.push(x0, y0);
        dx = ux;
        dy = uy;
        if (round && !solid && !closed) {
          // The ends reach a little further, in place of rounding them.
          const reach = lineWidth * 0.4;
          if (i === 0) {
            x0 -= ux * reach;
            y0 -= uy * reach;
          }
          if (i === end - 2) {
            x1 += ux * reach;
            y1 += uy * reach;
          }
        }
        raw.beginPath();
        raw.moveTo(x0, y0);
        raw.lineTo(x1, y1);
        raw.stroke();
      }
      if (solid && end > 0 && (round || closed)) dots.push(p[0]!, p[1]!, p[end]!, p[end + 1]!);
    }
    if (round) ctx.lineCap = lineCap;
    if (dots.length === 0) return;
    const { fillStyle } = ctx;
    ctx.fillStyle = ctx.strokeStyle;
    for (let i = 0; i < dots.length; i += 2) {
      raw.beginPath();
      raw.arc(dots[i]!, dots[i + 1]!, lineWidth / 2, 0, Math.PI * 2);
      raw.fill();
    }
    ctx.fillStyle = fillStyle;
  };
}
