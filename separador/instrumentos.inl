// La red que reparte instrumentos (HT-Demucs, 6 pistas): una rama mira las frecuencias y otra la onda, y en el medio se consultan entre sí.
// Todo viaja en mazos de NR momentos: frecuencias x[fila][mazo][canal][NR], onda t[mazo][canal][NR].
struct Instrumentos : Red {
    static const int NM = 343980, FFT_ = 4096, SALTO = 1024, BINES = 2048, CU = 336, S = 6, D = 384, H = 8, DH = 48, PF = CU / NR;
    static int mazos(int l) { return (l + NR - 1) / NR; }
    struct Residual { Lineal a, b; Bloque<float> n1, n2, esc; };                                    // rama corta con pocas características
    struct Nivel { int ent, sal; Lineal conv, re; Residual r[2]; Bloque<float> bsal; bool ultimo = false; }; // "conv" baja (o sube) y "re" mezcla canales
    struct Atencion { Bloque<float> n1, n2, n3, g1, g2, no; Lineal q, k, v, sal, f1, f2; bool cruza; };
    Nivel ef[4], et[4], df[4], dt[4]; Atencion cf[5], ct[5]; Bloque<float> franja, nf, nt, pf, pt;
    int LT[5]; Fourier F4; Bloque<float> xs[5], ts[5], esp, sale, onda; Bloque<C> cua;
    struct Taller { Bloque<E> a, b, c, s; Bloque<float> f, g; Bloque<C> fr; }; std::vector<Taller> taller;

