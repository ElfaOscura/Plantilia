import { createLucideIcon, LucideProps } from 'lucide-react';
import { PHASES, PhaseKey } from '../lib/moon';
import { lastLatitude } from '../lib/country';

// Colores fijos por función (no por tema): lo iluminado siempre es claro y la sombra oscura.
const disc = ['circle', { cx: '12', cy: '12', r: '9', fill: 'var(--moon-shade)', key: 'c' }];
const rim = ['circle', { cx: '12', cy: '12', r: '9', key: 'r' }];
const icon = (name: string, d?: string) =>
  createLucideIcon(name, [
    disc,
    ...(d ? [['path', { d, fill: 'var(--moon-lit)', stroke: 'none', key: 'p' }]] : []),
    rim,
  ] as [any, Record<string, string>][]);

// Lucide no incluye las 8 fases: se definen con su mismo sistema (24 px, trazo 2).
const ICONS = {
  new: icon('moon-new'),
  waxingCrescent: icon('moon-waxing-crescent', 'M12 3a9 9 0 0 1 0 18a5 9 0 0 0 0-18z'),
  firstQuarter: icon('moon-first-quarter', 'M12 3a9 9 0 0 1 0 18z'),
  waxingGibbous: icon('moon-waxing-gibbous', 'M12 3a9 9 0 0 1 0 18a5 9 0 0 1 0-18z'),
  full: icon('moon-full', 'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18z'),
  waningGibbous: icon('moon-waning-gibbous', 'M12 3a9 9 0 0 0 0 18a5 9 0 0 0 0-18z'),
  lastQuarter: icon('moon-last-quarter', 'M12 3a9 9 0 0 0 0 18z'),
  waningCrescent: icon('moon-waning-crescent', 'M12 3a9 9 0 0 0 0 18a5 9 0 0 1 0-18z'),
};

export default function MoonIcon({ phase, ...props }: { phase: PhaseKey } & LucideProps) {
  const Icon = ICONS[phase];
  // En el hemisferio sur la Luna se ve invertida.
  const south = lastLatitude() < 0;
  return <Icon aria-label={PHASES[phase].name} style={south ? { transform: 'scaleX(-1)' } : undefined} {...props} />;
}
