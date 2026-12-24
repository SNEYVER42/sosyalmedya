# Sosyal Medya

Tüm hesapların paylaşım durumu: https://sneyver42.github.io/sosyalmedya/

- `yayinla.yml` her saat `ozet.py` ile özeti üretir ve siteyi yayınlar. Elle güncellenmez.
- Veriler diğer depoların plan dosyalarından okunur; Buffer'a dokunulmaz.
- Yeni hesap: `ozet.py` içinde `ADRES` ve `topla()`, gerekirse `yayinla.yml` depo listesi.

## İzlenmeler (izlenme.html)

- Her video deposundaki `izlenme-topla.yml` günde bir `topla.py`'yi çalıştırır, Buffer izlenmelerini `paylasim/izlenme_ham*.json`'a yazar.
- `yayinla.yml` saatte bir `izlenme.py` ile bunları video video birleştirir (`izlenme.json`), geçmişi `gecmis.json`'da 40 gün tutar. Artış = son ölçüm ile önceki günün ölçümü.
- Buffer'da olmayan hesaplar (Ya Tutarsa, Evin Sesi): TikTok ve YouTube'u `acik.py` herkese açık sayfadan günde bir okur (`izlenme_acik.json`, kapaklar `kapak/`). Instagram girişsiz okunamıyor; hesap Kıpır Kukla'nın Buffer'ına bağlanınca kendiliğinden eklenir.
- Yeni hesap: `izlenme.py` içinde `KAYNAK` ve `planlar()`, hesabın deposuna `izlenme-topla.yml`.

## Hesap tablosu (hesaplar.json)

- Ana sayfadaki kapalı “Hesap tablosu” bölümü bu dosyadan okunur; hangi hesap hangi Buffer / TikTok / Instagram / YouTube girişinde. Elle güncellenir.
- Sayfada yapılan değişiklik o tarayıcıda taslak kalır; “Tüm cihazlara kaydet” metni kopyalar ve bu dosyanın GitHub düzenleme sayfasını açar.
- Sayfa herkese açık: şifre ve tam e-posta yazılmaz.
