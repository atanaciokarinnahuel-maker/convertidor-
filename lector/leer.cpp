// Lee la letra escrita en un video: mira un cuadro cada tanto, encuentra los renglones, los lee y junta en estrofas lo que
// queda quieto en pantalla. Los modelos (PP-OCRv6, Apache 2.0) van adentro del programa y los corre MNN (Apache 2.0).
// Uso: leer <ffmpeg> <salida.json> <fps> <ancho> <alto> <segundos> <args de ffmpeg para abrir el video...>
//      leer recortar <320x320.rgb> <salida.gris>   (qué parte de una imagen es el dibujo y cuál el fondo; U-2-Net chico, Apache 2.0)
//      leer imagen <ancho> <alto> < rgb24     (para las pruebas: un solo cuadro por la entrada)
#include <MNN/Interpreter.hpp>
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <map>
#include <memory>
#include <string>
#include <sys/wait.h>
#include <thread>
#include <unistd.h>
#include <vector>
using std::string; using std::vector;

#define METER(n, ruta) __asm__(".section .rodata\n.balign 64\n.global " #n "\n" #n ":\n.incbin \"" ruta "\"\n.global " #n "_fin\n" #n "_fin:\n.byte 0\n.previous\n"); extern "C" const unsigned char n[], n##_fin[];
METER(m_det, "det.mnn") METER(m_rec, "rec.mnn") METER(m_signos, "signos.txt") METER(m_fondo, "fondo.mnn")

// ---------- texto en UTF-8, signo por signo ----------
typedef vector<string> Signos;
static Signos partir(const string &s) { Signos r; for (size_t i = 0; i < s.size();) { unsigned char c = s[i]; int n = c < 0x80 ? 1 : c < 0xE0 ? 2 : c < 0xF0 ? 3 : 4; r.push_back(s.substr(i, n)); i += n; } return r; }
static double parecido(const string &a, const string &b) { // 1: iguales, 0: nada que ver
    Signos x = partir(a), y = partir(b); if (x.empty() && y.empty()) return 1; if (x.empty() || y.empty()) return 0;
    vector<int> p(y.size() + 1), q(y.size() + 1); for (size_t j = 0; j <= y.size(); j++) p[j] = (int) j;
    for (size_t i = 1; i <= x.size(); i++) { q[0] = (int) i; for (size_t j = 1; j <= y.size(); j++) q[j] = std::min({p[j] + 1, q[j - 1] + 1, p[j - 1] + (x[i - 1] != y[j - 1])}); p.swap(q); }
    return 1.0 - (double) p[y.size()] / std::max(x.size(), y.size());
}

// ---------- imágenes ----------
struct Imagen { int w, h; vector<uint8_t> p; const uint8_t *en(int x, int y) const { x = x < 0 ? 0 : x >= w ? w - 1 : x; y = y < 0 ? 0 : y >= h ? h - 1 : y; return &p[(size_t) (y * w + x) * 3]; } };
struct P2 { float x, y; };
struct Caja { P2 a, b, c, d; }; // arriba izq, arriba der, abajo der, abajo izq
struct Renglon { float x0, x1, y, alto; string t; float fe; uint32_t color; };

static float lineal(const Imagen &m, float x, float y, int c) {
    int X = (int) floorf(x), Y = (int) floorf(y); float u = x - X, v = y - Y;
    return (m.en(X, Y)[c] * (1 - u) + m.en(X + 1, Y)[c] * u) * (1 - v) + (m.en(X, Y + 1)[c] * (1 - u) + m.en(X + 1, Y + 1)[c] * u) * v;
}

// ---------- los dos modelos ----------
struct Red {
    std::shared_ptr<MNN::Interpreter> r; MNN::Session *s; MNN::Tensor *in; vector<int> forma;
    Red(const unsigned char *a, const unsigned char *b, int hilos) {
        r.reset(MNN::Interpreter::createFromBuffer(a, b - a)); r->setSessionMode(MNN::Interpreter::Session_Release);
        MNN::ScheduleConfig c; c.type = MNN_FORWARD_CPU; c.numThread = hilos; MNN::BackendConfig bc; bc.precision = MNN::BackendConfig::Precision_Normal; bc.memory = MNN::BackendConfig::Memory_Normal; c.backendConfig = &bc;
        s = r->createSession(c); in = r->getSessionInput(s, nullptr);
    }
    vector<float> correr(const vector<float> &x, int w, int h, vector<int> &sale, const char *cual = nullptr) {
        vector<int> f = {1, 3, h, w}; if (f != forma) { r->resizeTensor(in, f); r->resizeSession(s); forma = f; }
        MNN::Tensor hi(in, MNN::Tensor::CAFFE); memcpy(hi.host<float>(), x.data(), x.size() * 4); in->copyFromHostTensor(&hi); r->runSession(s);
        MNN::Tensor *o = r->getSessionOutput(s, cual); MNN::Tensor ho(o, MNN::Tensor::CAFFE); o->copyToHostTensor(&ho); sale = ho.shape();
        return vector<float>(ho.host<float>(), ho.host<float>() + ho.elementSize());
    }
};
static Red *busca, *lee; static Signos SIGNOS;

