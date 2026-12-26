import * as fs from './fs';
import { Native, platform, shareStoredFile } from './native';

export type Provider = 'drive' | 'icloud' | 'dropbox' | 'onedrive' | 'other';

interface Info {
  id: Provider;
  label: string;
  androidPackage?: string;
  web?: string;
}

const ALL: Info[] = [
  { id: 'drive', label: 'Google Drive', androidPackage: 'com.google.android.apps.docs', web: 'https://drive.google.com/drive/my-drive' },
  { id: 'icloud', label: 'iCloud Drive', web: 'https://www.icloud.com/iclouddrive/' },
  { id: 'dropbox', label: 'Dropbox', androidPackage: 'com.dropbox.android', web: 'https://www.dropbox.com/home' },
  { id: 'onedrive', label: 'OneDrive', androidPackage: 'com.microsoft.skydrive', web: 'https://onedrive.live.com/' },
  { id: 'other', label: 'Otra app' },
];

// iCloud no tiene app en Android; "Otra app" no tiene sentido en el navegador.
export const PROVIDERS = ALL.filter((p) =>
  platform === 'android' ? p.id !== 'icloud' : platform === 'web' ? p.id !== 'other' : true,
);

export const CLOUD_HINT =
  platform === 'ios'
    ? 'Se abrirá el menú Compartir. Para iCloud elige "Guardar en Archivos" y luego iCloud Drive.'
    : platform === 'android'
      ? 'Se abrirá la app elegida para que confirmes la carpeta y subas el archivo.'
      : 'En el navegador se descarga el ZIP y después lo subes en la web del servicio.';

/** Entrega un ZIP ya creado al servicio elegido. */
export async function sendToCloud(provider: Provider, rel: string, name: string): Promise<string> {
  const info = ALL.find((p) => p.id === provider)!;
  if (platform === 'android') {
    await fs.copyToCache(rel, name);
    await Native.shareZip({ fileName: name, packageName: info.androidPackage ?? '' });
    return `Termina la subida en ${info.androidPackage ? info.label : 'la app elegida'}.`;
  }
  await shareStoredFile(rel, name);
  return platform === 'web' ? `ZIP descargado. Súbelo ahora a ${info.label}.` : 'Termina la subida desde el menú Compartir.';
}
