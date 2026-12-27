#define LARGO 4
#define VN 2
#define MR 4
#include "motor_x86.inl"
extern const Juego J128; const Juego J128 = {"basico", [] { return true; }, [](const Pesos &p, Equipo &e) -> Red * { return new Voces(p, e); }, [](const Pesos &p, Equipo &e) -> Red * { return new Instrumentos(p, e); }, banco};
