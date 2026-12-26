package tr.sneyver.paylasim;

import android.app.*;
import android.content.*;
import android.os.*;
import android.service.notification.*;
import java.util.*;
import java.util.regex.*;
import org.json.*;

/**
 * Hesap geçişi. Instagram, TikTok ve YouTube, kendi bildirimine dokununca o bildirimin hesabına geçer.
 * Her hesabın son bildiriminin "aç" komutu burada saklanır ve paylaşmadan hemen önce çalıştırılır. Bildirim yazıları telefondan çıkmaz.
 */
public class Gecis extends NotificationListenerService {
    static final Map<String, String> PLATFORM = Map.of("com.instagram.android", "Instagram", "com.zhiliaoapp.musically", "TikTok", "com.ss.android.ugc.trill", "TikTok", "com.google.android.youtube", "YouTube");
    static final String KANAL = "gecis";
    static final int NO = 7;
    /** "Instagram|rnd" -> aç komutu */
    static final Map<String, PendingIntent> hazir = Collections.synchronizedMap(new LinkedHashMap<>());
    /** Hangi hesabın olduğu yazıdan anlaşılamayanlar: anahtar -> {platform, grup, yazı, aç komutu} */
    static final Map<String, Object[]> bilinmeyen = Collections.synchronizedMap(new LinkedHashMap<>());
    static volatile boolean bagli;

    static boolean izin(Context c) { return c.getSystemService(NotificationManager.class).isNotificationListenerAccessGranted(new ComponentName(c, Gecis.class)); }

    @Override public void onListenerConnected() {
        geriAl(this);
        bagli = true;
        try { for (StatusBarNotification s : getActiveNotifications()) isle(s, getCurrentRanking()); } catch (RuntimeException e) { }   // sistem bağlantıyı o an kesebilir; sonraki bildirim yine gelir
        goster(this);
    }
    @Override public void onListenerDisconnected() { bagli = false; if (izin(this)) requestRebind(new ComponentName(this, Gecis.class)); }
    @Override public void onNotificationPosted(StatusBarNotification s, RankingMap m) { if (isle(s, m)) goster(this); }

    boolean isle(StatusBarNotification s, RankingMap m) {
        String p = PLATFORM.get(s.getPackageName());
        Notification n = s.getNotification();
        if (p == null || n.contentIntent == null || (n.flags & (Notification.FLAG_GROUP_SUMMARY | Notification.FLAG_ONGOING_EVENT)) != 0) return false;   // özet, yükleme ve oynatma bildirimleri hesaba geçmez
        Ranking r = new Ranking();
        NotificationChannel k = m != null && m.getRanking(s.getKey(), r) ? r.getChannel() : null;
        String grup = k == null || k.getGroup() == null ? "" : k.getGroup(), yazi = "", h = null;
        for (String a : new String[]{Notification.EXTRA_SUB_TEXT, Notification.EXTRA_SUMMARY_TEXT, Notification.EXTRA_TITLE, Notification.EXTRA_CONVERSATION_TITLE, Notification.EXTRA_TITLE_BIG, Notification.EXTRA_TEXT, Notification.EXTRA_BIG_TEXT}) {
            CharSequence y = n.extras.getCharSequence(a);
            if (y == null || y.length() == 0) continue;
            if (!yazi.contains(y)) yazi += (yazi.isEmpty() ? "" : "\n") + y;
            if (h == null) h = bul(hesaplar(this), p, y.toString());
        }
        JSONObject g = gruplar(this);
        String gk = p + "|" + grup, ogrenilen = grup.isEmpty() ? "" : g.optString(gk);
        if (h == null && !ogrenilen.isEmpty() && !ogrenilen.equals("!")) h = ogrenilen;
        else if (h != null && !grup.isEmpty() && !ogrenilen.equals(h) && !ogrenilen.equals("!")) ogren(this, gk, ogrenilen.isEmpty() ? h : "!");   // aynı grup iki hesapta görüldüyse güvenilmez
        if (h == null) {
            String b = p + "|" + (grup.isEmpty() ? s.getKey() : grup);
            bilinmeyen.remove(b);
            bilinmeyen.put(b, new Object[]{p, grup, yazi.length() > 160 ? yazi.substring(0, 160) : yazi, n.contentIntent});
            synchronized (bilinmeyen) { Iterator<String> i = bilinmeyen.keySet().iterator(); while (bilinmeyen.size() > 12) { i.next(); i.remove(); } }
            return false;
        }
        hazir.put(p + "|" + h, n.contentIntent);
        return true;
    }

