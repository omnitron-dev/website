---
sidebar_position: 1
id: "tr/titan/migrations/index"
slug: "/tr/docs/titan/migrations"
title: "Geçiş kılavuzları"
description: "Mevcut bir servisi Titan'a taşıyın — her seferinde tek bir sorumluluk alanıyla."
locale: "tr"
canonicalId: "titan/migrations/index"
canonicalSha256: "088d37878bc1b182"
---

# Geçiş kılavuzları {#migration-guides}

Başka bir çerçeveden (framework) veya elle kurulmuş bir Node yığınından mı
geliyorsunuz? Bu kılavuzlar en yaygın başlangıç noktalarını ele alır ve
Titan'daki karşılıklarının nasıl göründüğünü gösterir.

Hepsindeki ortak tavsiye şudur: **her seferinde tek bir sorumluluk alanını
taşıyın**. Tüm kod tabanını tek bir PR'da Titan'a çevirmeye çalışmayın.
Şunlardan biriyle başlayın:

- Yeni bir özellik modülü — Titan tarzında yazın; geri kalan her şey
  olduğu yerde kalsın.
- Mevcut bir sorumluluk alanı (kimlik doğrulama, metrikler, zamanlama) —
  yalnızca onu değiştirin, iş mantığına dokunmayın.
- Başlatma (bootstrap) katmanı — uygulama giriş noktasını Titan'ın
  `Application.create` yapısına taşıyın; mevcut servislerinizi `@Injectable`
  sağlayıcılar (providers) olarak koruyun.

## Kılavuzlar {#guides}

| Kaynak                                            | Neyi korursunuz, neyi değiştirirsiniz                                        |
| ------------------------------------------------- | ---------------------------------------------------------------------------- |
| [NestJS'ten Geçiş](./from-nestjs.md)              | Çoğu kavram 1:1 eşleşir; farklar dekoratör adları, RPC için `Netron` ve yaşam döngüsüdür |
| [Düz Express / Fastify'dan Geçiş](./from-express.md) | Yapı ekleyin: modül sistemi, DI konteyneri, yaşam döngüsü, tipli RPC          |
| [prom-client'tan Geçiş](./from-prom-client.md)    | Yalnızca metrik katmanını değiştirin — geri kalan her şeyi koruyun           |

## Kaynaktan bağımsız ortak kalıplar {#common-patterns-regardless-of-source}

### Strangler fig — modül modül {#strangler-fig--module-by-module}

En güvenli geçiş stratejisi **strangler fig** kalıbıdır:

```mermaid
flowchart LR
  subgraph T0["Today"]
    Old1[Legacy: auth]
    Old2[Legacy: orders]
    Old3[Legacy: payments]
    Old4[Legacy: notifications]
  end

  subgraph W1["Week 1"]
    New1[Titan: auth]
    Old2b[Legacy: orders]
    Old3b[Legacy: payments]
    Old4b[Legacy: notifications]
  end

  subgraph W4["Week 4"]
    New1c[Titan: auth]
    New2c[Titan: orders]
    Old3c[Legacy: payments]
    Old4c[Legacy: notifications]
  end

  subgraph W12["Week 12"]
    New1d[Titan: auth]
    New2d[Titan: orders]
    New3d[Titan: payments]
    New4d[Titan: notifications]
  end

  T0 --> W1 --> W4 --> W12
```

Her kontrol noktasında uygulama ayağa kalkar, testler geçer, prodüksiyon
çalışmaya devam eder.

### Başlangıç zamanı köprüleme {#boot-time-bridging}

Eski uygulamanızın kendi başlatma (bootstrap) akışı varsa, onu Titan'ın
`Application.create({ providers: [...] })` çağrısıyla sarmalayın:

```typescript
import { Application } from '@omnitron-dev/titan';
import { existingService } from './legacy/services.js';

const app = await Application.create({
  providers: [
    [EXISTING_SERVICE_TOKEN, { useValue: existingService }],
  ],
  modules: [
    NewFeatureModule,                          // new code lives here
  ],
});

await app.start();
```

Eski kod çalışmaya devam eder; yeni Titan modülleri içine `@Inject`
yapabilir; kendi hızınızda geçiş yaparsınız.

### İki yönlü köprüler {#two-way-bridges}

Bir Titan servisi eski bir fonksiyonu çağırabilir; eski bir fonksiyon da
konteyner üzerinden bir Titan servisini çağırabilir. Mantığı kopyalamadan
aşamalı geçiş yapmak için bunu kullanın.

```typescript
// In a Titan service:
constructor(@Inject(LEGACY_PAYMENT_TOKEN) private readonly pay: any) {}

// Or from legacy code:
const titanService = container.resolve(NewService);
await titanService.doSomething();
```

## Geçiş sırasında test etme {#testing-during-migration}

Yeni kodu, eski kodla aynı entegrasyon testleri altında çalıştırın. DI içinde
implementasyonları değiştirebiliyorsanız şunları yapabilirsiniz:

1. Testleri eski implementasyona karşı çalıştırın — yeşil.
2. DI bağlamasını Titan implementasyonuna geçirin — testleri tekrar
   çalıştırın — yeşil.
3. Eski kodu silin.

Bu yaklaşım davranışsal sapmaları anında yakalar.

## Ayrıca bakınız {#see-also}

- [En İyi Uygulamalar / Servisleri yapılandırma](../best-practices/structuring-services.md) — Titan tarzı servislerin konumlandığı yer
- [Modül sistemi / Modül tanımlama](../modules-system/defining-modules.md) — yeni bileşim birimi
- [Test](../testing/overview.md) — geçişin nasıl doğrulanacağı