    // ---- carga ----
    static void vec(const Tabla &t, Bloque<float> &b) { b.pide(t.n()); for (size_t i = 0; i < t.n(); i++) b[i] = t.v(i); }
    // Pesos de una convolución como capa lineal: entrada ordenada [paso][canal]. orden: cómo leer W[sal][ent][k...]
    static void plana(Lineal &l, const Tabla &W, const Tabla *B) {
        const int sal = W.d[0], ent = W.d[1], k = W.d[2] * W.d[3]; std::vector<float> v(W.n()); for (int o = 0; o < sal; o++) for (int e = 0; e < ent; e++) for (int j = 0; j < k; j++) v[((size_t)o * k + j) * ent + e] = W.v(((size_t)o * ent + e) * k + j);
        Tabla t; t.tipo = 2; t.d[0] = sal; t.d[1] = k * ent; t.p = (const uint8_t *)v.data(); l.carga(t, B);
    }
    // Convolución que agranda cuatro veces (largo 8): la salida 4t+r sale de los pasos t y t-1. W[ent][sal][8]
    static void sube(Lineal &l, const Tabla &W, const Tabla &B) {
        const int ent = W.d[0], sal = W.d[1]; std::vector<float> v((size_t)sal * 4 * 2 * ent), b((size_t)sal * 4);
        for (int o = 0; o < sal; o++) for (int r = 0; r < 4; r++) { b[o * 4 + r] = B.v(o); for (int e = 0; e < ent; e++) for (int j = 0; j < 2; j++) v[((size_t)(o * 4 + r) * 2 + j) * ent + e] = W.v(((size_t)e * sal + o) * 8 + r + 4 * j); }
        Tabla t, u; t.tipo = u.tipo = 2; t.d[0] = sal * 4; t.d[1] = 2 * ent; t.p = (const uint8_t *)v.data(); u.d[0] = sal * 4; u.p = (const uint8_t *)b.data(); l.carga(t, &u);
    }
    Instrumentos(const Pesos &w, Equipo &eq) : F4(FFT_) {
        N = NM; pistas = S; LT[0] = N; for (int i = 0; i < 4; i++) LT[i + 1] = (LT[i] + 3) / 4;
        const std::string rama[4] = {"encoder.", "tencoder.", "decoder.", "tdecoder."}; Nivel *n4[4] = {ef, et, df, dt};
        eq.reparte(16 + 10, [&](int z, int) {
            if (z < 16) {
                const int r = z / 4, i = z % 4; Nivel &n = n4[r][i]; const std::string p = rama[r] + std::to_string(i) + ".";
                if (r < 2) { const Tabla &W = w[p + "conv.weight"]; n.sal = W.d[0]; n.ent = W.d[1]; plana(n.conv, W, &w[p + "conv.bias"]); }
                else { const Tabla &W = w[p + "conv_tr.weight"]; n.ent = W.d[0]; n.sal = W.d[1]; Tabla V = W; V.d[2] = 8; V.d[3] = 1; sube(n.conv, V, w[p + "conv_tr.bias"]); n.ultimo = i == 3; }
                plana(n.re, w[p + "rewrite.weight"], &w[p + "rewrite.bias"]);
                for (int j = 0; j < 2; j++) { const std::string q = p + "dc." + std::to_string(j) + "."; Residual &R = n.r[j]; plana(R.a, w[q + "0.weight"], &w[q + "0.bias"]); plana(R.b, w[q + "3.weight"], &w[q + "3.bias"]); par(w, q + "1", R.n1); par(w, q + "4", R.n2); vec(w[q + "6.scale"], R.esc); }
            } else {
                const int i = (z - 16) % 5; Atencion &a = z < 21 ? cf[i] : ct[i]; const std::string p = (z < 21 ? "x.l." : "x.lt.") + std::to_string(i) + "."; a.cruza = i & 1;
                auto trozo = [&](Lineal &l, int d) { Tabla W = w[p + "at.in_proj_weight"], B = w[p + "at.in_proj_bias"]; W.d[0] = B.d[0] = D; W.p += (size_t)d * D * D * (W.tipo == 1 ? 2 : 4); B.p += (size_t)d * D * (B.tipo == 1 ? 2 : 4); l.carga(W, &B); };
                trozo(a.q, 0); trozo(a.k, 1); trozo(a.v, 2); a.sal.carga(w[p + "at.out_proj.weight"], &w[p + "at.out_proj.bias"]); a.f1.carga(w[p + "linear1.weight"], &w[p + "linear1.bias"]); a.f2.carga(w[p + "linear2.weight"], &w[p + "linear2.bias"]);
                par(w, p + "norm1", a.n1); par(w, p + "norm2", a.n2); if (a.cruza) par(w, p + "norm3", a.n3); par(w, p + "norm_out", a.no); vec(w[p + "gamma_1.scale"], a.g1); vec(w[p + "gamma_2.scale"], a.g2);
            }
        });
        vec(w["franja"], franja); par(w, "x.norm_in", nf); par(w, "x.norm_in_t", nt);
        const int FI[5] = {512, 128, 32, 8, 0}; for (int i = 0; i < 4; i++) { xs[i].pide((size_t)FI[i] * PF * ef[i].sal * NR); ts[i].pide((size_t)mazos(LT[i + 1]) * et[i].sal * NR); }
        xs[4].pide((size_t)BINES * PF * 24 * NR); ts[4].pide((size_t)mazos(N) * 48 * NR); esp.pide((size_t)BINES * PF * 4 * NR); cua.pide((size_t)CU * S * FFT_); onda.pide((size_t)2 * mazos(N) * NR); taller.resize(eq.n);
        // posiciones: senos y cosenos fijos
        pf.pide((size_t)D * (8 + CU)); for (int k = 0; k < D / 4; k++) { const double d = exp(2. * k * -(log(10000.) / (D / 2))); for (int t = 0; t < CU; t++) { pf[(size_t)t * D + 2 * k] = (float)sin(t * d); pf[(size_t)t * D + 2 * k + 1] = (float)cos(t * d); }
            for (int f = 0; f < 8; f++) { pf[(size_t)f * D + D / 2 + 2 * k] = (float)sin(f * d); pf[(size_t)f * D + D / 2 + 2 * k + 1] = (float)cos(f * d); } }
        pt.pide((size_t)D * mazos(LT[4]) * NR); for (int t = 0; t < LT[4]; t++) for (int k = 0; k < D / 2; k++) { const double a = t / pow(10000., (double)k / (D / 2 - 1)); pt[(size_t)(t / NR) * D * NR + (size_t)k * NR + t % NR] = (float)cos(a); pt[(size_t)(t / NR) * D * NR + (size_t)(D / 2 + k) * NR + t % NR] = (float)sin(a); }
    }
    static void par(const Pesos &w, const std::string &p, Bloque<float> &b) { const Tabla &a = w[p + ".weight"], &c = w[p + ".bias"]; const int n = (int)a.n(); b.pide(2 * n); for (int i = 0; i < n; i++) { b[2 * i] = a.v(i); b[2 * i + 1] = c.v(i); } }

