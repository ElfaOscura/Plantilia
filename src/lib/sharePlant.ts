import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Plant } from '../types';
import { bytesToBase64 } from './bytes';
import { platform } from './native';

/** Texto que acompaña a la imagen. El GPS solo se comparte en "Ciudad" y "Lugar". */
export function shareText(p: Plant): string {
  const name = p.commonName.trim() || 'Planta sin nombre';
  if (p.category === 'mi-jardin' || !p.location) return name;
  return `${name}\nUbicación: https://www.google.com/maps?q=${p.location.lat.toFixed(6)},${p.location.lng.toFixed(6)}`;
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
  const title = p.commonName.trim() || 'Planta';
  const text = shareText(p);
  try {
    if (platform !== 'web') {
      const data = bytesToBase64(new Uint8Array(await image.arrayBuffer()));
      const { uri } = await Filesystem.writeFile({ path: 'plantilia.jpg', directory: Directory.Cache, data });
      await Share.share({ title, text, files: [uri] });
      return '';
    }
    const files = [new File([image], 'plantilia.jpg', { type: 'image/jpeg' })];
    if (navigator.canShare?.({ files })) {
      await navigator.share({ title, text, files });
      return '';
    }
    downloadImage(image);
    return 'Este navegador no permite compartir: se descargó la imagen.';
  } catch (e: any) {
    if (e?.name === 'AbortError' || /cancel/i.test(e?.message ?? '')) return '';
    return 'No se pudo compartir la ficha.';
  }
}
