"""Dos ajustes a FFmpeg para que el chip de video ande parejo en más teléfonos. Uso: ajustar_ffmpeg.py <carpeta de ffmpeg>"""
import sys
d = sys.argv[1]
def cambiar(archivo, viejo, nuevo, veces=1):
    p = f'{d}/{archivo}'; s = open(p).read()
    if nuevo in s: return
    assert s.count(viejo) == veces, (archivo, viejo[:60], s.count(viejo)); open(p, 'w').write(s.replace(viejo, nuevo))
# 1. Para conseguir el encabezado, FFmpeg codifica un cuadro de prueba, avisa "fin" y vacía el codificador para seguir usándolo.
#    Muchos codificadores no vuelven a arrancar después de un "fin": acá se los detiene y configura de nuevo.
e = 'libavcodec/mediacodecenc.c'
cambiar(e, '''    int eof_sent;
''', '''    int eof_sent;
    FFAMediaFormat *formato; // para volver a configurar el codificador
''')
cambiar(e, '''    ret = mediacodec_generate_extradata(avctx);

bailout:''', '''    s->formato = format;
    ret = mediacodec_generate_extradata(avctx);
    s->formato = NULL;

bailout:''')
cambiar(e, '''        s->eof_sent = 0;
        ff_AMediaCodec_flush(s->codec);
    }
    av_bsf_flush(s->bsf);
    av_packet_free(&pkt);''', '''        int r;
        s->eof_sent = 0;
        ff_AMediaCodec_stop(s->codec);
        r = ff_AMediaCodec_configure(s->codec, s->formato, s->window, NULL, ff_AMediaCodec_getConfigureFlagEncode(s->codec));
        if (!r)
            r = ff_AMediaCodec_start(s->codec);
        if (r) {
            av_log(avctx, AV_LOG_ERROR, "No se pudo reiniciar el codificador, %d\\n", r);
            if (ret >= 0)
                ret = AVERROR_EXTERNAL;
        }
        s->extradata_size = 0;
    }
    av_bsf_flush(s->bsf);
    av_packet_free(&pkt);''')
# 2. Al terminar, los hilos que Android dejó para el chip pueden tropezar con la limpieza del programa: se sale directo, ya con todo guardado.
f = 'fftools/ffmpeg.c'
s = open(f'{d}/{f}').read()
if '_exit(ret)' not in s:
    i = s.index('int main('); j = s.rindex('    return ret;\n}'); assert j > i
    s = s[:j] + '    fflush(stdout);\n    fflush(stderr);\n    _exit(ret);\n}' + s[j + len('    return ret;\n}'):]
    if '#include <unistd.h>' not in s: s = s.replace('#include "config.h"', '#include "config.h"\n#include <unistd.h>', 1)
    open(f'{d}/{f}', 'w').write(s)
print('FFmpeg ajustado')
