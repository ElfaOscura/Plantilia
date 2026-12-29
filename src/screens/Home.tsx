import Loader, { Dots } from '../components/Loader';
import { Camera, ChevronRight, Images, Settings as Settings2 } from 'lucide-react';
import { useCallback, useState } from 'react';
import Settings from '../components/Settings';
import CategoryIcon from '../components/CategoryIcon';
import { cropSquare } from '../components/Cropper';
import MoonIcon from '../components/MoonIcon';
import { PHASES, today } from '../lib/moon';
import { pickPhoto, savePhoto, Source } from '../lib/photos';
import { deletePlant, getPlant, newPlant, notify } from '../lib/store';
import { CATEGORIES, Category } from '../types';

interface Props {
  category: Category;
  onCategory: (c: Category) => void;
  onOpen: (id: string) => void;
  onMoon: () => void;
}

export default function Home({ category, onCategory, onOpen, onMoon }: Props) {
  const [busy, setBusy] = useState(false);
  const moon = today();
  const [settings, setSettings] = useState(false);
  const closeSettings = useCallback(() => setSettings(false), []);

  const capture = async (source: Source) => {
    setBusy(true);
    let id = '';
    try {
      const blob = await pickPhoto(source, { slot: 'general', category });
      if (!blob) return;
      const cropped = await cropSquare(blob);
      if (!cropped) return;
      id = newPlant(category).id;
      // La ficha se abre en cuanto la foto está guardada; el GPS continúa por detrás.
      const message = await savePhoto(id, 'general', blob, source, cropped, () => onOpen(id));
      if (message) notify(message);
    } catch (e: any) {
      const p = getPlant(id);
      if (p && !p.photos.general) await deletePlant(id);
      notify(e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="home">
      <header className="top homebar">
        <h1><img src="icon.svg" alt="" /> Plantilia</h1>
        <button className="round" onClick={() => setSettings(true)} aria-label="Ajustes">
          <Settings2 />
        </button>
      </header>

      <section className="shoot">
        <h2>¿Qué planta encontraste?</h2>
        <div className="seg">
          {CATEGORIES.map((c) => (
            <button key={c.id} className={c.id === category ? 'on' : ''} onClick={() => onCategory(c.id)}>
              <CategoryIcon id={c.id} />
              {c.label}
            </button>
          ))}
        </div>
        <button className="shutter" disabled={busy} onClick={() => capture('camera')}>
          {busy ? <Dots /> : <Camera size={56} />}
          <span>{busy ? 'Revisando foto…' : 'Tomar foto'}</span>
        </button>
        <button className="btn" disabled={busy} onClick={() => capture('gallery')}>
          <Images size={20} /> Elegir de la galería
        </button>
      </section>

      {busy && <Loader label="Preparando tu ficha…" />}

      <button className="mooncard" onClick={onMoon}>
        <MoonIcon phase={moon.phase} size={48} />
        <span>
          <small>Calendario lunar · hoy</small>
          <strong>{PHASES[moon.phase].name}</strong>
          <small>Ideal para: {PHASES[moon.phase].good[0].toLowerCase()}</small>
        </span>
        <ChevronRight />
      </button>
      {settings && <Settings onClose={closeSettings} />}
    </div>
  );
}
