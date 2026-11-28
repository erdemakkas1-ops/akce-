# Akçe Mimarlık · Görsel varlık planı (isteğe bağlı foto-gerçekçi sekans)

**Durum.** Sitedeki scroll filmi **kodla üretilmiş 3D sahnedir** (three.js, `js/showroom.js`). Hiçbir yapay zekâ görseli
yoktur ve hiçbir görsel üretilmemiştir. Bu belge, ileride 3D sahnenin yerine (ya da yanına) gerçekten foto-gerçekçi
bir WebP/AVIF kare sekansı konulmak istenirse neyin üretileceğini tanımlar. Higgsfield bağlantısı bu oturumda yalnızca
mevcut medyayı listeliyor, görsel üretemiyor; Gemini erişimi yok. Bu yüzden üretim yapılmadı.

## Neden şimdilik 3D sahne
Kare sekansı ancak tüm kareler **aynı kamera, aynı geometri, aynı malzeme** ile tutarlıysa çalışır. Yapay zekâ
görsel üreticileri kareler arasında geometriyi kaydırır; bu da scroll'da titreme ve "yapay" his yaratır. Kod sahnesi
bu tutarlılığı garanti eder ve ileri-geri kaydırmada piksel düzeyinde birebir aynı kareyi verir (test edildi).

## Sabit kural (tüm kareler için)
- Tek kamera: 24 mm eşdeğer lens, göz hizası 1,40 m, sabit tripod; yalnızca S11'de planlı hareket.
- Mekân: 9,0 × 8,1 m, tavan 3,2 m, sol duvarda 2,8 × 1,8 m pencere, arka duvarda meşe çıta panel (3,1 m), sağda travertin.
- Yerleşim (plan, metre): konsol `(-1.85, -2.62)` 2,9 × 0,45 · raf ünitesi `(1.8, -2.7)` 3,0 × 0,38 · ada `(1.0, 0.9)` 2,4 × 1,0 ·
  koltuk `(-2.4, 2.3)` · sehpa `(-2.4, 3.55)` · halı `(-2.4, 3.1)`.
- Işık: gündüz pencere ışığı 5600 K → akşam 3000 K sıcak mimari aydınlatma. Malzeme: mat siyah metal, doğal meşe ve ceviz, traverten, beyaz mermer, fırçalanmış pirinç.
- Çıktı: 3840 × 2160 kaynak, dağıtım 1920 × 1080 AVIF (q 55) + WebP yedek; mobil 1080 × 1920 ayrı kırpma.

## Dosya adı standardı
`akce-film-s{NN}-{slug}-f{KKK}.{avif|webp}` · örnek: `akce-film-s05-konstruksiyon-f012.avif`
Mobil: `…-m.avif`. Başlangıç/bitiş referansları: `…-f000` ve `…-fSON`. Kare numarası sahne içinde 000'dan başlar.

## Sahneler, referans kareleri ve istemler
Her sahne için **başlangıç (A)** ve **bitiş (B)** referansı ve gereken ara kareler. Sahne N'nin B karesi, N+1'in A karesidir.

| # | Sahne | Metin | A → B | Ara kare |
|---|-------|-------|-------|----------|
| 01 | Başlangıç | Her şey bir fikirle başlar. | boş beton → aynı | 0 |
| 02 | Ölçülendirme | Ölçüyoruz. | boş → zeminde altın ölçü çizgileri | 8 |
| 03 | Mimari tasarım | Tasarlıyoruz. | çizgiler → mobilya tel kafesleri | 10 |
| 04 | Mekânın şekillenmesi | Mekânı şekillendiriyoruz. | tel kafes → zemin, duvar, tavan kaplı | 12 |
| 05 | Konstrüksiyon | Üretiyoruz. | kaplı → çelik iskelet monte | 12 |
| 06 | Ahşap işçiliği | Malzemeye karakter katıyoruz. | iskelet → meşe/ceviz paneller yerinde | 10 |
| 07 | Özel üretim | Detayları işliyoruz. | paneller → konsol dolap monte | 8 |
| 08 | Mobilya yerleşimi | Tasarımı hayata geçiriyoruz. | konsol → ada, tabure, koltuk, halı, sehpa | 12 |
| 09 | Premium yüzeyler | Kusursuz uyum. | mobilya → mermer tezgâh, dekoratif paneller, sarkıtlar | 8 |
| 10 | Aydınlatma | Işıkla hayat buluyor. | gündüz → LED'ler sırayla, spotlar, akşam atmosferi | 10 |
| 11 | Sinematik gösterim | Tasarımdan uygulamaya. | geniş → kamera ilerler (koltuk, ada, raf) | 14 |
| 12 | Final | Bir çizgiden, yaşayan bir mekâna. | geniş kompozisyon, logo | 2 |

### İstem şablonu
> Photorealistic architectural visualization, modern luxury showroom, 24 mm lens, eye level 1.4 m, locked-off camera,
> concrete shell with oak slat wall, matte black steel shelving with oak boxes, walnut console with brass handles,
> travertine and white marble, warm 3000 K hidden LED lighting, soft global illumination, Architectural Digest quality,
> no people, no text, no logo. **Scene state:** {sahne durumu}. **Keep identical to reference frame A:** {referans}.

Sahne durumları: S02 "thin gold dimension lines drawn on the bare concrete floor with tick marks" · S03 "gold wireframe outlines of
furniture on bare concrete" · S04 "oak plank floor, oak slat wall, travertine right wall, walnut slatted ceiling, bare" ·
S05 "matte black steel shelving frame, welds glowing orange at the joints" · S06 "oak boxes in the steel frame, walnut wall panels" ·
S07 "walnut console assembled with brass pulls" · S08 "kitchen island, three black stools, boucle sofa, rug, travertine coffee table" ·
S09 "white marble island top and console top, framed travertine panels, three pendant lamps" · S10 "evening, LED strips lit, spots on" ·
S11/S12 "same as S10, camera moves / wide final".

## Yükleme (kare sekansı kullanılırsa)
Tek `<canvas>` üzerinde, scroll konumuna doğrudan bağlı kare seçimi; kontrollü ön yükleme (yakın kareler önce, düşük
çözünürlük önce), mobilde yarı çözünürlük, `prefers-reduced-motion` için tek final karesi. Mevcut `js/film.js`'in `pose(t)`
fonksiyonu kare indeksine çevrilerek bu yapıya bağlanabilir.
