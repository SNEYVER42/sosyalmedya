import json,subprocess,time,urllib.request,re,hashlib,sys,os
import websocket
K=open('/tmp/k').read(); P='tr.sneyver.paylasim'
def sh(*a,t=60):
    r=subprocess.run(['adb','shell',*a],capture_output=True,text=True,timeout=t); return r.stdout+r.stderr
def api(y,g=None):
    r=urllib.request.Request('http://localhost:8787'+y,data=json.dumps(g).encode() if g is not None else None,headers={'x-anahtar':K,'content-type':'application/json'}); return json.load(urllib.request.urlopen(r))
def foto(ad):
    print('foto',ad,flush=True); open(f'/tmp/cikti/{ad}.png','wb').write(subprocess.run(['adb','exec-out','screencap','-p'],capture_output=True,timeout=40).stdout)
def js(k,bek=True,t=40):
    for _ in range(40):
        pid=sh('pidof',P).strip()
        if pid:
            subprocess.run(['adb','forward','tcp:9222',f'localabstract:webview_devtools_remote_{pid}'],capture_output=True,timeout=20)
            try: L=[x for x in json.load(urllib.request.urlopen('http://localhost:9222/json',timeout=5)) if 'merkez' in x['url']]
            except Exception: L=[]
            if L: break
        time.sleep(1)
    else: foto('webviewyok'); print(pid,sh('cat','/proc/net/unix')[-600:]); raise SystemExit('webview yok')
    w=websocket.create_connection(L[0]['webSocketDebuggerUrl'],suppress_origin=True,timeout=t)
    w.send(json.dumps({'id':1,'method':'Runtime.evaluate','params':{'expression':k,'awaitPromise':True,'returnByValue':True}}))
    while True:
        r=json.loads(w.recv())
        if r.get('id')==1: w.close(); return r['result'].get('result',{}).get('value',r['result'])
def bekle(k,t=60):
    s=time.time()
    while time.time()-s<t:
        v=js(k)
        if v and not isinstance(v,dict): return v
        time.sleep(1)
    foto('zamanasimi'); print('ZAMAN AŞIMI',k,js("document.querySelector('#ana')?.innerText?.slice(0,600)+'|||'+document.querySelector('#d')?.innerText?.slice(0,600)")); raise SystemExit(1)
def kayit(id,dk,**e):
    z=int(time.time()*1000); r=dict(id=id,h='gizli',ha='Gizli Dosya',v='r-s23_moai_govdeleri',b='Moai Gövdeleri',u='https://raw.githubusercontent.com/SNEYVER42/randomania-videos/main/final/s23_moai_govdeleri.mp4',t=z+int(dk*60000),kz=1,p=['Instagram'],y={},m={'':'Deneme metni\nikinci satır #deneme'},z=z); r.update(e); api('/esitle',{'s':0,'d':[r]}); return r
def alarm():
    x=sh('run-as',P,'cat','shared_prefs/merkez.xml'); y=sh('dumpsys','alarm').split('Past-due')[0]; return ' '.join('alarm:'+i for i in re.findall(r'&quot;id&quot;:&quot;(\w+)',x))+' sistemde:'+str(len(re.findall(r'(?:RTC_WAKEUP|ELAPSED\w*) #\d+: Alarm\{[^\n]*'+P,y)))
def oldur():
    p=sh('pidof',P).strip(); sh('run-as',P,'kill','-9',p) if p else 0; time.sleep(1)
