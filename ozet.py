"""Tüm hesapların planlı / stok özetini tek JSON'a toplar (index.html okur).
Kullanım: ozet.py <depoların klasörü> <çıktı.json>. Depolar --no-checkout klonlanır; dosyalar git'ten okunur, hiçbir şey değiştirilmez."""
import ast, csv, html, json, os, re, subprocess, sys, urllib.request
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from urllib.parse import quote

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
    "Kıpır Kukla": {"YouTube": "https://www.youtube.com/channel/UC8biopJT6TIQX-6K_S_8Zew"},
    "Library of Why": {"YouTube": "https://www.youtube.com/@libraryofwhychannel"},
    "Ya Tutarsa": {"Instagram": "https://www.instagram.com/ya.tutarsa.ai/", "TikTok": "https://www.tiktok.com/@yatutarsa.ai", "YouTube": "https://www.youtube.com/@YaTutarsaA%C4%B0"},
    "Evin Sesi": {"Instagram": "https://www.instagram.com/evin.sesi/", "TikTok": "https://www.tiktok.com/@evin.sesi"},
}
KOK = sys.argv[1] if len(sys.argv) > 1 else "."


def git(depo, *a):
    return subprocess.check_output(["git", "-C", f"{KOK}/{depo}", *a], text=True)


def oku(depo, yol):
    return git(depo, "show", f"HEAD:{yol}").lstrip("\ufeff")


def videolar(depo):
    return {x.rsplit("/", 1)[-1] for x in git(depo, "ls-tree", "-r", "--name-only", "HEAD", "final/").splitlines()}


def tarih(durum, simdi):
    """'25 Ara 21:25 planlı' (ya da "elle") -> ISO saat; planlı değilse None."""
    m = re.match(r"(\d+) (\S+) (\d\d):(\d\d) (?:planlı|elle)", durum)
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


def youtube_yatay(kanal):
    """Kanal akışındaki yatay videolar: {kimlik: [başlık, yayın saati]}. Akış yalnız son 15 videoyu verir."""
    try:
        with urllib.request.urlopen(f"https://www.youtube.com/feeds/videos.xml?channel_id={kanal}", timeout=30) as r:
            girdi = r.read().decode().split("<entry>")[1:]
    except OSError as e:
        print("YouTube okunamadı:", e)
        return {}
    al = lambda etiket, g: html.unescape(re.search(rf"<{etiket}>([^<]+)", g)[1])
    return {al("yt:videoId", g): [al("title", g), datetime.fromisoformat(al("published", g)).astimezone(TR).isoformat()]
            for g in girdi if "/shorts/" not in g}


def hesap(ad, depo, gunde, satirlar, simdi, link=None, adres="", yatay=None):
    """satirlar: (başlık, durum, dosya, engel). durum: ISO saat (planlı) | 'p' (paylaşıldı) | 's' (sırada)."""
    var = videolar(depo) if depo else set()
    # raw adresi dosyayı "octet-stream" verir: tıklayınca oynatmaz, iner
    inen = lambda f: {"d": f"https://raw.githubusercontent.com/SNEYVER42/{depo}/main/final/{quote(f)}"} if f in var else {}
    planli = sorted(({"b": b, "t": d, **inen(f)} for b, d, f, _ in satirlar if d not in ("p", "s")), key=lambda x: x["t"])
    stok = [{"b": b, **inen(f)} for b, d, f, e in satirlar if d == "s" and not e]
    return {"ad": ad, "adres": adres, "platform": ADRES[ad], "gunde": gunde, "planli": planli, "stok": stok,
            "engel": [{"b": b, "n": e} for b, d, _, e in satirlar if d == "s" and e],
            "paylasilan": sum(d == "p" for _, d, _, _ in satirlar), "yatay": yatay or {},
            "bitis": bitis(planli, len(stok), gunde, simdi.date()), "link": link}


def durum(x, simdi):
    return "p" if x.startswith("paylaşıldı") else tarih(x, simdi) or "s"


def tiktok_elle(depo, yol, simdi):
    """Her akşam elle paylaşılan TikTok listesi (.json ya da .md): {gün: {b, d, m}}. .md'de tarih satırı "· paylaşıldı" ile bitiyorsa atlanır."""
    ham = oku(depo, yol)
    if yol.endswith(".json"):
        return {g: {"b": v["baslik"], "d": v["video"], "m": v["metin"]} for g, v in json.loads(ham).items()}
    kok = f"https://raw.githubusercontent.com/SNEYVER42/{depo}/main/"
    return {tarih(f"{g} {ay[:3]} 21:00 planlı", simdi)[:10]: {"b": b, "d": kok + quote(f), "m": m}
            for b, g, ay, f, m in re.findall(r"^## \d+\. (.+)\n(\d+) (\S+) .*· (final/\S+)\n```\n([^`]+)\n```", ham, re.M)}


