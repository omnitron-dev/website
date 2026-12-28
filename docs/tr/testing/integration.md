---
sidebar_position: 3
id: "tr/testing/integration"
slug: "/tr/docs/testing/integration"
title: "Entegrasyon örüntüleri"
description: "Gerçek Application, sahte sınırlar — ölçeklenebilir tarifler."
locale: "tr"
canonicalId: "testing/integration"
canonicalSha256: "1abefa63101bb562"
---

# Entegrasyon örüntüleri {#integration-patterns}

Hataların yaklaşık %70'i entegrasyon katmanında gizlenir. Modüller
gerçek DI ile birbirine bağlanır, ancak harici servisler (veritabanı, e-posta gönderici,
ödeme sağlayıcısı, S3) sahte (fake) sürümlerle değiştirilir. En yüksek
sinyal-gürültü oranına sahip katman burasıdır.

## Temel örüntü {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let mod: TestModule;

  beforeEach(() => {
    // `TestModuleOptions.modules` expects `IModule` instances (for example
    // `new AppModule()` or an object implementing `IModule`), not bare `@Module`
    // class constructors.
    mod = createTestModule({
      modules: [new AppModule()],
      providers: [
        [MAILER_TOKEN, { useClass: FakeMailer }],
        [PAYMENT_PROVIDER, { useClass: FakeProvider }],
      ],
    });
  });

  afterEach(async () => {
    await mod.cleanup();
  });

  it('happy path', async () => {
    const container = mod.getContainer();
    const users = container.resolve(UsersService);
    const mailer = container.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

Bileşenler:

- **`createTestModule`**, modüllerinizden, sağlayıcı geçersiz kılmalarından (override)
  ve mock'lardan bir konteyner oluşturur. Bir test yalnızca konteynere değil,
  tam `Application` yaşam döngüsüne ihtiyaç duyduğunda üzerinde `createApplication()`
  çağrısı yapın.
- **`providers`**, `[token, definition]` çiftleri alır ve harici sınırlardaki
  servisleri sahte uygulamalarla değiştirir. `mocks` ise sınıf yerine bir mock
  nesnesi istediğinizde `{ token, mock, spy? }` girdilerini alır.
- **`getContainer().resolve(...)`**, sahte servisler de dahil olmak üzere her
  şeyi dışarı çeker; böylece test neyin çağrıldığını inceleyebilir.
- **`cleanup()`**, konteyneri ve onun başlattığı her şeyi sonlandırır (dispose).

İşlem (transaction) izolasyonu bu API'nin bir parçası değildir — bunu modülünüzün
çözümlediği bağlantı etrafında kendi `beforeEach`/`afterEach` kancalarınızda
ayarlayın ya da her worker'a kendi veritabanını verin (aşağıya bakın).

## Sahte (fake) örüntüleri {#fake-patterns}

### Sahte e-posta gönderici {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Yalnızca çağrıları kaydeder. İşlemden sonra `sent` üzerinde doğrulama (assert) yapın.

### Sahte saat {#fake-clock}

```typescript
import { vi } from 'vitest';

beforeEach(() => vi.useFakeTimers());
afterEach(()  => vi.useRealTimers());

it('respects backoff', async () => {
  const promise = withRetry(() => failOnce());
  await vi.advanceTimersByTimeAsync(500);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(await promise).toBe('success');
});
```

**Zamana bağlı her şey** için — backoff, TTL, cron, debounce — sahte zamanlayıcılar
kullanın. Gerçek saatler testleri yavaşlatır ve kararsız (flaky) hale getirir.

### Stub'lanmış harici HTTP {#stubbed-external-http}

```typescript
import { setupServer } from 'msw/node';
import { http, HttpResponse } from 'msw';

const server = setupServer(
  http.get('https://api.partner.example/v1/users/:id', () =>
    HttpResponse.json({ id: 'remote-1', email: 'partner@x.com' })),
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(()  => server.close());
```

[`msw`](https://mswjs.io/), uygulama kodunu değiştirmeden ağ katmanında
istekleri yakalar.

## Veritabanı izolasyonu ve temizliği {#transaction-rollback-in-detail}

Bir test paketi tekrarlanabilir şema temizliği, başlangıç verisi yükleme (seeding)
veya paket bazlı izole şemalara ihtiyaç duyduğunda `@omnitron-dev/testing/titan`
paketinden `DatabaseTestingModule.forTest(...)` ve `DatabaseTestingService`
kullanın:

```typescript
import {
  createTestModule,
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

const mod = createTestModule({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    new AppModule(),
  ],
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await mod.getContainer().resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Testler arasında tabloları temizlemek ve isteğe bağlı olarak yeniden veri
yüklemek için test kancalarınızda `await dbTesting.beforeEach()` ve
`await dbTesting.afterEach()` çağırın; kapanışta (teardown) ise
`await dbTesting.afterAll()` çağırın. Bir test kendi PostgreSQL sorgularını
bir işlem (transaction) içine sardığında, `dbTesting.createSavepoint('sp1')` ve
`dbTesting.rollbackToSavepoint('sp1')` tüm veritabanını boşaltmadan (truncate)
iç içe değişiklikleri geri alır; `assertDatabaseHas`, `assertDatabaseMissing` ve
`assertDatabaseCount` ise saklanan satırları doğrudan doğrular.

**Uyarı**: İşlem kapsamlı izolasyon yalnızca aynı bağlantı üzerindeki sorguları
kapsar; birden fazla bağlantıya yayılan testler, işlemler arasında henüz
onaylanmamış (uncommitted) yazma işlemlerini görmez. Bu tür testleri E2E'ye
taşıyın veya `DatabaseTestingModule.createIsolatedModule()` kullanın.

## Yaşam döngüsü testi {#lifecycle-test}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { Module } from '@omnitron-dev/titan/decorators';
import type { IModule } from '@omnitron-dev/titan/nexus';

it('runs lifecycle hooks in module order', async () => {
  const calls: string[] = [];

  @Module({ providers: [] })
  class AModule implements IModule {
    readonly name = 'A';
    async onStart() { calls.push('A'); }
  }

  @Module({ imports: [AModule], providers: [] })
  class BModule implements IModule {
    readonly name = 'B';
    async onStart() { calls.push('B'); }
  }

  const mod = createTestModule({ modules: [new AModule(), new BModule()] });
  const app = await mod.createApplication();
  await app.start();

  expect(calls).toEqual(['A', 'B']);
  await mod.cleanup();
});
```

Yaşam döngüsü sıralamasını, kanca (hook) tetiklenmesini ve temizlik sonlandırmasını (disposal) doğrular.

## Veritabanı entegrasyonu {#database-integration}

### Bellek içi SQLite {#in-memory-sqlite}

Hızlı, bağımlılıksız bellek içi SQLite istediğinizde `@omnitron-dev/testing/titan`
paketinden `createTestDatabase` veya `withTestDatabase` yardımcılarını
`forceSqlite: true` ile kullanın:

```typescript
import { withTestDatabase, DatabaseTestingModule, createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const mod = createTestModule({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      new AppModule(),
    ],
  });
  try {
    // Run assertions against ctx.connection
  } finally {
    await mod.cleanup();
  }
});
```

Şu durumlarda kullanın:
- Testler ağırlıklı olarak okuma odaklıysa ve Postgres'e özgü özellikler
  kullanılmıyorsa.
- Hız > gerçekçilik ise.

`forceSqlite: true` verilmediğinde, `createTestDatabase({ dialect: 'postgres' })`
Docker kullanılabilir durumdaysa otomatik olarak bir Docker konteyneri başlatır,
aksi halde bellek içi SQLite'a geri döner (geri dönmek yerine hata vermesi için
`requireDocker: true` geçin).

### Gerçek Postgres {#real-postgres}

RLS, tetikleyiciler (triggers), danışma kilitleri (advisory locks) veya jsonb
sorguları önemli olduğunda ya da şema Postgres'e özgü olduğunda gerçek bir
Postgres kullanın. Paylaşılan test yığınına ortam (env) yardımcıları üzerinden
erişilebilir:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [new AppModule()],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Docker ile yönetilen test veritabanı {#docker-managed-test-db}

Bir test paketi paylaşılan yığın yerine kendi örneğine ihtiyaç duyduğunda:

```typescript
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(() => {
  const port = postgres.ports.get(5432);
  mod = createTestModule({
    modules: [new AppModule()],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgres://test:test@localhost:${port}/test` }]],
  });
});
```

`port: 'auto'`, işletim sisteminden boş bir port ister ve birden fazla test
paketinin paralel çalışmasını sağlayan şey budur — sabit bir port çakışmaya yol
açar ve oluşan hata testin hiç seçmediği bir portu gösterir.

## Netron entegrasyon testleri {#netron-integration-tests}

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';
import type { Application } from '@omnitron-dev/titan';

describe('end-to-end users service', () => {
  let mod: TestModule;
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    mod = createTestModule({ modules: [new AppModule()] });
    app = await mod.createApplication();
    await app.start();

    // Register the transport server with `port: 0` and read back the port
    // the OS assigned — the server reports the port it bound, not the one
    // it was asked for.
    const port = app.netron.transportServers.get('http')!.port!;
    client = new NetronClient({ url: `http://localhost:${port}` });
    await client.connect();
  });

  afterEach(async () => {
    await client.disconnect();
    await mod.cleanup();
  });

  it('returns a user over the wire', async () => {
    const users = await client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

Bu en yüksek değere sahip entegrasyon testidir — gerçek kablo formatı (wire format),
gerçek serileştirme, gerçek kimlik doğrulama, gerçek ara katman (middleware).
Mock'lanmış RPC testlerinin kaçırdığı çok büyük bir hata sınıfını yakalar.

## Olay güdümlü doğrulamalar {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const container = mod.getContainer();
  const bus = container.resolve(EVENT_BUS_TOKEN);
  const users = container.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents`, istenen sırada her olay adı için bir yük (payload) ile
çözümlenir. Beklemeyi eylemi tetiklemeden **önce** kurun — yarış koşulu (race) içermez.
İlkini beklemek yerine yayılan her şeyi incelemek istediğinizde alternatif
olarak `createEventSpy(bus, 'user.created')` kullanılır.

## Özel rotalar {#custom-routes}

RPC yanındaki özel rotalar kendi testlerine ihtiyaç duyar:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Rotaya düz bir `fetch` isteği atın; durum kodunu, başlıkları (headers) ve
gövdeyi (body) doğrulayın.

## Hız bütçesi {#speed-budget}

Bir entegrasyon paketinin hızlı kalabilmesi için:

| Katman | Test başına bütçe |
| ---- | --------------- |
| Yalın modül | <50 ms |
| Bellek içi veritabanı ile | <100 ms |
| Postgres geri alma (rollback) ile | <200 ms |
| Gerçek HTTP gidiş-dönüşü (roundtrip) ile | <500 ms |
| Docker başlatma (bootstrap) ile | genel test paketinin dışında tutulur |

Bu sınırları aşıyorsanız muhtemelen tek bir testte çok fazla şey test
ediyorsunuzdur — testi bölün veya E2E'ye taşıyın.

## CI ile ilgili dikkat edilecek noktalar {#ci-considerations}

- **Paralellik**: Vitest dosya başına işlem çatallar (fork). Aynı dosya içindeki
  testler bir süreci paylaşır; farklı dosyalardaki testler paylaşmaz. Dosya
  düzeyindeki durumu (state) en aza indirin.
- **Veritabanı bağlantıları**: Test yapılandırmasında havuz (pool) boyutunu
  sınırlayın; çok sayıda paralel worker + büyük havuz = bağlantı tükenmesi.
- **Konteyner yeniden kullanımı**: CI'da Docker konteynerlerini çalıştırmalar
  arasında yeniden kullanmayı tercih edin (bilinen bir adla işaretleyin +
  otomatik durdurmayı kapatın).
- **Snapshot güncellemeleri**: Açık `pnpm test --update` komutu arkasında
  tutun — CI'da asla otomatik güncellemeyin.

## En iyi uygulamalar {#best-practices}

- **Tek test, tek davranış.** Başarısız olan bir test tek bir değişikliğe
  işaret etmelidir.
- **Entegrasyonda gerçek DI kullanın**, stub değil. DI stub'ları bağlantı
  (wiring) hatalarını gizler.
- **Gerçek Application** yaşam döngüsü, mock'lanmış kancalar değil.
- **Sınırlarda geçersiz kılın (override)**: e-posta gönderici, ödeme sağlayıcısı,
  üçüncü taraf API'ler. Dahili servisleri geçersiz kılmayın.
- **Saati taklit edin (fake)**, asla sleep kullanmayın.

## Kaçınılması gereken örüntüler {#anti-patterns}

- **Log çıktısı üzerinde doğrulama yapmak.** Loglar değişir; gözlemlenebilir
  durum (state) üzerinde doğrulama yapın.
- **Özel (private) durum üzerinde doğrulama yapmak.** İnceleme için genel
  (public) API'leri kullanın.
- **Test sırasını birbirine bağlamak.** Her test tek başına çalışabilmelidir.
- **Testler arasında uygulamayı paylaşmak** (uygun sıfırlama olmadan). Testler
  arasında durum sızıntıları sinsi hatalara yol açar.
- **Deterministik olmayan çıktılar için snapshot testleri.** Zaman damgaları,
  ID'ler, hash'ler — hariç tutun veya temizleyin (sanitise).

## Ayrıca bkz. {#see-also}

- [Testlere genel bakış](./index.md)
- [Testing paketi](./testing-package.md) — `createTestModule` ve veritabanı test API'si
- [React bileşen testi](./react.md)
- [Çalışma zamanları arası test](./cross-runtime.md)
- [Titan / Test / DI geçersiz kılmaları](../titan/testing/di-overrides.md)
