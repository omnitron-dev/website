---
sidebar_position: 2
id: "id/titan/testing/di-overrides"
slug: "/id/docs/titan/testing/di-overrides"
title: "Override DI"
description: "Mengganti provider untuk pengujian — fake, stub, dan implementasi in-memory."
locale: "id"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "0ed812e86453ad11"
---

# Override DI {#di-overrides}

Peran sentral container membuat pengujian menjadi mudah: ganti provider apa pun dengan test double, dan setiap konsumen akan melakukan resolve terhadap test double tersebut tanpa perubahan kode. Halaman ini merupakan referensi tentang *cara* menukar provider dalam pengujian Titan — pada level container, pada level `Application.create`, dan dengan helper `@omnitron-dev/testing/titan`.

## Cara kerja override {#how-overriding-works}

Container Nexus menyimpan pendaftaran berdasarkan token dan **menolak pendaftaran duplikat secara default** (`DuplicateRegistrationError`) kecuali Anda meneruskan `{ override: true }`. Oleh karena itu, melakukan override mengharuskan Anda mendaftar dengan `{ override: true }` sebelum singleton dependen di-resolve, atau menukar modul yang mendaftarkan token tersebut.

Definisi provider menggunakan bentuk standar Nexus (salah satu dari `useClass`, `useValue`, `useFactory`, `useToken`, atau konstruktor langsung — lihat `Provider` di `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Untuk mengganti pendaftaran yang sudah ada pada container atau `Application`, teruskan `{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` menyediakan antarmuka yang sama dengan `app.register(token, provider, { override: true })`.

## Melakukan override pada `Application` vs `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` menambahkan provider — BUKAN melakukan override pada token modul"}
`Application.create({ modules: [AppModule], providers: [...] })` mendaftarkan setiap tuple `[token, providerDefinition]` **tanpa `{ override: true }`** (`packages/titan/src/application/application.ts`). Jika `AppModule` (atau modul apa pun yang diimpor) sudah mendaftarkan `Database`, meneruskan `providers: [[Database, { useClass: FakeDatabase }]]` akan melemparkan `DuplicateRegistrationError`.
:::

Untuk melakukan override terhadap provider yang sudah didaftarkan oleh modul dalam pengujian integrasi, gunakan salah satu dari tiga pola berikut:

1. **Pra-mulai `app.register(..., { override: true })`** pada `new Application(...)`:

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
app.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **Pertukaran pengujian tingkat modul** (`FakeDatabaseModule` diimpor oleh `TestAppModule` sebagai pengganti `DatabaseModule`, diteruskan ke `Application.create(TestAppModule, ...)` — lihat [Override tingkat modul](#module-level-overrides) di bawah).
3. **`createTestModule(...)`** dari `@omnitron-dev/testing/titan` (untuk pengujian tingkat container dengan `.override(token).useClass(...)` / `.mock(...)` — lihat di bawah).

Gunakan `Application.create({ modules: [UsersModule], providers: [[token, def]] })` saat menyediakan dependensi tingkat root yang **belum terdaftar** (token yang diharapkan oleh `UsersModule` tetapi tidak didaftarkan sendiri olehnya):

```typescript
// CreateOptions.providers shape:
// providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
const app = await Application.create({
  modules: [UsersModule], // expects Database, Clock, Cache — does not register them
  providers: [
    [Database, { useClass: FakeDatabase }],          // construct a fake
    [Clock,    { useValue: { now: () => 0 } }],       // pin a value
    [Cache,    { useFactory: () => new MapCache() }], // build per resolution
  ],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Setelah semua modul dan provider terdaftar, `Application.create()` memanggil `container.eagerlyInitialize()`, sehingga provider singleton — termasuk fake Anda — dikonstruksi sebelum `create()` selesai.

## Fake vs mock vs stub {#fake-vs-mock-vs-stub}

Tiga pendekatan, semuanya valid:

- **Fake** — implementasi yang berfungsi nyata dan didukung oleh penyimpanan yang lebih sederhana (basis data in-memory, cache in-memory). Terbaik untuk pengujian integrasi pengkabelan (wiring).
- **Mock** — double yang dapat diprogram yang mencatat pemanggilan dan mengembalikan respons yang dikonfigurasi (`vi.fn()`). Terbaik untuk pengujian unit logika bisnis.
- **Stub** — respons yang di-hardcode, tanpa pemrograman.

## Contoh kanonis fake {#a-canonical-fake}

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

Pasangkan dengan `{ override: true }` sebelum `start()`, lalu reset di dalam `beforeEach`:

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

Fake yang sama berfungsi di setiap level pengujian — unit, integrasi, e2e.

## Helper `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

Paket pengujian menyediakan helper pengujian tingkat container di bawah subpath **`@omnitron-dev/testing/titan`** (entri `"./titan"` dalam peta `exports` paket). Helper ini **tidak** diekspor dari root paket — selalu impor dari subpath tersebut:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Helper ini membungkus `TestContainer` (subkelas dari `Container`), bukan `Application` yang sudah berjalan. Gunakan saat Anda menginginkan mocking, spying, dan pencatatan interaksi secara terperinci tanpa menjalankan seluruh siklus hidup aplikasi.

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

`mocks` adalah jalur override di sini — setiap entri mendaftarkan `{ useValue: mock }` untuk tokennya (dengan pembungkusan spy opsional). `TestModule` juga menyediakan API fluent:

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
| ------ | ---- |
| `mock(token, mock, spy?)` | Mendaftarkan `mock` sebagai nilai token; secara opsional membungkus metodenya dengan spy. |
| `stub(token, partial)` | Mendaftarkan implementasi parsial. |
| `override(token)` | Mengembalikan `{ useValue, useClass, useFactory }` — pilih salah satu. |
| `spy(token, method)` | Melakukan spy pada metode dari instance yang sudah terdaftar. |
| `get(token)` | Melakukan resolve dari test container. |
| `resetMocks()` / `clearMocks()` / `restore()` | Kontrol siklus hidup mock. |
| `cleanup()` | Menghentikan aplikasi (jika `createApplication()` dipanggil) dan memulihkan container. |

> `TestModule.createApplication()` mengonstruksi `Application` dan melampirkan test container, tetapi **tidak memanggil `start()`** — metode ini ditujukan untuk pengujian resolusi container, bukan pengujian siklus hidup. Untuk menguji siklus hidup yang sebenarnya (`onStart`, urutan modul, hook), jalankan dengan `new Application({ processHandlers: false, disableGracefulShutdown: true })` + `app.registerModule(...)` + `app.register(..., { override: true })` (atau modul pengujian di `Application.create`) dan panggil `app.start()` sendiri (lihat [Integrasi](./integration.md)).

### `MockProvider` dan `createMockProvider` {#mockprovider-and-createmockprovider}

Dua helper yang berbeda (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (baris 112–126) — membungkus objek biasa sehingga setiap fungsi menjadi `vi.fn()`. Serahkan instance-nya langsung ke provider `useValue`:

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(MAILER, { useValue: mailer }, { override: true });
await app.start();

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

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE, dbMock.getProvider(), { override: true }); // → { useValue: ... }
await app.start();
```

Dengan `autoMock: true` (dan tanpa `value`/`factory`), provider adalah sebuah proxy yang secara lazy mengembalikan `vi.fn()` untuk setiap properti yang diakses — berguna untuk dependensi yang harus Anda penuhi tetapi tidak pernah dipanggil.

## Override tingkat modul {#module-level-overrides}

Terkadang Anda ingin melakukan override pada keseluruhan *modul*, bukan hanya satu provider. Definisikan varian pengujian dan imporlah sebagai pengganti modul aslinya:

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
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Berguna untuk menukar infrastruktur (basis data, redis, penyimpanan file) ke implementasi yang ramah pengujian di banyak pengujian. Perhatikan bahwa ini menggunakan bentuk dekorator modul `{ provide, useClass }`, yang berbeda dari bentuk tuple `create({ providers: [[token, def]] })`.

## Melakukan spy tanpa mengganti {#spying-without-replacing}

Terkadang Anda ingin mengamati pemanggilan tanpa mengubah perilaku:

```typescript
import { vi } from 'vitest';
import { LOGGER_TOKEN } from '@omnitron-dev/titan/module/logger';

// Resolve LOGGER_TOKEN (`ILogger`) — LoggerModule does not register the
// LoggerService class token, and LoggerService itself has no `.info()` method.
const real = app.resolve(LOGGER_TOKEN);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith(expect.objectContaining({ port: 3000 }), 'ready');
```

Spy tersebut membungkus implementasi; ia tidak menggantikannya. Helper `TestModule.spy(token, method)` melakukan hal yang sama pada test container.

## Pola "dua asli, satu fake" {#the-two-real-one-fake-pattern}

Pengaturan integrasi yang umum — logger asli, konfigurasi asli, basis data fake, layanan asli (ketika `UsersModule` tidak mendaftarkan `Database` sendiri, `providers` menyediakannya secara langsung):

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Menangkap bug pengkabelan tanpa memerlukan basis data nyata.

## Anti-pola {#anti-patterns}

- **Melakukan override terlalu banyak.** Pengujian di mana setiap provider di-mock sebenarnya sedang menguji pengujian itu sendiri, bukan kodenya. Lakukan override hanya pada bagian yang perlu Anda kendalikan.
- **Fake bersama yang bersifat mutable antar pengujian.** Dua pengujian yang berbagi satu `FakeDatabase` akan saling melihat data satu sama lain. Gunakan fake baru untuk setiap pengujian, atau panggil `reset()` di dalam `beforeEach`.
- **Menguji framework.** "Apakah container melakukan resolve terhadap provider?" adalah tugas framework. Uji kode Anda; percayalah pada framework.
