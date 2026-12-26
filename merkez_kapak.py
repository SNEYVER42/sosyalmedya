"""Paylaşım Merkezi kapakları: her videodan 3 kare yan yana -> <klasör>/<kimlik>.jpg (3 x 270x480) ve <klasör>/liste.json {kimlik: [süre, t1, t2, t3]}.
Kullanım: merkez_kapak.py <merkez-veri.json> <klasör>. Videonun yalnız gereken parçası indirilir; olan kapak yeniden yapılmaz."""
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor


def kare_zamani(sn, kz):
    son = max(0, sn - .2)
    return [round(min(son, t), 1) for t in (kz or .7, sn * .35, sn * .7)]


def yap(v, k):
    sn = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", v["u"]], text=True, timeout=120))
    T = kare_zamani(sn, v.get("kz"))
    g = [a for t in T for a in ("-ss", str(t), "-i", v["u"])]
    olcek = ";".join(f"[{i}:v]scale=270:480:force_original_aspect_ratio=increase,crop=270:480,setsar=1[a{i}]" for i in range(3))
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", *g, "-filter_complex", olcek + ";[a0][a1][a2]hstack=3", "-frames:v", "1", "-q:v", "5", f"{k}/{v['id']}.jpg"], check=True, timeout=240)
    return [round(sn, 1), *T]


def main():
    V, k = json.load(open(sys.argv[1], encoding="utf-8"))["videolar"], sys.argv[2]
    yol = f"{k}/liste.json"
    L = json.load(open(yol, encoding="utf-8")) if os.path.exists(yol) else {}
    yok = [v for v in V if "u" in v and (v["id"] not in L or not os.path.exists(f"{k}/{v['id']}.jpg"))]
    hata = 0

    def bir(v):
        for i in range(3):
            try:
                return v["id"], yap(v, k)
            except Exception as e:
                son = f"{type(e).__name__} {e}"[:200]
        print("::warning::kapak yok", v["id"], son)
        return v["id"], None
    with ThreadPoolExecutor(6) as h:
        for i, x in h.map(bir, yok):
            if x:
                L[i] = x
            else:
                hata += 1
    json.dump(L, open(yol, "w", encoding="utf-8"), separators=(",", ":"))
    print(f"::notice::kapak: {len(yok) - hata} yeni, {hata} hatalı, toplam {len(L)}")


assert kare_zamani(40, 0) == [.7, 14, 28] and kare_zamani(30, 29.95)[0] == 29.8
if __name__ == "__main__":
    main()
