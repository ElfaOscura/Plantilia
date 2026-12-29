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

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const extra = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
    const allowed = [...APP_ORIGINS, ...extra].includes(origin);
    const headers = {
      'Content-Type': 'application/json',
      Vary: 'Origin',
      ...(allowed ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST' } : {}),
    };
    const reply = (status, body) => new Response(JSON.stringify(body), { status, headers });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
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
