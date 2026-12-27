---
sidebar_position: 3
id: "id/titan/testing/integration"
slug: "/id/docs/titan/testing/integration"
title: "Pengujian Integrasi"
description: "Menjalankan Application nyata dengan infrastruktur tiruan."
locale: "id"
canonicalId: "titan/testing/integration"
canonicalSha256: "8214c6829901c034"
---

# Pengujian Integrasi {#integration-tests}

Pengujian integrasi menjalankan `Application` Titan yang nyata dengan infrastruktur yang dipalsukan secara selektif. Pengujian ini menangkap bug pengkabelan (*wiring*), siklus hidup (*lifecycle*), dan komposisi modul yang tidak dapat ditangkap oleh pengujian unit murni.

Tiruan (*fake*) disuntikkan melalui opsi `providers` — sebuah array tuple `[token, providerDefinition]` yang didaftarkan oleh `Application.create` setelah modul-modul Anda, sehingga tiruan tersebut menimpa penyedia milik modul itu sendiri. Lihat [Penggantian DI](./di-overrides.md) untuk mekanisme lengkapnya.

## Polanya {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = await Application.create({
      modules:   [AppModule],
      providers: [
        [Database, { useClass: FakeDatabase }],
        [REDIS,    { useValue: fakeRedis     }],
      ],
      disableGracefulShutdown: true,
    });
    await app.start();
    users = await app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (await app.resolve(Database)).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## Apa yang Anda dapatkan dari Application nyata {#what-you-get-from-a-real-application}

- **Siklus hidup** berjalan. `onInit` dan `onStart` untuk setiap penyedia (*provider*). Menangkap bug seperti "lupa menunggu `connect()`".
- **Pengkabelan** bersifat nyata. Kontainer menyelesaikan penyedia dari modul Anda, bukan dari penyiapan pengujian Anda. Menangkap ekspor yang hilang atau bertipe salah.
- **Dekorator** diterapkan. `@Cache`, `@RateLimit`, `@Auth`, `@Validate` semuanya berjalan. Menangkap bug urutan dekorator.
- **Peristiwa (*event*)** dipicu. Pelanggan (*subscriber*) menerima `module:initialized` dan peristiwa siklus hidup. Menangkap handler yang gagal saat berlangganan.

Apa yang Anda lewati:

- Transport. Panggilan berjalan langsung melalui kontainer, bukan melalui jaringan.
- Backend nyata (basis data, redis, API pihak ketiga). Palsukan semuanya melalui array tuple `providers`.

## Masa hidup fixture {#fixture-lifetime}

Tiga pola:

### Per-suite — tercepat {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

Baik digunakan ketika sebagian besar pengujian berbagi penyiapan yang sama. Risikonya: status (*state*) bocor antar pengujian jika Anda lupa melakukan reset di `beforeEach`.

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

Lebih lambat (boot per pengujian), tetapi tanpa kebocoran status. Gunakan ketika pengujian memerlukan konfigurasi yang berbeda-beda.

### Hibrida {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

Keseimbangan yang tepat untuk sebagian besar suite pengujian.

## Helper {#helpers}

Penyiapan pengujian yang umum layak dibuatkan *helper*. Opsi `providers` bertipe `Array<[InjectionToken<unknown>, Provider<unknown>]>` (`CreateOptions`, `IModuleOptions.imports` di `packages/titan/src/application/application.ts`), sehingga *booter* per-suite cukup menyebarkan (*spread*) tuple tambahan apa pun:

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  extraProviders: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = await Application.create({
    modules:   [AppModule],
    providers: [
      [Database, { useClass: FakeDatabase }],
      ...extraProviders,
    ],
    disableGracefulShutdown: true,
  });
  await app.start();
  return app;
}
```

Mengurangi boilerplate di setiap berkas pengujian:

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

Untuk mocking, spying, dan perekaman interaksi tingkat kontainer tanpa menjalankan siklus hidup penuh, gunakan *helper* `@omnitron-dev/testing/titan` (`createTestModule`, `MockProvider`, `createMockProvider`) yang didokumentasikan di [Penggantian DI](./di-overrides.md).

## Menguji lifecycle hook {#testing-lifecycle-hooks}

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

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## Menguji kegagalan startup asinkron {#testing-async-startup-failures}

```typescript
it('aborts start when onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await expect(app.start()).rejects.toThrow('boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## Anti-pola {#anti-patterns}

- **Berbagi satu aplikasi di semua suite.** Isolasi pengujian rusak. Setiap suite harus memiliki aplikasinya sendiri; atau gunakan satu dan lakukan reset secara ketat.
- **Melupakan `disableGracefulShutdown`.** Tanpanya, setiap aplikasi pengujian memasang handler SIGTERM; beberapa aplikasi pengujian akan saling menimpa.
- **Menggunakan backend nyata.** Pengujian menjadi lambat dan tidak stabil (*flaky*). Gunakan tiruan; simpan pengujian backend nyata untuk suite terpisah yang lebih jarang dijalankan.
- **Menguji pengkabelan satu metode.** Itu tugas pengujian unit. Pengujian integrasi harus mencakup interaksi tingkat modul.

→ Kembali ke [Ringkasan Pengujian](./overview.md).
