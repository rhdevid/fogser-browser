import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'id.biz.aurvezly.fogser',
  appName: 'Fogser',
  webDir: '../dist',
  backgroundColor: '#0d0e10',
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
    errorPath: 'offline.html',
  },
  android: {
    backgroundColor: '#0d0e10',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  ios: {
    backgroundColor: '#0d0e10',
    contentInset: 'automatic',
    allowsLinkPreview: true,
  },
};

export default config;
