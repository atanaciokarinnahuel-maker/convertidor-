package com.bitkar.convertidor;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.app.ActivityManager;
import android.graphics.ImageDecoder;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.util.Base64;
import android.view.HapticFeedbackConstants;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

/** Lo que la pantalla (assets/index.html) le puede pedir al teléfono. */
public final class Puente {

    private static volatile Principal pantalla;
    private static boolean lista;
    private static final ArrayList<String> pendientes = new ArrayList<String>();
    private static int contador = 0;

    private final App app;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService entrada = Executors.newSingleThreadExecutor();
    private final ExecutorService auxiliar = Executors.newFixedThreadPool(2);
    private final HashMap<String, Motor> consultas = new HashMap<String, Motor>();
    private final HashMap<String, Red> descargas = new HashMap<String, Red>();
    private Mezclador mezcla;

    Puente(App app) { this.app = app; }

    static void pantalla(Principal p) {
        synchronized (pendientes) { pantalla = p; lista = false; }
    }

    static void soltar(Principal p) {
        synchronized (pendientes) { if (pantalla == p) { pantalla = null; lista = false; } }
    }

    /** Manda un aviso a la pantalla; si todavía no cargó, lo guarda. */
    static void avisar(String tipo, JSONObject datos) {
        String js = "nativo(" + JSONObject.quote(tipo) + "," + datos + ")";
        synchronized (pendientes) {
            if (!lista || pantalla == null) {
                // Lo de la cola no se guarda: la pantalla lo recupera completo con estado()
                if (!tipo.equals("avance") && !tipo.equals("empieza") && !tipo.equals("resultado") && !tipo.equals("fin")) pendientes.add(js);
                return;
            }
            pantalla.correr(js);
        }
    }

    private static void error(String donde, Throwable x) {
        try { avisar("problema", new JSONObject().put("donde", donde).put("detalle", "" + x)); } catch (Exception y) { }
    }

    @JavascriptInterface public String inicio() {
        JSONObject o = new JSONObject();
        try {
            o.put("trabajo", app.trabajo().getAbsolutePath());
            o.put("separaciones", app.separaciones().getAbsolutePath());
            ActivityManager.MemoryInfo m = new ActivityManager.MemoryInfo();
            ((ActivityManager) app.getSystemService(Context.ACTIVITY_SERVICE)).getMemoryInfo(m);
            o.put("memoria", m.totalMem);
            o.put("nucleos", Runtime.getRuntime().availableProcessors());
            o.put("telefono", Build.MANUFACTURER + " " + Build.MODEL + ", Android " + Build.VERSION.RELEASE);
            o.put("version", app.getPackageManager().getPackageInfo(app.getPackageName(), 0).versionName);
            File f = new File(app.getFilesDir(), "error.txt");
            if (f.exists()) { o.put("error", new String(leer(f), "UTF-8")); f.delete(); }
            Cola c = Cola.actual;
            if (c != null) o.put("cola", c.estado());
        } catch (Throwable x) { }
        return o.toString();
    }

    @JavascriptInterface public String estado() {
        Cola c = Cola.actual;
        try { return c == null ? "" : c.estado().toString(); } catch (Exception x) { return ""; }
    }

    @JavascriptInterface public void listo() {
        synchronized (pendientes) {
            lista = true;
            if (pantalla != null) for (String js : pendientes) pantalla.correr(js);
            pendientes.clear();
        }
    }

    /** que: medios, uno, audio o imagen. "para" vuelve en los avisos, para saber quién lo pidió. */
    @JavascriptInterface public void elegir(final String que, final String para) {
        final Principal p = pantalla;
        if (p != null) ui.post(new Runnable() { @Override public void run() { p.elegir(que, para); } });
    }

    @JavascriptInterface public String libre() { return "" + app.trabajo().getUsableSpace(); }

    /** Comandos cortos del motor: leer datos del archivo, miniaturas, forma de onda. */
    @JavascriptInterface public void consultar(final String ficha, final String argsJson) {
        auxiliar.execute(new Runnable() { @Override public void run() {
            JSONObject r = new JSONObject();
            try {
                r.put("ficha", ficha);
                JSONArray j = new JSONArray(argsJson);
                List<String> args = new ArrayList<String>();
                for (int i = 0; i < j.length(); i++) args.add(j.getString(i));
                Motor m = new Motor(app.programa("ffmpeg"), app.trabajo(), 400);
                synchronized (consultas) { consultas.put(ficha, m); }
                int c = m.ejecutar(args, null);
                synchronized (consultas) { consultas.remove(ficha); }
                r.put("codigo", c).put("registro", m.registro());
            } catch (Throwable x) {
                try { r.put("codigo", -1).put("registro", "" + x); } catch (Exception y) { }
            }
            avisar("consulta", r);
        } });
    }

