import { Camera, MediaTypeSelection } from '@capacitor/camera';
import { Capacitor } from '@capacitor/core';
import exifr from 'exifr';
import { Category, Photo, SLOTS, Slot } from '../types';
import * as fs from './fs';
import { currentLocation } from './geo';
import { prepareImage } from './image';
import { deletePlant, getPlant, newPlant, notify, photoPaths, updatePlant } from './store';

export type Source = 'camera' | 'gallery';
const PENDING = 'plantilia.pending';
const isCancel = (e: unknown) => /cancel|OS-PLUG-CAMR-00(06|13|20)/i.test(String((e as any)?.code ?? '') + String((e as any)?.message ?? e));

function pickWithInput(source: Source): Promise<Blob | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (source === 'camera') input.capture = 'environment';
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}

async function fromPath(path?: string): Promise<Blob | null> {
  return path ? await (await fetch(path)).blob() : null;
}

/** Devuelve null si la persona cancela. */
export async function pickPhoto(source: Source, target: { slot: Slot; id?: string; category?: Category }): Promise<Blob | null> {
  if (!Capacitor.isNativePlatform()) return pickWithInput(source);
  // Android puede cerrar la app mientras la cámara está abierta; recordamos el destino.
  localStorage.setItem(PENDING, JSON.stringify({ ...target, source }));
  try {
    if (source === 'camera') {
      const r = await Camera.takePhoto({ quality: 100, correctOrientation: true });
      return await fromPath(r.webPath);
    }
    const r = await Camera.chooseFromGallery({ mediaType: MediaTypeSelection.Photo, limit: 1 });
    return await fromPath(r.results[0]?.webPath);
  } catch (e) {
    if (isCancel(e)) return null;
    throw e;
  } finally {
    localStorage.removeItem(PENDING);
  }
}

export async function recoverPending(data: any, crop: (b: Blob) => Promise<Blob | null>): Promise<string | null> {
  const raw = localStorage.getItem(PENDING);
  localStorage.removeItem(PENDING);
  if (!raw) return null;
  const { id: saved, category, slot, source } = JSON.parse(raw);
  const media = data?.results?.[0] ?? data;
  const path = media?.webPath ?? (media?.uri && Capacitor.convertFileSrc(media.uri));
  const blob = await fromPath(path);
  if (!blob || (saved && !getPlant(saved))) return null;
  const cropped = await crop(blob);
  if (!cropped) return null;
  // Foto tomada desde Inicio: la ficha todavía no existía.
  const id: string = saved ?? newPlant(category).id;
  try {
    await savePhoto(id, slot, blob, source, cropped);
  } catch (e: any) {
    if (!saved) await deletePlant(id);
    notify(e?.message ?? String(e));
    return null;
  }
  return id;
}

/** Guarda la foto en Plantilia/media/<id>/ y devuelve un aviso sobre la ubicación, si lo hay. */
export async function savePhoto(id: string, slot: Slot, blob: Blob, source: Source, cropped: Blob, onSaved?: () => void): Promise<string> {
  const stamp = Date.now();
  const name = SLOTS.find((s) => s.id === slot)!.file;
  const photo: Photo = { path: `media/${id}/${name}-${stamp}.webp`, takenAt: new Date().toISOString() };

  let exifPoint: { latitude: number; longitude: number } | undefined;
  try {
    const meta = await exifr.parse(blob, ['DateTimeOriginal']);
    if (meta?.DateTimeOriginal instanceof Date) photo.takenAt = meta.DateTimeOriginal.toISOString();
    exifPoint = await exifr.gps(blob);
  } catch {
    /* sin EXIF */
  }

  // Se valida antes de escribir nada en disco.
  await fs.writeBytes(photo.path, await prepareImage(cropped));

  const plant = getPlant(id);
  if (!plant) {
    await fs.removeDir(`media/${id}`);
    return '';
  }
  const old = photoPaths(plant.photos[slot]);
  await updatePlant(id, { photos: { ...plant.photos, [slot]: photo } });
  for (const p of old) await fs.remove(p);
  onSaved?.();

  // "Mi jardín" nunca pide GPS de forma automática.
  if (plant.category === 'mi-jardin' || getPlant(id)?.location) return '';
  if (exifPoint && Number.isFinite(exifPoint.latitude) && Number.isFinite(exifPoint.longitude)) {
    await updatePlant(id, {
      location: { lat: exifPoint.latitude, lng: exifPoint.longitude, source: 'exif', date: photo.takenAt },
    });
    return 'Ubicación leída de la propia foto.';
  }
  try {
    const location = await currentLocation();
    if (!getPlant(id)?.location) await updatePlant(id, { location });
    return source === 'gallery'
      ? 'La foto no trae GPS: se guardó tu ubicación actual. Corrígela en el mapa si fue tomada en otro sitio.'
      : 'Ubicación guardada.';
  } catch (e: any) {
    return e?.message?.includes('Permiso') ? e.message : 'No se pudo obtener el GPS. Inténtalo de nuevo o marca el punto en el mapa.';
  }
}
