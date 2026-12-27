import { Download, Share2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { platform } from '../lib/native';
import { makeShareImage } from '../lib/shareImage';
import { downloadImage, sharePlant } from '../lib/sharePlant';
import { notify } from '../lib/store';
import { Plant } from '../types';

/** Vista previa de la imagen antes de enviarla. */
export default function ShareCard({ plant, photo, onClose }: { plant: Plant; photo?: string; onClose: () => void }) {
  const [image, setImage] = useState<Blob | null>(null);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    let made = '';
    makeShareImage(plant, photo).then(
      (blob) => {
        if (!alive) return;
        made = URL.createObjectURL(blob);
        setImage(blob);
        setUrl(made);
      },
      () => alive && setError('No se pudo crear la imagen.'),
    );
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [plant, photo]);

  useEffect(() => {
    const back = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    window.addEventListener('plantilia:back', back);
    return () => window.removeEventListener('plantilia:back', back);
  }, [onClose]);

  return (
    <div className="viewer sharecard" role="dialog" aria-modal="true" aria-label="Compartir ficha">
      {url ? <img src={url} alt="Imagen para compartir" /> : <p className="ph">{error || 'Creando imagen…'}</p>}
      {plant.category !== 'mi-jardin' && plant.location && <small>La imagen y el texto incluyen la ubicación.</small>}
      <div className="row">
        <button className="btn" onClick={onClose}><X size={20} /> Cerrar</button>
        {platform === 'web' && (
          <button className="btn" disabled={!image} onClick={() => downloadImage(image!)}><Download size={20} /> Descargar</button>
        )}
        <button
          className="btn primary"
          disabled={!image}
          onClick={async () => {
            const message = await sharePlant(plant, image!);
            if (message) notify(message);
          }}
        >
          <Share2 size={20} /> Compartir
        </button>
      </div>
    </div>
  );
}