    // ---- piezas ----
    static void aE(const float *a, E *b, size_t n) { for (size_t i = 0; i < n; i += LF) guardaF(b + i, *(const F *)(a + i)); }
    static void cero(float *a, size_t n) { memset(a, 0, n * 4); }
    struct Suma { double s = 0, q = 0, n = 0; void mas(const Suma &o) { s += o.s; q += o.q; n += o.n; } float media() const { return (float)(s / n); } float inv(double e) const { const double m = s / n; return (float)(1. / sqrt(std::max(0., q / n - m * m) + e)); } };
    // Suma y suma de cuadrados de un mazo; "vale" es cuántas columnas cuentan
    static Suma mide(const E *a, int c, int vale) { Suma r; r.n = (double)c * vale; F s = todo(0.f), q = todo(0.f); if (vale == NR) { for (int i = 0; i < c * NR; i += LF) { const F v = cargaF(a + i); s += v; q += v * v; } for (int i = 0; i < LF; i++) { r.s += s[i]; r.q += q[i]; } } else for (int i = 0; i < c; i++) for (int j = 0; j < vale; j++) { const double v = a[(size_t)i * NR + j]; r.s += v; r.q += v * v; } return r; }
    static void normaliza(E *a, int c, const Suma &z, const float *wb) { const float m = z.media(), k = z.inv(1e-5); for (int i = 0; i < c; i++) { const float w = wb[2 * i] * k, b = wb[2 * i + 1] - m * w; for (int j = 0; j < NR; j += LF) { E *p = a + (size_t)i * NR + j; guardaF(p, cargaF(p) * w + b); } } }
    // y = a · sigmoide(b), con a y b las dos mitades de un mazo de 2c canales
    static void compuerta(const E *a, int c, float *y) { for (int i = 0; i < c * NR; i += LF) *(F *)(y + i) = cargaF(a + i) * sigmoide(cargaF(a + (size_t)c * NR + i)); }
    static void geluE(E *a, size_t n) { for (size_t i = 0; i < n; i += LF) guardaF(a + i, gelu(cargaF(a + i))); }

    // Junta los tres pasos de una convolución corta sobre el tiempo: columnas corridas d lugares a cada lado, con ceros en las puntas
    static void corrido(const float *x, int P, int p, int c, int d, E *y) { // x: [P][c][NR]
        const size_t m = (size_t)c * NR; float f[NR];
        for (int i = 0; i < c; i++) {
            const float *q = x + p * m + (size_t)i * NR, *a = p ? q - m : nullptr, *b = p + 1 < P ? q + m : nullptr;
            for (int j = 0; j < NR; j++) f[j] = j >= d ? q[j - d] : a ? a[NR + j - d] : 0.f;
            aE(f, y + (size_t)i * NR, NR); aE(q, y + (size_t)(c + i) * NR, NR);
            for (int j = 0; j < NR; j++) f[j] = j + d < NR ? q[j + d] : b ? b[j + d - NR] : 0.f;
            aE(f, y + (size_t)(2 * c + i) * NR, NR);
        }
    }
    static void agrega(const E *b, int c, const float *esc, float *x) { for (int i = 0; i < c; i++) for (int j = 0; j < NR; j += LF) { const size_t o = (size_t)i * NR + j; *(F *)(x + o) += cargaF(b + o) * sigmoide(cargaF(b + (size_t)c * NR + o)) * esc[i]; } }
    // Las dos ramas cortas sobre una fila de frecuencia
    static void residuoFila(const Nivel &n, int c, float *x, Taller &w) {
        for (int k = 0; k < 2; k++) {
            const Residual &R = n.r[k]; const int h = R.a.sal, ah = R.a.alto(), ab = R.b.alto(); w.a.pide((size_t)3 * c * NR); w.b.pide((size_t)PF * ah * NR); w.c.pide((size_t)PF * ab * NR); Suma s;
            for (int p = 0; p < PF; p++) { corrido(x, PF, p, c, 1 << k, w.a); E *b = w.b.p + (size_t)p * ah * NR; R.a.corre(w.a, b); s.mas(mide(b, h, NR)); }
            Suma z; for (int p = 0; p < PF; p++) { E *b = w.b.p + (size_t)p * ah * NR, *d = w.c.p + (size_t)p * ab * NR; normaliza(b, h, s, R.n1); geluE(b, (size_t)h * NR); R.b.corre(b, d); z.mas(mide(d, 2 * c, NR)); }
            for (int p = 0; p < PF; p++) { E *d = w.c.p + (size_t)p * ab * NR; normaliza(d, 2 * c, z, R.n2); agrega(d, c, R.esc, x + (size_t)p * c * NR); }
        }
    }
    static void limpia(float *x, int P, int c, int L) { const int v = L - (P - 1) * NR; if (v < NR) for (int i = 0; i < c; i++) cero(x + ((size_t)(P - 1) * c + i) * NR + v, NR - v); }
    // Lo mismo sobre la onda entera: la norma junta todos los momentos, así que va por etapas
    void residuoOnda(const Nivel &n, int c, float *x, int L, Equipo &eq) {
        const int P = mazos(L); auto vale = [&](int p) { return std::min(NR, L - p * NR); };
        for (int k = 0; k < 2; k++) {
            const Residual &R = n.r[k]; const int h = R.a.sal, ah = R.a.alto(), ab = R.b.alto(); static thread_local Bloque<E> B, C2; B.pide((size_t)P * ah * NR); C2.pide((size_t)P * ab * NR); E *bb = B, *cc = C2; std::vector<Suma> s(P), z(P); Suma u, v;
            eq.reparte((P + 7) / 8, [&](int g, int yo) { Taller &w = taller[yo]; w.a.pide((size_t)3 * c * NR); for (int p = g * 8; p < std::min(P, g * 8 + 8); p++) { corrido(x, P, p, c, 1 << k, w.a); E *b = bb + (size_t)p * ah * NR; R.a.corre(w.a, b); s[p] = mide(b, h, vale(p)); } });
            for (auto &q : s) u.mas(q);
            eq.reparte((P + 7) / 8, [&](int g, int) { for (int p = g * 8; p < std::min(P, g * 8 + 8); p++) { E *b = bb + (size_t)p * ah * NR, *d = cc + (size_t)p * ab * NR; normaliza(b, h, u, R.n1); geluE(b, (size_t)h * NR); R.b.corre(b, d); z[p] = mide(d, 2 * c, vale(p)); } });
            for (auto &q : z) v.mas(q);
            eq.reparte((P + 7) / 8, [&](int g, int) { for (int p = g * 8; p < std::min(P, g * 8 + 8); p++) { E *d = cc + (size_t)p * ab * NR; normaliza(d, 2 * c, v, R.n2); agrega(d, c, R.esc, x + (size_t)p * c * NR); } });
            limpia(x, P, c, L);
        }
    }

