# Sosyal Medya

Tüm hesapların paylaşım durumu: https://sneyver42.github.io/sosyalmedya/

- `yayinla.yml` her saat `ozet.py` ile özeti üretir ve siteyi yayınlar. Elle güncellenmez.
- Veriler diğer depoların plan dosyalarından okunur; Buffer'a dokunulmaz.
- Yeni hesap: `ozet.py` içinde `ADRES` ve `topla()`, gerekirse `yayinla.yml` depo listesi.

## İzlenmeler (izlenme.html)

- Her video deposundaki `izlenme-topla.yml` 3 saatte bir `topla.py`'yi çalıştırır: Buffer planını her seferinde, izlenmeleri 08:00'den sonra günde bir `paylasim/izlenme_ham*.json`'a yazar.
- Kartlardaki otomatik planlama kutusu: `ozet.py` içinde `OTO` ve `otomasyon()` (planlayıcının son zamanlanmış çalışması, Buffer'daki planlı ve hatalı gönderiler). 36 saat çalışmazsa kırmızı olur.
- `yayinla.yml` saatte bir `izlenme.py` ile bunları video video birleştirir (`izlenme.json`), geçmişi `gecmis.json`'da 40 gün tutar. Artış = son ölçüm ile önceki günün ölçümü.
- Buffer'da olmayan hesaplar (Ya Tutarsa, Evin Sesi): TikTok ve YouTube'u `acik.py` herkese açık sayfadan günde bir okur (`izlenme_acik.json`, kapaklar `kapak/`). Instagram'ları Kıpır Kukla'nın Buffer'ından yalnız okunur; o hesaplara paylaşım planlanmaz.
- Yeni hesap: `izlenme.py` içinde `KAYNAK` ve `planlar()`, hesabın deposuna `izlenme-topla.yml`.

## Hesap tablosu (hesaplar.json)

- Ana sayfadaki kapalı “Hesap tablosu” bölümü bu dosyadan okunur; hangi hesap hangi Buffer / TikTok / Instagram / YouTube girişinde. Elle güncellenir.
- Sayfada yapılan değişiklik o tarayıcıda taslak kalır; “Tüm cihazlara kaydet” metni kopyalar ve bu dosyanın GitHub düzenleme sayfasını açar.
- Sayfa herkese açık: şifre ve tam e-posta yazılmaz.
- Platform başına üç bilgi var: giriş, “planı” (Buffer otomatik / Elle paylaşım / YouTube Studio / Sen planlıyorsun) ve “son gün”. Son gün boşsa kendiliğinden gelir: Buffer'da canlı planın aralıksız dolu son günü (`ozet.py` `buffer_gunleri`), elle TikTok'ta hazır video listesinin sonu. YouTube Studio ve “Sen planlıyorsun” tarihleri okunamaz, elle yazılır.
