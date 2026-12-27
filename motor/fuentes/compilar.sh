#!/bin/bash
# Compila los motores de la app con el NDK oficial de Android: FFmpeg (con el chip de video del teléfono)
# y MNN (el que separa instrumentos). Se corre en GitHub: .github/workflows/motores.yml
# Uso: compilar.sh arm64-v8a|x86_64
set -euo pipefail
ABI=$1; AQUI=$(cd "$(dirname "$0")" && pwd); RAIZ=$PWD/obra-$ABI; P=$RAIZ/listo; S=$RAIZ/src; LOG=$RAIZ/log
FFMPEG=n8.1.4; MNN=3.6.2; API=31; J=$(nproc)
NDK=${ANDROID_NDK_LATEST_HOME:?}; TC=$NDK/toolchains/llvm/prebuilt/linux-x86_64
mkdir -p "$P/lib/pkgconfig" "$P/include" "$S" "$LOG"
if [ $ABI = arm64-v8a ]; then T=aarch64-linux-android; ARCH=aarch64; else T=x86_64-linux-android; ARCH=x86_64; fi
export CC=$TC/bin/$T$API-clang CXX=$TC/bin/$T$API-clang++ AR=$TC/bin/llvm-ar RANLIB=$TC/bin/llvm-ranlib NM=$TC/bin/llvm-nm STRIP=$TC/bin/llvm-strip
export CFLAGS="-O3 -fPIC" CXXFLAGS="-O3 -fPIC" PKG_CONFIG_PATH=$P/lib/pkgconfig PKG_CONFIG_LIBDIR=$P/lib/pkgconfig
paso() { echo "== $1 $(date +%T)"; }
# Cada parte se compila una sola vez: si ya está hecha (por ejemplo, guardada de una corrida anterior) se saltea
corre() { local n=$1; shift; [ -f "$LOG/$n.listo" ] && { echo "   $n ya estaba"; return 0; }; "$@" > "$LOG/$n.txt" 2>&1 || { echo "::error::Falló $n"; grep -m12 -iE "error|undefined" "$LOG/$n.txt" || true; tail -25 "$LOG/$n.txt"; exit 1; }; case $n in separar|estatico2|puente) ;; *) touch "$LOG/$n.listo";; esac; }

paso fuentes
cd "$S"
if [ ! -d lame-3.100 ]; then
  apt-get source -qq --download-only libogg libvorbis lame opus x264 x265 dav1d libvpx zimg rubberband > "$LOG/fuentes.txt" 2>&1 || { tail "$LOG/fuentes.txt"; exit 1; }
  for d in *.dsc; do dpkg-source --no-check -x "$d" >/dev/null 2>&1 || true; done
  git -c advice.detachedHead=false clone -q --depth 1 --branch $FFMPEG https://github.com/FFmpeg/FFmpeg ffmpeg
  git -c advice.detachedHead=false clone -q --depth 1 --branch $MNN https://github.com/alibaba/MNN mnn
