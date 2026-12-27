// Separa una canción en 6 pistas con HT-Demucs. Corre como proceso aparte: si al teléfono le falta
// memoria se cierra solo este proceso y la app sigue.
//
// Uso: separar modelo.mnn entrada.f32 carpeta rapido|maxima [archivo_hilos] [hilos]
//   entrada.f32: estéreo intercalado, 44100 Hz, flotante de 32 bits
//   archivo_hilos: ahí se anota cuántos hilos rinden más en este teléfono, para la próxima vez
// Deja carpeta/{bateria,bajo,otros,voz,guitarra,piano}.wav y avisa "avance=0.123" por la salida.
#include <MNN/expr/ExecutorScope.hpp>
#include <MNN/expr/Module.hpp>
#include <chrono>
#include <algorithm>
#include <cmath>
#include <complex>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <memory>
#include <string>
#include <unistd.h>
#include <vector>

static const int N = 343980, FFT = 4096, SALTO = 1024, BINES = 2048, CUADROS = 336, PISTAS = 6, SR = 44100;
static const char *NOMBRE[PISTAS] = {"bateria", "bajo", "otros", "voz", "guitarra", "piano"};
typedef std::complex<float> C;

struct Fourier {
    std::vector<C> giro; std::vector<int> orden; std::vector<float> ventana; std::vector<C> b;
    Fourier() : giro(FFT / 2), orden(FFT), ventana(FFT), b(FFT) {
        for (int i = 0; i < FFT / 2; i++) giro[i] = C((float)cos(2 * M_PI * i / FFT), (float)-sin(2 * M_PI * i / FFT));
        int bits = 0; while ((1 << bits) < FFT) bits++;
        for (int i = 0; i < FFT; i++) { int r = 0; for (int k = 0; k < bits; k++) if (i >> k & 1) r |= 1 << (bits - 1 - k); orden[i] = r; }
        for (int i = 0; i < FFT; i++) ventana[i] = (float)(.5 - .5 * cos(2 * M_PI * i / FFT));
    }
    void correr(bool inversa) {
        for (int i = 0; i < FFT; i++) if (orden[i] > i) std::swap(b[i], b[orden[i]]);
        for (int m = 2; m <= FFT; m <<= 1) {
            int h = m / 2, paso = FFT / m;
            for (int i = 0; i < FFT; i += m) for (int k = 0; k < h; k++) {
                C g = giro[k * paso]; if (inversa) g = std::conj(g);
                C t(g.real() * b[i + k + h].real() - g.imag() * b[i + k + h].imag(), g.real() * b[i + k + h].imag() + g.imag() * b[i + k + h].real());
                b[i + k + h] = b[i + k] - t; b[i + k] += t;
            }
        }
    }
};

// Rellena los bordes en espejo, como hace el modelo original
static void espejo(const std::vector<float> &x, int izq, int der, std::vector<float> &y) {
    int n = (int)x.size(); y.resize(n + izq + der);
    for (int i = 0; i < izq; i++) y[i] = x[izq - i];
    std::copy(x.begin(), x.end(), y.begin() + izq);
    for (int i = 0; i < der; i++) y[izq + n + i] = x[n - 2 - i];
}

// Dos canales reales por transformada: uno en la parte real y otro en la imaginaria
static void espectro(Fourier &F, const float *mezcla, float *mag) {
    const int borde = SALTO / 2 * 3; const float esc = 1.f / 64.f; // raiz de 4096
    std::vector<float> c, a, l, r;
    for (int ch = 0; ch < 2; ch++) {
        c.assign(mezcla + ch * N, mezcla + (ch + 1) * N);
        espejo(c, borde, borde + CUADROS * SALTO - N, a);
        espejo(a, FFT / 2, FFT / 2, ch ? r : l);
    }
    for (int t = 0; t < CUADROS; t++) {
        int d = (t + 2) * SALTO;
        for (int i = 0; i < FFT; i++) F.b[i] = C(l[d + i] * F.ventana[i], r[d + i] * F.ventana[i]);
        F.correr(false);
        for (int f = 0; f < BINES; f++) {
            C p = F.b[f], q = std::conj(F.b[(FFT - f) % FFT]);
            C L = (p + q) * .5f, D = (p - q) * .5f, R(D.imag(), -D.real());
            mag[(0 * BINES + f) * CUADROS + t] = L.real() * esc; mag[(1 * BINES + f) * CUADROS + t] = L.imag() * esc;
            mag[(2 * BINES + f) * CUADROS + t] = R.real() * esc; mag[(3 * BINES + f) * CUADROS + t] = R.imag() * esc;
        }
    }
}

