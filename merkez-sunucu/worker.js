// Paylaşım Merkezi sunucusu: ortak plan (telefon, PC), saatinde bildirim, "yayınlandı mı" kontrolü, çıkmayan video uyarısı, 22:30 özeti. Hesap şifresi ya da platform anahtarı tutmaz.
import { DurableObject } from 'cloudflare:workers';
import { ADRES, OKU, ayni, bildirim, eskiListe } from '../merkez/oku.mjs';

const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const json = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { 'content-type': 'application/json' } });
const TEKRAR = 30 * 6e4, EN_COK = 2;   // paylaşılmadıysa 30 dakika sonra bir kez daha hatırlatır
const DK = 6e4, SA = 60 * DK, TUR = 15 * DK, TR = 3 * SA;   // Türkiye saati bütün yıl UTC+3
const gunu = t => new Date(t + TR).toISOString().slice(0, 10), an_ = (g, s) => Date.parse(`${g}T${s}:00+03:00`);
const metin = (m, p) => m?.[p] ?? m?.[''] ?? '';
const cik = r => ({ id: r.id, t: r.t, b: r.b, ha: r.ha, u: '', v: r.v, bs: bildirim(r), ...(r.oz && { oz: 1 }), ...(r.yk !== undefined && { yk: 1 }) });   // bildirime giden kısım; u boş ki telefon videoyu kendiliğinden indirmesin
export const bitti = r => !!r.sil || r.p.every(p => r.y?.[p] && r.y[p].d !== 'g');

export default {
  async fetch(r, env) {
    const k = r.headers.get('origin'), izin = k === env.SITE || /^http:\/\/localhost(:\d+)?$/.test(k || '') ? k : env.SITE;
    const cors = { 'access-control-allow-origin': izin, 'access-control-allow-headers': 'content-type,x-anahtar', 'access-control-allow-methods': 'GET,POST', 'access-control-max-age': '86400', vary: 'origin' };
    if (r.method === 'OPTIONS') return new Response(null, { headers: cors });
    const o = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(r.headers.get('x-anahtar') || '')))].map(x => x.toString(16).padStart(2, '0')).join('');
    let y;
    if (o !== env.ANAHTAR_OZET) y = json({ hata: 'anahtar' }, 401);
    else try { y = await env.PLAN.get(env.PLAN.idFromName('tek')).fetch(r); } catch (e) { y = json({ hata: String(e.message || e) }, 500); }
    y = new Response(y.body, y);
    for (const [a, b] of Object.entries(cors)) y.headers.set(a, b);
    return y;
  },
};

