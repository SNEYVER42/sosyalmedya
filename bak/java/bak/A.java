package bak;
import android.accessibilityservice.*; import android.graphics.*; import android.os.*; import android.util.Log; import android.view.accessibility.*; import java.util.*;
/** Karşılaştırma: A sıradan servis (bizimki gibi), B erişilebilirlik aracı. İkisi de gördüğünü yazar. */
public class A extends AccessibilityService {
  final Handler h = new Handler(Looper.getMainLooper()); int no;
  @Override protected void onServiceConnected() { h.postDelayed(this::yaz, 1000); }
  void yaz() { try { String s = getClass().getSimpleName(); no++; if (Build.VERSION.SDK_INT >= 33) clearCache(); AccessibilityNodeInfo ak = getRootInActiveWindow();
      Log.i("BAK" + s, "#" + no + " etkin=" + (ak == null ? null : ak.getPackageName() + "/" + ak.getWindowId()));
      for (AccessibilityWindowInfo w : getWindows()) { AccessibilityNodeInfo k = w.getRoot(); Rect r = new Rect(); w.getBoundsInScreen(r); Log.i("BAK" + s, "#" + no + " PENCERE " + w.getId() + " tur=" + w.getType() + " kat=" + w.getLayer() + " " + r.toShortString() + " baslik=" + w.getTitle() + " kok=" + (k == null ? null : k.getPackageName())); if (k != null && String.valueOf(k.getPackageName()).contains("youtube")) gez(s, k, 0, w.getId()); }
    } catch (RuntimeException e) { Log.i("BAK", "hata " + e); } h.postDelayed(this::yaz, 4000); }
  void gez(String s, AccessibilityNodeInfo n, int d, int w) { if (n == null || d > 40) return; Rect r = new Rect(); n.getBoundsInScreen(r); if (n.getText() != null || n.getContentDescription() != null || n.isClickable()) Log.i("BAK" + s, "#" + no + " " + w + " " + r.toShortString() + (n.isClickable() ? " D" : "") + (n.isVisibleToUser() ? "" : " GIZLI") + (Build.VERSION.SDK_INT >= 34 && n.isAccessibilityDataSensitive() ? " HASSAS" : "") + " " + n.getClassName() + " | " + n.getText() + " | " + n.getContentDescription()); for (int i = 0; i < n.getChildCount(); i++) gez(s, n.getChild(i), d + 1, w); }
  @Override public void onAccessibilityEvent(AccessibilityEvent e) { } @Override public void onInterrupt() { }
}
