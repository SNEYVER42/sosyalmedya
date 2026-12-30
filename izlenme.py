"""Depolardaki günlük izlenme dosyalarını (topla.py) video video birleştirir -> izlenme.json (izlenme.html okur), geçmiş -> gecmis.json.
Kullanım: izlenme.py <depoların klasörü>. Başka sitede ön izlemesi olmayan videolar onizle.txt'ye yazılır, yayinla.yml üretir."""
import csv, difflib, hashlib, html, json, os, re, statistics, time, urllib.request
from datetime import datetime, timedelta
from functools import cache
from urllib.parse import quote
from acik import TEK, kisa, yuva
from ozet import ADRES, AYLAR, TR, git, oku, videolar

PL = {"instagram": "Instagram", "tiktok": "TikTok", "youtube": "YouTube"}
R, SITE, SAKLA = "randomania-videos", "https://sneyver42.github.io", 40
finaller = cache(videolar)
# İlk haftalarda elle paylaşılan videolar: metin başı -> dosya
ELLE = {"Kapının önünde": "v6_canta.mp4", "İstanbul'un ilk kahvehanesi": "v3_kahve.mp4", "Türkçenin en uzun": "v3_kelime.mp4", "Muz ağacı": "v3_muz.mp4",
        "Dünyanın en ücra adası": "s11_tristan.mp4", "Dünya'nın manyetik alanı": "v10_manyetik.mp4", "İnsan yerin ne kadar": "v13_kola.mp4", "Ördek neden böyle": "s06_ordek.mp4",
        "Mors ve Titanic": "s19_mors.mp4", "1883'te saatler": "s03_saat1883.mp4", 'Tabelada "son durak"': "v15_durak_b1.mp4", "Çakarta'nın gizemi": "s05_cakarta.mp4",
        "Herkesin aklından geçeni": "v11_akil_b1.mp4", "Karıncalar yolunu": "v12_karinca.mp4", "On milyon mu": "rnd7_vasiyet.mp4", "7 yılda bir vücut": "vucut.mp4",
        "Pıtır sabah pencereyi": "b01_yuruyen_orman.mp4", "Bizans Perslere yenildiğinde": "s01-rum-kapakli.mp4"}


def sade(x):
    """Dosya adıyla kalmış başlıkları okunur yapar: v12_sessiz -> Sessiz."""
    x = re.sub(r"^[a-z]+\d+_", "", x).replace("_", " ") if re.fullmatch(r"[a-z]+\d+_\w+", x) else x
    return x[:1].upper() + x[1:]


def benzer(a, b):
    return difflib.SequenceMatcher(None, a.lower(), b[:len(a) + 5].lower()).ratio()


def bul(g, plan, tek):
    """Gönderi -> plan dosyası. plan: {dosya: {b: başlık, m: [metinler], g: [paylaşım günleri]}}. tek: hesap tek platformlu."""
    if g["f"] in plan:
        return g["f"]
    if not g["m"]:
        return None
    f = next((f for m, f in ELLE.items() if g["m"].startswith(m) and g["t"] < "2026-12-25"), None)
    if f:
        return f
    for f, p in plan.items():
        if any(x and g["m"][:40] == x[:40] for x in p["m"]) or len(p["b"]) > 5 and g["m"].startswith(p["b"]):
            return f
    if tek:
        t = datetime.fromisoformat(g["t"])
        gun = [f for f, p in plan.items() if o_gun(p, t)]
        en = max(gun, key=lambda f: benzer(plan[f]["b"], g["m"]), default=None)
        if en and (len(gun) == 1 or benzer(plan[en]["b"], g["m"]) >= .5):
            return en
    # YouTube başlıkları plandakinden biraz farklı olabiliyor
    en = max(plan, key=lambda f: benzer(plan[f]["b"], g["m"]), default=None)
    return en if en and len(plan[en]["b"]) > 15 and benzer(plan[en]["b"], g["m"]) >= .7 else None


def o_gun(p, t):
    """Planda bu videonun `t` günü paylaşıldığı yazıyor mu: "paylaşıldı 25 Ara" ya da "elle paylaşılacak (25 Ara)"."""
    return any(re.search(rf"paylaş\w+ \(?{t.day} {AYLAR[t.month - 1]}", x) for x in p["g"])


