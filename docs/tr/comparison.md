---
sidebar_position: 2
id: "tr/comparison"
slug: "/tr/docs/comparison"
title: "Alternatiflerle karşılaştırma"
description: "Omnitron mimarisini mevcut bir uygulamanın gereksinimlerine göre değerlendirin."
locale: "tr"
canonicalId: "comparison"
canonicalSha256: "10ab680a08779cda"
---

# Alternatiflerle karşılaştırma {#vs-alternatives}

Teknoloji yığınlarını karşılaştırmak için uygulamanın gereksinimlerini esas alın. Aşağıdaki
sözleşmeler Omnitron'un kendisini tanımlar; tasarımının kökenini veya başka bir projeyle
tarihsel bir ilişkisini ortaya koymaz. Benzer API'ler bir türetme kanıtı değildir.

Bunlardan birinden geçiş yapıyorsanız mekanik adımlar
[geçiş kılavuzlarında](./titan/migrations) ele alınmaktadır. Bu sayfa ise **uyumluluğu** ele alır.

## Büyük resim {#the-big-picture}

Omnitron farklı sorumluluklar etrafında düzenlenmiştir:

```mermaid
flowchart TB
  Nexus["Nexus: dependency injection"] --> Titan["Titan: modules and lifecycle"]
  Titan --> Services["Application services"]
  Netron["Netron: typed RPC and transports"] --> Services
  Omnitron["Omnitron: supervision and control plane"] --> Titan
  Client["Application clients"] --> Netron
```

Titan sağlayıcıları ve uygulama yaşam döngüsü kancalarını bir araya getirir. Netron,
yapılandırılmış aktarım katmanları üzerinden servis metotlarını dışa açar. Omnitron
uygulama süreçlerini yönetir ve operasyonel API'ler sunar. Bir Titan uygulaması Omnitron daemon'u
olmadan da çalışabilir. Paket sınırları için [mimari](./foundations/architecture.md) sayfasına bakın.

## NestJS ile karşılaştırma {#vs-nestjs}

NestJS kullanan bir uygulamayı değerlendirirken, benzer adlara sahip dekoratörlerin uyumlu olduğunu
varsaymak yerine sözleşmelerini açıkça Titan'a eşleyin.

| Konu | Omnitron sözleşmesi | Geçiş kontrolü |
| --- | --- | --- |
| Bağımlılık enjeksiyonu | Nexus token'ları, sağlayıcılar ve kapsamlar | Sağlayıcı görünürlüğü ve istek bağlamı |
| Uygulama bileşimi | Titan modülleri ve dinamik fabrikalar | Başlatma ve kapatma sırası |
| Servis sunumu | Netron servisleri ve genel metotlar | İstemci sözleşmesi, aktarım katmanı ve kimlik doğrulama |
| Doğrulama | Titan doğrulama dekoratörleri ve şemaları | Girdi/çıktı doğrulaması ve hata dönüşümü |
| Altyapı | İsteğe bağlı [Titan modülleri](./titan/modules) | Gerçek seçenekler, adaptörler ve bağlantı sahipliği |
| Operasyonlar | İsteğe bağlı Omnitron daemon'u | Süreç yapılandırması ve dağıtım gereksinimleri |

Herhangi bir bellek ayak izi veya işlem hacmi sıralaması ima edilmemektedir. Aynı iş yükünü,
uygulamanın kullanacağı bağımlılıklar, aktarım katmanları ve üretim ayarlarıyla ölçün.

### NestJS'i şu durumlarda seçin… {#pick-nestjs-when}

Mevcut davranışı gereksinimleri zaten karşılıyorsa mevcut bir NestJS uygulamasını korumak
bir geçiş ihtiyacını ortadan kaldırabilir. Değiştirme maliyetini tahmin etmeden önce
entegrasyonlarının ve işletim prosedürlerinin envanterini çıkarın.

### Omnitron'u şu durumlarda seçin… {#pick-omnitron-when}

Uygulamanın Titan'ın modül/DI sözleşmelerine, Netron servis modeline veya Omnitron'un
süreç kontrolüne ihtiyacı varsa Titan'ı değerlendirin. Geri kalanını geçirmeden önce
temsili bir uç noktayı ve başlatma/kapatma yolunu test edin.

