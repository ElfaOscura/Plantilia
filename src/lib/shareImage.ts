import { CalendarDays, Flower2, Globe, Home, LocateFixed, LucideIcon, MapPin, Plane, Route, Sun } from 'lucide-react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CATEGORY_ICONS } from '../components/CategoryIcon';
import { CATEGORIES, Plant } from '../types';
import * as fs from './fs';

const W = 1080;
const H = 1440;
const PAD = 64;
const LOGO = 300;
const GOLD = '#f0c75e';
const GREEN = '15, 44, 34';
const FONT = '"Baloo 2", system-ui, sans-serif';

/** Datos visibles en la imagen. Nunca incluye coordenadas. */
export function shareRows(p: Plant): [LucideIcon, string][] {
  const rows: [LucideIcon, string][] = [[CATEGORY_ICONS[p.category], CATEGORIES.find((c) => c.id === p.category)!.label]];
  const add = (icon: LucideIcon, text?: string) => text?.trim() && rows.push([icon, text.trim()]);
  if (p.category === 'mi-jardin') {
    if (p.placement) add(p.placement === 'interior' ? Home : Sun, p.placement === 'interior' ? 'Interior' : 'Exterior');
    add(Flower2, p.potZone);
  } else {
    if (p.category === 'lugar') {
      add(MapPin, p.placeName);
      add(Plane, p.trip);
      add(Globe, p.country);
      add(Route, p.route);
    }
    // Nombre de la zona, nunca las coordenadas.
    if (p.zone.trim() !== p.placeName.trim() || p.category !== 'lugar') add(LocateFixed, p.zone);
  }
  add(CalendarDays, new Date(p.createdAt).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }));
  return rows;
}

async function loadImage(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

const iconImage = (icon: LucideIcon) =>
  loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(renderToStaticMarkup(createElement(icon, { size: 44, color: '#fff' })))}`);

/** El logo de la app, tenue, en la esquina inferior derecha. */
async function drawWatermark(ctx: CanvasRenderingContext2D) {
  try {
    const svg = (await (await fetch('icon.svg')).text()).replace('width="100%" height="100%"', 'width="1024" height="1024"');
    const logo = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
    // El fondo del icono es del mismo verde que la tarjeta: solo se aprecia la hoja.
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.drawImage(logo, W - LOGO - 40, H - LOGO - 40, LOGO, LOGO);
    ctx.restore();
  } catch {
    /* sin logo, la imagen sigue siendo válida */
  }
}

/** Parte el texto en líneas; la última se acorta con puntos suspensivos. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, maxLines: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  lines.push(line);
  const out = lines.slice(0, maxLines);
  if (lines.length > maxLines) out[maxLines - 1] += '…';
  return out.map((l) => {
    if (ctx.measureText(l).width <= width) return l;
    let cut = l;
    while (cut && ctx.measureText(`${cut}…`).width > width) cut = cut.slice(0, -1);
    return `${cut}…`;
  });
}

/** Tarjeta vertical 3:4: foto arriba, degradado verde oscuro y datos de la planta. */
export async function makeShareImage(p: Plant, photo?: string): Promise<Blob> {
  await Promise.all([500, 700].map((w) => document.fonts.load(`${w} 40px "Baloo 2"`, 'Ñáé')));
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = `rgb(${GREEN})`;
  ctx.fillRect(0, 0, W, H);

  if (photo) {
    const bytes = await fs.readBytes(photo);
    const bmp = await createImageBitmap(new Blob([bytes as BlobPart]));
    const side = Math.min(bmp.width, bmp.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, W, W);
    bmp.close();
  }

  ctx.textBaseline = 'top';
  const width = W - PAD * 2;
  const scientific = p.scientificName.trim();
  const common = p.commonName.trim() || (scientific ? '' : 'Planta sin nombre');

  // Primero el nombre científico; si no lo hay, el común ocupa su lugar en mayor tamaño.
  const titles = (
    scientific
      ? [
          { text: scientific, font: `italic 700 70px ${FONT}`, height: 82, max: 2 },
          { text: common, font: `500 50px ${FONT}`, height: 62, max: 2 },
        ]
      : [{ text: common, font: `700 92px ${FONT}`, height: 104, max: 2 }]
  )
    .filter((t) => t.text)
    .map((t) => {
      ctx.font = t.font;
      return { ...t, lines: wrap(ctx, t.text, width, t.max) };
    });

  // Las filas dejan libre la zona del logo.
  ctx.font = `500 40px ${FONT}`;
  const rows = shareRows(p).map(([icon, text]) => ({ icon, lines: wrap(ctx, text, W - PAD - 66 - LOGO - 60, 2) }));
  const block =
    titles.reduce((n, t) => n + t.lines.length * t.height, 0) + 28 + rows.reduce((n, r) => n + r.lines.length * 50 + 8, 0);
  const top = H - 52 - block;

  // El degradado sube desde abajo y siempre cubre el texto con suficiente contraste.
  // Debe ser opaco antes de que termine la foto (y = W), aunque haya pocos datos: así no se ve el corte.
  const fade = Math.min(top, W - 140);
  const start = fade - 260;
  const g = ctx.createLinearGradient(0, H, 0, start);
  const at = (y: number) => (H - y) / (H - start);
  g.addColorStop(0, `rgba(${GREEN}, 1)`);
  g.addColorStop(at(Math.min(W, fade + 120)), `rgba(${GREEN}, 1)`);
  g.addColorStop(at(fade), `rgba(${GREEN}, 0.78)`);
  g.addColorStop(1, `rgba(${GREEN}, 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, start, W, H - start);

  await drawWatermark(ctx);

  let y = top;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = GOLD;
  ctx.textAlign = 'center';
  for (const t of titles) {
    ctx.font = t.font;
    for (const line of t.lines) {
      ctx.fillText(line, W / 2, y);
      y += t.height;
    }
  }
  y += 28;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  ctx.font = `500 40px ${FONT}`;
  for (const row of rows) {
    ctx.drawImage(await iconImage(row.icon), PAD, y - 7);
    for (const line of row.lines) {
      ctx.fillText(line, PAD + 66, y);
      y += 50;
    }
    y += 8;
  }

  const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.92));
  if (!out) throw new Error('No se pudo crear la imagen');
  return out;
}
