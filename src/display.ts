export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Keeps the canvas sharp and full-size. All game coordinates are CSS pixels. */
export class Display {
  readonly ctx: CanvasRenderingContext2D;
  width = 0;
  height = 0;
  /** Space covered by notches, rounded corners and system bars. */
  safe: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

  constructor(readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not supported');
    this.ctx = ctx;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    // Phones can report their notch after the page has loaded, without a resize.
    const probe = document.createElement('div');
    probe.className = 'safe-area-probe';
    document.body.append(probe);
    new ResizeObserver(() => this.readInsets()).observe(probe);
  }

  private resize(): void {
    const dpr = window.devicePixelRatio || 1;
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    // Setting the canvas size resets the transform, so reapply it here.
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.readInsets();
  }

  private readInsets(): void {
    const style = getComputedStyle(document.documentElement);
    const inset = (side: string) => parseFloat(style.getPropertyValue(`--safe-${side}`)) || 0;
    this.safe = {
      top: inset('top'),
      right: inset('right'),
      bottom: inset('bottom'),
      left: inset('left'),
    };
  }
}
