# Convertidor

App para Android 12 en adelante que convierte, edita y separa los instrumentos de audios y videos. Todo se procesa dentro del teléfono.

**Para instalarla:** entrá a [Releases](../../releases/latest) y bajá el archivo `.apk`. Las versiones siguientes las avisa y las instala la propia app.

## Qué hace

- Convierte entre 26 formatos de audio y video, varios archivos a la vez, con el chip de video del teléfono.
- Muestra cómo queda antes de convertir: hace unos segundos de verdad con cada calidad y los compara.
- Separa voz, batería, bajo, guitarra, piano y el resto, con una mezcladora para escuchar y guardar.
- Edita con vista en vivo: cortar, unir, girar, encuadrar, velocidad, color, texto, logo, música y tono.
- Arma videos musicales a partir de un audio.

## Cómo está armada

| Carpeta | Qué tiene |
|---|---|
| `app/assets` | La pantalla: `js/recetas.js` (formatos), `js/estudio.js` (reproductor), `js/comparar.js` (antes y después), `js/chip.js` (chip de video), `js/render.js` y `js/editor.js` (editor), `js/separar.js` |
| `app/src` | La parte Android, en Java |
| `motor` | FFmpeg 8.1 y el separador ya compilados, y `fuentes/compilar.sh`, que los compila con el NDK de Android |
| `separador` y `modelo` | El programa que separa instrumentos y cómo se prepara el modelo |
| `pruebas` | Pruebas en emulador y un teléfono simulado para la computadora |

Los motores se compilan aparte: `.github/workflows/motores.yml` los arma, los prueba en un procesador ARM y los deja en la publicación `motores`; de ahí se copian a `motor/`.

Cada cambio en `main` arma la app, la prueba en Android 12 y 15 y, si todo sale bien, publica el APK. Para sacar una versión nueva hay que subir `versionCode` y `versionName` en `app/AndroidManifest.xml`.

La firma sale del secreto `LLAVE_FIRMA` del repositorio.

## Licencias

El código de esta app se distribuye bajo GPL versión 2 o posterior, porque incluye FFmpeg con x264, x265 y Rubber Band. MNN, de Alibaba, tiene licencia Apache 2.0 y el modelo HT-Demucs de Meta, licencia MIT. La letra Red Hat tiene licencia OFL.
