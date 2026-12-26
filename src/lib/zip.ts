import { inflateSync, strFromU8, strToU8, Zip, ZipDeflate, ZipPassThrough } from 'fflate';
import { Plant, SLOTS } from '../types';
import { prepareImage } from './image';
import * as fs from './fs';
import { getPlant, mergePlants, parseMaster, photoPaths } from './store';
import { MEDIA_RE } from './validate';

const CHUNK = 3 * 256 * 1024;

/** Crea el ZIP por partes, sin cargar todas las fotos en memoria. */
export async function exportZip(plants: Plant[]): Promise<{ rel: string; name: string; skipped: number }> {
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const name = `plantilia-${stamp}.zip`;
  const rel = `backups/${name}`;
  await fs.writeBytes(rel, new Uint8Array());

  let pending: Uint8Array[] = [];
  let size = 0;
  let zipError: Error | null = null;
  const zip = new Zip((err, chunk) => {
    if (err) zipError = err;
    else {
      pending.push(chunk);
      size += chunk.length;
    }
  });
  const flush = async (final = false) => {
    if (zipError) throw zipError;
    if (!final && size < CHUNK) return;
    const all = new Uint8Array(size);
    let o = 0;
    for (const c of pending) {
      all.set(c, o);
      o += c.length;
    }
    const cut = final ? size : size - (size % 3);
    for (let i = 0; i < cut; i += CHUNK) await fs.appendBytes(rel, all.subarray(i, Math.min(i + CHUNK, cut)));
    pending = [all.slice(cut)];
    size -= cut;
  };

  let skipped = 0;
  const meta = new ZipDeflate('plantilia.json');
  zip.add(meta);
  meta.push(strToU8(JSON.stringify({ app: 'Plantilia', version: 1, plants }, null, 2)), true);
  for (const p of plants) {
    for (const path of Object.values(p.photos).flatMap((ph) => photoPaths(ph))) {
      let bytes: Uint8Array;
      try {
        bytes = await fs.readBytes(path);
      } catch {
        skipped++;
        continue;
      }
      const f = new ZipPassThrough(path);
      zip.add(f);
      f.push(bytes, true);
      await flush();
    }
  }
  zip.end();
  await flush(true);
  return { rel, name, skipped };
}

interface ZipEntry {
  method: number;
  csize: number;
  offset: number;
}

const view = async (blob: Blob) => new DataView(await blob.arrayBuffer());

/** Lee el índice central del ZIP; cada archivo se extrae solo cuando se necesita. */
async function readIndex(file: Blob): Promise<Map<string, ZipEntry>> {
  const tailStart = Math.max(0, file.size - 65557);
  const tail = await view(file.slice(tailStart));
  let eocd = tail.byteLength - 22;
  while (eocd >= 0 && tail.getUint32(eocd, true) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error('El archivo no es un ZIP válido');
  const count = tail.getUint16(eocd + 10, true);
  const cdSize = tail.getUint32(eocd + 12, true);
  const cdOffset = tail.getUint32(eocd + 16, true);
  if (cdOffset === 0xffffffff || count === 0xffff) throw new Error('ZIP demasiado grande (ZIP64 no compatible)');
  const cd = await view(file.slice(cdOffset, cdOffset + cdSize));
  const map = new Map<string, ZipEntry>();
  let p = 0;
  for (let i = 0; i < count; i++) {
    if (cd.getUint32(p, true) !== 0x02014b50) throw new Error('ZIP dañado');
    const n = cd.getUint16(p + 28, true);
    const name = strFromU8(new Uint8Array(cd.buffer, p + 46, n));
    map.set(name, {
      method: cd.getUint16(p + 10, true),
      csize: cd.getUint32(p + 20, true),
      offset: cd.getUint32(p + 42, true),
    });
    p += 46 + n + cd.getUint16(p + 30, true) + cd.getUint16(p + 32, true);
  }
  return map;
}

async function extract(file: Blob, e: ZipEntry): Promise<Uint8Array> {
  const h = await view(file.slice(e.offset, e.offset + 30));
  const start = e.offset + 30 + h.getUint16(26, true) + h.getUint16(28, true);
  const data = new Uint8Array(await file.slice(start, start + e.csize).arrayBuffer());
  if (e.method === 0) return data;
  if (e.method === 8) return inflateSync(data);
  throw new Error('Método de compresión no compatible');
}

export async function importZip(file: Blob): Promise<{ imported: number; kept: number; rejected: number }> {
  const index = await readIndex(file);
  // Admite ZIPs recomprimidos que envuelven todo en una carpeta "Plantilia/".
  const prefix = index.has('plantilia.json') ? '' : index.has('Plantilia/plantilia.json') ? 'Plantilia/' : null;
  if (prefix === null) throw new Error('El ZIP no contiene plantilia.json');
  const all = parseMaster(strFromU8(await extract(file, index.get(prefix + 'plantilia.json')!)));
  const incoming = all.filter((p) => {
    const old = getPlant(p.id);
    return !old || p.updatedAt > old.updatedAt;
  });
  // Las fotos importadas pasan por el mismo filtro que las nuevas.
  let rejected = 0;
  for (const p of incoming) {
    for (const slot of SLOTS) {
      const photo = p.photos[slot.id];
      if (!photo) continue;
      const e = index.get(prefix + photo.path);
      if (!e || !MEDIA_RE.test(photo.path)) continue;
      let bytes: Uint8Array;
      try {
        bytes = await prepareImage(new Blob([(await extract(file, e)) as BlobPart]));
      } catch (error) {
        // Si el detector no funciona se detiene toda la importación.
        if (error instanceof Error && error.message.startsWith('No se pudo revisar')) throw error;
        delete p.photos[slot.id];
        rejected++;
        continue;
      }
      const path = photo.path.replace(/(originales\/)?([^/]+)\.\w+$/, '$2.webp');
      await fs.writeBytes(path, bytes);
      p.photos[slot.id] = { path, takenAt: photo.takenAt };
    }
  }
  await mergePlants(incoming);
  return { imported: incoming.length, kept: all.length - incoming.length, rejected };
}
