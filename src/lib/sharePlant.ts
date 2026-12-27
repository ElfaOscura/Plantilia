import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Plant } from '../types';
import { bytesToBase64 } from './bytes';
import { platform } from './native';

/** Texto que acompaña a la imagen. "Mi jardín" se comparte solo como imagen. */
export function shareText(p: Plant): string {
  if (p.category === 'mi-jardin') return '';
  const name = p.commonName.trim() || p.scientificName.trim() || 'Planta sin nombre';
  return p.location ? `${name}\nUbicación: https://www.google.com/maps?q=${p.location.lat.toFixed(6)},${p.location.lng.toFixed(6)}` : name;
}

export function downloadImage(image: Blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(image);
  a.download = 'plantilia.jpg';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

/** Devuelve un aviso para mostrar, o '' si no hace falta. */
export async function sharePlant(p: Plant, image: Blob): Promise<string> {
  const text = shareText(p);
  // Sin texto tampoco se envía título: algunas apps lo ponen como pie de la imagen.
  const caption = text ? { title: p.commonName.trim() || 'Planta', text } : {};
  try {
    if (platform !== 'web') {
      const data = bytesToBase64(new Uint8Array(await image.arrayBuffer()));
      const { uri } = await Filesystem.writeFile({ path: 'plantilia.jpg', directory: Directory.Cache, data });
      await Share.share({ ...caption, files: [uri] });
      return '';
    }
    const files = [new File([image], 'plantilia.jpg', { type: 'image/jpeg' })];
    if (navigator.canShare?.({ files })) {
      await navigator.share({ ...caption, files });
      return '';
    }
    downloadImage(image);
    return 'Este navegador no permite compartir: se descargó la imagen.';
  } catch (e: any) {
    if (e?.name === 'AbortError' || /cancel/i.test(e?.message ?? '')) return '';
    return 'No se pudo compartir la ficha.';
  }
}