def buffer_gunleri(ad):
    """Buffer'da planlı (ve bugün giden) günler, platform platform: {"Instagram": ["2026-12-24", ...]}. Hatalı gönderi sayılmaz."""
    depo, _, dosya, kanal = OTO[ad]
    g = {}
    try:
        for p in json.loads(oku(depo, "paylasim/" + dosya))["plan"]:
            yer = {"instagram": "Instagram", "tiktok": "TikTok", "youtube": "YouTube"}.get(p["s"])
            if p["d"] != "error" and yer in ADRES[ad] and (not kanal or p["k"] == kanal):
                g.setdefault(yer, set()).add(p["t"][:10])
    except Exception as e:  # okunamazsa tablo "Tarih yok" yazar, sayfa yine yayınlanır
        print("Buffer günleri okunamadı:", ad, type(e).__name__, e)
    return {k: sorted(v) for k, v in g.items()}


def topla(simdi):
    H, R, eski = [], "randomania-videos", {}
    if os.path.exists("ozet.json"):
        eski = {h["ad"]: h for h in json.load(open("ozet.json", encoding="utf-8"))["hesaplar"]}

    def insta():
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
            H.append(hesap(ad, R, 1, [(r[0], durum(r[i], simdi), r[1], engel(r[1])) for r in satir[1:] if r and r[i]], simdi, "https://sneyver42.github.io/randomania-videos/paylasim/insta.html", satir[0][i]))

    def randomania():
        var = videolar(R)
        satir = list(csv.reader(oku(R, "paylasim/randomania.csv").splitlines()))[1:]
        H.append(hesap("Randomania", R, 1,
                       [(r[2], durum(r[3], simdi), r[1], None if r[1] in var else "yayın klasöründe video dosyası yok") for r in satir if r], simdi, "https://sneyver42.github.io/randomania-videos/paylasim/", "@randomaniatr"))

    def animasyon():
        A = "animasyontarih-videos"
        var_a = videolar(A)
        satir = list(csv.reader(oku(A, "paylasim/plan.csv").splitlines()))[1:]
        H.append(hesap("Animasyon Tarih", A, 1,
                       [(r[0], durum(r[2], simdi), r[1], None if r[1] in var_a else "yayın klasöründe video dosyası yok") for r in satir if r], simdi, adres="@animasyontarih"))
        H[-1]["tiktok"] = tiktok_elle(A, "paylasim/tiktok_elle.json", simdi)

    def esnaf():
        E = "SNEYVER42-esnaf-sokagi"
        var_e, satir = videolar(E), []
        for v in json.loads(oku(E, "paylasim/kuyruk.json")):
            if v.get("atlandi"):
                continue
            f = v["dosya"].rsplit("/", 1)[-1]
            baslik = f"{f.split('_')[0].upper()} · " + re.split(r"[\n\U00010000-\U0010ffff]", v["aciklama"])[0].strip()
            d = "p" if v.get("paylasildi") else v["planlandi"].replace(" ", "T") + ":00+03:00" if v.get("planlandi") else "s"
            satir.append((baslik, d, f, None if f in var_e else "yayın klasöründe video dosyası yok"))
        H.append(hesap("Esnaf Sokağı", E, 1, satir, simdi, "https://sneyver42.github.io/SNEYVER42-esnaf-sokagi/", "@esnafsokagi.ai"))

    def nur_yolu():
        N = "nur-yolu-videos"
        plan = json.loads(oku(N, "paylasim/plan.json"))
        # Yatay bölümler: bilinenler + önceki özette saklananlar + kanal akışındaki yeniler (akıştan düşen kaybolmasın)
        yatay = {"iMfWY3zffX8": ["1. bölüm: Fil Yılı", "2026-12-21T19:35:54+03:00"],
                 "5kof7GoQFIk": ["2. bölüm: Doğum Gecesi", "2026-12-31T20:00:00+03:00"]}
        yatay |= eski.get("Nur Yolu", {}).get("yatay", {})
        yatay |= youtube_yatay("UCWSRgxat2B2pbPDuRNvNqFg")
        satir = [(p.get("baslik") or p["metin"].split("\n")[0], p.get("instagram") or p["tiktok"], p["dosya"], None) for p in plan]
        satir += [(f"{b} (yatay)", t, None, None) for b, t in yatay.values()]
        bilinen = {p.get(k) for p in plan for k in ("dosya", "eski")}
        satir += [(f, "s", f, None) for f in sorted(videolar(N)) if f.endswith(".mp4") and f not in bilinen]
        H.append(hesap("Nur Yolu", N, 1, satir, simdi, None, "@nuryolutr", yatay))
        H[-1]["tiktok"] = tiktok_elle(N, "tanitim/tiktok-elle.md", simdi)

    def kukla():
        C = "cocuk-shorts"
        var_c = videolar(C)
        satir = list(csv.reader(oku(C, "paylasim/plan.csv").splitlines()))[1:]
        H.append(hesap("Kıpır Kukla", C, 1,
                       [(r[0], "p" if (d := durum(r[2], simdi)) not in ("p", "s") and d[:10] < simdi.isoformat()[:10] else d, r[1], None if r[1] in var_c else "yayın klasöründe video dosyası yok") for r in satir if r], simdi, adres="YouTube Shorts"))

    def why():
        # Planlılar merkez-ek.json'dan (YouTube Studio okunamaz), çıkanlar acik.py'nin kanaldan okuduğu listeden
        X = {x["y"]: (x["b"], x["t"], None, None) for x in json.load(open("merkez-ek.json", encoding="utf-8"))["why"]}
        acik = json.load(open("izlenme_acik.json", encoding="utf-8")).get("Library of Why", {"gonderi": []})
        X |= {g["id"][3:]: (g["m"], g["t"], None, None) for g in acik["gonderi"]}
        H.append(hesap("Library of Why", None, 0, list(X.values()), simdi, adres="@libraryofwhychannel"))

    for f, adlar in ((insta, ("Merak Köşesi", "Bunu Biliyor musun", "Gizli Dosya")), (randomania, ("Randomania",)), (animasyon, ("Animasyon Tarih",)),
                     (esnaf, ("Esnaf Sokağı",)), (nur_yolu, ("Nur Yolu",)), (kukla, ("Kıpır Kukla",)), (why, ("Library of Why",))):
        n = len(H)
        try:
            f()
        except Exception as e:  # bir hesabın dosyası bozulursa o hesapta son iyi hali kalır, diğerleri yenilenir
            print(f"::warning::özet okunamadı, eskisi kaldı: {', '.join(adlar)}: {type(e).__name__} {e}"[:300])
            H[n:] = [eski[a] for a in adlar if a in eski]
    if not H:
        sys.exit("Hiçbir hesap okunamadı")
    for h in H:
        h["oto"] = otomasyon(h["ad"], simdi) if h["ad"] in OTO else None
        h["buffer"] = buffer_gunleri(h["ad"]) if h["ad"] in OTO else {}
    return {"guncelleme": simdi.isoformat(timespec="minutes"), "hesaplar": H}


