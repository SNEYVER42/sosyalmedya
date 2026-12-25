"""Buffer'daki plan (planlı, hatalı, bugün giden) ve günde iki kez (sabah, akşam) gönderilmiş paylaşımların izlenmeleri -> OUT (json). Yalnız okur.
Diğer depoların izlenme-topla.yml iş akışı bu dosyayı indirip kendi anahtarıyla çalıştırır. Env: BUFFER_TOKEN, OUT."""
import json, os, sys, urllib.request
from datetime import datetime, timedelta, timezone
TR = timezone(timedelta(hours=3)); GUN = 365


def gql(q, v=None):
    r = urllib.request.Request("https://api.buffer.com", json.dumps({"query": q, "variables": v or {}}).encode(),
                               {"Authorization": "Bearer " + os.environ["BUFFER_TOKEN"].strip(), "Content-Type": "application/json", "User-Agent": "sosyalmedya"})
    d = json.load(urllib.request.urlopen(r, timeout=60))
    if d.get("errors"):
        sys.exit("GQL HATA: " + json.dumps(d["errors"], ensure_ascii=False)[:800])
    return d["data"]


simdi, out = datetime.now(TR), []
eski = {}
if os.path.exists(os.environ["OUT"]):
    with open(os.environ["OUT"], encoding="utf-8") as f:
        eski = json.load(f)
# izlenme günde iki kez ölçülür: 07:00 ve 20:00 (acik.py yuva() ile aynı kural); plan her çalışmada yenilenir
yuva = lambda t: (t.date(), t.hour >= 20)
# "l": paylaşım linki; acik.py canli() izlenmeyi oradan da okur, linksiz eski dosya bir kez yeniden ölçülür
olc = not eski or "l" not in (eski["gonderi"] or [{}])[0] or simdi.hour >= 7 and yuva(datetime.fromisoformat(eski["zaman"])) != yuva(simdi)
plan, profil = [], {}
for o in gql("{account{organizations{id}}}")["account"]["organizations"]:
    kanallar = gql('query($o:OrganizationId!){channels(input:{organizationId:$o}){id service name avatar}}', {"o": o["id"]})["channels"]
    servis = {c["id"]: (c["service"], c["name"]) for c in kanallar}
    profil |= {c["id"]: {"s": c["service"], "h": c["name"], "u": c["avatar"]} for c in kanallar if c.get("avatar")}
    for durum, sart in (("scheduled", ""), ("error", ""), ("sent", ",dueAt:{start:$s}")):
        after = None
        while True:
            d = gql('query($o:OrganizationId!,$a:String,$s:DateTime){posts(input:{organizationId:$o,filter:{status:[%s]%s}},first:100,after:$a){edges{node{channelId dueAt text error{message} assets{source}}}pageInfo{endCursor hasNextPage}}}' % (durum, sart) if sart else
                    'query($o:OrganizationId!,$a:String){posts(input:{organizationId:$o,filter:{status:[%s]}},first:100,after:$a){edges{node{channelId dueAt text error{message} assets{source}}}pageInfo{endCursor hasNextPage}}}' % durum,
                    {"o": o["id"], "a": after, **({"s": simdi.replace(hour=0, minute=0, second=0, microsecond=0).isoformat()} if sart else {})})["posts"]
            for n in (e["node"] for e in d["edges"]):
                if n["dueAt"]:
                    plan.append({"d": durum, "s": servis.get(n["channelId"], ("", ""))[0], "h": servis.get(n["channelId"], ("", ""))[1], "k": n["channelId"], "m": (n["text"] or "").strip()[:80], **({"n": (n.get("error") or {}).get("message") or ""} if durum == "error" else {}),
                                 "f": ((n.get("assets") or [{}])[0].get("source") or "").split("?")[0].rsplit("/", 1)[-1], "t": datetime.fromisoformat(n["dueAt"].replace("Z", "+00:00")).astimezone(TR).isoformat(timespec="minutes")})
            if not d["pageInfo"]["hasNextPage"]:
                break
            after = d["pageInfo"]["endCursor"]
    after = None
    while olc:
        d = gql('query($o:OrganizationId!,$a:String,$s:DateTime){posts(input:{organizationId:$o,filter:{status:[sent],dueAt:{start:$s}}},first:100,after:$a){edges{node{id channelId sentAt text externalLink metricsUpdatedAt assets{source} metrics{type value}}}pageInfo{endCursor hasNextPage}}}',
                {"o": o["id"], "a": after, "s": (simdi - timedelta(days=GUN)).isoformat()})["posts"]
        for n in (e["node"] for e in d["edges"]):
            m = {x["type"]: x["value"] for x in n.get("metrics") or []}
            # Buffer yeni gönderinin sayısını saatler sonra alır; ilk 2 gün 0 ile listeye girer
            if n["sentAt"] and (m.get("views") is not None or datetime.fromisoformat(n["sentAt"].replace("Z", "+00:00")) > simdi - timedelta(days=2)):
                kaynak = ((n.get("assets") or [{}])[0].get("source") or "").split("?")[0].rsplit("/", 1)[-1]
                out.append({"id": n["id"], "k": n["channelId"], "s": servis.get(n["channelId"], ("", ""))[0], "h": servis.get(n["channelId"], ("", ""))[1], "m": (n["text"] or "").strip()[:200], "f": kaynak if kaynak.endswith(".mp4") else "",
                            "t": datetime.fromisoformat(n["sentAt"].replace("Z", "+00:00")).astimezone(TR).isoformat(timespec="minutes"), "v": int(m.get("views") or 0), "l": n.get("externalLink") or "", "u": n.get("metricsUpdatedAt") or ""})
        if not d["pageInfo"]["hasNextPage"]:
            break
        after = d["pageInfo"]["endCursor"]
if olc and not out:
    sys.exit("Hiç izlenme gelmedi; eski dosya korunuyor")
G = {"zaman": simdi.isoformat(timespec="minutes"), "gonderi": sorted(out, key=lambda x: x["t"])} if olc else {k: eski[k] for k in ("zaman", "gonderi")}
G |= {"plan_zaman": simdi.isoformat(timespec="minutes"), "plan": sorted(plan, key=lambda x: x["t"]), "profil": profil}
json.dump(G, open(os.environ["OUT"], "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print(len(out), "gönderi;", {s: sum(x["v"] for x in out if x["s"] == s) for s in {x["s"] for x in out}})
