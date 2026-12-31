import { ADRES, OKU, ayni, bildirim, eskiListe, OLC } from './oku.mjs';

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
// Klavyeden yazılan saat: 2130, 930, 21.30, 9 -> 21:30, 09:30, 21:30, 09:00. Anlaşılmazsa ''.
const saatCoz = v => { const m = /^\s*(\d{1,2})(?:\D+(\d{1,2})|(\d\d))?\s*$/.exec(/^\d{3}$/.test(v) ? '0' + v : v ?? ''); return m && m[1] < 24 && (m[2] ?? m[3] ?? 0) < 60 ? `${iki(+m[1])}:${iki(+(m[2] ?? m[3] ?? 0))}` : ''; };
const saatKutu = (deger, ek) => `<input class="st" type="text" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="21:30" value="${deger}" ${ek}>`;
const an = (g, s) => new Date(`${g}T${s}`).getTime();
const ileri = (g, n) => { const d = new Date(g + 'T12:00'); d.setDate(d.getDate() + n); return gs(d); };
const tr = (g, o) => new Date(g + 'T12:00').toLocaleDateString('tr-TR', o);
const kisa = g => g ? tr(g.slice(0, 10), { day: 'numeric', month: 'short' }) : '';
const bugun = () => gs(Date.now());
const pg = t => gs(new Date(t).getTime() - 5 * 36e5);   // paylaşım günü: 05:00'ten önce çıkan video önceki günün işidir (merkez.py gunu ile aynı)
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
const gune = g => { gun = g; sekme = g === bugun() ? 'plan' : 'takvim'; };
const plan = () => [...P.values()].filter(r => r.id !== 'ayar' && !r.sil && HM.has(r.h));
const tamam = (r, p) => r.y?.[p] && r.y[p].d !== 'g';
const bitti = r => r.p.every(p => tamam(r, p));
const metin = (r, p) => r.m[p] ?? r.m[''] ?? '';
const vm = (v, h) => ({ ...v.m, ...v.mh?.[h] });   // videonun bu hesaptaki hazır metinleri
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
    for (const p of r.p) if (tamam(r, p)) { c.p[p] = r.y[p].t ? pg(r.y[p].t) : gs(r.t); delete c.bf[p]; }
    if (!bitti(r)) c.r = r;
  }
  for (const p in c.bf) { const x = OTO.get(`${v.id}|${h}|${p}`); if (x) { c.p[p] = pg(x); delete c.bf[p]; } }
  return c;
}
// Kendiliğinden çıkacak videonun saati geçince hesabın sayfasına bakılır: liste GitHub'da saatte bir yenilendiği için beklenmez
const OTO = new Map(), BAK = new Map(), CIK = new Map();   // CIK: hesap|platform -> sayfasında görülen son gönderinin paylaşım günü
// Elle paylaşım listesi olan hesapta (Nur Yolu) bugün hâlâ elle paylaşılacak platformlar
const elleKalan = h => [...new Set(D.videolar.flatMap(v => Object.keys(v.h[h]?.el || {})))].filter(p => CIK.get(`${h}|${p}`) !== bugun() && !(D.son[h]?.[p] || []).some(x => pg(x[0]) === bugun()) && !D.videolar.some(v => v.h[h] && yer(v, h).p[p] === bugun()));
//   // çıktığı görülen: video|hesap|platform -> an; bakılan sayfa: hesap|platform -> {t, ok}
const ayniVideo = (v, h, p, m) => ayni(vm(v, h)[p] ?? vm(v, h)[''], m) || p === 'YouTube' && ayni(v.yb || v.b, m);
async function otoBak() {
  if (otoBak.c || document.hidden || sekme !== 'plan') return;
  otoBak.c = 1;
  try {
    const G = new Map();
    for (const v of D.videolar) for (const h in v.h) if (HM.has(h)) for (const [p, t] of Object.entries(yer(v, h).bf)) {
      const k = `${h}|${p}`, a = new Date(t).getTime();
      if (t.slice(0, 10) === bugun() && a < Date.now() - DK && Date.now() - (BAK.get(k)?.t || 0) > 2 * DK) G.set(k, [...(G.get(k) || []), [v, a]]);
    }
    // Bugünkü elle paylaşımlar: uygulama dışında ya da saatinden önce paylaşılmış olabilir
    const R = plan().filter(r => gs(r.t) === bugun() && !bitti(r));
    for (const r of R) for (const p of r.p) { const k = `${r.h}|${p}`; if (!tamam(r, p) && H(r.h).p[p] && Date.now() - (BAK.get(k)?.t || 0) > 2 * DK && !G.has(k)) G.set(k, []); }
    for (const { id: h } of D.hesaplar) for (const p of elleKalan(h)) { const k = `${h}|${p}`; if (!G.has(k) && Date.now() - (BAK.get(k)?.t || 0) > 2 * DK) G.set(k, []); }
    for (const [k, L] of G) {
      const [h, p] = k.split('|'), S = await sonlar(h, p).catch(() => []); BAK.set(k, { t: Date.now(), ok: S.length > 0 && !S.eski });
      if (S.length) CIK.set(k, pg(Math.max(...S.map(x => x[0])) * 1000));
      for (const [v, a] of L) { const x = S.find(x => x[0] * 1000 > a - 5 * DK && (ayniVideo(v, h, p, x[2]) || x[0] * 1000 < a + 15 * DK)); if (x) OTO.set(`${v.id}|${k}`, x[0] * 1000); }
      const kl = kullanilan();
      for (const { id } of R) {
        const r = P.get(id); if (r.sil || r.h !== h || !r.p.includes(p) || tamam(r, p)) continue;
        const x = S.find(x => !kl.has(x[1]) && x[0] * 1000 > r.t - 3 * GUN && (ayni(metin(r, p), x[2]) || p === 'YouTube' && ayni(r.yb || r.b, x[2])));
        if (x) { kl.add(x[1]); isaretle(id, p, { d: 'v', t: x[0] * 1000, u: x[1] }); }
      }
      ciz();
    }
  } finally { otoBak.c = 0; }
}
// Bugün çıkan videonun saati; bilinmiyorsa boş
function ciktiSaat(v, h) {
  const L = Object.keys(yer(v, h).p).flatMap(p => OTO.get(`${v.id}|${h}|${p}`) || (D.son[h]?.[p] || []).filter(x => pg(x[0]) === bugun() && ayniVideo(v, h, p, x[2])).map(x => new Date(x[0]).getTime()));
  return L.length ? ` ${ss(Math.min(...L))}` : '';
}
function etiket(v, h) {
  const y = yer(v, h), pl = Object.keys(H(h).p), n = pl.filter(p => p in y.p).length;
  if (y.r) return { d: 'l', y: `Elle, ${kisa(gs(y.r.t))}` };
  if (n && n === pl.length) return { d: 'p', y: ['Paylaşıldı', kisa(Object.values(y.p).sort()[0])].filter(Boolean).join(', ') };
  const b = Object.values(y.bf).sort()[0], ht = Object.values(v.h[h]?.ht || {})[0];
  if (n) return { d: 'p', y: `${n}/${pl.length} paylaşıldı`, yari: 1 };
  if (b) return { d: 'b', y: `Otomatik, ${kisa(b)}` };
  if (ht) return { d: 's', y: `Çıkmadı, ${kisa(ht[0])}` };
  const el = v.h[h]?.el && Object.entries(v.h[h].el)[0];
  if (el) return { d: 's', y: `${el[0]}, ${kisa(el[1])}` };
  if (y.uye && v.once > bugun()) return { d: 's', y: `${kisa(v.once)} sonrası` };
  return y.uye ? { d: 's', y: 'Paylaşılmadı' } : { d: 'n', y: 'Kategori dışı' };
}
const dosyali = v => !!v.u;   // depoda dosyası olan; olmayanlar (telefondan paylaşılmış, uzun bölüm) yalnız gösterilir
const adresNo = u => String(u).replace(/\/$/, '').split(/[/=]/).pop();
const baska = (v, h) => D.hesaplar.filter(x => x.id !== h && Object.keys(yer(v, x.id).p).length).map(x => x.id);
// Sıradaki en uygun videolar: bu hesabın, hiç çıkmamış; önce başka hesaplarda da çıkmamış olanlar (aynı video ikinci hesapta genelde az izleniyor)
function oneri(h, haric = new Set(), g = bugun()) {
  const L = [];
  D.videolar.forEach((v, i) => {
    if (!v.h[h] || !dosyali(v) || haric.has(v.id) || v.once > g) return;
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
  p: p || Object.keys(H(h).p).filter(x => !v || !(x in yer(v, h).p)), y: {}, m: v ? vm(v, h) : { '': '' }, ...(v?.yb && { yb: v.yb }), z: 0,
});
// Elle paylaşım listeleri (Nur Yolu) plana kendiliğinden girer: bugün ve sonraki iki gün. Kimlik sabit olduğu için her cihaz aynı kaydı üretir, silinen geri gelmez.
function listeler() {
  if (esit !== 'tamam') return;
  const b = bugun(), son = ileri(b, 2);
  // Hesap otomatiğe geçince (Animasyon Tarih TikTok) listeden gelmiş ileri kayıtlar düşer: aynı video iki kez çıkmasın
  for (const r of plan()) if (r.id.startsWith('el-') && gs(r.t) >= b && !Object.keys(r.y).length && r.p.some(p => !V(r.v)?.h[r.h]?.el?.[p])) yaz({ ...r, sil: 1 });
  for (const v of D.videolar) for (const h in v.h) for (const [p, g] of Object.entries(v.h[h].el || {})) {
    const id = `el-${v.id}-${h}-${p}`, e = P.get(id), t = new Date(g).getTime();
    if (e) { if (!e.sil && !e.y[p] && e.t === e.el && e.el !== t) yaz({ ...e, t, el: t }); continue; }
    const y = yer(v, h);
    if (g.slice(0, 10) >= b && g.slice(0, 10) <= son && !(p in y.p) && !y.r?.p.includes(p)) yaz({ ...yeniKayit(h, v, t, [p]), id, el: t });
  }
}
// Eski kalıp metinle (👇) kaydedilmiş, henüz paylaşılmamış planlar hazır metne geçer
function metinYenile() {
  for (const r of plan()) if (V(r.v)?.m && !Object.keys(r.y).length && /👇|Bunu daha önce biliyor muydun\?/.test(r.m['']) && vm(V(r.v), r.h)[''] !== r.m['']) yaz({ ...r, m: vm(V(r.v), r.h), yb: V(r.v).yb });
}
// 27 Aralık gecesi yapılan denemeleri bir kez temizler. Yayında görülen platform kalır: silinirse aynı video yeniden önerilir. Kaydın kimliği açıldığı anı taşır.
const denemesiz = (L, a, b) => L.flatMap(r => {
  const icinde = t => t >= a && t < b, dogru = p => r.y?.[p]?.d === 'v';
  if (/^p[a-z0-9]{12}$/.test(r.id) && icinde(parseInt(r.id.slice(1, 9), 36))) { const p = r.p.filter(dogru); return p.length === r.p.length ? [] : [p.length ? { ...r, p } : { ...r, sil: 1 }]; }
  const y = Object.fromEntries(Object.entries(r.y || {}).filter(([, x]) => !(x.d === 'g' && icinde(x.t))));
  return Object.keys(y).length < Object.keys(r.y || {}).length ? [{ ...r, y }] : [];
});
function denemeTemizle() {
  if (localStorage.deneme27) return;
  const L = denemesiz(plan(), Date.parse('2026-12-26T23:30:00+03:00'), Date.parse('2026-12-27T04:00:00+03:00'));
  localStorage.deneme27 = JSON.stringify(L.map(r => P.get(r.id)));   // geri almak gerekirse eski halleri
  L.forEach(yaz);
}
const bosPlatform = r => { if (!r.p.length) r.p = Object.keys(H(r.h).p); return r; };

/* ---------- parçalar ---------- */
const kp = (id, i = 0, sinif = '', ek = '') => id?.startsWith('y-') ? `<span class="kp tek ${sinif}" style="${V(id)?.kp ? `background-image:url('${esc(/^http/.test(V(id).kp) ? V(id).kp : '../' + V(id).kp)}')` : ''}">${ek}</span>` : `<span class="kp ${sinif}" style="${id ? `background-image:url(kapak/${encodeURIComponent(id)}.jpg);background-position:${i * 50}% 0` : ''}">${ek}</span>`;
const yz = (h, s = '') => `<img class="yz ${s}" src="${esc(H(h).foto ? '../' + H(h).foto : 'ikon-192.png')}" alt="" loading="lazy">`;
const hm = (ad, m) => m ? `<button class="hm" data-kop="${esc(m)}" data-ad="${ad}"><span><b>${ad}</b><small>${esc(m)}</small></span><i>Kopyala</i></button>` : '';
const kul = (h, p) => '@' + decodeURIComponent(H(h).p[p].replace(/\/(shorts\/?)?$/, '').split('/').pop().replace('@', ''));
function tost(m) {
  const t = $('#tost'); t.textContent = m;
  try { t.hidePopover(); } catch { } try { t.showPopover(); } catch { }
  clearTimeout(tost.z); tost.z = setTimeout(() => { try { t.hidePopover(); } catch { } }, 3600);
}
const d = $('#d');
function ac(html, tam) {
  gecisAc.acik = 0;   // başka pencere açıldı: uygulamaya dönünce izin yardımı onun yerine geçmesin
  const y = d.open ? d.scrollTop : 0; d.className = tam ? 'tam' : ''; d.innerHTML = `<div class="dic">${html}</div>`;
  if (!d.open) { d.showModal(); history.pushState({ d: 1 }, ''); d.scrollTop = 0; } else d.scrollTop = y;
}
const bas = (t, alt = '') => `<div class="dbas"><div><h2>${t}</h2>${alt}</div><button class="kapat" data-kapat aria-label="Kapat"></button></div>`;
const kapat = () => { if (d.open) d.close(); };
d.addEventListener('close', () => { paylasEkrani = null; hsp = null; gecisAc.acik = 0; d.innerHTML = ''; if (history.state?.d) history.back(); ciz(); });
addEventListener('popstate', () => { if (d.open) d.close(); });
d.addEventListener('click', e => { if (e.target === d) kapat(); });

/* ---------- otomatik hesap geçişi (Android uygulaması 7+) ---------- */
// Tek izin: uygulama hesabı listeden kendisi seçer. İzin yoksa sürüm 2'den beri toplanan bildirim geçişleri (varsa) sessizce kullanılır.
const gecisVar = Y && Y.surum() >= 7;
function gecis() {
  if (!Y || Y.surum() < 2) return { izin: false, hazir: [] };
  const i = JSON.parse(Y.izinler());
  return { dokun: i.dokun, izin: i.dokun || i.gecis && i.ustte, ...JSON.parse(Y.gecisler()) };
}
const gecHazir = (h, p, g = gecis()) => g.dokun || g.izin && g.hazir.includes(`${p}|${h}`);
function gecisAc() {
  const g = gecis(), kayit = Y.dokunKayit();
  ac(bas('Hesabı kendisi seçsin') + (g.dokun ? '<div class="not y"><b>Açık</b>Paylaş’a basınca uygulama açılır, doğru hesap kendiliğinden seçilir, video aktarılır, metinler doldurulur.</div>' :
    `<div class="ku"><p style="font-size:16px"><b>1.</b> Aşağıdaki düğmeye bas.<br><b>2.</b> “Paylaşım Merkezi hesap seçimi”ni bul. Bazı telefonlarda “İndirilen uygulamalar” ya da “Yüklü hizmetler” içindedir.<br><b>3.</b> Aç ve izin ver.</p><button class="dg a g" data-izin="dokun">İzin ekranını aç</button></div>` +
    '<div class="not"><b>Düğme gri mi?</b>Uygulama bilgisini aç, sağ üstteki üç noktadan “Kısıtlanmış ayarlara izin ver”i seç, sonra buraya dön.<br><button class="dg c" data-izin="bilgi">Uygulama bilgisini aç</button></div>') +
    '<p class="alts">Yalnız Instagram, TikTok ve YouTube’da, yalnız sen Paylaş’a basınca çalışır. Bazı banka uygulamaları bu izin açıkken uyarı verebilir ya da açılmayabilir; öyle olursa aynı yerden kapat.</p>' +
    (kayit ? '<button class="dg c g" data-kopya-kayit>Sorun kaydını kopyala</button>' : ''), 1);
  gecisAc.acik = 1;
  const k = $('[data-kopya-kayit]', d); if (k) k.onclick = () => { Y.kopyala(kayit); tost('Kopyalandı.'); };
}

/* ---------- ana ekranlar ---------- */
let sekme = 'plan', gun = bugun(), sz = { h: '', k: '', d: 's', q: '' }, paylasEkrani = null;
const kalan = t => { const f = t - Date.now(), dk = Math.round(Math.abs(f) / DK), m = dk < 60 ? `${dk} dk` : dk < 1440 ? `${Math.floor(dk / 60)} sa ${dk % 60} dk` : `${Math.round(dk / 1440)} gün`; return f > 0 ? m + ' sonra' : dk < 1 ? 'Şimdi' : m + ' geçti'; };
function rozet(r) {
  if (bitti(r)) return '<span class="et p">Paylaşıldı</span>' + (r.p.some(p => r.y[p].d === 'e' && Date.now() - r.y[p].t > 6 * 36e5) ? ' <span class="et n">Yayında görülmedi</span>' : '');
  const n = r.p.filter(p => tamam(r, p)).length, g = r.p.some(p => r.y[p]?.d === 'g');
  return (g ? '<span class="et s">Kontrol ediliyor</span>' : r.yk !== undefined ? '<span class="et k">Çıkmadı</span>' : r.t <= Date.now() ? '<span class="et k">Zamanı geldi</span>' : '<span class="et l">Elle paylaşılacak</span>') + (n ? ` <span class="et p">${n}/${r.p.length}</span>` : '');
}
const kopuk = () => !D.kopuk?.length ? '' : `<div class="not k"><b>${D.kopuk.map(([x, p]) => `${esc(H(x).ad)} ${p}`).join(', ')} Buffer’a bağlı değil</b>Planlı videolar kendiliğinden çıkmıyor. Buffer’da bu hesabı yeniden bağla.<br><a class="dg c" href="https://publish.buffer.com/channels" target="_blank" rel="noopener">Buffer’ı aç</a></div>`;
function uyarilar() {
  let h = '';
  if (!anahtar) h += '<div class="not"><b>Bu cihaz bağlı değil</b>Plan yalnız burada kalır, diğer cihazlara gitmez. Sana verilen bağlantı linkini bu cihazda aç.</div>';
  else if (esit === 'anahtar') h += '<div class="not k"><b>Bağlantı anahtarı geçersiz</b>Bağlantı linkini yeniden aç.</div>';
  if (Y) {
    const i = JSON.parse(Y.izinler());
    if (D.apk > Y.surum()) h += '<div class="not m"><b>Yeni sürüm hazır</b>YouTube hesabını seçer, Instagram metnini yazar, yapay zekâ etiketini açar, Paylaş’ta seni bekler.<br><a class="dg a" href="paylasim-merkezi.apk?v=' + D.apk + '">Güncelle</a></div>';
    else if (!i.bildirim) h += '<div class="not k"><b>Bildirim izni kapalı</b>Saati gelince haber veremem.<br><button class="dg a" data-izin="bildirim">İzin ver</button></div>';
    else if (!i.alarm) h += '<div class="not k"><b>Tam saatinde alarm izni kapalı</b><button class="dg a" data-izin="alarm">İzin ver</button></div>';
    else if (gecisVar && !i.dokun && !cihaz.elle) h += '<div class="not m"><b>Hesabı kendisi seçsin</b>Tek izin ver, hesap değiştirmekle uğraşma.<br><button class="dg a" data-gecis>Aç</button></div>';
    else if (!i.pil) h += '<div class="not"><b>Pil tasarrufu bildirimi geciktirebilir</b><button class="dg a" data-izin="pil">Uygulamayı muaf tut</button></div>';
  } else if (/Android/.test(navigator.userAgent)) h += `<div class="not m"><b>Android uygulamasını kur</b>Tek dokunuşla Instagram’a gönderir, internet olmasa da saatinde haber verir.<br><a class="dg a" href="paylasim-merkezi.apk" download>Uygulamayı indir</a>${anahtar ? ` <a class="dg c" href="${bagLink()}">Uygulamaya bağlan</a>` : ''}</div>`;
  else if (anahtar && 'PushManager' in window && Notification.permission !== 'granted') h += '<div class="not m"><b>Bildirimler kapalı</b>Bu cihazda da saatinde haber alabilirsin.<br><button class="dg a" data-izin="web">Bildirimi aç</button></div>';
  return h;
}
const bagLink = () => `intent://bagla?k=${anahtar}#Intent;scheme=paylasimmerkezi;package=tr.sneyver.paylasim;end`;

function ekranPlan() {
  const b = bugun(), G = Array.from({ length: 14 }, (_, i) => ileri(b, i - 2)); if (!G.includes(gun)) G.push(gun);
  const T = plan(), L = T.filter(r => gs(r.t) === gun).sort((a, c) => a.t - c.t);
  const bf = [];   // [hesap, video, [[platform, saat]]]: Buffer'dan ya da YouTube Studio'dan kendiliğinden çıkacaklar
  for (const v of D.videolar) for (const h of D.hesaplar) if (v.h[h.id]?.bf) {
    const x = Object.entries(yer(v, h.id).bf).filter(([, s]) => s.slice(0, 10) === gun).sort((a, c) => a[1].localeCompare(c[1]));
    if (x.length) bf.push([h.id, v, x]);
  }
  const cik = [], kay = new Set(L.map(r => r.h + r.v));   // o gün çıkmış olanlar (planda kaydı olmayanlar)
  for (const v of D.videolar) for (const h of D.hesaplar) if (v.h[h.id]?.p && !kay.has(h.id + v.id)) { const x = Object.entries(v.h[h.id].p).filter(([, g]) => g === gun).map(([p]) => p); if (x.length) cik.push([h.id, v, x]); }
  bf.sort((a, c) => a[2][0][1].localeCompare(c[2][0][1]));
  const planli = new Set([...L.map(r => r.h), ...bf.map(x => x[0]), ...cik.map(x => x[0])]), bos = gun < b ? [] : D.hesaplar.filter(h => !planli.has(h.id)), dolacak = bos.filter(h => D.videolar.some(v => v.h[h.id] && dosyali(v))).length;
  const resim = (h, v, kz) => v ? `<i>${kp(v, kz)}${yz(h)}</i>` : `<i class="bs">${yz(h)}</i>`;
  return `<div class="bas"><h1>Takvim<br><small style="font:500 15px/1.3 Onest,sans-serif">${tr(gun, { day: 'numeric', month: 'long', weekday: 'long' })}</small></h1>${esit === 'tamam' ? '' : `<span class="et n">${!anahtar ? 'Yalnız bu cihaz' : esit === 'bekle' ? 'Bağlanıyor' : 'Çevrimdışı'}</span>`}</div>` +
    `<div class="gunler">${G.map(g => `<button data-gun="${g}" aria-pressed="${g === gun}" aria-label="${tr(g, { weekday: 'long', day: 'numeric', month: 'long' })}">${g === b ? 'Bugün' : tr(g, { weekday: 'short' })}<b>${+g.slice(8)}</b><i>${T.filter(r => gs(r.t) === g).slice(0, 5).map(r => `<s class="${bitti(r) ? 'p' : ''}"></s>`).join('')}</i></button>`).join('')}</div>` +
    (dolacak ? `<button class="dg a g buyuk" data-hazirla>${dolacak === D.hesaplar.filter(h => D.videolar.some(v => v.h[h.id] && dosyali(v))).length ? 'Günü benim için hazırla' : `Boş ${dolacak} hesabı doldur`}</button>` : '') +
    (L.length ? `<h2>Elle paylaşılacak</h2><div class="gl">${L.map(r => `<button class="gs" data-ac="${r.id}">${resim(r.h, r.v, r.kz)}<span><b>${esc(r.ha)}</b><small>${esc(r.b)}</small><small>${r.p.join(', ')}</small></span><span class="sg"><time>${ss(r.t)}</time>${rozet(r)}</span></button>`).join('')}</div>` : '') +
    (bos.length ? `<h2>Video seç</h2><div class="hl">${bos.map(h => `<button data-eh="${h.id}" style="--r:${h.renk}">${yz(h.id)}${esc(h.ad)}</button>`).join('')}</div>` : '') +
    (bf.length ? `<h2>Kendiliğinden çıkacak</h2><div class="gl">${bf.map(([h, v, x]) => `<button class="gs" data-video="${v.id}">${v.u ? resim(h, v.id) : `<i class="bs">${yz(h)}</i>`}<span><b>${esc(H(h).ad)}</b><small>${esc(v.b)}</small></span><span class="sg">${x.map(([p, s]) => `<span class="et n">${p} ${s.slice(11, 16)}</span>`).join('')}</span></button>`).join('')}</div>` : '') +
    (cik.length ? `<h2>Çıktı</h2><div class="gl">${cik.map(([h, v, x]) => `<button class="gs" data-video="${v.id}">${v.u ? resim(h, v.id) : `<i class="bs">${yz(h)}</i>`}<span><b>${esc(H(h).ad)}</b><small>${esc(v.b)}</small></span><span class="sg">${x.map(p => `<span class="et p">${p}</span>`).join('')}</span></button>`).join('')}</div>` : '') +
    (L.length || bf.length || bos.length || cik.length ? '' : '<div class="bos"><p>Bu gün paylaşım yok.</p></div>') +
    (gun < b ? '' : '<button class="dg c g" data-ekle>Bir hesaba ikinci video ekle</button>');
}

function videoListesi(h, k, dd, q) {
  q = ara(q.trim());
  const kl = new Set([...kullanilan()].map(adresNo)), L = D.videolar.filter(v => {
    if (v.l && kl.has(adresNo(v.l.TikTok || v.l.YouTube || '')) || k && v.k !== k || q && !ara(v.b + ' ' + (v.no || '') + ' ' + v.k).includes(q)) return false;
    if (!h) { const n = baska(v, '').length; return dd === 'p' ? n > 0 : dd === 's' ? !n : true; }
    const e = etiket(v, h).d;
    if (dd === 's') return 'slb'.includes(e);   // kalanlar: planda ya da Buffer'da olsa da henüz çıkmadı
    return dd === 'n' ? e === 'n' && dosyali(v) : dd ? e === dd : e !== 'n';
  });
  const gunu = v => Object.entries(v.h).filter(([x]) => !h || x === h).flatMap(([x]) => Object.values(yer(v, x).p)).sort().pop() || '', sr = { s: 0, l: 1, b: 2 };
  return dd === 'p' ? L.map(v => [gunu(v), v]).sort((a, b) => b[0].localeCompare(a[0])).map(x => x[1]) : h && dd === 's' ? L.map(v => [v.once > bugun() ? 3 : sr[etiket(v, h).d], v]).sort((a, b) => a[0] - b[0]).map(x => x[1]) : L;
}
// Saatlik listedeki izlenme + telefonun o hesaba girince okuduğu daha yeni sayının farkı (izlenme azalmaz)
const izleP = (v, h) => ['Instagram', 'TikTok', 'YouTube'].map(p => [p, (h ? [h] : D.hesaplar.map(x => x.id)).reduce((n, x) => { const g = v.ip?.[x]?.[p]; return g ? (n || 0) + Math.max(g[1], ayar().ol?.[`${x}|${p}`]?.iz?.[g[0]] || 0) : n; }, null)]).filter(x => x[1] !== null);   // platform platform izlenme
const pzler = (v, h, L = izleP(v, h)) => L.map(([p, n]) => `<small class="pz ${p.toLowerCase()}"><i></i><span>${p}</span><span>${n.toLocaleString('tr-TR')}</span></small>`).join('');
const takipci = h => Object.keys(H(h).p).map(p => [p, (o => o?.tk !== undefined && o.t > new Date(H(h).tk?.[p]?.[1] || 0) ? o.tk : H(h).tk?.[p]?.[0])(ayar().ol?.[`${h}|${p}`])]).filter(x => x[1] !== undefined);
const vkart = (v, h, ek = '') => {
  const e = h ? etiket(v, h) : (n => ({ d: n ? 'p' : 's', y: n ? `${n} hesapta çıktı` : 'Hiç çıkmadı' }))(baska(v, '').length);
  return `<button class="vk" ${ek || `data-video="${v.id}"`}>${kp(v.id, 0, '', `<span class="et ${e.d}">${e.y}</span>`)}<b>${esc(v.b)}</b>${pzler(v, h)}<small>${izleP(v, h).length ? '' : [v.no, KP[v.id] && Math.round(KP[v.id][0]) + ' sn'].filter(Boolean).join(', ')}</small></button>`;
};
const dugme = (ad, deger, secili, ic) => `<button data-${ad}="${esc(deger)}" aria-pressed="${secili}">${ic}</button>`;
const konuSec = f => { const kat = [...new Set(D.videolar.filter(v => !f.h || f.d === 'n' ? true : v.h[f.h]).map(v => v.k))]; return kat.length > 1 ? `<select class="ko" data-konu aria-label="Konu"><option value="">Bütün konular</option>${kat.map(k => `<option ${f.k === k ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select>` : ''; };
const kalanSay = h => D.videolar.filter(v => v.h[h] && dosyali(v) && 'slb'.includes(etiket(v, h).d)).length;
function suzgec(f, hesapli = true) {
  return (hesapli ? `<div class="hl"><button data-sh="" aria-pressed="${!f.h}"><u>Tümü</u>Bütün hesaplar</button>${D.hesaplar.map(h => `<button data-sh="${h.id}" aria-pressed="${f.h === h.id}" style="--r:${h.renk}">${yz(h.id)}${esc(h.ad)}</button>`).join('')}</div>` : '') +
    `<div class="pl">${[['s', 'Kalan'], ['p', 'Paylaşılan'], hesapli ? ['', 'Hepsi'] : ['n', 'Diğer hesaplar']].map(([a, b]) => dugme('sd', a, f.d === a, b)).join('')}</div>`;
}
let sinir = 60;
function ekranVideo() {
  const L = videoListesi(sz.h, sz.k, sz.d, sz.q);
  return `<div class="bas"><h1>Videolar</h1><small>${L.length} video</small></div>${suzgec(sz)}<div class="ark"><input class="ara" id="q" type="search" placeholder="Video ara" aria-label="Video ara" value="${esc(sz.q)}">${konuSec(sz)}</div>${sz.h && L.length && !kalanSay(sz.h) ? `<button class="dg a g" data-eh="${sz.h}">Telefonumdan video ekle</button>` : ''}` +
    (L.length ? `<div class="vg">${L.slice(0, sinir).map(v => vkart(v, sz.h)).join('')}</div>${L.length > sinir ? '<button class="dg c g" data-daha>Daha fazla göster</button>' : ''}` : `<div class="bos"><p>${sz.h && sz.d === 's' && !sz.q ? `${esc(H(sz.h).ad)} için depoda bekleyen video yok. Videoyu telefonundan seçip paylaşabilirsin.` : 'Aradığın gibi bir video yok.'}</p>${sz.h ? `<button class="dg a" data-eh="${sz.h}">Paylaşım ekle</button>` : ''}</div>`);
}
// Ana ekran: bütün hesaplar hep aynı sırada; her satırda bugünkü durumu tek cümleyle
function bugunku(h) {   // [[önem, durum, cümle, video adı, kayıt, video]]; en önemlisi başta
  const b = bugun(), L = [];
  for (const r of plan()) if (r.h === h) {
    const g = gs(r.t);
    if (!bitti(r) && (g === b || r.t < Date.now() && r.t > Date.now() - 2 * GUN)) L.push(r.p.some(p => r.y[p]?.d === 'g') ? [0, 's', 'Kontrol ediliyor', r.b, r, V(r.v)] : r.yk !== undefined ? [0, 'k', `${r.p.join(', ')} çıkmadı`, r.b, r, V(r.v)] : [r.t <= Date.now() ? 0 : 1, r.t <= Date.now() ? 'k' : 'l', r.t <= Date.now() ? r.p[1] ? 'Şimdi paylaş' : `${r.p[0]}: şimdi paylaş` : r.p[1] ? `${ss(r.t)} elle paylaşılacak` : `${ss(r.t)} ${r.p[0]} elle`, r.b, r, V(r.v)]);
    else if (bitti(r) && r.p.some(p => (r.y[p].t ? pg(r.y[p].t) : g) === b)) L.push([3, 'p', 'Çıktı', r.b, r, V(r.v)]);
  }
  const kayitli = L.slice();
  for (const v of D.videolar) if (v.h[h]) {   // Randomania'da aynı videonun YouTube'u elle, öbürleri otomatik
    const kpl = kayitli.filter(x => x[5] === v).flatMap(x => x[4].p), y = yer(v, h), [p, x] = Object.entries(y.bf).filter(([k, t]) => t.slice(0, 10) === b && !kpl.includes(k)).sort((a, c) => a[1].localeCompare(c[1]))[0] || [], cik = Object.values(y.p).includes(b);
    const bekle = eskiListe(D.bz?.[h], new Date(x).getTime());   // liste eski: plan değişmiş olabilir, kırmızı yanmaz
    if (x) L.push([2, 'b', new Date(x) > Date.now() ? `${x.slice(11, 16)} ${cik ? p : 'otomatik'}` : !bekle && BAK.get(`${h}|${p}`)?.ok && new Date(x) < Date.now() - 10 * DK ? `${x.slice(11, 16)} henüz çıkmadı` : 'Kontrol ediliyor', v.b, null, v, bekle ? Infinity : new Date(x).getTime()]); else if (cik && !kayitli.some(x => x[5] === v && x[1] === 'p')) L.push([3, 'p', `Çıktı${ciktiSaat(v, h)}`, v.b, null, v]);
  }
  const sen = elleKalan(h).filter(p => !L.some(x => x[4]?.p.includes(p) && !bitti(x[4]) || x[5] && yer(x[5], h).p[p]));   // bugünün videosu o platformda daha önce çıktıysa istenmez
  if (sen.length) L.push([1, 'l', `${sen.join(', ')} elle paylaşılacak`, L.find(x => x[1] === 'p' || x[1] === 'b')?.[3] || 'Bugünün videosu', null, null]);
  L.sort((x, y) => x[0] - y[0]);
  return L.filter((x, i) => x[1] !== 'p' || L.findIndex(y => y[1] === 'p' && y[3] === x[3]) === i);   // Instagram ve TikTok ayrı kayıtsa aynı video bir kez yazılır
}
// Kartın rengi: bugünün bütün paylaşımları çıktıysa yeşil, saati geçip çıkmayan varsa kırmızı, elle paylaşılacak varsa turuncu, yalnız otomatik kaldıysa mavi
function kartRengi(L) {
  if (!L.length) return '';
  if (L.some(x => x[1] === 'k' || x[1] === 's' || x[1] === 'b' && x[6] < Date.now() - 90 * DK)) return 'k';   // Buffer'dan çıkan video listeye saatte bir düşer: 90 dk pay
  return L.every(x => x[1] === 'p') ? 'p' : L.some(x => x[1] === 'l') ? 'l' : 'b';
}
function ekranBugun() {
  const elle = L => L.some(x => x[1] === 'l' || x[4] && !bitti(x[4])), S = D.hesaplar.map(h => [h, bugunku(h.id)]).sort((x, y) => elle(y[1]) - elle(x[1])), sr = S.flatMap(x => x[1]).filter(x => x[4] && !bitti(x[4])).sort((x, y) => x[4].t - y[4].t), r = sr[0]?.[4], simdi = r && r.t <= Date.now() + 15 * DK;
  return `<div class="bas"><h1>Bugün<br><small style="font:500 15px/1.3 Onest,sans-serif">${tr(bugun(), { day: 'numeric', month: 'long', weekday: 'long' })}</small></h1>${esit === 'tamam' ? '' : `<span class="et n">${!anahtar ? 'Yalnız bu cihaz' : esit === 'bekle' ? 'Bağlanıyor' : 'Çevrimdışı'}</span>`}</div>` + uyarilar() +
    (r ? `<section class="sira ${simdi ? 'gec' : ''}" style="--r:#e8710a">${kp(r.v, r.kz)}<div><span class="kalan">${sr[0][1] === 'l' ? `Elle paylaşılacak, ${kalan(r.t)}` : sr[0][2]}</span><time>${ss(r.t)}</time><span class="hs">${yz(r.h, 'm')}<span>${esc(r.ha)}</span></span><h2>${esc(r.b)}</h2><button class="dg g" data-ac="${r.id}" ${simdi ? 'data-hemen' : ''}>Paylaş</button><button class="sl" style="color:inherit" data-zaten="${r.id}">Zaten paylaştım</button><button class="sl" data-plansil="${r.id}">Plandan sil</button></div></section>` : '') +
    `<div class="hs2">${S.map(([h, L]) => { const x = L[0], C = x?.[1] === 'p' ? L.filter(y => y[5]) : [], cp = v => Object.entries(yer(v, h.id).p).filter(([, g]) => g === bugun()).map(([p]) => p), bg = C.flatMap(y => izleP(y[5], h.id).filter(([p]) => cp(y[5]).includes(p))), iz = bg.some(y => y[1]) ? pzler(null, h.id, ['Instagram', 'TikTok', 'YouTube'].map(p => [p, bg.filter(y => y[0] === p)]).filter(y => y[1].length).map(([p, y]) => [p, y.reduce((n, z) => n + z[1], 0)])) : '', rk = kartRengi(L); return `<button data-hesap="${h.id}" class="${rk && 'r' + rk}" style="--r:${h.renk}">${yz(h.id, 'l')}<span><b>${esc(h.ad)}</b>${C.length > 1 ? C.map(y => `<small>${esc([cp(y[5]).join(', '), y[3]].filter(Boolean).join(': '))}</small>`).join('') : `<small>${x ? esc(x[3]) : 'Bugün video yok'}</small>`}${(E => E.length > 1 ? `<small>${E.map(y => `${y[4].p.join(', ')} ${ss(y[4].t)}`).join(', ')}</small>` : '')(L.filter(y => y[1] === 'l' && y[4]))}</span>${x ? `<span class="et ${rk}">${iz || x[2]}</span>` : '<span class="et n">Seç</span>'}</button>`; }).join('')}</div>` + kopuk();
}
let hsp = null;   // açık hesap sayfası: {h, d}
function hesapCiz() {
  const { h, d: dd } = hsp, x = H(h), b = bugun(), U = D.videolar.filter(v => v.h[h]), kalan_ = videoListesi(h, '', 's', '').filter(v => etiket(v, h).d === 's' && dosyali(v)), cikan = videoListesi(h, '', 'p', '');
  const L = plan().filter(r => r.h === h && !bitti(r) && r.t > Date.now() - 2 * GUN).map(r => [r.t, V(r.v), r.b, `<time>${ss(r.t)}</time>${rozet(r)}`, `data-ac="${r.id}"`, r.p.join(', ')]);
  for (const v of U) for (const g of new Set(Object.values(yer(v, h).bf).map(t => t.slice(0, 10)))) if (g >= b) { const B = Object.entries(yer(v, h).bf).filter(([, t]) => t.slice(0, 10) === g).sort((p, q) => p[1].localeCompare(q[1])); L.push([new Date(B[0][1]).getTime(), v, v.b, `<time>${B[0][1].slice(11, 16)}</time><span class="et b">Otomatik</span>`, `data-video="${v.id}"`, B.map(e => e[0]).join(', ')]); }
  L.sort((p, q) => p[0] - q[0]);
  const gunAdi = t => { const g = gs(t); return g < b ? 'Geciken' : g === b ? 'Bugün' : g === ileri(b, 1) ? 'Yarın' : tr(g, { day: 'numeric', month: 'long', weekday: 'long' }); };
  let son = '';
  const liste = dd === 'l' ? (L.length ? L.map(([t, v, ad, sag, ek, pl]) => { const g = gunAdi(t), bs = g !== son ? `<h3>${son = g, g}</h3>` : ''; return `${bs}<button class="gs" ${ek}>${v?.u ? `<i>${kp(v.id)}</i>` : `<i class="bs">${yz(h)}</i>`}<span><b>${esc(ad)}</b><small>${pl}</small></span><span class="sg">${sag}</span></button>`; }).join('') : '<div class="bos"><p>Planlı video yok.</p></div>')
    : (V_ => V_.length ? `<div class="vg">${V_.slice(0, sinir).map(v => vkart(v, h, dd === 's' ? `data-pv="${v.id}" data-ph="${h}"` : '')).join('')}</div>${V_.length > sinir ? '<button class="dg c g" data-daha>Daha fazla göster</button>' : ''}` : `<div class="bos"><p>${dd === 's' ? 'Bekleyen video yok. Telefonundan ekleyebilirsin.' : 'Henüz çıkan video yok.'}</p></div>`)(dd === 's' ? kalan_ : cikan);
  ac(bas(esc(x.ad), (T => T.length ? `<small>Takipçi: ${T.map(([p, n]) => `${p} ${n.toLocaleString('tr-TR')}`).join(', ')}</small>` : '')(takipci(h))).replace('<div><h2>', `${yz(h, 'l')}<div style="flex:1;min-width:0"><h2>`) + `<button class="dg a g buyuk" data-eh="${h}">Video paylaş</button><div class="pl">${[['l', 'Planlı', L.length], ['s', 'Kalan', kalan_.length], ['p', 'Çıkan', cikan.length]].map(([k, ad, n]) => dugme('hd2', k, dd === k, `${ad} ${n}`)).join('')}</div><div>${liste}</div>` +
    `<div class="bag" style="border-top:1px solid var(--cizgi);padding-top:14px">${Object.entries(x.p).map(([p, u]) => `<a class="dg c" href="${esc(u)}" target="_blank" rel="noopener">${p}</a>`).join('')}<button class="dg c" data-hsaat="${h}">Saat değiştir</button></div>`, 1);
}

function ekranAyar() {
  const i = Y && JSON.parse(Y.izinler());
  const sat = (a, b, c) => `<div class="ds"><span><b>${a}</b><br><small>${b}</small></span>${c}</div>`;
  const gc = gecis();
  return `<h1>Ayarlar</h1><div class="ku">` +
    (gecisVar ? sat('Otomatik dokunma', cihaz.elle ? 'Kapalı: video ve metin hazır gelir, hesabı sen seçer, metni sen yapıştırırsın.' : 'Açık: hesabı seçer, metni yazar. Instagram ya da TikTok bunu fark edebilir; kapalıyken bu risk olmaz.', `<button class="et ${cihaz.elle ? 'n' : 'p'}" data-elle>${cihaz.elle ? 'Kapalı' : 'Açık'}</button>`) : '') +
    (gecisVar && !cihaz.elle ? sat('Hesabı kendisi seçsin', 'Paylaş’a basınca doğru hesap kendiliğinden açılır.', gc.dokun ? '<button class="et p" data-gecis>Açık</button>' : '<button class="dg a" data-gecis>Aç</button>') : '') +
    sat('Cihazlar arası plan', anahtar ? (esit === 'tamam' ? 'Telefon ve bilgisayar aynı planı görüyor.' : 'Şu an sunucuya ulaşılamıyor, değişiklikler bekliyor.') : 'Bu cihaz bağlı değil.', `<span class="et ${esit === 'tamam' ? 'p' : 'k'}">${esit === 'tamam' ? 'Bağlı' : 'Bağlı değil'}</span>`) +
    (anahtar ? sat('Başka cihaz bağla', 'Linki kopyala, diğer cihazda aç. Kimseyle paylaşma.', '<button class="dg b" data-link>Linki kopyala</button>') : '') +
    (Y ? sat('Bildirim', 'Saati gelince telefon çalar.', i.bildirim && i.alarm ? '<span class="et p">Açık</span>' : '<button class="dg b" data-izin="bildirim">Aç</button>') : anahtar ? sat('Bildirim', 'Sayfa kapalıyken de gelir.', window.Notification?.permission === 'granted' ? '<span class="et p">Açık</span>' : '<button class="dg b" data-izin="web">Aç</button>') : '') +
    (Y || anahtar ? sat('Bildirimi dene', Y ? '10 saniye sonra gelir. Uygulamayı kapatıp bekle.' : 'Bağlı tarayıcılara hemen gider.', '<button class="dg b" data-dene>Dene</button>') : '') +
    sat('Yayın kontrolü', tani.m || 'Paylaştığın video gerçekten çıktı mı diye bakılan sayfalar okunuyor mu?', '<button class="dg b" data-tani>Dene</button>') +
    sat('Video listesi', `Son yenileme ${D.z ? kisa(D.z) + ' ' + D.z.slice(11, 16) : 'yok'}. GitHub her saat yeniler.`, '<button class="dg b" data-yenile>Yenile</button>') +
    sat('Sürüm', Y ? `Uygulama ${Y.surum()}${D.apk > Y.surum() ? `, yenisi ${D.apk}` : ', güncel'}` : 'Tarayıcı', Y && D.apk > Y.surum() ? `<a class="dg a" href="paylasim-merkezi.apk?v=${D.apk}">Güncelle</a>` : '') + '</div>';
}
function ciz() {
  if (!D.hesaplar.length) return;
  $$('#nav button').forEach(b => b.dataset.sekme === sekme ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const f = document.activeElement?.id === 'q' && document.activeElement.selectionStart, k = $$('.sz,.gunler,.hl', $('#ana')).map(x => x.scrollLeft), ay = ciz.s === sekme;
  $('#ana').innerHTML = { plan: ekranBugun, takvim: ekranPlan, video: ekranVideo, ayar: ekranAyar }[sekme]();
  if (ay) $$('.sz,.gunler,.hl', $('#ana')).forEach((x, i) => { x.scrollLeft = k[i] || 0; });
  if (Number.isInteger(f)) { const q = $('#q'); q?.focus(); q?.setSelectionRange(f, f); }
  ciz.s = sekme;
  if (paylasEkrani && d.open && !$('textarea', d)) paylasCiz();
}

/* ---------- video ayrıntısı, ekleme, düzenleme ---------- */
function videoAc(id) {
  const v = V(id);
  if (!dosyali(v)) return ac(bas(esc(v.b)) + `${v.kp ? `<div class="ov"><img src="${esc(/^http/.test(v.kp) ? v.kp : '../' + v.kp)}" alt="" style="max-width:100%;max-height:52dvh;display:block"></div>` : ''}` +
    `<div class="ku">${D.hesaplar.filter(h => v.h[h.id]).map(h => { const y = yer(v, h.id); return Object.keys(h.p).filter(p => y.p[p] || y.bf[p]).map(p => `<div class="ds">${yz(h.id)}<span><b>${p}</b><br><small>${y.p[p] ? `Paylaşıldı, ${kisa(y.p[p])}` : `YouTube’da planlı, ${kisa(y.bf[p])} ${y.bf[p].slice(11, 16)}`}</small></span>${v.l[p] ? `<a class="dg b" href="${esc(v.l[p])}" target="_blank" rel="noopener">Aç</a>` : ''}</div>`).join(''); }).join('')}</div>` + metinler(v));
  ac(bas(esc(v.b), `<small>${[v.k, v.no, v.mb && v.mb + ' MB'].filter(Boolean).join(', ')}</small>`) +
    `<div class="ov"><video controls playsinline preload="metadata" src="${esc(v.u)}"></video></div>${erken(v, bugun())}` +
    `<div class="ku" style="padding:0">${D.hesaplar.filter(h => Object.keys(h.p).length).map(h => { const e = etiket(v, h.id), y = yer(v, h.id); const g = Object.keys(h.p).length > 1 && Object.keys(y.p).length ? Object.keys(h.p).map(p => p in y.p ? `${p} ${kisa(y.p[p])}` : `${p} yok`).join(', ') : ''; return e.d === 'n' ? '' : `<div class="ds">${yz(h.id)}<span><b>${esc(h.ad)}</b><br><span class="et ${e.d}">${e.y}</span>${g ? `<br><small>${g}</small>` : ''}</span><button class="dg b" data-pv="${v.id}" data-ph="${h.id}">Planla</button></div>`; }).join('')}</div>` +
    `<details><summary>Başka bir hesapta paylaş</summary>${D.hesaplar.filter(h => etiket(v, h.id).d === 'n').map(h => `<div class="ds">${yz(h.id)}<b>${esc(h.ad)}</b><button class="dg b" data-pv="${v.id}" data-ph="${h.id}">Planla</button></div>`).join('')}</details>` +
    metinler(v), 1);
}
// YouTube etiketleri: hazır listesi yoksa açıklamadaki #etiketlerden
const ytEtiket = r => V(r.v)?.et || [...new Set([...metin(r, 'YouTube').matchAll(/#([\p{L}\p{N}_]+)/gu)].map(x => x[1]))].filter(x => !/^(reels|keşfet|fyp|shorts)$/i.test(x)).join(', ');
const metinler = v => v.m?.[''] ? `<div><span class="lb">Hazır metinler</span><div class="hml">${hm('Başlık', v.yb)}${hm('Açıklama', v.m[''])}${Object.entries(v.m).filter(([p]) => p).map(([p, m]) => hm(p + ' açıklaması', m)).join('')}${hm('Etiketler', v.et)}${hm('Sabit yorum', v.sy)}</div></div>` : '';
const erken = (v, g) => v?.once > g ? `<div class="not"><b>${kisa(v.once)} gününden önce paylaşma</b>Uzun bölümü henüz yayında değil.</div>` : '';
let sc = null;   // video seçme ekranı: {h, k, d, q, geri}
function sec(h, geri) { sc = { h, k: '', d: 's', q: '', geri }; secCiz(); }
function secCiz() {
  const L = videoListesi(sc.h, sc.k, sc.d, sc.q), f = document.activeElement?.id === 'sq';
  ac(bas('Video seç', `<span class="hs">${yz(sc.h, 'm')}<span>${esc(H(sc.h).ad)}</span></span>`) + suzgec(sc, false) + `<div class="ark"><input class="ara" id="sq" type="search" placeholder="Video ara" aria-label="Video ara" value="${esc(sc.q)}">${konuSec(sc)}</div>` +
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
  const oku = () => { const g = $('#f_g')?.value, s = saatCoz($('#f_s')?.value), m = $('#f_m'); if (g && s) r.t = an(g, s); if (m) { if (mp && m.value === (r.m[''] ?? '')) delete r.m[mp]; else r.m[mp] = m.value; } const b = $('#f_b'); if (b) r.yb = b.value; const ad = $('#f_ad'); if (ad) r.b = ad.value.trim() || 'Kendi videom'; };
  (function form() {
    const v = V(r.v), y = v && yer(v, r.h), cik = v ? hp.filter(p => p in y.p) : [], dis = v ? baska(v, r.h) : [], bf = v && r.p.map(p => y.bf[p]).find(Boolean);
    ac(bas(yeni ? 'Plana ekle' : 'Paylaşımı düzenle') +
      `<div class="hed">${kp(r.v, r.kz)}<div style="flex:1;min-width:0"><b>${esc(r.b)}</b><span class="hs">${yz(r.h, 'm')}<span>${esc(r.ha)}</span></span></div><button class="dg c" data-degis>Değiştir</button></div>` +
      (yeni && cik.length ? `<div class="not"><b>Bu video ${esc(r.ha)} hesabında daha önce çıktı</b>${cik.map(p => `${p} ${kisa(y.p[p])}`).join(', ')}</div>` : bf ? `<div class="not"><b>Bu video Buffer’da da planlı</b>${kisa(bf)} ${bf.slice(11, 16)} için. İki kez çıkmasın.</div>` : yeni && dis.length ? `<div class="not m">${dis.map(x => esc(H(x).ad)).join(', ')} hesabında çıkmıştı. Aynı video ikinci hesapta genelde az izleniyor.</div>` : '') +
      erken(v, gs(r.t)) +
      (r.v ? '' : `<div><label class="a" for="f_ad">Video adı</label><input class="ara" id="f_ad" maxlength="80" value="${esc(r.b === 'Kendi videom' ? '' : r.b)}" placeholder="Kendi videom"></div>${D.hazir?.[r.h] ? `<div><label class="a" for="f_h">Hazır metin</label><select id="f_h"><option value="">Bölüm seç</option>${D.hazir[r.h].map((x, i) => `<option value="${i}">${esc(x.b)}</option>`).join('')}</select></div>` : ''}`) +
      `<div class="iki"><div><label class="a" for="f_g">Gün</label><input type="date" id="f_g" value="${gs(r.t)}"></div><div><label class="a" for="f_s">Saat</label>${saatKutu(ss(r.t), 'id="f_s"')}</div></div>` +
      (hp.length > 1 ? `<div><span class="lb">Nerede paylaşılacak</span><div class="sz" style="margin:0;padding:2px 0">${hp.map(p => dugme('fp', p, r.p.includes(p), p)).join('')}</div></div>` : '') +
      (r.v ? `<div><span class="lb">Kapak</span><div class="kar">${[0, 1, 2].map(i => `<button data-fk="${i}" aria-pressed="${r.kz === i}" aria-label="${i + 1}. kapak">${kp(r.v, i)}</button>`).join('')}</div></div>` : '') +
      `<div><label class="a" for="f_m">Metin</label>${r.p.length > 1 ? `<div class="pl" style="margin-bottom:8px">${['', ...r.p].map(p => dugme('fm', p, mp === p, p || 'Ortak')).join('')}</div>` : ''}<textarea id="f_m">${esc(mp ? metin(r, mp) : r.m[''] ?? '')}</textarea></div>` +
      (r.p.includes('YouTube') ? `<div><label class="a" for="f_b">YouTube başlığı</label><input class="ara" id="f_b" maxlength="100" value="${esc(r.yb || (r.b === 'Kendi videom' ? '' : r.b))}"></div>` : '') +
      `<button class="dg a g buyuk" data-kaydet>${yeni ? 'Plana ekle' : 'Kaydet'}</button><div class="iki">${yeni ? '<button class="dg b" data-hemen style="grid-column:1/-1">Şimdi paylaş</button>' : '<button class="dg b" data-paylasa>Paylaşım ekranı</button><button class="dg c k" data-sil>Plandan sil</button>'}</div>`, 1);
    $$('[data-fp]', d).forEach(b => b.onclick = () => { oku(); const p = b.dataset.fp; r.p = hp.filter(x => x === p ? !r.p.includes(p) : r.p.includes(x)); if (!r.p.length) { r.p = [p]; tost('En az bir platform seçili olmalı.'); } if (!r.p.includes(mp)) mp = ''; form(); });
    $$('[data-fk]', d).forEach(b => b.onclick = () => { oku(); r.kz = +b.dataset.fk; form(); });
    $$('[data-fm]', d).forEach(b => b.onclick = () => { oku(); mp = b.dataset.fm; form(); });
    const hz_ = $('#f_h', d); if (hz_) hz_.onchange = () => { const x = D.hazir[r.h][hz_.value]; if (!x) return; oku(); Object.assign(r, { b: x.b, m: { '': x.m }, yb: x.yb || x.b }); mp = ''; form(); tost('Metin yerleşti.'); };
    $('[data-degis]', d).onclick = () => { oku(); sec(r.h, v2 => { Object.assign(r, v2 ? { v: v2.id, b: v2.b, u: v2.u, m: vm(v2, r.h), yb: v2.yb, kz: 0, y: {} } : { v: null, b: 'Kendi videom', u: '', m: { '': '' }, kz: 0, y: {} }); mp = ''; form(); }); };
    const kaydet = () => { oku(); if (!Number.isFinite(r.t)) { tost('Gün ve saat seç.'); return false; } yaz(r); return true; };
    $('[data-kaydet]', d).onclick = () => { if (kaydet()) { gune(gs(r.t)); kapat(); tost(`${esc(r.ha)}: ${kisa(gun)} ${ss(r.t)} için hazır.`); } };
    const hemen = $('[data-hemen]', d); if (hemen) hemen.onclick = () => { oku(); r.t = Date.now(); yaz(r); paylasAc(r.id); };
    const pa = $('[data-paylasa]', d); if (pa) pa.onclick = () => { if (kaydet()) paylasAc(r.id); };
    const si = $('[data-sil]', d); if (si) si.onclick = () => planSil(r.id);
  })();
}

/* ---------- günü hazırla ---------- */
let hz = null;
function hazirla() {
  const haric = new Set(), dolu = plan().filter(r => gs(r.t) === gun).map(r => r.t);
  hz = D.hesaplar.filter(h => D.videolar.some(v => v.h[h.id] && dosyali(v))).map(h => {
    const L = oneri(h.id, haric, gun), v = L[0]; if (v) haric.add(v.id);
    const var_ = plan().filter(r => r.h === h.id && gs(r.t) === gun).length, bf = D.videolar.filter(x => Object.values(yer(x, h.id).bf).some(t => t.slice(0, 10) === gun)).length;
    const t = uygunSaat(h.id, gun, dolu); if (v && !var_ && !bf) dolu.push(t);
    return { h: h.id, v, t, ac: !!v && !var_ && !bf, var_, bf };
  });
  hzCiz();
}
function hzCiz() {
  const n = hz.filter(x => x.ac && x.v).length;
  ac(bas('Günü hazırla', `<small>${tr(gun, { weekday: 'long', day: 'numeric', month: 'long' })}. Beğenmediğini değiştir, istemediğinin işaretini kaldır.</small>`) +
    `<div>${hz.map((x, i) => `<div class="gh ${x.ac ? '' : 'kapali'}"><input type="checkbox" class="sec" data-hz="${i}" ${x.ac ? 'checked' : ''} ${x.v ? '' : 'disabled'} aria-label="${esc(H(x.h).ad)}">${kp(x.v?.id)}<span><span class="hs">${yz(x.h, 'm')}<span>${esc(H(x.h).ad)}</span></span><b>${x.v ? esc(x.v.b) : 'Paylaşılmamış video kalmadı'}</b>${x.var_ ? `<span><span class="et l">Bu gün planında ${x.var_} var</span></span>` : x.bf ? '<span><span class="et b">Buffer’da planlı</span></span>' : x.v && baska(x.v, x.h).length ? '<span><span class="et n">Başka hesapta çıktı</span></span>' : ''}</span>${x.v ? `<div class="alt">${saatKutu(ss(x.t), `data-hs="${i}" aria-label="Saat"`)}<div class="iki"><button class="dg b" data-hd="${i}">Başkası</button><button class="dg c" data-hc="${i}">Seç</button></div></div>` : ''}</div>`).join('')}</div>` +
    `<button class="dg a g buyuk" data-hk ${n ? '' : 'disabled'}>${n ? `${n} paylaşımı plana ekle` : 'Seçili video yok'}</button>`, 1);
  const saat = () => $$('[data-hs]', d).forEach(e => { const s = saatCoz(e.value); if (s) hz[e.dataset.hs].t = an(gun, s); });
  $$('[data-hz]', d).forEach(b => b.onchange = () => { saat(); hz[b.dataset.hz].ac = b.checked; hzCiz(); });
  $$('[data-hd]', d).forEach(b => b.onclick = () => { saat(); const x = hz[b.dataset.hd]; x.g ||= new Set(); x.g.add(x.v.id); const kul_ = new Set([...x.g, ...hz.filter(o => o !== x && o.v).map(o => o.v.id)]); x.v = oneri(x.h, kul_, gun)[0] || (x.g = null, oneri(x.h, new Set(), gun)[0]); x.ac = true; hzCiz(); });
  $$('[data-hc]', d).forEach(b => b.onclick = () => { saat(); const x = hz[b.dataset.hc]; sec(x.h, v => { if (v) { x.v = v; x.ac = true; } else tost('Kendi videonu hesabın yanındaki “Seç” ile ekle.'); hzCiz(); }); });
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
  if (Y) return JSON.parse(Y.indirme(dk(r)));
  return dosya[r.v] || { d: 'yok' };
}
const dk = r => Y.surum() >= 11 && r.v || r.id;   // sürüm 11'den beri dosya videonun adıyla durur: aynı video başka hesapta yeniden inmez
// Silinen kayıtta çıkmış platform varsa o kalır: yoksa aynı video yeniden önerilir
function planSil(id) { const r = P.get(id), p = r.p.filter(x => tamam(r, x)); yaz(p.length ? { ...r, p } : { ...r, sil: 1 }); dosyaSil(r); kapat(); tost('Plandan silindi.'); }
const dosyaSil = r => { if (Y && !plan().some(x => x.id !== r.id && x.v && x.v === r.v && !bitti(x))) Y.sil(dk(r)); };
async function hazirlaDosya(r) {
  if (!r.v) return;
  if (Y) { Y.indir(dk(r), r.u, r.v); return; }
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

function paylasAc(id, hemen) {
  const r = P.get(id); if (!r || r.sil) return tost('Bu paylaşım planda yok.');
  paylasEkrani = { id, p: r.p.find(p => !tamam(r, p)) || r.p[0], n: 0, hemen };
  hazirlaDosya(r); paylasCiz();
  if (r.y[paylasEkrani.p]?.d === 'g') kontrol(r, paylasEkrani.p);
}
function paylasCiz() {
  const s = paylasEkrani, r = P.get(s.id); if (!r || r.sil) return kapat();
  const p = s.p, y = r.y[p], i = indirmeDurumu(r), sonra = bitti(r) && plan().filter(x => x.id !== r.id && !bitti(x) && x.t <= Date.now() + 15 * DK && x.t > Date.now() - 2 * GUN).sort((a, b) => a.t - b.t)[0], gz = gecis(), oto = !s.elle && !cihaz.elle && gecHazir(r.h, p, gz), serit = !oto && !cihaz.elle && gz.izin && Y.surum() >= 3, web = !Y && i.f, olur = web && navigator.canShare?.({ files: [i.f] });
  s.d = i.d;
  if (s.hemen && !y && i.d === 'hazir' && (oto || serit)) { s.hemen = 0; setTimeout(() => gonder(r, p, i, olur)); }   // Paylaş'a zaten basıldı: video hazır olunca uygulama kendiliğinden açılır
  const hesapSatiri = oto ? `<p class="alts"><b>${kul(r.h, p)}</b> hesabını kendisi seçecek.</p>` :
    serit ? `<p class="alts">${p} açılınca <b>${kul(r.h, p)}</b> hesabını seç, üstteki şeritte Aktar’a bas.</p>${gecisVar ? '<button class="dg b g" data-gecis>Hesabı kendisi seçsin</button>' : ''}` :
    `<div class="ds" style="border:0;padding:0">${yz(r.h, 'l')}<span><b>${kul(r.h, p)}</b><br><small>${p} uygulamasında bu hesap açık olmalı.</small></span></div>` + (gecisVar && !cihaz.elle ? '<button class="dg b g" data-gecis>Hesabı kendisi seçsin</button>' : '');
  let orta;
  if (y && y.d !== 'g') orta = `<div class="not y"><b>${EK[p]} ${y.d === 'v' ? 'yayında, doğrulandı' : 'paylaşıldı'}</b>${y.d === 'e' ? 'Sen onayladın. Yayında görünce kendiliğinden doğrulanacak.' : ''}</div><div class="iki">${y.u ? `<a class="dg b" href="${esc(y.u)}" target="_blank" rel="noopener">Gönderiyi aç</a>` : ''}<button class="dg c" data-geri>Paylaşılmadı say</button></div>${sonra ? `<button class="dg a g buyuk" data-ac="${sonra.id}" data-hemen>Sıradaki: ${esc(sonra.ha)}</button>` : ''}`;
  else if (y) orta = (s.yanlis ? `<div class="not k"><b>Video yanlış hesaba gitmiş olabilir</b>${esc(H(s.yanlis.h).ad)} hesabında az önce yeni bir gönderi çıktı.<br><a class="dg c" href="${esc(s.yanlis.u)}" target="_blank" rel="noopener">Gönderiyi aç</a></div>` : `<div class="not"><span class="hs" style="color:inherit;font-size:16px;font-weight:700">${s.ara ? '<i class="don"></i>' : ''}<span>${s.ara ? `${EK[p]} aranıyor` : 'Henüz yayında görünmüyor'}</span></span>${s.ara ? 'Yayınladıysan birazdan kendiliğinden işaretlenir.' : 'Yeni gönderinin görünmesi birkaç dakika sürebilir.'}</div>`) +
    `<button class="dg y g" data-evet>Evet, yayınladım</button><div class="iki"><button class="dg c" data-hayir>Hayır, yayınlamadım</button><button class="dg c" data-kontrol ${s.ara ? 'disabled' : ''}>Yeniden kontrol et</button></div>`;
  else if (i.d === 'sec') orta = `${hesapSatiri}<label class="dg a g buyuk">Videoyu galeriden seç<input type="file" accept="video/*" id="dsy" hidden></label>`;
  else if (i.d === 'hazir') orta = `${oto || serit ? '' : hesapSatiri}<button class="dg a g buyuk" data-gonder>${Y || olur ? (oto || serit || !Y ? `${EK[p]} paylaş` : `Hesap doğru, ${EK[p]} paylaş`) : 'Videoyu indir'}</button>${oto || serit ? hesapSatiri : ''}${!Y && !olur ? `<div class="not m">Bu tarayıcı videoyu ${p} uygulamasına aktaramıyor. İndirip elle yükleyebilir ya da telefondaki uygulamadan paylaşabilirsin.</div>` : ''}`;
  else if (i.d === 'hata') orta = '<div class="not k"><b>Video inmedi</b>İnternet bağlantını kontrol et.<br><button class="dg c" data-tekrar>Yeniden dene</button></div>';
  else orta = `${hesapSatiri}<div><p id="pry" style="margin-bottom:8px;font-weight:600">Video hazırlanıyor, %${i.y || 0}</p><progress id="pr" max="100" value="${i.y || 0}"></progress></div>`;
  const yb = p === 'YouTube' && r.yb;
  ac(bas(esc(r.ha), `<small>${gs(r.t) === bugun() ? 'Bugün' : kisa(gs(r.t))} ${ss(r.t)}</small>`) +
    (r.p.length > 1 ? `<div class="pl">${r.p.map(x => `<button data-pp="${x}" aria-pressed="${x === p}" class="${tamam(r, x) ? 'tm' : 'yk'}">${x}</button>`).join('')}</div>` : '') +
    (r.yk !== undefined && !y ? `<div class="not k"><b>Kendiliğinden çıkmadı</b>${/authoriz|refresh your|reconnect/i.test(r.yk) ? 'Buffer’ın bu hesapla bağlantısı kopmuş. Buradan sen paylaşabilirsin.' : r.yk ? 'Buffer hata verdi. Buradan sen paylaşabilirsin.' : 'Yayında göremedim. İki kez çıkmasın diye önce profile bak.'}${r.yk ? '' : `<br><a class="dg c" href="${esc(H(r.h).p[p])}" target="_blank" rel="noopener">Profile bak</a>`}</div>` : '') +
    `<div class="pys">${kp(r.v, r.kz)}<div><h2>${esc(r.b)}</h2><small>${metin(r, p) ? gz.dokun && !cihaz.elle && Y.surum() >= 8 ? 'Hesabı seçer, metinleri yazar, yapay zekâ etiketini açar. Kontrol edip sen paylaşırsın.' : 'Paylaş’a basınca açıklama kopyalanır. Kutuya basılı tutup yapıştır.' : 'Kendi videon'}</small></div></div>` + orta +
    `<div class="hml">${yb ? hm('Başlık', r.yb) : ''}${hm('Açıklama', metin(r, p))}${p === 'YouTube' ? hm('Etiketler', ytEtiket(r)) : ''}${hm('Sabit yorum', V(r.v)?.sy)}</div>` +
    `<div class="iki">${r.v ? '<button class="dg b" data-kapak>Kapağı kaydet</button>' : ''}<button class="dg b" data-duz>Düzenle</button></div>${bitti(r) ? '' : `${y ? '' : `<button class="dg b g" data-zaten="${r.id}" data-zp="${p}">${p}: zaten paylaştım</button>`}<button class="dg c k g" data-plansil="${r.id}">Plandan sil</button>`}` +
    (!bitti(r) ? `<details><summary>Sonraya bırak</summary><div class="sz" style="margin:0;padding:2px 0">${[[15, '15 dk sonra'], [60, '1 saat sonra'], [1440, 'Yarın aynı saatte']].map(([a, b]) => dugme('ert', a, false, b)).join('')}</div></details>` : '') +
    (gz.dokun && !cihaz.elle && Y.surum() >= 9 ? '' : '<p class="s">Yayınlamadan önce yapay zekâ etiketini açmayı unutma.</p>'), 1);

  const on = (q, f) => { const e = $(q, d); if (e) e.onclick = f; };
  $$('[data-pp]', d).forEach(b => b.onclick = () => { Object.assign(s, { p: b.dataset.pp, yanlis: null, ara: 0 }); paylasCiz(); if (r.y[s.p]?.d === 'g') kontrol(r, s.p); });
  $$('[data-ert]', d).forEach(b => b.onclick = () => { const dk = +b.dataset.ert, t = dk === 1440 ? Math.max(r.t, Date.now() - GUN) + GUN : Date.now() + dk * DK; yaz({ ...r, t }); kapat(); tost(`${kisa(gs(t))} ${ss(t)} için ertelendi.`); });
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
async function kopyala(m) { if (Y) { Y.kopyala(m); return true; } try { await navigator.clipboard.writeText(m); return true; } catch { return false; } }
async function gonder(r, p, i, olur) {
  const t = Date.now(), aktar = () => { cihaz.bek = { id: r.id, p }; yaz({ ...P.get(r.id), y: { ...P.get(r.id).y, [p]: { d: 'g', t } } }); kontrol(P.get(r.id), p); };
  if (Y) {
    const g = [r.v ? dk(r) : '', PAKET[p], metin(r, p), p === 'YouTube' ? r.yb || r.b : r.b], oto = !paylasEkrani?.elle && !cihaz.elle && gecis().izin && (Y.surum() >= 3 || gecHazir(r.h, p));   // sürüm 3 hazır olmayan hesapta da uygulamayı açar, şeritle bekler
    if (Y.surum() >= 8) Y.etiketler(p === 'YouTube' ? ytEtiket(r) : '');
    const s = oto ? Y.paylasHesap(...g, `${p}|${r.h}`, r.ha) : Y.paylas(...g);
    if (s === 'gecis') { paylasEkrani.elle = 1; paylasCiz(); return tost('Bu hesaba geçiş süresi dolmuş. Hesabı bu sefer sen seç, sonra paylaş.'); }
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
  if (Y) return tost(Y.kare(dk(r), String(sn), ad) ? 'Kapak galeriye kaydedildi.' : 'Önce videonun hazırlanmasını bekle.');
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
    if (k) { paylasEkrani.p = k; paylasEkrani.yanlis = null; paylasCiz(); tost(`${p} tamam. Sıra ${k}.`); } else { dosyaSil(r); tost(`${r.ha}: ${y.d === 'v' ? 'yayında, doğrulandı' : 'paylaşıldı olarak işaretlendi'}.`); }
  }
}
const kullanilan = () => new Set(plan().flatMap(r => Object.values(r.y).map(y => y.u).filter(Boolean)));
const bekleyenSayfa = new Map();
window.sayfaGeldi = (k, m) => { bekleyenSayfa.get(k)?.(m); bekleyenSayfa.delete(k); };   // Android uygulaması çağırır
const sayfaOku = adres => new Promise(a => { const k = 's' + Math.random().toString(36).slice(2); bekleyenSayfa.set(k, a); setTimeout(() => window.sayfaGeldi(k, ''), 25e3); Y.sayfa(k, adres); });
function olc(h, p, m) {
  const o = OLC[p](m), k = `${h}|${p}`, e = ayar().ol?.[k];
  if (o.tk === undefined && !Object.keys(o.iz).length) return;   // sayfa okunamadı
  yaz({ ...ayar(), ol: { ...ayar().ol, [k]: { ...e, ...JSON.parse(JSON.stringify(o)), iz: Object.fromEntries(Object.entries({ ...e?.iz, ...o.iz }).sort((a, b) => o.iz[b[0]] === undefined ? -1 : 1).slice(0, 15)), t: Date.now() } } });
}
const sayi = s => { const [, a, b = ''] = s.match(/^([\d.,]+) ?(\D*)$/) || [], k = { B: 1e3, bin: 1e3, K: 1e3, Mn: 1e6, M: 1e6 }[b], n = a && (k ? parseFloat(a.replace(',', '.')) * k : +a.replace(/[.,]/g, '')); return [n, k ? k / 10 ** (a.split(/[.,]/)[1]?.length || 0) : 0]; };   // [sayı, yuvarlama payı]
// Instagram ızgarasındaki izlenmeleri son gönderilerle eşler. Başta sabitlenmiş ya da listeye girmemiş gönderi olabilir: bilinen sayıların altına düşmeyen, en yakın kaydırma seçilir.
function eslestir(s, siralar, bil) {
  let en = null;
  for (const sira of siralar) for (let k = 0; k < 4; k++) {
    const L = sira.map((id, i) => [id, s[i + k] && sayi(s[i + k])]).filter(x => x[1]), B = L.filter(([id]) => bil[id] !== undefined);
    if (B.length < 2 || B.some(([id, [n, pay]]) => n + pay < bil[id])) continue;
    const f = B.reduce((t, [id, [n]]) => t + Math.log((n + 20) / (bil[id] + 20)), 0) / B.length;
    if (!en || f < en[0]) en = [f, Object.fromEntries(L.map(([id, [n]]) => [id, Math.round(n)]))];
  }
  return en && en[0] < 1.5 ? en[1] : null;
}
function igOku() {   // hesap seçilirken profilde okunan izlenmeler
  if (!Y || Y.surum() < 9) return;
  for (const [k, o] of Object.entries(JSON.parse(Y.olcumler()))) {
    const h = k.split('|')[1], a = `${h}|Instagram`, e = ayar().ol?.[a];
    if (!HM.has(h) || o.t <= (e?.ti || 0)) continue;
    const B = D.videolar.filter(v => v.ip?.[h]?.Instagram).sort((x, y) => (y.h[h].p?.Instagram || '').localeCompare(x.h[h].p?.Instagram || '')).map(v => v.ip[h].Instagram);
    const S = D.son[h]?.Instagram || [], no = L => L.map(x => x[1].match(/\/(?:reel|p)\/([\w-]+)/)?.[1]);   // sayfadaki sıra (sabitlenmişler başta), saat sırası, plan tarihi sırası
    const iz = eslestir(o.s, [no(S), no([...S].sort((x, y) => y[0].localeCompare(x[0]))), B.map(x => x[0]).slice(0, 12)], Object.fromEntries(B));
    yaz({ ...ayar(), ol: { ...ayar().ol, [a]: { t: 0, ...e, ti: o.t, iz: iz || e?.iz || {} } } });
  }
}
async function hesapOku(h) {   // hesaba girince son sayılar okunur
  if (!Y) return;
  for (const [p, a] of Object.entries(H(h).p)) if (Date.now() - (ayar().ol?.[`${h}|${p}`]?.t || 0) > 10 * DK) olc(h, p, await sayfaOku(ADRES[p](a.replace(/\/(shorts\/?)?$/, ''), H(h).yt)));
  if (hsp?.h === h && d.open) { const y = d.scrollTop; hesapCiz(); d.scrollTop = y; }
}
async function sonlar(h, p) {
  const u = H(h).p[p].replace(/\/(shorts\/?)?$/, ''), yt = H(h).yt || '';
  if (Y) {
    const m = await sayfaOku(ADRES[p](u, yt)), L = OKU[p](m, u); olc(h, p, m); if (L.length) return L;
  }
  if (anahtar) try { const y = await api(`/son?s=${p}&u=${encodeURIComponent(u)}&yt=${yt}`); if (y.L.length) return y.L; } catch { }
  await veriYukle();
  return Object.assign((D.son[h]?.[p] || []).map(([t, a, m]) => [new Date(t).getTime() / 1000 + 59, a, m]), { eski: 1 });   // sayfa okunamadı, saatlik liste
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
    const y = r.y[p], g = V(r.v)?.h[r.h]?.p?.[p]; if (!y && g && g >= ileri(gs(r.t), -1)) { isaretle(r.id, p, { d: 'v', t: an(g, '12:00') }); continue; }   // uygulama dışında paylaşılmış
    if (!y || y.d === 'v' || Date.now() - y.t > 3 * GUN) continue;
    const x = (D.son[r.h]?.[p] || []).map(z => [new Date(z[0]).getTime(), z[1]]).filter(z => z[0] >= y.t - DK - 59e3 && z[0] < y.t + 6 * 36e5 && !kl.has(z[1])).sort((a, b) => a[0] - b[0])[0];
    if (x) { kl.add(x[1]); isaretle(r.id, p, { d: 'v', t: x[0], u: x[1] }); }
  }
}

/* ---------- bildirim ve alarmlar ---------- */
function alarmKur() {
  if (!Y) return;
  const oz = Y.surum() >= 6 ? [0, 1].map(i => ileri(bugun(), i)).map(g => ({ id: 'ozet-' + g, t: an(g, '22:30'), b: 'Bugün çıkanlara ve izlenmelere bak.', ha: 'Günün özeti', u: '', v: '', oz: 1 })).filter(r => r.t > Date.now()) : [];
  if (!localStorage.inmesin) { Y.alarmlar('[]'); localStorage.inmesin = 1; }   // eskiden kurulmuş indirme saatlerini bir kez temizler
  // u boş: telefon videoyu kendiliğinden indirmesin (kullanıcı, 27 Ara 2026), yalnız paylaşım ekranı açılınca iner
  Y.alarmlar(JSON.stringify([...plan().filter(r => !bitti(r) && r.t > Date.now() - GUN / 2), ...oz].map(r => ({ id: r.id, t: r.t, b: r.b, ha: r.ha, u: '', v: r.v || '', y: bek.has(r.id), bs: bildirim(r), ...(r.oz && { oz: 1 }), ...(r.yk !== undefined && { yk: 1 }) }))));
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
// Başka eşitleme sürüyorsa esitle hemen döner; yeni kayıt gelene kadar yeniden denenir. bek silinir: donus() önceki paylaşımın ekranını bunun üstüne açmasın
window.yerelAc = ad => { if (!hazir) { yerelBek = ad; return; } const id = ad.replace('!', ''), hemen = id !== ad; delete cihaz.bek; sekme = 'plan'; if (id.startsWith('ozet-')) { gun = id.slice(5); sekme = 'takvim'; kapat(); ciz(); veriYukle(1); return; } const r = P.get(id); if (r) { gune(gs(r.t)); ciz(); paylasAc(id, hemen); } else (async () => { for (let i = 0; i < 12 && !P.get(id); i++) { await esitle(); if (!P.get(id)) await new Promise(o => setTimeout(o, 500)); } P.get(id) ? paylasAc(id, hemen) : tost('Bu paylaşım planda yok.'); })(); };
let yerelBek = null, hazir = false;

/* ---------- olaylar ---------- */
function hesapSaat(h) {
  const L = [...saatler(h)];
  (function c() {
    ac(bas('Paylaşım saatleri', `<span class="hs">${yz(h, 'm')}<span>${esc(H(h).ad)}</span></span>`) + '<p class="s">“Günü hazırla” bu saatleri önerir. İki ya da üç saat eklersen aynı güne daha çok paylaşım koyar.</p>' +
      L.map((s, i) => `<div class="iki">${saatKutu(s, `data-i="${i}" aria-label="${i + 1}. saat"`)}<button class="dg c k" data-x="${i}" ${L.length < 2 ? 'disabled' : ''}>Kaldır</button></div>`).join('') +
      `${L.length < 5 ? '<button class="dg b g" data-y>Saat ekle</button>' : ''}<button class="dg a g" data-k>Kaydet</button>`);
    const oku = () => $$('[data-i]', d).forEach(e => { const s = saatCoz(e.value); if (s) L[e.dataset.i] = s; });
    $$('[data-x]', d).forEach(b => b.onclick = () => { oku(); L.splice(b.dataset.x, 1); c(); });
    const y = $('[data-y]', d); if (y) y.onclick = () => { oku(); L.push('12:30'); c(); };
    $('[data-k]', d).onclick = () => { oku(); yaz({ ...ayar(), saat: { ...ayar().saat, [h]: L.sort() } }); kapat(); tost('Saatler kaydedildi.'); };
  })();
}
document.addEventListener('click', e => {
  const b = e.target.closest('button,a,summary'); if (!b) return; const s = b.dataset;
  if ('kapat' in s) return kapat();
  if ('kop' in s) return kopyala(s.kop).then(o => tost(o ? `${s.ad} kopyalandı.` : 'Kopyalanamadı.'));
  if (s.hesap) { hesapOku(s.hesap); hsp = { h: s.hesap, d: 'l' }; gun = bugun(); sinir = 60; hesapCiz(); if (!plan().some(r => r.h === s.hesap && !bitti(r)) && !$('.gs', d)) { hsp.d = 's'; hesapCiz(); } }
  else if (s.hd2) { hsp.d = s.hd2; sinir = 60; hesapCiz(); }
  else if (s.sekme) { sekme = s.sekme; sinir = 60; ciz(); scrollTo(0, 0); }
  else if (s.gun) { gun = s.gun; ciz(); }
  else if (s.ac) { const r = P.get(s.ac); r.t > Date.now() + 30 * DK && !Object.keys(r.y).length && !b.closest('.sira') ? duzenle(r) : paylasAc(s.ac, 'hemen' in s); }
  else if (s.zaten) { const r = P.get(s.zaten); for (const p of s.zp ? [s.zp] : r.p) if (!tamam(P.get(r.id), p)) isaretle(r.id, p, { d: 'e', t: Date.now() }); if (!s.zp) tost(`${r.ha}: paylaşıldı.`); }
  else if (s.plansil) planSil(s.plansil);
  else if ('elle' in s) { cihaz.elle = cihaz.elle ? 0 : 1; sakla(); ciz(); tost(cihaz.elle ? 'Kapatıldı. Uygulamalarda dokunan artık sensin.' : 'Açıldı.'); }
  else if ('hazirla' in s) hazirla();
  else if ('ekle' in s) ekle();
  else if (s.eh) { const h = s.eh; const git = v => duzenle(bosPlatform(yeniKayit(h, v, uygunSaat(h, gun < bugun() ? bugun() : gun))), 1); D.videolar.some(v => v.h[h] && dosyali(v)) ? sec(h, git) : git(null); }
  else if (s.sec) sc.geri(V(s.sec));
  else if ('kendi' in s) sc.geri(null);
  else if (s.video) videoAc(s.video);
  else if (s.pv) { const g = gun < bugun() ? bugun() : gun; $('video', d)?.pause(); duzenle(bosPlatform(yeniKayit(s.ph, V(s.pv), uygunSaat(s.ph, g))), 1); }
  else if ('sh' in s || 'sd' in s || 'sk' in s) { const f = d.open ? sc : sz; if ('sh' in s) { f.h = s.sh; f.k = ''; if (f.d === 'n') f.d = 's'; if (!d.open && f.h) f.d = f.d === 's' && !kalanSay(f.h) ? 'p' : f.d; } if ('sd' in s) { f.d = s.sd; if (s.sd === 'n') f.k = ''; } if ('sk' in s) f.k = s.sk; sinir = 60; d.open ? secCiz() : ciz(); }
  else if ('daha' in s) { sinir += 120; hsp ? hesapCiz() : ciz(); }
  else if (s.hsaat) hesapSaat(s.hsaat);
  else if ('gecis' in s) gecisAc();
  else if (s.izin) s.izin === 'web' ? webBildirim() : Y.izinIste(s.izin);
  else if ('link' in s) kopyala(`${location.origin}${location.pathname}#k=${anahtar}`).then(o => tost(o ? 'Link kopyalandı. Diğer cihazda aç, kimseyle paylaşma.' : 'Kopyalanamadı.'));
  else if ('dene' in s) Y ? (Y.dene(), tost('10 saniye sonra gelecek.')) : api('/dene', {}).then(y => tost(y.gonderilen ? 'Gönderildi.' : 'Bağlı tarayıcı yok, önce bildirimi aç.'), () => tost('Sunucuya ulaşılamadı.'));
  else if ('tani' in s) tani();
  else if ('yenile' in s) veriYukle(1).then(o => tost(o ? 'Liste güncel.' : 'Liste alınamadı.'));
});
document.addEventListener('focusin', e => { if (e.target.matches('.st')) e.target.select(); });
document.addEventListener('focusout', e => { const k = e.target; if (!k.matches('.st')) return; const s = saatCoz(k.value); if (!s) tost('Saati 2130 ya da 21:30 gibi yaz.'); k.value = s || k.defaultValue; });
document.addEventListener('change', e => { if ('konu' in e.target.dataset) { (d.open ? sc : sz).k = e.target.value; sinir = 60; d.open ? secCiz() : ciz(); } });
document.addEventListener('input', e => {
  if (e.target.matches('.st') && /^\d{4}$/.test(e.target.value)) e.target.value = e.target.value.replace(/(..)/, '$1:');
  if (e.target.id === 'q') { sz.q = e.target.value; clearTimeout(ekranVideo.z); ekranVideo.z = setTimeout(ciz, 150); }
  if (e.target.id === 'sq') { sc.q = e.target.value; clearTimeout(ekranVideo.z); ekranVideo.z = setTimeout(secCiz, 150); }
});

async function veriYukle(zorla) {
  if (!zorla && Date.now() - (veriYukle.t || 0) < 5 * DK) return true;
  try {
    const [v, k] = await Promise.all([fetch('veri.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : Promise.reject(r.status)), fetch('kapak/liste.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}, () => ({}))]);
    D = v; KP = k; VM = new Map(D.videolar.map(x => [x.id, x])); HM = new Map(D.hesaplar.map(x => [x.id, x])); veriYukle.t = Date.now();
    if (Y?.hesaplar && Y.surum() >= 2) Y.hesaplar(JSON.stringify(D.hesaplar.map(h => ({ id: h.id, ad: h.ad, g: { tutar: 'Ya Tutarsa Ai', nur: 'NUR YOLU' }[h.id], k: Object.fromEntries(Object.keys(h.p).map(p => [p, kul(h.id, p).slice(1)])) }))));
    topluKontrol(); listeler(); metinYenile(); igOku(); ciz(); return true;
  } catch (e) { if (!D.hesaplar.length) $('#ana').innerHTML = '<div class="bos"><p>Video listesi alınamadı. İnternet bağlantını kontrol et.</p><button class="dg a" onclick="location.reload()">Yeniden dene</button></div>'; return false; }
}
function donus() {
  if (document.hidden) return;
  esitle(); veriYukle().then(otoBak); if (D.hesaplar.length) igOku(); ciz(); if (gecisAc.acik && !(document.activeElement?.tagName === 'SELECT')) gecisAc();
  const b = cihaz.bek, r = b && P.get(b.id);   // gönderdikten sonra panele dönüldü: hemen kontrol et
  if (r?.y[b.p]?.d === 'g' && Date.now() - r.y[b.p].t < 2 * 36e5) { if (paylasEkrani?.id !== b.id) paylasAc(b.id); else { paylasEkrani.p = b.p; kontrol(r, b.p); } }
}
window.yerelDondu = donus;
document.addEventListener('visibilitychange', donus);
addEventListener('online', esitle);
setInterval(() => { if (!document.hidden) { esitle(); otoBak(); if ('plan takvim'.includes(sekme) && !d.open) ciz(); } }, 30e3);
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => { });
  navigator.serviceWorker.addEventListener('message', e => window.yerelAc(e.data));
}
$('#ana').innerHTML = '<div class="bos"><i class="don"></i><p>Videolar yükleniyor</p></div>';
if (Y && anahtar) Y.bagla(anahtar, API);
await veriYukle(1);
await esitle(); denemeTemizle(); listeler(); metinYenile(); alarmKur(); abone(); hazir = true;
const ilk = (location.search.match(/[?&]p=([\w-]+)/) || [])[1] || yerelBek || (Y && Y.acilan());
if (ilk) { history.replaceState(null, '', location.pathname); window.yerelAc(ilk); } else donus();
