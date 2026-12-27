// Las cuentas pesadas, escritas una sola vez y compiladas para cada juego de instrucciones.
// Los datos viajan en "mazos": NR momentos juntos, una fila por característica. Así cada instrucción trabaja sobre
// varios momentos a la vez y nunca hay que dar vuelta las tablas.
// Quien incluye esto define: E (número), LE (cuántos E por registro), VN (registros por fila), MR (filas por núcleo),
//   LF (flotantes por registro), nucleo(), cargaF() y guardaF().
static const int NR = LE * VN;
typedef float F __attribute__((vector_size(LF * 4), aligned(4)));
typedef int32_t I __attribute__((vector_size(LF * 4), aligned(4)));
#define AD static inline __attribute__((always_inline))
AD F todo(float x) { F r; for (int i = 0; i < LF; i++) r[i] = x; return r; }
AD F mayor(F a, F b) { return a > b ? a : b; }
AD F menor(F a, F b) { return a < b ? a : b; }
AD F raiz(F a) { F r; for (int i = 0; i < LF; i++) r[i] = __builtin_sqrtf(a[i]); return r; }
AD F absoluto(F a) { return (F)((I)a & 0x7fffffff); }

AD F expo(F x) { // e^x, con error de una parte en diez millones
    x = menor(mayor(x, todo(-87.f)), todo(88.f));
    F n = x * 1.44269504f + 12582912.f; I k = (I)n - 0x4b400000; n = n - 12582912.f;
    F r = x - n * 0.693145752f; r = r - n * 1.42860677e-6f;
    F p = r * 1.38888889e-3f + 8.33333333e-3f; p = p * r + 4.16666667e-2f; p = p * r + .166666667f; p = p * r + .5f; p = p * r + 1.f; p = p * r + 1.f;
    return p * (F)((k + 127) << 23);
}
AD F sigmoide(F x) { return 1.f / (1.f + expo(-x)); }
AD F tangente(F x) { return 1.f - 2.f / (expo(x + x) + 1.f); }
AD F gelu(F x) { // x por la campana acumulada
    F a = absoluto(x) * .707106781f, t = 1.f / (1.f + a * .3275911f);
    F p = t * 1.061405429f - 1.453152027f; p = p * t + 1.421413741f; p = p * t - .284496736f; p = p * t + .254829592f;
    F c = p * t * expo(-a * a) * .5f; return x * (x > 0.f ? 1.f - c : c);
}
static const float LG[10] = {9.999999954e-01f, -4.999990399e-01f, 3.333000404e-01f, -2.495455887e-01f, 1.967811726e-01f, -1.531186310e-01f, 1.061426469e-01f, -5.706420075e-02f, 1.990716092e-02f, -3.256378471e-03f};
AD F logmas(F y) { // ln(1 + y) para y entre 0 y 1
    F p = y * LG[9] + LG[8]; for (int i = 7; i >= 0; i--) p = p * y + LG[i]; return p * y;
}
AD F masblando(F x) { return mayor(x, todo(0.f)) + logmas(expo(-absoluto(x))); } // softplus

// Una capa lineal: pesos en tiras de MR salidas. y = W x + b
struct Lineal {
    int ent = 0, sal = 0; Bloque<E> w; Bloque<float> b; bool sesgo = false;
    void carga(const Tabla &W, const Tabla *B, bool vuelta = false) {
        sal = W.d[0]; ent = W.d[1] * W.d[2] * W.d[3]; if (vuelta) std::swap(sal, ent);
        w.pide((size_t)((sal + MR - 1) / MR) * MR * ent);
        for (int g = 0; g < sal; g += MR) for (int k = 0; k < ent; k++) for (int i = 0; i < MR; i++)
            w[(size_t)g * ent + k * MR + i] = g + i < sal ? (E)W.v(vuelta ? (size_t)k * sal + g + i : (size_t)(g + i) * ent + k) : (E)0;
        sesgo = B != nullptr; if (sesgo) { b.pide(sal + MR); for (int i = 0; i < sal; i++) b[i] = B->v(i); }
    }
    // x: [ent][NR]  y: [sal redondeado a MR][NR]
    void corre(const E *x, E *y, int desde, int hasta) const {
        for (int g = desde; g < hasta; g += MR) {
            nucleo(ent, w.p + (size_t)g * ent, x, y + (size_t)g * NR);
            if (sesgo) for (int i = 0; i < MR && g + i < sal; i++) { E *q = y + (size_t)(g + i) * NR; const E v = (E)b[g + i]; for (int j = 0; j < NR; j++) q[j] = (E)(q[j] + v); }
        }
    }
    void corre(const E *x, E *y) const { corre(x, y, 0, sal); }
    int alto() const { return (sal + MR - 1) / MR * MR; }
};

template <class G> AD void cadaV(E *y, const E *x, size_t n, G g) { for (size_t i = 0; i < n; i += LE) GUARDA(y + i, g(CARGA(x + i))); }
template <class G> AD void cada(E *y, const E *x, int n, G g) { for (int i = 0; i < n; i += LF) guardaF(y + i, g(cargaF(x + i))); }

#ifdef MEDIOS
#include "medios.inl"
#else
AD VE geluV(VE x) { return (VE)gelu((F)x); }
AD VE masblandoV(VE x) { return (VE)masblando((F)x); }
// Softmax hacia abajo de cada columna: s[filas][COL]. Deja cada columna sumando uno, multiplicada antes por "esc"
template <int COL> AD void reparto(E *s, int filas, float esc) {
    const F e = todo(esc); F m[COL / LF], suma[COL / LF]; for (int c = 0; c < COL / LF; c++) { m[c] = todo(-1e30f); suma[c] = todo(0.f); }
    for (int t = 0; t < filas; t++) for (int c = 0; c < COL / LF; c++) m[c] = mayor(m[c], cargaF(s + (size_t)t * COL + c * LF));
    for (int t = 0; t < filas; t++) for (int c = 0; c < COL / LF; c++) { E *q = s + (size_t)t * COL + c * LF; const F v = expo((cargaF(q) - m[c]) * e); suma[c] += v; guardaF(q, v); }
    for (int c = 0; c < COL / LF; c++) suma[c] = 1.f / suma[c];
    for (int t = 0; t < filas; t++) for (int c = 0; c < COL / LF; c++) { E *q = s + (size_t)t * COL + c * LF; guardaF(q, cargaF(q) * suma[c]); }
}
#endif
// salida = valores · reparto, de a tramos cortos para que todo quede en la memoria más rápida
AD void junta(int filas, const E *v, size_t salto, const E *s, E *o, int tiras) {
    for (int t = 0; t < filas; t += 96) for (int d = 0; d < tiras; d++) nucleo(std::min(96, filas - t), v + d * salto + (size_t)t * MR, s + (size_t)t * NR, o + (size_t)d * MR * NR, t > 0);
}