    @JavascriptInterface public String leerB64(String nombre) {
        try {
            File f = propio(nombre);
            if (!f.exists() || f.length() > (12 << 20)) return "";
            return Base64.encodeToString(leer(f), Base64.NO_WRAP);
        } catch (Throwable x) { return ""; }
    }

    @JavascriptInterface public String escribirB64(String nombre, String datos) {
        try {
            File f = propio(nombre);
            FileOutputStream o = new FileOutputStream(f);
            try { o.write(Base64.decode(datos, Base64.DEFAULT)); } finally { o.close(); }
            return f.getAbsolutePath();
        } catch (Throwable x) { error("escribir", x); return ""; }
    }

    @JavascriptInterface public void borrar(String nombre) {
        try { propio(nombre).delete(); } catch (Throwable x) { }
    }

    /** Solo se tocan archivos de la carpeta de trabajo de la app. */
    private File propio(String nombre) {
        return new File(app.trabajo(), new File(nombre).getName());
    }

    @JavascriptInterface public boolean convertir(final String trabajosJson) {
        try {
            Cola c = Cola.actual;
            if (c != null && !c.termino()) return false;
            c = new Cola(app, new JSONArray(trabajosJson));
            Cola.actual = c;
            final Principal p = pantalla;
            ui.post(new Runnable() { @Override public void run() {
                if (p != null) p.pedirAvisos();
                try { app.startService(new Intent(app, Servicio.class)); }
                catch (Throwable x) { /* si no arranca el servicio, igual convierte con la app abierta */ }
            } });
            c.start();
            return true;
        } catch (Throwable x) { error("convertir", x); return false; }
    }

    @JavascriptInterface public void cancelar() {
        Cola c = Cola.actual;
        if (c != null) c.cancelar();
    }

    @JavascriptInterface public void compartir(String urisJson, String mime) {
        try {
            JSONArray j = new JSONArray(urisJson);
            ArrayList<Uri> uris = new ArrayList<Uri>();
            for (int i = 0; i < j.length(); i++) uris.add(Uri.parse(j.getString(i)));
            if (uris.isEmpty()) return;
            Intent s = new Intent(uris.size() == 1 ? Intent.ACTION_SEND : Intent.ACTION_SEND_MULTIPLE);
            s.setType(mime);
            if (uris.size() == 1) s.putExtra(Intent.EXTRA_STREAM, uris.get(0));
            else s.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
            ClipData cd = ClipData.newRawUri("", uris.get(0));
            for (int i = 1; i < uris.size(); i++) cd.addItem(new ClipData.Item(uris.get(i)));
            s.setClipData(cd);
            s.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            abrirIntent(Intent.createChooser(s, "Compartir"));
        } catch (Throwable x) { error("compartir", x); }
    }

    @JavascriptInterface public void abrir(String uri, String mime) {
        try {
            Intent v = new Intent(Intent.ACTION_VIEW).setDataAndType(Uri.parse(uri), mime)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            abrirIntent(Intent.createChooser(v, "Abrir con"));
        } catch (Throwable x) { error("abrir", x); }
    }

    private void abrirIntent(final Intent i) {
        final Principal p = pantalla;
        if (p == null) return;
        ui.post(new Runnable() { @Override public void run() {
            try { p.startActivity(i); } catch (Throwable x) { error("abrir", x); }
        } });
    }

    @JavascriptInterface public void copiarTexto(final String t) {
        ui.post(new Runnable() { @Override public void run() {
            ((ClipboardManager) app.getSystemService(Context.CLIPBOARD_SERVICE))
                    .setPrimaryClip(ClipData.newPlainText("Convertidor", t));
        } });
    }

    @JavascriptInterface public void dejarConsulta(String ficha) {
        Motor m;
        synchronized (consultas) { m = consultas.get(ficha); }
        if (m != null) m.cancelar();
    }

    @JavascriptInterface public void toque() {
        final Principal p = pantalla;
        if (p != null) ui.post(new Runnable() { @Override public void run() {
            p.getWindow().getDecorView().performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
        } });
    }

    // ---- Separaciones guardadas y mezcladora ----

    private File separacion(String id) { return new File(app.separaciones(), new File(id).getName()); }

