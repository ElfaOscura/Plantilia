import { MapPinOff, RefreshCw, Settings } from 'lucide-react';
import { useEffect, useSyncExternalStore } from 'react';
import { currentLocation, LocationError } from '../lib/geo';
import { Native, platform } from '../lib/native';
import { GeoPoint } from '../types';

interface Request {
  error: LocationError;
  done: (retry: boolean) => void;
}

let request: Request | null = null;
const listeners = new Set<() => void>();
const publish = (r: Request | null) => {
  request = r;
  listeners.forEach((l) => l());
};

const ask = (error: LocationError) =>
  new Promise<boolean>((resolve) => {
    request?.done(false);
    publish({
      error,
      done: (retry) => {
        publish(null);
        resolve(retry);
      },
    });
  });

/** Ubicación para una ficha: si falla, pide activarla y permite reintentar. */
export async function registerLocation(): Promise<GeoPoint> {
  for (;;) {
    try {
      return await currentLocation();
    } catch (e) {
      if (!(await ask(e as LocationError))) {
        throw new Error('Ubicación no guardada. Puedes activarla y tocar "Usar mi ubicación", o marcar el punto en el mapa.');
      }
    }
  }
}

const HELP = {
  ios: 'En Ajustes › Privacidad y seguridad › Localización, activa la localización y permite a Plantilia usarla. Luego vuelve y toca Reintentar.',
  web: 'Activa la ubicación del dispositivo y permítela en el icono junto a la dirección del navegador. Luego toca Reintentar.',
};

export default function LocationPromptHost() {
  const current = useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => request,
  );
  useEffect(() => {
    if (!current) return;
    const back = (e: Event) => {
      e.preventDefault();
      current.done(false);
    };
    window.addEventListener('plantilia:back', back);
    return () => window.removeEventListener('plantilia:back', back);
  }, [current]);

  if (!current) return null;
  return (
    <div className="scrim top-layer">
      <div className="sheet" role="alertdialog" aria-modal="true" aria-label="Activa la ubicación">
        <MapPinOff size={44} className="gold center-icon" />
        <h2>Activa la ubicación</h2>
        <p>{current.error.message}</p>
        {platform !== 'android' && <small>{HELP[platform === 'ios' ? 'ios' : 'web']}</small>}
        {platform === 'android' && (
          <button className="btn big" onClick={() => void Native.openSettings({ target: current.error.target })}>
            <Settings size={20} /> Abrir ajustes
          </button>
        )}
        <button className="btn primary big" onClick={() => current.done(true)}><RefreshCw size={20} /> Reintentar</button>
        <button className="btn big" onClick={() => current.done(false)}>Ahora no</button>
      </div>
    </div>
  );
}
