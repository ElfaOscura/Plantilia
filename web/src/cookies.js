const STORAGE_KEY = 'plantilia_cookies_consent';
const dialog = document.getElementById('modal-cookies');

function applyConsent(value) {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({
    event: 'consent_update',
    analytics_storage: value === 'granted' ? 'granted' : 'denied',
  });
}

function openModal() {
  if (!dialog || dialog.open) return;
  dialog.showModal();
  window.lucide?.createIcons?.({ root: dialog });
}

function saveChoice(choice) {
  localStorage.setItem(STORAGE_KEY, choice);
  applyConsent(choice);
  dialog?.close();
}

if (dialog) {
  // Evita cerrar con ESC si aún no ha elegido
  dialog.addEventListener('cancel', (e) => {
    if (!localStorage.getItem(STORAGE_KEY)) e.preventDefault();
  });

  document.getElementById('cookies-cerrar')?.addEventListener('click', () => {
    if (!localStorage.getItem(STORAGE_KEY)) {
      saveChoice('denied');
    } else {
      dialog.close();
    }
  });

  document.getElementById('cookies-aceptar')?.addEventListener('click', () => saveChoice('granted'));
  document.getElementById('cookies-rechazar')?.addEventListener('click', () => saveChoice('denied'));

  document.querySelectorAll('[data-cookies-abrir]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      openModal();
    });
  });

  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    applyConsent(saved);
  } else {
    openModal();
  }
}