def grupla(gonderi, plan, pencere=35):
    """Aynı videonun farklı platformlardaki gönderilerini tek gruba toplar: önce dosya, sonra `pencere` dakikalık yakınlık, sonra gün."""
    tek, G, kalan = len({g["s"] for g in gonderi}) == 1, [], []
    dosya = {id(g): None if g.get("uzun") else bul(g, plan, tek) for g in gonderi}
    metin = {g["m"][:40]: dosya[id(g)] for g in gonderi if len(g["m"]) > 15 and dosya[id(g)]}  # elle paylaşılanda dosya adı yoktur: aynı metinli gönderinin dosyası alınır
    for g in gonderi:
        if g.get("uzun"):  # yatay bölüm, adı benzeyen Shorts ile birleşmesin
            G.append({"f": None, "g": [g]})
            continue
        f = dosya[id(g)] or metin.get(g["m"][:40])
        h = f and next((x for x in G if x["f"] == f), None)
        if h:
            h["g"].append(g)
        elif f:
            G.append({"f": f, "g": [g]})
        else:
            kalan.append(g)
    uzak = lambda x, g: min(abs(datetime.fromisoformat(y["t"]) - datetime.fromisoformat(g["t"])) for y in x["g"])
    for g in sorted(kalan, key=lambda g: (not g["m"], g["t"])):
        aday = [] if tek else [x for x in G if not x["g"][0].get("uzun") and uzak(x, g) <= timedelta(minutes=pencere) and g["s"] not in {y["s"] for y in x["g"] if y["v"]}]
        if aday:
            min(aday, key=lambda x: uzak(x, g))["g"].append(g)
        elif g["m"]:  # metinsiz tekil kayıt = hikâye paylaşımı
            G.append({"f": None, "g": [g]})
    for x in G:  # plandaki o güne ait tek boşta video
        if not x["f"] and not tek:
            t = datetime.fromisoformat(x["g"][0]["t"])
            bos = [f for f, p in plan.items() if o_gun(p, t) and f not in {y["f"] for y in G}]
            x["f"] = bos[0] if len(bos) == 1 else None
    return G


def onceki(gec, id_, t, olcum, gun):
    """Önceki izlenme; bilinmiyorsa None. Önceki ölçümden sonra paylaşılan video 0'dan başlar."""
    if gun is None:
        return None
    v = gec.get(id_, {}).get(gun)
    return v if v is not None else 0 if t > olcum[gun] else None


def onceki_yuva(olcum, gun):
    """Karşılaştırılacak ölçüm: dünün aynı yuvası (24 saat); o yoksa ondan önceki son ölçüm."""
    dun = (datetime.fromisoformat(gun[:10]) - timedelta(days=1)).strftime("%Y-%m-%d") + gun[10:]
    return dun if dun in olcum else max((d for d in olcum if d < gun), default=None)


def hafta_araligi(olcum, pzt):
    """Pazartesi -> (geçen pazartesinin ilk ölçümü, bu pazartesinin ilk ölçümü); yeterli ölçüm yoksa None."""
    ilk = lambda d: min((x for x in olcum if x >= d), default=None)
    a, b = ilk((datetime.fromisoformat(pzt) - timedelta(days=7)).strftime("%Y-%m-%d")), ilk(pzt)
    return (a, b) if a and b and a < pzt else None


