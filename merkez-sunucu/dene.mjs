import { DatabaseSync } from 'node:sqlite'; import assert from 'node:assert'; import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
// "Çıkmadı" uyarısı denemesi: node merkez-sunucu/dene.mjs
const g = new URL('./.dene.mjs', import.meta.url);
writeFileSync(g, readFileSync(new URL('./worker.js', import.meta.url), 'utf8').replace("import { DurableObject } from 'cloudflare:workers';", 'class DurableObject { constructor(c, e) { this.ctx = c; this.env = e; } }'));
const { Plan } = await import(g); unlinkSync(g);
const iso = t => new Date(t + 108e5).toISOString().slice(0, 16), DK = 6e4, an = Date.now();
async function calis(bk, bz, kayit = []) {
  const db = new DatabaseSync(':memory:'), sql = { exec(q, ...a) { if (!a.length && q.includes(';')) { db.exec(q); return; } const s = db.prepare(q); const r = /^select/i.test(q.trim()) ? s.all(...a) : (s.run(...a), []); return { toArray: () => r, one: () => r[0] }; } };
  const p = new Plan({ storage: { sql, setAlarm() {}, getAlarm: () => 1 } }, {});
  p.durum = async () => ({ z: 'x', h: { bunu: { ad: 'Bunu', p: { Instagram: 'https://www.instagram.com/a/' } } }, bk, bz, v: { ruya: { b: 'Rüya', m: { '': 'İki bin kişi rüyasında gördü' } } }, cik: [] });
  p.sayfa = async () => ({ L: [[an / 1000 - 9999, 'u', 'Mürekkebi dolu kalem yazmıyorsa']] });
  if (kayit.length) await p.esitle({ d: kayit });
  const N = Date.now; for (let i = 0; i < 4; i++) { Date.now = () => an + i * 15 * DK; await p.turYap(); } Date.now = N;
  return p.hepsi().filter(r => r.id.startsWith('yok-') && !r.sil).length;
}
const t = an - 60 * DK, b = z => [['ruya', 'bunu', 'Instagram', iso(t), 'scheduled', '', z]];
const eski = iso(an - 600 * DK) + '+03:00', yeni = iso(an - 5 * DK) + '+03:00', kart = { id: 'yok-ruya-bunu-Instagram', h: 'bunu', v: 'ruya', b: 'Rüya', t: an - 20 * DK, p: ['Instagram'], y: {}, m: { '': 'x' }, yk: '', z: an - 20 * DK };
assert.equal(await calis(b(eski), { bunu: eski }), 0, 'eski liste: uyarı yok');
assert.equal(await calis(b(yeni), { bunu: yeni }), 1, 'taze liste, gerçekten çıkmamış: uyarı');
assert.equal(await calis([], { bunu: yeni }, [kart]), 0, 'yanlış kart silinir');
assert.equal(await calis([], { bunu: eski }, [kart]), 1, 'liste eskiyse kart kalır');
assert.equal(await calis([['ruya', 'bunu', 'Instagram', iso(t), 'error', 'x', eski]], { bunu: eski }), 1, 'Buffer hatası: uyarı');
console.log('5/5 tamam');
