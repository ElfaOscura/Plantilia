import { Ban, Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import MoonIcon from '../components/MoonIcon';
import { MoonDay, moonDay, nextPhases, PHASES, today } from '../lib/moon';

const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('es', o);
const time = (d: Date) => d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });

function Info({ day }: { day: MoonDay }) {
  const info = PHASES[day.phase];
  return (
    <div className="mooninfo">
      <MoonIcon phase={day.phase} size={88} />
      <h2>{info.name}</h2>
      <p className="stats">
        <span className="badge">Iluminación {Math.round(day.illumination * 100)} %</span>
        <span className="badge">Edad {day.age.toFixed(1)} días</span>
        {day.exact && <span className="badge">Exacta a las {time(day.exact)}</span>}
      </p>
      <h3>Influencia en las plantas</h3>
      <p>{info.summary}</p>
      <ul className="tips good">{info.good.map((t) => <li key={t}><Check size={18} />{t}</li>)}</ul>
      <ul className="tips avoid">{info.avoid.map((t) => <li key={t}><Ban size={18} />Evitar: {t.toLowerCase()}</li>)}</ul>
      <small>Saber popular de la jardinería lunar; la ciencia no ha demostrado este efecto.</small>
    </div>
  );
}

export default function Moon() {
  const now = today();
  const [month, setMonth] = useState(() => new Date(now.date.getFullYear(), now.date.getMonth(), 1));
  const [selected, setSelected] = useState<MoonDay | null>(null);

  const days = useMemo(() => {
    const y = month.getFullYear();
    const m = month.getMonth();
    return Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => moonDay(y, m, i + 1));
  }, [month]);
  const upcoming = useMemo(() => nextPhases(new Date()), [now.date.getTime()]);

  useEffect(() => {
    const back = (e: Event) => {
      if (selected) {
        e.preventDefault();
        setSelected(null);
      }
    };
    window.addEventListener('plantilia:back', back);
    return () => window.removeEventListener('plantilia:back', back);
  }, [selected]);

  const move = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));
  const offset = (month.getDay() + 6) % 7; // la semana empieza en lunes

  return (
    <div>
      <header className="top"><h1>Calendario lunar</h1></header>

      <section>
        <small className="center">Hoy, {fmt(now.date, { weekday: 'long', day: 'numeric', month: 'long' })}</small>
        <Info day={now} />
      </section>

      <section>
        <div className="monthbar">
          <button className="round" aria-label="Mes anterior" onClick={() => move(-1)}><ChevronLeft /></button>
          <h3>{fmt(month, { month: 'long', year: 'numeric' })}</h3>
          <button className="round" aria-label="Mes siguiente" onClick={() => move(1)}><ChevronRight /></button>
        </div>
        <div className="calendar">
          {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => <b key={d}>{d}</b>)}
          {Array.from({ length: offset }, (_, i) => <i key={i} />)}
          {days.map((d) => (
            <button
              key={d.date.getDate()}
              className={[d.date.getTime() === now.date.getTime() ? 'today' : '', d.exact ? 'main-phase' : ''].join(' ')}
              aria-label={`${fmt(d.date, { day: 'numeric', month: 'long' })}: ${PHASES[d.phase].name}`}
              onClick={() => setSelected(d)}
            >
              {d.date.getDate()}
              <MoonIcon phase={d.phase} size={22} />
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3>Próximas fases</h3>
        {upcoming.map((u) => (
          <div key={u.date.getTime()} className="next">
            <MoonIcon phase={u.phase} size={26} />
            <strong>{PHASES[u.phase].name}</strong>
            <span>{fmt(u.date, { day: 'numeric', month: 'short' })} · {time(u.date)}</span>
          </div>
        ))}
      </section>

      {selected && (
        <div className="scrim" onClick={() => setSelected(null)}>
          <div className="sheet tall" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <button className="close" aria-label="Cerrar" onClick={() => setSelected(null)}><X /></button>
            <small>{fmt(selected.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</small>
            <Info day={selected} />
          </div>
        </div>
      )}
    </div>
  );
}
