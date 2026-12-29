import { Dots } from './Loader';
import { Sprout } from 'lucide-react';
import { useEffect, useState } from 'react';
import { displayUrl } from '../lib/fs';

export default function PhotoImg({ path, alt }: { path?: string; alt: string }) {
  const [src, setSrc] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    let url = '';
    setSrc('');
    setFailed(false);
    if (path)
      displayUrl(path).then(
        (u) => {
          url = u;
          if (alive) setSrc(u);
          else if (u.startsWith('blob:')) URL.revokeObjectURL(u);
        },
        () => alive && setFailed(true),
      );
    return () => {
      alive = false;
      if (url.startsWith('blob:')) URL.revokeObjectURL(url);
    };
  }, [path]);
  if (src) return <img src={src} alt={alt} loading="lazy" />;
  return <div className="ph" aria-label={alt}>{path && !failed ? <Dots /> : <Sprout size={32} />}</div>;
}
