export type Category = 'mi-jardin' | 'ciudad' | 'lugar';
export type Slot = 'general' | 'detail' | 'flower';

export const CATEGORIES: { id: Category; label: string }[] = [
  { id: 'mi-jardin', label: 'Mi jardín' },
  { id: 'ciudad', label: 'Ciudad' },
  { id: 'lugar', label: 'Lugar' },
];

export const SLOTS: { id: Slot; label: string; file: string }[] = [
  { id: 'general', label: 'Vista general', file: 'general' },
  { id: 'detail', label: 'Detalle', file: 'detalle' },
  { id: 'flower', label: 'Flor', file: 'flor' },
];

export interface GeoPoint {
  lat: number;
  lng: number;
  accuracy?: number;
  /** exif = leída de la foto · gps = ubicación del teléfono · manual = elegida en el mapa */
  source: 'exif' | 'gps' | 'manual';
  date: string;
}

export interface Photo {
  /** Ruta relativa dentro de la carpeta Plantilia */
  path: string;
  originalPath?: string;
  takenAt: string;
}

export interface Plant {
  id: string;
  category: Category;
  commonName: string;
  scientificName: string;
  notes: string;
  placement: '' | 'interior' | 'exterior';
  potZone: string;
  /** Nombre del sitio (categoría "Lugar") */
  placeName: string;
  trip: string;
  country: string;
  route: string;
  /** Barrio o ciudad; se comparte en lugar de las coordenadas */
  zone: string;
  location?: GeoPoint;
  photos: Partial<Record<Slot, Photo>>;
  createdAt: string;
  updatedAt: string;
}
