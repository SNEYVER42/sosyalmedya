package tr.sneyver.paylasim;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.*;
import android.graphics.Bitmap;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.*;
import android.provider.*;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.OutputStream;
import org.json.*;

/** Paneli açar ve telefonun işlerini ona açar: indirme, uygulamaya gönderme, alarm. Ekranların hepsi sitededir, uygulama güncellenmeden yenilenir. */
public class Ana extends Activity {
    WebView w, gizli;
    String kok, son, acilacak = "";
    boolean hatali;
    final Runnable tekrar = () -> w.loadUrl(son);   // telefon uykudan yeni kalktıysa internet birkaç saniye geç gelir: açılış adresi (bağlantı anahtarı dahil) kendiliğinden yeniden denenir
    ValueCallback<Uri[]> secim;
    volatile Uri secilen;
    volatile String etiket = "";

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        kok = getString(R.string.adres);
        FrameLayout f = new FrameLayout(this);
        f.setBackgroundColor(getColor(R.color.zemin));
        w = new WebView(this);
        w.setBackgroundColor(getColor(R.color.zemin));
        f.addView(w);
        f.setOnApplyWindowInsetsListener((v, i) -> {
            if (Build.VERSION.SDK_INT >= 30) { android.graphics.Insets s = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime() | WindowInsets.Type.displayCutout()); v.setPadding(s.left, s.top, s.right, s.bottom); return WindowInsets.CONSUMED; }
            return v.onApplyWindowInsets(i);
        });
        setContentView(f);
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false);
        w.addJavascriptInterface(new Kopru(), "Yerel");
        w.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {   // köprü yalnız kendi sayfamızda: başka her adres dışarıda açılır
                if (r.getUrl().toString().startsWith(kok) && !r.getUrl().getPath().endsWith(".apk")) return false;
                disarida(r.getUrl().toString(), null);
                return true;
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (!r.isForMainFrame()) return;
                hatali = true;
                v.loadDataWithBaseURL(null, "<meta name=viewport content='width=device-width'><body style='font:18px sans-serif;padding:20vh 24px;text-align:center;color:#888'><p>İnternet bekleniyor.<br>Bağlanınca kendiliğinden açılacak.</p>", "text/html", "utf-8", null);
                v.removeCallbacks(tekrar);
                v.postDelayed(tekrar, 3000);
            }
            @Override public void onPageFinished(WebView v, String u) { if (hatali && u.startsWith(kok)) { hatali = false; v.clearHistory(); } }
        });
        w.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> c, FileChooserParams p) {
                if (secim != null) secim.onReceiveValue(null);
                secim = c;
                startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("video/*"), 1);
                return true;
            }
        });
        Alarm.kanal(this);
        Esitle.kur(this);
        gelen(b == null ? getIntent() : new Intent(), true);   // sistem ekranı geri kurarken eski linki yeniden işleme
    }

    void gelen(Intent i, boolean ilk) {
        Uri u = i.getData();
        String id = i.getStringExtra("id"), k = u != null && "paylasimmerkezi".equals(u.getScheme()) ? u.getQueryParameter("k") : null;
        if (k != null && k.matches("[\\w-]{20,80}")) { ac(kok + "?b=" + System.currentTimeMillis() + "#k=" + k); return; }
        if (id != null && id.matches("[\\w-]{1,60}")) {
            acilacak = id + ("hemen".equals(i.getAction()) ? "!" : "");   // sayfa henüz yüklenmediyse açılınca kendisi alır
            if (!ilk) w.evaluateJavascript("window.yerelAc&&yerelAc(Yerel.acilan())", null);
            i.removeExtra("id");
            getSystemService(NotificationManager.class).cancel(id, 1);
        }
        if (ilk) ac(kok);
    }

    void ac(String adres) { son = adres; w.loadUrl(adres); }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); gelen(i, false); }
    @Override protected void onResume() { super.onResume(); w.onResume(); if (hatali) w.postDelayed(tekrar, 500); w.evaluateJavascript("window.yerelDondu&&yerelDondu()", null); }
    @Override protected void onPause() { super.onPause(); w.removeCallbacks(tekrar); CookieManager.getInstance().flush(); }
    @Override public void onBackPressed() { if (w.canGoBack()) w.goBack(); else moveTaskToBack(true); }
    @Override public void onRequestPermissionsResult(int n, String[] p, int[] s) { w.evaluateJavascript("window.yerelDondu&&yerelDondu()", null); }

    @Override protected void onActivityResult(int n, int s, Intent i) {
        if (n != 1 || secim == null) return;
        Uri u = s == RESULT_OK && i != null ? i.getData() : null;
        if (u != null) secilen = u;
        secim.onReceiveValue(u == null ? null : new Uri[]{u});
        secim = null;
    }

    boolean disarida(String adres, String paket) {
        for (String p : paket == null ? new String[]{null} : new String[]{paket, null}) {
            try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(adres)).setPackage(p).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return true; } catch (ActivityNotFoundException e) { }
        }
        return false;
    }

    /** Instagram'ın gömülü profil sayfası yalnız gerçek tarayıcıya gönderi listesi veriyor; köprüsüz, görünmez bir sayfada okunur. */
    void sayfaOku(String k, String adres) {
        if (gizli != null) gizli.destroy();
        final WebView g = gizli = new WebView(this);
        g.getSettings().setJavaScriptEnabled(true); g.getSettings().setLoadsImagesAutomatically(false);
        g.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView v, String u) {
                if (gizli != g) return;
                g.evaluateJavascript("document.documentElement.outerHTML", m -> { if (gizli == g) { w.evaluateJavascript("sayfaGeldi('" + k + "'," + m + ")", null); gizli = null; g.post(g::destroy); } });
            }
        });
        g.loadUrl(adres);
    }

    class Kopru {
        final Ana c = Ana.this;

        @JavascriptInterface public int surum() { try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (PackageManager.NameNotFoundException e) { return 0; } }

        @JavascriptInterface public String izinler() throws JSONException {
            NotificationManager n = getSystemService(NotificationManager.class);
            NotificationChannel k = n.getNotificationChannel(Alarm.KANAL);
            return new JSONObject().put("bildirim", n.areNotificationsEnabled() && (k == null || k.getImportance() != NotificationManager.IMPORTANCE_NONE))
                .put("alarm", Build.VERSION.SDK_INT < 31 || getSystemService(AlarmManager.class).canScheduleExactAlarms())
                .put("pil", getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(getPackageName()))
                .put("gecis", Gecis.izin(c)).put("ustte", Settings.canDrawOverlays(c)).put("dokun", Dokun.izin(c)).toString();
        }

        /** Hesap geçişi: hangi hesaplar hazır, hangi bildirimin hesabı anlaşılamadı */
        @JavascriptInterface public String gecisler() throws JSONException {
            if (!Gecis.bagli && Gecis.izin(c)) Gecis.requestRebind(new ComponentName(c, Gecis.class));
            JSONArray b = new JSONArray();
            synchronized (Gecis.bilinmeyen) { for (java.util.Map.Entry<String, Object[]> e : Gecis.bilinmeyen.entrySet()) b.put(new JSONObject().put("k", e.getKey()).put("p", e.getValue()[0]).put("m", e.getValue()[2])); }
            synchronized (Gecis.hazir) { return new JSONObject().put("hazir", new JSONArray(Gecis.hazir.keySet())).put("bilinmeyen", b).put("son", new JSONArray(new java.util.ArrayList<>(Gecis.son))).toString(); }
        }
        /** Son başarısız hesap seçiminde ekranda ne vardı */
        /** Instagram profilinde okunan izlenmeler: {"Instagram|rnd":{t,s:["1.234",…]}} */
        @JavascriptInterface public String olcumler() { return Alarm.kutu(c).getString("olcum", "{}"); }
        @JavascriptInterface public void etiketler(String e) { etiket = e; }
        @JavascriptInterface public String dokunKayit() { return Alarm.kutu(c).getString("dokunKayit", ""); }
        @JavascriptInterface public void hesaplar(String j) { Alarm.kutu(c).edit().putString("hesaplar", j).apply(); }
        @JavascriptInterface public void gecisDene(String k) { runOnUiThread(() -> Gecis.dene(c, k)); }
        @JavascriptInterface public void gecisAta(String k, String h) { Gecis.ata(c, k, h); }

        @JavascriptInterface public void izinIste(String ne) {
            Uri p = Uri.parse("package:" + getPackageName());
            runOnUiThread(() -> {
                if (ne.equals("gecis")) { try { startActivity(new Intent(Build.VERSION.SDK_INT >= 30 ? Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS : Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, new ComponentName(c, Gecis.class).flattenToString())); } catch (ActivityNotFoundException e) { startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)); } }
                else if (ne.equals("dokun")) startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS));
                else if (ne.equals("ustte")) startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, p));
                else if (ne.equals("bilgi")) startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, p));
                else if (ne.equals("pil")) startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, p));
                else if (ne.equals("alarm") && Build.VERSION.SDK_INT >= 31) startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, p));
                else if (Build.VERSION.SDK_INT >= 33 && !Alarm.kutu(c).getBoolean("soruldu", false)) { Alarm.kutu(c).edit().putBoolean("soruldu", true).apply(); requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 2); }
                else startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
            });
        }

        @JavascriptInterface public void bagla(String k, String api) { Alarm.kutu(c).edit().putString("k", k).putString("api", api).apply(); Esitle.kur(c); }
        @JavascriptInterface public void alarmlar(String j) throws JSONException { Alarm.kur(c, new JSONArray(j), false); }
        @JavascriptInterface public void dene() {
            AlarmManager a = getSystemService(AlarmManager.class);
            PendingIntent p = Alarm.niyet(c, "dene", "dene");
            if (Build.VERSION.SDK_INT < 31 || a.canScheduleExactAlarms()) a.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + 10000, p); else a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + 10000, p);
        }
        @JavascriptInterface public String acilan() { String a = acilacak; acilacak = ""; return a; }

        @JavascriptInterface public void indir(String id, String adres, String ad) { Indir.basla(c, id, adres, ad); }
        @JavascriptInterface public String indirme(String id) throws JSONException { String[] d = Indir.durum(c, id).split(":"); return new JSONObject().put("d", d[0]).put("y", d.length > 1 ? Integer.parseInt(d[1]) : 0).toString(); }
        @JavascriptInterface public void sil(String id) { Indir.sil(c, id); }
        @JavascriptInterface public void kopyala(String m) { runOnUiThread(() -> getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Metin", m))); }
        @JavascriptInterface public void ac(String adres, String paket) { runOnUiThread(() -> disarida(adres, paket)); }

        /** "tamam" | "yok" (uygulama yüklü değil) | "dosya" (video hazır değil) */
        @JavascriptInterface public String paylas(String id, String paket, String metin, String baslik) { return aktar(id, paket, metin, baslik, null, null); }

        /** Önce hesaba geçer, birkaç saniye sonra videoyu aktarır. Hesap hazır değilse uygulamayı açar, şerit hesabın elle seçilmesini bekler. Üstte görünme izni yoksa "gecis" döner ve hiçbir şey açılmaz. */
        @JavascriptInterface public String paylasHesap(String id, String paket, String metin, String baslik, String hesap, String ad) { return aktar(id, paket, metin, baslik, hesap, ad); }

        String aktar(String id, String paket, String metin, String baslik, String hesap, String ad) {
            Uri u = id.isEmpty() ? secilen : Indir.adres(c, id);
            if (u == null) return "dosya";
            PackageManager pm = getPackageManager();
            for (String p : paket.equals("com.zhiliaoapp.musically") ? new String[]{paket, "com.ss.android.ugc.trill"} : new String[]{paket}) {
                Intent i = new Intent(Intent.ACTION_SEND).setType("video/mp4").setPackage(p).putExtra(Intent.EXTRA_STREAM, u).putExtra(Intent.EXTRA_TEXT, metin).putExtra(Intent.EXTRA_SUBJECT, baslik).putExtra(Intent.EXTRA_TITLE, baslik).putExtra("etiket", etiket)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                i.setIdentifier(Long.toString(System.currentTimeMillis()));   // aynı uygulamaya ikinci paylaşım "aynı istek" sayılıp yalnız öne getirilmesin
                i.setClipData(ClipData.newUri(getContentResolver(), "video", u));
                java.util.List<ResolveInfo> l = pm.queryIntentActivities(i, 0);
                if (l.isEmpty()) continue;
                for (ResolveInfo r : l) if (r.loadLabel(pm).toString().toLowerCase().contains("reel")) { i.setClassName(p, r.activityInfo.name); break; }   // Instagram: hikâye ve mesaj değil, doğrudan Reels
                Dokun s = Dokun.ben;
                if (hesap != null && s != null) { kopyala(metin); runOnUiThread(() -> s.basla(p, hesap, ad, i)); return "tamam"; }
                if (hesap != null && !Settings.canDrawOverlays(c)) return "gecis";
                boolean oto = hesap != null && Gecis.gec(c, hesap);
                if (hesap != null && !oto) {   // geçiş komutu yok: uygulamayı aç, hesabı kullanıcı seçsin, şerit beklesin
                    Intent a = pm.getLaunchIntentForPackage(p);
                    if (a == null) return "gecis";
                    runOnUiThread(() -> startActivity(a));
                }
                kopyala(metin);
                runOnUiThread(() -> { if (hesap == null) startActivity(i); else Serit.goster(getApplicationContext(), ad, i, oto, false); });
                return "tamam";
            }
            return "yok";
        }

        /** Seçilen kapak karesini tam boyda galeriye kaydeder. */
        @JavascriptInterface public boolean kare(String id, String sn, String ad) {
            Uri u = Indir.adres(c, id);
            if (u == null) return false;
            MediaMetadataRetriever m = new MediaMetadataRetriever();
            try {
                m.setDataSource(c, u);
                Bitmap b = m.getFrameAtTime((long) (Double.parseDouble(sn) * 1e6), MediaMetadataRetriever.OPTION_CLOSEST);
                ContentValues v = new ContentValues();
                v.put(MediaStore.Images.Media.DISPLAY_NAME, ad); v.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg"); v.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/Paylasim Merkezi");
                Uri y = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                try (OutputStream o = getContentResolver().openOutputStream(y)) { return b.compress(Bitmap.CompressFormat.JPEG, 94, o); }
            } catch (Exception e) { return false; } finally { try { m.release(); } catch (Exception e) { } }
        }

        @JavascriptInterface public void sayfa(String k, String adres) {
            if (!k.matches("\\w+") || !adres.matches("https://www\\.(instagram|tiktok|youtube)\\.com/.*")) return;
            if (adres.contains("instagram.com")) { runOnUiThread(() -> sayfaOku(k, adres)); return; }
            new Thread(() -> {
                String m = "";
                try { m = Esitle.al(adres, null, null); } catch (Exception e) { }
                String j = JSONObject.quote(m).replace("\u2028", "").replace("\u2029", "");
                runOnUiThread(() -> w.evaluateJavascript("sayfaGeldi('" + k + "'," + j + ")", null));
            }).start();
        }
    }
}
