// La red que reconoce voces (familia "RoFormer"): mira el sonido partido en franjas y presta atención, por turnos,
// a lo largo del tiempo y a lo ancho de las franjas. Al final dice, para cada frecuencia y momento, cuánto es voz.
struct Voces : Red {
    int FR, D, H, DH, DQ, capas, nfft, salto, T, P, bins, J; bool polar; // DQ: largo de consultas y claves ya giradas
    struct Capa { Bloque<float> ga, gf, gn, sesgo; Lineal qkv, puerta, sal, f1, f2; };
    std::vector<Capa> capa; std::vector<std::vector<int>> franja; std::vector<Lineal> entra, m1, mh, m2; std::vector<Bloque<float>> gent;
    Bloque<float> gfin, x, esp, giros; std::vector<float> veces, frec; Bloque<E> girosT; Bloque<C> cua; Fourier F4;
    struct Taller { Bloque<E> nx, qkv, q, k, v, tk, gt, s, o, y, h, am; Bloque<float> masc, en; double r[8] = {0}; }; std::vector<Taller> taller;

    Voces(const Pesos &w, Equipo &eq) : F4(w.entero("fft")) {
        FR = w.entero("franjas"); D = w.entero("ancho"); H = w.entero("cabezas"); DH = w.entero("cabeza"); capas = 2 * w.entero("capas"); nfft = w.entero("fft"); salto = w.entero("salto");
        polar = w.entero("polar"); T = w.entero("cuadros"); pistas = w.entero("pistas"); if (const char *c = getenv("CUADROS")) T = atoi(c);
        P = (T + NR - 1) / NR; N = (T - 1) * salto; bins = nfft / 2 + 1; DQ = polar ? 2 * DH : DH;
        capa.resize(capas); franja.resize(FR); entra.resize(FR); gent.resize(FR); m1.resize(FR * pistas); mh.resize(FR * pistas); m2.resize(FR * pistas); veces.assign(bins, 0);
        const Tabla &ix = w["indices"], &cu = w["porfranja"];
        for (int f = 0, o = 0; f < FR; f++) for (int i = 0; i < cu.e(f); i++) { franja[f].push_back(ix.e(o++)); veces[franja[f].back()] += 1; }
        auto vec = [](const Tabla &t, Bloque<float> &b) { b.pide(t.n()); for (size_t i = 0; i < t.n(); i++) b[i] = t.v(i); };
        if (w.tiene("gfin")) vec(w["gfin"], gfin);
        { const Tabla &t = w["frec"]; for (size_t i = 0; i < t.n(); i++) frec.push_back(t.v(i)); } J = (int)frec.size();
        eq.reparte(capas + FR, [&](int i, int) {
            if (i < capas) {
                Capa &c = capa[i]; const std::string p = "c" + std::to_string(i) + ".";
                vec(w[p + "ga"], c.ga); vec(w[p + "gf"], c.gf); if (w.tiene(p + "gn")) vec(w[p + "gn"], c.gn);
                if (polar) { c.sesgo.pide(H * DH * 2); const Tabla &b = w[p + "sesgo"]; for (int j = 0; j < H * DH; j++) { float v = std::min(0.f, std::max((float)(-2 * M_PI), b.v(j))); c.sesgo[2 * j] = cosf(v); c.sesgo[2 * j + 1] = sinf(v); } }
                c.qkv.carga(w[p + "qkv"], nullptr); c.puerta.carga(w[p + "pu"], &w[p + "pub"]); c.sal.carga(w[p + "sal"], nullptr); c.f1.carga(w[p + "f1"], &w[p + "f1b"]); c.f2.carga(w[p + "f2"], &w[p + "f2b"]);
            } else {
                const int f = i - capas; const std::string p = "f" + std::to_string(f) + "."; vec(w[p + "g"], gent[f]); entra[f].carga(w[p + "e"], &w[p + "eb"]);
                for (int s = 0; s < pistas; s++) { const std::string r = p + "m" + std::to_string(s); m1[s * FR + f].carga(w[r + "a"], &w[r + "ab"]); if (w.tiene(r + "h")) mh[s * FR + f].carga(w[r + "h"], &w[r + "hb"]); m2[s * FR + f].carga(w[r + "b"], &w[r + "bb"]); }
            }
        });
        x.pide((size_t)FR * P * D * NR); esp.pide((size_t)bins * 4 * P * NR); cua.pide((size_t)T * nfft); taller.resize(eq.n);
        const int M = std::max(FR, P * NR); giros.pide((size_t)M * J * 2);
        for (int t = 0; t < M; t++) for (int j = 0; j < J; j++) { const double a = (double)t * frec[j]; giros[((size_t)t * J + j) * 2] = (float)cos(a); giros[((size_t)t * J + j) * 2 + 1] = (float)sin(a); }
        girosT.pide((size_t)P * NR * J * 2); for (int t = 0; t < P * NR; t++) for (int j = 0; j < J; j++) for (int l = 0; l < 2; l++) girosT[((size_t)(t / NR) * J + j) * 2 * NR + l * NR + t % NR] = (E)giros[((size_t)t * J + j) * 2 + l];
        for (auto &t : taller) {
            const Capa &c = capa[0]; const size_t M2 = std::max(FR, P);
            t.nx.pide((size_t)D * NR); t.qkv.pide((size_t)c.qkv.alto() * NR); t.tk.pide((size_t)H * DQ * NR); t.gt.pide(M2 * c.puerta.alto() * NR); t.o.pide((size_t)H * DH * NR);
            t.y.pide((size_t)c.sal.alto() * NR); t.h.pide((size_t)c.f1.alto() * NR); t.q.pide(M2 * H * DQ * NR); t.k.pide(M2 * H * DQ * NR); t.v.pide(M2 * H * DH * NR); t.s.pide(std::max((size_t)(P * NR + 2 * MR) * NR, (size_t)FR * FR * LE));
        }
    }

