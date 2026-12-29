import { Dots } from '../components/Loader';
import { LocateFixed, Maximize, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import CategoryIcon from '../components/CategoryIcon';
import { Country, countryAt, rememberLatitude } from '../lib/country';
import { currentLocation } from '../lib/geo';
import LeafletMap from '../components/LeafletMap';
import PhotoImg from '../components/PhotoImg';
import { useStore } from '../lib/store';
import { CATEGORIES, Category } from '../types';
import { mainPhoto, plantName, subtitle } from './Album';

export default function MapScreen({ onOpen }: { onOpen: (id: string) => void }) {
  const { plants } = useStore();
  const [category, setCategory] = useState<Category | ''>('');
  const [trip, setTrip] = useState('');
  const [selected, setSelected] = useState<string | null>(null);

  const [view, setView] = useState<'country' | 'pins'>('country');
  const [country, setCountry] = useState<Country | null>(null);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [status, setStatus] = useState('');

  const locate = useCallback(async () => {
    setView('country');
    setStatus('Detectando tu país…');
    try {
      const here = await currentLocation();
      rememberLatitude(here.lat);
      setMe(here);
      const found = await countryAt(here.lat, here.lng);
      if (!found) throw new Error('No se reconoció el país en tu posición.');
      setCountry({ ...found });
      setStatus('');
    } catch (e: any) {
      setView('pins');
      setStatus(e?.message ?? 'No se pudo obtener tu ubicación.');
    }
  }, []);
  useEffect(() => void locate(), [locate]);

  const trips = [...new Set(plants.filter((p) => p.category === 'lugar').map((p) => p.trip.trim()).filter(Boolean))].sort();
  const activeTrip = trips.includes(trip) ? trip : '';
  const visible = plants.filter(
    (p) => p.location && (!category || p.category === category) && (!activeTrip || (p.category === 'lugar' && p.trip.trim() === activeTrip)),
  );
  const sel = visible.find((p) => p.id === selected);
  const cat = sel && CATEGORIES.find((c) => c.id === sel.category)!;

  return (
    <div className="mapscreen">
      <div className="filters">
        <select
          value={category}
          aria-label="Filtrar por categoría"
          onChange={(e) => {
            const next = e.target.value as Category | '';
            setCategory(next);
            if (next && next !== 'lugar') setTrip('');
            setView('pins');
          }}
        >
          <option value="">Todas las categorías</option>
          {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
        {trips.length > 0 && (
          <select
            value={activeTrip}
            aria-label="Filtrar por viaje o destino"
            onChange={(e) => {
              setTrip(e.target.value);
              setView('pins');
              if (e.target.value) setCategory('lugar');
            }}
          >
            <option value="">Todos los viajes</option>
            {trips.map((t) => <option key={t}>{t}</option>)}
          </select>
        )}
      </div>
      <div className="mapwrap">
      <LeafletMap
        className="map"
        me={me}
        focus={view === 'pins' ? null : (country?.bounds ?? 'wait')}
        selected={selected}
        onSelect={setSelected}
        pins={visible.map((p) => ({
          id: p.id,
          lat: p.location!.lat,
          lng: p.location!.lng,
          title: plantName(p),
          category: p.category,
        }))}
      />
      <div className="mapbar">
        <span role="status">
          {status || (view === 'country' && country ? country.name : '')}
          {status.endsWith('…') && <Dots />}
        </span>
        <button className="chip" onClick={() => void locate()}><LocateFixed size={18} /> Mi país</button>
        <button className="chip" onClick={() => setView('pins')}><Maximize size={18} /> Ver pines</button>
      </div>
      {!visible.length && <p className="mapempty">No hay plantas con ubicación para este filtro.</p>}
      </div>
      {sel && (
        <div className="mapsheet">
          <button className="close" aria-label="Cerrar" onClick={() => setSelected(null)}><X /></button>
          <div className="thumb"><PhotoImg path={mainPhoto(sel)?.path} alt={plantName(sel)} /></div>
          <div className="info">
            <strong>{plantName(sel)}</strong>
            <span className="badge"><CategoryIcon id={cat!.id} size={14} /> {cat!.label}</span>
            <small>{subtitle(sel)}</small>
            <button className="btn primary" onClick={() => onOpen(sel.id)}>Abrir ficha</button>
          </div>
        </div>
      )}
    </div>
  );
}
