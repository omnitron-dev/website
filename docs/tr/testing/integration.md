---
sidebar_position: 3
id: "tr/testing/integration"
slug: "/tr/docs/testing/integration"
title: "Entegrasyon örüntüleri"
description: "Gerçek Application, sahte sınırlar — ölçeklenebilir tarifler."
locale: "tr"
canonicalId: "testing/integration"
canonicalSha256: "b628d40c5a78e59e"
---

# Entegrasyon örüntüleri {#integration-patterns}

Entegrasyon katmanı, hataların yaklaşık %70'inin gizlendiği yerdir. Modüller gerçek DI ile birbirine bağlanır, ancak harici servisler (veritabanı, e-posta gönderici, ödeme sağlayıcısı, S3) sahtelenir. En yüksek sinyal-gürültü oranına sahip katman budur.

## Temel örüntü {#the-base-pattern}

```typescript
import { describe, beforeEach, afterEach, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from '../src/app.module.js';

describe('user invite flow', () => {
  let app: Application;

  beforeEach(async () => {
    app = new Application({
      processHandlers: false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.register(MAILER_TOKEN, { useClass: FakeMailer }, { override: true });
    app.register(PAYMENT_PROVIDER, { useClass: FakeProvider }, { override: true });
    await app.start();
  });

  afterEach(async () => {
    await app.stop();
  });

  it('happy path', async () => {
    const users = app.resolve(UsersService);
    const mailer = app.resolve(MAILER_TOKEN) as FakeMailer;

    await users.invite({ email: 'a@b.c' });

    expect(mailer.sent).toMatchObject([{ to: 'a@b.c', template: 'invite' }]);
  });
});
```

Parçalar:

