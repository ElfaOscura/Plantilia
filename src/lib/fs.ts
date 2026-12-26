import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { base64ToBytes, bytesToBase64 } from './bytes';

export const ROOT = 'Plantilia';
/** iOS: Documents (visible en Archivos). Android: almacenamiento persistente privado de la app. */
export const BASE_DIR = Capacitor.getPlatform() === 'ios' ? Directory.Documents : Directory.Data;

const full = (rel: string) => (rel ? `${ROOT}/${rel}` : ROOT);
const at = (rel: string) => ({ path: full(rel), directory: BASE_DIR });

export async function mkdir(rel: string) {
  if (await exists(rel)) return;
  await Filesystem.mkdir({ ...at(rel), recursive: true });
}

export async function exists(rel: string): Promise<boolean> {
  try {
    await Filesystem.stat(at(rel));
    return true;
  } catch {
    return false;
  }
}

export async function readText(rel: string): Promise<string> {
  const r = await Filesystem.readFile({ ...at(rel), encoding: Encoding.UTF8 });
  return r.data as string;
}

export async function writeText(rel: string, data: string) {
  await Filesystem.writeFile({ ...at(rel), data, encoding: Encoding.UTF8, recursive: true });
}

export async function readBytes(rel: string): Promise<Uint8Array> {
  const r = await Filesystem.readFile(at(rel));
  if (typeof r.data !== 'string') return new Uint8Array(await r.data.arrayBuffer());
  return base64ToBytes(r.data);
}

export async function writeBytes(rel: string, data: Uint8Array) {
  await Filesystem.writeFile({ ...at(rel), data: bytesToBase64(data), recursive: true });
}

/** Los trozos intermedios deben medir un múltiplo de 3 bytes. */
export async function appendBytes(rel: string, data: Uint8Array) {
  await Filesystem.appendFile({ ...at(rel), data: bytesToBase64(data) });
}

export async function remove(rel: string) {
  try {
    await Filesystem.deleteFile(at(rel));
  } catch {
    /* ya no existe */
  }
}

export async function removeDir(rel: string) {
  try {
    await Filesystem.rmdir({ ...at(rel), recursive: true });
  } catch {
    /* ya no existe */
  }
}

export interface Entry {
  rel: string;
  size: number;
}

export async function walk(rel = ''): Promise<Entry[]> {
  let files;
  try {
    files = (await Filesystem.readdir(at(rel))).files;
  } catch {
    return [];
  }
  const out: Entry[] = [];
  for (const f of files) {
    const child = rel ? `${rel}/${f.name}` : f.name;
    if (f.type === 'directory') out.push(...(await walk(child)));
    else out.push({ rel: child, size: f.size });
  }
  return out;
}

export async function getUri(rel = ''): Promise<string> {
  return (await Filesystem.getUri(at(rel))).uri;
}

/** URL que se puede usar en <img src>. */
export async function displayUrl(rel: string): Promise<string> {
  if (Capacitor.isNativePlatform()) return Capacitor.convertFileSrc(await getUri(rel));
  const bytes = await readBytes(rel);
  return URL.createObjectURL(new Blob([bytes as BlobPart], { type: rel.endsWith('.webp') ? 'image/webp' : 'image/jpeg' }));
}

/** Versión JPEG para otras apps: algunas tratan el WebP como sticker o no lo admiten. */
export async function jpegBytes(rel: string): Promise<Uint8Array> {
  const bmp = await createImageBitmap(new Blob([(await readBytes(rel)) as BlobPart]));
  const canvas = document.createElement('canvas');
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  canvas.getContext('2d')!.drawImage(bmp, 0, 0);
  bmp.close();
  const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.9));
  if (!out) throw new Error('No se pudo preparar la imagen');
  return new Uint8Array(await out.arrayBuffer());
}

export async function jpegToCache(rel: string, name: string): Promise<string> {
  const data = bytesToBase64(await jpegBytes(rel));
  return (await Filesystem.writeFile({ path: name, directory: Directory.Cache, data })).uri;
}

/** Copia a la caché para compartir con otras apps (FileProvider). */
export async function copyToCache(rel: string, name: string): Promise<string> {
  try {
    await Filesystem.deleteFile({ path: name, directory: Directory.Cache });
  } catch {
    /* primera vez */
  }
  await Filesystem.copy({ from: full(rel), directory: BASE_DIR, to: name, toDirectory: Directory.Cache });
  return (await Filesystem.getUri({ path: name, directory: Directory.Cache })).uri;
}
