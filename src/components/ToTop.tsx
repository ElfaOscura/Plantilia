import { ArrowUp } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

/** Botón para volver arriba. Va como último hijo del contenedor con desplazamiento (.main). */
export default function ToTop() {
  const anchor = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const scroller = anchor.current!.closest('.main')!;
    const onScroll = () => setShow(scroller.scrollTop > 300);
    onScroll();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => scroller.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div ref={anchor} className="totop">
      {show && (
        <button type="button" aria-label="Volver arriba" onClick={() => anchor.current!.closest('.main')!.scrollTo({ top: 0, behavior: 'smooth' })}>
          <ArrowUp size={24} />
        </button>
      )}
    </div>
  );
}
