import { Plant } from '../types';
import { BRIDGE_URL } from './ai';

const KEY = 'plantilia.zones';

const cache = (): Record<string, string> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    return {};
  }
};

/** Las zonas solo se consultan para Ciudad y Lugar: nunca para "Mi jardín". */
export const wantsZone = (p: Plant) => p.category !== 'mi-jardin' && !!p.location && !p.zone.trim();

/** Nombre del barrio o la ciudad. Devuelve '' si no hay conexión o el puente no lo ofrece. */
export async function zoneName(lat: number, lng: number): Promise<string> {
  const key = `${lat.toFixed(3)},${lng.toFixed(3)}`;
  const known = cache()[key];
  if (known) return known;
  try {
    const [la, lo] = key.split(',');
    const res = await fetch(`${BRIDGE_URL}zona?lat=${la}&lon=${lo}`, { signal: AbortSignal.timeout(8000) });
    const data = res.ok ? await res.json() : null;
    const name = typeof data?.zone === 'string' ? data.zone.slice(0, 80) : '';
    if (name) {
      try {
        localStorage.setItem(KEY, JSON.stringify({ ...cache(), [key]: name }));
      } catch {
        /* sin caché */
      }
    }
    return name;
  } catch {
    return '';
  }
}
