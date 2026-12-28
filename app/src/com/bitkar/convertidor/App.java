package com.bitkar.convertidor;

import android.app.Application;
import android.content.Context;
import android.content.UriPermission;
import android.content.pm.PackageInfo;
import android.content.Intent;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.system.Os;
import android.system.OsConstants;
import java.util.concurrent.ConcurrentHashMap;
import java.io.File;
import java.io.FileOutputStream;
import java.io.PrintWriter;
import java.io.StringWriter;

/** Prepara las carpetas y guarda el detalle si la app se cierra por un error. */
public final class App extends Application {

    @Override public void onCreate() {
        super.onCreate();
        final Thread.UncaughtExceptionHandler previo = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler(new Thread.UncaughtExceptionHandler() {
            @Override public void uncaughtException(Thread t, Throwable e) {
                try {
                    StringWriter s = new StringWriter();
                    e.printStackTrace(new PrintWriter(s));
                    FileOutputStream f = new FileOutputStream(new File(getFilesDir(), "error.txt"));
                    f.write(s.toString().getBytes("UTF-8"));
                    f.close();
                } catch (Throwable x) { }
                if (previo != null) previo.uncaughtException(t, e);
            }
        });
        // Se conserva el permiso de leer los videos que usa algún proyecto; los demás se devuelven
        String usados = usadosPorProyectos();
        for (UriPermission u : getContentResolver().getPersistedUriPermissions())
            if (!usados.contains("\"" + u.getUri() + "\"")) try { getContentResolver().releasePersistableUriPermission(u.getUri(), Intent.FLAG_GRANT_READ_URI_PERMISSION); } catch (Exception x) { }
        for (String v : new String[]{"separador-6.onnx", "separador.mnn"}) new File(carpeta("modelo"), v).delete(); // los separadores de versiones anteriores
        // Restos de una sesión anterior
        File[] viejos = trabajo().listFiles();
        if (viejos != null) for (File f : viejos) f.delete();
        // La versión que se bajó se guarda hasta que esté puesta, para no tener que bajarla otra vez
        final File apk = versionNueva(this);
        if (apk.exists()) new Thread() { @Override public void run() {
            try {
                PackageInfo n = getPackageManager().getPackageArchiveInfo(apk.getPath(), 0);
                if (n == null || n.getLongVersionCode() <= getPackageManager().getPackageInfo(getPackageName(), 0).getLongVersionCode()) apk.delete();
            } catch (Exception x) { }
        } }.start();
    }

    static File versionNueva(Context c) {
        File t = new File(c.getNoBackupFilesDir(), "version");
        t.mkdirs();
        return new File(t, "Convertidor.apk");
    }

    File carpeta(String n) {
        File t = new File(getNoBackupFilesDir(), n);
        t.mkdirs();
        return t;
    }

    /** Archivos de paso: se vacía cada vez que arranca la app. */
    File trabajo() { return carpeta("trabajo"); }

    /** Canciones ya separadas: quedan guardadas para no repetir la espera. */
    File separaciones() { return carpeta("separaciones"); }

    /** Las ediciones guardadas: una carpeta por proyecto, con proyecto.json y los archivos que son solo de él. */
    File proyectos() { return carpeta("proyectos"); }

    private String usadosPorProyectos() {
        StringBuilder b = new StringBuilder();
        File[] l = proyectos().listFiles();
        if (l != null) for (File f : l) try { b.append(new String(java.nio.file.Files.readAllBytes(new File(f, "proyecto.json").toPath()), "UTF-8")).append('\n'); } catch (Exception x) { }
        return b.toString();
    }

    /** Un archivo de la app nombrado con su ruta completa. Fuera de sus carpetas no se toca nada. */
    File interno(String ruta) throws Exception {
        File f = new File(ruta).getCanonicalFile();
        if (!f.getPath().startsWith(getNoBackupFilesDir().getCanonicalPath() + "/")) throw new java.io.FileNotFoundException(ruta);
        return f;
    }

    /** Lo que el separador aprendió: un archivo para voces y otro para instrumentos. */
    File modelo(String nombre) {
        if (!nombre.matches("[a-z0-9-]{1,30}\\.(sep|bin)")) throw new IllegalArgumentException(nombre);
        return new File(carpeta("modelo"), nombre);
    }

    /** Un archivo del teléfono que se usa donde está, sin copiarlo. */
    static final class Original {
        final Uri uri; final long bytes; final String mime; private ParcelFileDescriptor guardia;
        Original(Uri uri, long bytes, String mime, ParcelFileDescriptor guardia) { this.uri = uri; this.bytes = bytes; this.mime = mime; this.guardia = guardia; }
    }

    private final ConcurrentHashMap<String, Original> originales = new ConcurrentHashMap<String, Original>();

    Original original(String id) { return originales.get(id); }

    /** Anota el archivo si se puede leer directo y saltar de un punto a otro; si no (la nube, por ejemplo), hay que copiarlo. */
    boolean anotarOriginal(String id, Uri u, String mime) {
        ParcelFileDescriptor p = null;
        try {
            p = getContentResolver().openFileDescriptor(u, "r");
            if (p == null || !OsConstants.S_ISREG(Os.fstat(p.getFileDescriptor()).st_mode)) throw new Exception("no es un archivo común");
            long b = Os.fstat(p.getFileDescriptor()).st_size;
            if (b <= 0) throw new Exception("vacío");
            Os.lseek(p.getFileDescriptor(), b - 1, OsConstants.SEEK_SET);
            if (Os.read(p.getFileDescriptor(), new byte[1], 0, 1) != 1) throw new Exception("no se puede saltar");
            Os.lseek(p.getFileDescriptor(), 0, OsConstants.SEEK_SET);
            originales.put(id, new Original(u, b, mime, p));
            return true;
        } catch (Throwable x) {
            if (p != null) try { p.close(); } catch (Exception y) { }
            return false;
        }
    }

    /** Cada lectura abre el archivo de nuevo, para que nadie le mueva el punto de lectura a otro. */
    ParcelFileDescriptor abrirOriginal(String id) throws Exception {
        Original o = originales.get(id);
        if (o == null) throw new java.io.FileNotFoundException("El archivo ya no está abierto");
        try {
            ParcelFileDescriptor p = getContentResolver().openFileDescriptor(o.uri, "r");
            if (p != null) return p;
        } catch (Exception x) { /* se perdió el permiso: queda el que se abrió al principio */ }
        ParcelFileDescriptor p = o.guardia.dup();
        Os.lseek(p.getFileDescriptor(), 0, OsConstants.SEEK_SET);
        return p;
    }

    void soltarOriginal(String id) {
        Original o = originales.remove(id);
        if (o != null) try { o.guardia.close(); } catch (Exception x) { }
    }

    String programa(String cual) { return getApplicationInfo().nativeLibraryDir + "/lib" + cual + ".so"; }

    static void borrarTodo(File f) {
        File[] l = f.listFiles();
        if (l != null) for (File x : l) borrarTodo(x);
        f.delete();
    }
}
