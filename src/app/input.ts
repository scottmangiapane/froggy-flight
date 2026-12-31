/** The one control, from any finger, mouse, key, remote or controller, and the buttons. */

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

/** What a game controller's buttons do, as the keys that do the same. B is left out, as some devices take it to mean back. */
const PAD: Readonly<Record<number, string>> = {
  0: 'Enter', 2: 'Space', 3: 'Space', 4: 'Space', 5: 'Space', 6: 'Space', 7: 'Space', 9: 'Escape',
  12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight',
};

/** How far a stick has to be pushed to count. */
const PUSHED = 0.5;

/** The keys that everything held on any controller stands for. */
function padKeys(): Set<string> {
  const held = new Set<string>();
  for (const pad of navigator.getGamepads?.() ?? []) {
    if (!pad) continue;
    pad.buttons.forEach((button, i) => {
      if (button.pressed && PAD[i]) held.add(PAD[i]);
    });
    const [x = 0, y = 0] = pad.axes;
    if (Math.abs(x) > PUSHED && Math.abs(x) > Math.abs(y)) held.add(x < 0 ? 'ArrowLeft' : 'ArrowRight');
    else if (Math.abs(y) > PUSHED) held.add(y < 0 ? 'ArrowUp' : 'ArrowDown');
  }
  return held;
}

/** How far a mouse has to go, in pixels and without its button held, before it's more than a nudge. */
const NUDGE = 30;

/** How long its pointer then shows for in a flight, long enough to reach the pause button. In milliseconds. */
const POINTER_SHOWS = 1500;

/** The game's single control: held or not, by touch, mouse, pen, keyboard or game controller. */
export class Input {
  private pointers = new Set<number>();
  private keys = new Set<string>();
  /** What was held on a controller last time we looked. */
  private pad = new Set<string>();
  private pressed = false;
  /** Touches at the edge that will only count if they turn out to be taps, and where they began. */
  private maybes = new Map<number, [x: number, y: number]>();
  /** How far the mouse has gone lately, when it last moved, and when that was last more than a nudge. */
  private mouse = { gone: 0, at: -Infinity, meantAt: -Infinity };
  /** Whether nothing needs an instant response, so a touch at the edge can wait to see if it's a swipe. */
  canWait: () => boolean = () => false;
  /** Offered each touch or click first, as a place on the page; returns whether it took it, e.g. for a button. */
  onTap: (x: number, y: number) => boolean = () => false;
  onPauseKey: () => void = () => {};
  onSoundKey: () => void = () => {};
  onMusicKey: () => void = () => {};
  onFullScreenKey: () => void = () => {};
  /** Left (-1) or right (1), to choose a button without a pointer. Returns whether it did anything. */
  onSideKey: (side: -1 | 1) => boolean = () => false;
  /** Down, to go back to no button being chosen. */
  onDownKey: () => void = () => {};
  /** Offered each press of Enter or space first; returns whether it took it, e.g. for a chosen button. */
  onPressKey: () => boolean = () => false;
  /** Anything on a controller, as pages aren't told about those like they are about keys. */
  onPad: () => void = () => {};

  constructor(private readonly canvas: HTMLCanvasElement) {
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
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || e.buttons !== 0) return;
      const now = performance.now();
      const gone = (now - this.mouse.at > 300 ? 0 : this.mouse.gone) + Math.hypot(e.movementX, e.movementY);
      this.mouse = { gone, at: now, meantAt: gone > NUDGE ? now : this.mouse.meantAt };
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    // Stops iPhones from treating a long hold as the start of a text selection.
    canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

    window.addEventListener('keydown', (e) => {
      const code = codeOf(e);
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if ((!e.repeat && this.press(code)) || KEYS.has(code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(codeOf(e)));
    // Key-up events are lost while another window has focus.
    window.addEventListener('blur', () => this.release());
  }

  /** Returns whether the key did anything that a page might also do something with. */
  private press(code: string, source = ''): boolean {
    if (PAUSE_KEYS.has(code)) this.onPauseKey();
    if (code === 'KeyM') this.onSoundKey();
    if (code === 'KeyN') this.onMusicKey();
    if (code === 'KeyF') this.onFullScreenKey();
    if (code === 'ArrowDown') this.onDownKey();
    if (code === 'ArrowLeft') return this.onSideKey(-1);
    if (code === 'ArrowRight') return this.onSideKey(1);
    if (!KEYS.has(code)) return false;
    if ((code === 'Enter' || code === 'Space') && this.onPressKey()) return true;
    this.keys.add(source + code);
    this.pressed = true;
    return true;
  }

  /** Call every frame, as controllers have to be asked. */
  poll(): void {
    const now = padKeys();
    for (const code of this.pad) if (!now.has(code)) this.keys.delete(`pad ${code}`);
    const fresh = [...now].filter((code) => !this.pad.has(code));
    this.pad = now;
    if (fresh.length > 0) this.onPad();
    for (const code of fresh) this.press(code, 'pad ');
  }

  /** Call every frame. The mouse pointer's in the way during a flight, so it only shows once the mouse is really moved. */
  showPointer(flying: boolean): void {
    const cursor = flying && performance.now() - this.mouse.meantAt > POINTER_SHOWS ? 'none' : '';
    if (this.canvas.style.cursor !== cursor) this.canvas.style.cursor = cursor;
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
