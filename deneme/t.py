import json,os,re,urllib.request as u
t=re.search(r"apify_api_\w+",os.environ["APIFY_TOKEN"])[0]
H={"Content-Type":"application/json","Authorization":"Bearer "+t}
def p(*a): print("::notice::"+" ".join(str(x) for x in a).replace("\n"," ")[:900])
def kul():
    d=json.load(u.urlopen(u.Request("https://api.apify.com/v2/users/me/limits",headers=H)))["data"]
    p("harcama",d["current"].get("monthlyUsageUsd"),"sinir",d["limits"].get("maxMonthlyUsageUsd"),"donem",d.get("monthlyUsageCycle"))
kul()
try:
    X=json.load(u.urlopen(u.Request("https://api.apify.com/v2/acts/apify~instagram-profile-scraper/run-sync-get-dataset-items?maxTotalChargeUsd=0.05",json.dumps({"usernames":["nuryolutr","bunu.biliyor.musun.tr"]}).encode(),H),timeout=300))
    for x in X:
        p(x.get("username"),"takipci",x.get("followersCount"),"gonderi",x.get("postsCount"),"alan",[k for k in x if "atest" in k],len(x.get("latestPosts") or []))
        for g in (x.get("latestPosts") or [])[:7]: p(g.get("shortCode"),g.get("timestamp"),{k:v for k,v in g.items() if "iew" in k or "lay" in k},(g.get("caption") or "")[:40])
except Exception as e: p(type(e).__name__,e,getattr(e,"read",lambda:b"")()[:300])
kul()
