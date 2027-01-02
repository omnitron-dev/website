---
sidebar_position: 3
id: "id/testing/integration"
slug: "/id/docs/testing/integration"
title: "Pola integrasi"
description: "Application nyata dengan batasan tiruan — resep pengujian yang dapat diskalakan."
locale: "id"
canonicalId: "testing/integration"
canonicalSha256: "fc0b6e3c334f3097"
---

# Pola integrasi {#integration-patterns}

Lapisan integrasi adalah tempat sekitar ~70% bug bersembunyi. Modul-modul saling
terhubung menggunakan DI nyata, tetapi layanan eksternal (DB, mailer,
penyedia pembayaran, S3) diganti dengan tiruan. Ini adalah lapisan dengan rasio
sinyal-terhadap-derau tertinggi.

## Pola dasar {#the-base-pattern}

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

Komponennya:

- **`Application` dengan `registerModule` + `app.register(..., { override: true })`**
  menghubungkan kelas berdekorator `@Module` dan factory `DynamicModule` (`forRoot`,
  `forTest`) dengan DI lengkap serta hook siklus hidup. Gunakan `createTestModule` dari
  `@omnitron-dev/testing/titan` hanya untuk objek `IModule` Nexus biasa (misalnya
  `createModule({ name, providers, imports })`) dan penggantian provider
  khusus container — `createTestModule` memanggil `Container.loadModule` secara langsung
  dan tidak membaca metadata dekorator `@Module` atau deskriptor `DynamicModule`
  tanpa properti `.name` (lihat
  [catatan `createTestModule`](./testing-package.md#createtestmoduleoptions--testmodule)).
- **`app.register(token, definition, { override: true })`** mengganti
  layanan pada batasan eksternal sebelum `app.start()`. (Mengoper `providers` ke
  `Application.create({ modules, providers })` akan mendaftarkan provider root
  tambahan tanpa `{ override: true }` dan melempar `DuplicateRegistrationError`
  jika sebuah modul sudah mendaftarkan token tersebut.)
- **`app.resolve(...)`** mengambil provider mana pun, termasuk tiruan, sehingga pengujian dapat
  memeriksa apa saja yang telah dipanggil.
- **`app.stop()`** membersihkan container dan menjalankan hook teardown dengan rapi.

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

Gunakan timer tiruan untuk **apa pun yang bergantung pada waktu** — backoff,
TTL, cron, debounce. Jam nyata membuat pengujian lambat dan tidak stabil.

### Stub HTTP eksternal {#stubbed-external-http}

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
seeding, atau skema terisolasi per suite:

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

Panggil `await dbTesting.beforeEach()` dan `await dbTesting.afterEach()` di dalam
hook pengujian Anda untuk membersihkan dan secara opsional melakukan re-seed tabel di antara pengujian, lalu panggil
`await dbTesting.afterAll()` saat teardown. Untuk isolasi transaksional tanpa
melakukan truncate pada seluruh basis data, bungkus isi pengujian Anda dengan
`dbTesting.runInTransaction(async (trx) => ...)` atau
`dbTesting.runWithSavepoints(async (trx) => ...)` (perhatikan bahwa `createSavepoint`
dan `rollbackToSavepoint` selalu melempar galat di `v0.4.51` karena `currentTransaction`
belum disetel). `assertDatabaseHas`, `assertDatabaseMissing`,
dan `assertDatabaseCount` mengembalikan `Promise<boolean>` dan tidak pernah melempar galat secara
otomatis — selalu bungkus pemanggilannya dalam `expect(await dbTesting.assertDatabaseHas(...)).toBe(true)`.

**Peringatan**: isolasi dalam lingkup transaksi hanya mencakup kueri pada koneksi
yang sama; pengujian yang melintasi beberapa koneksi tidak akan melihat penulisan yang belum di-commit
antar transaksi. Pindahkan kasus tersebut ke E2E atau gunakan `await` pada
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

Memastikan urutan siklus hidup, pemanggilan hook, dan pembersihan saat disposal.

## Integrasi basis data {#database-integration}

### SQLite dalam memori {#in-memory-sqlite}

Gunakan `createTestDatabase` atau `withTestDatabase` dari `@omnitron-dev/testing/titan`
dengan `forceSqlite: true` saat Anda menginginkan SQLite dalam memori yang cepat dan bebas dependensi:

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

Gunakan ketika:
- Pengujian didominasi operasi baca dan fitur khusus Postgres tidak
  digunakan.
- Kecepatan > realisme.

Tanpa `forceSqlite: true`, `createTestDatabase({ dialect: 'postgres' })`
secara otomatis menjalankan container Docker saat Docker tersedia, dan beralih ke
SQLite dalam memori jika tidak tersedia (berikan `requireDocker: true` agar gagal alih-alih
beralih ke SQLite).

### Postgres nyata {#real-postgres}

Gunakan Postgres nyata ketika RLS, trigger, advisory lock, atau kueri jsonb
berperan penting, atau ketika skemanya khusus Postgres. Stack pengujian
bersama dapat diakses melalui helper env berikut:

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

### DB pengujian yang dikelola Docker {#docker-managed-test-db}

Ketika sebuah suite membutuhkan instansnya sendiri alih-alih stack bersama:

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

`port: 'auto'` meminta sistem operasi memilihkan port yang belum terpakai sehingga beberapa
suite dapat berjalan secara paralel — port tetap akan menyebabkan tabrakan, dan
pesan kegagalannya akan menyebutkan port yang tidak pernah dipilih oleh pengujian.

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

Ini adalah pengujian integrasi bernilai tertinggi — format wire nyata,
serialisasi nyata, autentikasi nyata, middleware nyata. Menangkap berbagai
kategori bug besar yang terlewat oleh pengujian RPC tiruan.

## Asersi berbasis event {#event-driven-assertions}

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

`waitForEvents` me-resolve satu payload per nama event, sesuai urutan yang
diminta. Siapkan penungguan **sebelum** memicu aksi — bebas kondisi balapan (race-free).
`createEventSpy(bus, 'user.created')` adalah alternatif ketika Anda ingin
memeriksa seluruh event yang dipancarkan alih-alih hanya menunggu yang pertama.

## Rute kustom {#custom-routes}

Rute kustom di samping RPC memerlukan pengujiannya sendiri:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron!.transportServers.get('http')!.port!;

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Panggil rute tersebut menggunakan `fetch` biasa; lakukan asersi pada status, header,
dan body.

## Anggaran kecepatan {#speed-budget}

Agar suite integrasi tetap cepat:

| Tingkat | Anggaran per pengujian |
| ------- | ---------------------- |
| Modul dasar | <50 ms |
| Dengan DB dalam memori | <100 ms |
| Dengan rollback Postgres | <200 ms |
| Dengan roundtrip HTTP nyata | <500 ms |
| Dengan bootstrap Docker | dikecualikan dari suite umum |

Jika Anda melampaui batas tersebut, kemungkinan Anda menguji terlalu banyak hal
sekaligus — pecah pengujiannya atau pindahkan ke E2E.

## Pertimbangan CI {#ci-considerations}

- **Paralelisme**: Vitest melakukan fork per file. Pengujian di dalam satu file
  berbagi proses yang sama; pengujian antar file tidak. Jaga agar state tingkat file
  tetap minimal.
- **Koneksi DB**: batasi ukuran pool pada konfigurasi pengujian; banyak
  worker paralel + pool besar = kehabisan koneksi.
- **Penggunaan ulang container**: di CI, prioritaskan penggunaan ulang container Docker
  antar proses (tandai dengan nama yang dikenal + jangan auto-stop).
- **Pembaruan snapshot**: batasi hanya melalui perintah eksplisit `pnpm test --update`
  — jangan pernah melakukan pembaruan otomatis di CI.

## Praktik terbaik {#best-practices}

- **Satu pengujian, satu perilaku.** Pengujian yang gagal harus merujuk pada satu
  perubahan saja.
- **DI nyata dalam integrasi**, bukan stub. Stub pada DI menutupi bug
  penyambungan (wiring).
- **Siklus hidup Application nyata**, bukan hook tiruan.
- **Ganti di bagian batasan**: mailer, penyedia pembayaran, API pihak
  ketiga. Jangan mengganti layanan internal.
- **Gunakan jam tiruan**, jangan pernah sleep.

## Anti-pola {#anti-patterns}

- **Melakukan asersi pada output log.** Log dapat berubah; lakukan asersi pada state
  yang dapat diamati.
- **Melakukan asersi pada state privat.** Gunakan API publik untuk melakukan introspeksi.
- **Mengaitkan urutan pengujian.** Setiap pengujian harus dapat berjalan mandiri.
- **Berbagi aplikasi antar pengujian** tanpa reset yang tepat. Kebocoran state
  antar pengujian sangat sulit dideteksi.
- **Pengujian snapshot untuk output non-deterministik.** Stempel waktu,
  ID, hash — kecualikan atau bersihkan terlebih dahulu.

## Lihat juga {#see-also}

- [Ikhtisar pengujian](./index.md)
- [Paket pengujian](./testing-package.md) — `createTestModule` dan API pengujian basis data
- [Pengujian komponen React](./react.md)
- [Pengujian lintas runtime](./cross-runtime.md)
- [Titan / Pengujian / Penggantian DI](../titan/testing/di-overrides.md)
