#!/bin/bash
set -e
B=/home/claude/conv/motor; P=$B/out; export PATH=$B/bin:$PATH
export CC=$B/bin/cc CXX=$B/bin/cxx AR=$B/bin/ar RANLIB=$B/bin/ranlib CFLAGS="-O3" CXXFLAGS="-O3"
export PKG_CONFIG_PATH=$P/lib/pkgconfig PKG_CONFIG_LIBDIR=$P/lib/pkgconfig
H=aarch64-linux-musl
step(){ echo "== $1 $(date +%T)"; }
step ogg; cd $B/libogg-1.3.5; ./configure --host=$H --prefix=$P --disable-shared --enable-static -q; make -j2 -s install
step vorbis; cd $B/libvorbis-1.3.7; ./configure --host=$H --prefix=$P --disable-shared --enable-static --with-ogg=$P --disable-examples --disable-docs -q; make -j2 -s -C lib install; make -s -C include install; make -s install-pkgconfigDATA
step lame; cd $B/lame-3.100; cp /usr/share/misc/config.{sub,guess} . ; ./configure --host=$H --prefix=$P --disable-shared --enable-static --disable-frontend --disable-gtktest -q; make -j2 -s install
step opus; cd $B/opus-1.4; ls configure >/dev/null 2>&1 || autoreconf -fi; ./configure --host=$H --prefix=$P --disable-shared --enable-static --disable-doc --disable-extra-programs -q; make -j2 -s install
step x264; cd $B/x264-*/; ./configure --host=aarch64-linux --prefix=$P --enable-static --enable-pic --disable-cli --disable-opencl --bit-depth=8 --extra-cflags="-O3"; make -j2 -s install-lib-static
step dav1d; cd $B/dav1d-1.4.1; cat > /tmp/cross.txt <<X
[binaries]
c='$CC'
cpp='$CXX'
ar='$AR'
strip='aarch64-linux-gnu-strip'
[host_machine]
system='linux'
cpu_family='aarch64'
cpu='aarch64'
endian='little'
X
meson setup b --cross-file /tmp/cross.txt --prefix=$P --libdir=lib --buildtype=release -Ddefault_library=static -Denable_tools=false -Denable_tests=false >/dev/null; ninja -C b install | tail -1
step vpx; cd $B/libvpx-1.14.0; LD=$CC AS=$CC ./configure --target=arm64-linux-gcc --prefix=$P --disable-shared --enable-static --disable-examples --disable-tools --disable-docs --disable-unit-tests --enable-vp8 --enable-vp9 --disable-runtime-cpu-detect --enable-multithread --as=auto | tail -3; make -j2 install >/tmp/vpx.log 2>&1 || (tail -20 /tmp/vpx.log; exit 1)
step zimg; cd $B/zimg-*/; ls configure >/dev/null 2>&1 || ./autogen.sh >/dev/null 2>&1; ./configure --host=$H --prefix=$P --disable-shared --enable-static -q; make -j2 -s install
step listo; ls -la $P/lib
