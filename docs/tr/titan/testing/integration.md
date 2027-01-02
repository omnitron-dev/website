---
sidebar_position: 3
id: "tr/titan/testing/integration"
slug: "/tr/docs/titan/testing/integration"
title: "Entegrasyon Testleri"
description: "Sahte altyapı ile gerçek bir Application başlatın."
locale: "tr"
canonicalId: "titan/testing/integration"
canonicalSha256: "313574dcbdff8939"
---

# Entegrasyon Testleri {#integration-tests}

Bir entegrasyon testi, seçili olarak sahtelenmiş (fake) altyapı ile gerçek bir Titan `Application` başlatır. Saf birim testlerinin yakalayamadığı bağlama (wiring), yaşam döngüsü ve modül bileşimi hatalarını yakalar.

Altyapı sağlayıcılarını `app.start()` öncesinde `new Application(...)` + `app.registerModule(AppModule)` + `app.container.register(token, def, { override: true })` kullanarak değiştirin (`Application.register` / `resolve` bir `Token<T>` gerektirdiğinden sınıf yapıcılarını geçirirken `app.container` kullanın; veya altyapı modülünü bir `TestAppModule` içinde değiştirin). `Application.create({ providers })` çağrısının ek kök sağlayıcıları `{ override: true }` **olmadan** kaydettiğini ve bir modül o belirteci (token) zaten kaydettiyse `DuplicateRegistrationError` fırlattığını unutmayın. Tüm mekanizma için [DI Geçersiz Kılmaları](./di-overrides.md) sayfasına bakın.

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
    app.container.register(Database, { useClass: FakeDatabase }, { override: true });
    app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.container.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.container.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Gerçek bir Application ile elde ettikleriniz {#what-you-get-from-a-real-application}

- **Yaşam döngüsü (Lifecycle)** çalışır: sağlayıcı `onInit` / `onDestroy` ve `@Module` `onStart` / `onStop` kancaları çalıştırılır. "`connect()` için `await` kullanmayı unuttum" türündeki hataları yakalar.
- **Bağlama (Wiring)** gerçektir. Kapsayıcı (container), sağlayıcıları test kurulumunuzdan değil modüllerinizden çözümler. Eksik veya yanlış tiplenmiş dışa aktarımları (exports) yakalar.
- **Dekoratörler** uygulanır: sarmalayıcı interceptor'lar (`@Retry`, `@Timeout`, `@Memoize`) ve DI meta verileri aktiftir (RPC katmanındaki `@Auth` ve `@Contract` kontrollerinin Netron hat (wire) çağrılarında çalıştığını ve `@omnitron-dev/titan/decorators` içindeki `@RateLimit`/`@Cache` dekoratörlerinin yalnızca meta veri amaçlı olduğunu unutmayın).
- **Olaylar** tetiklenir. Aboneler `module:registered`, `module:started`, `module:stopped` ve yaşam döngüsü olaylarını alır. Abonelik sırasında çöken işleyicileri (handler) yakalar.

Atladıklarınız:

- İletişim katmanı (transport). Çağrılar ağ üzerinden değil, doğrudan kapsayıcı üzerinden gider.
- Gerçek arka uçlar (veritabanı, redis, üçüncü taraf API'ler). Bunları `app.register(..., { override: true })` veya bir test modülü aracılığıyla sahte (fake) sürümlerle değiştirin.

## Fikstür yaşam süresi {#fixture-lifetime}

Üç örüntü:

### Suite başına — en hızlı {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Çoğu test aynı kurulumu paylaştığında uygundur. Risk: Bir `beforeEach` sıfırlamasını unutursanız testler arasında durum (state) sızıntısı olur.

### Test başına — en güvenli {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

Daha yavaştır (her testte başlatma yapılır), ancak durum sızıntısı olmaz. Testler farklı yapılandırmalar gerektirdiğinde kullanın.

### Hibrit {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Çoğu test suite'i için doğru dengedir.

## Yardımcılar {#helpers}

Ortak test kurulumu, `start()` öncesinde `AppModule` kaydını yapan ve `{ override: true }` ile geçersiz kılmaları uygulayan bir yardımcı fonksiyonu hak eder:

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
  app.container.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

Test dosyası başına basmakalıp (boilerplate) kodu azaltır:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Tam yaşam döngüsünü başlatmadan kapsayıcı düzeyinde mock, spy ve etkileşim kaydı yapmak için [DI Geçersiz Kılmaları](./di-overrides.md) bölümünde belgelenen `@omnitron-dev/testing/titan` yardımcılarına (`createTestModule`, `MockProvider`, `createMockProvider`) başvurun.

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

## Asenkron başlangıç hatalarını test etme {#testing-async-startup-failures}

`Application.create()` çağrısı `container.eagerlyInitialize()` çalıştırdığı için, hata fırlatan bir eager sağlayıcı `onInit()` metodu doğrudan `Application.create()` çağrısını reddeder (reject). Hata fırlatan bir `@Module` `onStart()` metodu ise `app.start()` çağrısını reddeder ve `app.state === 'failed'` durumunu bırakır:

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

## Anti-örüntüler {#anti-patterns}

- **Tüm suite'ler arasında tek bir uygulama paylaşmak.** Test izolasyonu bozulur. Her suite kendine ait bir uygulama almalıdır; ya da tek bir tane kullanıp titizlikle sıfırlayın.
- **`processHandlers: false` ayarını unutmak.** `processHandlers: false` olmadan her test uygulaması `process` üzerine `SIGTERM`/`SIGINT`/`SIGHUP` ve kritik hata işleyicilerini bağlar; bu da birden fazla test uygulamasının birbirini ezmesine yol açar. (Varsayılan kapatma görevlerini de atlamak istediğinizde bunu `disableGracefulShutdown: true` ile birleştirin.)
- **Gerçek arka uçlar kullanmak.** Testler yavaşlar ve kararsız (flaky) hale gelir. Sahte (fake) sürümler kullanın; gerçek arka uç testlerini ayrı, daha seyrek çalıştırılan bir suite'e ayırın.
- **Tek bir metodun bağlamasını (wiring) test etmek.** Bu bir birim testinin işidir. Entegrasyon testleri modül düzeyindeki etkileşimleri kapsamalıdır.

→ [Teste Genel Bakış](./overview.md) sayfasına dönün.
