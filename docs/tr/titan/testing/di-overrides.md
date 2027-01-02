---
sidebar_position: 2
id: "tr/titan/testing/di-overrides"
slug: "/tr/docs/titan/testing/di-overrides"
title: "DI Geçersiz Kılmaları"
description: "Testler için sağlayıcıları değiştirme — fake, stub ve bellek içi uygulamalar."
locale: "tr"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "5f35420691cd7f9b"
---

# DI Geçersiz Kılmaları {#di-overrides}

Kapsayıcının (container) merkezi rolü test yazmayı kolaylaştırır: herhangi bir sağlayıcıyı (provider) bir test ikilisiyle (test double) değiştirdiğinizde, tüm tüketiciler kod değişikliği gerektirmeden bu ikiliyi çözümler. Bu sayfa; bir Titan testinde kapsayıcı düzeyinde, `Application.create` düzeyinde ve `@omnitron-dev/testing/titan` yardımcılarıyla bir sağlayıcının *nasıl* değiştirileceğine dair referans niteliğindedir.

## Geçersiz kılma nasıl çalışır {#how-overriding-works}

Bir Nexus kapsayıcısı kayıtları belirtece (token) göre anahtarlar ve `{ override: true }` geçirilmediği sürece **varsayılan olarak yinelenen kayıtları reddeder** (`DuplicateRegistrationError`). Bu nedenle geçersiz kılma (overriding) işlemi, bağımlı singleton çözümlenmeden önce `{ override: true }` ile kayıt yapmayı ya da belirteci kaydeden modülü değiştirmeyi gerektirir.

