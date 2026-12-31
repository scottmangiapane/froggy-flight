/** Frame timing. */

/** Longest step in seconds, so a stall doesn't make objects jump. */
const MAX_STEP = 0.05;

export class Loop {
  private frame: number | null = null;
  private last: number | null = null;

  constructor(private readonly tick: (dt: number) => void) {}

  start(): void {
    if (this.frame !== null) return;
    this.last = null;
    this.frame = requestAnimationFrame(this.run);
  }

  stop(): void {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
  }

  private run = (now: number): void => {
    this.frame = requestAnimationFrame(this.run);
    const dt = this.last === null ? 0 : Math.min((now - this.last) / 1000, MAX_STEP);
    this.last = now;
    this.tick(dt);
  };
}
