# Sosyal Medya

Tüm hesapların paylaşım durumu: https://sneyver42.github.io/sosyalmedya/

- `yayinla.yml` her saat `ozet.py` ile özeti üretir ve siteyi yayınlar. Elle güncellenmez.
- Veriler diğer depoların plan dosyalarından okunur; Buffer'a dokunulmaz.
- Yeni hesap: `ozet.py` içinde `ADRES` ve `topla()`, gerekirse `yayinla.yml` depo listesi.

## İzlenmeler (izlenme.html)

- Her video deposundaki `izlenme-topla.yml` günde bir `topla.py`'yi çalıştırır, Buffer izlenmelerini `paylasim/izlenme_ham*.json`'a yazar.
- `yayinla.yml` saatte bir `izlenme.py` ile bunları video video birleştirir (`izlenme.json`), geçmişi `gecmis.json`'da 40 gün tutar. Artış = son ölçüm ile önceki günün ölçümü.
- Yeni hesap: `izlenme.py` içinde `KAYNAK` ve `planlar()`, hesabın deposuna `izlenme-topla.yml`.
