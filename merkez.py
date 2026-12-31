"""Paylaşım Merkezi'nin video listesi -> merkez-veri.json (merkez/ okur). Kullanım: merkez.py <depoların klasörü>. izlenme.py'den sonra çalışır.
Her video için: hangi hesabın videosu, hangi hesapta/platformda ne zaman paylaşıldı, Buffer'da planlı mı, metin, kapak zamanı, kategori."""
import csv, json, os, re, sys, urllib.request
from datetime import datetime, timedelta
from urllib.parse import quote
from ozet import ADRES, TR, git, oku, tarih, videolar
from izlenme import KAYNAK, PL, sade
from merkez_kontrol import oz

R, A, E, N, C = "randomania-videos", "animasyontarih-videos", "SNEYVER42-esnaf-sokagi", "nur-yolu-videos", "cocuk-shorts"
KISA = {R: "r", A: "a", E: "e", N: "n", C: "c"}
# kimlik, ad, renk, önerilen saatler
HESAP = [("merak", "Merak Köşesi", "#0f8b8d", ["19:30"]), ("bunu", "Bunu Biliyor musun", "#7b3fa0", ["20:15"]), ("gizli", "Gizli Dosya", "#b3202c", ["18:30"]),
         ("rnd", "Randomania", "#0092c7", ["20:30"]), ("anim", "Animasyon Tarih", "#a8651c", ["19:00"]), ("esnaf", "Esnaf Sokağı", "#c4511b", ["19:45"]),
         ("nur", "Nur Yolu", "#2f7d4f", ["09:00", "13:00", "19:30"]), ("kukla", "Kıpır Kukla", "#d6336c", ["19:00"]), ("tutar", "Ya Tutarsa", "#8a6d00", ["20:00"]), ("evin", "Evin Sesi", "#4a5fc1", ["19:15"]),
         ("why", "Library of Why", "#1f5c46", ["17:00"])]
EK = json.load(open("merkez-ek.json", encoding="utf-8"))
HAZIR = json.load(open("merkez-metin.json", encoding="utf-8"))  # depolardan toplanan hazır metinler: r = randomania-videos dosyaları, evin/tutar = dosyası depoda olmayan bölümler
KIM = {ad: i for i, ad, *_ in HESAP}
YT = {"rnd": "UCEKdfXg502jHrDv2-zLQJlg", "nur": "UCWSRgxat2B2pbPDuRNvNqFg", "kukla": "UC8biopJT6TIQX-6K_S_8Zew", "tutar": "UCkpTrmyTlNqM8-gXJojWLYg", "why": "UC_I7BNZT_4lAdtovSSodULA"}
GIZEM = r"rnd|zz|gece2|asansor|yanlis|gunluk|otobus|ikikapi|r_|v6_|v9_kripto|v9_gizem|v10_kar_|v10_otuz|v11_akil|v12_(kar_|kapi|kutular)|v13_(kedi_|asansor|koy|tren)|v14_|v15_|v16_|s(28|29|30|38|39|40)_"
MERAK = r"s(06|27|31|32|33|34|35|36|37)_|v12_(yanki|mikrodalga|sessiz|mesaj|orbiter)|v10_internet"
TARIH = r"v3_(kahve|cay)|v8_|v9_(tarih|sim|yumurta)|v11_|v13_(kola|anti|vene|kata)|sivlilik|s\d\d_"
YA = r"v10_|v12_|ay\.|telefon|v13_ahtapot"


def kategori(depo, f):
    """Dosya adından konu. Yalnız süzmek için; paylaşımı engellemez."""
    if depo != R:
        return {A: "Tarih animasyonu", E: "Esnaf komedisi", N: "Siyer", C: "Çocuk"}[depo]
    for ad, k in (("Zincir sorun", "zincir_"), ("Güncel", "fon_|anatolia"), ("Gizem", GIZEM), ("Merak edilenler", MERAK), ("Tarih ve yerler", TARIH), ("Ya olsaydı", YA)):
        if re.match(k, f):
            return ad
    return "Merak edilenler"


