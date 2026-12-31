import { onTv, useSimpleStrokes } from './strokes.ts';

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Bigger touch screens have room for the game upright. */
export const PHONE_WIDTH = 600;

/**
 * Keeps the canvas sharp and full-size. All game coordinates are CSS pixels.
 *
 * On a phone held upright, everything is drawn a quarter turn clockwise. Turning
 * the phone puts it right, even if its rotation is locked. If it isn't, the
 * browser turns too, and the game goes back to being drawn the usual way.
 */
export class Display {
  readonly ctx: CanvasRenderingContext2D;
  width = 0;
  height = 0;
  /** Space covered by notches, rounded corners and system bars. */
  safe: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  /** Whether it's being drawn sideways. */
  turned = false;
  /** Called when that changes, because the phone was turned. */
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
    const turned = h > w && w < PHONE_WIDTH && window.matchMedia('(pointer: coarse)').matches;
    const changed = turned !== this.turned;
    this.turned = turned;
    [this.width, this.height] = turned ? [h, w] : [w, h];
    // Setting the canvas size resets the transform, so reapply it here.
    if (turned) this.ctx.setTransform(0, dpr, -dpr, 0, w * dpr, 0);
    else this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.readInsets();
    if (changed) this.onTurn();
  }

  /** Where a touch or click on the page is in the game. */
  locate(pageX: number, pageY: number): [x: number, y: number] {
    return this.turned ? [pageY, this.height - pageX] : [pageX, pageY];
  }

  private readInsets(): void {
    const style = getComputedStyle(document.documentElement);
    const inset = (side: string) => parseFloat(style.getPropertyValue(`--safe-${side}`)) || 0;
    const [top, right, bottom, left] = [inset('top'), inset('right'), inset('bottom'), inset('left')];
    this.safe = this.turned ? { top: right, right: bottom, bottom: left, left: top } : { top, right, bottom, left };
  }
}
