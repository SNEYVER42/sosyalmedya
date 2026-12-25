'use strict';
const HAM = 'https://raw.githubusercontent.com/SNEYVER42/randomania-videos/main/final/';
const HESAP = [
  {id: 'merak', ad: 'Merak Köşesi', foto: 'merak.kosesi.tr', p: ['Instagram']},
  {id: 'bunu', ad: 'Bunu Biliyor musun', foto: 'bunu.biliyor.musun.tr', p: ['Instagram']},
  {id: 'gizli', ad: 'Gizli Dosya', foto: 'gizli.dosya.tv', p: ['Instagram']},
  {id: 'rnd', ad: 'Randomania', foto: 'randomaniatr', p: ['Instagram', 'TikTok', 'YouTube']},
];
// gecmis: randomania-videos/paylasim/plan.csv, 26 Aralık 2026
const VIDEO = [
  {id: 's23_moai_govdeleri', ad: 'Moai Gövdeleri', sn: 40, mb: 9, gecmis: {merak: '2026-12-16'},
    m: 'Paskalya Adası’ndaki dev kafaların aslında bir gövdesi var. 🗿\n\nBunu daha önce biliyor muydun? 👇\n\n#moai #tarih #ilginçbilgiler #keşfet #reels'},
  {id: 's22_kosta_rika_kureleri', ad: 'Kosta Rika Küreleri', sn: 38, mb: 11, gecmis: {gizli: '2026-12-20'},
    m: 'Kosta Rika ormanlarında tonlarca ağırlıkta taş küreler duruyor. Üstelik demir alet yokken yapıldılar. 🪨\n\nSence nasıl yaptılar? 👇\n\n#kostarika #gizem #tarih #keşfet #reels'},
  {id: 'v13_asansor_b1', ad: '13. Kat, Bölüm 1', sn: 28, mb: 37, gecmis: {rnd: '2026-12-11'},
    m: 'Bu binada 13. kat yok. Ama asansör seni oraya götürdü. 🛗\n🅰️ Kendini uyandır\n🅱️ Gazeteyi al, kaç\n\nYorumlara yaz! 👇\n\n#hikaye #gizem #keşfet #reels'},
];
const $ = s => document.querySelector(s), H = id => HESAP.find(h => h.id === id), V = id => VIDEO.find(v => v.id === id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const iki = n => String(n).padStart(2, '0');
const gunStr = d => `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`;
const ileri = n => { const d = new Date(); d.setDate(d.getDate() + n); return gunStr(d); };
const yaz = (g, o) => new Date(g + 'T12:00').toLocaleDateString('tr-TR', o);
const kisa = g => yaz(g, {day: 'numeric', month: 'short'});
// Paylaş menüsü hesap seçemez, uygulamada açık olan hesaba gider; bu yüzden önce profil açtırılıp kontrol ettirilir
const profil = (h, x) => x === 'TikTok' ? 'https://www.tiktok.com/@randomaniatr' : x === 'YouTube' ? 'https://www.youtube.com/@randomania_tr' : `https://www.instagram.com/${h.foto}/`;
const kapak = (v, t) => `k/${v}-${t}.jpg`, foto = h => `../profil/${h.foto}.jpg`;
const zaman = p => new Date(`${p.gun}T${p.saat}`).getTime();
const bitti = p => H(p.hesap).p.every(x => p.yapildi[x]);

let plan;
try { plan = JSON.parse(localStorage.merkez); } catch { }
if (!Array.isArray(plan)) plan = [
  {id: 'o1', hesap: 'bunu', video: 's23_moai_govdeleri', gun: ileri(0), saat: '12:30', kapak: 10, m: VIDEO[0].m, yapildi: {}},
  {id: 'o2', hesap: 'merak', video: 'v13_asansor_b1', gun: ileri(0), saat: '20:15', kapak: 1, m: VIDEO[2].m, yapildi: {}},
  {id: 'o3', hesap: 'rnd', video: 's22_kosta_rika_kureleri', gun: ileri(1), saat: '19:40', kapak: 1, m: VIDEO[1].m, yapildi: {}},
];
let sekme = 'plan', gun = ileri(0), kapatilan = new Set();
const sakla = () => { try { localStorage.merkez = JSON.stringify(plan); } catch { tost('Bu tarayıcı kayıt tutmuyor, sayfa kapanınca plan silinir.'); } ciz(); };

// Video bu hesapta çıktı mı / planlı mı? haric: düzenlenen kaydın kendisi
function durum(v, h, haric) {
  const c = plan.filter(p => p.video === v && p.hesap === h && p.id !== haric), y = c.find(bitti);
  const g = y ? y.gun : V(v).gecmis[h];
  if (g) return {t: 'p', g, y: `Paylaşıldı, ${kisa(g)}`};
  if (c[0]) return {t: 'l', g: c[0].gun, y: `Planlı, ${kisa(c[0].gun)} ${c[0].saat}`};
  return {t: 's', y: 'Paylaşılmadı'};
}
function tost(m) {
  const t = $('#tost'); t.textContent = m;
  try { t.hidePopover(); } catch { } try { t.showPopover(); } catch { }
  clearTimeout(tost.z); tost.z = setTimeout(() => { try { t.hidePopover(); } catch { } }, 3500);
}

function ciz() {
  $('#nA').setAttribute('aria-pressed', sekme === 'plan'); $('#nV').setAttribute('aria-pressed', sekme === 'video');
  $('#gunler').hidden = sekme !== 'plan';
  const gunler = Array.from({length: 10}, (_, i) => ileri(i)); if (!gunler.includes(gun)) gunler.unshift(gun);
  $('#gunler').innerHTML = gunler.map(g => `<button data-g="${g}" aria-pressed="${g === gun}" aria-label="${yaz(g, {weekday: 'long', day: 'numeric', month: 'long'})}">${yaz(g, {weekday: 'short'})}<b>${+g.slice(8)}</b><i>${plan.filter(p => p.gun === g).map(p => `<span class="${bitti(p) ? 'p' : ''}"></span>`).join('')}</i></button>`).join('');
  const gelen = plan.filter(p => !bitti(p) && zaman(p) <= Date.now()).sort((a, b) => zaman(a) - zaman(b));
  $('#sim').innerHTML = gelen.length ? `<div class="ic"><button data-p="${gelen[0].id}">${gelen.length > 1 ? gelen.length + ' paylaşımın zamanı geldi. İlki: ' : 'Zamanı geldi: '}${H(gelen[0].hesap).ad}, ${gelen[0].saat}</button></div>` : '';
  if (sekme === 'plan') {
    const l = plan.filter(p => p.gun === gun).sort((a, b) => a.saat.localeCompare(b.saat));
    $('#ana').innerHTML = `<h2>${yaz(gun, {weekday: 'long', day: 'numeric', month: 'long'})}</h2>` + (l.map(p => {
      const h = H(p.hesap), n = h.p.filter(x => p.yapildi[x]).length;
      const e = bitti(p) ? '<span class="et p">Paylaşıldı</span>' : zaman(p) <= Date.now() ? '<span class="et g">Zamanı geldi</span>' : '<span class="et l">Planlı</span>';
      return `<button class="sat" data-p="${p.id}"><time>${p.saat}</time><img class="k" src="${kapak(p.video, p.kapak)}" alt=""><span><strong>${V(p.video).ad}</strong><span class="hes"><img src="${foto(h)}" alt="">${h.ad}</span>${e}${h.p.length > 1 && !bitti(p) ? ` <span class="et s">${n}/${h.p.length} platform</span>` : ''}</span></button>`;
    }).join('') || '<p class="bos">Bu gün boş. Aşağıdaki düğmeyle hesap, video ve saat seç.</p>');
  } else {
    $('#ana').innerHTML = '<h2>Hangi video nerede paylaşıldı</h2>' + VIDEO.map(v => `<section class="vid"><img class="k" src="${kapak(v.id, 10)}" alt=""><div><strong>${v.ad}</strong><ul>${HESAP.map(h => { const d = durum(v.id, h.id); return `<li><img src="${foto(h)}" alt=""><span>${h.ad}</span><span class="et ${d.t}">${d.y}</span></li>`; }).join('')}</ul></div></section>`).join('');
  }
}

const d = $('#d');
function ac(html) { d.innerHTML = `<div class="dic">${html}</div>`; if (!d.open) d.showModal(); d.scrollTop = 0; }
const bas = t => `<div class="dbas"><h2>${t}</h2><button class="iki" data-kapat>Kapat</button></div>`;

function duzenle(p) {
  const yeni = !p, on = new Date(Date.now() + 6e5);
  const f = p ? {...p} : {id: 'p' + Date.now(), hesap: null, video: null, gun, saat: `${iki(on.getHours())}:${iki(on.getMinutes())}`, kapak: 10, m: '', yapildi: {}};
  const oku = () => { for (const k of ['gun', 'saat', 'm']) { const e = $('#f_' + k); if (e) f[k] = e.value; } };
  function form() {
    const u = f.hesap && f.video && durum(f.video, f.hesap, f.id), tekrar = u && u.t !== 's';
    ac(bas(yeni ? 'Paylaşım ekle' : 'Paylaşımı düzenle') +
      `<fieldset><legend>Hesap</legend><div class="sec hs">${HESAP.map(h => `<button data-h="${h.id}" aria-pressed="${f.hesap === h.id}"><img class="h" src="${foto(h)}" alt=""><span>${h.ad}</span></button>`).join('')}</div></fieldset>` +
      `<fieldset><legend>Video</legend><div class="sec">${VIDEO.map(v => { const s = f.hesap && durum(v.id, f.hesap, f.id); return `<button data-v="${v.id}" aria-pressed="${f.video === v.id}"><img class="k" src="${kapak(v.id, 10)}" alt=""><span>${v.ad}<br><small>${v.sn} sn</small></span>${s ? `<em class="et ${s.t}" style="font-style:normal">${s.y}</em>` : ''}</button>`; }).join('')}</div></fieldset>` +
      (tekrar ? `<div class="uy">Bu video ${H(f.hesap).ad} hesabında zaten ${u.t === 'p' ? 'paylaşıldı' : 'planlı'} (${kisa(u.g)}). Yine de ekleyebilirsin.</div>` : '') +
      `<div class="zam"><div><label class="a" for="f_gun">Gün</label><input type="date" id="f_gun" value="${f.gun}"></div><div><label class="a" for="f_saat">Saat</label><input type="time" id="f_saat" value="${f.saat}"></div></div>` +
      (f.video ? `<fieldset><legend>Kapak</legend><div class="kap">${[1, 10, 20].map((t, i) => `<button data-k="${t}" aria-pressed="${f.kapak === t}" aria-label="${i + 1}. kapak"><img src="${kapak(f.video, t)}" alt=""></button>`).join('')}</div></fieldset><div><label class="a" for="f_m">Metin</label><textarea id="f_m">${esc(f.m)}</textarea></div>` : '') +
      `<div class="dug"><button class="ana t" id="kay" ${f.hesap && f.video ? '' : 'disabled'}>${tekrar ? 'Yine de kaydet' : 'Kaydet'}</button>${yeni ? '' : '<button class="iki sil t" id="sil">Plandan sil</button>'}</div>`);
    d.querySelectorAll('[data-h],[data-v],[data-k]').forEach(b => b.onclick = () => {
      oku(); const y = d.scrollTop;
      if (b.dataset.h) { if (f.hesap !== b.dataset.h) f.yapildi = {}; f.hesap = b.dataset.h; }
      if (b.dataset.v && f.video !== b.dataset.v) { f.video = b.dataset.v; f.m = V(f.video).m; f.kapak = 10; f.yapildi = {}; }
      if (b.dataset.k) f.kapak = +b.dataset.k;
      form(); d.scrollTop = y;
    });
    $('#kay').onclick = () => {
      oku(); if (!f.gun || !f.saat) return tost('Gün ve saat seç.');
      plan = plan.filter(x => x.id !== f.id).concat(f); kapatilan.delete(f.id);
      gun = f.gun; sekme = 'plan'; d.close(); sakla(); tost(`Kaydedildi: ${kisa(f.gun)} ${f.saat}`);
    };
    if (!yeni) $('#sil').onclick = () => { plan = plan.filter(x => x.id !== f.id); d.close(); sakla(); tost('Plandan silindi.'); };
  }
  form();
}

const dosyalar = {};   // video -> File; Paylaş'a basınca hazır olmalı, tarayıcı beklemeye izin vermiyor
async function indir(v, ilerle) {
  if (dosyalar[v]) return dosyalar[v];
  const r = await fetch(HAM + v + '.mp4'); if (!r.ok) throw new Error(r.status);
  const top = +r.headers.get('content-length') || V(v).mb * 1048576, par = [], o = r.body.getReader(); let n = 0;
  for (;;) { const {done, value} = await o.read(); if (done) break; par.push(value); n += value.length; ilerle(Math.min(1, n / top)); }
  return dosyalar[v] = new File(par, v + '.mp4', {type: 'video/mp4'});
}
function kaydet(url, ad) { const a = document.createElement('a'); a.href = url; a.download = ad; document.body.append(a); a.click(); a.remove(); }

let adres;
async function paylas(p) {
  const h = H(p.hesap), v = V(p.video), acik = {}, dogru = {};
  function ekran() {
    const dosya = dosyalar[p.video], ok = dosya && navigator.canShare && navigator.canShare({files: [dosya]});
    ac(bas(`${h.ad}, ${p.saat}`) +
      (dosya ? `<video controls playsinline poster="${kapak(p.video, p.kapak)}" src="${adres}"></video>` : '<div><p style="margin:0 0 8px" id="yz">Video hazırlanıyor</p><progress id="pr" max="1" value="0"></progress></div>') +
      `<div class="uy">Deneme: açılan uygulamada son “Paylaş” düğmesine basmazsan hiçbir şey yayınlanmaz.</div>` +
      h.p.map(x => p.yapildi[x]
        ? `<div class="bas"><span class="et p">Paylaşıldı</span><b>${x}</b><button class="iki" data-geri="${x}">Geri al</button></div>`
        : !dogru[x] ? `<div class="hk"><img src="${foto(h)}" alt=""><div><b>Önce ${x} uygulamasında bu hesaba geç</b><span>@${profil(h, x).replace(/\/$/, '').split(/[/@]/).pop()}</span></div><p>Profili aç. “Profili düzenle” yazıyorsa doğru hesaptasın. “Takip et” ya da “Takiptesin” yazıyorsa hesabı değiştir.</p><div class="dug"><a class="iki" href="${profil(h, x)}" target="_blank" rel="noopener">Profili aç</a><button class="ana" data-dog="${x}">Doğru hesaptayım</button></div></div>`
        : `<div class="dug"><button class="ana t" data-gon="${x}" ${dosya ? '' : 'disabled'}>${ok || !dosya ? x + '’a gönder' : 'Videoyu indir'}</button>${acik[x] ? `<button class="ana y t" data-ok="${x}">${x} paylaşıldı, işaretle</button>` : ''}</div>`).join('') +
      (dosya && !ok ? '<div class="uy">Bu tarayıcı videoyu uygulamaya aktaramıyor. Paylaşımı telefondan aç ya da videoyu indir.</div>' : '') +
      `<div><p class="a" style="font-weight:700;margin:0 0 8px">Metin</p><div class="met">${esc(p.m)}</div></div>` +
      `<div class="dug"><button class="iki" id="kop">Metni kopyala</button><button class="iki" id="kpk">Kapağı indir</button><button class="iki t" id="dz">Düzenle</button></div>`);
    d.querySelectorAll('[data-dog]').forEach(b => b.onclick = () => { dogru[b.dataset.dog] = 1; const y = d.scrollTop; ekran(); d.scrollTop = y; });
    d.querySelectorAll('[data-gon]').forEach(b => b.onclick = async () => {
      const x = b.dataset.gon; let kop = true;
      try { await navigator.clipboard.writeText(p.m); } catch { kop = false; }
      if (ok) { try { await navigator.share({files: [dosya]}); } catch (e) { if (e.name !== 'AbortError') { tost('Aktarılamadı, video indiriliyor.'); kaydet(adres, dosya.name); } else return; } }
      else kaydet(adres, dosya.name);
      acik[x] = 1; if (d.open) ekran(); tost(kop ? 'Metin kopyalandı. Açıklamaya yapıştır.' : 'Metin kopyalanamadı, aşağıdan kopyala.');
    });
    d.querySelectorAll('[data-ok]').forEach(b => b.onclick = () => { p.yapildi[b.dataset.ok] = Date.now(); sakla(); if (bitti(p)) { d.close(); tost(`${v.ad}, ${h.ad} hesabında paylaşıldı.`); } else ekran(); });
    d.querySelectorAll('[data-geri]').forEach(b => b.onclick = () => { delete p.yapildi[b.dataset.geri]; sakla(); ekran(); });
    $('#kop').onclick = () => navigator.clipboard.writeText(p.m).then(() => tost('Metin kopyalandı.'), () => tost('Kopyalanamadı, metni basılı tutup seç.'));
    $('#kpk').onclick = () => { kaydet(kapak(p.video, p.kapak), `${p.video}-kapak.jpg`); tost('Kapak indirildi.'); };
    $('#dz').onclick = () => duzenle(p);
  }
  if (adres) URL.revokeObjectURL(adres), adres = null;
  if (dosyalar[p.video]) adres = URL.createObjectURL(dosyalar[p.video]);
  ekran(); if (adres) return;
  const bu = paylas.no = (paylas.no || 0) + 1;
  try { const f = await indir(p.video, x => { const e = $('#pr'); if (e && bu === paylas.no) { e.value = x; $('#yz').textContent = `Video hazırlanıyor, %${Math.round(x * 100)}`; } }); if (bu !== paylas.no || !$('#pr')) return; adres = URL.createObjectURL(f); ekran(); }
  catch { const e = $('#yz'); if (e && bu === paylas.no) e.textContent = 'Video inmedi. İnterneti kontrol et, kapatıp yeniden aç.'; }
}

// shortcut: bildirim yalnız sayfa açıkken gelir; asıl sistemde sunucu (Web Push) gönderecek
let sw;
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(r => sw = r).catch(() => { });
  navigator.serviceWorker.addEventListener('message', e => { const p = plan.find(x => x.id === e.data); if (p) paylas(p); });
}
const izin = () => { $('#zil').hidden = !('Notification' in window) || Notification.permission === 'granted'; };
$('#zil').onclick = async () => { const s = await Notification.requestPermission(); izin(); tost(s === 'granted' ? 'Bildirim açık.' : 'Bildirim izni verilmedi. Tarayıcı ayarından açabilirsin.'); };
function bak() {
  let yeni = false;
  for (const p of plan) if (!bitti(p) && zaman(p) <= Date.now() && !kapatilan.has(p.id)) {
    kapatilan.add(p.id); yeni = true;
    if (Date.now() - zaman(p) < 36e5 && 'Notification' in window && Notification.permission === 'granted' && sw)
      sw.showNotification(`${H(p.hesap).ad}: paylaşım zamanı`, {body: V(p.video).ad + '. Dokun, videoyu gönder.', icon: 'ikon-192.png', image: kapak(p.video, p.kapak), tag: p.id, data: p.id, requireInteraction: true, vibrate: [200, 100, 200]});
  }
  if (yeni) ciz();
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-g],[data-p],[data-kapat]'); if (!b) return;
  if (b.dataset.g) { gun = b.dataset.g; ciz(); }
  if (b.dataset.p) paylas(plan.find(p => p.id === b.dataset.p));
  if ('kapat' in b.dataset) d.close();
});
d.addEventListener('close', () => { paylas.no = (paylas.no || 0) + 1; d.innerHTML = ''; });
$('#nA').onclick = () => { sekme = 'plan'; ciz(); }; $('#nV').onclick = () => { sekme = 'video'; ciz(); };
$('#ekle').onclick = () => duzenle();
izin(); ciz(); bak(); setInterval(bak, 5000); document.addEventListener('visibilitychange', () => { if (!document.hidden) { bak(); ciz(); } });
const ilk = location.hash.match(/^#p=(.+)/), ip = ilk && plan.find(p => p.id === ilk[1]); if (ip) paylas(ip);
