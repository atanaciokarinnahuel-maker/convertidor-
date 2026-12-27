#include "motor_arm.inl"
extern const Juego J32; const Juego J32 = {"neon32", [] { return true; }, [](const Pesos &p, Equipo &e) -> Red * { return new Voces(p, e); }, [](const Pesos &p, Equipo &e) -> Red * { return new Instrumentos(p, e); }, banco};
