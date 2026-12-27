// prueba: corre un solo tramo y guarda lo que sale
#include "comun.hpp"
#include <chrono>
#ifdef __aarch64__
extern const Juego J16, J32;
#define ELEGIDO (!strcmp(v[4], "16") ? &J16 : &J32)
#else
extern const Juego J512, J256, J128;
#define ELEGIDO (!strcmp(v[4], "512") ? &J512 : !strcmp(v[4], "256") ? &J256 : &J128)
#endif
int main(int n, char **v) {
    const Juego *j = ELEGIDO; if (!j->sirve()) return 9; if (!strcmp(v[1], "banco")) { j->banco(); return 0; } Equipo e(atoi(v[5]));
    auto ya = [] { return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count(); };
    double t = ya(); Pesos p; if (!p.abrir(v[1])) { puts(p.falla.c_str()); return 1; } Red *r = (n > 6 ? j->instrumentos : j->voces)(p, e); printf("%s abrir %.2f s, N %d\n", j->nombre, ya() - t, r->N);
    std::vector<float> a(r->N * 2), l(r->N), d(r->N); FILE *f = fopen(v[2], "rb"); if (fread(a.data(), 4, a.size(), f) == 0) return 2; fclose(f); for (int i = 0; i < r->N; i++) { l[i] = a[2 * i]; d[i] = a[2 * i + 1]; }
    std::vector<std::vector<float>> s(r->pistas * 2, std::vector<float>(r->N)); std::vector<float *> q; for (auto &z : s) q.push_back(z.data()); const float *x[2] = {l.data(), d.data()};
    for (int k = 0; k < 1; k++) { t = ya(); r->correr(x, q.data(), e); printf("tramo %.2f s\n", ya() - t); }
    f = fopen(v[3], "wb"); for (auto &z : s) fwrite(z.data(), 4, z.size(), f); fclose(f); delete r;
}
