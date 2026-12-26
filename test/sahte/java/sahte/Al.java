package sahte;
import android.app.Activity; import android.content.Intent; import android.net.Uri; import android.os.Bundle; import android.util.Log;
public class Al extends Activity {
  @Override protected void onCreate(Bundle b) { super.onCreate(b); Intent i = getIntent(); Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM); long n = 0;
    try (java.io.InputStream s = getContentResolver().openInputStream(u)) { byte[] t = new byte[65536]; for (int k; (k = s.read(t)) > 0; ) n += k; } catch (Exception e) { Log.e("SAHTE", "okunamadi " + e); }
    Log.i("SAHTE", getClass().getSimpleName() + " hesap=" + getSharedPreferences("s", 0).getString("h", "yok") + " uri=" + u + " boyut=" + n + " tur=" + getContentResolver().getType(u) + " metin=" + String.valueOf(i.getStringExtra(Intent.EXTRA_TEXT)).replace("\n", "|") + " baslik=" + i.getStringExtra(Intent.EXTRA_TITLE)); }
}
