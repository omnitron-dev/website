---
id: "tr/foundations/composition"
slug: "/tr/docs/foundations/composition"
title: "Bileşim ve derleme sınırları"
description: "Önce küçük temel yapıları seçin; ardından aktarım katmanlarını, kullanıcı arayüzlerini ve altyapıyı bilinçli olarak ekleyin."
locale: "tr"
canonicalId: "foundations/composition"
canonicalSha256: "d544ffbebc48c110"
---

# Bileşim ve derleme sınırları {#composition-and-build-boundaries}

Paketleri sorumluluklarına göre seçin. Paylaşılan bir alan politikası sunucu
konteyneri olmadan çalışabilmelidir; bir tarayıcı bileşeni veritabanı veya JWT
kodunu içe aktarmamalıdır. Uygulama kataloglarını, iş değişmezlerini ve veri
sahipliğini uygulamada tutun. Çerçeve bağdaştırıcılarını yalnızca ihtiyaç duyan
sınıra ekleyin.

| İhtiyaç | En küçük ilgili yüzey | Gerektiğinde ekleyin |
| --- | --- | --- |
| Roller ve izin kararları | `@omnitron-dev/access` | Platform ön ayarı, oturum doğrulayıcı, kaynak bağdaştırıcıları |
| Tarayıcı RPC'si | `@omnitron-dev/netron-browser/client` | React bağlamaları ve geliştirici araçları |
| React arayüz temel yapıları | `@omnitron-dev/prism/ui` | Haritalar, düzenleyiciler, bilgi grafikleri ve bunların CSS giriş noktaları |
| Servis süreci ve DI | `@omnitron-dev/titan/application` | Kimlik doğrulama, veritabanı, önbellek ve diğer modüller |
| Nesne baytları | `@omnitron-dev/titan-storage` | Uygulama üst verileri, kotalar, sahiplik ve paylaşım |
| Süreç denetimi | `@omnitron-dev/omnitron` | Dağıtım, telemetri ve operasyonel iş akışları |

## Politikayı taşınabilir tutun {#keep-policy-portable}

Rol tanımını ve izin kataloğunu paylaşılan bir uygulama paketine yerleştirin.
Sunucu bunu zorunluluk denetimi için, kullanıcı arayüzü ise sunabileceği eylemler
için kullanır. Token üreticisi ve doğrulayıcısı aynı genişletmeyi kullanır.
Bağımsız yeteneklerin tek bir merdivene dönüşmemesi için rütbeyi kalıtımdan
ayırın. [Erişim politikası kılavuzu](../auth/access-policy.md) çalıştırılabilir
temel yapıları içerir.

Bağdaştırıcılar, kimliği doğrulanmış bağlamı ve alan durumunu bu politikaya
çevirir. Kiracı izolasyonu, işlem sınırları, önbellek geçersiz kılma ve hata
davranışının sahipliği onlardadır. Başarısız bir arama, yanlışlıkla kısıtlamasız
bir izin kümesi üretmemelidir. Uygulama servis adlarını veya şemalarını çerçeve
varsayılanı haline getirmeyin.

## Pahalı özellikleri bir içe aktarma sınırının arkasında tutun {#keep-expensive-features-behind-an-import-boundary}

Prism UI temel yapılarını `/ui` üzerinden içe aktarın. Bir haritayı, araştırma
düzenleyicisini veya bilgi grafiğini yalnızca o özelliğin kullanıldığı yerde
kendi genel giriş noktasından yükleyin. Stil dosyasını açıkça içe aktarın.
[Prism kılavuzu](../frontend/prism/index.md) ve
[API dizini](../reference/api-index.mdx) desteklenen yolları listeler.

Paylaşılan sözleşmeler için `import type` kullanın. Hem tarayıcı politikasını hem
de Node bağdaştırıcılarını yeniden dışa aktaran paylaşılan bir varil (barrel)
dosyasından kaçının: bu varil dosyasının değerlendirilmesi sunucu kodunu bir
tarayıcı derlemesine çekebilir. Bir paket bildiriminin `exports` alanı desteklenen
sınırdır; kaynak dizini otomatik olarak genel bir içe aktarma yolu değildir.

## Yapıtı doğrulayın {#verify-the-artifact}

Tür denetimi tür uyumluluğunu kanıtlar. Ayrıca gerçek tarayıcı ve sunucu giriş
noktalarını derleyin, bunlara katkıda bulunan modülleri inceleyin ve paketlenmiş
paketi tüketicilerde test edin. İzole test düzeneklerini ve tüm uygulama
parçalarını ayrı ayrı ölçün. Küçük temel yapılar için bir gerileme bütçesi tutun
ve `sideEffects: false` ayarının her tüketicinin paketini garanti ettiğini
varsaymak yerine tree shaking işlemini doğrulayın.

Çerçeve geliştirme sırasında çalışma alanı bağımlılıklarını kullanın. Kayıt
defterine yayınlanmadan önceki bir tüketici için, içerik özetine ve kilit
dosyasına sahip depoya eklenmiş bir paket arşivi makineler arasında
taşınabilirdir. Yerel bir mutlak sembolik bağlantı geliştirme kolaylığı sağlar,
ancak yeniden üretilebilir bir sürüm bağımlılığı değildir.
