---
sidebar_position: 1
id: "id/titan/application/bootstrap"
slug: "/id/docs/titan/application/bootstrap"
title: "Proses Bootstrap"
description: "Cara kerja sebenarnya dari Application.create + start."
locale: "id"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "03a8dc7481c1acf4"
---

# Proses Bootstrap {#bootstrap}

Bootstrap adalah jembatan antara "Saya punya sebuah kelas" dan "Saya punya layanan yang berjalan". Ada tiga langkah, sesuai urutan berikut.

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
> `@omnitron-dev/titan/application` mengekspor pembungkus sinkron tipis `createApp`
> yang sama di atas konstruktor (`new Application(options)`). Fungsi tersebut **tidak**
> mendaftarkan modul utama, modul inti, atau menjalankan auto-discovery — hal-hal tersebut terjadi
> di dalam factory asinkron `Application.create` (atau secara lazy selama `start()`).
> Gunakan `Application.create({ modules: [...] })` saat Anda menginginkan pengkabelan penuh
> sejak awal.

Hal yang terjadi di dalam `create`:

1. **Instans aplikasi** — `new Application(options)` membangun
   instans beserta container, state machine siklus hidup, registri
   modul, dan koordinator shutdown-nya.
2. **Pendaftaran modul utama** — jika Anda meneruskan sebuah kelas modul sebagai
   argumen pertama, modul tersebut akan didaftarkan.
3. **Layanan inti** — kecuali jika `disableCoreModules: true`,
   `ConfigModule`, `LoggerModule`, **dan** instans singleton `Netron`
   (`NETRON_TOKEN`, dikonfigurasi dari `config.netron`) akan didaftarkan.
4. **Auto-discovery** — jika `autoDiscovery: true` atau `scanPaths`
   diatur, modul akan ditemukan dari sistem berkas (nonaktif secara default).
5. **Modul tambahan** — apa pun di dalam `options.modules` akan
   didaftarkan berikutnya; apa pun di dalam `options.imports` akan diimpor berdasarkan
   token.
6. **Provider tingkat root** — jika `options.providers` diatur, setiap
   tuple `[token, providerDef]` didaftarkan langsung di dalam container
   (tanpa `{ override: true }`, sehingga bentrok dengan token modul yang sudah ada
   akan melempar `DuplicateRegistrationError`).
7. **Inisialisasi singleton eager** — `container.eagerlyInitialize()` berjalan
   dan me-resolve singleton eager (menjalankan hook `@PostConstruct` / `onInit()`
   mereka tepat di sini — jika `onInit()` milik provider eager melempar error,
   `Application.create()` sendiri akan reject sebelum `app.start()` tercapai).

Setelah `create` selesai, container telah terhubung dan provider eager telah
diinisialisasi, sementara hook `onStart` modul belum dijalankan. Statusnya adalah
`Created`.

## Langkah 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Hal yang terjadi, secara berurutan:

1. **Transisi status** — `Created → Starting`. State machine siklus hidup
   mengambil alih.
2. **Fase `onInit` (provider)** — setiap provider yang mengimplementasikan `OnInit`
   (atau memiliki metode `@PostConstruct`) berjalan sesuai **urutan dependensi**.
3. **Fase `onStart` (modul & hook aplikasi)** — setiap kelas `@Module` terdaftar
   yang mengimplementasikan `onStart(app)` berjalan sesuai urutan dependensi modul, diikuti
   oleh callback `app.onStart()`. (Nexus DI **tidak** memanggil `onStart()` pada
   provider `@Injectable()` / `@Service()` individual — lihat
   [Siklus Hidup](./lifecycle.md).)
4. **Transisi status** — `Starting → Started`.

Setelah `start` selesai (resolve), provider telah menjalankan `onInit` dan modul telah menjalankan
`onStart`. Aplikasi kini **aktif (live)**.

