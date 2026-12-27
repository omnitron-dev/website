---
sidebar_position: 3
id: "id/testing/integration"
slug: "/id/docs/testing/integration"
title: "Pola integrasi"
description: "Application nyata, batasan tiruan — resep yang dapat diskalakan."
locale: "id"
canonicalId: "testing/integration"
canonicalSha256: "e927caed7e9f97dc"
---

# Pola integrasi {#integration-patterns}

Lapisan integrasi adalah tempat ~70% bug bersembunyi. Modul-modul
dirangkai dengan DI nyata, tetapi layanan eksternal (DB, mailer,
penyedia pembayaran, S3) dibuat tiruannya. Ini adalah lapisan dengan
rasio signal-to-noise tertinggi.

## Pola dasar {#the-base-pattern}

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

Bagian-bagiannya:

- **`createTestModule`** merakit container dari modul-modul Anda,
  override provider, dan mock. Panggil `createApplication()` padanya saat
  pengujian membutuhkan lifecycle `Application` penuh alih-alih hanya
  container.
- **`providers`** menerima pasangan `[token, definition]` dan mengganti
  layanan batas eksternal dengan tiruan. `mocks` menerima entri
  `{ token, mock, spy? }` saat Anda menginginkan objek mock alih-alih
  sebuah class.
- **`getContainer().resolve(...)`** mengambil apa pun di dalamnya, termasuk
  tiruan, sehingga pengujian dapat memeriksa apa yang dipanggil.
- **`cleanup()`** melepaskan container dan segala sesuatu yang dimulainya.

Isolasi transaksi bukan bagian dari API ini — atur sendiri di dalam
`beforeEach`/`afterEach` Anda di sekitar koneksi yang di-resolve oleh
modul Anda, atau berikan database tersendiri untuk setiap worker (lihat di bawah).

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

Cukup mencatat pemanggilan. Lakukan asersi pada `sent` setelah aksi dijalankan.

### Clock tiruan {#fake-clock}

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
TTL, cron, debounce. Clock nyata membuat pengujian lambat dan tidak stabil.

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

