import urllib.request,re,gzip,subprocess,sys
UA="Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36"
def al(u,h={}):
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":UA,"Accept-Language":"en",**h}),timeout=30); return r.status,r.read().decode(errors="replace")
    except Exception as e: return str(e),""
subprocess.run([sys.executable,"-m","pip","install","-q","--break-system-packages","curl-cffi"])
from curl_cffi import requests
def cf(u):
    try: r=requests.get(u,impersonate="chrome",headers={"Accept-Language":"en"},timeout=30); return r.status_code,r.text
    except Exception as e: return str(e),""
for ad,f in (("duz",al),("cffi",cf)):
    for u in ("https://www.instagram.com/merak.kosesi.tr/embed/","https://www.instagram.com/evin.sesi/embed/","https://www.tiktok.com/embed/@esnafsokagi.ai","https://www.tiktok.com/@esnafsokagi.ai","https://www.youtube.com/feeds/videos.xml?channel_id=UCEKdfXg502jHrDv2-zLQJlg","https://www.youtube.com/feeds/videos.xml?playlist_id=UUEKdfXg502jHrDv2-zLQJlg","https://www.youtube.com/channel/UCEKdfXg502jHrDv2-zLQJlg/shorts"):
        s,m=f(u); print("=====",ad,u,s,len(m))
        if "instagram" in u:
            print(" kod",re.findall(r'shortcode\\*":\s*\\*"([\w-]+)',m)[:12]," zaman",re.findall(r'taken_at_timestamp\\*":\s*(\d+)',m)[:12]); i=m.find("shortcode"); print("  ",m[i-200:i+1500] if i>0 else m[:300])
        elif "tiktok" in u:
            print(" id",list(dict.fromkeys(re.findall(r'"id":"(7\d{17,})"',m)))[:12]," ct",re.findall(r'"createTime":"?(\d+)',m)[:8]); i=m.find('"desc"'); print("  ",m[i-300:i+500] if i>0 else m[:300])
        else: print(" yt",re.findall(r'<yt:videoId>([^<]+)|"videoId":"([^"]+)',m)[:4])