// ---------- encontrar los renglones ----------
static float cruz(P2 o, P2 a, P2 b) { return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x); }
static vector<P2> contorno(vector<P2> p) {
    std::sort(p.begin(), p.end(), [](P2 a, P2 b) { return a.x < b.x || (a.x == b.x && a.y < b.y); }); if (p.size() < 3) return p;
    vector<P2> h(2 * p.size()); size_t k = 0;
    for (size_t i = 0; i < p.size(); i++) { while (k >= 2 && cruz(h[k - 2], h[k - 1], p[i]) <= 0) k--; h[k++] = p[i]; }
    for (size_t i = p.size() - 1, t = k + 1; i-- > 0;) { while (k >= t && cruz(h[k - 2], h[k - 1], p[i]) <= 0) k--; h[k++] = p[i]; }
    h.resize(k - 1); return h;
}
static vector<Caja> encontrar(const Imagen &m, int lado) {
    float k = std::min(1.f, (float) lado / std::max(m.w, m.h)); int W = std::max(32, (int) lroundf(m.w * k / 32) * 32), H = std::max(32, (int) lroundf(m.h * k / 32) * 32);
    vector<float> x((size_t) W * H * 3); const float me[3] = {.485f, .456f, .406f}, de[3] = {.229f, .224f, .225f}; float ex = (float) m.w / W, ey = (float) m.h / H;
    // promedio de zona al achicar, para no perder los trazos finos
    for (int y = 0; y < H; y++) for (int i = 0; i < W; i++) { float a[3] = {0, 0, 0}; int n = 0, sx = ex > 1.3f ? 2 : 1, sy = ey > 1.3f ? 2 : 1;
        for (int v = 0; v < sy; v++) for (int u = 0; u < sx; u++, n++) for (int c = 0; c < 3; c++) a[c] += lineal(m, (i + (u + .5f) / sx) * ex - .5f, (y + (v + .5f) / sy) * ey - .5f, c);
        for (int c = 0; c < 3; c++) x[(size_t) (2 - c) * W * H + y * W + i] = (a[c] / n / 255.f - me[2 - c]) / de[2 - c]; } // el modelo espera azul, verde, rojo
    vector<int> f; vector<float> p = busca->correr(x, W, H, f); vector<uint8_t> si(W * H); vector<int> pila; vector<Caja> r;
    for (int i = 0; i < W * H; i++) si[i] = p[i] > .3f;
    for (int i0 = 0; i0 < W * H; i0++) if (si[i0]) {
        vector<P2> q; double suma = 0; int n = 0; pila.assign(1, i0); si[i0] = 0;
        while (!pila.empty()) { int i = pila.back(), a = i % W, b = i / W; pila.pop_back(); suma += p[i]; n++;
            bool borde = a == 0 || b == 0 || a == W - 1 || b == H - 1 || p[i - 1] <= .3f || p[i + 1] <= .3f || p[i - W] <= .3f || p[i + W] <= .3f; if (borde) q.push_back({(float) a, (float) b});
            for (int v = -1; v <= 1; v++) for (int u = -1; u <= 1; u++) { int c = a + u, d = b + v; if (c >= 0 && d >= 0 && c < W && d < H && si[d * W + c]) { si[d * W + c] = 0; pila.push_back(d * W + c); } } }
        if (n < 12 || suma / n < .5) continue; vector<P2> h = contorno(q); if (h.size() < 3) continue;
        // El rectángulo más ajustado, casi derecho (la letra de un himno no va de costado)
        float mejor = 1e30f, u0 = 0, u1 = 0, v0 = 0, v1 = 0, ca = 1, sa = 0;
        for (size_t i = 0; i <= h.size(); i++) { float t = i == h.size() ? 0 : atan2f(h[(i + 1) % h.size()].y - h[i].y, h[(i + 1) % h.size()].x - h[i].x); while (t > .785f) t -= 1.5708f; while (t < -.785f) t += 1.5708f; if (fabsf(t) > .3f) continue;
            float c = cosf(t), s = sinf(t), a = 1e9f, b = -1e9f, d = 1e9f, e = -1e9f; for (P2 z : h) { float u = z.x * c + z.y * s, v = -z.x * s + z.y * c; a = std::min(a, u); b = std::max(b, u); d = std::min(d, v); e = std::max(e, v); }
            float A = (b - a + 1) * (e - d + 1); if (A < mejor) { mejor = A; u0 = a; u1 = b; v0 = d; v1 = e; ca = c; sa = s; } }
        float w = u1 - u0 + 1, hh = v1 - v0 + 1, g = w * hh * 1.6f / (2 * (w + hh)); if (hh < 3 || w < 4) continue; u0 -= g; u1 += g; v0 -= g; v1 += g;
        auto pt = [&](float u, float v) { return P2{(u * ca - v * sa) * ex, (u * sa + v * ca) * ey}; }; r.push_back({pt(u0, v0), pt(u1, v0), pt(u1, v1), pt(u0, v1)});
    }
    return r;
}

