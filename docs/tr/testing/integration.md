---
sidebar_position: 3
id: "tr/testing/integration"
slug: "/tr/docs/testing/integration"
title: "Entegrasyon kalıpları"
description: "Gerçek Application, sahte sınırlar — ölçeklenen tarifler."
locale: "tr"
canonicalId: "testing/integration"
canonicalSha256: "e927caed7e9f97dc"
---

# Entegrasyon kalıpları {#integration-patterns}

Hataların yaklaşık %70'i entegrasyon katmanında gizlenir. Modüller gerçek DI
ile birbirine bağlanır, ancak dış servisler (veritabanı, e-posta gönderici,
ödeme sağlayıcısı, S3) sahtelenir. En yüksek sinyal-gürültü oranına sahip
katman budur.

## Temel kalıp {#the-base-pattern}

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

Parçalar:

- **`createTestModule`** modüllerinizden, sağlayıcı geçersiz
  kılmalarından (override) ve mock'lardan bir konteyner oluşturur. Bir
  test yalnızca konteyner yerine tam `Application` yaşam döngüsüne ihtiyaç
  duyduğunda üzerinde `createApplication()` çağırın.
- **`providers`** `[token, definition]` çiftleri alır ve dış sınır
  servislerini sahte (fake) uygulamalarla değiştirir. `mocks`, bir sınıf
  yerine mock nesnesi istediğinizde `{ token, mock, spy? }` girdilerini
  alır.
- **`getContainer().resolve(...)`** sahteler dahil her şeyi dışarı çeker;
  böylece bir test neyin çağrıldığını inceleyebilir.
- **`cleanup()`** konteyneri ve başlattığı her şeyi sonlandırır.

Transaction izolasyonu bu API'nin bir parçası değildir — bunu modülünüzün
çözümlediği bağlantı etrafında kendi `beforeEach`/`afterEach`
kancalarınızda düzenleyin ya da her worker'a kendi veritabanını verin
(aşağıya bakın).

## Sahte (fake) kalıpları {#fake-patterns}

### Sahte e-posta gönderici {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Yalnızca çağrıları kaydeder. İşlemden sonra `sent` üzerinde doğrulama
yapın.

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
zamanlayıcılar kullanın. Gerçek saatler testleri yavaş ve kararsız (flaky)
hale getirir.

### Saplanmış (stub) dış HTTP {#stubbed-external-http}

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
araya girer.

## Ayrıntılı olarak transaction-rollback {#transaction-rollback-in-detail}

```typescript
app = await createTestApp({
  database: 'rollback',                  // implies wrapping
  modules:  [AppModule],
});
```

Perde arkasında:

```typescript
// Pseudo:
beforeEach: await db.exec('BEGIN');
afterEach:  await db.exec('ROLLBACK');
```

- Her test temiz bir veritabanı durumuyla başlar.
- Testler arasında `TRUNCATE` yoktur — katbekat daha hızlıdır.
- Test izolasyonu gerçektir (transaction yalnızca başlangıç verilerini,
  ardından kendi yazdıklarını görür).