def paket(t):
    """Yükleme paketinin (.md) Türkçe başlık, açıklama, etiket ve sabit yorumu: {b, m, et, sy}. Metin ya ``` kutusunda ya da '## ' başlığının altındadır."""
    x = {}
    for k, ad in (("b", "Başlık"), ("m", "Açıklama"), ("et", "Etiketler"), ("sy", "Sabit yorum")):
        if m := re.search(rf"^(?:\*\*|## )?(?:Türkçe )?{ad}\b[^\n]*\n+(?:```\n(.*?)\n```|(.*?)(?=\n## |\Z))", t, re.M | re.S | re.I):
            x[k] = (m[1] or (m[2].split("\n")[0] if k == "b" else m[2])).strip()
    return x


def gun_saat(s, saat, simdi):
    """'26 Aralık 2026 Cumartesi' + '20:00' -> 2026-12-26T20:00"""
    m = re.match(r"(\d+) (\S{3})", s)
    return tarih(f"{m[1]} {m[2]} {saat} planlı", simdi)[:16]


def gunu(t):
    """Paylaşım günü: 05:00'ten önce çıkan video önceki günün işidir (uygulama.js pg ile aynı)."""
    return (datetime.fromisoformat(t[:16]) - timedelta(hours=5)).isoformat()[:10] if len(t) >= 16 else t[:10]


def boyutlar(depo):
    """final/ klasöründeki dosya boyutları (bayt). Git'ten okumak bütün videoları indirirdi."""
    r = urllib.request.Request(f"https://api.github.com/repos/SNEYVER42/{depo}/git/trees/HEAD:final")
    if os.environ.get("GH_TOKEN"):
        r.add_header("Authorization", "Bearer " + os.environ["GH_TOKEN"])
    with urllib.request.urlopen(r, timeout=60) as y:
        return {x["path"]: x["size"] for x in json.load(y)["tree"] if x["type"] == "blob"}


