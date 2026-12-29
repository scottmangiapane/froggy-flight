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
  tracePath(ctx, points);
  ctx.stroke();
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
