import json,os,re,urllib.request,urllib.error
h=os.environ["T"]; t=h.strip(); print("SONUC uzunluk",len(h),"boşluk/satır sonu:",h!=t,"biçim uygun:",bool(re.fullmatch(r"[\w-]{30,}",t)))
def al(u,m="GET",g=None):
    r=urllib.request.Request("https://api.cloudflare.com/client/v4"+u,method=m,data=json.dumps(g).encode() if g else None,headers={"Authorization":"Bearer "+t,"Content-Type":"application/json"})
    try: return json.load(urllib.request.urlopen(r,timeout=30))
    except urllib.error.HTTPError as e: return {"success":False,"kod":e.code,"errors":json.loads(e.read() or b"{}").get("errors")}
x=al("/user/tokens/verify"); print("SONUC doğrulama",x.get("success"),(x.get("result") or {}).get("status"),x.get("errors"))
a=al("/accounts"); L=a.get("result") or []; print("SONUC hesap sayısı",len(L),a.get("errors"))
for i in L:
    s=al(f"/accounts/{i['id']}/workers/subdomain"); print("SONUC alt alan",s.get("success"),bool((s.get("result") or {}).get("subdomain")),s.get("errors"))
    w=al(f"/accounts/{i['id']}/workers/scripts"); print("SONUC worker listesi",w.get("success"),len(w.get("result") or []),w.get("errors"))
