// La luna de hoy, con el mismo cálculo que usa la app.
import { PHASES, moonDay } from '../../src/lib/moon.ts';

const $ = (id) => document.getElementById(id);
const input = $('moondate');
const iso = (d) => new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

function draw(k, waxing) {
  const r = 46, rx = Math.abs(1 - 2 * k) * r;
  // media luna iluminada + elipse del terminador
  const lit = `M50 4A${r} ${r} 0 0 1 50 96A${rx} ${r} 0 0 ${k > 0.5 ? 1 : 0} 50 4Z`;
  $('moonsvg').innerHTML = `<circle cx="50" cy="50" r="${r}" fill="#06120f"/><path d="${lit}" fill="#f6ffe9" ${waxing ? '' : 'transform="matrix(-1 0 0 1 100 0)"'}/><circle cx="50" cy="50" r="${r}" fill="none" stroke="#9fe58c" stroke-width="1.5"/>`;
}

function show(value) {
  const [y, m, d] = value.split('-').map(Number);
  if (!y || y < 1900 || y > 2100) return;
  const day = moonDay(y, m - 1, d);
  const info = PHASES[day.phase];
  draw(day.illumination, day.age < 14.77);
  $('moonname').textContent = info.name;
  $('moonlight').textContent = `${Math.round(day.illumination * 100)} % iluminada`;
  $('moontext').textContent = info.summary;
  $('moongood').textContent = info.good.join(', ');
  $('moonavoid').textContent = info.avoid.join(', ');
}

input.value = iso(new Date());
input.addEventListener('input', () => show(input.value));
show(input.value);
