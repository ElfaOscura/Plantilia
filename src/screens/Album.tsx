import { Plus } from 'lucide-react';
import { useState } from 'react';
import CategoryIcon from '../components/CategoryIcon';
import PhotoImg from '../components/PhotoImg';
import { useStore } from '../lib/store';
import { CATEGORIES, Category, Plant } from '../types';

export const mainPhoto = (p: Plant) => p.photos.general ?? p.photos.detail ?? p.photos.flower;
export const plantName = (p: Plant) => p.commonName.trim() || 'Sin nombre';

export function subtitle(p: Plant) {
  if (p.category === 'mi-jardin')
    return [p.placement && (p.placement === 'interior' ? 'Interior' : 'Exterior'), p.potZone].filter(Boolean).join(' · ');
  if (p.category === 'lugar') return [p.placeName || p.trip, p.country].filter(Boolean).join(' · ');
  return p.location ? new Date(p.location.date).toLocaleDateString('es') : 'Sin ubicación';
}

export default function Album(props: { category: Category; onCategory: (c: Category) => void; onOpen: (id: string) => void; onAdd: () => void }) {
  const { plants } = useStore();
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const list = plants
    .filter((p) => p.category === props.category)
    .filter((p) => !needle || [p.commonName, p.scientificName, p.placeName, p.trip, p.country, p.potZone, p.zone].join(' ').toLowerCase().includes(needle))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <>
      <header className="top">
        <h1>Plantilia</h1>
        <div className="seg">
          {CATEGORIES.map((c) => (
            <button key={c.id} className={c.id === props.category ? 'on' : ''} onClick={() => props.onCategory(c.id)}>
              <CategoryIcon id={c.id} /> {c.label}
              <b>{plants.filter((p) => p.category === c.id).length}</b>
            </button>
          ))}
        </div>
        <input type="search" placeholder="Buscar planta…" value={q} onChange={(e) => setQ(e.target.value)} />
      </header>
      {!list.length && (
        <p className="empty">{needle ? 'No hay coincidencias.' : 'Aún no hay plantas aquí. Toca + para añadir la primera.'}</p>
      )}
      <div className="grid">
        {list.map((p) => (
          <button key={p.id} className="card" onClick={() => props.onOpen(p.id)}>
            <div className="thumb"><PhotoImg path={mainPhoto(p)?.path} alt={plantName(p)} /></div>
            <strong>{plantName(p)}</strong>
            {p.scientificName && <em>{p.scientificName}</em>}
            {subtitle(p) && <span className="badge">{subtitle(p)}</span>}
          </button>
        ))}
      </div>
      <button className="fab" aria-label="Nueva ficha" onClick={props.onAdd}><Plus size={30} /></button>
    </>
  );
}