**Uyarı**: Birden fazla bağlantıya yayılan testler birbirlerinin
yazdıklarını göremez (farklı transaction'lar). Bunları E2E katmanına
taşıyın.

## Yaşam döngüsü testi {#lifecycle-test}

```typescript
it('runs onStart hooks in dependency order', async () => {
  const calls: string[] = [];

  class AModule implements OnStart {
    async onStart() { calls.push('A'); }
  }
  class BModule implements OnStart {
    async onStart() { calls.push('B'); }
  }

  const app = await createTestApp({
    modules: [
      { provide: 'A', useClass: AModule },
      { provide: 'B', useClass: BModule, dependencies: ['A'] },
    ],
  });
  await app.start();

  expect(calls).toEqual(['A', 'B']);
  await app.dispose();
});
```

Yaşam döngüsü sıralamasını, kancaların (hook) tetiklenmesini ve hata
yayılımını doğrular.

## Veritabanı entegrasyonu {#database-integration}

### Bellek içi SQLite {#in-memory-sqlite}

```typescript
app = await createTestApp({
  database: 'memory',                    // sqlite :memory:
  modules:  [AppModule],
});
```

Şu durumlarda kullanın:
- Testler okuma ağırlıklıysa ve Postgres'e özgü özellikler
  kullanılmıyorsa.
- Hız > gerçekçilik.

### Gerçek Postgres {#real-postgres}

RLS, tetikleyiciler (trigger), advisory lock'lar veya jsonb sorguları
önemli olduğunda ya da şema Postgres'e özgü olduğunda gerçek bir Postgres
kullanın. Paylaşılan test yığınına ortam (env) yardımcıları üzerinden
ulaşılabilir:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Docker ile yönetilen test veritabanı {#docker-managed-test-db}

Bir test paketi paylaşılan yığın yerine kendi örneğine ihtiyaç
duyduğunda:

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

`port: 'auto'` işletim sisteminden boş bir port ister ve birden fazla test
paketinin paralel çalışmasını sağlayan şey budur — sabit bir port
çakışmalarına yol açar ve hata mesajında testin hiç seçmediği bir port adı
görünür.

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

En yüksek değerli entegrasyon testi budur — gerçek aktarım (wire) formatı,
gerçek serileştirme, gerçek kimlik doğrulama, gerçek ara yazılım
(middleware). Mock'lanmış RPC testlerinin kaçırdığı çok büyük bir hata
sınıfını yakalar.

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

`waitForEvents` istenen sırayla her olay adı için bir yük (payload) ile
çözümlenir. Yarış koşulundan kaçınmak için beklemeyi eylemi
tetiklemeden **önce** kurun. İlk olayı beklemek yerine yayınlanan her şeyi
incelemek istediğinizde alternatif olarak `createEventSpy(bus, 'user.created')`
kullanılır.

## Özel rotalar {#custom-routes}

RPC'nin yanındaki özel rotalar kendi testlerine ihtiyaç duyar:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.getPort('http');

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Rotaya düz bir `fetch` ile istek atın; durum kodunu, başlıkları ve gövdeyi
doğrulayın.

## Hız bütçesi {#speed-budget}

Bir entegrasyon paketinin hızlı kalması için:

| Katman | Test başına bütçe |
| ------ | ----------------- |
| Yalın modül | <50 ms |
| Bellek içi veritabanı ile | <100 ms |
| Postgres rollback ile | <200 ms |
| Gerçek HTTP gidiş-dönüşü (roundtrip) ile | <500 ms |
| Docker önyüklemesi (bootstrap) ile | ortak paketin dışında tutulur |

Bu sınırları aşıyorsanız muhtemelen tek bir testte çok fazla şeyi test
ediyorsunuzdur — testi bölün veya E2E'ye taşıyın.

## CI değerlendirmeleri {#ci-considerations}

- **Paralellik**: Vitest dosya başına ayrı bir süreç (fork) başlatır.
  Aynı dosyadaki testler bir süreci paylaşır; farklı dosyalardaki
  testler paylaşmaz. Dosya düzeyindeki durumu en aza indirin.
- **Veritabanı bağlantıları**: Test yapılandırmasında havuz (pool)
  boyutunu sınırlayın; çok sayıda paralel worker + büyük havuz = bağlantı
  tükenmesi.
- **Konteyner yeniden kullanımı**: CI ortamında Docker konteynerlerini
  çalıştırmalar arasında yeniden kullanmayı tercih edin (bilinen bir adla
  işaretleyin + otomatik durdurmayın).
- **Snapshot güncellemeleri**: Açık bir `pnpm test --update` bayrağının
  arkasına koyun — CI ortamında asla otomatik güncellemeyin.

## En iyi uygulamalar {#best-practices}

- **Bir test, bir davranış.** Başarısız olan bir test tek bir değişikliği
  işaret etmelidir.
- **Entegrasyonda gerçek DI**, saplama (stub) değil. DI saplamaları
  bağlantı (wiring) hatalarını gizler.
- Mock'lanmış kancalar değil, **gerçek Application** yaşam döngüsü.
- **Sınırlarda geçersiz kılın**: e-posta gönderici, ödeme sağlayıcısı,
  üçüncü taraf API'ler. Dahili servisleri geçersiz kılmayın.
- **Saati sahteleyin**, asla sleep kullanmayın.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Log çıktısı üzerinden doğrulama yapmak.** Loglar değişir;
  gözlemlenebilir durum üzerinden doğrulama yapın.
- **Özel (private) durum üzerinden doğrulama yapmak.** İnceleme için
  genel (public) API'leri kullanın.
- **Test sırasını birbirine bağlamak.** Her test tek başına
  çalışabilmelidir.
- Uygun bir sıfırlama olmadan **uygulamayı testler arasında paylaşmak**.
  Testler arasındaki durum sızıntıları sinsi hatalara yol açar.
- **Belirlenimci olmayan çıktılar için snapshot testleri.** Zaman
  damgaları, kimlikler (ID), özetler (hash) — bunları hariç tutun veya
  temizleyin.

## Ayrıca bakınız {#see-also}

- [Testlere genel bakış](./index.md)
- [Test paketi](./testing-package.md) — `createTestApp` API'si
- [React bileşen testi](./react.md)
- [Çapraz çalışma zamanı (cross-runtime) testi](./cross-runtime.md)
- [Titan / Test / DI geçersiz kılmaları](../titan/testing/di-overrides.md)
