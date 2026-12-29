import Loader from './Loader';
import { Check, X, ZoomIn } from 'lucide-react';
import { MAX_SIDE } from '../lib/image';
import { PointerEvent, useEffect, useRef, useState, useSyncExternalStore } from 'react';

interface Request {
  url: string;
  done: (result: Blob | null) => void;
}

let request: Request | null = null;
const listeners = new Set<() => void>();
const publish = (r: Request | null) => {
  request = r;
  listeners.forEach((l) => l());
};

/** Abre el recortador; devuelve null si la persona cancela. */
export function cropSquare(blob: Blob): Promise<Blob | null> {
  request?.done(null);
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    publish({
      url,
      done: (result) => {
        URL.revokeObjectURL(url);
        publish(null);
        resolve(result);
      },
    });
  });
}

export default function CropperHost() {
  const current = useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => request,
  );
  return current ? <Cropper key={current.url} {...current} /> : null;
}

interface Pos {
  zoom: number;
  x: number;
  y: number;
}

function Cropper({ url, done }: Request) {
  const frame = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const [size, setSize] = useState<{ w: number; h: number; side: number } | null>(null);
  const [pos, setPos] = useState<Pos>({ zoom: 1, x: 0, y: 0 });
  const [error, setError] = useState('');

  useEffect(() => {
    const back = (e: Event) => {
      e.preventDefault();
      done(null);
    };
    window.addEventListener('plantilia:back', back);
    return () => window.removeEventListener('plantilia:back', back);
  }, [done]);

  const scaleOf = (s: NonNullable<typeof size>, zoom: number) => (s.side / Math.min(s.w, s.h)) * zoom;

  /** La imagen siempre debe cubrir todo el cuadrado. */
  const clamp = (s: NonNullable<typeof size>, p: Pos): Pos => {
    const zoom = Math.min(4, Math.max(1, p.zoom));
    const k = scaleOf(s, zoom);
    return {
      zoom,
      x: Math.min(0, Math.max(s.side - s.w * k, p.x)),
      y: Math.min(0, Math.max(s.side - s.h * k, p.y)),
    };
  };

  const onLoad = () => {
    const img = image.current!;
    const s = { w: img.naturalWidth, h: img.naturalHeight, side: frame.current!.clientWidth };
    const k = scaleOf(s, 1);
    setSize(s);
    setPos({ zoom: 1, x: (s.side - s.w * k) / 2, y: (s.side - s.h * k) / 2 });
  };

  /** Acerca o aleja manteniendo fijo el punto (cx, cy) del cuadrado. */
  const zoomAt = (p: Pos, zoom: number, cx: number, cy: number): Pos => {
    const z = Math.min(4, Math.max(1, zoom));
    const f = z / p.zoom;
    return { zoom: z, x: cx - (cx - p.x) * f, y: cy - (cy - p.y) * f };
  };

  const move = (e: PointerEvent) => {
    const before = pointers.current.get(e.pointerId);
    if (!before || !size) return;
    const others = [...pointers.current].filter(([id]) => id !== e.pointerId);
    const now = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, now);
    if (!others.length) {
      setPos((p) => clamp(size, { ...p, x: p.x + now.x - before.x, y: p.y + now.y - before.y }));
      return;
    }
    const other = others[0][1];
    const was = Math.hypot(before.x - other.x, before.y - other.y);
    const is = Math.hypot(now.x - other.x, now.y - other.y);
    if (!was) return;
    const box = frame.current!.getBoundingClientRect();
    setPos((p) => clamp(size, zoomAt(p, (p.zoom * is) / was, (now.x + other.x) / 2 - box.left, (now.y + other.y) / 2 - box.top)));
  };
  const up = (e: PointerEvent) => pointers.current.delete(e.pointerId);

  const confirm = () => {
    const k = scaleOf(size!, pos.zoom);
    const source = size!.side / k;
    const out = Math.max(1, Math.round(Math.min(source, MAX_SIDE)));
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = out;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image.current!, -pos.x / k, -pos.y / k, source, source, 0, 0, out, out);
    canvas.toBlob((b) => (b ? done(b) : setError('No se pudo recortar la imagen.')), 'image/jpeg', 0.95);
  };

  const k = size ? scaleOf(size, pos.zoom) : 1;

  return (
    <div className="viewer cropper" role="dialog" aria-modal="true" aria-label="Recortar foto">
      <h2>Recortar en cuadrado</h2>
      <p>{error || 'Arrastra para encuadrar y pellizca o usa la barra para acercar.'}</p>
      <div
        ref={frame}
        className="cropframe"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        {!size && !error && <Loader label="Abriendo la foto…" />}
        <img
          ref={image}
          src={url}
          alt="Foto a recortar"
          draggable={false}
          onLoad={onLoad}
          onError={() => setError('No se pudo abrir esta imagen. Prueba con una JPG o PNG.')}
          style={size ? { width: size.w * k, height: size.h * k, transform: `translate(${pos.x}px, ${pos.y}px)` } : { visibility: 'hidden' }}
        />
      </div>
      <label className="zoom">
        <ZoomIn size={20} />
        <input
          type="range"
          aria-label="Acercar"
          min={1}
          max={4}
          step={0.01}
          value={pos.zoom}
          disabled={!size}
          onChange={(e) => size && setPos((p) => clamp(size, zoomAt(p, Number(e.target.value), size.side / 2, size.side / 2)))}
        />
      </label>
      <div className="row">
        <button className="btn" onClick={() => done(null)}><X size={20} /> Cancelar</button>
        <button className="btn primary" disabled={!size} onClick={confirm}><Check size={20} /> Usar foto</button>
      </div>
    </div>
  );
}
