import { ADRES, OKU } from './oku.mjs';

const API = localStorage.api || 'https://paylasim-merkezi.sneyver42.workers.dev';
const Y = window.Yerel || null;   // Android uygulamasının köprüsü; tarayıcıda yok
const PAKET = { Instagram: 'com.instagram.android', TikTok: 'com.zhiliaoapp.musically', YouTube: 'com.google.android.youtube' };
const EK = { Instagram: 'Instagram’da', TikTok: 'TikTok’ta', YouTube: 'YouTube’da' };
const DK = 6e4, GUN = 864e5;
const $ = (s, k = document) => k.querySelector(s), $$ = (s, k = document) => [...k.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const iki = n => String(n).padStart(2, '0');
const gs = t => { const d = new Date(t); return `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`; };
const ss = t => { const d = new Date(t); return `${iki(d.getHours())}:${iki(d.getMinutes())}`; };
const an = (g, s) => new Date(`${g}T${s}`).getTime();
const ileri = (g, n) => { const d = new Date(g + 'T12:00'); d.setDate(d.getDate() + n); return gs(d); };
const tr = (g, o) => new Date(g + 'T12:00').toLocaleDateString('tr-TR', o);
const kisa = g => g ? tr(g.slice(0, 10), { day: 'numeric', month: 'short' }) : '';
const bugun = () => gs(Date.now());
const ara = s => String(s).toLocaleLowerCase('tr');

/* ---------- durum ---------- */
let D = { hesaplar: [], videolar: [], son: {} }, KP = {}, VM = new Map(), HM = new Map();
let P = new Map(), sira = 0, bek = new Set(), anahtar = '', cihaz = { son: {} }, esit = 'bekle';
try {
  const k = JSON.parse(localStorage.merkez2 || '{}');
  P = new Map((k.p || []).map(r => [r.id, r])); sira = k.s || 0; bek = new Set(k.b || []); anahtar = k.k || ''; cihaz = k.c || cihaz;
} catch { }
const sakla = () => { try { localStorage.merkez2 = JSON.stringify({ p: [...P.values()], s: sira, b: [...bek], k: anahtar, c: cihaz }); } catch { tost('Bu cihazda yer kalmadı, plan yalnız sunucuda.'); } };
const gelen = location.hash.match(/[#&]k=([\w-]{20,})/);
if (gelen) { anahtar = gelen[1]; sira = 0; bek = new Set(P.keys()); sakla(); history.replaceState(null, '', location.pathname); }

const V = id => VM.get(id), H = id => HM.get(id);
const ayar = () => P.get('ayar') || { id: 'ayar', saat: {} };
const saatler = h => ayar().saat[h] || H(h).saat;
const plan = () => [...P.values()].filter(r => r.id !== 'ayar' && !r.sil && HM.has(r.h));
const tamam = (r, p) => r.y?.[p] && r.y[p].d !== 'g';
const bitti = r => r.p.every(p => tamam(r, p));
const metin = (r, p) => r.m[p] ?? r.m[''] ?? '';
function yaz(r) {
  r.z = Math.max(Date.now(), (P.get(r.id)?.z || 0) + 1);
  P.set(r.id, r); bek.add(r.id); sakla(); alarmKur(); clearTimeout(yaz.z); yaz.z = setTimeout(esitle, 300); ciz();
}

async function api(y, g, ek) {
  const r = await fetch(API + y, { method: g ? 'POST' : 'GET', headers: { 'x-anahtar': anahtar, ...(g && { 'content-type': 'application/json' }) }, body: g && JSON.stringify(g), ...ek });
  if (r.status === 401) { esit = 'anahtar'; throw new Error('anahtar'); }
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).hata || r.status);
  return r.json();
}
async function esitle() {
  if (!anahtar) return;
  if (esitle.c) { esitle.t = 1; return; }
  esitle.c = 1;
  try {
    const g = [...bek].map(i => P.get(i)).filter(Boolean).slice(0, 400), z = new Map(g.map(r => [r.id, r.z]));
    const y = await api('/esitle', { s: sira, d: g });
    let de = 0;
    for (const r of y.d) if (!(P.get(r.id)?.z > r.z)) { de ||= JSON.stringify(P.get(r.id)) !== JSON.stringify(r); P.set(r.id, r); }
    for (const [i, x] of z) if (P.get(i).z === x) bek.delete(i);
    sira = y.s; const once = esit; esit = 'tamam'; sakla();
    if (de) { alarmKur(); if (!d.open || !$('textarea,input', d)) ciz(); } else if (once !== esit) ciz();
  } catch (e) { const o = esit; if (esit !== 'anahtar') esit = 'yok'; if (o !== esit) ciz(); }
  esitle.c = 0;
  if (esitle.t || bek.size && esit === 'tamam') { esitle.t = 0; setTimeout(esitle, 500); }
}

/* ---------- hangi video nerede ---------- */
// {p:{platform:gün}, r:plan kaydı, bf:{platform:saat}, uye}
function yer(v, h) {
  const x = v.h[h], c = { p: { ...x?.p }, bf: { ...x?.bf }, uye: !!x, r: null };
  for (const r of plan()) if (r.v === v.id && r.h === h) {
    for (const p of r.p) if (tamam(r, p)) { c.p[p] = gs(r.y[p].t || r.t); delete c.bf[p]; }
    if (!bitti(r)) c.r = r;
  }
  return c;
}
function etiket(v, h) {
  const y = yer(v, h), pl = Object.keys(H(h).p), n = pl.filter(p => p in y.p).length;
  if (y.r) return { d: 'l', y: `Planlı, ${kisa(gs(y.r.t))}` };
  if (n && n === pl.length) return { d: 'p', y: ['Paylaşıldı', kisa(Object.values(y.p).sort()[0])].filter(Boolean).join(', ') };
  const b = Object.values(y.bf).sort()[0];
  if (n) return { d: 'p', y: `${n}/${pl.length} paylaşıldı`, yari: 1 };
  if (b) return { d: 'b', y: `Buffer, ${kisa(b)}` };
  return y.uye ? { d: 's', y: 'Paylaşılmadı' } : { d: 'n', y: 'Kategori dışı' };
}
const baska = (v, h) => D.hesaplar.filter(x => x.id !== h && Object.keys(yer(v, x.id).p).length).map(x => x.id);
// Sıradaki en uygun videolar: bu hesabın, hiç çıkmamış; önce başka hesaplarda da çıkmamış olanlar (aynı video ikinci hesapta genelde az izleniyor)
function oneri(h, haric = new Set()) {
  const L = [];
  D.videolar.forEach((v, i) => {
    if (!v.h[h] || haric.has(v.id)) return;
    const e = etiket(v, h); if (e.d !== 's') return;
    const b2 = v.b.match(/^(.*) · B2$/);
    if (b2) { const b1 = D.videolar.find(x => x.b === b2[1] + ' · B1'); if (!b1 || etiket(b1, h).d !== 'p') return; }
    const sirali = !v.id.startsWith('r-'), dis = baska(v, h).length + D.hesaplar.filter(x => x.id !== h && (yer(v, x.id).r || Object.keys(yer(v, x.id).bf).length)).length;
    L.push([dis, sirali ? i : karis(v.id + bugun()), v]);
  });
  return L.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
}
const karis = s => { let x = 7; for (const c of s) x = (x * 31 + c.charCodeAt(0)) % 1000003; return x; };
const yeniKayit = (h, v, t, p) => ({
  id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), h, ha: H(h).ad, v: v?.id || null, b: v?.b || 'Kendi videom', u: v?.u || '', t, kz: 0,
  p: p || Object.keys(H(h).p).filter(x => !v || !(x in yer(v, h).p)), y: {}, m: v ? { ...v.m } : { '': '' }, ...(v?.yb && { yb: v.yb }), z: 0,
});
const bosPlatform = r => { if (!r.p.length) r.p = Object.keys(H(r.h).p); return r; };

