import { Plant } from '../types';
import * as fs from './fs';

/** Puente propio en Cloudflare (ver bridge/GUIA.md). La clave de Pl@ntNet está allí, no en la app. */
export const BRIDGE_URL = 'https://plantilia-puente.elfadesigns.workers.dev/';
const OK_KEY = 'plantilia.aiConsent';

export interface Suggestion {
  scientific: string;
  common: string;
  score: number;
}

const read = (key: string) => {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
};
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* sin almacenamiento del navegador */
  }
};

export const aiConsent = () => read(OK_KEY) === '1';
export const giveAiConsent = () => write(OK_KEY, '1');

/** Envía solo la imagen (sin ubicación ni datos de la ficha). */
export async function suggestSpecies(plant: Plant): Promise<Suggestion[]> {
  const photo = plant.photos.flower ?? plant.photos.general ?? plant.photos.detail;
  if (!photo) throw new Error('Añade primero una foto.');
  const form = new FormData();
  form.append('organ', plant.photos.flower ? 'flower' : 'auto');
  form.append('image', new Blob([(await fs.jpegBytes(photo.path)) as BlobPart], { type: 'image/jpeg' }), 'planta.jpg');

  let response: Response;
  try {
    response = await fetch(BRIDGE_URL, { method: 'POST', body: form, signal: AbortSignal.timeout(30000) });
  } catch {
    throw new Error('No se pudo conectar. Revisa tu conexión a internet.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(data?.results)) {
    throw new Error(data?.error ?? 'El servicio de identificación no respondió correctamente.');
  }
  return data.results;
}
