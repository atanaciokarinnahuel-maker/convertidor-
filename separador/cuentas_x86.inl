typedef float FX __attribute__((vector_size(LARGO * 4), aligned(4)));
static inline __attribute__((always_inline)) FX cargaF(const E *p) { return *(const FX *)p; }
static inline __attribute__((always_inline)) void guardaF(E *p, FX v) { *(FX *)p = v; }
