package sahte;
import android.app.*; import android.content.*; import android.net.Uri; import android.os.Bundle; import android.util.Log; import android.view.*; import android.widget.*;
/** Hesap değiştiren sahte Instagram: bildirimine dokununca o hesaba geçer. --es bildir "hesap|grup|başlık|metin" bildirim atar. */
public class Ana extends Activity {
  @Override protected void onCreate(Bundle b) { super.onCreate(b); is(getIntent()); }
  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); is(i); }
  void is(Intent i) {
    SharedPreferences k = getSharedPreferences("s", 0); String h = i.getStringExtra("hesap"), n = i.getStringExtra("bildir");
    if (h != null) { k.edit().putString("h", h).commit(); Log.i("SAHTE", "hesap degisti " + h); }
    if (n != null) { String[] p = n.split("\\|"); NotificationManager m = getSystemService(NotificationManager.class);
      if (!p[1].isEmpty()) m.createNotificationChannelGroup(new NotificationChannelGroup(p[1], p[1]));
      NotificationChannel c = new NotificationChannel("k" + p[1], "Begeni", 3); if (!p[1].isEmpty()) c.setGroup(p[1]); m.createNotificationChannel(c);
      PendingIntent a = PendingIntent.getActivity(this, 0, new Intent(this, Ana.class).setData(Uri.parse("ig://" + p[0] + "/" + p[2].hashCode())).putExtra("hesap", p[0]), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
      m.notify(p[0], 1, new Notification.Builder(this, "k" + p[1]).setSmallIcon(android.R.drawable.star_on).setContentTitle(p[2]).setContentText(p[3]).setSubText(p.length > 4 ? p[4] : null).setAutoCancel(true).setContentIntent(a).build()); }
    if (i.hasExtra("temizle")) getSystemService(NotificationManager.class).cancelAll();
    if (i.hasExtra("mod")) k.edit().putString("mod", i.getStringExtra("mod")).commit();
    ciz(false);
  }
  /** Gerçek uygulamanın düzeni: akış, altta profil sekmesi, uzun basınca kayan hesap listesi. mod: "" | jest (yalnız gerçek dokunuş) | baslik (liste yalnız tepedeki addan) | acilir (önce pencere) | bozuk (liste hiç açılmaz) */
  static final String[][] H = {{"x1", "hediyecim.meg", "Hediyecim"}, {"evin", "evin.sesi", "Evin Sesi"}, {"merak", "merak.kosesi.tr", "Merak"}, {"bunu", "bunu.biliyor.musun.tr", "Bunu"}, {"anim", "animasyontarih", "Animasyon Tarih"}, {"esnaf", "esnafsokagi.ai", "Esnaf Sokağı"}, {"nur", "nuryolutr", "Nur Yolu"}, {"tutar", "ya.tutarsa.ai", "Ya Tutarsa"}, {"rnd", "randomaniatr", "Randomania"}, {"gizli", "gizli.dosya.tv", "Gizli Dosya"}};
  boolean yt() { return !getPackageName().contains("instagram"); }
  boolean youtube() { return getSharedPreferences("s", 0).getString("mod", "").startsWith("youtube"); }
  String[] acik() { String h = getSharedPreferences("s", 0).getString("h", "x1"); for (String[] x : H) if (x[0].equals(h)) return x; return H[0]; }
  TextView y(ViewGroup g, String m, int ust) { TextView t = new TextView(this); t.setText(m); t.setTextSize(18); t.setPadding(40, ust, 40, 40); g.addView(t); return t; }
  FrameLayout kok;
  void ciz(boolean profil) {
    String mod = getSharedPreferences("s", 0).getString("mod", ""); String[] a = acik();
    kok = new FrameLayout(this); kok.setBackgroundColor(-1); LinearLayout l = new LinearLayout(this); l.setOrientation(1); kok.addView(l);
    if (!profil) { y(l, "gizli.dosya.tv", 200); y(l, "Beğenenler: randomaniatr ve diğerleri", 40); y(l, "merak.kosesi.tr", 40); }
    else if (yt()) { if (youtube()) { TextView c = y(l, "Hesaplar", 80); c.setOnClickListener(v -> acilir(c)); y(l, "Premium Üyesi Ol", 200); } else { y(l, a[2], 200); y(l, "@" + a[1], 20); y(l, "Profili düzenle", 20); } }
    else { TextView t = y(l, a[1], 120); if (mod.equals("baslik")) t.setOnClickListener(v -> liste()); y(l, "Tarih ve bilgi", 100); y(l, "@gizli.dosya.tv @randomaniatr", 20); y(l, "Profili düzenle", 20); y(l, "Reels", 200).setOnClickListener(v -> { for (String n : new String[]{"43,8 B", "25", "1.600", "151"}) y(l, n, 20); }); }
    LinearLayout alt = new LinearLayout(this); alt.setBackgroundColor(0xffeeeeee); FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(-1, 200, 80); kok.addView(alt, p);
    for (String m : new String[]{"Ana Sayfa", "Ara", "Oluştur", "Reels", youtube() ? "Hesap resmi" : "Profil"}) {
      View b = new View(this); b.setContentDescription(m); alt.addView(b, new LinearLayout.LayoutParams(0, -1, 1));
      if (m.equals("Hesap resmi") || m.equals("Profil")) {
        b.setOnClickListener(v -> kok.postDelayed(() -> ciz(true), 600));
        if (mod.equals("normal") || mod.equals("acilir")) b.setOnLongClickListener(v -> { liste(); return true; });
        if (mod.equals("jest")) { GestureDetector g = new GestureDetector(this, new GestureDetector.SimpleOnGestureListener() { @Override public void onLongPress(MotionEvent e) { liste(); } }); b.setOnTouchListener((v, e) -> { g.onTouchEvent(e); return false; }); }
      } else b.setOnClickListener(v -> { });
    }
    if (profil && yt()) { TextView u = new TextView(this); u.setText("≡"); u.setTextSize(30); u.setGravity(17); if (youtube()) u.setContentDescription("Ayarlar"); kok.addView(u, new FrameLayout.LayoutParams(150, 150, 53)); u.setOnClickListener(v -> { if (youtube()) ayarlar(); else menu(); }); }
    setContentView(kok);
    if (mod.equals("acilir") && !profil) { Dialog d = new Dialog(this); d.setContentView(new TextView(this)); ((TextView) ((ViewGroup) d.findViewById(android.R.id.content)).getChildAt(0)).setText("Bildirimleri aç\n\nŞimdi değil"); d.show(); }
  }
  void acilir(View c) { LinearLayout l = new LinearLayout(this); l.setOrientation(1); l.setBackgroundColor(-1); boolean gz = getSharedPreferences("s", 0).getString("mod", "").equals("youtube-gizli"); if (gz) l.setAccessibilityDataSensitive(1); PopupWindow p = gz ? new PopupWindow(l, -1, -1, false) : new PopupWindow(l, 700, -2, false); p.setOutsideTouchable(false);   // gerçek YouTube gibi: liste ayrı pencere, etkin pencere profil kalır y(l, "Hesap değiştir", 10);
    for (String[] x : new String[][]{{"tutar", "Ya Tutarsa Ai"}, {"x1", "Mevlüt"}, {"rnd", "Randomania"}, {"nur", "NUR YOLU"}}) y(l, x[1], 10).setOnClickListener(v -> { p.dismiss(); getSharedPreferences("s", 0).edit().putString("h", x[0]).commit(); Log.i("SAHTE", "hesap degisti " + x[0]); kok.postDelayed(() -> ciz(false), 1000); });
    y(l, "Hesap ekle", 10); p.showAsDropDown(c); Log.i("SAHTE", "acilir liste"); }
  void menu() { LinearLayout l = new LinearLayout(this); l.setOrientation(1); l.setBackgroundColor(-1); y(l, "TikTok Studio", 40); y(l, "Ayarlar ve gizlilik", 40).setOnClickListener(v -> ayarlar()); kok.addView(l, new FrameLayout.LayoutParams(-1, -2, 80)); Log.i("SAHTE", "menu acildi"); }
  void ayarlar() { ScrollView s = new ScrollView(this); s.setBackgroundColor(-1); LinearLayout l = new LinearLayout(this); l.setOrientation(1); s.addView(l); y(l, youtube() ? "Ayarlar" : "Ayarlar ve gizlilik", 40); for (int i = 0; i < (youtube() ? 3 : 40); i++) y(l, "Seçenek " + i, 30).setOnClickListener(v -> Log.i("SAHTE", "yanlis satir")); y(l, "Hesap değiştir", 30).setOnClickListener(v -> liste()); y(l, "Oturumu kapat", 30).setOnClickListener(v -> Log.i("SAHTE", "yanlis satir")); kok.addView(s, new FrameLayout.LayoutParams(-1, -1)); Log.i("SAHTE", "ayarlar acildi"); }
  void liste() {
    FrameLayout o = new FrameLayout(this); o.setBackgroundColor(0x88000000); ScrollView s = new ScrollView(this); s.setBackgroundColor(-1); o.addView(s, new FrameLayout.LayoutParams(-1, 900, 80)); LinearLayout l = new LinearLayout(this); l.setOrientation(1); s.addView(l);
    for (String[] x : H) { LinearLayout r = new LinearLayout(this); r.setOrientation(1); y(r, yt() ? x[2] : x[1], 40); if (yt()) y(r, "@" + x[1], 0); r.setOnClickListener(v -> { getSharedPreferences("s", 0).edit().putString("h", x[0]).commit(); Log.i("SAHTE", "hesap degisti " + x[0]); kok.postDelayed(() -> ciz(false), 1500); }); l.addView(r); if (!yt() && x[0].equals("bunu")) y(l, "Önerilen", 40); }
    y(l, "Hesap ekle", 40); kok.addView(o); Log.i("SAHTE", "liste acildi");
  }
}
