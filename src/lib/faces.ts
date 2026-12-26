/**
 * Detección de rostros dentro del teléfono (no identifica a nadie ni envía la foto).
 * El modelo va incluido en la app: public/models.
 */
type FaceApi = typeof import('@vladmandic/face-api');
let ready: Promise<FaceApi> | null = null;

function load(): Promise<FaceApi> {
  return (ready ??= (async () => {
    const api = await import('@vladmandic/face-api');
    await (api.tf as any).ready();
    await api.nets.ssdMobilenetv1.loadFromUri('models');
    return api;
  })().catch((e) => {
    ready = null;
    throw e;
  }));
}

export async function hasFace(canvas: HTMLCanvasElement): Promise<boolean> {
  const api = await load();
  const found = await api.detectAllFaces(canvas, new api.SsdMobilenetv1Options({ minConfidence: 0.5 }));
  return found.length > 0;
}

/** Carga el modelo y hace una pasada en vacío para que la primera foto no tenga que esperar. */
export async function warmUp() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  await hasFace(canvas).catch(() => {});
}