    // ---- bajada ----
    void bajaFrec(const Nivel &n, const float *x, int filas, float *y, const float *emb, Equipo &eq) { // de "filas" a filas/4
        const int c = n.ent, d = n.sal; const size_t m = (size_t)c * NR;
        eq.reparte(filas / 4, [&](int f, int yo) {
            Taller &w = taller[yo]; const int al = std::max(n.conv.alto(), n.re.alto()); w.g.pide((size_t)PF * d * NR); w.b.pide((size_t)al * NR); w.a.pide((size_t)std::max(8 * c, 3 * d) * NR);
            for (int p = 0; p < PF; p++) {
                for (int k = 0; k < 8; k++) { const int o = 4 * f - 2 + k; if (o < 0 || o >= filas) memset((void *)(w.a.p + k * m), 0, m * sizeof(E)); else aE(x + ((size_t)o * PF + p) * m, w.a.p + k * m, m); }
                n.conv.corre(w.a, w.b); float *g = w.g.p + (size_t)p * d * NR; for (int i = 0; i < d * NR; i += LF) *(F *)(g + i) = gelu(cargaF(w.b.p + i));
            }
            residuoFila(n, d, w.g, w); w.b.pide((size_t)al * NR);
            for (int p = 0; p < PF; p++) { float *z = y + ((size_t)f * PF + p) * d * NR; aE(w.g.p + (size_t)p * d * NR, w.a, (size_t)d * NR); n.re.corre(w.a, w.b); compuerta(w.b, d, z); if (emb) for (int i = 0; i < d; i++) { const float v = emb[(size_t)i * filas / 4 + f]; for (int j = 0; j < NR; j += LF) *(F *)(z + (size_t)i * NR + j) += v; } }
        });
    }
    void bajaOnda(const Nivel &n, const float *x, int L, float *y, Equipo &eq) {
        const int c = n.ent, d = n.sal, L2 = (L + 3) / 4, P = mazos(L), Q = mazos(L2);
        eq.reparte((Q + 7) / 8, [&](int g, int yo) { Taller &w = taller[yo]; w.a.pide((size_t)8 * c * NR); w.b.pide((size_t)n.conv.alto() * NR); w.f.pide(4 * NR + 8);
            for (int p = g * 8; p < std::min(Q, g * 8 + 8); p++) {
                for (int i = 0; i < c; i++) { // recorta la onda de este mazo y la reparte en ocho pasos
                    const int o = 4 * p * NR - 2; for (int j = 0; j < 4 * NR + 4;) { const int t = o + j; if (t < 0) { w.f[j++] = 0; continue; } const int b = t / NR, r = t % NR, m = std::min(NR - r, 4 * NR + 4 - j); if (b >= P) cero(w.f.p + j, m); else memcpy(w.f.p + j, x + ((size_t)b * c + i) * NR + r, m * 4); j += m; }
                    for (int k = 0; k < 8; k++) { E *z = w.a.p + (size_t)(k * c + i) * NR; const float *q = w.f.p + k; for (int j = 0; j < NR; j++) z[j] = (E)q[4 * j]; }
                }
                n.conv.corre(w.a, w.b); float *z = y + (size_t)p * d * NR; for (int i = 0; i < d * NR; i += LF) *(F *)(z + i) = gelu(cargaF(w.b.p + i));
            } });
        limpia(y, Q, d, L2); residuoOnda(n, d, y, L2, eq);
        eq.reparte((Q + 7) / 8, [&](int g, int yo) { Taller &w = taller[yo]; w.a.pide((size_t)d * NR); w.b.pide((size_t)n.re.alto() * NR); for (int p = g * 8; p < std::min(Q, g * 8 + 8); p++) { float *z = y + (size_t)p * d * NR; aE(z, w.a, (size_t)d * NR); n.re.corre(w.a, w.b); compuerta(w.b, d, z); } });
        limpia(y, Q, d, L2);
    }

