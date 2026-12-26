package com.bitkar.convertidor;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.net.Uri;
import android.provider.MediaStore;
import android.webkit.MimeTypeMap;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** Convierte los archivos uno por uno y guarda cada resultado en la memoria del teléfono. */
public final class Cola extends Thread {

    static volatile Cola actual;

    private final App app;
    private final JSONArray trabajos;
    private final JSONArray resultados = new JSONArray();
    private Servicio servicio;
    private volatile Motor motor;
    private volatile boolean cancelada, terminada;
    private volatile int indice;
    private volatile double avance;
    private long ultimoAviso;

    Cola(App app, JSONArray trabajos) {
        super("cola");
        this.app = app;
        this.trabajos = trabajos;
    }

    boolean termino() { return terminada; }

    synchronized void enlazar(Servicio s) {
        servicio = s;
        if (terminada) s.detener();
    }

    void cancelar() {
        cancelada = true;
        Motor m = motor;
        if (m != null) m.cancelar();
    }

    /** Para que la pantalla se ponga al día si se volvió a abrir. */
    JSONObject estado() throws Exception {
        synchronized (resultados) {
            return new JSONObject().put("activa", !terminada).put("indice", indice)
                    .put("avance", avance).put("total", trabajos.length())
                    .put("resultados", new JSONArray(resultados.toString()));
        }
    }

    @Override public void run() {
        int bien = 0;
        for (int i = 0; i < trabajos.length() && !cancelada; i++) {
            indice = i;
            avance = 0;
            JSONObject t = trabajos.optJSONObject(i);
            JSONObject r = new JSONObject();
            try {
                r.put("id", t.optString("id"));
                Puente.avisar("empieza", new JSONObject().put("id", t.optString("id")).put("indice", i));
                convertir(t, r);
                if (r.optBoolean("ok")) bien++;
            } catch (Throwable x) {
                try { r.put("ok", false).put("error", "" + x); } catch (Exception y) { }
            }
            if (cancelada && !r.optBoolean("ok")) try { r.put("cancelado", true); } catch (Exception y) { }
            synchronized (resultados) { resultados.put(r); }
            Puente.avisar("resultado", r);
        }
        boolean fueCancelada = cancelada;
        synchronized (this) {
            terminada = true;
            if (servicio != null) servicio.detener();
        }
        try { Puente.avisar("fin", new JSONObject().put("bien", bien).put("cancelada", fueCancelada)); } catch (Exception x) { }
        if (!Principal.visible && !fueCancelada) {
            int total = trabajos.length();
            String texto = bien == total ? (bien == 1 ? "Tu archivo está listo" : "Tus " + bien + " archivos están listos")
                    : bien + " de " + total + " salieron bien";
            Servicio.mostrar(app, Servicio.TERMINADO, Servicio.aviso(app, "Listo", texto, 100, false));
        }
    }

    /** Un paso puede ser una lista (argumentos de ffmpeg) o un objeto {prog, args, peso}. */
    private void convertir(final JSONObject t, JSONObject r) throws Exception {
        final String clase = t.getString("clase");
        final boolean interno = clase.equals("interno");
        File salida = new File(t.getString("salida"));
        final double duracion = Math.max(1, t.optDouble("durUs", 1));
        JSONArray intentos = t.getJSONArray("intentos");
        String registro = "";
        for (int a = 0; a < intentos.length() && !cancelada; a++) {
            JSONArray pasos = intentos.getJSONArray(a);
            double total = 0, hecho = 0;
            for (int p = 0; p < pasos.length(); p++) total += peso(pasos.get(p));
            boolean ok = true;
            for (int p = 0; p < pasos.length() && ok; p++) {
                Object o = pasos.get(p);
                String prog = o instanceof JSONObject ? ((JSONObject) o).getString("prog") : "ffmpeg";
                JSONArray j = o instanceof JSONObject ? ((JSONObject) o).getJSONArray("args") : (JSONArray) o;
                List<String> args = new ArrayList<String>();
                for (int k = 0; k < j.length(); k++) args.add(j.getString(k));
                final double antes = hecho / total, parte = peso(o) / total;
                Motor m = new Motor(app.programa(prog), app.trabajo(), 60);
                motor = m;
                if (cancelada) m.cancelar();
                Motor.Escucha e = new Motor.Escucha() {
                    @Override public void avance(long us, double vel) {
                        double x = us < 0 ? -(us + 1) / 1e6 : us / duracion;
                        progreso(t, antes + parte * Math.min(1, Math.max(0, x)), vel);
                    }
                };
                int codigo = prog.equals("ffmpeg") ? m.ejecutar(args, e) : m.correr(args, e);
                motor = null;
                registro = "Código " + codigo + "\n" + m.registro();
                ok = codigo == 0;
                hecho += peso(o);
            }
            if (ok && !cancelada && interno) { r.put("ok", true); return; }
            if (ok && !cancelada && salida.length() > 0) {
                long peso = salida.length();
                JSONObject g = guardar(app, salida, t.getString("nombre"), t.getString("ext"), clase);
                salida.delete();
                r.put("ok", true).put("bytes", peso).put("uri", g.getString("uri"))
                        .put("nombre", g.getString("nombre")).put("donde", g.getString("donde")).put("mime", g.getString("mime"));
                return;
            }
            if (!interno) salida.delete();
        }
        r.put("ok", false).put("error", registro);
    }

