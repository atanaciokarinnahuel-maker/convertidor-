package com.bitkar.convertidor;

import android.app.Application;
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
        // Restos de una sesión anterior
        File[] viejos = trabajo().listFiles();
        if (viejos != null) for (File f : viejos) f.delete();
    }

    private File carpeta(String n) {
        File t = new File(getNoBackupFilesDir(), n);
        t.mkdirs();
        return t;
    }

    /** Archivos de paso: se vacía cada vez que arranca la app. */
    File trabajo() { return carpeta("trabajo"); }

    /** Canciones ya separadas: quedan guardadas para no repetir la espera. */
    File separaciones() { return carpeta("separaciones"); }

    File modelo() { return new File(carpeta("modelo"), "separador-6.onnx"); }

    String programa(String cual) { return getApplicationInfo().nativeLibraryDir + "/lib" + cual + ".so"; }

    static void borrarTodo(File f) {
        File[] l = f.listFiles();
        if (l != null) for (File x : l) borrarTodo(x);
        f.delete();
    }
}
