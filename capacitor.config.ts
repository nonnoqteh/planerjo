import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ir.nonnoqteh.planerjo',
  appName: 'پلنرجو | Planerjo',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_planerjo',
      iconColor: '#1A1A1A',
    },
  },
};

export default config;