// ---------- leer un renglón ----------
static bool leerCaja(const Imagen &m, const Caja &c, Renglon &r) {
    float w = hypotf(c.b.x - c.a.x, c.b.y - c.a.y), h = hypotf(c.d.x - c.a.x, c.d.y - c.a.y); if (h < 9 || w < 9) return false;
    int H = 48, W = std::max(16, std::min(2400, (int) ceilf(H * w / h))); vector<float> x((size_t) W * H * 3); float pasoV = h / H; int sv = pasoV > 1.4f ? 2 : 1;
    for (int y = 0; y < H; y++) for (int i = 0; i < W; i++) { float a[3] = {0, 0, 0};
        for (int s = 0; s < sv; s++) { float u = (i + .5f) / W, v = (y + (s + .5f) / sv) / H, X = c.a.x + (c.b.x - c.a.x) * u + (c.d.x - c.a.x) * v, Y = c.a.y + (c.b.y - c.a.y) * u + (c.d.y - c.a.y) * v; for (int k = 0; k < 3; k++) a[k] += lineal(m, X - .5f, Y - .5f, k); }
        for (int k = 0; k < 3; k++) x[(size_t) (2 - k) * W * H + y * W + i] = (a[k] / sv / 255.f - .5f) / .5f; }
    vector<int> f; vector<float> p = lee->correr(x, W, H, f); int N = (int) SIGNOS.size() + 1, T = (int) p.size() / N, antes = 0, n = 0; float fe = 0; string t;
    for (int i = 0; i < T; i++) { const float *q = &p[(size_t) i * N]; int j = (int) (std::max_element(q, q + N) - q); if (j && j != antes) { t += SIGNOS[j - 1]; fe += q[j]; n++; } antes = j; }
    while (!t.empty() && t[0] == ' ') t.erase(0, 1); while (!t.empty() && t.back() == ' ') t.pop_back(); if (t.empty() || !n) return false;
    r = {std::min(c.a.x, c.d.x), std::max(c.b.x, c.c.x), (c.a.y + c.b.y + c.c.y + c.d.y) / 4, h, t, fe / n, 0}; return true;
}
static int letrasEn(const string &t) { int n = 0; for (const string &s : partir(t)) n += s.size() > 1 ? (unsigned char) s[0] == 0xC3 : isalpha((unsigned char) s[0]) != 0; return n; }

