/**
 * Everything that differs between the web and a native app goes through here.
 * To add Capacitor, write another implementation and choose it at the bottom.
 */
export interface Platform {
  /** Async because native storage is async. */
  load(key: string): Promise<string | null>;
  save(key: string, value: string): Promise<void>;
  haptic(): void;
  /** Reports when the app goes to the background (false) or returns (true). */
  onActiveChange(callback: (active: boolean) => void): void;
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
  haptic() {
    navigator.vibrate?.(10);
  },
  onActiveChange(callback) {
    document.addEventListener('visibilitychange', () => callback(!document.hidden));
  },
};

export const platform: Platform = web;
