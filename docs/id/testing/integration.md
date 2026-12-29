---
sidebar_position: 3
id: "id/testing/integration"
slug: "/id/docs/testing/integration"
title: "Pola integrasi"
description: "Application nyata, batas eksternal palsu — resep yang dapat diskalakan."
locale: "id"
canonicalId: "testing/integration"
canonicalSha256: "9e09319977dc1322"
---

# Pola integrasi {#integration-patterns}

Lapisan integrasi adalah tempat ~70% bug bersembunyi. Modul-modul terhubung
bersama dengan DI nyata, tetapi layanan eksternal (DB, pengirim email,
penyedia pembayaran, S3) dipalsukan (fake). Ini adalah lapisan dengan
rasio sinyal-terhadap-derau tertinggi.

## Pola dasar {#the-base-pattern}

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

Komponen-komponennya:

- **`createTestModule`** merangkai kontainer DI dari modul-modul Anda,
  override provider, dan mock untuk pengujian tingkat kontainer melalui `mod.getContainer()`.
  Saat sebuah pengujian memerlukan siklus hidup `Application` secara penuh (`start()` / `stop()`,
  hook modul, listener Netron), bangun langsung dengan
  `Application.create({ modules, providers, disableGracefulShutdown: true })`
  (lihat [catatan `TestModule.createApplication()`](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`providers`** menerima pasangan `[token, definition]` dan mengganti
  layanan batas eksternal dengan fake. `mocks` menerima
  entri `{ token, mock, spy? }` saat Anda menginginkan objek mock alih-alih
  sebuah kelas.
- **`getContainer().resolve(...)`** mengambil apa saja dari kontainer, termasuk
  fake, sehingga pengujian dapat memeriksa apa yang telah dipanggil.
- **`cleanup()`** membuang (dispose) kontainer dan apa pun yang dimulainya.

Isolasi transaksi bukan bagian dari API ini — atur sendiri di dalam
`beforeEach`/`afterEach` Anda di sekitar koneksi yang di-resolve oleh modul Anda, atau
berikan setiap worker database-nya sendiri (lihat di bawah).

## Pola fake {#fake-patterns}

### Pengirim email fake {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Hanya mencatat pemanggilan. Lakukan asersi pada `sent` setelah aksi dijalankan.

### Jam fake {#fake-clock}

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

Gunakan timer palsu untuk **apa pun yang bergantung pada waktu** — backoff,
TTL, cron, debounce. Jam nyata membuat pengujian menjadi lambat dan tidak stabil (flaky).

### HTTP eksternal yang di-stub {#stubbed-external-http}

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

[`msw`](https://mswjs.io/) mencegat permintaan di lapisan jaringan
tanpa mengubah kode aplikasi.

## Isolasi dan pembersihan database {#transaction-rollback-in-detail}

Gunakan `DatabaseTestingModule.forTest(...)` dan `DatabaseTestingService` dari
`@omnitron-dev/testing/titan` saat sebuah suite memerlukan pembersihan skema yang dapat diulang,
seeding, atau skema terisolasi per suite:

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

Panggil `await dbTesting.beforeEach()` dan `await dbTesting.afterEach()` di hook
pengujian Anda untuk membersihkan dan secara opsional melakukan re-seed tabel di antara pengujian, dan panggil
`await dbTesting.afterAll()` pada teardown. Saat sebuah pengujian membungkus kueri PostgreSQL-nya
sendiri di dalam transaksi, `dbTesting.createSavepoint('sp1')` dan
`dbTesting.rollbackToSavepoint('sp1')` melakukan rollback perubahan bersarang tanpa
mengosongkan seluruh database. `assertDatabaseHas`, `assertDatabaseMissing`,
dan `assertDatabaseCount` mengembalikan `Promise<boolean>` dan tidak pernah melempar error
dengan sendirinya — selalu bungkus dalam `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Catatan**: isolasi cakupan transaksi hanya mencakup kueri pada koneksi
yang sama; pengujian yang menjangkau beberapa koneksi tidak akan melihat penulisan yang belum di-commit
lintas transaksi. Pindahkan pengujian tersebut ke E2E atau tunggu
`DatabaseTestingModule.createIsolatedModule()`, yang mengembalikan
`Promise<{ module, service?, cleanup }>`.

## Pengujian siklus hidup {#lifecycle-test}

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

Memastikan urutan siklus hidup, pemanggilan hook, dan pelepasan saat cleanup.

## Integrasi database {#database-integration}

### SQLite dalam memori {#in-memory-sqlite}

Gunakan `createTestDatabase` atau `withTestDatabase` dari `@omnitron-dev/testing/titan`
dengan `forceSqlite: true` saat Anda menginginkan SQLite dalam memori yang cepat dan bebas dependensi:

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

Gunakan ketika:
- Pengujian dominan membaca dan fitur khusus Postgres tidak
  digunakan.
- Kecepatan > realisme.

Tanpa `forceSqlite: true`, `createTestDatabase({ dialect: 'postgres' })`
secara otomatis memulai kontainer Docker saat Docker tersedia dan beralih
ke SQLite dalam memori jika tidak tersedia (berikan `requireDocker: true` agar gagal alih-alih
beralih ke SQLite).

### Postgres nyata {#real-postgres}

Gunakan Postgres nyata ketika RLS, trigger, advisory lock, atau kueri jsonb
berperan penting, atau ketika skemanya spesifik untuk Postgres. Stack pengujian
bersama dapat dijangkau melalui helper env:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [new AppModule()],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### DB pengujian yang dikelola Docker {#docker-managed-test-db}

Saat sebuah suite memerlukan instansinya sendiri alih-alih stack bersama:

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

`port: 'auto'` meminta OS untuk memberikan port yang tersedia dan hal inilah yang memungkinkan beberapa
suite berjalan secara paralel — port tetap membuatnya saling bertabrakan, dan
kegagalannya akan menyebut port yang tidak pernah dipilih oleh pengujian.

## Pengujian integrasi Netron {#netron-integration-tests}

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

Ini adalah pengujian integrasi dengan nilai tertinggi — format wire aktual,
serialisasi aktual, autentikasi aktual, middleware aktual. Menangkap
berbagai macam bug yang terlewat oleh pengujian RPC yang di-mock.

## Asersi berbasis event {#event-driven-assertions}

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

`waitForEvents` selesai dengan satu payload per nama event, sesuai urutan
yang diminta. Siapkan penantian **sebelum** memicu aksi — bebas race condition.
`createEventSpy(bus, 'user.created')` adalah alternatif saat Anda ingin
memeriksa semua hal yang dipancarkan alih-alih hanya menunggu yang pertama.

## Rute kustom {#custom-routes}

Rute kustom di samping RPC memerlukan pengujiannya sendiri:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Panggil rute tersebut dengan `fetch` biasa; lakukan asersi pada status, header,
dan body.

## Anggaran kecepatan {#speed-budget}

Agar suite integrasi tetap cepat:

| Tingkat | Anggaran per pengujian |
| ---- | --------------- |
| Modul polos | <50 ms |
| Dengan DB dalam memori | <100 ms |
| Dengan rollback Postgres | <200 ms |
| Dengan roundtrip HTTP nyata | <500 ms |
| Dengan bootstrap Docker | dikecualikan dari suite umum |

Jika Anda melewati batas tersebut, kemungkinan Anda menguji terlalu banyak hal dalam
satu pengujian — pecah pengujiannya atau pindahkan ke E2E.

## Pertimbangan CI {#ci-considerations}

- **Paralelisme**: Vitest melakukan fork per file. Pengujian di dalam satu file
  berbagi proses; pengujian antar file tidak. Jaga agar state tingkat file
  tetap minimal.
- **Koneksi DB**: batasi ukuran pool pada konfigurasi pengujian; banyak
  worker paralel + pool besar = kehabisan koneksi.
- **Penggunaan ulang kontainer**: di CI, prioritaskan penggunaan ulang kontainer Docker
  antar proses (tandai dengan nama yang diketahui + jangan berhenti otomatis).
- **Pembaruan snapshot**: batasi di balik `pnpm test --update` secara eksplisit
  — jangan pernah perbarui otomatis di CI.

## Praktik terbaik {#best-practices}

- **Satu pengujian, satu perilaku.** Pengujian yang gagal harus menunjuk pada
  satu perubahan tunggal.
- **DI nyata dalam integrasi**, bukan stub. Stub pada DI menutupi
  bug pengkabelan (wiring).
- **Siklus hidup Application nyata**, bukan hook yang di-mock.
- **Override di batas luar**: pengirim email, penyedia pembayaran, API pihak
  ketiga. Jangan meng-override layanan internal.
- **Palsukan jam (fake clock)**, jangan pernah gunakan sleep.

## Anti-pola {#anti-patterns}

- **Melakukan asersi pada output log.** Log bisa berubah; lakukan asersi pada state
  yang dapat diamati.
- **Melakukan asersi pada state privat.** Gunakan API publik untuk menginspeksi.
- **Mengaitkan urutan pengujian.** Setiap pengujian harus dapat berjalan secara mandiri.
- **Berbagi aplikasi antar pengujian** tanpa reset yang tepat. Kebocoran state
  antar pengujian sangat sulit dilacak.
- **Pengujian snapshot untuk output non-deterministik.** Timestamp,
  ID, hash — kecualikan atau sanitasi terlebih dahulu.

## Lihat juga {#see-also}

- [Ringkasan pengujian](./index.md)
- [Paket pengujian](./testing-package.md) — API `createTestModule` dan pengujian database
- [Pengujian komponen React](./react.md)
- [Pengujian lintas-runtime](./cross-runtime.md)
- [Titan / Testing / Override DI](../titan/testing/di-overrides.md)