- **`registerModule` + `app.register(..., { override: true })` ile `Application`**, `@Module` dekoratörlü sınıfları ve `DynamicModule` fabrikalarını (`forRoot`, `forTest`) tam DI ve yaşam döngüsü kancalarıyla birbirine bağlar. `@omnitron-dev/testing/titan` paketindeki `createTestModule` işlevini yalnızca düz Nexus `IModule` nesneleri (örneğin `createModule({ name, providers, imports })`) ve yalnızca konteyner düzeyindeki sağlayıcı geçersiz kılmaları için kullanın — `createTestModule` doğrudan `Container.loadModule` çağrısı yapar ve `.name` özelliği olmayan `@Module` dekoratörü meta verilerini veya `DynamicModule` tanımlayıcılarını okumaz (bkz. [`createTestModule` uyarısı](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`app.register(token, definition, { override: true })`**, `app.start()` öncesinde harici sınır servislerini değiştirir. (`Application.create({ modules, providers })` çağrısına `providers` geçirmek, `{ override: true }` olmadan ek kök sağlayıcılar kaydeder ve bir modül o belirteci zaten kaydetmişse `DuplicateRegistrationError` hatası fırlatır.)
- **`app.resolve(...)`**, sahteler dahil herhangi bir sağlayıcıyı çeker; böylece test neyin çağrıldığını inceleyebilir.
- **`app.stop()`**, konteyneri sonlandırır ve temizleme kancalarını düzenli şekilde çalıştırır.

Transaction izolasyonu bu API'nin bir parçası değildir — bunu modülünüzün çözümlediği bağlantı etrafında kendi `beforeEach`/`afterEach` kancalarınızda düzenleyin veya her worker'a kendi veritabanını verin (aşağıya bakın).

## Sahte örüntüler {#fake-patterns}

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

**Zamana bağlı her şey** — geri çekilme (backoff), TTL, cron, debounce — için sahte zamanlayıcılar kullanın. Gerçek saatler testleri yavaş ve kararsız hale getirir.

### Stub edilmiş harici HTTP {#stubbed-external-http}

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

Bir test paketi tekrarlanabilir şema temizliği, başlangıç verisi ekleme (seeding) veya paket başına izole şemalar gerektirdiğinde `@omnitron-dev/testing/titan` içinden `DatabaseTestingModule.forTest(...)` ve `DatabaseTestingService` kullanın:

```typescript
import { Application } from '@omnitron-dev/titan';
import {
  DatabaseTestingModule,
  DATABASE_TESTING_SERVICE,
  type DatabaseTestingService,
} from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

// Load DynamicModules (`forTest` / `forRoot`) and `@Module` classes through
// `Application.create(...)`, not `createTestModule(...)`.
const app = await Application.create({
  modules: [
    DatabaseTestingModule.forTest({
      connection: { dialect: 'postgres', connection: process.env.TEST_POSTGRES_URL! },
      autoClean: true,
      preserveTables: ['migrations'],
    }),
    AppModule,
  ],
  processHandlers: false,
  disableGracefulShutdown: true,
});

// DATABASE_TESTING_SERVICE is registered with an async factory — resolve with resolveAsync()
// (synchronous `resolve()` throws AsyncResolutionError).
const dbTesting = await app.container.resolveAsync(DATABASE_TESTING_SERVICE) as DatabaseTestingService;
await dbTesting.initialize();
```

Testler arasında tabloları temizlemek ve isteğe bağlı olarak yeniden başlangıç verisi eklemek için test kancalarınızda `await dbTesting.beforeEach()` ve `await dbTesting.afterEach()` çağrılarını, temizleme (teardown) aşamasında ise `await dbTesting.afterAll()` çağrısını yapın. Bir test kendi PostgreSQL sorgularını bir transaction içine sardığında, `dbTesting.createSavepoint('sp1')` ve `dbTesting.rollbackToSavepoint('sp1')` tüm veritabanını boşaltmadan iç içe değişiklikleri geri alır. `assertDatabaseHas`, `assertDatabaseMissing` ve `assertDatabaseCount` metotları `Promise<boolean>` döndürür ve kendi başlarına asla hata fırlatmazlar — bunları her zaman `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)` içine sarın.

**Uyarı**: transaction kapsamlı izolasyon yalnızca aynı bağlantı üzerindeki sorguları kapsar; birden fazla bağlantıya yayılan testler, transaction'lar arasında onaylanmamış (uncommitted) yazımları görmez. Bunları E2E'ye taşıyın veya `Promise<{ module, service?, cleanup }>` döndüren `DatabaseTestingModule.createIsolatedModule()` çağrısını bekleyin (`await`).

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

Yaşam döngüsü sıralamasını, kanca tetiklenmesini ve temizleme işlemlerinin sonlandırılmasını doğrular.

## Veritabanı entegrasyonu {#database-integration}

### Bellek içi SQLite {#in-memory-sqlite}

Hızlı, bağımlılıksız bellek içi SQLite istediğinizde `@omnitron-dev/testing/titan` içinden `createTestDatabase` veya `withTestDatabase` işlevlerini `forceSqlite: true` ile kullanın:

```typescript
import { Application } from '@omnitron-dev/titan';
import { withTestDatabase, DatabaseTestingModule } from '@omnitron-dev/testing/titan';
import { AppModule } from '../src/app.module.js';

await withTestDatabase({ dialect: 'sqlite', forceSqlite: true }, async (ctx) => {
  const app = await Application.create({
    modules: [
      DatabaseTestingModule.forTest({ connection: ctx.connection, autoClean: true }),
      AppModule,
    ],
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.start();
  try {
    // Run assertions against ctx.connection
  } finally {
    await app.stop();
  }
});
```

Şu durumlarda kullanın:
- Testler okuma ağırlıklıysa ve Postgres'e özgü özellikler kullanılmıyorsa.
- Hız > gerçekçilik ise.

`forceSqlite: true` olmadan, `createTestDatabase({ dialect: 'postgres' })` Docker kullanılabilir olduğunda otomatik olarak bir Docker konteyneri başlatır, aksi halde bellek içi SQLite'a geri döner (geri dönmek yerine hata vermesi için `requireDocker: true` geçirin).

### Gerçek Postgres {#real-postgres}

RLS, tetikleyiciler, danışma kilitleri (advisory locks) veya jsonb sorguları önemli olduğunda ya da şema Postgres'e özgü olduğunda gerçek bir Postgres kullanın. Paylaşılan test yığınına ortam (env) yardımcıları üzerinden erişilebilir:

```typescript
import { Application } from '@omnitron-dev/titan';
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

const app = new Application({
  processHandlers: false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }, { override: true });
await app.start();
```

### Docker tarafından yönetilen test veritabanı {#docker-managed-test-db}

Bir test paketi paylaşılan yığın yerine kendi örneğine ihtiyaç duyduğunda:

```typescript
import { Application } from '@omnitron-dev/titan';
import { DatabaseTestManager, type DockerContainer } from '@omnitron-dev/testing/docker';

let postgres: DockerContainer;
let app: Application;

beforeAll(async () => {
  postgres = await DatabaseTestManager.createPostgresContainer({ port: 'auto' });
}, 60_000);

afterAll(async () => {
  await postgres.cleanup();
});

beforeEach(async () => {
  const port = postgres.ports.get(5432);
  // Default createPostgresContainer credentials are testuser / testpass / testdb
  app = new Application({
    processHandlers: false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.register(
    DATABASE_URL_TOKEN,
    { useValue: `postgresql://testuser:testpass@localhost:${port}/testdb` },
    { override: true },
  );
  await app.start();
});
```

`port: 'auto'` işletim sisteminden boş bir port ister ve birden fazla test paketinin paralel çalışmasına olanak tanıyan şey budur — sabit bir port çakışmalarına neden olur ve hata mesajı testin hiç seçmediği bir portu gösterir.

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

Bu en yüksek değerli entegrasyon testidir — gerçek aktarım formatı, gerçek serileştirme, gerçek kimlik doğrulama, gerçek ara yazılım (middleware). Mock'lanmış RPC testlerinin kaçırdığı çok büyük bir hata sınıfını yakalar.

## Olay güdümlü doğrulamalar {#event-driven-assertions}

```typescript
import { waitForEvents } from '@omnitron-dev/testing';

