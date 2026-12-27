---
sidebar_position: 2
id: "tr/foundations/architecture"
slug: "/tr/docs/foundations/architecture"
title: "Tam yığın mimarisi"
description: "Omnitron'un arka uç, iletişim, arayüz, dokümantasyon ve operasyonları sizin kontrolünüzdeki altyapıda nasıl bir araya getirdiği."
locale: "tr"
canonicalId: "foundations/architecture"
canonicalSha256: "431b7ae774e42bad"
---

# Uygulamadan operasyona tek platform {#one-platform-from-application-to-operation}

Omnitron, sınırları açıkça belirlenmiş bir tam yığın platformudur. Aynı platformu kullanarak bir uygulama geliştirebilir, istemcilerini bağlayabilir, sözleşmelerini dokümante edebilir ve süreçlerini işletebilirsiniz. Nerede çalışacağını ve verilerin nerede saklanacağını siz seçersiniz. [Gizlilik ve sahiplik](./privacy.md), bunun neden tasarımın başlangıç noktası olduğunu açıklar.

## Katmanlar {#the-layers}

```mermaid
flowchart TB
  subgraph Product["The application you create"]
    UI["Prism: React interface"]
    Client["Netron browser client and React bindings"]
    Service["Titan: application lifecycle, modules and services"]
    Data[("Your database and storage")]
    UI --> Client
    Client -->|Typed RPC over HTTP or WebSocket| Service
    Service --> Data
  end
  subgraph Knowledge["The knowledge you publish"]
    Source["Documentation, examples and API references"]
    Lumen["Lumen: static pages, local search and tool-readable sources"]
    Source --> Lumen
  end
  subgraph Operations["The infrastructure you operate"]
    Operator["CLI, Console or authorised agent"]
    Backend["Omnitron backend"]
    Owner["Application owner"]
    Operator --> Backend
    Backend --> Owner
  end
  Owner -->|Supervise execution| Service
  Backend -.->|Provision declared resources| Data
```

**Titan bir uygulamanın içinde çalışır. Omnitron ise uygulamaları denetler.** Netron, her iki düzeyde de farklı servisler ve izinlerle kullanılan iletişim çekirdeğidir. Bir kullanıcının uygulama oturumu yönetim API'sine erişim yetkisi vermez. Lumen bilgiyi bağımsız olarak yayımlar; statik bir kılavuzu okumak için çalışan bir denetleyiciye ihtiyaç yoktur.

Operasyon diyagramı kalıcı çalışmayı gösterir. Ayrıntılı [düğüm ve filo mimarisi](../omnitron/architecture.md), arka uç, sahip (owner), koruyucu (guardian), işletim sistemi denetimi ve güncelleme sınırlarını açıklar.

## Uçtan uca bir istek {#a-request-end-to-end}

1. Bir Prism arayüzü, doğrudan veya React bağlamaları aracılığıyla Netron tarayıcı istemcisini kullanır.
2. İstemci, uygulamanın yapılandırılmış HTTP veya WebSocket uç noktasına bir servis çağrısı gönderir.
3. Servis sınırı, çağıranın kimliğini doğrular, işlemi yetkilendirir ve girdileri kayıtlı uygulama sözleşmesine göre doğrular.
4. Titan, servisi ve bağımlılıklarını çözümler; uygulama kodu işi gerçekleştirir.
5. Netron bir sonuç veya yapılandırılmış bir hata döndürür. React bağlamaları arayüzü günceller.

Paylaşılan bir TypeScript servis arayüzü, çağırana derleme zamanı tiplerini sağlar. Çalışma zamanı doğrulaması ve yetkilendirme ise yine de yapılandırılmış şemalarına ve politikalarına ihtiyaç duyar. Tipler tek başına rastgele bir ağ mesajını doğrulamaz. [Hızlı başlangıç](../getting-started/quickstart.md), çalıştırılabilir kayıt ve aktarım kurulumunu sunar.

Bir yönetim isteği ayrı bir yol izler: operatör → arka uç → owner veya altyapı sağlayıcısı. Bu yolları ayrı tutmak, uygulama izinleri ile altyapı izinlerinin birbirinden bağımsız olarak evrilmesine olanak tanır.

## Paket sorumlulukları {#where-each-package-lives-in-this-picture}

| Katman | Paket | Sorumluluk alanı |
| --- | --- | --- |
| Uygulama çalışma zamanı | `@omnitron-dev/titan` | Modüller, bağımlılık enjeksiyonu, yaşam döngüsü ve sunucu tarafı Netron |
| Tarayıcı iletişimi | `@omnitron-dev/netron-browser` | Tarayıcı RPC aktarımları ve istemci sözleşmeleri |
| React entegrasyonu | `@omnitron-dev/netron-react` | Sorgu (query), mutasyon (mutation) ve abonelik (subscription) bağlamaları |
| Arayüz | `@omnitron-dev/prism` | Paylaşılan bileşenler, temalar, yerleşimler ve etkileşim kalıpları |
| Bilgi | `@omnitron-dev/lumen` ve eşlik eden paketler | Doküman derleme, gezinme, yerel arama, etkileşimli adalar ve dışa aktarımlar |
| Operasyonlar | `@omnitron-dev/omnitron` | Projeler, yığınlar (stacks), süreçler, sürümler, altyapı, CLI, Console ve MCP |
| Yetenekler | `@omnitron-dev/titan-*` | İsteğe bağlı veritabanı, kimlik doğrulama, zamanlama, metrikler ve diğer modüller |
| Paylaşılan temel yapı taşları | Ortak paketler, CUID, olaylar, MessagePack ve test paketleri | Platform genelinde kullanılan yeniden kullanılabilir yapı taşları |

[Xec](https://xec.sh/), Omnitron iş akışlarının kullandığı yürütme ve otomasyon temelini sağlar. Titan'ın veritabanı entegrasyonu, veritabanı soyutlamaları için [Kysera](https://kysera.dev/) kullanır. Bu ilişkili projelerin kendi API'leri ve sürüm sınırları vardır; barındırılan bir Omnitron kontrol düzlemi gerektirmezler.

## Yatay kesişen sözleşmeler {#cross-cutting-concerns}

- **Gizlilik:** verilerin nereye gideceğini yapılandırılmış hedefler belirler; kontrol düzlemini çalıştırmak için sağlayıcı analitiği veya bulut hesabı gerekmez.
- **Güvenlik:** tiplenmiş API'ler, girdi doğrulama, kimlik doğrulama ve işlem yetkisi birlikte çalışır. Özel bir ağ tek başına yetkilendirme anlamına gelmez.
- **Güvenilirlik:** yaşam döngüsü sahipliği, hazırlık durumu, kalıcı durum ve gözlemlenen kurtarma sonuçları ayrı sözleşmelere sahiptir. Bir süreci başlatmak, sağlıklı bir dağıtımı kabul etmekle aynı şey değildir.
- **Yeniden kullanım:** istemci arayüzleri, sunucu modülleri, operatör yüzeyleri ve dokümantasyon, sözleşmelerinin bağımsız uygulamalarını ayrı ayrı sürdürmek yerine aynı platform bileşenlerini paylaşır.

Uygulamaların yerini bulmak için [monorepo haritasını](./monorepo.md), bir denetim sınırı seçmek için ise [Titan ve Omnitron karşılaştırmasını](./titan-vs-omnitron.md) kullanın.
