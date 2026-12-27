// Piezas comunes del separador: hilos, archivo de pesos y transformada de Fourier. Todo propio, sin bibliotecas ajenas.
#pragma once
#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <condition_variable>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fcntl.h>
#include <functional>
#include <map>
#include <memory>
#include <mutex>
#include <string>
#include <sys/mman.h>
#include <sys/stat.h>
#include <thread>
#include <unistd.h>
#include <type_traits>
#include <vector>

// Un equipo de hilos que se reparte tareas numeradas: el que termina primero toma la siguiente, así los núcleos lentos no frenan
class Equipo {
    std::vector<std::thread> h; std::mutex m; int usa; std::condition_variable hay, listo;
    const std::function<void(int, int)> *f = nullptr; std::atomic<int> sig{0}; int total = 0, vuelta = 0, activos = 0; bool fin = false;
    void toma(int yo) { for (int i; (i = sig.fetch_add(1, std::memory_order_relaxed)) < total;) (*f)(i, yo); }
    void vive(int yo) {
        for (int v = 0;;) {
            { std::unique_lock<std::mutex> l(m); hay.wait(l, [&] { return fin || vuelta != v; }); if (fin) return; v = vuelta; }
            if (yo < usa) toma(yo);
            { std::lock_guard<std::mutex> l(m); if (!--activos) listo.notify_one(); }
        }
    }
public:
    const int n;
    explicit Equipo(int hilos) : usa(hilos < 1 ? 1 : hilos), n(hilos < 1 ? 1 : hilos) { for (int i = 1; i < n; i++) h.emplace_back([this, i] { vive(i); }); }
    ~Equipo() { { std::lock_guard<std::mutex> l(m); fin = true; } hay.notify_all(); for (auto &t : h) t.join(); }
    void usar(int k) { usa = std::max(1, std::min(k, n)); } // con cuántos trabajar de acá en más
    int usando() const { return usa; }
    void reparte(int tareas, const std::function<void(int tarea, int hilo)> &g) {
        if (usa == 1 || tareas < 2) { for (int i = 0; i < tareas; i++) g(i, 0); return; }
        { std::lock_guard<std::mutex> l(m); f = &g; total = tareas; sig = 0; activos = n - 1; vuelta++; }
        hay.notify_all(); toma(0);
        std::unique_lock<std::mutex> l(m); listo.wait(l, [&] { return !activos; });
    }
};

// Memoria alineada a 64 bytes, para que las cuentas en bloque lean derecho
template <class T> struct Bloque {
    T *p = nullptr; size_t n = 0;
    Bloque() {}
    explicit Bloque(size_t c) { pide(c); }
    Bloque(Bloque &&o) noexcept : p(o.p), n(o.n) { o.p = nullptr; o.n = 0; }
    Bloque &operator=(Bloque &&o) noexcept { std::swap(p, o.p); std::swap(n, o.n); return *this; }
    Bloque(const Bloque &) = delete; Bloque &operator=(const Bloque &) = delete;
    ~Bloque() { free(p); }
    void pide(size_t c) { if (c <= n) return; free(p); p = nullptr; n = c; if (posix_memalign((void **)&p, 64, (c * sizeof(T) + 191) & ~(size_t)63)) { fprintf(stderr, "Falta memoria\n"); _exit(12); } memset((void *)p, 0, c * sizeof(T)); }
    operator T *() const { return p; }
};

static inline float mitad(uint16_t h) { // de 16 a 32 bits
    uint32_t s = (uint32_t)(h & 0x8000) << 16, e = h >> 10 & 31, m = h & 1023, r; float f;
    if (e == 31) r = s | 0x7f800000 | m << 13;
    else if (e) r = s | (e + 112) << 23 | m << 13;
    else { f = (float)m * 5.9604644775390625e-8f; memcpy(&r, &f, 4); r |= s; }
    memcpy(&f, &r, 4); return f;
}

// Archivo de pesos: "SEPARA01", cantidad, y por cada tabla: nombre[48], tipo (0 entero, 1 = 16 bits, 2 = 32 bits), dimensiones[4], lugar.
struct Tabla { int tipo = 0; int d[4] = {1, 1, 1, 1}; const uint8_t *p = nullptr; size_t n() const { return (size_t)d[0] * d[1] * d[2] * d[3]; }
    float v(size_t i) const { if (tipo == 1) { uint16_t h; memcpy(&h, p + i * 2, 2); return mitad(h); } if (tipo == 2) { float f; memcpy(&f, p + i * 4, 4); return f; } int32_t e; memcpy(&e, p + i * 4, 4); return (float)e; }
    int e(size_t i = 0) const { int32_t x; memcpy(&x, p + i * 4, 4); return x; } };
