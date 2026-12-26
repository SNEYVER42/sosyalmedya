package tr.sneyver.paylasim;

import android.app.job.*;
import android.content.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import org.json.JSONArray;

/** Arka plan işleri. Bilgisayardan yapılan plan değişikliklerini uygulama kapalıyken de alır (15 dakikada bir, internet varken). */
public class Esitle extends JobService {
    static void kur(Context c) {
        if (Alarm.kutu(c).getString("k", "").isEmpty()) return;
        JobScheduler j = c.getSystemService(JobScheduler.class);
        if (j.getPendingJob(1) == null) j.schedule(new JobInfo.Builder(1, new ComponentName(c, Esitle.class)).setPeriodic(15 * Alarm.DK).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
    }

    static String istek(Context c, String yol, String govde) throws IOException {
        SharedPreferences k = Alarm.kutu(c);
        return al(k.getString("api", "") + yol, k.getString("k", ""), govde);
    }

    static String al(String adres, String anahtar, String govde) throws IOException {
        HttpURLConnection b = (HttpURLConnection) new URL(adres).openConnection();
        b.setConnectTimeout(8000); b.setReadTimeout(20000);
        if (anahtar != null) b.setRequestProperty("x-anahtar", anahtar);
        if (govde != null) { b.setDoOutput(true); b.setRequestProperty("content-type", "application/json"); try (OutputStream o = b.getOutputStream()) { o.write(govde.getBytes(StandardCharsets.UTF_8)); } }
        try (InputStream i = b.getInputStream()) { return new String(i.readAllBytes(), StandardCharsets.UTF_8); } finally { b.disconnect(); }
    }

    @Override public boolean onStartJob(JobParameters p) {
        new Thread(() -> {
            boolean yeniden = false;
            String id = p.getExtras().getString("id");
            if (id != null) yeniden = !Indir.indir(this, id, p.getExtras().getString("u"), p.getExtras().getString("ad"));   // video, saatinden önce hazır olsun
            else try { Alarm.kur(this, new JSONArray(istek(this, "/alarm?s=6", null)), true); } catch (Exception e) { }   // olmazsa eldeki alarmlar durur
            jobFinished(p, yeniden);
        }).start();
        return true;
    }

    @Override public boolean onStopJob(JobParameters p) { return true; }
}
