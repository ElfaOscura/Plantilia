import Loader from '../components/Loader';
import { FileArchive, FolderOpen, RefreshCw, Stethoscope, X } from 'lucide-react';
import { CloudUpload } from 'lucide-react';
import CloudSheet from '../components/CloudSheet';
import { Provider, sendToCloud } from '../lib/cloud';
import { useCallback, useEffect, useState } from 'react';
import { formatSize } from '../lib/bytes';
import { getUri, remove, walk, Entry } from '../lib/fs';
import { Native, platform, shareStoredFile } from '../lib/native';
import { legacyCount, optimizeOld } from '../lib/optimize';
import { CheckReport, FOLDERS, reindex, removeBrokenRefs, useStore } from '../lib/store';
import { exportZip, importZip } from '../lib/zip';

export default function Storage() {
  const { plants } = useStore();
  const [uri, setUri] = useState('');
  const [files, setFiles] = useState<Entry[]>([]);
  const [folder, setFolder] = useState('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [report, setReport] = useState<CheckReport | null>(null);
  // null = cerrado; '' = crear un ZIP nuevo; ruta = subir un respaldo existente
  const [cloud, setCloud] = useState<string | null>(null);
  const closeCloud = useCallback(() => setCloud(null), []);

  const refresh = useCallback(async () => {
    setUri(await getUri());
    setFiles(await walk());
    if (platform === 'android') setFolder((await Native.getFolder()).name);
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const run = async (label: string, job: () => Promise<string>) => {
    setBusy(label);
    setMsg('');
    try {
      setMsg(await job());
    } catch (e: any) {
      if (!/cancel/i.test(e?.message ?? '')) setMsg(`Error: ${e?.message ?? e}`);
    } finally {
      setBusy('');
      await refresh();
    }
  };

  const upload = async (provider: Provider) => {
    let ok = false;
    await run('Preparando respaldo…', async () => {
      let rel = cloud!;
      if (!rel) {
        rel = (await exportZip(plants)).rel;
        // Se reutiliza si hay que elegir otro servicio.
        setCloud(rel);
      }
      const message = await sendToCloud(provider, rel, rel.slice(8));
      ok = true;
      return message;
    });
    return ok;
  };

  const sum = (list: Entry[]) => list.reduce((n, f) => n + f.size, 0);
  const backups = files.filter((f) => f.rel.startsWith('backups/') && f.rel.endsWith('.zip')).sort((a, b) => b.rel.localeCompare(a.rel));
  const shownPath = platform === 'ios' ? 'Archivos › En mi iPhone › Plantilia › Plantilia' : decodeURIComponent(uri.replace(/^file:\/\//, ''));

  return (
    <div className="storage">
      <header className="top"><h1>Almacenamiento</h1></header>
      {busy && <Loader overlay label={busy} />}
      {msg && <p className="note" role="status">{msg}</p>}

      <section>
        <h3><FolderOpen size={18} /> Carpeta Plantilia</h3>
        <p className="path">{shownPath}</p>
        {platform === 'android' && <small className="hint">Es privada de la app: se borra al desinstalar. Guarda una copia visible o un respaldo ZIP.</small>}
        {platform === 'web' && <small className="hint">Vista de navegador: los datos viven en IndexedDB.</small>}
        <p className="total">{formatSize(sum(files))} <small>{plants.length} fichas · {files.length} archivos</small></p>
        <ul className="sizes">
          {FOLDERS.map((f) => (
            <li key={f}><span>{f}/</span><b>{formatSize(sum(files.filter((x) => x.rel.startsWith(f + '/'))))}</b></li>
          ))}
        </ul>
        <small>Las fotos se guardan en WebP, con 800 × 800 px como máximo.</small>
        {legacyCount(plants) > 0 && (
          <button className="btn" disabled={!!busy} onClick={() => {
            if (!confirm('Se convertirán las fotos antiguas y se borrarán sus versiones grandes y originales. ¿Continuar?')) return;
            void run('Optimizando fotos…', async () => {
              const r = await optimizeOld(plants);
              return `${r.done} fotos optimizadas${r.failed ? `, ${r.failed} no se pudieron convertir` : ''}.`;
            });
          }}>
            Optimizar {legacyCount(plants)} fotos antiguas
          </button>
        )}
      </section>

      {platform === 'android' && (
        <section>
          <h3><RefreshCw size={18} /> Copia visible</h3>
          <p className="hint">{folder ? `Carpeta elegida: ${folder}` : 'Elige una carpeta, por ejemplo Documents o Pictures.'}</p>
          <div className="row">
            <button className="btn" disabled={!!busy} onClick={() => run('Eligiendo carpeta…', async () => `Carpeta elegida: ${(await Native.pickFolder()).name}`)}>Elegir carpeta</button>
            <button className="btn primary" disabled={!folder || !!busy} onClick={() => run('Sincronizando…', async () => {
              const r = await Native.syncFolder();
              return `Copia lista: ${r.copied} archivos copiados, ${r.unchanged} sin cambios.`;
            })}>Sincronizar ahora</button>
          </div>
        </section>
      )}

      <section>
        <h3><Stethoscope size={18} /> Verificar</h3>
        <button
          className="btn"
          disabled={!!busy}
          onClick={() => run('Revisando archivos…', async () => {
            const r = await reindex();
            setReport(r);
            return r.restored ? `Se recuperaron ${r.restored} fichas.` : 'Índice reconstruido.';
          })}
        >
          Reindexar y verificar
        </button>
        {report && (
          <>
            <p>{report.orphans.length} huérfanos ({formatSize(sum(report.orphans))}) · {report.missing.length} referencias rotas</p>
            {[...report.orphans.map((o) => o.rel), ...report.missing.map((m) => `falta: ${m.path}`)].slice(0, 30).map((t) => <p key={t} className="path">{t}</p>)}
            <div className="row">
              {report.orphans.length > 0 && (
                <button className="btn danger" disabled={!!busy} onClick={() => {
                  if (!confirm(`¿Borrar ${report.orphans.length} archivos huérfanos?`)) return;
                  void run('Borrando…', async () => {
                    // Se vuelve a verificar para no borrar nada usado desde la última revisión.
                    const fresh = await reindex();
                    for (const o of fresh.orphans) await remove(o.rel);
                    setReport({ ...fresh, orphans: [] });
                    return 'Huérfanos eliminados.';
                  });
                }}>Borrar huérfanos</button>
              )}
              {report.missing.length > 0 && (
                <button className="btn" disabled={!!busy} onClick={() => run('Limpiando…', async () => {
                  await removeBrokenRefs(report.missing);
                  setReport({ ...report, missing: [] });
                  return 'Referencias rotas quitadas.';
                })}>Quitar referencias rotas</button>
              )}
            </div>
          </>
        )}
      </section>

      <section>
        <h3><FileArchive size={18} /> Respaldo ZIP</h3>
        <button className="btn primary big" disabled={!!busy} onClick={() => setCloud('')}>
          <CloudUpload size={20} /> Subir a la nube
        </button>
        <div className="row">
          <button className="btn" disabled={!!busy} onClick={() => run('Creando ZIP…', async () => {
            const r = await exportZip(plants);
            try {
              await shareStoredFile(r.rel, r.name);
            } catch (e: any) {
              if (!/cancel/i.test(e?.message ?? '')) throw e;
            }
            return `Respaldo guardado en backups/${r.name}${r.skipped ? ` (faltaban ${r.skipped} fotos)` : ''}.`;
          })}>Exportar ZIP</button>
          <label className={busy ? 'btn disabled' : 'btn'}>
            Importar ZIP
            <input type="file" accept=".zip,application/zip" hidden disabled={!!busy} onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void run('Importando…', async () => {
                const r = await importZip(file);
                return `Importadas ${r.imported} fichas; ${r.kept} ya estaban al día.${r.rejected ? ` Se descartaron ${r.rejected} fotos (con rostros o dañadas).` : ''}`;
              });
            }} />
          </label>
        </div>
        {backups.map((b) => (
          <div key={b.rel} className="backup">
            <span>{b.rel.slice(8)}<small>{formatSize(b.size)}</small></span>
            <button className="btn" disabled={!!busy} onClick={() => setCloud(b.rel)}>Subir</button>
            <button className="btn danger" disabled={!!busy} aria-label="Borrar respaldo" onClick={() => { if (confirm('¿Borrar este respaldo?')) void run('Borrando…', async () => (await remove(b.rel), '')); }}><X size={18} /></button>
          </div>
        ))}
        <small>Para restaurar, toca Importar ZIP y busca el archivo en tu nube.</small>
      </section>
      {cloud !== null && <CloudSheet onClose={closeCloud} onChoose={upload} />}
    </div>
  );
}
