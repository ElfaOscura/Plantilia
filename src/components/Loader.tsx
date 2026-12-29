import { Leaf } from 'lucide-react';

/** Tres puntos verdes, para botones y espacios pequeños. */
export function Dots() {
  return (
    <span className="dots" aria-hidden>
      <i />
      <i />
      <i />
    </span>
  );
}

/** Hoja que se balancea, con un texto que explica la espera. */
export default function Loader({ label, overlay }: { label: string; overlay?: boolean }) {
  const content = (
    <div className="loader" role="status">
      {/* Se anima el span: así el movimiento sigue aunque el teléfono esté ocupado. */}
      <span className="sway">
        <Leaf size={46} aria-hidden />
      </span>
      <strong>{label}</strong>
      <Dots />
    </div>
  );
  return overlay ? <div className="loading-overlay">{content}</div> : content;
}
