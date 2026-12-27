// Escucha una canción y escribe la letra, palabra por palabra con sus tiempos. Usa whisper.cpp (MIT) y el modelo Whisper de OpenAI (MIT).
// Uso: escuchar <modelo.bin> <sonido.raw: 16 kHz, mono, s16le> <salida.json>
// Medido con 20 canciones en español (palabras mal de cada 100): canción entera 27, voz separada 11, voz separada con el contexto de lo anterior 15.
#include "whisper.h"
#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <thread>
#include <unistd.h>
#include <vector>
#if defined(__aarch64__)
#include <sys/auxv.h>
#endif
using std::string;

static string comillas(const string &s) { string r = "\""; for (unsigned char c : s) { if (c == '"' || c == '\\') r += '\\'; if (c >= 32) r += (char) c; else r += ' '; } return r + "\""; }
static int empieza(string s) { return !s.empty() && s[0] == ' '; }

int main(int n, char **a) {
#if defined(__aarch64__) && defined(PRIMERO) // el mismo programa viene compilado para tres generaciones de procesador: se pasa al mejor que este entienda
    unsigned long c1 = getauxval(AT_HWCAP), c2 = getauxval(AT_HWCAP2); bool dp = c1 & (1ul << 20), fp = c1 & (1ul << 10), i8 = c2 & (1ul << 13);
    if (dp && fp) { char yo[1024]; ssize_t k = readlink("/proc/self/exe", yo, sizeof yo - 1); if (k > 0) { string d(yo, k); d = d.substr(0, d.rfind('/')) + (i8 ? "/libescuchar3.so" : "/libescuchar2.so"); if (!access(d.c_str(), X_OK)) execv(d.c_str(), a); } }
#endif
    if (n < 4) return 2;
    FILE *f = fopen(a[2], "rb"); if (!f) { fprintf(stderr, "no se pudo abrir el sonido\n"); return 3; } std::vector<int16_t> s; std::vector<int16_t> b(1 << 16); size_t k; while ((k = fread(b.data(), 2, b.size(), f)) > 0) s.insert(s.end(), b.begin(), b.begin() + k); fclose(f);
    std::vector<float> x(s.size()); float pico = 1e-4f; for (size_t i = 0; i < s.size(); i++) { x[i] = s[i] / 32768.f; pico = std::max(pico, std::abs(x[i])); } for (float &v : x) v *= std::min(8.f, .9f / pico); s.clear(); s.shrink_to_fit();
    if (x.size() < 16000 * 2) x.resize(16000 * 2);
    whisper_log_set([](enum ggml_log_level l, const char *t, void *) { if (l == GGML_LOG_LEVEL_ERROR || l == GGML_LOG_LEVEL_WARN) fputs(t, stderr); }, nullptr);
    whisper_context_params cp = whisper_context_default_params(); cp.use_gpu = false; cp.flash_attn = false; cp.dtw_token_timestamps = true; cp.dtw_aheads_preset = strstr(a[1], "chico") ? WHISPER_AHEADS_SMALL : WHISPER_AHEADS_LARGE_V3_TURBO;
    whisper_context *w = whisper_init_from_file_with_params(a[1], cp); if (!w) { fprintf(stderr, "no se pudo abrir el modelo\n"); return 4; }
    int nu = (int) std::thread::hardware_concurrency(); whisper_full_params p = whisper_full_default_params(WHISPER_SAMPLING_BEAM_SEARCH); p.beam_search.beam_size = 5; p.n_threads = nu <= 4 ? nu : std::min(6, nu - 2); p.language = "es"; p.token_timestamps = true;
    p.no_context = true; p.n_max_text_ctx = 0; p.suppress_nst = true; p.print_progress = p.print_realtime = p.print_timestamps = p.print_special = false;
    p.progress_callback = [](whisper_context *, whisper_state *, int v, void *) { printf("avance=%.3f\n", std::min(.99, v / 100.)); fflush(stdout); }; printf("avance=0.01\n"); fflush(stdout);
    int64_t t0 = ggml_time_ms(); if (whisper_full(w, p, x.data(), (int) x.size())) { fprintf(stderr, "no se pudo escuchar\n"); return 5; } fprintf(stderr, "escuchar: %.1f s\n", (ggml_time_ms() - t0) / 1000.);
    f = fopen(a[3], "w"); if (!f) return 6; fputs("{\"trozos\":[", f); bool pri = true; whisper_token fin = whisper_token_eot(w);
    for (int i = 0; i < whisper_full_n_segments(w); i++) { struct P { string t; double a, b; float p; int n; }; std::vector<P> pal;
        for (int j = 0; j < whisper_full_n_tokens(w, i); j++) { whisper_token_data d = whisper_full_get_token_data(w, i, j); if (d.id >= fin) continue; string t = whisper_full_get_token_text(w, i, j); double q = d.t_dtw >= 0 ? d.t_dtw / 100. : d.t0 / 100.;
            if (pal.empty() || empieza(t)) pal.push_back({t, q, d.t1 / 100., d.p, 1}); else { pal.back().t += t; pal.back().b = std::max(pal.back().b, d.t1 / 100.); pal.back().p += d.p; pal.back().n++; } }
        if (pal.empty()) continue; fprintf(f, "%s{\"a\":%.2f,\"b\":%.2f,\"nada\":%.3f,\"p\":[", pri ? "" : ",", whisper_full_get_segment_t0(w, i) / 100., whisper_full_get_segment_t1(w, i) / 100., whisper_full_get_segment_no_speech_prob(w, i)); pri = false;
        for (size_t j = 0; j < pal.size(); j++) { string t = pal[j].t; if (empieza(t)) t.erase(0, 1); fprintf(f, "%s[%s,%.2f,%.2f,%.2f]", j ? "," : "", comillas(t).c_str(), pal[j].a, pal[j].b, pal[j].p / pal[j].n); } fputs("]}", f); }
    fputs("]}\n", f); fclose(f); whisper_free(w); printf("avance=1\n"); return 0;
}
