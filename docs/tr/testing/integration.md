---
sidebar_position: 3
id: "tr/testing/integration"
slug: "/tr/docs/testing/integration"
title: "Entegrasyon kalıpları"
description: "Gerçek Application, sahte sınırlar — ölçeklenen tarifler."
locale: "tr"
canonicalId: "testing/integration"
canonicalSha256: "9e09319977dc1322"
---

# Entegrasyon kalıpları {#integration-patterns}

Hataların yaklaşık %70'i entegrasyon katmanında gizlenir. Modüller gerçek DI ile
birbirine bağlanır; ancak harici servisler (veritabanı, e-posta gönderici,
ödeme sağlayıcısı, S3) sahte (fake) uygulamalarla değiştirilir. Sinyal-gürültü
oranının en yüksek olduğu katman burasıdır.

## Temel kalıp {#the-base-pattern}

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

Parçalar:

- **`createTestModule`**, `mod.getContainer()` aracılığıyla konteyner düzeyindeki
  testler için modüllerinizden, provider geçersiz kılmalarından ve mock'lardan
  bir DI konteyneri oluşturur. Bir test tam `Application` yaşam döngüsüne
  (`start()` / `stop()`, modül kancaları, Netron dinleyicileri) ihtiyaç
  duyduğunda, bunu doğrudan
  `Application.create({ modules, providers, disableGracefulShutdown: true })`
  ile oluşturun (bkz. [`TestModule.createApplication()` uyarısı](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`providers`**, `[token, definition]` çiftlerini alır ve harici sınır
  servislerini sahte uygulamalarla değiştirir. `mocks` ise bir sınıf yerine
  mock nesnesi istediğinizde `{ token, mock, spy? }` girdilerini alır.
- **`getContainer().resolve(...)`**, sahteler de dahil olmak üzere her şeyi
  dışarı çeker; böylece test nelerin çağrıldığını inceleyebilir.
- **`cleanup()`**, konteyneri ve başlattığı her şeyi sonlandırıp temizler.

Transaction izolasyonu bu API'nin bir parçası değildir; bunu modülünüzün
çözümlediği bağlantı etrafında kendi `beforeEach`/`afterEach` kancalarınızda
ayarlayın veya her worker'a kendi veritabanını verin (aşağıya bakın).

## Sahte kalıpları {#fake-patterns}

### Sahte e-posta gönderici {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Yalnızca çağrıları kaydeder. İşlemden sonra `sent` üzerinde doğrulama yapın.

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

**Zamana bağlı her şey** için — backoff, TTL, cron, debounce — sahte
zamanlayıcılar kullanın. Gerçek saatler testleri yavaşlatır ve kararsız
(flaky) hale getirir.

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

Bir test paketi tekrarlanabilir şema temizliğine, başlangıç verisi eklemeye
(seeding) veya paket başına izole şemalara ihtiyaç duyduğunda
`@omnitron-dev/testing/titan` içinden `DatabaseTestingModule.forTest(...)` ve
`DatabaseTestingService` kullanın:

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
eklemek için test kancalarınızda `await dbTesting.beforeEach()` ile
`await dbTesting.afterEach()` çağırın, temizlik (teardown) aşamasında ise
`await dbTesting.afterAll()` çağırın. Bir test kendi PostgreSQL sorgularını
bir transaction içine aldığında, `dbTesting.createSavepoint('sp1')` ve
`dbTesting.rollbackToSavepoint('sp1')` tüm veritabanını temizlemeden (truncate
etmeden) iç içe değişiklikleri geri alır. `assertDatabaseHas`,
`assertDatabaseMissing` ve `assertDatabaseCount` metodları `Promise<boolean>`
döndürür ve kendi başlarına hata fırlatmazlar — bunları her zaman
`expect(await dbTesting.assertDatabaseHas(...)).toBe(true)` içine sarın.

**Uyarı**: transaction kapsamlı izolasyon yalnızca aynı bağlantı üzerindeki
sorguları kapsar; birden fazla bağlantıya yayılan testler, transaction'lar
arasındaki onaylanmamış yazmaları göremez. Bunları E2E testlerine taşıyın
veya `Promise<{ module, service?, cleanup }>` döndüren
`DatabaseTestingModule.createIsolatedModule()` çağrısını `await` edin.

## Yaşam döngüsü testi {#lifecycle-test}

```typescript
import { Application } from '@omnitron-dev/titan';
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

  const app = await Application.create({
    modules:                 [AModule, BModule],
    disableGracefulShutdown: true,
    processHandlers:         false,
  });
  await app.start();

  try {
    expect(calls).toEqual(['A', 'B']);
  } finally {
    await app.stop();
  }
});
```

Yaşam döngüsü sıralamasını, kanca tetiklenmesini ve temizlik sonlandırmasını
doğrular.

## Veritabanı entegrasyonu {#database-integration}

### Bellek içi SQLite {#in-memory-sqlite}

Hızlı, bağımlılıksız bellek içi SQLite istediğinizde
`@omnitron-dev/testing/titan` içinden `createTestDatabase` veya
`withTestDatabase` fonksiyonlarını `forceSqlite: true` ile kullanın:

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
- Testler okuma ağırlıklı olduğunda ve Postgres'e özgü özellikler
  kullanılmadığında.
- Hız > gerçekçilik olduğunda.

`forceSqlite: true` olmadan `createTestDatabase({ dialect: 'postgres' })`,
Docker kullanılabilir durumdayken otomatik olarak bir Docker konteyneri
başlatır, aksi halde bellek içi SQLite'a geri döner (geri dönmek yerine hata
vermesi için `requireDocker: true` geçin).

### Gerçek Postgres {#real-postgres}

RLS, trigger'lar, advisory lock'lar veya jsonb sorguları önemli olduğunda ya
da şema Postgres'e özgü olduğunda gerçek bir Postgres kullanın. Paylaşılan
test yığınına env yardımcıları üzerinden erişilebilir:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [new AppModule()],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Docker tarafından yönetilen test veritabanı {#docker-managed-test-db}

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
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  mod = createTestModule({
    modules: [new AppModule()],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` }]],
  });
});
```

`port: 'auto'` işletim sisteminden boş bir port ister ve birden fazla test
paketinin paralel çalışmasını sağlayan şey budur — sabit bir port çakışmaya
neden olur ve hata mesajı testin hiç seçmediği bir portu gösterir.

## Netron entegrasyon testleri {#netron-integration-tests}

```typescript
import { Application } from '@omnitron-dev/titan';
import { NetronClient } from '@omnitron-dev/netron-browser';

describe('end-to-end users service', () => {
  let app: Application;
  let client: NetronClient;

  beforeEach(async () => {
    app = await Application.create({
      modules:                 [AppModule],
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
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
    await app.stop();
  });

  it('returns a user over the wire', async () => {
    const users = client.service<UsersService>('users');
    const u     = await users.findById('u_42');
    expect(u.email).toBe('a@b.c');
  });
});
```

Bu en yüksek değere sahip entegrasyon testidir — gerçek kablo formatı
(wire format), gerçek serileştirme, gerçek kimlik doğrulama, gerçek
middleware. Mock'lanmış RPC testlerinin kaçırdığı çok büyük bir hata sınıfını
yakalar.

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

`waitForEvents`, istenen sırayla her olay adı için bir payload ile çözülür.
Yarış durumlarından kaçınmak için beklemeyi işlemi tetiklemeden **önce**
kurun. İlkinin gelmesini beklemek yerine yayılan her şeyi incelemek
istediğinizde ise alternatif olarak `createEventSpy(bus, 'user.created')`
kullanılır.

## Özel rotalar {#custom-routes}

RPC yanındaki özel rotaların kendi testlerine ihtiyacı vardır:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Rotaya düz bir `fetch` isteği gönderin; durum kodunu, başlıkları ve gövdeyi
doğrulayın.

## Hız bütçesi {#speed-budget}

Bir entegrasyon test paketinin hızlı kalması için:

| Katman | Test başına bütçe |
| ---- | --------------- |
| Yalın modül | <50 ms |
| Bellek içi veritabanı ile | <100 ms |
| Postgres geri alma ile | <200 ms |
| Gerçek HTTP gidiş-dönüşü ile | <500 ms |
| Docker önyüklemesi ile | ortak paketten hariç tutulur |

Bu sınırları aşıyorsanız muhtemelen tek bir testte çok fazla şeyi test
ediyorsunuzdur — testi bölün veya E2E'ye taşıyın.

## CI değerlendirmeleri {#ci-considerations}

- **Paralellik**: Vitest her dosya için ayrı süreç (fork) başlatır. Aynı dosya
  içindeki testler bir süreci paylaşır; farklı dosyalardaki testler paylaşmaz.
  Dosya düzeyindeki durumu minimumda tutun.
- **Veritabanı bağlantıları**: test yapılandırmasında havuz boyutunu
  sınırlayın; çok sayıda paralel worker + büyük havuz = bağlantı tükenmesi.
- **Konteyner yeniden kullanımı**: CI ortamında çalıştırmalar arasında Docker
  konteynerlerini yeniden kullanmayı tercih edin (bilinen bir adla işaretleyin
  + otomatik durdurmayın).
- **Snapshot güncellemeleri**: güncellemeleri açık `pnpm test --update`
  komutuna bağlayın — CI'da asla otomatik güncellemeyin.

## En iyi uygulamalar {#best-practices}

- **Bir test, bir davranış.** Başarısız olan bir test tek bir değişikliği
  işaret etmelidir.
- **Entegrasyonda gerçek DI kullanın**, stub değil. DI stub'ları bağlama
  (wiring) hatalarını gizler.
- **Gerçek Application** yaşam döngüsü kullanın, mock'lanmış kancalar değil.
- **Sınırlarda geçersiz kılın**: e-posta gönderici, ödeme sağlayıcısı, üçüncü
  taraf API'ler. Dahili servisleri geçersiz kılmayın.
- **Saati sahtesiyle değiştirin**, asla bekletme kullanmayın.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Log çıktısı üzerinden doğrulama yapmak.** Loglar değişir; gözlemlenebilir
  durum üzerinden doğrulama yapın.
- **Özel durum üzerinden doğrulama yapmak.** İç inceleme için herkese açık
  API'leri kullanın.
- **Test sırasına bağımlılık oluşturmak.** Her test tek başına
  çalışabilmelidir.
- **Uygulamayı testler arasında paylaşmak** (uygun şekilde sıfırlamadan).
  Testler arasındaki durum sızıntıları sinsi hatalara yol açar.
- **Belirlenimci olmayan çıktılar için snapshot testleri.** Zaman damgaları,
  ID'ler, hash'ler — hariç tutun veya temizleyin.

## Ayrıca bakın {#see-also}

- [Testlere genel bakış](./index.md)
- [Testing paketi](./testing-package.md) — `createTestModule` ve veritabanı test API'si
- [React bileşen testleri](./react.md)
- [Çalışma zamanları arası testler](./cross-runtime.md)
- [Titan / Testler / DI geçersiz kılmaları](../titan/testing/di-overrides.md)
