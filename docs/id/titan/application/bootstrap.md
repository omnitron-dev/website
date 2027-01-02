---
sidebar_position: 1
id: "id/titan/application/bootstrap"
slug: "/id/docs/titan/application/bootstrap"
title: "Proses Bootstrap"
description: "Cara kerja sebenarnya dari Application.create + start."
locale: "id"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "e0ab2ddf1214640a"
---

# Proses Bootstrap {#bootstrap}

Bootstrap adalah jembatan antara "Saya punya sebuah kelas" dan "Saya punya
layanan yang sedang berjalan". Tiga langkah, sesuai urutan ini.

```mermaid
sequenceDiagram
  participant Code as Your code
  participant App as Application
  participant Cont as Container
  participant Mods as Modules
  participant Prov as Providers
  participant Net as Netron / Transports

  Code->>App: Application.create({ modules: [AppModule] })
  App->>Cont: new Container()
  App->>Mods: register core + AppModule + transitive imports
  Mods->>Cont: register providers
  Cont->>Cont: analyse graph, detect cycles
  App->>Prov: eagerly init singletons
  App-->>Code: Application (state: Created)

  Code->>App: app.start()
  App->>Prov: onInit (dep order)
  App->>Prov: onStart (dep order)
  App->>Net: bind transports (if configured)
  App-->>Code: state: Started
```

## Langkah 1 — `Application.create(...)` {#step-1--applicationcreate}

Dua overload:

```typescript
// Form 1: module-first.
Application.create(AppModule, options?)

// Form 2: options-only — matches the canonical README example.
Application.create({ modules: [AppModule], ...otherOptions })
```

Helper terkait:

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` bukanlah `Application.create`.** Baik root paket maupun
> `@omnitron-dev/titan/application` mengekspor wrapper sinkron tipis `createApp`
> yang sama di atas konstruktor (`new Application(options)`). Fungsi ini **tidak**
> mendaftarkan modul utama, modul inti, atau menjalankan auto-discovery — hal-hal
> tersebut terjadi di dalam factory asinkron `Application.create` (atau secara
> lazy selama `start()`). Gunakan `Application.create({ modules: [...] })`
> saat Anda menginginkan pengkabelan penuh sejak awal.

Apa yang terjadi di dalam `create`:

1. **Instans aplikasi** — `new Application(options)` membangun
   instans beserta kontainer, mesin status siklus hidup, registri modul,
   dan koordinator shutdown-nya.
2. **Pendaftaran modul utama** — jika Anda meneruskan kelas modul sebagai
   argumen pertama, modul tersebut didaftarkan.
3. **Layanan inti** — kecuali `disableCoreModules: true`,
   `ConfigModule`, `LoggerModule`, **dan** instans singleton `Netron`
   (`NETRON_TOKEN`, dikonfigurasi dari `config.netron`) akan didaftarkan.
4. **Auto-discovery** — jika `autoDiscovery: true` atau `scanPaths`
   diatur, modul ditemukan dari sistem berkas (nonaktif secara bawaan).
5. **Modul tambahan** — apa pun di dalam `options.modules` didaftarkan
   berikutnya; apa pun di dalam `options.imports` diimpor berdasarkan
   token.
6. **Provider tingkat root** — jika `options.providers` diatur, setiap
   tuple `[token, providerDef]` didaftarkan langsung ke dalam kontainer
   (tanpa `{ override: true }`, sehingga bentrok dengan token modul yang
   sudah ada akan melempar `DuplicateRegistrationError`).
7. **Inisialisasi singleton eager** — `container.eagerlyInitialize()` berjalan
   dan me-resolve singleton eager (menjalankan hook `@PostConstruct` / `onInit()`
   mereka di sini — jika `onInit()` milik provider eager melempar error,
   `Application.create()` sendiri akan me-reject sebelum `app.start()` tercapai).

Setelah `create` selesai, kontainer telah terhubung dan provider eager telah
diinisialisasi, sementara hook `onStart` modul belum dijalankan. Statusnya adalah
`Created`.

## Langkah 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Apa yang terjadi, secara berurutan:

1. **Transisi status** — `Created → Starting`. Mesin status siklus hidup
   mengambil alih.
2. **Fase `onInit` (provider)** — provider singleton eager sudah menjalankan
   `onInit` / `@PostConstruct` secara fail-fast dalam **urutan dependensi** selama
   `eagerlyInitialize()` milik `Application.create()`; di akhir `start()`,
   `container.initialize()` menyapu semua hook yang tersisa dan belum diinisialisasi
   secara bersamaan melalui `Promise.all` (menangkap dan mencatat error hook tanpa
   membatalkan start).
3. **Fase `onStart` (hook modul & aplikasi)** — setiap kelas `@Module` terdaftar
   yang mengimplementasikan `onStart(app)` berjalan sesuai urutan dependensi modul,
   diikuti oleh callback `app.onStart()`. (Nexus DI **tidak** memanggil `onStart()`
   pada provider `@Injectable()` / `@Service()` individual — lihat
   [Siklus Hidup](./lifecycle.md).)
4. **Transisi status** — `Starting → Started`.

Setelah `start` terselesaikan, provider telah menjalankan `onInit` dan modul
telah menjalankan `onStart`. Aplikasi kini **aktif**.

> **Catatan implementasi.** `onInit` / `@PostConstruct` provider yang fail-fast
> dan berurutan sesuai dependensi berjalan selama `eagerlyInitialize()` milik
> `Application.create()`, sedangkan penyapuan `container.initialize()` di akhir
> `start()` memanggil hook yang belum diinisialisasi yang tersisa secara
> bersamaan melalui `Promise.all` serta mencatat error tanpa membatalkan start.
> Hook `onStart(app)` modul berjalan secara berurutan sesuai urutan dependensi
> selama `start()`. Yang dapat Anda andalkan: singleton eager menyelesaikan
> `onInit` sesuai urutan dependensi sebelum `onStart` modul mana pun berjalan.
> Jangan bergantung pada penyisipan waktu nyata absolut di antara fase
> provider yang tidak saling berkaitan.

Kegagalan pada fase mana pun akan membatalkan start, melakukan rollback modul
yang sudah mencapai `onStart` (dalam urutan terbalik) melalui `onStop` masing-masing,
membuang kontainer, bertransisi ke `Failed`, dan me-reject dengan error aslinya.

## Langkah 3 — berjalan {#step-3--running}

Di antara `start` dan `stop`, aplikasi hampir tidak melakukan apa pun
secara mandiri. Kernel menunggu sambil mendengarkan:

- Pemanggilan `stop()`.
- Sinyal OS yang terikat (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Uncaught exception atau unhandled rejection (dapat dikonfigurasi).

Ketika salah satu dari ini terjadi, kernel bertransisi ke `Stopping` dan
menjalankan koordinator shutdown (lihat [Shutdown](./shutdown.md)).

## Varian yang berguna {#useful-variants}

### `createAndStartApp` — saat Anda menginginkan kedua pemanggilan sekaligus {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [new AppModule()], // IModule instances; for @Module classes/dynamic modules use Application.create({ modules: [AppModule] })
});
```

