package com.bitkar.convertidor;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import java.io.File;
import java.io.FileInputStream;
import java.io.OutputStream;
import org.json.JSONObject;

/**
 * Instala la versión nueva encima de esta. Android siempre pide tu confirmación y revisa que la firma sea la misma.
 * Hay dos caminos. El primero abre el instalador del teléfono con el archivo, como hace el navegador: muestra cómo va
 * y dice si algo falla. El segundo le pasa el archivo a Android directamente; algunos teléfonos (Samsung) lo cancelan
 * apenas la persona acepta, por eso es el de repuesto.
 */
public final class Instalacion extends BroadcastReceiver {

    /** El intento en curso: lo que Android conteste sobre otros anteriores no importa. */
    private static volatile int sesion = -1;

    static Intent conElTelefono() {
        return new Intent(Intent.ACTION_VIEW).setDataAndType(Entrega.VERSION, Entrega.APK)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
    }

    static void directa(Context c, File apk) throws Exception {
        PackageInstaller pi = c.getPackageManager().getPackageInstaller();
        sesion = -1;
        for (PackageInstaller.SessionInfo v : pi.getMySessions()) try { pi.abandonSession(v.getSessionId()); } catch (Exception x) { }
        PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        p.setAppPackageName(c.getPackageName());
        p.setSize(apk.length());
        int id = pi.createSession(p);
        sesion = id;
        PackageInstaller.Session s = pi.openSession(id);
        try {
            OutputStream o = s.openWrite("app", 0, apk.length());
            FileInputStream in = new FileInputStream(apk);
            try { Cola.copiar(in, o, null); s.fsync(o); } finally { in.close(); o.close(); }
            Intent i = new Intent(c, Instalacion.class).setPackage(c.getPackageName());
            s.commit(PendingIntent.getBroadcast(c, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE).getIntentSender());
        } finally { s.close(); }
    }

    /** estado: el que da Android, o -1 si ni siquiera se pudo empezar. */
    static void avisar(int estado, String detalle) {
        try { Puente.avisar("instalacion", new JSONObject().put("estado", estado).put("detalle", detalle == null ? "" : detalle)); } catch (Exception x) { }
    }

    @Override public void onReceive(Context c, Intent i) {
        if (i.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, -1) != sesion) return;
        int estado = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (estado == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            // La pregunta se abre desde la pantalla de la app, como pide Android, y no suelta desde el fondo
            Intent pedir = i.getParcelableExtra(Intent.EXTRA_INTENT);
            if (pedir == null) avisar(-1, "Android no mandó la pregunta"); else Puente.preguntar(pedir);
        } else if (estado != PackageInstaller.STATUS_SUCCESS) avisar(estado, i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
    }
}
