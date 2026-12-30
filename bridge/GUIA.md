# Puente de IA para Plantilia

## 1. Clave de Pl@ntNet
1. Crea una cuenta en https://my.plantnet.org y confirma el correo.
2. En https://my.plantnet.org/settings/api-key genera tu clave privada.
3. Deja **Expose my API key** desmarcado.

## 2. Publicar el puente (desde el panel de Cloudflare)
1. Crea una cuenta en https://dash.cloudflare.com.
2. En *Workers & Pages* crea un Worker con la plantilla "Hello World", llámalo `plantilia-puente` y pulsa *Deploy*.
3. Pulsa *Edit code*, borra todo, pega el contenido de `worker.js` y vuelve a *Deploy*.
4. En *Settings → Variables and Secrets* añade un **Secret** llamado `PLANTNET_KEY` con tu clave.
5. Copia la dirección del Worker (termina en `.workers.dev`).

Los nombres de los menús de Cloudflare pueden cambiar.

Alternativa por terminal, dentro de la carpeta `bridge`:

    npx wrangler login
    npx wrangler deploy
    npx wrangler secret put PLANTNET_KEY

## 3. Conectar la app
La dirección del puente está en `src/lib/ai.ts` (`BRIDGE_URL`). Si la cambias, vuelve a compilar.
En la edición de una ficha con foto, toca **Sugerir con IA**.

## Si pruebas desde otra dirección
El puente acepta la app instalada y `localhost`. Para otra dirección añade la variable
`ALLOWED_ORIGINS` (por ejemplo `http://plantilia.test`, separadas por comas).

## Límites
- La clave queda oculta, pero quien conozca la dirección del puente podría gastar tus consultas.
  El freno por IP es orientativo. Para publicar en tiendas, añade un límite más estricto.
- No escribas la clave en ningún archivo del repositorio.

## Nombres de zona al compartir

El mismo puente convierte las coordenadas en un nombre ("barrio, ciudad") con
`GET /zona`. Para activarlo, pega el nuevo `worker.js` en tu Worker y pulsa **Deploy**.
El secreto `PLANTNET_KEY` se conserva.

Usa el servidor público Nominatim de OpenStreetMap. Lee y cumple su política:
<https://operations.osmfoundation.org/policies/nominatim/>

- Máximo 1 consulta por segundo entre **todos** los usuarios.
- Solo consultas que provoca una persona; nada de lotes ni repeticiones.
- Atribución visible a OpenStreetMap y resultados en caché.
- Pueden bloquearlo o cambiar las condiciones sin aviso. Para apagarlo sin actualizar
  la app, crea la variable `ZONAS` = `off` en el Worker.
- Si la app llega a tener muchos usuarios, cambia a un proveedor de pago o propio.
