---
sidebar_position: 2
id: "tr/titan/testing/di-overrides"
slug: "/tr/docs/titan/testing/di-overrides"
title: "DI Geçersiz Kılmaları"
description: "Testler için sağlayıcıları değiştirme — fake'ler, stub'lar, bellek içi implementasyonlar."
locale: "tr"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "55f8d9f003ac8e05"
---

# DI Geçersiz Kılmaları {#di-overrides}

Konteynerin merkezi rolü test yazmayı kolaylaştırır: herhangi bir sağlayıcıyı bir test dublörüyle değiştirin; her tüketici herhangi bir kod değişikliği olmadan bu dublörü çözümler. Bu sayfa, bir Titan testinde — konteyner düzeyinde, `Application.create` düzeyinde ve `@omnitron-dev/testing/titan` yardımcılarıyla — bir sağlayıcının *nasıl* değiştirileceğine dair başvuru kaynağıdır.

## Geçersiz kılma nasıl çalışır {#how-overriding-works}

Bir Nexus konteyneri kayıtları token'a göre anahtarlar ve **bir token için yapılan son kayıt geçerli olur**. Bu nedenle geçersiz kılma, yalnızca orijinal kayıt yerini aldıktan sonra bir token'ı farklı bir sağlayıcı tanımıyla yeniden kaydetmektir.