/* ---------- parçalar ---------- */
const kp = (id, i = 0, sinif = '', ek = '') => `<span class="kp ${sinif}" style="${id ? `background-image:url(kapak/${encodeURIComponent(id)}.jpg);background-position:${i * 50}% 0` : ''}">${ek}</span>`;
const yz = (h, s = '') => `<img class="yz ${s}" src="${esc(H(h).foto ? '../' + H(h).foto : 'ikon-192.png')}" alt="" loading="lazy">`;
const kul = (h, p) => '@' + decodeURIComponent(H(h).p[p].replace(/\/(shorts\/?)?$/, '').split('/').pop().replace('@', ''));
function tost(m) {
  const t = $('#tost'); t.textContent = m;
  try { t.hidePopover(); } catch { } try { t.showPopover(); } catch { }
  clearTimeout(tost.z); tost.z = setTimeout(() => { try { t.hidePopover(); } catch { } }, 3600);
}
const d = $('#d');
function ac(html, tam) {
  const y = d.open ? d.scrollTop : 0; d.className = tam ? 'tam' : ''; d.innerHTML = `<div class="dic">${html}</div>`;
  if (!d.open) { d.showModal(); history.pushState({ d: 1 }, ''); d.scrollTop = 0; } else d.scrollTop = y;
}
const bas = (t, alt = '') => `<div class="dbas"><div><h2>${t}</h2>${alt}</div><button class="kapat" data-kapat aria-label="Kapat"></button></div>`;
const kapat = () => { if (d.open) d.close(); };
d.addEventListener('close', () => { paylasEkrani = null; d.innerHTML = ''; if (history.state?.d) history.back(); ciz(); });
addEventListener('popstate', () => { if (d.open) d.close(); });
d.addEventListener('click', e => { if (e.target === d) kapat(); });

/* ---------- ana ekranlar ---------- */
let sekme = 'plan', gun = bugun(), sz = { h: '', k: '', d: 's', q: '' }, paylasEkrani = null;
const kalan = t => { const f = t - Date.now(), dk = Math.round(Math.abs(f) / DK), m = dk < 60 ? `${dk} dk` : dk < 1440 ? `${Math.floor(dk / 60)} sa ${dk % 60} dk` : `${Math.round(dk / 1440)} gün`; return f > 0 ? m + ' sonra' : dk < 1 ? 'Şimdi' : m + ' geçti'; };
function rozet(r) {
  if (bitti(r)) return '<span class="et p">Paylaşıldı</span>' + (r.p.some(p => r.y[p].d === 'e' && Date.now() - r.y[p].t > 6 * 36e5) ? ' <span class="et n">Yayında görülmedi</span>' : '');
  const n = r.p.filter(p => tamam(r, p)).length, g = r.p.some(p => r.y[p]?.d === 'g');
  return (g ? '<span class="et s">Kontrol ediliyor</span>' : r.t <= Date.now() ? '<span class="et k">Zamanı geldi</span>' : '<span class="et l">Planlı</span>') + (n ? ` <span class="et p">${n}/${r.p.length}</span>` : '');
}
function uyarilar() {
  let h = '';
  if (!anahtar) h += '<div class="not"><b>Bu cihaz bağlı değil</b>Plan yalnız burada kalır, diğer cihazlara gitmez. Sana verilen bağlantı linkini bu cihazda aç.</div>';
  else if (esit === 'anahtar') h += '<div class="not k"><b>Bağlantı anahtarı geçersiz</b>Bağlantı linkini yeniden aç.</div>';
  if (Y) {
    const i = JSON.parse(Y.izinler());
    if (!i.bildirim) h += '<div class="not k"><b>Bildirim izni kapalı</b>Saati gelince haber veremem.<br><button class="dg a" data-izin="bildirim">İzin ver</button></div>';
    else if (!i.alarm) h += '<div class="not k"><b>Tam saatinde alarm izni kapalı</b><button class="dg a" data-izin="alarm">İzin ver</button></div>';
    else if (!i.pil) h += '<div class="not"><b>Pil tasarrufu bildirimi geciktirebilir</b><button class="dg a" data-izin="pil">Uygulamayı muaf tut</button></div>';
    if (D.apk > Y.surum()) h += '<div class="not m"><b>Uygulamanın yeni sürümü var</b><a class="dg a" href="paylasim-merkezi.apk">Güncelle</a></div>';
  } else if (/Android/.test(navigator.userAgent)) h += `<div class="not m"><b>Android uygulamasını kur</b>Tek dokunuşla Instagram’a gönderir, internet olmasa da saatinde haber verir.<br><a class="dg a" href="paylasim-merkezi.apk" download>Uygulamayı indir</a>${anahtar ? ` <a class="dg c" href="${bagLink()}">Uygulamaya bağlan</a>` : ''}</div>`;
  else if (anahtar && 'PushManager' in window && Notification.permission !== 'granted') h += '<div class="not m"><b>Bildirimler kapalı</b>Bu cihazda da saatinde haber alabilirsin.<br><button class="dg a" data-izin="web">Bildirimi aç</button></div>';
  return h;
}
const bagLink = () => `intent://bagla?k=${anahtar}#Intent;scheme=paylasimmerkezi;package=tr.sneyver.paylasim;end`;

function ekranPlan() {
  const b = bugun(), G = Array.from({ length: 14 }, (_, i) => ileri(b, i - 2)); if (!G.includes(gun)) G.push(gun);
  const T = plan(), L = T.filter(r => gs(r.t) === gun).sort((a, c) => a.t - c.t);
  const gecikmis = T.filter(r => !bitti(r) && r.t <= Date.now() && r.t > Date.now() - 2 * GUN).sort((a, c) => a.t - c.t);
  const sr = gun === b && (gecikmis[0] || L.find(r => !bitti(r)));
  const bf = D.videolar.flatMap(v => D.hesaplar.flatMap(h => Object.entries(yer(v, h.id).bf).filter(([, t]) => t.slice(0, 10) === gun).map(([p, t]) => ({ v, h: h.id, p, t })))).sort((a, c) => a.t.localeCompare(c.t));
  return uyarilar() +
    `<div class="bas"><h1>${gun === b ? 'Bugün' : tr(gun, { weekday: 'long' })}<br><small style="font-weight:500;letter-spacing:0">${tr(gun, { day: 'numeric', month: 'long', year: 'numeric' })}</small></h1><span class="et ${esit === 'tamam' ? 'p' : 'n'}">${esit === 'tamam' ? 'Eşitlendi' : !anahtar ? 'Yalnız bu cihaz' : esit === 'bekle' ? 'Bağlanıyor' : 'Çevrimdışı'}</span></div>` +
    `<div class="gunler">${G.map(g => `<button data-gun="${g}" aria-pressed="${g === gun}" aria-label="${tr(g, { weekday: 'long', day: 'numeric', month: 'long' })}">${g === b ? 'Bugün' : tr(g, { weekday: 'short' })}<b>${+g.slice(8)}</b><i>${T.filter(r => gs(r.t) === g).slice(0, 5).map(r => `<s class="${bitti(r) ? 'p' : ''}"></s>`).join('')}</i></button>`).join('')}</div>` +
    (sr ? `<section class="sira ${sr.t <= Date.now() ? 'gec' : ''}">${kp(sr.v, sr.kz)}<div><span class="kalan">${kalan(sr.t)}${gecikmis.length > 1 ? `, bekleyen ${gecikmis.length}` : ''}</span><time>${ss(sr.t)}</time><h2>${esc(sr.b)}</h2><span class="hs">${yz(sr.h, 'm')}<span>${esc(sr.ha)}</span></span><button class="dg g" data-ac="${sr.id}">Paylaş</button></div></section>` : '') +
    `<div class="iki"><button class="dg a" data-hazirla>Günü hazırla</button><button class="dg c" data-ekle>Tek video ekle</button></div>` +
    (L.length ? `<div class="ku lst">${L.map(r => `<button class="sat" data-ac="${r.id}"><time>${ss(r.t)}</time>${kp(r.v, r.kz)}<span><b>${esc(r.b)}</b><span class="hs">${yz(r.h, 'm')}<span>${esc(r.ha)}</span></span><span>${rozet(r)}</span></span></button>`).join('')}</div>` : `<div class="bos"><p>Bu gün için plan yok.<br>“Günü hazırla” her hesaba uygun bir video önerir, sen onaylarsın.</p></div>`) +
    (bf.length ? `<div class="ku"><details><summary>Buffer’da planlı <span class="et b">${bf.length}</span></summary><p class="s">Bunları Buffer kendisi paylaşacak, elle tekrar paylaşma.</p>${bf.map(x => `<div class="ds"><span><b>${esc(x.v.b)}</b><br><small>${esc(H(x.h).ad)}, ${x.p}</small></span><b>${x.t.slice(11, 16)}</b></div>`).join('')}</details></div>` : '');
}

