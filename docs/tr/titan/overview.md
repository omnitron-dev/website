---
sidebar_position: 1
id: "tr/titan/overview"
slug: "/tr/docs/titan/overview"
title: "Titan Çatısı"
description: "Birleştirilebilir bir TypeScript backend çatısı — DI, yaşam döngüsü, doğrulama ve aktarım katmanından bağımsız bir RPC düzlemi."
locale: "tr"
canonicalId: "titan/overview"
canonicalSha256: "cc075064c446fd88"
---

# Titan Çatısı {#titan-framework}

Titan **backend çatısıdır**. Node.js uygulamanızın içinde çalışır ve doğrudan
`node dist/main.js` ile başlatılabilir. Çalışma zamanı bağımlılıklarını kurun
ve seçtiğiniz modüllerin gerektirdiği yapılandırma ile altyapıyı sağlayın.
Üretim dağıtımı ayrıca uygulamanın kendi hazırlık durumu, güvenlik, veri
taşıma ve kurtarma prosedürlerini de gerektirir; bkz.
[üretim hazırlığı](../deployment/production-readiness.md).

> **Titan kendi başına yeterlidir.** [Omnitron](../omnitron/overview.md),
> çoklu uygulama filoları, web konsolu, bildirimli altyapı sağlama ve
> yapay zeka ajanları için MCP sunucusu gibi ihtiyaçlarda yararlı olan,
> üzerine isteğe bağlı eklenen ayrı bir katmandır. Tek bir backend
> servisi için buna ihtiyacınız yoktur. Kesin sınırlar için
> [Titan ve Omnitron Karşılaştırması](../foundations/titan-vs-omnitron.md)
> sayfasına bakın.

Çekirdeğinde kasıtlı olarak küçük, yüzey alanında ise geniştir —
odaklı bir uygulama çekirdeği ve isteğe bağlı modüllerden oluşan
kapsamlı bir katalog sunar.

## Titan nedir {#what-titan-is}

Bir backend çatısı size aksi halde elle inşa etmeniz gerekecek dört şey sunar:

1. **Yapıyı tanımlama yolu** — hangi servislerin var olduğu, birbirlerine
   nasıl bağımlı oldukları, ne zaman başlayıp durdukları.
2. **Servisleri dışa açma yolu** — ağ üzerinden, kimlik doğrulama arkasında
   ve yerleşik gözlemlenebilirlik ile.
3. **İşletim yolu** — yapılandırma, günlükleme, sağlık durumu, metrikler,
   izler, zamanlanmış işler.
4. **Kurtarma yolu** — tipli hatalar, zarif kapanma, yeniden denemeler,
   devre kesiciler, kilitler.

Titan bunların dördünü de kasıtlı olarak minimal bir çekirdek (`Application`,
`Container`, `Lifecycle`) ve gerçekten istediğiniz çalışma zamanını oluşturacak
şekilde bir araya gelen bir modül kütüphanesiyle sağlar.

## Titan ne değildir {#what-titan-is-not}

- **"Her şeyi yapan" bir çalışma zamanı değildir.** Modüller ayrı ayrı
  kurulabilen workspace paketleridir. Bir Titan uygulamasını bunlardan
  yalnızca biriyle bile çalıştırabilirsiniz.
- **Görüşsüz değildir.** Titan açıklık konusunda kesin ilkelere sahiptir:
  açıkça bildirilen sağlayıcılar ve açık yaşam döngüsü sahipliği. İstek
  bağlamı, aktarım ve kimlik doğrulama API'lerinin gerektirdiği yerlerde
  AsyncLocalStorage kullanır.
- **Bire bir değiştirilebilir bir dekoratör API'si değildir.** Titan'ın
  bağımlılık enjeksiyonunu Nexus sağlar; Titan ve Netron ise kendi modül,
  yaşam döngüsü ve servis sözleşmelerini tanımlar. Mevcut bir uygulamayı
  taşırken bu sınırları kontrol edin. [NestJS geçiş kılavuzu](./migrations/from-nestjs.md)
  API'leri eşleştirir; benzerlikler tasarım kökenlerinin aynı olduğunu
  göstermez. Çalışma zamanı desteği için [uyumluluk](../reference/compatibility.md)
  sayfasına bakın.

## Zihinsel model {#the-mental-model}

