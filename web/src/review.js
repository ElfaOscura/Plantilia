// Modal con el formulario de opinión. Sin JavaScript, el botón abre el formulario en otra pestaña.
const dialog = document.getElementById('modal-opinion');
const frame = dialog.querySelector('iframe');

document.getElementById('opinar').addEventListener('click', (e) => {
  if (!dialog.showModal || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  if (!frame.src) frame.src = frame.dataset.src; // Google se carga solo si alguien lo pide
  dialog.showModal();
});
document.getElementById('cerrar-opinion').addEventListener('click', () => dialog.close());
// Un clic en el fondo oscuro también cierra
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
