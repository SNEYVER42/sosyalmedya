// Hesap başına uyarılar: kaç günlük video kaldı, son 3 günde hangi videolar çıkmadı. index.html yalnız kalanGun'u kullanır. Bu dosya değişince iki sayfadaki ?v= sayısını artır: tarayıcı eskisini önbellekten kullanıp sayfayı bozuyor.
function kalanGun(t,bugun){const m=/^(\d+) (\S+)/.exec(t),ay=['ocak','şubat','mart','nisan','mayıs','haziran','temmuz','ağustos','eylül','ekim','kasım','aralık'].indexOf(m?m[2].toLocaleLowerCase('tr'):'');if(ay<0)return null;
 const b=Date.parse(bugun),y=+bugun.slice(0,4);return [y-1,y,y+1].map(x=>Math.round((Date.UTC(x,ay,+m[1])-b)/864e5)).sort((p,q)=>Math.abs(p)-Math.abs(q))[0]}
// -> {hesap: {gun: sayı, hata: [{s,t,b}]}}
async function hesapDurumu(){
 const al=u=>fetch(u+'?'+Date.now()).then(r=>r.ok?r.json():null).catch(()=>null),[O,H]=await Promise.all(['ozet.json','hesaplar.json'].map(al)),D={};
 const bugun=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'});
 // Buffer'da eski hatalı kayıt silinene kadar durur; yalnız son 3 gün gösterilir
 if(O)for(const h of O.hesaplar)D[h.ad]={gun:h.bitis?Math.round((Date.parse(h.bitis)-Date.parse(bugun))/864e5):0,hata:(h.oto?h.oto.hata:[]).filter(x=>Date.now()-new Date(x.t)<3*864e5)};
 if(H)for(const r of H.satirlar)if(!D[r[0]]){const g=H.sutunlar.flatMap((s,i)=>s.endsWith('son gün')&&r[i]?[kalanGun(r[i],bugun)]:[]).filter(x=>x!=null);if(g.length)D[r[0]]={gun:Math.min(...g),hata:[]}}
 return D}
