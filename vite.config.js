import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueJsx(),
    vueDevTools(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('vue-router') || id.includes('pinia') || id.includes('vue-i18n') || id.includes('@vue/') || id.includes('/vue/')) {
            return 'vendor-vue';
          }
          if (id.includes('lucide-vue-next')) {
            return 'vendor-icons';
          }
          if (id.includes('chart.js') || id.includes('apexcharts') || id.includes('vue-chartjs')) {
            return 'vendor-charts';
          }
          if (id.includes('axios') || id.includes('lodash') || id.includes('dayjs')) {
            return 'vendor-utils';
          }
          return 'vendor-misc';
        },
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    watch: {
      usePolling: true,
    },
    proxy: {
      '/api/vt': {
        target: 'https://www.virustotal.com/api/v3',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/vt/, '')
      },
      '/api/shodan': {
        target: 'https://api.shodan.io',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/shodan/, '')
      },
      '/api/abuse': {
        target: 'https://api.abuseipdb.com/api/v2',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/abuse/, '')
      }
    }
  }
})
