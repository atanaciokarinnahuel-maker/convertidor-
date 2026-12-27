// Separador propio: primero saca la voz de la canción entera y después, si se pide, reparte los instrumentos de lo que quedó.
// Corre como proceso aparte: si al teléfono le falta memoria se cierra solo este proceso y la app sigue.
//
// Uso: separar entrada.f32 carpeta voz|todo voces.sep instrumentos.sep [notas|-] [hilos]
//   entrada.f32: estéreo intercalado, 44100 Hz, flotante de 32 bits
//   notas: comienzo del nombre de dos archivos donde se anota con cuántos hilos rinde más este teléfono
// Deja voz.wav, restos.wav (lo dudoso: voz y música en el mismo lugar) y pista.wav; o en vez de pista: bateria, bajo, guitarra, piano y otros.
// La suma de lo que deja es siempre la canción original. Avisa "avance=0.123" y "etapa=voz|instrumentos" por la salida.
#include "comun.hpp"
#ifdef __aarch64__
extern const Juego J16, J32; static const Juego *JUEGOS[] = {&J16, &J32};
#else
extern const Juego J512, J256, J128; static const Juego *JUEGOS[] = {&J512, &J256, &J128};
#endif
static const int SR = 44100;
[[noreturn]] static void corta(int cual, const char *que, const char *mas = "") { fprintf(stderr, "%s%s\n", que, mas); exit(cual); }
static double reloj() { return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count(); }

struct Entrada { // la canción, de a pedazos; fuera de los bordes hay silencio
    FILE *f; int64_t total;
    explicit Entrada(const char *r) : f(fopen(r, "rb")) { if (!f) corta(3, "No se pudo abrir el audio"); fseeko(f, 0, SEEK_END); total = ftello(f) / 8; if (total < 1) corta(3, "El audio está vacío"); }
    ~Entrada() { fclose(f); }
    void lee(int64_t desde, int n, float *l, float *r) {
        static std::vector<float> b; b.assign((size_t)2 * n, 0.f); const int64_t a = std::max<int64_t>(0, desde), z = std::min(total, desde + n);
        if (z > a) { fseeko(f, a * 8, SEEK_SET); if (fread(&b[(a - desde) * 2], 8, z - a, f) != (size_t)(z - a)) corta(3, "Audio cortado"); }
        for (int i = 0; i < n; i++) { l[i] = b[2 * i]; r[i] = b[2 * i + 1]; }
    }
};
struct Salida { // un WAV de 16 bits, o números sueltos para la etapa siguiente
    FILE *f; bool wav; int64_t van = 0; std::vector<int16_t> p; std::vector<float> q; uint32_t azar = 1;
    Salida(const std::string &r, bool w) : f(fopen(r.c_str(), "wb")), wav(w) { if (!f) corta(4, "No se pudo crear ", r.c_str()); if (wav) cabecera(); }
    void cabecera() {
        const uint32_t d = (uint32_t)std::min<int64_t>(van * 4, 0xFFFFFF00LL); uint8_t h[44]; auto p32 = [&](int o, uint32_t v) { for (int i = 0; i < 4; i++) h[o + i] = v >> (8 * i); }; auto p16 = [&](int o, uint16_t v) { h[o] = v & 255; h[o + 1] = v >> 8; };
        memcpy(h, "RIFF", 4); p32(4, 36 + d); memcpy(h + 8, "WAVEfmt ", 8); p32(16, 16); p16(20, 1); p16(22, 2); p32(24, SR); p32(28, SR * 4); p16(32, 4); p16(34, 16); memcpy(h + 36, "data", 4); p32(40, d); fseeko(f, 0, SEEK_SET); fwrite(h, 1, 44, f);
    }
    void pone(const float *l, const float *r, int n) {
        size_t ok; if (wav) { p.resize((size_t)2 * n); for (int i = 0; i < n; i++) for (int c = 0; c < 2; c++) p[2 * i + c] = (int16_t)lrintf(std::max(-1.f, std::min(1.f, (c ? r : l)[i])) * 32767.f); ok = fwrite(p.data(), 4, n, f); }
        else { q.resize((size_t)2 * n); for (int i = 0; i < n; i++) { q[2 * i] = l[i]; q[2 * i + 1] = r[i]; } ok = fwrite(q.data(), 8, n, f); }
        if (ok != (size_t)n) corta(4, "No hay lugar en el teléfono"); van += n;
    }
    ~Salida() { if (wav) cabecera(); fclose(f); }
};

