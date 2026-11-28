# Akçe Mimarlık — tanıtım sitesi

Tek sayfalık demo: Akçe Mimarlık (@akcemimarlik), İstanbul, iç mekân tasarımı ve uygulama.
Derleme adımı yok: `index.html`, `css/`, `js/`, `fonts/`, `img/` ve `favicon.svg` sitenin tamamı.

Yerelde: bu klasörde `python3 -m http.server 5540`, sonra http://localhost:5540.

## İçerik kaynağı

- Metinler: firmanın Instagram profili (bio, öne çıkanlar: Kurulum/Atölye, Mağaza/Mobilya, Banyo, Mutfak) ve paylaşımları.
- Proje fotoğrafları: profil ekran görüntüsünden kesilmiş, düşük çözünürlüklü (~356 px). Yapay zekâ ile
  büyütülmedi; canlıya çıkmadan önce firmadan orijinal dosyaları isteyin.
- Üretilmiş (yapay zekâ) görsel yok.
- Giriş (`js/film.js`) kaydırmaya bağlı 3D sahnedir: sistem altın plan çizgisi olarak belirir, yükselir, ahşabını alır ve ışıkları yanar. "Sistemini tasarla" (`js/tasarla.js`) aynı 3D yapıyı (`js/wall3d.js`, three.js r158, `js/vendor/`) sürükleyerek döndürülebilir olarak gösterir; WebGL yoksa ölçekli ön görünüş çizimine döner. Seçim Instagram DM ile gönderilir.

## Canlıya çıkmadan önce

- Telefon / WhatsApp, e-posta, adres, kurucu adları, vektör logo, tam çözünürlüklü fotoğraflar.
- Hizmet listesi ve süreç adımlarının firmaca onaylanması.
