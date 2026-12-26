#!/bin/bash
# Arma el APK con las herramientas del SDK de Android, sin Gradle.
# Uso: app/construir.sh prueba|final   (final necesita LLAVE_FIRMA en el entorno)
set -euo pipefail
cd "$(dirname "$0")/.."
MODO=${1:-prueba}
BT=$(ls -d "$ANDROID_HOME"/build-tools/3[4-9]* | sort -V | tail -1)
JAR=$(ls -d "$ANDROID_HOME"/platforms/android-3[4-9]*/android.jar | sort -V | tail -1)
NDK=${ANDROID_NDK_LATEST_HOME:-$(ls -d "$ANDROID_HOME"/ndk/* | sort -V | tail -1)}
ORT=1.22.0
V=$(sed -n 's/.*versionName="\([^"]*\)".*/\1/p' app/AndroidManifest.xml)
S=construido/$MODO; rm -rf "$S"; mkdir -p "$S"/{gen,clases,apk}
echo "SDK: $JAR  herramientas: $BT  NDK: $NDK"

# Separador de instrumentos, con ONNX Runtime
if [ ! -d construido/ort ]; then
  mkdir -p construido/ort
  curl -sSfL "https://repo1.maven.org/maven2/com/microsoft/onnxruntime/onnxruntime-android/$ORT/onnxruntime-android-$ORT.aar" -o construido/ort.aar
  unzip -q construido/ort.aar -d construido/ort
fi
ABIS=arm64-v8a; [ "$MODO" = prueba ] && ABIS="x86_64"
for A in $ABIS; do
  T=aarch64; [ $A = x86_64 ] && T=x86_64
  mkdir -p "$S/apk/lib/$A"
  "$NDK/toolchains/llvm/prebuilt/linux-x86_64/bin/$T-linux-android31-clang++" -std=c++17 -O3 -ffast-math -fPIE -pie -static-libstdc++ \
    -Iconstruido/ort/headers separador/separar.cpp -Lconstruido/ort/jni/$A -lonnxruntime -Wl,-z,max-page-size=16384 -Wl,-s \
    -o "$S/apk/lib/$A/libseparar.so"
  cp construido/ort/jni/$A/libonnxruntime.so motor/$A/libffmpeg.so "$S/apk/lib/$A/"
done

EXTRA=""; cp app/AndroidManifest.xml "$S/AndroidManifest.xml"
if [ "$MODO" = prueba ]; then
  EXTRA="--debug-mode"
  # Solo en las pruebas: permiso para leer los medios, porque desde la consola no se puede prestar el acceso
  sed -i 's#<application#<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" /><uses-permission android:name="android.permission.READ_MEDIA_VIDEO" /><uses-permission android:name="android.permission.READ_MEDIA_AUDIO" />\n    <application#' "$S/AndroidManifest.xml"
fi
"$BT/aapt2" compile --dir app/res -o "$S/res.zip"
"$BT/aapt2" link $EXTRA -o "$S/base.apk" -I "$JAR" --manifest "$S/AndroidManifest.xml" -A app/assets --java "$S/gen" --auto-add-overlay "$S/res.zip"
javac -nowarn -Xlint:-options -Xlint:-deprecation --release 11 -cp "$JAR" -d "$S/clases" $(find app/src "$S/gen" -name '*.java')
"$BT/d8" --release --min-api 31 --lib "$JAR" --output "$S/apk" $(find "$S/clases" -name '*.class')
cp "$S/base.apk" "$S/sin_firmar.apk"
(cd "$S/apk" && zip -q -9 -r ../sin_firmar.apk classes.dex lib)
"$BT/zipalign" -f -p 4 "$S/sin_firmar.apk" "$S/alineado.apk"

if [ "$MODO" = prueba ]; then
  [ -f construido/prueba.jks ] || keytool -genkeypair -keystore construido/prueba.jks -storepass prueba123 -alias p -keyalg RSA -validity 9000 -dname CN=prueba 2>/dev/null
  "$BT/apksigner" sign --ks construido/prueba.jks --ks-pass pass:prueba123 --out "construido/Convertidor-prueba.apk" "$S/alineado.apk"
elif [ -n "${LLAVE_FIRMA:-}" ]; then
  # El secreto es "clave.llave en base64", en un solo texto
  L=$(printf %s "$LLAVE_FIRMA" | tr -d ' \r\n'); C=${L%%.*}
  [ -n "${GITHUB_ACTIONS:-}" ] && echo "::add-mask::$C"
  T=$(mktemp); printf %s "${L#*.}" | base64 -d > "$T"
  "$BT/apksigner" sign --ks "$T" --ks-pass "pass:$C" --out "construido/Convertidor-$V.apk" "$S/alineado.apk"
  rm -f "$T"
  "$BT/apksigner" verify --print-certs "construido/Convertidor-$V.apk" | grep SHA-256 | tee /tmp/huella.txt
  grep -q 1dfd835d0eef2278ea1d789daab10b8cbd3fa25df8b60f12c841f7c75e2e2bab /tmp/huella.txt || { echo "::error::La llave no es la de siempre: este APK no se instalaría encima del anterior."; exit 1; }
else
  cp "$S/alineado.apk" "construido/Convertidor-$V-sin-firmar.apk"
fi
ls -la construido/*.apk
