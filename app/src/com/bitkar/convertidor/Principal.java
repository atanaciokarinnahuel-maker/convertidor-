package com.bitkar.convertidor;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.ParcelFileDescriptor;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.MimeTypeMap;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public final class Principal extends Activity {

    static volatile boolean visible;
    private static final int ARCHIVOS = 1, IMAGEN = 2;
    private WebView web;
    private Puente puente;
    private String margenes = "", para = "";
    private static final String CASA = "https://convertidor.local/";

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Servicio.crearCanal(this);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);

        final FrameLayout raiz = new FrameLayout(this);
        web = new WebView(this);
        web.setBackgroundColor(0xFF060D1C);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        raiz.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(raiz);

        // El fondo llega hasta los bordes: la pantalla recibe cuánto ocupan las barras del teléfono
        raiz.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets i) {
                int abajo = i.getSystemWindowInsetBottom(), barra = i.getStableInsetBottom();
                boolean teclado = abajo > barra;
                raiz.setPadding(0, 0, 0, teclado ? abajo : 0);
                float d = getResources().getDisplayMetrics().density;
                margenes = "window.margenes&&margenes(" + i.getSystemWindowInsetTop() / d + "," + (teclado ? 0 : abajo / d) + ")";
                correr(margenes);
                return i.consumeSystemWindowInsets();
            }
        });

        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) { return servir(q); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
                Uri u = q.getUrl();
                if ("https".equals(u.getScheme()) && "github.com".equals(u.getHost()))
                    try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception x) { }
                return true;
            }
            /** Si Android cierra la pantalla por falta de memoria, se vuelve a abrir y la conversión sigue. */
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
            @Override public void onPageFinished(WebView v, String url) { if (!margenes.isEmpty()) correr(margenes); }
        });
        // Sin esto, Android muestra un botón gris propio mientras carga cada video
        final Bitmap nada = Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888);
        web.setWebChromeClient(new WebChromeClient() {
            @Override public Bitmap getDefaultVideoPoster() { return nada; }
        });
        puente = new Puente((App) getApplication());
        Puente.pantalla(this);
        web.addJavascriptInterface(puente, "Android");
        web.loadUrl(CASA + "index.html");
        if (b == null) recibir(getIntent());
        web.requestFocus();
    }

    /**
     * La pantalla vive en una dirección propia que nunca sale a internet: acá se le entregan sus archivos,
     * y los videos de la carpeta de paso para poder verlos mientras se editan.
     */
    private WebResourceResponse servir(WebResourceRequest q) {
        Uri u = q.getUrl();
        if (!"convertidor.local".equals(u.getHost())) return null;
        String r = u.getPath() == null ? "/" : u.getPath();
        String ext = r.substring(r.lastIndexOf('.') + 1).toLowerCase();
        String mime = tipo(ext);
        try {
            if (r.contains("..")) throw new Exception("ruta");
            App app = (App) getApplication();
            File f = null;
            if (r.startsWith("/trabajo/")) f = new File(app.trabajo(), r.substring(9));
            else if (r.startsWith("/separaciones/")) f = new File(app.separaciones(), r.substring(14));
            else if (r.startsWith("/proyectos/")) f = new File(app.proyectos(), r.substring(11));
            Map<String, String> c = new HashMap<String, String>();
            FileInputStream in;
            long largo;
            if (r.startsWith("/origen/")) {
                // El video original, leído de donde está: /origen/ID.ext
                String id = r.substring(8).split("\\.")[0];
                App.Original o = app.original(id);
                if (o == null) throw new Exception("cerrado");
                largo = o.bytes;
                if (o.mime != null && (o.mime.startsWith("video/") || o.mime.startsWith("audio/")) && mime.equals("application/octet-stream")) mime = o.mime;
                in = new ParcelFileDescriptor.AutoCloseInputStream(app.abrirOriginal(id));
            } else if (f == null) {
                c.put("Cache-Control", "no-cache");
                return new WebResourceResponse(mime, mime.startsWith("text") ? "utf-8" : null, 200, "OK", c, getAssets().open(r.substring(1)));
            } else {
                largo = f.length();
                in = new FileInputStream(f);
            }
            c.put("Accept-Ranges", "bytes");
            c.put("Cache-Control", "no-store");
            String rango = q.getRequestHeaders().get("Range");
            if (rango == null) rango = q.getRequestHeaders().get("range");
            if (rango != null && rango.startsWith("bytes=")) {
                // WebView adelanta solo la lectura hasta el comienzo del rango pedido
                String[] p = rango.substring(6).split("-");
                long a = p[0].isEmpty() ? 0 : Long.parseLong(p[0]), b = p.length > 1 && !p[1].isEmpty() ? Long.parseLong(p[1]) : largo - 1;
                b = Math.min(b, largo - 1);
                c.put("Content-Range", "bytes " + a + "-" + b + "/" + largo);
                c.put("Content-Length", "" + (b - a + 1));
                return new WebResourceResponse(mime, null, 206, "Partial Content", c, in);
            }
            c.put("Content-Length", "" + largo);
            return new WebResourceResponse(mime, null, 200, "OK", c, in);
        } catch (Exception x) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "No encontrado", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
        }
    }

    private static String tipo(String e) {
        switch (e) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "woff2": return "font/woff2";
            case "svg": return "image/svg+xml";
            case "mp4": case "m4v": return "video/mp4";
            case "mov": return "video/quicktime";
            case "mkv": return "video/x-matroska";
            case "webm": return "video/webm";
            case "3gp": return "video/3gpp";
            case "m4a": case "aac": return "audio/mp4";
            case "opus": case "ogg": return "audio/ogg";
            default:
                String m = MimeTypeMap.getSingleton().getMimeTypeFromExtension(e);
                return m == null ? "application/octet-stream" : m;
        }
    }

    void correr(final String js) {
        runOnUiThread(new Runnable() { @Override public void run() {
            if (web != null) web.evaluateJavascript(js, null);
        } });
    }

    void elegir(String que, String quien) {
        para = quien;
        boolean fotos = que.equals("fotos"), img = que.equals("imagen") || fotos, varios = que.equals("medios") || fotos;
        String[] tipos = que.equals("audio") ? new String[]{"audio/*", "application/ogg"}
                : new String[]{"video/*", "audio/*", "application/ogg", "application/x-matroska"};
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(img ? "image/*" : "*/*");
        if (fotos) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        if (!img) i.putExtra(Intent.EXTRA_MIME_TYPES, tipos).putExtra(Intent.EXTRA_ALLOW_MULTIPLE, varios).addFlags(Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        try { startActivityForResult(i, img ? IMAGEN : ARCHIVOS); }
        catch (Exception x) {
            startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(img ? "image/*" : "*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, varios), img ? IMAGEN : ARCHIVOS);
        }
    }

    @Override protected void onActivityResult(int pedido, int codigo, Intent d) {
        if (codigo != RESULT_OK || d == null) return;
        List<Uri> uris = deClip(d.getClipData());
        if (uris.isEmpty() && d.getData() != null) uris.add(d.getData());
        if (uris.isEmpty()) return;
        if (pedido != IMAGEN) for (Uri u : uris)
            try { getContentResolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION); } catch (Exception x) { /* no todas las apps lo permiten */ }
        if (pedido == IMAGEN) for (int i = 0; i < uris.size(); i++) puente.traerImagen(uris.get(i), para, i, uris.size());
        else puente.traer(uris, para);
    }

    private static List<Uri> deClip(ClipData c) {
        List<Uri> l = new ArrayList<Uri>();
        if (c != null) for (int i = 0; i < c.getItemCount(); i++) {
            Uri u = c.getItemAt(i).getUri();
            if (u != null && !l.contains(u)) l.add(u);
        }
        return l;
    }

    /** Archivos que llegan con "Compartir" desde WhatsApp, la galería u otra app. */
    private void recibir(Intent i) {
        if (i == null || i.getAction() == null) return;
        if ((i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        List<Uri> uris = new ArrayList<Uri>();
        try {
            if (i.getAction().equals(Intent.ACTION_SEND)) {
                Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM);
                if (u != null) uris.add(u);
            } else if (i.getAction().equals(Intent.ACTION_SEND_MULTIPLE)) {
                ArrayList<Uri> l = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
                if (l != null) uris.addAll(l);
            } else return;
            if (uris.isEmpty()) uris = deClip(i.getClipData());
        } catch (Exception x) { return; }
        // Solo contenido compartido por otras apps, nunca rutas internas
        List<Uri> buenas = new ArrayList<Uri>();
        for (Uri u : uris) if ("content".equals(u.getScheme()) && !("" + u.getAuthority()).startsWith(getPackageName())) buenas.add(u);
        if (!buenas.isEmpty()) puente.traer(buenas, "compartido");
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        recibir(i);
    }

    void pedirAvisos() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != 0)
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 9);
    }

    @Override protected void onStart() { super.onStart(); visible = true; correr("window.enPantalla&&enPantalla(true)"); }

    /** A diferencia de onStart, avisa también al cerrarse una ventana de Android que estaba encima, como la que confirma una instalación. */
    @Override protected void onResume() { super.onResume(); correr("window.alFrente&&alFrente()"); }

    @Override protected void onStop() {
        super.onStop();
        visible = false;
        correr("window.enPantalla&&enPantalla(false)");
        if (puente != null) puente.mezPausa();
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.atras?atras():false", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) { if (!"true".equals(v)) moveTaskToBack(true); }
        });
    }

    @Override protected void onDestroy() {
        Puente.soltar(this);
        puente.mezCerrar();
        raizFuera();
        super.onDestroy();
    }

    private void raizFuera() {
        WebView w = web;
        web = null;
        if (w != null) { ((FrameLayout) w.getParent()).removeView(w); w.destroy(); }
    }
}
