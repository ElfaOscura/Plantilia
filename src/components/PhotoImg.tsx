import { Sprout } from 'lucide-react';
import { useEffect, useState } from 'react';
import { displayUrl } from '../lib/fs';

export default function PhotoImg({ path, alt }: { path?: string; alt: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let alive = true;
    let url = '';
    setSrc('');
    if (path)
      displayUrl(path).then(
        (u) => {
          url = u;
          if (alive) setSrc(u);
          else if (u.startsWith('blob:')) URL.revokeObjectURL(u);
        },
        () => {},
      );
    return () => {
      alive = false;
      if (url.startsWith('blob:')) URL.revokeObjectURL(url);
    };
  }, [path]);
  return src ? <img src={src} alt={alt} loading="lazy" /> : <div className="ph" aria-label={alt}><Sprout size={32} /></div>;
}
