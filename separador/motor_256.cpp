#define LARGO 8
#define VN 3
#define MR 4
#include "motor_x86.inl"
extern const Juego J256; const Juego J256 = {"avx2", [] { return (bool)(__builtin_cpu_supports("avx2") && __builtin_cpu_supports("fma")); }, [](const Pesos &p, Equipo &e) -> Red * { return new Voces(p, e); }, [](const Pesos &p, Equipo &e) -> Red * { return new Instrumentos(p, e); }, banco};
