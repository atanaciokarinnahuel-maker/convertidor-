#define LARGO 16
#define VN 3
#define MR 8
#include "motor_x86.inl"
extern const Juego J512; const Juego J512 = {"avx512", [] { return (bool)(__builtin_cpu_supports("avx512f") && __builtin_cpu_supports("avx512vl")); }, [](const Pesos &p, Equipo &e) -> Red * { return new Voces(p, e); }, [](const Pesos &p, Equipo &e) -> Red * { return new Instrumentos(p, e); }, banco};
