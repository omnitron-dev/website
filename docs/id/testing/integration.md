---
sidebar_position: 3
id: "id/testing/integration"
slug: "/id/docs/testing/integration"
title: "Pola integrasi"
description: "Application nyata, batas tiruan — resep yang skalabel."
locale: "id"
canonicalId: "testing/integration"
canonicalSha256: "1abefa63101bb562"
---

# Pola integrasi {#integration-patterns}

Lapisan integrasi adalah tempat sekitar 70% bug bersembunyi. Modul-modul saling
terhubung menggunakan DI nyata, tetapi layanan eksternal (basis data, mailer,
penyedia pembayaran, S3) digantikan dengan tiruan (fake). Lapisan ini memiliki
rasio sinyal-terhadap-derau (*signal-to-noise*) tertinggi.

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

- **`createTestModule`** merakit kontainer dari modul Anda,
  penimpaan (*override*) provider, dan mock. Panggil `createApplication()` pada objek tersebut ketika suatu
  pengujian membutuhkan siklus hidup `Application` secara penuh, bukan hanya
  kontainernya.
- **`providers`** menerima pasangan `[token, definition]` dan menggantikan
  layanan batas eksternal dengan tiruan. `mocks` menerima
  entri `{ token, mock, spy? }` ketika Anda menginginkan objek mock alih-alih
  sebuah kelas.
- **`getContainer().resolve(...)`** mengambil komponen apa pun, termasuk
  tiruan, sehingga pengujian dapat memeriksa apa yang telah dipanggil.
- **`cleanup()`** melepaskan kontainer dan segala sesuatu yang dijalankannya.

Isolasi transaksi bukan bagian dari API ini — atur sendiri di dalam
`beforeEach`/`afterEach` Anda di sekitar koneksi yang di-resolve oleh modul Anda, atau
berikan setiap worker basis datanya sendiri (lihat di bawah).

## Pola tiruan {#fake-patterns}

### Mailer tiruan {#fake-mailer}

```typescript
class FakeMailer implements IMailer {
  public sent: SentMessage[] = [];

  async send(msg: SentMessage) {
    this.sent.push(msg);
  }
}
```

Hanya mencatat pemanggilan. Lakukan asersi pada `sent` setelah aksi dijalankan.

### Jam tiruan {#fake-clock}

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

Gunakan timer tiruan untuk **apa pun yang bergantung pada waktu** — *backoff*,
TTL, cron, *debounce*. Jam nyata membuat pengujian lambat dan tidak stabil (*flaky*).

### HTTP eksternal dengan stub {#stubbed-external-http}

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

## Isolasi dan pembersihan basis data {#transaction-rollback-in-detail}

Gunakan `DatabaseTestingModule.forTest(...)` dan `DatabaseTestingService` dari
`@omnitron-dev/testing/titan` ketika sebuah suite membutuhkan pembersihan skema yang dapat diulang,
*seeding*, atau skema terisolasi per suite:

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

Panggil `await dbTesting.beforeEach()` dan `await dbTesting.afterEach()` di dalam
hook pengujian Anda untuk membersihkan dan secara opsional melakukan *re-seed* tabel di antara pengujian, serta panggil
`await dbTesting.afterAll()` saat *teardown*. Ketika pengujian membungkus kueri PostgreSQL-nya sendiri
di dalam transaksi, `dbTesting.createSavepoint('sp1')` dan
`dbTesting.rollbackToSavepoint('sp1')` akan mengembalikan (*rollback*) perubahan bersarang tanpa
mengosongkan seluruh basis data, sementara `assertDatabaseHas`,
`assertDatabaseMissing`, dan `assertDatabaseCount` memverifikasi baris yang tersimpan secara langsung.

**Catatan penting**: isolasi cakupan transaksi hanya mencakup kueri pada koneksi yang sama tersebut;
pengujian yang melintasi beberapa koneksi tidak akan melihat penulisan yang belum di-*commit*
antar-transaksi. Pindahkan pengujian tersebut ke E2E atau gunakan `DatabaseTestingModule.createIsolatedModule()`.

## Pengujian siklus hidup {#lifecycle-test}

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

Memastikan urutan siklus hidup, pemanggilan hook, dan pelepasan saat pembersihan.

## Integrasi basis data {#database-integration}

### SQLite in-memory {#in-memory-sqlite}

Gunakan `createTestDatabase` atau `withTestDatabase` dari `@omnitron-dev/testing/titan`
dengan `forceSqlite: true` ketika Anda menginginkan SQLite *in-memory* yang cepat dan bebas dependensi:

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

Gunakan saat:
- Pengujian lebih banyak melakukan pembacaan (*read-heavy*) dan fitur khusus Postgres tidak
  digunakan.
