import { CATEGORIES, GeoPoint, Photo, Plant, SLOTS } from '../types';

export const ID_RE = /^[A-Za-z0-9-]{1,64}$/;
export const MEDIA_RE = /^media\/[A-Za-z0-9-]+\/(originales\/)?[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp|heic|heif)$/i;

const str = (v: unknown) => (typeof v === 'string' ? v : '');

/** Normaliza datos leídos de disco o de un ZIP; devuelve null si no sirven. */
export function toPlant(raw: unknown): Plant | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, any>;
  if (!ID_RE.test(str(r.id)) || !CATEGORIES.some((c) => c.id === r.category)) return null;
  const photos: Plant['photos'] = {};
  for (const s of SLOTS) {
    const p = r.photos?.[s.id] as Photo | undefined;
    if (p && MEDIA_RE.test(str(p.path))) {
      photos[s.id] = {
        path: p.path,
        takenAt: str(p.takenAt),
        ...(MEDIA_RE.test(str(p.originalPath)) ? { originalPath: p.originalPath } : {}),
      };
    }
  }
  const l = r.location as GeoPoint | undefined;
  const location =
    l && Number.isFinite(l.lat) && Number.isFinite(l.lng) && Math.abs(l.lat) <= 90 && Math.abs(l.lng) <= 180
      ? l
      : undefined;
  const now = new Date().toISOString();
  return {
    id: r.id,
    category: r.category,
    commonName: str(r.commonName),
    scientificName: str(r.scientificName),
    notes: str(r.notes),
    placement: r.placement === 'interior' || r.placement === 'exterior' ? r.placement : '',
    potZone: str(r.potZone),
    placeName: str(r.placeName),
    trip: str(r.trip),
    country: str(r.country),
    route: str(r.route),
    zone: str(r.zone),
    location,
    photos,
    createdAt: str(r.createdAt) || now,
    updatedAt: str(r.updatedAt) || now,
  };
}