    static void norma(const float *a, const float *g, int n, E *y) { // lleva cada momento a largo raíz de n y aplica una ganancia aprendida
        for (int c = 0; c < NR; c += LF) {
            F s = todo(0.f); for (int d = 0; d < n; d++) { const F v = *(const F *)(a + (size_t)d * NR + c); s += v * v; }
            const F k = __builtin_sqrtf((float)n) / mayor(raiz(s), todo(1e-12f));
            for (int d = 0; d < n; d++) guardaF(y + (size_t)d * NR + c, *(const F *)(a + (size_t)d * NR + c) * k * g[d]);
        }
    }
    static void suma(float *a, const E *y, int n) { for (int i = 0; i < n * NR; i += LF) *(F *)(a + i) += cargaF(y + i); }

    // Pone la posición en consultas (q) y claves (k): cada columna es un momento o franja, con su coseno y su seno
    void ubica(const Capa &c, const E *qkv, const VE *co, const VE *se, int i, E *qs, size_t dq, E *ks, size_t dk, size_t paso) const { // paso: distancia entre características a la salida
        for (int h = 0; h < H; h++) {
            const E *q = qkv + (size_t)h * DH * NR + i, *k = qkv + (size_t)(H + h) * DH * NR + i; E *a = qs + h * dq, *b = ks + h * dk;
            if (polar) for (int j = 0; j < DH; j++) {
                const VE mq = masblandoV(CARGA(q + (size_t)j * NR)), mk = masblandoV(CARGA(k + (size_t)j * NR)); const E cb = (E)c.sesgo[(h * DH + j) * 2], sb = (E)c.sesgo[(h * DH + j) * 2 + 1];
                GUARDA(a + (size_t)j * paso, mq * co[j]); GUARDA(a + (size_t)(DH + j) * paso, mq * se[j]);
                GUARDA(b + (size_t)j * paso, mk * (co[j] * cb - se[j] * sb)); GUARDA(b + (size_t)(DH + j) * paso, mk * (se[j] * cb + co[j] * sb));
            } else for (int j = 0; j < DH; j += 2) {
                const VE cs = co[j / 2], sn = se[j / 2]; auto gira = [&](const E *r, E *z) { const VE u = CARGA(r + (size_t)j * NR), v = CARGA(r + (size_t)(j + 1) * NR); GUARDA(z + (size_t)j * paso, u * cs - v * sn); GUARDA(z + (size_t)(j + 1) * paso, v * cs + u * sn); };
                gira(q, a); gira(k, b);
            }
        }
    }
    // Con la atención ya mezclada (o): aplica las compuertas, suma y pasa por la parte densa
    void cierra(const Capa &c, float *a, E *o, const E *gt, Taller &w) const {
        for (int h = 0; h < H; h++) for (int d = 0; d < DH; d++) for (int i = 0; i < NR; i += LF) { E *r = o + (size_t)(h * DH + d) * NR + i; guardaF(r, cargaF(r) * cargaF(gt + h * NR + i)); }
        c.sal.corre(o, w.y); suma(a, w.y, D);
        norma(a, c.gf, D, w.nx); c.f1.corre(w.nx, w.h); cadaV(w.h.p, w.h.p, (size_t)c.f1.sal * NR, [](VE v) { return geluV(v); }); c.f2.corre(w.h, w.y); suma(a, w.y, D);
        if (c.gn.n) for (int i = 0; i < NR; i += LF) { // algunos modelos emparejan también la salida de cada capa
            F s = todo(0.f); for (int d = 0; d < D; d++) { const F v = *(const F *)(a + (size_t)d * NR + i); s += v * v; } const F k = __builtin_sqrtf((float)D) / mayor(raiz(s), todo(1e-12f)); for (int d = 0; d < D; d++) *(F *)(a + (size_t)d * NR + i) *= k * c.gn[d]; }
    }

