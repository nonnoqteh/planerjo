import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => ({
  server: {
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      disable: mode === 'android',
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'push-sw.js'],
      workbox: {
        importScripts: ['/push-sw.js'],
        navigateFallbackDenylist: [/^\/api\//],
      },
      manifest: {
        name: 'پلنرجو | planerjo — برنامه‌ریز هوشمند دانشجویی',
        short_name: 'پلنرجو',
        description: 'اپلیکیشن برنامه‌ریزی درسی، تایم‌تیبل هفتگی و مدیریت کارها ویژه دانشجویان',
        theme_color: '#0B0B0B',
        background_color: '#0B0B0B',
        display: 'standalone',
        orientation: 'portrait',
        dir: 'rtl',
        lang: 'fa',
        start_url: '/',
        icons: [
          {
            src: 'icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ]
      }
    })
  ]
}));
