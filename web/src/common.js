import '@fontsource/baloo-2/600.css';
import '@fontsource/baloo-2/800.css';
import '@fontsource-variable/figtree';
import './style.css';
import {
  createIcons, ArrowUp, Camera, ChevronDown, ChevronLeft, ChevronRight, Download, Flower2, Leaf, Mail, MapPinned,
  Menu, Moon, ScanSearch, Share2, ShieldCheck, Smartphone, Sprout, TreeDeciduous, X,
} from 'lucide';
import { APK_URL, EMAIL, OWNER, REPO } from './config.js';

createIcons({
  icons: { ArrowUp, Camera, ChevronDown, ChevronLeft, ChevronRight, Download, Flower2, Leaf, Mail, MapPinned, Menu, Moon, ScanSearch, Share2, ShieldCheck, Smartphone, Sprout, TreeDeciduous, X },
  attrs: { 'aria-hidden': 'true' },
});

for (const a of document.querySelectorAll('[data-apk]')) a.href = APK_URL;
for (const a of document.querySelectorAll('[data-mail]')) a.href = `mailto:${EMAIL}?subject=Plantilia`;
for (const e of document.querySelectorAll('[data-email]')) e.textContent = EMAIL;
for (const e of document.querySelectorAll('[data-owner]')) e.textContent = OWNER;
for (const a of document.querySelectorAll('[data-repo]')) a.href = `https://github.com/${REPO}`;

// Menú móvil: se cierra al elegir un enlace, tocar fuera o pulsar Escape
const menu = document.getElementById('menu');
document.addEventListener('click', (e) => {
  if (menu?.open && (!menu.contains(e.target) || e.target.closest('a'))) menu.open = false;
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !menu?.open) return;
  menu.open = false;
  menu.querySelector('summary').focus();
});

// Marca en el menú la sección que se está viendo
const links = [...document.querySelectorAll('.navlink')];
const sections = [...document.querySelectorAll('main > section[id]')];
const markSection = () => {
  const visible = sections.filter((s) => !s.hidden);
  const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
  const current = atEnd ? visible.at(-1) : visible.findLast((s) => s.getBoundingClientRect().top <= innerHeight * 0.35);
  for (const a of links) {
    if (current && a.hash === `#${current.id}`) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  }
};
addEventListener('scroll', markSection, { passive: true });
addEventListener('resize', markSection);
markSection();

// Opiniones aparece en el menú cuando la sección recibe datos
const reviews = document.getElementById('opiniones');
if (reviews) {
  new MutationObserver((_, observer) => {
    if (reviews.hidden) return;
    for (const li of document.querySelectorAll('[data-opiniones]')) li.hidden = false;
    if (location.hash === '#opiniones') reviews.scrollIntoView();
    markSection();
    observer.disconnect();
  }).observe(reviews, { attributeFilter: ['hidden'] });
}

// Volver arriba
const top = document.getElementById('totop');
const onScroll = () => top?.classList.toggle('show', scrollY > 600);
addEventListener('scroll', onScroll, { passive: true });
onScroll();
top?.addEventListener('click', () => scrollTo({ top: 0 })); // suave según CSS

// Aparición de secciones. Sin JavaScript o sin animaciones, todo se ve igual.
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const io = new IntersectionObserver((list) => {
    for (const x of list) if (x.isIntersecting) { x.target.classList.remove('wait'); io.unobserve(x.target); }
  }, { rootMargin: '0px 0px -8% 0px' });
  for (const el of document.querySelectorAll('.reveal')) {
    if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('wait'); io.observe(el); }
  }
}