    static double reloj() { return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count(); }
    // Una franja: cada momento atiende a todos los momentos
    void tiempo(const Capa &c, int f, Taller &w) const {
        const int TP = P * NR, GD = DH / MR, GT = NR / MR, ag = c.puerta.alto(); float *a = x.p + (size_t)f * P * D * NR; VE co[64], se[64]; double z0 = reloj(), z1;
        for (int p = 0; p < P; p++) {
            norma(a + (size_t)p * D * NR, c.ga, D, w.nx); c.qkv.corre(w.nx, w.qkv); E *g = w.gt.p + (size_t)p * ag * NR; c.puerta.corre(w.nx, g); cada(g, g, H * NR, [](F v) { return sigmoide(v); });
            for (int i = 0; i < NR; i += LE) {
                for (int j = 0; j < J; j++) { const E *z = girosT.p + ((size_t)p * J + j) * 2 * NR + i; co[j] = CARGA(z); se[j] = CARGA(z + NR); }
                ubica(c, w.qkv, co, se, i, w.q.p + (size_t)p * DQ * NR + i, (size_t)P * DQ * NR, w.tk.p + i, (size_t)DQ * NR, NR);
            }
            for (int h = 0; h < H; h++) {
                E *kd = w.k.p + ((size_t)h * P + p) * DQ * NR; const E *ks = w.tk.p + (size_t)h * DQ * NR;
                for (int s = 0; s < GT; s++) for (int j = 0; j < DQ; j++) memcpy(kd + ((size_t)s * DQ + j) * MR, ks + (size_t)j * NR + s * MR, MR * sizeof(E)); // claves en tiras de MR momentos
                for (int d = 0; d < GD; d++) { // valores en tiras de MR características
                    const E *o = w.qkv.p + (size_t)((2 * H + h) * DH + d * MR) * NR; E *z = w.v.p + (((size_t)h * GD + d) * TP + p * NR) * MR;
                    for (int t = 0; t < NR; t++) for (int i = 0; i < MR; i++) z[t * MR + i] = o[(size_t)i * NR + t];
                }
            }
        }
        const float esc = 1.f / sqrtf((float)DH); z1 = reloj(); w.r[0] += z1 - z0; z0 = z1;
        for (int p = 0; p < P; p++) {
            for (int h = 0; h < H; h++) {
                const E *q = w.q.p + ((size_t)h * P + p) * DQ * NR, *k = w.k.p + (size_t)h * P * DQ * NR;
                for (int t = 0; t < T; t += MR) nucleo(DQ, k + (size_t)t * DQ, q, w.s.p + (size_t)t * NR);
                reparto<NR>(w.s, T, esc);
                junta(T, w.v.p + (size_t)h * GD * TP * MR, (size_t)TP * MR, w.s, w.o.p + (size_t)h * DH * NR, GD);
            }
            z1 = reloj(); w.r[1] += z1 - z0; z0 = z1;
            cierra(c, a + (size_t)p * D * NR, w.o, w.gt.p + (size_t)p * ag * NR, w); z1 = reloj(); w.r[2] += z1 - z0; z0 = z1;
        }
    }

