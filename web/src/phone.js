// Teléfono 3D solo con CSS: gira sin llegar a mostrar la espalda.
const MAX_Y = 38, MAX_X = 14;
const stage = document.getElementById('stage');
const phone = document.getElementById('phone');
const screen = document.getElementById('screen');
const clamp = (v, m) => Math.max(-m, Math.min(m, v));

// Canto del teléfono: capas apiladas
for (let i = 1; i <= 14; i++) {
  const s = document.createElement('div');
  s.className = 'slab';
  s.style.transform = `translateZ(${-i}px)`;
  phone.prepend(s);
}

let ry = -22, rx = 4, start = null, touched = false;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const paint = () => (phone.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`);
paint();

stage.addEventListener('pointerdown', (e) => {
  touched = true;
  start = { x: e.clientX, y: e.clientY, ry, rx };
  stage.setPointerCapture(e.pointerId);
});
stage.addEventListener('pointermove', (e) => {
  if (!start) return;
  ry = clamp(start.ry + (e.clientX - start.x) * 0.35, MAX_Y);
  rx = clamp(start.rx - (e.clientY - start.y) * 0.15, MAX_X);
  paint();
});
for (const ev of ['pointerup', 'pointercancel']) stage.addEventListener(ev, () => (start = null));
stage.addEventListener('keydown', (e) => {
  const d = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key];
  if (!d) return;
  e.preventDefault();
  touched = true;
  ry = clamp(ry + d[0], MAX_Y);
  rx = clamp(rx + d[1], MAX_X);
  paint();
});

// Vaivén suave hasta que alguien lo toque
if (!still) {
  const sway = (t) => {
    if (touched) return;
    ry = -8 - Math.cos(t / 1800) * 16;
    paint();
    requestAnimationFrame(sway);
  };
  requestAnimationFrame(sway);
}

const tabs = [...document.querySelectorAll('[data-shot]')];
for (const b of tabs)
  b.addEventListener('click', () => {
    screen.src = b.dataset.shot;
    screen.alt = `Pantalla de Plantilia: ${b.textContent.trim()}`;
    for (const o of tabs) o.setAttribute('aria-pressed', String(o === b));
  });
