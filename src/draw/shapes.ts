/** Basic shapes, which everything's drawn with. */

export type Ctx = CanvasRenderingContext2D;

export type Point = [number, number];

export function tracePath(ctx: Ctx, points: Point[]): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
}

export const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif';

export function polygon(ctx: Ctx, points: Point[]): void {
  tracePath(ctx, points);
  ctx.fill();
}

export function outline(ctx: Ctx, points: Point[]): void {
  tracePath(ctx, points);
  ctx.closePath();
  ctx.stroke();
}

export function line(ctx: Ctx, points: Point[]): void {
  if (points.length === 2 && ctx.lineCap === 'round' && typeof ctx.strokeStyle === 'string' && ctx.getLineDash().length === 0) {
    pill(ctx, points[0]!, points[1]!);
    return;
  }
  tracePath(ctx, points);
  ctx.stroke();
}

/** A straight line with round ends, drawn as a long rounded box: exactly the same shape, but phones are far quicker at it. */
function pill(ctx: Ctx, [x0, y0]: Point, [x1, y1]: Point): void {
  const w = ctx.lineWidth;
  ctx.save();
  ctx.fillStyle = ctx.strokeStyle;
  ctx.translate(x0, y0);
  ctx.rotate(Math.atan2(y1 - y0, x1 - x0));
  box(ctx, -w / 2, -w / 2, Math.hypot(x1 - x0, y1 - y0) + w, w, w / 2);
  ctx.fill();
  ctx.restore();
}

export function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function box(ctx: Ctx, x: number, y: number, w: number, h: number, r: number | number[]): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawGlow(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha *= 0.07;
  for (const size of [1, 0.72, 0.45]) circle(ctx, x, y, r * size);
  ctx.restore();
}

export function oval(ctx: Ctx, x: number, y: number, rx: number, ry: number, angle = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  ctx.fill();
}

export function curve(ctx: Ctx, from: Point, control: Point, to: Point): void {
  ctx.beginPath();
  ctx.moveTo(...from);
  ctx.quadraticCurveTo(...control, ...to);
  ctx.stroke();
}
