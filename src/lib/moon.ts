import { Body, Illumination, MoonPhase, NextMoonQuarter, SearchMoonPhase, SearchMoonQuarter } from 'astronomy-engine';

export type PhaseKey =
  | 'new' | 'waxingCrescent' | 'firstQuarter' | 'waxingGibbous'
  | 'full' | 'waningGibbous' | 'lastQuarter' | 'waningCrescent';

interface PhaseInfo {
  name: string;
  summary: string;
  good: string[];
  avoid: string[];
}

/** Recomendaciones de la tradición agrícola popular (no comprobadas científicamente). */
export const PHASES: Record<PhaseKey, PhaseInfo> = {
  new: {
    name: 'Luna nueva',
    summary: 'Se considera un momento de reposo: la savia estaría concentrada en las raíces y el crecimiento sería lento.',
    good: ['Quitar malas hierbas', 'Retirar hojas secas', 'Preparar y abonar la tierra'],
    avoid: ['Sembrar semillas', 'Trasplantar plantas delicadas'],
  },
  waxingCrescent: {
    name: 'Creciente',
    summary: 'La savia empezaría a subir hacia tallos y hojas, lo que favorecería el brote.',
    good: ['Sembrar plantas de hoja', 'Trasplantar', 'Regar con regularidad'],
    avoid: ['Podas fuertes'],
  },
  firstQuarter: {
    name: 'Cuarto creciente',
    summary: 'Fase asociada a un crecimiento activo de tallos y follaje.',
    good: ['Sembrar flores y frutos', 'Hacer injertos', 'Sacar esquejes'],
    avoid: ['Podar ramas principales'],
  },
  waxingGibbous: {
    name: 'Gibosa creciente',
    summary: 'La savia estaría en la parte alta de la planta, con mucho vigor antes de la luna llena.',
    good: ['Trasplantar', 'Abonar', 'Sembrar plantas de fruto'],
    avoid: ['Podar en exceso'],
  },
  full: {
    name: 'Luna llena',
    summary: 'La savia alcanzaría su punto más alto en hojas, flores y frutos.',
    good: ['Cosechar frutos jugosos', 'Cortar flores', 'Abonar'],
    avoid: ['Podar', 'Trasplantar'],
  },
  waningGibbous: {
    name: 'Gibosa menguante',
    summary: 'La savia comenzaría a bajar hacia las raíces.',
    good: ['Sembrar raíces y bulbos', 'Trasplantar', 'Cosechar para conservar'],
    avoid: ['Injertar'],
  },
  lastQuarter: {
    name: 'Cuarto menguante',
    summary: 'Con la savia en descenso, las heridas de poda sangrarían menos.',
    good: ['Podar', 'Sembrar zanahoria, rábano o cebolla', 'Controlar plagas'],
    avoid: ['Sembrar plantas de flor'],
  },
  waningCrescent: {
    name: 'Menguante',
    summary: 'Cierre del ciclo: se aprovecha para limpiar y dejar descansar.',
    good: ['Poda de limpieza', 'Deshierbar', 'Añadir compost'],
    avoid: ['Sembrar', 'Trasplantar'],
  },
};

const PRINCIPAL: PhaseKey[] = ['new', 'firstQuarter', 'full', 'lastQuarter'];
const BETWEEN: PhaseKey[] = ['waxingCrescent', 'waxingGibbous', 'waningGibbous', 'waningCrescent'];

export interface MoonDay {
  date: Date;
  phase: PhaseKey;
  /** 0 a 1, calculada a mediodía */
  illumination: number;
  /** Días desde la última luna nueva */
  age: number;
  /** Hora exacta, solo en los días de fase principal */
  exact?: Date;
}

/** Fase del día civil en la zona horaria del teléfono. */
export function moonDay(y: number, m: number, d: number): MoonDay {
  const start = new Date(y, m, d);
  const end = new Date(y, m, d + 1);
  const noon = new Date(y, m, d, 12);
  const a0 = MoonPhase(start);
  const a1 = MoonPhase(end);
  const q1 = Math.floor(a1 / 90);
  let phase: PhaseKey;
  let exact: Date | undefined;
  if (Math.floor(a0 / 90) !== q1) {
    phase = PRINCIPAL[q1];
    exact = SearchMoonPhase(q1 * 90, start, 2)?.date;
  } else phase = BETWEEN[Math.floor(MoonPhase(noon) / 90)];
  const lastNew = SearchMoonPhase(0, noon, -35);
  return {
    date: start,
    phase,
    exact,
    illumination: Illumination(Body.Moon, noon).phase_fraction,
    age: lastNew ? (noon.getTime() - lastNew.date.getTime()) / 86400000 : 0,
  };
}

export const today = () => {
  const n = new Date();
  return moonDay(n.getFullYear(), n.getMonth(), n.getDate());
};

export function nextPhases(from: Date): { phase: PhaseKey; date: Date }[] {
  let q = SearchMoonQuarter(from);
  const out = [];
  for (let i = 0; i < 4; i++) {
    out.push({ phase: PRINCIPAL[q.quarter], date: q.time.date });
    q = NextMoonQuarter(q);
  }
  return out;
}
