import { App } from '@capacitor/app';
import { registerPlugin } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Preferences } from '@capacitor/preferences';
import type { Platform } from './platform.ts';

const OtherMusic = registerPlugin<{ isPlaying(): Promise<{ playing: boolean }> }>('OtherMusic');

const Awake = registerPlugin<{ keep(options: { on: boolean }): Promise<void> }>('Awake');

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
  async musicPlaying() {
    try {
      return (await OtherMusic.isPlaying()).playing;
    } catch {
      return false;
    }
  },
  keepAwake(on) {
    void Awake.keep({ on });
  },
  fullScreen: null,
};
