package com.bitkar.convertidor;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLDecoder;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import android.webkit.MimeTypeMap;
import org.json.JSONObject;

/** Trae un audio o un video desde un enlace directo que escribió la persona, y lo deja en la carpeta de paso. */
final class Enlace extends Bajada {

    private final String ficha, direccion;
    private final File carpeta;
    private volatile boolean cancelada;
    private volatile HttpURLConnection abierta;

    Enlace(String ficha, String direccion, File carpeta) { super("enlace"); this.ficha = ficha; this.direccion = direccion; this.carpeta = carpeta; }

    @Override void cancelar() { cancelada = true; HttpURLConnection c = abierta; if (c != null) c.disconnect(); interrupt(); }

    @Override public void run() {
        JSONObject r = new JSONObject();
        File t = null;
        try {
            r.put("ficha", ficha);
            HttpURLConnection c = abierta = Red.abrir(direccion);
            String tipo = ("" + c.getContentType()).toLowerCase();
            if (tipo.startsWith("text/html")) throw new Exception(direccion.contains("google.com") ? "Drive no lo dejó bajar. En Compartir, elegí \"Cualquier persona con el enlace\"." : "Ese enlace abre una página, no un archivo. Buscá el botón de descargar y copiá el enlace de ahí.");
            String nombre = nombreDe(c), ext = "";
            int p = nombre.lastIndexOf('.');
            if (p > 0) ext = nombre.substring(p + 1).toLowerCase();
            if (!ext.matches("[a-z0-9]{2,5}")) { String e = MimeTypeMap.getSingleton().getExtensionFromMimeType(tipo.split(";")[0].trim()); ext = e == null ? "dat" : e; nombre = nombre + "." + ext; }
            long total = c.getContentLengthLong(), va = 0, marca = 0;
            if (carpeta.getUsableSpace() < Math.max(total, 0) + (200L << 20)) throw new Exception("No hay lugar suficiente en el teléfono.");
            t = new File(carpeta, ficha.replaceAll("[^a-zA-Z0-9]", "") + "." + ext);
            InputStream in = c.getInputStream();
            FileOutputStream o = new FileOutputStream(t);
            try {
                byte[] b = new byte[1 << 16]; int n;
                while ((n = in.read(b)) > 0) {
                    if (cancelada) throw new Exception("Cancelado");
                    o.write(b, 0, n); va += n;
                    long ahora = System.currentTimeMillis();
                    if (ahora - marca > 150) {
                        marca = ahora; Puente.avisar("bajando", new JSONObject().put("ficha", ficha).put("bytes", va).put("total", total));
                        if (total <= 0 && carpeta.getUsableSpace() < (150L << 20)) throw new Exception("No hay lugar suficiente en el teléfono.");
                    }
                }
            } finally { o.close(); in.close(); c.disconnect(); }
            if (va < 1 || total > 0 && va < total) throw new Exception("La descarga se cortó. Probá de nuevo.");
            r.put("ok", true).put("archivo", t.getName()).put("nombre", nombre).put("ext", ext).put("bytes", va);
        } catch (Throwable x) {
            if (t != null) t.delete();
            String m = x instanceof java.net.UnknownHostException ? "No se encontró esa dirección. Revisá el enlace y la conexión." : x instanceof java.net.SocketTimeoutException ? "El sitio tardó demasiado en responder." : "" + x.getMessage();
            try { r.put("ok", false).put("error", m); } catch (Exception y) { }
        }
        Puente.avisar("trajoEnlace", r);
    }

    private static String nombreDe(HttpURLConnection c) {
        String d = c.getHeaderField("Content-Disposition"), n = null;
        try {
            if (d != null) {
                Matcher m = Pattern.compile("filename\\*\\s*=\\s*[\\w-]*'[^']*'([^;]+)", Pattern.CASE_INSENSITIVE).matcher(d);
                if (m.find()) n = URLDecoder.decode(m.group(1).trim().replace("+", "%2B"), "UTF-8");
                else { m = Pattern.compile("filename\\s*=\\s*\"?([^\";]+)", Pattern.CASE_INSENSITIVE).matcher(d); if (m.find()) n = new String(m.group(1).trim().getBytes("ISO-8859-1"), "UTF-8"); }
            }
            if (n == null) { String p = c.getURL().getPath(); n = URLDecoder.decode(p.substring(p.lastIndexOf('/') + 1).replace("+", "%2B"), "UTF-8"); }
        } catch (Exception x) { }
        n = n == null ? "" : n.replaceAll("[\\\\/:*?\"<>|\\x00-\\x1f]", " ").trim();
        return n.isEmpty() ? "archivo" : n.length() > 120 ? n.substring(n.length() - 120) : n;
    }
}
