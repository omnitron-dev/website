---
sidebar_position: 2
id: "id/titan/testing/di-overrides"
slug: "/id/docs/titan/testing/di-overrides"
title: "Override DI"
description: "Mengganti provider untuk pengujian — fake, stub, implementasi in-memory."
locale: "id"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "55f8d9f003ac8e05"
---

# Override DI {#di-overrides}

Peran sentral container membuat pengujian menjadi mudah: ganti provider mana pun dengan test double, dan setiap consumer akan me-resolve double tersebut tanpa perubahan kode. Halaman ini adalah referensi tentang *cara* menukar provider dalam pengujian Titan — di tingkat container, di tingkat `Application.create`, dan dengan helper `@omnitron-dev/testing/titan`.

## Cara kerja override {#how-overriding-works}

Container Nexus mengindeks registrasi berdasarkan token, dan **registrasi terakhir untuk suatu token yang menang**. Oleh karena itu, melakukan override hanyalah mendaftarkan ulang sebuah token dengan definisi provider yang berbeda setelah yang asli terpasang.

Definisi provider menggunakan bentuk standar Nexus (salah satu dari `useClass`, `useValue`, `useFactory`, `useToken`, atau konstruktor polos — lihat `Provider` di `Provider` pada `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Untuk memaksa pendaftaran ulang di atas registrasi yang sudah ada, teruskan `{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` mengekspos permukaan yang sama sebagai `app.register(token, provider, { override: true })`.

## Melakukan override melalui `Application.create` {#overriding-through-applicationcreate}

Saat Anda mem-boot aplikasi penuh untuk pengujian integrasi, teruskan opsi `providers` — berupa array **tuple** `[token, providerDefinition]`:

```typescript
import { Application } from '@omnitron-dev/titan';

const app = await Application.create({
  modules:   [AppModule],
  providers: [
    [Database, { useClass: FakeDatabase }],
    [REDIS,    { useValue: fakeRedis     }],
  ],
  disableGracefulShutdown: true,
});
```

Bentuk `providers` didefinisikan oleh `CreateOptions` pada `IModuleOptions.imports` di `packages/titan/src/application/application.ts`:

```typescript
providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
```

`create()` mendaftarkan ini ke dalam container **setelah** modul dirangkai (`Application.create`–288 — modul pada baris 269–274, `providers` tepat setelahnya), sehingga definisi setiap tuple menang atas apa pun yang dideklarasikan modul untuk token yang sama. Tidak ada opsi `overrides` — `providers` adalah mekanisme override-nya.

Definisi provider pada setiap tuple menggunakan bentuk standar Nexus:

```typescript
providers: [
  [Database, { useClass: FakeDatabase }],          // construct a fake
  [Clock,    { useValue: { now: () => 0 } }],       // pin a value
  [Cache,    { useFactory: () => new MapCache() }], // build per resolution
]
```

Setelah semua modul dan provider terdaftar, `create()` memanggil `container.eagerlyInitialize()` (`Application.create`), sehingga provider singleton — termasuk fake Anda — dikonstruksi sebelum `create()` selesai.

## Fake vs mock vs stub {#fake-vs-mock-vs-stub}

Tiga gaya, semuanya valid:

- **Fake** — implementasi yang berfungsi dan didukung oleh penyimpanan yang lebih sederhana (basis data in-memory, cache in-memory). Terbaik untuk pengujian integrasi wiring.
- **Mock** — double yang dapat diprogram yang mencatat pemanggilan dan mengembalikan respons yang dikonfigurasi (`vi.fn()`). Terbaik untuk pengujian unit logika bisnis.
- **Stub** — respons hard-coded, tanpa pemrograman.

## Contoh fake kanonik {#a-canonical-fake}

```typescript
import type { Database, User, NewUser } from './types.js';

export class FakeDatabase implements Database {
  private readonly users = new Map<string, User>();

  async findUser(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async createUser(input: NewUser): Promise<User> {
    const user = { id: crypto.randomUUID(), ...input };
    this.users.set(user.id, user);
    return user;
  }

  async deleteUser(id: string): Promise<void> {
    this.users.delete(id);
  }

  /** Test affordance: wipe between tests. */
  reset(): void {
    this.users.clear();
  }
}
```

Rangkaikan melalui `providers`, lalu reset di `beforeEach`:

```typescript
const app = await Application.create({
  modules:   [AppModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

Fake yang sama berfungsi di setiap tingkat pengujian — unit, integrasi, maupun e2e.

## Helper `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

Paket pengujian menyediakan helper pengujian tingkat container di bawah subpath **`@omnitron-dev/testing/titan`** (entri `"./titan"` di peta `exports` paket). Helper ini **tidak** diekspor dari root paket — selalu impor dari subpath tersebut:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Helper ini membungkus `TestContainer` (subkelas `Container`), bukan `Application` yang sudah di-boot. Gunakan saat Anda menginginkan mocking, spying, dan perekaman interaksi secara terperinci tanpa menjalankan siklus hidup penuh.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` mengembalikan `TestModule` (`createTestModule` di `packages/testing/src/titan/test-module.ts`). Opsinya (`TestModuleOptions`, file yang sama baris 11–21):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

`mocks` adalah saluran override di sini — setiap entri mendaftarkan `{ useValue: mock }` untuk tokennya (dengan pembungkusan spy opsional). `TestModule` juga mengekspos API fluent:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

Referensi metode (`TestModuleBuilder.mock`–159):

| Metode | Efek |
| ------ | ------ |
| `mock(token, mock, spy?)` | Mendaftarkan `mock` sebagai nilai token; secara opsional membungkus metodenya dalam spy. |
| `stub(token, partial)` | Mendaftarkan implementasi parsial. |
| `override(token)` | Mengembalikan `{ useValue, useClass, useFactory }` — pilih salah satu. |
| `spy(token, method)` | Memantau (spy) metode dari instance yang sudah terdaftar. |
| `get(token)` | Me-resolve dari container pengujian. |
| `resetMocks()` / `clearMocks()` / `restore()` | Kontrol siklus hidup mock. |
| `cleanup()` | Menghentikan aplikasi (jika `createApplication()` dipanggil) dan memulihkan container. |

> `TestModule.createApplication()` mengonstruksi `Application` dan melampirkan container pengujian, tetapi **tidak memanggil `start()`** — ini ditujukan untuk pengujian resolusi container, bukan pengujian siklus hidup. Untuk menguji siklus hidup nyata (`onStart`, urutan modul, hook), lakukan boot dengan `Application.create({ ..., providers: [...] })` dan panggil `app.start()` sendiri (lihat [Integrasi](./integration.md)).

### `MockProvider` dan `createMockProvider` {#mockprovider-and-createmockprovider}

Dua helper berbeda (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (baris 112–126) — membungkus objek biasa sehingga setiap fungsi menjadi `vi.fn()`. Berikan instance tersebut langsung ke provider `useValue`:

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[MAILER, { useValue: mailer }]],
  disableGracefulShutdown: true,
});

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`** (baris 95–97) — membangun `MockProviderDI` dari objek konfigurasi (`MockProviderConfig`, baris 9–15: `{ token, value?, factory?, spy?, autoMock? }`). Panggil `.getProvider()` untuk mendapatkan definisi provider Nexus:

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[DATABASE, dbMock.getProvider()]],  // → { useValue: ... }
  disableGracefulShutdown: true,
});
```

Dengan `autoMock: true` (dan tanpa `value`/`factory`), provider adalah proxy yang secara lazy mengembalikan `vi.fn()` untuk setiap properti yang diakses — praktis untuk dependensi yang harus Anda penuhi tetapi tidak pernah dipanggil.

## Override tingkat modul {#module-level-overrides}

Terkadang Anda ingin melakukan override pada seluruh *modul*, bukan satu provider saja. Definisikan varian pengujian dan imporlah alih-alih yang asli:

```typescript
@Module({
  providers: [{ provide: Database, useClass: FakeDatabase }],
  exports:   [Database],
})
class FakeDatabaseModule {}

@Module({
  imports: [
    FakeDatabaseModule,   // instead of DatabaseModule
    UsersModule,
    OrdersModule,
  ],
})
class TestAppModule {}

const app = await Application.create(TestAppModule, {
  disableGracefulShutdown: true,
});
```

Berguna untuk menukar infrastruktur (basis data, redis, penyimpanan file) ke implementasi yang ramah pengujian di banyak pengujian. Perhatikan bahwa ini menggunakan bentuk dekorator modul `{ provide, useClass }`, berbeda dari bentuk tuple `create({ providers: [[token, def]] })`.

## Memantau tanpa mengganti {#spying-without-replacing}

Terkadang Anda ingin mengamati pemanggilan tanpa mengubah perilaku:

```typescript
import { vi } from 'vitest';

const real = app.resolve(LoggerService);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith('ready', expect.objectContaining({ port: 3000 }));
```

Spy membungkus implementasi; ia tidak menggantinya. Helper `TestModule.spy(token, method)` melakukan hal yang sama terhadap container pengujian.

## Pola "dua asli, satu fake" {#the-two-real-one-fake-pattern}

Penyiapan integrasi yang umum — logger asli, konfigurasi asli, basis data fake, layanan asli:

```typescript
const app = await Application.create({
  modules:   [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
```

Menangkap bug wiring tanpa perlu menggunakan basis data asli.

## Anti-pola {#anti-patterns}

- **Terlalu banyak melakukan override.** Pengujian di mana setiap provider di-mock sebenarnya menguji pengujiannya, bukan kodenya. Lakukan override hanya pada apa yang perlu Anda kendalikan.
- **Fake bersama yang bersifat mutable lintas pengujian.** Dua pengujian yang berbagi satu `FakeDatabase` akan melihat data satu sama lain. Gunakan fake baru per pengujian, atau `reset()` di `beforeEach`.
- **Menguji framework.** "Apakah container me-resolve provider?" adalah tugas framework. Uji kode Anda; percayai framework.
