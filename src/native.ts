import { App } from '@capacitor/app';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Preferences } from '@capacitor/preferences';
import type { Platform } from './platform.ts';

/** The phone app, through Capacitor. */
export const native: Platform = {
  async load(key) {
    return (await Preferences.get({ key })).value;
  },
  async save(key, value) {
    await Preferences.set({ key, value });
  },
  haptic(strength = 'light') {
    void Haptics.impact({ style: strength === 'heavy' ? ImpactStyle.Heavy : ImpactStyle.Light });
  },
  onActiveChange(callback) {
    void App.addListener('appStateChange', ({ isActive }) => callback(isActive));
  },
  onBack(callback) {
    void App.addListener('backButton', () => {
      if (!callback()) void App.minimizeApp();
    });
  },
};
