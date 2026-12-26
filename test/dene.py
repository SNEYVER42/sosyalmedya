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
    z=int(time.time()*1000); r=dict(id=id,h='gizli',ha='Gizli Dosya',v='r-s23_moai_govdeleri',b='Moai Gövdeleri',u='https://raw.githubusercontent.com/SNEYVER42/randomania-videos/main/final/s23_moai_govdeleri.mp4',t=z+int(dk*60000),kz=1,p=['Instagram'],y={},m={'':'Deneme metni\nikinci satır'},z=z); r.update(e); api('/esitle',{'s':0,'d':[r]}); return r
def alarm():
    x=sh('run-as',P,'cat','shared_prefs/merkez.xml'); y=sh('dumpsys','alarm').split('Past-due')[0]; return ' '.join('alarm:'+i for i in re.findall(r'&quot;id&quot;:&quot;(\w+)',x))+' sistemde:'+str(len(re.findall(r'(?:RTC_WAKEUP|ELAPSED\w*) #\d+: Alarm\{[^\n]*'+P,y)))
def oldur():
    p=sh('pidof',P).strip(); sh('run-as',P,'kill','-9',p) if p else 0; time.sleep(1)
def bildirim(): return sh('dumpsys','notification','--noredact')
def tamam(m,x=True): print(('TAMAM ' if x else 'HATA  ')+m,flush=True); hata.append(m) if not x else None
hata=[]
sh('pm','grant',P,'android.permission.POST_NOTIFICATIONS'); sh('logcat','-c')
sh('svc','wifi','disable'); sh('svc','data','disable'); time.sleep(3)
print(sh('am','start','-W','-a','android.intent.action.VIEW','-d',f"'paylasimmerkezi://bagla?k={K}'",P)[-200:])
time.sleep(8); foto('0-agsiz'); sh('svc','wifi','enable'); sh('svc','data','enable')
bekle("document.querySelector('#ana h1')&&!/Bağlanıyor|Çevrimdışı|Yalnız bu/.test(document.querySelector('#ana').innerText)",90); tamam('ağ yokken açıldı, ağ gelince kendiliğinden bağlandı ve eşitlendi'); time.sleep(2); foto('1-acilis')
print('izinler',js('Yerel.izinler()'),'sürüm',js('Yerel.surum()'),'webview',js('navigator.userAgent'))
tamam('anahtar adreste kalmadı',K not in js('location.href'))
# saatli kayıt sunucudan gelir, alarm kurulur, uygulama öldürülür, bildirim yine gelir
kayit('alarm1',1.2); js("dispatchEvent(new Event('online'))"); bekle("document.querySelector('.sira')?.innerText.includes('Moai')"); time.sleep(2); foto('2-plan')
print(alarm()); tamam('alarm kuruldu','alarm:alarm1' in alarm() and 'sistemde:0' not in alarm())
sh('input','keyevent','HOME'); time.sleep(2); oldur(); time.sleep(1); print('süreç',repr(sh('pidof',P)))
for i in range(110):
    if 'Gizli Dosya: paylaşım zamanı' in bildirim(): break
    time.sleep(1)
