// İki sayfanın üstündeki "Bugün ne oldu" kutusu: #bugun içine yazar. Veri: izlenme.json, ozet.json, hesaplar.json
function kalanGun(t,bugun){const m=/^(\d+) (\S+)/.exec(t),ay=['ocak','şubat','mart','nisan','mayıs','haziran','temmuz','ağustos','eylül','ekim','kasım','aralık'].indexOf(m?m[2].toLocaleLowerCase('tr'):'');if(ay<0)return null;
 const b=Date.parse(bugun),y=+bugun.slice(0,4);return [y-1,y,y+1].map(x=>Math.round((Date.UTC(x,ay,+m[1])-b)/864e5)).sort((p,q)=>Math.abs(p)-Math.abs(q))[0]}
(()=>{
const kutu=document.getElementById('bugun'),el=(t,c,...x)=>{const e=document.createElement(t);if(c)e.className=c;e.append(...x);return e};
const say=n=>n.toLocaleString('tr-TR'),tar=d=>new Date(d).toLocaleDateString('tr-TR',{timeZone:'Europe/Istanbul',day:'numeric',month:'long'}),bugun=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'});
const al=u=>fetch(u+'?'+Date.now()).then(r=>r.ok?r.json():null).catch(()=>null);
const st=document.createElement('style');st.textContent=`#bugun{background:#fffaf0;border-radius:12px;box-shadow:0 1px 4px #0002;padding:14px 16px;margin:0 0 16px}#bugun h2{margin:0 0 8px;font-size:20px}
#bugun>div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:14px 28px}#bugun h3{margin:0 0 4px;font-size:16px}#bugun ol,#bugun ul{margin:0;padding:0;list-style:none}#bugun li{padding:3px 0;font-size:15px;overflow-wrap:anywhere}#bugun .up{color:#16703e;font-weight:700;white-space:nowrap}#bugun .down{color:#b3261e;font-weight:700}#bugun .kotu{color:#b3261e;font-weight:700}#bugun .iyi{color:#16703e}`;document.head.append(st);
Promise.all(['izlenme.json','ozet.json','hesaplar.json'].map(al)).then(([I,O,H])=>{
 const bol=(b,l,bos,c)=>el('section','',el('h3','',b),l.length?el('ul','',...l):el('p','',el('span',c||'',bos))),K=I?I.kanallar:[],D=el('div','');
 const V=K.flatMap(h=>h.videolar.map(v=>[h.ad,v,Object.values(v.p).reduce((a,[x,y])=>y==null?a:a+x-y,0)]));
 D.append(bol('En çok artan 3 video',V.filter(x=>x[2]>0).sort((a,b)=>b[2]-a[2]).slice(0,3).map(([ad,v,f])=>el('li','',el('span','up',`▲ +${say(f)}`),` ${v.b} (${ad})`)),K.some(h=>h.once)?'Bugün artış yok.':'İlk artışlar bir sonraki ölçümde görünür.'));
 const T=K.map(h=>[h.ad,Object.values(h.takip||{})]),top=T.flatMap(x=>x[1]).reduce((a,x)=>a+x[0],0),f=T.map(([ad,l])=>[ad,l.reduce((a,[x,y])=>y==null?a:a+x-y,0)]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]);
 if(top)D.append(bol(`Takipçi: toplam ${say(top)}`,f.slice(0,4).map(([ad,n])=>el('li','',el('span',n>0?'up':'down',`${n>0?'▲ +':'▼ −'}${say(Math.abs(n))}`),' '+ad)),T.some(x=>x[1].some(y=>y[1]!=null))?'Değişen hesap yok.':'Değişim bir sonraki ölçümde görünür.'));
 if(O){
  // Buffer'da eski hatalı kayıt silinene kadar durur; yalnız son 3 gün gösterilir
  const hata=O.hesaplar.flatMap(h=>(h.oto?h.oto.hata:[]).filter(x=>Date.now()-new Date(x.t)<3*864e5).map(x=>el('li','',el('span','kotu',h.ad),`, ${({youtube:'YouTube',tiktok:'TikTok',instagram:'Instagram'})[x.s]||x.s}, ${tar(x.t)}: ${x.b.slice(0,70)}`)));
  D.append(bol('Son 3 günde çıkmayan videolar',hata,'✓ Hepsi çıktı.','iyi'));
  const gun=h=>h.bitis?Math.round((Date.parse(h.bitis)-Date.parse(bugun))/864e5):0,az=O.hesaplar.map(h=>[h.ad,gun(h)]);
  if(H)for(const r of H.satirlar)if(!az.some(x=>x[0]==r[0])){const g=H.sutunlar.flatMap((s,i)=>s.endsWith('son gün')&&r[i]?[kalanGun(r[i],bugun)]:[]).filter(x=>x!=null);if(g.length)az.push([r[0],Math.min(...g)])}
  D.append(bol('Videosu 10 günden az kalanlar',az.filter(x=>x[1]<10).sort((a,b)=>a[1]-b[1]).map(([ad,n])=>el('li','',el('span','kotu',`⚠ ${ad}`),n>0?`: ${n} gün kaldı`:n==0?': son video bugün':': planlı video yok')),'✓ Hiçbir hesabın videosu bitmek üzere değil.','iyi'))}
 kutu.append(el('h2','','Bugün ne oldu'),D);kutu.hidden=false})})();