# Nur Yolu ve Kıpır Kukla yok: kullanıcı kendisi paylaşır (29 ve 30 Aralık 2026)
# hesap: (depo, planlayan iş akışı, topla.py'nin çıktısı, dosyada birden çok hesap varsa Buffer kanalı)
OTO = {"Randomania": ("randomania-videos", "randomania-plan.yml", "izlenme_ham_randomania.json", None),
       "Merak Köşesi": ("randomania-videos", "insta-plan.yml", "izlenme_ham_insta.json", "6b1652f05ead0a865d4062ac"),
       "Bunu Biliyor musun": ("randomania-videos", "insta-plan.yml", "izlenme_ham_insta.json", "6b16533b5ead0a865d4064c9"),
       "Gizli Dosya": ("randomania-videos", "insta-plan.yml", "izlenme_ham_insta.json", "6b1653855ead0a865d40671a"),
       "Animasyon Tarih": ("animasyontarih-videos", "insta-plan.yml", "izlenme_ham.json", None),
       "Esnaf Sokağı": ("SNEYVER42-esnaf-sokagi", "paylas.yml", "izlenme_ham.json", None)}


def araliksiz(ileri, bugun):
    """Bugünden (bugünkü çıktıysa yarından) başlayıp her günü dolu olan planın son günü."""
    gun, son = {t[:10] for t in ileri}, None
    g = bugun if bugun.isoformat() in gun else bugun + timedelta(days=1)
    while g.isoformat() in gun:
        son, g = g.isoformat(), g + timedelta(days=1)
    return son


