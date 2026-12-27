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
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelFileDescriptor;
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
    private final ExecutorService entrada = Executors.newFixedThreadPool(2);
    private final ExecutorService auxiliar = Executors.newFixedThreadPool(4);
    private final ExecutorService cuadros = Executors.newFixedThreadPool(2);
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

    /** Comandos cortos: una lista de argumentos para ffmpeg o {prog, args} para otro programa. */
    @JavascriptInterface public void consultar(final String ficha, final String argsJson) {
        final Motor m;
        final List<String> args = new ArrayList<String>();
        boolean avisa = false;
        try {
            String prog = "ffmpeg";
            JSONArray j;
            if (argsJson.startsWith("{")) { JSONObject o = new JSONObject(argsJson); prog = o.optString("prog", "ffmpeg"); j = o.getJSONArray("args"); avisa = o.optBoolean("avisa"); }
            else j = new JSONArray(argsJson);
            for (int i = 0; i < j.length(); i++) args.add(j.getString(i));
            m = new Motor(app, prog, 400);
        } catch (Throwable x) { error("consulta", x); return; }
        synchronized (consultas) { consultas.put(ficha, m); }
        final Motor.Escucha e = !avisa ? null : new Motor.Escucha() {
            @Override public void avance(long us, double vel) {
                try { avisar("va", new JSONObject().put("ficha", ficha).put("us", us)); } catch (Exception x) { }
            }
        };
        auxiliar.execute(new Runnable() { @Override public void run() {
            JSONObject r = new JSONObject();
            try {
                r.put("ficha", ficha);
                int c = m.ejecutar(args, e);
                r.put("codigo", c).put("registro", m.registro());
            } catch (Throwable x) {
                try { r.put("codigo", -1).put("registro", "" + x); } catch (Exception y) { }
            }
            synchronized (consultas) { consultas.remove(ficha); }
            avisar("consulta", r);
        } });
    }

    /**
     * Miniaturas de un video en los segundos pedidos, con el decodificador del teléfono. Llegan de a una con "cuadro".
     * ruta: "arch:ID" o un archivo de la carpeta de paso.
     */
    @JavascriptInterface public void cuadros(final String ficha, final String ruta, final String tiempos, final int ancho, final int alto) {
        cuadros.execute(new Runnable() { @Override public void run() {
            int bien = 0;
            MediaMetadataRetriever m = new MediaMetadataRetriever();
            ParcelFileDescriptor p = null;
            try {
                if (ruta.startsWith("arch:")) { p = app.abrirOriginal(ruta.substring(5)); m.setDataSource(p.getFileDescriptor()); }
                else m.setDataSource(propio(ruta).getAbsolutePath());
                JSONArray t = new JSONArray(tiempos);
                for (int i = 0; i < t.length(); i++) {
                    synchronized (soltadas) { if (soltadas.remove(ficha)) break; }
                    Bitmap b = m.getScaledFrameAtTime((long) (t.getDouble(i) * 1e6), MediaMetadataRetriever.OPTION_CLOSEST_SYNC, ancho, alto);
                    if (b == null) continue;
                    ByteArrayOutputStream o = new ByteArrayOutputStream();
                    b.compress(Bitmap.CompressFormat.JPEG, 78, o);
                    b.recycle();
                    avisar("cuadro", new JSONObject().put("ficha", ficha).put("i", i).put("b64", Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP)));
                    bien++;
                }
            } catch (Throwable x) { /* Android no sabe leer este formato: la pantalla se lo pide a ffmpeg */ }
            finally {
                try { m.release(); } catch (Exception x) { }
                if (p != null) try { p.close(); } catch (Exception x) { }
            }
            try { avisar("cuadros", new JSONObject().put("ficha", ficha).put("bien", bien)); } catch (Exception x) { }
        } });
    }

    private final java.util.HashSet<String> soltadas = new java.util.HashSet<String>();
    @JavascriptInterface public void dejarCuadros(String ficha) { synchronized (soltadas) { soltadas.add(ficha); } }

    /**
     * Forma de onda: n alturas (0 a 255) repartidas en "dur" segundos desde "desde". Se va mandando con "onda" a medida que se lee.
     * Cada altura junta el pico y la fuerza del sonido, así se distinguen los golpes de lo parejo.
     */
    @JavascriptInterface public void onda(final String ficha, final String ruta, final double desde, final double dur, final int n) {
        final Motor m = new Motor(app, "ffmpeg", 40);
        synchronized (consultas) { consultas.put(ficha, m); }
        auxiliar.execute(new Runnable() { @Override public void run() {
            final byte[] alturas = new byte[n];
            final int sr = dur > 1500 ? 4000 : 8000;
            int codigo = -1;
            try {
                List<String> a = new ArrayList<String>();
                if (desde > 0) { a.add("-ss"); a.add("" + desde); }
                a.add("-t"); a.add("" + dur);
                a.add("-i"); a.add(ruta.startsWith("arch:") || ruta.startsWith("/") ? ruta : propio(ruta).getAbsolutePath());
                for (String x : new String[]{"-map", "0:a:0", "-ac", "1", "-ar", "" + sr, "-c:a", "pcm_s16le", "-f", "s16le", "-flush_packets", "1", "pipe:1"}) a.add(x);
                codigo = m.ejecutar(a, null, new Motor.Lector() {
                    @Override public void leer(InputStream in) throws Exception {
                        double porAltura = Math.max(1, dur * sr / n);
                        byte[] b = new byte[1 << 15];
                        long k = 0, marca = System.currentTimeMillis();
                        int c, resto = -1, i = 0, pico = 0, cuantas = 0, mandadas = 0;
                        double suma = 0;
                        while ((c = in.read(b)) > 0) {
                            for (int q = 0; q < c; q++) {
                                if (resto < 0) { resto = b[q] & 255; continue; }
                                int s = Math.abs((short) (resto | b[q] << 8));
                                resto = -1;
                                int j = (int) (k++ / porAltura);
                                if (j >= n) continue;
                                if (j != i) { alturas[i] = altura(pico, suma, cuantas); i = j; pico = 0; suma = 0; cuantas = 0; }
                                if (s > pico) pico = s;
                                suma += (double) s * s;
                                cuantas++;
                            }
                            long ahora = System.currentTimeMillis();
                            if (ahora - marca > 140 && i > mandadas) { mandar(ficha, alturas, mandadas, i, false, true); mandadas = i; marca = ahora; }
                        }
                        alturas[i] = altura(pico, suma, cuantas);
                        mandar(ficha, alturas, mandadas, n, false, true);
                    }
                });
            } catch (Throwable x) { }
            synchronized (consultas) { consultas.remove(ficha); }
            try { mandar(ficha, alturas, n, n, true, codigo == 0); } catch (Exception x) { }
        } });
    }

    private static byte altura(int pico, double suma, int n) {
        double r = n > 0 ? Math.sqrt(suma / n) : 0;
        return (byte) Math.min(255, Math.round(Math.sqrt((pico * .45 + r * 1.35) / 32768) * 255));
    }

    private static void mandar(String ficha, byte[] a, int de, int hasta, boolean fin, boolean bien) throws Exception {
        avisar("onda", new JSONObject().put("ficha", ficha).put("de", de).put("fin", fin).put("bien", bien)
                .put("b64", Base64.encodeToString(java.util.Arrays.copyOfRange(a, de, Math.max(de, hasta)), Base64.NO_WRAP)));
    }

    @JavascriptInterface public void soltarOriginal(String id) { app.soltarOriginal(id); }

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

    @JavascriptInterface public String bytes(String nombre) { return "" + propio(nombre).length(); }

    @JavascriptInterface public boolean renombrar(String de, String a) { return propio(de).renameTo(propio(a)); }

    /** Vuelve a abrir algo que la app ya guardó, para verlo en su propio reproductor. */
    @JavascriptInterface public boolean abrirGuardado(String id, String uri) {
        Uri u = Uri.parse(uri);
        return "content".equals(u.getScheme()) && "media".equals(u.getAuthority()) && app.anotarOriginal(id, u, app.getContentResolver().getType(u));
    }

    /** Dónde encuentra la pantalla un archivo original. */
    @JavascriptInterface public String webDe(String id, String ext) {
        App.Original o = app.original(id);
        try { if (o != null && o.bytes >= Integer.MAX_VALUE) return Servidor.direccion(app, id, ext); } catch (Exception x) { }
        return "/origen/" + id + "." + ext;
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

    @JavascriptInterface public void compartirTexto(String texto) {
        abrirIntent(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, texto), "Compartir"));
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

    @JavascriptInterface public String mezAbrir(String id, String pistas) {
        mezCerrar();
        try { mezcla = new Mezclador(separacion(id), pistas.split(",")); return "" + mezcla.milisegundos(); }
        catch (Throwable x) { error("mezcla", x); return ""; }
    }
    @JavascriptInterface public void mezTocar() { Mezclador m = mezcla; if (m != null) { foco(); m.tocar(); } }
    @JavascriptInterface public void mezPausa() { Mezclador m = mezcla; if (m != null) m.pausar(); }
    @JavascriptInterface public void mezIr(int ms) { Mezclador m = mezcla; if (m != null) m.ir(ms); }
    @JavascriptInterface public void mezVelocidad(float v) { Mezclador m = mezcla; if (m != null) m.velocidad(v); }
    @JavascriptInterface public void mezNivel(int i, float g) { Mezclador m = mezcla; if (m != null) m.nivel(i, g); }
    @JavascriptInterface public void mezCerrar() { Mezclador m = mezcla; mezcla = null; if (m != null) m.cerrar(); }

    /** Pausa la música de otras apps mientras suena la vista previa. */
    @JavascriptInterface public void foco() {
        try { ((AudioManager) app.getSystemService(Context.AUDIO_SERVICE)).requestAudioFocus(null, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT); }
        catch (Throwable x) { }
    }

    // ---- Modelo y versiones nuevas ----

    @JavascriptInterface public String modelo(String nombre, String bytes) {
        File f = app.modelo(nombre);
        return f.exists() && ("" + f.length()).equals(bytes) ? f.getAbsolutePath() : "";
    }

    @JavascriptInterface public void bajar(String ficha, String direccion, String sha, String que) {
        Red r = new Red(ficha, direccion, sha, que.equals("app") ? propio("version_nueva.apk") : app.modelo(que));
        synchronized (descargas) { descargas.put(ficha, r); }
        r.start();
    }

    @JavascriptInterface public void dejarDescarga(String ficha) {
        Red r;
        synchronized (descargas) { r = descargas.remove(ficha); }
        if (r != null) r.cancelar();
    }

    /** Pregunta cuál es la última versión publicada y avisa con "version". */
    @JavascriptInterface public void mirarVersion() {
        auxiliar.execute(new Runnable() { @Override public void run() {
            JSONObject r = new JSONObject();
            try {
                try { r.put("datos", Red.ultima()).put("ok", true); }
                catch (Exception x) { r.put("ok", false).put("error", "" + x.getMessage()); }
                avisar("version", r);
            } catch (Exception x) { }
        } });
    }

    @JavascriptInterface public boolean puedeInstalar() { return app.getPackageManager().canRequestPackageInstalls(); }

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
            // Lo normal: se usa el archivo donde está, y abre al instante aunque pese varios GB
            if (app.anotarOriginal(id, u, cr.getType(u))) {
                avisar("trajo", new JSONObject().put("para", para).put("id", id).put("nombre", nombre).put("archivo", "").put("ext", ext)
                        .put("ruta", "arch:" + id).put("web", webDe(id, ext)).put("bytes", app.original(id).bytes));
                return;
            }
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
            avisar("trajo", new JSONObject().put("para", para).put("id", id).put("nombre", nombre).put("archivo", dest.getName()).put("ext", ext)
                    .put("ruta", dest.getAbsolutePath()).put("web", "/trabajo/" + dest.getName()).put("bytes", copiados));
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
