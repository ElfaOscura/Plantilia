// Consentimiento: Google Tag Manager se carga SOLO si la persona acepta la analítica.
const STORAGE_KEY = 'plantilia_cookies_consent';
const GTM_ID = 'GTM-N3ZTZC2W';
const dialog = document.getElementById('modal-cookies');

// El navegador puede bloquear el almacenamiento; en ese caso se vuelve a preguntar
const read = () => { try { return localStorage.getItem(STORAGE_KEY); } catch { return null; } };
const store = (value) => { try { localStorage.setItem(STORAGE_KEY, value); } catch {} };

let loaded = false;
function loadAnalytics() {
  if (loaded) return;
  loaded = true;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
  window.dataLayer.push({ event: 'consent_update', analytics_storage: 'granted' });
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
  document.head.append(script);
}

function removeAnalyticsCookies() {
  const parts = location.hostname.split('.');
  const domains = ['', ...parts.map((_, i) => `; domain=.${parts.slice(i).join('.')}`)];
  for (const pair of document.cookie.split(';')) {
    const name = pair.split('=')[0].trim();
    if (!/^_(ga|gid|gat)/.test(name)) continue;
    for (const domain of domains) document.cookie = `${name}=; Max-Age=0; path=/${domain}`;
  }
}

function choose(choice) {
  store(choice);
  dialog.close();
  if (choice === 'granted') return loadAnalytics();
  removeAnalyticsCookies();
  if (loaded) location.reload(); // retira el consentimiento: recarga sin Tag Manager
}

if (dialog) {
  // Evita cerrar con Escape si aún no ha elegido
  dialog.addEventListener('cancel', (e) => { if (!read()) e.preventDefault(); });
  document.getElementById('cookies-cerrar').addEventListener('click', () => (read() ? dialog.close() : choose('denied')));
  document.getElementById('cookies-aceptar').addEventListener('click', () => choose('granted'));
  document.getElementById('cookies-rechazar').addEventListener('click', () => choose('denied'));
  for (const el of document.querySelectorAll('[data-cookies-abrir]'))
    el.addEventListener('click', () => { if (!dialog.open) dialog.showModal(); });

  if (read() === 'granted') loadAnalytics();
  // En las páginas legales no se abre solo, para poder leer la política antes de elegir
  else if (!read() && !/(privacidad|terminos)(\.html)?$/.test(location.pathname)) dialog.showModal();
}
