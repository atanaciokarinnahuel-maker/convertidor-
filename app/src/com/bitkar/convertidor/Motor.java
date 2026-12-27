package com.bitkar.convertidor;

import android.os.ParcelFileDescriptor;
import java.io.BufferedReader;
import java.io.File;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Corre un programa nativo (ffmpeg o el separador) como proceso aparte, prestándole los archivos originales ya abiertos. */
public final class Motor {

    static { System.loadLibrary("puente"); }

    // motor/fuentes/lanzar.c
    private static native int[] lanzar(byte[][] args, byte[][] entorno, byte[] carpeta, int[] prestados);
    private static native int esperar(int proceso);
    private static native void matar(int proceso);

    public interface Escucha {
        /** microsegundos de resultado listos; negativo: -(parte hecha en millonésimas) - 1 */
        void avance(long microsegundos, double velocidad);
    }

    /** Recibe tal cual lo que el programa manda por la salida. */
    public interface Lector { void leer(InputStream in) throws Exception; }

    private static final int PRIMERO = 10; // número con el que el programa recibe el primer archivo prestado

    private final App app;
    private final String programa;
    private final int maxLineas;
    private int proceso = -1;
    private volatile boolean cancelado;
    private final ArrayDeque<String> lineas = new ArrayDeque<String>();

    public Motor(App app, String programa, int maxLineas) {
        this.app = app;
        this.programa = programa;
        this.maxLineas = maxLineas;
    }

    public boolean fueCancelado() { return cancelado; }

    public synchronized void cancelar() {
        cancelado = true;
        if (proceso > 0) matar(proceso);
    }

    public String registro() {
        StringBuilder b = new StringBuilder();
        synchronized (lineas) { for (String l : lineas) b.append(l).append('\n'); }
        return b.toString();
    }

    private void anotar(String l) {
        synchronized (lineas) {
            if (lineas.size() >= maxLineas) lineas.pollFirst();
            lineas.addLast(l);
        }
    }

    /** Devuelve el código de salida: 0 si terminó bien. */
    public int ejecutar(List<String> args, Escucha escucha) throws Exception { return ejecutar(args, escucha, null); }

    public int ejecutar(List<String> args, Escucha escucha, Lector lector) throws Exception {
        List<String> cmd = new ArrayList<String>();
        if (programa.equals("ffmpeg")) {
            cmd.add("-hide_banner"); cmd.add("-nostdin"); cmd.add("-y"); cmd.add("-nostats");
            if (escucha != null) {
                cmd.add("-stats_period"); cmd.add("0.4");
                cmd.add("-progress"); cmd.add("pipe:1");
            }
        }
        // "arch:ID" es un archivo original del teléfono: se abre acá y el programa lo recibe por número
        List<ParcelFileDescriptor> abiertos = new ArrayList<ParcelFileDescriptor>();
        try {
            for (String a : args) {
                int l = cmd.size();
                if (a.startsWith("arch:") && l > 0 && cmd.get(l - 1).equals("-i")) {
                    abiertos.add(app.abrirOriginal(a.substring(5)));
                    cmd.set(l - 1, "-fd"); cmd.add("" + (PRIMERO + abiertos.size() - 1)); cmd.add("-i"); cmd.add("fd:");
                } else cmd.add(a);
            }
            return correr(cmd, abiertos, escucha, lector);
        } finally {
            for (ParcelFileDescriptor p : abiertos) try { p.close(); } catch (Exception x) { }
        }
    }

    private int correr(List<String> args, List<ParcelFileDescriptor> prestados, final Escucha escucha, final Lector lector) throws Exception {
        synchronized (lineas) { lineas.clear(); }
        File carpeta = app.trabajo();
        byte[][] a = new byte[args.size() + 1][];
        String ruta = app.programa(programa);
        a[0] = ruta.getBytes("UTF-8");
        for (int i = 0; i < args.size(); i++) a[i + 1] = args.get(i).getBytes("UTF-8");
        List<byte[]> e = new ArrayList<byte[]>();
        for (Map.Entry<String, String> x : System.getenv().entrySet())
            if (!x.getKey().equals("HOME") && !x.getKey().equals("TMPDIR") && !x.getKey().equals("LD_LIBRARY_PATH")) e.add((x.getKey() + "=" + x.getValue()).getBytes("UTF-8"));
        e.add(("LD_LIBRARY_PATH=" + new File(ruta).getParent()).getBytes("UTF-8"));
        e.add(("HOME=" + carpeta).getBytes("UTF-8"));
        e.add(("TMPDIR=" + carpeta).getBytes("UTF-8"));
        int[] f = new int[prestados.size()];
        for (int i = 0; i < f.length; i++) f[i] = prestados.get(i).getFd();

        final int[] p;
        synchronized (this) {
            if (cancelado) return 255;
            p = lanzar(a, e.toArray(new byte[0][]), carpeta.getAbsolutePath().getBytes("UTF-8"), f);
            if (p[0] < 0) throw new Exception("No se pudo arrancar " + programa + " (" + p[1] + ")");
            proceso = p[0];
        }
        final InputStream sale = new ParcelFileDescriptor.AutoCloseInputStream(ParcelFileDescriptor.adoptFd(p[1]));
        final InputStream mal = new ParcelFileDescriptor.AutoCloseInputStream(ParcelFileDescriptor.adoptFd(p[2]));

        Thread salida = new Thread("motor-avance") {
            @Override public void run() {
                try { if (lector != null) lector.leer(sale); else leerAvance(sale, escucha); }
                catch (Exception x) { /* el proceso se cerró */ }
                finally { try { sale.close(); } catch (Exception x) { } }
            }
        };
        Thread errores = new Thread("motor-registro") {
            @Override public void run() {
                try {
                    BufferedReader r = new BufferedReader(new InputStreamReader(mal, "UTF-8"));
                    String l;
                    while ((l = r.readLine()) != null) anotar(l);
                } catch (Exception x) { /* el proceso se cerró */ }
                finally { try { mal.close(); } catch (Exception x) { } }
            }
        };
        salida.start();
        errores.start();
        int codigo;
        // Primero se termina de leer: el número de proceso sigue reservado hasta que se lo espera
        errores.join();
        codigo = esperar(p[0]);
        synchronized (this) { proceso = -1; }
        salida.join(3000);
        return cancelado ? 255 : codigo;
    }

    private static void leerAvance(InputStream in, Escucha escucha) throws Exception {
        BufferedReader r = new BufferedReader(new InputStreamReader(in, "UTF-8"));
        String l; long us = 0; double vel = 0;
        while ((l = r.readLine()) != null) {
            int i = l.indexOf('=');
            if (i < 0 || escucha == null) continue;
            String k = l.substring(0, i).trim(), v = l.substring(i + 1).trim();
            if (k.equals("out_time_us")) { try { us = Long.parseLong(v); } catch (NumberFormatException x) { } }
            else if (k.equals("speed")) {
                try { vel = Double.parseDouble(v.replace("x", "").trim()); } catch (NumberFormatException x) { }
            } else if (k.equals("avance")) {
                // El separador avisa la parte hecha, de 0 a 1
                try { escucha.avance(-(long) (Double.parseDouble(v) * 1e6) - 1, 0); } catch (NumberFormatException x) { }
            } else if (k.equals("progress")) escucha.avance(us, vel);
        }
    }
}