def topla(simdi, izl, boyut):
    V = {}
    an = simdi.isoformat()

    def video(depo, f, b):
        v = V.get((depo, f))
        if not v:
            v = V[depo, f] = {"id": f"{KISA[depo]}-{f[:-4]}", "b": sade(b), "u": f"https://raw.githubusercontent.com/SNEYVER42/{depo}/main/final/{quote(f)}",
                              "mb": round(boyut.get(depo, {}).get(f, 0) / 1048576), "k": kategori(depo, f), "h": {}, "m": {}}
        return v

    def durum(v, h, d, p, f=None):
        """d: 'paylaşıldı...' | ISO saat (Buffer'da planlı) | boş. p: platformlar. Saati geçmiş plan paylaşılmış sayılır."""
        x = v["h"].setdefault(h, {"p": {}, "bf": {}})
        for s in p:
            if d and d[:4] == "payl":
                m = re.match(r"paylaşıldı (\d+) (\S+)", d)
                x["p"].setdefault(s, tarih(f"{m[1]} {m[2]} 12:00 planlı", simdi)[:10] if m else "")
            elif d and d > an:
                x["bf"][s] = d[:16]
            elif d:
                x["p"].setdefault(s, d[:10])

    oku_satir = lambda depo, yol: [r for r in list(csv.reader(oku(depo, yol).splitlines()))[1:] if r]
    var = {d: videolar(d) for d in KISA}
    q = {x["file"].rsplit("/", 1)[-1]: x for x in json.loads(oku(R, "queue.json"))}
    metin = json.loads(oku(R, "paylasim/insta_metin.json"))
    ab = {r[0]: r[2:4] for r in oku_satir(R, "paylasim/ab_secenekleri.csv") if len(r) > 3}

    def yazi(f, b):
        if f in metin:
            return metin[f]
        if (q.get(f, {}).get("ig") or "").strip():
            return q[f]["ig"].strip()
        if HAZIR["r"].get(f, {}).get("m"):
            return HAZIR["r"][f]["m"]
        # yeni video, metni henüz yazılmamış: randomania-videos/paylasim'daki plan betiklerinin Buffer'a koyduğu kalıp
        if f in ab:
            return f"{b}\n\nA: {ab[f][0]}\nB: {ab[f][1]}\n\nA mı, B mi? İkinci bölümü yorumlara göre yapıyoruz.\n\n#gizem #hikaye #keşfet #reels"
        return f"{b}\n\n#keşfet #reels"
    for r in oku_satir(R, "paylasim/plan.csv"):
        if r[1] not in var[R]:
            continue
        v = video(R, r[1], r[0])
        v["m"][""] = yazi(r[1], v["b"])
        for i, h in ((2, "merak"), (3, "bunu"), (4, "gizli")):
            if len(r) > i and r[i].strip():
                durum(v, h, tarih(r[i], simdi) or (r[i] if r[i].startswith("payl") else ""), ["Instagram"])
    elle = {}  # Randomania'nın elle paylaşılacak dosyası: başlığı değiştirilmiş olsa da o gün çıkan gönderi odur
    for r in oku_satir(R, "paylasim/randomania.csv"):
        if r[1] in var[R]:
            v = video(R, r[1], r[2])
            v["m"].setdefault("", yazi(r[1], v["b"]))
            g = tarih(r[3], simdi)
            durum(v, "rnd", g or (r[3] if r[3].startswith("payl") else ""), ["Instagram", "TikTok"])
            # 31 Aralık'tan beri YouTube'u kullanıcı elle paylaşır: her gün Instagram ve TikTok'takiyle aynı video. Gece planlayıcısı satırı "paylaşıldı" yapınca kart 05:00'e kadar kalır.
            e = r[3].startswith("payl") and tarih(r[3].replace("paylaşıldı ", "") + " 20:00 planlı", simdi)
            if r[3].startswith("payl") and (not e or e[:10] < "2026-12-31"):
                durum(v, "rnd", r[3], ["YouTube"])
            elif (e and e[:10] >= "2027" or g) and (e or g)[:10] >= gunu(an):
                v["h"]["rnd"]["el"] = {"YouTube": (e or g)[:16]}
            if m := re.match(r"elle paylaşılacak \((\d+ \S+)\)", r[3]):
                elle[tarih(m[1] + " 12:00 planlı", simdi)[:10]] = v
            x = q.get(r[1], {})
            if (x.get("tt") or "").strip():
                v["m"]["TikTok"] = x["tt"].strip()
            z = HAZIR["r"].get(r[1], {})
            if z.get("r"):  # Randomania'nın kendi metni; diğer hesaplar "m" metnini kullanır
                v["mh"] = {"rnd": z["r"]}
            v["yb"] = (x.get("yt_title") or "").replace("#shorts", "").strip() or z.get("yb") or (f"{v['b']}: A mı B mi?" if r[1] in ab else v["b"])
    m = json.loads(oku(A, "paylasim/metin.json")); el = {x["video"].rsplit("/", 1)[-1]: (g, x["metin"]) for g, x in json.loads(oku(A, "paylasim/tiktok_elle.json")).items()}
    for r in oku_satir(A, "paylasim/plan.csv"):
        if r[1] in var[A]:
            v = video(A, r[1], r[0]); v["kz"] = .7
            v["m"][""] = m.get(r[1]) or el.get(r[1], ("", ""))[1] or f"{r[0]}\n\n#tarih #animasyon #animasyontarih"
            durum(v, "anim", tarih(r[2], simdi) or (r[2] if r[2].startswith("payl") else ""), ["Instagram"])
            if r[1] in el and el[r[1]][0] >= an[:10]:
                v["h"]["anim"]["el"] = {"TikTok": el[r[1]][0] + "T21:00"}
    for x in json.loads(oku(E, "paylasim/kuyruk.json")):
        f = x["dosya"].rsplit("/", 1)[-1]
        if f in var[E] and not x.get("atlandi"):
            b = re.split(r"[\n\U00010000-\U0010ffff\u2600-\u27bf]", x["aciklama"])[0].strip()
            v = video(E, f, b); v["m"][""] = x["aciklama"]; v["no"] = f"Bölüm {int(f[1:].split('_')[0])}"
            p = x.get("planlandi", "").replace(" ", "T")
            durum(v, "esnaf", p and p + ":00+03:00", ["Instagram", "TikTok"])
    P = json.loads(oku(N, "paylasim/plan.json"))
    pk = {}  # YouTube'da planlı Shorts'ların yükleme paketleri: başlık -> paket
    for y in git(N, "ls-tree", "--name-only", "HEAD", "tanitim/").splitlines():
        if re.fullmatch(r"tanitim/shorts-[\w-]+-yukleme\.md", y):
            for k in re.split(r"^## ", oku(N, y), flags=re.M)[1:]:
                x = paket(k)
                if m := re.search(r"\*\*Gün:\*\* (.+), (\d\d:\d\d)", k):
                    pk[x["b"]] = {**x, "t": gun_saat(m[1], m[2], simdi)}
    el = {f: (gun_saat(g, s, simdi), m) for g, s, f, m in re.findall(r"^(\d+ \S+)[^\n,]*, (\d\d:\d\d) · final/(\S+\.mp4)[^\n]*\n```\n(.*?)\n```", oku(N, "tanitim/tiktok-elle.md"), re.M | re.S)}
    for x in P:
        if x["dosya"] in var[N]:
            v = video(N, x["dosya"], x.get("baslik") or x["metin"].split("\n")[0].rstrip("."))
            v["m"][""] = x["metin"]; v["yb"] = v["b"]; v["kz"] = x.get("kapak_ms", 0) / 1000
            if x.get("metin_yt"):
                v["m"]["YouTube"] = x["metin_yt"]
            if x.get("instagram", "") < "2026-12-29":  # 29 Aralık'tan beri Instagram'ı kullanıcı elle paylaşır: çıktığı ancak yayında görülünce işaretlenir
                durum(v, "nur", x.get("instagram"), ["Instagram"])
            elif x["instagram"][:10] >= an[:10]:
                v["h"].setdefault("nur", {"p": {}, "bf": {}})["el"] = {"Instagram": x["instagram"][:16], **({"TikTok": x["tiktok"][:16]} if x.get("elle") and x.get("tiktok") else {})}
            if not x.get("elle"):
                durum(v, "nur", x.get("tiktok"), ["TikTok"])
            z = pk.get(v["b"], {}); y = EK["nur"]["yt_saat"].get(x["dosya"]) or z.get("t") or x.get("instagram")
            durum(v, "nur", y and y[:16] + ":00+03:00", ["YouTube"])  # YouTube Studio'da planlı (gerçek saatler merkez-ek.json yt_saat)
            v.update({k: z[k] for k in ("et", "sy") if k in z})
            if x["dosya"] in el:
                g, m = el[x["dosya"]]
                if m != x["metin"]:
                    v["m"]["TikTok"] = m
                if g[:10] >= an[:10]:
                    v["h"]["nur"].setdefault("el", {})["TikTok"] = g
    for x in EK["nur"]["dosya"]:
        if x["dosya"] in var[N] and (N, x["dosya"]) not in V:
            v = video(N, x["dosya"], x["b"]); v["m"] = x["m"]; v["yb"] = v["b"]; v["kz"] = x["kz"]; v["once"] = x["once"]
            durum(v, "nur", "", ["Instagram"])
    m = json.loads(oku(C, "paylasim/metin.json"))
    for r in oku_satir(C, "paylasim/plan.csv"):
        if r[1] in var[C]:
            v = video(C, r[1], r[0]); x = m.get(r[1], {})
            v["m"][""] = x.get("metin") or r[0]; v["yb"] = r[0]; v["kz"] = x.get("kapak_ms", 0) / 1000
            durum(v, "kukla", r[2] if r[2].startswith("payl") else "", ["YouTube"])
            if (g := tarih(r[2], simdi)) and g[:10] >= an[:10]:  # 30 Aralık'tan beri kullanıcı elle paylaşır
                v["h"].setdefault("kukla", {"p": {}, "bf": {}})["el"] = {"YouTube": g[:16]}
    # Platformlardan ölçülen gerçek paylaşımlar plan dosyalarını düzeltir: elle paylaşılan eklenir, çıkmamış olan geri alınır
    dosya = {v["u"]: v for v in V.values()}
    for k in izl["kanallar"]:
        h = KIM[k["ad"]]
        for x in k["videolar"]:
            iz = sum(o[0] or 0 for o in x["p"].values())
            v = dosya.get(x.get("i")) or (h == "rnd" and elle.get(x["t"][:10])) or None
            if not v:  # dosyası depoda olmayan (telefondan paylaşılmış, uzun bölüm): yalnız "paylaşıldı" olarak görünür
                l = {s: u for s, u in (("YouTube", x.get("y") and "https://youtu.be/" + x["y"]), ("TikTok", x.get("tt") and ADRES[k["ad"]]["TikTok"].rstrip("/") + "/video/" + x["tt"]), ("Instagram", x.get("ig") and f"https://www.instagram.com/reel/{x['ig']}/")) if u and s in x["p"]}
                i = "y-" + (x.get("y") or x.get("tt") or x.get("ig") or "")
                if len(i) > 2:
                    V["", i] = {"id": i, "b": x["b"], "k": "Yayındakiler", "l": l, "iz": {h: iz}, "ip": {h: x.get("no", {})}, "kp": x.get("kapak") or x.get("y") and f"https://i.ytimg.com/vi/{x['y']}/hqdefault.jpg", "h": {h: {"p": {s: x["t"][:10] for s in x["p"]}}}, "m": {}}
            if v:
                v.setdefault("iz", {})[h] = iz
                if x.get("no"):
                    v.setdefault("ip", {})[h] = x["no"]
                y = v["h"].setdefault(h, {"p": {}, "bf": {}, })
                for s in x["p"]:
                    y["p"][s] = gunu(x["t"]); y["bf"].pop(s, None)
                    if h == "rnd":
                        y.get("el", {}).pop(s, None)  # YouTube'da zaten var: Instagram'a sonra girse de ikinci kez istenmez
                if h == "rnd":  # üç platformdan birinde ölçülmediyse orada çıkmamıştır (YouTube günlük sınırı gibi)
                    for s in [s for s in y["p"] if s not in x["p"] and y["p"][s] < (simdi - timedelta(days=2)).isoformat()[:10]]:
                        del y["p"][s]
    for x in EK["nur"]["uzun"]:
        z = paket(oku(N, x["paket"]))
        v = V.setdefault(("", "y-" + x["y"]), {"id": "y-" + x["y"], "k": "Yayındakiler", "l": {"YouTube": "https://youtu.be/" + x["y"]}, "kp": x.get("kapak"), "h": {"nur": {"bf": {"YouTube": x["t"]}}}})
        v.update({"b": z["b"], "yb": z["b"], "m": {"": z["m"]}, "et": z["et"], "sy": z["sy"]})
    for x in EK["why"]:  # YouTube Studio'da planlı; çıkanı izlenme.json zaten ekledi
        V.setdefault(("", "y-" + x["y"]), {"id": "y-" + x["y"], "b": x["b"], "k": "Yayındakiler", "l": {"YouTube": "https://youtu.be/" + x["y"]}, "h": {"why": {"bf": {"YouTube": x["t"][:16]}}}, "m": {}})["yb"] = x["b"]
    for v in V.values():
        v["h"] = {h: {k: w for k, w in x.items() if w} for h, x in v["h"].items()}
    return list(V.values())


