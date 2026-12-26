// Herkese açık profil sayfalarından son gönderiler: [[saniye, adres, metin]]. Panel, sunucu ve uygulama aynı kodu kullanır (Python eşi: merkez_kontrol.py).
export const ADRES = {
  Instagram: u => u.replace(/\/?$/, '/embed/'),
  TikTok: u => u.replace('/@', '/embed/@'),
  YouTube: (u, yt) => 'https://www.youtube.com/feeds/videos.xml?channel_id=' + yt,
};
const coz = s => { try { return JSON.parse(`"${s}"`); } catch { return ''; } };
export const OKU = {
  Instagram: m => m.replace(/\\/g, '').split(/"shortcode":\s*/).slice(1).flatMap(p => {
    const k = p.match(/^"([\w-]+)"/), t = p.match(/"taken_at_timestamp":\s*(\d+)/);
    return k && t ? [[+t[1], `https://www.instagram.com/reel/${k[1]}/`, '']] : [];
  }),
  TikTok: (m, u) => {
    const i = m.indexOf('"videoList":[');
    return i < 0 ? [] : [...m.slice(i).matchAll(/"id":"(\d{17,})","desc":"((?:[^"\\]|\\.)*)"/g)].map(x => [Number(BigInt(x[1]) >> 32n), `${u}/video/${x[1]}`, coz(x[2])]);
  },
  YouTube: m => [...m.matchAll(/<yt:videoId>([^<]+)<\/yt:videoId>[\s\S]*?<title>([^<]*)<\/title>[\s\S]*?<published>([^<]+)/g)].map(x => [Date.parse(x[3]) / 1000, `https://www.youtube.com/shorts/${x[1]}`, x[2]]),
};
