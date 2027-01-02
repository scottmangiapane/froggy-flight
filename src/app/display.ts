import { onTv, useSimpleStrokes } from '../draw/strokes.ts';

/** The canvas: its size, sharpness and safe areas, and whether a phone needs turning. */

interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Bigger touch screens have room for the game upright. */
const PHONE_WIDTH = 600;

/** A screen's shape changing by more than this is a phone being folded or opened, or sharing its screen. Browsers' bars coming and going change it less. */
const RESHAPED = 1.3;

/** Keeps the canvas sharp and full-size. All game coordinates are CSS pixels. */
export class Display {
  readonly ctx: CanvasRenderingContext2D;
  width = 0;
  height = 0;
  /** Space covered by notches, rounded corners and system bars. */
  safe: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  /** Whether it's a phone held upright, which has to be turned before there's room to play. */
  upright = false;
  /** Whether it's been cleared since this was last set to false. */
  cleared = true;
  /** Called when that changes, or the screen's suddenly a very different shape. */
  onTurn: () => void = () => {};

  constructor(readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not supported');
    this.ctx = ctx;
    if (onTv()) useSimpleStrokes(ctx);
    this.resize();
    window.addEventListener('resize', () => this.resize());
    // When an iPhone's turned, that can come before the page has its new shape.
    new ResizeObserver(() => this.resize()).observe(canvas);
    // Phones can report their notch after the page has loaded, without a resize.
    const probe = document.createElement('div');
    probe.className = 'safe-area-probe';
    document.body.append(probe);
    new ResizeObserver(() => this.readInsets()).observe(probe);
  }

  private resize(): void {
    const dpr = window.devicePixelRatio || 1;
    const { clientWidth: w, clientHeight: h } = this.canvas;
    const [across, down] = [Math.round(w * dpr), Math.round(h * dpr)];
    // Setting a canvas's size clears it, even if it's the same.
    if (this.canvas.width !== across) this.canvas.width = across;
    if (this.canvas.height !== down) this.canvas.height = down;
    this.cleared = true;
    const upright = h > w && w < PHONE_WIDTH && window.matchMedia('(pointer: coarse)').matches;
    const stretch = this.height > 0 && h > 0 ? (w / h) / (this.width / this.height) : 1;
    const changed = upright !== this.upright || Math.max(stretch, 1 / stretch) > RESHAPED;
    this.upright = upright;
    [this.width, this.height] = [w, h];
    // Setting the canvas size resets the transform, so reapply it here.
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.readInsets();
    if (changed) this.onTurn();
  }

  private readInsets(): void {
    const style = getComputedStyle(document.documentElement);
    const inset = (side: string) => parseFloat(style.getPropertyValue(`--safe-${side}`)) || 0;
    this.safe = { top: inset('top'), right: inset('right'), bottom: inset('bottom'), left: inset('left') };
    this.cleared = true;
  }
}