def bildirim(): return sh('dumpsys','notification','--noredact')
def tamam(m,x=True): print(('TAMAM ' if x else 'HATA  ')+m,flush=True); hata.append(m) if not x else None
hata=[]
import zlib; CRC=zlib.crc32(urllib.request.urlopen('https://raw.githubusercontent.com/SNEYVER42/randomania-videos/main/final/s23_moai_govdeleri.mp4').read())
sh('pm','grant',P,'android.permission.POST_NOTIFICATIONS'); IG='com.instagram.android'; YT='com.google.android.youtube'
sh('am','start','-W','-a','android.intent.action.VIEW','-d',f"'paylasimmerkezi://bagla?k={K}'",P); bekle("!!document.querySelector('#ana h1')",90); time.sleep(3); foto('1-izin-yok'); print(js("document.querySelector('#ana').innerText.slice(0,200)"))
js("document.querySelector('[data-gecis]').click()"); time.sleep(1); foto('2-izin-anlat')
js("Yerel.izinIste('dokun')"); time.sleep(4); foto('3-android-izin'); print(sh('settings','put','secure','enabled_accessibility_services',P+'/'+P+'.Dokun'),sh('settings','put','secure','accessibility_enabled','1')); time.sleep(3)
sh('am','start','-n',P+'/.Ana'); time.sleep(3); tamam('izin görüldü',js('JSON.parse(Yerel.izinler()).dokun')); foto('4-izin-var'); tamam('üstte görünme izni istenmiyor',not js('JSON.parse(Yerel.izinler()).ustte'))
subprocess.run(['adb','install','-r','/tmp/dene.apk']); time.sleep(4); print('yetenek',re.findall(r'Dokun.{0,400}?capabilities=\d+',sh('dumpsys','accessibility').replace('\n',' '))[:1]); tamam('güncelleyince izin kaldı','Dokun' in sh('settings','get','secure','enabled_accessibility_services')); sh('am','start','-n',P+'/.Ana'); time.sleep(5)
n=[0]
def paylas(h,ad,mod='',acik='x1',paket=IG,plat='Instagram',bek=50,cek=None,ytb=0):
    n[0]+=1; id=f'h{n[0]}'; mod=mod or 'normal'; sh('am','force-stop',paket)
    sh('am','start','-W','-n',paket+'/sahte.Ana','--es','hesap',acik,'--es','mod',"'"+mod+"'"); sh('input','keyevent','HOME'); sh('logcat','-c')
    kayit(id,-1,h=h,ha=ad,p=[plat]); sh('am','start','-n',P+'/.Ana','--es','id',id); time.sleep(3)
    bekle("!!document.querySelector('[data-gonder]')&&document.querySelector('#d').innerText.includes('%s')"%ad,120)
    if cek: foto(cek+'-once')
    s=time.time(); js("document.querySelector('[data-gonder]').click()" if not ytb else "Yerel.etiketler('fil,kabe'),Yerel.paylasHesap('%s','%s','Uzun açıklama #siyer','Kısa başlık','YouTube|%s','%s')"%('r-s23_moai_govdeleri',paket,h,ad)); L=''
    while time.time()-s<bek:
        time.sleep(1); L=sh('logcat','-d','-s','SAHTE:V')
        if cek and time.time()-s>3: foto(cek); cek=None
        if 'Al hesap=' in L: break
    print(h,mod,round(time.time()-s,1),'sn',re.findall(r'SAHTE *: (.{0,60})',L)); return L
def dolu(ad,*b,s=14):
    time.sleep(s); L=sh('logcat','-d','-s','SAHTE:V'); son=re.findall(r'KUTU (?:aciklama|saklanan)=(.*)',L); print(re.findall(r'SAHTE *: ((?:KUTU|geri|TASLAK|PAYLAS|yanlis|aciklama|ETIKET|secenek|taslak|KITLE).{0,70})',L)); foto('dolu-'+ad); print('ADIM',[x[:160] for x in js('Yerel.dokunKayit()').split('\n') if re.match(r'\w+: ',x)][:3]); tamam(ad+' metin sonda duruyor',bool(son) and son[-1].strip()!=''); tamam(ad+' metinleri yazıldı','ETIKET false' not in L and all(x in L for x in b) and 'PAYLAS' not in L and 'TASLAK' not in L and 'KUTU yorum' not in L and 'yanlis' not in L)
tamam('Randomania: listeyi kaydırıp seçti',(L:=paylas('rnd','Randomania',cek='5-geciyor')) and 'Al hesap=rnd' in L and f'boyut=9912235 crc={CRC} ' in L); dolu('Instagram','KUTU aciklama=Deneme metni|ikinci satır','ETIKET true',s=42); print('OLCUM',js('Yerel.olcumler()')); tamam('Instagram izlenmeleri okundu','1.600' in js('Yerel.olcumler()'))
tamam('Merak: yalnız gerçek dokunuşla açılan liste','Al hesap=merak' in paylas('merak','Merak Köşesi','jest','rnd')); dolu('Instagram-dokunmalı','KUTU aciklama=Deneme metni|ikinci satır','ETIKET true',s=50)
tamam('Gizli: liste tepedeki addan açılıyor','Al hesap=gizli' in paylas('gizli','Gizli Dosya','baslik','rnd'))
tamam('Evin: araya giren pencere kapandı','Al hesap=evin' in paylas('evin','Evin Sesi','acilir','rnd'))
L=paylas('nur','Nur Yolu','','nur'); tamam('Nur: hesap zaten açıktı, listeye girmeden aktardı','Al hesap=nur' in L and 'liste' not in L)
L=paylas('rnd','Randomania','youtube','merak','com.zhiliaoapp.musically',cek='7-youtube',ytb=1); tamam('YouTube: Hesaplar düğmesinden seçti',L and 'Al hesap=rnd' in L and 'acilir liste' in L and 'ayarlar' not in L); dolu('YouTube','KUTU baslik=Kısa başlık','KUTU aciklama=Uzun açıklama #siyer','geri dondu','ETIKET Evet','KITLE Hayır',s=45); L=sh('logcat','-d','-s','SAHTE:V'); tamam('YouTube Evet bir kez, forma döndü',L.count('ETIKET Evet')==1 and 'KITLE Evet' not in L)
L=paylas('rnd','Randomania','youtube-gizli','merak','com.zhiliaoapp.musically',cek='7c-gizli',ytb=1,bek=45); SDK=int(sh('getprop','ro.build.version.sdk'))
if SDK<36: tamam('YouTube okunamayan liste: resimden bulup seçti','Al hesap=rnd' in L); dolu('YouTubeGizli','KUTU baslik=Kısa başlık','KUTU aciklama=Uzun açıklama #siyer','KITLE Hayır',s=75)
else:
    foto('7d-elle'); tamam('dokunma yok sayılınca yanlış hesaba aktarmadı','Al hesap' not in L)
    L=paylas('rnd','Randomania','youtube-form','merak','com.zhiliaoapp.musically',ytb=1); tamam('YouTube form korumalı: hesap seçildi','Al hesap=rnd' in L)
    def tikla(ne,b=7):
        Y=[x for x in re.findall(r'YER (\d+) (\d+) (.*)',sh('logcat','-d','-s','SAHTE:V')) if x[2].strip()==ne]
        if not Y: tamam('satır bulunamadı: '+ne,False); return
        sh('input','tap',Y[-1][0],Y[-1][1]); time.sleep(b)
    time.sleep(3); tikla('Sonraki',9); foto('8a-baslik'); tikla('Shorts videonuza başlık ekleyin',9); foto('8b'); tikla('Daha fazla göster'); foto('8c-aciklama'); tikla('Açıklama ekle'); foto('8d'); tikla('Açıklama ekleyin',12); foto('8e-kitle'); tikla('Kitleyi seçin',5); foto('8f'); tikla('Hayır, çocuklara özel değil',8); foto('8g-yz'); tikla('Yapay zeka kullanımı, Etiketler',5); foto('8h'); tikla('Yapay zeka kullanımı',5); foto('8i'); tikla('Evet',3); sh('input','keyevent','BACK'); time.sleep(5); foto('8j-etiket'); tikla('Etiket ekleyin',16); foto('8k-bitti')
    L=sh('logcat','-d','-s','SAHTE:V'); print('FORM',re.findall(r'SAHTE *: ((?:KUTU|geri|TASLAK|PAYLAS|yanlis|ETIKET|secenek|KITLE).{0,70})',L)); K0=js('Yerel.dokunKayit()'); print(K0[:900])
    tamam('YouTube form korumalı: adımlar bitti',K0.startswith('YouTube: bitti') and 'ETIKET Evet' in L and 'KITLE Hayır' in L)
    tamam('YouTube form korumalı: üç metin de yazıldı',all(x in L for x in ('KUTU baslik=Kısa başlık','KUTU aciklama=Uzun açıklama #siyer','KUTU etiket=fil,kabe')) and 'PAYLAS' not in L and 'TASLAK' not in L)
