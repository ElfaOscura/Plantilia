import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

// Un solo menú para las tres páginas: reemplaza <!--menu--> por src/menu.html
const SECTIONS = [
  ['funciones', 'Funciones'],
  ['como-funciona', 'Cómo funciona'],
  ['luna', 'Luna'],
  ['opiniones', 'Opiniones'],
  ['preguntas', 'Preguntas'],
];

const menu = () => ({
  name: 'menu',
  transformIndexHtml: {
    order: 'pre',
    handler(html, ctx) {
      // En las páginas legales los enlaces vuelven primero al inicio
      const base = /(privacidad|terminos)\.html$/.test(ctx.filename) ? './' : '';
      const links = SECTIONS.map(([id, text]) =>
        // Opiniones se muestra solo cuando la sección tiene datos
        `<li${id === 'opiniones' ? ' data-opiniones hidden' : ''}><a class="navlink" href="${base}#${id}">${text}</a></li>`,
      ).join('\n');
      const file = readFileSync(new URL('./src/menu.html', import.meta.url), 'utf8');
      return html.replace('<!--menu-->', file.replaceAll('{{base}}', base).replaceAll('{{links}}', links));
    },
  },
});

export default defineConfig({
  base: './',
  plugins: [menu(), tailwindcss()],
  // moon.ts es el mismo de la app; sus dependencias se resuelven desde web/
  resolve: { dedupe: ['astronomy-engine'] },
  server: { fs: { allow: ['..'] } },
  build: {
    rollupOptions: { input: ['index.html', 'privacidad.html', 'terminos.html'] },
  },
});
