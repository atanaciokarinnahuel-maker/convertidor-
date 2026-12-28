package com.bitkar.convertidor;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import org.json.JSONObject;

/** Baja archivos solo desde las publicaciones de esta app en GitHub y comprueba que lleguen intactos. */
final class Red extends Bajada {

    private static final String CASA = "https://github.com/atanaciokarinnahuel-maker/convertidor-/releases/";
    static final String ORIGEN = CASA + "download/", ULTIMA = CASA + "latest/download/version.json";
    private final String ficha, direccion, sha;
    private final File destino;
    private volatile boolean cancelada;

    Red(String ficha, String direccion, String sha, File destino) {
        super("descarga");
        this.ficha = ficha; this.direccion = direccion; this.sha = sha; this.destino = destino;
    }

    @Override void cancelar() { cancelada = true; interrupt(); }

    /** Sigue los desvíos a mano, para no salir nunca de una conexión segura. */
    static HttpURLConnection abrir(String u) throws Exception {
        for (int i = 0; i < 6; i++) {
            HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
            c.setConnectTimeout(20000); c.setReadTimeout(30000);
            c.setInstanceFollowRedirects(false);
            int cod = c.getResponseCode();
            if (cod == 200) return c;
            String otra = c.getHeaderField("Location");
            c.disconnect();
            if (cod < 300 || cod >= 400 || otra == null) throw new Exception("El servidor respondió " + cod);
            u = new URL(new URL(u), otra).toString();
            if (!u.startsWith("https://")) throw new Exception("Redirección insegura");
        }
        throw new Exception("Demasiados desvíos");
    }

    /** La ficha de la última versión publicada. Es un archivo común: no pide cuenta ni tiene límite de consultas. */
    static String ultima() throws Exception {
        HttpURLConnection c = abrir(ULTIMA);
        try {
            InputStream in = c.getInputStream();
            java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream();
            byte[] b = new byte[8192]; int n;
            while ((n = in.read(b)) > 0) { o.write(b, 0, n); if (o.size() > 200000) throw new Exception("Respuesta demasiado larga"); }
            return new String(o.toByteArray(), "UTF-8");
        } finally { c.disconnect(); }
    }

    private static String hex(byte[] b) {
        StringBuilder h = new StringBuilder();
        for (byte x : b) h.append(String.format("%02x", x));
        return h.toString();
    }

    private static String huella(File f) throws Exception {
        MessageDigest d = MessageDigest.getInstance("SHA-256");
        InputStream in = new java.io.FileInputStream(f);
        try { byte[] b = new byte[1 << 16]; int n; while ((n = in.read(b)) > 0) d.update(b, 0, n); } finally { in.close(); }
        return hex(d.digest());
    }

    @Override public void run() {
        JSONObject r = new JSONObject();
        File t = new File(destino.getPath() + ".parte");
        try {
            r.put("ficha", ficha);
            if (!direccion.startsWith(ORIGEN)) throw new Exception("Dirección no permitida");
            if (destino.exists() && sha.length() == 64 && huella(destino).equalsIgnoreCase(sha)) { // ya estaba bajado y entero
                Puente.avisar("bajado", r.put("ok", true).put("ruta", destino.getAbsolutePath()));
                return;
            }
            HttpURLConnection c = abrir(direccion);
            long total = c.getContentLengthLong(), va = 0, marca = 0;
            if (total > 0 && destino.getParentFile().getUsableSpace() < total + (100L << 20)) throw new Exception("No hay lugar suficiente en el teléfono");
            MessageDigest d = MessageDigest.getInstance("SHA-256");
            InputStream in = c.getInputStream();
            FileOutputStream o = new FileOutputStream(t);
            try {
                byte[] b = new byte[1 << 16]; int n;
                while ((n = in.read(b)) > 0) {
                    if (cancelada) throw new Exception("cancelada");
                    o.write(b, 0, n); d.update(b, 0, n); va += n;
                    long ahora = System.currentTimeMillis();
                    if (ahora - marca > 150) { marca = ahora; Puente.avisar("bajando", new JSONObject().put("ficha", ficha).put("bytes", va).put("total", total)); }
                }
            } finally { o.close(); in.close(); c.disconnect(); }
            if (sha.length() != 64 || !hex(d.digest()).equalsIgnoreCase(sha)) throw new Exception("El archivo llegó dañado. Probá de nuevo.");
            destino.delete();
            if (!t.renameTo(destino)) throw new Exception("No se pudo guardar");
            r.put("ok", true).put("ruta", destino.getAbsolutePath());
        } catch (Throwable x) {
            t.delete();
            try { r.put("ok", false).put("cancelada", cancelada).put("error", x instanceof java.net.UnknownHostException ? "No hay conexión a internet." : "" + x.getMessage()); } catch (Exception y) { }
        }
        Puente.avisar("bajado", r);
    }
}
