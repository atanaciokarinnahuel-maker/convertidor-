package com.bitkar.convertidor;

import android.os.ParcelFileDescriptor;
import java.io.BufferedReader;
import java.io.FileInputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.security.SecureRandom;

/**
 * Le entrega a la pantalla los videos de más de 2 GB, que el camino normal de WebView no puede leer enteros.
 * Atiende solo dentro del teléfono (127.0.0.1) y solo a quien conoce la clave, que cambia cada vez que se abre la app.
 */
final class Servidor extends Thread {

    private static final boolean VER = true; // PRUEBA
    private static int hashCode2(Socket s) { return s.getPort(); }
    private static Servidor uno;
    private final App app;
    private final ServerSocket puerta;
    private final String clave;

    private Servidor(App app) throws Exception {
        super("servidor");
        this.app = app;
        puerta = new ServerSocket(0, 16, InetAddress.getByName("127.0.0.1"));
        byte[] b = new byte[16];
        new SecureRandom().nextBytes(b);
        StringBuilder s = new StringBuilder();
        for (byte x : b) s.append(String.format("%02x", x));
        clave = s.toString();
        setDaemon(true);
        start();
    }

    static synchronized String direccion(App app, String id, String ext) throws Exception {
        if (uno == null) uno = new Servidor(app);
        return "http://127.0.0.1:" + uno.puerta.getLocalPort() + "/" + uno.clave + "/" + id + "." + ext;
    }

    @Override public void run() {
        while (true) try {
            final Socket s = puerta.accept();
            Thread t = new Thread("servidor-pedido") { @Override public void run() { atender(s); } };
            t.setDaemon(true);
            t.start();
        } catch (Exception x) { try { sleep(200); } catch (InterruptedException y) { return; } }
    }

    private void atender(Socket s) {
        try {
            s.setSoTimeout(30000);
            BufferedReader r = new BufferedReader(new InputStreamReader(s.getInputStream(), "ISO-8859-1"));
            OutputStream o = s.getOutputStream();
            String pedido;
            while ((pedido = r.readLine()) != null && !pedido.isEmpty()) {
                String rango = null, l;
                while ((l = r.readLine()) != null && !l.isEmpty()) if (l.toLowerCase().startsWith("range:")) rango = l.substring(6).trim();
                if (VER) android.util.Log.i("servidor", hashCode2(s) + " pide " + rango);
                String[] p = pedido.split(" ");
                String[] c = p.length > 1 ? p[1].split("/") : new String[0];
                App.Original f = c.length == 3 && c[1].equals(clave) ? app.original(c[2].split("\\.")[0]) : null;
                boolean solo = p[0].equals("HEAD");
                if (p[0].equals("OPTIONS")) { cabeza(o, "204 No Content", "Access-Control-Allow-Headers: range\r\nAccess-Control-Allow-Private-Network: true\r\nContent-Length: 0\r\n"); continue; }
                if (f == null || !(solo || p[0].equals("GET"))) { cabeza(o, "404 Not Found", "Content-Length: 0\r\n"); continue; }
                long a = 0, b = f.bytes - 1;
                if (rango != null && rango.startsWith("bytes=")) {
                    String[] q = rango.substring(6).split("-");
                    if (!q[0].isEmpty()) a = Long.parseLong(q[0]);
                    if (q.length > 1 && !q[1].isEmpty()) b = Math.min(b, Long.parseLong(q[1]));
                }
                String tipo = f.mime == null ? "video/mp4" : f.mime;
                if (a > b) { cabeza(o, "416 Range Not Satisfiable", "Content-Range: bytes */" + f.bytes + "\r\nContent-Length: 0\r\n"); continue; }
                cabeza(o, rango == null ? "200 OK" : "206 Partial Content", "Content-Type: " + tipo + "\r\nAccept-Ranges: bytes\r\nContent-Length: " + (b - a + 1) + "\r\n"
                        + (rango == null ? "" : "Content-Range: bytes " + a + "-" + b + "/" + f.bytes + "\r\n"));
                if (solo) continue;
                FileInputStream in = new ParcelFileDescriptor.AutoCloseInputStream(app.abrirOriginal(c[2].split("\\.")[0]));
                try {
                    in.getChannel().position(a);
                    byte[] t = new byte[1 << 17];
                    long falta = b - a + 1;
                    int n;
                    while (falta > 0 && (n = in.read(t, 0, (int) Math.min(t.length, falta))) > 0) { o.write(t, 0, n); falta -= n; }
                    if (VER) android.util.Log.i("servidor", hashCode2(s) + " termino, falto " + falta);
                    if (falta > 0) return;
                } finally { in.close(); }
            }
        } catch (Exception x) { if (VER) android.util.Log.i("servidor", hashCode2(s) + " corte " + x); /* la pantalla cortó el pedido: es lo normal al saltar de un punto a otro */ }
        finally { try { s.close(); } catch (Exception x) { } }
    }

    private static void cabeza(OutputStream o, String estado, String resto) throws Exception {
        o.write(("HTTP/1.1 " + estado + "\r\nAccess-Control-Allow-Origin: https://convertidor.local\r\nAccess-Control-Expose-Headers: Content-Range, Content-Length\r\nCache-Control: no-store\r\n" + resto + "\r\n").getBytes("ISO-8859-1"));
        o.flush();
    }
}
