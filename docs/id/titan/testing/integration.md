---
sidebar_position: 3
id: "id/titan/testing/integration"
slug: "/id/docs/titan/testing/integration"
title: "Pengujian Integrasi"
description: "Menjalankan Application nyata dengan infrastruktur tiruan."
locale: "id"
canonicalId: "titan/testing/integration"
canonicalSha256: "564355d2937bd5e6"
---

# Pengujian Integrasi {#integration-tests}

Pengujian integrasi menjalankan `Application` Titan yang nyata dengan
infrastruktur yang dipalsukan secara selektif. Pengujian ini menangkap bug
pengkabelan, siklus hidup, dan komposisi modul yang tidak dapat ditemukan
oleh uji unit murni.

Ganti provider infrastruktur sebelum `app.start()` menggunakan
`new Application(...)` + `app.registerModule(AppModule)` +
`app.register(token, def, { override: true })` (atau tukar modul infrastruktur
di dalam `TestAppModule`). Perhatikan bahwa `Application.create({ providers })`
mendaftarkan provider root tambahan **tanpa** `{ override: true }` dan melempar
`DuplicateRegistrationError` jika sebuah modul sudah mendaftarkan token tersebut.
Lihat [Override DI](./di-overrides.md) untuk mekanisme lengkapnya.

## Pola {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = new Application({
      processHandlers:         false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.register(Database, { useClass: FakeDatabase }, { override: true });
    app.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Apa yang Anda dapatkan dari Application nyata {#what-you-get-from-a-real-application}

- **Siklus hidup** berjalan: `onInit` / `onDestroy` milik provider dan
  `onStart` / `onStop` milik `@Module`. Menangkap bug seperti "lupa melakukan
  await `connect()`".
- **Pengkabelan** bersifat nyata. Kontainer me-resolve provider dari modul
  Anda, bukan dari pengaturan pengujian Anda. Menangkap ekspor yang hilang
  atau salah tipe.
- **Dekorator** diterapkan: interceptor pembungkus (`@Retry`, `@Timeout`, `@Memoize`)
  dan metadata DI aktif (perhatikan bahwa pemeriksaan `@Auth` dan `@Contract`
  pada lapisan RPC berjalan pada panggilan jaringan Netron, sedangkan
  `@RateLimit`/`@Cache` dari `@omnitron-dev/titan/decorators` hanya berupa metadata).
- **Event** dipicu. Subscriber menerima `module:registered`, `module:started`,
  `module:stopped`, dan event siklus hidup. Menangkap handler yang crash saat
  berlangganan.

Apa yang Anda lewati:

- Lapisan transport. Panggilan langsung melalui kontainer, bukan lewat jaringan.
- Backend nyata (basis data, redis, API pihak ketiga). Ganti komponen tersebut
  dengan tiruan melalui `app.register(..., { override: true })` atau modul
  pengujian.

## Masa hidup fixture {#fixture-lifetime}

Tiga pola:

### Per-suite — tercepat {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Bagus ketika sebagian besar pengujian berbagi pengaturan yang sama. Risikonya:
kebocoran state antar pengujian jika Anda lupa melakukan reset pada `beforeEach`.

### Per-test — teraman {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

Lebih lambat (boot setiap pengujian), tetapi tidak ada kebocoran state.
Gunakan ketika pengujian membutuhkan konfigurasi yang berbeda.

### Hibrida {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Keseimbangan yang tepat untuk sebagian besar suite.

## Helper {#helpers}

Pengaturan pengujian yang umum sebaiknya menggunakan helper yang mendaftarkan
`AppModule` dan menerapkan override dengan `{ override: true }` sebelum
`start()`:

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  overrides: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = new Application({
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

Mengurangi boilerplate pada setiap file pengujian:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Untuk mocking, spying, dan perekaman interaksi pada level kontainer tanpa
menjalankan seluruh siklus hidup, gunakan helper `@omnitron-dev/testing/titan`
(`createTestModule`, `MockProvider`, `createMockProvider`) yang
didokumentasikan di [Override DI](./di-overrides.md).

## Menguji hook siklus hidup {#testing-lifecycle-hooks}

```typescript
it('calls onInit in dependency order', async () => {
  const order: string[] = [];

  @Injectable()
  class A implements OnInit {
    async onInit() { order.push('A'); }
  }
  @Injectable()
  class B implements OnInit {
    constructor(private a: A) {}
    async onInit() { order.push('B'); }
  }

  @Module({ providers: [A, B] })
  class TestModule {}

  const app = await Application.create(TestModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## Menguji kegagalan startup asinkron {#testing-async-startup-failures}

Karena `Application.create()` menjalankan `container.eagerlyInitialize()`,
`onInit()` pada provider eager yang melempar error akan menolak
`Application.create()` itu sendiri. `onStart()` pada `@Module` yang melempar
error akan menolak `app.start()` dan membuat `app.state === 'failed'`:

```typescript
it('rejects Application.create when eager onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  await expect(
    Application.create(TestModule, {
      processHandlers:         false,
      disableGracefulShutdown: true,
    }),
  ).rejects.toThrow('boom');
});

it('aborts start and sets failed state when module onStart throws', async () => {
  @Module({})
  class BrokenStartModule {
    async onStart() { throw new Error('start boom'); }
  }

  const app = await Application.create(BrokenStartModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await expect(app.start()).rejects.toThrow('start boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## Anti-pola {#anti-patterns}

- **Berbagi satu app di semua suite.** Isolasi pengujian menjadi rusak.
  Setiap suite harus memiliki instance sendiri; atau gunakan satu dan lakukan
  reset secara ketat.
- **Melupakan `processHandlers: false`.** Tanpa `processHandlers: false`,
  setiap app pengujian mengikat handler `SIGTERM`/`SIGINT`/`SIGHUP` dan
  fatal-error pada `process`, sehingga beberapa app pengujian akan saling
  menimpa. (Kombinasikan dengan `disableGracefulShutdown: true` jika Anda
  juga ingin melewati tugas shutdown bawaan.)
- **Menggunakan backend nyata.** Pengujian menjadi lambat dan tidak stabil
  (flaky). Gunakan tiruan; simpan pengujian dengan backend nyata untuk suite
  terpisah yang dijalankan lebih jarang.
- **Menguji pengkabelan satu metode.** Itu tugas uji unit.
  Pengujian integrasi harus mencakup interaksi pada level modul.

→ Kembali ke [Ikhtisar Pengujian](./overview.md).
