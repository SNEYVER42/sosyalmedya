package sahte;
import android.app.*; import android.content.*; import android.net.Uri; import android.os.Bundle; import android.util.Log; import android.widget.TextView;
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
    TextView t = new TextView(this); t.setTextSize(30); t.setPadding(60, 300, 60, 60); t.setText("Sahte Instagram\n\nAçık hesap:\n" + k.getString("h", "yok")); setContentView(t);
  }
}
