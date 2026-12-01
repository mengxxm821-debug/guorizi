import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.guorizi.app',
  appName: '过日子',
  webDir: 'dist',
  ios: {
    contentInset: 'automatic',
    allowsLinkPreview: true,
    backgroundColor: '#F3F5F9',
  },
};

export default config;
