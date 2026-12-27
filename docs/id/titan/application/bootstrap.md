---
sidebar_position: 1
id: "id/titan/application/bootstrap"
slug: "/id/docs/titan/application/bootstrap"
title: "Proses Bootstrap"
description: "Bagaimana Application.create + start sebenarnya berjalan."
locale: "id"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "0fa8ebb009e6c831"
---

# Proses Bootstrap {#bootstrap}

Bootstrap adalah jembatan antara "Saya punya sebuah class" dan "Saya punya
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

> **`createApp` bukanlah `Application.create`.** Fungsi `createApp` yang diekspor
> dari root paket adalah pembungkus sinkron tipis di atas konstruktor
> (`new Application(options)`). Fungsi ini **tidak** mendaftarkan modul utama,
> modul inti, atau menjalankan auto-discovery — semua itu terjadi di dalam factory
> asinkron `Application.create` (atau secara lazy selama `start()`). Gunakan
> `Application.create({ modules: [...] })` ketika Anda menginginkan pengkabelan lengkap
> sejak awal. (Ada `createApp` terpisah di dalam
> Simple API `@omnitron-dev/titan/application` yang *memang* terikat ke
> `Application.create` — namun ekspor dari root-barrel adalah versi sinkronnya.)

Apa yang terjadi di dalam `create`:

1. **Instans aplikasi** — `new Application(options)` membangun
   instans beserta container, mesin status lifecycle, registri
   modul, dan koordinator shutdown-nya.
2. **Pendaftaran modul utama** — jika Anda meneruskan class modul sebagai
   argumen pertama, modul tersebut didaftarkan.
3. **Modul inti** — kecuali `disableCoreModules: true`,
   `ConfigModule` dan `LoggerModule` akan didaftarkan.
4. **Auto-discovery** — jika `autoDiscovery: true` atau `scanPaths`
   diatur, modul akan ditemukan dari sistem berkas (nonaktif secara default).
5. **Modul tambahan** — apa pun di dalam `options.modules` akan
   didaftarkan berikutnya; apa pun di dalam `options.imports` diimpor berdasarkan
   token.
6. **Provider tingkat root** — jika `options.providers` diatur, sebuah
   modul root sintetis membungkusnya dan mendaftarkan masing-masing ke dalam
   container.
7. **Inisialisasi singleton eager** — `container.eagerlyInitialize()` berjalan
   sehingga dependensi lintas modul dapat di-resolve saat hook lifecycle
   dijalankan.

Setelah `create` selesai, container sudah terhubung sepenuhnya tetapi **belum
ada hook lifecycle yang dijalankan**. Statusnya adalah `Created`.

## Langkah 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Apa yang terjadi, secara berurutan:

1. **Transisi status** — `Created → Starting`. Mesin status lifecycle
   mengambil alih.
2. **Fase `onInit`** — setiap provider yang mengimplementasikan `OnInit` (atau
   memiliki metode `@PostConstruct`) berjalan dalam **urutan dependensi**.
3. **Fase `onStart`** — setiap provider yang mengimplementasikan `OnStart`
   berjalan dalam urutan dependensi. Di sinilah sebagian besar modul membuka
   koneksi eksternal.
4. **Transisi status** — `Starting → Started`.

Setelah `start` selesai, setiap provider telah dipanggil `onInit` dan
`onStart`-nya. Aplikasi sekarang **aktif**.

> **Catatan implementasi.** Fase-fase di atas adalah *kontrak* yang
> dijamin oleh framework, bukan urutan pemanggilan 1:1 secara harfiah di dalam
> `_doStart`. Dalam praktiknya, container Nexus memicu sebagian besar hook
> `onInit` / `@PostConstruct` milik provider selama inisialisasi singleton
> eager yang berjalan di dalam `Application.create` (serta penyapuan akhir
> `container.initialize()` di penghujung `start`), sementara hook `onStart`
> modul berjalan selama `start`. Yang dapat Anda andalkan: `onInit` milik sebuah
> provider selesai sebelum `onStart`-nya sendiri, dan keduanya mematuhi
> urutan dependensi. Jangan bergantung pada penyisipan waktu nyata (wall-clock) absolut
> antar fase dari provider yang tidak saling berkaitan.

Kegagalan pada fase mana pun akan membatalkan proses start, melakukan rollback terhadap modul yang
telah mencapai `onStart` (dalam urutan terbalik) melalui `onStop`-nya, membuang (dispose)
container, bertransisi ke `Failed`, dan menolak (reject) dengan error
aslinya.

## Langkah 3 — berjalan {#step-3--running}

Di antara `start` dan `stop`, aplikasi hampir tidak melakukan apa pun
sendiri. Kernel menunggu sambil mendengarkan:

- Pemanggilan `stop()`.
- Sinyal OS yang terikat (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Uncaught exception atau unhandled rejection (dapat dikonfigurasi).

Ketika salah satu dari ini terpicu, kernel bertransisi ke `Stopping` dan
menjalankan koordinator shutdown (lihat [Proses Shutdown](./shutdown.md)).

## Varian yang berguna {#useful-variants}

### `createAndStartApp` — ketika Anda menginginkan kedua pemanggilan sekaligus {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [AppModule],
});
```

Signature (dari kode sumber sebenarnya):

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

Fungsi ini memanggil `createApp(...)`, mendaftarkan modul apa pun dalam
daftar melalui `app.use()`, lalu menunggu `await app.start()`. Gunakan saat Anda tidak
memerlukan status perantara `Created`.

### `titan()` — titik masuk paling sederhana {#titan--the-simplest-entry-point}

Simple API di `@omnitron-dev/titan/application` (diekspor ulang sebagai
ekspor default dari paket tersebut) membungkus semuanya:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Nilai default yang cerdas: logging yang rapi di mode dev, JSON di mode prod, graceful
shutdown diaktifkan, dan scan path telah diatur. Gunakan untuk prototipe dan aplikasi kecil;
untuk stack produksi, gunakan `Application.create` secara eksplisit agar
konfigurasinya terlihat jelas.

## Diagnostik bootstrap {#bootstrap-diagnostics}

Atur `debug: true` atau `logging: { level: 'debug' }` untuk melihat setiap fase
di dalam log terstruktur. Perhatikan field `phase` dan `provider` untuk
melacak urutan lifecycle.

## Anti-pola {#anti-patterns}

- **Memanggil `start` dua kali.** Ini adalah no-op setelah start pertama
  yang berhasil, tetapi mengandalkan idempotensi dapat menyembunyikan bug.
- **Melakukan logging dari konstruktor.** Konstruktor berjalan selama resolusi
  container, sebelum `LoggerModule` sepenuhnya dimulai. Gunakan `onInit`
  atau `onStart` sebagai gantinya.
- **Membuka koneksi di dalam konstruktor.** Konstruktor seharusnya
  ringan. Buka resource yang mahal di dalam `onStart`.
- **Menangkap error `start` lalu melanjutkan.** Proses `start` yang gagal
  meninggalkan aplikasi dalam status `Failed`. Lempar ulang (re-throw) dan biarkan supervisor
  memulai ulang prosesnya.
