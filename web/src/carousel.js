// Carrusel de Funciones. Se desliza con el dedo aun sin JavaScript; esto añade los controles.
const track = document.getElementById('pista');
const dots = [...document.querySelectorAll('.dot')];
const count = track.children.length;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const index = () => Math.round(track.scrollLeft / track.clientWidth);

const go = (i) => track.scrollTo({
  left: ((i + count) % count) * track.clientWidth, // del último vuelve al primero
  behavior: still.matches ? 'auto' : 'smooth',
});

document.getElementById('anterior').addEventListener('click', () => go(index() - 1));
document.getElementById('siguiente').addEventListener('click', () => go(index() + 1));
dots.forEach((dot, i) => dot.addEventListener('click', () => go(i)));

track.addEventListener('scroll', () => {
  const now = index();
  dots.forEach((dot, i) => {
    if (i === now) dot.setAttribute('aria-current', 'true');
    else dot.removeAttribute('aria-current');
  });
}, { passive: true });

document.getElementById('controles').hidden = false;
