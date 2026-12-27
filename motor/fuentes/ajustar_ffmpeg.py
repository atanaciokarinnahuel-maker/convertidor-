"""Dos ajustes a FFmpeg para que el chip de video ande parejo en más teléfonos. Uso: ajustar_ffmpeg.py <carpeta de ffmpeg>"""
import sys
d = sys.argv[1]
def cambiar(archivo, viejo, nuevo, veces=1):
    p = f'{d}/{archivo}'; s = open(p).read()
    if nuevo in s: return
    assert s.count(viejo) == veces, (archivo, viejo[:60], s.count(viejo)); open(p, 'w').write(s.replace(viejo, nuevo))
# 1. Para conseguir el encabezado, FFmpeg codifica un cuadro de prueba, avisa "fin" y vacía el codificador para seguir usándolo.
#    Muchos codificadores no vuelven a arrancar después de un "fin". Acá se saltea: el encabezado viaja con el primer cuadro.
cambiar('libavcodec/mediacodecenc.c', '    if (s->async_mode || !s->extract_extradata) {\n', '    if (1) {\n')
# 2. Al terminar, los hilos que Android dejó para el chip pueden tropezar con la limpieza del programa: se sale directo, ya con todo guardado.
f = 'fftools/ffmpeg.c'
s = open(f'{d}/{f}').read()
if '_exit(ret)' not in s:
    i = s.index('int main('); j = s.rindex('    return ret;\n}'); assert j > i
    s = s[:j] + '    fflush(stdout);\n    fflush(stderr);\n    _exit(ret);\n}' + s[j + len('    return ret;\n}'):]
    if '#include <unistd.h>' not in s: s = s.replace('#include "config.h"', '#include "config.h"\n#include <unistd.h>', 1)
    open(f'{d}/{f}', 'w').write(s)
print('FFmpeg ajustado')