    // NR momentos: en cada uno, cada franja atiende a todas las franjas
    void ancho(const Capa &c, int p, Taller &w) const {
        const int ag = c.puerta.alto(); VE co[64], se[64]; const float esc = 1.f / sqrtf((float)DH); double z0 = reloj(), z1;
        for (int f = 0; f < FR; f++) {
            norma(x.p + ((size_t)f * P + p) * D * NR, c.ga, D, w.nx); c.qkv.corre(w.nx, w.qkv); E *g = w.gt.p + (size_t)f * ag * NR; c.puerta.corre(w.nx, g); cada(g, g, H * NR, [](F v) { return sigmoide(v); });
            for (int j = 0; j < J; j++) { const float *z = giros.p + ((size_t)f * J + j) * 2; E t[LE]; for (int l = 0; l < LE; l++) t[l] = (E)z[0]; co[j] = CARGA(t); for (int l = 0; l < LE; l++) t[l] = (E)z[1]; se[j] = CARGA(t); }
            // todo ordenado [cabeza][columna][franja][característica][LE], para que cada cuenta lea de corrido
            const size_t una = (size_t)FR * DQ * LE; for (int i = 0; i < NR; i += LE) { const size_t o = (size_t)(i / LE) * una + (size_t)f * DQ * LE; ubica(c, w.qkv, co, se, i, w.q.p + o, una * VN, w.k.p + o, una * VN, LE); }
            for (int h = 0; h < H; h++) for (int d = 0; d < DH; d++) for (int u = 0; u < VN; u++) memcpy(w.v.p + ((((size_t)h * VN + u) * DH + d) * FR + f) * LE, w.qkv.p + (size_t)((2 * H + h) * DH + d) * NR + u * LE, LE * sizeof(E));
        }
        w.am.pide((size_t)FR * H * DH * NR); z1 = reloj(); w.r[3] += z1 - z0; z0 = z1;
        for (int h = 0; h < H; h++) for (int u = 0; u < VN; u++) {
            const size_t una = (size_t)FR * DQ * LE, o = (size_t)h * VN + u; cruce(DQ, w.q.p + o * una, (size_t)DQ * LE, FR, w.k.p + o * una, (size_t)DQ * LE, FR, w.s, (size_t)FR * LE, LE);
            for (int f = 0; f < FR; f++) reparto<LE>(w.s.p + (size_t)f * FR * LE, FR, esc);
            cruce(FR, w.s, (size_t)FR * LE, FR, w.v.p + o * DH * FR * LE, (size_t)FR * LE, DH, w.am.p + (size_t)h * DH * NR + u * LE, (size_t)H * DH * NR, NR);
        }
        z1 = reloj(); w.r[4] += z1 - z0; z0 = z1;
        for (int f = 0; f < FR; f++) cierra(c, x.p + ((size_t)f * P + p) * D * NR, w.am.p + (size_t)f * H * DH * NR, w.gt.p + (size_t)f * ag * NR, w);
        z1 = reloj(); w.r[5] += z1 - z0;
    }

    void espectro(const float *const e[2], Equipo &eq) { // dos canales por transformada: uno en la parte real y otro en la imaginaria
        const int m = nfft / 2; auto en = [&](int c, int i) { if (i < 0) i = -i; if (i >= N) i = 2 * (N - 1) - i; return e[c][i]; };
        eq.reparte((T + 15) / 16, [&](int g, int) { for (int t = g * 16; t < std::min(T, g * 16 + 16); t++) {
            C *b = cua.p + (size_t)t * nfft; for (int i = 0; i < nfft; i++) { const int o = t * salto - m + i; const float v = F4.ventana[i]; b[i] = {en(0, o) * v, en(1, o) * v}; }
            F4.correr<false>(b);
            for (int f = 0; f < bins; f++) { const C p = b[f], q = b[(nfft - f) & (nfft - 1)]; float *z = esp.p + (size_t)f * 4 * P * NR + t; const size_t s = (size_t)P * NR;
                z[0] = (p.r + q.r) * .5f; z[s] = (p.i - q.i) * .5f; z[2 * s] = (p.i + q.i) * .5f; z[3 * s] = (q.r - p.r) * .5f; }
        } });
    }