def son_gonderiler(simdi):
    """Son 10 günün herkese açık gönderileri; panel 'gerçekten yayınlandı mı' kontrolünü bununla yapar: {hesap: {platform: [[an, adres, metin başı]]}}."""
    S, eski = {}, (simdi - timedelta(days=10)).isoformat()
    ekle = lambda ad, s, t, u, m: t > eski and S.setdefault(KIM[ad], {}).setdefault(s, []).append([t[:16], u, re.sub(r"\s+", " ", m)[:90]])
    if os.path.exists("canli.json"):
        D = json.load(open("canli.json", encoding="utf-8"))
        for ad, L in D.get("tl", {}).items():
            for g in L["g"]:
                ekle(ad, "TikTok", g["t"], ADRES[ad]["TikTok"].rstrip("/") + "/video/" + g["id"][3:], g["m"])
        for k, g in D.get("p", {}).items():
            ekle(g["ad"], "Instagram", g["t"], f"https://www.instagram.com/reel/{k}/", g["m"])
    if os.path.exists("izlenme_acik.json"):
        for ad, L in json.load(open("izlenme_acik.json", encoding="utf-8")).items():
            for g in L["gonderi"]:
                s = {"tiktok": "TikTok", "youtube": "YouTube"}[g["s"]]
                ekle(ad, s, g["t"], (ADRES[ad]["TikTok"].rstrip("/") + "/video/" if s == "TikTok" else "https://www.youtube.com/shorts/") + g["id"][3:], g["m"])
    if os.path.exists("merkez-son.json"):  # kontrol.py: saatte bir doğrudan sayfalardan okunan son gönderiler
        for h, X in json.load(open("merkez-son.json", encoding="utf-8")).items():
            for s, L in X.items():
                y = S.setdefault(h, {}).setdefault(s, [])
                y += [g for g in L if g[0] > eski and g[1] not in {z[1] for z in y}]
    return S


