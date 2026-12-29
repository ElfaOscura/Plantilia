// Descargas y testimonios. Si no hay datos, la sección no se muestra.
import { REPO, SHEET_CSV } from './config.js';

const section = document.getElementById('opiniones');

async function downloads() {
  if (REPO.startsWith('TU_')) return;
  let total = 0;
  for (let page = 1; page <= 5; page++) {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=100&page=${page}`);
    if (!res.ok) return; // repositorio privado o límite de la API
    const list = await res.json();
    for (const rel of list)
      for (const a of rel.assets) if (a.name.endsWith('.apk')) total += a.download_count;
    if (list.length < 100) break;
  }
  if (!total) return;
  document.getElementById('total').textContent = total.toLocaleString('es');
  document.getElementById('totallabel').textContent = total === 1 ? 'descarga' : 'descargas';
  document.getElementById('descargas').hidden = false;
  section.hidden = false;
}

/** CSV con comillas, comas y saltos de línea dentro de las celdas. */
export function parseCSV(text) {
  const rows = [[]];
  let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1).push(cell); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  rows.at(-1).push(cell);
  return rows.filter((r) => r.some((x) => x.trim()));
}

const plain = (s = '') => s.normalize('NFD').replace(/\p{M}/gu, '').trim().toUpperCase();

async function testimonials() {
  const res = await fetch(SHEET_CSV);
  if (!res.ok || !res.headers.get('content-type')?.includes('csv')) return;
  const [head = [], ...rows] = parseCSV(await res.text());
  // Busca cada columna por su encabezado; si no, usa el orden acordado.
  const col = (word, fallback) => {
    const i = head.findIndex((h) => plain(h).includes(word));
    return i < 0 ? fallback : i;
  };
  const at = {
    name: col('NOMBRE', 1), stars: col('CALIFIC', 2), text: col('COMENT', 3),
    consent: col('PERMI', 4), ok: col('APROB', 5),
  };
  const box = document.getElementById('testimonios');
  for (const r of rows) {
    const text = r[at.text]?.trim();
    // Solo lo aprobado por ti Y autorizado por su autor
    if (!text || plain(r[at.ok]) !== 'SI' || !plain(r[at.consent]).startsWith('SI')) continue;
    const stars = Math.min(5, Math.max(1, Math.round(Number(r[at.stars])) || 5));
    // textContent: lo escrito en la hoja nunca se interpreta como HTML
    const el = (tag, cls, value) => Object.assign(document.createElement(tag), { className: cls, textContent: value });
    const s = el('div', 'text-gold tracking-widest', '★'.repeat(stars));
    s.setAttribute('aria-label', `${stars} de 5`);
    const card = el('figure', 'glass rounded-3xl p-6', '');
    card.append(s, el('blockquote', 'mt-3 break-words', `“${text}”`), el('figcaption', 'mt-4 font-semibold text-mist', r[at.name]?.trim() || 'Anónimo'));
    box.append(card);
  }
  if (box.children.length) section.hidden = false;
}

downloads().catch((e) => console.warn('Descargas:', e));
testimonials().catch((e) => console.warn('Testimonios:', e));