// El logo o la firma que acompaña a la letra: un grupo de renglones aparte, lejos, y mucho más chico o de tamaños mezclados. Lo que está pegado a la letra se queda siempre.
static vector<Renglon> sinLogo(const vector<Renglon> &l, vector<Renglon> &fuera) {
    vector<vector<Renglon>> g; for (auto &r : l) { if (!g.empty() && r.y - g.back().back().y - (r.alto + g.back().back().alto) / 2 < .9f * std::min(r.alto, g.back().back().alto) + .25f * std::max(r.alto, g.back().back().alto)) g.back().push_back(r); else g.push_back({r}); }
    if (g.size() < 2) return l; auto medio = [](const vector<Renglon> &v) { vector<float> a; for (auto &r : v) a.push_back(r.alto); std::nth_element(a.begin(), a.begin() + a.size() / 2, a.end()); return a[a.size() / 2]; };
    size_t ma = 0; float mejor = -1; for (size_t i = 0; i < g.size(); i++) { float p = 0; for (auto &r : g[i]) p += letrasEn(r.t) * r.alto * r.alto; if (p > mejor) { mejor = p; ma = i; } }
    float al = medio(g[ma]); vector<Renglon> o;
    for (size_t i = 0; i < g.size(); i++) { float me = medio(g[i]), chi = 1e9f, gra = 0, lejos = i < ma ? g[ma].front().y - g[i].back().y - (g[ma].front().alto + g[i].back().alto) / 2 : i > ma ? g[i].front().y - g[ma].back().y - (g[i].front().alto + g[ma].back().alto) / 2 : 0;
        for (auto &r : g[i]) { chi = std::min(chi, r.alto); gra = std::max(gra, r.alto); } bool logo = i != ma && lejos > .8f * al && (me < .62f * al || (gra > 1.9f * chi && me < .8f * al)); for (auto &r : g[i]) (logo ? fuera : o).push_back(r); }
    return o;
}
static vector<Renglon> leerCuadro(const Imagen &m, int lado) {
    vector<Renglon> l; for (const Caja &c : encontrar(m, lado)) { Renglon r; if (leerCaja(m, c, r) && r.fe > .62f && letrasEn(r.t) > 0 && (letrasEn(r.t) > 1 || r.fe > .9f)) l.push_back(r); }
    std::sort(l.begin(), l.end(), [](const Renglon &a, const Renglon &b) { return a.y < b.y; }); vector<Renglon> o;
    for (size_t i = 0; i < l.size();) { // pedazos a la misma altura: un solo renglón, de izquierda a derecha
        size_t j = i + 1; while (j < l.size() && l[j].y - l[i].y < .42f * std::min(l[i].alto, l[j].alto)) j++;
        std::sort(l.begin() + i, l.begin() + j, [](const Renglon &a, const Renglon &b) { return a.x0 < b.x0; }); Renglon r = l[i];
        for (size_t k = i + 1; k < j; k++) { r.t += " " + l[k].t; r.x1 = std::max(r.x1, l[k].x1); r.alto = std::max(r.alto, l[k].alto); r.fe = (r.fe + l[k].fe) / 2; }
        if (letrasEn(r.t) > 1) o.push_back(r); i = j; }
    // Una basurita suelta al lado de la letra: mucho más chica que el resto
    if (o.size() > 1) { vector<float> a; for (auto &r : o) a.push_back(r.alto); std::nth_element(a.begin(), a.begin() + a.size() / 2, a.end()); float med = a[a.size() / 2]; o.erase(std::remove_if(o.begin(), o.end(), [&](const Renglon &r) { return letrasEn(r.t) < 3 && (r.alto < med * .6f || r.fe < .85f); }), o.end()); }
    return o;
}
static string junto(const vector<Renglon> &l) { string s; for (auto &r : l) s += (s.empty() ? "" : "\n") + r.t; return s; }