def gercek(V, S, izl, ham, simdi):
    """Plan dosyaları yalnız niyeti söyler. Yayında metniyle görülen gönderi, Buffer'ın bugünkü sonucu ve hatası onların yerine geçer.
    V'yi düzeltir; sunucunun (merkez-sunucu/worker.js) okuduğu kısa listeyi döndürür."""
    M, F, bugun = {}, {}, simdi.isoformat()[:10]
    for v in V:
        if v.get("u"):
            F[v["u"].rsplit("/", 1)[-1]] = v
        for h in v["h"]:
            m = {**v["m"], **v.get("mh", {}).get(h, {})}
            for s in ("Instagram", "TikTok", "YouTube"):
                for t in (v.get("yb"), v["b"]) if s == "YouTube" else (m.get(s) or m.get(""),):
                    if len(oz(t)) > 5:
                        M.setdefault((h, s, oz(t)), v)
    U = {v["u"]: v for v in V if v.get("u")}
    cikti = {(U[x["i"]]["id"], KIM[k["ad"]], s) for k in izl["kanallar"] for x in k["videolar"] if x.get("i") in U for s in x["p"]}  # ölçülmüş gönderiler

    def yayinda(v, h, s, g):
        y = v["h"].setdefault(h, {})
        y.setdefault("p", {}).setdefault(s, g)
        y.get("bf", {}).pop(s, None)
        cikti.add((v["id"], h, s))
    for h, X in S.items():
        for s, L in X.items():
            for t, _, m in L:
                if v := M.get((h, s, oz(m))):
                    yayinda(v, h, s, gunu(t))
    bk, kopuk = [], []
    for ad, (P, z) in ham.items():
        h, son = KIM[ad], {}
        L = [(v, PL[x["s"]], x) for x in P if PL.get(x["s"]) in ADRES[ad] and (v := F.get(x["f"]) or M.get((h, PL[x["s"]], oz(x["m"]))))]
        dolu = {s for _, s, x in L if x["d"] == "scheduled"}
        for v in V if z > (simdi - timedelta(hours=12)).isoformat() else ():  # Buffer'ın listesi tazeyse plan dosyasındaki saatler yerine o geçer
            for s in dolu if h in v["h"] else ():
                v["h"][h].get("bf", {}).pop(s, None)
                if v["h"][h].get("p", {}).get(s) == bugun == z[:10] and (v["id"], h, s) not in cikti and not any(w is v and q == s for w, q, _ in L):
                    del v["h"][h]["p"][s]  # bugün planlıydı, Buffer'dan silinmiş
        for v, s, x in sorted(L, key=lambda y: y[2]["t"]):
            if x["d"] != "scheduled":
                son[s] = x
            if x["d"] == "sent":
                yayinda(v, h, s, gunu(x["t"]))
            elif x["d"] == "scheduled" and (v["id"], h, s) not in cikti:
                y, eski = v["h"].setdefault(h, {}), x["t"][:10] < bugun  # saati bugün geçen "çıktı" sayılmaz, sonucu beklenir (31 Aralık: Svalbard çıkmadan yeşil yandı)
                y.get("p", {}).pop(s, None)  # öbür platformda paylaşılmış olması burada çıktığını göstermez
                y.setdefault("p" if eski else "bf", {})[s] = x["t"][:10 if eski else 16]
            elif x["d"] == "error" and (v["id"], h, s) not in cikti:
                v["h"].setdefault(h, {}).get("p", {}).pop(s, None)
                if "daily posting limit" not in x["n"] and x["t"] > (simdi - timedelta(days=3)).isoformat():  # günlük sınıra takılanı planlayıcı kendisi yeniden koyar
                    v["h"][h].setdefault("ht", {})[s] = [x["t"][:16], x["n"]]
            bk.append([v["id"], h, s, x["t"][:16], x["d"], x.get("n", ""), z])
        kopuk += [[h, s] for s, x in son.items() if "authorization" in x.get("n", "")]
    var = {tuple(x[:3]) for x in bk}
    bz = {KIM[ad]: z for ad, (_, z) in ham.items() if ad != "Nur Yolu"}  # Buffer listesi ne zaman okundu: gönderinin saatinden eskiyse "çıkmadı" denmez
    bk += [[v["id"], h, s, t, "scheduled", "", bz.get(h, "")] for v in V for h, y in v["h"].items() for s, t in y.get("bf", {}).items() if (v["id"], h, s) not in var]  # YouTube Studio'da planlı olanlar
    a, b = (simdi - timedelta(hours=30)).isoformat(), (simdi + timedelta(hours=30)).isoformat()
    bk = sorted((x for x in bk if a < x[3] < b), key=lambda x: x[3])
    for v in V:
        v["h"] = {h: {k: w for k, w in x.items() if w} for h, x in v["h"].items()}
    kisa = {x[0] for x in bk}
    return kopuk, {"z": simdi.isoformat(timespec="minutes"), "h": {i: {"ad": ad, "p": ADRES[ad], **({"yt": YT[i]} if i in YT else {})} for i, ad, *_ in HESAP}, "bk": bk, "bz": bz,
                   "v": {v["id"]: {k: v[k] for k in ("b", "u", "m", "mh", "yb") if k in v} for v in V if v["id"] in kisa},
                   "cik": [[v["id"], h, s, v["b"], v.get("iz", {}).get(h, 0) if min(y["p"].values()) == bugun else 0] for v in V for h, y in v["h"].items() for s, g in y.get("p", {}).items() if g == bugun]}


