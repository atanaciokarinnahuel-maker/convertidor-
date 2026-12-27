// Las funciones curvas con números de 16 bits: ocho por registro. El error queda por debajo del redondeo propio de esos números
#define U(x) vdupq_n_f16((float16_t)(x))
static inline __attribute__((always_inline)) VE expoM(VE y, int corre) { // e^y · 2^corre, para y entre -(9,7 + 0,69·corre) y 0
    const VE n = vrndnq_f16(vmulq_f16(y, U(1.442695)));
    VE r = vfmaq_f16(y, n, U(-.693359375)); r = vfmaq_f16(r, n, U(2.1219444e-4));
    VE p = vfmaq_f16(U(.16790926), r, U(.041458542)); p = vfmaq_f16(U(.5000436), p, r); p = vfmaq_f16(U(1.), p, r); p = vfmaq_f16(U(1.), p, r);
    return vmulq_f16(p, vreinterpretq_f16_s16(vshlq_n_s16(vaddq_s16(vcvtq_s16_f16(n), vdupq_n_s16((int16_t)(15 + corre))), 10)));
}
static inline __attribute__((always_inline)) VE expoN(VE y) { return expoM(vmaxq_f16(y, U(-9.6)), 0); }
static inline __attribute__((always_inline)) VE geluV(VE x) {
    const VE a = vmulq_f16(vabsq_f16(x), U(.70710678)), d = vfmaq_f16(U(1.), a, U(.47047)); VE t = vrecpeq_f16(d); t = vmulq_f16(t, vrecpsq_f16(d, t));
    VE p = vfmaq_f16(U(-.0479399), t, U(.3739278)); p = vfmaq_f16(U(.1740121), p, t); // medios valores: ya viene dividido por dos
    const VE c = vmulq_f16(vmulq_f16(p, t), expoN(vnegq_f16(vmulq_f16(a, a)))); // cola de la campana a la izquierda de -|x|
    return vfmsq_f16(vmaxq_f16(x, CERO), vabsq_f16(x), c);
}
static inline __attribute__((always_inline)) VE masblandoV(VE x) {
    const VE e = expoN(vnegq_f16(vabsq_f16(x))); VE p = vfmaq_f16(U(-.15965414), e, U(.042458657)); p = vfmaq_f16(U(.30769656), p, e); p = vfmaq_f16(U(-.49725812), p, e); p = vfmaq_f16(U(.99995211), p, e);
    return vfmaq_f16(vmaxq_f16(x, CERO), p, e);
}
// Softmax de cada columna. Se guarda agrandado 32 veces mientras se suma, para no perder los valores chicos
template <int COL> static inline __attribute__((always_inline)) void reparto(E *s, int filas, float esc) {
    enum { K = COL / LE }; VE m[K]; float32x4_t su[K][2]; for (int c = 0; c < K; c++) { m[c] = U(-65504); su[c][0] = su[c][1] = vdupq_n_f32(0); }
    for (int t = 0; t < filas; t++) for (int c = 0; c < K; c++) m[c] = vmaxq_f16(m[c], CARGA(s + (size_t)t * COL + c * LE));
    const VE e = U(esc);
    for (int t = 0; t < filas; t += 8) {
        VE p[K]; for (int c = 0; c < K; c++) p[c] = CERO; const int h = t + 8 < filas ? t + 8 : filas;
        for (int i = t; i < h; i++) for (int c = 0; c < K; c++) { E *q = s + (size_t)i * COL + c * LE; const VE v = expoM(vmaxq_f16(vmulq_f16(vsubq_f16(CARGA(q), m[c]), e), U(-13.)), 5); p[c] = vaddq_f16(p[c], v); GUARDA(q, v); }
        for (int c = 0; c < K; c++) { su[c][0] = vaddq_f32(su[c][0], vcvt_f32_f16(vget_low_f16(p[c]))); su[c][1] = vaddq_f32(su[c][1], vcvt_high_f32_f16(p[c])); }
    }
    for (int c = 0; c < K; c++) { const float32x4_t u = vdupq_n_f32(1); m[c] = vcvt_high_f16_f32(vcvt_f16_f32(vdivq_f32(u, su[c][0])), vdivq_f32(u, su[c][1])); }
    for (int t = 0; t < filas; t++) for (int c = 0; c < K; c++) { E *q = s + (size_t)t * COL + c * LE; GUARDA(q, vmulq_f16(CARGA(q), m[c])); }
}
#undef U
