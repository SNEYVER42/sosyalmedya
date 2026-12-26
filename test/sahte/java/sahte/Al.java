package sahte;
import android.app.Activity; import android.content.Intent; import android.net.Uri; import android.os.Bundle; import android.util.Log; import android.widget.*;
public class Al extends Activity {
  @Override protected void onCreate(Bundle b) { super.onCreate(b); Intent i = getIntent(); Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM); long n = 0;
    try (java.io.InputStream s = getContentResolver().openInputStream(u)) { byte[] t = new byte[65536]; for (int k; (k = s.read(t)) > 0; ) n += k; } catch (Exception e) { Log.e("SAHTE", "okunamadi " + e); }
    Log.i("SAHTE", getClass().getSimpleName() + " hesap=" + getSharedPreferences("s", 0).getString("h", "yok") + " uri=" + u + " boyut=" + n + " tur=" + getContentResolver().getType(u) + " metin=" + String.valueOf(i.getStringExtra(Intent.EXTRA_TEXT)).replace("\n", "|") + " baslik=" + i.getStringExtra(Intent.EXTRA_TITLE));
    b0 = getSharedPreferences("s", 0).getString("mod", "").equals("youtube"); tt = getPackageName().contains("tiktok") || getPackageName().contains("musically");
    LinearLayout l = new LinearLayout(this); l.setOrientation(1); EditText e = new EditText(this); e.setHint("Metin ekle"); l.addView(e); Button d = new Button(this); d.setText("İleri"); l.addView(d); setContentView(l); d.setOnClickListener(v -> ayrinti()); l.postDelayed(this::ayrinti, 4000); }
  boolean b0, tt; EditText bir, iki; String acik = "";
  EditText kutu(LinearLayout l, String h, String ad) { EditText e = new EditText(this); e.setHint(h); l.addView(e); e.addTextChangedListener(new android.text.TextWatcher() { public void beforeTextChanged(CharSequence s, int a, int b, int c) { } public void onTextChanged(CharSequence s, int a, int b, int c) { } public void afterTextChanged(android.text.Editable s) { Log.i("SAHTE", "KUTU " + ad + "=" + s.toString().replace("\n", "|")); if (ad.equals("aciklama")) acik = s.toString(); } }); return e; }
  void ayrinti() { LinearLayout l = new LinearLayout(this); l.setOrientation(1); l.setPadding(40, 200, 40, 40);
    if (b0) { String o = bir == null ? "" : bir.getText().toString(); bir = kutu(l, "Shorts videonuza bir başlık ekleyin", "baslik"); if (!o.isEmpty()) bir.setText(o); Button a = new Button(this); a.setText(acik.isEmpty() ? "Açıklama ekle" : acik); l.addView(a); a.setOnClickListener(v -> aciklama()); alt = false; }
    else { kutu(l, "Yorum ekle", "yorum"); kutu(l, tt ? "Açıklama ekle..." : "Açıklama yaz ve konu etiketleri ekle...", "aciklama"); }
    Button p = new Button(this); p.setText("Paylaş"); l.addView(p); p.setOnClickListener(v -> Log.i("SAHTE", "PAYLAS BASILDI")); setContentView(l); }
  boolean alt; void aciklama() { alt = true; LinearLayout l = new LinearLayout(this); l.setOrientation(1); l.setPadding(40, 200, 40, 40); kutu(l, "Açıklama ekleyin", "aciklama"); setContentView(l); Log.i("SAHTE", "aciklama sayfasi"); }
  @Override public void onBackPressed() { if (alt) { Log.i("SAHTE", "geri dondu"); ayrinti(); } else { Log.i("SAHTE", "TASLAK KAPANDI"); super.onBackPressed(); } }
}