L=paylas('nur','Nur Yolu','','merak','com.zhiliaoapp.musically','TikTok',cek='7b-tiktok'); tamam('TikTok: menü > Ayarlar ve gizlilik > Hesap değiştir',L and 'Al hesap=nur' in L and 'menu acildi' in L); dolu('TikTok','KUTU aciklama=Deneme metni|ikinci satır','ETIKET true','geri dondu',s=32); L=paylas('nur','Nur Yolu','youtube','tutar','com.zhiliaoapp.musically',ytb=1); tamam('YouTube: NUR YOLU büyük harfle yazsa da seçti',L and 'Al hesap=nur' in L)
L=paylas('nur','Nur Yolu','gec','merak','com.zhiliaoapp.musically','TikTok'); dolu('TikTok-geç-onay','KUTU aciklama=Deneme metni|ikinci satır','ETIKET true',s=50); L=sh('logcat','-d','-s','SAHTE:V'); tamam('TikTok etiketi denetimden sonra da açık',L.count('ETIKET true')==1 and 'ETIKET kapandi' not in L and L.count('secenek sayfasi')==2); print(L[-900:])
L=paylas('bunu','Bunu Biliyor musun','bozuk','rnd',bek=34); foto('8-bozuk'); tamam('liste açılmayınca yanlış hesaba aktarmadı','Al hesap' not in L); K0=js('Yerel.dokunKayit()'); [print('ADIM',x[:200]) for x in K0.split('\n') if re.match(r'\w+: ',x)]
sh('input','tap','934','375'); time.sleep(3); L=sh('logcat','-d','-s','SAHTE:V'); tamam('elle Aktar çalışıyor','Al hesap=' in L); foto('9-elle')
sh('am','start','-n',P+'/.Ana'); time.sleep(3); foto('10-donus')
for u in ('https://www.instagram.com/merak.kosesi.tr/embed/','https://www.tiktok.com/embed/@nuryolutr','https://www.youtube.com/feeds/videos.xml?channel_id=UCEKdfXg502jHrDv2-zLQJlg'):
    pl='Instagram' if 'insta' in u else 'TikTok' if 'tiktok' in u else 'YouTube'
    print('SAYILAR',pl,js("(async()=>{const {OLC}=await import('./oku.mjs');const m=await new Promise(a=>{const e=window.sayfaGeldi;window.sayfaGeldi=(k,m)=>k==='dd'?(window.sayfaGeldi=e,a(m)):e(k,m);Yerel.sayfa('dd','%s');setTimeout(()=>a(''),30000)});const i=m.search(/playCount|follower/i);return m.length+' '+JSON.stringify(OLC['%s'](m))+' ||| '+m.slice(Math.max(0,i-80),i+160)})()"%(u,pl),t=60))
C=sh('logcat','-d','-b','crash'); tamam('çökme yok',P not in C); print(C[-1500:] if P in C else '')
print('SONUC hata sayısı',len(hata),hata)