→ Geçiş: [NestJS'ten geçiş](./titan/migrations/from-nestjs.md)

## tRPC ile karşılaştırma {#vs-trpc}

tRPC kullanan bir proje için servis sözleşmesini ve istemci gereksinimlerini karşılaştırın.
Netron istemcileri paylaşılan TypeScript servis arayüzlerini kullanır; aktarım yapılandırması,
kimlik doğrulama ve serileştirme uygulamanın açık birer parçası olarak kalır.

| Konu | Değerlendirilecek Netron/Titan yolu |
| --- | --- |
| Sözleşme | Paylaşılan servis arayüzleri ve genel metotlar |
| Aktarım katmanları | HTTP, WebSocket, TCP ve Unix uygulamaları; seçilen aktarım katmanında gereken özelliği kontrol edin |
| Akış (Streaming) | Desteklenen akış çağrıları ve iptal davranışı |
| Kimlik doğrulama | Yapılandırılmış Netron kimlik doğrulaması artı uygulama yetkilendirmesi |
| React istemcileri | `netron-react` sağlayıcıları, hook'ları ve sorgu önbelleği |
| Sunucu bileşimi | Tek başına Netron veya Titan tarafından yönetilen servisler |

Bkz. [Netron](./titan/netron.md) ve [React entegrasyonu](./frontend/netron/react.md).
Bunlar mimari seçimlerdir; tRPC API'leriyle uyumluluk iddiası değildir.

### tRPC'yi şu durumlarda seçin… {#pick-trpc-when}

Mevcut bir tRPC uygulaması için, RPC sınırını değiştirmenin somut bir gereksinimi çözüp
çözmediğini değerlendirin. İstemci hook'larını, ara yazılımları (middleware), hata
sözleşmelerini ve abonelikleri geçiş maliyetine dahil edin.

### Omnitron'u şu durumlarda seçin… {#pick-omnitron-when-1}

Servis modeli veya gereken aktarım katmanı uygulamaya uyuyorsa Netron'u değerlendirin.
DI ve yaşam döngüsü yönetimi için Titan'ı ekleyin, ardından uyguladıkları davranışa göre
altyapı modüllerini seçin. Omnitron daemon'u ayrı bir operasyonel seçimdir.

## Fastify / Express / Hono ile karşılaştırma {#vs-fastify--express--hono}

Uygulamanın ihtiyaç duyduğu HTTP sözleşmesini Netron'un servis-metodu sözleşmesiyle
karşılaştırın. Yol odaklı bir API ile bir RPC metot arayüzünün farklı istemci,
kimlik doğrulama ve hata işleme gereksinimleri vardır.

Omnitron bu projelere kıyasla bir işlem hacmi veya paket boyutu avantajı ortaya koymaz.
Performans iddiasında bulunmadan önce aynı yönlendirme, doğrulama, serileştirme ve
bağlantı ayarlarıyla tekrarlanabilir bir kıyaslama (benchmark) yapın.

### HTTP sunucusunu şu durumlarda seçin… {#pick-the-http-server-when}

Rotaları ve ara yazılımları gereken sözleşmeyi zaten uyguluyorsa mevcut HTTP sınırını
koruyun. Yollara, durum kodlarına, başlıklara ve gövde biçimlerine bağımlı olan harici
istemcileri hesaba katın.

### Omnitron'u şu durumlarda seçin… {#pick-omnitron-when-2}

İstemciler tipli RPC metotlarını tüketebiliyorsa bir Netron servis sınırını değerlendirin.
Titan servisin sağlayıcılarını ve yaşam döngüsünü yönetebilir. Uygulamanın hâlâ ihtiyaç
duyduğu yerlerde özel HTTP davranışını ayrı olarak test edin.

## PM2 / systemd / Docker Compose ile karşılaştırma {#vs-pm2--systemd--docker-compose}

Omnitron süreç denetimi ve operasyonel RPC API'leri sağlar. Yapılandırması, uygulama
yaşam döngüsü ve erişim kontrolleri mevcut dağıtım yöneticisiyle karşılaştırılarak
değerlendirilmelidir; benzer süreç yönetimi sorumlulukları ortak bir tasarım kökeni
anlamına gelmez.

Gerçek dağıtım yolu üzerinde yeniden başlatma politikasını, kapatma zaman aşımlarını,
ortam değişkeni iletimini, günlük yönetimini, kaynak limitlerini, kalıcılığı ve
hata kurtarmayı kontrol edin. Bir seçeneğin tipte yer alması çalışma zamanında
uygulandığını kanıtlamaz.

### PM2'yi şu durumlarda seçin… {#pick-pm2-when}

Bir dağıtım şu anda PM2 kullanıyorsa, değiştirmeden önce süreç tanımlarının ve yeniden
başlatma davranışının envanterini çıkarın. Bir Omnitron dağıtımının, uygulamanın
dayandığı belirli operasyonel garantileri koruduğunu doğrulayın.

### systemd'yi şu durumlarda seçin… {#pick-systemd-when}

systemd ile yönetilen dağıtımlar için servis sıralamasını, kimlik bilgilerini, izinleri
ve ana makine düzeyindeki politikaları hesaba katın. Uygulama denetimi ve işletim sistemi
servis yönetimi bir arada var olabilen ayrı sorumluluklardır.

### Docker Compose / k8s'i şu durumlarda seçin… {#pick-docker-compose--k8s-when}

Konteyner tabanlı dağıtımlar için konteyner ağını, birimleri (volumes) ve orkestrasyon
gereksinimlerini açık tutun. Omnitron süreç sahibi ile konteyner orkestratörünün başlatma,
yeniden başlatma ve kapatma sırasında nasıl etkileşime girdiğini doğrulayın.

### Omnitron'u şu durumlarda seçin… {#pick-omnitron-when-3}

Uygulamalar kayıt, süreç kontrolü, inceleme ve operasyonel API'lerine ihtiyaç duyduğunda
Omnitron'u değerlendirin. Normal dağıtım ve kurtarma yolunu çalıştırın; tek başına başarılı
bir doğrudan RPC çağrısı süreç denetimini doğrulamaz.

## Tipik "modern TypeScript yığını" ile karşılaştırma {#vs-the-typical-modern-typescript-stack}

Her uygulama sorumluluğunu bağımsız olarak eşleyin:

| Sorumluluk | Paket veya uygulama sahipliğindeki entegrasyon |
| --- | --- |
| DI ve yaşam döngüsü | Nexus ve Titan |
| Servis RPC | Netron |
| React istemci durumu | `netron-react` |
| Arayüz bileşenleri | Prism |
| Veritabanı entegrasyonu | `titan-database`, Kysely ve Kysera |
| JWT doğrulama/kaynak token'ları | `titan-auth`; giriş/oturum/OAuth akışları uygulama kodu gerektirir |
| Altyapı | Seçili Titan modülleri ve yapılandırılmış adaptörleri |
| Süreç operasyonları | Omnitron daemon'u ve istemcileri |

Paket bileşimi kimlik doğrulamayı, önbellek geçersiz kılmayı, sağlık uç noktalarını veya
harici telemetri arka uçlarını otomatik olarak bağlamaz. Her entegrasyon sınırını
[modül haritasında](./titan/modules/module-map.mdx) inceleyin.

## Gerçekçi ödünleşimler {#honest-tradeoffs}

Bu paketleri kullanmak, uygulamanın sahiplenmesi gereken sözleşmeler getirir: servis
arayüzleri, DI görünürlüğü, aktarım davranışı ve yaşam döngüsü temizliği. Mevcut
veritabanları, bildirim sağlayıcıları veya telemetri hedefleri için adaptörler gerekebilir.

Uygulanan davranışlar ve bilinen eksiklikler için modül sayfalarını kontrol edin. Bildirilen
her seçeneğin aktif olduğuna, her arka ucun kalıcı olduğuna veya her dekoratörün otomatik
olarak bağlandığına dair genel bir garanti yoktur. Performans, bellek ayak izi ve dağıtım
uygunluğu hedeflenen uygulamadan elde edilen kanıtlar gerektirir.

## Ayrıca bkz. {#see-also}

- [Geçiş / NestJS'ten geçiş](./titan/migrations/from-nestjs.md)
- [Geçiş / Express'ten geçiş](./titan/migrations/from-express.md)
- [Geçiş / prom-client'tan geçiş](./titan/migrations/from-prom-client.md)
- [İlkeler](./foundations/principles.md) — bu yığının neden böyle göründüğü
- [Mimari](./foundations/architecture.md) — katman bileşimi
