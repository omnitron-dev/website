---
sidebar_position: 2
id: "tr/titan/testing/di-overrides"
slug: "/tr/docs/titan/testing/di-overrides"
title: "DI Geçersiz Kılmaları"
description: "Testler için sağlayıcıların değiştirilmesi — sahte (fake), stub ve bellek içi gerçeklemeler."
locale: "tr"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "0ed812e86453ad11"
---

# DI Geçersiz Kılmaları {#di-overrides}

Konteynerin merkezi rolü test yazmayı kolaylaştırır: herhangi bir sağlayıcıyı bir test ikiziyle değiştirdiğinizde, her tüketici kod değişikliği olmadan bu ikizi çözümler. Bu sayfa, bir Titan testinde bir sağlayıcının *nasıl* değiştirileceğine dair başvuru kılavuzudur — konteyner düzeyinde, `Application.create` düzeyinde ve `@omnitron-dev/testing/titan` yardımcılarıyla.

## Geçersiz kılma nasıl çalışır {#how-overriding-works}

Bir Nexus konteyneri kayıtları belirtece (token) göre anahtarlar ve `{ override: true }` geçilmediği sürece **yinelenen kayıtları varsayılan olarak reddeder** (`DuplicateRegistrationError`). Bu nedenle geçersiz kılma, ya bağımlı singleton çözümlenmeden önce `{ override: true }` ile kayıt yapmayı ya da belirteci kaydeden modülü değiştirmeyi gerektirir.

