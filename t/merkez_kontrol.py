"""Hesapların herkese açık sayfalarından en son gönderileri okur -> merkez-son.json. Panel 'gerçekten yayınlandı mı' kontrolünü bununla yapar.
Giriş yok, hesap başına tek sayfa: Instagram ve TikTok'un gömülü profil sayfası, YouTube akışı. Okunamayan hesabın eski listesi kalır."""
import html, json, os, re, sys, time
from datetime import datetime, timedelta, timezone
TR = timezone(timedelta(hours=3)); DOSYA = "merkez-son.json"


def instagram(m, u=""):
    """Gömülü profil sayfasındaki son 6 gönderi."""
    m = re.sub(r"\\(.)", r"\1", m, flags=re.S)  # sayfa, tırnağı kaçışlı JSON taşır: bir kat açılır
    L = []
    for p in re.split(r'"shortcode":\s*', m)[1:]:
        k, t, b = re.match(r'"([\w-]+)"', p), re.search(r'"taken_at_timestamp":\s*(\d+)', p), re.search(r'"edge_media_to_caption":\{"edges":\[\{"node":\{"text":"((?:[^"\\]|\\.)*)"', p)
        if k and t:
            L.append([int(t[1]), f"https://www.instagram.com/reel/{k[1]}/", json.loads(f'"{b[1]}"', strict=False) if b else ""])
    return L


def oz(s):
    """Metnin karşılaştırılan hali: ilk 40 harf ve rakam. JavaScript eşi: merkez/oku.mjs ayni."""
    return re.sub(r"[\W_]", "", re.sub("#shorts", "", s or "", flags=re.I).lower())[:40]


def tiktok(m, u):
    """Video kimliğinin üst 32 biti yayın anıdır."""
    i = m.find('"videoList":[')
    return [[int(x) >> 32, f"{u}/video/{x}", json.loads(f'"{d}"')] for x, d in re.findall(r'"id":"(\d{17,})","desc":"((?:[^"\\]|\\.)*)"', m[i:])] if i >= 0 else []


def youtube(m, u=""):
    return [[int(datetime.fromisoformat(t).timestamp()), f"https://www.youtube.com/shorts/{y}", html.unescape(b)]
            for y, b, t in re.findall(r"<yt:videoId>([^<]+)</yt:videoId>.*?<title>([^<]*)</title>.*?<published>([^<]+)", m, re.S)]


def main():
    from curl_cffi import requests
    from merkez import HESAP, YT
    from ozet import ADRES
    S = json.load(open(DOSYA, encoding="utf-8")) if os.path.exists(DOSYA) else {}
    tamam, yok = 0, []
    for h, ad, *_ in HESAP:
        for s, u in ADRES[ad].items():
            u = u.rstrip("/")
            adres, oku = {"Instagram": (u + "/embed/", instagram), "TikTok": (u.replace("/@", "/embed/@"), tiktok), "YouTube": (f"https://www.youtube.com/feeds/videos.xml?channel_id={YT.get(h)}", youtube)}[s]
            for deneme in range(3):
                try:
                    r = requests.get(adres, impersonate="chrome", headers={"Accept-Language": "tr"}, timeout=30)
                    L = oku(r.text, u)
                    if not L:
                        raise ValueError(f"gönderi yok, HTTP {r.status_code}")
                    S.setdefault(h, {})[s] = [[datetime.fromtimestamp(t, TR).isoformat(timespec="minutes")[:16], a, re.sub(r"\s+", " ", m)[:90]] for t, a, m in L]
                    tamam += 1
                    break
                except Exception as e:
                    hata = f"{ad} {s}: {type(e).__name__} {e}"[:120]
                    time.sleep(4)
            else:
                yok.append(hata)
            time.sleep(1)
    json.dump(S, open(DOSYA, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("::notice::son gönderiler:", tamam, "okundu", "| okunamayan:", yok)


assert instagram(r'x\"shortcode\":\"Ab-1\",\"taken_at_timestamp\":1798218595,') == [[1798218595, "https://www.instagram.com/reel/Ab-1/", ""]]
assert instagram(r'x\"shortcode\":\"Ab-1\",\"edge_media_to_caption\":{\"edges\":[{\"node\":{\"text\":\"A \\\"b\\\" \\u0131\\nc\"}}]},\"taken_at_timestamp\":5,') == [[5, "https://www.instagram.com/reel/Ab-1/", 'A "b" ı\nc']]
assert oz("A, B ve C. 📦 İki_1 #shorts") == "abveci̇ki1".replace("\u0307", "") and oz(None) == ""
assert tiktok(r'''"videoList":[{"id":"7723314521506483457","desc":"A \"b\" c","h":1''', "u") == [[1798224291, "u/video/7723314521506483457", 'A "b" c']]
assert youtube("<yt:videoId>a1</yt:videoId> <title>B &amp; C</title> <published>2026-12-25T20:00:00+00:00")[0][1:] == ["https://www.youtube.com/shorts/a1", "B & C"]
if __name__ == "__main__":
    main()