    // ---- subida ----
    void subeFrec(const Nivel &n, float *x, const float *puente, int filas, float *y, Equipo &eq) { // de "filas" a filas*4
        const int c = n.ent, d = n.sal; const size_t m = (size_t)c * NR, tot = (size_t)filas * PF * m; static thread_local Bloque<float> G; G.pide(tot); float *gg = G;
        eq.reparte(filas, [&](int f, int) { float *a = x + (size_t)f * PF * m; const float *b = puente + (size_t)f * PF * m; for (size_t i = 0; i < PF * m; i += LF) *(F *)(a + i) += *(const F *)(b + i); });
        eq.reparte(filas, [&](int f, int yo) {
            Taller &w = taller[yo]; float *z = gg + (size_t)f * PF * m;
            for (int p = 0; p < PF; p++) { w.a.pide(9 * m); w.b.pide((size_t)n.re.alto() * NR); for (int k = 0; k < 3; k++) { const int o = f + k - 1; if (o < 0 || o >= filas) memset((void *)(w.a.p + 3 * k * m), 0, 3 * m * sizeof(E)); else corrido(x + (size_t)o * PF * m, PF, p, c, 1, w.a.p + 3 * k * m); } n.re.corre(w.a, w.b); compuerta(w.b, c, z + p * m); }
            residuoFila(n, c, z, w);
        });
        eq.reparte(filas + 1, [&](int f, int yo) { Taller &w = taller[yo]; w.a.pide(2 * m); w.b.pide((size_t)n.conv.alto() * NR);
            for (int p = 0; p < PF; p++) {
                for (int k = 0; k < 2; k++) { const int o = f - k; if (o < 0 || o >= filas) memset((void *)(w.a.p + k * m), 0, m * sizeof(E)); else aE(gg + ((size_t)o * PF + p) * m, w.a.p + k * m, m); }
                n.conv.corre(w.a, w.b);
                for (int r = 0; r < 4; r++) { const int o = 4 * f + r - 2; if (o < 0 || o >= 4 * filas) continue; float *z = y + ((size_t)o * PF + p) * d * NR; for (int i = 0; i < d; i++) for (int j = 0; j < NR; j += LF) { const F v = cargaF(w.b.p + (size_t)(i * 4 + r) * NR + j); *(F *)(z + (size_t)i * NR + j) = n.ultimo ? v : gelu(v); } }
            } });
    }
    void subeOnda(const Nivel &n, float *x, const float *puente, int L, float *y, int L2, Equipo &eq) {
        const int c = n.ent, d = n.sal, P = mazos(L), Q = mazos(L2); const size_t m = (size_t)c * NR; static thread_local Bloque<float> G; G.pide(P * m); float *gg = G;
        for (size_t i = 0; i < P * m; i += LF) *(F *)(x + i) += *(const F *)(puente + i);
        eq.reparte((P + 7) / 8, [&](int g, int yo) { Taller &w = taller[yo]; w.a.pide(3 * m); w.b.pide((size_t)n.re.alto() * NR); for (int p = g * 8; p < std::min(P, g * 8 + 8); p++) { corrido(x, P, p, c, 1, w.a); n.re.corre(w.a, w.b); compuerta(w.b, c, gg + p * m); } });
        limpia(gg, P, c, L); residuoOnda(n, c, gg, L, eq);
        cero(y, (size_t)Q * d * NR); const int R = mazos(L + 1); // el paso L todavía recibe la cola del anterior
        eq.reparte((R + 7) / 8, [&](int g, int yo) { Taller &w = taller[yo]; w.a.pide(2 * m); w.b.pide((size_t)n.conv.alto() * NR);
            for (int p = g * 8; p < std::min(R, g * 8 + 8); p++) {
                for (int i = 0; i < c; i++) { E *a = w.a.p + (size_t)i * NR, *b = a + m; const float *q = p < P ? gg + p * m + (size_t)i * NR : nullptr, *u = p ? gg + (p - 1) * m + (size_t)i * NR : nullptr;
                    for (int j = 0; j < NR; j++) a[j] = q ? (E)q[j] : (E)0; b[0] = u ? (E)u[NR - 1] : (E)0; for (int j = 1; j < NR; j++) b[j] = a[j - 1]; }
                n.conv.corre(w.a, w.b); if (!n.ultimo) geluE(w.b, (size_t)d * 4 * NR);
                for (int i = 0; i < d; i++) for (int r = 0; r < 4; r++) { const E *q = w.b.p + (size_t)(i * 4 + r) * NR; for (int j = 0; j < NR; j++) { const int t = 4 * (p * NR + j) + r - 2; if (t >= 0 && t < L2) y[((size_t)(t / NR) * d + i) * NR + t % NR] = (float)q[j]; } }
            } });
    }

