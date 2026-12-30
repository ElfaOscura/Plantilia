import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

// Header y footer compartidos: <!--header--> y <!--footer--> (con el modal de cookies) se reemplazan por src/partials/
const SECTIONS = [
  ['funciones', 'Funciones'],
  ['como-funciona', 'Cómo funciona'],
  ['luna', 'Luna'],
  ['opiniones', 'Opiniones'],
  ['preguntas', 'Preguntas'],
];

const partial = (name) => readFileSync(new URL(`./src/partials/${name}.html`, import.meta.url), 'utf8').trim();

const partials = () => ({
  name: 'partials',
  transformIndexHtml: {
    order: 'pre',
    handler(html, ctx) {
      // En las páginas legales los enlaces vuelven primero al inicio
      const base = /(privacidad|terminos)\.html$/.test(ctx.filename) ? './' : '';
      const links = SECTIONS.map(([id, text]) =>
        `<li><a class="navlink" href="${base}#${id}">${text}</a></li>`,
      ).join('\n');
      const header = partial('header').replaceAll('{{base}}', base).replaceAll('{{links}}', links);
      return html.replace('<!--header-->', () => header).replace('<!--footer-->', () => `${partial('footer')}\n${partial('cookies')}`);
    },
  },
  // Con npm run dev, recarga la página al editar un parcial
  handleHotUpdate({ file, server }) {
    if (file.includes('/src/partials/')) server.ws.send({ type: 'full-reload' });
  },
});

export default defineConfig({
  base: './',
  plugins: [partials(), tailwindcss()],
  // moon.ts es el mismo de la app; sus dependencias se resuelven desde web/
  resolve: { dedupe: ['astronomy-engine'] },
  server: { fs: { allow: ['..'] } },
  build: {
    rollupOptions: { input: ['index.html', 'privacidad.html', 'terminos.html'] },
  },
});
