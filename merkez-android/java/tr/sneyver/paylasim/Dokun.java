package tr.sneyver.paylasim;

import android.accessibilityservice.*;
import android.content.*;
import android.graphics.*;
import android.hardware.HardwareBuffer;
import android.os.*;
import android.provider.Settings;
import android.view.accessibility.*;
import android.view.inputmethod.SurroundingText;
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
        IPUCU = Pattern.compile("^(bir )?(açıklama|başlık) (yaz|ekle)|(başlık|açıklama) ekleyin|^(write|add) a? ?(caption|description|title)|^(gönderini|videonu) (açıkla|anlat)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        ILERI = Pattern.compile("^([iİ]ler[iİ]|sonrak[iİ]|next)$", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        AI = Pattern.compile("(\\b(AI|YZ)\\b|yapay zek).*(etiket|label|içeri|content|kullan|değiştir|oluştur|üret|ürün)|(değiştirilmiş|sentetik|altered).*(içeri|content)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        DAHA = Pattern.compile("^(daha fazla$|more$|daha fazla seçenek|diğer seçenekler|more options|daha fazla göster|show more|gelişmiş ayarlar|advanced settings)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        ONAY = Pattern.compile("^(aç|etkinleştir|turn on|tamam|anladım|got it|ok|evet|yes)$", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        BITTI = Pattern.compile("^(tamam|bitti|kapat|done|ok|close)$", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        HATA = Pattern.compile("kaydedilemi|bir sorun oluştu|something went wrong|can.t save", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        FORM = Pattern.compile("^(ayrıntı ekle|add details)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        YZ = Pattern.compile("^yapay zek[aâ] kullanımı$", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        EVET = Pattern.compile("^evet$", Pattern.CASE_INSENSITIVE), HAYIR = Pattern.compile("^hay[ıi]r$", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE), KITLESEC = Pattern.compile("^(evet|hayır), çocuklara özel", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        KITLE = Pattern.compile("^(kitleyi seç|select audience)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        COCUK = Pattern.compile("^(evet|yes).*(çocuk|kids)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE), COCUKDEGIL = Pattern.compile("^(hayır|no).*(çocuk|kids)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        KAPAK = Pattern.compile("^(kapağı düzenle|önizleme|edit cover|preview)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE), KISI = Pattern.compile("^(kişileri etiketle|tag people)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        GOSTERIM = Pattern.compile("(?:görüntül|view|play)\\D*([\\d.,]*\\d ?(?:Mn|bin|[BKM])?)(?![\\p{L}\\d])", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        PAYLAS = Pattern.compile("^(paylaş|share|post|gönder|yayınla|publish|yükle|upload|shorts.*yükle|upload short)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        SAYI = Pattern.compile("^[\\d.,]+ ?(B|Mn|K|M|bin)?$"),
        KENDI = Pattern.compile("^(profili düzenle|düzenle|edit profile|edit|hesap değiştir|hesabı değiştir|switch accounts?|kanalı görüntüle|view channel)\\b|kanalı görüntüle|view channel|profesyonel pano|professional dashboard|tiktok studio", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE),
        SEKME = Pattern.compile("^(profil|profile|siz|sen|you)(\\b|$)", Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    static final String AYAR_DEGIL = "Bu video \"çocuklara özel değil\" olarak ayarlandı", AYAR_COCUK = "Bu video \"çocuklara özel\" olarak ayarlandı";

    static class Oge { AccessibilityNodeInfo n; String m; Rect r = new Rect(); boolean goz; }   // goz: ekran resminden bulundu, düğümü boş

    final Handler h = new Handler(Looper.getMainLooper());
    String paket, platform, ad, hesap, aciklama = "";
    List<String> hedef;
    final List<List<String>> bilinen = new ArrayList<>();
    Intent aktar;
    android.view.View serit;
    final Set<String> onceki = new HashSet<>();   // liste açılmadan önce ekranda olanlar: liste ancak yeni gelen satırlarda aranır
    boolean menuAcildi, ayarAcildi, secildi, okundu, form, tiklandi, dahaAcildi, dokunuldu;
    boolean ai;   // yapay zekâ etiketi henüz açılmadı
    int aiDenetim, aiAcik, ileri, ekBekle, kitle, aiTik, aiKaydir, aiGeri, aiBekle, saglam;
    android.view.inputmethod.EditorInfo kutuBilgi; long kutuT;
    List<String> metinler = List.of();   // bu paylaşımın bütün metinleri
    boolean yari, ozellik, yzGordu, aiSaglam;   // aiSaglam: TikTok anahtarı pencere yeniden açılınca da açık görüldü   // yari: form korumalı, kutuya kullanıcı dokunur, metni biz yazarız; ozellik: yapay zekâ sayfası açıldı
    String aiNot = "", yanlis = "", iz = "";   // aiNot: kullanıcıya kalan iş; iz: sorun kaydı için geçilen adımlar
    int adim, deneme, tur, kaydir, geri;
    long basladi, t, geriT, ileriGor;
    List<Oge> goz = List.of();   // son ekran resminde bulunan yazılar (yalnız YouTube)
    List<Goz.Sablon> sablon;
    long gozT, gozIste, gozBekle; boolean gozSuruyor, gozlu;   // gozlu: bu ekranlarda düğümlerde olmayan yazı resimden bulundu;  gozT: son resmin çekildiği an; gozBekle: dokunmadan sonra ekran yerleşsin
    final java.util.concurrent.ExecutorService arka = java.util.concurrent.Executors.newSingleThreadExecutor();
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
        h.removeCallbacksAndMessages(null); Serit.bilgi(this, null);
        String[] x = hesap.split("\\|");
        this.paket = paket; this.hesap = hesap; platform = x[0]; this.ad = ad; this.aktar = aktar; hedef = null; bilinen.clear();
        JSONArray l = Gecis.hesaplar(this);
        for (int i = 0; i < l.length(); i++) {
            JSONObject o = l.optJSONObject(i), k = o == null ? null : o.optJSONObject("k");
            if (k == null || !k.has(platform)) continue;
            List<String> a = platform.equals("Instagram") ? List.of(k.optString(platform)) : List.of(k.optString(platform), o.optString("ad"), o.optString("g", o.optString("ad")));   // TikTok ve YouTube listesinde görünen ad da yazar; g: YouTube'daki yazılışı
            bilinen.add(a);
            if (o.optString("id").equals(x[1])) hedef = a;
        }
        sablon = null; goz = List.of(); gozT = gozBekle = 0; gozlu = false;
        Intent a = getPackageManager().getLaunchIntentForPackage(paket);
        if (a == null || hedef == null) { Serit.goster(this, ad, aktar, false, true); return; }
        startActivity(a.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK));   // hep aynı yerden başlasın: ana ekran
        Serit.goster(this, ad, aktar, true, true);
        serit = Serit.acik;
        adim = deneme = tur = kaydir = 0; secildi = okundu = dokunuldu = false; iz = ""; basladi = t = geriT = SystemClock.uptimeMillis();
        h.postDelayed(this::tik, 1000);
    }

    void tik() {
        if (serit != Serit.acik) return;   // Durdur'a basıldı ya da yeni paylaşım başladı
        gozBak();
        List<Oge> L = ekran();
        try { if (ilerle(L)) return; } catch (RuntimeException e) { }   // ekran o an değişebilir; sonraki adımda yeniden okunur
        if (SystemClock.uptimeMillis() - basladi > (platform.equals("Instagram") ? 25000 : platform.equals("YouTube") ? 35000 : 45000)) { olmadi(L); return; }
        h.postDelayed(this::tik, TIK);
    }

    void gec(int a) { iz += a + "@" + (SystemClock.uptimeMillis() - basladi) / 100 + " "; adim = a; t = SystemClock.uptimeMillis(); }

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
            boolean acik = L.stream().anyMatch(o -> EKLE.matcher(o.m).find());
            if (!acik && gozT > 0 && (gozT < t + 1500 || gozT < gozBekle)) { if (gecen > 9000) { secildi = false; gec(0); } return false; }   // liste resimde görünüyordu: kapandığı da son dokunmadan sonraki resimden anlaşılır
            if (gecen > 2500 && !acik) { Serit.simdi.run(); return true; }
            if (gecen > 2000 && acik && !dokunuldu) { dokunuldu = true; L.stream().filter(o -> esit(o.m, hedef)).reduce((x, y) -> y).ifPresent(o -> dokun(o.r, 60)); }   // satır komutla açılmadıysa parmak gibi dokun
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

    boolean kaydir(List<Oge> L) { return kaydir(L, AccessibilityNodeInfo.ACTION_SCROLL_FORWARD); }
    boolean kaydir(List<Oge> L, int yon) {
        int en = getResources().getDisplayMetrics().heightPixels / 8;   // konum önerileri gibi yatay şeritler kaydırılmaz
        for (int i = L.size() - 1; i >= 0; i--) if (L.get(i).n.isScrollable() && !L.get(i).n.isEditable() && L.get(i).r.height() > en && L.get(i).n.performAction(yon)) { eskidi(); return true; }
        if (!gozlu) return false;   // kaydırılacak liste okunamıyor: parmak gibi kaydır
        int W = getResources().getDisplayMetrics().widthPixels, B = getResources().getDisplayMetrics().heightPixels; boolean asagi = yon == AccessibilityNodeInfo.ACTION_SCROLL_FORWARD;
        Path p = new Path(); p.moveTo(W * .5f, B * (asagi ? .7f : .4f)); p.lineTo(W * .5f, B * (asagi ? .4f : .7f)); eskidi();
        return dispatchGesture(new GestureDescription.Builder().addStroke(new GestureDescription.StrokeDescription(p, 0, 400)).build(), null, null);
    }

    boolean ustte(List<Oge> L, int boy) {
        if (ilk(L, EKLE) != null) return false;   // hesap listesi açıkken adlar kimin profilinde olduğumuzu göstermez
        double s = platform.equals("Instagram") ? .15 : platform.equals("YouTube") ? .3 : .45;   // Instagram'da ad en tepede; biyografideki başka hesap adı, YouTube'da geçmişteki video adları karışmasın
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
        ArrayDeque<AccessibilityNodeInfo> q = new ArrayDeque<>();
        if (Build.VERSION.SDK_INT >= 33) clearCache();   // eskimiş ekran okunmasın
        if (platform.equals("YouTube")) for (AccessibilityWindowInfo w : getWindows()) bizim(w.getRoot(), q);   // hesap listesi ayrı pencerede açılıyor, etkin pencere profil kalıyor; üstteki en sona girer
        if (q.isEmpty()) bizim(getRootInActiveWindow(), q);
        while (!q.isEmpty() && L.size() < 1500) {
            Oge o = new Oge(); o.n = q.poll();
            if (!o.n.isVisibleToUser()) continue;
            CharSequence m = o.n.getText(), d = o.n.getContentDescription();
            o.m = m != null && m.length() > 0 ? m.toString() : d == null ? "" : d.toString();
            o.n.getBoundsInScreen(o.r);
            L.add(o);
            for (int i = 0; i < o.n.getChildCount(); i++) { AccessibilityNodeInfo c = o.n.getChild(i); if (c != null) q.add(c); }
        }
        if (platform.equals("YouTube")) for (Oge g : goz) if (L.stream().noneMatch(o -> !o.goz && !o.m.isEmpty() && Rect.intersects(o.r, g.r) && o.m.toLowerCase(Locale.ROOT).startsWith(g.m.toLowerCase(Locale.ROOT)))) { L.add(g); gozlu = true; }
        return L;
    }

    /** YouTube bazı pencerelerini erişilebilirliğe göstermiyor: ekran resmi çekilir, bilinen yazılar içinde aranır. Resim telefonda kalır, saklanmaz. Başka uygulama açıkken çekilmez. */
    void gozBak() {
        long simdi = SystemClock.uptimeMillis();
        if (Build.VERSION.SDK_INT < 30 || !platform.equals("YouTube") || gozSuruyor && simdi - gozIste < 5000 || simdi < gozBekle || simdi - gozIste < 1050) return;
        AccessibilityNodeInfo k = getRootInActiveWindow();
        if (k != null && !paket.contentEquals(k.getPackageName() == null ? "" : k.getPackageName())) { goz = List.of(); return; }
        gozSuruyor = true; gozIste = simdi;
        takeScreenshot(android.view.Display.DEFAULT_DISPLAY, arka, new TakeScreenshotCallback() {
            @Override public void onSuccess(ScreenshotResult s) {
                List<Oge> G = new ArrayList<>();
                try (HardwareBuffer b = s.getHardwareBuffer()) {
                    if (sablon == null) sablon = sablonlar();
                    Bitmap r = Bitmap.wrapHardwareBuffer(b, s.getColorSpace()).copy(Bitmap.Config.ARGB_8888, false);
                    int W = r.getWidth(), H = r.getHeight(); int[] g = new int[W * H];
                    r.getPixels(g, 0, W, 0, 0, W, H); r.recycle();
                    for (int i = 0; i < g.length; i++) g[i] = ((g[i] >> 16 & 255) * 77 + (g[i] >> 8 & 255) * 150 + (g[i] & 255) * 29) >> 8;
                    for (Goz.Yazi y : Goz.bul(g, W, H, sablon)) { Oge o = new Oge(); o.goz = true; o.n = new AccessibilityNodeInfo(); o.m = y.m; o.r = new Rect(y.x0, y.y0, y.x1, y.y1); G.add(o); }
                } catch (RuntimeException e) { iz += "resim:" + e.getClass().getSimpleName() + " "; }
                h.post(() -> { gozSuruyor = false; if (simdi >= gozBekle) { goz = G; gozT = simdi; } });   // arada dokunulduysa resim eskidi
            }
            @Override public void onFailure(int kod) { h.post(() -> { gozSuruyor = false; goz = List.of(); if (!iz.contains("resimYok" + kod)) iz += "resimYok" + kod + " "; }); }
        });
    }

    List<Goz.Sablon> sablonlar() {
        Set<String> m = new LinkedHashSet<>(List.of("Hesap ekle", "Ayrıntı ekleme", "Shorts videonuza başlık ekleyin", "Kitleyi seçin", "Daha fazla göster", "Shorts videosu yükle", "Açıklama ekle", "Açıklama ekleyin", "Etiket ekle", "Değiştirilmiş içerik", "Yapay zeka kullanımı", "Yapay zeka kullanımı, Etiketler", "Etiketler", "Etiket ekleyin", "Hayır", AYAR_DEGIL, AYAR_COCUK, "Herkese açık", "Hayır, çocuklara özel değil", "Evet, çocuklara özel", "Evet", "İleri", "Sonraki", "Bitti", "Tamam"));
        for (List<String> a : bilinen) { m.add("@" + a.get(0)); m.addAll(a.subList(1, a.size())); }
        List<Goz.Sablon> S = new ArrayList<>();
        for (int f : new int[]{R.font.roboto, R.font.roboto_kalin}) {
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); p.setTypeface(getResources().getFont(f)); p.setTextSize(60); p.setColor(-1);
            for (String x : m) {
                int w = (int) p.measureText(x) + 40; Bitmap b = Bitmap.createBitmap(w, 120, Bitmap.Config.ARGB_8888); new Canvas(b).drawText(x, 20, 80, p);
                int[] g = new int[w * 120]; b.getPixels(g, 0, w, 0, 0, w, 120); b.recycle();
                float[][] c = new float[120][w]; for (int i = 0; i < g.length; i++) c[i / w][i % w] = (g[i] >>> 24) / 255f;
                S.add(Goz.sablon(x, c));
            }
        }
        return S;
    }

    void geriBas() { eskidi(); performGlobalAction(GLOBAL_ACTION_BACK); }

    /** Dokunulan ekran değişir: eski resme güvenilmez. */
    void eskidi() { goz = List.of(); gozBekle = SystemClock.uptimeMillis() + 500; }

    void bizim(AccessibilityNodeInfo k, ArrayDeque<AccessibilityNodeInfo> q) { if (k != null && paket.contentEquals(k.getPackageName() == null ? "" : k.getPackageName())) q.addFirst(k); }

    void bas(Oge o) {
        if (PAYLAS.matcher(o.m).find()) return;   // paylaşmak hep kullanıcıya kalır
        if (o.goz) { iz += "resim "; dokun(o.r, 60); return; }
        eskidi();
        for (AccessibilityNodeInfo n = o.n; n != null; n = n.getParent()) if (n.isClickable()) { if (n.performAction(AccessibilityNodeInfo.ACTION_CLICK)) return; break; }
        dokun(o.r, 60);
    }
    boolean uzunBas(Oge o) {
        for (AccessibilityNodeInfo n = o.n; n != null; n = n.getParent()) if (n.isLongClickable()) return n.performAction(AccessibilityNodeInfo.ACTION_LONG_CLICK);
        return false;
    }
    void dokun(Rect r, int ms) {
        for (Oge o : ekran()) if (PAYLAS.matcher(o.m).find()) {   // parmak hareketi de paylaş düğmesine denk gelemez
            Rect p = new Rect(o.r); AccessibilityNodeInfo n = o.goz ? null : o.n;
            if (o.goz) p.set(0, p.top - p.height() * 2, getResources().getDisplayMetrics().widthPixels, p.bottom + p.height() * 2);
            while (n != null && !n.isClickable()) n = n.getParent();
            if (n != null) n.getBoundsInScreen(p);
            if (p.contains(r.centerX(), r.centerY())) return;
        }
        Path p = new Path(); p.moveTo(Math.max(1, r.centerX()), Math.max(1, r.centerY()));
        eskidi();
        dispatchGesture(new GestureDescription.Builder().addStroke(new GestureDescription.StrokeDescription(p, 0, ms)).build(), null, null);
    }

    /** Instagram profilindeki izlenmeler. Izgarada yoksa Reels sekmesine geçip bir kez daha bakar; true = devam et. */
    boolean oku(List<Oge> L, int boy) {
        if (!platform.equals("Instagram") || okundu && SystemClock.uptimeMillis() - t > 2600) return true;
        List<Oge> S = new ArrayList<>();
        for (Oge o : L) if (String.valueOf(o.n.getViewIdResourceName()).endsWith("preview_clip_thumbnail")) {   // sayı alttaki çubuğun arkasında kalsa da resmin açıklamasında yazıyor
            Matcher g = GOSTERIM.matcher(o.m); if (g.find()) { Oge x = new Oge(); x.n = o.n; x.m = g.group(1); x.r = o.r; S.add(x); }
        }
        if (S.size() < 3) { S.clear(); for (Oge o : L) if (o.r.centerY() > boy * .35 && SAYI.matcher(o.m.trim()).find()) S.add(o); }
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
        yazilacak.clear(); denendi.clear(); geri = ileri = ekBekle = kitle = aiTik = aiKaydir = aiGeri = aiBekle = saglam = 0; aiNot = yanlis = iz = ""; form = tiklandi = dahaAcildi = yari = ozellik = yzGordu = false; aiSaglam = false; aiDenetim = aiAcik = 0; Serit.bilgi(this, null); ai = true; ileriGor = 0; t = SystemClock.uptimeMillis();
        String m = i.getStringExtra(Intent.EXTRA_TEXT), b = i.getStringExtra(Intent.EXTRA_TITLE), e = i.getStringExtra("etiket");
        aciklama = m == null ? "" : m;
        if (platform.equals("YouTube") && b != null && !b.isEmpty()) yazilacak.put("baslik", b);
        if (m != null && !m.isEmpty()) yazilacak.put("aciklama", m);
        if (platform.equals("YouTube") && e != null && !e.isEmpty()) yazilacak.put("etiket", e);
        metinler = List.copyOf(yazilacak.values());
        basladi = SystemClock.uptimeMillis();
        h.postDelayed(this::doldurTik, 1500);
    }

    void doldurTik() {
        if (SystemClock.uptimeMillis() - basladi > DOLDUR) { Serit.bilgi(this, null); return; }
        try {
            gozBak();
            List<Oge> L = ekran();
            if (L.isEmpty() && SystemClock.uptimeMillis() - basladi > 15000 && denendi.put("boşEkran", 1) == null) kayit("ekran okunamıyor " + iz, L);
            if (yari) { if (yariAdim(L)) return; }
            else if (!yazilacak.isEmpty() || geri > 0 || ai || aiGeri > 0) { saglam = 0; doldurAdim(L); }
            else if (!L.isEmpty() && tamam(L)) return;
        } catch (RuntimeException e) { }
        h.postDelayed(this::doldurTik, 900);
    }

    /** Metin gerçekten yerinde mi, son kez bakılır: uygulama formu yeniden çizince yazı silinebiliyor. */
    boolean tamam(List<Oge> L) {
        boolean yt = platform.equals("YouTube"), yazilamadi = denendi.containsKey("yazılamadı");
        if (!yt && klavye() && denendi.merge("klavye", 1, Integer::sum) < 4) { geriBas(); return false; }
        boolean bos = !yt && !aciklama.isEmpty() && L.stream().anyMatch(o -> o.n.isEditable() ? kutu(o).equals("aciklama") && bos(o) : IPUCU.matcher(o.m).find() && o.m.length() < 60);
        if (bos && !yazilamadi) { yazilacak.put("aciklama", aciklama); iz += "silinmiş "; return false; }
        if (!yt && ilk(L, PAYLAS) == null && ilk(L, BITTI) != null && denendi.merge("bitti", 1, Integer::sum) < 3) { bas(ilk(L, BITTI)); return false; }
        if (++saglam < 2) return false;
        String m = yanlis + (yazilamadi ? "Metin yazılamadı: açıklamaya basılı tut, yapıştır. " : "") + (denendi.containsKey("başlıkYok") ? "Başlığı sen yaz. " : "") + aiNot;
        kayit("bitti " + iz + m, L);
        Toast.makeText(this, m.isEmpty() ? "Hazır. Kontrol et, sonra paylaş." : m, Toast.LENGTH_LONG).show();
        return true;
    }

    /** Her seferinde tek iş: ileri, yapay zekâ etiketi, metin (YouTube'da önce metin). Etiket açılınca form yeniden çizilebildiği için metin sona kalır. Paylaş'a hiç basmaz. */
    void doldurAdim(List<Oge> L) {
        if (L.isEmpty()) return;
        boolean yt = platform.equals("YouTube");
        if (yt && gozlu && gozT < gozBekle && SystemClock.uptimeMillis() - gozBekle < 5000) return;   // karar hep son dokunmadan sonra çekilen resme göre verilir
        List<Oge> K = new ArrayList<>(); for (Oge o : L) if (o.n.isEditable()) K.add(o);
        if (geri > 0) {   // YouTube'da açıklama ayrı sayfada yazılır; yazınca geri dönülür (ilk geri klavyeyi kapatabilir)
            if ((K.stream().anyMatch(o -> kutu(o).equals("aciklama")) || gozlu && !formda(L)) && geri++ < 4) geriBas(); else geri = 0;
            return;
        }
        if (L.stream().anyMatch(o -> !o.n.isEditable() && (IPUCU.matcher(o.m).find() || etiketMi(o))) || K.stream().anyMatch(o -> !kutu(o).isEmpty()) || ilk(L, yt ? FORM : KISI) != null) form = true;
        Oge tmm = ilk(L, HATA) == null ? null : ilk(L, BITTI);
        if (tmm != null && denendi.merge("hata", 1, Integer::sum) < 6) { iz += "hata "; bas(tmm); ekBekle += 4000; ileri = 0; t = SystemClock.uptimeMillis(); return; }   // video hazır olmadan ileri gidilmiş: kapat, daha uzun bekle
        if (!form) {   // düzenleme ekranı: paylaşım formuna geç
            long simdi = SystemClock.uptimeMillis();
            if (simdi - basladi > 15000 && denendi.put("form", 1) == null) kayit("paylaşım formu gelmedi", L);
            Oge i = ilk(L, ILERI);
            if (i == null && yt && (simdi - t > 6000)) i = ytIleri(L);
            if (i == null || ileri > 7) return;
            if (ileriGor == 0) { ileriGor = t = simdi; return; }
            if (simdi - t < (platform.equals("Instagram") ? 6000 : 3000) + ekBekle) return;   // Instagram videoyu hazırlamadan ileri gidilince "Taslak kaydedilemiyor" diyor
            iz += "ileri "; if (ileri++ % 2 == 0) bas(i); else dokun(i.r, 60);
            t = simdi;
            return;
        }
        if (denendi.put("ilkForm", 1) == null) kayit("form " + iz, L);
        if (yt && !denendi.containsKey("kanal") && hedef != null) {   // formda kanalın kullanıcı adı yazıyor: yanlış kanalsa söyle
            if (L.stream().anyMatch(o -> esit(o.m, hedef.subList(0, 1)))) denendi.put("kanal", 1);
            else if (bilinen.stream().anyMatch(a -> a != hedef && L.stream().anyMatch(o -> esit(o.m, a.subList(0, 1))))) { denendi.put("kanal", 1); yanlis = "DİKKAT: açık kanal " + ad + " değil. "; Toast.makeText(this, yanlis, Toast.LENGTH_LONG).show(); }
        }
        if (yt && K.isEmpty() && L.stream().anyMatch(o -> o.goz && (FORM.matcher(o.m).find() || IPUCU.matcher(o.m).find())) && (Build.VERSION.SDK_INT >= 36 || denendi.getOrDefault("bekle", 0) > 4)) { yari = true; return; }
        if (!yt && (ai || aiGeri > 0)) { etiketAdim(L); return; }
        boolean insta = platform.equals("Instagram"), tek = !yt && K.stream().noneMatch(o -> kutu(o).equals("aciklama"));   // TikTok bazen tek kutuya "başlık" diyor
        for (Oge o : K) {
            String k = tek && kutu(o).equals("baslik") ? "aciklama" : kutu(o), y = yazilacak.get(k);
            if (k.isEmpty() && tiklandi && K.size() == 1) y = yazilacak.get(k = "aciklama");   // açıklamaya dokununca açılan, adı yazmayan kutu
            if (y == null) continue;
            if (!bos(o)) {   // dolu kutuya dokunulmaz
                yazilacak.remove(k);
                if (yt && k.equals("aciklama") && K.size() == 1 && denendi.containsKey(k)) { geri = 1; return; }
                if (tiklandi && klavye() && denendi.merge("klavye", 1, Integer::sum) < 4) { geriBas(); return; }
                continue;
            }
            int n = denendi.merge(k, 1, Integer::sum);
            iz += k.charAt(0) + "" + n + " ";
            if (n > 6) { yazilacak.remove(k); denendi.put("yazılamadı", 1); kayit("yazılamadı", L); }
            else if (insta && n % 2 == 1) { tiklandi = true; o.n.performAction(AccessibilityNodeInfo.ACTION_FOCUS); bas(o); }   // Instagram odaklanmamış kutuya yazılanı saklamıyor
            else if (!insta && (n == 3 || n == 5)) dokun(o.r, 60);
            else if (n < 4 || klavyeYaz(y) == 0) yaz(o.n, y, n > 2);
            return;
        }
        if (yt && yazilacak.containsKey("baslik")) {   // başlık kutusu düzenlenebilir görünmüyorsa: dokun, klavye gibi yaz
            int n = denendi.merge("bekle", 1, Integer::sum);
            if (n > 9) { yazilacak.remove("baslik"); denendi.put("başlıkYok", 1); kayit("başlık kutusu yok", L); return; }
            int k = n > 1 ? klavyeYaz(yazilacak.get("baslik")) : 0;
            if (k == 2) { yazilacak.remove("baslik"); iz += "bk "; if (klavye()) geriBas(); }
            else if (k == 0 && n % 3 == 1) {
                Oge o = L.stream().filter(x -> x.m.length() < 60 && BASLIK.matcher(x.m).find()).findFirst().orElse(null);
                int W = getResources().getDisplayMetrics().widthPixels, B = getResources().getDisplayMetrics().heightPixels;
                dokun(o != null ? o.r : nokta(W * .55, B * .133), 60);
            }
            return;
        }
        if (yt && yazilacak.containsKey("aciklama") && L.stream().noneMatch(o -> o.m.length() < 60 && ACIKLAMA.matcher(o.m).find()) && !tiklandi) {   // açıklama satırı "Daha fazla göster"in altında
            Oge d = ilk(L, DAHA);
            if (d != null && denendi.merge("ytDaha", 1, Integer::sum) < 4) { if (denendi.get("ytDaha") == 2) dokun(d.r, 60); else bas(d); return; }
            if (denendi.merge("ytAşağı", 1, Integer::sum) < 4 && kaydir(L)) return;
        }
        if (tiklandi && K.isEmpty() && yazilacak.containsKey("aciklama")) {
            Oge ip = gozlu ? ilk(L, IPUCU) : null;   // kutu boş görünüyor: önce dokunulur, sonra yazılır; hâlâ boşsa yeniden
            if (ip != null) { int n = denendi.merge("kutuyaBas", 1, Integer::sum); if (n < 9 && n % 2 == 1) { dokun(ip.r, 60); return; } denendi.remove("klavye:" + yazilacak.get("aciklama")); }
            int k = klavyeYaz(yazilacak.get("aciklama"));
            if (k == 1) eskidi();
            if (k == 2) { yazilacak.remove("aciklama"); iz += "ak "; if (yt) geri = gozlu ? 1 : 0; if (klavye()) geriBas(); }
            if (k > 0) return;
        }
        if (insta && K.isEmpty() && yazilacak.containsKey("aciklama")) {   // Instagram açıklama kutusunu erişilebilirliğe hiç vermiyor: yeri kapak ile "Kişileri etiketle" arasından bulunur
            Oge alt = ilk(L, KISI); int ust = L.stream().filter(o -> KAPAK.matcher(o.m).find()).mapToInt(o -> o.r.bottom).max().orElse(0);
            if (alt != null && ust > 0 && alt.r.top > ust && L.stream().noneMatch(o -> IPUCU.matcher(o.m).find())) {
                int n = denendi.merge("parmak", 1, Integer::sum);
                if (n % 3 == 1 && n < 14) { iz += "parmak "; tiklandi = true; dokun(nokta(getResources().getDisplayMetrics().widthPixels * .4, ust + (alt.r.top - ust) * .27), 60); }
                if (n < 15) return;
            }
        }
        if (!yt && yazilacak.containsKey("aciklama") && L.stream().noneMatch(o -> !o.n.isEditable() && IPUCU.matcher(o.m).find()) && denendi.merge("yukarı", 1, Integer::sum) < 12 && kaydir(L, AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD)) return;   // etiket ararken aşağı inildi
        if (yazilacak.containsKey("aciklama") && denendi.merge("dokun", 1, Integer::sum) < 5) {   // kutu dokununca açılıyor
            for (Oge o : L) if (!o.n.isEditable() && o.m.length() < 60 && (IPUCU.matcher(o.m).find() || yt && ACIKLAMA.matcher(o.m).find())) { tiklandi = true; bas(o); return; }
            return;
        }
        if (yazilacak.remove("aciklama") != null) { denendi.put("yazılamadı", 1); kayit("açıklama kutusu yok", L); }
        yazilacak.clear();   // etiket kutusu çoğu ekranda yok, varsa yukarıda doldu
        if (yt && kitle < 9 && kitleSec(L)) return;
        etiketAdim(L);
    }

    /**
     * YouTube yükleme formu korumalı: Android 16 bu ekranda uygulamaların dokunmasını yok sayıyor. Kutuya kullanıcı dokunur, imleç gelince metni klavye gibi biz yazarız;
     * ekrandaki şerit sıradaki satırı söyler. true = bitti.
     */
    boolean yariAdim(List<Oge> L) {
        boolean formda = formda(L), klv = klavye();
        if (L.isEmpty()) { Serit.bilgi(this, null); return false; }   // başka uygulamaya geçilmiş ya da ekran henüz okunmadı
        if (geri > 0) { if (formda || geri++ > 3) geri = 0; else if (gozT >= gozBekle) geriBas(); return false; }   // açıklama yazıldı: forma dön
        String k = klv ? acikKutu(L, formda) : "", y = yazilacak.get(k);   // klavye kapalıysa açık görünen kutu önceki sayfadan kalmıştır
        if (y != null && !baskaKutu(y)) {
            int n = klavyeYaz(y);
            if (n == 2) {
                yazilacak.remove(k); iz += k + " tamam ";
                if (klv) geriBas();
                if (k.equals("aciklama")) geri = 1;
            }
            if (n > 0) { Serit.bilgi(this, null); return false; }
        }
        if (klv) { Serit.bilgi(this, null); return false; }
        boolean kukla = hesap.endsWith("|kukla"), evetHayir = ilk(L, EVET) != null && ilk(L, HAYIR) != null, ozel = !formda && !evetHayir && ilk(L, YZ) != null, taze = gozT >= gozBekle;
        if (ozel) ozellik = true;
        else if (!formda && ozellik && ilk(L, KITLESEC) == null) yzGordu = true;   // Özellikler'den açılan sayfa: Evet / Hayır
        String m;
        if (!formda && L.stream().anyMatch(o -> o.m.equals(kukla ? AYAR_COCUK : AYAR_DEGIL))) { if (taze && denendi.merge("kitleGeri", 1, Integer::sum) < 3) geriBas(); m = "Kitle tamam, geri dön"; }
        else if (!formda && ilk(L, KITLESEC) != null) m = kukla ? "“Evet, çocuklara özel”i seç" : "“Hayır, çocuklara özel değil”i seç";
        else if (ozel) {
            if (!yzGordu) m = "“Yapay zeka kullanımı”na dokun";
            else if (yazilacak.containsKey("etiket")) m = "“Etiket ekleyin”e dokun, ben yazarım";
            else { if (taze && denendi.merge("ozelGeri", 1, Integer::sum) < 3) geriBas(); m = "Özellikler tamam, geri dön"; }
        }
        else if (!formda && ozellik) m = "“Evet”i seç, geri dön";
        else if (yazilacak.containsKey("baslik")) m = "Başlık kutusuna dokun, ben yazarım";
        else if (yazilacak.containsKey("aciklama")) m = !formda ? "Kutuya dokun, ben yazarım" : L.stream().anyMatch(o -> o.m.startsWith("Daha fazla göster")) ? "“Daha fazla göster”e dokun" : "“Açıklama ekleyin”e dokun, ben yazarım";
        else if (ilk(L, KITLE) != null) m = "“Kitleyi seçin”e dokun";
        else if (!yzGordu || yazilacak.containsKey("etiket")) m = L.stream().anyMatch(o -> o.m.startsWith("Daha fazla göster")) ? "“Daha fazla göster”e dokun" : "“Yapay zeka kullanımı, Etiketler”e dokun";
        else if (!formda) m = "Geri dön";
        else { Serit.bilgi(this, null); kayit("bitti " + iz, L); Toast.makeText(this, yanlis + "Hazır. Kontrol et, sonra yükle.", Toast.LENGTH_LONG).show(); return true; }
        Serit.bilgi(this, m);
        return false;
    }

    /** İmleç, bizim başka bir metni yazdığımız kutuda mı: sayfa yanlış tanınırsa açıklama yazıldı sanılmasın. */
    boolean baskaKutu(String y) {
        SurroundingText s = getInputMethod().getCurrentInputConnection() == null ? null : getInputMethod().getCurrentInputConnection().getSurroundingText(200, 200, 0);
        return s != null && metinler.stream().anyMatch(x -> !x.equals(y) && s.getText().toString().contains(x.substring(0, Math.min(12, x.length()))) && !y.contains(x.substring(0, Math.min(12, x.length()))));
    }

    /** İmlecin olduğu kutu: önce kutunun kendi ipucundan, ipucu yoksa açık sayfadan. Tanınmayan ipucuna (konum ya da video arama) yazılmaz. */
    String acikKutu(List<Oge> L, boolean formda) {
        InputMethod g = Build.VERSION.SDK_INT < 33 ? null : getInputMethod();
        if (g == null || !g.getCurrentInputStarted() || g.getCurrentInputEditorInfo() == null) return "";
        if (kutuBilgi != g.getCurrentInputEditorInfo()) { kutuBilgi = g.getCurrentInputEditorInfo(); kutuT = SystemClock.uptimeMillis(); }
        CharSequence i = kutuBilgi.hintText;
        String s = i == null ? "" : i.toString().trim(), k;
        if (!s.isEmpty()) k = ETIKET.matcher(s).find() ? "etiket" : BASLIK.matcher(s).find() ? "baslik" : ACIKLAMA.matcher(s).find() ? "aciklama" : "";
        else if (gozT <= kutuT) return "";   // hangi sayfada olduğumuz, kutu açıldıktan sonra çekilen resimden anlaşılır
        else k = formda ? "baslik" : ozellik ? "etiket" : yazilacak.containsKey("aciklama") ? "aciklama" : "";
        if (denendi.put("kutu:" + s + k, 1) == null) iz += "kutu[" + s + "]" + k + " ";
        return k;
    }

    static Rect nokta(double x, double y) { return new Rect((int) x, (int) y, (int) x, (int) y); }

    /** YouTube'un kırpma ekranındaki ileri düğmesinde yazı olmayabilir: sağ alttaki düğme. Yükle ya da paylaş ise dokunulmaz. */
    Oge ytIleri(List<Oge> L) {
        int W = getResources().getDisplayMetrics().widthPixels, B = getResources().getDisplayMetrics().heightPixels;
        return L.stream().filter(o -> o.n.isClickable() && o.r.centerX() > W * .7 && o.r.centerY() > B * .82 && o.r.width() < W * .5 && !PAYLAS.matcher(o.m).find()).max(Comparator.comparingInt(o -> o.r.centerX() + o.r.centerY())).orElse(null);
    }

    /** "Kitleyi seçin" zorunlu alan: yalnız Kıpır Kukla çocuklara özel. true = bu adımda iş yapıldı. */
    boolean kitleSec(List<Oge> L) {
        Oge o = ilk(L, hesap.endsWith("|kukla") ? COCUK : COCUKDEGIL), k = ilk(L, KITLE);
        kitle++;
        if (o != null && denendi.put("kitleTamam", 1) == null) { iz += "kitle "; bas(o); return true; }
        if (denendi.containsKey("kitleTamam") && !formda(L)) { geriBas(); return true; }
        if (k != null && !denendi.containsKey("kitleTamam")) { bas(k); return true; }
        if (denendi.containsKey("kitleTamam") || kitle > 2) kitle = 9;
        return kitle < 9;
    }

    /** İmlecin olduğu kutuya klavye gibi yazar; kutu ekranda okunamasa da çalışır (Android 13+). 0: açık kutu yok, 1: yazıldı, birazdan bak, 2: yazı yerinde. */
    int klavyeYaz(String y) {
        if (Build.VERSION.SDK_INT < 33) return 0;
        InputMethod g = getInputMethod();
        if (g == null || !g.getCurrentInputStarted() || g.getCurrentInputConnection() == null || g.getCurrentInputEditorInfo() == null || !paket.equals(g.getCurrentInputEditorInfo().packageName)) return 0;
        SurroundingText s = g.getCurrentInputConnection().getSurroundingText(y.length() + 20, 20, 0);
        String v = s == null ? "" : s.getText().toString().trim();
        if (!v.isEmpty()) return 2;   // dolu kutuya dokunulmaz
        if (s == null && denendi.containsKey("klavye:" + y)) return 2;   // okunamıyor: ikinci kez yazılırsa metin çiftlenir
        denendi.put("klavye:" + y, 1); iz += "klavye ";
        g.getCurrentInputConnection().commitText(platform.equals("YouTube") ? y : y + " ", 1, null);
        return 1;
    }

    /** Paylaşım formunun kendisi açık, alt sayfası değil: burada geri basmak taslağı kapatır. */
    static boolean formda(List<Oge> L) { return ilk(L, PAYLAS) != null || ilk(L, FORM) != null; }

    void etiketAdim(List<Oge> L) {
        if (ai) { etiketAc(L); return; }
        if (aiGeri == 0) return;
        if (aiGeri++ > 3) { aiGeri = 0; return; }
        Oge k = platform.equals("YouTube") ? null : ilk(L, BITTI);
        if (platform.equals("TikTok") && k == null && ilk(L, PAYLAS) != null && L.stream().anyMatch(this::etiketMi) && aiGeri == 2) { dokun(nokta(getResources().getDisplayMetrics().widthPixels * .45, getResources().getDisplayMetrics().heightPixels * .067), 60); return; }   // pencere formun üstünde açıldıysa boş yere dokununca kapanır
        if (k != null && L.stream().anyMatch(this::etiketMi)) bas(k);   // seçenek penceresinin kendi kapatma düğmesi
        else if (formda(L) || L.stream().anyMatch(o -> o.n.isEditable() && kutu(o).equals("aciklama"))) {
            aiGeri = 0;
            if (platform.equals("TikTok") && aiNot.isEmpty() && aiDenetim++ < 2 && !aiSaglam) { ai = true; dahaAcildi = false; aiTik = aiKaydir = aiBekle = aiAcik = 0; iz += "denetle "; }   // pencere kapandı: bir kez daha açıp gerçekten açık mı diye bakılır
        }
        else geriBas();
    }

    boolean etiketMi(Oge o) { return !aciklama.contains(o.m) && !o.n.isEditable() && o.m.length() < 80 && !o.m.startsWith("#") && AI.matcher(o.m).find(); }

    /** Yapay zekâ etiketini açar. Instagram'da formda, TikTok'ta "Daha fazla seçenek" içinde, YouTube'da "Değiştirilmiş içerik: Evet". */
    void etiketAc(List<Oge> L) {
        int boy = getResources().getDisplayMetrics().heightPixels, en = getResources().getDisplayMetrics().widthPixels;
        boolean yt = platform.equals("YouTube"), tt = platform.equals("TikTok");
        Oge d = dahaAcildi || platform.equals("Instagram") && aiKaydir < 4 ? null : ilk(L, DAHA);
        if (tt && d != null) { bas(d); dahaAcildi = true; aiKaydir = 0; iz += "daha "; return; }   // formdaki "Yapay zekâ ile oluştur" düğmesi etiket değil
        Oge a = tt && !dahaAcildi && aiKaydir < 5 ? null : L.stream().filter(this::etiketMi).findFirst().orElse(null);
        if (!yt && a != null && a.r.centerY() > boy * (tt ? .88 : .8) && aiKaydir++ < 9 && kaydir(L)) return;   // satır alttaki düğmelerin arkasında kalmasın
        Oge s = a == null ? null : L.stream().filter(o -> (o.n.isCheckable() || String.valueOf(o.n.getClassName()).endsWith("Switch")) && Math.abs(o.r.centerY() - a.r.centerY()) < boy * .04).min(Comparator.comparingInt(o -> Math.abs(o.r.centerY() - a.r.centerY()))).orElse(null);
        Oge onay = aiTik > 0 || yt && a != null ? ilk(L, ONAY) : null;
        if (onay != null && aiTik < 6) { iz += "onay "; bas(onay); if (s == null || yt) etiketBitti(""); else aiTik++; }
        else if (s != null && s.n.isChecked()) { if (tt && aiTik > 0 && aiAcik++ < 2) return; aiAcik = 0; aiSaglam = aiTik == 0; etiketBitti(""); }   // TikTok anahtarı açıp ardından onay sorabiliyor: hemen kapatılırsa etiket kapalı kalır
        else if (aiBekle > 0) aiBekle--;
        else if (aiDenetim > 0 && a != null && s == null) etiketBitti("Yapay zekâ etiketi açık mı bak, sonra paylaş.");   // anahtar okunamıyor: denetlerken dokunmak kapatabilir
        else if (aiDenetim > 1 && s != null) bulamadi(L);
        else if (s != null) {   // önce komutla, olmadıysa parmak gibi dokun
            if (aiTik > 1) { bulamadi(L); return; }
            iz += "anahtar" + aiTik + " "; if (aiTik++ == 0) bas(s); else dokun(s.r, 60); aiBekle = 1;
        }
        else if (a != null && aiTik > 0) { if (yt) bulamadi(L); else etiketBitti("Hazır. Yapay zekâ etiketi açık mı bak, sonra paylaş."); }   // anahtarın durumu okunamıyor: ikinci kez dokunmak kapatabilir
        else if (a != null) {
            iz += "satır "; aiTik++; aiBekle = 1;
            if (yt) { bas(a); dahaAcildi = true; } else { Rect r = new Rect(a.r); r.left = r.right = (int) (en * .9); dokun(r, 60); }   // anahtar satırın sağ ucunda
        }
        else if (d != null) { bas(d); dahaAcildi = true; aiKaydir = 0; iz += "daha "; }
        else if (aiKaydir++ < 9) kaydir(L);
        else bulamadi(L);
    }
    void etiketBitti(String not) { ai = false; aiGeri = dahaAcildi || platform.equals("YouTube") ? 1 : 0; aiNot = not; }
    void bulamadi(List<Oge> L) { kayit("yapay zekâ etiketi açılamadı " + iz, L); etiketBitti("Yapay zekâ etiketini sen aç, sonra paylaş."); }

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
        if (!platform.equals("YouTube")) m += " ";   // sondaki #etiket öneri listesi açıp formu örtmesin
        Bundle b = new Bundle(); b.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, m);
        if (!pano && n.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, b)) return;
        getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Metin", m));
        n.performAction(AccessibilityNodeInfo.ACTION_FOCUS);
        n.performAction(AccessibilityNodeInfo.ACTION_PASTE);
    }

    /** Ekranda ne olduğu, sebebi bulunsun diye telefonda saklanır; hiçbir yere gönderilmez. */
    void kayit(String bas, List<Oge> L) {
        StringBuilder s = new StringBuilder(platform + ": " + bas + "\n");
        for (Oge o : L) if (s.length() < 5000 && (!o.m.isEmpty() || o.n.isClickable() || o.n.isCheckable())) s.append(o.goz ? "G " : "").append(o.r.toShortString()).append(o.n.isClickable() ? " D" : "").append(o.n.isLongClickable() ? " U" : "").append(o.n.isEditable() ? " Y" : "").append(o.n.isCheckable() ? o.n.isChecked() ? " +" : " -" : "").append(' ').append(o.n.getViewIdResourceName()).append(' ').append(o.m.length() > 70 ? o.m.substring(0, 70) : o.m).append('\n');
        String e = Alarm.kutu(this).getString("dokunKayit", "");
        Alarm.kutu(this).edit().putString("dokunKayit", s + "\n" + (e.length() > 15000 ? e.substring(0, 15000) : e)).apply();
    }

    /** Elle seçime dön. */
    void olmadi(List<Oge> L) {
        kayit(hedef.get(0) + " adım " + adim + " deneme " + deneme + " tur " + tur + " " + iz, L);
        Serit.goster(this, ad, aktar, false, true);
    }
}