    // ---- el centro: cada rama se mira a sí misma y a la otra ----
    static void capa(const float *a, const float *wb, E *y) { // normaliza cada momento por separado
        for (int c = 0; c < NR; c += LF) { F s = todo(0.f), q = todo(0.f); for (int i = 0; i < D; i++) { const F v = *(const F *)(a + (size_t)i * NR + c); s += v; q += v * v; }
            const F m = s / (float)D, k = 1.f / raiz(mayor(q / (float)D - m * m, todo(0.f)) + 1e-5f); for (int i = 0; i < D; i++) guardaF(y + (size_t)i * NR + c, (*(const F *)(a + (size_t)i * NR + c) - m) * k * wb[2 * i] + wb[2 * i + 1]); }
    }
    void atiende(const Atencion &c, float *x, int Tq, const float *o, int Tk, const float *no, Equipo &eq) { // x consulta a o (que puede ser x mismo)
        const int P = mazos(Tq), K = mazos(Tk), GD = DH / MR, GT = NR / MR, TK = K * NR; static thread_local Bloque<E> kb, vb, qb; kb.pide((size_t)TK * D); vb.pide((size_t)TK * D); qb.pide((size_t)P * NR * D); E *kk = kb, *vv = vb, *qq = qb;
        eq.reparte((K + 3) / 4, [&](int g, int yo) { Taller &w = taller[yo]; w.a.pide((size_t)D * NR); w.b.pide((size_t)(D + MR) * NR);
            for (int p = g * 4; p < std::min(K, g * 4 + 4); p++) {
                capa(o + (size_t)p * D * NR, no, w.a); c.k.corre(w.a, w.b); for (int h = 0; h < H; h++) for (int s = 0; s < GT; s++) for (int j = 0; j < DH; j++) memcpy(kk + (((size_t)h * TK + p * NR + s * MR) * DH) + (size_t)j * MR, w.b.p + (size_t)(h * DH + j) * NR + s * MR, MR * sizeof(E));
                c.v.corre(w.a, w.b); for (int h = 0; h < H; h++) for (int d = 0; d < GD; d++) { const E *u = w.b.p + (size_t)(h * DH + d * MR) * NR; E *z = vv + (((size_t)h * GD + d) * TK + p * NR) * MR; for (int t = 0; t < NR; t++) for (int i = 0; i < MR; i++) z[t * MR + i] = u[(size_t)i * NR + t]; }
            } });
        std::vector<Suma> su(P); const float esc = 1.f / sqrtf((float)DH);
        eq.reparte(P, [&](int p, int yo) { Taller &w = taller[yo]; w.a.pide((size_t)D * NR); w.b.pide((size_t)(D * 4 + MR) * NR); w.c.pide((size_t)(D + MR) * NR); w.s.pide((size_t)(TK + 2 * MR) * NR); float *a = x + (size_t)p * D * NR; E *q = qq + (size_t)p * D * NR;
            capa(a, c.n1, w.a); c.q.corre(w.a, q);
            for (int h = 0; h < H; h++) { for (int t = 0; t < Tk; t += MR) nucleo(DH, kk + ((size_t)h * TK + t) * DH, q + (size_t)h * DH * NR, w.s.p + (size_t)t * NR); reparto(w.s, Tk, esc); for (int d = 0; d < GD; d++) nucleo(Tk, vv + ((size_t)h * GD + d) * TK * MR, w.s, w.a.p + (size_t)(h * DH + d * MR) * NR); }
            c.sal.corre(w.a, w.c); w.f.pide((size_t)D * NR); for (int i = 0; i < D; i++) for (int j = 0; j < NR; j += LF) *(F *)(w.f.p + (size_t)i * NR + j) = *(const F *)(a + (size_t)i * NR + j) + cargaF(w.c.p + (size_t)i * NR + j) * c.g1[i];
            capa(w.f, c.cruza ? c.n3 : c.n2, w.a); c.f1.corre(w.a, w.b); geluE(w.b, (size_t)c.f1.sal * NR); c.f2.corre(w.b, w.c);
            float *z = sale.p + (size_t)p * D * NR; for (int i = 0; i < D; i++) for (int j = 0; j < NR; j += LF) *(F *)(z + (size_t)i * NR + j) = *(const F *)(w.f.p + (size_t)i * NR + j) + cargaF(w.c.p + (size_t)i * NR + j) * c.g2[i];
            const int vale = std::min(NR, Tq - p * NR); Suma r; r.n = (double)D * vale; for (int i = 0; i < D; i++) for (int j = 0; j < vale; j++) { const double v = z[(size_t)i * NR + j]; r.s += v; r.q += v * v; } su[p] = r; });
        Suma u; for (auto &r : su) u.mas(r); const float m = u.media(), k = u.inv(1e-5);
        eq.reparte((P + 7) / 8, [&](int g, int) { for (int p = g * 8; p < std::min(P, g * 8 + 8); p++) for (int i = 0; i < D; i++) { const float w = c.no[2 * i] * k, b = c.no[2 * i + 1] - m * w; for (int j = 0; j < NR; j += LF) { const size_t o2 = ((size_t)p * D + i) * NR + j; *(F *)(x + o2) = *(const F *)(sale.p + o2) * w + b; } } });
    }
    void centro(float *x, float *t, Equipo &eq) {
        const int TF = 8 * CU, PT = mazos(LT[4]); Bloque<E> b((size_t)D * NR); sale.pide((size_t)std::max(8 * PF, PT) * D * NR); static thread_local Bloque<float> vieja; vieja.pide((size_t)8 * PF * D * NR);
        for (int f = 0; f < 8; f++) for (int p = 0; p < PF; p++) { float *a = x + ((size_t)f * PF + p) * D * NR; capa(a, nf, b); for (int i = 0; i < D; i++) for (int j = 0; j < NR; j++) a[(size_t)i * NR + j] = (float)b[(size_t)i * NR + j] + (i < D / 2 ? pf[(size_t)(p * NR + j) * D + i] : pf[(size_t)f * D + i]); }
        for (int p = 0; p < PT; p++) { float *a = t + (size_t)p * D * NR; capa(a, nt, b); for (int i = 0; i < D * NR; i++) a[i] = (float)b[i] + pt[(size_t)p * D * NR + i]; }
        for (int i = 0; i < 5; i++) {
            if (!(i & 1)) { atiende(cf[i], x, TF, x, TF, cf[i].n1, eq); atiende(ct[i], t, LT[4], t, LT[4], ct[i].n1, eq); }
            else { memcpy(vieja.p, x, (size_t)8 * PF * D * NR * 4); atiende(cf[i], x, TF, t, LT[4], cf[i].n2, eq); atiende(ct[i], t, LT[4], vieja, TF, ct[i].n2, eq); }
        }
        limpia(t, PT, D, LT[4]);
    }

