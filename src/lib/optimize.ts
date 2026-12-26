import { Plant, SLOTS } from '../types';
import * as fs from './fs';
import { encodeWebp, toCanvas } from './image';
import { getPlant, photoPaths, updatePlant } from './store';

const isLegacy = (path: string, original?: string) => !path.endsWith('.webp') || !!original;

export const legacyCount = (plants: Plant[]) =>
  plants.reduce((n, p) => n + Object.values(p.photos).filter((ph) => isLegacy(ph.path, ph.originalPath)).length, 0);

/** Convierte las fotos de versiones anteriores a WebP de 800 px y borra los archivos viejos. */
export async function optimizeOld(plants: Plant[]): Promise<{ done: number; failed: number }> {
  let done = 0;
  let failed = 0;
  for (const { id } of plants) {
    for (const s of SLOTS) {
      const photo = getPlant(id)?.photos[s.id];
      if (!photo || !isLegacy(photo.path, photo.originalPath)) continue;
      try {
        const bytes = await fs.readBytes(photo.path);
        const path = `media/${id}/${s.file}-${Date.now()}.webp`;
        await fs.writeBytes(path, await encodeWebp(await toCanvas(new Blob([bytes as BlobPart]))));
        await updatePlant(id, { photos: { ...getPlant(id)!.photos, [s.id]: { path, takenAt: photo.takenAt } } });
        for (const old of photoPaths(photo)) if (old !== path) await fs.remove(old);
        done++;
      } catch {
        failed++;
      }
    }
  }
  return { done, failed };
}
