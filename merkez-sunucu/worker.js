// Paylaşım Merkezi sunucusu: ortak plan (telefon, PC), saatinde bildirim, "yayınlandı mı" kontrolü. Hesap şifresi ya da platform anahtarı tutmaz.
import { DurableObject } from 'cloudflare:workers';
import { ADRES, OKU } from '../merkez/oku.mjs';

const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const json = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: { 'content-type': 'application/json' } });
const TEKRAR = 30 * 6e4, EN_COK = 2;   // paylaşılmadıysa 30 dakika sonra bir kez daha hatırlatır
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
    this.sql.exec('create table if not exists kayit(id text primary key, v text, z integer, s integer); create table if not exists abone(u text primary key); create table if not exists bil(id text primary key, t integer, n integer, son integer); create table if not exists ayar(k text primary key, v text)');
  }
  hepsi(ek = '', ...a) { return this.sql.exec('select v from kayit ' + ek, ...a).toArray().map(x => JSON.parse(x.v)); }
  plan() { return this.hepsi("where id<>'ayar'").filter(r => !bitti(r)); }

  async fetch(r) {
    const yol = new URL(r.url).pathname;
    if (yol === '/esitle' && r.method === 'POST') return json(await this.esitle(await r.json()));
    if (yol === '/alarm') {   // Android uygulaması arka planda okur
      const an = Date.now();
      return json(this.plan().filter(x => x.t > an - 36e5 && x.t < an + 7 * 864e5).map(({ id, t, b, ha, u, v }) => ({ id, t, b, ha, u, v })));
    }
    if (yol === '/zamani') return json(this.plan().filter(x => x.t <= Date.now() + 6e4 && x.t > Date.now() - TEKRAR * EN_COK).map(({ id, t, b, ha, v }) => ({ id, t, b, ha, v })));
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

  async kur() {   // sıradaki bildirimin alarmı
    const an = Date.now(), bil = new Map(this.sql.exec('select * from bil').toArray().map(x => [x.id, x]));
    let en = Infinity;
    for (const r of this.plan()) {
      const b = bil.get(r.id), yeni = !b || b.t !== r.t;   // saati değişen kayıt yeniden bildirilir
      if (yeni ? r.t > an - TEKRAR : b.n < EN_COK) en = Math.min(en, yeni ? r.t : b.son + TEKRAR);
    }
    if (en < Infinity) await this.ctx.storage.setAlarm(Math.max(en, an + 500)); else await this.ctx.storage.deleteAlarm();
  }

  async alarm() {
    const an = Date.now(); let var_ = false;
    for (const r of this.plan()) {
      if (r.t > an + 1000 || r.t < an - TEKRAR * EN_COK) continue;
      const b = this.sql.exec('select * from bil where id=?', r.id).toArray()[0], yeni = !b || b.t !== r.t;
      if (yeni || b.n < EN_COK && b.son + TEKRAR <= an + 1000) {
        this.sql.exec('insert or replace into bil values(?,?,?,?)', r.id, r.t, yeni ? 1 : b.n + 1, an); var_ = true;
      }
    }
    if (var_) await this.bildir();
    await this.kur();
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
    const r = await fetch(ADRES[s](u, yt), { headers: { 'accept-language': 'tr' } });
    return json({ d: r.status, L: OKU[s](await r.text(), u) });
  }
}
