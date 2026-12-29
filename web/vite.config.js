import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [tailwindcss()],
  // moon.ts es el mismo de la app; sus dependencias se resuelven desde web/
  resolve: { dedupe: ['astronomy-engine'] },
  server: { fs: { allow: ['..'] } },
  build: {
    rollupOptions: { input: ['index.html', 'privacidad.html', 'terminos.html'] },
  },
});