- Kecepatan > realisme.

Tanpa `forceSqlite: true`, `createTestDatabase({ dialect: 'postgres' })`
secara otomatis menjalankan kontainer Docker jika Docker tersedia dan beralih
ke SQLite *in-memory* jika tidak tersedia (berikan `requireDocker: true` agar gagal alih-alih
beralih ke SQLite).

### Postgres nyata {#real-postgres}

Gunakan Postgres nyata ketika RLS, trigger, *advisory lock*, atau kueri `jsonb`
berperan penting, atau ketika skemanya spesifik untuk Postgres. Tumpukan pengujian
bersama dapat dijangkau melalui helper variabel lingkungan (*env*):

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [new AppModule()],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### Basis data pengujian terkelola Docker {#docker-managed-test-db}

Ketika sebuah suite membutuhkan instansnya sendiri alih-alih tumpukan bersama:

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

Opsi `port: 'auto'` membiarkan sistem operasi memilihkan port yang tersedia agar beberapa
suite dapat dijalankan secara paralel — penggunaan port tetap menyebabkan tabrakan, dan
pesan kegagalannya akan merujuk pada port yang tidak pernah dipilih oleh pengujian tersebut.

## Pengujian integrasi Netron {#netron-integration-tests}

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

Ini adalah pengujian integrasi dengan nilai tertinggi — format *wire* nyata,
serialisasi nyata, autentikasi nyata, middleware nyata. Menangkap banyak
kelas bug yang terlewatkan oleh pengujian RPC yang di-mock.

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
yang diminta. Siapkan penungguan **sebelum** memicu aksi — bebas *race condition*.
`createEventSpy(bus, 'user.created')` adalah alternatif ketika Anda ingin
memeriksa semua event yang dipancarkan alih-alih menunggu event pertama.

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
| Modul dasar | <50 ms |
| Dengan DB in-memory | <100 ms |
| Dengan rollback Postgres | <200 ms |
| Dengan roundtrip HTTP nyata | <500 ms |
| Dengan bootstrap Docker | dikecualikan dari suite umum |

Jika Anda melampaui batas tersebut, kemungkinan Anda menguji terlalu banyak hal dalam
satu pengujian — pisahkan pengujian atau pindahkan ke E2E.

## Pertimbangan CI {#ci-considerations}

- **Paralelisme**: Vitest melakukan *fork* per file. Pengujian di dalam satu file
  berbagi proses; pengujian lintas file tidak. Jaga agar state tingkat file
  tetap minimal.
- **Koneksi DB**: batasi ukuran *pool* dalam konfigurasi pengujian; banyak
  worker paralel + *pool* besar = kehabisan koneksi.
- **Penggunaan ulang kontainer**: di CI, prioritaskan penggunaan ulang kontainer Docker
  antar-proses (*run*) (tandai dengan nama yang diketahui + jangan berhenti otomatis).
- **Pembaruan snapshot**: batasi di balik perintah eksplisit `pnpm test --update`
  — jangan pernah melakukan pembaruan otomatis di CI.

## Praktik terbaik {#best-practices}

- **Satu pengujian, satu perilaku.** Pengujian yang gagal harus menunjuk pada
  satu perubahan tunggal.
- **DI nyata dalam integrasi**, bukan stub. Stub pada DI menyembunyikan bug
  pengkabelan (*wiring*).
- **Siklus hidup Application nyata**, bukan hook yang di-mock.
- **Timpa pada batas sistem**: mailer, penyedia pembayaran, API pihak
  ketiga. Jangan menimpa layanan internal.
- **Gunakan jam tiruan**, jangan pernah gunakan *sleep*.

## Anti-pola {#anti-patterns}

- **Melakukan asersi pada output log.** Log dapat berubah; lakukan asersi pada
  state yang dapat diamati.
- **Melakukan asersi pada state privat.** Gunakan API publik untuk mengintrospeksi.
- **Mengikat urutan pengujian.** Setiap pengujian harus dapat berjalan secara mandiri.
- **Berbagi aplikasi antar-pengujian** tanpa reset yang tepat. Kebocoran state
  antar-pengujian sangat sulit dilacak.
- **Pengujian snapshot untuk output non-deterministik.** Stempel waktu (*timestamp*),
  ID, hash — kecualikan atau sanitasi terlebih dahulu.

## Lihat juga {#see-also}

- [Ikhtisar pengujian](./index.md)
- [Paket pengujian](./testing-package.md) — `createTestModule` dan API pengujian basis data
- [Pengujian komponen React](./react.md)
- [Pengujian lintas-runtime](./cross-runtime.md)
- [Titan / Pengujian / Penimpaan DI](../titan/testing/di-overrides.md)