> **Catatan implementasi.** Fase-fase di atas adalah *kontrak* yang dijamin
> oleh framework, bukan urutan pemanggilan 1:1 secara harfiah di dalam
> `_doStart`. Dalam praktiknya container Nexus menjalankan sebagian besar hook
> `onInit` / `@PostConstruct` provider selama inisialisasi singleton eager
> yang berjalan di dalam `Application.create` (serta penyapuan akhir
> `container.initialize()` di penghujung `start`), sementara hook
> `onStart` modul berjalan selama `start`. Yang dapat Anda andalkan:
> `onInit` milik sebuah provider selesai sebelum `onStart`-nya sendiri, dan keduanya mematuhi
> urutan dependensi. Jangan bergantung pada urutan waktu absolut (wall-clock interleaving)
> dari fase provider yang tidak saling berkaitan.

Kegagalan pada fase mana pun membatalkan proses start, melakukan rollback modul yang sudah
mencapai `onStart` (dalam urutan terbalik) melalui `onStop` masing-masing, membuang (dispose)
container, bertransisi ke `Failed`, dan melakukan reject dengan error
aslinya.

## Langkah 3 — berjalan {#step-3--running}

Di antara `start` dan `stop`, aplikasi hampir tidak melakukan apa-apa
sendiri. Kernel menunggu sambil mendengarkan:

- Pemanggilan `stop()`.
- Sinyal OS yang terikat (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Uncaught exception atau unhandled rejection (dapat dikonfigurasi).

Saat salah satu dari hal tersebut terpicu, kernel bertransisi ke `Stopping` dan
menjalankan koordinator shutdown (lihat [Shutdown](./shutdown.md)).

## Varian yang berguna {#useful-variants}

### `createAndStartApp` — saat Anda menginginkan kedua pemanggilan sekaligus {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [AppModule],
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

Fungsi ini memanggil `createApp(...)`, mendaftarkan modul apa pun dalam
daftar melalui `app.use()`, lalu melakukan await terhadap `app.start()`. Gunakan saat Anda tidak
memerlukan status perantara `Created`.

### `titan()` — titik masuk paling sederhana {#titan--the-simplest-entry-point}

Simple API di dalam `@omnitron-dev/titan/application` (ekspor default dari
`@omnitron-dev/titan/application`; root paket `@omnitron-dev/titan` tidak memiliki
ekspor default) membungkus semuanya:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Default cerdas: logging yang rapi di dev, JSON di prod, graceful
shutdown diaktifkan, scan path diatur. Gunakan untuk prototipe dan aplikasi kecil;
untuk stack produksi, gunakan `Application.create` secara eksplisit agar
konfigurasinya terlihat jelas.

## Diagnostik bootstrap {#bootstrap-diagnostics}

Atur `debug: true` atau `logging: { level: 'debug' }` untuk melihat setiap fase
di dalam log terstruktur. Cari field `phase` dan `provider` untuk
melacak urutan siklus hidup.

## Anti-pola {#anti-patterns}

- **Memanggil `start` dua kali.** Setelah `app.state === 'started'`, pemanggilan
  `app.start()` kedua akan melempar `Conflict` (`409` —
  `'Application is already started or starting'`); hanya pemanggilan bersamaan saat
  aplikasi masih berada di `Starting` yang akan menyatu pada promise start yang sedang berjalan.
- **Melakukan logging dari konstruktor.** Konstruktor berjalan selama resolusi
  container, sebelum `LoggerModule` selesai dimulai. Gunakan `onInit`
  atau `onStart` sebagai gantinya.
- **Membuka koneksi di dalam konstruktor.** Konstruktor haruslah
  ringan. Buka sumber daya yang mahal di dalam `onStart`.
- **Menangkap error `start` lalu melanjutkan eksekusi.** Proses `start` yang gagal
  meninggalkan aplikasi dalam status `Failed`. Lempar ulang error tersebut dan biarkan supervisor
  memulai ulang proses.