// ---------- juntar los cuadros en estrofas ----------
struct Estrofa { double a, b; vector<vector<Renglon>> v; vector<Renglon> fin; };
// ¿Lo de antes sigue estando, aunque hayan aparecido o desaparecido renglones?
static double sigue(const vector<Renglon> &a, const vector<Renglon> &b) {
    if (a.empty() || b.empty()) return a.empty() && b.empty(); const vector<Renglon> &p = a.size() <= b.size() ? a : b, &g = a.size() <= b.size() ? b : a; double s = 0; int n = 0;
    for (auto &r : p) { double m = 0; for (auto &q : g) if (fabsf(q.y - r.y) < .7f * r.alto) m = std::max(m, parecido(q.t, r.t)); int k = (int) r.t.size(); s += m * k; n += k; } return s / n;
}
// ¿Es la misma placa? Dos estrofas pueden empezar y terminar igual: alcanza con que cambie un renglón del medio para que sea otra
static bool misma(const vector<Renglon> &a, const vector<Renglon> &b) {
    if (a.empty() || b.empty()) return a.empty() && b.empty(); const vector<Renglon> &p = a.size() <= b.size() ? a : b, &g = a.size() <= b.size() ? b : a; int si = 0, n = 0;
    for (auto &r : p) { double m = 0; for (auto &q : g) if (fabsf(q.y - r.y) < .7f * r.alto) m = std::max(m, parecido(q.t, r.t)); int k = letrasEn(r.t); n += k; if (m > .6) si += k; } return si * 100 >= n * 82;
}
// ¿Es un pedazo de la otra? Pasa cuando la placa entra barriendo o la letra se escribe sola: "ogar" es la cola de "Danos un bello hogar"
static bool pedazo(const vector<Renglon> &p, const vector<Renglon> &g) {
    for (auto &r : p) { bool esta = false; string t = r.t; while (!t.empty() && (unsigned char) t.back() < 128 && !isalnum((unsigned char) t.back())) t.pop_back(); if (t.size() > 6) { size_t c = t.size() > 12 ? 2 : 1; t = t.substr(c, t.size() - 2 * c); } // las puntas pueden haberse leído a medias
        for (auto &q : g) if (fabsf(q.y - r.y) < .7f * std::max(r.alto, q.alto) && !t.empty() && q.t.find(t) != string::npos) esta = true; if (!esta) return false; } return !p.empty();
}
static void cerrar(Estrofa &e) {
    size_t mas = 0; for (auto &l : e.v) mas = std::max(mas, l.size()); std::map<size_t, int> cu; for (auto &l : e.v) cu[l.size()]++; for (; mas > 1 && cu[mas] < 2 && e.v.size() > 3; mas--) if (cu[mas] >= 2) break;
    const vector<Renglon> *base = nullptr; for (auto &l : e.v) if (l.size() == mas) { double f = 0, g = 0; for (auto &r : l) f += r.fe; if (base) for (auto &r : *base) g += r.fe; if (!base || f > g) base = &l; } if (!base) return;
    for (const Renglon &r : *base) { std::map<string, float> voto; for (auto &l : e.v) for (auto &q : l) if (fabsf(q.y - r.y) < .5f * r.alto && parecido(q.t, r.t) > .5) voto[q.t] += q.fe * q.fe * q.fe * q.fe; Renglon z = r; float m = 0; for (auto &p : voto) if (p.second > m) { m = p.second; z.t = p.first; } e.fin.push_back(z); }
}

// ¿La letra que ya leí sigue igual? Compara cada renglón con el cuadro anterior: el paisaje puede moverse, el dibujo de la letra no
static bool mismaLetra(const Imagen &a, const Imagen &b, const vector<Renglon> &l) {
    if (l.empty() || a.p.empty()) return false;
    for (const Renglon &r : l) { double sa = 0, sb = 0, aa = 0, bb = 0, ab = 0; int n = 0; float al = r.alto * .5f; int px = std::max(1, (int) ((r.x1 - r.x0) / 260)), py = std::max(1, (int) (al / 14));
        for (int y = (int) (r.y - al * .75f); y <= r.y + al * .75f; y += py) for (int x = (int) r.x0; x <= r.x1; x += px, n++) { double u = 0, v = 0; for (int c = 0; c < 3; c++) { u += a.en(x, y)[c]; v += b.en(x, y)[c]; } sa += u; sb += v; aa += u * u; bb += v * v; ab += u * v; }
        double c = (ab - sa * sb / n) / sqrt(std::max(1., aa - sa * sa / n) * std::max(1., bb - sb * sb / n)); if (c < .93) return false; }
    return true;
}
// Marca de agua: lo que se queda quieto mientras la letra de alrededor cambia, y además no va con ella (otro tamaño, corrido a un costado o lejos).
// Un coro que vuelve muchas veces, o un "fue por mí" que cierra cada estrofa, también se repite en el mismo lugar: eso es letra y se queda.
static bool es(const Renglon &a, const Renglon &b, double p) { return fabsf(a.y - b.y) < .5f * b.alto && fabsf(a.x0 - b.x0) < 1.5f * b.alto && parecido(a.t, b.t) > p; }
struct Repetido { Renglon r; int n, aparte, juntos; vector<std::pair<string, int>> con; };
static void sacarMarcas(vector<vector<Renglon>> &C) {
    vector<Repetido> u; int llenos = 0;
    for (auto &c : C) { llenos += !c.empty(); for (size_t i = 0; i < c.size(); i++) { const Renglon &r = c[i]; Repetido *q = nullptr; for (auto &x : u) if (es(x.r, r, .7)) { q = &x; break; }
        if (!q) { u.push_back({r, 0, 0, 0, {}}); q = &u.back(); } q->n++; vector<Renglon> o; for (size_t k = 0; k < c.size(); k++) if (k != i) o.push_back(c[k]);
        if (!o.empty()) { float al = 0, x0 = 1e9, x1 = 0, cerca = 1e9; for (auto &z : o) { al += z.alto / o.size(); x0 = std::min(x0, z.x0); x1 = std::max(x1, z.x1); cerca = std::min(cerca, fabsf(z.y - r.y)); }
            q->juntos++; q->aparte += r.alto < .72f * al || r.alto > 1.5f * al || fabsf((r.x0 + r.x1) / 2 - (x0 + x1) / 2) > 2.5f * al || cerca > 3.2f * al; }
        string t = junto(o); bool ya = false; for (auto &z : q->con) if (z.first.empty() == t.empty() && (t.empty() || parecido(z.first, t) > .55)) { z.second++; ya = true; break; } if (!ya) q->con.push_back({t, 1}); } }
    vector<Renglon> marcas; for (auto &x : u) { int grupos = 0, mayor = 0; for (auto &z : x.con) { grupos += z.second > 1; mayor = std::max(mayor, z.second); }
        if (x.n > 8 && x.n * 100 >= llenos * 45 && grupos > 2 && mayor * 100 <= x.n * 75 && x.aparte * 10 >= x.juntos * 6) marcas.push_back(x.r); }
    for (auto &c : C) c.erase(std::remove_if(c.begin(), c.end(), [&](const Renglon &r) { for (auto &x : marcas) if (es(x, r, .6)) return true; return false; }), c.end());
}

