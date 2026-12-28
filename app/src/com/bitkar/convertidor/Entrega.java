package com.bitkar.convertidor;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** Le presta la versión nueva al instalador del teléfono. Entrega solo ese archivo, solo para leer y solo a quien la app se lo dé. */
public final class Entrega extends ContentProvider {

    static final String APK = "application/vnd.android.package-archive";
    static final Uri VERSION = Uri.parse("content://com.bitkar.convertidor.entrega/Convertidor.apk");

    @Override public boolean onCreate() { return true; }

    private File archivo(Uri u) throws FileNotFoundException {
        File f = App.versionNueva(getContext());
        if (!VERSION.equals(u) || !f.exists()) throw new FileNotFoundException("" + u);
        return f;
    }

    @Override public ParcelFileDescriptor openFile(Uri u, String modo) throws FileNotFoundException {
        if (!"r".equals(modo)) throw new FileNotFoundException("solo lectura");
        return ParcelFileDescriptor.open(archivo(u), ParcelFileDescriptor.MODE_READ_ONLY);
    }

    @Override public Cursor query(Uri u, String[] pide, String filtro, String[] args, String orden) {
        if (pide == null) pide = new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
        MatrixCursor c = new MatrixCursor(pide, 1);
        try {
            File f = archivo(u);
            Object[] fila = new Object[pide.length];
            for (int i = 0; i < pide.length; i++)
                fila[i] = OpenableColumns.DISPLAY_NAME.equals(pide[i]) ? f.getName() : OpenableColumns.SIZE.equals(pide[i]) ? (Object) f.length() : null;
            c.addRow(fila);
        } catch (FileNotFoundException x) { }
        return c;
    }

    @Override public String getType(Uri u) { return VERSION.equals(u) ? APK : null; }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String f, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String f, String[] a) { return 0; }
}