fi
ls -d */ | tr '\n' ' '; echo
H="--host=$T --prefix=$P --disable-shared --enable-static"
paso ogg;    cd "$S"/libogg-*/;    corre ogg bash -c "./configure $H && make -j$J install"
paso vorbis; cd "$S"/libvorbis-*/; corre vorbis bash -c "cp /usr/share/misc/config.{sub,guess} .; ./configure $H --with-ogg=$P --disable-examples --disable-docs && make -j$J -C lib install && make -C include install && make install-pkgconfigDATA"
paso lame;   cd "$S"/lame-*/;      corre lame bash -c "cp /usr/share/misc/config.{sub,guess} .; ./configure $H --disable-frontend --disable-gtktest && make -j$J install"
paso opus;   cd "$S"/opus-*/;      corre opus bash -c "[ -f configure ] || autoreconf -fi; ./configure $H --disable-doc --disable-extra-programs && make -j$J install"
paso x264;   cd "$S"/x264-*/;      corre x264 bash -c "$([ $ABI = x86_64 ] && echo 'export AS=nasm;') ./configure --host=$T --prefix=$P --enable-static --enable-pic --disable-cli --disable-opencl --bit-depth=8 --extra-cflags='-O3' && make -j$J install-lib-static"
paso x265;   cd "$S"/x265_*/ 2>/dev/null || cd "$S"/x265-*/
sed -i '/^FUNC *\.\(end\)\?func/d' source/common/aarch64/asm.S 2>/dev/null || true
XA="-DENABLE_ASSEMBLY=ON"; [ $ABI = arm64-v8a ] && XA="$XA -DCROSS_COMPILE_ARM64=ON -DCMAKE_ASM_COMPILER=$CC -DCMAKE_SYSTEM_PROCESSOR=aarch64"
corre x265 bash -c "mkdir -p b && cd b && cmake -G Ninja ../source -DCMAKE_SYSTEM_NAME=Linux -DCMAKE_SYSTEM_PROCESSOR=$ARCH -DCMAKE_C_COMPILER=$CC -DCMAKE_CXX_COMPILER=$CXX -DCMAKE_AR=$AR -DCMAKE_RANLIB=$RANLIB -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX=$P -DENABLE_SHARED=OFF -DENABLE_CLI=OFF -DENABLE_PIC=ON -DHIGH_BIT_DEPTH=OFF -DENABLE_LIBNUMA=OFF $XA && ninja install"
sed -i 's#^Libs.private:.*#Libs.private: -lc++_static -lc++abi -lm#' "$P/lib/pkgconfig/x265.pc"
paso dav1d;  cd "$S"/dav1d-*/
cat > "$RAIZ/cruz.txt" <<X
[binaries]
c='$CC'
cpp='$CXX'
ar='$AR'
strip='$STRIP'
nasm='nasm'
[host_machine]
system='android'
cpu_family='$ARCH'
cpu='$ARCH'
endian='little'
X
corre dav1d bash -c "meson setup b --cross-file $RAIZ/cruz.txt --prefix=$P --libdir=lib --buildtype=release -Ddefault_library=static -Denable_tools=false -Denable_tests=false && ninja -C b install"
paso vpx;    cd "$S"/libvpx-*/
if [ $ABI = arm64-v8a ]; then V="--target=arm64-android-gcc --disable-runtime-cpu-detect"; else V="--target=x86_64-android-gcc --as=nasm"; fi
corre vpx bash -c "LD=$CC AS=$([ $ABI = arm64-v8a ] && echo $CC || echo nasm) ./configure $V --prefix=$P --disable-shared --enable-static --enable-pic --disable-examples --disable-tools --disable-docs --disable-unit-tests --enable-multithread && make -j$J install"
paso zimg;   cd "$S"/zimg-*/;      corre zimg bash -c "[ -f configure ] || ./autogen.sh; ./configure $H && make -j$J install"
sed -i 's#^Libs.private:.*#Libs.private: -lc++_static -lc++abi -lm#; s#-lstdc++#-lc++_static -lc++abi#g' "$P/lib/pkgconfig/zimg.pc"
paso rubberband; R=$(ls -d "$S"/rubberband-*/)
corre rubberband bash -c "$CXX -O3 -fPIC -DNDEBUG -DNO_THREAD_CHECKS -I$R -c $R/single/RubberBandSingle.cpp -o $RAIZ/rb.o && $AR rcs $P/lib/librubberband.a $RAIZ/rb.o"
mkdir -p "$P/include/rubberband"; cp "$R"/rubberband/*.h "$P/include/rubberband/"
printf 'prefix=%s\nlibdir=${prefix}/lib\nincludedir=${prefix}/include\n\nName: rubberband\nDescription: tono y tiempo\nVersion: 3.3.0\nLibs: -L${libdir} -lrubberband\nLibs.private: -lc++_static -lc++abi -lm\nCflags: -I${includedir}\n' "$P" > "$P/lib/pkgconfig/rubberband.pc"

paso ffmpeg; cd "$S/ffmpeg"
if [ ! -f "$LOG/ajustes-2" ]; then # con ajustes nuevos hay que volver a armar FFmpeg, pero no las bibliotecas
  git -C "$S/ffmpeg" checkout -q -- . && python3 "$AQUI/ajustar_ffmpeg.py" "$S/ffmpeg"; rm -f "$LOG"/ffmpeg.listo "$LOG"/estatico.listo "$RAIZ/salida/libffmpeg.so" "$RAIZ/prueba/ffmpeg" ffmpeg ffmpeg_g; touch "$LOG/ajustes-2"
fi
corre ffmpeg-conf ./configure --target-os=android --enable-cross-compile --arch=$ARCH --cc=$CC --cxx=$CXX --ar=$AR --ranlib=$RANLIB --nm=$NM --strip=$STRIP \
  --pkg-config=pkg-config --pkg-config-flags=--static --enable-gpl --enable-pic --enable-static --disable-shared --disable-debug --disable-doc --disable-ffplay --disable-ffprobe \
  --disable-network --disable-autodetect --disable-devices --enable-indev=lavfi --disable-vulkan --enable-pthreads --enable-zlib --enable-jni --enable-mediacodec \
  --enable-libx264 --enable-libx265 --enable-librubberband --enable-libmp3lame --enable-libopus --enable-libvorbis --enable-libvpx --enable-libdav1d --enable-libzimg \
  --extra-cflags="-I$P/include -O3" --extra-ldflags="-L$P/lib -static-libstdc++ -Wl,-z,max-page-size=16384" --extra-libs="-lm"
corre ffmpeg make -j$J ffmpeg
mkdir -p "$RAIZ/salida"; [ -f "$RAIZ/salida/libffmpeg.so" ] || $STRIP ffmpeg -o "$RAIZ/salida/libffmpeg.so"
grep -c '^CONFIG_.*MEDIACODEC.*=yes' ffbuild/config.mak || true

paso mnn
MN="-DCMAKE_TOOLCHAIN_FILE=$NDK/build/cmake/android.toolchain.cmake -DANDROID_ABI=$ABI -DANDROID_PLATFORM=android-$API -DANDROID_STL=c++_static -DCMAKE_BUILD_TYPE=Release"
corre mnn bash -c "unset CFLAGS CXXFLAGS CC CXX; mkdir -p $S/mnn/b && cd $S/mnn/b && cmake .. -G Ninja $MN -DMNN_BUILD_SHARED_LIBS=OFF -DMNN_SEP_BUILD=OFF -DMNN_BUILD_TOOLS=OFF -DMNN_USE_LOGCAT=OFF -DMNN_BUILD_FOR_ANDROID_COMMAND=ON -DMNN_ARM82=ON && ninja MNN"
separar() { $CXX -std=c++17 -O3 -ffast-math -fPIE -static-libstdc++ -I"$S/mnn/include" "$AQUI/../../separador/separar.cpp" -Wl,--whole-archive "$S/mnn/b/libMNN.a" -Wl,--no-whole-archive -Wl,-z,max-page-size=16384 -Wl,-s "$@"; }
corre separar separar -pie -llog -o "$RAIZ/salida/libseparar.so"
paso puente
corre puente $CC -O2 -fPIC -shared "$AQUI/lanzar.c" -Wl,-z,max-page-size=16384 -Wl,-s -o "$RAIZ/salida/libpuente.so"

# Copias sin partes de Android, para poder correr exactamente este mismo código en un servidor ARM
if [ $ABI = arm64-v8a ]; then
  paso copias; mkdir -p "$RAIZ/hueco" "$RAIZ/prueba"; cd "$S/ffmpeg"
  { echo '#include <stddef.h>'; for f in $($NM -u libavcodec/libavcodec.a libavutil/libavutil.a fftools/*.o fftools/*/*.o libavformat/libavformat.a 2>/dev/null | grep -oE '(AMedia|ANative|AImage|ASurface|__android_log)[A-Za-z0-9_]*' | sort -u) dlopen dlsym dlclose dlerror; do echo "__attribute__((weak)) void *$f(void) { return NULL; }"; done; } > "$RAIZ/hueco/h.c"
  $CC -O1 -w -c "$RAIZ/hueco/h.c" -o "$RAIZ/hueco/h.o"; for l in mediandk android log; do $AR rcs "$RAIZ/hueco/lib$l.a" "$RAIZ/hueco/h.o"; done
  [ -f "$LOG/estatico.listo" ] || rm -f ffmpeg ffmpeg_g
  corre estatico make ffmpeg LDEXEFLAGS="-static -L$RAIZ/hueco"; [ -f "$RAIZ/prueba/ffmpeg" ] || $STRIP ffmpeg -o "$RAIZ/prueba/ffmpeg"
  corre estatico2 separar -static -L"$RAIZ/hueco" -llog -o "$RAIZ/prueba/separar"
fi
ls -la "$RAIZ"/salida; paso fin
