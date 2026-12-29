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
  // Pages aren't told.
  async musicPlaying() {
    return false;
  },
};

export const platform: Platform = Capacitor.isNativePlatform() ? (await import('./native.ts')).native : web;
