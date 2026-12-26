package tr.sneyver.paylasim;

import android.app.job.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import java.io.*;
import java.net.*;
import java.util.concurrent.ConcurrentHashMap;

/** Paylaşılacak videoyu galeriye indirir (Filmler/Paylasim Merkezi), paylaşım bitince siler. Ekran açıkken hemen, arka planda iş olarak çalışır.
 *  Telefonun indirme yöneticisi kullanılmaz: internet kesilip gelince dakikalarca bekletebiliyor. */
class Indir {
    static final ConcurrentHashMap<String, Integer> suren = new ConcurrentHashMap<>();   // kimlik -> yüzde, -1: hata

    static String durum(Context c, String id) {
        Integer y = suren.get(id);
        if (y != null && y >= 0) return "iniyor:" + y;
        return adres(c, id) != null ? "hazir" : y != null ? "hata" : "yok";
    }

    static Uri adres(Context c, String id) {
        String u = Alarm.kutu(c).getString("v:" + id, null);
        return u != null && acilir(c, Uri.parse(u)) ? Uri.parse(u) : null;   // kullanıcı galeriden silmiş olabilir
    }

    static boolean acilir(Context c, Uri u) {
        try (ParcelFileDescriptor p = c.getContentResolver().openFileDescriptor(u, "r")) { return p != null && p.getStatSize() != 0; } catch (Exception e) { return false; }
    }

    static void basla(Context c, String id, String adres, String ad) { new Thread(() -> indir(c.getApplicationContext(), id, adres, ad)).start(); }

    static void arkada(Context c, String id, String adres, String ad) {
        PersistableBundle p = new PersistableBundle();
        p.putString("id", id); p.putString("u", adres); p.putString("ad", ad);
        JobInfo.Builder b = new JobInfo.Builder(id.hashCode() | 2, new ComponentName(c, Esitle.class)).setExtras(p).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setBackoffCriteria(15000, JobInfo.BACKOFF_POLICY_LINEAR);
        if (Build.VERSION.SDK_INT >= 31) b.setExpedited(true);
        c.getSystemService(JobScheduler.class).schedule(b.build());
    }

    static boolean indir(Context c, String id, String adres, String ad) {
        if (adres(c, id) != null) return true;
        Integer eski = suren.put(id, 0);
        if (eski != null && eski >= 0) { suren.put(id, eski); return true; }   // zaten iniyor
        ContentResolver r = c.getContentResolver();
        ContentValues v = new ContentValues();
        v.put(MediaStore.Video.Media.DISPLAY_NAME, ad + ".mp4"); v.put(MediaStore.Video.Media.MIME_TYPE, "video/mp4");
        v.put(MediaStore.Video.Media.RELATIVE_PATH, "Movies/Paylasim Merkezi"); v.put(MediaStore.Video.Media.IS_PENDING, 1);
        Uri u = null;
        try {
            u = r.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, v);
            long n = 0, top = -1;
            try (OutputStream o = r.openOutputStream(u)) {
                byte[] t = new byte[65536];
                for (int deneme = 0; n != top; deneme++) {   // bağlantı koparsa kaldığı yerden sürer
                    HttpURLConnection b = null;
                    try {
                        b = (HttpURLConnection) new URL(adres).openConnection();
                        b.setRequestProperty("Accept-Encoding", "identity"); b.setConnectTimeout(12000); b.setReadTimeout(15000);
                        if (n > 0) b.setRequestProperty("Range", "bytes=" + n + "-");
                        int kod = b.getResponseCode();
                        if (kod != (n > 0 ? 206 : 200)) throw new IOException("HTTP " + kod);
                        if (b.getContentLengthLong() < 0) throw new IOException("boyut yok");
                        top = n + b.getContentLengthLong();
                        try (InputStream i = b.getInputStream()) {
                            for (int k; (k = i.read(t)) > 0; ) { o.write(t, 0, k); n += k; deneme = 0; suren.put(id, (int) (n * 99 / Math.max(1, top))); }
                        }
                    } catch (IOException e) {
                        if (deneme >= 6) throw e;
                        Thread.sleep(3000);
                    } finally { if (b != null) b.disconnect(); }
                }
            }
            v.clear(); v.put(MediaStore.Video.Media.IS_PENDING, 0);
            r.update(u, v, null, null);
            Alarm.kutu(c).edit().putString("v:" + id, u.toString()).commit();
            suren.remove(id);
            return true;
        } catch (Exception e) {
            if (u != null) r.delete(u, null, null);
            suren.put(id, -1);
            return false;
        }
    }

    static void sil(Context c, String id) {
        String u = Alarm.kutu(c).getString("v:" + id, null);
        if (u == null) return;
        try { c.getContentResolver().delete(Uri.parse(u), null, null); } catch (Exception e) { }   // zaten silinmiş
        Alarm.kutu(c).edit().remove("v:" + id).apply();
    }
}
