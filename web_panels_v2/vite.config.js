import { fileURLToPath } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';
import { yalitilmisProxy } from './arac/cerez.mjs';
import { tasarimKurali } from './arac/kurallar.mjs';

const BACKEND = process.env.EISA_BACKEND || 'http://localhost:8000';

export default defineConfig({
  plugins: [tasarimKurali(), vue()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // Eski panel 5174'tedir. strictPort: port doluysa sessizce başka porta geçmez.
  server: { port: 5175, strictPort: true, proxy: { '/api': yalitilmisProxy(BACKEND) } },
  preview: { port: 4275, strictPort: true, proxy: { '/api': yalitilmisProxy(BACKEND) } },
  build: { target: 'es2022', minify: 'terser', terserOptions: { compress: { drop_console: ['log', 'debug', 'info'], drop_debugger: true } } },
  test: { include: ['test/*.test.js'], environment: 'happy-dom', globals: true },
});
