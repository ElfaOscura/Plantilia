/**
 * Puente Plantilia -> Pl@ntNet (Cloudflare Workers).
 * La clave vive en el secreto PLANTNET_KEY y nunca llega a la app.
 */
const APP_ORIGINS = ['https://localhost', 'capacitor://localhost', 'http://localhost', 'http://localhost:5173', 'http://localhost:4173'];
const MAX_BYTES = 2 * 1024 * 1024;
const PER_MINUTE = 10;
// Freno sencillo por IP (orientativo: cada instancia de Cloudflare lleva su propia cuenta).
const hits = new Map();

function limited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60000);
  recent.push(now);
  if (hits.size > 5000) hits.clear();
  hits.set(ip, recent);
  return recent.length > PER_MINUTE;
}

// ─── Nombre de la zona (GET /zona) ──────────────────────────────────
// Servicio público de OpenStreetMap. Condiciones obligatorias:
// https://operations.osmfoundation.org/policies/nominatim/
// (máx. 1 consulta/s entre todos los usuarios, identificarse, caché, atribución,
// nada de consultas masivas). Para apagarlo sin actualizar la app, crea en
// Cloudflare la variable ZONAS con el valor off.
const AGENT = 'Plantilia/1.0 (+https://plantilia-puente.elfadesigns.workers.dev)';
const zones = new Map();
let nextCall = 0;

async function zone(url, env, reply) {
  const lat = Number(url.searchParams.get('lat') || NaN);
  const lon = Number(url.searchParams.get('lon') || NaN);
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return reply(400, { error: 'Coordenadas no válidas.' });
  if (env.ZONAS === 'off') return reply(503, { error: 'Nombres de zona desactivados.' });

  // Tres decimales (unos 100 m): suficiente para un barrio y no revela el punto exacto.
  const key = `${lat.toFixed(3)},${lon.toFixed(3)}`;
  if (zones.has(key)) return reply(200, { zone: zones.get(key) });

  const wait = nextCall - Date.now();
  if (wait > 5000) return reply(429, { error: 'Demasiadas consultas. Espera un momento.' });
  nextCall = Math.max(Date.now(), nextCall) + 1100;
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));

  const target = new URL('https://nominatim.openstreetmap.org/reverse');
  const [la, lo] = key.split(',');
  for (const [k, v] of Object.entries({ format: 'jsonv2', lat: la, lon: lo, zoom: '14', 'accept-language': 'es' })) {
    target.searchParams.set(k, v);
  }
  let data;
  try {
    const response = await fetch(target, { headers: { 'User-Agent': AGENT } });
    if (!response.ok) return reply(502, { error: 'El servicio de mapas no respondió.' });
    data = await response.json();
  } catch {
    return reply(502, { error: 'El servicio de mapas no responde.' });
  }
  const a = data.address || {};
  const area = a.neighbourhood || a.suburb || a.quarter || a.village || a.hamlet || a.city_district;
  const city = a.city || a.town || a.municipality || a.county;
  const parts = [...new Set([area, city].filter(Boolean))];
  if (parts.length < 2 && a.state && !parts.includes(a.state)) parts.push(a.state);
  const name = parts.join(', ');
  if (zones.size > 2000) zones.clear();
  zones.set(key, name);
  return reply(200, { zone: name });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const extra = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
    const allowed = [...APP_ORIGINS, ...extra].includes(origin);
    const headers = {
      'Content-Type': 'application/json',
      Vary: 'Origin',
      ...(allowed ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST' } : {}),
    };
    const reply = (status, body) => new Response(JSON.stringify(body), { status, headers });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const url0 = new URL(request.url);
    if (request.method === 'GET' && url0.pathname === '/zona') {
      if (!allowed) return reply(403, { error: 'Origen no permitido.' });
      if (limited(request.headers.get('CF-Connecting-IP') || '')) return reply(429, { error: 'Demasiadas consultas. Espera un minuto.' });
      return zone(url0, env, reply);
    }
    if (request.method !== 'POST') return reply(405, { error: 'Solo se admite POST.' });
    if (!allowed) return reply(403, { error: 'Origen no permitido.' });
    if (!env.PLANTNET_KEY) return reply(500, { error: 'Falta el secreto PLANTNET_KEY en el puente.' });
    if (limited(request.headers.get('CF-Connecting-IP') || '')) return reply(429, { error: 'Demasiadas consultas. Espera un minuto.' });
    if (Number(request.headers.get('Content-Length') || 0) > MAX_BYTES) return reply(413, { error: 'La foto es demasiado grande.' });

    let image, organ;
    try {
      const form = await request.formData();
      image = form.get('image');
      organ = form.get('organ') === 'flower' ? 'flower' : 'auto';
    } catch {
      return reply(400, { error: 'Solicitud no válida.' });
    }
    if (!image || typeof image === 'string' || image.type !== 'image/jpeg' || image.size > MAX_BYTES) {
      return reply(400, { error: 'Envía una foto JPEG de menos de 2 MB.' });
    }

    const body = new FormData();
    body.append('organs', organ);
    body.append('images', image, 'planta.jpg');
    const url = new URL('https://my-api.plantnet.org/v2/identify/all');
    url.searchParams.set('api-key', env.PLANTNET_KEY);
    url.searchParams.set('lang', 'es');
    url.searchParams.set('nb-results', '3');

    let response;
    try {
      response = await fetch(url, { method: 'POST', body });
    } catch {
      return reply(502, { error: 'Pl@ntNet no responde. Inténtalo más tarde.' });
    }
    // Pl@ntNet responde 404 cuando no reconoce ninguna especie.
    if (response.status === 404) return reply(200, { results: [] });
    if (response.status === 429) return reply(429, { error: 'Se agotaron las consultas de hoy.' });
    if (response.status === 401 || response.status === 403) return reply(502, { error: 'Pl@ntNet rechazó la clave del puente.' });
    if (!response.ok) return reply(502, { error: `Pl@ntNet devolvió un error (${response.status}).` });

    const data = await response.json();
    const results = (data.results || []).slice(0, 3).map((r) => ({
      scientific: r.species?.scientificNameWithoutAuthor || '',
      common: r.species?.commonNames?.[0] || '',
      score: r.score || 0,
    }));
    return reply(200, { results: results.filter((r) => r.scientific) });
  },
};
