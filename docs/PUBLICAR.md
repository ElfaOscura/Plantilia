# Publicar Plantilia en GitHub

El repositorio debe ser **público** para que otras personas descarguen el APK
y la web cuente las descargas.

## 1. Crear tu firma (una sola vez)

Necesitas Java (JDK). Si `keytool` no existe, instala [Temurin](https://adoptium.net).
En PowerShell, **fuera de la carpeta del proyecto**:

    keytool -genkeypair -v -keystore plantilia-release.keystore -alias plantilia -keyalg RSA -keysize 2048 -validity 10000

Te pedirá una contraseña. Guarda el archivo y la contraseña en un lugar seguro:
si los pierdes, no podrás actualizar la app a quienes ya la instalaron.
No los subas al repositorio ni los compartas.

Convierte el archivo a texto y cópialo al portapapeles:

    [Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\plantilia-release.keystore")) | Set-Clipboard

## 2. Guardar los secretos

En GitHub: **Settings → Secrets and variables → Actions → New repository secret**.

| Nombre | Valor |
|---|---|
| `KEYSTORE_BASE64` | lo que está en el portapapeles |
| `KEYSTORE_PASSWORD` | contraseña del archivo |
| `KEY_ALIAS` | `plantilia` (o el alias que usaste) |
| `KEY_PASSWORD` | contraseña de la clave |

## 3. Publicar una versión

1. Sube tus cambios a `main`.
2. En GitHub: **Releases → Draft a new release**.
3. En *Choose a tag* escribe `v1.0.0` y elige *Create new tag*.
4. Pulsa **Publish release**.
5. Espera en **Actions → Publicar release**. Al terminar, `Plantilia.apk` y `plantilia-v1-0-0.apk` aparecen en el release.

No marques *pre-release*: el botón de descarga apunta a la última versión estable.
Para la siguiente usa un número mayor (`v1.0.1`, `v1.1.0`).

Desde la terminal es lo mismo: `git tag v1.0.0 && git push origin v1.0.0`.

## Si ya instalaste el APK de prueba

La firma es distinta y Android no deja actualizar encima. Primero **exporta un respaldo ZIP**
(Almacenamiento), guárdalo fuera de la app, desinstala, instala el release e impórtalo.

## 4. Publicar la web

1. **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. En **Actions → Publicar la web**, pulsa *Run workflow*.
3. Quedará en `https://TU_USUARIO.github.io/TU_REPO/`.

## 5. Testimonios

La web muestra las filas con `aprobado = SI` y `permiso` que empiece por «Sí».
Columnas: fecha, nombre, calificación, comentario, permiso, aprobado.

Ojo: la dirección de exportación CSV permite a cualquiera leer **toda** la hoja.
No guardes en ella correos ni teléfonos. Si tu formulario los recoge, crea otra hoja
solo con esas seis columnas (con `IMPORTRANGE` o `QUERY`) y pon su enlace en `web/src/config.js`.
