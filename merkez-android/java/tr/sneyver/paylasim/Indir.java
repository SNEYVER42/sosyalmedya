package tr.sneyver.paylasim;

import android.app.DownloadManager;
import android.content.*;
import android.database.Cursor;
import android.net.Uri;
import android.os.*;

/** Paylaşılacak videoyu telefonun indirme yöneticisiyle galeriye indirir; paylaşım bitince siler. */
class Indir {
    static DownloadManager dm(Context c) { return c.getSystemService(DownloadManager.class); }

    static synchronized void basla(Context c, String id, String adres, String ad) {
        String d = durum(c, id);
        if (d.startsWith("hazir") || d.startsWith("iniyor")) return;
        sil(c, id);
        long no = dm(c).enqueue(new DownloadManager.Request(Uri.parse(adres)).setMimeType("video/mp4").setTitle("Paylaşım videosu hazırlanıyor")
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE).setDestinationInExternalPublicDir(Environment.DIRECTORY_MOVIES, "Paylasim Merkezi/" + ad + ".mp4"));
        Alarm.kutu(c).edit().putLong("i:" + id, no).apply();
    }

    /** "yok" | "iniyor:45" | "hazir" | "hata" */
    static String durum(Context c, String id) {
        long no = Alarm.kutu(c).getLong("i:" + id, -1);
        if (no < 0) return "yok";
        try (Cursor s = dm(c).query(new DownloadManager.Query().setFilterById(no))) {
            if (s == null || !s.moveToFirst()) return "yok";
            switch (s.getInt(s.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS))) {
                case DownloadManager.STATUS_SUCCESSFUL: return adres(c, id) == null ? "yok" : "hazir";   // kullanıcı galeriden silmiş olabilir
                case DownloadManager.STATUS_FAILED: return "hata";
                default:
                    long n = s.getLong(s.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR)), t = s.getLong(s.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
                    return "iniyor:" + (t > 0 ? n * 100 / t : 0);
            }
        }
    }

    static Uri adres(Context c, String id) {
        long no = Alarm.kutu(c).getLong("i:" + id, -1);
        if (no < 0) return null;
        try (Cursor s = dm(c).query(new DownloadManager.Query().setFilterById(no))) {
            String m = s != null && s.moveToFirst() ? s.getString(s.getColumnIndexOrThrow(DownloadManager.COLUMN_MEDIAPROVIDER_URI)) : null;
            for (Uri u : new Uri[]{m == null ? null : Uri.parse(m), dm(c).getUriForDownloadedFile(no)}) if (u != null && acilir(c, u)) return u;
        }
        return null;
    }

    static boolean acilir(Context c, Uri u) {
        try (ParcelFileDescriptor p = c.getContentResolver().openFileDescriptor(u, "r")) { return p != null && p.getStatSize() != 0; } catch (Exception e) { return false; }
    }

    static void sil(Context c, String id) {
        long no = Alarm.kutu(c).getLong("i:" + id, -1);
        if (no >= 0) { dm(c).remove(no); Alarm.kutu(c).edit().remove("i:" + id).apply(); }
    }
}
