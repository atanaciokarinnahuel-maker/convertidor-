# Convertidor

App para Android 12 en adelante que convierte, edita y separa los instrumentos de audios y videos. Todo se procesa dentro del teléfono.

**Para instalarla:** entrá a [Releases](../../releases/latest) y bajá el archivo `.apk`. Las versiones siguientes las avisa y las instala la propia app.

## Qué hace

- Convierte entre 26 formatos de audio y video, varios archivos a la vez, con el chip de video del teléfono.
- Muestra cómo queda antes de convertir: hace unos segundos de verdad con cada calidad y los compara.
- Saca la voz de una canción y deja la pista, o reparte además batería, bajo, guitarra, piano y el resto, con una mezcladora para escuchar y guardar.
- Edita con vista en vivo: cortar, unir, transiciones, filtros, girar, encuadrar, velocidad, textos animados, imágenes y videos encima, música y tono. Los proyectos se guardan solos.
- Le quita el fondo a un logo, solo o por color, y le cambia el color, el contorno y la forma.
- Lee la letra escrita en un video, o la escucha de la voz, y la deja en estrofas para corregirla, cambiarle la fuente y ponerle otro fondo.
- Le pone imagen a un audio, para tener un video.
- Arma un video con varias fotos que se mueven suave y una canción, repartidas hasta el final.
- Guarda el estilo de un video (logo, letra, fondo y filtro) y lo pone en otro con un toque.
- Hace un saludo de Año Nuevo en imagen o video, con un versículo y un logo.
- Trae archivos desde un enlace directo.

## Cómo está armada

| Carpeta | Qué tiene |
|---|---|
| `app/assets` | La pantalla: `js/recetas.js` (formatos), `js/estudio.js` (reproductor), `js/comparar.js` (antes y después), `js/chip.js` (chip de video), `js/render.js` y `js/editor.js` (editor), `js/capas.js` (logo, imágenes y videos encima), `js/efectos.js` (filtros y transiciones), `js/miestilo.js` (estilos guardados), `js/fotos.js` (video con fotos), `js/fuegos.js` y `js/saludo.js` (inicio de año), `js/animar.js`, `js/guia.js`, `js/enlace.js`, `js/letra.js`, `js/fondo.js`, `js/proyectos.js`, `js/separar.js` |
| `app/src` | La parte Android, en Java |
| `motor` | FFmpeg 8.1 y el separador ya compilados, y `fuentes/compilar.sh`, que los compila con el NDK de Android |
| `separador` | El separador, escrito desde cero en C++ sin bibliotecas ajenas: hilos, transformada de Fourier, multiplicación de matrices para cada procesador y las dos redes |
| `lector` | Los programas que reconocen la letra: `leer.cpp` (la escrita en la imagen) y `escuchar.cpp` (la cantada), con sus modelos chicos adentro |
| `modelo` | Pasa a nuestro formato lo que aprendieron los modelos libres, y comprueba que el separador dé lo mismo que los programas originales |
| `oidos` | Mide cuánta voz queda, con himnos armados a partir de grabaciones de coro reales |
| `pruebas` | Pruebas en emulador y un teléfono simulado para la computadora |

Los motores se compilan aparte: `.github/workflows/motores.yml` los arma, los prueba en un procesador ARM y los deja en la publicación `motores`; de ahí se copian a `motor/`. Los dos programas de la letra se compilan igual, con `.github/workflows/lector.yml`.

Cada cambio en `main` arma la app, la prueba en Android 12 y 15 y, si todo sale bien, publica el APK. Para sacar una versión nueva hay que subir `versionCode` y `versionName` en `app/AndroidManifest.xml`.

La firma sale del secreto `LLAVE_FIRMA` del repositorio.

## Licencias

El código de esta app se distribuye bajo GPL versión 2 o posterior, porque incluye FFmpeg con x264, x265 y Rubber Band. El separador es propio. Usa los pesos de [BS PolarFormer](https://github.com/ZFTurbo/Music-Source-Separation-Training) (Roman Solovyev, repositorio con licencia MIT) para la voz y de [HT-Demucs](https://github.com/adefossez/demucs) (Meta, licencia MIT) para los instrumentos. La letra Red Hat tiene licencia OFL.

El fondo de las imágenes se quita con el modelo chico de [U-2-Net](https://github.com/xuebinqin/U-2-Net) (Apache 2.0).

La letra escrita se lee con [PP-OCRv6](https://github.com/PaddlePaddle/PaddleOCR) y el motor [MNN](https://github.com/alibaba/MNN) (los dos Apache 2.0). La cantada se escucha con [Whisper](https://github.com/openai/whisper) large-v3-turbo y [whisper.cpp](https://github.com/ggml-org/whisper.cpp) (los dos MIT). Son programas aparte, que la app llama cuando hacen falta. Las fuentes del editor vienen de Google Fonts, con licencia OFL o Apache 2.0.
