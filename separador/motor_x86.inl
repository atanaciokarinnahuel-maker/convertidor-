// Computadoras y emuladores: el mismo motor con registros de 128, 256 o 512 bits (solo para las pruebas; el teléfono usa los de ARM)
#include "comun.hpp"
#include <algorithm>
namespace {
typedef float E;
static const int LE = LARGO, LF = LARGO, BA = LARGO == 16 ? 4 : 3, BB = LARGO == 16 ? 6 : 4;
typedef float VE __attribute__((vector_size(LARGO * 4), aligned(4)));
#define CARGA(p) (*(const VE *)(p))
#define GUARDA(p, v) (*(VE *)(p) = (v))
#define SUMAPOR(c, a, b) ((c) + (a) * (b))
#define CERO VE{}
// y[MR][NR] = suma de a[k][MR] por b[k][NR]; con "sigue" se agrega a lo que ya había
static inline void nucleo(int K, const E *__restrict a, const E *__restrict b, E *__restrict y, bool sigue = false) {
    VE c[MR][VN]; for (int i = 0; i < MR; i++) for (int j = 0; j < VN; j++) c[i][j] = sigue ? *(const VE *)(y + (i * VN + j) * LE) : VE{};
    for (int k = 0; k < K; k++, a += MR, b += LE * VN) {
        const VE *q = (const VE *)b;
#pragma GCC unroll 16
        for (int i = 0; i < MR; i++) {
#pragma GCC unroll 4
            for (int j = 0; j < VN; j++) c[i][j] += a[i] * q[j]; }
    }
    for (int i = 0; i < MR; i++) for (int j = 0; j < VN; j++) *(VE *)(y + (i * VN + j) * LE) = c[i][j];
}
}
namespace {
#include "cuentas_x86.inl"
#include "cuentas.inl"
#include "puntos.inl"
#include "voces.inl"
#include "instrumentos.inl"
#include "banco.inl"
}
