const KEYS = new Set(['Space', 'ArrowUp', 'KeyW', 'Enter']);
const PAUSE_KEYS = new Set(['Escape', 'KeyP']);

/** The game's single control: held or not, by touch, mouse, pen or keyboard. */
export class Input {
  private pointers = new Set<number>();
  private keys = new Set<string>();
  private pressed = false;
  /** Offered each touch or click first, as a place on the page; returns whether it took it, e.g. for a button. */
  onTap: (x: number, y: number) => boolean = () => false;
  onPauseKey: () => void = () => {};
  onSoundKey: () => void = () => {};
  onMusicKey: () => void = () => {};

  constructor(canvas: HTMLCanvasElement) {
    canvas.addEventListener('pointerdown', (e) => {
      if (this.onTap(e.clientX, e.clientY)) return;
      canvas.setPointerCapture(e.pointerId);
      this.pointers.add(e.pointerId);
      this.pressed = true;
    });
    const release = (e: PointerEvent) => this.pointers.delete(e.pointerId);
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    // Stops iPhones from treating a long hold as the start of a text selection.
    canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

    window.addEventListener('keydown', (e) => {
      if (PAUSE_KEYS.has(e.code) && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) this.onPauseKey();
      if (e.code === 'KeyM' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) this.onSoundKey();
      if (e.code === 'KeyN' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) this.onMusicKey();
      if (!KEYS.has(e.code) || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      this.pressed = true;
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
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
    this.keys.clear();
    this.pressed = false;
  }
}
