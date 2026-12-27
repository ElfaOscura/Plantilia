import { Check, ChevronLeft, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import ToTop from './ToTop';
import { SECTIONS, TERMS_DATE } from '../lib/legal';

/** Con onAccept es la pantalla del primer uso; con onClose, de consulta. */
export default function Terms({ onClose, onAccept }: { onClose?: () => void; onAccept?: () => void }) {
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!onClose) return;
    const back = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    window.addEventListener('plantilia:back', back);
    return () => window.removeEventListener('plantilia:back', back);
  }, [onClose]);

  return (
    <div className="fullpage" role="dialog" aria-modal="true" aria-label="Términos y condiciones">
      <header className="bar">
        {onClose ? <button onClick={onClose} aria-label="Volver"><ChevronLeft size={28} /></button> : <ShieldCheck size={32} className="leaf" />}
        <h2>Términos y condiciones</h2>
      </header>
      <div className="main detail">
        <p className="hint">Vigentes desde el {TERMS_DATE}</p>
        {SECTIONS.map((s) => (
          <section key={s.title}>
            <h3>{s.title}</h3>
            {s.text && <p>{s.text}</p>}
            {s.items && <ul className="legal">{s.items.map((i) => <li key={i}>{i}</li>)}</ul>}
          </section>
        ))}
        {onAccept && (
          <>
            <label className="check">
              <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
              He leído y acepto. Usaré Plantilia solo para registrar plantas.
            </label>
            <button className="btn primary big" disabled={!checked} onClick={onAccept}><Check size={20} /> Continuar</button>
          </>
        )}
        <ToTop />
      </div>
    </div>
  );
}
