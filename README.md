# Sosyal Medya

Tüm hesapların paylaşım durumu: https://sneyver42.github.io/sosyalmedya/

- `yayinla.yml` her saat `ozet.py` ile özeti üretir ve siteyi yayınlar. Elle güncellenmez.
- Veriler diğer depoların plan dosyalarından okunur; Buffer'a dokunulmaz.
- Yeni hesap: `ozet.py` içinde `ADRES` ve `topla()`, gerekirse `yayinla.yml` depo listesi.

## İzlenmeler (izlenme.html)

- Her video deposundaki `izlenme-topla.yml` 3 saatte bir `topla.py`'yi çalıştırır: Buffer planını her seferinde, izlenmeleri günde iki kez (07:00 ve 20:00; iş erken başlar, `bekle` adımı tam saati bekler) `paylasim/izlenme_ham*.json`'a yazar.
- Kartlardaki otomatik planlama kutusu: `ozet.py` içinde `OTO` ve `otomasyon()` (planlayıcının son zamanlanmış çalışması, Buffer'daki planlı ve hatalı gönderiler). 36 saat çalışmazsa kırmızı olur.
- `yayinla.yml` saatte bir `izlenme.py` ile bunları video video birleştirir (`izlenme.json`), geçmişi `gecmis.json`'da 40 gün tutar. Anahtar `2026-12-25` sabah, `2026-12-25a` akşam. Artış = son ölçüm ile 24 saat önceki aynı yuva.
- Canlı sayı: Buffer izlenmeyi günde bir yeniler. `acik.py` `canli()` TikTok ve son 7 günün Instagram videolarını herkese açık sayfadan da okur (`canli.json`), `izlenme.py` ikisinin büyüğünü alır.
- Takipçiler: `acik.py` `takipciler()` bütün hesapların herkese açık sayfasından okur (`takipci.json`); Instagram `/embed/` sayfasından gelir.
- Haftalık özet: `izlenme.py` `haftalik()` her pazartesi bütün hesaplar ölçülünce `haftalik.json`'a ekler.
- Son paylaşımlarda her hesabın altındaki durum satırı (`izlenme.html` `durum()`, veri `bugun.js`): takipçi, kalan video günü (10 günden azsa kırmızı), en çok artan video, son 3 günde çıkmayanlar.
- Buffer'da olmayan hesaplar (Ya Tutarsa, Evin Sesi): TikTok ve YouTube'u `acik.py` herkese açık sayfadan günde iki kez okur (`izlenme_acik.json`, kapaklar `kapak/`). Instagram'ları Kıpır Kukla'nın Buffer'ından yalnız okunur; o hesaplara paylaşım planlanmaz.
- Library of Why (yalnız YouTube, Buffer'da yok): çıkan videolar aynı yoldan kendiliğinden gelir. YouTube Studio'da yeni video planlanınca `merkez-ek.json` içindeki `why` listesine (y, b, t) ve `hesaplar.json`'daki "YouTube son gün"e yazılır.
- Yeni hesap: `izlenme.py` içinde `KAYNAK` ve `planlar()`, hesabın deposuna `izlenme-topla.yml`.

## Hesap tablosu (hesaplar.json)

- Ana sayfadaki kapalı “Hesap tablosu” bölümü bu dosyadan okunur; hangi hesap hangi Buffer / TikTok / Instagram / YouTube girişinde. Elle güncellenir.
- Sayfada yapılan değişiklik o tarayıcıda taslak kalır; “Tüm cihazlara kaydet” metni kopyalar ve bu dosyanın GitHub düzenleme sayfasını açar.
- Sayfa herkese açık: şifre ve tam e-posta yazılmaz.
- Platform başına üç bilgi var: giriş, “planı” (Buffer otomatik / Elle paylaşım / YouTube Studio / Sen planlıyorsun) ve “son gün”. Son gün boşsa kendiliğinden gelir: Buffer'da canlı planın aralıksız dolu son günü (`ozet.py` `buffer_gunleri`), elle TikTok'ta hazır video listesinin sonu. YouTube Studio ve “Sen planlıyorsun” tarihleri okunamaz, elle yazılır.

## 3D stiller (stiller/)

- https://sneyver42.github.io/sosyalmedya/stiller/ : 630 C++ stilinin 5 sn'lik örnekleri (petergpt/cpp-3d-styles, MIT). Dosyalar `stiller` dalında (~96 MB); `yayinla.yml` siteye ekler.

## Paylaşım Merkezi (merkez/)

Bütün hesapların elle paylaşım paneli: https://sneyver42.github.io/sosyalmedya/merkez/ (Buffer kullanmaz, paylaşımı kullanıcı kendi telefonundan yapar).

- `merkez/`: panel. `uygulama.js` ekranlar, `oku.mjs` herkese açık profil sayfası okuyucusu (sunucu da kullanır), `sw.js` çevrimdışı ve tarayıcı bildirimi.
- `merkez.py`: video listesi, hangi hesapta ne zaman çıktı, metin, konu -> `merkez/veri.json`. `yayinla.yml` her saat üretir. `gercek()` plandaki niyeti yayında görülenle ve Buffer'ın hatalarıyla düzeltir, kısa hali `merkez/durum.json` olur (sunucu okur).
- `merkez_kontrol.py`: 20 profilin son gönderileri -> `merkez-son.json`; panel "gerçekten yayınlandı mı" kontrolünü bununla da yapar.
- `merkez_kapak.py`: videodan 3 kare; kapaklar `merkez-kapak` dalında, yeni video gelince kendiliğinden üretilir.
- `merkez-sunucu/`: Cloudflare Worker (paylasim-merkezi.sneyver42.workers.dev): ortak plan, tarayıcı bildirimi. 15 dakikada bir `turYap()`: profilleri metniyle okur, uygulama dışında paylaşılanı işaretler (bildirim gitmez), Buffer'dan çıkmayanı `yok-...` kaydına çevirir ("çıkmadı" bildirimi); 22:30'da günün özeti. `merkez-sunucu.yml` yayınlar (secret `CLOUDFLARE_API_TOKEN`). Panel anahtarının yalnız özeti `wrangler.toml`'da; anahtarın kendisi hiçbir depoda yok, kullanıcıdaki bağlantı linkindedir (kaybolursa yeni anahtar üretip özetini değiştir).
- `merkez-android/`: Android uygulaması. `yap.sh` imzasız APK üretir; imza anahtarı hiçbir depoda yok (kullanıcıda). Yeni sürüm: `surum.txt`'yi artır, derle, imzala, `merkez/paylasim-merkezi.apk` olarak koy.
- `merkez-ek.json`: yayın planında olmayan ama paylaşılabilir videolar (`once`: bu günden önce önerilmez) ve YouTube Studio'da planlı uzun bölümler.
- `merkez-metin.json`: depolardan toplanan hazır metinler. `r` = randomania-videos dosyaları (`m` ortak metin, `r` Randomania'nın kendi metni, `yb` YouTube başlığı), `evin` ve `tutar` = dosyası depoda olmayan bölümler. Sırası: `insta_metin.json`, `queue.json`, bu dosya, plan betiklerinin kalıbı.
- Nur Yolu YouTube metinleri `nur-yolu-videos/tanitim/*-yukleme.md` paketlerinden, elle paylaşılacak TikTok günleri `tiktok-elle.md` ve `animasyontarih-videos/paylasim/tiktok_elle.json` dosyalarından her saat okunur; uygulama bugünün ve sonraki iki günün TikTok'larını plana kendisi ekler.
- Hesap seçimi (`Dokun.java`, sürüm 7; sürüm 10: Instagram ve TikTok'ta önce yapay zekâ etiketi, en son metin yazılır ve yerinde mi diye yeniden bakılır; YouTube listesi ayrı pencerede aranır; sürüm 11: Instagram açıklama kutusu erişilebilirliğe görünmediği için yeri hesaplanıp klavye gibi yazılır (Android 13+), YouTube kitlesi yalnız Kıpır Kukla'da çocuklara özel): erişilebilirlik izniyle uygulamayı açar, profil sekmesine uzun basar, listeden hesabı seçer, açılan profilin adını doğrulayıp videoyu aktarır. Instagram'da profil sekmesine uzun basar; TikTok'ta Profil > üç çizgi > Ayarlar ve gizlilik > Hesap değiştir, YouTube'da profildeki "Hesaplar" düğmesini (yoksa Ayarlar > Hesap değiştir) kullanır. Aktardıktan sonra boş başlık, açıklama ve etiket kutularını doldurur, düzenleme ekranında İleri'ye basar, yapay zekâ etiketini açar ve Paylaş'ta bekler (sürüm 9). Instagram profilinde izlenmeleri okur (`eslestir` son gönderilerle eşler). Paylaş düğmesine basmaz. Olmazsa şerit elle seçime döner; ekran kaydı telefonda kalır, Ayarlar > Hesabı kendisi seçsin ekranından kopyalanır. Aşağıdaki bildirim yolu yalnız bu izin kapalıyken yedektir.
- Hesap geçişi (`Gecis.java`, `Serit.java`): her hesabın son bildiriminin "aç" komutu saklanır, Paylaş'a basınca önce o çalışır (uygulama o hesaba geçer), 6 saniye sonra video aktarılır. Telefon yeniden başlayınca bildirimler yeniden toplanır.
- Emülatör denemesi: `merkez-deneme` dalı (`test/dene.py`).
- `topla.py`: elle paylaşılmış video Buffer sırasında duruyorsa o planı siler (`tekrarlar`). YouTube'da elle yüklenenin yalnız başlığı geldiği için orada tanımayabilir.
