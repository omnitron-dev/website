---
sidebar_position: 3
id: "tr/titan/testing/integration"
slug: "/tr/docs/titan/testing/integration"
title: "Entegrasyon Testleri"
description: "Sahte altyapı ile gerçek bir Application başlatın."
locale: "tr"
canonicalId: "titan/testing/integration"
canonicalSha256: "8214c6829901c034"
---

# Entegrasyon Testleri {#integration-tests}

Entegrasyon testi, seçili kısımları sahte (fake) altyapıyla değiştirilmiş gerçek bir Titan `Application` başlatır. Saf birim testlerinin yakalayamadığı bağlama (wiring), yaşam döngüsü ve modül bileşimi hatalarını yakalar.

Sahte bileşenler `providers` seçeneği üzerinden enjekte edilir — bu seçenek, `Application.create` tarafından modüllerinizden sonra kaydedilen `[token, providerDefinition]` demetlerinden (tuple) oluşan bir dizidir; böylece modüllerin kendi sağlayıcılarını (provider) ezerler. Tüm mekanizma için [DI Geçersiz Kılmaları](./di-overrides.md) sayfasına bakın.

## Örüntü {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = await Application.create({
      modules:   [AppModule],
      providers: [
        [Database, { useClass: FakeDatabase }],
        [REDIS,    { useValue: fakeRedis     }],
      ],
      disableGracefulShutdown: true,
    });
    await app.start();
    users = await app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (await app.resolve(Database)).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Gerçek bir Application'dan elde ettikleriniz {#what-you-get-from-a-real-application}

- **Yaşam döngüsü** çalışır. Her sağlayıcı için `onInit` ve `onStart` tetiklenir. "`connect()` için `await` yazmayı unuttum" hatalarını yakalar.
- **Bağlama (wiring)** gerçektir. Container, sağlayıcıları test kurulumunuzdan değil modüllerinizden çözer. Eksik veya yanlış tiplendirilmiş dışa aktarımları yakalar.
- **Dekoratörler** uygulanır. `@Cache`, `@RateLimit`, `@Auth`, `@Validate` dekoratörlerinin tümü çalışır. Dekoratör sıralaması hatalarını yakalar.
- **Olaylar (events)** tetiklenir. Aboneler `module:initialized` ve yaşam döngüsü olaylarını alır. Abonelik sırasında çöken işleyicileri (handler) yakalar.

Atladıklarınız:

- Taşıma katmanı (transport). Çağrılar ağ üzerinden değil doğrudan container üzerinden geçer.
- Gerçek arka uçlar (veritabanı, redis, üçüncü parti API'ler). Bunları `providers` demet dizisi aracılığıyla sahteleyin.

## Fixture yaşam süresi {#fixture-lifetime}

Üç örüntü:

### Paket başına (per-suite) — en hızlısı {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Testlerin çoğu aynı kurulumu paylaştığında iyidir. Risk: Bir `beforeEach` sıfırlamasını unutursanız testler arasında durum (state) sızıntısı olur.

### Test başına (per-test) — en güvenlisi {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

Daha yavaştır (her testte yeniden başlatma), ancak durum sızıntısı olmaz. Testlerin farklı yapılandırmalara ihtiyaç duyduğu durumlarda kullanın.

### Hibrit {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Çoğu test paketi için en doğru denge.

## Yardımcılar {#helpers}

Ortak test kurulumları bir yardımcı fonksiyonu hak eder. `providers` seçeneği `Array<[InjectionToken<unknown>, Provider<unknown>]>` olarak tiplendirilmiştir (`packages/titan/src/application/application.ts` içindeki `CreateOptions`, `IModuleOptions.imports`), bu nedenle paket başına bir başlatıcı ek demetleri kolayca yayabilir (spread):

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  extraProviders: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = await Application.create({
    modules:   [AppModule],
    providers: [
      [Database, { useClass: FakeDatabase }],
      ...extraProviders,
    ],
    disableGracefulShutdown: true,
  });
  await app.start();
  return app;
}
```

Test dosyası başına tekrar eden kodu (boilerplate) azaltır:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Tam yaşam döngüsünü başlatmadan container düzeyinde mock'lama, izleme (spying) ve etkileşim kaydı için [DI Geçersiz Kılmaları](./di-overrides.md) sayfasında belgelenen `@omnitron-dev/testing/titan` yardımcılarına (`createTestModule`, `MockProvider`, `createMockProvider`) başvurun.

## Yaşam döngüsü kancalarını test etme {#testing-lifecycle-hooks}

```typescript
it('calls onInit in dependency order', async () => {
  const order: string[] = [];

  @Injectable()
  class A implements OnInit {
    async onInit() { order.push('A'); }
  }
  @Injectable()
  class B implements OnInit {
    constructor(private a: A) {}
    async onInit() { order.push('B'); }
  }

  @Module({ providers: [A, B] })
  class TestModule {}

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## Asenkron başlatma hatalarını test etme {#testing-async-startup-failures}

```typescript
it('aborts start when onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await expect(app.start()).rejects.toThrow('boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## Anti-pattern'ler {#anti-patterns}

- **Tüm paketlerde tek bir uygulama paylaşmak.** Test izolasyonu bozulur. Her paket kendi uygulamasını almalıdır; ya da tek bir tane kullanıp her seferinde titizlikle sıfırlayın.
- **`disableGracefulShutdown` seçeneğini unutmak.** Bu olmadan her test uygulaması SIGTERM işleyicileri kurar; birden fazla test uygulaması birbirini ezer.
- **Gerçek arka uçları kullanmak.** Testler yavaşlar ve kararsız (flaky) hale gelir. Sahte bileşenler kullanın; gerçek arka uç testlerini ayrı, daha seyrek çalıştırılan bir pakete ayırın.
- **Tek bir metodun bağlamasını test etmek.** Bu bir birim testinin işidir. Entegrasyon testleri modül düzeyindeki etkileşimleri kapsamalıdır.

→ [Test Etme Genel Bakış](./overview.md) sayfasına dönün.