static void sacarLogos(vector<vector<Renglon>> &C) { // si en una placa era un logo, tampoco es letra en los cuadros donde quedó solo
    vector<Renglon> f; for (auto &c : C) c = sinLogo(c, f); vector<std::pair<Renglon, int>> u; for (auto &r : f) { bool ya = false; for (auto &x : u) if (es(x.first, r, .6)) { x.second++; ya = true; break; } if (!ya) u.push_back({r, 1}); }
    for (auto &c : C) c.erase(std::remove_if(c.begin(), c.end(), [&](const Renglon &r) { for (auto &x : u) if (x.second > 1 && es(x.first, r, .6)) return true; return false; }), c.end());
}
// En un fundido se ven dos placas a la vez: esos cuadros se reparten entre la que se va y la que llega
static void separarFundidos(vector<vector<Renglon>> &C) {
    auto igual = [](const vector<Renglon> &a, const vector<Renglon> &b) { return a.size() == b.size() && parecido(junto(a), junto(b)) > .85; };
    for (size_t i = 1; i < C.size(); i++) { if (C[i - 1].empty() || igual(C[i], C[i - 1])) continue; size_t f = i; while (f + 1 < C.size() && f < i + 3 && igual(C[f], C[f + 1])) f++; // un ratito con las dos placas enteras
        if (f + 1 >= C.size() || f >= i + 3 || C[f + 1].empty() || !misma(C[i - 1], C[i]) || !misma(C[f], C[f + 1]) || misma(C[i - 1], C[f + 1])) continue; const vector<Renglon> P = C[i - 1], N = C[f + 1]; for (size_t m = i; m <= f; m++) C[m] = m - i < (f + 1 - i) / 2 ? P : N; }
    for (size_t i = 1; i < C.size(); i++) { if (C[i - 1].empty() || igual(C[i], C[i - 1])) continue; size_t j = i; while (j + 1 < C.size() && j < i + 4 && !igual(C[j], C[j + 1])) j++; if (j == i || j >= i + 4 || C[j].empty()) continue;
        const vector<Renglon> P = C[i - 1], N = C[j]; if (misma(P, N)) { if (P.size() == N.size()) for (size_t m = i; m < j; m++) C[m] = P; continue; } /* un cuadro mal leído en el medio */  for (size_t m = i; m < j; m++) C[m] = m - i < (j - i) / 2 ? P : N; i = j; }
}

// ---------- mandar el video cuadro por cuadro ----------
static bool leerTodo(int fd, uint8_t *p, size_t n) { while (n) { ssize_t k = read(fd, p, n); if (k <= 0) return false; p += k; n -= k; } return true; }
static double distintos(const Imagen &a, const Imagen &b) { // la zona que más cambió
    if (a.p.empty()) return 1e9; double peor = 0; int B = std::max(16, a.w / 20); for (int y = 0; y + B <= a.h; y += B) for (int x = 0; x + B <= a.w; x += B) { int s = 0, n = 0; for (int v = 0; v < B; v += 3) for (int u = 0; u < B; u += 3, n++) s += abs((int) a.en(x + u, y + v)[1] - (int) b.en(x + u, y + v)[1]); peor = std::max(peor, (double) s / n); } return peor;
}
static string comillas(const string &s) { string r = "\""; for (char c : s) { if (c == '"' || c == '\\') r += '\\'; if (c == '\n') r += "\\n"; else r += c; } return r + "\""; }

