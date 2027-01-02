---
sidebar_position: 3
id: "id/titan/testing/integration"
slug: "/id/docs/titan/testing/integration"
title: "Pengujian Integrasi"
description: "Jalankan Application nyata dengan infrastruktur tiruan."
locale: "id"
canonicalId: "titan/testing/integration"
canonicalSha256: "313574dcbdff8939"
---

# Pengujian Integrasi {#integration-tests}

Pengujian integrasi menjalankan Titan `Application` nyata dengan
infrastruktur yang diganti tiruan secara selektif. Pengujian ini menangkap
bug wiring, siklus hidup, dan komposisi modul yang tidak dapat ditemukan oleh
pengujian unit murni.

Ganti provider infrastruktur sebelum `app.start()` menggunakan
`new Application(...)` + `app.registerModule(AppModule)` +
`app.container.register(token, def, { override: true })` (gunakan `app.container`
saat meneruskan konstruktor kelas, karena `Application.register` / `resolve`
memerlukan `Token<T>`; atau tukar modul infrastruktur di dalam `TestAppModule`).
Perhatikan bahwa `Application.create({ providers })` mendaftarkan root provider
tambahan **tanpa** `{ override: true }` dan akan melempar
`DuplicateRegistrationError` jika sebuah modul sudah mendaftarkan token tersebut. Lihat
[Override DI](./di-overrides.md) untuk mekanisme selengkapnya.

## Pola pengujian {#the-pattern}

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
    app.container.register(Database, { useClass: FakeDatabase }, { override: true });
    app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.container.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.container.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Apa yang Anda dapatkan dari Application nyata {#what-you-get-from-a-real-application}

- **Siklus hidup** berjalan: `onInit` / `onDestroy` milik provider serta
  `onStart` / `onStop` milik `@Module`. Menangkap bug seperti "lupa melakukan await `connect()`".
- **Wiring** bersifat nyata. Container me-resolve provider dari modul
  Anda, bukan dari setup pengujian Anda. Menangkap ekspor yang hilang atau
  salah ketik.
- **Dekorator** diterapkan: interceptor pembungkus (`@Retry`, `@Timeout`, `@Memoize`)
  dan metadata DI aktif (perhatikan bahwa pemeriksaan `@Auth` dan `@Contract`
  pada lapisan RPC berjalan pada panggilan wire Netron, dan `@RateLimit`/`@Cache` dari
  `@omnitron-dev/titan/decorators` hanya berupa metadata).
- **Event** dipicu. Subscriber menerima `module:registered`, `module:started`,
  `module:stopped`, dan event siklus hidup. Menangkap handler yang crash saat
  berlangganan.

Hal yang Anda lewati:

- Transport. Panggilan langsung melalui container, bukan melewati
  jaringan (wire).
- Backend nyata (database, redis, API pihak ketiga). Ganti semua itu
  dengan tiruan melalui `app.register(..., { override: true })` atau modul pengujian.

## Masa pakai fixture {#fixture-lifetime}

Tiga pola:

### Per suite — tercepat {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Cocok ketika sebagian besar pengujian berbagi setup yang sama. Risiko: state bocor
antar-pengujian jika Anda lupa mereset di `beforeEach`.

### Per pengujian — teraman {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

Lebih lambat (boot setiap pengujian), tetapi tidak ada kebocoran state. Gunakan ketika
pengujian membutuhkan konfigurasi yang berbeda-beda.

### Hibrida {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Keseimbangan yang tepat untuk sebagian besar suite pengujian.

## Helper {#helpers}

Setup pengujian yang umum sebaiknya dibuatkan helper yang mendaftarkan `AppModule`
dan menerapkan override dengan `{ override: true }` sebelum `start()`:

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
  app.container.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

Mengurangi boilerplate per file pengujian:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Untuk mocking, spying, dan perekaman interaksi di tingkat container
tanpa menjalankan siklus hidup penuh, gunakan helper
`@omnitron-dev/testing/titan` (`createTestModule`,
`MockProvider`, `createMockProvider`) yang didokumentasikan di
[Override DI](./di-overrides.md).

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
`onInit()` dari eager provider yang melempar error akan me-reject `Application.create()`
itu sendiri. `onStart()` pada `@Module` yang melempar error akan me-reject `app.start()`
dan membuat `app.state === 'failed'`:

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

- **Berbagi satu app di seluruh suite.** Isolasi pengujian rusak.
  Setiap suite harus memiliki app sendiri; atau gunakan satu app dan reset secara ketat.
- **Lupa menyetel `processHandlers: false`.** Tanpa `processHandlers: false`,
  setiap app pengujian mengikat handler `SIGTERM`/`SIGINT`/`SIGHUP` dan fatal-error pada
  `process`, sehingga beberapa app pengujian saling menimpa satu sama lain. (Gabungkan dengan
  `disableGracefulShutdown: true` ketika Anda juga ingin melewati task
  shutdown bawaan.)
- **Menggunakan backend nyata.** Pengujian menjadi lambat dan tidak stabil (flaky). Gunakan tiruan;
  cadangkan pengujian backend nyata untuk suite terpisah yang dijalankan lebih jarang.
- **Menguji wiring satu metode saja.** Itu adalah tugas pengujian unit.
  Pengujian integrasi harus mencakup interaksi tingkat modul.

→ Kembali ke [Ikhtisar Pengujian](./overview.md).
