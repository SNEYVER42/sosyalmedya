// Herkese açık profil sayfalarından son gönderiler: [[saniye, adres, metin]]. Panel, sunucu ve uygulama aynı kodu kullanır (Python eşi: merkez_kontrol.py).
export const ADRES = {
  Instagram: u => u.replace(/\/?$/, '/embed/'),
  TikTok: u => u.replace('/@', '/embed/@'),
  YouTube: (u, yt) => 'https://www.youtube.com/feeds/videos.xml?channel_id=' + yt,
};
const coz = s => { try { return JSON.parse(`"${s}"`); } catch { return ''; } };
export const OKU = {
  Instagram: m => m.replace(/\\(.)/gs, '$1').split(/"shortcode":\s*/).slice(1).flatMap(p => {   // sayfa, tırnağı kaçışlı JSON taşır: bir kat açılır
    const k = p.match(/^"([\w-]+)"/), t = p.match(/"taken_at_timestamp":\s*(\d+)/), b = p.match(/"edge_media_to_caption":\{"edges":\[\{"node":\{"text":"((?:[^"\\]|\\.)*)"/);
    return k && t ? [[+t[1], `https://www.instagram.com/reel/${k[1]}/`, b ? coz(b[1]) : '']] : [];
  }),
  TikTok: (m, u) => {
    const i = m.indexOf('"videoList":[');
    return i < 0 ? [] : [...m.slice(i).matchAll(/"id":"(\d{17,})","desc":"((?:[^"\\]|\\.)*)"/g)].map(x => [Number(BigInt(x[1]) >> 32n), `${u}/video/${x[1]}`, coz(x[2])]);
  },
  YouTube: m => [...m.matchAll(/<yt:videoId>([^<]+)<\/yt:videoId>[\s\S]*?<title>([^<]*)<\/title>[\s\S]*?<published>([^<]+)/g)].map(x => [Date.parse(x[3]) / 1000, `https://www.youtube.com/shorts/${x[1]}`, x[2]]),
};
const say = (m, r) => (x => x ? +x[1] : undefined)(m.match(r));
// Aynı sayfalardaki sayılar: takipçi, beğeni ve gönderi numarasına göre izlenme. Instagram sayfası izlenme vermez.
export const OLC = {
  Instagram: m => ({ tk: say(m, /followers_count\\*":\s*(\d+)/), iz: {} }),
  TikTok: m => ({ tk: say(m, /"followerCount":(\d+)/), bg: say(m, /"heart(?:Count)?":(\d+)/), iz: Object.fromEntries(m.slice(Math.max(0, m.indexOf('"videoList":['))).split(/"id":"(?=\d{17,}")/).slice(1).map(x => [x.slice(0, x.indexOf('"')), say(x, /"playCount":(\d+)/)]).filter(x => x[1] !== undefined)) }),
  YouTube: m => ({ iz: Object.fromEntries(m.split('<yt:videoId>').slice(1).map(x => [x.slice(0, x.indexOf('<')), say(x, /<media:statistics views="(\d+)"/)]).filter(x => x[1] !== undefined)) }),
};
// Yayındaki metin plandaki metnin aynısı mı? Boşluk, noktalama ve emoji farkı sayılmaz; kısa metin birebir, uzun metin ilk 40 harfiyle karşılaştırılır (Python eşi: merkez_kontrol.py ayni).
const oz = s => String(s ?? '').replace(/#shorts/gi, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').slice(0, 40);
export const ayni = (a, b) => { a = oz(a); b = oz(b); return a.length > 5 && a === b; };
// Buffer listesi (z) gönderinin saatinden (t) önce okunduysa plan o arada değişmiş olabilir: "çıkmadı" denmez, yeni liste beklenir.
export const eskiListe = (z, t) => !!z && Date.parse(z) < t;
// Bildirim başlığı. yk: Buffer'dan çıkmamış video (Buffer'ın hata yazısı ya da boş), oz: günün özeti
export const bildirim = r => r.oz ? r.ha : r.yk !== undefined ? `${r.ha}: ${r.p.join(', ')} çıkmadı` : `${r.ha}: paylaşım zamanı`;
