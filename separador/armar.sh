set -e
A="-std=c++17 -O3 -ffp-contract=fast -fno-math-errno -fno-trapping-math -Wall -Wno-psabi -Wno-ignored-attributes -Wno-unknown-pragmas -pthread"
g++ $A -mavx512f -mavx512vl -mavx512bw -mavx512dq -mfma -mprefer-vector-width=512 -c motor_512.cpp -o /tmp/m5.o &
g++ $A -mavx2 -mfma -c motor_256.cpp -o /tmp/m2.o &
g++ $A -c motor_128.cpp -o /tmp/m1.o &
g++ $A -c uno.cpp -o /tmp/u.o &
g++ $A -c separar.cpp -o /tmp/s.o & wait
g++ -pthread /tmp/m5.o /tmp/m2.o /tmp/m1.o /tmp/u.o -o uno
g++ -pthread /tmp/m5.o /tmp/m2.o /tmp/m1.o /tmp/s.o -o separar_x
