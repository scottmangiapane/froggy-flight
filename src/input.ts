const KEYS = new Set(['Space', 'ArrowUp', 'KeyW', 'Enter']);
const PAUSE_KEYS = new Set(['Escape', 'KeyP', 'MediaPlayPause']);

/** Touches this near the edge of the page may be the start of a swipe that's meant for the phone, e.g. to go back. */
const EDGE = 48;
/** Further than a finger wobbles in a tap. */
const SLID = 14;
const atEdge = (e: PointerEvent): boolean =>
  e.pointerType === 'touch' && Math.min(e.clientX, e.clientY, window.innerWidth - e.clientX, window.innerHeight - e.clientY) < EDGE;

/** TV remotes don't all fill in which physical key it was, only what it means. */
const codeOf = (e: KeyboardEvent): string => e.code || e.key;

/** The game's single control: held or not, by touch, mouse, pen or keyboard. */
export class Input {
  private pointers = new Set<number>();
  private keys = new Set<string>();
  private pressed = false;
  /** Touches at the edge that will only count if they turn out to be taps, and where they began. */
  private maybes = new Map<number, [x: number, y: number]>();
  /** Whether nothing needs an instant response, so a touch at the edge can wait to see if it's a swipe. */
  canWait: () => boolean = () => false;
  /** Offered each touch or click first, as a place on the page; returns whether it took it, e.g. for a button. */
  onTap: (x: number, y: number) => boolean = () => false;
  onPauseKey: () => void = () => {};
  onSoundKey: () => void = () => {};
  onMusicKey: () => void = () => {};
  /** Left (-1) or right (1), to choose a button without a pointer. Returns whether it did anything. */
  onSideKey: (side: -1 | 1) => boolean = () => false;
  /** Down, to go back to no button being chosen. */
  onDownKey: () => void = () => {};
  /** Offered each press of Enter or space first; returns whether it took it, e.g. for a chosen button. */
  onPressKey: () => boolean = () => false;

  constructor(canvas: HTMLCanvasElement) {
    canvas.addEventListener('pointerdown', (e) => {
      if (atEdge(e) && this.canWait()) {
        canvas.setPointerCapture(e.pointerId);
        this.maybes.set(e.pointerId, [e.clientX, e.clientY]);
        return;
      }
      if (this.onTap(e.clientX, e.clientY)) return;
      canvas.setPointerCapture(e.pointerId);
      this.pointers.add(e.pointerId);
      this.pressed = true;
    });
    canvas.addEventListener('pointerup', (e) => {
      this.pointers.delete(e.pointerId);
      const from = this.maybes.get(e.pointerId);
      this.maybes.delete(e.pointerId);
      if (!from || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > SLID) return;
      if (!this.onTap(...from)) this.pressed = true;
    });
    // The phone took the touch over for a gesture of its own.
    canvas.addEventListener('pointercancel', (e) => {
      this.pointers.delete(e.pointerId);
      this.maybes.delete(e.pointerId);
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    // Stops iPhones from treating a long hold as the start of a text selection.
    canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

    window.addEventListener('keydown', (e) => {
      const code = codeOf(e);
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (!e.repeat) {
        if (PAUSE_KEYS.has(code)) this.onPauseKey();
        if (code === 'KeyM') this.onSoundKey();
        if (code === 'KeyN') this.onMusicKey();
        if (code === 'ArrowDown') this.onDownKey();
        if (code === 'ArrowLeft' && this.onSideKey(-1)) e.preventDefault();
        if (code === 'ArrowRight' && this.onSideKey(1)) e.preventDefault();
      }
      if (!KEYS.has(code)) return;
      e.preventDefault();
      if (e.repeat || ((code === 'Enter' || code === 'Space') && this.onPressKey())) return;
      this.keys.add(code);
      this.pressed = true;
    });
    window.addEventListener('keyup', (e) => this.keys.delete(codeOf(e)));
    // Key-up events are lost while another window has focus.
    window.addEventListener('blur', () => this.release());
  }

  get down(): boolean {
    return this.pointers.size > 0 || this.keys.size > 0;
  }

  /** True once per press, even if the press was shorter than a frame. */
  consumePress(): boolean {
    const pressed = this.pressed;
    this.pressed = false;
    return pressed;
  }

  /** Forgets anything currently held. */
  release(): void {
    this.pointers.clear();
    this.maybes.clear();
    this.keys.clear();
    this.pressed = false;
  }
}
