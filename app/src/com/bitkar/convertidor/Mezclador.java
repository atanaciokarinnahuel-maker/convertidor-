package com.bitkar.convertidor;

import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;
import android.media.PlaybackParams;
import java.io.File;
import java.io.RandomAccessFile;
import org.json.JSONArray;
import org.json.JSONObject;

/** Toca las pistas separadas todas juntas, perfectamente a la par, con volumen propio para cada una. */
final class Mezclador extends Thread {

    private static final int SR = 44100, BLOQUE = 1024, CAB = 44;

    private final RandomAccessFile[] archivos;
    private final float[] meta, ahora;
    private final long cuadros;
    private final AudioTrack salida;
    private boolean tocando, cerrado;
    private long saltar = 0, base = 0;
    private final int chico;

    Mezclador(File carpeta, String[] pistas) throws Exception {
        super("mezclador");
        archivos = new RandomAccessFile[pistas.length];
        meta = new float[pistas.length]; ahora = new float[pistas.length];
        long n = Long.MAX_VALUE;
        for (int i = 0; i < pistas.length; i++) {
            if (!pistas[i].matches("[a-z]{1,20}")) throw new Exception("Pista desconocida");
            archivos[i] = new RandomAccessFile(new File(carpeta, pistas[i] + ".wav"), "r");
            n = Math.min(n, (archivos[i].length() - CAB) / 4);
            meta[i] = ahora[i] = 1;
        }
        cuadros = n;
        AudioFormat f = new AudioFormat.Builder().setSampleRate(SR).setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setChannelMask(AudioFormat.CHANNEL_OUT_STEREO).build();
        int min = AudioTrack.getMinBufferSize(SR, AudioFormat.CHANNEL_OUT_STEREO, AudioFormat.ENCODING_PCM_16BIT);
        salida = new AudioTrack.Builder().setAudioFormat(f).setBufferSizeInBytes(Math.max(min * 5, BLOQUE * 4 * 6))
                .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build()).build();
        chico = Math.max(min / 4, BLOQUE * 6);
        salida.setBufferSizeInFrames(chico);
        start();
    }

    long milisegundos() { return cuadros * 1000 / SR; }

    synchronized void nivel(int i, float g) { if (i >= 0 && i < meta.length) meta[i] = Math.max(0, Math.min(3, g)); }
    synchronized void tocar() { if (!tocando) { tocando = true; if (saltar < 0) saltar = posicion(); if (saltar >= cuadros - BLOQUE) saltar = 0; notifyAll(); } }
    synchronized void pausar() { if (tocando) { long p = posicion(); tocando = false; saltar = p; salida.pause(); salida.flush(); } }
    /** Más lento o más rápido sin que cambie el tono. Más rápido necesita más sonido preparado de antemano. */
    synchronized void velocidad(float v) {
        v = Math.max(.25f, Math.min(2.5f, v));
        salida.setBufferSizeInFrames(v > 1 ? salida.getBufferCapacityInFrames() : chico);
        try { salida.setPlaybackParams(new PlaybackParams().setSpeed(v).setPitch(1f)); }
        catch (Exception x) { try { Puente.avisar("problema", new JSONObject().put("donde", "velocidad").put("detalle", "" + x)); } catch (Exception y) { } }
    }
    synchronized void ir(long ms) { saltar = Math.max(0, Math.min(cuadros, ms * SR / 1000)); if (tocando) { salida.pause(); salida.flush(); } }
    synchronized void cerrar() { cerrado = true; try { salida.pause(); } catch (Exception x) { } notifyAll(); }

    private long posicion() { return Math.min(cuadros, saltar >= 0 ? saltar : base + (salida.getPlaybackHeadPosition() & 0xFFFFFFFFL)); }

    @Override public void run() {
        byte[] b = new byte[BLOQUE * 4];
        float[] mez = new float[BLOQUE * 2], pico = new float[archivos.length];
        short[] pcm = new short[BLOQUE * 2];
        long lugar = 0, aviso = 0;
        int espera = 0;
        try {
            while (true) {
                float[] m = new float[meta.length];
                synchronized (this) {
                    while (!tocando && !cerrado) wait();
                    if (cerrado) break;
                    if (saltar >= 0) {
                        lugar = base = saltar;
                        saltar = -1;
                        salida.pause(); salida.flush(); salida.play();
                    }
                    System.arraycopy(meta, 0, m, 0, m.length);
                }
                int n = (int) Math.min(BLOQUE, cuadros - lugar);
                if (n <= 0) {
                    // Espera a que termine de sonar lo que ya está en camino
                    boolean fin;
                    synchronized (this) { fin = saltar < 0 && (posicion() >= lugar - BLOQUE || ++espera > 60); }
                    if (fin) { synchronized (this) { tocando = false; saltar = 0; salida.pause(); salida.flush(); } avisar(cuadros, pico, true); }
                    else sleep(20);
                    continue;
                }
                espera = 0;
                java.util.Arrays.fill(mez, 0);
                for (int i = 0; i < archivos.length; i++) {
                    float g = ahora[i], paso = (m[i] - g) / n, alto = 0;
                    ahora[i] = m[i];
                    if (g == 0 && m[i] == 0) { pico[i] *= .8f; continue; }
                    archivos[i].seek(CAB + lugar * 4);
                    archivos[i].readFully(b, 0, n * 4);
                    for (int k = 0; k < n; k++, g += paso) {
                        float l = (short) ((b[4 * k] & 255) | b[4 * k + 1] << 8) * g, r = (short) ((b[4 * k + 2] & 255) | b[4 * k + 3] << 8) * g;
                        mez[2 * k] += l; mez[2 * k + 1] += r;
                        alto = Math.max(alto, Math.max(Math.abs(l), Math.abs(r)));
                    }
                    pico[i] = Math.max(pico[i] * .82f, alto / 32768f);
                }
                for (int k = 0; k < n * 2; k++) {
                    float x = mez[k] / 32768f;
                    // Si la suma se pasa, se dobla suave en vez de romperse
                    if (x > .9f) x = .9f + .1f * (float) Math.tanh((x - .9f) * 5); else if (x < -.9f) x = -.9f + .1f * (float) Math.tanh((x + .9f) * 5);
                    pcm[k] = (short) (x * 32767);
                }
                salida.write(pcm, 0, n * 2);
                lugar += n;
                long t = System.currentTimeMillis();
                if (t - aviso > 60) { aviso = t; long p; synchronized (this) { p = posicion(); } avisar(p, pico, false); }
            }
        } catch (Throwable x) {
            try { Puente.avisar("problema", new JSONObject().put("donde", "mezcla").put("detalle", "" + x)); } catch (Exception y) { }
        } finally {
            try { salida.release(); } catch (Exception x) { }
            for (RandomAccessFile f : archivos) try { f.close(); } catch (Exception x) { }
        }
    }

    private static void avisar(long cuadro, float[] pico, boolean fin) throws Exception {
        JSONArray n = new JSONArray();
        for (float p : pico) n.put(Math.round(Math.min(1, p) * 100) / 100.0);
        Puente.avisar("mezcla", new JSONObject().put("ms", cuadro * 1000 / SR).put("niveles", n).put("fin", fin));
    }
}
