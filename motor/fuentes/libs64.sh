#!/bin/bash
# Mismas bibliotecas para x86_64 (solo para probar en el emulador). Sin ensamblador donde complica.
set -e
B=/home/claude/conv/motor; P=$B/out64; S=$B/src64; export PATH=$B/bin64:$PATH
export CC=$B/bin64/cc CXX=$B/bin64/cxx AR=$B/bin64/ar RANLIB=$B/bin64/ranlib CFLAGS="-O2" CXXFLAGS="-O2" PKG_CONFIG_PATH=$P/lib/pkgconfig PKG_CONFIG_LIBDIR=$P/lib/pkgconfig
H=x86_64-linux-musl; step(){ echo "== $1 $(date +%T)"; }
cd $S; for d in $B/{zlib,libogg,libvorbis,lame,opus,x264,dav1d,libvpx,zimg}_*.dsc $B/x265*.dsc; do dpkg-source --no-check -x $d >/dev/null 2>&1 || true; done
step zlib; cd $S/zlib-1*/; ./configure --static --prefix=$P >/dev/null; make -j2 install >/dev/null 2>&1
step ogg; cd $S/libogg-1.3.5; ./configure --host=$H --prefix=$P --disable-shared -q; make -j2 -s install >/dev/null 2>&1
step vorbis; cd $S/libvorbis-1.3.7; ./configure --host=$H --prefix=$P --disable-shared --with-ogg=$P --disable-examples --disable-docs -q; (make -j2 -s -C lib install; make -s -C include install; make -s install-pkgconfigDATA) >/dev/null 2>&1
step lame; cd $S/lame-3.100; cp /usr/share/misc/config.{sub,guess} .; ./configure --host=$H --prefix=$P --disable-shared --disable-frontend --disable-gtktest -q; make -j2 -s install >/dev/null 2>&1
step opus; cd $S/opus-1.4; ls configure >/dev/null 2>&1 || autoreconf -fi >/dev/null 2>&1; ./configure --host=$H --prefix=$P --disable-shared --disable-doc --disable-extra-programs --disable-intrinsics -q; make -j2 -s install >/dev/null 2>&1
step x264; cd $S/x264-*/; AS=nasm ./configure --host=x86_64-linux --prefix=$P --enable-static --disable-cli --disable-opencl --bit-depth=8 >/dev/null; make -j2 -s install-lib-static >/dev/null 2>&1
step dav1d; cd $S/dav1d-1.4.1; printf "[binaries]\nc='$CC'\ncpp='$CXX'\nar='$AR'\nstrip='strip'\nnasm='nasm'\n[host_machine]\nsystem='linux'\ncpu_family='x86_64'\ncpu='x86_64'\nendian='little'\n" > /tmp/c64.txt; meson setup b --cross-file /tmp/c64.txt --prefix=$P --libdir=lib --buildtype=release -Ddefault_library=static -Denable_tools=false -Denable_tests=false >/dev/null; ninja -C b install >/dev/null
step vpx; cd $S/libvpx-1.14.0; ./configure --target=generic-gnu --prefix=$P --disable-shared --enable-static --disable-examples --disable-tools --disable-docs --disable-unit-tests --enable-multithread >/dev/null; make -j2 install >/dev/null 2>&1
step zimg; cd $S/zimg-*/; ls configure >/dev/null 2>&1 || ./autogen.sh >/dev/null 2>&1; ./configure --host=$H --prefix=$P --disable-shared --disable-simd -q; make -j2 -s install >/dev/null 2>&1
step x265; X=$S/x265-3.5; mkdir -p $X/b; cd $X/b; cmake -G Ninja ../source -DCMAKE_C_COMPILER=$CC -DCMAKE_CXX_COMPILER=$CXX -DCMAKE_AR=$AR -DCMAKE_RANLIB=$RANLIB -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX=$P -DENABLE_SHARED=OFF -DENABLE_CLI=OFF -DENABLE_LIBNUMA=OFF -DENABLE_ASSEMBLY=OFF >/tmp/x5.log 2>&1; ninja install >>/tmp/x5.log 2>&1 || (grep -m5 error /tmp/x5.log; exit 1)
sed -i 's#^Libs.private:.*#Libs.private: -lc++ -lc++abi -lm -lpthread#' $P/lib/pkgconfig/x265.pc
step rubber; $B/rubber.sh bin64 out64 | tail -1
step fin; ls $P/lib
$B/build4.sh x86_64
