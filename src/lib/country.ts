import { geoArea, geoContains } from 'd3-geo';

export type Bounds = [[number, number], [number, number]];
export interface Country {
  name: string;
  bounds: Bounds;
}

const LAT = 'plantilia.lat';
export const lastLatitude = () => {
  try {
    return Number(localStorage.getItem(LAT)) || 0;
  } catch {
    return 0;
  }
};
export const rememberLatitude = (lat: number) => {
  try {
    localStorage.setItem(LAT, String(lat));
  } catch {
    /* sin almacenamiento del navegador */
  }
};

type Ring = [number, number][];
type Box = { s: number; w: number; n: number; e: number };

/** Caja de un polígono, con longitudes continuas respecto a `ref` (antimeridiano). */
function box(ring: Ring, ref: number): Box {
  const b = { s: 90, n: -90, w: Infinity, e: -Infinity };
  for (const [lng, lat] of ring) {
    const x = ref + ((((lng - ref) % 360) + 540) % 360) - 180;
    b.s = Math.min(b.s, lat);
    b.n = Math.max(b.n, lat);
    b.w = Math.min(b.w, x);
    b.e = Math.max(b.e, x);
  }
  return b;
}
const touches = (a: Box, b: Box, pad: number) => a.s <= b.n + pad && a.n >= b.s - pad && a.w <= b.e + pad && a.e >= b.w - pad;

/** Identifica el país sin conexión a partir de un mapa incluido en la app. */
export async function countryAt(lat: number, lng: number): Promise<Country | null> {
  const [topo, { feature }, iso] = await Promise.all([
    import('world-atlas/countries-50m.json'),
    import('topojson-client'),
    import('i18n-iso-countries'),
  ]);
  const data = topo.default as any;
  const features = (feature(data, data.objects.countries) as any).features as any[];
  let found = features.find((f) => geoContains(f, [lng, lat]));
  if (!found) {
    // Costas simplificadas: se acepta el país más cercano (hasta ~1°).
    let best = 1;
    for (const f of features) {
      for (const [x, y] of (f.geometry.coordinates as any[]).flat(f.geometry.type === 'MultiPolygon' ? 2 : 1)) {
        const d = Math.hypot((x - lng) * Math.cos((lat * Math.PI) / 180), y - lat);
        if (d < best) {
          best = d;
          found = f;
        }
      }
    }
  }
  if (!found) return null;

  const polys: any[] = found.geometry.type === 'MultiPolygon' ? found.geometry.coordinates : [found.geometry.coordinates];
  const parts = polys.map((c) => ({ area: geoArea({ type: 'Polygon', coordinates: c }), coords: c, box: box(c[0], lng) }));
  const largest = parts.reduce((a, b) => (b.area > a.area ? b : a));
  const here: Box = { s: lat, n: lat, w: lng, e: lng };
  // Territorio principal; si la persona está lejos (p. ej. Hawái), la zona donde se encuentra.
  const anchor = touches(largest.box, here, 5)
    ? largest
    : (parts.find((p) => geoContains({ type: 'Polygon', coordinates: p.coords }, [lng, lat])) ?? largest);
  const near = parts.filter((p) => touches(p.box, anchor.box, 5)).map((p) => p.box);

  const alpha2 = found.id ? iso.default.numericToAlpha2(found.id) : undefined;
  const name = (alpha2 && new Intl.DisplayNames(['es'], { type: 'region' }).of(alpha2)) || found.properties.name;
  return {
    name,
    bounds: [
      [Math.min(...near.map((b) => b.s)), Math.min(...near.map((b) => b.w))],
      [Math.max(...near.map((b) => b.n)), Math.max(...near.map((b) => b.e))],
    ],
  };
}
