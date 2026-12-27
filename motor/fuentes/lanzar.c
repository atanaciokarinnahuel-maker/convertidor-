// Arranca los motores prestándoles archivos ya abiertos: así leen el video original sin copiarlo antes.
#include <jni.h>
#include <errno.h>
#include <fcntl.h>
#include <signal.h>
#include <stdlib.h>
#include <string.h>
#include <sys/wait.h>
#include <unistd.h>

static char **lista(JNIEnv *e, jobjectArray a) {
    int n = (*e)->GetArrayLength(e, a); char **r = calloc(n + 1, sizeof(char *));
    for (int i = 0; i < n; i++) {
        jbyteArray b = (jbyteArray) (*e)->GetObjectArrayElement(e, a, i); int l = (*e)->GetArrayLength(e, b);
        r[i] = calloc(l + 1, 1); (*e)->GetByteArrayRegion(e, b, 0, l, (jbyte *) r[i]); (*e)->DeleteLocalRef(e, b);
    }
    return r;
}
static void soltar(char **l) { for (char **p = l; *p; p++) free(*p); free(l); }

// Devuelve {proceso, salida, errores} o {-1, código, 0}. Los archivos prestados quedan como 10, 11, 12...
JNIEXPORT jintArray JNICALL Java_com_bitkar_convertidor_Motor_lanzar(JNIEnv *e, jclass c, jobjectArray args, jobjectArray env, jbyteArray carpeta, jintArray prestados) {
    char **a = lista(e, args), **v = lista(e, env);
    int ld = (*e)->GetArrayLength(e, carpeta), n = (*e)->GetArrayLength(e, prestados), s[2] = {-1, -1}, x[2] = {-1, -1};
    char *dir = calloc(ld + 1, 1); (*e)->GetByteArrayRegion(e, carpeta, 0, ld, (jbyte *) dir);
    jint *f = calloc(n + 1, sizeof(jint)); (*e)->GetIntArrayRegion(e, prestados, 0, n, f);
    jint r[3] = {-1, 0, 0}; pid_t p = -1;
    if (pipe2(s, O_CLOEXEC) == 0 && pipe2(x, O_CLOEXEC) == 0) p = fork();
    if (p == 0) { // desde acá solo se puede usar lo más básico del sistema
        sigset_t nada; sigemptyset(&nada); sigprocmask(SIG_SETMASK, &nada, NULL);
        for (int i = 1; i < 32; i++) if (i != SIGKILL && i != SIGSTOP) signal(i, SIG_DFL);
        int z = open("/dev/null", O_RDONLY); dup2(z, 0); dup2(s[1], 1); dup2(x[1], 2);
        for (int i = 0; i < n; i++) f[i] = fcntl(f[i], F_DUPFD, 400);
        for (int i = 0; i < n; i++) dup2(f[i], 10 + i);
        for (int i = 10 + n; i < 1024; i++) close(i);
        for (int i = 3; i < 10; i++) close(i);
        if (chdir(dir)) { }
        execve(a[0], a, v); _exit(127);
    }
    if (p > 0) { r[0] = p; r[1] = s[0]; r[2] = x[0]; close(s[1]); close(x[1]); }
    else { r[1] = errno; for (int i = 0; i < 2; i++) { if (s[i] >= 0) close(s[i]); if (x[i] >= 0) close(x[i]); } }
    soltar(a); soltar(v); free(dir); free(f);
    jintArray o = (*e)->NewIntArray(e, 3); (*e)->SetIntArrayRegion(e, o, 0, 3, r); return o;
}
JNIEXPORT jint JNICALL Java_com_bitkar_convertidor_Motor_esperar(JNIEnv *e, jclass c, jint p) {
    int q = 0; while (waitpid(p, &q, 0) < 0) if (errno != EINTR) return -1;
    return WIFEXITED(q) ? WEXITSTATUS(q) : 128 + WTERMSIG(q);
}
JNIEXPORT void JNICALL Java_com_bitkar_convertidor_Motor_matar(JNIEnv *e, jclass c, jint p) { if (p > 0) kill(p, SIGKILL); }
