"""Buffer'da olmayan hesapların herkese açık TikTok ve YouTube izlenmeleri -> izlenme_acik.json, TikTok kapakları -> kapak/; bütün hesapların takipçi sayısı -> takipci.json.
yayinla.yml her saat çalıştırır: TikTok ve YouTube her saat, Instagram (Apify) 07:00, 20:00 ve 22:15'te, Instagram takipçisi 22:15'te, öbür takipçiler 07:00 ve 20:00'de okunur. Bir hesap tam okunamazsa eski hali kalır, sonraki saat yeniden denenir."""
import difflib, io, json, os, re, site, subprocess, sys, time, urllib.request
from datetime import datetime, timedelta, timezone
TR = timezone(timedelta(hours=3)); DOSYA = "izlenme_acik.json"
TEK = (os.environ.get("HESAP_TEK") or "").removeprefix("Yenile: ").strip() or None  # panelde yenile düğmesine basılan hesap: yalnız o okunur
TAM = TEK == "hepsi"  # elle başlatınca bütün hesaplar baştan okunur (yaklaşık 10 sent)
TEK = None if TAM else TEK
EL_HAK = 5  # düğmeyle günde en çok bu kadar Instagram okuması (tanesi 1 sentten az); ücretsiz Apify hakkı ay sonuna yetsin
HESAP = {"Ya Tutarsa": {"tiktok": "yatutarsa.ai", "youtube": "UCkpTrmyTlNqM8-gXJojWLYg"}, "Evin Sesi": {"tiktok": "evin.sesi"},
         "Library of Why": {"youtube": "UC_I7BNZT_4lAdtovSSodULA"}}


def yuva(z):
    """Ölçüm yuvası: '2026-12-25T09:10' -> '2026-12-25' (sabah), '2026-12-25T20:04' -> '2026-12-25a' (akşam); 07:00'den öncesi dünün akşamıdır, sabah ölçümünün yerini tutmasın."""
    if int(z[11:13]) < 7:
        return (datetime.fromisoformat(z[:10]) - timedelta(days=1)).strftime("%Y-%m-%d") + "a"
    return z[:10] + ("a" if int(z[11:13]) >= 20 else "")


def gece(z):
    """Akşam paylaşımları 22:00'de biter; bu saatten sonra Instagram bir kez daha okunur."""
    return z[11:16] >= "22:15" or z[11:13] < "07"


def takip_sayisi(p, m):
    """Sayfa metninden takipçi sayısı; bulunamazsa None. YouTube 1.000'den sonra yuvarlak verir (1.2K)."""
    x = re.search({"TikTok": r'"followerCount":(\d+)', "YouTube": r"([\d.,]+)([KMB]?) subscribers?\b"}[p], m)
    if not x:
        return None
    return round(float(x[1].replace(",", "")) * {"": 1, "K": 1e3, "M": 1e6, "B": 1e9}[x[2]]) if p == "YouTube" else int(x[1])


