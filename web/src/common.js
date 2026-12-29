import '@fontsource/baloo-2/600.css';
import '@fontsource/baloo-2/800.css';
import '@fontsource-variable/figtree';
import './style.css';
import {
  createIcons, ArrowUp, Camera, ChevronDown, Download, Flower2, Leaf, Mail, MapPinned,
  Moon, ScanSearch, Share2, ShieldCheck, Smartphone, Sprout, TreeDeciduous,
} from 'lucide';
import { APK_URL, EMAIL, OWNER, REPO } from './config.js';

createIcons({
  icons: { ArrowUp, Camera, ChevronDown, Download, Flower2, Leaf, Mail, MapPinned, Moon, ScanSearch, Share2, ShieldCheck, Smartphone, Sprout, TreeDeciduous },
  attrs: { 'aria-hidden': 'true' },
});

for (const a of document.querySelectorAll('[data-apk]')) a.href = APK_URL;
for (const a of document.querySelectorAll('[data-mail]')) a.href = `mailto:${EMAIL}?subject=Plantilia`;
for (const e of document.querySelectorAll('[data-email]')) e.textContent = EMAIL;
for (const e of document.querySelectorAll('[data-owner]')) e.textContent = OWNER;
for (const a of document.querySelectorAll('[data-repo]')) a.href = `https://github.com/${REPO}`;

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
