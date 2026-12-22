"""Tüm hesapların planlı / stok özetini tek JSON'a toplar (index.html okur).
Kullanım: ozet.py <depoların klasörü> <çıktı.json>. Depolar --no-checkout klonlanır; dosyalar git'ten okunur, hiçbir şey değiştirilmez."""
import ast, csv, json, re, subprocess, sys, urllib.request
from collections import Counter
from datetime import date, datetime, timedelta, timezone

TR = timezone(timedelta(hours=3))
AYLAR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"]
# Etiketlere tıklayınca açılan hesap adresleri; adresi bilinmeyen etiket tıklanmaz
ADRES = {
    "Merak Köşesi": {"Instagram": "https://www.instagram.com/merak.kosesi.tr/"},
    "Bunu Biliyor musun": {"Instagram": "https://www.instagram.com/bunu.biliyor.musun.tr/"},
    "Gizli Dosya": {"Instagram": "https://www.instagram.com/gizli.dosya.tv/"},
    "Randomania": {"Instagram": "https://www.instagram.com/randomaniatr/", "TikTok": "https://www.tiktok.com/@randomaniatr", "YouTube": "https://www.youtube.com/@randomania_tr/shorts"},
    "Animasyon Tarih": {"Instagram": "https://www.instagram.com/animasyontarih/", "TikTok": "https://www.tiktok.com/@animasyontarihi"},
    "Esnaf Sokağı": {"Instagram": "https://www.instagram.com/esnafsokagi.ai/", "TikTok": "https://www.tiktok.com/@esnafsokagi.ai"},
    "Nur Yolu": {"Instagram": "https://www.instagram.com/nuryolutr/", "TikTok": "https://www.tiktok.com/@nuryolutr", "YouTube": "https://www.youtube.com/@nur_yolu_tr"},
}
KOK = sys.argv[1] if len(sys.argv) > 1 else "."


def git(depo, *a):
    return subprocess.check_output(["git", "-C", f"{KOK}/{depo}", *a], text=True)


def oku(depo, yol):
    return git(depo, "show", f"HEAD:{yol}").lstrip("\ufeff")


def videolar(depo):
    return {x.rsplit("/", 1)[-1] for x in git(depo, "ls-tree", "-r", "--name-only", "HEAD", "final/").splitlines()}


def tarih(durum, simdi):
    """'25 Ara 21:25 planlı' -> ISO saat; planlı değilse None."""
    m = re.match(r"(\d+) (\S+) (\d\d):(\d\d) planlı", durum)
    if not m:
        return None
    ay = AYLAR.index(m[2]) + 1
    yil = simdi.year + (1 if ay < simdi.month - 6 else 0)
    return datetime(yil, ay, int(m[1]), int(m[3]), int(m[4]), tzinfo=TR).isoformat()


def bitis(planli, stok, gunde, bugun):
    """Yarından başlayıp boş paylaşım yerlerini stokla doldurur; son paylaşım gününü döndürür."""
    dolu = Counter(p["t"][:10] for p in planli)
    gelecek = [g for g in dolu if g >= bugun.isoformat()]
    if not stok or not gunde:
        return max(gelecek, default=None)
    g = bugun
    while stok > 0:
        g += timedelta(days=1)
        stok -= max(0, gunde - dolu[g.isoformat()])
    return max([g.isoformat(), *gelecek])


def youtube(kanal):
    """Kanalda yayınlananlar: (yatay sayısı, kısa sayısı, yayın saatleri). shortcut: YouTube akışı son 15 videoyu verir, 15'i geçince API gerekir."""
    try:
        with urllib.request.urlopen(f"https://www.youtube.com/feeds/videos.xml?channel_id={kanal}", timeout=30) as r:
            girdi = r.read().decode().split("<entry>")[1:]
        kisa = sum("/shorts/" in g for g in girdi)
        if girdi:
            return len(girdi) - kisa, kisa, [re.search(r"<published>([^<]+)", g)[1] for g in girdi]
    except OSError as e:
        print("YouTube okunamadı:", e)
    return 1, 1, []  # akış okunamazsa: 22 Aralık 2026'da kullanıcının verdiği sayı


def hesap(ad, gunde, satirlar, simdi, link=None, adres="", yatay=0, kisa=0, yayin=()):
    """satirlar: (başlık, durum, dosya, engel). durum: ISO saat (planlı) | 'p' (paylaşıldı) | 's' (sırada)."""
    planli = sorted(({"b": b, "t": d} for b, d, _, _ in satirlar if d not in ("p", "s")), key=lambda x: x["t"])
    stok = [b for b, d, _, e in satirlar if d == "s" and not e]
    return {"ad": ad, "adres": adres, "platform": ADRES[ad], "gunde": gunde, "planli": planli, "stok": stok,
            "engel": [{"b": b, "n": e} for b, d, _, e in satirlar if d == "s" and e],
            "paylasilan": sum(d == "p" for _, d, _, _ in satirlar), "yatay": yatay, "kisa": kisa, "yayin": list(yayin),
            "bitis": bitis(planli, len(stok), gunde, simdi.date()), "link": link}