def haftalik(cikti, gec, takip, simdi):
    """Her pazartesi, bütün hesaplar ölçülünce bir özet ekler -> haftalik.json (en yeni başta)."""
    H = json.load(open("haftalik.json", encoding="utf-8")) if os.path.exists("haftalik.json") else []
    pzt = (simdi - timedelta(days=simdi.weekday())).strftime("%Y-%m-%d")
    if any(h["bit"] == pzt for h in H) or simdi.strftime("%Y-%m-%d") == pzt and any(h["zaman"][:10] < pzt for h in cikti):
        return H
    hes, vid, saat, bas = [], [], {}, None
    for h in cikti:
        k = gec[h["ad"]]
        r = hafta_araligi(k["olcum"], pzt)
        if not r:
            continue
        a, b = r
        bas, art, gon = min(bas or a[:10], a[:10]), 0, 0
        for v in h["videolar"]:
            f = [k["v"][i][b] - o for i, t in v["_"] if b in k["v"].get(i, {}) and (o := onceki(k["v"], i, t, k["olcum"], a)) is not None]
            art += sum(f)
            gon += k["olcum"][a] < v["t"] <= k["olcum"][b]
            if sum(f) > 0:
                vid.append({"ad": h["ad"], "b": v["b"], "f": sum(f)})
        t = takip.get(h["ad"], {})
        tf = [x[r2[1]] - x[r2[0]] for x in t.values() if (r2 := hafta_araligi(x, pzt))]
        hes.append({"ad": h["ad"], "f": art, "g": gon, "tk": sum(tf) if tf else None})
        # saat: son 30 günün en az 2 günlük videoları, hesabın kendi ortancasına oranla (büyük hesap sonucu ezmesin)
        son = [(int(v["t"][11:13]), sum(x[0] for x in v["p"].values())) for v in h["videolar"] if timedelta(days=2) < simdi - datetime.fromisoformat(v["t"]) < timedelta(days=30)]
        orta = statistics.median([x for _, x in son]) if len(son) > 4 else 0
        for s, x in son if orta else ():
            saat.setdefault(s, []).append(x / orta)
    if hes:
        S = sorted(({"s": s, "n": len(x), "x": round(statistics.median(x), 2)} for s, x in saat.items() if len(x) >= 5), key=lambda x: -x["x"])
        H.insert(0, {"bas": bas, "bit": pzt, "hes": sorted(hes, key=lambda x: -x["f"]), "video": sorted(vid, key=lambda x: -x["f"])[:5], "saat": S[:3]})
        json.dump(H[:52], open("haftalik.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    return H


def satir(depo, yol):
    return list(csv.reader(oku(depo, yol).splitlines()))[1:]


def planlar():
    q = [(x["file"].rsplit("/", 1)[-1], [(x.get(k) or "").strip() for k in ("ig", "tt", "yt_title")]) for x in json.loads(oku(R, "queue.json"))]
    var = {f for f, _ in q}
    metin = {f: m.strip() for f, m in json.loads(oku(R, "paylasim/insta_metin.json")).items()}  # 27 Aralık'ta yenilenen açıklamalar: gönderi videosuna bununla bağlanır
    q = [(f, m + [metin[f]] if f in metin else m) for f, m in q]
    ek = {f: [m] for f, m in metin.items() if f not in var}
    P = {}

    def ekle(ad, f, b, m=(), g=()):
        if f and f.endswith(".mp4"):
            P.setdefault(ad, {})[f] = {"b": b or f[:-4], "m": list(m), "g": list(g)}
    for r in satir(R, "paylasim/plan.csv"):
        for i, ad in ((2, "Merak Köşesi"), (3, "Bunu Biliyor musun"), (4, "Gizli Dosya")):
            if len(r) > 4:
                ekle(ad, r[1], r[0], [y for f, m in q if f == r[1] for y in m] + ek.get(r[1], []), [r[i].strip()])
    for r in satir(R, "paylasim/randomania.csv"):
        if len(r) > 3:
            ekle("Randomania", r[1], r[2], [y for f, m in q if f == r[1] for y in m] + ek.get(r[1], []), [r[3].strip()])
    for f, m in q:
        if f not in P["Randomania"]:
            ekle("Randomania", f, (m[2] or m[0]).split("\n")[0].replace("#shorts", "").strip(), m)
    for r in satir("animasyontarih-videos", "paylasim/plan.csv"):
        if len(r) > 2:
            ekle("Animasyon Tarih", r[1], r[0], (), [x.strip() for x in r[2:]])
    for v in json.loads(oku("SNEYVER42-esnaf-sokagi", "paylasim/kuyruk.json")):
        ekle("Esnaf Sokağı", v["dosya"].rsplit("/", 1)[-1], re.split(r"[\n\U00010000-\U0010ffff\u2600-\u27bf]", v["aciklama"])[0].strip(), [v["aciklama"]])
    for p in json.loads(oku("nur-yolu-videos", "paylasim/plan.json")):
        ekle("Nur Yolu", p["dosya"], p.get("baslik") or p["metin"].split("\n")[0].rstrip("."), [p["metin"]])
    for r in satir("cocuk-shorts", "paylasim/plan.csv"):
        if len(r) > 2:
            ekle("Kıpır Kukla", r[1], r[0])
    return P


def tiktok_ekle(G, L):
    """Hesabın gerçek TikTok listesini Buffer kayıtlarıyla birleştirir: sayı listeden gelir, elle paylaşılan eklenir, TikTok'tan silinmiş gönderi düşer."""
    zaman = lambda g: datetime.fromisoformat(g["t"])
    kalan, S = {x["id"][3:]: x for x in L["g"]}, []
    for g in G:
        if g["s"] == "tiktok":
            k = (re.search(r"/(\d{10,})", g.get("l") or "") or [0, None])[1]
            x = kalan.pop(k, None) or (None if k else next((kalan.pop(i) for i, x in list(kalan.items()) if abs(zaman(x) - zaman(g)) <= timedelta(minutes=30)), None))
            if x:
                g["v"] = x["v"]
            elif zaman(g) < datetime.fromisoformat(L["z"]) - timedelta(hours=1):
                continue
        S.append(g)
    return S + [{**x, "k": "", "f": ""} for x in kalan.values()]


def youtube_liste(G, L):
    """Kanalın gerçek video listesine uydurur: gizlenen ya da silinen video düşer, elle yüklenip Buffer'da olmayan eklenir."""
    kim = lambda g: g.get("y") or (g.get("l") or g["id"][3:]).rsplit("/", 1)[-1]
    sinir = datetime.fromisoformat(L["z"]) - timedelta(hours=1)
    G = [g for g in G if g["s"] != "youtube" or kim(g) in L["v"] or datetime.fromisoformat(g["t"]) > sinir]
    var = {kim(g) for g in G if g["s"] == "youtube"}
    return G + [{"id": "yt:" + y, "k": "", "s": "youtube", "m": b, "f": "", "v": L["v"][y], "t": t, "y": y} for y, (b, t) in L["b"].items() if y in L["v"] and y not in var]


def plan_bagla(G, plan):
    """YouTube başlığı Buffer metninden farklıdır: Buffer'ın o gün gönderdiği, listede karşılığı olmayan tek Shorts, o gün listeden eklenen videodur; metni, saati ve dosyası oradan alınır."""
    for g in [g for g in G if g["s"] == "youtube" and g["t"][11:16] == "23:59"]:
        bos = [p for p in plan if p["s"] == "youtube" and p["d"] == "sent" and p["t"][:10] == g["t"][:10] and not any(x["s"] == "youtube" and x["m"][:40] == p["m"][:40] for x in G)]
        if len(bos) == 1:
            g |= {"m": bos[0]["m"], "t": bos[0]["t"], "f": bos[0]["f"]}
    return G


def gercek_sayi(v, u, okunan, acik):
    """Instagram sayısı: (izlenme, sayının anı, kesin değil mi). okunan: Apify'dan [izlenme, an, o andaki Buffer sayısı]; acik: Instagram'ın açık sayfası, gerçeğin yarısı kadarını verir."""
    if okunan:
        n, an, *b = okunan
        ek = max(0, v - b[0]) if b else 0  # Buffer bazı videoları eksik sayıyor: gerçek sayının üstüne yalnız sonraki artışı eklenir
        if n + ek >= v:
            v, u = n + ek, u if ek else an
    return (acik, u, True) if acik > v else (v, u, False)


def youtube_akis(kanal):
    """Kanal akışından izlenmeler. shortcut: akış son 15 videoyu verir; eskisi Buffer'da da yoksa son bilinen sayıda kalır, o zaman YouTube API gerekir."""
    for i in range(4):  # akış sık sık 404/503 veriyor; yüklemeler listesi aynı bilgiyi taşır
        try:
            with urllib.request.urlopen("https://www.youtube.com/feeds/videos.xml?" + (f"playlist_id=UU{kanal[2:]}" if i % 2 else f"channel_id={kanal}"), timeout=30) as r:
                G = r.read().decode().split("<entry>")[1:]
            break
        except OSError:
            if i == 3:
                raise
            time.sleep(8)
    al = lambda d, g: html.unescape(re.search(d, g)[1])
    return [{"id": "yt:" + al(r"<yt:videoId>([^<]+)", g), "k": kanal, "s": "youtube", "m": al(r"<title>([^<]+)", g), "f": "", "v": int(al(r'views="(\d+)"', g)),
             "t": datetime.fromisoformat(al(r"<published>([^<]+)", g)).astimezone(TR).isoformat(timespec="minutes")} for g in G]


def youtube_ekle(G, akis, sakla, ad):
    """Buffer yeni kanallarda YouTube'u geç sayıyor: aynı anda yayınlanan videoda büyük sayı alınır, Buffer'da olmayan video saklanır."""
    zaman = lambda g: datetime.fromisoformat(g["t"])
    for y in akis:
        g = next((g for g in G if g["s"] == "youtube" and abs(zaman(g) - zaman(y)) <= timedelta(minutes=10)), None)
        if g:
            g["v"] = max(g["v"], y["v"])
            sakla.pop(y["id"], None)
            ad[g["id"]] = [y["m"], y["id"][3:]]
        else:
            sakla[y["id"]] = y
            ad[y["id"]] = [y["m"], y["id"][3:]]


YT_KANAL = {"Nur Yolu": "UCWSRgxat2B2pbPDuRNvNqFg", "Kıpır Kukla": "UC8biopJT6TIQX-6K_S_8Zew"}
YT_ID = {**YT_KANAL, "Randomania": "UCEKdfXg502jHrDv2-zLQJlg"}  # izlenmesi doğrudan YouTube'dan okunanlar (acik.py canli)
# (hesap, depo, izlenme dosyası, dosyada birden çok hesap varsa Buffer kanalı)
KAYNAK = [("Randomania", R, "izlenme_ham_randomania.json", None),
          ("Merak Köşesi", R, "izlenme_ham_insta.json", "6b1652f05ead0a865d4062ac"),
          ("Bunu Biliyor musun", R, "izlenme_ham_insta.json", "6b16533b5ead0a865d4064c9"),
          ("Gizli Dosya", R, "izlenme_ham_insta.json", "6b1653855ead0a865d40671a"),
          ("Animasyon Tarih", "animasyontarih-videos", "izlenme_ham.json", None),
          ("Esnaf Sokağı", "SNEYVER42-esnaf-sokagi", "izlenme_ham.json", None),
          ("Nur Yolu", "nur-yolu-videos", "izlenme_ham.json", None),
          ("Kıpır Kukla", "cocuk-shorts", "izlenme_ham.json", None),
          ("Ya Tutarsa", None, "izlenme_acik.json", None),  # TikTok ve YouTube'u acik.py ölçer, video dosyası depoda yok
          ("Evin Sesi", None, "izlenme_acik.json", None),
          ("Library of Why", None, "izlenme_acik.json", None)]


BOS_FOTO = "5dfe1d2f176914fd1445b63b0a9ed975"  # Buffer'ın fotoğrafsız hesap silueti


def kullanici(ad):
    """Instagram kullanıcı adı (ozet.py ADRES'ten), Instagram'ı yoksa YouTube @adı; o da bilinmiyorsa None."""
    u = ADRES[ad].get("Instagram") or ADRES[ad]["YouTube"]
    return None if "/channel/" in u else u.strip("/").rsplit("/", 1)[-1].lstrip("@")


def profil_foto(ad, depo, dosya, kanal):
    """Hesabın profil fotoğrafı -> profil/<kanal>.jpg. Buffer'daki adres değişince yenilenir; siluet gelirse hesabın başka platformu denenir, o da yoksa sayfa baş harfi gösterir."""
    if os.path.exists(f"profil/{kullanici(ad)}.jpg"):  # Buffer'da fotoğrafı olmayan hesaplara elle konan
        return f"profil/{kullanici(ad)}.jpg"
    try:
        P = json.loads(oku(depo or "cocuk-shorts", "paylasim/" + (dosya if depo else "izlenme_ham.json")))["profil"]
        h = lambda s: ADRES[ad].get(PL[s], "").strip("/").rsplit("/", 1)[-1]
        uygun = [k for k, p in P.items() if (k == kanal if kanal else PL.get(p["s"]) in ADRES[ad] and (depo or p["h"] == h(p["s"])))]
        os.makedirs("profil", exist_ok=True)
        for k in sorted(uygun, key=lambda k: ["instagram", "tiktok", "youtube"].index(P[k]["s"])):
            yol, iz, kaynak = f"profil/{k}.jpg", f"profil/{k}.txt", P[k]["u"].split("?")[0]
            if not os.path.exists(yol) or open(iz, encoding="utf-8").read() != kaynak:
                with urllib.request.urlopen(urllib.request.Request(P[k]["u"], headers={"User-Agent": "Mozilla/5.0"}), timeout=30) as r:
                    veri = r.read()
                open(yol, "wb").write(veri)
                open(iz, "w", encoding="utf-8").write(kaynak)
            if hashlib.md5(open(yol, "rb").read()).hexdigest() != BOS_FOTO:
                return yol
        print(f"::notice::Buffer'da profil fotoğrafı yok: {ad}")
    except Exception as e:
        print(f"::warning::profil fotoğrafı okunamadı {ad}: {type(e).__name__} {e}"[:300])


def main():
    gec = json.load(open("gecmis.json", encoding="utf-8")) if os.path.exists("gecmis.json") else {}
    takip = json.load(open("takipci.json", encoding="utf-8")) if os.path.exists("takipci.json") else {}
    canli = json.load(open("canli.json", encoding="utf-8")) if os.path.exists("canli.json") else {}
    P, cikti, onizle = planlar(), [], []
    onz = {d: {x.rsplit("/", 1)[-1] for x in git(d, "ls-tree", "--name-only", "HEAD", "previews/").splitlines()} for d in (R, "animasyontarih-videos", "cocuk-shorts")}
    for ad, depo, dosya, kanal in KAYNAK:
        try:
            if depo:
                ham = json.loads(oku(depo, "paylasim/" + dosya))
            else:  # Instagram, hesap Kıpır Kukla'nın Buffer'ına bağlanınca oradan gelir
                ham = json.load(open(dosya, encoding="utf-8"))[ad]
                P[ad] = {}
                for g in ham["gonderi"]:
                    P[ad].setdefault(g["f"], {"b": kisa(g["m"]), "m": [], "g": []})["m"].append(g["m"])
                    g["y"] = g["id"][3:] if g["s"] == "youtube" else None
                ig = kullanici(ad)
                ham["gonderi"] += [g for g in json.loads(oku("cocuk-shorts", "paylasim/izlenme_ham.json"))["gonderi"] if g["s"] == "instagram" and g.get("h") == ig]
        except Exception as e:  # toplama henüz çalışmadıysa hesap atlanır, site yine yayınlanır
            print("veri yok:", ad, type(e).__name__)
            continue
        gun = yuva(ham["zaman"])
        for g in ham["gonderi"]:
            c = (canli.get("v", {}).get(g["id"]) or 0) if canli.get("yuva") == gun else 0
            g["v"], g["u"], g["az"] = gercek_sayi(g["v"], g.get("u"), canli.get("g", {}).get(g["id"]), c if g["s"] == "instagram" else 0)
        G = [g for g in ham["gonderi"] if PL.get(g["s"]) in ADRES[ad] and (not kanal or g["k"] == kanal)]
        kayit = gec.setdefault(ad, {"olcum": {}, "v": {}, "yt": {}})
        uzun = set()
        if ad == "Nur Yolu":  # uzun bölümlerin adı ve kimliği ozet.json'da
            for y, (b, t) in next(h for h in json.load(open("ozet.json", encoding="utf-8"))["hesaplar"] if h["ad"] == ad)["yatay"].items():
                uzun.add(y)
                g = next((g for g in G if g["s"] == "youtube" and abs(datetime.fromisoformat(g["t"]) - datetime.fromisoformat(t)) <= timedelta(minutes=10)), None)
                if g:
                    kayit.setdefault("ad", {}).setdefault(g["id"], [b, y])
        L = " ".join(g.get("l") or "" for g in G)
        G += [{"id": "ig:" + k, "k": "", "s": "instagram", "m": x["m"], "f": "", "v": x["v"], "t": x["t"], "u": x["z"]} for k, x in canli.get("p", {}).items() if x["ad"] == ad and k not in L]  # Buffer'ın görmediği
        if ad in canli.get("tl", {}):
            G = tiktok_ekle(G, canli["tl"][ad])
        if ad in YT_KANAL:
            try:
                if kayit.get("yt_olcum") != ham["zaman"]:  # ölçüm başına bir kez: saatlik güncelleme yarının artışını küçültmesin
                    youtube_ekle(G, youtube_akis(YT_KANAL[ad]), kayit["yt"], kayit.setdefault("ad", {}))
                    kayit["yt_olcum"] = ham["zaman"]
            except Exception as e:
                print("YouTube okunamadı:", e)
            G += [g for g in kayit["yt"].values() if g["id"] not in {x["id"] for x in G}]
            for g in G:
                g["m"], g["y"] = kayit.get("ad", {}).get(g["id"], (g["m"], None))
                g["uzun"] = g["y"] in uzun
                if g["s"] == "youtube":  # akıştan düşen video Buffer'ın geriden gelen sayısına inmesin
                    g["v"] = max([g["v"], *kayit["v"].get(g["id"], {}).values()])
        bp = [p for p in ham.get("plan", []) if not kanal or p["k"] == kanal] if depo else []
        if canli.get("yt", {}).get(ad, {}).get("b"):
            G = plan_bagla(youtube_liste(G, canli["yt"][ad]), bp)
            kayit["yt"] = {i: g for i, g in kayit["yt"].items() if g["id"] in {x["id"] for x in G}}
        yv = canli.get("yt", {}).get(ad, {}).get("v", {})
        dosyasi = {p["m"][:40]: p["f"] for p in bp if (p["f"] or "").endswith(".mp4")}
        for g in G:  # elle paylaşılan ya da Buffer'ın daha saymadığı gönderinin dosyası plandaki aynı metinden bulunur
            g["f"] = g["f"] or dosyasi.get(g["m"][:40], "")
        var = [p["s"] + p["t"] for p in bp if p["d"] == "error" and any(g["s"] == p["s"] and g["m"][:40] == p["m"][:40] for g in G)]  # Buffer çıkaramadı ama elle paylaşıldı
        for g in G:
            if g["s"] == "youtube":
                g["v"] = max(g["v"], yv.get(g.get("y") or (g.get("l") or g["id"][3:]).rsplit("/", 1)[-1], 0))
            g["v"] = max([g["v"], *kayit["v"].get(g["id"], {}).values()])  # canlı okuma bırakılınca Buffer'ın geriden gelen sayısına inmesin
            x = kayit["v"].setdefault(g["id"], {})  # geçmişe yuvanın ilk sayısı yazılır; saatlik güncelleme yarının artışını küçültmesin
            x[gun] = x.get(gun, g["v"]) if kayit.get("kaynak") == 2 else g["v"]
        kayit["kaynak"] = 2  # 25 Aralık'ta kaynaklar değişti, o yuva bir kez düzeltildi
        kayit["olcum"].setdefault(gun, ham["zaman"])
        sinir = (datetime.fromisoformat(gun[:10]) - timedelta(days=SAKLA)).strftime("%Y-%m-%d")
        kayit["olcum"] = {d: z for d, z in kayit["olcum"].items() if d >= sinir}
        kayit["v"] = {k: y for k, x in kayit["v"].items() if (y := {d: v for d, v in x.items() if d >= sinir})}
        once = onceki_yuva(kayit["olcum"], gun)
        V = []
        for x in grupla(G, P.get(ad, {}), 35 if depo else 120):
            p = {}
            for g in x["g"]:
                o, e = p.get(PL[g["s"]], [0, 0]), onceki(kayit["v"], g["id"], g["t"], kayit["olcum"], once)
                p[PL[g["s"]]] = [o[0] + g["v"], None if e is None or o[1] is None else o[1] + e]
                if g["s"] == "instagram":  # sayının Buffer'a geldiği an; "az": kesin değil, en az bu kadar
                    p["Instagram"] += [g.get("u") or None, int(g.get("az", False))]
            t = min(g["t"] for g in x["g"])
            if not sum(v[0] for v in p.values()) and t < (datetime.fromisoformat(ham["zaman"]) - timedelta(days=2)).isoformat():
                continue  # hiç izlenmemiş eski deneme gönderisi
            f, plan = x["f"], P.get(ad, {}).get(x["f"])
            v = {"b": sade(plan["b"]) if plan else re.split(r"\s*[#\U0001f000-\U0001faff\u2600-\u27bf]", max((g["m"] for g in x["g"]), key=lambda m: len(m.split("\n")[0])).split("\n")[0])[0][:80], "t": t, "p": p, "_": [(g["id"], g["t"]) for g in x["g"]]}
            if depo and f and f in finaller(depo):
                v["i"] = f"https://raw.githubusercontent.com/SNEYVER42/{depo}/main/final/{quote(f)}"
                if depo not in onz and t > (datetime.fromisoformat(ham["zaman"]) - timedelta(days=120)).isoformat():  # site 1 GB sınırını aşmasın
                    v["o"] = "onizleme/" + quote(f)
                    onizle.append(f'{f}\t{v["i"]}')
                elif f in onz.get(depo, ()):
                    v["o"] = f"{SITE}/{depo}/previews/{quote(f)}"
            yt = next((g["y"] for g in x["g"] if g.get("y")), None)
            if yt:
                v["y"] = yt
            tt = next((g["id"][3:] for g in x["g"] if g["id"].startswith("tt:")), None)
            if tt:
                v["tt"] = tt
                if os.path.exists(f"kapak/{tt}.jpg"):
                    v["kapak"] = f"kapak/{tt}.jpg"
            for g in x["g"]:  # telefon aynı sayfadan okuduğu sayıyı bu numarayla eşler
                k = re.search({"tiktok": r"(\d{17,})", "youtube": r"([\w-]{11})$", "instagram": r"(?:/reel/|/p/|^ig:)([\w-]+)"}[g["s"]], g.get("y") or g.get("l") or g["id"])
                if k:
                    v.setdefault("no", {})[PL[g["s"]]] = [k[1], g["v"]]
            if not depo and not any(g.get("yatay") for g in x["g"]):
                v["dik"] = 1
            V.append(v)
        an = {"ig": max([*(x["z"] for x in canli.get("p", {}).values() if x["ad"] == ad), *(canli["g"][g["id"]][1] for g in G if g["s"] == "instagram" and g["id"] in canli.get("g", {}))], default=ham["zaman"]),  # Instagram ayrı saatte okunur, tek saat yazmak yanıltır
              "son": max([*(canli.get(k, {}).get(ad, {}).get("z", "") for k in ("tl", "yt")), "" if depo else ham["zaman"]]) or ham["zaman"]}
        tk = {p: [x[y := max(x)], x.get(onceki_yuva(x, y))] for p, x in takip.get(ad, {}).items() if x}
        cikti.append({"ad": ad, "takip": tk, "kul": kullanici(ad) or "KıpırKukla", "url": ADRES[ad].get("Instagram") or ADRES[ad]["YouTube"], "profil": profil_foto(ad, depo, dosya, kanal), "platform": list(ADRES[ad]), "var": var, "zaman": ham["zaman"], **an, "once": kayit["olcum"].get(once), "videolar": V})
        print(ad, "|", len(V), "video |", sum(v[0] for x in V for v in x["p"].values()), "izlenme | ön izlemesiz:", [x["b"][:30] for x in V if "o" not in x], "| önceki ölçüm", once)
    try:
        haftalik(cikti, gec, takip, datetime.now(TR))
    except Exception as e:  # özet bozulursa izlenmeler yine yayınlansın
        print("::warning::haftalık özet yazılamadı:", type(e).__name__, e)
    for v in (v for h in cikti for v in h["videolar"]):
        del v["_"]
    json.dump(gec, open("gecmis.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump({"z": datetime.now(TR).isoformat(timespec="minutes"), "el": canli.get("el"), "tek": TEK, "kanallar": cikti}, open("izlenme.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump({k["ad"]: k["profil"] for k in cikti if k["profil"]}, open("profil/liste.json", "w", encoding="utf-8"), ensure_ascii=False)  # ana sayfadaki kartlar okur
    open("onizle.txt", "w", encoding="utf-8").write("".join(x + "\n" for x in dict.fromkeys(onizle)))


# Kendi kendini sınama
_g = lambda s, t, m="", f="": {"id": s + t, "k": "", "s": s, "m": m, "f": f, "v": 1, "t": f"2026-01-01T{t}+03:00"}
_p = {"a.mp4": {"b": "Büyük Yeşil Duvar", "m": [], "g": []}}
_r = grupla([_g("instagram", "20:00", "x", "a.mp4"), _g("tiktok", "20:05", "bambaşka"), _g("youtube", "20:07"), _g("tiktok", "23:00", "tek")], _p)
assert len(grupla([_g("instagram", "20:00", "x", "a.mp4"), _g("tiktok", "21:02")], _p, 120)) == 1
assert [len(x["g"]) for x in _r] == [3, 1] and _r[0]["f"] == "a.mp4"
assert len(grupla([{**_g("youtube", "20:00", "Büyük Yeşil Duvar"), "uzun": True}, _g("instagram", "20:30", "Büyük Yeşil Duvar")], _p)) == 2
_o = {"2026-01-01": "2026-01-01T09:00+03:00"}
assert onceki({"i": {"2026-01-01": 5}}, "i", "2025-12-30T10:00+03:00", _o, "2026-01-01") == 5
assert onceki({}, "i", "2026-01-01T20:00+03:00", _o, "2026-01-01") == 0 and onceki({}, "i", "2025-12-30T20:00+03:00", _o, "2026-01-01") is None
_y, _s = [_g("youtube", "20:00")], {}
youtube_ekle(_y, [{**_g("youtube", "20:03"), "v": 8}, {**_g("youtube", "22:00"), "v": 5}], _s, {})
assert _y[0]["v"] == 8 and len(_s) == 1
_t = tiktok_ekle([{**_g("tiktok", "20:00"), "l": "x/video/12345678901"}, {**_g("tiktok", "10:00"), "l": "x/video/99999999999"}], {"z": "2026-01-02T07:00+03:00", "g": [{"id": "tt:12345678901", "s": "tiktok", "m": "a", "v": 7, "t": "2026-01-01T20:00+03:00"}, {"id": "tt:55555555555", "s": "tiktok", "m": "b", "v": 3, "t": "2026-01-01T21:00+03:00"}]})
assert [g["v"] for g in _t] == [7, 3]
_l = youtube_liste([{**_g("youtube", "10:00"), "l": "x/shorts/gizlenen"}, {**_g("youtube", "11:00"), "l": "x/shorts/duran"}, _g("tiktok", "10:00")], {"z": "2026-01-02T07:00+03:00", "v": {"duran": 9, "yeni": 4}, "b": {"yeni": ["Y", "2026-01-01T23:59+03:00"], "duran": ["D", "2026-01-01T23:59+03:00"]}})
assert [g["id"] for g in _l] == ["youtube11:00", "tiktok10:00", "yt:yeni"]
_b = plan_bagla([{**_g("youtube", "18:00", "elli sahne")}, {**_g("youtube", "23:59", "Horoz susmuyor")}], [{"s": "youtube", "d": "sent", "t": "2026-01-01T18:00+03:00", "m": "elli sahne", "f": ""}, {"s": "youtube", "d": "sent", "t": "2026-01-01T21:00+03:00", "m": "Komşunun horozu", "f": "h.mp4"}])
assert _b[1]["f"] == "h.mp4" and _b[0]["m"] == "elli sahne"
assert o_gun({"g": ["elle paylaşılacak (25 Ara)"]}, datetime(2026, 12, 25)) and o_gun({"g": ["paylaşıldı 5 Ara"]}, datetime(2026, 12, 5)) and not o_gun({"g": ["paylaşıldı 25 Ara"]}, datetime(2026, 12, 5))
assert gercek_sayi(0, "b", [1748, "a", 0], 879) == (1748, "a", False) and gercek_sayi(4600, "b", [29073, "a", 4497], 0) == (29176, "b", False)
assert gercek_sayi(50, "b", None, 80) == (80, "b", True) and gercek_sayi(50, "b", None, 0) == (50, "b", False)
assert onceki_yuva({"2026-12-24", "2026-12-24a", "2026-12-25"}, "2026-12-25a") == "2026-12-24a" and onceki_yuva({"2026-12-24"}, "2026-12-24a") == "2026-12-24" and onceki_yuva({"2026-12-24"}, "2026-12-24") is None
assert hafta_araligi(["2026-12-24", "2026-12-24a", "2026-12-28", "2026-12-28a"], "2026-12-28") == ("2026-12-24", "2026-12-28") and hafta_araligi(["2026-12-28"], "2026-12-28") is None
assert sade("v12_sessiz") == "Sessiz" and sade("Kalem") == "Kalem"

if __name__ == "__main__":
    main()
