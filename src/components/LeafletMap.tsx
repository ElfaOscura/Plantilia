import L from 'leaflet';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Bounds } from '../lib/country';
import { Category, CATEGORIES } from '../types';
import { CATEGORY_ICONS } from './CategoryIcon';
import { useEffect, useRef } from 'react';

const iconHtml = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, renderToStaticMarkup(createElement(CATEGORY_ICONS[c.id], { size: 18, color: '#fff' }))]),
);

export interface Pin {
  id: string;
  lat: number;
  lng: number;
  category: Category;
  title: string;
}

interface Props {
  pins: Pin[];
  selected?: string | null;
  onSelect?: (id: string | null) => void;
  onPick?: (lat: number, lng: number) => void;
  className?: string;
  /** Zona a encuadrar; null = encuadrar los pines; 'wait' = todavía localizando */
  focus?: Bounds | null | 'wait';
  me?: { lat: number; lng: number } | null;
}

export default function LeafletMap({ pins, selected, onSelect, onPick, className, focus = null, me }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const handlers = useRef({ onSelect, onPick });
  handlers.current = { onSelect, onPick };
  const fitKey = pins.map((p) => `${p.id}:${p.lat},${p.lng}`).join('|');

  useEffect(() => {
    const m = L.map(el.current!, { zoomControl: false }).setView([15, -40], 2);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap',
    }).addTo(m);
    m.on('click', (e) => {
      const p = e.latlng.wrap();
      handlers.current.onPick?.(p.lat, p.lng);
      handlers.current.onSelect?.(null);
    });
    map.current = m;
    layer.current = L.layerGroup().addTo(m);
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current!);
    return () => {
      ro.disconnect();
      m.remove();
    };
  }, []);

  useEffect(() => {
    if (focus === 'wait') return;
    if (focus) map.current!.fitBounds(focus, { padding: [12, 12], animate: false });
    else if (pins.length)
      map.current!.fitBounds(L.latLngBounds(pins.map((p) => [p.lat, p.lng])), { padding: [50, 50], maxZoom: 15, animate: false });
  }, [focus, focus ? '' : fitKey]);

  useEffect(() => {
    if (!me) return;
    const dot = L.circleMarker([me.lat, me.lng], { radius: 7, color: '#fff', weight: 3, fillColor: '#1d6fe0', fillOpacity: 1 })
      .bindTooltip('Estás aquí')
      .addTo(map.current!);
    return () => void dot.remove();
  }, [me]);

  useEffect(() => {
    layer.current!.clearLayers();
    for (const p of pins) {
      const on = p.id === selected;
      const size = on ? 46 : 36;
      L.marker([p.lat, p.lng], {
        title: p.title,
        zIndexOffset: on ? 1000 : 0,
        icon: L.divIcon({
          className: '',
          html: `<div class="pin${on ? ' on' : ''}"><span>${iconHtml[p.category]}</span></div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size * 1.2],
        }),
      })
        .on('click', () => handlers.current.onSelect?.(p.id))
        .addTo(layer.current!);
    }
  }, [fitKey, selected]);

  return <div ref={el} className={className} />;
}