function videoListesi(h, k, dd, q) {
  q = ara(q.trim());
  return D.videolar.filter(v => {
    if (k && v.k !== k || q && !ara(v.b + ' ' + (v.no || '') + ' ' + v.k).includes(q)) return false;
    if (!h) return !dd || dd === 'n' || D.hesaplar.some(x => v.h[x.id] && (dd === 's' ? D.hesaplar.every(y => !v.h[y.id] || etiket(v, y.id).d === 's') && !baska(v, '').length : dd === 'l' ? 'lb'.includes(etiket(v, x.id).d) : etiket(v, x.id).d === 'p'));
    const e = etiket(v, h).d;
    return dd === 'n' ? e === 'n' : dd ? (dd === 'l' ? 'lb'.includes(e) : e === dd) : e !== 'n';
  });
}
const vkart = (v, h, ek = '') => {
  const e = h ? etiket(v, h) : (n => ({ d: n ? 'p' : 's', y: n ? `${n} hesapta çıktı` : 'Hiç çıkmadı' }))(baska(v, '').length);
  return `<button class="vk" ${ek || `data-video="${v.id}"`}>${kp(v.id, 0, '', `<span class="et ${e.d}">${e.y}</span>`)}<b>${esc(v.b)}</b><small>${[v.no, KP[v.id] && Math.round(KP[v.id][0]) + ' sn'].filter(Boolean).join(', ')}</small></button>`;
};
const dugme = (ad, deger, secili, ic) => `<button data-${ad}="${esc(deger)}" aria-pressed="${secili}">${ic}</button>`;
function suzgec(f, hesapli = true) {
  const kat = [...new Set(D.videolar.filter(v => !f.h || f.d === 'n' ? true : v.h[f.h]).map(v => v.k))];
  return (hesapli ? `<div class="sz">${dugme('sh', '', !f.h, 'Hepsi')}${D.hesaplar.filter(h => D.videolar.some(v => v.h[h.id])).map(h => dugme('sh', h.id, f.h === h.id, yz(h.id) + esc(h.ad))).join('')}</div>` : '') +
    `<div class="sz">${[['s', 'Paylaşılmayan'], ['p', 'Paylaşılan'], ['l', 'Planlı'], ['', 'Tümü'], ...(f.h ? [['n', 'Diğer hesapların videoları']] : [])].map(([a, b]) => dugme('sd', a, f.d === a, b)).join('')}</div>` +
    (kat.length > 1 ? `<div class="sz">${dugme('sk', '', !f.k, 'Her konu')}${kat.map(k => dugme('sk', k, f.k === k, esc(k))).join('')}</div>` : '');
}
let sinir = 60;
function ekranVideo() {
  const L = videoListesi(sz.h, sz.k, sz.d, sz.q);
  return `<div class="bas"><h1>Videolar</h1><small>${L.length} video</small></div><input class="ara" id="q" type="search" placeholder="Video ara" aria-label="Video ara" value="${esc(sz.q)}">${suzgec(sz)}` +
    (L.length ? `<div class="vg">${L.slice(0, sinir).map(v => vkart(v, sz.h)).join('')}</div>${L.length > sinir ? '<button class="dg c g" data-daha>Daha fazla göster</button>' : ''}` : '<div class="bos"><p>Bu süzgeçte video yok.</p></div>');
}
function ekranHesap() {
  return `<div class="bas"><h1>Hesaplar</h1><a class="dg c" href="../izlenme.html" target="_blank" rel="noopener">İzlenmeler</a></div><div class="hg">${D.hesaplar.map(h => {
    const U = D.videolar.filter(v => v.h[h.id]), E = U.map(v => etiket(v, h.id)), kl = E.filter(e => e.d === 's').length, pl = E.filter(e => 'lb'.includes(e.d)).length;
    const sn = Object.values(D.son[h.id] || {}).flat().map(x => x[0]).concat(plan().filter(r => r.h === h.id).flatMap(r => r.p.filter(p => tamam(r, p)).map(p => gs(r.y[p].t) + 'T' + ss(r.y[p].t)))).sort().pop();
    return `<section class="hk" style="--r:${h.renk}"><div class="hed">${yz(h.id, 'l')}<div><b>${esc(h.ad)}</b><small>Son paylaşım: ${sn ? `${kisa(sn)} ${sn.slice(11)}` : 'bilinmiyor'}</small></div></div>` +
      (U.length ? `<div class="say"><div><b>${E.filter(e => e.d === 'p').length}</b><span>paylaşıldı</span></div><div><b>${pl}</b><span>planlı</span></div><div><b>${kl}</b><span>kaldı</span></div></div>` : '<p class="s">Videoları depoda yok. Paylaşırken telefonundan seçersin.</p>') +
      `<div class="bag">${Object.entries(h.p).map(([p, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${p}</a>`).join('')}<button data-hsaat="${h.id}">Saat: ${saatler(h.id).join(', ')}</button>${U.length ? `<button data-hvid="${h.id}">Videoları</button>` : ''}</div></section>`;
  }).join('')}</div>`;
}
function ekranAyar() {
  const i = Y && JSON.parse(Y.izinler());
  const sat = (a, b, c) => `<div class="ds"><span><b>${a}</b><br><small>${b}</small></span>${c}</div>`;
  return `<h1>Ayarlar</h1><div class="ku">` +
    sat('Cihazlar arası plan', anahtar ? (esit === 'tamam' ? 'Telefon ve bilgisayar aynı planı görüyor.' : 'Şu an sunucuya ulaşılamıyor, değişiklikler bekliyor.') : 'Bu cihaz bağlı değil.', `<span class="et ${esit === 'tamam' ? 'p' : 'k'}">${esit === 'tamam' ? 'Bağlı' : 'Bağlı değil'}</span>`) +
    (anahtar ? sat('Başka cihaz bağla', 'Linki kopyala, diğer cihazda aç. Kimseyle paylaşma.', '<button class="dg b" data-link>Linki kopyala</button>') : '') +
    (Y ? sat('Bildirim', 'Saati gelince telefon çalar.', i.bildirim && i.alarm ? '<span class="et p">Açık</span>' : '<button class="dg b" data-izin="bildirim">Aç</button>') : anahtar ? sat('Bildirim', 'Sayfa kapalıyken de gelir.', window.Notification?.permission === 'granted' ? '<span class="et p">Açık</span>' : '<button class="dg b" data-izin="web">Aç</button>') : '') +
    (Y || anahtar ? sat('Bildirimi dene', Y ? '10 saniye sonra gelir. Uygulamayı kapatıp bekle.' : 'Bağlı tarayıcılara hemen gider.', '<button class="dg b" data-dene>Dene</button>') : '') +
    sat('Yayın kontrolü', tani.m || 'Paylaştığın video gerçekten çıktı mı diye bakılan sayfalar okunuyor mu?', '<button class="dg b" data-tani>Dene</button>') +
    sat('Video listesi', `Son yenileme ${D.z ? kisa(D.z) + ' ' + D.z.slice(11, 16) : 'yok'}. GitHub her saat yeniler.`, '<button class="dg b" data-yenile>Yenile</button>') +
    sat('Sürüm', Y ? `Uygulama ${Y.surum()}` : 'Tarayıcı', '') + '</div>';
}
function ciz() {
  if (!D.hesaplar.length) return;
  $$('#nav button').forEach(b => b.dataset.sekme === sekme ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const f = document.activeElement?.id === 'q' && document.activeElement.selectionStart, k = $$('.sz,.gunler', $('#ana')).map(x => x.scrollLeft), ay = ciz.s === sekme;
  $('#ana').innerHTML = { plan: ekranPlan, video: ekranVideo, hesap: ekranHesap, ayar: ekranAyar }[sekme]();
  if (ay) $$('.sz,.gunler', $('#ana')).forEach((x, i) => { x.scrollLeft = k[i] || 0; });
  if (Number.isInteger(f)) { const q = $('#q'); q?.focus(); q?.setSelectionRange(f, f); }
  ciz.s = sekme;
  if (paylasEkrani && d.open && !$('textarea', d)) paylasCiz();
}

/* ---------- video ayrıntısı, ekleme, düzenleme ---------- */
function videoAc(id) {
  const v = V(id);
  ac(bas(esc(v.b), `<small>${[v.k, v.no, v.mb && v.mb + ' MB'].filter(Boolean).join(', ')}</small>`) +
    `<div class="ov"><video controls playsinline preload="metadata" src="${esc(v.u)}"></video></div>` +
    `<div class="ku" style="padding:0">${D.hesaplar.filter(h => Object.keys(h.p).length).map(h => { const e = etiket(v, h.id), y = yer(v, h.id); const g = Object.keys(h.p).length > 1 && Object.keys(y.p).length ? Object.keys(h.p).map(p => p in y.p ? `${p} ${kisa(y.p[p])}` : `${p} yok`).join(', ') : ''; return e.d === 'n' ? '' : `<div class="ds">${yz(h.id)}<span><b>${esc(h.ad)}</b><br><span class="et ${e.d}">${e.y}</span>${g ? `<br><small>${g}</small>` : ''}</span><button class="dg b" data-pv="${v.id}" data-ph="${h.id}">Planla</button></div>`; }).join('')}</div>` +
    `<details><summary>Başka bir hesapta paylaş</summary>${D.hesaplar.filter(h => etiket(v, h.id).d === 'n').map(h => `<div class="ds">${yz(h.id)}<b>${esc(h.ad)}</b><button class="dg b" data-pv="${v.id}" data-ph="${h.id}">Planla</button></div>`).join('')}</details>` +
    `<div><span class="lb">Metin</span><div class="met">${esc(v.m[''])}</div></div>`, 1);
}
let sc = null;   // video seçme ekranı: {h, k, d, q, geri}
function sec(h, geri) { sc = { h, k: '', d: 's', q: '', geri }; secCiz(); }
function secCiz() {
  const L = videoListesi(sc.h, sc.k, sc.d, sc.q), f = document.activeElement?.id === 'sq';
  ac(bas('Video seç', `<span class="hs">${yz(sc.h, 'm')}<span>${esc(H(sc.h).ad)}</span></span>`) + `<input class="ara" id="sq" type="search" placeholder="Video ara" aria-label="Video ara" value="${esc(sc.q)}">` + suzgec(sc, false) +
    `<button class="dg c g" data-kendi>Telefonumdaki bir videoyu kullan</button>` + (L.length ? `<div class="vg">${L.slice(0, 90).map(v => vkart(v, sc.h, `data-sec="${v.id}"`)).join('')}</div>` : '<div class="bos"><p>Bu süzgeçte video yok. “Diğer hesapların videoları”na da bakabilirsin.</p></div>'), 1);
  if (f) { const q = $('#sq'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
}
function ekle(g = gun) {
  ac(bas('Hangi hesap?') + `<div class="lst">${D.hesaplar.map(h => { const n = plan().filter(r => r.h === h.id && gs(r.t) === g).length; return `<button class="ds" data-eh="${h.id}">${yz(h.id)}<span><b>${esc(h.ad)}</b><br><small>${Object.keys(h.p).join(', ')}</small></span>${n ? `<span class="et l">Bu gün ${n}</span>` : ''}</button>`; }).join('')}</div>`);
}
function uygunSaat(h, g, dolu = []) {
  const s = saatler(h), n = plan().filter(r => r.h === h && gs(r.t) === g).length;
  let t = an(g, s[Math.min(n, s.length - 1)]);
  if (n >= s.length) t += 90 * DK * (n - s.length + 1);
  if (gs(t) !== g) t = an(g, '23:30');   // çok paylaşımlı günde ek saatler gece yarısını aşmasın
  if (t < Date.now() + 2 * DK) t = Math.ceil((Date.now() + 10 * DK) / (5 * DK)) * 5 * DK;
  while (dolu.some(x => Math.abs(x - t) < 5 * DK) && gs(t + 10 * DK) === g) t += 10 * DK;
  return t;
}
function duzenle(r, yeni) {
  r = structuredClone(r); bosPlatform(r);
  const hp = Object.keys(H(r.h).p); let mp = '';
  const oku = () => { const g = $('#f_g')?.value, s = $('#f_s')?.value, m = $('#f_m'); if (g && s) r.t = an(g, s); if (m) { if (mp && m.value === (r.m[''] ?? '')) delete r.m[mp]; else r.m[mp] = m.value; } const b = $('#f_b'); if (b) r.yb = b.value; const ad = $('#f_ad'); if (ad) r.b = ad.value.trim() || 'Kendi videom'; };
  (function form() {
    const v = V(r.v), y = v && yer(v, r.h), cik = v ? hp.filter(p => p in y.p) : [], dis = v ? baska(v, r.h) : [], bf = v && Object.values(y.bf)[0];
    ac(bas(yeni ? 'Plana ekle' : 'Paylaşımı düzenle') +
      `<div class="hed">${kp(r.v, r.kz)}<div style="flex:1;min-width:0"><b>${esc(r.b)}</b><span class="hs">${yz(r.h, 'm')}<span>${esc(r.ha)}</span></span></div><button class="dg c" data-degis>Değiştir</button></div>` +
      (yeni && cik.length ? `<div class="not"><b>Bu video ${esc(r.ha)} hesabında daha önce çıktı</b>${cik.map(p => `${p} ${kisa(y.p[p])}`).join(', ')}</div>` : bf ? `<div class="not"><b>Bu video Buffer’da da planlı</b>${kisa(bf)} ${bf.slice(11, 16)} için. İki kez çıkmasın.</div>` : yeni && dis.length ? `<div class="not m">${dis.map(x => esc(H(x).ad)).join(', ')} hesabında çıkmıştı. Aynı video ikinci hesapta genelde az izleniyor.</div>` : '') +
      (r.v ? '' : `<div><label class="a" for="f_ad">Video adı</label><input class="ara" id="f_ad" maxlength="80" value="${esc(r.b === 'Kendi videom' ? '' : r.b)}" placeholder="Kendi videom"></div>`) +
      `<div class="iki"><div><label class="a" for="f_g">Gün</label><input type="date" id="f_g" value="${gs(r.t)}"></div><div><label class="a" for="f_s">Saat</label><input type="time" id="f_s" value="${ss(r.t)}"></div></div>` +
      (hp.length > 1 ? `<div><span class="lb">Nerede paylaşılacak</span><div class="sz" style="margin:0;padding:2px 0">${hp.map(p => dugme('fp', p, r.p.includes(p), p)).join('')}</div></div>` : '') +
      (r.v ? `<div><span class="lb">Kapak</span><div class="kar">${[0, 1, 2].map(i => `<button data-fk="${i}" aria-pressed="${r.kz === i}" aria-label="${i + 1}. kapak">${kp(r.v, i)}</button>`).join('')}</div></div>` : '') +
      `<div><label class="a" for="f_m">Metin</label>${r.p.length > 1 ? `<div class="pl" style="margin-bottom:8px">${['', ...r.p].map(p => dugme('fm', p, mp === p, p || 'Ortak')).join('')}</div>` : ''}<textarea id="f_m">${esc(mp ? metin(r, mp) : r.m[''] ?? '')}</textarea></div>` +
      (r.p.includes('YouTube') ? `<div><label class="a" for="f_b">YouTube başlığı</label><input class="ara" id="f_b" maxlength="100" value="${esc(r.yb || r.b)}"></div>` : '') +
      `<button class="dg a g buyuk" data-kaydet>${yeni ? 'Plana ekle' : 'Kaydet'}</button><div class="iki">${yeni ? '<button class="dg b" data-hemen style="grid-column:1/-1">Şimdi paylaş</button>' : '<button class="dg b" data-paylasa>Paylaşım ekranı</button><button class="dg c k" data-sil>Plandan sil</button>'}</div>`, 1);
    $$('[data-fp]', d).forEach(b => b.onclick = () => { oku(); const p = b.dataset.fp; r.p = hp.filter(x => x === p ? !r.p.includes(p) : r.p.includes(x)); if (!r.p.length) { r.p = [p]; tost('En az bir platform seçili olmalı.'); } if (!r.p.includes(mp)) mp = ''; form(); });
    $$('[data-fk]', d).forEach(b => b.onclick = () => { oku(); r.kz = +b.dataset.fk; form(); });
    $$('[data-fm]', d).forEach(b => b.onclick = () => { oku(); mp = b.dataset.fm; form(); });
    $('[data-degis]', d).onclick = () => { oku(); sec(r.h, v2 => { Object.assign(r, v2 ? { v: v2.id, b: v2.b, u: v2.u, m: { ...v2.m }, yb: v2.yb, kz: 0, y: {} } : { v: null, b: 'Kendi videom', u: '', m: { '': '' }, kz: 0, y: {} }); mp = ''; form(); }); };
    const kaydet = () => { oku(); if (!Number.isFinite(r.t)) { tost('Gün ve saat seç.'); return false; } yaz(r); return true; };
    $('[data-kaydet]', d).onclick = () => { if (kaydet()) { gun = gs(r.t); sekme = 'plan'; kapat(); tost(`${esc(r.ha)}: ${kisa(gun)} ${ss(r.t)} için hazır.`); } };
    const hemen = $('[data-hemen]', d); if (hemen) hemen.onclick = () => { oku(); r.t = Date.now(); yaz(r); paylasAc(r.id); };
    const pa = $('[data-paylasa]', d); if (pa) pa.onclick = () => { if (kaydet()) paylasAc(r.id); };
    const si = $('[data-sil]', d); if (si) si.onclick = () => { yaz({ ...P.get(r.id), sil: 1 }); if (Y) Y.sil(r.id); kapat(); tost('Plandan silindi.'); };
  })();
}

/* ---------- günü hazırla ---------- */
let hz = null;
function hazirla() {
  const haric = new Set(), dolu = plan().filter(r => gs(r.t) === gun).map(r => r.t);
  hz = D.hesaplar.filter(h => D.videolar.some(v => v.h[h.id])).map(h => {
    const L = oneri(h.id, haric), v = L[0]; if (v) haric.add(v.id);
    const var_ = plan().filter(r => r.h === h.id && gs(r.t) === gun).length, bf = D.videolar.filter(x => Object.values(yer(x, h.id).bf).some(t => t.slice(0, 10) === gun)).length;
    const t = uygunSaat(h.id, gun, dolu); if (v && !var_ && !bf) dolu.push(t);
    return { h: h.id, v, t, ac: !!v && !var_ && !bf, var_, bf };
  });
  hzCiz();
}
function hzCiz() {
  const n = hz.filter(x => x.ac && x.v).length;
  ac(bas('Günü hazırla', `<small>${tr(gun, { weekday: 'long', day: 'numeric', month: 'long' })}. Beğenmediğini değiştir, istemediğinin işaretini kaldır.</small>`) +
    `<div>${hz.map((x, i) => `<div class="gh ${x.ac ? '' : 'kapali'}"><input type="checkbox" class="sec" data-hz="${i}" ${x.ac ? 'checked' : ''} ${x.v ? '' : 'disabled'} aria-label="${esc(H(x.h).ad)}">${kp(x.v?.id)}<span><span class="hs">${yz(x.h, 'm')}<span>${esc(H(x.h).ad)}</span></span><b>${x.v ? esc(x.v.b) : 'Paylaşılmamış video kalmadı'}</b>${x.var_ ? `<span><span class="et l">Bu gün planında ${x.var_} var</span></span>` : x.bf ? '<span><span class="et b">Buffer’da planlı</span></span>' : x.v && baska(x.v, x.h).length ? '<span><span class="et n">Başka hesapta çıktı</span></span>' : ''}</span>${x.v ? `<div class="alt"><input type="time" data-hs="${i}" value="${ss(x.t)}" aria-label="Saat"><div class="iki"><button class="dg b" data-hd="${i}">Başkası</button><button class="dg c" data-hc="${i}">Seç</button></div></div>` : ''}</div>`).join('')}</div>` +
    `<button class="dg a g buyuk" data-hk ${n ? '' : 'disabled'}>${n ? `${n} paylaşımı plana ekle` : 'Seçili video yok'}</button>`, 1);
  const saat = () => $$('[data-hs]', d).forEach(e => { if (e.value) hz[e.dataset.hs].t = an(gun, e.value); });
  $$('[data-hz]', d).forEach(b => b.onchange = () => { saat(); hz[b.dataset.hz].ac = b.checked; hzCiz(); });
  $$('[data-hd]', d).forEach(b => b.onclick = () => { saat(); const x = hz[b.dataset.hd]; x.g ||= new Set(); x.g.add(x.v.id); const kul_ = new Set([...x.g, ...hz.filter(o => o !== x && o.v).map(o => o.v.id)]); x.v = oneri(x.h, kul_)[0] || (x.g = null, oneri(x.h)[0]); x.ac = true; hzCiz(); });
  $$('[data-hc]', d).forEach(b => b.onclick = () => { saat(); const x = hz[b.dataset.hc]; sec(x.h, v => { if (v) { x.v = v; x.ac = true; } else tost('Kendi videonu “Tek video ekle” ile planla.'); hzCiz(); }); });
  $('[data-hk]', d).onclick = () => {
    saat(); const L = hz.filter(x => x.ac && x.v), gec = L.filter(x => x.t < Date.now() - DK);
    if (gec.length) return tost(`${H(gec[0].h).ad} için saat geçmiş, ileri bir saat seç.`);
    L.forEach(x => yaz(bosPlatform(yeniKayit(x.h, x.v, x.t)))); kapat(); tost(`${L.length} paylaşım hazır. Saati gelince haber vereceğim.`);
  };
}

/* ---------- paylaşım ekranı ---------- */
const dosya = {};   // tarayıcıda: kayıt -> File; paylaş menüsü beklemeye izin vermediği için önceden hazır olmalı
function indirmeDurumu(r) {
  if (!r.v) return dosya[r.id] || { d: 'sec' };
  if (Y) return JSON.parse(Y.indirme(r.id));
  return dosya[r.v] || { d: 'yok' };
}
async function hazirlaDosya(r) {
  if (!r.v) return;
  if (Y) { Y.indir(r.id, r.u, r.v); return; }
  if (dosya[r.v]?.d === 'hazir' || dosya[r.v]?.d === 'iniyor') return;
  const o = dosya[r.v] = { d: 'iniyor', y: 0 };
  try {
    const c = await fetch(r.u); if (!c.ok) throw new Error(c.status);
    const top = +c.headers.get('content-length') || V(r.v)?.mb * 1048576, ok = c.body.getReader(), par = []; let n = 0;
    for (;;) { const { done, value } = await ok.read(); if (done) break; par.push(value); n += value.length; o.y = Math.min(99, Math.round(n / top * 100)); ilerle(); }
    o.f = new File(par, r.v + '.mp4', { type: 'video/mp4' }); o.adres = URL.createObjectURL(o.f); o.d = 'hazir';
  } catch { o.d = 'hata'; }
  if (paylasEkrani?.id === r.id) paylasCiz();
}
function ilerle() {
  const s = paylasEkrani; if (!s) return;
  const i = indirmeDurumu(P.get(s.id)); const e = $('#pr');
  if (e && i.d === 'iniyor') { e.value = i.y; $('#pry').textContent = `Video hazırlanıyor, %${i.y}`; } else if (e || s.d !== i.d) { s.d = i.d; paylasCiz(); }
}
setInterval(() => { if (Y && paylasEkrani) ilerle(); }, 700);
const indirLink = (u, ad) => { const a = document.createElement('a'); a.href = u; a.download = ad; document.body.append(a); a.click(); a.remove(); };

function paylasAc(id) {
  const r = P.get(id); if (!r || r.sil) return tost('Bu paylaşım planda yok.');
  paylasEkrani = { id, p: r.p.find(p => !tamam(r, p)) || r.p[0], n: 0 };
  hazirlaDosya(r); paylasCiz();
  if (r.y[paylasEkrani.p]?.d === 'g') kontrol(r, paylasEkrani.p);
}
function paylasCiz() {
  const s = paylasEkrani, r = P.get(s.id); if (!r || r.sil) return kapat();
  const p = s.p, y = r.y[p], i = indirmeDurumu(r), ayni = cihaz.son[p] === r.h, web = !Y && i.f, olur = web && navigator.canShare?.({ files: [i.f] });
  s.d = i.d;
  const hesapSatiri = `<div class="ds" style="border:0;padding:0">${yz(r.h, 'l')}<span><b>${kul(r.h, p)}</b><br><small>${ayni ? `${p} bu hesapta açık görünüyor.` : `${p} uygulamasında bu hesap açık olmalı.`}</small></span><button class="dg c" data-profil>Profili aç</button></div>`;
  let orta;
  if (y && y.d !== 'g') orta = `<div class="not y"><b>${EK[p]} ${y.d === 'v' ? 'yayında, doğrulandı' : 'paylaşıldı'}</b>${y.d === 'e' ? 'Sen onayladın. Yayında görünce kendiliğinden doğrulanacak.' : ''}</div><div class="iki">${y.u ? `<a class="dg b" href="${esc(y.u)}" target="_blank" rel="noopener">Gönderiyi aç</a>` : ''}<button class="dg c" data-geri>Paylaşılmadı say</button></div>`;
  else if (y) orta = (s.yanlis ? `<div class="not k"><b>Video yanlış hesaba gitmiş olabilir</b>${esc(H(s.yanlis.h).ad)} hesabında az önce yeni bir gönderi çıktı.<br><a class="dg c" href="${esc(s.yanlis.u)}" target="_blank" rel="noopener">Gönderiyi aç</a></div>` : `<div class="not"><span class="hs" style="color:inherit;font-size:16px;font-weight:700">${s.ara ? '<i class="don"></i>' : ''}<span>${s.ara ? `${EK[p]} aranıyor` : 'Henüz yayında görünmüyor'}</span></span>${s.ara ? 'Yayınladıysan birazdan kendiliğinden işaretlenir.' : 'Yeni gönderinin görünmesi birkaç dakika sürebilir.'}</div>`) +
    `<button class="dg y g" data-evet>Evet, yayınladım</button><div class="iki"><button class="dg c" data-hayir>Hayır, yayınlamadım</button><button class="dg c" data-kontrol ${s.ara ? 'disabled' : ''}>Yeniden kontrol et</button></div>`;
  else if (i.d === 'sec') orta = `${hesapSatiri}<label class="dg a g buyuk">Videoyu galeriden seç<input type="file" accept="video/*" id="dsy" hidden></label>`;
  else if (i.d === 'hazir') orta = `${hesapSatiri}<button class="dg a g buyuk" data-gonder>${Y || olur ? (ayni ? `${EK[p]} paylaş` : `Hesap doğru, ${EK[p]} paylaş`) : 'Videoyu indir'}</button>${!Y && !olur ? `<div class="not m">Bu tarayıcı videoyu ${p} uygulamasına aktaramıyor. İndirip elle yükleyebilir ya da telefondaki uygulamadan paylaşabilirsin.</div>` : ''}`;
  else if (i.d === 'hata') orta = '<div class="not k"><b>Video inmedi</b>İnternet bağlantını kontrol et.<br><button class="dg c" data-tekrar>Yeniden dene</button></div>';
  else orta = `${hesapSatiri}<div><p id="pry" style="margin-bottom:8px;font-weight:600">Video hazırlanıyor, %${i.y || 0}</p><progress id="pr" max="100" value="${i.y || 0}"></progress></div>`;
  ac(bas(esc(r.b), `<span class="hs">${yz(r.h, 'm')}<span>${esc(r.ha)}, ${ss(r.t)}</span></span>`) +
    (r.p.length > 1 ? `<div class="pl">${r.p.map(x => `<button data-pp="${x}" aria-pressed="${x === p}" class="${tamam(r, x) ? 'tm' : ''}">${x}</button>`).join('')}</div>` : '') +
    orta +
    `<div><div class="bas" style="margin-bottom:7px"><span class="lb" style="margin:0">Metin</span>${p === 'YouTube' ? '<button class="dg b" data-kbas>Başlığı kopyala</button>' : ''}<button class="dg b" data-kopya>Kopyala</button></div><div class="met">${p === 'YouTube' && r.yb ? `<b>${esc(r.yb)}</b>\n\n` : ''}${esc(metin(r, p)) || 'Metin yok.'}</div></div>` +
    (r.v ? `<div class="hed">${kp(r.v, r.kz)}<span style="flex:1"><b style="font-size:15px">Kapak</b><small>Uygulamanın kapak bölümünden seçersin.</small></span><button class="dg b" data-kapak>Kaydet</button></div>` : '') +
    `<p class="s">Yayınlamadan önce yapay zekâ etiketini aç.</p>` +
    (!bitti(r) ? `<div><span class="lb">Şimdi olmaz mı?</span><div class="sz" style="margin:0;padding:2px 0">${[[15, '15 dk sonra'], [60, '1 saat sonra'], [1440, 'Yarın aynı saatte']].map(([a, b]) => dugme('ert', a, false, b)).join('')}</div></div>` : '') +
    `<button class="dg c g" data-duz>Düzenle</button>`, 1);

  const on = (q, f) => { const e = $(q, d); if (e) e.onclick = f; };
  $$('[data-pp]', d).forEach(b => b.onclick = () => { Object.assign(s, { p: b.dataset.pp, yanlis: null, ara: 0 }); paylasCiz(); if (r.y[s.p]?.d === 'g') kontrol(r, s.p); });
  $$('[data-ert]', d).forEach(b => b.onclick = () => { const dk = +b.dataset.ert, t = dk === 1440 ? Math.max(r.t, Date.now() - GUN) + GUN : Date.now() + dk * DK; yaz({ ...r, t }); kapat(); tost(`${kisa(gs(t))} ${ss(t)} için ertelendi.`); });
  on('[data-profil]', () => Y ? Y.ac(H(r.h).p[p], PAKET[p]) : open(H(r.h).p[p], '_blank', 'noopener'));
  on('[data-kopya]', () => kopyala(tamMetin(r, p)).then(o => tost(o ? 'Metin kopyalandı.' : 'Kopyalanamadı, metni basılı tutup seç.')));
  on('[data-kbas]', () => kopyala(r.yb || r.b).then(o => tost(o ? 'Başlık kopyalandı.' : 'Kopyalanamadı.')));
  on('[data-duz]', () => { paylasEkrani = null; duzenle(r); });
  on('[data-tekrar]', () => { delete dosya[r.v]; hazirlaDosya(r); paylasCiz(); });
  on('[data-geri]', () => { const yy = { ...r.y }; delete yy[p]; yaz({ ...r, y: yy }); });
  on('[data-hayir]', () => { const yy = { ...r.y }; delete yy[p]; s.yanlis = null; s.ara = 0; s.n++; yaz({ ...r, y: yy }); });
  on('[data-evet]', () => { s.n++; isaretle(r.id, p, { d: 'e', t: y.t }); });
  on('[data-kontrol]', () => kontrol(r, p));
  on('[data-kapak]', () => kapakKaydet(r));
  on('[data-gonder]', () => gonder(r, p, i, olur));
  const f = $('#dsy', d); if (f) f.onchange = () => { if (f.files[0]) { dosya[r.id] = { d: 'hazir', f: f.files[0], adres: URL.createObjectURL(f.files[0]) }; if (Y) dosya[r.id].yerel = 1; paylasCiz(); } };
}
const tamMetin = (r, p) => metin(r, p);
async function kopyala(m) { if (Y) { Y.kopyala(m); return true; } try { await navigator.clipboard.writeText(m); return true; } catch { return false; } }
async function gonder(r, p, i, olur) {
  const t = Date.now(), aktar = () => { cihaz.bek = { id: r.id, p }; yaz({ ...P.get(r.id), y: { ...P.get(r.id).y, [p]: { d: 'g', t } } }); kontrol(P.get(r.id), p); };
  if (Y) {
    const s = Y.paylas(r.v ? r.id : '', PAKET[p], metin(r, p), p === 'YouTube' ? r.yb || r.b : r.b);
    if (s === 'yok') return tost(`${p} uygulaması bu telefonda yüklü değil.`);
    if (s !== 'tamam') { tost('Video dosyası bulunamadı, yeniden indiriliyor.'); return hazirlaDosya(r); }
    return aktar();
  }
  await kopyala(metin(r, p));
  if (!olur) { indirLink(i.adres, i.f.name); tost('Video indi, metin kopyalandı.'); return aktar(); }
  try { await navigator.share({ files: [i.f] }); aktar(); }
  catch (e) { if (e.name !== 'AbortError') { indirLink(i.adres, i.f.name); tost('Aktarılamadı. Video telefona indi, metin kopyalandı.'); aktar(); } }
}
async function kapakKaydet(r) {
  const sn = (KP[r.v] || [0, .7, .7, .7])[r.kz + 1], ad = r.v + '-kapak.jpg';
  if (Y) return tost(Y.kare(r.id, String(sn), ad) ? 'Kapak galeriye kaydedildi.' : 'Önce videonun hazırlanmasını bekle.');
  const o = dosya[r.v]; if (o?.d !== 'hazir') return tost('Önce videonun hazırlanmasını bekle.');
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.src = o.adres; v.currentTime = sn;
  await new Promise((a, b) => { v.onseeked = a; v.onerror = b; });
  const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
  c.toBlob(b => { const u = URL.createObjectURL(b); indirLink(u, ad); setTimeout(() => URL.revokeObjectURL(u), 9e3); }, 'image/jpeg', .93); tost('Kapak indirildi.');
}

/* ---------- gerçekten yayınlandı mı ---------- */
// Gönder'e basmak paylaşıldı saymaz. Hesabın herkese açık sayfasında, gönderme anından sonra çıkan yeni gönderi aranır.
function isaretle(id, p, y) {
  const r = P.get(id); if (!r) return;
  const x = { ...r, y: { ...r.y, [p]: y } };
  if (y.d === 'v' || y.d === 'e') { cihaz.son[p] = r.h; if (cihaz.bek?.id === id) delete cihaz.bek; }
  yaz(x);
  if (paylasEkrani?.id === id) {
    const k = x.p.find(q => !tamam(x, q));
    if (k) { paylasEkrani.p = k; paylasEkrani.yanlis = null; paylasCiz(); tost(`${p} tamam. Sıra ${k}.`); } else { if (Y) Y.sil(id); tost(`${r.ha}: ${y.d === 'v' ? 'yayında, doğrulandı' : 'paylaşıldı olarak işaretlendi'}.`); }
  }
}
const kullanilan = () => new Set(plan().flatMap(r => Object.values(r.y).map(y => y.u).filter(Boolean)));
const bekleyenSayfa = new Map();
window.sayfaGeldi = (k, m) => { bekleyenSayfa.get(k)?.(m); bekleyenSayfa.delete(k); };   // Android uygulaması çağırır
const sayfaOku = adres => new Promise(a => { const k = 's' + Math.random().toString(36).slice(2); bekleyenSayfa.set(k, a); setTimeout(() => window.sayfaGeldi(k, ''), 25e3); Y.sayfa(k, adres); });
async function sonlar(h, p) {
  const u = H(h).p[p].replace(/\/(shorts\/?)?$/, ''), yt = H(h).yt || '';
  if (Y) {
    const L = OKU[p](await sayfaOku(ADRES[p](u, yt)), u); if (L.length) return L;
  }
  if (anahtar) try { const y = await api(`/son?s=${p}&u=${encodeURIComponent(u)}&yt=${yt}`); if (y.L.length) return y.L; } catch { }
  await veriYukle();
  return (D.son[h]?.[p] || []).map(([t, a, m]) => [new Date(t).getTime() / 1000 + 59, a, m]);
}
async function tani() {
  tani.m = 'Bakılıyor…'; ciz();
  const L = [];
  for (const [p, h] of [['Instagram', 'merak'], ['TikTok', 'esnaf'], ['YouTube', 'rnd']]) {
    const u = H(h).p[p].replace(/\/(shorts\/?)?$/, ''), y = {};
    if (Y) y.telefon = OKU[p](await sayfaOku(ADRES[p](u, H(h).yt)), u).length;
    if (anahtar) y.sunucu = await api(`/son?s=${p}&u=${encodeURIComponent(u)}&yt=${H(h).yt || ''}`).then(x => x.L.length, () => 0);
    y.saatlik = (D.son[h]?.[p] || []).length;
    L.push(`${p}: ${Object.entries(y).map(([a, n]) => `${a} ${n ? '✓' : 'yok'}`).join(', ')}`);
    tani.m = L.join('. ') + '.'; ciz();
  }
}
async function kontrol(r, p) {
  const s = paylasEkrani, no = s && ++s.n, benim = () => paylasEkrani === s && s.n === no && s.p === p;
  const t0 = P.get(r.id).y[p]?.t; if (!t0) return;
  if (s) { s.ara = 1; s.yanlis = null; paylasCiz(); }
  for (let i = 0; i < (s ? 7 : 1); i++) {
    if (i) await new Promise(a => setTimeout(a, 15e3));
    if (s && !benim() || !P.get(r.id)?.y[p] || P.get(r.id).y[p].d === 'v') return;
    if (document.hidden) { i--; continue; }
    const kl = kullanilan(), yeni = L => L.filter(x => x[0] * 1000 >= t0 - DK && !kl.has(x[1])).sort((a, b) => a[0] - b[0])[0];
    const x = yeni(await sonlar(r.h, p).catch(() => []));
    if (x) return isaretle(r.id, p, { d: 'v', t: x[0] * 1000, u: x[1] });
    if (s && i === 2) for (const h of D.hesaplar) if (h.id !== r.h && h.p[p] && benim()) {   // yanlış hesaba gitmiş olabilir
      const q = yeni(await sonlar(h.id, p).catch(() => []));
      if (q && !plan().some(o => o.h === h.id && o.y[p] && Math.abs(o.y[p].t - q[0] * 1000) < 20 * DK)) { if (benim()) { s.yanlis = { h: h.id, u: q[1] }; s.ara = 0; paylasCiz(); } return; }
    }
  }
  if (s && benim()) { s.ara = 0; paylasCiz(); }
}
// Açık kalan kontroller: saatlik listeden sessizce doğrulanır
function topluKontrol() {
  const kl = kullanilan();
  for (const r of plan()) for (const p of r.p) {
    const y = r.y[p]; if (!y || y.d === 'v' || Date.now() - y.t > 3 * GUN) continue;
    const x = (D.son[r.h]?.[p] || []).map(z => [new Date(z[0]).getTime(), z[1]]).filter(z => z[0] >= y.t - DK - 59e3 && z[0] < y.t + 6 * 36e5 && !kl.has(z[1])).sort((a, b) => a[0] - b[0])[0];
    if (x) { kl.add(x[1]); isaretle(r.id, p, { d: 'v', t: x[0], u: x[1] }); }
  }
}

/* ---------- bildirim ve alarmlar ---------- */
function alarmKur() {
  if (!Y) return;
  Y.alarmlar(JSON.stringify(plan().filter(r => !bitti(r) && r.t > Date.now() - 36e5).map(r => ({ id: r.id, t: r.t, b: r.b, ha: r.ha, u: r.u, v: r.v || '', y: bek.has(r.id) }))));
}
async function webBildirim() {
  if (await Notification.requestPermission() !== 'granted') return tost('İzin verilmedi. Tarayıcı ayarlarından açabilirsin.');
  await abone(); ciz(); tost('Bildirim açık.');
}
async function abone() {
  if (Y || !anahtar || !('serviceWorker' in navigator) || !('PushManager' in window) || Notification.permission !== 'granted') return;
  try {
    await (await caches.open('ayar')).put('/ayar', new Response(JSON.stringify({ API, anahtar })));
    const s = await navigator.serviceWorker.ready, k = (await api('/anahtar')).k, b = Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    let a = await s.pushManager.getSubscription();
    if (a && String(new Uint8Array(a.options.applicationServerKey)) !== String(b)) { await a.unsubscribe(); a = null; }
    a ||= await s.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b });
    if (cihaz.abone !== a.endpoint) { await api('/abone', { u: a.endpoint }); cihaz.abone = a.endpoint; sakla(); }
  } catch (e) { console.warn('bildirim', e); }
}
window.yerelAc = id => { if (!hazir) { yerelBek = id; return; } sekme = 'plan'; const r = P.get(id); if (r) { gun = gs(r.t); ciz(); paylasAc(id); } else esitle().then(() => P.get(id) ? paylasAc(id) : tost('Bu paylaşım planda yok.')); };
let yerelBek = null, hazir = false;

/* ---------- olaylar ---------- */
function hesapSaat(h) {
  const L = [...saatler(h)];
  (function c() {
    ac(bas('Paylaşım saatleri', `<span class="hs">${yz(h, 'm')}<span>${esc(H(h).ad)}</span></span>`) + '<p class="s">“Günü hazırla” bu saatleri önerir. İki ya da üç saat eklersen aynı güne daha çok paylaşım koyar.</p>' +
      L.map((s, i) => `<div class="iki"><input type="time" value="${s}" data-i="${i}" aria-label="${i + 1}. saat"><button class="dg c k" data-x="${i}" ${L.length < 2 ? 'disabled' : ''}>Kaldır</button></div>`).join('') +
      `${L.length < 5 ? '<button class="dg b g" data-y>Saat ekle</button>' : ''}<button class="dg a g" data-k>Kaydet</button>`);
    const oku = () => $$('[data-i]', d).forEach(e => { if (e.value) L[e.dataset.i] = e.value; });
    $$('[data-x]', d).forEach(b => b.onclick = () => { oku(); L.splice(b.dataset.x, 1); c(); });
    const y = $('[data-y]', d); if (y) y.onclick = () => { oku(); L.push('12:30'); c(); };
    $('[data-k]', d).onclick = () => { oku(); yaz({ ...ayar(), saat: { ...ayar().saat, [h]: L.sort() } }); kapat(); tost('Saatler kaydedildi.'); };
  })();
}
document.addEventListener('click', e => {
  const b = e.target.closest('button,a,summary'); if (!b) return; const s = b.dataset;
  if ('kapat' in s) return kapat();
  if (s.sekme) { sekme = s.sekme; sinir = 60; ciz(); scrollTo(0, 0); }
  else if (s.gun) { gun = s.gun; ciz(); }
  else if (s.ac) { const r = P.get(s.ac); r.t > Date.now() + 30 * DK && !Object.keys(r.y).length && !b.closest('.sira') ? duzenle(r) : paylasAc(s.ac); }
  else if ('hazirla' in s) hazirla();
  else if ('ekle' in s) ekle();
  else if (s.eh) { const h = s.eh; const git = v => duzenle(bosPlatform(yeniKayit(h, v, uygunSaat(h, gun < bugun() ? bugun() : gun))), 1); D.videolar.some(v => v.h[h]) ? sec(h, git) : git(null); }
  else if (s.sec) sc.geri(V(s.sec));
  else if ('kendi' in s) sc.geri(null);
  else if (s.video) videoAc(s.video);
  else if (s.pv) { const g = gun < bugun() ? bugun() : gun; $('video', d)?.pause(); duzenle(bosPlatform(yeniKayit(s.ph, V(s.pv), uygunSaat(s.ph, g))), 1); }
  else if ('sh' in s || 'sd' in s || 'sk' in s) { const f = d.open ? sc : sz; if ('sh' in s) { f.h = s.sh; f.k = ''; if (f.d === 'n') f.d = 's'; } if ('sd' in s) { f.d = s.sd; if (s.sd === 'n') f.k = ''; } if ('sk' in s) f.k = s.sk; sinir = 60; d.open ? secCiz() : ciz(); }
  else if ('daha' in s) { sinir += 120; ciz(); }
  else if (s.hsaat) hesapSaat(s.hsaat);
  else if (s.hvid) { sekme = 'video'; sz = { h: s.hvid, k: '', d: 's', q: '' }; ciz(); scrollTo(0, 0); }
  else if (s.izin) s.izin === 'web' ? webBildirim() : Y.izinIste(s.izin);
  else if ('link' in s) kopyala(`${location.origin}${location.pathname}#k=${anahtar}`).then(o => tost(o ? 'Link kopyalandı. Diğer cihazda aç, kimseyle paylaşma.' : 'Kopyalanamadı.'));
  else if ('dene' in s) Y ? (Y.dene(), tost('10 saniye sonra gelecek.')) : api('/dene', {}).then(y => tost(y.gonderilen ? 'Gönderildi.' : 'Bağlı tarayıcı yok, önce bildirimi aç.'), () => tost('Sunucuya ulaşılamadı.'));
  else if ('tani' in s) tani();
  else if ('yenile' in s) veriYukle(1).then(o => tost(o ? 'Liste güncel.' : 'Liste alınamadı.'));
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') { sz.q = e.target.value; clearTimeout(ekranVideo.z); ekranVideo.z = setTimeout(ciz, 150); }
  if (e.target.id === 'sq') { sc.q = e.target.value; clearTimeout(ekranVideo.z); ekranVideo.z = setTimeout(secCiz, 150); }
});