static void inversa(Fourier &F, const float *e, float *izq, float *der) {
    const int borde = SALTO / 2 * 3, largo = CUADROS * SALTO + 2 * borde, total = largo + FFT; const float esc = 64.f / FFT;
    static std::vector<float> l, r, w;
    l.assign(total, 0); r.assign(total, 0);
    if (w.empty()) { w.assign(total, 0); for (int t = 0; t < CUADROS + 4; t++) for (int i = 0; i < FFT; i++) w[t * SALTO + i] += F.ventana[i] * F.ventana[i]; }
    for (int t = 0; t < CUADROS; t++) {
        for (int f = 0; f < BINES; f++) {
            C L(e[(0 * BINES + f) * CUADROS + t], e[(1 * BINES + f) * CUADROS + t]), R(e[(2 * BINES + f) * CUADROS + t], e[(3 * BINES + f) * CUADROS + t]);
            if (!f) { L = C(L.real(), 0); R = C(R.real(), 0); }
            F.b[f] = C(L.real() - R.imag(), L.imag() + R.real());
            if (f) F.b[FFT - f] = C(L.real() + R.imag(), R.real() - L.imag());
        }
        F.b[BINES] = 0;
        F.correr(true);
        int d = (t + 2) * SALTO;
        for (int i = 0; i < FFT; i++) { l[d + i] += F.b[i].real() * esc * F.ventana[i]; r[d + i] += F.b[i].imag() * esc * F.ventana[i]; }
    }
    int d = FFT / 2 + borde;
    for (int i = 0; i < N; i++) { float k = 1.f / std::max(w[d + i], 1e-8f); izq[i] += l[d + i] * k; der[i] += r[d + i] * k; }
}

static void cabecera(FILE *f, uint32_t datos) {
    uint8_t h[44]; auto p32 = [&](int o, uint32_t v) { for (int i = 0; i < 4; i++) h[o + i] = v >> (8 * i); }; auto p16 = [&](int o, uint16_t v) { h[o] = v; h[o + 1] = v >> 8; };
    memcpy(h, "RIFF", 4); p32(4, 36 + datos); memcpy(h + 8, "WAVEfmt ", 8); p32(16, 16); p16(20, 1); p16(22, 2); p32(24, SR); p32(28, SR * 4); p16(32, 4); p16(34, 16); memcpy(h + 36, "data", 4); p32(40, datos);
    fseeko(f, 0, SEEK_SET); fwrite(h, 1, 44, f);
}

// El modelo de MNN con una cantidad de hilos. Cuentas en 16 bits: el doble de rápido y el resultado es el mismo
struct Red {
    std::shared_ptr<MNN::Express::Executor::RuntimeManager> motor; std::shared_ptr<MNN::Express::Module> red; MNN::Express::VARP x, z;
    std::vector<MNN::Express::VARP> sal; double seg = 0;
    bool abrir(const char *modelo, int hilos) {
        using namespace MNN; using namespace MNN::Express;
        red.reset(); motor.reset(); sal.clear();
        ScheduleConfig s; s.type = MNN_FORWARD_CPU; s.numThread = hilos;
        BackendConfig b; b.precision = BackendConfig::Precision_Low; b.power = BackendConfig::Power_High; b.memory = BackendConfig::Memory_Normal; s.backendConfig = &b;
        motor.reset(Executor::RuntimeManager::createRuntimeManager(s), Executor::RuntimeManager::destroy); if (!motor) return false;
        Module::Config c; c.shapeMutable = false; c.rearrange = true;
        red.reset(Module::load({"mezcla", "espectro"}, {"frecuencia", "tiempo"}, modelo, motor, &c), Module::destroy);
        x = _Input({1, 2, N}, NCHW, halide_type_of<float>()); z = _Input({1, 4, BINES, CUADROS}, NCHW, halide_type_of<float>());
        return red != nullptr;
    }
    bool correr(const float *&f, const float *&t) {
        auto a = std::chrono::steady_clock::now();
        sal = red->onForward({x, z}); if (sal.size() < 2) return false;
        f = sal[0]->readMap<float>(); t = sal[1]->readMap<float>();
        seg = std::chrono::duration<double>(std::chrono::steady_clock::now() - a).count();
        return f && t;
    }
};

// Resta la media y divide por el desvío; devuelve los dos para poder deshacerlo a la salida
static void normalizar(float *v, size_t n, float &media, float &desvio) {
    double s = 0, q = 0; for (size_t i = 0; i < n; i++) s += v[i];
    s /= n; for (size_t i = 0; i < n; i++) { double d = v[i] - s; q += d * d; }
    media = (float)s; desvio = (float)sqrt(q / (n - 1)); const float k = 1.f / (1e-5f + desvio);
    for (size_t i = 0; i < n; i++) v[i] = (v[i] - media) * k;
}

