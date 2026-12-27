import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { GeoPoint } from '../types';

export class LocationError extends Error {
  /** Qué ajustes del teléfono resuelven el problema */
  target: 'location' | 'app';
  constructor(message: string, target: 'location' | 'app') {
    super(message);
    this.target = target;
  }
}

const DENIED = 'La app no tiene permiso de ubicación. Actívalo para registrar el lugar de la planta.';
const OFF = 'La ubicación del teléfono está apagada. Actívala para registrar el lugar de la planta.';

function explain(e: any): LocationError {
  if (e instanceof LocationError) return e;
  const code = String(e?.code ?? '');
  if (code === '1' || code === 'OS-PLUG-GLOC-0003') return new LocationError(DENIED, 'app');
  if (/GLOC-00(07|09|17)$/.test(code) || /not enabled|disabled/i.test(e?.message ?? '')) return new LocationError(OFF, 'location');
  return new LocationError('No se pudo obtener la ubicación. Comprueba que esté activada y vuelve a intentarlo.', 'location');
}

export async function currentLocation(): Promise<GeoPoint> {
  try {
    if (Capacitor.isNativePlatform()) {
      // Con el GPS apagado estas llamadas fallan; en Android el sistema ofrece encenderlo.
      let perm = await Geolocation.checkPermissions().catch(() => null);
      if (perm?.location !== 'granted' && perm?.coarseLocation !== 'granted') {
        perm = await Geolocation.requestPermissions();
        if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') throw new LocationError(DENIED, 'app');
      }
    }
    const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 });
    return {
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      accuracy: Math.round(pos.coords.accuracy),
      source: 'gps',
      date: new Date().toISOString(),
    };
  } catch (e) {
    throw explain(e);
  }
}