    private static double peso(Object paso) {
        return paso instanceof JSONObject ? ((JSONObject) paso).optDouble("peso", 1) : 1;
    }

    private void progreso(JSONObject t, double parte, double vel) {
        avance = parte;
        try {
            Puente.avisar("avance", new JSONObject().put("id", t.optString("id")).put("parte", parte).put("vel", vel));
        } catch (Exception x) { }
        long ahora = System.currentTimeMillis();
        if (ahora - ultimoAviso > 1000) {
            ultimoAviso = ahora;
            int total = trabajos.length();
            int pct = (int) Math.round((indice + parte) * 100 / total);
            Servicio s = servicio;
            if (s != null && !terminada) Servicio.mostrar(app, Servicio.EN_CURSO,
                    Servicio.aviso(app, trabajos.optJSONObject(0).optString("verbo", "Convirtiendo") + " " + pct + " %",
                            total > 1 ? "Archivo " + (indice + 1) + " de " + total : t.optString("nombre"), pct, true));
        }
    }

    /** Música va a Música/Convertidor, los videos a Películas/Convertidor y los GIF a Imágenes/Convertidor. */
    static JSONObject guardar(Context c, File f, String nombre, String ext, String clase) throws Exception {
        String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
        Uri tipo; String carpeta, donde;
        if (clase.equals("audio")) { tipo = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI; carpeta = "Music/Convertidor"; donde = "Music"; }
        else if (clase.equals("imagen")) { tipo = MediaStore.Images.Media.EXTERNAL_CONTENT_URI; carpeta = "Pictures/Convertidor"; donde = "Pictures"; }
        else { tipo = MediaStore.Video.Media.EXTERNAL_CONTENT_URI; carpeta = "Movies/Convertidor"; donde = "Movies"; }
        Uri uri = null;
        if (mime != null) {
            try { uri = escribir(c, f, tipo, carpeta, nombre + "." + ext, mime); }
            catch (IllegalArgumentException x) { uri = null; }
            catch (IllegalStateException x) { uri = null; }
        }
        if (uri == null) {
            donde = "Download";
            uri = escribir(c, f, Uri.parse("content://media/external/downloads"), "Download/Convertidor",
                    nombre + "." + ext, mime == null ? "application/octet-stream" : mime);
        }
        String real = nombre + "." + ext;
        Cursor q = c.getContentResolver().query(uri, new String[]{MediaStore.MediaColumns.DISPLAY_NAME}, null, null, null);
        if (q != null) try { if (q.moveToFirst() && q.getString(0) != null) real = q.getString(0); } finally { q.close(); }
        return new JSONObject().put("uri", uri.toString()).put("nombre", real).put("donde", donde)
                .put("mime", mime == null ? "*/*" : mime);
    }

    private static Uri escribir(Context c, File f, Uri tipo, String carpeta, String nombre, String mime) throws Exception {
        ContentResolver cr = c.getContentResolver();
        ContentValues v = new ContentValues();
        v.put("_display_name", nombre);
        v.put("mime_type", mime);
        v.put("relative_path", carpeta);
        v.put("is_pending", 1);
        Uri uri = cr.insert(tipo, v);
        if (uri == null) throw new IllegalStateException("El teléfono no dejó crear el archivo");
        try {
            InputStream in = new FileInputStream(f);
            try {
                OutputStream out = cr.openOutputStream(uri, "w");
                try { copiar(in, out, null); } finally { out.close(); }
            } finally { in.close(); }
            ContentValues listo = new ContentValues();
            listo.put("is_pending", 0);
            cr.update(uri, listo, null, null);
            return uri;
        } catch (Exception x) {
            try { cr.delete(uri, null, null); } catch (Exception y) { }
            throw x;
        }
    }

    interface Copiado { void van(long bytes); }

    static long copiar(InputStream in, OutputStream out, Copiado aviso) throws Exception {
        byte[] b = new byte[1 << 18];
        long total = 0, marca = 0;
        int n;
        while ((n = in.read(b)) > 0) {
            out.write(b, 0, n);
            total += n;
            if (aviso != null && total - marca > (8 << 20)) { marca = total; aviso.van(total); }
        }
        return total;
    }
}
