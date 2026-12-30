import Loader from '../components/Loader';
import { Capacitor } from '@capacitor/core';
import { Clipboard } from '@capacitor/clipboard';
import { Camera, Check, ChevronLeft, Flower2, Images, MapPin, Search } from 'lucide-react';
import { Home, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cropSquare } from '../components/Cropper';
import AiSuggest from '../components/AiSuggest';
import LeafletMap from '../components/LeafletMap';
import ToTop from '../components/ToTop';
import PhotoImg from '../components/PhotoImg';
import { remove } from '../lib/fs';
import { registerLocation } from '../components/LocationPrompt';
import { openInLens } from '../lib/native';
import { pickPhoto, savePhoto, Source } from '../lib/photos';
import { deletePlant, photoPaths, updatePlant, useStore } from '../lib/store';
import { CATEGORIES, Plant, Slot, SLOTS } from '../types';
import { plantName } from './Album';

interface Props {
  id: string;
  onBack: () => void;
  onDone: () => void;
  onDeleted: () => void;
}

export default function Detail({ id, onBack, onDone, onDeleted }: Props) {
  const plant = useStore().plants.find((p) => p.id === id);
  const [choose, setChoose] = useState<Slot | null>(null);
  const [zoom, setZoom] = useState<Slot | null>(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [lens, setLens] = useState(false);
  const [pasted, setPasted] = useState('');
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    const onBackKey = (e: Event) => {
      if (choose || zoom) {
        e.preventDefault();
        setChoose(null);
        setZoom(null);
      }
    };
    window.addEventListener('plantilia:back', onBackKey);
    return () => window.removeEventListener('plantilia:back', onBackKey);
  }, [choose, zoom]);

  if (!plant) return null;
  const set = (patch: Partial<Plant>) => void updatePlant(id, patch).catch(() => {});
  const cat = CATEGORIES.find((c) => c.id === plant.category)!;
  const lensPhoto = plant.photos.flower ?? plant.photos.detail ?? plant.photos.general;

  const run = async (label: string, job: () => Promise<string | void>) => {
    setBusy(label);
    setMsg('');
    try {
      setMsg((await job()) || '');
    } catch (e: any) {
      setMsg(e?.message ?? String(e));
    } finally {
      setBusy('');
    }
  };

  const take = (source: Source) => {
    const slot = choose!;
    setChoose(null);
    void run('Revisando y guardando foto…', async () => {
      const blob = await pickPhoto(source, { id, slot });
      const cropped = blob && (await cropSquare(blob));
      if (blob && cropped) return savePhoto(id, slot, blob, source, cropped);
    });
  };

  const removePhoto = async (slot: Slot) => {
    if (!confirm('¿Quitar esta foto?')) return;
    const photos = { ...plant.photos };
    const old = photoPaths(photos[slot]);
    delete photos[slot];
    setZoom(null);
    await updatePlant(id, { photos });
    for (const p of old) await remove(p);
  };

  const locate = () =>
    run('Obteniendo ubicación…', async () => {
      await updatePlant(id, { location: await registerLocation() });
      return 'Ubicación guardada.';
    });

  const paste = async () => {
    try {
      const text = Capacitor.isNativePlatform() ? (await Clipboard.read()).value : await navigator.clipboard.readText();
      setPasted(text.trim().slice(0, 120));
    } catch {
      setMsg('No se pudo leer el portapapeles. Mantén pulsado el campo y elige Pegar.');
    }
  };

  const saveName = (field: 'commonName' | 'scientificName') => {
    set({ [field]: pasted.trim() });
    setPasted('');
    setMsg('Nombre guardado en la ficha.');
  };

  const field = (label: string, key: 'commonName' | 'scientificName' | 'potZone' | 'placeName' | 'trip' | 'country' | 'route' | 'zone', hint = '') => (
    <label>
      {label}
      <input value={plant[key]} placeholder={hint} onChange={(e) => set({ [key]: e.target.value })} />
    </label>
  );

  return (
    <>
      <header className="bar">
        <button onClick={onBack} aria-label="Volver"><ChevronLeft size={28} /></button>
        <h2>{plantName(plant)}</h2>
        <button className="btn primary edit" onClick={onDone}><Check size={20} /> Listo</button>
      </header>
      <main className="main detail">
        {busy && <Loader overlay label={busy} />}
        {msg && <p className="note" role="status">{msg}</p>}

        <div className="gallery">
          {SLOTS.map((s) => (
            <figure key={s.id} className={s.id === 'flower' ? 'flower' : ''}>
              <button disabled={!!busy} onClick={() => (plant.photos[s.id] ? setZoom(s.id) : setChoose(s.id))}>
                {plant.photos[s.id] ? <PhotoImg path={plant.photos[s.id]!.path} alt={s.label} /> : <div className="ph">{s.id === 'flower' ? <Flower2 size={32} /> : <Camera size={32} />}<small>Añadir</small></div>}
              </button>
              <figcaption>{s.label}</figcaption>
            </figure>
          ))}
        </div>

        <section>
          <button
            className="btn primary big"
            disabled={!lensPhoto || !!busy}
            onClick={() => {
              setLens(true);
              void run('Abriendo…', () => openInLens(lensPhoto!.path));
            }}
          >
            <Search size={20} /> Buscar con Google Lens
          </button>
          <small className="hint">
            {lensPhoto ? 'La identificación ocurre en la app externa: copia allí el nombre y vuelve para pegarlo.' : 'Añade primero una foto.'}
          </small>
          {lens && (
            <div className="lens">
              <input value={pasted} placeholder="Nombre obtenido en Lens" onChange={(e) => setPasted(e.target.value)} />
              <button className="btn" onClick={paste}>Pegar</button>
              <button className="btn primary" disabled={!pasted.trim()} onClick={() => saveName('commonName')}>Guardar como común</button>
              <button className="btn" disabled={!pasted.trim()} onClick={() => saveName('scientificName')}>Como científico</button>
            </div>
          )}
        </section>

        <section>
          {field('Nombre común', 'commonName', 'Ej. Hortensia')}
          {field('Nombre científico (opcional)', 'scientificName', 'Ej. Hydrangea macrophylla')}
          <AiSuggest key={id} plant={plant} />
          <label>
            Notas (opcional)
            <textarea rows={3} value={plant.notes} onChange={(e) => set({ notes: e.target.value })} />
          </label>
          <label>
            Categoría
            <select value={plant.category} onChange={(e) => set({ category: e.target.value as Plant['category'] })}>
              {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </label>
          {plant.category === 'mi-jardin' && (
            <>
              <div className="chips">
                {(['interior', 'exterior'] as const).map((v) => (
                  <button key={v} className={plant.placement === v ? 'chip on' : 'chip'} onClick={() => set({ placement: plant.placement === v ? '' : v })}>
                    {v === 'interior' ? <><Home size={18} /> Interior</> : <><Sun size={18} /> Exterior</>}
                  </button>
                ))}
              </div>
              {field('Maceta o zona (opcional)', 'potZone', 'Ej. Balcón, maceta azul')}
            </>
          )}
          {plant.category === 'lugar' && (
            <>
              {field('Nombre del lugar', 'placeName', 'Ej. Laguna de Mucubají')}
              {field('Viaje o destino', 'trip', 'Ej. Semana Santa en Mérida')}
              {field('País', 'country')}
              {field('Ruta (opcional)', 'route')}
            </>
          )}
        </section>

        <section>
          <h3><MapPin size={18} /> Ubicación {plant.category === 'mi-jardin' && '(opcional)'}</h3>
          {plant.location ? (
            <p className="coords">
              {plant.location.lat.toFixed(6)}, {plant.location.lng.toFixed(6)}
              <small>
                {new Date(plant.location.date).toLocaleString('es')} · {{ gps: 'GPS del teléfono', exif: 'de la foto', manual: 'marcada a mano' }[plant.location.source]}
                {plant.location.accuracy ? ` · ±${plant.location.accuracy} m` : ''}
              </small>
            </p>
          ) : (
            <p className="hint">Sin ubicación guardada.</p>
          )}
          {plant.category !== 'mi-jardin' && (
            <>
              {field('Zona (se muestra al compartir)', 'zone', 'Ej. Chacao, Caracas')}
              <small className="hint">Se completa sola con internet y puedes corregirla. Datos © colaboradores de OpenStreetMap.</small>
            </>
          )}
          <div className="row">
            <button className="btn" disabled={!!busy} onClick={locate}>Usar mi ubicación</button>
            <button className={picking ? 'btn primary' : 'btn'} onClick={() => setPicking(!picking)}>{picking ? 'Listo' : 'Marcar en mapa'}</button>
            {plant.location && <button className="btn" onClick={() => set({ location: undefined })}>Borrar</button>}
          </div>
          {(picking || plant.location) && (
            <>
              {picking && <small className="hint">Toca el mapa para colocar el pin.</small>}
              <LeafletMap
                className="minimap"
                selected={id}
                pins={plant.location ? [{ id, lat: plant.location.lat, lng: plant.location.lng, category: cat.id, title: plantName(plant) }] : []}
                onPick={picking ? (lat, lng) => set({ location: { lat, lng, source: 'manual', date: new Date().toISOString() } }) : undefined}
              />
            </>
          )}
        </section>

        <button
          className="btn danger big"
          disabled={!!busy}
          onClick={() => {
            if (confirm('¿Eliminar esta ficha y sus fotos? No se puede deshacer.')) void deletePlant(id).then(onDeleted);
          }}
        >
          Eliminar ficha
        </button>
        <ToTop />
      </main>

      {choose && (
        <div className="scrim" onClick={() => setChoose(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2>{SLOTS.find((s) => s.id === choose)!.label}</h2>
            <button className="btn primary big" onClick={() => take('camera')}><Camera size={20} /> Cámara</button>
            <button className="btn big" onClick={() => take('gallery')}><Images size={20} /> Galería</button>
          </div>
        </div>
      )}
      {zoom && plant.photos[zoom] && (
        <div className="viewer">
          <PhotoImg path={plant.photos[zoom]!.path} alt={SLOTS.find((s) => s.id === zoom)!.label} />
          <div className="row">
            <button className="btn" onClick={() => setZoom(null)}>Cerrar</button>
            <button className="btn primary" onClick={() => { setChoose(zoom); setZoom(null); }}>Reemplazar</button>
            <button className="btn danger" onClick={() => removePhoto(zoom)}>Quitar</button>
          </div>
        </div>
      )}
    </>
  );
}