tamam(f'uygulama kapalıyken bildirim geldi ({i} sn)','Gizli Dosya: paylaşım zamanı' in bildirim())
sh('cmd','statusbar','expand-notifications'); time.sleep(3); foto('3-bildirim')
def dokun(yazi,tam=0):
    sh('uiautomator','dump','/sdcard/u.xml'); x=sh('cat','/sdcard/u.xml'); m=re.search(r'(?:text|content-desc)="'+('' if tam else '[^"]*')+yazi+('' if tam else '[^"]*')+r'"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',x,re.I)
    if not m: print('bulunamadı',yazi,re.findall(r'text="([^"]+)"',x)[:30]); return False
    a=[int(v) for v in m.groups()]; sh('input','tap',str((a[0]+a[2])//2),str((a[1]+a[3])//2)); return True
if not dokun('paylaşım zamanı'): tamam('bildirime dokunma',False); sh('am','start','-n',P+'/.Ana','--es','id','alarm1')
bekle("document.querySelector('#d').open&&document.querySelector('#d').innerText.includes('Moai')",60); tamam('bildirime dokununca paylaşım ekranı açıldı')
bekle("!!document.querySelector('[data-gonder]')",120); time.sleep(1); foto('4-paylas'); tamam('video telefona indi')
print('durum',js("Yerel.indirme('alarm1')"))
js("window.__g=[];const o=sayfaGeldi;window.sayfaGeldi=(k,m)=>{__g.push(m.length);o(k,m)};0")
js("document.querySelector('[data-gonder]').click()"); time.sleep(6)
L=sh('logcat','-d','-s','SAHTE:V'); print(L[-900:]); tamam('Reels ekranına gitti, dosya tam okundu','Al hesap=' in L and 'boyut=9912235' in L and 'metin=Deneme metni|ikinci satır' in L); foto('5-sahte')
sh('am','start','-n',P+'/.Ana'); time.sleep(12); foto('6-donus'); print('dönüş',js("document.querySelector('#d').innerText.slice(0,260)")); tamam('geri dönünce paylaşıldı saymadı',js("!!document.querySelector('[data-evet]')")); print('okunan sayfa uzunlukları',js('__g'))
# gerçek platform sayfaları
for u in ('https://www.instagram.com/merak.kosesi.tr/embed/','https://www.tiktok.com/embed/@esnafsokagi.ai','https://www.youtube.com/feeds/videos.xml?channel_id=UCEKdfXg502jHrDv2-zLQJlg'):
    s='Instagram' if 'insta' in u else 'TikTok' if 'tiktok' in u else 'YouTube'
    r=js("(async()=>{const {OKU}=await import('./oku.mjs');const m=await new Promise(a=>{const e=window.sayfaGeldi;window.sayfaGeldi=(k,m)=>k==='dd'?(window.sayfaGeldi=e,a(m)):e(k,m);Yerel.sayfa('dd','%s');setTimeout(()=>a(''),30000)});return m.length+' '+JSON.stringify(OKU.%s(m,'x').slice(0,2))})()"%(u,s)); print(s,r); tamam(s+' sayfası telefonda okundu','[[' in str(r))
print('kapak',js("Yerel.kare('alarm1','14.1','deneme-kapak.jpg')")); tamam('kapak galeride','deneme-kapak' in sh('content','query','--uri','content://media/external/images/media','--projection','_display_name:width:height')); print(sh('content','query','--uri','content://media/external/images/media','--projection','_display_name:width:height')[-200:])
js("document.querySelector('[data-evet]').click()"); time.sleep(2); tamam('evet deyince işaretlendi, alarm kalktı','alarm:alarm1' not in alarm()); print('video silindi mi',js("Yerel.indirme('alarm1')")); foto('7-tamam')
# bilgisayardan eklenen kayıt, uygulama kapalıyken
sh('input','keyevent','HOME'); time.sleep(1); oldur(); kayit('pcden',50); print(sh('cmd','jobscheduler','run','-f',P,'1')); time.sleep(8); print(alarm()); tamam('uygulama kapalıyken PC planı alındı','alarm:pcden' in alarm())
kayit('erte',0.8); sh('cmd','jobscheduler','run','-f',P,'1'); time.sleep(75); sh('cmd','statusbar','expand-notifications'); time.sleep(3); foto('8-ertele'); e=dokun('30 dk ertele'); time.sleep(5); r=[x for x in api('/alarm') if x['id']=='erte']; tamam('30 dk ertele sunucuya işlendi',bool(e and r and r[0]['t']>time.time()*1000+20*60000)); print(r)
sh('cmd','statusbar','collapse')
# sunucu susturur: telefon bilmeden başka yerden paylaşılmış kayıt; çıkmayan video hemen çalar; özet kurulu
sh('am','start','-n',P+'/.Ana'); time.sleep(3); js("document.querySelector('#d').open&&document.querySelector('[data-kapat]').click();1"); sh('input','keyevent','HOME'); time.sleep(1); oldur()
kayit('sus1',1.1,ha='Susacak'); kayit('cikma',-1,ha='Nur Yolu',b='Çıkmayan video',yk='lost authorization'); sh('cmd','jobscheduler','run','-f',P,'1'); time.sleep(14); b=bildirim(); tamam('çıkmayan video hemen haber verdi','Nur Yolu: Instagram çıkmadı' in b); print(alarm()); tamam('özet alarmı kurulu','alarm:ozet' in alarm()); tamam('susacak kayıt telefonda','alarm:sus1' in alarm())
kayit('sus1',1.1,ha='Susacak',y={'Instagram':{'d':'v','t':int(time.time()*1000)}},t=int(time.time()*1000)); time.sleep(85); tamam('paylaşılmış video için çalmadı','Susacak' not in bildirim())
sh('cmd','statusbar','expand-notifications'); time.sleep(3); foto('8b-cikmadi'); sh('logcat','-c'); e=dokun('Paylaş',1); tamam('Paylaş düğmesi bildirimde',e)
bekle("document.querySelector('#d').open&&document.querySelector('#d').innerText.includes('Kendiliğinden çıkmadı')||document.querySelector('#d').innerText.includes('aranıyor')",60); time.sleep(3); foto('8c-hemen'); sh('cmd','statusbar','collapse'); kayit('cikma',-1,sil=1)
# ---------- otomatik hesap geçişi
IG='com.instagram.android'
def ig(**k): return sh('am','start','-W','-n',IG+'/sahte.Ana',*[x for a,b in k.items() for x in ('--es',a,"'"+b+"'")])
sh('pm','grant',IG,'android.permission.POST_NOTIFICATIONS'); print(sh('cmd','notification','allow_listener',P+'/.Gecis'),sh('appops','set',P,'SYSTEM_ALERT_WINDOW','allow'))
sh('am','start','-n',P+'/.Ana'); print('izin',js('Yerel.izinler()'))
for x in ('rnd|u1|ali|videonu begendi|randomaniatr','gizli|u2|(gizli.dosya.tv) veli|yorum yapti','nur|u3|Zeynep|seni takip etmeye basladi'): ig(bildir=x); time.sleep(1.5)
sh('am','start','-n',P+'/.Ana'); time.sleep(3); g=json.loads(js('Yerel.gecisler()')); print(g); tamam('bildirimden iki hesap tanındı, biri soruldu',set(g['hazir'])=={'Instagram|rnd','Instagram|gizli'} and len(g['bilinmeyen'])==1)
js("document.querySelector('#d').open&&document.querySelector('[data-kapat]').click();1"); time.sleep(1); js("document.querySelector('[data-sekme=ayar]').click()"); time.sleep(1); js("document.querySelector('[data-gecis]').click()"); time.sleep(1); foto('9-gecis')
js("(()=>{const e=document.querySelector('[data-ata]');e.value='nur';e.dispatchEvent(new Event('change',{bubbles:true}))})()"); time.sleep(1); print(js('Yerel.gecisler()'))
ig(bildir='nur|u3|Can|begendi'); time.sleep(2); sh('am','start','-n',P+'/.Ana'); time.sleep(1); g=json.loads(js('Yerel.gecisler()')); tamam('seçilen hesap hazır oldu','Instagram|nur' in g['hazir'])
sh('am','start','-n',IG+'/sahte.Ana','--es','temizle','1','--es','hesap','rnd'); time.sleep(2); sh('input','keyevent','HOME'); time.sleep(2); oldur(); time.sleep(3)
kayit('gec1',-1); sh('am','start','-n',P+'/.Ana','--es','id','gec1'); time.sleep(4); g=json.loads(js('Yerel.gecisler()')); print(g); tamam('bildirimler silinip uygulama kapandıktan sonra geçişler duruyor',len(g['hazir'])==3)
bekle("document.querySelector('[data-gonder]')?.innerText.includes('Instagram’da paylaş')&&!document.querySelector('[data-gonder]').innerText.includes('doğru')",120); foto('10-paylas-oto')
sh('logcat','-c'); js("document.querySelector('[data-gonder]').click()"); time.sleep(3); foto('11-serit'); L=sh('logcat','-d','-s','SAHTE:V'); tamam('tek dokunuşla Gizli Dosya hesabına geçti','hesap degisti gizli' in L)
time.sleep(8); L=sh('logcat','-d','-s','SAHTE:V'); print(L[-900:]); tamam('geçişten sonra video doğru hesaba aktarıldı','Al hesap=gizli' in L and 'boyut=9912235' in L); foto('12-aktarildi')
sh('am','start','-n',P+'/.Ana'); time.sleep(3); js("document.querySelector('[data-hayir]').click()"); time.sleep(1); sh('logcat','-c'); js("document.querySelector('[data-gonder]').click()"); time.sleep(2.2); e=True; sh('input','tap','708','1908'); time.sleep(1); foto('13-durdur'); time.sleep(7); L=sh('logcat','-d','-s','SAHTE:V'); tamam('Durdur aktarmayı durdurdu',e and 'Al hesap' not in L)
# hazır olmayan hesap: panele dönmeden, şeritle
kayit('elle1',-1,h='evin',ha='Evin Sesi'); sh('am','start','-n',P+'/.Ana','--es','id','elle1'); time.sleep(3); bekle("document.querySelector('#d').innerText.includes('Evin Sesi')&&!!document.querySelector('[data-gonder]')",120); time.sleep(1); foto('14-elle')
tamam('Profili aç yok, tek düğme',js("!document.querySelector('#d').innerText.includes('Profili')&&document.querySelector('[data-gonder]').innerText.trim()==='Instagram’da paylaş'"))
sh('logcat','-c'); js("document.querySelector('[data-gonder]').click()"); time.sleep(9); foto('15-elle-serit'); L=sh('logcat','-d','-s','SAHTE:V'); on=IG in sh('dumpsys','activity','activities').split('topResumedActivity')[1][:200]; tamam('Instagram açıldı, şerit kendiliğinden aktarmadan bekliyor',on and 'Al hesap' not in L)
ig(hesap='evin'); time.sleep(2); e=dokun('Aktar')
if not e: sh('input','tap','934','375')
time.sleep(4); foto('16-elle-aktar'); L=sh('logcat','-d','-s','SAHTE:V'); print(L[-600:]); tamam('Aktar ile video seçilen hesaba gitti','Al hesap=evin' in L and 'boyut=9912235' in L)
# gerçek Instagram başlıkları (kullanıcının telefonundan); kanal grubu hepsinde DIRECT
ig(temizle='1'); 
for x in ('merak|DIRECT|(merak.kosesi.tr) paylaşım: randomaniatr|H','bunu|DIRECT|bunu.biliyor.musun.tr: randomaniatr|selam','meg|DIRECT|hediyecim.meg: Hasret Buran|Kapıda ödeme var mı','x1|DIRECT|paylaşım: evin.sesi|Fdnb'): ig(bildir=x); time.sleep(1.5)
sh('am','start','-n',P+'/.Ana'); time.sleep(2); g=json.loads(js('Yerel.gecisler()')); print(g); S=[b for b in g['bilinmeyen'] if 'evin.sesi' in b['m']]
tamam('alan hesaplar başlıktan tanındı',{'Instagram|merak','Instagram|bunu'}<=set(g['hazir']) and 'Instagram|evin' not in g['hazir'])
tamam('listede olmayan hesap karışmadı, sorulmadı',not any('hediyecim' in b['m'] for b in g['bilinmeyen']) and any('atlandı' in x and 'hediyecim' in x for x in g['son'])); tamam('alanı yazmayan bildirim soruldu',len(S)==1); foto('17-soru')
sh('logcat','-c'); js("Yerel.gecisDene(%s)"%json.dumps(S[0]['k'])); time.sleep(3); tamam('Aç, gör bildirimin hesabını açtı','hesap degisti x1' in sh('logcat','-d','-s','SAHTE:V'))
for h,ad in (('gizli','Gizli Dosya'),('merak','Merak Köşesi'),('bunu','Bunu Biliyor musun')):
    kayit('ger'+h,-1,h=h,ha=ad); sh('am','start','-n',P+'/.Ana','--es','id','ger'+h); time.sleep(3); bekle("document.querySelector('#d').innerText.includes('%s')&&!!document.querySelector('[data-gonder]')"%ad,120); sh('logcat','-c'); js("document.querySelector('[data-gonder]').click()"); time.sleep(10); L=sh('logcat','-d','-s','SAHTE:V'); tamam(ad+' kendi hesabına geçti','Al hesap='+h in L)
kayit('grup1',-1,h='rnd',ha='Randomania'); sh('am','start','-n',P+'/.Ana','--es','id','grup1'); time.sleep(3); bekle("document.querySelector('#d').innerText.includes('Randomania')&&!!document.querySelector('[data-gonder]')",120); sh('logcat','-c'); js("document.querySelector('[data-gonder]').click()"); time.sleep(10); L=sh('logcat','-d','-s','SAHTE:V'); tamam('Randomania hâlâ kendi hesabına geçiyor','Al hesap=rnd' in L)
print(sh('logcat','-d','-s','ActivityTaskManager:W')[-500:])
subprocess.run(['adb','root'],capture_output=True); time.sleep(4); sh('am','force-stop',P); time.sleep(1); o=alarm(); sh('am','broadcast','-a','android.intent.action.BOOT_COMPLETED','-n',P+'/.Alarm','--include-stopped-packages'); time.sleep(4); print(o,'->',alarm()); tamam('yeniden başlatınca alarmlar geri kuruldu','sistemde:0' not in alarm())
C=sh('logcat','-d','-b','crash'); tamam('çökme yok',P not in C); print(C[-1500:] if P in C else '')
print('SONUC hata sayısı',len(hata),hata)
