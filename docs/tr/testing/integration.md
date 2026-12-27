---
sidebar_position: 3
id: "tr/testing/integration"
slug: "/tr/docs/testing/integration"
title: "Entegrasyon desenleri"
description: "Gerçek Application, sahte sınırlar — ölçeklenebilir tarifler."
locale: "tr"
canonicalId: "testing/integration"
canonicalSha256: "3f61bffeb4e0d74e"
---

# Entegrasyon desenleri {#integration-patterns}

Hataların yaklaşık %70'i entegrasyon katmanında gizlenir. Modüller gerçek DI ile birbirine bağlanır, ancak harici servisler (veritabanı, e-posta gönderici, ödeme sağlayıcısı, S3) sahte (fake) uygulamalarla değiştirilir. Sinyal-gürültü oranının en yüksek olduğu katman budur.

## Temel desen {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { createTestModule, type TestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let mod: TestModule;

  beforeEach(() => {
    mod = createTestModule({
      modules: [AppModule],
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

- **`createTestModule`**, modüllerinizden, sağlayıcı geçersiz kılmalarından ve mock'lardan bir konteyner oluşturur. Bir test yalnızca konteyner yerine tam `Application` yaşam döngüsüne ihtiyaç duyduğunda bunun üzerinde `createApplication()` çağrısı yapın.
- **`providers`**, `[token, definition]` çiftlerini alır ve harici sınır servislerini sahte uygulamalarla değiştirir. Bir sınıf yerine mock nesnesi istediğinizde `mocks`, `{ token, mock, spy? }` girdilerini alır.
- **`getContainer().resolve(...)`**, sahte uygulamalar dahil her şeyi dışarı çeker; böylece bir test neyin çağrıldığını inceleyebilir.
- **`cleanup()`**, konteyneri ve başlattığı her şeyi sonlandırır.

Transaction izolasyonu bu API'nin bir parçası değildir — bunu modülünüzün çözümlediği bağlantı etrafında kendi `beforeEach`/`afterEach` kancalarınızda düzenleyin veya her worker'a kendi veritabanını verin (aşağıya bakın).

## Sahte desenler {#fake-patterns}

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

**Zamana bağlı her şey** için — backoff, TTL, cron, debounce — sahte zamanlayıcılar kullanın. Gerçek saatler testleri yavaşlatır ve kararsız (flaky) hale getirir.

### Stublanmış harici HTTP {#stubbed-external-http}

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

[`msw`](https://mswjs.io/), uygulama kodunu değiştirmeden ağ katmanında istekleri yakalar.

## Veritabanı izolasyonu ve temizliği {#transaction-rollback-in-detail}

Bir test paketi tekrarlanabilir şema temizliğine, veri tohumlamaya (seeding) veya paket başına izole şemalara ihtiyaç duyduğunda `@omnitron-dev/testing/titan` içindeki `DatabaseTestingModule.forTest(...)` ve `DatabaseTestingService`'i kullanın:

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
    AppModule,
  ],
});

const dbTesting = mod.getContainer().resolve(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Testler arasında tabloları temizlemek ve isteğe bağlı olarak yeniden tohumlamak için test kancalarınızda `await dbTesting.beforeEach()` ve `await dbTesting.afterEach()` çağrılarını yapın; sonlandırma aşamasında ise `await dbTesting.afterAll()` çağırın. Bir test kendi PostgreSQL sorgularını bir transaction içine sardığında, `dbTesting.createSavepoint('sp1')` ve `dbTesting.rollbackToSavepoint('sp1')` tüm veritabanını temizlemeden iç içe değişiklikleri geri alır; `assertDatabaseHas`, `assertDatabaseMissing` ve `assertDatabaseCount` ise saklanan satırları doğrudan doğrular.

**Uyarı**: Transaction kapsamlı izolasyon yalnızca aynı bağlantı üzerindeki sorguları kapsar; birden fazla bağlantıya yayılan testler, transaction'lar arasında henüz commit edilmemiş yazma işlemlerini görmez. Bu tür testleri E2E'ye taşıyın veya `DatabaseTestingModule.createIsolatedModule()` kullanın.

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

Yaşam döngüsü sıralamasını, kancaların tetiklenmesini ve temizleme sonlandırmasını doğrular.

## Veritabanı entegrasyonu {#database-integration}

### Bellek içi SQLite {#in-memory-sqlite}

Hızlı ve bağımlılıksız bellek içi SQLite istediğinizde `@omnitron-dev/testing/titan` içindeki `createTestDatabase` veya `withTestDatabase`'i `forceSqlite: true` ile kullanın:

```typescript
import { withTestDatabase, DatabaseTestingModule, createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const mod = createTestModule({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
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
- Testler okuma ağırlıklıdır ve Postgres'e özgü özellikler kullanılmıyordur.
- Hız > gerçekçilik.

`forceSqlite: true` olmadan, `createTestDatabase({ dialect: 'postgres' })` Docker kullanılabilir olduğunda otomatik olarak bir Docker konteyneri başlatır ve aksi durumda bellek içi SQLite'a geri döner (geri dönmek yerine hata vermesi için `requireDocker: true` geçin).

### Gerçek Postgres {#real-postgres}

RLS, trigger'lar, advisory lock'lar veya jsonb sorguları önemli olduğunda ya da şema Postgres'e özgü olduğunda gerçek bir Postgres kullanın. Paylaşılan test yığınına ortam yardımcıları üzerinden erişilebilir:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Docker yönetimli test veritabanı {#docker-managed-test-db}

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
    modules: [AppModule],
    providers: [[DATABASE_URL_TOKEN, { useValue: `postgres://test:test@localhost:${port}/test` }]],
  });
});
```

`port: 'auto'`, işletim sisteminden boş bir port ister ve birden fazla paketin paralel çalışmasını sağlayan şey budur — sabit bir port çakışmalarına yol açar ve hata mesajı testin hiç seçmediği bir portu gösterir.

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
    mod = createTestModule({ modules: [AppModule] });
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

En yüksek değere sahip entegrasyon testi budur — gerçek iletim formatı, gerçek serileştirme, gerçek kimlik doğrulama, gerçek middleware. Mock'lanmış RPC testlerinin kaçırdığı büyük bir hata sınıfını yakalar.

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

`waitForEvents`, istenen sırada her olay adı için bir yük (payload) ile çözümlenir. Beklemeyi eylemi tetiklemeden **önce** kurun — yarış koşulundan arındırılmış olur. Yalnızca ilkini beklemek yerine yayımlanan her şeyi incelemek istediğinizde alternatif olarak `createEventSpy(bus, 'user.created')` kullanılabilir.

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

Rotaya düz bir `fetch` ile istek atın; durum kodunu, başlıkları ve gövdeyi doğrulayın.

## Hız bütçesi {#speed-budget}

Bir entegrasyon test paketinin hızlı kalması için:

| Katman | Test başına bütçe |
| ---- | --------------- |
| Yalın modül | <50 ms |
| Bellek içi DB ile | <100 ms |
| Postgres geri alma (rollback) ile | <200 ms |
| Gerçek HTTP gidiş-dönüşü ile | <500 ms |
| Docker önyüklemesi ile | ortak paketin dışında tutulur |

Bunları aşarsanız, muhtemelen tek bir testte çok fazla şeyi test ediyorsunuzdur — testi bölün veya E2E'ye taşıyın.

## CI değerlendirmeleri {#ci-considerations}

- **Paralellik**: Vitest dosya başına fork oluşturur. Bir dosya içindeki testler aynı süreci paylaşır; dosyalar arası testler paylaşmaz. Dosya düzeyindeki durumu minimumda tutun.
- **DB bağlantıları**: Test yapılandırmasında havuz boyutunu sınırlayın; çok sayıda paralel worker + büyük havuz = bağlantı tükenmesi.
- **Konteyner yeniden kullanımı**: CI'da, çalıştırmalar arasında Docker konteynerlerini yeniden kullanmayı tercih edin (bilinen bir adla işaretleyin + otomatik durdurmayın).
- **Snapshot güncellemeleri**: Açık `pnpm test --update` komutu arkasında tutun — CI'da asla otomatik güncellemeyin.

## En iyi uygulamalar {#best-practices}

- **Bir test, tek davranış.** Başarısız olan bir test tek bir değişikliğe işaret etmelidir.
- **Entegrasyonda gerçek DI**, stub'lar değil. DI stub'ları bağlama (wiring) hatalarını gizler.
- **Gerçek Application** yaşam döngüsü, mock'lanmış kancalar değil.
- **Sınırlarda geçersiz kılın**: e-posta gönderici, ödeme sağlayıcısı, üçüncü taraf API'ler. Dahili servisleri geçersiz kılmayın.
- **Saati sahteleyin**, asla sleep kullanmayın.

## Anti-desenler {#anti-patterns}

- **Log çıktısı üzerinde doğrulama yapmak.** Loglar değişir; gözlemlenebilir durum üzerinde doğrulama yapın.
- **Özel (private) durum üzerinde doğrulama yapmak.** İnceleme için genel (public) API'leri kullanın.
- **Test sırasına bağımlılık oluşturmak.** Her test tek başına çalışabilmelidir.
- **Uygulamayı testler arasında paylaşmak**, uygun sıfırlama olmadan. Testler arasında sızan durumlar sinsi hatalara yol açar.
- **Deterministik olmayan çıktılar için snapshot testleri.** Zaman damgaları, ID'ler, hash'ler — hariç tutun veya temizleyin.

## Ayrıca bkz. {#see-also}

- [Test etmeye genel bakış](./index.md)
- [Testing paketi](./testing-package.md) — `createTestModule` ve veritabanı test API'si
- [React bileşen testi](./react.md)
- [Çalışma zamanları arası test](./cross-runtime.md)
- [Titan / Test etme / DI geçersiz kılmaları](../titan/testing/di-overrides.md)
