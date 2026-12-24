"""Buffer'da olmayan hesapların herkese açık TikTok ve YouTube izlenmeleri -> izlenme_acik.json, TikTok kapakları -> kapak/.
yayinla.yml her saat çalıştırır; sabah 08:00'den sonra günde bir kez ölçer. Bir hesap tam okunamazsa eski hali kalır, sonraki saat yeniden denenir."""
import difflib, io, json, os, re, site, subprocess, sys, urllib.request
from datetime import datetime, timedelta, timezone
TR = timezone(timedelta(hours=3)); DOSYA = "izlenme_acik.json"
HESAP = {"Ya Tutarsa": {"tiktok": "yatutarsa.ai", "youtube": "UCkpTrmyTlNqM8-gXJojWLYg"}, "Evin Sesi": {"tiktok": "evin.sesi"}}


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
    akis = {}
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
    return G, c


def main():
    simdi = datetime.now(TR)
    D = json.load(open(DOSYA, encoding="utf-8")) if os.path.exists(DOSYA) else {}
    kalan = [ad for ad in HESAP if D.get(ad, {}).get("zaman", "")[:10] != simdi.strftime("%Y-%m-%d")]
    if simdi.hour < 8 or not kalan:
        print("Bugün ölçülmüş ya da saat erken"); return kapaklar(D)
    pip("yt-dlp[default,curl-cffi]")
    for ad in kalan:
        h, eski = HESAP[ad], {g["id"]: g for g in D.get(ad, {}).get("gonderi", [])}
        try:
            tt = tiktok(h["tiktok"])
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


assert temiz("🚘 A! 😂 | BÖLÜM 3 #araba") == "A! | BÖLÜM 3" and temiz("X | Ya Tutarsa #9") == "X | Ya Tutarsa #9" and kisa("#onthisday ") == "Başlıksız video"
_e = esle([{"id": "a", "m": "Bina Tuttu | Ya Tutarsa #2"}, {"id": "b", "m": "Kasa Kapandı | Ya Tutarsa #6"}], [{"id": "c", "m": "Bina Tuttu | Ya Tutarsa #2 Kredi reddedildi"}])
assert _e == {"a": "c"}
if __name__ == "__main__":
    main()
