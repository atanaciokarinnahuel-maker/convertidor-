package com.bitkar.convertidor;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.os.IBinder;
import android.os.PowerManager;

/** Mantiene la conversión andando aunque cambies de app o apagues la pantalla. */
public final class Servicio extends Service {

    static final String CANAL = "conversion";
    static final int EN_CURSO = 1, TERMINADO = 2;
    private PowerManager.WakeLock despierto;

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        startForeground(EN_CURSO, aviso(this, "Convirtiendo", "Preparando", 0, true));
        if (despierto == null) {
            despierto = ((PowerManager) getSystemService(POWER_SERVICE))
                    .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "convertidor:cola");
            despierto.setReferenceCounted(false);
            despierto.acquire(6 * 60 * 60 * 1000L);
        }
        Cola c = Cola.actual;
        if (c == null || c.termino()) detener();
        else c.enlazar(this);
        return START_NOT_STICKY;
    }

    void detener() {
        stopForeground(true);
        stopSelf();
    }

    @Override public void onDestroy() {
        if (despierto != null && despierto.isHeld()) despierto.release();
        despierto = null;
        super.onDestroy();
    }

    static void crearCanal(Context c) {
        NotificationChannel k = new NotificationChannel(CANAL, "Conversiones", NotificationManager.IMPORTANCE_LOW);
        ((NotificationManager) c.getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(k);
    }

    static Notification aviso(Context c, String titulo, String texto, int porcentaje, boolean enCurso) {
        Intent abrir = new Intent(c, Principal.class).setAction(Intent.ACTION_MAIN)
                .addCategory(Intent.CATEGORY_LAUNCHER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent p = PendingIntent.getActivity(c, 0, abrir,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = new Notification.Builder(c, CANAL)
                .setSmallIcon(R.drawable.aviso)
                .setColor(0xFF5CF2B8)
                .setContentTitle(titulo)
                .setContentText(texto)
                .setContentIntent(p)
                .setOngoing(enCurso)
                .setAutoCancel(!enCurso)
                .setOnlyAlertOnce(true);
        if (enCurso) b.setProgress(100, porcentaje, porcentaje <= 0);
        return b.build();
    }

    static void mostrar(Context c, int id, Notification n) {
        try { ((NotificationManager) c.getSystemService(NOTIFICATION_SERVICE)).notify(id, n); }
        catch (Exception x) { /* sin permiso de avisos: la conversión sigue igual */ }
    }
}
