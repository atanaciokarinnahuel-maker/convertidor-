set -e
CC=${CC:-clang++ --target=aarch64-linux-gnu}; D=${D:-/tmp/arm}; mkdir -p $D
A="-std=c++17 -O3 -ffp-contract=fast -fno-math-errno -fno-trapping-math -Wall -Wno-unknown-pragmas -Wno-psabi -pthread"
$CC $A -march=armv8.2-a+fp16 -c motor_neon16.cpp -o $D/n16.o &
$CC $A -c motor_neon32.cpp -o $D/n32.o &
$CC $A -c uno.cpp -o $D/u.o &
$CC $A -c separar.cpp -o $D/s.o & wait
$CC -static -pthread $D/n16.o $D/n32.o $D/u.o -o uno_arm
$CC -static -pthread $D/n16.o $D/n32.o $D/s.o -o separar_arm
