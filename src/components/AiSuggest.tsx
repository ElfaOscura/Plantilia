import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { aiConsent, bridgeUrl, giveAiConsent, suggestSpecies, Suggestion } from '../lib/ai';
import { updatePlant } from '../lib/store';
import { Plant } from '../types';

export default function AiSuggest({ plant }: { plant: Plant }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [results, setResults] = useState<Suggestion[]>([]);
  const hasPhoto = Object.keys(plant.photos).length > 0;

  const ask = async () => {
    setMessage('');
    setResults([]);
    if (!bridgeUrl()) return setMessage('Primero configura el puente: Inicio → engranaje → Puente de IA.');
    if (!aiConsent()) {
      if (!confirm('La foto de la planta se enviará por internet a Pl@ntNet para identificarla. No se envía tu ubicación. ¿Continuar?')) return;
      giveAiConsent();
    }
    setBusy(true);
    try {
      const found = await suggestSpecies(plant);
      setResults(found);
      if (!found.length) setMessage('No se reconoció la especie. Prueba con una foto más cercana de la flor o la hoja.');
    } catch (e: any) {
      setMessage(e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  };

  const choose = (s: Suggestion) => {
    void updatePlant(plant.id, {
      scientificName: s.scientific,
      // El nombre común que ya escribiste no se reemplaza.
      ...(plant.commonName.trim() || !s.common ? {} : { commonName: s.common }),
    });
    setResults([]);
    setMessage('Nombre guardado. Verifícalo: la IA puede equivocarse.');
  };

  return (
    <div className="ai">
      <button type="button" className="btn big" disabled={busy || !hasPhoto} onClick={ask}>
        <Sparkles size={20} /> {busy ? 'Consultando…' : 'Sugerir con IA'}
      </button>
      {message && <p className="hint" role="status">{message}</p>}
      {results.map((s) => (
        <button type="button" key={s.scientific} className="suggestion" onClick={() => choose(s)}>
          <span>
            <em>{s.scientific}</em>
            {s.common && <small>{s.common}</small>}
          </span>
          <b>{Math.round(s.score * 100)} %</b>
        </button>
      ))}
      {results.length > 0 && <small>Resultados de Pl@ntNet. No los uses para decidir si una planta es comestible o medicinal.</small>}
    </div>
  );
}
