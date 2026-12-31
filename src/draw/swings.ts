import { BAG, type Swing, SWING_RADIUS, swingPose } from '../world/machines.ts';
import { CEILING } from '../world/space.ts';
import { shadeIn } from './furniture/kit.ts';
import { CORD_IN_DARK, type Palette } from './palettes.ts';
import { box, circle, type Ctx, drawGlow, line } from './shapes.ts';

/** Swinging lamps and punchbags. */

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
