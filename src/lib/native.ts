import { Capacitor, registerPlugin } from '@capacitor/core';
import { Share } from '@capacitor/share';
import * as fs from './fs';

interface PlantiliaNative {
  pickFolder(): Promise<{ name: string }>;
  getFolder(): Promise<{ name: string }>;
  syncFolder(): Promise<{ copied: number; unchanged: number }>;
  openSettings(o: { target: 'location' | 'app' }): Promise<void>;
  openLens(o: { fileName: string }): Promise<{ target: 'lens' | 'chooser' }>;
  /** packageName vacío = menú Compartir del sistema */
  shareZip(o: { fileName: string; packageName: string }): Promise<void>;
}

export const Native = registerPlugin<PlantiliaNative>('PlantiliaNative');
export const platform = Capacitor.getPlatform();

/** Abre la foto en Google Lens (Android) o en el menú Compartir (iOS). */
export async function openInLens(rel: string): Promise<void> {
  if (platform === 'android') {
    await fs.jpegToCache(rel, 'lens.jpg');
    await Native.openLens({ fileName: 'lens.jpg' });
  } else if (platform === 'ios') {
    const uri = await fs.jpegToCache(rel, 'planta.jpg');
    await Share.share({ files: [uri] });
  } else {
    const bytes = await fs.jpegBytes(rel);
    const file = new File([bytes as BlobPart], 'planta.jpg', { type: 'image/jpeg' });
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
    else window.open('https://lens.google.com/', '_blank');
  }
}

export async function shareStoredFile(rel: string, name: string): Promise<void> {
  if (platform === 'web') {
    const bytes = await fs.readBytes(rel);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/zip' }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  } else {
    const uri = await fs.copyToCache(rel, name);
    await Share.share({ title: name, files: [uri] });
  }
}
