package tr.sneyver.paylasim;

import java.util.*;

/** Ekran resminde bilinen yazıları bulur. YouTube bazı pencerelerini erişilebilirliğe göstermiyor; adı aranan kanal o zaman resimden bulunur. Yalnız verilen sözcükleri tanır, genel yazı okumaz. */
class Goz {
    static final int BOY = 24, B = 3;   // karşılaştırma yüksekliği; kenar aranırken 3x3 nokta bir sayılır

    static class Sablon { String m; float[][] a; float[] p; int w; float oran; }
    static class Yazi { String m; int x0, y0, x1, y1; float n; }

    /** m: bulununca bildirilecek ad; cizim: yazının 0-1 arası resmi */
    static Sablon sablon(String m, float[][] cizim) {
        Sablon s = new Sablon(); s.m = m; s.a = sik(cizim); s.oran = s.a[0].length / (float) s.a.length; s.w = Math.max(8, Math.round(BOY * s.oran)); s.p = olcekle(s.a, s.w);
        return s;
    }

    static List<Yazi> bul(int[] g, int W, int H, List<Sablon> S) {
        List<Yazi> O = new ArrayList<>();
        for (int[] k : satirlar(g, W, H)) {
            int w = k[2] - k[0], h = k[3] - k[1];
            int[] kenar = new int[2 * w];
            for (int x = 0; x < w; x++) { kenar[x] = g[k[1] * W + k[0] + x]; kenar[w + x] = g[(k[3] - 1) * W + k[0] + x]; }
            Arrays.sort(kenar);
            int zemin = kenar[w], en = 0;
            for (int y = k[1]; y < k[3]; y++) for (int x = k[0]; x < k[2]; x++) en = Math.max(en, Math.abs(g[y * W + x] - zemin));
            if (en < 50) continue;
            float[][] c = new float[h][w];
            for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) c[y][x] = Math.abs(g[(k[1] + y) * W + k[0] + x] - zemin) / (float) en;
            c = sik(c);
            if (c == null || c.length < 6) continue;
            Map<String, Float> n = new HashMap<>();
            karsilastir(c, S, n);
            float[][] i = isaretsiz(c);
            if (i != null) karsilastir(i, S, n);
            String m = null; float bir = 0, iki = 0;
            for (Map.Entry<String, Float> e : n.entrySet()) if (e.getValue() > bir) { iki = bir; bir = e.getValue(); m = e.getKey(); } else iki = Math.max(iki, e.getValue());
            if (m == null || bir < (m.length() < 6 ? .85f : .78f) || bir - iki < .15f) continue;
            Yazi y = new Yazi(); y.m = m; y.n = bir; y.x0 = k[0]; y.y0 = k[1]; y.x1 = k[2]; y.y1 = k[3]; O.add(y);
        }
        return O;
    }

    static void karsilastir(float[][] c, List<Sablon> S, Map<String, Float> n) {
        float oran = c[0].length / (float) c.length;
        Map<Integer, float[]> olcekli = new HashMap<>();
        for (Sablon s : S) {
            float r = oran / s.oran;
            if (r < .84f || r > 1.19f) continue;
            float[] a = olcekli.get(s.w);
            if (a == null) olcekli.put(s.w, a = olcekle(c, s.w));
            n.merge(s.m, benzer(a, s.p), Math::max);
        }
    }

    /** Baştaki yuvarlak seçim işareti ya da simge olmadan satır: ilk parça kareye yakınsa atılır. */
    static float[][] isaretsiz(float[][] c) {
        int H = c.length, W = c[0].length, bos = 0;
        for (int x = 0; x < W && x < H * 2; x++) {
            boolean dolu = false;
            for (float[] y : c) if (y[x] > .35f) { dolu = true; break; }
            if (dolu) bos = 0;
            else if (++bos > H * .15f) {
                int en = x - bos + 1;
                if (en < H * .7f || W - x < H) return null;
                float[][] k = new float[H][];
                for (int y = 0; y < H; y++) k[y] = Arrays.copyOfRange(c[y], x, W);
                return sik(k);
            }
        }
        return null;
    }

    /** Yazı satırı olabilecek kutular: {sol, üst, sağ, alt} */
    static List<int[]> satirlar(int[] g, int W, int H) {
        int w = W / B, h = H / B, k = Math.max(2, Math.round(W * .0095f / B));
        boolean[] m = new boolean[w * h], M = new boolean[w * h];
        for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
            int az = 255, cok = 0;
            for (int i = 0; i < B; i++) for (int j = 0; j < B; j++) { int v = g[(y * B + i) * W + x * B + j]; az = Math.min(az, v); cok = Math.max(cok, v); }
            m[y * w + x] = cok - az > 45;
        }
        for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) if (m[y * w + x]) for (int i = Math.max(0, x - k); i <= Math.min(w - 1, x + k); i++) M[y * w + i] = true;   // harf ve sözcük araları kapansın
        List<int[]> O = new ArrayList<>(); int[] q = new int[w * h];
        for (int s = 0; s < M.length; s++) {
            if (!M[s]) continue;
            int bas = 0, son = 0, ust = h, alt = 0, sol = w, sag = 0;
            q[son++] = s; M[s] = false;
            while (bas < son) {
                int p = q[bas++], y = p / w, x = p % w;
                ust = Math.min(ust, y); alt = Math.max(alt, y); sol = Math.min(sol, x); sag = Math.max(sag, x);
                for (int i = Math.max(0, y - 1); i <= Math.min(h - 1, y + 1); i++) for (int j = Math.max(0, x - 1); j <= Math.min(w - 1, x + 1); j++) if (M[i * w + j]) { M[i * w + j] = false; q[son++] = i * w + j; }
            }
            int yuk = (alt - ust + 1) * B;
            if (yuk > W * .018 && yuk < W * .075 && (sag - sol + 1) * B > yuk * 1.2) O.add(new int[]{Math.max(0, sol * B - 3), Math.max(0, ust * B - 3), Math.min(W, (sag + 1) * B + 3), Math.min(H, (alt + 1) * B + 3)});
        }
        return O;
    }

    /** Boş kenarları atar. */
    static float[][] sik(float[][] a) {
        int ust = a.length, alt = -1, sol = a[0].length, sag = -1;
        for (int y = 0; y < a.length; y++) for (int x = 0; x < a[0].length; x++) if (a[y][x] > .35f) { ust = Math.min(ust, y); alt = Math.max(alt, y); sol = Math.min(sol, x); sag = Math.max(sag, x); }
        if (alt < 0) return null;
        float[][] c = new float[alt - ust + 1][];
        for (int y = ust; y <= alt; y++) c[y - ust] = Arrays.copyOfRange(a[y], sol, sag + 1);
        return c;
    }

    /** w x BOY'a alan ortalamasıyla küçültür ya da büyütür. */
    static float[] olcekle(float[][] a, int w) {
        int H = a.length, W = a[0].length; float[] c = new float[w * BOY];
        for (int y = 0; y < BOY; y++) for (int x = 0; x < w; x++) {
            float y0 = y * H / (float) BOY, y1 = (y + 1) * H / (float) BOY, x0 = x * W / (float) w, x1 = (x + 1) * W / (float) w, t = 0, alan = 0;
            for (int i = (int) y0; i < H && i < y1; i++) for (int j = (int) x0; j < W && j < x1; j++) {
                float p = (Math.min(y1, i + 1) - Math.max(y0, i)) * (Math.min(x1, j + 1) - Math.max(x0, j)); t += a[i][j] * p; alan += p;
            }
            c[y * w + x] = t / alan;
        }
        return c;
    }

    static float benzer(float[] a, float[] b) {
        double oa = 0, ob = 0, ab = 0, aa = 0, bb = 0;
        for (int i = 0; i < a.length; i++) { oa += a[i]; ob += b[i]; }
        oa /= a.length; ob /= a.length;
        for (int i = 0; i < a.length; i++) { double x = a[i] - oa, y = b[i] - ob; ab += x * y; aa += x * x; bb += y * y; }
        return (float) (ab / Math.sqrt(aa * bb + 1e-9));
    }
}