it('fires user.created after invite', async () => {
  const bus = app.resolve(EVENT_BUS_TOKEN);
  const users = app.resolve(UsersService);

  const eventPromise = waitForEvents(bus, ['user.created'], 2_000);
  await users.invite({ email: 'a@b.c' });

  const [user] = await eventPromise;
  expect(user.email).toBe('a@b.c');
});
```

`waitForEvents`, istenen sırada olay adı başına bir yük (payload) ile çözümlenir. Beklemeyi eylemi tetiklemeden **önce** kurun — yarış koşulundan (race-free) arınmış olur. İlkini beklemek yerine yayılan her şeyi incelemek istediğinizde alternatif olarak `createEventSpy(bus, 'user.created')` kullanılır.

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

Bir entegrasyon paketinin hızlı kalması için:

| Katman | Test başına bütçe |
| ---- | --------------- |
| Yalın modül | <50 ms |
| Bellek içi DB ile | <100 ms |
| Postgres geri alma (rollback) ile | <200 ms |
| Gerçek HTTP gidiş-dönüşü ile | <500 ms |
| Docker önyüklemesi ile | ortak test paketinden hariç tutulur |

Bu sınırları aşarsanız, muhtemelen tek seferde çok fazla şeyi test ediyorsunuzdur — testi bölün veya E2E'ye taşıyın.

## CI için dikkat edilecekler {#ci-considerations}

- **Paralellik**: Vitest dosya başına çatallama (fork) yapar. Aynı dosya içindeki testler bir süreci paylaşır; farklı dosyalardaki testler paylaşmaz. Dosya düzeyindeki durumu en azda tutun.
- **DB bağlantıları**: test yapılandırmasında havuz boyutunu sınırlayın; çok sayıda paralel worker + büyük havuz = bağlantı tükenmesi.
- **Konteyner yeniden kullanımı**: CI ortamında Docker konteynerlerini çalıştırmalar arasında yeniden kullanmayı tercih edin (bilinen bir adla işaretleyin + otomatik durdurmayın).
- **Anlık görüntü (snapshot) güncellemeleri**: açık `pnpm test --update` komutu arkasına kilitleyin — CI'da asla otomatik güncellemeyin.

## En iyi uygulamalar {#best-practices}

- **Tek test, tek davranış.** Başarısız olan bir test tek bir değişikliği işaret etmelidir.
- **Entegrasyonda gerçek DI kullanın**, stub'lar değil. DI stub'ları bağlama hatalarını gizler.
- **Gerçek Application** yaşam döngüsü kullanın, mock'lanmış kancalar değil.
- **Sınırlarda geçersiz kılın**: e-posta gönderici, ödeme sağlayıcısı, üçüncü taraf API'ler. Dahili servisleri geçersiz kılmayın.
- **Saati sahteleyin**, asla `sleep` kullanmayın.

## Anti-örüntüler {#anti-patterns}

- **Günlük (log) çıktısı üzerinde doğrulama yapmak.** Günlükler değişir; gözlemlenebilir durum üzerinde doğrulama yapın.
- **Özel (private) durum üzerinde doğrulama yapmak.** İnceleme için genel (public) API'leri kullanın.
- **Test sırasına bağımlılık oluşturmak.** Her test tek başına çalışmalıdır.
- **Testler arasında `app` paylaşımını** uygun sıfırlama olmadan yapmak. Testler arası durum sızıntıları sinsi hatalara yol açar.
- **Deterministik olmayan çıktılar için anlık görüntü (snapshot) testleri.** Zaman damgaları, kimlikler (ID), özetler (hash) — bunları hariç tutun veya temizleyin.

## Ayrıca bakınız {#see-also}

- [Test genel bakışı](./index.md)
- [Test paketi](./testing-package.md) — `createTestModule` ve veritabanı test API'si
- [React bileşen testi](./react.md)
- [Çalışma zamanları arası test](./cross-runtime.md)
- [Titan / Test / DI geçersiz kılmaları](../titan/testing/di-overrides.md)