// Cantidades de hilos para probar: los núcleos fuertes, cuatro, y casi todos
static std::vector<int> candidatos(int &total) {
    std::vector<long> v; long mejor = 0;
    for (int i = 0; i < 16; i++) { char r[96]; snprintf(r, sizeof r, "/sys/devices/system/cpu/cpu%d/cpufreq/cpuinfo_max_freq", i); FILE *f = fopen(r, "r"); long q = 0; if (!f) continue; if (fscanf(f, "%ld", &q) == 1) { v.push_back(q); mejor = std::max(mejor, q); } fclose(f); }
    total = std::max(1, v.empty() ? (int)sysconf(_SC_NPROCESSORS_ONLN) : (int)v.size()); int fuertes = 0; for (long q : v) if (q * 100 >= mejor * 60) fuertes++;
    std::vector<int> c; auto suma = [&](int h) { h = std::max(1, std::min(h, total)); if (std::find(c.begin(), c.end(), h) == c.end()) c.push_back(h); };
    suma(fuertes ? fuertes : total); suma(total >= 8 ? 6 : total); suma(4); return c;
}

// Aparta los restos: en cada nota y momento compara cuánto hay de música y cuánto de voz, y lo que está dominado por la voz va a otra pista.
struct Limpieza {
    static const int L = 8192, SAL = L / 4; // ventana y salto
    Fourier F; std::vector<float> e[4], a[2]; std::vector<C> p, v; int64_t faltan, saltea = L - SAL; std::function<void(int, const float *const *)> da; // da(cuántos, {pista l, r, restos l, r, voz l, r})
    Limpieza(int64_t total, std::function<void(int, const float *const *)> f) : F(L), p(L), v(L), faltan(total), da(std::move(f)) { for (auto &x : e) x.assign(L - SAL, 0.f); for (auto &x : a) x.assign(L, 0.f); }
    void agrega(int n, const float *pl, const float *pr, const float *vl, const float *vr) {
        const float *q[4] = {pl, pr, vl, vr}; for (int c = 0; c < 4; c++) if (pl) e[c].insert(e[c].end(), q[c], q[c] + n); else e[c].insert(e[c].end(), n, 0.f);
        size_t o = 0; for (; e[0].size() - o >= (size_t)L; o += SAL) cuadro(o); for (auto &x : e) x.erase(x.begin(), x.begin() + o);
    }
    void termina() { while (faltan > 0) agrega(SAL, nullptr, nullptr, nullptr, nullptr); }
    void cuadro(size_t o) {
        for (int i = 0; i < L; i++) { const float w = F.ventana[i]; p[i] = {e[0][o + i] * w, e[1][o + i] * w}; v[i] = {e[2][o + i] * w, e[3][o + i] * w}; }
        F.correr<false>(p.data()); F.correr<false>(v.data());
        for (int f = 0; f <= L / 2; f++) { // dos canales por transformada: se desarman, se pesa cada uno y se vuelven a armar
            const int g = (L - f) & (L - 1); auto dos = [&](const std::vector<C> &z, C &x, C &y) { x = {(z[f].r + z[g].r) * .5f, (z[f].i - z[g].i) * .5f}; y = {(z[f].i + z[g].i) * .5f, (z[g].r - z[f].r) * .5f}; };
            C x[2], y[2]; dos(p, x[0], x[1]); dos(v, y[0], y[1]);
            for (int c = 0; c < 2; c++) { const float m = x[c].r * x[c].r + x[c].i * x[c].i, s = y[c].r * y[c].r + y[c].i * y[c].i, k = m / (m + s + 1e-12f); x[c].r *= k; x[c].i *= k; }
            p[f] = {x[0].r - x[1].i, x[0].i + x[1].r}; if (g != f) p[g] = {x[0].r + x[1].i, x[1].r - x[0].i};
        }
        F.correr<true>(p.data()); const float k = 1.f / (L * 1.5f); for (int i = 0; i < L; i++) { const float w = F.ventana[i] * k; a[0][i] += p[i].r * w; a[1][i] += p[i].i * w; }
        if (saltea > 0) saltea -= SAL; else if (faltan > 0) {
            const int n = (int)std::min<int64_t>(SAL, faltan); float r[2][SAL]; for (int c = 0; c < 2; c++) for (int i = 0; i < n; i++) r[c][i] = e[c][o + i] - a[c][i];
            const float *q[6] = {a[0].data(), a[1].data(), r[0], r[1], &e[2][o], &e[3][o]}; da(n, q); faltan -= n;
        }
        for (auto &x : a) { memmove(x.data(), x.data() + SAL, (L - SAL) * 4); std::fill(x.end() - SAL, x.end(), 0.f); }
    }
};