def buffer_plani():
    """{hesap adı: (Buffer'daki planlı, hatalı ve bugün giden gönderiler, okunma anı)}"""
    X = {}
    for ad, depo, dosya, kanal in KAYNAK:
        if depo:
            try:
                d = json.loads(oku(depo, "paylasim/" + dosya))
                X[ad] = ([x for x in d["plan"] if (not kanal or x["k"] == kanal) and (x["d"] == "sent" or ad != "Nur Yolu" and (ad, x["s"]) != ("Randomania", "youtube"))], d["plan_zaman"])  # elle paylaşılan yerde Buffer'da kalan plan ve hatalar sayılmaz
            except Exception as e:
                print(f"::warning::Buffer planı okunamadı {ad}: {type(e).__name__} {e}"[:200])
    return X


def main():
    simdi = datetime.now(TR)
    izl = json.load(open("izlenme.json", encoding="utf-8"))
    boyut, eski = {}, {}
    if os.path.exists("merkez-boyut.json"):
        eski = json.load(open("merkez-boyut.json", encoding="utf-8"))
    for d in KISA:
        try:
            boyut[d] = boyutlar(d)
        except Exception as e:
            print(f"::warning::boyut okunamadı {d}: {type(e).__name__} {e}"[:200]); boyut[d] = eski.get(d, {})
    json.dump(boyut, open("merkez-boyut.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    V, S = topla(simdi, izl, boyut), son_gonderiler(simdi)
    kopuk, D = gercek(V, S, izl, buffer_plani(), simdi)
    json.dump(D, open("merkez-durum.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    foto = {k["ad"]: k["profil"] for k in izl["kanallar"]}
    takip = json.load(open("takipci.json", encoding="utf-8")) if os.path.exists("takipci.json") else {}
    H = [{"id": i, "ad": ad, "renk": r, "saat": s, "foto": foto.get(ad), "p": ADRES[ad], "gun": 1, "tk": {s: [g[max(g)], max(g)[:10] + ("T20:00+03:00" if max(g)[10:] else "T07:00+03:00")] for s, g in takip.get(ad, {}).items() if g}, **({"yt": YT[i]} if i in YT else {})} for i, ad, r, s in HESAP]
    json.dump({"z": simdi.isoformat(timespec="minutes"), "hesaplar": H, "videolar": V, "son": S, "bz": D["bz"], "kopuk": kopuk, "apk": int(open("merkez-android/surum.txt").read()), "hazir": {h: HAZIR[h] for h in ("evin", "tutar")}}, open("merkez-veri.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    for h in H:
        X = [v["h"][h["id"]] for v in V if h["id"] in v["h"]]
        print(h["ad"], "| video", len(X), "| paylaşılan", sum(bool(x.get("p")) for x in X), "| Buffer'da", sum(bool(x.get("bf")) for x in X))


_v = lambda i, m, **h: {"id": i, "b": i, "u": "x/" + i + ".mp4", "m": {"": m}, "h": h}
_V = [_v("a", "Birinci metin", nur={"p": {"Instagram": "2026-12-26"}}), _v("b", "İkinci metin", nur={}), _v("c", "Üçüncü metin", nur={"p": {"Instagram": "2026-12-26"}})]
_x = lambda f, d, t="2026-12-26T20:30+03:00", n="": {"d": d, "s": "instagram", "m": "", "f": f + ".mp4", "t": t, "n": n}
_k, _d = gercek(_V, {"nur": {"Instagram": [["2026-12-26T19:00", "u", "ikinci  METİN!"]]}}, {"kanallar": []}, {"Nur Yolu": ([_x("a", "error", n="lost authorization"), _x("b", "scheduled", "2026-12-27T20:30+03:00")], "2026-12-26T21:00+03:00")}, datetime(2026, 12, 26, 22, tzinfo=TR))
assert _k == [["nur", "Instagram"]] and _V[0]["h"]["nur"] == {"ht": {"Instagram": ["2026-12-26T20:30", "lost authorization"]}}  # çıkmayan video paylaşılmış sayılmaz
assert _V[1]["h"]["nur"] == {"p": {"Instagram": "2026-12-26"}} and _V[2]["h"]["nur"] == {} and _d["cik"] == [["b", "nur", "Instagram", "b", 0]]  # elle çıkan tanınır, Buffer'dan silinen geri alınır
_W = [{"id": "w", "b": "w", "u": f"x/{n}.mp4", "m": {"": ""}, "h": {"rnd": {"p": {"YouTube": "2026-12-26"}}}} for n in ("w1", "w2")]
gercek(_W, {}, {"kanallar": []}, {"Randomania": ([{"s": "youtube", "h": "", "t": f"2026-12-{g}T20:00+03:00", "d": "scheduled", "f": f, "m": "", "i": ""} for f, g in (("w1.mp4", 26), ("w2.mp4", 28))], "2026-12-26T19:00+03:00")}, datetime(2026, 12, 26, 22, tzinfo=TR))
assert [w["h"]["rnd"] for w in _W] == [{"bf": {"YouTube": "2026-12-26T20:00"}}, {"bf": {"YouTube": "2026-12-28T20:00"}}], _W  # saati geçen de ileri tarihli de "çıktı" değil
assert _d["bz"] == {} and all(len(x) == 7 for x in _d["bk"])
assert kategori(R, "zincir_ada.mp4") == "Zincir sorun" and kategori(R, "rnd7_dugme.mp4") == "Gizem" and kategori(R, "v7_bal.mp4") == "Merak edilenler" and kategori(R, "s22_kosta_rika_kureleri.mp4") == "Tarih ve yerler"
assert paket("## Başlık (TR)\nA | B\n\nEski\n\n## Açıklama (TR)\nbir\n\niki\n\n## Etiketler (x)\na, b\n") == {"b": "A | B", "m": "bir\n\niki", "et": "a, b"}
assert paket("**Türkçe başlık:**\n\n```\nX\n```\n\n**Türkçe açıklama:**\n\n```\nY\n```\n") == {"b": "X", "m": "Y"}
if __name__ == "__main__":
    main()
