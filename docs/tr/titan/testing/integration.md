---
sidebar_position: 3
id: "tr/titan/testing/integration"
slug: "/tr/docs/titan/testing/integration"
title: "Entegrasyon Testleri"
description: "Sahte altyapıyla gerçek bir Application başlatın."
locale: "tr"
canonicalId: "titan/testing/integration"
canonicalSha256: "564355d2937bd5e6"
---

# Entegrasyon Testleri {#integration-tests}

Bir entegrasyon testi, seçili bileşenleri sahte (fake) altyapıyla değiştirilmiş gerçek bir Titan `Application` örneğini başlatır. Saf birim testlerinin yakalayamadığı bağlama (wiring), yaşam döngüsü ve modül birleştirme hatalarını yakalar.

Altyapı sağlayıcılarını `app.start()` öncesinde `new Application(...)` + `app.registerModule(AppModule)` + `app.register(token, def, { override: true })` kullanarak değiştirin (veya altyapı modülünü bir `TestAppModule` içinde değiştirin). `Application.create({ providers })` çağrısının ek kök sağlayıcıları `{ override: true }` **olmadan** kaydettiğini ve bir modül o token'ı zaten kaydetmişse `DuplicateRegistrationError` fırlattığını unutmayın. Tüm mekanizma için [DI Geçersiz Kılmaları](./di-overrides.md) dokümanına bakın.

## Örüntü {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = new Application({
      processHandlers:         false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.register(Database, { useClass: FakeDatabase }, { override: true });
    app.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Gerçek bir Application ile elde ettikleriniz {#what-you-get-from-a-real-application}

- **Yaşam döngüsü** çalışır: sağlayıcı `onInit` / `onDestroy` ve `@Module`
  `onStart` / `onStop` kancaları tetiklenir. "`connect()` için `await` eklemeyi unuttum" hatalarını yakalar.
- **Bağlama (wiring)** gerçektir. Container sağlayıcıları test kurulumunuzdan değil,
  modüllerinizden çözümler. Eksik veya yanlış tiplenmiş export'ları yakalar.
- **Dekoratörler** uygulanır: sarmalayıcı interceptor'lar (`@Retry`, `@Timeout`, `@Memoize`)
  ve DI meta verileri aktiftir (RPC katmanındaki `@Auth` ve `@Contract`
  kontrollerinin Netron ağ çağrılarında çalıştığını, `@omnitron-dev/titan/decorators`
  içindeki `@RateLimit`/`@Cache` dekoratörlerinin ise yalnızca meta veri amaçlı olduğunu unutmayın).
- **Olaylar** tetiklenir. Aboneler `module:registered`, `module:started`,
  `module:stopped` ve yaşam döngüsü olaylarını alır. Abonelik sırasında çöken
  işleyicileri yakalar.

Atladıklarınız:

- Taşıma katmanı (transport). Çağrılar ağ üzerinden değil, doğrudan container üzerinden geçer.
- Gerçek arka uçlar (veritabanı, redis, üçüncü taraf API'ler). Bunları
  `app.register(..., { override: true })` veya bir test modülü aracılığıyla sahteleriyle değiştirin.

## Fixture yaşam süresi {#fixture-lifetime}

Üç örüntü:

### Paket başına (per-suite) — en hızlı {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Çoğu test aynı kurulumu paylaştığında uygundur. Risk: `beforeEach` sıfırlamasını
unutursanız testler arasında durum sızıntısı yaşanır.

### Test başına (per-test) — en güvenli {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

Daha yavaştır (her testte yeniden başlatma), ancak durum sızıntısı olmaz. Testlerin
farklı yapılandırmalara ihtiyaç duyduğu durumlarda kullanın.

### Hibrit {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Çoğu test paketi için doğru dengedir.

## Yardımcılar {#helpers}

Ortak test kurulumu, `start()` öncesinde `AppModule`'ü kaydeden ve `{ override: true }`
ile geçersiz kılmaları uygulayan bir yardımcıyı hak eder:

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  overrides: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = new Application({
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

Test dosyası başına basmakalıp kodu azaltır:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Tam yaşam döngüsünü başlatmadan container düzeyinde mock, spy ve etkileşim kaydı
için [DI Geçersiz Kılmaları](./di-overrides.md) dokümanında açıklanan
`@omnitron-dev/testing/titan` yardımcılarına (`createTestModule`,
`MockProvider`, `createMockProvider`) başvurun.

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

  const app = await Application.create(TestModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## Eşzamansız başlatma hatalarını test etme {#testing-async-startup-failures}

`Application.create()` dahili olarak `container.eagerlyInitialize()` çalıştırdığından,
hata fırlatan bir eager sağlayıcının `onInit()` metodu doğrudan `Application.create()`
çağrısını reddeder. Hata fırlatan bir `@Module` `onStart()` metodu ise `app.start()`
çağrısını reddeder ve `app.state === 'failed'` durumunu bırakır:

```typescript
it('rejects Application.create when eager onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  await expect(
    Application.create(TestModule, {
      processHandlers:         false,
      disableGracefulShutdown: true,
    }),
  ).rejects.toThrow('boom');
});

it('aborts start and sets failed state when module onStart throws', async () => {
  @Module({})
  class BrokenStartModule {
    async onStart() { throw new Error('start boom'); }
  }

  const app = await Application.create(BrokenStartModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await expect(app.start()).rejects.toThrow('start boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## Kaçınılması gereken örüntüler {#anti-patterns}

- **Tek bir uygulamayı tüm paketler arasında paylaşmak.** Test izolasyonu bozulur.
  Her paket kendi örneğini almalıdır; ya da tek bir örnek kullanıp titizlikle sıfırlayın.
- **`processHandlers: false` ayarını unutmak.** `processHandlers: false` olmadan
  her test uygulaması `process` üzerine `SIGTERM`/`SIGINT`/`SIGHUP` ve ölümcül
  hata işleyicileri bağlar; böylece birden fazla test uygulaması birbirini ezer.
  (Varsayılan kapatma görevlerini de atlamak istediğinizde `disableGracefulShutdown: true`
  ile birleştirin.)
- **Gerçek arka uçlar kullanmak.** Testler yavaşlar ve kararsız hale gelir.
  Sahtelerini kullanın; gerçek arka uç testlerini ayrı ve daha seyrek çalıştırılan bir pakete ayırın.
- **Tek bir metodun bağlamasını test etmek.** Bu bir birim testinin işidir.
  Entegrasyon testleri modül düzeyindeki etkileşimleri kapsamalıdır.

→ [Teste Genel Bakış](./overview.md) sayfasına dönün.