    @JavascriptInterface public String separaciones() {
        JSONArray l = new JSONArray();
        File[] d = app.separaciones().listFiles();
        if (d != null) for (File f : d) try {
            JSONObject o = new JSONObject(new String(leer(new File(f, "datos.json")), "UTF-8"));
            long b = 0;
            File[] x = f.listFiles();
            if (x != null) for (File y : x) b += y.length();
            l.put(o.put("id", f.getName()).put("bytes", b));
        } catch (Exception e) { if (!enCurso(f)) App.borrarTodo(f); }
        return l.toString();
    }

    private static boolean enCurso(File f) { Cola c = Cola.actual; return c != null && !c.termino(); }

    @JavascriptInterface public String nuevaSeparacion(String id) {
        File f = separacion(id);
        f.mkdirs();
        return f.getAbsolutePath();
    }

    /** Recién cuando están los datos la separación cuenta como terminada. */
    @JavascriptInterface public void anotarSeparacion(String id, String datos) {
        try {
            FileOutputStream o = new FileOutputStream(new File(separacion(id), "datos.json"));
            try { o.write(datos.getBytes("UTF-8")); } finally { o.close(); }
        } catch (Throwable x) { error("separacion", x); }
    }

    @JavascriptInterface public void borrarSeparacion(String id) {
        if (id.isEmpty()) return;
        App.borrarTodo(separacion(id));
    }

    /** Pasa un archivo de la carpeta de paso a la separación (el video original, para verlo en la mezcladora). */
    @JavascriptInterface public String moverASeparacion(String nombre, String id, String nuevo) {
        File d = new File(separacion(id), new File(nuevo).getName());
        return propio(nombre).renameTo(d) ? d.getAbsolutePath() : "";
    }

    @JavascriptInterface public String mezAbrir(String id) {
        mezCerrar();
        try { mezcla = new Mezclador(separacion(id)); return "" + mezcla.milisegundos(); }
        catch (Throwable x) { error("mezcla", x); return ""; }
    }
    @JavascriptInterface public void mezTocar() { Mezclador m = mezcla; if (m != null) { foco(); m.tocar(); } }
    @JavascriptInterface public void mezPausa() { Mezclador m = mezcla; if (m != null) m.pausar(); }
    @JavascriptInterface public void mezIr(int ms) { Mezclador m = mezcla; if (m != null) m.ir(ms); }
    @JavascriptInterface public void mezNivel(int i, float g) { Mezclador m = mezcla; if (m != null) m.nivel(i, g); }
    @JavascriptInterface public void mezCerrar() { Mezclador m = mezcla; mezcla = null; if (m != null) m.cerrar(); }

    /** Pausa la música de otras apps mientras suena la vista previa. */
    @JavascriptInterface public void foco() {
        try { ((AudioManager) app.getSystemService(Context.AUDIO_SERVICE)).requestAudioFocus(null, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT); }
        catch (Throwable x) { }
    }

    // ---- Modelo y versiones nuevas ----

    @JavascriptInterface public String modelo(String bytes) {
        File f = app.modelo();
        return f.exists() && ("" + f.length()).equals(bytes) ? f.getAbsolutePath() : "";
    }

    @JavascriptInterface public void bajar(String ficha, String direccion, String sha, String que) {
        Red r = new Red(ficha, direccion, sha, que.equals("modelo") ? app.modelo() : propio("version_nueva.apk"));
        synchronized (descargas) { descargas.put(ficha, r); }
        r.start();
    }

    @JavascriptInterface public void dejarDescarga(String ficha) {
        Red r;
        synchronized (descargas) { r = descargas.remove(ficha); }
        if (r != null) r.cancelar();
    }

