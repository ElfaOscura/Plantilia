import { useSyncExternalStore } from 'react';
import { CATEGORIES, Category, Photo, Plant, SLOTS } from '../types';
import * as fs from './fs';
import { toPlant } from './validate';
import { wantsZone, zoneName } from './zone';

const MASTER = 'plantilia.json';
const BACKUP = 'plantilia.json.bak';
const VERSION = 1;
export const FOLDERS = ['mi-jardin', 'ciudad', 'lugar', 'media', 'backups'];

interface State {
  plants: Plant[];
  notice: string;
  saveError: string;
}

let state: State = { plants: [], notice: '', saveError: '' };
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
export const useStore = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => state,
  );
export const getPlant = (id: string) => state.plants.find((p) => p.id === id);

// Todas las escrituras van en serie para que nunca se pisen entre sí.
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const next = queue.then(job);
  queue = next.catch((e) => set({ saveError: `No se pudo guardar: ${e?.message ?? e}` }));
  return next;
}

let lastGood = '';
let dirtyMaster = false;
const dirtyFichas = new Set<string>();

const fichaPath = (p: { id: string; category: Category }) => `${p.category}/${p.id}.json`;
const serialize = (plants: Plant[]) =>
  JSON.stringify({ app: 'Plantilia', version: VERSION, savedAt: new Date().toISOString(), plants }, null, 2);

function scheduleSave(): Promise<void> {
  dirtyMaster = true;
  return enqueue(async () => {
    if (!dirtyMaster) return;
    dirtyMaster = false;
    const ids = [...dirtyFichas];
    dirtyFichas.clear();
    try {
      const data = serialize(state.plants);
      if (lastGood) await fs.writeText(BACKUP, lastGood);
      await fs.writeText(MASTER, data);
      lastGood = data;
      for (const id of ids) {
        const p = getPlant(id);
        if (p) await fs.writeText(fichaPath(p), JSON.stringify(p, null, 2));
      }
      if (state.saveError) set({ saveError: '' });
    } catch (e) {
      dirtyMaster = true;
      ids.forEach((i) => dirtyFichas.add(i));
      throw e;
    }
  });
}

export function parseMaster(text: string): Plant[] {
  const data = JSON.parse(text);
  if (!Array.isArray(data?.plants)) throw new Error('Archivo de metadatos no válido');
  if (data.version > VERSION) throw new Error('Los datos son de una versión más nueva de Plantilia');
  return data.plants.map(toPlant).filter(Boolean) as Plant[];
}

/** Fichas individuales guardadas en las carpetas de categoría. */
async function readFichas(): Promise<Plant[]> {
  const out: Plant[] = [];
  for (const c of CATEGORIES) {
    for (const f of await fs.walk(c.id)) {
      if (!f.rel.endsWith('.json')) continue;
      try {
        const p = toPlant(JSON.parse(await fs.readText(f.rel)));
        if (p) out.push(p);
      } catch {
        /* ficha dañada: se ignora */
      }
    }
  }
  return out;
}

let initPromise: Promise<void> | null = null;
export function init() {
  return (initPromise ??= load().catch((e) => {
    initPromise = null;
    throw e;
  }));
}

async function load() {
  await fs.mkdir('');
  for (const f of FOLDERS) await fs.mkdir(f);

  let damaged = false;
  for (const file of [MASTER, BACKUP]) {
    if (!(await fs.exists(file))) continue;
    // Un fallo de lectura se propaga: nunca sobrescribimos datos que no pudimos leer.
    const text = await fs.readText(file);
    try {
      const plants = parseMaster(text);
      lastGood = text;
      set({ plants, notice: damaged ? 'El archivo principal estaba dañado; se restauró la copia anterior.' : '' });
      if (file !== MASTER) await scheduleSave();
      return;
    } catch (e) {
      if (e instanceof Error && e.message.includes('versión más nueva')) throw e;
      damaged = true;
      await fs.writeText(`backups/danado-${Date.now()}.json`, text);
    }
  }
  const plants = await readFichas();
  set({
    plants,
    notice: damaged ? `Metadatos dañados: se recuperaron ${plants.length} fichas desde sus carpetas.` : '',
  });
  await scheduleSave();
}

export const dismissNotice = () => set({ notice: '' });
export const notify = (notice: string) => set({ notice });

export function newPlant(category: Category): Plant {
  const now = new Date().toISOString();
  const p: Plant = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    category,
    commonName: '',
    scientificName: '',
    notes: '',
    placement: '',
    potZone: '',
    placeName: '',
    trip: '',
    country: '',
    route: '',
    zone: '',
    photos: {},
    createdAt: now,
    updatedAt: now,
  };
  dirtyFichas.add(p.id);
  set({ plants: [p, ...state.plants] });
  void scheduleSave();
  return p;
}

