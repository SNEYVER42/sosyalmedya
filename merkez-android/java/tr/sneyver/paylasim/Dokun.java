package tr.sneyver.paylasim;

import android.accessibilityservice.*;
import android.content.*;
import android.graphics.*;
import android.os.*;
import android.provider.Settings;
import android.view.accessibility.*;
import java.util.*;
import java.util.regex.*;
import org.json.*;

/**
 * Hesabı kullanıcının yerine seçer: uygulamayı açar, profil sekmesine uzun basar, listeden hesaba dokunur, açılan profilin adını okur ve ancak ad doğruysa videoyu aktarır.
 * Yalnız Paylaş'a basıldığında, yalnız o uygulamanın ekranında çalışır; "paylaş" düğmesine basmaz. Başaramazsa şerit elle seçime döner.
 */
public class Dokun extends AccessibilityService {
    static volatile Dokun ben;
    static final int TIK = 350, SURE = 25000;
    static final Pattern EKLE = Pattern.compile("hesap ekle|hesabı ekle|yeni hesap|add account|add instagram|add another", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        DEGIS = Pattern.compile("^(hesap değiştir|hesabı değiştir|hesapları değiştir|switch accounts?)\\b", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        KENDI = Pattern.compile("^(profili düzenle|düzenle|edit profile|edit|hesap değiştir|hesabı değiştir|switch accounts?|kanalı görüntüle|view channel)\\b|kanalı görüntüle|view channel|profesyonel pano|professional dashboard|tiktok studio", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        SEKME = Pattern.compile("^(profil|profile|siz|sen|you)(\\b|$)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    static class Oge { AccessibilityNodeInfo n; String m; Rect r = new Rect(); }

    final Handler h = new Handler(Looper.getMainLooper());
    String paket, platform, ad;
    List<String> hedef;
    final List<List<String>> bilinen = new ArrayList<>();
    Intent aktar;
    android.view.View serit;
    final Set<String> onceki = new HashSet<>();   // liste açılmadan önce ekranda olanlar: liste ancak yeni gelen satırlarda aranır
    int adim, deneme, tur, kaydir;
    long basladi, t, geriT;

    static boolean izin(Context c) {
        String s = Settings.Secure.getString(c.getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        return s != null && Arrays.stream(s.split(":")).map(ComponentName::unflattenFromString).anyMatch(new ComponentName(c, Dokun.class)::equals);
    }

    @Override protected void onServiceConnected() { ben = this; }
    @Override public boolean onUnbind(Intent i) { ben = null; h.removeCallbacksAndMessages(null); return super.onUnbind(i); }
    @Override public void onAccessibilityEvent(AccessibilityEvent e) { }
    @Override public void onInterrupt() { }

    /** hesap: "Instagram|rnd" */
    void basla(String paket, String hesap, String ad, Intent aktar) {
        h.removeCallbacksAndMessages(null);
        String[] x = hesap.split("\\|");
        this.paket = paket; platform = x[0]; this.ad = ad; this.aktar = aktar; hedef = null; bilinen.clear();
        JSONArray l = Gecis.hesaplar(this);
        for (int i = 0; i < l.length(); i++) {
            JSONObject o = l.optJSONObject(i), k = o == null ? null : o.optJSONObject("k");
            if (k == null || !k.has(platform)) continue;
            List<String> a = platform.equals("YouTube") ? List.of(k.optString(platform), o.optString("ad")) : List.of(k.optString(platform));   // YouTube'da kanal adı da yazar
            bilinen.add(a);
            if (o.optString("id").equals(x[1])) hedef = a;
        }
        Intent a = getPackageManager().getLaunchIntentForPackage(paket);
        if (a == null || hedef == null) { Serit.goster(this, ad, aktar, false, true); return; }
        startActivity(a.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK));   // hep aynı yerden başlasın: ana ekran
        Serit.goster(this, ad, aktar, true, true);
        serit = Serit.acik;
        adim = deneme = tur = kaydir = 0; basladi = t = geriT = SystemClock.uptimeMillis();
        h.postDelayed(this::tik, 1000);
    }

    void tik() {
        if (serit != Serit.acik) return;   // Durdur'a basıldı ya da yeni paylaşım başladı
        List<Oge> L = ekran();
        try { if (ilerle(L)) return; } catch (RuntimeException e) { }   // ekran o an değişebilir; sonraki adımda yeniden okunur
        if (SystemClock.uptimeMillis() - basladi > SURE) { olmadi(L); return; }
        h.postDelayed(this::tik, TIK);
    }

    void gec(int a) { adim = a; t = SystemClock.uptimeMillis(); }

    boolean ilerle(List<Oge> L) {
        if (L.isEmpty()) return false;
        long gecen = SystemClock.uptimeMillis() - t;
        int boy = getResources().getDisplayMetrics().heightPixels;
        Oge sekme = sekme(L, boy);
        if (adim == 0) {   // profil sekmesini bul
            if (sekme != null) { bas(sekme); gec(1); }
            else if (gecen > 4000 && SystemClock.uptimeMillis() - geriT > 3000 && L.stream().anyMatch(o -> !o.m.isEmpty() && o.n.isVisibleToUser())) {   // boş açılış ekranında geri basmak uygulamayı kapatır
                geriT = SystemClock.uptimeMillis(); performGlobalAction(GLOBAL_ACTION_BACK); }
        } else if (adim == 1) {   // profil açıldı: doğru hesap mı?
            boolean kendi = L.stream().anyMatch(o -> KENDI.matcher(o.m).find());
            if (kendi && gecen > 500 && ustte(L, boy)) { h.postDelayed(() -> { if (serit == Serit.acik) Serit.simdi.run(); }, 500); return true; }
            if (kendi && gecen > 1300 || gecen > 4000) { listeyiAc(L, sekme, boy); gec(2); }
        } else if (adim == 2) {   // hesap listesi
            List<Oge> yeni = new ArrayList<>(L); yeni.removeIf(o -> onceki.contains(imza(o)));
            boolean liste = yeni.stream().anyMatch(o -> o.n.isScrollable() || EKLE.matcher(o.m).find() || bilinen.stream().anyMatch(a -> esit(o.m, a)));
            Oge o = yeni.stream().filter(x -> esit(x.m, hedef)).reduce((a, b) -> b).orElse(null);
            if (o != null && gecen > 500) { bas(o); gec(3); }
            else if (liste && gecen > 900 && kaydir < 12 && kaydir(L)) { kaydir++; gec(2); }
            else if (gecen > 2500) {   // liste gelmedi: başka yoldan. Tanınmayan bir şey açıldıysa üstüne basılmaz, kapatılıp profile dönülür
                deneme++;
                if (yeni.stream().filter(x -> !x.m.isEmpty()).count() > 1) { performGlobalAction(GLOBAL_ACTION_BACK); gec(0); } else { listeyiAc(L, sekme, boy); gec(2); }
            }
        } else if (gecen > 1800) { if (++tur > 2) { olmadi(L); return true; } deneme = kaydir = 0; gec(0); }   // hesap değişti: profili yeniden aç ve adını doğrula
        return false;
    }

    /** Uygulamalar listeyi farklı yerden açıyor; sırayla denenir. */
    void listeyiAc(List<Oge> L, Oge sekme, int boy) {
        onceki.clear(); kaydir = 0;
        for (Oge o : L) onceki.add(imza(o));
        for (int i = 0; i < 4; i++, deneme++) {
            int k = platform.equals("YouTube") ? new int[]{2, 0, 1, 3}[deneme % 4] : deneme % 4;
            if (k == 0 && sekme != null && uzunBas(sekme)) return;
            if (k == 1 && sekme != null) { dokun(sekme.r, 700); return; }
            if (k == 2) for (Oge o : L) if (DEGIS.matcher(o.m).find()) { bas(o); return; }
            if (k == 3) for (Oge o : L) if (o.r.centerY() < boy * .15 && bilinen.stream().anyMatch(a -> esit(o.m, a))) { bas(o); return; }   // profilin tepesindeki kullanıcı adı
        }
    }

    static String imza(Oge o) { return o.m + o.r.toShortString(); }

    static boolean kaydir(List<Oge> L) {
        for (int i = L.size() - 1; i >= 0; i--) if (L.get(i).n.isScrollable() && L.get(i).n.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)) return true;
        return false;
    }

    boolean ustte(List<Oge> L, int boy) {
        double s = platform.equals("Instagram") ? .15 : .45;   // Instagram'da ad en tepede; biyografideki başka hesap adı karışmasın
        return L.stream().anyMatch(o -> o.r.centerY() < boy * s && esit(o.m, hedef));
    }

    static boolean esit(String m, List<String> adlar) {
        for (String a : adlar) if (Pattern.compile("^@?" + Pattern.quote(a.toLowerCase(Locale.ROOT)) + "(?![\\p{L}\\p{N}_]|\\.[\\p{L}\\p{N}_])").matcher(m.trim().toLowerCase(Locale.ROOT)).find()) return true;
        return false;
    }

    static Oge sekme(List<Oge> L, int boy) {
        Oge en = null;
        for (Oge o : L) {
            CharSequence id = o.n.getViewIdResourceName();
            if (id != null && id.toString().endsWith(":id/profile_tab")) return o;
            if (o.r.centerY() > boy * .85 && SEKME.matcher(o.m).find() && (en == null || o.r.centerX() > en.r.centerX())) en = o;
        }
        return en;
    }

    List<Oge> ekran() {
        List<Oge> L = new ArrayList<>();
        AccessibilityNodeInfo k = getRootInActiveWindow();
        if (k == null || !paket.contentEquals(k.getPackageName() == null ? "" : k.getPackageName())) return L;
        ArrayDeque<AccessibilityNodeInfo> q = new ArrayDeque<>(List.of(k));
        while (!q.isEmpty() && L.size() < 1500) {
            Oge o = new Oge(); o.n = q.poll();
            if (!o.n.isVisibleToUser()) continue;
            CharSequence m = o.n.getText(), d = o.n.getContentDescription();
            o.m = m != null && m.length() > 0 ? m.toString() : d == null ? "" : d.toString();
            o.n.getBoundsInScreen(o.r);
            L.add(o);
            for (int i = 0; i < o.n.getChildCount(); i++) { AccessibilityNodeInfo c = o.n.getChild(i); if (c != null) q.add(c); }
        }
        return L;
    }

    void bas(Oge o) {
        for (AccessibilityNodeInfo n = o.n; n != null; n = n.getParent()) if (n.isClickable()) { if (n.performAction(AccessibilityNodeInfo.ACTION_CLICK)) return; break; }
        dokun(o.r, 60);
    }
    boolean uzunBas(Oge o) {
        for (AccessibilityNodeInfo n = o.n; n != null; n = n.getParent()) if (n.isLongClickable()) return n.performAction(AccessibilityNodeInfo.ACTION_LONG_CLICK);
        return false;
    }
    void dokun(Rect r, int ms) {
        Path p = new Path(); p.moveTo(Math.max(1, r.centerX()), Math.max(1, r.centerY()));
        dispatchGesture(new GestureDescription.Builder().addStroke(new GestureDescription.StrokeDescription(p, 0, ms)).build(), null, null);
    }

    /** Elle seçime dön. Ekranda ne olduğu, sebebi bulunsun diye telefonda saklanır; hiçbir yere gönderilmez. */
    void olmadi(List<Oge> L) {
        StringBuilder s = new StringBuilder(platform + " " + hedef.get(0) + " adım " + adim + " deneme " + deneme + " tur " + tur + "\n");
        for (Oge o : L) if (s.length() < 6000 && (!o.m.isEmpty() || o.n.isClickable())) s.append(o.r.toShortString()).append(o.n.isClickable() ? " D" : "").append(o.n.isLongClickable() ? " U" : "").append(' ').append(o.n.getViewIdResourceName()).append(' ').append(o.m.length() > 40 ? o.m.substring(0, 40) : o.m).append('\n');
        Alarm.kutu(this).edit().putString("dokunKayit", s.toString()).apply();
        Serit.goster(this, ad, aktar, false, true);
    }
}
