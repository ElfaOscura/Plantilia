import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { FolderOpen, Home as HomeIcon, Map, Moon as MoonNav, Images, Sprout } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import ToTop from './components/ToTop';
import Terms from './components/Terms';
import { acceptTerms, termsAccepted } from './lib/legal';
import LocationPromptHost from './components/LocationPrompt';
import CropperHost, { cropSquare } from './components/Cropper';
import { warmUp } from './lib/faces';
import { recoverPending } from './lib/photos';
import { deletePlant, dismissNotice, getPlant, init, isEmpty, newPlant, useStore } from './lib/store';
import Album from './screens/Album';
import Home from './screens/Home';
import Moon from './screens/Moon';
import Detail from './screens/Detail';
import MapScreen from './screens/MapScreen';
import Storage from './screens/Storage';
import View from './screens/View';
import { Category } from './types';

type Tab = 'home' | 'album' | 'map' | 'moon' | 'storage';
const NAV = [
  { id: 'home', label: 'Inicio', Icon: HomeIcon },
  { id: 'album', label: 'Álbum', Icon: Images },
  { id: 'map', label: 'Mapa', Icon: Map },
  { id: 'moon', label: 'Luna', Icon: MoonNav },
  { id: 'storage', label: 'Almacenamiento', Icon: FolderOpen },
] as const;

export default function App() {
  const [ready, setReady] = useState(false);
  const [accepted, setAccepted] = useState(termsAccepted);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('home');
  const [category, setCategory] = useState<Category>('mi-jardin');
  const [openId, setOpenId] = useState<string | null>(null);
  // La ficha se abre en modo lectura; las recién creadas, directamente en edición.
  const [editing, setEditing] = useState(false);
  const [fromView, setFromView] = useState(false);
  const { notice, saveError } = useStore();

  const show = useCallback((id: string) => {
    setEditing(false);
    setFromView(false);
    setOpenId(id);
  }, []);
  const create = useCallback((id: string) => {
    setEditing(true);
    setFromView(false);
    setOpenId(id);
  }, []);

  const start = useCallback(() => {
    setError('');
    init().then(() => setReady(true), (e) => setError(String(e?.message ?? e)));
  }, []);
  useEffect(start, [start]);

  useEffect(() => {
    if (!ready || !accepted) return;
    const t = setTimeout(warmUp, 800);
    return () => clearTimeout(t);
  }, [ready, accepted]);

  const nav = useRef({ openId, tab, editing, fromView });
  nav.current = { openId, tab, editing, fromView };

  const closeDetail = useCallback(() => {
    setOpenId((id) => {
      const p = id ? getPlant(id) : undefined;
      if (p && isEmpty(p)) void deletePlant(p.id);
      return null;
    });
  }, []);

  /** Sale de la edición hacia la ficha, o hacia la lista si no hay nada que mostrar. */
  const finishEditing = useCallback(() => {
    const id = nav.current.openId;
    const p = id ? getPlant(id) : undefined;
    if (!p || isEmpty(p)) return closeDetail();
    setEditing(false);
  }, [closeDetail]);

  /** Flecha atrás: de editar se vuelve a la ficha solo si se llegó desde ella. */
  const goBack = useCallback(() => {
    if (nav.current.editing && nav.current.fromView) finishEditing();
    else closeDetail();
  }, [closeDetail, finishEditing]);

  // Los avisos informativos se cierran solos; los errores de guardado permanecen.
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(dismissNotice, 6000);
    return () => clearTimeout(t);
  }, [notice]);


  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const back = CapApp.addListener('backButton', () => {
      const n = nav.current;
      // La ficha y el visor gestionan primero sus propias capas.
      if (!window.dispatchEvent(new Event('plantilia:back', { cancelable: true }))) return;
      if (n.openId) goBack();
      else if (n.tab !== 'home') setTab('home');
      else void CapApp.exitApp();
    });
    const restored = CapApp.addListener('appRestoredResult', async (r) => {
      if (r.pluginId !== 'Camera' || !r.success) return;
      await init();
      const id = await recoverPending(r.data, cropSquare);
      if (id) create(id);
    });
    return () => {
      void back.then((h) => h.remove());
      void restored.then((h) => h.remove());
    };
  }, [goBack, create]);

  if (error)
    return (
      <div className="splash">
        <h1>No se pudieron abrir tus datos</h1>
        <p>{error}</p>
        <button className="btn primary" onClick={start}>Reintentar</button>
      </div>
    );
  if (!ready)
    return (
      <div className="splash">
        <Sprout className="logo" size={72} />
        <h1>Plantilia</h1>
      </div>
    );

  if (!accepted)
    return (
      <Terms
        onAccept={() => {
          acceptTerms();
          setAccepted(true);
        }}
      />
    );

  return (
    <div className="app">
      <CropperHost />
      <LocationPromptHost />
      {(notice || saveError) && (
        <button className="banner" onClick={dismissNotice}>{saveError || notice}</button>
      )}
      {openId ? (
        editing ? (
          <Detail id={openId} onBack={goBack} onDone={finishEditing} onDeleted={() => setOpenId(null)} />
        ) : (
          <View
            id={openId}
            onBack={closeDetail}
            onEdit={() => {
              setFromView(true);
              setEditing(true);
            }}
          />
        )
      ) : (
        <>
          <main key={tab} className={tab === 'map' ? 'main flush' : 'main'}>
            {tab === 'home' && (
              <Home category={category} onCategory={setCategory} onOpen={create} onMoon={() => setTab('moon')} />
            )}
            {tab === 'album' && (
              <Album
                category={category}
                onCategory={setCategory}
                onOpen={show}
                onAdd={() => create(newPlant(category).id)}
              />
            )}
            {tab === 'map' && <MapScreen onOpen={show} />}
            {tab === 'moon' && <Moon />}
            {tab === 'storage' && <Storage />}
            {tab !== 'map' && <ToTop />}
          </main>
          <nav className="bottom">
            {NAV.map(({ id, label, Icon }) => (
              <button key={id} className={tab === id ? 'on' : ''} aria-current={tab === id} onClick={() => setTab(id)}>
                <Icon size={23} />
                {label}
              </button>
            ))}
          </nav>
        </>
      )}
    </div>
  );
}
