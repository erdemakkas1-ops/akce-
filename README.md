# Akçe Mimarlık — tanıtım sitesi

Tek sayfalık demo: Akçe Mimarlık (@akcemimarlik), İstanbul, iç mekân tasarımı ve uygulama.
Derleme adımı yok: `index.html`, `css/`, `js/`, `fonts/`, `img/` ve `favicon.svg` sitenin tamamı.

Yerelde: bu klasörde `python3 -m http.server 5540`, sonra http://localhost:5540.

## İçerik kaynağı

- Metinler: firmanın Instagram profili (bio, öne çıkanlar: Kurulum/Atölye, Mağaza/Mobilya, Banyo, Mutfak) ve paylaşımları.
- Proje fotoğrafları: profil ekran görüntüsünden kesilmiş, düşük çözünürlüklü (~356 px). Yapay zekâ ile
  büyütülmedi; canlıya çıkmadan önce firmadan orijinal dosyaları isteyin.
- Üretilmiş (yapay zekâ) görsel yok.

## Canlıya çıkmadan önce

- Telefon / WhatsApp, e-posta, adres, kurucu adları, vektör logo, tam çözünürlüklü fotoğraflar.
- Hizmet listesi ve süreç adımlarının firmaca onaylanması.

## Giriş filmi ve mutfak aracı

- **Giriş filmi** (`js/showroom.js`, `js/film.js`): boş bir beton mekânın 12 sahnede (fikir, ölçü, tasarım, kaplama,
  çelik iskelet, ahşap, özel dolap, mobilya, mermer, ışık, kamera turu, final) premium showroom'a dönüşümü.
  three.js sahnesidir; video ve yapay zekâ görseli yoktur. Tek saat scroll konumudur: ilerleme film zamanına çevrilir,
  oynatma noktası zamana bağlı yumuşatılır, her parça, kamera ve metin film zamanının saf fonksiyonudur, bu yüzden
  geri kaydırma kareleri birebir tersine oynatır. Sahne yalnızca ekranda ve hareket ederken çizilir; çözünürlük
  cihaza göre uyarlanır (`js/gfx.js`); azaltılmış hareket tercihinde tek final karesi gösterilir.
- **Mutfak aracı** (`js/kitchen.js`, bölüm `#tasarla`): düz / L / U / ada yerleşimleri 60 cm modüllerden kurulur.
  Kapak, gövde, tezgâh ve kulp ayrı PBR malzemelerdir; renk, kapak türü, tezgâh, kulp ve ışık yeniden kurmadan,
  kamerayı sıfırlamadan uygulanır. Geometri yalnızca model, çerçeveli kapak veya kulpsuz kapak değişince yeniden kurulur.
  Sürükleme, tekerlek, iki parmakla yakınlaştırma, ok tuşları ve + / − düğmeleri çalışır; WebGL yoksa seçimler ve
  mesaj yine çalışır. "Bu mutfağı Instagram'dan gönder" seçimleri panoya kopyalar ve Instagram mesajını açar.
- Ortak yardımcılar: `js/gfx.js` (dokular, ortam ışığı, yuvarlatılmış kutu, uyarlanabilir çözünürlük).
- Görsel varlık planı ve olası kare sekansı için: `docs/GORSEL-URETIM.md`.
