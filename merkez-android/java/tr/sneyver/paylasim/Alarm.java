package tr.sneyver.paylasim;

import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.Build;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.*;
import org.json.*;

/** Paylaşım saatleri. Alarmlar telefonda durur: uygulama kapalıyken, internet yokken ve yeniden başlatmadan sonra da çalar. */
public class Alarm extends BroadcastReceiver {
    static final String KANAL = "paylasim";
    static final long DK = 60000, TEKRAR = 30 * DK;
    static final int EN_COK = 2;

    static SharedPreferences kutu(Context c) { return c.getSharedPreferences("merkez", 0); }

    /** {kimlik: {t: plandaki saat, s: sıradaki çalış, n: kaç kez çaldı, b, ha, u, v, y: henüz sunucuya gitmedi}} */
    static JSONObject oku(Context c) {
        try { return new JSONObject(kutu(c).getString("alarm", "{}")); } catch (JSONException e) { return new JSONObject(); }
    }

    static PendingIntent niyet(Context c, String is, String id) {
        return PendingIntent.getBroadcast(c, 0, new Intent(is, Uri.fromParts("alarm", id, null), c, Alarm.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static PendingIntent ac(Context c, String id) { return ac(c, id, "ac"); }
    /** is: "ac" paylaşım ekranını açar, "hemen" videoyu da gönderir */
    static PendingIntent ac(Context c, String id, String is) {
        return PendingIntent.getActivity(c, 0, new Intent(is, Uri.fromParts("alarm", id, null), c, Ana.class).putExtra("id", id), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Plan listesini yerleştirir. Saati değişmeyen kaydın ertelemesi ve çalma sayısı korunur. */
    static synchronized void kur(Context c, JSONArray plan, boolean sunucudan) throws JSONException {
        JSONObject eski = oku(c), yeni = new JSONObject();
        long an = System.currentTimeMillis();
        for (int i = 0; i < plan.length(); i++) {
            JSONObject r = plan.getJSONObject(i), e = eski.optJSONObject(r.getString("id"));
            long t = r.getLong("t");
            boolean ayni = e != null && e.getLong("t") == t;
            boolean gecmis = t <= an + 5000 && !r.has("yk");   // "Şimdi paylaş": hemen çalmasın, unutulursa 30 dakika sonra hatırlatsın. yk (çıkmayan video) öğrenilince hemen çalar
            r.put("s", ayni ? e.getLong("s") : gecmis ? Math.max(t, an - TEKRAR) + TEKRAR : t).put("n", ayni ? e.getInt("n") : t < an - EN_COK * TEKRAR && gecmis ? EN_COK : gecmis ? 1 : 0);
            yeni.put(r.getString("id"), r);
        }
        for (Iterator<String> k = eski.keys(); k.hasNext(); ) {
            String id = k.next();
            if (yeni.has(id)) continue;
            if (sunucudan && eski.getJSONObject(id).optBoolean("y")) { yeni.put(id, eski.getJSONObject(id)); continue; }
            AlarmManager am = c.getSystemService(AlarmManager.class);
            am.cancel(niyet(c, "cal", id));
            am.cancel(niyet(c, "hazirla", id));
            if (!eski.getJSONObject(id).has("oz")) c.getSystemService(NotificationManager.class).cancel(id, 1);   // özet, okunana kadar kalır
        }
        kutu(c).edit().putString("alarm", yeni.toString()).apply();
        for (Iterator<String> k = yeni.keys(); k.hasNext(); ) tekKur(c, k.next(), yeni);
    }

    static void tekKur(Context c, String id, JSONObject hepsi) throws JSONException {
        JSONObject r = hepsi.getJSONObject(id);
        AlarmManager am = c.getSystemService(AlarmManager.class);
        long an = System.currentTimeMillis(), s = r.getLong("s");
        if (r.getInt("n") >= EN_COK) return;
        PendingIntent p = niyet(c, "cal", id);
        if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) am.setAlarmClock(new AlarmManager.AlarmClockInfo(Math.max(s, an + 500), ac(c, id)), p);
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, s, p);
        if (r.optString("u").length() > 0 && s - an < 24 * 60 * DK) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, Math.max(s - 180 * DK, an + 1000), niyet(c, "hazirla", id));
    }

    static void kanal(Context c) {
        NotificationChannel k = new NotificationChannel(KANAL, "Paylaşım zamanı", NotificationManager.IMPORTANCE_HIGH);
        k.enableVibration(true);
        k.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        c.getSystemService(NotificationManager.class).createNotificationChannel(k);
    }

    static void goster(Context c, String id, String baslik, String govde, boolean dugmeli) {
        kanal(c);
        Notification.Builder b = new Notification.Builder(c, KANAL).setSmallIcon(R.drawable.bildirim).setColor(0xff2348d8).setContentTitle(baslik).setContentText(govde).setStyle(new Notification.BigTextStyle().bigText(govde))
            .setCategory(Notification.CATEGORY_REMINDER).setVisibility(Notification.VISIBILITY_PUBLIC).setAutoCancel(true).setShowWhen(true).setContentIntent(ac(c, id));
        if (dugmeli) b.addAction(new Notification.Action.Builder(null, "Paylaş", ac(c, id, "hemen")).build()).addAction(new Notification.Action.Builder(null, "30 dk ertele", niyet(c, "ertele", id)).build());
        c.getSystemService(NotificationManager.class).notify(id, 1, b.build());
    }

    /** Göstermeden önce sunucuya sorar: başka yerden paylaşılmışsa susar. İnternet yoksa telefondaki yazıyla haber verir. */
    static void cal(Context c, String id, JSONObject r) throws JSONException {
        String bs = r.optString("bs", r.getString("ha") + ": paylaşım zamanı"), b = r.getString("b");
        try {
            JSONObject y = new JSONObject(Esitle.istek(c, "/cal?id=" + id, null));
            if (y.has("yok")) return;
            bs = y.optString("bs", bs); b = y.optString("b", b);
        } catch (Exception e) { }
        goster(c, id, bs, b, !r.has("oz"));
    }

    @Override public void onReceive(Context c, Intent i) {
        String is = i.getAction(), id = i.getData() == null ? "" : i.getData().getSchemeSpecificPart();
        try {
            JSONObject hepsi = oku(c), r = hepsi.optJSONObject(id);
            if ("dene".equals(is)) { goster(c, "", "Bildirimler çalışıyor", "Paylaşım saatlerinde böyle haber vereceğim.", false); return; }
            if (!"cal".equals(is) && !"hazirla".equals(is) && !"ertele".equals(is)) {   // telefon açıldı, uygulama güncellendi, saat değişti
                for (Iterator<String> k = hepsi.keys(); k.hasNext(); ) tekKur(c, k.next(), hepsi);
                Esitle.kur(c);
                return;
            }
            if (r == null) return;   // bu arada paylaşıldı ya da silindi
            if ("hazirla".equals(is)) { Indir.arkada(c, r.optString("v", id), r.getString("u"), r.optString("v", id)); return; }
            if ("cal".equals(is)) {
                if (r.optString("u").length() > 0) Indir.arkada(c, r.optString("v", id), r.getString("u"), r.optString("v", id));
                final PendingResult p = goAsync();
                final String kayit = r.toString();
                new Thread(() -> { try { cal(c, id, new JSONObject(kayit)); } catch (JSONException e) { } finally { p.finish(); } }).start();
                r.put("n", r.has("oz") ? EN_COK : r.getInt("n") + 1).put("s", System.currentTimeMillis() + TEKRAR);
            } else {
                c.getSystemService(NotificationManager.class).cancel(id, 1);
                long t = System.currentTimeMillis() + TEKRAR;
                r.put("n", 0).put("s", t);
                final PendingResult p = goAsync();
                new Thread(() -> { try { Esitle.istek(c, "/ertele", new JSONObject().put("id", id).put("t", t).toString()); } catch (Exception e) { } finally { p.finish(); } }).start();
            }
            kutu(c).edit().putString("alarm", hepsi.toString()).apply();
            tekKur(c, id, hepsi);
        } catch (JSONException e) { throw new RuntimeException(e); }
    }
}
