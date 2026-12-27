#define MEDIOS
#include "motor_arm.inl"
extern const Juego J16; const Juego J16 = {"neon16", [] { return (getauxval(AT_HWCAP) & HWCAP_ASIMDHP) != 0; }, [](const Pesos &p, Equipo &e) -> Red * { return new Voces(p, e); }, [](const Pesos &p, Equipo &e) -> Red * { return new Instrumentos(p, e); }, banco};
