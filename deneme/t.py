import re,json,subprocess,time
from curl_cffi import requests
U="nuryolutr"
H={"Accept-Language":"en"}
def dene(ad,url,h={},imp="chrome"):
    try:
        r=requests.get(url,impersonate=imp,headers={**H,**h},timeout=30)
        print("::notice::",ad,r.status_code,len(r.text),re.findall(r'follower[^,]{0,45}?\d[\d.,]*|"edge_followed_by":\{"count":\d+|[\d.,]+ Followers',r.text)[:4])
    except Exception as e: print("::notice::",ad,type(e).__name__,str(e)[:80])
    time.sleep(2)
dene("embed",f"https://www.instagram.com/{U}/embed/")
dene("embed+t",f"https://www.instagram.com/{U}/embed/?cr=1&v=14&wp=540&rd=https%3A%2F%2Fexample.com&t={int(time.time())}")
dene("profil",f"https://www.instagram.com/{U}/")
dene("profil-bot",f"https://www.instagram.com/{U}/",{"User-Agent":"facebookexternalhit/1.1"},None)
dene("api",f"https://www.instagram.com/api/v1/users/web_profile_info/?username={U}",{"x-ig-app-id":"936619743392459"})
dene("i.api",f"https://i.instagram.com/api/v1/users/web_profile_info/?username={U}",{"x-ig-app-id":"936619743392459","User-Agent":"Instagram 219.0.0.12.117 Android"},None)
dene("reel-embed","https://www.instagram.com/reel/DhXBhT1R9ux/embed/captioned/")
o=subprocess.run(["yt-dlp","--skip-download","--ignore-no-formats-error","--ignore-errors","--print","%(id)s|%(timestamp)s|%(upload_date)s|%(view_count)s|%(title)s","https://www.youtube.com/playlist?list=UU8biopJT6TIQX-6K_S_8Zew"],capture_output=True,text=True).stdout
for x in o.splitlines(): print("::notice::",x)