Bir sağlayıcı tanımı standart Nexus biçimindedir (`useClass`, `useValue`, `useFactory`, `useToken` seçeneklerinden biri veya yalın bir kurucu — bkz. `packages/titan/src/nexus/types.ts` içindeki `Provider`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Bir kapsayıcıdaki veya `Application` üzerindeki mevcut bir kaydı değiştirmek için `{ override: true }` geçirin:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application`, `app.register(token, provider, { override: true })` olarak aynı arayüzü sunar.

## `Application` üzerinde ve `Application.create({ providers })` aracılığıyla geçersiz kılma {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` sağlayıcı ekler — modül belirteçlerini (token) GEÇERSİZ KILMAZ"}
`Application.create({ modules: [AppModule], providers: [...] })` her `[token, providerDefinition]` demetini **`{ override: true }` olmadan** kaydeder (`packages/titan/src/application/application.ts`). Eğer `AppModule` (veya içe aktarılan herhangi bir modül) `Database` sağlayıcısını zaten kaydettiyse, `providers: [[Database, { useClass: FakeDatabase }]]` geçirmek `DuplicateRegistrationError` hatası fırlatır.
:::

Bir entegrasyon testinde bir modülün zaten kaydettiği bir sağlayıcıyı geçersiz kılmak için aşağıdaki üç desenden birini kullanın:

1. **`new Application(...)` üzerinde başlatma öncesi `app.container.register(..., { override: true })`** (`Application.register` / `Application.resolve` bir `Token<T>` gerektirdiğinden, sınıf belirteçlerini doğrudan kaydederken `app.container` kullanın):

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **Modül düzeyinde test değişimi** (`DatabaseModule` yerine `TestAppModule` tarafından içe aktarılan ve `Application.create(TestAppModule, ...)` içine geçirilen `FakeDatabaseModule` — aşağıdaki [Modül düzeyinde geçersiz kılmalar](#module-level-overrides) bölümüne bakın).
3. **`@omnitron-dev/testing/titan` paketinden `createTestModule(...)`** (`.override(token).useClass(...)` / `.mock(...)` ile kapsayıcı düzeyindeki testler için — aşağıya bakın).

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

Tüm modüller ve sağlayıcılar kaydedildikten sonra `Application.create()` yöntemi `container.eagerlyInitialize()` çağrısını yapar; böylece sahte (fake) uygulamalarınız da dahil olmak üzere singleton sağlayıcılar, `create()` çözümlenmeden önce oluşturulur.

## Fake, mock ve stub karşılaştırması {#fake-vs-mock-vs-stub}

Üç farklı yaklaşım vardır ve hepsi geçerlidir:

- **Fake** — daha basit bir depolama birimiyle (bellek içi veritabanı, bellek içi önbellek) desteklenen çalışan bir uygulama. Bağlantı (wiring) entegrasyon testleri için en uygunudur.
- **Mock** — çağrıları kaydeden ve yapılandırılmış yanıtlar döndüren programlanabilir bir ikili (`vi.fn()`). İş mantığının birim testleri için en uygunudur.
- **Stub** — programlama gerektirmeyen, sabit kodlanmış (hard-coded) yanıt.

## Kanonik bir fake {#a-canonical-fake}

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

`start()` öncesinde `{ override: true }` ile bağlayın, ardından `beforeEach` içinde sıfırlayın:

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.container.resolve(Database) as FakeDatabase).reset();
});
```

Aynı fake her test düzeyinde — birim, entegrasyon, uçtan uca (e2e) — çalışır.

## `@omnitron-dev/testing/titan` yardımcıları {#the-omnitron-devtestingtitan-helpers}

Test paketi, kapsayıcı düzeyindeki test yardımcılarını **`@omnitron-dev/testing/titan`** alt yolu altında sunar (paketin `exports` eşlemesindeki `"./titan"` girdisi). Bunlar paket kökünden dışa aktarılmaz — her zaman alt yoldan içe aktarın:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Bunlar başlatılmış bir `Application` yerine bir `TestContainer` (`Container` alt sınıfı) sarmalar. Tam yaşam döngüsünü ayağa kaldırmadan ayrıntılı mock'lama, spy'lama ve etkileşim kaydı istediğinizde bunları kullanın.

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

Yalnızca `.override(token).useValue/useClass/useFactory` arka planda `{ override: true }` geçirir. `options.mocks`, `.mock()` ve `.stub()` kayıtları `{ override: true }` **olmadan** yapar — bunları kayıtlı olmayan belirteçler için kullanın (zaten kayıtlı bir belirteç geçirmek `DuplicateRegistrationError` fırlatır; mevcut bir kaydı değiştirmek için `.override()` kullanın). Ayrıca `.stub()` yönteminin fonksiyon olmayan özellikleri `vi.fn(() => value)` ile sarmaladığını unutmayın:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides & mocks (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: () => true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

Yöntem referansı (`TestModule`):

| Yöntem | Etki |
| ------ | ------ |
| `mock(token, mock, spy?)` | `mock` nesnesini kayıtlı olmayan bir belirtecin değeri olarak kaydeder (`{ override: true }` olmadan); isteğe bağlı olarak yöntemlerini spy'lar ile sarmalar. |
| `stub(token, partial)` | Kayıtlı olmayan bir belirtece kısmi bir uygulama kaydeder (fonksiyon olmayan özellikleri `vi.fn(() => value)` ile sarmalar). |
| `override(token)` | `{ override: true }` ile `{ useValue, useClass, useFactory }` döndürür — mevcut kayıtları değiştirir. |
| `spy(token, method)` | Zaten kayıtlı olan örneğin bir yöntemini izler (spy). |
| `get(token)` | Test kapsayıcısından çözümler. |
| `resetMocks()` / `clearMocks()` / `restore()` | Mock yaşam döngüsü kontrolü. |
| `cleanup()` | Test kapsayıcısını temizler ve eski haline getirir. |

> **Uyarı (`v0.4.51`):** `TestModule.createApplication()`, yalnızca getter olan `Application.container` özelliğine atama yaptığı için `TypeError` fırlatır. Kapsayıcı düzeyindeki testler için `harness.get(token)` kullanın veya tam yaşam döngüsü testleri için `new Application({ processHandlers: false, disableGracefulShutdown: true })` + `app.registerModule(...)` + `app.container.register(..., { override: true })` + `await app.start()` (veya `Application.create` içinde bir test modülü) oluşturun (bkz. [Entegrasyon](./integration.md)).

### `MockProvider` ve `createMockProvider` {#mockprovider-and-createmockprovider}

İki ayrı yardımcı (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (112–126. satırlar) — her fonksiyonun bir `vi.fn()` haline gelmesi için düz bir nesneyi sarmalar. Örneği doğrudan bir `useValue` sağlayıcısına verin:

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

`autoMock: true` ile (ve `value`/`factory` olmadan), sağlayıcı erişilen her özellik için tembel (lazy) olarak bir `vi.fn()` döndüren bir proxy olur — karşılamanız gereken ancak hiç çağırmadığınız bir bağımlılık için kullanışlıdır.

## Modül düzeyinde geçersiz kılmalar {#module-level-overrides}

Bazen tek bir sağlayıcıyı değil, tüm bir *modülü* geçersiz kılmak istersiniz. Bir test varyantı tanımlayın ve gerçeği yerine onu içe aktarın:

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

Altyapıyı (veritabanı, redis, dosya depolama) birçok test genelinde test dostu uygulamalarla değiştirmek için kullanışlıdır. Bunun, `create({ providers: [[token, def]] })` demet biçiminden farklı olarak modül dekoratörü `{ provide, useClass }` biçimini kullandığına dikkat edin.

## Değiştirmeden casusluk (spying) yapma {#spying-without-replacing}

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

Spy uygulamayı sarmalar; onu değiştirmez. `TestModule.spy(token, method)` yardımcısı da test kapsayıcısına karşı aynı işlemi yapar.

## "İki gerçek, bir sahte" deseni {#the-two-real-one-fake-pattern}

Yaygın bir entegrasyon kurulumu — gerçek günlükleyici (logger), gerçek yapılandırma (config), sahte veritabanı, gerçek servisler (`UsersModule`'ün `Database`'i kendisinin kaydetmediği durumlarda `providers` bunu doğrudan sağlar):

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Gerçek bir veritabanının maliyetine katlanmadan bağlantı (wiring) hatalarını yakalar.

## Kaçınılması gereken pratikler {#anti-patterns}

- **Aşırı geçersiz kılma.** Her sağlayıcının mock'landığı bir test, kodu değil testi test eder. Yalnızca kontrol etmeniz gerekenleri geçersiz kılın.
- **Testler arasında paylaşılan değiştirilebilir (mutable) fake'ler.** Aynı `FakeDatabase` örneğini paylaşan iki test birbirinin verilerini görür. Test başına yeni bir fake kullanın veya `beforeEach` içinde `reset()` çağırın.
- **Çerçeveyi (framework) test etmek.** "Kapsayıcı sağlayıcıları çözümlüyor mu?" sorusu çerçevenin işidir. Kendi kodunuzu test edin; çerçeveye güvenin.