[`msw`](https://mswjs.io/) mencegat di lapisan jaringan
tanpa mengubah kode aplikasi.

## Detail transaction-rollback {#transaction-rollback-in-detail}

```typescript
app = await createTestApp({
  database: 'rollback',                  // implies wrapping
  modules:  [AppModule],
});
```

Di balik layar:

```typescript
// Pseudo:
beforeEach: await db.exec('BEGIN');
afterEach:  await db.exec('ROLLBACK');
```

- Setiap pengujian dimulai dengan kondisi DB yang bersih.
- Tidak ada `TRUNCATE` di antara pengujian — jauh lebih cepat beberapa tingkat.
- Isolasi pengujian bersifat nyata (transaksi hanya melihat data seed,
  lalu penulisan miliknya sendiri).

**Catatan penting**: pengujian yang menjangkau beberapa koneksi tidak akan melihat
penulisan satu sama lain (transaksi berbeda). Pindahkan pengujian tersebut ke E2E.

## Pengujian lifecycle {#lifecycle-test}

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

Menguji urutan lifecycle, pemanggilan hook, dan propagasi error.

## Integrasi database {#database-integration}

### SQLite in-memory {#in-memory-sqlite}

```typescript
app = await createTestApp({
  database: 'memory',                    // sqlite :memory:
  modules:  [AppModule],
});
```

Gunakan saat:
- Pengujian lebih banyak membaca data dan fitur khusus Postgres tidak
  digunakan.
- Kecepatan > realisme.

### Postgres nyata {#real-postgres}

Gunakan Postgres nyata saat RLS, trigger, advisory lock, atau kueri jsonb
berperan penting, atau saat skemanya khusus untuk Postgres. Stack pengujian
bersama dapat diakses melalui helper env:

```typescript
import { TEST_POSTGRES_URL } from '@omnitron-dev/testing/env';

mod = createTestModule({
  modules: [AppModule],
  providers: [[DATABASE_URL_TOKEN, { useValue: TEST_POSTGRES_URL }]],
});
```

### DB pengujian yang dikelola Docker {#docker-managed-test-db}

Saat sebuah suite membutuhkan instansinya sendiri alih-alih stack bersama:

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

`port: 'auto'` meminta OS mengalokasikan port kosong sehingga beberapa
suite dapat berjalan secara paralel — port tetap membuat suite saling
bertabrakan, dan pesan kegagalannya menyebut port yang tidak pernah
dipilih oleh pengujian.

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

Ini adalah pengujian integrasi bernilai tertinggi — format wire aktual,
serialisasi aktual, auth aktual, middleware aktual. Menangkap berbagai
macam bug yang terlewat oleh pengujian mock RPC.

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

`waitForEvents` melakukan resolve dengan satu payload per nama event, sesuai urutan
yang diminta. Siapkan penantian **sebelum** memicu aksi — bebas race condition.
`createEventSpy(bus, 'user.created')` adalah alternatif saat Anda ingin
memeriksa semua event yang dipancarkan alih-alih menunggu yang pertama.

## Rute kustom {#custom-routes}

Rute kustom di samping RPC memerlukan pengujiannya sendiri:

```typescript
it('serves images via /render/image/*', async () => {
  await app.start();
  const port = app.netron.getPort('http');

  const r = await fetch(`http://localhost:${port}/render/image/bucket-1/photo.jpg?width=200`);
  expect(r.status).toBe(200);
  expect(r.headers.get('content-type')).toBe('image/webp');
});
```

Akses rute dengan `fetch` biasa; lakukan asersi pada status, header,
dan body.

## Anggaran kecepatan {#speed-budget}

Agar suite integrasi tetap cepat:

| Tingkat | Anggaran per pengujian |
| ---- | --------------- |
| Modul polos | <50 ms |
| Dengan DB in-memory | <100 ms |
| Dengan rollback Postgres | <200 ms |
| Dengan roundtrip HTTP nyata | <500 ms |
| Dengan bootstrap Docker | dikecualikan dari suite umum |

Jika Anda melampaui batas tersebut, kemungkinan Anda menguji terlalu banyak hal
dalam satu pengujian — pecah pengujiannya atau pindahkan ke E2E.

## Pertimbangan CI {#ci-considerations}

- **Paralelisme**: Vitest melakukan fork per file. Pengujian di dalam satu file
  berbagi proses; pengujian antar file tidak. Jaga agar state tingkat file
  tetap minimal.
- **Koneksi DB**: batasi ukuran pool di konfigurasi pengujian; banyak
  worker paralel + pool besar = kehabisan koneksi.
- **Penggunaan ulang container**: di CI, prioritaskan penggunaan ulang container Docker
  antar proses (tandai dengan nama yang dikenal + jangan auto-stop).
- **Pembaruan snapshot**: batasi di balik `pnpm test --update` eksplisit
  — jangan pernah perbarui otomatis di CI.

## Praktik terbaik {#best-practices}

- **Satu pengujian, satu perilaku.** Pengujian yang gagal harus menunjuk pada
  satu perubahan saja.
- **DI nyata dalam integrasi**, bukan stub. Stub pada DI menyembunyikan bug
  perangkaian.
- **Lifecycle Application nyata**, bukan hook yang di-mock.
- **Override di batas luar**: mailer, penyedia pembayaran, API pihak
  ketiga. Jangan override layanan internal.
- **Gunakan clock tiruan**, jangan pernah sleep.

## Anti-pola {#anti-patterns}

- **Melakukan asersi pada output log.** Log bisa berubah; lakukan asersi pada state
  yang dapat diamati.
- **Melakukan asersi pada state privat.** Gunakan API publik untuk introspeksi.
- **Mengikat urutan pengujian.** Setiap pengujian harus dapat berjalan secara mandiri.
- **Berbagi aplikasi antar pengujian** tanpa reset yang tepat. Kebocoran state
  antar pengujian sangat berbahaya dan sulit dilacak.
- **Pengujian snapshot untuk output non-deterministik.** Timestamp,
  ID, hash — kecualikan atau sanitasi.

## Lihat juga {#see-also}

- [Ikhtisar pengujian](./index.md)
- [Paket pengujian](./testing-package.md) — API `createTestApp`
- [Pengujian komponen React](./react.md)
- [Pengujian lintas runtime](./cross-runtime.md)
- [Titan / Testing / Override DI](../titan/testing/di-overrides.md)
