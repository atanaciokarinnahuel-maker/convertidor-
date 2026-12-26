package com.bitkar.convertidor;

import java.io.BufferedReader;
import java.io.File;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;

/** Corre un programa nativo (ffmpeg o el separador) como proceso aparte. No depende de Android. */
public final class Motor {

    public interface Escucha {
        /** microsegundos de resultado listos; negativo: -(parte hecha en millonésimas) - 1 */
        void avance(long microsegundos, double velocidad);
    }

    private final String ejecutable;
    private final File carpeta;
    private final int maxLineas;
    private Process proceso;
    private volatile boolean cancelado;
    private final ArrayDeque<String> lineas = new ArrayDeque<String>();

    public Motor(String ejecutable, File carpeta, int maxLineas) {
        this.ejecutable = ejecutable;
        this.carpeta = carpeta;
        this.maxLineas = maxLineas;
    }

    public boolean fueCancelado() { return cancelado; }

    public synchronized void cancelar() {
        cancelado = true;
        if (proceso == null) return;
        proceso.destroyForcibly();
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
    public int ejecutar(List<String> args, final Escucha escucha) throws Exception {
        List<String> cmd = new ArrayList<String>();
        cmd.add("-hide_banner");
        cmd.add("-nostdin");
        cmd.add("-y");
        cmd.add("-nostats");
        if (escucha != null) {
            cmd.add("-stats_period"); cmd.add("0.4");
            cmd.add("-progress"); cmd.add("pipe:1");
        }
        cmd.addAll(args);
        return correr(cmd, escucha);
    }

    /** Igual que ejecutar, sin agregar opciones de ffmpeg. */
    public int correr(List<String> args, final Escucha escucha) throws Exception {
        synchronized (lineas) { lineas.clear(); }
        List<String> cmd = new ArrayList<String>();
        cmd.add(ejecutable);
        cmd.addAll(args);
        ProcessBuilder pb = new ProcessBuilder(cmd);
        pb.environment().put("LD_LIBRARY_PATH", new File(ejecutable).getParent());
        pb.directory(carpeta);
        pb.environment().put("HOME", carpeta.getAbsolutePath());
        pb.environment().put("TMPDIR", carpeta.getAbsolutePath());

        final Process p;
        synchronized (this) {
            if (cancelado) return 255;
            p = pb.start();
            proceso = p;
        }

        Thread salida = new Thread("motor-avance") {
            @Override public void run() {
                BufferedReader r = null;
                try {
                    r = new BufferedReader(new InputStreamReader(p.getInputStream(), "UTF-8"));
                    String l; long us = 0; double vel = 0;
                    while ((l = r.readLine()) != null) {
                        int i = l.indexOf('=');
                        if (i < 0) continue;
                        String k = l.substring(0, i).trim(), v = l.substring(i + 1).trim();
                        if (k.equals("out_time_us")) { try { us = Long.parseLong(v); } catch (NumberFormatException x) { } }
                        else if (k.equals("speed")) {
                            try { vel = Double.parseDouble(v.replace("x", "").trim()); } catch (NumberFormatException x) { }
                        } else if (k.equals("avance")) {
                            // El separador avisa la parte hecha, de 0 a 1
                            try { if (escucha != null) escucha.avance(-(long) (Double.parseDouble(v) * 1e6) - 1, 0); } catch (NumberFormatException x) { }
                        } else if (k.equals("progress") && escucha != null) escucha.avance(us, vel);
                    }
                } catch (Exception x) { /* el proceso se cerró */ }
                finally { cerrar(r); }
            }
        };
        Thread errores = new Thread("motor-registro") {
            @Override public void run() {
                BufferedReader r = null;
                try {
                    r = new BufferedReader(new InputStreamReader(p.getErrorStream(), "UTF-8"));
                    String l;
                    while ((l = r.readLine()) != null) anotar(l);
                } catch (Exception x) { /* el proceso se cerró */ }
                finally { cerrar(r); }
            }
        };
        salida.start();
        errores.start();
        int codigo = p.waitFor();
        salida.join(3000);
        errores.join(3000);
        synchronized (this) { proceso = null; }
        return cancelado ? 255 : codigo;
    }

    private static void cerrar(BufferedReader r) {
        if (r != null) try { r.close(); } catch (Exception x) { }
    }
}
