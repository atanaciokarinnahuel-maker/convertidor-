# Convertidor

App para Android 12 en adelante que convierte, edita y separa los instrumentos de audios y videos. Todo se procesa dentro del teléfono.

**Para instalarla:** entrá a [Releases](../../releases/latest) y bajá el archivo `.apk`. Las versiones siguientes las avisa y las instala la propia app.

## Qué hace

- Convierte entre 26 formatos de audio y video, varios archivos a la vez, con el chip de video del teléfono.
- Muestra cómo queda antes de convertir: hace unos segundos de verdad con cada calidad y los compara.
- Saca la voz de una canción y deja la pista, o reparte además batería, bajo, guitarra, piano y el resto, con una mezcladora para escuchar y guardar.
- Edita con vista en vivo: cortar, unir, girar, encuadrar, velocidad, color, texto, logo, música y tono.
- Arma videos musicales a partir de un audio.

## Cómo está armada

| Carpeta | Qué tiene |
|---|---|
| `app/assets` | La pantalla: `js/recetas.js` (formatos), `js/estudio.js` (reproductor), `js/comparar.js` (antes y después), `js/chip.js` (chip de video), `js/render.js` y `js/editor.js` (editor), `js/separar.js` |
| `app/src` | La parte Android, en Java |
| `motor` | FFmpeg 8.1 y el separador ya compilados, y `fuentes/compilar.sh`, que los compila con el NDK de Android |
| `separador` | El separador, escrito desde cero en C++ sin bibliotecas ajenas: hilos, transformada de Fourier, multiplicación de matrices para cada procesador y las dos redes |
| `modelo` | Pasa a nuestro formato lo que aprendieron los modelos libres, y comprueba que el separador dé lo mismo que los programas originales |
| `oidos` | Mide cuánta voz queda, con himnos armados a partir de grabaciones de coro reales |
| `pruebas` | Pruebas en emulador y un teléfono simulado para la computadora |

Los motores se compilan aparte: `.github/workflows/motores.yml` los arma, los prueba en un procesador ARM y los deja en la publicación `motores`; de ahí se copian a `motor/`.

Cada cambio en `main` arma la app, la prueba en Android 12 y 15 y, si todo sale bien, publica el APK. Para sacar una versión nueva hay que subir `versionCode` y `versionName` en `app/AndroidManifest.xml`.

La firma sale del secreto `LLAVE_FIRMA` del repositorio.

## Licencias

El código de esta app se distribuye bajo GPL versión 2 o posterior, porque incluye FFmpeg con x264, x265 y Rubber Band. El separador es propio. Usa los pesos de [BS PolarFormer](https://github.com/ZFTurbo/Music-Source-Separation-Training) (Roman Solovyev, repositorio con licencia MIT) para la voz y de [HT-Demucs](https://github.com/adefossez/demucs) (Meta, licencia MIT) para los instrumentos. La letra Red Hat tiene licencia OFL.
