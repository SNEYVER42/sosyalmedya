package tr.sneyver.paylasim;

import android.accessibilityservice.*;
import android.content.*;
import android.graphics.*;
import android.os.*;
import android.provider.Settings;
import android.view.accessibility.*;
import android.widget.Toast;
import java.util.*;
import java.util.regex.*;
import org.json.*;

/**
 * Hesabı kullanıcının yerine seçer: uygulamayı açar, profil sekmesine uzun basar, listeden hesaba dokunur, açılan profilin adını okur ve ancak ad doğruysa videoyu aktarır.
 * Sonra boş duran başlık, açıklama ve etiket kutularını doldurur. Yalnız Paylaş'a basıldığında, yalnız o uygulamanın ekranında çalışır; "paylaş" düğmesine basmaz. Başaramazsa şerit elle seçime döner.
 */
public class Dokun extends AccessibilityService {
    static volatile Dokun ben;
    static final int TIK = 350, DOLDUR = 600000;
    static final Pattern EKLE = Pattern.compile("hesap ekle|hesabı ekle|yeni hesap|add account|add instagram|add another", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        DEGIS = Pattern.compile("^(hesap değiştir|hesabı değiştir|hesapları değiştir|switch accounts?)\\b", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        HESAPLAR = Pattern.compile("^(hesaplar|accounts)\\b", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        MENU = Pattern.compile("^(ayarlar|settings|profil menüsü|profile menu|menü|menu)\\b", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        AYAR = Pattern.compile("^(ayarlar ve gizlilik|settings and privacy)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        ACIKLAMA = Pattern.compile("açıkla|description|describe|caption", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        BASLIK = Pattern.compile("başlık|title|caption your|altyazı ekle", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        ETIKET = Pattern.compile("^(etiket|tag)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        IPUCU = Pattern.compile("^(bir )?(açıklama|başlık) (yaz|ekle)|^(write|add) a? ?(caption|description|title)|^(gönderini|videonu) (açıkla|anlat)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        ILERI = Pattern.compile("^([iİ]leri|sonraki|next)$", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        AI = Pattern.compile("\\b(AI|YZ)\\b.*(etiket|label|içerik|content)|yapay zek.*(etiket|içerik|kullan|değiştir|oluştur|üret)|(değiştirilmiş|sentetik|altered).*(içerik|content)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        DAHA = Pattern.compile("^(daha fazla seçenek|diğer seçenekler|more options|daha fazla göster|show more|gelişmiş ayarlar|advanced settings)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        ONAY = Pattern.compile("^(aç|etkinleştir|turn on|tamam|anladım|got it|ok|evet|yes)$", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        PAYLAS = Pattern.compile("^(paylaş|share|post|gönder|yayınla|publish|yükle|upload|shorts.*yükle|upload short)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        SAYI = Pattern.compile("^[\\d.,]+ ?(B|Mn|K|M|bin)?$"),
        KENDI = Pattern.compile("^(profili düzenle|düzenle|edit profile|edit|hesap değiştir|hesabı değiştir|switch accounts?|kanalı görüntüle|view channel)\\b|kanalı görüntüle|view channel|profesyonel pano|professional dashboard|tiktok studio", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        SEKME = Pattern.compile("^(profil|profile|siz|sen|you)(\\b|$)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    static class Oge { AccessibilityNodeInfo n; String m; Rect r = new Rect(); }

    final Handler h = new Handler(Looper.getMainLooper());
    String paket, platform, ad, hesap, aciklama = "";
    List<String> hedef;
    final List<List<String>> bilinen = new ArrayList<>();
    Intent aktar;
    android.view.View serit;
    final Set<String> onceki = new HashSet<>();   // liste açılmadan önce ekranda olanlar: liste ancak yeni gelen satırlarda aranır
    boolean menuAcildi, ayarAcildi, secildi, okundu, form, tiklandi, dahaAcildi;
    boolean ai;   // yapay zekâ etiketi henüz açılmadı
    int ileri, aiTik, aiKaydir, aiGeri;
    int adim, deneme, tur, kaydir, geri;
    long basladi, t, geriT;
    final Map<String, Integer> denendi = new HashMap<>();
    final Map<String, String> yazilacak = new LinkedHashMap<>();   // kalan kutular: baslik, aciklama, etiket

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
        this.paket = paket; this.hesap = hesap; platform = x[0]; this.ad = ad; this.aktar = aktar; hedef = null; bilinen.clear();
        JSONArray l = Gecis.hesaplar(this);
        for (int i = 0; i < l.length(); i++) {
            JSONObject o = l.optJSONObject(i), k = o == null ? null : o.optJSONObject("k");
            if (k == null || !k.has(platform)) continue;
            List<String> a = platform.equals("Instagram") ? List.of(k.optString(platform)) : List.of(k.optString(platform), o.optString("ad"));   // TikTok ve YouTube listesinde görünen ad da yazar
            bilinen.add(a);
            if (o.optString("id").equals(x[1])) hedef = a;
        }
        Intent a = getPackageManager().getLaunchIntentForPackage(paket);
        if (a == null || hedef == null) { Serit.goster(this, ad, aktar, false, true); return; }
        startActivity(a.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK));   // hep aynı yerden başlasın: ana ekran
        Serit.goster(this, ad, aktar, true, true);
        serit = Serit.acik;
        adim = deneme = tur = kaydir = 0; secildi = okundu = false; basladi = t = geriT = SystemClock.uptimeMillis();
        h.postDelayed(this::tik, 1000);
    }

    void tik() {
        if (serit != Serit.acik) return;   // Durdur'a basıldı ya da yeni paylaşım başladı
        List<Oge> L = ekran();
        try { if (ilerle(L)) return; } catch (RuntimeException e) { }   // ekran o an değişebilir; sonraki adımda yeniden okunur
        if (SystemClock.uptimeMillis() - basladi > (platform.equals("Instagram") ? 25000 : 45000)) { olmadi(L); return; }
        h.postDelayed(this::tik, TIK);
    }

    void gec(int a) { adim = a; t = SystemClock.uptimeMillis(); }

    boolean ilerle(List<Oge> L) {
        if (L.isEmpty()) return false;
        long gecen = SystemClock.uptimeMillis() - t;
        int boy = getResources().getDisplayMetrics().heightPixels;
        Oge sekme = sekme(L, boy);
        if (sekme == null && platform.equals("YouTube") && (adim > 0 || gecen > 1500)) sekme = L.stream().filter(o -> o.n.isClickable() && o.r.centerY() > boy * .85 && o.r.centerX() > getResources().getDisplayMetrics().widthPixels * .75).max(Comparator.comparingInt(o -> o.r.centerY())).orElse(null);   // YouTube'un alt çubuğunda yazı yok: sağ alttaki resim
        if (adim == 0) {   // profil sekmesini bul
            if (sekme != null) { bas(sekme); gec(1); }
            else if (gecen > 4000 && SystemClock.uptimeMillis() - geriT > 3000 && L.stream().anyMatch(o -> !o.m.isEmpty() && o.n.isVisibleToUser())) {   // boş açılış ekranında geri basmak uygulamayı kapatır
                geriT = SystemClock.uptimeMillis(); performGlobalAction(GLOBAL_ACTION_BACK); }
        } else if (adim == 1) {   // profil açıldı: doğru hesap mı?
            boolean kendi = L.stream().anyMatch(o -> KENDI.matcher(o.m).find() || o.r.centerY() < boy * .15 && (MENU.matcher(o.m).find() || HESAPLAR.matcher(o.m).find()));
            if (kendi && gecen > 500 && ustte(L, boy) && !oku(L, boy)) return false;
            if (kendi && gecen > 500 && ustte(L, boy)) { h.postDelayed(() -> { if (serit == Serit.acik) Serit.simdi.run(); }, 500); return true; }
            if (kendi && gecen > 1300 || gecen > 4000) listeyiAc(L, sekme, boy);
        } else if (adim == 2) {   // hesap listesi
            List<Oge> yeni = new ArrayList<>(L); yeni.removeIf(o -> onceki.contains(imza(o)));
            boolean liste = yeni.stream().anyMatch(o -> o.n.isScrollable() || EKLE.matcher(o.m).find() || bilinen.stream().anyMatch(a -> esit(o.m, a)));
            Oge o = yeni.stream().filter(x -> esit(x.m, hedef)).reduce((a, b) -> b).orElse(null);
            if (o != null && gecen > 500) { bas(o); secildi = true; gec(3); }
            else if (liste && gecen > 900 && kaydir < 12 && kaydir(L)) { kaydir++; gec(2); }
            else if (gecen > 3500) {   // liste gelmedi: başka yoldan. Tanınmayan bir şey açıldıysa üstüne basılmaz, kapatılıp profile dönülür
                deneme++;
                if (yeni.stream().filter(x -> !x.m.isEmpty()).count() > 1) { performGlobalAction(GLOBAL_ACTION_BACK); gec(0); } else listeyiAc(L, sekme, boy);
            }
        } else if (adim == 4) {   // üstteki menü, ayarlar, "Hesap değiştir"
            if (gecen < 700) return false;
            Oge d = ilk(L, DEGIS), a = ilk(L, AYAR);
            if (d != null) { hatirla(L); bas(d); gec(2); }
            else if (a != null && !ayarAcildi) { bas(a); menuAcildi = ayarAcildi = true; gec(4); }   // sayfanın başlığı da aynı yazı: bir kez basılır
            else if (!menuAcildi) {
                Oge m = L.stream().filter(o -> o.r.centerY() < boy * .15 && o.r.centerX() > getResources().getDisplayMetrics().widthPixels * .6 && MENU.matcher(o.m).find()).findFirst().orElse(null);
                if (m == null) m = L.stream().filter(o -> o.r.centerY() < boy * .12 && o.n.isClickable() && o.r.width() < boy * .12).max(Comparator.comparingInt(o -> o.r.centerX())).orElse(null);   // adı yazmıyorsa en sağdaki düğme
                if (m != null) { bas(m); menuAcildi = true; gec(4); } else if (gecen > 2500) { deneme++; gec(0); }
            }
            else if (kaydir < 15 && kaydir(L)) { kaydir++; gec(4); }
            else if (gecen > 2500) { deneme++; performGlobalAction(GLOBAL_ACTION_BACK); gec(0); }
        } else if (platform.equals("YouTube") && secildi) {   // YouTube profilde adı her zaman yazmıyor: listeden seçilip liste kapandıysa yeter
            if (gecen > 2500 && L.stream().noneMatch(o -> EKLE.matcher(o.m).find())) { Serit.simdi.run(); return true; }
            if (gecen > 6000) { secildi = false; gec(0); }
        } else if (gecen > 1800) { if (++tur > 2) { olmadi(L); return true; } deneme = kaydir = 0; gec(0); }   // hesap değişti: profili yeniden aç ve adını doğrula
        return false;
    }

    /** Uygulamalar listeyi farklı yerden açıyor; sırayla denenir. */
    void listeyiAc(List<Oge> L, Oge sekme, int boy) {
        hatirla(L);
        gec(2);
        for (int i = 0; i < 4; i++, deneme++) {
            int k = (platform.equals("Instagram") ? new int[]{0, 1, 2, 3} : platform.equals("YouTube") ? new int[]{5, 4, 0, 1} : new int[]{4, 0, 1, 3})[deneme % 4];
            if (k == 5) for (Oge o : L) if (o.r.centerY() < boy * .2 && HESAPLAR.matcher(o.m).find()) { bas(o); return; }
            if (k == 4) { menuAcildi = ayarAcildi = false; gec(4); return; }
            if (k == 0 && sekme != null && uzunBas(sekme)) return;
            if (k == 1 && sekme != null) { dokun(sekme.r, 700); return; }
            if (k == 2) for (Oge o : L) if (DEGIS.matcher(o.m).find()) { bas(o); return; }
            if (k == 3) for (Oge o : L) if (o.r.centerY() < boy * .15 && bilinen.stream().anyMatch(a -> esit(o.m, a))) { bas(o); return; }   // profilin tepesindeki kullanıcı adı
        }
    }

    static Oge ilk(List<Oge> L, Pattern p) { return L.stream().filter(o -> p.matcher(o.m).find()).findFirst().orElse(null); }
    void hatirla(List<Oge> L) { onceki.clear(); kaydir = 0; for (Oge o : L) onceki.add(imza(o)); }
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
        if (PAYLAS.matcher(o.m).find()) return;   // paylaşmak hep kullanıcıya kalır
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

    /** Instagram profilindeki izlenmeler. Izgarada yoksa Reels sekmesine geçip bir kez daha bakar; true = devam et. */
    boolean oku(List<Oge> L, int boy) {
        if (!platform.equals("Instagram") || okundu && SystemClock.uptimeMillis() - t > 2600) return true;
        List<Oge> S = new ArrayList<>();
        for (Oge o : L) if (o.r.centerY() > boy * .35 && SAYI.matcher(o.m.trim()).find()) S.add(o);
        if (S.size() < 3 && !okundu) {
            okundu = true;
            Oge r = L.stream().filter(o -> o.r.centerY() > boy * .25 && o.r.centerY() < boy * .85 && o.m.toLowerCase(Locale.ROOT).startsWith("reels") && o.m.length() < 40).findFirst().orElse(null);
            if (r == null) { kayit("izlenme yok", L); return true; }
            bas(r); t = SystemClock.uptimeMillis(); return false;
        }
        if (S.size() < 3) { if (SystemClock.uptimeMillis() - t < 2300) return false; kayit("izlenme yok", L); return true; }
        S.sort(Comparator.<Oge>comparingInt(o -> o.r.centerY() / (boy / 25)).thenComparingInt(o -> o.r.centerX()));
        try {
            JSONObject j = new JSONObject(Alarm.kutu(this).getString("olcum", "{}"));
            JSONArray a = new JSONArray(); for (Oge o : S) a.put(o.m.trim());
            Alarm.kutu(this).edit().putString("olcum", j.put(hesap, new JSONObject().put("t", System.currentTimeMillis()).put("s", a)).toString()).apply();
        } catch (JSONException e) { }
        okundu = true; t -= 3000;
        return true;
    }

    /** Video aktarıldı: paylaşım ekranındaki boş kutular görününce doldurulur. */
    void doldur(Intent i) {
        h.removeCallbacksAndMessages(null);
        yazilacak.clear(); denendi.clear(); geri = ileri = aiTik = aiKaydir = aiGeri = 0; form = tiklandi = dahaAcildi = false; ai = true; t = SystemClock.uptimeMillis();
        String m = i.getStringExtra(Intent.EXTRA_TEXT), b = i.getStringExtra(Intent.EXTRA_TITLE), e = i.getStringExtra("etiket");
        aciklama = m == null ? "" : m;
        if (platform.equals("YouTube") && b != null && !b.isEmpty()) yazilacak.put("baslik", b);
        if (m != null && !m.isEmpty()) yazilacak.put("aciklama", m);
        if (platform.equals("YouTube") && e != null && !e.isEmpty()) yazilacak.put("etiket", e);
        basladi = SystemClock.uptimeMillis();
        h.postDelayed(this::doldurTik, 1500);
    }

    void doldurTik() {
        if (yazilacak.isEmpty() && geri == 0 && !ai && aiGeri == 0) { Toast.makeText(this, "Hazır. Kontrol et, sonra paylaş.", Toast.LENGTH_LONG).show(); return; }
        if (SystemClock.uptimeMillis() - basladi > DOLDUR) return;
        try { doldurAdim(ekran()); } catch (RuntimeException e) { }
        h.postDelayed(this::doldurTik, 900);
    }

    /** Her seferinde tek iş: ileri, metin, yapay zekâ etiketi. Paylaş'a hiç basmaz. */
    void doldurAdim(List<Oge> L) {
        if (L.isEmpty()) return;
        boolean yt = platform.equals("YouTube");
        List<Oge> K = new ArrayList<>(); for (Oge o : L) if (o.n.isEditable()) K.add(o);
        if (geri > 0) {   // YouTube'da açıklama ayrı sayfada yazılır; yazınca geri dönülür (ilk geri klavyeyi kapatabilir)
            if (K.stream().anyMatch(o -> kutu(o).equals("aciklama")) && geri++ < 4) performGlobalAction(GLOBAL_ACTION_BACK); else geri = 0;
            return;
        }
        if (L.stream().anyMatch(o -> !o.n.isEditable() && (IPUCU.matcher(o.m).find() || etiketMi(o))) || K.stream().anyMatch(o -> !kutu(o).isEmpty())) form = true;
        if (!form) {   // düzenleme ekranı: paylaşım formuna geç
            Oge i = ileri < 3 ? ilk(L, ILERI) : null;
            if (SystemClock.uptimeMillis() - basladi > 40000 && denendi.put("form", 1) == null) kayit("paylaşım formu gelmedi", L);
            if (i != null && SystemClock.uptimeMillis() - t > 2500) { bas(i); ileri++; t = SystemClock.uptimeMillis(); }
            return;
        }
        boolean tek = !yt && K.stream().noneMatch(o -> kutu(o).equals("aciklama"));   // TikTok bazen tek kutuya "başlık" diyor
        for (Oge o : K) {
            String k = tek && kutu(o).equals("baslik") ? "aciklama" : kutu(o), y = yazilacak.get(k);
            if (k.isEmpty() && tiklandi && K.size() == 1) y = yazilacak.get(k = "aciklama");   // açıklamaya dokununca açılan, adı yazmayan kutu
            if (y == null) continue;
            if (!bos(o)) {   // dolu kutuya dokunulmaz
                yazilacak.remove(k);
                if (yt && k.equals("aciklama") && K.size() == 1 && denendi.containsKey(k)) { geri = 1; return; }
                if (tiklandi && klavye()) { performGlobalAction(GLOBAL_ACTION_BACK); return; }
                continue;
            }
            int n = denendi.merge(k, 1, Integer::sum);
            if (n > 6) { yazilacak.remove(k); kayit("yazılamadı", L); } else yaz(o.n, y, n > 2);
            return;
        }
        if (yt && yazilacak.containsKey("baslik")) { if (denendi.merge("bekle", 1, Integer::sum) > 10) { yazilacak.remove("baslik"); kayit("başlık kutusu yok", L); } return; }
        if (yazilacak.containsKey("aciklama") && denendi.merge("dokun", 1, Integer::sum) < 5) {   // kutu dokununca açılıyor
            for (Oge o : L) if (!o.n.isEditable() && o.m.length() < 60 && (IPUCU.matcher(o.m).find() || yt && ACIKLAMA.matcher(o.m).find())) { tiklandi = true; bas(o); return; }
            return;
        }
        if (yazilacak.remove("aciklama") != null) kayit("açıklama kutusu yok", L);
        yazilacak.clear();   // etiket kutusu çoğu ekranda yok, varsa yukarıda doldu
        if (ai) etiketAc(L); else if (aiGeri > 0) { if (aiGeri++ > 3 || ilk(L, PAYLAS) != null) aiGeri = 0; else performGlobalAction(GLOBAL_ACTION_BACK); }
    }

    boolean etiketMi(Oge o) { return !aciklama.contains(o.m) && !o.n.isEditable() && o.m.length() < 80 && !o.m.startsWith("#") && AI.matcher(o.m).find(); }

    /** Yapay zekâ etiketini açar. Instagram'da formda, TikTok'ta "Daha fazla seçenek" içinde, YouTube'da "Değiştirilmiş içerik: Evet". */
    void etiketAc(List<Oge> L) {
        int boy = getResources().getDisplayMetrics().heightPixels;
        Oge a = L.stream().filter(this::etiketMi).findFirst().orElse(null);
        Oge s = a == null ? null : L.stream().filter(o -> (o.n.isCheckable() || String.valueOf(o.n.getClassName()).endsWith("Switch")) && Math.abs(o.r.centerY() - a.r.centerY()) < boy * .07).min(Comparator.comparingInt(o -> Math.abs(o.r.centerY() - a.r.centerY()))).orElse(null);
        Oge onay = aiTik > 0 || platform.equals("YouTube") && a != null ? ilk(L, ONAY) : null;
        if (s != null && s.n.isChecked() && onay == null) { ai = false; aiGeri = dahaAcildi ? 1 : 0; return; }
        if (onay != null && aiTik < 6) { bas(onay); if (s == null || platform.equals("YouTube")) { ai = false; aiGeri = 1; } else aiTik++; }
        else if (aiTik > 3) { ai = false; aiGeri = dahaAcildi ? 1 : 0; bulamadi(L); }
        else if (s != null) { bas(s); aiTik++; }
        else if (a != null) { bas(a); aiTik++; dahaAcildi = true; }
        else {
            Oge d = dahaAcildi || platform.equals("Instagram") && aiKaydir < 4 ? null : ilk(L, DAHA);
            if (d != null) { bas(d); dahaAcildi = true; }
            else if (aiKaydir++ < 9) kaydir(L);
            else { ai = false; aiGeri = dahaAcildi ? 1 : 0; bulamadi(L); }
        }
    }
    void bulamadi(List<Oge> L) { kayit("yapay zekâ etiketi açılamadı", L); Toast.makeText(this, "Yapay zekâ etiketini sen aç.", Toast.LENGTH_LONG).show(); }

    /** Instagram ipucunu kutunun kendi yazısı gibi veriyor; o da boş sayılır. */
    static boolean bos(Oge o) {
        CharSequence m = o.n.getText();
        return m == null || m.length() == 0 || o.n.isShowingHintText() || m.toString().contentEquals(o.n.getHintText() == null ? "" : o.n.getHintText()) || m.length() < 60 && IPUCU.matcher(m).find();
    }
    boolean klavye() { return getWindows().stream().anyMatch(w -> w.getType() == AccessibilityWindowInfo.TYPE_INPUT_METHOD); }

    /** Bu kutuya ne yazılır: "baslik", "aciklama", "etiket" ya da "" */
    String kutu(Oge o) {
        CharSequence i = o.n.getHintText(), d = o.n.getContentDescription(), id = o.n.getViewIdResourceName();
        String s = (i != null && i.length() > 0 ? i : bos(o) ? o.m : "") + " " + (d == null ? "" : d) + " " + (id == null ? "" : id.toString().replaceAll(".*/", ""));
        s = s.trim();
        if (ETIKET.matcher(s).find()) return "etiket";
        boolean a = ACIKLAMA.matcher(s).find(), b = BASLIK.matcher(s).find();
        return platform.equals("YouTube") ? b ? "baslik" : a ? "aciklama" : "" : a ? "aciklama" : b ? "baslik" : "";
    }

    /** Bazı kutular doğrudan yazmayı kabul etmez; o zaman panodan yapıştırılır. */
    void yaz(AccessibilityNodeInfo n, String m, boolean pano) {
        Bundle b = new Bundle(); b.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, m);
        if (!pano && n.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, b)) return;
        getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Metin", m));
        n.performAction(AccessibilityNodeInfo.ACTION_FOCUS);
        n.performAction(AccessibilityNodeInfo.ACTION_PASTE);
    }

    /** Ekranda ne olduğu, sebebi bulunsun diye telefonda saklanır; hiçbir yere gönderilmez. */
    void kayit(String bas, List<Oge> L) {
        StringBuilder s = new StringBuilder(platform + ": " + bas + "\n");
        for (Oge o : L) if (s.length() < 5000 && (!o.m.isEmpty() || o.n.isClickable() || o.n.isCheckable())) s.append(o.r.toShortString()).append(o.n.isClickable() ? " D" : "").append(o.n.isLongClickable() ? " U" : "").append(o.n.isEditable() ? " Y" : "").append(o.n.isCheckable() ? o.n.isChecked() ? " +" : " -" : "").append(' ').append(o.n.getViewIdResourceName()).append(' ').append(o.m.length() > 40 ? o.m.substring(0, 40) : o.m).append('\n');
        String e = Alarm.kutu(this).getString("dokunKayit", "");
        Alarm.kutu(this).edit().putString("dokunKayit", s + "\n" + (e.length() > 10000 ? e.substring(0, 10000) : e)).apply();
    }

    /** Elle seçime dön. */
    void olmadi(List<Oge> L) {
        kayit(hedef.get(0) + " adım " + adim + " deneme " + deneme + " tur " + tur, L);
        Serit.goster(this, ad, aktar, false, true);
    }
}