// Cantidades de hilos para probar: los núcleos fuertes, cuatro, y casi todos
static std::vector<int> candidatos() {
    std::vector<long> v; long mejor = 0;
    for (int i = 0; i < 16; i++) { char r[96]; snprintf(r, sizeof r, "/sys/devices/system/cpu/cpu%d/cpufreq/cpuinfo_max_freq", i); FILE *f = fopen(r, "r"); long q = 0; if (!f) continue; if (fscanf(f, "%ld", &q) == 1) { v.push_back(q); mejor = std::max(mejor, q); } fclose(f); }
    int total = v.empty() ? (int)sysconf(_SC_NPROCESSORS_ONLN) : (int)v.size(), fuertes = 0; for (long q : v) if (q * 100 >= mejor * 86) fuertes++;
    std::vector<int> c; auto suma = [&](int h) { h = std::max(1, std::min(h, total)); if (std::find(c.begin(), c.end(), h) == c.end()) c.push_back(h); };
    suma(4); if (fuertes >= 2) suma(fuertes); if (total >= 6) suma(total >= 8 ? 6 : total);
    return c;
}

int main(int n, char **v) {
    if (n < 5) { fprintf(stderr, "uso: separar modelo.mnn entrada.f32 carpeta rapido|maxima [archivo_hilos] [hilos]\n"); return 2; }
    const bool maxima = !strcmp(v[4], "maxima");
    FILE *in = fopen(v[2], "rb"); if (!in) { fprintf(stderr, "No se pudo abrir el audio\n"); return 3; }
    fseeko(in, 0, SEEK_END); const int64_t total = ftello(in) / 8;
    if (total < 1) { fprintf(stderr, "El audio está vacío\n"); return 3; }

    // Media y desvío de todo el tema, para que el modelo reciba siempre un nivel parecido
    std::vector<float> buf(1 << 17); double s = 0, s2 = 0; fseeko(in, 0, SEEK_SET);
    for (size_t k; (k = fread(buf.data(), 8, buf.size() / 2, in)) > 0;) for (size_t i = 0; i < k; i++) { double m = (buf[2 * i] + buf[2 * i + 1]) * .5; s += m; s2 += m * m; }
    float media = (float)(s / total), desvio = (float)sqrt(std::max(0., s2 / total - (s / total) * (s / total)));
    if (desvio < 1e-6f) desvio = 1.f;

    // Dónde empieza cada tramo. Rápido: se pisan un 10 %. Máxima: dos pasadas corridas entre sí, que se promedian
    std::vector<int64_t> tramos;
    if (maxima) { const int paso = N * 3 / 4; for (int64_t i = 0; i < total; i += paso) tramos.push_back(i); for (int64_t i = 21337 - paso / 2; i < total; i += paso) if (i + N / 8 < total) tramos.push_back(i); std::sort(tramos.begin(), tramos.end()); }
    else { const int paso = N * 9 / 10; for (int64_t i = 0; i < total; i += paso) tramos.push_back(i); }
    const int cuantos = (int)tramos.size();

    printf("avance=0\n"); fflush(stdout);
    std::vector<int> prueba; int hilos = n > 6 ? atoi(v[6]) : 0; const char *nota = n > 5 && strcmp(v[5], "-") ? v[5] : nullptr;
    if (hilos < 1 && nota) if (FILE *f = fopen(nota, "r")) { if (fscanf(f, "%d", &hilos) != 1) hilos = 0; fclose(f); }
    if (hilos < 1 || hilos > 16) { prueba = candidatos(); hilos = prueba[0]; if (cuantos < 5) prueba.clear(); }
    Red red; if (!red.abrir(v[1], hilos)) { fprintf(stderr, "No se pudo abrir el separador\n"); return 5; }
    double mejor = 1e9; int gana = hilos; size_t van = 0;

    FILE *out[PISTAS] = {};
    for (int p = 0; p < PISTAS; p++) {
        std::string r = std::string(v[3]) + "/" + NOMBRE[p] + ".wav"; out[p] = fopen(r.c_str(), "wb");
        if (!out[p]) { fprintf(stderr, "No se pudo crear %s\n", r.c_str()); return 4; } cabecera(out[p], 0);
    }
    std::vector<float> peso(N); for (int i = 0; i < N; i++) peso[i] = (float)std::min(i + 1, N - i) / (N - N / 2);
    std::vector<float> suma((size_t)PISTAS * 2 * N, 0), pesos(N, 0), inter(2 * N), izq(N), der(N);
    std::vector<int16_t> pcm(2 * N);
    Fourier F; int64_t base = 0; // "suma" guarda lo que va de base en adelante
    for (int t = 0; t < cuantos; t++) {
        const int64_t ini = tramos[t], a0 = std::max<int64_t>(0, ini), b0 = std::min<int64_t>(total, ini + N);
        const int hay = (int)(b0 - a0), corr = (N - hay) / 2, salta = (int)(a0 - ini);
        // Tramo corto: se centra y se completa con el audio real de alrededor si lo hay, igual que el original
        std::fill(inter.begin(), inter.end(), 0.f);
        const int64_t desde = a0 - corr, a = std::max<int64_t>(0, desde), b = std::min<int64_t>(total, desde + N);
        fseeko(in, a * 8, SEEK_SET); if (fread(&inter[(a - desde) * 2], 8, b - a, in) != (size_t)(b - a)) { fprintf(stderr, "Audio cortado\n"); return 3; }
        float *x = red.x->writeMap<float>(), *z = red.z->writeMap<float>(), mx, dx, mz, dz;
        for (int64_t i = 0; i < N; i++) { bool d = i >= a - desde && i < b - desde; x[i] = d ? (inter[2 * i] - media) / desvio : 0; x[N + i] = d ? (inter[2 * i + 1] - media) / desvio : 0; }
        espectro(F, x, z);
        normalizar(x, 2 * (size_t)N, mx, dx); normalizar(z, (size_t)4 * BINES * CUADROS, mz, dz);
        const float *fr, *ti; if (!red.correr(fr, ti)) { fprintf(stderr, "El separador se detuvo\n"); return 5; }
        fprintf(stderr, "tramo %d de %d: %.2f s con %d hilos\n", t + 1, cuantos, red.seg, hilos);
        static std::vector<float> pista((size_t)4 * BINES * CUADROS);
        for (int p = 0; p < PISTAS; p++) {
            const float *q = fr + (size_t)p * 4 * BINES * CUADROS, *l = ti + (size_t)p * 2 * N, *r = l + N;
            for (size_t i = 0; i < pista.size(); i++) pista[i] = q[i] * dz + mz;
            for (int i = 0; i < N; i++) { izq[i] = l[i] * dx + mx; der[i] = r[i] * dx + mx; }
            inversa(F, pista.data(), izq.data(), der.data());
            float *sl = &suma[(size_t)p * 2 * N], *sr = sl + N; const int d = (int)(a0 - base);
            for (int i = 0; i < hay; i++) { sl[d + i] += izq[i + corr] * peso[i + salta]; sr[d + i] += der[i + corr] * peso[i + salta]; }
        }
        for (int i = 0; i < hay; i++) pesos[a0 - base + i] += peso[i + salta];
        // Lo que ya no va a cambiar se guarda
        const int64_t hasta = t + 1 == cuantos ? total : std::max<int64_t>(0, tramos[t + 1]); const int listo = (int)(hasta - base);
        if (listo > 0) {
            for (int p = 0; p < PISTAS; p++) {
                float *sl = &suma[(size_t)p * 2 * N], *sr = sl + N;
                for (int i = 0; i < listo; i++) for (int c = 0; c < 2; c++) {
                    float y = ((c ? sr : sl)[i] / pesos[i]) * desvio + media;
                    pcm[2 * i + c] = (int16_t)lrintf(std::max(-1.f, std::min(1.f, y)) * 32767.f);
                }
                if (fwrite(pcm.data(), 4, listo, out[p]) != (size_t)listo) { fprintf(stderr, "No hay lugar en el teléfono\n"); return 4; }
                for (int c = 0; c < 2; c++) { float *q = c ? sr : sl; memmove(q, q + listo, (N - listo) * 4); std::fill(q + N - listo, q + N, 0.f); }
            }
            memmove(pesos.data(), pesos.data() + listo, (N - listo) * 4); std::fill(pesos.begin() + N - listo, pesos.end(), 0.f); base = hasta;
        }
        printf("avance=%.4f\n", (double)(t + 1) / cuantos); fflush(stdout);
        // La primera vez se cronometra cada cantidad de hilos y se queda con la más veloz
        if (!prueba.empty()) {
            if (red.seg < mejor) { mejor = red.seg; gana = hilos; }
            if (++van < prueba.size()) hilos = prueba[van];
            else { prueba.clear(); if (nota) if (FILE *f = fopen(nota, "w")) { fprintf(f, "%d\n", gana); fclose(f); } if (hilos == gana) continue; hilos = gana; }
            if (!red.abrir(v[1], hilos)) { fprintf(stderr, "No se pudo abrir el separador\n"); return 5; }
        }
    }
    for (int p = 0; p < PISTAS; p++) { cabecera(out[p], (uint32_t)std::min<int64_t>(total * 4, 0xFFFFFF00LL)); fclose(out[p]); }
    fclose(in);
    return 0;
}