def yeniden(P, simdi):
    """Randomania YouTube: Buffer'ın 24 saatte 1 Shorts sınırına takılan videoyu randomania_plan.py boş ilk güne kendisi koyar.
    Son 10 günün böyle videolarına tahmini yeni günü ("y") yazılır; başka sebeple çıkmayanlar hata olarak kalır."""
    dolu = {p["t"][:10] for p in P if p["s"] == "youtube" and p["d"] in ("scheduled", "sent")}
    H, g = [], simdi.date() + timedelta(days=1)
    for p in sorted((p for p in P if p["d"] == "error"), key=lambda p: p["t"]):
        x = {"s": p["s"], "t": p["t"], "b": p["m"].split("\n")[0]}
        if p["s"] == "youtube" and "daily posting limit" in p.get("n", "") and p["t"] > (simdi - timedelta(days=10)).isoformat():
            while g.isoformat() in dolu:
                g += timedelta(days=1)
            x["y"] = g.isoformat(); dolu.add(x["y"])
        H.append(x)
    return H


def otomasyon(ad, simdi):
    """Buffer'daki gerçek plan ve gece planlayıcısının son çalışması. Okunamayan parça boş kalır, sayfa yine yayınlanır."""
    depo, akis, dosya, kanal = OTO[ad]
    c = {"son": None, "tamam": None, "kontrol": None, "planli": None, "bitis": None, "hata": []}
    try:
        r = urllib.request.Request(f"https://api.github.com/repos/SNEYVER42/{depo}/actions/workflows/{akis}/runs?event=schedule&status=completed&per_page=1")
        if os.environ.get("GH_TOKEN"):
            r.add_header("Authorization", "Bearer " + os.environ["GH_TOKEN"])
        with urllib.request.urlopen(r, timeout=30) as y:
            x = json.load(y)["workflow_runs"][0]
        c["son"] = datetime.fromisoformat(x["created_at"].replace("Z", "+00:00")).astimezone(TR).isoformat(timespec="minutes")
        c["tamam"] = x["conclusion"] == "success"
    except Exception as e:
        print("planlayıcı durumu okunamadı:", ad, e)
    try:
        ham = json.loads(oku(depo, "paylasim/" + dosya))
        # Ya Tutarsa ve Evin Sesi, Kıpır Kukla'nın Buffer'ında yalnız izlenme için bağlı
        P = [p for p in ham["plan"] if p["s"].capitalize() in {x.capitalize() for x in ADRES[ad]} and (not kanal or p["k"] == kanal)]
        ileri = [p["t"] for p in P if p["d"] == "scheduled" and p["t"] > simdi.isoformat()]
        c |= {"kontrol": ham["plan_zaman"], "planli": max(Counter(p["s"] for p in P if p["d"] == "scheduled" and p["t"] in ileri).values(), default=0), "bitis": araliksiz(ileri, simdi.date()),
              "hata": yeniden(P, simdi) if ad == "Randomania" else [{"s": p["s"], "t": p["t"], "b": p["m"].split("\n")[0]} for p in P if p["d"] == "error"]}
    except Exception as e:
        print("Buffer planı okunamadı:", ad, type(e).__name__, e)
    return c


# Kendi kendini sınama: yıl dönümü ve stok bitiş hesabı
_s = datetime(2026, 12, 22, 15, 0, tzinfo=TR)
assert tarih("2 Oca 20:10 planlı", _s) == "2027-01-02T20:10:00+03:00" and tarih("sırada · 2 Oca 20:10", _s) is None
assert bitis([{"t": "2026-12-23T10:00"}, {"t": "2026-12-23T20:00"}], 3, 2, date(2026, 12, 22)) == "2026-12-25"
assert bitis([{"t": "2026-12-22T20:00"}], 0, 0, date(2026, 12, 22)) == "2026-12-22"

assert araliksiz(["2026-12-25T20:00", "2026-12-26T20:00", "2027-01-14T20:00"], date(2026, 12, 24)) == "2026-12-26" and araliksiz([], date(2026, 12, 24)) is None

_h = lambda d, t, n="": {"s": "youtube", "d": d, "t": t + "T21:00+03:00", "m": "x", "n": n}
assert [x.get("y") for x in yeniden([_h("scheduled", "2026-12-23"), _h("error", "2026-12-18", "daily posting limit"), _h("error", "2026-12-19", "video bozuk"), _h("error", "2026-12-20", "daily posting limit")], _s)] == ["2026-12-24", None, "2026-12-25"]

if __name__ == "__main__":
    d = topla(datetime.now(TR))
    json.dump(d, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False)
    for h in d["hesaplar"]:
        print(h["ad"], "| günde", h["gunde"], "| planlı", len(h["planli"]), "| stok", len(h["stok"]), "| engel", len(h["engel"]), "| biter", h["bitis"])