    void correr(const float *const e[2], float *const *y, Equipo &eq) override {
        const size_t s = (size_t)P * NR; espectro(e, eq);
        eq.reparte(FR, [&](int f, int yo) { // entrada: cada franja, a D características
            Taller &w = taller[yo]; const int n = (int)franja[f].size(); w.en.pide((size_t)n * 4 * NR); Bloque<E> &a = w.h, &b = w.y; a.pide((size_t)n * 4 * NR);
            for (int p = 0; p < P; p++) {
                for (int i = 0; i < n; i++) for (int c = 0; c < 4; c++) memcpy(w.en.p + (size_t)(i * 4 + c) * NR, esp.p + ((size_t)franja[f][i] * 4 + c) * s + p * NR, NR * 4);
                norma(w.en, gent[f], n * 4, a); entra[f].corre(a, b); float *z = x.p + ((size_t)f * P + p) * D * NR; for (int i = 0; i < D * NR; i += LF) *(F *)(z + i) = cargaF(b.p + i);
            }
        });
        for (int i = 0; i < capas; i += 2) {
            eq.reparte(FR, [&](int f, int yo) { tiempo(capa[i], f, taller[yo]); });
            eq.reparte(P, [&](int p, int yo) { ancho(capa[i + 1], p, taller[yo]); }); if (dice) dice((i + 2.) / (capas + 1));
        }
        if (getenv("PERFIL")) { double r[6] = {0}; for (auto &t : taller) for (int i = 0; i < 6; i++) { r[i] += t.r[i]; t.r[i] = 0; } printf("tiempo: prepara %.2f atiende %.2f denso %.2f | ancho: prepara %.2f atiende %.2f denso %.2f\n", r[0], r[1], r[2], r[3], r[4], r[5]); }
        for (int st = 0; st < pistas; st++) {
            eq.reparte(P, [&](int p, int yo) { // salida: qué parte de cada frecuencia es la voz
                Taller &w = taller[yo]; w.masc.pide((size_t)bins * 4 * NR); memset(w.masc.p, 0, (size_t)bins * 4 * NR * 4);
                for (int f = 0; f < FR; f++) {
                    const Lineal &A = m1[st * FR + f], &M = mh[st * FR + f], &B = m2[st * FR + f]; const int n = (int)franja[f].size() * 4; const float *a = x.p + ((size_t)f * P + p) * D * NR; w.h.pide((size_t)A.alto() * NR); w.qkv.pide((size_t)B.alto() * NR);
                    if (gfin.n) norma(a, gfin, D, w.nx); else for (int i = 0; i < D * NR; i += LF) guardaF(w.nx.p + i, *(const F *)(a + i));
                    A.corre(w.nx, w.h); cada(w.h.p, w.h.p, A.sal * NR, [](F v) { return tangente(v); }); const E *in = w.h; if (M.sal) { w.am.pide((size_t)M.alto() * NR); M.corre(w.h, w.am); cada(w.am.p, w.am.p, M.sal * NR, [](F v) { return tangente(v); }); in = w.am; } B.corre(in, w.qkv);
                    for (int i = 0; i < n; i++) { float *z = w.masc.p + ((size_t)franja[f][i / 4] * 4 + i % 4) * NR; const E *u = w.qkv.p + (size_t)i * NR, *v = u + (size_t)n * NR; for (int j = 0; j < NR; j += LF) *(F *)(z + j) += cargaF(u + j) * sigmoide(cargaF(v + j)); }
                }
                for (int j = 0; j < NR && p * NR + j < T; j++) {
                    const int t = p * NR + j; C *b = cua.p + (size_t)t * nfft; b[0] = {0, 0};
                    for (int f = 1; f < bins; f++) {
                        const float *z = esp.p + (size_t)f * 4 * s + t, *m = w.masc.p + (size_t)f * 4 * NR + j; const float k = 1.f / veces[f];
                        const C L{(z[0] * m[0] - z[s] * m[NR]) * k, (z[0] * m[NR] + z[s] * m[0]) * k}, R{(z[2 * s] * m[2 * NR] - z[3 * s] * m[3 * NR]) * k, (z[2 * s] * m[3 * NR] + z[3 * s] * m[2 * NR]) * k};
                        if (f == bins - 1) b[f] = {L.r, R.r}; else { b[f] = {L.r - R.i, L.i + R.r}; b[nfft - f] = {L.r + R.i, R.r - L.i}; }
                    }
                    F4.correr<true>(b);
                }
            });
            eq.reparte(2, [&](int c, int) { // suma las ventanas y corrige por el solape
                float *z = y[st * 2 + c]; std::vector<float> a((size_t)N + 2 * nfft, 0.f), q((size_t)N + 2 * nfft, 0.f); const float k = 1.f / nfft;
                for (int t = 0; t < T; t++) { const C *b = cua.p + (size_t)t * nfft; float *d = a.data() + (size_t)t * salto, *u = q.data() + (size_t)t * salto; const float *v = F4.ventana.data();
                    if (c) for (int i = 0; i < nfft; i++) d[i] += b[i].i * v[i]; else for (int i = 0; i < nfft; i++) d[i] += b[i].r * v[i];
                    for (int i = 0; i < nfft; i++) u[i] += v[i] * v[i]; }
                for (int i = 0; i < N; i++) z[i] = a[i + nfft / 2] * k / std::max(q[i + nfft / 2], 1e-11f);
            });
        }
    }
};
