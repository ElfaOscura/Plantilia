import { Share } from '@capacitor/share';
import { Plant } from '../types';
import * as fs from './fs';
import { platform } from './native';

/** El GPS solo se comparte en "Ciudad" y "Lugar"; las plantas de casa nunca lo incluyen. */
export function shareText(p: Plant): string {
  const lines: (string | false | undefined)[] = [p.commonName.trim() || 'Planta sin nombre'];
  if (p.category === 'mi-jardin') {
    lines.push(
      p.placement && `Ubicación en casa: ${p.placement === 'interior' ? 'Interior' : 'Exterior'}`,
      p.potZone.trim() && `Maceta o zona: ${p.potZone.trim()}`,
    );
  } else {
    if (p.category === 'lugar') {
      const place = [p.trip, p.country].map((s) => s.trim()).filter(Boolean).join(', ');
      lines.push(place && `Lugar: ${place}`);
    }
    lines.push(p.location && `Ubicación: https://www.google.com/maps?q=${p.location.lat.toFixed(6)},${p.location.lng.toFixed(6)}`);
  }
  return lines.filter(Boolean).join('\n');
}

/** Devuelve un aviso para mostrar, o '' si no hace falta. */
export async function sharePlant(p: Plant, photo?: string): Promise<string> {
  const title = p.commonName.trim() || 'Planta';
  const text = shareText(p);
  try {
    if (platform !== 'web') {
      const files = photo ? [await fs.jpegToCache(photo, 'planta.jpg')] : undefined;
      await Share.share({ title, text, files });
      return '';
    }
    const files = photo ? [new File([(await fs.jpegBytes(photo)) as BlobPart], 'planta.jpg', { type: 'image/jpeg' })] : [];
    if (files.length && navigator.canShare?.({ files })) await navigator.share({ title, text, files });
    else if (navigator.share) await navigator.share({ title, text });
    else {
      await navigator.clipboard.writeText(text);
      return 'Este navegador no permite compartir: se copió el texto al portapapeles.';
    }
    return '';
  } catch (e: any) {
    if (e?.name === 'AbortError' || /cancel/i.test(e?.message ?? '')) return '';
    return 'No se pudo compartir la ficha.';
  }
}