async function veriYukle(zorla) {
  if (!zorla && Date.now() - (veriYukle.t || 0) < 5 * DK) return true;
  try {
    const [v, k] = await Promise.all([fetch('veri.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : Promise.reject(r.status)), fetch('kapak/liste.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}, () => ({}))]);
    D = v; KP = k; VM = new Map(D.videolar.map(x => [x.id, x])); HM = new Map(D.hesaplar.map(x => [x.id, x])); veriYukle.t = Date.now();
    topluKontrol(); ciz(); return true;
  } catch (e) { if (!D.hesaplar.length) $('#ana').innerHTML = '<div class="bos"><p>Video listesi alınamadı. İnternet bağlantını kontrol et.</p><button class="dg a" onclick="location.reload()">Yeniden dene</button></div>'; return false; }
}
function donus() {
  if (document.hidden) return;
  esitle(); veriYukle(); ciz();
  const b = cihaz.bek, r = b && P.get(b.id);   // gönderdikten sonra panele dönüldü: hemen kontrol et
  if (r?.y[b.p]?.d === 'g' && Date.now() - r.y[b.p].t < 2 * 36e5) { if (paylasEkrani?.id !== b.id) paylasAc(b.id); else { paylasEkrani.p = b.p; kontrol(r, b.p); } }
}
window.yerelDondu = donus;
document.addEventListener('visibilitychange', donus);
addEventListener('online', esitle);
setInterval(() => { if (!document.hidden) { esitle(); if (sekme === 'plan' && !d.open) ciz(); } }, 30e3);
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => { });
  navigator.serviceWorker.addEventListener('message', e => window.yerelAc(e.data));
}
$('#ana').innerHTML = '<div class="bos"><i class="don"></i><p>Videolar yükleniyor</p></div>';
if (Y && anahtar) Y.bagla(anahtar, API);
await veriYukle(1);
await esitle(); alarmKur(); abone(); hazir = true;
const ilk = (location.search.match(/[?&]p=([\w-]+)/) || [])[1] || yerelBek || (Y && Y.acilan());
if (ilk) { history.replaceState(null, '', location.pathname); window.yerelAc(ilk); } else donus();