    /** Devuelve falso si antes hay que darle permiso a la app para instalar. */
    @JavascriptInterface public boolean instalar() {
        if (!app.getPackageManager().canRequestPackageInstalls()) {
            abrirIntent(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + app.getPackageName())));
            return false;
        }
        auxiliar.execute(new Runnable() { @Override public void run() {
            try { Instalacion.instalar(app, propio("version_nueva.apk")); } catch (Throwable x) { error("instalar", x); }
        } });
        return true;
    }

    // ---- Traer archivos ----

    void traer(final List<Uri> uris, final String para) {
        try { avisar("trayendo", new JSONObject().put("cuantos", uris.size()).put("para", para)); } catch (Exception x) { }
        for (final Uri u : uris) {
            final String id;
            synchronized (Puente.class) { id = "a" + System.currentTimeMillis() % 100000000L + "x" + (++contador); }
            entrada.execute(new Runnable() { @Override public void run() { traerUno(u, id, para); } });
        }
    }

    private void traerUno(Uri u, final String id, String para) {
        String nombre = "archivo";
        File dest = null;
        try {
            ContentResolver cr = app.getContentResolver();
            long peso = -1;
            Cursor q = cr.query(u, null, null, null, null);
            if (q != null) try {
                if (q.moveToFirst()) {
                    int n = q.getColumnIndex(OpenableColumns.DISPLAY_NAME), s = q.getColumnIndex(OpenableColumns.SIZE);
                    if (n >= 0 && q.getString(n) != null) nombre = q.getString(n);
                    if (s >= 0 && !q.isNull(s)) peso = q.getLong(s);
                }
            } finally { q.close(); }
            else if (u.getLastPathSegment() != null) nombre = u.getLastPathSegment();

            int punto = nombre.lastIndexOf('.');
            String ext = punto > 0 ? nombre.substring(punto + 1).toLowerCase() : "";
            if (!ext.matches("[a-z0-9]{1,5}")) {
                String e = MimeTypeMap.getSingleton().getExtensionFromMimeType("" + cr.getType(u));
                ext = e == null ? "dat" : e;
            }
            avisar("trae", new JSONObject().put("para", para).put("id", id).put("nombre", nombre).put("bytes", peso));
            if (peso > 0 && app.trabajo().getUsableSpace() < peso * 2 + (200L << 20)) {
                avisar("noTrajo", new JSONObject().put("para", para).put("id", id).put("nombre", nombre)
                        .put("error", "No hay lugar suficiente en el teléfono."));
                return;
            }
            dest = new File(app.trabajo(), id + "." + ext);
            final double total = peso;
            InputStream in = cr.openInputStream(u);
            if (in == null) throw new Exception("No se pudo abrir");
            long copiados;
            try {
                OutputStream out = new FileOutputStream(dest);
                try {
                    copiados = Cola.copiar(in, out, new Cola.Copiado() {
                        @Override public void van(long b) {
                            if (total > 0) try {
                                avisar("copiando", new JSONObject().put("id", id).put("parte", Math.min(1, b / total)));
                            } catch (Exception x) { }
                        }
                    });
                } finally { out.close(); }
            } finally { in.close(); }
            avisar("trajo", new JSONObject().put("para", para).put("id", id).put("nombre", nombre).put("archivo", dest.getName())
                    .put("ruta", dest.getAbsolutePath()).put("bytes", copiados));
        } catch (Throwable x) {
            if (dest != null) dest.delete();
            try {
                avisar("noTrajo", new JSONObject().put("para", para).put("id", id).put("nombre", nombre)
                        .put("error", "No se pudo leer el archivo.").put("detalle", "" + x));
            } catch (Exception y) { }
        }
    }

    /** La imagen de fondo se lee con Android para aceptar también fotos HEIC y respetar cómo está girada. */
    void traerImagen(final Uri u, final String para) {
        entrada.execute(new Runnable() { @Override public void run() {
            try {
                Bitmap b = ImageDecoder.decodeBitmap(ImageDecoder.createSource(app.getContentResolver(), u),
                        new ImageDecoder.OnHeaderDecodedListener() {
                            @Override public void onHeaderDecoded(ImageDecoder d, ImageDecoder.ImageInfo i, ImageDecoder.Source s) {
                                d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                                int w = i.getSize().getWidth(), h = i.getSize().getHeight();
                                double k = 2160.0 / Math.max(w, h);
                                if (k < 1) d.setTargetSize(Math.max(1, (int) (w * k)), Math.max(1, (int) (h * k)));
                            }
                        });
                // Los logos con transparencia quedan en PNG; las fotos, en JPG
                boolean calado = b.hasAlpha();
                String nombre = "imagen" + System.currentTimeMillis() + (calado ? ".png" : ".jpg");
                FileOutputStream f = new FileOutputStream(propio(nombre));
                try { b.compress(calado ? Bitmap.CompressFormat.PNG : Bitmap.CompressFormat.JPEG, 92, f); } finally { f.close(); }
                avisar("imagen", new JSONObject().put("para", para).put("archivo", nombre).put("ancho", b.getWidth()).put("alto", b.getHeight()));
            } catch (Throwable x) { error("imagen", x); }
        } });
    }

    private static byte[] leer(File f) throws Exception {
        FileInputStream in = new FileInputStream(f);
        try {
            ByteArrayOutputStream o = new ByteArrayOutputStream((int) f.length() + 16);
            byte[] b = new byte[65536];
            int n;
            while ((n = in.read(b)) > 0) o.write(b, 0, n);
            return o.toByteArray();
        } finally { in.close(); }
    }
}
