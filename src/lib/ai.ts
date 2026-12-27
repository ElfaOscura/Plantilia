import { Plant } from '../types';
import * as fs from './fs';

const URL_KEY = 'plantilia.bridge';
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

export const bridgeUrl = () => read(URL_KEY);
export const aiConsent = () => read(OK_KEY) === '1';
export const giveAiConsent = () => write(OK_KEY, '1');

/** Devuelve false si la dirección no es válida. Vacío = desactivar. */
export function saveBridgeUrl(value: string): boolean {
  const v = value.trim();
  if (v) {
    try {
      const u = new URL(v);
      if (u.protocol !== 'https:' && !(u.protocol === 'http:' && u.hostname === 'localhost')) return false;
    } catch {
      return false;
    }
  }
  write(URL_KEY, v);
  return true;
}

/** Envía solo la imagen (sin ubicación ni datos de la ficha). */
export async function suggestSpecies(plant: Plant): Promise<Suggestion[]> {
  const photo = plant.photos.flower ?? plant.photos.general ?? plant.photos.detail;
  if (!photo) throw new Error('Añade primero una foto.');
  const form = new FormData();
  form.append('organ', plant.photos.flower ? 'flower' : 'auto');
  form.append('image', new Blob([(await fs.jpegBytes(photo.path)) as BlobPart], { type: 'image/jpeg' }), 'planta.jpg');

  let response: Response;
  try {
    response = await fetch(bridgeUrl(), { method: 'POST', body: form, signal: AbortSignal.timeout(30000) });
  } catch {
    throw new Error('No se pudo conectar. Revisa tu internet y la dirección del puente.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(data?.results)) {
    throw new Error(data?.error ?? 'La dirección no respondió como un puente de Plantilia.');
  }
  return data.results;
}