Signature (dari kode sumber aslinya):

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

Fungsi ini memanggil `createApp(...)`, mendaftarkan setiap instans `IModule`
dalam daftar melalui `app.use()`, lalu menunggu `app.start()`. Teruskan objek
`IModule` yang sudah diinstansiasi di sini (bukan konstruktor kelas); untuk kelas
berdekorasi `@Module` atau modul dinamis (`forRoot()`), gunakan
`Application.create({ modules: [AppModule] })` yang diikuti dengan
`await app.start()`. Gunakan `createAndStartApp` saat Anda memiliki instans
`IModule` dan tidak memerlukan status perantara `Created`.

### `titan()` — titik masuk paling sederhana {#titan--the-simplest-entry-point}

Simple API di `@omnitron-dev/titan/application` (ekspor bawaan dari
`@omnitron-dev/titan/application`; root paket `@omnitron-dev/titan` tidak
memiliki ekspor bawaan) membungkus semuanya:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or shortcut options (normalizes port/redis/db and starts with modules: [] and autoDiscovery: true):
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Nilai bawaan yang cerdas: logging rapi di dev, JSON di prod, graceful
shutdown diaktifkan, scan path diatur. Gunakan untuk prototipe dan aplikasi
kecil; untuk stack produksi, gunakan `Application.create` secara eksplisit
agar konfigurasinya terlihat jelas.

## Diagnostik bootstrap {#bootstrap-diagnostics}

Atur `debug: true` atau `logging: { level: 'debug' }` untuk melihat setiap fase
di dalam log terstruktur. Periksa field `phase` dan `provider` untuk
melacak urutan siklus hidup.

## Anti-pattern {#anti-patterns}

- **Memanggil `start` dua kali.** Setelah `app.state === 'started'`,
  pemanggilan `app.start()` kedua melempar `Conflict` (`409` —
  `'Application is already started or starting'`); hanya pemanggilan bersamaan
  saat aplikasi masih berada di `Starting` yang akan digabungkan pada promise
  start yang sedang berjalan.
- **Melakukan logging dari konstruktor.** Konstruktor berjalan selama resolusi
  kontainer, sebelum `LoggerModule` sepenuhnya dimulai. Gunakan `onInit`
  atau `onStart` sebagai gantinya.
- **Membuka koneksi di dalam konstruktor.** Konstruktor seharusnya ringan.
  Buka resource yang mahal di `onStart`.
- **Menangkap error `start` lalu melanjutkan.** `start` yang gagal
  meninggalkan aplikasi dalam status `Failed`. Lempar ulang error tersebut
  dan biarkan supervisor me-restart proses.
