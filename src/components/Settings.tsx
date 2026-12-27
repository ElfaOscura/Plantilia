import { ChevronRight, Moon, ScrollText, Sun, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { bridgeUrl, saveBridgeUrl } from '../lib/ai';
import { applyTheme, savedTheme, Theme } from '../lib/theme';
import Terms from './Terms';

export default function Settings({ onClose }: { onClose: () => void }) {
  const [theme, setTheme] = useState(savedTheme);
  const [terms, setTerms] = useState(false);
  const [url, setUrl] = useState(bridgeUrl);
  const [saved, setSaved] = useState('');

  useEffect(() => {
    if (terms) return; // la pantalla de términos gestiona su propio "atrás"
    const back = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    window.addEventListener('plantilia:back', back);
    return () => window.removeEventListener('plantilia:back', back);
  }, [terms, onClose]);

  const choose = (t: Theme) => {
    applyTheme(t);
    setTheme(t);
  };

  if (terms) return <Terms onClose={() => setTerms(false)} />;
  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet tall" role="dialog" aria-modal="true" aria-label="Ajustes" onClick={(e) => e.stopPropagation()}>
        <button className="close" aria-label="Cerrar" onClick={onClose}><X /></button>
        <h2>Ajustes</h2>
        <small>Tema</small>
        <div className="row themes">
          <button className={theme === 'light' ? 'chip on' : 'chip'} aria-pressed={theme === 'light'} onClick={() => choose('light')}><Sun size={18} /> Claro</button>
          <button className={theme === 'dark' ? 'chip on' : 'chip'} aria-pressed={theme === 'dark'} onClick={() => choose('dark')}><Moon size={18} /> Oscuro</button>
        </div>
        <label className="bridge">
          Puente de IA (opcional)
          <input
            type="url"
            value={url}
            placeholder="https://plantilia-puente.tuusuario.workers.dev"
            autoCapitalize="none"
            autoCorrect="off"
            onChange={(e) => {
              setUrl(e.target.value);
              setSaved('');
            }}
          />
        </label>
        <button
          className="btn"
          onClick={() => setSaved(!saveBridgeUrl(url) ? 'La dirección debe empezar por https://' : url.trim() ? 'Puente guardado.' : 'IA desactivada.')}
        >
          Guardar puente
        </button>
        {saved && <small role="status">{saved}</small>}
        <button className="btn big" onClick={() => setTerms(true)}>
          <ScrollText size={20} /> Términos y condiciones <ChevronRight size={20} />
        </button>
      </div>
    </div>
  );
}
