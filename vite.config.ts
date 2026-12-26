import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  base: './',
  // El codificador WebP carga su .wasm con una ruta relativa al propio módulo.
  optimizeDeps: { exclude: ['@jsquash/webp'] },
  worker: { format: 'es' },
});
