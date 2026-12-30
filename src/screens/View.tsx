import { ChevronLeft, MapPin, Pencil, Share2, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import CategoryIcon from '../components/CategoryIcon';
import LeafletMap from '../components/LeafletMap';
import ToTop from '../components/ToTop';
import PhotoImg from '../components/PhotoImg';
import ShareCard from '../components/ShareCard';
import { useStore } from '../lib/store';
import { CATEGORIES, Slot, SLOTS } from '../types';
import { plantName } from './Album';

export default function View({ id, onBack, onEdit }: { id: string; onBack: () => void; onEdit: () => void }) {
  const plant = useStore().plants.find((p) => p.id === id);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [zoom, setZoom] = useState(false);
  const [sharing, setSharing] = useState(false);
  const closeShare = useCallback(() => setSharing(false), []);

  useEffect(() => {
    const back = (e: Event) => {
      if (zoom) {
        e.preventDefault();
        setZoom(false);
      }
    };
    window.addEventListener('plantilia:back', back);
    return () => window.removeEventListener('plantilia:back', back);
  }, [zoom]);

  if (!plant) return null;
  const cat = CATEGORIES.find((c) => c.id === plant.category)!;
  const photos = SLOTS.filter((s) => plant.photos[s.id]);
  const current = photos.find((s) => s.id === slot) ?? photos[0];

  const rows = [
    plant.category === 'mi-jardin' && ['Ubicación en casa', plant.placement && (plant.placement === 'interior' ? 'Interior' : 'Exterior')],
    plant.category === 'mi-jardin' && ['Maceta o zona', plant.potZone],
    plant.category === 'lugar' && ['Nombre del lugar', plant.placeName],
    plant.category === 'lugar' && ['Viaje o destino', plant.trip],
    plant.category === 'lugar' && ['País', plant.country],
    plant.category === 'lugar' && ['Ruta', plant.route],
    plant.category !== 'mi-jardin' && ['Zona', plant.zone],
    ['Registrada', new Date(plant.createdAt).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' })],
  ].filter((r): r is string[] => !!r && !!r[1]);

  return (
    <>
      <header className="bar">
        <button onClick={onBack} aria-label="Volver"><ChevronLeft size={28} /></button>
        <span className="spacer" />
        <button
          className="btn share"
          onClick={() => setSharing(true)}
        >
          <Share2 size={20} /> Compartir
        </button>
        <button className="btn primary edit" onClick={onEdit}><Pencil size={20} /> Editar</button>
      </header>
      <main className="main detail">
        {current ? (
          <>
            <button className="hero" onClick={() => setZoom(true)} aria-label="Ampliar foto">
              <PhotoImg path={plant.photos[current.id]!.path} alt={current.label} />
            </button>
            {photos.length > 1 && (
              <div className="strip">
                {photos.map((s) => (
                  <button key={s.id} className={s.id === current.id ? 'on' : ''} onClick={() => setSlot(s.id)}>
                    <PhotoImg path={plant.photos[s.id]!.path} alt={s.label} />
                    <span>{s.label}</span>
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <p className="empty">Sin fotos todavía. Toca Editar para añadirlas.</p>
        )}

        <div className="title">
          <h1>{plantName(plant)}</h1>
          {plant.scientificName && <em>{plant.scientificName}</em>}
          <span className="badge"><CategoryIcon id={cat.id} size={14} /> {cat.label}</span>
        </div>

        <section>
          <dl>
            {rows.map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
        </section>

        {plant.notes.trim() && (
          <section>
            <h3>Notas</h3>
            <p className="notes">{plant.notes}</p>
          </section>
        )}

        {plant.location && (
          <section>
            <h3><MapPin size={18} /> Dónde está</h3>
            <p className="coords">{plant.location.lat.toFixed(6)}, {plant.location.lng.toFixed(6)}</p>
            <LeafletMap
              className="minimap"
              selected={id}
              pins={[{ id, lat: plant.location.lat, lng: plant.location.lng, category: cat.id, title: plantName(plant) }]}
            />
          </section>
        )}
        <ToTop />
      </main>

      {sharing && <ShareCard plant={plant} photo={current && plant.photos[current.id]!.path} onClose={closeShare} />}

      {zoom && current && (
        <div className="viewer" onClick={() => setZoom(false)}>
          <PhotoImg path={plant.photos[current.id]!.path} alt={current.label} />
          <div className="row"><button className="btn"><X size={20} /> Cerrar</button></div>
        </div>
      )}
    </>
  );
}