// "//Danos un bello hogar!//": el signo que abre es finito y se pierde al lado de las barras. Si la frase entera está en el renglón, se repone
static string signos(const string &t) {
    vector<string> r(1); for (char c : t) if (c == '\n') r.emplace_back(); else r.back() += c; string o; bool cerrada = true;
    for (auto &l : r) { size_t i = 0; while (i < l.size() && (l[i] == '/' || l[i] == ' ' || l[i] == '(')) i++; size_t f = l.size(); while (f > i && (l[f - 1] == '/' || l[f - 1] == ' ' || l[f - 1] == ')')) f--; bool barras = i && l[0] == '/';
        bool may = f > i && (isupper((unsigned char) l[i]) || ((unsigned char) l[i] == 0xC3 && i + 1 < f && (unsigned char) l[i + 1] < 0x9F));
        if (may && (cerrada || barras)) for (auto &s : {std::make_pair('!', "\xC2\xA1"), std::make_pair('?', "\xC2\xBF")}) if (l[f - 1] == s.first && l.find(s.second) == string::npos && l.find(s.first) == f - 1) { l.insert(i, s.second); f += 2; break; }
        cerrada = f > i && strchr(".;:!?", l[f - 1]); o += (o.empty() ? "" : "\n") + l; }
    return o;
}

static int recortar(const char *ent, const char *sal, int hilos) {
    const int L = 320; vector<uint8_t> p(L * L * 3); FILE *f = fopen(ent, "rb"); if (!f || fread(p.data(), 1, p.size(), f) != p.size()) { fprintf(stderr, "no se pudo abrir la imagen\n"); return 3; } fclose(f);
    float mx = 1; for (uint8_t v : p) mx = std::max(mx, (float) v); vector<float> x(p.size()); const float me[3] = {.485f, .456f, .406f}, de[3] = {.229f, .224f, .225f}; for (int c = 0; c < 3; c++) for (int i = 0; i < L * L; i++) x[c * L * L + i] = (p[i * 3 + c] / mx - me[c]) / de[c];
    Red r(m_fondo, m_fondo_fin, hilos); vector<int> t; vector<float> y = r.correr(x, L, L, t, "1959"); if (y.size() < (size_t) L * L) return 5; float a = 1e9f, b = -1e9f; for (int i = 0; i < L * L; i++) { a = std::min(a, y[i]); b = std::max(b, y[i]); }
    for (int i = 0; i < L * L; i++) p[i] = (uint8_t) lroundf((y[i] - a) / std::max(1e-6f, b - a) * 255); f = fopen(sal, "wb"); if (!f) return 6; fwrite(p.data(), 1, L * L, f); fclose(f); printf("avance=1\n"); return 0;
}

