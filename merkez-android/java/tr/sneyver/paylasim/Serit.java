package tr.sneyver.paylasim;

import android.content.*;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.*;
import android.view.*;
import android.widget.*;

/** Hesap değişirken ekranda duran küçük şerit: geri sayar, sonra videoyu aktarır. Yanlış hesap açıldıysa buradan durdurulur. Hesap kendiliğinden değişmediyse saymaz, Aktar'a basılmasını bekler. */
class Serit {
    static final int SANIYE = 6;   // hesabın açılması için; "Şimdi" ile beklemeden geçilir
    static final long BEKLE = 180000;   // elle seçimde unutulan şerit ekranda kalmasın
    static View acik;
    static Runnable simdi;   // beklemeden aktar

    /** dokun: hesabı Dokun seçiyor; şerit saymaz, hesap doğrulanınca Dokun simdi'yi çağırır. */
    static void goster(Context c, String ad, Intent aktar, boolean oto, boolean dokun) {
        kapat(c);
        float d = c.getResources().getDisplayMetrics().density;
        LinearLayout l = new LinearLayout(c);
        l.setGravity(Gravity.CENTER_VERTICAL);
        l.setPadding((int) (18 * d), (int) (10 * d), (int) (10 * d), (int) (10 * d));
        GradientDrawable z = new GradientDrawable(); z.setColor(0xffffffff); z.setCornerRadius(24 * d); z.setStroke((int) (2 * d), 0xff5b45f5);
        l.setBackground(z); l.setElevation(10 * d);
        TextView y = yazi(c, ad + (oto ? " açılıyor" : " hesabını seç"), 0xff1d1b3a, 0);
        l.addView(y, new LinearLayout.LayoutParams(0, -2, 1));
        TextView dur = yazi(c, "Durdur", 0xff5f5c80, 0), git = yazi(c, "", 0xffffffff, 0xff5b45f5);
        l.addView(dur); if (!(oto && dokun)) l.addView(git);
        acik = l;
        Handler h = new Handler(Looper.getMainLooper());
        Runnable son = () -> { if (acik != l) return; try { c.startActivity(aktar); if (dokun && Dokun.ben != null) Dokun.ben.doldur(aktar); } catch (RuntimeException e) { Toast.makeText(c, "Video aktarılamadı, panelden yeniden dene.", Toast.LENGTH_LONG).show(); } h.postDelayed(() -> { if (acik == l) kapat(c); }, 700); };
        simdi = son;
        dur.setOnClickListener(v -> { h.removeCallbacksAndMessages(null); kapat(c); });
        git.setOnClickListener(v -> { h.removeCallbacksAndMessages(null); son.run(); });
        if (oto && dokun) { }
        else if (oto) {
            for (int i = 0; i < SANIYE; i++) { int k = SANIYE - i; h.postDelayed(() -> git.setText("Şimdi (" + k + ")"), i * 1000L); }
            h.postDelayed(son, SANIYE * 1000L);
        } else { git.setText("Aktar"); h.postDelayed(() -> { if (acik == l) kapat(c); }, BEKLE); }
        WindowManager.LayoutParams p = new WindowManager.LayoutParams(-1, -2, dokun ? WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY : WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE, PixelFormat.TRANSLUCENT);
        p.gravity = (oto ? Gravity.BOTTOM : Gravity.TOP) | Gravity.CENTER_HORIZONTAL; p.y = (int) ((oto ? 130 : 60) * d);   // altta sistemin pano önizlemesinin üstünde; elle seçimde hesap listesi altta açıldığı için yukarıda
        if (oto && dokun && !"com.google.android.youtube".equals(aktar.getPackage())) { p.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL; p.y = (int) (c.getResources().getDisplayMetrics().heightPixels * .22f); }   // tepedeki adın ve alttaki sekmenin üstünü örtmesin; YouTube'da liste yukarıda açıldığı için şerit altta kalır
        p.width = (int) (c.getResources().getDisplayMetrics().widthPixels * .94f);
        c.getSystemService(WindowManager.class).addView(l, p);
    }

    static TextView bilgi;

    /** Formda sıradaki işi söyleyen küçük yazı; dokunmalar altındaki ekrana geçer. null: kaldır. */
    static void bilgi(Context c, String m) {
        WindowManager w = c.getSystemService(WindowManager.class);
        if (m == null) { TextView b = bilgi; bilgi = null; if (b != null) try { w.removeView(b); } catch (IllegalArgumentException e) { } return; }
        if (bilgi != null) { if (!m.contentEquals(bilgi.getText())) bilgi.setText(m); return; }
        float d = c.getResources().getDisplayMetrics().density;
        TextView t = new TextView(c);
        t.setText(m); t.setTextColor(0xffffffff); t.setTextSize(15); t.setTypeface(null, 1); t.setGravity(Gravity.CENTER); t.setPadding((int) (16 * d), (int) (8 * d), (int) (16 * d), (int) (8 * d));
        GradientDrawable z = new GradientDrawable(); z.setColor(0xff5b45f5); z.setCornerRadius(20 * d); t.setBackground(z);
        WindowManager.LayoutParams p = new WindowManager.LayoutParams(-2, -2, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE, PixelFormat.TRANSLUCENT);
        p.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL; p.y = (int) (c.getResources().getDisplayMetrics().heightPixels * .12f);   // yükle düğmesinin hemen üstü, orada yalnız yasal yazı var
        w.addView(t, p); bilgi = t;
    }

    static TextView yazi(Context c, String m, int renk, int zemin) {
        float d = c.getResources().getDisplayMetrics().density;
        TextView t = new TextView(c);
        t.setText(m); t.setTextColor(renk); t.setTextSize(16); t.setTypeface(null, 1);
        if (zemin == 0 && renk == 0xff1d1b3a) return t;
        t.setGravity(Gravity.CENTER); t.setMinHeight((int) (48 * d)); t.setPadding((int) (14 * d), 0, (int) (14 * d), 0);
        if (zemin != 0) { GradientDrawable z = new GradientDrawable(); z.setColor(zemin); z.setCornerRadius(16 * d); t.setBackground(z); }
        return t;
    }

    static void kapat(Context c) { View v = acik; acik = null; if (v != null) try { c.getSystemService(WindowManager.class).removeView(v); } catch (IllegalArgumentException e) { } }
}
