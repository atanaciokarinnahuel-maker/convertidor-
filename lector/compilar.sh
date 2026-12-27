#!/bin/bash
# Compila los dos programas que reconocen la letra: leer (la escrita en el video) y escuchar (la cantada).
# Uso: lector/compilar.sh arm64-v8a|x86_64|nativo   (nativo: para medirlos en un servidor)
set -euo pipefail
ABI=$1; AQUI=$(cd "$(dirname "$0")" && pwd); R=$PWD/obra-lector-$ABI; mkdir -p "$R/salida"; cd "$R"; J=$(nproc)
[ -d mnn ] || git -c advice.detachedHead=false clone -q --depth 1 --branch 3.6.2 https://github.com/alibaba/MNN mnn
[ -d whisper ] || git -c advice.detachedHead=false clone -q --depth 1 --branch v1.9.6 https://github.com/ggml-org/whisper.cpp whisper
if [ $ABI = nativo ]; then CXX=${CXX:-g++}; STRIP=strip; C=""; FIN="-static-libstdc++ -Wl,-s"
else
  NDK=${ANDROID_NDK_LATEST_HOME:?}; TC=$NDK/toolchains/llvm/prebuilt/linux-x86_64/bin; [ $ABI = arm64-v8a ] && T=aarch64-linux-android31 || T=x86_64-linux-android31; CXX=$TC/$T-clang++
  C="-DCMAKE_TOOLCHAIN_FILE=$NDK/build/cmake/android.toolchain.cmake -DANDROID_ABI=$ABI -DANDROID_PLATFORM=android-31 -DANDROID_STL=c++_static"; FIN="-pie -static-libstdc++ -Wl,-z,max-page-size=16384 -Wl,-s"
fi
echo "== leer"
[ -f mnn/b/libMNN.a ] || { mkdir -p mnn/b; (cd mnn/b; cmake .. $C -DCMAKE_BUILD_TYPE=Release -DMNN_BUILD_SHARED_LIBS=OFF -DMNN_SEP_BUILD=OFF -DMNN_BUILD_TOOLS=OFF -DMNN_USE_LOGCAT=OFF -DMNN_BUILD_FOR_ANDROID_COMMAND=ON -DMNN_ARM82=ON -DMNN_AVX512=OFF && make -j$J MNN) > mnn.txt 2>&1 || { tail -30 mnn.txt; exit 1; }; }
(cd "$AQUI"; $CXX -std=c++17 -O3 -fPIE -Wall -Wno-misleading-indentation -I"$R/mnn/include" leer.cpp -Wl,--whole-archive "$R/mnn/b/libMNN.a" -Wl,--no-whole-archive $FIN -lm -ldl $([ $ABI = nativo ] && echo -lpthread || echo -llog) -o "$R/salida/libleer.so")
echo "== escuchar"
oir() { # oir <nombre> <opciones del procesador> [definiciones]
  local n=$1 o=$2 b=whisper/b-$1; [ -f $b/src/libwhisper.a ] || { cmake -S whisper -B $b $C $o -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF -DGGML_NATIVE=OFF -DGGML_OPENMP=OFF -DGGML_LLAMAFILE=ON -DWHISPER_BUILD_EXAMPLES=OFF -DWHISPER_BUILD_TESTS=OFF -DWHISPER_BUILD_SERVER=OFF && cmake --build $b -j$J --target whisper; } > $n.txt 2>&1 || { tail -30 $n.txt; exit 1; }
  $CXX -std=c++17 -O2 -fPIE -Wall -Wno-misleading-indentation ${3:-} -Iwhisper/include -Iwhisper/ggml/include "$AQUI/escuchar.cpp" $b/src/libwhisper.a $b/ggml/src/libggml.a $b/ggml/src/libggml-cpu.a $b/ggml/src/libggml-base.a $FIN -lm $([ $ABI = nativo ] && echo -lpthread) -o salida/lib$n.so
}
case $ABI in
  arm64-v8a) oir escuchar "-DGGML_CPU_ARM_ARCH=armv8-a" -DPRIMERO; oir escuchar2 "-DGGML_CPU_ARM_ARCH=armv8.2-a+dotprod+fp16"; oir escuchar3 "-DGGML_CPU_ARM_ARCH=armv8.6-a+dotprod+fp16+i8mm";;
  x86_64) oir escuchar "-DGGML_AVX=ON -DGGML_AVX2=ON -DGGML_FMA=ON -DGGML_F16C=ON -DGGML_BMI2=ON";;
  nativo) if [ $(uname -m) = aarch64 ]; then oir escuchar "-DGGML_CPU_ARM_ARCH=armv8.6-a+dotprod+fp16+i8mm"; else oir escuchar "-DGGML_AVX=ON -DGGML_AVX2=ON -DGGML_FMA=ON -DGGML_F16C=ON -DGGML_BMI2=ON"; fi;;
esac
ls -la salida
