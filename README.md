# 🌿 Plantilia

Álbum de plantas (Mi jardín, Ciudad, Lugar) que guarda todo dentro del teléfono.
Hecha con Capacitor 8, React y TypeScript.

## Pantallas

Inicio (tomar foto) · Álbum · Mapa (centrado en tu país) · Luna · Almacenamiento.
Las fases lunares y el país se calculan sin conexión. La influencia lunar en las plantas
es saber popular, sin respaldo científico.

## IA para nombres científicos (opcional)

Ver `bridge/GUIA.md`.

## Obtener el APK sin instalar nada (GitHub)

1. Crea un repositorio en github.com (puede ser privado).
2. Descomprime el ZIP y sube **el contenido** de la carpeta `plantilia`.
   La forma más segura es GitHub Desktop, que incluye las carpetas ocultas.
   Si subes por la web y falta `.github`, usa *Add file → Create new file*, escribe
   `.github/workflows/android.yml` y pega el contenido de ese archivo.
3. Abre la pestaña **Actions → APK de Android** y espera a que termine en verde.
4. Descarga el artefacto **plantilia-apk**, descomprímelo y abre `app-debug.apk` en tu Android.
   El sistema pedirá permitir la instalación desde esa fuente.

## Compilar en tu ordenador

Requiere Node 22 o superior.

    npm install
    npm run android   # Android Studio (JDK 21)
    npm run ios       # Mac con Xcode; elige tu equipo en Signing & Capabilities

`npm run dev` abre una versión de prueba en el navegador.

## Dónde se guardan los datos

    Plantilia/
      plantilia.json        archivo maestro (plantilia.json.bak = copia anterior)
      mi-jardin/ ciudad/ lugar/   una ficha .json por planta
      media/<id>/           general-*.webp, detalle-*.webp, flor-*.webp
      backups/              respaldos ZIP

- **Android:** almacenamiento privado de la app. *Se borra al desinstalar.* En
  Almacenamiento puedes elegir una carpeta (Documents, Pictures…) y sincronizar una copia.
  La sincronización va del teléfono a esa carpeta y nunca borra nada en ella.
- **iOS:** Documents, visible en Archivos → En mi iPhone → Plantilia.

## A tener en cuenta

- Las fotos se guardan en WebP (máx. 800 × 800 px); no se conservan originales.
- Antes de guardar se buscan rostros en el propio teléfono (modelo en `public/models`).
  Puede fallar con rostros de perfil, lejanos o tapados, y alguna vez confundir una planta.
- Al subir una foto sin GPS en Ciudad o Lugar se usa la ubicación actual; corrígela en el mapa
  si la foto se tomó en otro sitio. El selector de fotos de Android suele ocultar el GPS.
- El mapa necesita internet para dibujar el fondo (OpenStreetMap). Los datos no.
- Google Lens es una app externa: copia allí el nombre y pégalo en la ficha.
- `android/app/plantilia-debug.keystore` es una firma de pruebas para uso personal.
  Para publicar en Google Play crea una firma propia.

## Lista de comprobación en el teléfono

- [ ] Foto con la cámara y desde la galería
- [ ] Permiso de ubicación (aceptar y denegar)
- [ ] Buscar con Google Lens
- [ ] Elegir carpeta y sincronizar
- [ ] Exportar e importar ZIP