Bir sağlayıcı tanımı standart Nexus biçimindedir (`useClass`, `useValue`, `useFactory`, `useToken` seçeneklerinden biri veya yalın bir kurucu — bkz. `packages/titan/src/nexus/types.ts` içindeki `Provider`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Bir konteyner veya `Application` üzerindeki mevcut bir kaydı değiştirmek için `{ override: true }` geçirin:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application`, aynı arayüzü `app.register(token, provider, { override: true })` olarak sunar.

## `Application` ve `Application.create({ providers })` üzerinden geçersiz kılma {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` sağlayıcı ekler — modül belirteçlerini GEÇERSİZ KILMAZ"}
`Application.create({ modules: [AppModule], providers: [...] })`, her `[token, providerDefinition]` demetini **`{ override: true }` olmadan** kaydeder (`packages/titan/src/application/application.ts`). Eğer `AppModule` (veya içe aktarılan herhangi bir modül) `Database` kaydını zaten yaptıysa, `providers: [[Database, { useClass: FakeDatabase }]]` geçmek `DuplicateRegistrationError` fırlatır.
:::

Bir entegrasyon testinde bir modülün zaten kaydettiği bir sağlayıcıyı geçersiz kılmak için şu üç kalıptan birini kullanın:

1. `new Application(...)` üzerinde **başlatma öncesi `app.register(..., { override: true })`**:

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
app.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **Modül düzeyinde test değişimi** (`DatabaseModule` yerine `TestAppModule` tarafından içe aktarılan ve `Application.create(TestAppModule, ...)` çağrısına geçirilen `FakeDatabaseModule` — bkz. aşağıdaki [Modül düzeyinde geçersiz kılmalar](#module-level-overrides)).
3. `@omnitron-dev/testing/titan` paketinden **`createTestModule(...)`** (`.override(token).useClass(...)` / `.mock(...)` ile konteyner düzeyindeki testler için — aşağıya bakın).

**Kayıtlı olmayan** kök düzeyindeki bağımlılıkları (`UsersModule`'ün beklediği ancak kendisinin kaydetmediği belirteçleri) sağlarken `Application.create({ modules: [UsersModule], providers: [[token, def]] })` kullanın:

```typescript
// CreateOptions.providers shape:
// providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
const app = await Application.create({
  modules: [UsersModule], // expects Database, Clock, Cache — does not register them
  providers: [
    [Database, { useClass: FakeDatabase }],          // construct a fake
    [Clock,    { useValue: { now: () => 0 } }],       // pin a value
    [Cache,    { useFactory: () => new MapCache() }], // build per resolution
  ],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Tüm modüller ve sağlayıcılar kaydedildikten sonra `Application.create()`, `container.eagerlyInitialize()` metodunu çağırır; böylece sahte (fake) sağlayıcılarınız dahil tüm singleton sağlayıcılar `create()` çözümlenmeden önce oluşturulur.

## Fake, mock ve stub karşılaştırması {#fake-vs-mock-vs-stub}

Üç yaklaşım, hepsi geçerlidir:

- **Fake** — daha basit bir depolama birimiyle (bellek içi veritabanı, bellek içi önbellek) desteklenen çalışan bir gerçekleme. Bağlantıların (wiring) entegrasyon testleri için en iyisidir.
- **Mock** — çağrıları kaydeden ve yapılandırılmış yanıtlar döndüren programlanabilir bir ikiz (`vi.fn()`). İş mantığının birim testleri için en iyisidir.
- **Stub** — sabit kodlanmış bir yanıt, programlama gerektirmez.

## Kurallı bir fake örneği {#a-canonical-fake}

```typescript
import type { Database, User, NewUser } from './types.js';

export class FakeDatabase implements Database {
  private readonly users = new Map<string, User>();

  async findUser(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async createUser(input: NewUser): Promise<User> {
    const user = { id: crypto.randomUUID(), ...input };
    this.users.set(user.id, user);
    return user;
  }

  async deleteUser(id: string): Promise<void> {
    this.users.delete(id);
  }

  /** Test affordance: wipe between tests. */
  reset(): void {
    this.users.clear();
  }
}
```

Bunu `start()` öncesinde `{ override: true }` ile bağlayın, ardından `beforeEach` içinde sıfırlayın:

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

Aynı fake her test düzeyinde çalışır — birim, entegrasyon, uçtan uca (e2e).

## `@omnitron-dev/testing/titan` yardımcıları {#the-omnitron-devtestingtitan-helpers}

Test paketi, **`@omnitron-dev/testing/titan`** alt yolu altında (paketin `exports` eşlemesindeki `"./titan"` girdisi) konteyner düzeyinde test yardımcıları sunar. Bunlar paket kökünden dışa **aktarılmaz** — her zaman alt yoldan içe aktarın:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Bunlar başlatılmış bir `Application` yerine bir `TestContainer` (`Container` alt sınıfı) sarmalar. Tam yaşam döngüsünü ayağa kaldırmadan ince ayarlı mock'lama, casusluk (spying) ve etkileşim kaydı istediğinizde bunları kullanın.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` bir `TestModule` döndürür (`packages/testing/src/titan/test-module.ts` içindeki `createTestModule`). Seçenekleri (`TestModuleOptions`, aynı dosya 11–21. satırlar):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

`mocks` buradaki geçersiz kılma kanalıdır — her girdi, kendi belirteci için `{ useValue: mock }` kaydeder (isteğe bağlı spy sarmalamasıyla). `TestModule` ayrıca akıcı (fluent) bir API sunar:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

Metot referansı (`TestModuleBuilder.mock`–159):

| Metot | Etki |
| ----- | ---- |
| `mock(token, mock, spy?)` | `mock` değerini belirtecin değeri olarak kaydeder; isteğe bağlı olarak metotlarını spy'larla sarmalar. |
| `stub(token, partial)` | Kısmi bir gerçekleme kaydeder. |
| `override(token)` | `{ useValue, useClass, useFactory }` döndürür — birini seçin. |
| `spy(token, method)` | Zaten kayıtlı olan bir örneğin (instance) metodunu izler (spy). |
| `get(token)` | Test konteynerinden çözümler. |
| `resetMocks()` / `clearMocks()` / `restore()` | Mock yaşam döngüsü kontrolü. |
| `cleanup()` | Uygulamayı durdurur (`createApplication()` çağrıldıysa) ve konteyneri geri yükler. |

> `TestModule.createApplication()` bir `Application` oluşturur ve test konteynerini ekler, ancak **`start()` metodunu çağırmaz** — yaşam döngüsü testleri için değil, konteyner çözümleme testleri içindir. Gerçek yaşam döngüsünü (`onStart`, modül sıralaması, kancalar) test etmek için `new Application({ processHandlers: false, disableGracefulShutdown: true })` + `app.registerModule(...)` + `app.register(..., { override: true })` (veya `Application.create` içinde bir test modülü) ile başlatın ve `app.start()` çağrısını kendiniz yapın (bkz. [Entegrasyon](./integration.md)).

### `MockProvider` ve `createMockProvider` {#mockprovider-and-createmockprovider}

İki ayrı yardımcı (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (112–126. satırlar) — her fonksiyonun bir `vi.fn()` olması için düz bir nesneyi sarmalar. Örneği doğrudan bir `useValue` sağlayıcısına verin:

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(MAILER, { useValue: mailer }, { override: true });
await app.start();

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`** (95–97. satırlar) — bir yapılandırma nesnesinden (`MockProviderConfig`, 9–15. satırlar: `{ token, value?, factory?, spy?, autoMock? }`) bir `MockProviderDI` oluşturur. Nexus sağlayıcı tanımını almak için `.getProvider()` çağırın:

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE, dbMock.getProvider(), { override: true }); // → { useValue: ... }
await app.start();
```

`autoMock: true` ile (ve `value`/`factory` olmadan), sağlayıcı erişilen her özellik için tembel (lazily) olarak bir `vi.fn()` döndüren bir proxy olur — karşılamanız gereken ancak hiç çağırmadığınız bir bağımlılık için kullanışlıdır.

## Modül düzeyinde geçersiz kılmalar {#module-level-overrides}

Bazen tek bir sağlayıcıyı değil, bütün bir *modülü* geçersiz kılmak istersiniz. Bir test varyantı tanımlayın ve gerçek olanın yerine onu içe aktarın:

```typescript
@Module({
  providers: [{ provide: Database, useClass: FakeDatabase }],
  exports:   [Database],
})
class FakeDatabaseModule {}

@Module({
  imports: [
    FakeDatabaseModule,   // instead of DatabaseModule
    UsersModule,
    OrdersModule,
  ],
})
class TestAppModule {}

const app = await Application.create(TestAppModule, {
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Birçok test genelinde altyapıyı (veritabanı, redis, dosya depolama) test dostu gerçeklemelerle değiştirmek için kullanışlıdır. Bunun, `create({ providers: [[token, def]] })` demet biçiminden farklı olarak modül dekoratörü `{ provide, useClass }` biçimini kullandığını unutmayın.

## Değiştirmeden izleme (spying) {#spying-without-replacing}

Bazen davranışı değiştirmeden çağrıları gözlemlemek istersiniz:

```typescript
import { vi } from 'vitest';
import { LOGGER_TOKEN } from '@omnitron-dev/titan/module/logger';

// Resolve LOGGER_TOKEN (`ILogger`) — LoggerModule does not register the
// LoggerService class token, and LoggerService itself has no `.info()` method.
const real = app.resolve(LOGGER_TOKEN);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith(expect.objectContaining({ port: 3000 }), 'ready');
```

Spy, gerçeklemeyi sarmalar; onu değiştirmez. `TestModule.spy(token, method)` yardımcısı aynı işlemi test konteyneri üzerinde yapar.

## "İki gerçek, bir sahte" kalıbı {#the-two-real-one-fake-pattern}

Yaygın bir entegrasyon kurulumu — gerçek günlükleyici (logger), gerçek yapılandırma, sahte veritabanı, gerçek servisler (`UsersModule` kendi başına `Database` kaydı yapmadığında, `providers` bunu doğrudan sağlar):

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Gerçek bir veritabanının maliyetine katlanmadan bağlantı (wiring) hatalarını yakalar.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Çok fazla geçersiz kılma yapmak.** Her sağlayıcının mock'landığı bir test, kodu değil testi test eder. Yalnızca kontrol etmeniz gerekenleri geçersiz kılın.
- **Testler arasında değiştirilebilir paylaşılan fake'ler kullanmak.** Aynı `FakeDatabase` örneğini paylaşan iki test birbirinin verilerini görür. Her test için yeni bir fake kullanın veya `beforeEach` içinde `reset()` çağırın.
- **Çerçeveyi (framework) test etmek.** "Konteyner sağlayıcıları çözümlüyor mu?" sorusu çerçevenin işidir. Kendi kodunuzu test edin; çerçeveye güvenin.