int main(int n, char **a) {
    if (n < 4) return 2; int hilos = std::max(1, std::min(4, (int) std::thread::hardware_concurrency() / 2 + (std::thread::hardware_concurrency() < 5)));
    if (n > 3 && !strcmp(a[1], "recortar")) return recortar(a[2], a[3], hilos);
    busca = new Red(m_det, m_det_fin, hilos); lee = new Red(m_rec, m_rec_fin, hilos); SIGNOS = partir(string((const char *) m_signos, m_signos_fin - m_signos));
    if (!strcmp(a[1], "imagen")) { Imagen m; m.w = atoi(a[2]); m.h = atoi(a[3]); m.p.resize((size_t) m.w * m.h * 3); while (leerTodo(0, m.p.data(), m.p.size())) printf("%s\n\f", junto(leerCuadro(m, 960)).c_str()); return 0; }
    if (n < 8) return 2; const char *salida = a[2]; double fps = atof(a[3]), dur = atof(a[6]); int W = atoi(a[4]), H = atoi(a[5]);
    int t[2]; if (pipe(t)) return 3; pid_t h = fork();
    if (!h) { dup2(t[1], 1); close(t[0]); close(t[1]); vector<string> l = {a[1], "-hide_banner", "-nostdin", "-loglevel", "error"}; for (int i = 7; i < n; i++) l.push_back(a[i]); char f[120]; snprintf(f, sizeof f, "fps=%g,scale=%d:%d:flags=area,format=rgb24", fps, W, H);
        for (const char *x : std::initializer_list<const char *>{"-map", "0:v:0", "-an", "-sn", "-vf", f, "-f", "rawvideo", "pipe:1"}) l.push_back(x); vector<char *> v; for (auto &x : l) v.push_back(&x[0]); v.push_back(nullptr); execv(a[1], v.data()); _exit(127); }
    close(t[1]); Imagen m, ult; m.w = ult.w = W; m.h = ult.h = H; m.p.resize((size_t) W * H * 3); vector<Estrofa> E; vector<Renglon> l; vector<vector<Renglon>> C; int i = 0, leidos = 0, saltos = 0, mas = 0; bool recien = false; /* el final de un fundido cambia poquito, pero ahí recién queda limpia la letra */ double paso = 1 / fps;
    for (; leerTodo(t[0], m.p.data(), m.p.size()); i++) {
        double dif = distintos(ult, m); bool cambio = dif > 7, asienta = recien && dif > 1.5; recien = cambio; // si salteé un cambio porque la letra seguía igual, cuando se queda quieto lo leo: pudo aparecer letra en otro lado
        if (cambio || saltos || asienta) { int k = letrasEn(junto(l)); mas = std::max(mas, k); if (cambio && saltos < 3 && k * 10 >= mas * 5 && mismaLetra(ult, m, l)) saltos++; else { l = leerCuadro(m, 960); saltos = 0; leidos++; } ult.p = m.p; }
        C.push_back(l); if (dur > 0) { printf("avance=%.4f\n", std::min(1., i / fps / dur)); fflush(stdout); }
    }
    sacarMarcas(C); sacarLogos(C); separarFundidos(C);
    for (size_t k = 0; k < C.size(); k++) { double s = k / fps; auto &c = C[k]; if (c.empty()) continue;
        if (!E.empty() && s - E.back().b < paso * 1.6 && sigue(E.back().v.back(), c) > .6 && misma(E.back().v.back(), c)) { E.back().b = s; E.back().v.push_back(c); } else E.push_back({s, s, {c}, {}}); }
    int est = 0; waitpid(h, &est, 0); fprintf(stderr, "cuadros: %d, leidos: %d, estrofas sin limpiar: %d\n", i, leidos, (int) E.size()); if (!i) return 4;
    for (auto &e : E) cerrar(e);
    // Un cuadro suelto en medio de un cambio (fundido) no es una estrofa: se lo queda la vecina que más se le parece
    vector<Estrofa> L; for (size_t k = 0; k < E.size(); k++) { Estrofa &e = E[k]; if (e.fin.empty()) continue; bool corta = e.b - e.a < .9; int le = letrasEn(junto(e.fin));
        if (e.v.size() < 4) { if (k + 1 < E.size() && E[k + 1].a - e.b < 1.2 && pedazo(e.fin, E[k + 1].fin)) { E[k + 1].a = e.a; continue; } if (!L.empty() && e.a - L.back().b < 1.2 && pedazo(e.fin, L.back().fin)) { L.back().b = e.b; continue; } if (e.v.size() < 2 && le < 6) continue; }
        if (!L.empty() && e.a - L.back().b < 1.2 && sigue(L.back().fin, e.fin) > .62 && misma(L.back().fin, e.fin)) { Estrofa &q = L.back(); q.b = e.b; for (auto &x : e.v) q.v.push_back(x); q.fin.clear(); cerrar(q); continue; }
        if (corta && k + 1 < E.size() && !E[k + 1].fin.empty() && sigue(e.fin, E[k + 1].fin) > .4) { E[k + 1].a = e.a; continue; }
        if (corta && e.b - e.a < .4) { double fe = 0; for (auto &r : e.fin) fe += r.fe; if (fe / e.fin.size() < .93) continue; }
        L.push_back(e); }
    FILE *f = fopen(salida, "w"); if (!f) return 5; fprintf(f, "{\"w\":%d,\"h\":%d,\"estrofas\":[", W, H); bool pri = true;
    for (auto &e : L) { if (e.fin.empty()) continue; double fe = 0; float y0 = 1e9, y1 = 0, al = 0; for (auto &r : e.fin) { fe += r.fe; y0 = std::min(y0, r.y); y1 = std::max(y1, r.y); al += r.alto; }
        fprintf(f, "%s{\"a\":%.2f,\"b\":%.2f,\"fe\":%.3f,\"y\":%.3f,\"alto\":%.4f,\"t\":%s}", pri ? "" : ",", std::max(0., e.a - paso / 2), e.b + paso / 2, fe / e.fin.size(), (y0 + y1) / 2 / H, al / e.fin.size() / H, comillas(signos(junto(e.fin))).c_str()); pri = false; }
    fprintf(f, "]}\n"); fclose(f); printf("avance=1\n"); return 0;
}
