import { hasFace } from './faces';

/** Lado máximo de las fotos guardadas. */
export const MAX_SIDE = 800;

export class FaceError extends Error {
  constructor() {
    super('Se detectó un rostro: Plantilia es solo para plantas. Recorta dejando fuera a la persona o toma otra foto.');
  }
}

export async function toCanvas(blob: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return canvas;
}

export async function encodeWebp(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const native = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.82));
  if (native?.type === 'image/webp') return new Uint8Array(await native.arrayBuffer());
  // iOS no sabe crear WebP desde un canvas: se usa el codificador incluido (WebAssembly).
  const { default: encode } = await import('@jsquash/webp/encode');
  const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
  return new Uint8Array(await encode(data, { quality: 82 }));
}

/** Único camino para guardar una foto: tamaño máximo, sin rostros y en WebP. */
export async function prepareImage(blob: Blob): Promise<Uint8Array> {
  const canvas = await toCanvas(blob);
  let face: boolean;
  try {
    face = await hasFace(canvas);
  } catch {
    // Ante la duda no se guarda.
    throw new Error('No se pudo revisar la foto, así que no se guardó. Cierra la app e inténtalo de nuevo.');
  }
  if (face) throw new FaceError();
  return encodeWebp(canvas);
}