```mermaid
flowchart TB
  subgraph App["Application (kernel)"]
    Bootstrap[Bootstrap]
    Container[Nexus DI Container]
    Lifecycle[Lifecycle State Machine]
    Events[Application Event Bus]
  end

  subgraph Modules["Your modules + ecosystem modules"]
    UserMod[User Modules]
    Auth[titan-auth]
    DB[titan-database]
    Cache[titan-cache]
    Etc[…]
  end

  subgraph Netron["Netron RPC Plane"]
    Services[Your @Service classes]
    Transports[HTTP / WS / TCP / Unix]
    Auth2[Authn + Authz]
    Middleware[Middleware Stack]
  end

  Bootstrap --> Container
  Container --> Modules
  Container --> Services
  Lifecycle --> Modules
  Modules --> Container
  Services --> Transports
  Auth2 --> Middleware
  Middleware --> Services
```

Uygulama çekirdeği konteyneri, yaşam döngüsünü ve olay veri yolunu sahiplenir.
Modüller sağlayıcıları konteynere kaydeder. Servisler aynı zamanda kendilerini
Netron'a da kaydeden sağlayıcılardır. Netron bunları aktarım katmanları
üzerinden dışa açar. Ara yazılımlar her çağrıyı sarar.

Hepsi bu kadardır. Diğer her şey — isteğe bağlı ekosistem modülleri, doğrulama
dekoratörleri, dayanıklılık yardımcıları — bu dört temel yapı taşının üzerine
inşa edilmiştir.

## Bu bölümün kapsamı {#what-this-section-covers}

Bu bölüm Titan'ın kendi referans bölümüdür. Yoğun ve tekniktir;
[giriş](../intro.md) bölümünü okuduğunuzu ve
[hızlı başlangıç](../getting-started/quickstart.md) adımlarını
tamamladığınızı varsayar.

| Alan                                                          | Ne zaman okunmalı                                             |
| ------------------------------------------------------------- | ------------------------------------------------------------- |
| [Kavramlar](./concepts/design-principles.md)                  | Titan tabanlı yeni bir sistem tasarlamadan önce               |
| [Uygulama](./application/bootstrap.md)                        | Bir uygulamayı başlatırken, durdururken veya yönetirken       |
| [Modüller](./modules-system/defining-modules.md)              | Servisleri yeniden kullanılabilir birimler halinde düzenlerken |
| [Bağımlılık Enjeksiyonu](./di/overview.md)                    | Nesnelerin nasıl oluşturulacağını kontrol etmeniz gerektiğinde |
| [Dekoratörler](./decorators/index.md)                         | Çatının sunduğu her dekoratör için referans                   |
| [Doğrulama](./validation/overview.md)                         | Girdiler bir güven sınırını geçtiğinde                        |
| [Hatalar](./errors/overview.md)                               | Tipli, sınıflandırılabilir hatalara ihtiyaç duyduğunuzda      |
| [Netron RPC](./netron.md)                                     | Servisleri ağ üzerinden dışa açtığınızda                      |
| [Yapılandırma](./configuration/overview.md)                   | Çalışma zamanının ayarları okuması gerektiğinde               |
| [Günlükleme](./logging/overview.md)                           | Yapılandırılmış, bağlama duyarlı günlüklere ihtiyaç duyduğunuzda |
| [İzleme](./tracing.md)                                        | Servisler arasındaki işleri ilişkilendirdiğinizde             |
| [Dayanıklılık](./resilience/overview.md)                      | Kısmi arızalara karşı savunma oluşturduğunuzda                |
| [Test](./testing/overview.md)                                 | Hızlı ve deterministik testler yazdığınızda                   |
| [En İyi Uygulamalar](./best-practices/structuring-services.md) | Ekibin ortak kurallar üzerinde buluşmasını istediğinizde      |
| [Modül Kataloğu](./modules/index.mdx)                         | Genel modüller ve entegrasyonları                             |

## Sürümleme ve genel sınırlar {#versioning-and-public-boundaries}

Titan henüz 1.0 öncesi aşamadadır. Bildirilmiş paket giriş noktalarını
kullanın, sürümleri sabitleyin ve yükseltmeleri uygulamanızın tükettiği
sözleşmelere göre doğrulayın. Küçük bir sürüm bile genel bir sözleşmeyi
değiştirebilir. Bkz. [uyumluluk](../reference/compatibility.md).

[API dizini](../reference/api-index.mdx), içe aktarma yollarını paket
bildirimlerinden ve sembolleri TypeScript dışa aktarımlarından türetir.
Bu giriş noktaları üzerinden ulaşılamayan kaynak dosyaları uygulama
ayrıntısıdır. Tek başına bir kaynak kodu açıklaması, rastgele bir derin
içe aktarmanın desteklendiği anlamına gelmez.

Devam edin: [Tasarım İlkeleri](./concepts/design-principles.md).