    // ---- sonido a cuadros y vuelta ----
    void espectro(const float *const e[2], Equipo &eq) { // bordes en espejo, dos veces, igual que el original
        const int borde = SALTO / 2 * 3, largo = N + 2 * borde + (CU * SALTO - N);
        auto en = [&](int c, int i) { i -= borde; if (i < 0) i = -i; if (i >= N) i = 2 * (N - 1) - i; return e[c][i]; };
        auto en2 = [&](int c, int i) { i -= FFT_ / 2; if (i < 0) i = -i; if (i >= largo) i = 2 * (largo - 1) - i; return en(c, i); };
        eq.reparte(CU / 8, [&](int g, int yo) { Taller &w = taller[yo]; w.fr.pide(FFT_); C *b = w.fr; for (int t = g * 8; t < g * 8 + 8; t++) {
            const int o = (t + 2) * SALTO; for (int i = 0; i < FFT_; i++) { const float v = F4.ventana[i] / 64.f; b[i] = {en2(0, o + i) * v, en2(1, o + i) * v}; } F4.correr<false>(b);
            for (int f = 0; f < BINES; f++) { const C p = b[f], q = b[(FFT_ - f) & (FFT_ - 1)]; float *z = esp.p + ((size_t)f * PF + t / NR) * 4 * NR + t % NR; z[0] = (p.r + q.r) * .5f; z[NR] = (p.i - q.i) * .5f; z[2 * NR] = (p.i + q.i) * .5f; z[3 * NR] = (q.r - p.r) * .5f; }
        } });
    }
    static void centrar(float *a, size_t n, float &media, float &desvio) { double s = 0, q = 0; for (size_t i = 0; i < n; i++) s += a[i]; s /= n; for (size_t i = 0; i < n; i++) { const double d = a[i] - s; q += d * d; } media = (float)s; desvio = (float)sqrt(q / (n - 1)); const float k = 1.f / (1e-5f + desvio); for (size_t i = 0; i < n; i++) a[i] = (a[i] - media) * k; }

