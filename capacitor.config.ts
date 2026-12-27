import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.scottmangiapane.froggyflight',
  appName: 'Froggy Flight',
  webDir: 'dist',
  // The same yellow as the splash screen, so loading never flashes.
  backgroundColor: '#ffe066',
  plugins: {
    SystemBars: { hidden: true, initialViewportFitValueHint: 'cover' },
  },
};

export default config;