    /** Yazıda en başta geçen hesap. Önce kullanıcı adına, yoksa hesabın adına bakılır. */
    static String bul(JSONArray hesaplar, String platform, String yazi) {
        String m = yazi.toLowerCase(Locale.ROOT);
        for (String alan : new String[]{"k", "ad"}) {
            String en = null; int yer = Integer.MAX_VALUE;
            for (int i = 0; i < hesaplar.length(); i++) {
                JSONObject h = hesaplar.optJSONObject(i), k = h == null ? null : h.optJSONObject("k");
                if (k == null || !k.has(platform)) continue;
                String a = (alan.equals("k") ? k.optString(platform) : h.optString("ad")).toLowerCase(Locale.ROOT);
                if (a.length() < 3) continue;
                Matcher x = Pattern.compile("(?<![\\p{L}\\p{N}_.])" + Pattern.quote(a) + "(?![\\p{L}\\p{N}_]|\\.[\\p{L}\\p{N}_])").matcher(m);
                if (x.find() && x.start() < yer) { yer = x.start(); en = h.optString("id"); }
            }
            if (en != null) return en;
        }
        return null;
    }

    static JSONArray hesaplar(Context c) { try { return new JSONArray(Alarm.kutu(c).getString("hesaplar", "[]")); } catch (JSONException e) { return new JSONArray(); } }
    static JSONObject gruplar(Context c) { try { return new JSONObject(Alarm.kutu(c).getString("gruplar", "{}")); } catch (JSONException e) { return new JSONObject(); } }
    static void ogren(Context c, String grup, String h) { try { Alarm.kutu(c).edit().putString("gruplar", gruplar(c).put(grup, h).toString()).apply(); } catch (JSONException e) { } }

    /** Kullanıcı "bu bildirim şu hesabın" dedi. */
    static void ata(Context c, String k, String h) {
        Object[] b = bilinmeyen.remove(k);
        if (b == null) return;
        if (!((String) b[1]).isEmpty() && gruplar(c).optString(b[0] + "|" + b[1]).isEmpty()) ogren(c, b[0] + "|" + b[1], h);
        hazir.put(b[0] + "|" + h, (PendingIntent) b[3]);
        goster(c);
    }

    /** Uygulama kapanınca komutlar kaybolmasın diye sessiz bir bildirimin içinde de durur. */
    static void goster(Context c) {
        NotificationManager m = c.getSystemService(NotificationManager.class);
        if (hazir.isEmpty()) return;
        m.createNotificationChannel(new NotificationChannel(KANAL, "Hesap geçişi (sessiz)", NotificationManager.IMPORTANCE_MIN));
        Bundle b = new Bundle();
        synchronized (hazir) { for (Map.Entry<String, PendingIntent> e : hazir.entrySet()) b.putParcelable(e.getKey(), e.getValue()); }
        Bundle x = new Bundle(); x.putBundle("gecis", b);
        m.notify(NO, new Notification.Builder(c, KANAL).setSmallIcon(R.drawable.bildirim).setContentTitle("Hesap geçişi hazır").setContentText(b.size() + " hesap. Bu bildirim kalsın, geçiş bununla çalışıyor.").setOngoing(true).setShowWhen(false).addExtras(x).setContentIntent(Alarm.ac(c, "")).build());
    }
    static void geriAl(Context c) {
        for (StatusBarNotification s : c.getSystemService(NotificationManager.class).getActiveNotifications()) {
            Bundle b = s.getId() == NO ? s.getNotification().extras.getBundle("gecis") : null;
            if (b != null) for (String k : b.keySet()) { PendingIntent p = b.getParcelable(k); if (p != null) hazir.putIfAbsent(k, p); }
        }
    }

    /** O hesaba geçer. Komut artık geçersizse false. */
    static boolean gec(Context c, String k) {
        PendingIntent p = hazir.get(k);
        if (p == null) return false;
        try {
            Bundle o = null;
            if (Build.VERSION.SDK_INT >= 34) o = ActivityOptions.makeBasic().setPendingIntentBackgroundActivityStartMode(ActivityOptions.MODE_BACKGROUND_ACTIVITY_START_ALLOWED).toBundle();
            p.send(c, 0, null, null, null, null, o);
            return true;
        } catch (PendingIntent.CanceledException e) { hazir.remove(k); goster(c); return false; }
    }
}
