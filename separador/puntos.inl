// Atención entre franjas: cada columna es un momento distinto, así que se multiplica columna con columna, de a baldosas de A por B.
// s[a][b] = suma en j de q[a][j]·k[b][j]; todos los números van de a LE columnas
template <int A, int B> static inline __attribute__((always_inline)) void baldosa(int J, const E *__restrict q, size_t sq, const E *__restrict k, size_t sk, E *__restrict s, size_t sa, size_t sb) {
    VE c[A][B]; for (int a = 0; a < A; a++) for (int b = 0; b < B; b++) c[a][b] = CERO;
    for (int j = 0; j < J; j++) {
        VE u[A];
#pragma GCC unroll 8
        for (int a = 0; a < A; a++) u[a] = CARGA(q + a * sq + (size_t)j * LE);
#pragma GCC unroll 8
        for (int b = 0; b < B; b++) { const VE v = CARGA(k + b * sk + (size_t)j * LE);
#pragma GCC unroll 8
            for (int a = 0; a < A; a++) c[a][b] = SUMAPOR(c[a][b], u[a], v); }
    }
    for (int a = 0; a < A; a++) for (int b = 0; b < B; b++) GUARDA(s + a * sa + b * sb, c[a][b]);
}
static void cruce(int J, const E *q, size_t sq, int na, const E *k, size_t sk, int nb, E *s, size_t sa, size_t sb) {
    int b = 0; auto tira = [&](auto ancho) { constexpr int B = decltype(ancho)::value; int a = 0; const E *kb = k + b * sk; E *z = s + b * sb;
        for (; a + BA <= na; a += BA) baldosa<BA, B>(J, q + a * sq, sq, kb, sk, z + a * sa, sa, sb); for (; a < na; a++) baldosa<1, B>(J, q + a * sq, sq, kb, sk, z + a * sa, sa, sb); b += B; };
    while (b + BB <= nb) tira(std::integral_constant<int, BB>()); while (b + 2 <= nb) tira(std::integral_constant<int, 2>()); while (b < nb) tira(std::integral_constant<int, 1>());
}
