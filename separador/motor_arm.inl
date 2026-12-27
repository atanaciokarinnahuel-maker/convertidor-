// Teléfonos. Con MEDIOS usa números de 16 bits (procesadores desde 2018): entran el doble por registro y el resultado se escucha igual.
#include "comun.hpp"
#include <algorithm>
#include <arm_neon.h>
#include <asm/hwcap.h>
#include <sys/auxv.h>
namespace {
#ifdef MEDIOS
typedef float16_t E; typedef float16x8_t VE; static const int LE = 8, VN = 3, MR = 8;
#define CARGA vld1q_f16
#define GUARDA vst1q_f16
#define SUMAPOR vfmaq_f16
#define CERO vdupq_n_f16(0)
#define FILA(i) c##i##0 = vfmaq_laneq_f16(c##i##0, q0, p, i); c##i##1 = vfmaq_laneq_f16(c##i##1, q1, p, i); c##i##2 = vfmaq_laneq_f16(c##i##2, q2, p, i);
#define NACE(i) VE c##i##0 = CERO, c##i##1 = CERO, c##i##2 = CERO; if (sigue) { c##i##0 = CARGA(y + i * 24); c##i##1 = CARGA(y + i * 24 + 8); c##i##2 = CARGA(y + i * 24 + 16); }
#define DEJA(i) GUARDA(y + i * 24, c##i##0); GUARDA(y + i * 24 + 8, c##i##1); GUARDA(y + i * 24 + 16, c##i##2);
// y[MR][NR] = suma de a[k][MR] por b[k][NR]; con "sigue" se agrega a lo que ya había
static inline void nucleo(int K, const E *__restrict a, const E *__restrict b, E *__restrict y, bool sigue = false) {
    NACE(0) NACE(1) NACE(2) NACE(3) NACE(4) NACE(5) NACE(6) NACE(7)
    for (int k = 0; k < K; k++, a += 8, b += 24) { const VE p = CARGA(a), q0 = CARGA(b), q1 = CARGA(b + 8), q2 = CARGA(b + 16); FILA(0) FILA(1) FILA(2) FILA(3) FILA(4) FILA(5) FILA(6) FILA(7) }
    DEJA(0) DEJA(1) DEJA(2) DEJA(3) DEJA(4) DEJA(5) DEJA(6) DEJA(7)
}
#else
typedef float E; typedef float32x4_t VE; static const int LE = 4, VN = 4, MR = 4;
#define CARGA vld1q_f32
#define GUARDA vst1q_f32
#define SUMAPOR vfmaq_f32
#define CERO vdupq_n_f32(0)
#define FILA(i) c##i##0 = vfmaq_laneq_f32(c##i##0, q0, p, i); c##i##1 = vfmaq_laneq_f32(c##i##1, q1, p, i); c##i##2 = vfmaq_laneq_f32(c##i##2, q2, p, i); c##i##3 = vfmaq_laneq_f32(c##i##3, q3, p, i);
#define NACE(i) VE c##i##0 = CERO, c##i##1 = CERO, c##i##2 = CERO, c##i##3 = CERO; if (sigue) { c##i##0 = CARGA(y + i * 16); c##i##1 = CARGA(y + i * 16 + 4); c##i##2 = CARGA(y + i * 16 + 8); c##i##3 = CARGA(y + i * 16 + 12); }
#define DEJA(i) GUARDA(y + i * 16, c##i##0); GUARDA(y + i * 16 + 4, c##i##1); GUARDA(y + i * 16 + 8, c##i##2); GUARDA(y + i * 16 + 12, c##i##3);
static inline void nucleo(int K, const E *__restrict a, const E *__restrict b, E *__restrict y, bool sigue = false) {
    NACE(0) NACE(1) NACE(2) NACE(3)
    for (int k = 0; k < K; k++, a += 4, b += 16) { const VE p = CARGA(a), q0 = CARGA(b), q1 = CARGA(b + 4), q2 = CARGA(b + 8), q3 = CARGA(b + 12); FILA(0) FILA(1) FILA(2) FILA(3) }
    DEJA(0) DEJA(1) DEJA(2) DEJA(3)
}
#endif
static const int LF = 4, BA = 4, BB = 6; // baldosas de la atención entre franjas
#ifdef MEDIOS
static inline __attribute__((always_inline)) float32x4_t cargaF(const E *p) { return vcvt_f32_f16(vld1_f16(p)); }
static inline __attribute__((always_inline)) void guardaF(E *p, float32x4_t v) { vst1_f16(p, vcvt_f16_f32(v)); }
#else
static inline __attribute__((always_inline)) float32x4_t cargaF(const E *p) { return vld1q_f32(p); }
static inline __attribute__((always_inline)) void guardaF(E *p, float32x4_t v) { vst1q_f32(p, v); }
#endif
}
namespace {
#include "cuentas.inl"
#include "puntos.inl"
#include "voces.inl"
#include "instrumentos.inl"
#include "banco.inl"
}