    void correr(const float *const e[2], float *const *y, Equipo &eq) override {
        float mf, df_, mt, dt_; espectro(e, eq); centrar(esp, (size_t)BINES * PF * 4 * NR, mf, df_);
        { std::vector<float> a((size_t)2 * N); memcpy(a.data(), e[0], (size_t)N * 4); memcpy(a.data() + N, e[1], (size_t)N * 4); centrar(a.data(), a.size(), mt, dt_); cero(onda, onda.n); for (int c = 0; c < 2; c++) for (int t = 0; t < N; t++) onda[((size_t)(t / NR) * 2 + c) * NR + t % NR] = a[(size_t)c * N + t]; }
        const int FI[5] = {2048, 512, 128, 32, 8};
        for (int i = 0; i < 4; i++) { bajaOnda(et[i], i ? ts[i - 1].p : onda.p, LT[i], ts[i], eq); bajaFrec(ef[i], i ? xs[i - 1].p : esp.p, FI[i], xs[i], i ? nullptr : franja.p, eq); }
        Bloque<float> x((size_t)8 * PF * D * NR), t((size_t)mazos(LT[4]) * D * NR), x2, t2; memcpy(x.p, xs[3].p, (size_t)8 * PF * D * NR * 4); memcpy(t.p, ts[3].p, (size_t)mazos(LT[4]) * D * NR * 4);
        centro(x, t, eq);
        for (int i = 0; i < 4; i++) {
            x2 = Bloque<float>((size_t)FI[3 - i] * PF * df[i].sal * NR); subeFrec(df[i], x, xs[3 - i], FI[4 - i], x2, eq); std::swap(x.p, x2.p); std::swap(x.n, x2.n);
            t2 = Bloque<float>((size_t)mazos(LT[3 - i]) * dt[i].sal * NR); subeOnda(dt[i], t, ts[3 - i], LT[4 - i], t2, LT[3 - i], eq); std::swap(t.p, t2.p); std::swap(t.n, t2.n);
        }
        eq.reparte(CU, [&](int q, int) { const int p = q / NR, j = q % NR; for (int s = 0; s < S; s++) { // de cuadros a sonido
            C *b = cua.p + ((size_t)s * CU + q) * FFT_; auto v = [&](int f, int k) { return x[(((size_t)f * PF + p) * S * 4 + s * 4 + k) * NR + j] * df_ + mf; };
            b[0] = {v(0, 0), v(0, 2)}; b[BINES] = {0, 0}; for (int f = 1; f < BINES; f++) { const C L{v(f, 0), v(f, 1)}, R{v(f, 2), v(f, 3)}; b[f] = {L.r - R.i, L.i + R.r}; b[FFT_ - f] = {L.r + R.i, R.r - L.i}; }
            F4.correr<true>(b); } });
        eq.reparte(S * 2, [&](int z, int) {
            const int s = z / 2, c = z % 2, borde = SALTO / 2 * 3, d = FFT_ / 2 + borde; std::vector<float> a((size_t)CU * SALTO + 2 * borde + 2 * FFT_, 0.f), q(a.size(), 0.f); const float *v = F4.ventana.data(), k = 64.f / FFT_;
            for (int i = 0; i < CU + 4; i++) { float *u = q.data() + (size_t)i * SALTO; for (int j = 0; j < FFT_; j++) u[j] += v[j] * v[j]; }
            for (int i = 0; i < CU; i++) { const C *b = cua.p + ((size_t)s * CU + i) * FFT_; float *u = a.data() + (size_t)(i + 2) * SALTO; if (c) for (int j = 0; j < FFT_; j++) u[j] += b[j].i * v[j]; else for (int j = 0; j < FFT_; j++) u[j] += b[j].r * v[j]; }
            for (int i = 0; i < N; i++) y[z][i] = a[i + d] * k / std::max(q[i + d], 1e-8f) + t[((size_t)(i / NR) * S * 2 + z) * NR + i % NR] * dt_ + mt;
        });
    }
};