struct Pasada {
    Equipo &eq; Red *red; std::string nota; std::vector<int> prueba; size_t van = 0; double mejor = 1e9; int gana; double lleva = 0; int tramos = 0; double punto = 0, tajada = 0, rapido = 1e9; // qué parte del avance le toca a la cuenta que está corriendo
    Pasada(Equipo &e, Red *r, const std::string &n, int fijo, const std::vector<int> &cand) : eq(e), red(r), nota(n) {
        int h = fijo; if (h < 1 && !nota.empty()) if (FILE *f = fopen(nota.c_str(), "r")) { if (fscanf(f, "%d", &h) != 1) h = 0; fclose(f); }
        if (h < 1 || h > eq.n) { prueba = cand; h = prueba[0]; if (prueba.size() < 2) prueba.clear(); } gana = h; eq.usar(h);
        red->dice = [this](double p) { avisa(p); };
    }
    void avisa(double p) const { printf("avance=%.4f\n", punto + tajada * p); fflush(stdout); }
    void corre(const float *const x[2], float *const *y) {
        const double t = reloj(); red->correr(x, y, eq); const double s = reloj() - t; lleva += s; tramos++; avisa(1); punto += tajada; rapido = std::min(rapido, s); fprintf(stderr, "tramo: %.2f s con %d hilos\n", s, eq.usando());
        if (prueba.empty()) return; // la primera vez se cronometra cada cantidad de hilos y se queda con la más veloz
        if (s < mejor) { mejor = s; gana = eq.usando(); }
        if (++van < prueba.size()) eq.usar(prueba[van]); else { prueba.clear(); eq.usar(gana); if (!nota.empty()) if (FILE *f = fopen(nota.c_str(), "w")) { fprintf(f, "%d\n", gana); fclose(f); } }
    }
    // Recorre la canción con tramos que se pisan y entrega lo que ya quedó firme: da(desde, cuántos, pistas[2 * red->pistas])
    void recorre(const char *quien, Entrada &en, double pisa, double a, double b, const std::function<void(int64_t, int, float *const *)> &da) {
        const int N = red->N, S = red->pistas * 2, borde = (int)(N * pisa), paso = N - borde; const int64_t T = en.total, ini0 = -(int64_t)borde / 2, cuantos = std::max<int64_t>(1, (T - ini0 - borde / 2 + paso - 1) / paso);
        std::vector<float> l(N), r(N), pesos(N, 0.f), ven(N, 1.f); std::vector<std::vector<float>> s(S, std::vector<float>(N, 0.f)), t(S, std::vector<float>(N)); std::vector<float *> q(S), d(S); for (int i = 0; i < S; i++) q[i] = t[i].data();
        for (int i = 0; i < borde; i++) { const float v = .5f - .5f * cosf((float)M_PI * (i + .5f) / borde); ven[i] = ven[N - 1 - i] = v; if (borde * 2 > N) break; } if (borde * 2 == N) for (int i = 0; i < borde; i++) ven[i] = ven[N - 1 - i] = .5f - .5f * cosf((float)M_PI * (i + .5f) / borde);
        for (int64_t k = 0; k < cuantos; k++) {
            const int64_t ini = ini0 + k * paso; en.lee(ini, N, l.data(), r.data()); float pico = 0; for (int i = 0; i < N; i++) pico = std::max(pico, std::max(fabsf(l[i]), fabsf(r[i])));
            tajada = (b - a) / cuantos; punto = a + (b - a) * k / cuantos;
            if (pico > 2e-5f) {
                const float *x[2] = {l.data(), r.data()}; corre(x, q.data()); for (int c = 0; c < S; c++) for (int i = 0; i < N; i++) s[c][i] += t[c][i] * ven[i];
            }
            for (int i = 0; i < N; i++) pesos[i] += ven[i];
            const int listo = k + 1 == cuantos ? N : paso; const int64_t desde = std::max<int64_t>(0, ini), hasta = std::min(T, ini + listo); const int o = (int)(desde - ini), n = (int)(hasta - desde);
            if (n > 0) { for (int c = 0; c < S; c++) { d[c] = s[c].data() + o; for (int i = 0; i < n; i++) d[c][i] /= std::max(pesos[o + i], 1e-6f); } da(desde, n, d.data()); }
            for (int c = 0; c < S; c++) { memmove(s[c].data(), s[c].data() + listo, (size_t)(N - listo) * 4); std::fill(s[c].begin() + N - listo, s[c].end(), 0.f); } memmove(pesos.data(), pesos.data() + listo, (size_t)(N - listo) * 4); std::fill(pesos.begin() + N - listo, pesos.end(), 0.f);
            punto = a + (b - a) * (k + 1) / cuantos; avisa(0);
        }
        if (tramos) fprintf(stderr, "ritmo %s: %.2f s; total %.1f s en %d cuentas con %d hilos\n", quien, rapido, lleva, tramos, eq.usando());
    }
};

