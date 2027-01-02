---
sidebar_position: 2
id: "id/titan/testing/di-overrides"
slug: "/id/docs/titan/testing/di-overrides"
title: "Override DI"
description: "Mengganti provider untuk pengujian — fake, stub, dan implementasi in-memory."
locale: "id"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "8dbbb126dac65e87"
---

# Override DI {#di-overrides}

Peran sentral kontainer memudahkan pengujian: ganti provider mana pun
dengan test double, dan setiap consumer akan me-resolve double tersebut
tanpa perubahan kode. Halaman ini adalah referensi mengenai *cara* menukar
provider dalam pengujian Titan — di tingkat kontainer, di tingkat
`Application.create`, dan dengan helper `@omnitron-dev/testing/titan`.

## Cara kerja override {#how-overriding-works}

Kontainer Nexus mengindeks registrasi berdasarkan token dan **menolak registrasi
duplikat secara default** (`DuplicateRegistrationError`) kecuali Anda menyertakan
`{ override: true }`. Oleh karena itu, melakukan override mengharuskan Anda mendaftar dengan
`{ override: true }` sebelum singleton dependen di-resolve, atau menukar
modul yang mendaftarkan token tersebut.

Definisi provider mengikuti bentuk standar Nexus (salah satu dari `useClass`,
`useValue`, `useFactory`, `useToken`, atau konstruktor langsung — lihat
`Provider` di `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Untuk mengganti registrasi yang sudah ada pada kontainer atau `Application`, sertakan
`{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` mengekspos antarmuka yang sama sebagai `app.register(token,
provider, { override: true })`.

## Melakukan override pada `Application` vs `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` menambahkan provider — TIDAK melakukan override token modul"}
`Application.create({ modules: [AppModule], providers: [...] })` mendaftarkan setiap
tuple `[token, providerDefinition]` **tanpa `{ override: true }`**
(`packages/titan/src/application/application.ts`). Jika `AppModule` (atau modul
yang diimpor mana pun) sudah mendaftarkan `Database`, menyertakan
`providers: [[Database, { useClass: FakeDatabase }]]` akan melempar
`DuplicateRegistrationError`.
:::

Untuk melakukan override terhadap provider yang sudah didaftarkan oleh suatu modul dalam pengujian integrasi,
gunakan salah satu dari tiga pola berikut:

1. **`app.container.register(..., { override: true })` sebelum start** pada `new Application(...)` (gunakan `app.container` saat mendaftarkan token kelas secara langsung, karena `Application.register` / `Application.resolve` memerlukan `Token<T>`):

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **Penukaran pengujian tingkat modul** (`FakeDatabaseModule` yang diimpor oleh `TestAppModule`
   sebagai pengganti `DatabaseModule`, diteruskan ke `Application.create(TestAppModule, ...)`
   — lihat [Override tingkat modul](#module-level-overrides) di bawah).
3. **`createTestModule(...)`** dari `@omnitron-dev/testing/titan` (untuk pengujian tingkat
   kontainer dengan `.override(token).useClass(...)` / `.mock(...)` — lihat di bawah).

Gunakan `Application.create({ modules: [UsersModule], providers: [[token, def]] })`
saat memasok dependensi tingkat root yang **belum terdaftar** (token yang diharapkan oleh `UsersModule`
tetapi tidak didaftarkan sendiri oleh modul tersebut):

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

Setelah semua modul dan provider terdaftar, `Application.create()` memanggil
`container.eagerlyInitialize()`, sehingga provider singleton — termasuk fake Anda
— dikonstruksi sebelum `create()` selesai di-resolve.

## Fake vs mock vs stub {#fake-vs-mock-vs-stub}

Tiga gaya, semuanya valid:

- **Fake** — implementasi yang berfungsi dan didukung oleh penyimpanan yang lebih sederhana
  (database in-memory, cache in-memory). Terbaik untuk pengujian integrasi
  terkait penyambungan (wiring).
- **Mock** — double yang dapat diprogram yang mencatat pemanggilan dan mengembalikan
  respons yang dikonfigurasi (`vi.fn()`). Terbaik untuk pengujian unit logika
  bisnis.
- **Stub** — respons yang ditulis secara statis (hard-coded), tanpa pemrograman.

## Contoh kanonik fake {#a-canonical-fake}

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

Sambungkan dengan `{ override: true }` sebelum `start()`, lalu reset di `beforeEach`:

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.container.resolve(Database) as FakeDatabase).reset();
});
```

Fake yang sama berfungsi di setiap tingkat pengujian — unit, integrasi, e2e.

## Helper `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

Paket pengujian menyediakan helper pengujian tingkat kontainer di bawah
subpath **`@omnitron-dev/testing/titan`** (entri `"./titan"` di dalam
peta `exports` paket). Helper ini **tidak** diekspor dari
root paket — selalu impor dari subpath tersebut:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Helper ini membungkus `TestContainer` (subkelas dari `Container`), bukan `Application`
yang sudah berjalan. Gunakan saat Anda menginginkan mocking, spying,
dan perekaman interaksi yang terperinci tanpa menjalankan siklus hidup penuh.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` mengembalikan `TestModule`
(`createTestModule` di `packages/testing/src/titan/test-module.ts`). Opsinya
(`TestModuleOptions`, file yang sama baris 11–21):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

Hanya `.override(token).useValue/useClass/useFactory` yang meneruskan `{ override: true }`
di balik layar. `options.mocks`, `.mock()`, dan `.stub()` mendaftar **tanpa**
`{ override: true }` — gunakan untuk token yang belum terdaftar (meneruskan
token yang sudah terdaftar akan melempar `DuplicateRegistrationError`; gunakan `.override()`
untuk mengganti registrasi yang sudah ada). Perhatikan juga bahwa `.stub()` membungkus
properti non-fungsi dalam `vi.fn(() => value)`:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides & mocks (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: () => true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

Referensi metode (`TestModule`):

| Metode | Efek |
| ------ | ------ |
| `mock(token, mock, spy?)` | Mendaftarkan `mock` sebagai nilai token yang belum terdaftar (tanpa `{ override: true }`); secara opsional membungkus method-nya dalam spy. |
| `stub(token, partial)` | Mendaftarkan implementasi parsial pada token yang belum terdaftar (membungkus properti non-fungsi dalam `vi.fn(() => value)`). |
| `override(token)` | Mengembalikan `{ useValue, useClass, useFactory }` dengan `{ override: true }` — mengganti registrasi yang sudah ada. |
| `spy(token, method)` | Melakukan spy pada method dari instance yang sudah terdaftar. |
| `get(token)` | Melakukan resolve dari kontainer pengujian. |
| `resetMocks()` / `clearMocks()` / `restore()` | Kontrol siklus hidup mock. |
| `cleanup()` | Membersihkan dan memulihkan kontainer pengujian. |

> **Peringatan (`v0.4.49`):** `TestModule.createApplication()` melempar `TypeError`
> karena mencoba menetapkan nilai ke properti `Application.container` yang hanya memiliki getter.
> Gunakan `harness.get(token)` untuk pengujian tingkat kontainer, atau buat
> `new Application({ processHandlers: false, disableGracefulShutdown: true })`
> + `app.registerModule(...)` + `app.container.register(..., { override: true })`
> + `await app.start()` (atau modul pengujian di `Application.create`) untuk pengujian
> siklus hidup penuh (lihat [Integrasi](./integration.md)).

### `MockProvider` dan `createMockProvider` {#mockprovider-and-createmockprovider}

Dua helper yang berbeda (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (baris 112–126) — membungkus objek biasa sehingga setiap
fungsi menjadi `vi.fn()`. Berikan instance tersebut langsung ke
provider `useValue`:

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

**`createMockProvider(config)`** (baris 95–97) — membangun
`MockProviderDI` dari objek konfigurasi
(`MockProviderConfig`, baris 9–15: `{ token, value?, factory?,
spy?, autoMock? }`). Panggil `.getProvider()` untuk mendapatkan definisi
provider Nexus:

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

Dengan `autoMock: true` (dan tanpa `value`/`factory`), provider berupa
proxy yang secara lazy mengembalikan `vi.fn()` untuk setiap properti yang diakses —
praktis untuk dependensi yang harus Anda penuhi tetapi tidak pernah dipanggil.

## Override tingkat modul {#module-level-overrides}

Terkadang Anda ingin melakukan override pada keseluruhan *modul*, bukan hanya satu
provider. Definisikan varian pengujian dan impor sebagai pengganti modul aslinya:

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

Berguna untuk menukar infrastruktur (database, redis, penyimpanan file) ke
implementasi yang ramah pengujian di banyak pengujian. Perhatikan bahwa ini menggunakan bentuk
dekorator modul `{ provide, useClass }`, berbeda dari bentuk tuple
`create({ providers: [[token, def]] })`.

## Melakukan spy tanpa mengganti {#spying-without-replacing}

Terkadang Anda ingin mengamati pemanggilan tanpa mengubah perilakunya:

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

Spy membungkus implementasi; bukan menggantinya. Helper
`TestModule.spy(token, method)` melakukan hal yang sama terhadap kontainer
pengujian.

## Pola "dua asli, satu fake" {#the-two-real-one-fake-pattern}

Pengaturan integrasi yang umum — logger asli, konfigurasi asli, database fake,
layanan asli (ketika `UsersModule` tidak mendaftarkan `Database` sendiri,
`providers` memasoknya secara langsung):

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Menangkap bug penyambungan (wiring) tanpa perlu menjalankan database asli.

## Anti-pattern {#anti-patterns}

- **Melakukan override terlalu banyak.** Pengujian di mana setiap provider di-mock
  hanya menguji pengujiannya sendiri, bukan kodenya. Lakukan override hanya pada apa yang perlu
  Anda kendalikan.
- **Fake bersama yang bersifat mutable antar pengujian.** Dua pengujian yang berbagi satu
  `FakeDatabase` akan melihat data satu sama lain. Gunakan fake baru untuk setiap pengujian, atau
  `reset()` di `beforeEach`.
- **Menguji framework.** "Apakah kontainer me-resolve provider?"
  adalah tugas framework. Uji kode Anda; percayakan hal tersebut pada framework.
