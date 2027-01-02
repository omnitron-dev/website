---
sidebar_position: 3
id: "tr/testing/integration"
slug: "/tr/docs/testing/integration"
title: "Entegrasyon kalıpları"
description: "Gerçek Application, sahte sınırlar — ölçeklenebilen reçeteler."
locale: "tr"
canonicalId: "testing/integration"
canonicalSha256: "fc0b6e3c334f3097"
---

# Entegrasyon kalıpları {#integration-patterns}

Entegrasyon katmanı, hataların yaklaşık %70'inin gizlendiği yerdir. Modüller
gerçek DI ile birbirine bağlanır ancak harici servisler (DB, e-posta gönderici,
ödeme sağlayıcısı, S3) sahtelenir. Sinyal-gürültü oranı en yüksek olan katman budur.

## Temel kalıp {#the-base-pattern}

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

Bileşenler:

- **`registerModule` + `app.register(..., { override: true })` ile `Application`**,
  `@Module` dekoratörlü sınıfları ve `DynamicModule` fabrikalarını (`forRoot`,
  `forTest`) tam DI ve yaşam döngüsü kancalarıyla birbirine bağlar.
  `@omnitron-dev/testing/titan` içindeki `createTestModule` işlevini yalnızca düz
  Nexus `IModule` nesneleri (örneğin `createModule({ name, providers, imports })`)
  ve yalnızca konteyner düzeyindeki sağlayıcı geçersiz kılmaları için kullanın —
  `createTestModule` doğrudan `Container.loadModule` çağrısı yapar ve `@Module`
  dekoratör üstverisini veya `.name` özelliği olmayan `DynamicModule`
  tanımlayıcılarını okumaz (bkz.
  [`createTestModule` uyarısı](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`app.register(token, definition, { override: true })`**, `app.start()`
  öncesinde harici sınır servislerini değiştirir.
  (`Application.create({ modules, providers })` çağrısına `providers` geçmek,
  `{ override: true }` olmadan ek kök sağlayıcılar kaydeder ve bir modül o
  belirteci zaten kaydettiyse `DuplicateRegistrationError` hatası fırlatır.)
- **`app.resolve(...)`**, sahteler dahil herhangi bir sağlayıcıyı dışarı çeker;
  böylece bir test nelerin çağrıldığını inceleyebilir.
- **`app.stop()`**, konteyneri sonlandırır ve kapatma kancalarını temiz bir şekilde
  çalıştırır.

İşlem izolasyonu bu API'nin bir parçası değildir — bunu modülünüzün çözümlediği
bağlantı etrafında kendi `beforeEach`/`afterEach` bloklarınızda düzenleyin veya
her worker'a kendi veritabanını verin (aşağıya bakın).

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

**Zamana bağlı her şey** için (backoff, TTL, cron, debounce) sahte
zamanlayıcılar kullanın. Gerçek saatler testleri yavaşlatır ve kararsız hale
getirir.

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

[`msw`](https://mswjs.io/) uygulama kodunu değiştirmeden ağ katmanında araya girer.

## Veritabanı izolasyonu ve temizliği {#transaction-rollback-in-detail}

Bir test paketi tekrarlanabilir şema temizliği, veri tohumlama veya paket başına
izole edilmiş şemalar gerektirdiğinde `@omnitron-dev/testing/titan` içindeki
`DatabaseTestingModule.forTest(...)` ve `DatabaseTestingService` yapılarını kullanın:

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

Testler arasında tabloları temizlemek ve isteğe bağlı olarak yeniden tohumlamak
için test kancalarınızda `await dbTesting.beforeEach()` ve
`await dbTesting.afterEach()` çağrılarını yapın; kapatma aşamasında ise
`await dbTesting.afterAll()` çağırın. Tüm veritabanını boşaltmadan işlemsel
izolasyon sağlamak için test gövdenizi
`dbTesting.runInTransaction(async (trx) => ...)` veya
`dbTesting.runWithSavepoints(async (trx) => ...)` ile sarmalayın
(`currentTransaction` ayarlanmadığı için `createSavepoint` ve
`rollbackToSavepoint` işlevlerinin `v0.4.51` sürümünde her zaman hata fırlattığını
unutmayın). `assertDatabaseHas`, `assertDatabaseMissing` ve
`assertDatabaseCount` işlevleri `Promise<boolean>` döndürür ve kendi başlarına
asla hata fırlatmaz — bunları her zaman
`expect(await dbTesting.assertDatabaseHas(...)).toBe(true)` içine alın.

**Uyarı**: İşlem kapsamlı izolasyon yalnızca aynı bağlantı üzerindeki sorguları
kapsar; birden fazla bağlantıya yayılan testler işlemler arasında onaylanmamış
yazma işlemlerini görmez. Bunları E2E'ye taşıyın veya
`Promise<{ module, service?, cleanup }>` döndüren
`DatabaseTestingModule.createIsolatedModule()` çağrısını `await` ile bekleyin.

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

Yaşam döngüsü sıralamasını, kancaların tetiklenmesini ve temizleme işlemlerinin
sonlandırılmasını doğrular.

## Veritabanı entegrasyonu {#database-integration}

### Bellek içi SQLite {#in-memory-sqlite}

Hızlı ve bağımlılıksız bellek içi SQLite istediğinizde
`@omnitron-dev/testing/titan` içinden `createTestDatabase` veya `withTestDatabase`
işlevlerini `forceSqlite: true` ile kullanın:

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
- Hız > gerçekçilik.

`forceSqlite: true` olmadan `createTestDatabase({ dialect: 'postgres' })`, Docker
mevcut olduğunda otomatik olarak bir Docker konteyneri başlatır, aksi halde
bellek içi SQLite'a geri döner (geri dönmek yerine hata vermesi için
`requireDocker: true` geçin).

### Gerçek Postgres {#real-postgres}

RLS, tetikleyiciler, danışma kilitleri veya jsonb sorguları önemli olduğunda ya
da şema Postgres'e özgü olduğunda gerçek bir Postgres kullanın. Paylaşılan test
yığınına ortam yardımcıları üzerinden ulaşılabilir:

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

### Docker ile yönetilen test veritabanı {#docker-managed-test-db}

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

`port: 'auto'` işletim sisteminden boş bir port ister ve birden fazla paketin
paralel çalışmasını sağlayan şey budur — sabit bir port çakışmaya neden olur ve
hata mesajında testin hiç seçmediği bir port adı yer alır.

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
    const port = app.netron!.transportServers.get('http')!.port!;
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

En yüksek değere sahip entegrasyon testi budur — gerçek iletim formatı, gerçek
serileştirme, gerçek kimlik doğrulama, gerçek ara katman. Taklit edilmiş RPC
testlerinin gözden kaçırdığı çok büyük bir hata sınıfını yakalar.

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

`waitForEvents`, istenen sırada her olay adı için bir yük ile çözümlenir.
Beklemeyi işlemi tetiklemeden **önce** ayarlayın — yarış koşulu olmadan. İlkini
beklemek yerine yayılan her şeyi incelemek istediğinizde alternatif olarak
`createEventSpy(bus, 'user.created')` kullanılır.

## Özel rotalar {#custom-routes}

RPC yanındaki özel rotaların kendi testlerine ihtiyacı vardır:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron!.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Rotaya düz bir `fetch` ile istek atın; durum kodunu, başlıkları ve gövdeyi
doğrulayın.

## Hız bütçesi {#speed-budget}

Bir entegrasyon paketinin hızlı kalması için:

| Aşama | Test başına bütçe |
| ---- | --------------- |
| Yalın modül | <50 ms |
| Bellek içi DB ile | <100 ms |
| Postgres geri alma ile | <200 ms |
| Gerçek HTTP gidiş-dönüş ile | <500 ms |
| Docker başlatma ile | genel paketin dışında tutulur |

Bunları aşıyorsanız muhtemelen tek bir testte çok fazla şey test ediyorsunuzdur
— testi bölün veya E2E'ye taşıyın.

## CI hususları {#ci-considerations}

- **Paralellik**: Vitest dosya başına çatallama yapar. Aynı dosya içindeki
  testler bir süreci paylaşır; farklı dosyalardaki testler paylaşmaz. Dosya
  düzeyindeki durumu en aza indirin.
- **DB bağlantıları**: Test yapılandırmasında havuz boyutunu sınırlandırın; çok
  sayıda paralel worker + büyük havuz = bağlantı tükenmesi.
- **Konteyner yeniden kullanımı**: CI'da Docker konteynerlerini çalıştırmalar
  arasında yeniden kullanmayı tercih edin (bilinen bir adla işaretleyin + otomatik
  durdurmayı kapatın).
- **Anlık görüntü güncellemeleri**: Açık bir `pnpm test --update` komutunun
  arkasına kilitleyin — CI'da asla otomatik güncelleme yapmayın.

## En iyi uygulamalar {#best-practices}

- **Tek test, tek davranış.** Başarısız olan bir test tek bir değişikliği
  işaret etmelidir.
- **Entegrasyonda gerçek DI** kullanın, saplama değil. DI saplamaları bağlantı
  hatalarını gizler.
- **Gerçek Application** yaşam döngüsü kullanın, sahte kancalar değil.
- **Sınırlarda geçersiz kılın**: e-posta gönderici, ödeme sağlayıcısı, üçüncü
  taraf API'ler. Dahili servisleri geçersiz kılmayın.
- **Saati sahteleyin**, asla bekletme kullanmayın.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Günlük çıktısı üzerinde doğrulama yapmak.** Günlükler değişir; gözlemlenebilir
  durum üzerinde doğrulama yapın.
- **Özel durum üzerinde doğrulama yapmak.** İnceleme için genel API'leri kullanın.
- **Test sırasını birbirine bağlamak.** Her test tek başına çalışabilmelidir.
- **Düzgün sıfırlama olmadan uygulama örneğini testler arasında paylaşmak.**
  Testler arasındaki durum sızıntıları sinsi hatalara yol açar.
- **Deterministik olmayan çıktılar için anlık görüntü testleri.** Zaman damgaları,
  ID'ler, karma değerleri — hariç tutun veya temizleyin.

## Ayrıca bakınız {#see-also}

- [Testlere genel bakış](./index.md)
- [Test paketi](./testing-package.md) — `createTestModule` ve veritabanı test API'si
- [React bileşen testleri](./react.md)
- [Çapraz çalışma zamanı testleri](./cross-runtime.md)
- [Titan / Test / DI geçersiz kılmaları](../titan/testing/di-overrides.md)