static Red *carga(const char *ruta, Fabrica f, Equipo &eq) { // el archivo se suelta apenas la red copió lo que necesita
    Pesos w; if (!w.abrir(ruta)) corta(5, "Lo que aprendió el separador: ", w.falla.c_str()); return f(w, eq);
}

int main(int n, char **v) {
    if (n < 6) corta(2, "uso: separar entrada.f32 carpeta voz|todo voces.sep instrumentos.sep [notas] [hilos]");
    const bool todo = !strcmp(v[3], "todo"); const std::string dir = std::string(v[2]) + "/", nota = n > 6 && strcmp(v[6], "-") ? v[6] : ""; const int fijo = n > 7 ? atoi(v[7]) : 0;
    const Juego *j = nullptr; const char *pide = getenv("JUEGO"); for (auto *q : JUEGOS) if (!j && q->sirve() && (!pide || !strcmp(pide, q->nombre))) j = q; if (!j) corta(6, "Este procesador no alcanza");
    int nucleos; const std::vector<int> cand = candidatos(nucleos); Equipo eq(std::max(fijo, nucleos)); printf("avance=0\netapa=voz\n"); fflush(stdout); fprintf(stderr, "%s, %d núcleos\n", j->nombre, nucleos);
    const char *so = getenv("SOLAPE"); const std::string medio = dir + "pista.f32"; const double corte = todo ? .85 : 1;
    {
        std::unique_ptr<Red> red(carga(v[4], j->voces, eq)); Pasada p(eq, red.get(), nota.empty() ? nota : nota + ".voz", fijo, cand); Entrada en(v[1]);
        Salida voz(dir + "voz.wav", true), restos(dir + "restos.wav", true), pista(todo ? medio : dir + "pista.wav", !todo); std::vector<float> l(red->N), r(red->N);
        Limpieza lim(en.total, [&](int c, const float *const *q) { pista.pone(q[0], q[1], c); restos.pone(q[2], q[3], c); voz.pone(q[4], q[5], c); });
        p.recorre("voz", en, so ? atof(so) : .15, 0, corte, [&](int64_t desde, int c, float *const *s) { en.lee(desde, c, l.data(), r.data()); for (int i = 0; i < c; i++) { l[i] -= s[0][i]; r[i] -= s[1][i]; } lim.agrega(c, l.data(), r.data(), s[0], s[1]); });
        lim.termina();
    }
    if (todo) {
        printf("etapa=instrumentos\n"); std::unique_ptr<Red> red(carga(v[5], j->instrumentos, eq)); Pasada p(eq, red.get(), nota.empty() ? nota : nota + ".ins", fijo, cand); Entrada en(medio.c_str());
        const char *nom[6] = {"bateria", "bajo", "otros", nullptr, "guitarra", "piano"}; std::unique_ptr<Salida> sal[6]; for (int i = 0; i < 6; i++) if (nom[i]) sal[i].reset(new Salida(dir + nom[i] + ".wav", true)); std::vector<float> l(red->N), r(red->N);
        p.recorre("instrumentos", en, .25, corte, 1, [&](int64_t desde, int c, float *const *s) {
            en.lee(desde, c, l.data(), r.data()); for (int k : {0, 1, 4, 5}) { sal[k]->pone(s[2 * k], s[2 * k + 1], c); for (int i = 0; i < c; i++) { l[i] -= s[2 * k][i]; r[i] -= s[2 * k + 1][i]; } }
            sal[2]->pone(l.data(), r.data(), c); }); // "otros" es todo lo que no se llevó nadie
        unlink(medio.c_str());
    }
    return 0;
}