def takipciler(simdi):
    """Okunamayan hesap boş kalır, sonraki saat yeniden denenir."""
    from ozet import ADRES
    T, y = json.load(open("takipci.json", encoding="utf-8")) if os.path.exists("takipci.json") else {}, yuva(simdi.isoformat())
    yok = [(ad, p, u) for ad, a in ADRES.items() for p, u in a.items() if (ad == TEK if TEK else TAM or y not in T.get(ad, {}).get(p, {}))]

    def yaz(ad, p, n):
        g = T.setdefault(ad, {}).setdefault(p, {}); g[y] = n
        T[ad][p] = dict(sorted(g.items())[-80:])  # 40 gün
    ig = {u.strip("/").rsplit("/", 1)[-1].lower(): ad for ad, p, u in yok if p == "Instagram"}
    yok = [x for x in yok if x[1] != "Instagram"]
    if ig and os.environ.get("APIFY_TOKEN") and (TEK or TAM or gece(simdi.isoformat())):  # Instagram'ın açık sayfası takipçiyi günlerce eski veriyor (19 yazarken 32)
        try:
            for x in apify("instagram-profile-scraper", {"usernames": list(ig)}):
                if (ad := ig.get((x.get("username") or "").lower())) and x.get("followersCount") is not None:
                    yaz(ad, "Instagram", x["followersCount"])
        except Exception as e:
            print(f"::warning::Instagram takipçisi okunamadı: {type(e).__name__} {e}"[:200])
    if yok:
        pip("curl-cffi")
        from curl_cffi import requests
    for ad, p, u in yok:
        try:
            r = requests.get(u, impersonate="chrome", headers={"Accept-Language": "en"}, timeout=30)
            n = takip_sayisi(p, r.text)
            if n is None:
                raise ValueError(f"sayı yok, HTTP {r.status_code}")
            yaz(ad, p, n)
        except Exception as e:
            print(f"::warning::takipçi okunamadı {ad} {p}: {type(e).__name__} {e}"[:200])
        time.sleep(2)
    json.dump(T, open("takipci.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


def ig_izlenme(m):
    x = re.search(r'video_view_count\\*":\s*(\d+)', m)
    return int(x[1]) if x else None


def sec(G, once, bilinen, hak):
    """Buffer sayısı son ölçümden beri en çok artan (en az 100) `hak` kadar eski Instagram gönderisi."""
    art = lambda g: g["v"] - once.get(g["id"], g["v"])
    return sorted((g for g in G if g["id"] not in bilinen and art(g) >= 100), key=art, reverse=True)[:max(0, hak)]


def apify(aktor, govde):
    """Apify'ın Instagram okuyucularından birini çalıştırır; sonuç başına yaklaşık 0,26 sent."""
    ham = os.environ["APIFY_TOKEN"]
    anahtar = re.search(r"apify_api_\w+", ham)
    if not anahtar:
        raise ValueError(f"APIFY_TOKEN bir Apify anahtarı değil: {len(ham)} karakter, 'apify_api_' ile başlamıyor")
    r = urllib.request.Request("https://api.apify.com/v2/acts/apify~" + aktor + "/run-sync-get-dataset-items?maxTotalChargeUsd=0.12",
                               json.dumps(govde).encode(), {"Content-Type": "application/json", "Authorization": "Bearer " + anahtar[0]})
    return json.load(urllib.request.urlopen(r, timeout=330))


def reels(ne, n):
    """Kullanıcı adları ya da gönderi adresleri -> Instagram gönderileri (videoPlayCount: uygulamada görünen sayı)."""
    X = apify("instagram-reel-scraper", {"username": ne, "resultsLimit": n, "skipPinnedPosts": True})
    if not any(x.get("videoPlayCount") for x in X):
        raise ValueError(f"sayı gelmedi: {str(X)[:150]}")
    return [x for x in X if x.get("shortCode") and x.get("videoPlayCount")]


def gercek(C, G, hesap, simdi):
    """Gerçek Instagram izlenmeleri: her hesabın profilindeki son 2 (20:00) ya da son 1 (07:00 ve 22:15) video + yuva başına hızla artan en çok 3 eski video. Takipçiyle günde en çok 51 sonuç, ayda yaklaşık 4 dolar; ücretsiz hak 5 dolar.
    C["g"] {Buffer gönderisi: [izlenme, okunduğu an, o andaki Buffer sayısı]}, C["p"] {kısa kod: gönderi} (Buffer'ın görmediği gönderiler buradan eklenir). Olmazsa Buffer sayısı kalır."""
    if not os.environ.get("APIFY_TOKEN"):
        return
    an, kod = simdi.isoformat(timespec="minutes"), {re.search(r"/(?:reel|p)/([\w-]+)", g["l"])[1]: g["id"] for g in G}

    buf = {g["id"]: g["v"] for g in G}

    def al(ne, n):
        if C["n"] >= 6 and not TEK:  # yuva başına en çok 6 çalıştırma: hata hakkı bitirmesin
            return []
        C["n"] += not TEK
        X = reels(ne, n)
        C["g"] |= {kod[x["shortCode"]]: [x["videoPlayCount"], an, buf[kod[x["shortCode"]]]] for x in X if x["shortCode"] in kod}
        return X
    g = gece(an)
    iz = "g:" if g else ""  # 22:15 okuması 20:00'dekinden ayrı sayılır
    yeni = {k: ad for k, ad in hesap.items() if TEK or TAM or iz + k not in C["s"]}
    if TEK and yeni:
        gun = an[:10]
        if C.get("el", ["", 0])[0] != gun:
            C["el"] = [gun, 0]
        if C["el"][1] >= EL_HAK:
            return print("::notice::düğmeyle Instagram okuma hakkı bugünlük doldu")
        C["el"][1] += 1
    if yeni:
        X = al(list(yeni), 3 if TEK or TAM else 2 if yuva(an)[-1] == "a" and not g else 1)
        for x in X:
            if ad := yeni.get(x["ownerUsername"].lower()):
                C["p"][x["shortCode"]] = {"ad": ad, "m": (x.get("caption") or "")[:200], "v": x["videoPlayCount"], "z": an,
                                          "t": datetime.fromisoformat(x["timestamp"].replace("Z", "+00:00")).astimezone(TR).isoformat(timespec="minutes")}
        if X and not TEK:
            C["s"] += [iz + k for k in yeni]
        print("::notice::Apify:", len(X), "video,", len({x["ownerUsername"] for x in X}), "hesap, Buffer'da olmayan:", [x["ownerUsername"] + "/" + x["shortCode"] for x in X if x["shortCode"] not in kod])
    if TEK:
        return
    eski = sec(G, C.get("b", {}), {i for i, x in C["g"].items() if x[1] == an}, 3 - sum(i in C["s"] for i in kod.values()))
    if eski:
        X = al([g["l"] for g in eski], 1)
        C["s"] += [g["id"] for g in eski] if X else []
        print("::notice::Apify: hızlanan eski video", [(x["shortCode"], x["videoPlayCount"]) for x in X])
    C["b"] = {**C.get("b", {}), **{g["id"]: g["v"] for g in G}}


def canli(simdi):
    """Buffer izlenmeyi günde bir kez yeniler; TikTok, YouTube ve son 7 günün Instagram videoları herkese açık sayfadan da okunur -> canli.json {yuva, v:{gönderi: izlenme}, tl:{hesap: TikTok listesi}, yt:{hesap: {video: izlenme}}}.
    izlenme.py Buffer ile bunun büyüğünü alır. Okunamayan gönderi sonraki saat yeniden denenir; None: listede yok, bu yuvada bir daha aranmaz."""
    from ozet import ADRES, oku
    from izlenme import KAYNAK, YT_ID
    y = yuva(simdi.isoformat())
    C = json.load(open("canli.json", encoding="utf-8")) if os.path.exists("canli.json") else {}
    if C.get("yuva") != y:
        C = {"yuva": y, "v": {}, "g": C.get("g", {}), **{k: C.get(k, {}) for k in ("b", "p", "tl", "yt")}, "el": C.get("el", ["", 0])}
    C = {"g": {}, "p": {}, "tl": {}, "yt": {}, "s": [], "n": 0, **C}  # s: bu yuvada Apify'a sorulan hesap ve gönderiler, b: Buffer'ın önceki sayıları
    son, ig, hepsi, hazir = (simdi - timedelta(days=7)).isoformat(), {}, [], set()
    for depo, dosya in dict.fromkeys((k[1], k[2]) for k in KAYNAK if k[1]):
        ham = json.loads(oku(depo, "paylasim/" + dosya))
        if TEK or TAM or yuva(ham["zaman"]) == y:
            hazir.add((depo, dosya))
        for g in ham["gonderi"] if TEK or TAM or yuva(ham["zaman"]) == y else ():
            if g["s"] == "instagram" and re.search(r"/(?:reel|p)/", g.get("l") or ""):
                hepsi.append(g)
            if TEK or g["id"] in C["v"] or not g.get("l"):
                continue
            if g["s"] == "instagram" and g["t"] > son and (k := re.search(r"/(?:reel|p)/([\w-]+)", g["l"])):
                ig[g["id"]] = k[1]
    H = [k[0] for k in KAYNAK if (k[1], k[2]) in hazir]
    if ("cocuk-shorts", "izlenme_ham.json") in hazir:  # bu ikisinin Instagram'ı Kıpır Kukla'nın Buffer'ından okunur
        H += ["Ya Tutarsa", "Evin Sesi"]
    yaz = lambda: json.dump(C, open("canli.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    try:
        gercek(C, hepsi, {ADRES[ad]["Instagram"].strip("/").rsplit("/", 1)[-1].lower(): ad for ad in H if "Instagram" in ADRES[ad] and TEK in (None, ad)}, simdi)
    except Exception as e:
        print(f"::warning::Apify okunamadı: {type(e).__name__} {e}"[:300])
    yaz()
    tt = [k[0] for k in KAYNAK if k[1] and "TikTok" in ADRES[k[0]] and TEK in (None, k[0])]  # her saat
    yt = [ad for ad in YT_ID if TEK in (None, ad)]
    pip("yt-dlp[default,curl-cffi]")
    from curl_cffi import requests
    for ad in tt:  # elle paylaşılanlar Buffer'da yok, bu yüzden bütün liste saklanır
        try:
            L = [{**g, "m": g["m"][:200]} for g in tiktok(ADRES[ad]["TikTok"].split("@")[1].strip("/"))]
            if len(L) < max(1, len(C["tl"].get(ad, {}).get("g", [])) * .8):
                raise ValueError(f"liste eksik: {len(L)}")
            C["tl"][ad] = {"y": y, "z": simdi.isoformat(timespec="minutes"), "g": L}
        except Exception as e:
            print(f"::warning::TikTok izlenmesi okunamadı {ad}: {type(e).__name__} {e}"[:200])
    for ad in yt:
        L = [x.split("|", 3) for x in ytdlp("--skip-download", "--ignore-no-formats-error", "--sleep-requests", "1", "--print", "%(id)s|%(view_count)s|%(upload_date)s|%(title)s", f"https://www.youtube.com/playlist?list=UU{YT_ID[ad][2:]}").splitlines()]
        v, once = {x[0]: int(x[1]) for x in L if x[1].isdigit()}, C["yt"].get(ad, {}).get("v", {})
        if len(v) >= max(1, len(once) * .7):  # gizlenen video listeden düşer; yarım liste gelirse eskisi kalır
            C["yt"][ad] = {"y": y, "z": simdi.isoformat(timespec="minutes"), "v": v, "b": {x[0]: [x[3][:200], f"{x[2][:4]}-{x[2][4:6]}-{x[2][6:]}T23:59+03:00"] for x in L if x[2].isdigit()}}
        else:
            print(f"::warning::YouTube izlenmesi okunamadı {ad}")
    yaz()
    n = 0
    for i, x in ig.items():
        try:
            r = requests.get(f"https://www.instagram.com/reel/{x}/embed/captioned/", impersonate="chrome", timeout=30)
            if r.status_code == 429:  # Instagram yavaşlatıyor: zorlama, kalanlar sonraki saate
                break
            C["v"][i] = ig_izlenme(r.text); n += 1
        except Exception as e:
            print(f"Instagram okunamadı {x}: {type(e).__name__}")
        time.sleep(1.5)
    print("::notice::canlı okuma: Instagram", f"{n}/{len(ig)}, TikTok", [(a, len(C["tl"][a]["g"])) for a in tt if a in C["tl"]], "YouTube", [(a, len(C["yt"][a]["v"])) for a in yt if a in C["yt"]])
    yaz()


def temiz(m):
    """Emoji ve etiketleri atar: '🚘 A! 😂 | BÖLÜM 3 #araba' -> 'A! | BÖLÜM 3'."""
    m = re.sub(r"[\U0001f000-\U0001faff\u2190-\u2bff\ufe0f\u200d]|#[^\W\d]\w*", " ", m)
    return re.sub(r"\s+", " ", m).strip(" |—-")


def kisa(m, n=80):
    m = temiz(m)
    return (m if len(m) <= n else m[:n].rsplit(" ", 1)[0] + "…") or "Başlıksız video"


def esle(yt, tt):
    """YouTube başlığını, metni aynı başlıkla başlayan TikTok'a bağlar: {yt kimliği: tt kimliği}. En benzer çift önce, her video bir kez."""
    puan = []
    for y in yt:
        a = temiz(y["m"]).lower()
        for t in tt:
            b = temiz(t["m"]).lower()[:len(a) + 5]
            puan.append((difflib.SequenceMatcher(None, a, b, autojunk=False).ratio(), y["id"], t["id"]))
    cift = {}
    for p, y, t in sorted(puan, reverse=True):
        if p >= .7 and y not in cift and t not in cift.values():
            cift[y] = t
    return cift


def ytdlp(*a):
    return subprocess.run([sys.executable, "-m", "yt_dlp", "--ignore-errors", *a], stdout=subprocess.PIPE, text=True, timeout=1200).stdout


def kapaklar(D):
    """Eksik TikTok kapaklarını indirir; adresler birkaç günde öldüğü için liste yeniden okunur; kapağı olmayan video sayfada boş kutu görünür."""
    yok = [(ad, g["id"][3:]) for ad, d in D.items() for g in d["gonderi"] if g["s"] == "tiktok" and not os.path.exists(f"kapak/{g['id'][3:]}.jpg")]
    if not yok:
        return
    pip("yt-dlp[default,curl-cffi]", "pillow", "pillow-heif")
    from PIL import Image
    import pillow_heif
    pillow_heif.register_heif_opener()
    al = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=30).read()
    os.makedirs("kapak", exist_ok=True)
    adres = {x["id"]: next((t["url"] for t in x.get("thumbnails") or [] if t["id"] == "cover"), None) for ad in {a for a, _ in yok}
             for x in json.loads(ytdlp("--flat-playlist", "-J", f"https://www.tiktok.com/@{HESAP[ad]['tiktok']}"))["entries"]}
    for _, x in yok:
        try:
            r = Image.open(io.BytesIO(al(adres[x]))).convert("RGB")
            r.thumbnail((216, 384)); r.save(f"kapak/{x}.jpg", quality=80)
        except Exception as e:
            print(f"::warning::kapak yok {x}: {type(e).__name__} {e}"[:300])


def pip(*a):
    subprocess.run([sys.executable, "-m", "pip", "install", "-q", "--break-system-packages", *a], check=True)
    site.addsitedir(site.getusersitepackages())  # klasör yeni açıldıysa bu çalışma onu görmez


def tiktok(ad):
    E = json.loads(ytdlp("--flat-playlist", "-J", f"https://www.tiktok.com/@{ad}"))["entries"]
    return [{"id": "tt:" + x["id"], "s": "tiktok", "m": x.get("description") or x["title"], "v": x["view_count"],
             "t": datetime.fromtimestamp(x["timestamp"], TR).isoformat(timespec="minutes")} for x in E]


def youtube(kanal, tt, eski):
    akis, x = {}, ""
    try:
        x = urllib.request.urlopen(f"https://www.youtube.com/feeds/videos.xml?channel_id={kanal}", timeout=30).read().decode()
        akis = dict(re.findall(r"<yt:videoId>([^<]+)</yt:videoId>.*?<published>([^<]+)", x, re.S))
    except OSError as e:
        print("akış okunamadı:", e)
    G = []
    for s in ytdlp("--skip-download", "--ignore-no-formats-error", "--sleep-requests", "1", "--print", "%(id)s|%(view_count)s|%(title)s", f"https://www.youtube.com/playlist?list=UU{kanal[2:]}").splitlines():
        y, v, m = s.split("|", 2)
        v = int(v) if v.isdigit() else eski.get("yt:" + y, {}).get("v")
        if v is not None:
            G.append({"id": "yt:" + y, "s": "youtube", "m": m, "v": v})
    c, son = esle(G, tt), datetime.now(TR).isoformat(timespec="minutes")
    zaman = {t["id"]: t["t"] for t in tt}
    for g in G:  # yeniden eskiye sıralı
        y = g["id"][3:]
        # shortcut: akış yalnız son 15 videonun tarihini verir; TikTok'ta eşi de olmayan eski videoya bir yenisinin tarihi yazılır, kesin tarih için YouTube API
        son = g["t"] = datetime.fromisoformat(akis[y]).astimezone(TR).isoformat(timespec="minutes") if y in akis else zaman.get(c.get(g["id"])) or eski.get(g["id"], {}).get("t") or son
        g["yatay"] = f"/shorts/{y}" not in x if y in akis else eski.get(g["id"], {}).get("yatay", False)
    return G, c


def main():
    simdi = datetime.now(TR)
    try:
        takipciler(simdi)
    except Exception as e:  # izlenme ölçümünü durdurmasın
        print("::warning::takipçi sayıları okunamadı:", type(e).__name__, e)
    try:
        canli(simdi)
    except Exception as e:  # olmazsa Buffer sayısı kalır
        print("::warning::canlı okuma bozuldu:", type(e).__name__, e)
    D = json.load(open(DOSYA, encoding="utf-8")) if os.path.exists(DOSYA) else {}
    pip("yt-dlp[default,curl-cffi]")
    for ad in HESAP if not TEK else {TEK} & set(HESAP):
        h, eski = HESAP[ad], {g["id"]: g for g in D.get(ad, {}).get("gonderi", [])}
        try:
            tt = tiktok(h["tiktok"]) if "tiktok" in h else []
            yt, c = youtube(h["youtube"], tt, eski) if "youtube" in h else ([], {})
            for s, G in (("tiktok", tt), ("youtube", yt)):
                once = sum(g["s"] == s for g in eski.values())
                if s in h and len(G) < max(1, once * .8):  # yarım liste gelirse sahte düşüş yazılmasın
                    raise ValueError(f"{s} eksik geldi: {len(G)}, önceki {once}")
        except Exception as e:
            print("::warning::OKUNAMADI:", ad, type(e).__name__, e); continue
        for g in yt + tt:  # f: aynı videonun ortak anahtarı
            g["f"] = c.get(g["id"], g["id"])
            g["m"] = g["m"][:200]
        D[ad] = {"zaman": simdi.isoformat(timespec="minutes"), "gonderi": yt + tt}
        print(ad, len(tt), "TikTok", sum(g["v"] for g in tt), "|", len(yt), "YouTube", sum(g["v"] for g in yt), "| eşleşen", len(c))
    json.dump(D, open(DOSYA, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    kapaklar(D)


assert yuva("2026-12-25T09:10") < yuva("2026-12-25T20:00+03:00") < yuva("2026-12-26T08:00")
assert yuva("2026-12-28T00:57") == "2026-12-27a" and gece("2026-12-28T00:57") and gece("2026-12-27T22:20") and not gece("2026-12-27T20:04")
assert takip_sayisi("TikTok", '"followerCount":42') == 42 and takip_sayisi("YouTube", "1.2K subscribers") == 1200 and takip_sayisi("YouTube", "x") is None
assert ig_izlenme(r'\"video_view_count\":5248,') == 5248 and ig_izlenme("yok") is None
_a = [{"id": str(i), "v": 500} for i in range(4)]
assert [g["id"] for g in sec(_a, {"1": 100, "2": 450, "3": 0}, {"3"}, 3)] == ["1"] and sec(_a, {"1": 100}, set(), -2) == []
assert temiz("🚘 A! 😂 | BÖLÜM 3 #araba") == "A! | BÖLÜM 3" and temiz("X | Ya Tutarsa #9") == "X | Ya Tutarsa #9" and kisa("#onthisday ") == "Başlıksız video"
_e = esle([{"id": "a", "m": "Bina Tuttu | Ya Tutarsa #2"}, {"id": "b", "m": "Kasa Kapandı | Ya Tutarsa #6"}], [{"id": "c", "m": "Bina Tuttu | Ya Tutarsa #2 Kredi reddedildi"}])
assert _e == {"a": "c"}
if __name__ == "__main__":
    main()