const zoneTimers = new Map<string, ReturnType<typeof setTimeout>>();

/** Espera a que dejen de mover el pin antes de preguntar el nombre de la zona. */
function scheduleZone(id: string) {
  clearTimeout(zoneTimers.get(id));
  zoneTimers.set(id, setTimeout(() => void fillZone(id), 1500));
}

export async function fillZone(id: string) {
  const before = getPlant(id);
  if (!before || !wantsZone(before)) return;
  const { lat, lng } = before.location!;
  const zone = await zoneName(lat, lng);
  const now = getPlant(id);
  if (zone && now && wantsZone(now) && now.location!.lat === lat && now.location!.lng === lng) await updatePlant(id, { zone });
}

export function updatePlant(id: string, patch: Partial<Plant>): Promise<void> {
  const old = getPlant(id);
  if (!old) return Promise.resolve();
  const next = { ...old, ...patch, updatedAt: new Date().toISOString() };
  // Si la ubicación cambia, el nombre de la zona anterior deja de valer.
  const moved = 'location' in patch && (next.location?.lat !== old.location?.lat || next.location?.lng !== old.location?.lng);
  if (moved && !('zone' in patch)) next.zone = '';
  if (moved || next.category !== old.category) scheduleZone(id);
  set({ plants: state.plants.map((p) => (p.id === id ? next : p)) });
  dirtyFichas.add(id);
  if (next.category !== old.category) void enqueue(() => fs.remove(fichaPath(old)));
  return scheduleSave();
}

export const photoPaths = (p?: Photo) => (p ? [p.path, p.originalPath].filter(Boolean) as string[] : []);

export async function deletePlant(id: string) {
  const p = getPlant(id);
  if (!p) return;
  set({ plants: state.plants.filter((x) => x.id !== id) });
  await scheduleSave();
  await enqueue(async () => {
    await fs.remove(fichaPath(p));
    await fs.removeDir(`media/${p.id}`);
  });
}

export function isEmpty(p: Plant) {
  return (
    !Object.keys(p.photos).length &&
    !p.location &&
    !p.placement &&
    ![p.commonName, p.scientificName, p.notes, p.potZone, p.placeName, p.trip, p.country, p.route, p.zone].some((s) => s.trim())
  );
}

export interface CheckReport {
  orphans: fs.Entry[];
  missing: { id: string; slot: string; path: string }[];
  restored: number;
}

/** Reconstruye el índice, recupera fichas sueltas y busca archivos huérfanos o perdidos. */
export async function reindex(): Promise<CheckReport> {
  const known = new Set(state.plants.map((p) => p.id));
  const restored = (await readFichas()).filter((p) => !known.has(p.id));
  if (restored.length) set({ plants: [...state.plants, ...restored] });
  state.plants.forEach((p) => dirtyFichas.add(p.id));
  await scheduleSave();

  const media = await fs.walk('media');
  const onDisk = new Set(media.map((m) => m.rel));
  const used = new Set<string>();
  const missing: CheckReport['missing'] = [];
  for (const p of state.plants) {
    for (const s of SLOTS) {
      for (const path of photoPaths(p.photos[s.id])) {
        used.add(path);
        if (!onDisk.has(path)) missing.push({ id: p.id, slot: s.label, path });
      }
    }
  }
  return { orphans: media.filter((m) => !used.has(m.rel)), missing, restored: restored.length };
}

export async function removeBrokenRefs(missing: CheckReport['missing']) {
  const gone = new Set(missing.map((m) => m.path));
  for (const id of new Set(missing.map((m) => m.id))) {
    const p = getPlant(id);
    if (!p) continue;
    const photos = { ...p.photos };
    for (const s of SLOTS) {
      const ph = photos[s.id];
      if (!ph) continue;
      if (gone.has(ph.path)) delete photos[s.id];
      else if (ph.originalPath && gone.has(ph.originalPath)) photos[s.id] = { path: ph.path, takenAt: ph.takenAt };
    }
    await updatePlant(id, { photos });
  }
}

/** Añade o sustituye fichas importadas (gana la modificada más recientemente). */
export async function mergePlants(incoming: Plant[]) {
  const map = new Map(state.plants.map((p) => [p.id, p]));
  for (const p of incoming) {
    const old = map.get(p.id);
    if (old && old.category !== p.category) await fs.remove(fichaPath(old));
    map.set(p.id, p);
    dirtyFichas.add(p.id);
  }
  set({ plants: [...map.values()] });
  await scheduleSave();
}
