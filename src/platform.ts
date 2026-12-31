import { Capacitor } from '@capacitor/core';

/** Everything that differs between the web and the phone app goes through here. */
export interface Platform {
  /** Async because native storage is async. */
  load(key: string): Promise<string | null>;
  save(key: string, value: string): Promise<void>;
  haptic(strength?: 'light' | 'heavy'): void;
  /** Reports when the app goes to the background (false) or returns (true). */
  onActiveChange(callback: (active: boolean) => void): void;
  /** Android's back gesture. The callback says whether it was used; if not, the app closes. */
  onBack(callback: () => boolean): void;
  /** Whether anything on the device is playing music. That includes the game, so only ask while it's silent. */
  musicPlaying(): Promise<boolean>;
  /** Stops the screen turning itself off, or lets it again. */
  keepAwake(on: boolean): void;
  /** Filling the whole screen, or null where that's not up to the player: the app always does, and iPhones never let pages. */
  fullScreen: { readonly on: boolean; toggle(): void } | null;
}

/** Pages can only ask while a press counts as one, which a touch doesn't until it's let go. */
function toggleFullScreen(): void {
  const go = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    } catch {
      // Not allowed here.
    }
  };
  if (navigator.userActivation?.isActive === false) window.addEventListener('pointerup', () => void go(), { once: true });
  else void go();
}

const web: Platform = {
  async load(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null; // Storage can be blocked, e.g. by privacy settings.
    }
  },
  async save(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (error) {
      console.warn('Could not save', error);
    }
  },
  haptic(strength = 'light') {
    navigator.vibrate?.(strength === 'heavy' ? 30 : 10);
  },
  onActiveChange(callback) {
    document.addEventListener('visibilitychange', () => callback(!document.hidden));
  },
  onBack() {},
  // Playing is enough to keep most screens on.
  keepAwake() {},
  // Pages aren't told.
  async musicPlaying() {
    return false;
  },
  fullScreen: document.fullscreenEnabled ? { get on() { return document.fullscreenElement !== null; }, toggle: toggleFullScreen } : null,
};

export const platform: Platform = Capacitor.isNativePlatform() ? (await import('./native.ts')).native : web;
