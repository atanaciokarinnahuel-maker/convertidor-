// Atención entre franjas: cada columna es un momento distinto, así que se multiplica columna con columna.
// aparejo: s[g][·] = suma en j de q[j]·k[g][j], para n franjas (hasta 8). mezcla: o[d][·] = suma en g de s[g]·v[g][d], para 8 características
static void aparejo(int J, const E *q, const E *k, size_t salto, int n, E *s) {
    VE c[8]; for (auto &v : c) v = CERO;
    if (n == 8) for (int j = 0; j < J; j++) { const VE a = CARGA(q + (size_t)j * NR); const E *z = k + (size_t)j * NR;
#pragma GCC unroll 8
        for (int i = 0; i < 8; i++) c[i] = SUMAPOR(c[i], a, CARGA(z + i * salto)); }
    else for (int j = 0; j < J; j++) { const VE a = CARGA(q + (size_t)j * NR); const E *z = k + (size_t)j * NR; for (int i = 0; i < n; i++) c[i] = SUMAPOR(c[i], a, CARGA(z + i * salto)); }
    for (int i = 0; i < n; i++) GUARDA(s + (size_t)i * NR, c[i]);
}
static void mezcla(int G, const E *s, const E *v, size_t salto, E *o) {
    VE c[8]; for (auto &z : c) z = CERO;
    for (int g = 0; g < G; g++) { const VE a = CARGA(s + (size_t)g * NR); const E *z = v + g * salto;
#pragma GCC unroll 8
        for (int i = 0; i < 8; i++) c[i] = SUMAPOR(c[i], a, CARGA(z + (size_t)i * NR)); }
    for (int i = 0; i < 8; i++) GUARDA(o + (size_t)i * NR, c[i]);
}