Bir sağlayıcı tanımı standart Nexus biçimindedir (`useClass`, `useValue`, `useFactory`, `useToken` veya yalın bir constructor — bkz. `packages/titan/src/nexus/types.ts` dosyasında `Provider` içindeki `Provider`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Mevcut bir kaydın üzerine yeniden kayıt yapmayı zorlamak için `{ override: true }` geçirin:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application`, aynı yüzeyi `app.register(token, provider, { override: true })` olarak sunar.

## `Application.create` üzerinden geçersiz kılma {#overriding-through-applicationcreate}

Bir entegrasyon testi için tam bir uygulama başlattığınızda `providers` seçeneğini — `[token, providerDefinition]` **tuple'larından** oluşan bir diziyi — geçirin:

```typescript
import { Application } from '@omnitron-dev/titan';

const app = await Application.create({
  modules:   [AppModule],
  providers: [
    [Database, { useClass: FakeDatabase }],
    [REDIS,    { useValue: fakeRedis     }],
  ],
  disableGracefulShutdown: true,
});
```

`providers` biçimi `packages/titan/src/application/application.ts` dosyasında `IModuleOptions.imports` içindeki `CreateOptions` tarafından tanımlanır:

```typescript
providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
```

`create()` bunları konteynere modüller bağlandıktan **sonra** kaydeder (`Application.create`–288 — modüller 269–274. satırlarda, `providers` hemen ardından); bu sayede her tuple'ın tanımı, modülün aynı token için bildirdiği her şeyin yerine geçer. Ayrı bir `overrides` seçeneği yoktur — geçersiz kılma mekanizması `providers`'dır.

Her tuple'ın sağlayıcı tanımı standart Nexus biçimini kullanır:

```typescript
providers: [
  [Database, { useClass: FakeDatabase }],          // construct a fake
  [Clock,    { useValue: { now: () => 0 } }],       // pin a value
  [Cache,    { useFactory: () => new MapCache() }], // build per resolution
]
```

Tüm modüller ve sağlayıcılar kaydedildikten sonra `create()`, `container.eagerlyInitialize()` (`Application.create`) çağrısını yapar; böylece singleton sağlayıcılar — fake'leriniz dahil — `create()` çözümlenmeden önce oluşturulur.

## Fake, mock ve stub karşılaştırması {#fake-vs-mock-vs-stub}

Üçü de geçerli üç yaklaşım:

- **Fake** — daha basit bir depo (bellek içi veritabanı, bellek içi önbellek) tarafından desteklenen çalışan bir implementasyon. Bağlantıların entegrasyon testleri için en iyisidir.
- **Mock** — çağrıları kaydeden ve yapılandırılmış yanıtlar döndüren programlanabilir bir dublör (`vi.fn()`). İş mantığının birim testleri için en iyisidir.
- **Stub** — sabit kodlanmış bir yanıt, programlama gerektirmez.

## Standart bir fake {#a-canonical-fake}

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

Bunu `providers` üzerinden bağlayın, ardından `beforeEach` içinde sıfırlayın:

```typescript
const app = await Application.create({
  modules:   [AppModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

Aynı fake her test düzeyinde çalışır — birim, entegrasyon, e2e.

## `@omnitron-dev/testing/titan` yardımcıları {#the-omnitron-devtestingtitan-helpers}

Testing paketi, konteyner düzeyindeki test yardımcılarını **`@omnitron-dev/testing/titan`** alt yolu altında sunar (paketin `exports` eşlemesindeki `"./titan"` girdisi). Bunlar paket kökünden dışa **aktarılmaz** — her zaman alt yoldan içe aktarın:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Bunlar başlatılmış bir `Application`'ı değil, bir `TestContainer`'ı (bir `Container` alt sınıfı) sarar. Tam yaşam döngüsünü ayağa kaldırmadan ayrıntılı mock'lama, casusluk (spying) ve etkileşim kaydı istediğinizde bunları kullanın.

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

Burada geçersiz kılma kanalı `mocks`'tır — her girdi token'ı için `{ useValue: mock }` kaydeder (isteğe bağlı spy sarmalamasıyla). `TestModule` ayrıca akıcı bir API sunar:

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
| ------ | ------ |
| `mock(token, mock, spy?)` | `mock` değerini token'ın değeri olarak kaydeder; isteğe bağlı olarak metotlarını spy'larla sarar. |
| `stub(token, partial)` | Kısmi bir implementasyon kaydeder. |
| `override(token)` | `{ useValue, useClass, useFactory }` döndürür — birini seçin. |
| `spy(token, method)` | Önceden kaydedilmiş örneğin bir metodunu spy ile izler. |
| `get(token)` | Test konteynerinden çözümler. |
| `resetMocks()` / `clearMocks()` / `restore()` | Mock yaşam döngüsü kontrolü. |
| `cleanup()` | Uygulamayı durdurur (`createApplication()` çağrıldıysa) ve konteyneri eski durumuna getirir. |

> `TestModule.createApplication()` bir `Application` oluşturur ve
> test konteynerini ekler, ancak **`start()` metodunu çağırmaz** — bu
> metot yaşam döngüsü testleri değil, konteyner çözümleme testleri içindir.
> Gerçek yaşam döngüsünü (`onStart`, modül sıralaması, hook'lar) sınamak için
> `Application.create({ ..., providers: [...] })` ile başlatın ve
> `app.start()` çağrısını kendiniz yapın (bkz. [Entegrasyon](./integration.md)).

### `MockProvider` ve `createMockProvider` {#mockprovider-and-createmockprovider}

İki ayrı yardımcı (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (112–126. satırlar) — her fonksiyonun bir `vi.fn()` hâline gelmesi için düz bir nesneyi sarar. Örneği doğrudan bir `useValue` sağlayıcısına verin:

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[MAILER, { useValue: mailer }]],
  disableGracefulShutdown: true,
});

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`** (95–97. satırlar) — bir yapılandırma nesnesinden (`MockProviderConfig`, 9–15. satırlar: `{ token, value?, factory?, spy?, autoMock? }`) bir `MockProviderDI` oluşturur. Nexus sağlayıcı tanımını almak için `.getProvider()` metodunu çağırın:

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[DATABASE, dbMock.getProvider()]],  // → { useValue: ... }
  disableGracefulShutdown: true,
});
```

`autoMock: true` ile (ve `value`/`factory` olmadan) sağlayıcı, erişilen her özellik için tembel şekilde bir `vi.fn()` döndüren bir proxy olur — sağlamanız gereken ancak hiç çağırmadığınız bir bağımlılık için kullanışlıdır.

## Modül düzeyinde geçersiz kılmalar {#module-level-overrides}

Bazen tek bir sağlayıcıyı değil, bütün bir *modülü* geçersiz kılmak istersiniz. Bir test varyantı tanımlayın ve gerçek modül yerine onu içe aktarın:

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
  disableGracefulShutdown: true,
});
```

Birçok testte altyapıyı (veritabanı, redis, dosya depolama) test dostu implementasyonlarla değiştirmek için kullanışlıdır. Bunun `create({ providers: [[token, def]] })` tuple biçiminden farklı olarak modül dekoratörünün `{ provide, useClass }` biçimini kullandığına dikkat edin.

## Değiştirmeden spy kullanma {#spying-without-replacing}

Bazen davranışı değiştirmeden çağrıları gözlemlemek istersiniz:

```typescript
import { vi } from 'vitest';

const real = app.resolve(LoggerService);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith('ready', expect.objectContaining({ port: 3000 }));
```

Spy implementasyonu sarar; yerini almaz. `TestModule.spy(token, method)` yardımcısı da test konteyneri üzerinde aynısını yapar.

## "İki gerçek, bir fake" deseni {#the-two-real-one-fake-pattern}

Yaygın bir entegrasyon kurulumu — gerçek logger, gerçek config, fake veritabanı, gerçek servisler:

```typescript
const app = await Application.create({
  modules:   [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
```

Gerçek bir veritabanının maliyetine katlanmadan bağlantı hatalarını yakalar.

## Kaçınılması gereken desenler {#anti-patterns}

- **Aşırı geçersiz kılma.** Her sağlayıcının mock'landığı bir test, kodu değil testi test eder. Yalnızca kontrol etmeniz gerekenleri geçersiz kılın.
- **Testler arasında paylaşılan değiştirilebilir fake'ler.** Tek bir `FakeDatabase` paylaşan iki test birbirinin verisini görür. Her test için yeni bir fake kullanın veya `beforeEach` içinde `reset()` çağırın.
- **Framework'ü test etme.** "Konteyner sağlayıcıları çözümlüyor mu?" sorusu framework'ün işidir. Kendi kodunuzu test edin; framework'e güvenin.
