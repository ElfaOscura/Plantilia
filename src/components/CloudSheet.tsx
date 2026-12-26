import { Cloud, CloudUpload, ExternalLink, HardDrive, Package, Share2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CLOUD_HINT, Provider, PROVIDERS } from '../lib/cloud';
import { platform } from '../lib/native';

const ICONS = { drive: HardDrive, icloud: Cloud, dropbox: Package, onedrive: CloudUpload, other: Share2 };

interface Props {
  onClose: () => void;
  onChoose: (p: Provider) => Promise<boolean>;
}

export default function CloudSheet({ onClose, onChoose }: Props) {
  const [link, setLink] = useState<{ url: string; label: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const back = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    window.addEventListener('plantilia:back', back);
    return () => window.removeEventListener('plantilia:back', back);
  }, [onClose]);

  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet tall" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <button className="close" aria-label="Cerrar" onClick={onClose}><X /></button>
        <h2>Subir respaldo a la nube</h2>
        <small>{CLOUD_HINT}</small>
        {PROVIDERS.map((p) => {
          const Icon = ICONS[p.id];
          return (
            <button
              key={p.id}
              className="btn big"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setLink(null);
                const ok = await onChoose(p.id);
                setBusy(false);
                if (!ok || platform !== 'web') onClose();
                else if (p.web) setLink({ url: p.web, label: p.label });
              }}
            >
              <Icon size={20} /> {p.label}
            </button>
          );
        })}
        {link && (
          <a className="btn primary big" href={link.url} target="_blank" rel="noreferrer">
            <ExternalLink size={20} /> Abrir {link.label}
          </a>
        )}
      </div>
    </div>
  );
}