struct Pesos {
    std::map<std::string, Tabla> t; void *mapa = MAP_FAILED; size_t largo = 0; std::string falla;
    ~Pesos() { if (mapa != MAP_FAILED) munmap(mapa, largo); }
    bool abrir(const char *ruta) {
        int f = open(ruta, O_RDONLY); struct stat s; if (f < 0 || fstat(f, &s) || s.st_size < 16) { falla = "no se pudo abrir"; if (f >= 0) close(f); return false; }
        largo = (size_t)s.st_size; mapa = mmap(nullptr, largo, PROT_READ, MAP_PRIVATE, f, 0); close(f); if (mapa == MAP_FAILED) { falla = "no se pudo leer"; return false; }
        const uint8_t *b = (const uint8_t *)mapa; if (memcmp(b, "SEPARA01", 8)) { falla = "no es un archivo de pesos"; return false; }
        uint32_t c; memcpy(&c, b + 8, 4); if (16 + (size_t)c * 80 > largo) { falla = "está cortado"; return false; }
        for (uint32_t i = 0; i < c; i++) {
            const uint8_t *q = b + 16 + (size_t)i * 80; char nom[49] = {0}; memcpy(nom, q, 48); Tabla k; int32_t e[5]; uint64_t o; memcpy(e, q + 48, 20); memcpy(&o, q + 72, 8);
            k.tipo = e[0]; for (int j = 0; j < 4; j++) k.d[j] = e[1 + j]; k.p = b + o; if (o + k.n() * (k.tipo == 1 ? 2 : 4) > largo) { falla = "está cortado"; return false; } t[nom] = k;
        }
        return true;
    }
    const Tabla &operator[](const std::string &n) const { auto i = t.find(n); if (i == t.end()) { fprintf(stderr, "Falta %s en los pesos\n", n.c_str()); _exit(13); } return i->second; }
    bool tiene(const std::string &n) const { return t.count(n) > 0; }
    int entero(const std::string &n) const { return (*this)[n].e(); }
};

struct C { float r, i; };
// Transformada de Fourier de largo potencia de dos, de a pasos de cuatro (y uno de dos si hace falta)
struct Fourier {
    int n; std::vector<C> giro; std::vector<int> orden; std::vector<float> ventana;
    explicit Fourier(int largo) : n(largo), giro(largo), orden(largo), ventana(largo) {
        for (int i = 0; i < n; i++) { giro[i] = {(float)cos(2 * M_PI * i / n), (float)-sin(2 * M_PI * i / n)}; ventana[i] = (float)(.5 - .5 * cos(2 * M_PI * i / n)); }
        int bits = 0; while ((1 << bits) < n) bits++;
        for (int i = 0; i < n; i++) { int r = 0; for (int k = 0; k < bits; k++) if (i >> k & 1) r |= 1 << (bits - 1 - k); orden[i] = r; }
    }
    template <bool INV> void correr(C *__restrict b) const {
        for (int i = 0; i < n; i++) if (orden[i] > i) std::swap(b[i], b[orden[i]]);
        int m = 1; int bits = 0; while ((1 << bits) < n) bits++;
        if (bits & 1) { for (int i = 0; i < n; i += 2) { C a = b[i], d = b[i + 1]; b[i] = {a.r + d.r, a.i + d.i}; b[i + 1] = {a.r - d.r, a.i - d.i}; } m = 2; }
        for (; m < n; m *= 4) { // junta cuatro grupos de m
            const int paso = n / (4 * m);
            for (int i = 0; i < n; i += 4 * m) for (int k = 0; k < m; k++) {
                C g1 = giro[2 * k * paso], g2 = giro[k * paso], g3 = giro[3 * k * paso]; if (INV) { g1.i = -g1.i; g2.i = -g2.i; g3.i = -g3.i; }
                C *p = b + i + k; auto por = [](C a, C g) { return C{a.r * g.r - a.i * g.i, a.r * g.i + a.i * g.r}; };
                C a = p[0], c = por(p[m], g1), d = por(p[2 * m], g2), e = por(p[3 * m], g3); // los índices vienen con los bits dados vuelta
                C s0{a.r + c.r, a.i + c.i}, s1{a.r - c.r, a.i - c.i}, s2{d.r + e.r, d.i + e.i}, s3{d.r - e.r, d.i - e.i};
                C j = INV ? C{-s3.i, s3.r} : C{s3.i, -s3.r};
                p[0] = {s0.r + s2.r, s0.i + s2.i}; p[2 * m] = {s0.r - s2.r, s0.i - s2.i}; p[m] = {s1.r + j.r, s1.i + j.i}; p[3 * m] = {s1.r - j.r, s1.i - j.i};
            }
        }
    }
};

// Lo que cada juego de instrucciones ofrece por dentro. Una red toma N muestras por canal y devuelve pistas del mismo largo
struct Red {
    int N = 0, pistas = 1;                                    // muestras por tramo y cantidad de pistas que saca
    std::function<void(double)> dice;                         // avisa cuánto lleva hecho del tramo, de 0 a 1
    virtual ~Red() {}
    virtual void correr(const float *const x[2], float *const *y, Equipo &q) = 0; // y[pista * 2 + canal], N muestras cada uno; escribe encima
};
typedef Red *(*Fabrica)(const Pesos &, Equipo &);
struct Juego { const char *nombre; bool (*sirve)(); Fabrica voces, instrumentos; void (*banco)(); };
