import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  const basePath = process.env.VITE_BASE_PATH || '/';
  return {
    base: basePath,
    plugins: [
      tailwindcss(),
      VitePWA({
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.ts',
        registerType: 'autoUpdate',
        includeAssets: ['assets/favicon.svg', 'assets/favicon.png', 'assets/pwa-192.png', 'assets/pwa-512.png', 'data/demo-craftsman.json'],
        manifest: {
          name: 'ARTISAN — Voice-First Indian Handicraft Marketplace',
          short_name: 'ARTISAN',
          description: 'Fair-trade Indian handicraft marketplace and voice-first artisan studio.',
          start_url: basePath,
          scope: basePath,
          display: 'standalone',
          background_color: '#FAF8F5',
          theme_color: '#B8C77B',
          icons: [
            {
              src: 'assets/pwa-192.png',
              sizes: '192x192',
              type: 'image/png',
            },
            {
              src: 'assets/pwa-512.png',
              sizes: '512x512',
              type: 'image/png',
            },
            {
              src: 'assets/favicon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'any',
            },
          ],
        },
        injectManifest: {
          globPatterns: ['**/*.{js,css,html,svg,png,webp,json,woff2}'],
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // Forward /api requests to Express server when running Vite standalone
      proxy: {
        '/api': {
          target: process.env.VITE_DEV_API_PROXY || 'http://localhost:3000',
          changeOrigin: true,
        },
      },
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
