=== Digitallica Flipbook ===
Requires at least: 6.0
Requires PHP: 7.4
Stable tag: 1.2.3
License: GPLv2 or later

PDF'lerden sayfa çevirme efektli flipbook üretir. Kendi tam ekran stüdyosu vardır; WordPress arayüzü görünmez.

== Kurulum / güncelleme ==
1. wp-admin > Eklentiler > Yeni Ekle > Eklenti Yükle > eklenti ZIP dosyası (içinde digitallica-flipbook klasörü) > Şimdi Kur.
2. Eklenti zaten kuruluysa "Mevcut eklentiyi yüklenenle değiştir" seçeneğini onaylayın. Mevcut flipbooklar ve linkleri korunur.
3. Ayarlar > Kalıcı Bağlantılar "Düz" olmamalıdır.

== Kullanım ==
* Stüdyo: https://alanadiniz/flipbook-studyo/ (WordPress hesabıyla giriş; dosya yükleme yetkisi gerekir).
* Ana ekran: tüm flipbooklar; aktif/pasif, oluşturulma, son güncelleme, son yayın, görüntülenme, arama, filtre, toplu işlem.
* Editör: link (sayfa, web, dosya, e-posta, telefon), video (YouTube, Vimeo, MP4), ses, büyütülebilir görsel; tüm sayfalara çoğaltma; içindekiler ve görünüm ayarları; PDF'in yeni sürümünü yükleme. Değişiklikler taslağa kaydedilir, "Yayınla" ile herkese açık linke yansır.
* Herkese açık adres: https://alanadiniz/flipbook/<baglanti-adi>/  — embed: ?embed=1, açılış sayfası: ?sayfa=5
* Kısa kod: [flipbook slug="baglanti-adi" height="640" sayfa="1"]
* Paylaş penceresinden HTML5 ZIP ve SCORM 1.2 / 2004 paketi indirilir.

== Teknik notlar ==
* Dosyalar wp-content/uploads/flipbooks/<baglanti-adi>/ altında saklanır. Kaynak PDF, proje dosyası ve taslak klasörü Apache'de dışarıya kapalıdır (.htaccess).
* Pasif flipbookların herkese açık sayfası ve veri dosyası kapatılır; dosyalar silinmez.
* Üçüncü parti kütüphaneler: pdf.js (Apache-2.0), page-flip / StPageFlip (MIT), JSZip (MIT).
