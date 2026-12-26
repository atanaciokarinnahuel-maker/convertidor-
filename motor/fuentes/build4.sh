#!/bin/bash
# FFmpeg estatico. Uso: build4.sh arm64|x86_64
set -e
A=$1; B=/home/claude/conv/motor
if [ $A = arm64 ]; then BIN=bin; P=$B/out; ARCH=aarch64; EXTRA="--disable-dotprod --disable-i8mm"; W=$B/ff-arm64; N=aarch64-linux-gnu-; else BIN=bin64; P=$B/out64; ARCH=x86_64; EXTRA=""; W=$B/ff-x86_64; N=""; fi
C=$B/$BIN
mkdir -p $W && cd $W
[ -f ffbuild/config.mak ] || PKG_CONFIG_PATH=$P/lib/pkgconfig PKG_CONFIG_LIBDIR=$P/lib/pkgconfig $B/ffmpeg-src/configure --enable-cross-compile --cross-prefix= --arch=$ARCH --target-os=linux --cc=$C/cc --cxx=$C/cxx --ar=$C/ar --ranlib=$C/ranlib --nm="${N}nm" --strip="${N}strip" --pkg-config=pkg-config --pkg-config-flags=--static --enable-gpl --enable-static --disable-shared --disable-debug --disable-doc --disable-ffplay --disable-ffprobe --disable-network --disable-autodetect --disable-devices --disable-hwaccels --disable-vulkan --disable-v4l2-m2m --enable-pthreads --enable-libx264 --enable-libx265 --enable-librubberband --enable-libmp3lame --enable-libopus --enable-libvorbis --enable-libvpx --enable-libdav1d --enable-libzimg --enable-zlib --extra-cflags="-I$P/include -O3" --extra-ldflags="-L$P/lib -static" --extra-libs="-lm -lpthread -lc++ -lc++abi" $EXTRA > /tmp/ffc_$A.log 2>&1 || (tail -5 /tmp/ffc_$A.log; tail -25 ffbuild/config.log; exit 1)
make -j2 ffmpeg > /tmp/ff_$A.log 2>&1 || (grep -m8 -iE "error|undefined" /tmp/ff_$A.log; exit 1)
ls -la ffmpeg; echo "listo $A"