export class Plan extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('create table if not exists kayit(id text primary key, v text, z integer, s integer); create table if not exists abone(u text primary key); create table if not exists bil(id text primary key, t integer, n integer, son integer); create table if not exists ayar(k text primary key, v text); create table if not exists bak(k text primary key, n integer, t integer)');
  }
  hepsi(ek = '', ...a) { return this.sql.exec('select v from kayit ' + ek, ...a).toArray().map(x => JSON.parse(x.v)); }
  plan() { return this.hepsi("where id<>'ayar'").filter(r => !bitti(r)); }

  async fetch(r) {
    const yol = new URL(r.url).pathname;
    if (!await this.ctx.storage.getAlarm()) await this.kur();   // tur zinciri kopmuşsa yeniden başlar
    if (yol === '/esitle' && r.method === 'POST') return json(await this.esitle(await r.json()));
    if (yol === '/alarm') {   // Android uygulaması arka planda okur
      const an = Date.now(), yeni = +new URL(r.url).searchParams.get('s') >= 6;   // eski sürüm özeti "paylaşım zamanı" diye gösterirdi
      return json([...this.plan().filter(x => x.t > an - 12 * SA && x.t < an + 7 * 864e5), ...(yeni ? [0, 1].map(i => this.ozet(gunu(an + i * 864e5), 1)).filter(x => x.t > an) : [])].map(cik));
    }
    if (yol === '/zamani') return json(await this.zamani());
    if (yol === '/cal') {   // telefon çalmadan hemen önce sorar: hâlâ gerekli mi, ne yazsın
      const id = new URL(r.url).searchParams.get('id') || '';
      if (id.startsWith('ozet-')) { await this.tur(); return json(cik(this.ozet(id.slice(5)))); }
      await this.tur();
      const k = this.hepsi('where id=?', id)[0];
      return json(!k ? {} : bitti(k) ? { yok: 1 } : cik(k));
    }
    if (yol === '/anahtar') return json({ k: (await this.vapid()).acik });
    if (yol === '/abone' && r.method === 'POST') {
      const { u, sil } = await r.json();
      if (!/^https:\/\/[\w.-]+\.(googleapis\.com|mozilla\.com|windows\.com|apple\.com)\//.test(u)) return json({ hata: 'abone' }, 400);
      this.sql.exec(sil ? 'delete from abone where u=?' : 'insert or ignore into abone values(?)', u);
      return json({ tamam: 1 });
    }
    if (yol === '/ertele' && r.method === 'POST') {   // bildirimdeki "30 dk ertele"
      const { id, t } = await r.json(), k = this.plan().find(x => x.id === id);
      return k && Number.isFinite(t) ? json(await this.esitle({ d: [{ ...k, t, z: Math.max(Date.now(), k.z + 1) }], s: 1e15 })) : json({ hata: 'kayıt' }, 404);
    }
    if (yol === '/dene' && r.method === 'POST') return json({ gonderilen: await this.bildir() });
    if (yol === '/son') return this.son(new URL(r.url).searchParams);
    return json({ hata: 'yol' }, 404);
  }

  // Son yazan kazanır (z). s: her değişikliğin sırası; cihaz yalnız kendi görmediklerini alır.
  async esitle({ s = 0, d = [] }) {
    if (!Array.isArray(d) || d.length > 500) throw new Error('liste');
    let n = this.sql.exec('select max(s) m from kayit').one().m || 0;
    for (const r of d) {
      const v = JSON.stringify(r);
      if (typeof r.id !== 'string' || r.id.length > 60 || !Number.isFinite(r.z) || v.length > 2e4 || r.id !== 'ayar' && !(Number.isFinite(r.t) && Array.isArray(r.p) && r.p.length)) throw new Error('kayıt');
      const e = this.sql.exec('select z from kayit where id=?', r.id).toArray()[0];
      if (!e || r.z > e.z) this.sql.exec('insert or replace into kayit values(?,?,?,?)', r.id, v, r.z, ++n);
    }
    if (d.length) await this.kur();
    return { s: n, d: this.hepsi('where s>?', s) };
  }

  async kur() {   // sıradaki uyanma: bildirim ya da 15 dakikalık tur (gece 01:00-08:00 arası tur yok)
    const an = Date.now(), bil = new Map(this.sql.exec('select * from bil').toArray().map(x => [x.id, x]));
    let en = Math.floor(an / TUR + 1) * TUR;
    const s = new Date(en + TR).getUTCHours(); if (s >= 1 && s < 8) en = an_(gunu(en), '08:00');
    for (const r of this.plan()) {
      const b = bil.get(r.id), yeni = !b || b.t !== r.t;   // saati değişen kayıt yeniden bildirilir
      if (yeni ? r.t > an - TEKRAR : b.n < EN_COK) en = Math.min(en, yeni ? r.t : b.son + TEKRAR);
    }
    await this.ctx.storage.setAlarm(Math.max(en, an + 500));
  }

  async alarm() {
    try { await this.tur(); } catch (e) { console.warn('tur', e); }   // sayfalar okunamasa da bildirim gitsin
    const an = Date.now(); let var_ = false;
    for (const r of this.plan()) {
      if (r.t > an + 1000 || r.t < an - TEKRAR * EN_COK) continue;
      const b = this.sql.exec('select * from bil where id=?', r.id).toArray()[0], yeni = !b || b.t !== r.t;
      if (yeni || b.n < EN_COK && b.son + TEKRAR <= an + 1000) {
        this.sql.exec('insert or replace into bil values(?,?,?,?)', r.id, r.t, yeni ? 1 : b.n + 1, an); var_ = true;
      }
    }
    const o = this.ozet(gunu(an));
    if (an >= o.t && an < o.t + SA && this.sql.exec('select n from bak where k=?', o.id).toArray().length === 0) { this.sql.exec('insert into bak values(?,1,?)', o.id, an); var_ = true; }
    if (var_) await this.bildir();
    await this.kur();
  }

  async zamani() {
    const an = Date.now(), o = this.ozet(gunu(an));
    return [...this.plan().filter(x => x.t <= an + DK && x.t > an - TEKRAR * EN_COK), ...(an >= o.t && an < o.t + 10 * DK ? [o] : [])].map(cik);
  }

  // GitHub'ın saatte bir hazırladığı kısa liste (merkez.py gercek): Buffer'da ne planlı, ne çıktı. İnmezse son hali kullanılır.
  async durum() {
    if (this.D && Date.now() - this.Dz < 5 * DK) return this.D;
    try {
      const r = await fetch(this.env.SITE + '/sosyalmedya/merkez/durum.json', { signal: AbortSignal.timeout(5000) });
      if (!r.ok) throw new Error(r.status);
      this.D = await r.json();
      this.sql.exec("insert or replace into ayar values('durum',?)", JSON.stringify(this.D));
    } catch { this.D ||= JSON.parse(this.sql.exec("select v from ayar where k='durum'").toArray()[0]?.v || '{"z":"","h":{},"bk":[],"v":{},"cik":[]}'); }
    this.Dz = Date.now();
    return this.D;
  }
  async sayfa(s, u, yt) {
    const r = await fetch(ADRES[s](u, yt), { headers: { 'accept-language': 'tr' }, signal: AbortSignal.timeout(6000) });
    return { d: r.status, L: OKU[s](await r.text(), u) };
  }

  // Hesapların herkese açık sayfalarına bakar: uygulama dışında paylaşılan kayıt işaretlenir, Buffer'dan çıkmamış video "şimdi paylaş" kaydına döner.
  tur() { return this.turda ||= this.turYap().finally(() => { this.turda = null; }); }
  async turYap() {
    const D = await this.durum(), an = Date.now(), P = new Map();
    const oku = (h, p) => {
      const k = h + '|' + p, x = D.h[h];
      if (!P.has(k)) P.set(k, x?.p[p] ? this.sayfa(p, x.p[p].replace(/\/(shorts\/?)?$/, ''), x.yt || '').then(y => y.L, () => []) : Promise.resolve([]));
      return P.get(k);
    };
    const yakin = this.plan().filter(r => r.t < an + 25 * DK && r.t > an - 12 * SA);
    const bk = D.bk.map(([v, h, p, t, d, n, z]) => ({ v, h, p, t: Date.parse(t + ':00+03:00'), d, n, z, k: `${v}|${h}|${p}|${t}` })).filter(x => x.d !== 'sent' && (x.d === 'error' || !eskiListe(x.z, x.t)) && x.t < an - 15 * DK && x.t > an - 24 * SA && !(this.sql.exec('select n from bak where k=?', x.k).toArray()[0]?.n < 0));
    await Promise.all([...yakin.flatMap(r => r.p.filter(p => !r.y?.[p] || r.y[p].d === 'g').map(p => oku(r.h, p))), ...bk.map(x => oku(x.h, x.p))]);

    const kul = new Set(this.hepsi("where id<>'ayar'").flatMap(r => Object.values(r.y || {}).map(y => y.u).filter(Boolean))), ayniMi = (m, yb, p, x) => ayni(m, x[2]) || p === 'YouTube' && ayni(yb, x[2]), yaz = [];
    for (const r of yakin) {
      const y = { ...r.y }; let de = 0;
      for (const p of r.p) if (!y[p] || y[p].d === 'g') {
        const L = (await oku(r.h, p)).filter(x => !kul.has(x[1])).sort((a, b) => a[0] - b[0]), t0 = y[p]?.t;
        const x = L.find(x => ayniMi(metin(r.m, p), r.yb || r.b, p, x) && x[0] * 1000 > (t0 || r.t - 3 * 864e5) - DK) || t0 && L.find(x => x[0] * 1000 >= t0 - DK && x[0] * 1000 < t0 + 6 * SA);
        if (x) { y[p] = { d: 'v', t: x[0] * 1000, u: x[1] }; kul.add(x[1]); de = 1; }
      }
      if (de) yaz.push({ ...r, y, z: Math.max(an, r.z + 1) });
    }

    const N = this.hepsi("where id<>'ayar'");
    // Yanlış uyarı: Buffer listesi uyarıdan sonra yenilendi ve video artık orada yok (plan değişmiş) ya da çıkmış
    for (const r of N) if (r.id.startsWith('yok-') && !bitti(r) && !Object.keys(r.y || {}).length && r.t > an - 24 * SA && !eskiListe(D.bz?.[r.h] || '2000-01-01', r.t) &&
      !D.bk.some(([v, h, p, , d]) => v === r.v && h === r.h && r.p.includes(p) && d !== 'sent')) yaz.push({ ...r, sil: 1, z: Math.max(an, r.z + 1) });
    for (const e of bk) {
      const L = await oku(e.h, e.p), v = D.v[e.v]; if (!v || !L.length) continue;   // sayfa okunamadıysa bilinmiyor demektir, uyarı yok
      const m = metin({ ...v.m, ...v.mh?.[e.h] }, e.p), x = L.find(x => ayniMi(m, v.yb || v.b, e.p, x) && x[0] * 1000 > e.t - 36 * SA) || e.d !== 'error' && L.find(x => !kul.has(x[1]) && Math.abs(x[0] * 1000 - e.t) < 12 * DK);
      const b = this.sql.exec('select n,t from bak where k=?', e.k).toArray()[0], yeni = !b || an - b.t > 10 * DK, n = (b?.n || 0) + yeni, id = `yok-${e.v}-${e.h}-${e.p}`.slice(-60);
      const planda = N.some(r => r.id === id || r.v === e.v && r.h === e.h && r.p.includes(e.p) && !r.sil);
      const uyar = !x && !planda && (e.d === 'error' || n > 2 && an > e.t + 40 * DK);   // Buffer hata dediyse hemen, demediyse 40 dakika ve üç bakıştan sonra
      this.sql.exec('insert or replace into bak values(?,?,?)', e.k, x || planda || uyar ? -1 : n, yeni ? an : b.t);
      if (!uyar) continue;
      const s = new Date(an + TR).getUTCHours(), t = s >= 9 && s < 23 ? an : an_(gunu(s < 9 ? an : an + 864e5), '10:00');
      yaz.push({ id, h: e.h, ha: D.h[e.h].ad, v: e.v, b: v.b, u: v.u || '', t, kz: 0, p: [e.p], y: {}, m: { '': m }, ...(v.yb && { yb: v.yb }), yk: e.n || '', z: an });
    }
    this.sql.exec('delete from bak where t<?', an - 5 * 864e5);
    if (yaz.length) await this.esitle({ d: yaz, s: 1e15 });
  }

  // Günün özeti (22:30). bos: telefon alarmı için yalnız saati ve genel yazısı
  ozet(g, bos) {
    const o = { id: 'ozet-' + g, t: an_(g, '22:30'), ha: 'Günün özeti', b: 'Bugün çıkanlara ve izlenmelere bak.', u: '', v: '', oz: 1 };
    if (bos) return o;
    const D = this.D || { cik: [], z: '' }, K = this.hepsi("where id<>'ayar'").filter(r => !r.sil && gunu(r.t) === g), C = new Set(D.z.slice(0, 10) === g ? D.cik.map(([v, h, p]) => `${v}|${h}|${p}`) : []);
    for (const r of K) for (const p of r.p) if (r.y?.[p] && r.y[p].d !== 'g') C.add(`${r.v || r.id}|${r.h}|${p}`);
    const kalan = K.filter(r => !bitti(r)), iz = new Map((D.z.slice(0, 10) === g ? D.cik : []).map(([v, h, , b, n]) => [v + h, [n, b]])), top = [...iz.values()].reduce((a, x) => a + x[0], 0), en = [...iz.values()].sort((a, b) => b[0] - a[0])[0];
    o.b = [`${C.size} paylaşım çıktı`, kalan.length ? `${kalan.length} bekliyor: ${[...new Set(kalan.map(r => r.ha))].join(', ')}` : 'eksik yok'].join(', ') + '.' + (top ? ` Bugünküler ${top.toLocaleString('tr-TR')} izlendi, en çok “${en[1]}”.` : '');
    return o;
  }

  async vapid() {
    if (this.vk) return this.vk;
    let k = this.sql.exec("select v from ayar where k='vapid'").toArray()[0]?.v;
    if (!k) {
      const c = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      k = JSON.stringify({ g: await crypto.subtle.exportKey('jwk', c.privateKey), acik: b64(await crypto.subtle.exportKey('raw', c.publicKey)) });
      this.sql.exec("insert into ayar values('vapid',?)", k);
    }
    k = JSON.parse(k);
    return this.vk = { acik: k.acik, gizli: await crypto.subtle.importKey('jwk', k.g, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']) };
  }

  // İçeriksiz bildirim: tarayıcıdaki sw.js uyanınca ne göstereceğini /zamani'dan okur, böylece içerik şifrelemesi gerekmez.
  async bildir() {
    const { acik, gizli } = await this.vapid(), y = x => b64(new TextEncoder().encode(JSON.stringify(x)));
    const L = this.sql.exec('select u from abone').toArray();
    const S = await Promise.allSettled(L.map(async ({ u }) => {
      const g = y({ typ: 'JWT', alg: 'ES256' }) + '.' + y({ aud: new URL(u).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: this.env.SITE });
      const r = await fetch(u, { method: 'POST', headers: { TTL: '3600', Urgency: 'high', Authorization: `vapid t=${g}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, gizli, new TextEncoder().encode(g)))}, k=${acik}` } });
      if (r.status === 404 || r.status === 410) this.sql.exec('delete from abone where u=?', u);
      if (!r.ok) throw new Error(r.status);
    }));
    return S.filter(x => x.status === 'fulfilled').length;
  }

  async son(q) {
    const s = q.get('s'), u = q.get('u') || '', yt = q.get('yt') || '';
    if (!OKU[s] || !/^https:\/\/www\.(instagram|tiktok|youtube)\.com\/@?[\w.%-]+$/.test(u) && !(s === 'YouTube' && /^UC[\w-]{22}$/.test(yt))) return json({ hata: 'adres' }, 400);
    return json(await this.sayfa(s, u, yt));
  }
}
