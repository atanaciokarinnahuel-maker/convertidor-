#!/bin/bash
# x265 estatico (8 bits) para arm64
set -e
B=/home/claude/conv/motor; P=$B/out; X=$(ls -d $B/x265-*/ | head -1)
cat > /tmp/arm64.cmake <<X1
set(CMAKE_SYSTEM_NAME Linux)
set(CMAKE_SYSTEM_PROCESSOR aarch64)
set(CMAKE_C_COMPILER $B/bin/cc)
set(CMAKE_CXX_COMPILER $B/bin/cxx)
set(CMAKE_ASM_COMPILER $B/bin/cc)
set(CMAKE_AR $B/bin/ar CACHE FILEPATH "")
set(CMAKE_RANLIB $B/bin/ranlib CACHE FILEPATH "")
set(CMAKE_FIND_ROOT_PATH $P)
X1
mkdir -p $X/b && cd $X/b
cmake -G Ninja ../source -DCMAKE_TOOLCHAIN_FILE=/tmp/arm64.cmake -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX=$P -DENABLE_SHARED=OFF -DENABLE_CLI=OFF -DENABLE_PIC=ON -DHIGH_BIT_DEPTH=OFF -DENABLE_LIBNUMA=OFF -DCROSS_COMPILE_ARM64=ON -DENABLE_ASSEMBLY=ON > /tmp/x265c.log 2>&1 || (tail -20 /tmp/x265c.log; exit 1)
ninja install > /tmp/x265.log 2>&1 || (grep -m8 -iE 'error' /tmp/x265.log; exit 1)
ls -la $P/lib/libx265.a; cat $P/lib/pkgconfig/x265.pc; echo listo
