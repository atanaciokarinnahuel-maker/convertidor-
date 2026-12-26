#!/bin/bash
# rubber.sh <carpeta de compiladores> <destino>: Rubber Band (cambiar el tono sin cambiar la velocidad)
set -e
B=/home/claude/conv/motor; BIN=$B/$1; P=$B/$2; S=$B/rubberband-3.3.0+dfsg
mkdir -p $P/include/rubberband $P/lib/pkgconfig
$BIN/cxx -O3 -DNDEBUG -DNO_THREAD_CHECKS -I$S -c $S/single/RubberBandSingle.cpp -o /tmp/rb_$2.o
rm -f $P/lib/librubberband.a; $BIN/ar rcs $P/lib/librubberband.a /tmp/rb_$2.o
cp $S/rubberband/*.h $P/include/rubberband/
printf 'prefix=%s\nlibdir=${prefix}/lib\nincludedir=${prefix}/include\n\nName: rubberband\nDescription: tono y tiempo\nVersion: 3.3.0\nLibs: -L${libdir} -lrubberband\nLibs.private: -lc++ -lc++abi -lm -lpthread\nCflags: -I${includedir}\n' $P > $P/lib/pkgconfig/rubberband.pc
ls -la $P/lib/librubberband.a
