// Separa una canción en 6 pistas con HT-Demucs. Corre como proceso aparte: si al teléfono le falta
// memoria se cierra solo este proceso y la app sigue.
//
// Uso: separar modelo.onnx entrada.f32 carpeta hilos [pistas]
//   entrada.f32: estéreo intercalado, 44100 Hz, flotante de 32 bits
//   pistas: máscara de bits de las pistas a guardar (63 = todas)
// Deja carpeta/{bateria,bajo,otros,voz,guitarra,piano}.wav y avisa "avance=0.123" por la salida.
#include <onnxruntime_cxx_api.h>
#include <algorithm>
#include <cmath>
#include <complex>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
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

int main(int n, char **v) {
    if (n < 5) { fprintf(stderr, "uso: separar modelo.onnx entrada.f32 carpeta hilos [pistas]\n"); return 2; }
    try {
        int hilos = std::max(1, atoi(v[4])), quiere = n > 5 ? atoi(v[5]) : 63;
        FILE *in = fopen(v[2], "rb"); if (!in) { fprintf(stderr, "No se pudo abrir el audio\n"); return 3; }
        fseeko(in, 0, SEEK_END); int64_t total = ftello(in) / 8;
        if (total < 1) { fprintf(stderr, "El audio está vacío\n"); return 3; }

        // Media y desvío de todo el tema, para que el modelo reciba siempre un nivel parecido
        std::vector<float> buf(1 << 17); double s = 0, s2 = 0; fseeko(in, 0, SEEK_SET);
        for (size_t k; (k = fread(buf.data(), 8, buf.size() / 2, in)) > 0;) for (size_t i = 0; i < k; i++) { double m = (buf[2 * i] + buf[2 * i + 1]) * .5; s += m; s2 += m * m; }
        float media = (float)(s / total), desvio = (float)sqrt(std::max(0., s2 / total - (s / total) * (s / total)));
        if (desvio < 1e-6f) desvio = 1.f;

        printf("avance=0\n"); fflush(stdout);
        Ort::Env env(ORT_LOGGING_LEVEL_ERROR, "separar");
        Ort::SessionOptions o; o.SetIntraOpNumThreads(hilos); o.SetInterOpNumThreads(1);
        o.SetGraphOptimizationLevel(GraphOptimizationLevel::ORT_ENABLE_ALL);
        o.DisableCpuMemArena();
        o.AddConfigEntry("session.intra_op.allow_spinning", "0");
        Ort::Session ses(env, v[1], o);
        auto mem = Ort::MemoryInfo::CreateCpu(OrtArenaAllocator, OrtMemTypeDefault);

        FILE *out[PISTAS] = {};
        for (int p = 0; p < PISTAS; p++) if (quiere >> p & 1) {
            std::string r = std::string(v[3]) + "/" + NOMBRE[p] + ".wav"; out[p] = fopen(r.c_str(), "wb");
            if (!out[p]) { fprintf(stderr, "No se pudo crear %s\n", r.c_str()); return 4; } cabecera(out[p], 0);
        }
        const int paso = N * 3 / 4;                       // los tramos se pisan un 25 %
        std::vector<float> peso(N); for (int i = 0; i < N; i++) peso[i] = (float)std::min(i + 1, N - i) / (N - N / 2);
        std::vector<float> suma((size_t)PISTAS * 2 * N, 0), pesos(N, 0), mezcla(2 * N), mag((size_t)4 * BINES * CUADROS), inter(2 * N);
        std::vector<int16_t> pcm(2 * N);
        Fourier F;
        const char *ne[] = {"mezcla", "espectro"}, *ns[] = {"frecuencia", "tiempo"};
        int64_t f1[] = {1, 2, N}, f2[] = {1, 4, BINES, CUADROS};
        int64_t tramos = (total + paso - 1) / paso;
        for (int64_t t = 0; t < tramos; t++) {
            int64_t ini = t * paso; int hay = (int)std::min<int64_t>(N, total - ini), corr = (N - hay) / 2; // el último tramo se centra
            // Tramo corto: se completa con audio real alrededor si lo hay, igual que el original
            std::fill(inter.begin(), inter.end(), 0.f);
            int64_t desde = ini - corr, a = std::max<int64_t>(0, desde), b = std::min<int64_t>(total, desde + N);
            fseeko(in, a * 8, SEEK_SET); if (fread(&inter[(a - desde) * 2], 8, b - a, in) != (size_t)(b - a)) { fprintf(stderr, "Audio cortado\n"); return 3; }
            for (int64_t i = 0; i < N; i++) { bool d = i >= a - desde && i < b - desde; mezcla[i] = d ? (inter[2 * i] - media) / desvio : 0; mezcla[N + i] = d ? (inter[2 * i + 1] - media) / desvio : 0; }
            espectro(F, mezcla.data(), mag.data());
            Ort::Value en[2] = {Ort::Value::CreateTensor<float>(mem, mezcla.data(), mezcla.size(), f1, 3), Ort::Value::CreateTensor<float>(mem, mag.data(), mag.size(), f2, 4)};
            auto sal = ses.Run(Ort::RunOptions{nullptr}, ne, en, 2, ns, 2);
            const float *fr = sal[0].GetTensorData<float>(); float *ti = sal[1].GetTensorMutableData<float>();
            for (int p = 0; p < PISTAS; p++) if (out[p]) {
                float *l = ti + (size_t)p * 2 * N, *r = l + N;
                inversa(F, fr + (size_t)p * 4 * BINES * CUADROS, l, r);
                float *sl = &suma[(size_t)p * 2 * N], *sr = sl + N;
                for (int i = 0; i < hay; i++) { sl[i] += l[i + corr] * peso[i]; sr[i] += r[i + corr] * peso[i]; }
            }
            for (int i = 0; i < hay; i++) pesos[i] += peso[i];
            int listo = t + 1 == tramos ? hay : paso;
            for (int p = 0; p < PISTAS; p++) if (out[p]) {
                float *sl = &suma[(size_t)p * 2 * N], *sr = sl + N;
                for (int i = 0; i < listo; i++) for (int c = 0; c < 2; c++) {
                    float x = ((c ? sr : sl)[i] / pesos[i]) * desvio + media;
                    pcm[2 * i + c] = (int16_t)lrintf(std::max(-1.f, std::min(1.f, x)) * 32767.f);
                }
                if (fwrite(pcm.data(), 4, listo, out[p]) != (size_t)listo) { fprintf(stderr, "No hay lugar en el teléfono\n"); return 4; }
                for (int c = 0; c < 2; c++) { float *q = c ? sr : sl; memmove(q, q + paso, (N - paso) * 4); std::fill(q + N - paso, q + N, 0.f); }
            }
            memmove(pesos.data(), pesos.data() + paso, (N - paso) * 4); std::fill(pesos.begin() + N - paso, pesos.end(), 0.f);
            printf("avance=%.4f\n", (double)(t + 1) / tramos); fflush(stdout);
        }
        for (int p = 0; p < PISTAS; p++) if (out[p]) { cabecera(out[p], (uint32_t)std::min<int64_t>(total * 4, 0xFFFFFF00LL)); fclose(out[p]); }
        fclose(in);
        return 0;
    } catch (const std::exception &e) { fprintf(stderr, "%s\n", e.what()); return 5; }
}
