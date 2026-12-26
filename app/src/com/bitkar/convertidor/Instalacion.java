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

/** Instala la versión nueva encima de esta. Android siempre pide tu confirmación y revisa que la firma sea la misma. */
public final class Instalacion extends BroadcastReceiver {

    static void instalar(Context c, File apk) throws Exception {
        PackageInstaller pi = c.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        p.setAppPackageName(c.getPackageName());
        p.setSize(apk.length());
        int id = pi.createSession(p);
        PackageInstaller.Session s = pi.openSession(id);
        try {
            OutputStream o = s.openWrite("app", 0, apk.length());
            FileInputStream in = new FileInputStream(apk);
            try { Cola.copiar(in, o, null); s.fsync(o); } finally { in.close(); o.close(); }
            Intent i = new Intent(c, Instalacion.class).setPackage(c.getPackageName());
            s.commit(PendingIntent.getBroadcast(c, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE).getIntentSender());
        } finally { s.close(); }
    }

    @Override public void onReceive(Context c, Intent i) {
        int estado = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        try {
            if (estado == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                Intent pedir = i.getParcelableExtra(Intent.EXTRA_INTENT);
                c.startActivity(pedir.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } else if (estado != PackageInstaller.STATUS_SUCCESS) {
                Puente.avisar("instalacion", new JSONObject().put("estado", estado)
                        .put("detalle", "" + i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE)));
            }
        } catch (Exception x) { }
    }
}
