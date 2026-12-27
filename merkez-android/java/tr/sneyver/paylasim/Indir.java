package tr.sneyver.paylasim;

import android.app.job.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import java.io.*;
import java.net.*;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicLong;

/** Paylaşılacak videoyu galeriye indirir (Filmler/Paylasim Merkezi), paylaşım bitince siler. Ekran açıkken hemen, arka planda iş olarak çalışır.
 *  Telefonun indirme yöneticisi kullanılmaz: internet kesilip gelince dakikalarca bekletebiliyor. */
class Indir {
    static final ConcurrentHashMap<String, Integer> suren = new ConcurrentHashMap<>();   // video adı -> yüzde, -1: hata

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
        temizle(c);
        Uri u = null;
        try {
            u = r.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, v);
            cek(r, u, id, adres);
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

    static final int KOL = 6, PARCA = 4 << 20;

    /** Dosyayı parçalara bölüp altı bağlantıyla aynı anda indirir; tek bağlantı mobil internette yavaş kalıyor. */
    static void cek(ContentResolver r, Uri u, String id, String adres) throws Exception {
        long top = boyut(adres);
        AtomicLong sira = new AtomicLong(), inen = new AtomicLong();
        ExecutorService h = Executors.newFixedThreadPool(KOL);
        try (ParcelFileDescriptor p = r.openFileDescriptor(u, "rw"); FileOutputStream o = new FileOutputStream(p.getFileDescriptor())) {
            List<Future<?>> L = new ArrayList<>();
            for (int k = 0; k < KOL; k++) L.add(h.submit(() -> {
                for (long a; (a = sira.getAndAdd(PARCA)) < top; ) parca(o.getChannel(), id, adres, a, Math.min(top, a + PARCA), inen, top);
                return null;
            }));
            for (Future<?> f : L) f.get();   // bir parça inemediyse hata burada çıkar, dosya silinir
        } finally { h.shutdownNow(); h.awaitTermination(20, TimeUnit.SECONDS); }
    }

    static HttpURLConnection bag(String adres, String aralik) throws IOException {
        HttpURLConnection b = (HttpURLConnection) new URL(adres).openConnection();
        b.setRequestProperty("Accept-Encoding", "identity"); b.setRequestProperty("Range", "bytes=" + aralik); b.setConnectTimeout(12000); b.setReadTimeout(15000);
        return b;
    }

    static long boyut(String adres) throws Exception {
        for (int deneme = 0; ; deneme++) {
            HttpURLConnection b = null;
            try {
                b = bag(adres, "0-0");
                String s = b.getResponseCode() == 206 ? b.getHeaderField("Content-Range") : null;
                if (s == null) throw new IOException("HTTP " + b.getResponseCode());
                return Long.parseLong(s.substring(s.indexOf('/') + 1));
            } catch (IOException e) { if (deneme >= 6) throw e; Thread.sleep(3000); } finally { if (b != null) b.disconnect(); }
        }
    }

    /** a dahil, son hariç; bağlantı koparsa kaldığı yerden sürer. */
    static void parca(FileChannel o, String id, String adres, long a, long son, AtomicLong inen, long top) throws Exception {
        byte[] t = new byte[65536];
        for (int deneme = 0; a < son; ) {
            HttpURLConnection b = null;
            try {
                b = bag(adres, a + "-" + (son - 1));
                if (b.getResponseCode() != 206) throw new IOException("HTTP " + b.getResponseCode());
                try (InputStream i = b.getInputStream()) {
                    for (int k; a < son && (k = i.read(t, 0, (int) Math.min(t.length, son - a))) > 0; ) {
                        for (ByteBuffer y = ByteBuffer.wrap(t, 0, k); y.hasRemaining(); ) a += o.write(y, a);
                        deneme = 0; suren.put(id, (int) (inen.addAndGet(k) * 99 / top));
                    }
                }
                if (a < son) throw new IOException("yarım");
            } catch (IOException e) { if (deneme++ >= 6) throw e; Thread.sleep(3000); } finally { if (b != null && a < son) b.disconnect(); }
        }
    }

    /** Seçilip paylaşılmayan videolar galeride birikmesin: 3 günden eskiler silinir. */
    static void temizle(Context c) {
        for (Map.Entry<String, ?> e : Alarm.kutu(c).getAll().entrySet()) if (e.getKey().startsWith("v:"))
            try (android.database.Cursor q = c.getContentResolver().query(Uri.parse((String) e.getValue()), new String[]{MediaStore.Video.Media.DATE_ADDED}, null, null, null)) {
                if (q == null || !q.moveToFirst() || q.getLong(0) < System.currentTimeMillis() / 1000 - 3 * 86400) sil(c, e.getKey().substring(2));
            } catch (RuntimeException x) { }
    }

    static void sil(Context c, String id) {
        String u = Alarm.kutu(c).getString("v:" + id, null);
        if (u == null) return;
        try { c.getContentResolver().delete(Uri.parse(u), null, null); } catch (Exception e) { }   // zaten silinmiş
        Alarm.kutu(c).edit().remove("v:" + id).apply();
    }
}
