import { CalendarDays, Flower2, Globe, Home, LucideIcon, MapPin, Plane, Route, Sun } from 'lucide-react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CATEGORY_ICONS } from '../components/CategoryIcon';
import { CATEGORIES, Plant } from '../types';
import * as fs from './fs';

const W = 1080;
const H = 1440;
const PAD = 64;
const GOLD = '#f0c75e';
const GREEN = '15, 44, 34';
const FONT = '"Baloo 2", system-ui, sans-serif';

/** Datos visibles en la imagen. "Mi jardín" nunca incluye coordenadas. */
export function shareRows(p: Plant): [LucideIcon, string][] {
  const rows: [LucideIcon, string][] = [[CATEGORY_ICONS[p.category], CATEGORIES.find((c) => c.id === p.category)!.label]];
  const add = (icon: LucideIcon, text?: string) => text?.trim() && rows.push([icon, text.trim()]);
  if (p.category === 'mi-jardin') {
    if (p.placement) add(p.placement === 'interior' ? Home : Sun, p.placement === 'interior' ? 'Interior' : 'Exterior');
    add(Flower2, p.potZone);
  } else {
    if (p.category === 'lugar') {
      add(Plane, p.trip);
      add(Globe, p.country);
      add(Route, p.route);
    }
    if (p.location) add(MapPin, `${p.location.lat.toFixed(5)}, ${p.location.lng.toFixed(5)}`);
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
  ctx.font = `700 76px ${FONT}`;
  const common = wrap(ctx, p.commonName.trim() || 'Planta sin nombre', width, 2);
  ctx.font = `italic 500 46px ${FONT}`;
  const scientific = p.scientificName.trim() ? wrap(ctx, p.scientificName.trim(), width, 1) : [];
  const rows = shareRows(p);
  const block = common.length * 86 + scientific.length * 60 + 22 + rows.length * 58;
  const top = H - 52 - block;

  // El degradado sube desde abajo y siempre cubre el texto con suficiente contraste.
  const start = Math.max(0, top - 260);
  const g = ctx.createLinearGradient(0, H, 0, start);
  const at = (y: number) => (H - y) / (H - start);
  g.addColorStop(0, `rgba(${GREEN}, 1)`);
  g.addColorStop(at(Math.max(W, top + 120)), `rgba(${GREEN}, 1)`);
  g.addColorStop(at(top), `rgba(${GREEN}, 0.78)`);
  g.addColorStop(1, `rgba(${GREEN}, 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, start, W, H - start);

  let y = top;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = GOLD;
  ctx.font = `700 76px ${FONT}`;
  for (const line of common) {
    ctx.fillText(line, PAD, y);
    y += 86;
  }
  ctx.font = `italic 500 46px ${FONT}`;
  for (const line of scientific) {
    ctx.fillText(line, PAD, y);
    y += 60;
  }
  y += 22;
  ctx.fillStyle = '#fff';
  ctx.font = `500 40px ${FONT}`;
  for (const [icon, text] of rows) {
    ctx.drawImage(await iconImage(icon), PAD, y - 7);
    ctx.fillText(wrap(ctx, text, width - 66, 1)[0], PAD + 66, y);
    y += 58;
  }

  const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.92));
  if (!out) throw new Error('No se pudo crear la imagen');
  return out;
}