def durum(x, simdi):
    return "p" if x.startswith("paylaşıldı") else tarih(x, simdi) or "s"


def topla(simdi):
    H, R = [], "randomania-videos"
    var = videolar(R)
    # Kurallar insta_plan.py ile aynı kalsın diye SKIP listesi oradan okunur
    skip = ast.literal_eval(re.search(r"^SKIP = (.+)$", oku(R, "paylasim/insta_plan.py"), re.M)[1])

    def engel(f):
        if f not in var:
            return "yayın klasöründe video dosyası yok"
        if f in skip:
            return "otomasyonun hariç tutulanlar listesinde"

    satir = list(csv.reader(oku(R, "paylasim/plan.csv").splitlines()))
    for i, ad in ((2, "Merak Köşesi"), (3, "Bunu Biliyor musun"), (4, "Gizli Dosya")):
        H.append(hesap(ad, 2, [(r[0], durum(r[i], simdi), r[1], engel(r[1])) for r in satir[1:] if r and r[i]], simdi, "https://sneyver42.github.io/randomania-videos/paylasim/insta.html", satir[0][i]))
    satir = list(csv.reader(oku(R, "paylasim/randomania.csv").splitlines()))[1:]
    H.append(hesap("Randomania", 1,
                   [(r[2], durum(r[3], simdi), r[1], None if r[1] in var else "yayın klasöründe video dosyası yok") for r in satir if r], simdi, "https://sneyver42.github.io/randomania-videos/paylasim/", "@randomaniatr"))

    A = "animasyontarih-videos"
    var_a = videolar(A)
    satir = list(csv.reader(oku(A, "paylasim/plan.csv").splitlines()))[1:]
    H.append(hesap("Animasyon Tarih", 1,
                   [(r[0], durum(r[2], simdi), r[1], None if r[1] in var_a else "yayın klasöründe video dosyası yok") for r in satir if r], simdi, adres="@animasyontarih"))

    E = "SNEYVER42-esnaf-sokagi"
    var_e, satir = videolar(E), []
    for v in json.loads(oku(E, "paylasim/kuyruk.json")):
        if v.get("atlandi"):
            continue
        f = v["dosya"].rsplit("/", 1)[-1]
        baslik = f"{f.split('_')[0].upper()} · " + re.split(r"[\n\U00010000-\U0010ffff]", v["aciklama"])[0].strip()
        d = "p" if v.get("paylasildi") else v["planlandi"].replace(" ", "T") + ":00+03:00" if v.get("planlandi") else "s"
        satir.append((baslik, d, f, None if f in var_e else "yayın klasöründe video dosyası yok"))
    H.append(hesap("Esnaf Sokağı", 1, satir, simdi, "https://sneyver42.github.io/SNEYVER42-esnaf-sokagi/", "@esnafsokagi.ai"))

    N = "nur-yolu-videos"
    plan = json.loads(oku(N, "paylasim/plan.json"))
    bilinen = {p.get(k) for p in plan for k in ("dosya", "eski")}
    yatay, kisa, yayin = youtube("UCWSRgxat2B2pbPDuRNvNqFg")
    # YouTube'da yayınlanmış Reels'in Instagram/TikTok tekrarı yeni video sayılmaz: ilk `kisa` plan atlanır
    yeni = sorted(plan, key=lambda p: p.get("instagram") or p["tiktok"])[kisa:]
    satir = [(p["metin"].split("\n")[0], p.get("instagram") or p["tiktok"], p["dosya"], None) for p in yeni]
    satir += [(f, "s", f, None) for f in sorted(videolar(N)) if f.endswith(".mp4") and f not in bilinen]
    H.append(hesap("Nur Yolu", 0, satir, simdi, None, "@nuryolutr", yatay, kisa, yayin))
    return {"guncelleme": simdi.isoformat(timespec="minutes"), "hesaplar": H}


# Kendi kendini sınama: yıl dönümü ve stok bitiş hesabı
_s = datetime(2026, 12, 22, 15, 0, tzinfo=TR)
assert tarih("2 Oca 20:10 planlı", _s) == "2027-01-02T20:10:00+03:00" and tarih("sırada · 2 Oca 20:10", _s) is None
assert bitis([{"t": "2026-12-23T10:00"}, {"t": "2026-12-23T20:00"}], 3, 2, date(2026, 12, 22)) == "2026-12-25"
assert bitis([{"t": "2026-12-22T20:00"}], 0, 0, date(2026, 12, 22)) == "2026-12-22"

if __name__ == "__main__":
    d = topla(datetime.now(TR))
    json.dump(d, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False)
    for h in d["hesaplar"]:
        print(h["ad"], "| günde", h["gunde"], "| planlı", len(h["planli"]), "| stok", len(h["stok"]), "| engel", len(h["engel"]), "| biter", h["bitis"])
