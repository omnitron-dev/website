---
sidebar_position: 1
id: "id/titan/application/bootstrap"
slug: "/id/docs/titan/application/bootstrap"
title: "Proses Bootstrap"
description: "Bagaimana Application.create + start benar-benar berjalan."
locale: "id"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "889eca110e40f07d"
---

# Proses Bootstrap {#bootstrap}

Bootstrap adalah jembatan antara "Saya punya sebuah kelas" dan "Saya punya
layanan yang berjalan". Ada tiga langkah, sesuai urutan berikut.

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
> yang sama atas konstruktor (`new Application(options)`). Fungsi ini **tidak**
> mendaftarkan modul utama, modul inti, atau menjalankan auto-discovery — hal-hal tersebut terjadi
> di dalam factory asinkron `Application.create` (atau secara lazy selama `start()`).
> Gunakan `Application.create({ modules: [...] })` saat Anda menginginkan seluruh wiring
> sejak awal.

Apa yang terjadi di dalam `create`:

1. **Instans aplikasi** — `new Application(options)` membangun
   instans beserta container, state machine siklus hidup, registri
   modul, dan koordinator shutdown-nya.
2. **Pendaftaran modul utama** — jika Anda meneruskan kelas modul sebagai
   argumen pertama, modul tersebut akan didaftarkan.
3. **Modul inti** — kecuali `disableCoreModules: true`,
   `ConfigModule` dan `LoggerModule` akan didaftarkan.
4. **Auto-discovery** — jika `autoDiscovery: true` atau `scanPaths`
   diatur, modul akan ditemukan dari sistem berkas (nonaktif secara default).
5. **Modul tambahan** — apa pun yang ada di `options.modules` akan
   didaftarkan berikutnya; apa pun yang ada di `options.imports` akan diimpor berdasarkan
   token.
6. **Provider tingkat root** — jika `options.providers` diatur, sebuah
   modul root sintetis membungkusnya dan mendaftarkan masing-masing ke dalam
   container.
7. **Inisialisasi singleton eager** — `container.eagerlyInitialize()` dijalankan
   sehingga dependensi lintas modul dapat di-resolve saat hook siklus hidup
   dijalankan.

Setelah `create` selesai, container telah terhubung sepenuhnya tetapi **belum ada
hook siklus hidup yang dijalankan**. Statusnya adalah `Created`.

## Langkah 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Apa yang terjadi, secara berurutan:

1. **Transisi status** — `Created → Starting`. State machine siklus hidup
   mengambil alih.
2. **Fase `onInit` (provider)** — setiap provider yang mengimplementasikan `OnInit`
   (atau memiliki metode `@PostConstruct`) berjalan sesuai **urutan dependensi**.
3. **Fase `onStart` (modul & hook aplikasi)** — setiap kelas `@Module` yang terdaftar
   dan mengimplementasikan `onStart(app)` berjalan sesuai urutan dependensi modul, diikuti
   oleh callback `app.onStart()`. (Nexus DI **tidak** memanggil `onStart()` pada
   provider `@Injectable()` / `@Service()` individual — lihat
   [Siklus Hidup](./lifecycle.md).)
4. **Transisi status** — `Starting → Started`.

Setelah `start` selesai, provider telah menjalankan `onInit` dan modul telah menjalankan
`onStart`. Aplikasi kini **aktif**.

> **Catatan implementasi.** Fase-fase di atas adalah *kontrak* yang
> dijamin oleh framework, bukan urutan pemanggilan 1:1 secara harfiah di dalam
> `_doStart`. Dalam praktiknya, container Nexus menjalankan sebagian besar hook
> `onInit` / `@PostConstruct` provider selama inisialisasi singleton eager
> yang berjalan di dalam `Application.create` (serta sapuan akhir
> `container.initialize()` di penghujung `start`), sementara hook `onStart`
> modul berjalan selama `start`. Yang dapat Anda andalkan: `onInit` sebuah provider
> selesai sebelum `onStart`-nya sendiri, dan keduanya mematuhi
> urutan dependensi. Jangan bergantung pada interleaving waktu aktual (wall-clock) yang absolut
> antar fase dari provider yang tidak saling terkait.

Kegagalan di fase mana pun akan membatalkan proses start, melakukan rollback pada modul yang sudah
mencapai `onStart` (dalam urutan terbalik) melalui `onStop` masing-masing, membuang (dispose)
container, bertransisi ke `Failed`, dan melakukan reject dengan error
aslinya.

## Langkah 3 — berjalan {#step-3--running}

Di antara `start` dan `stop`, aplikasi hampir tidak melakukan apa pun
sendiri. Kernel menunggu sambil mendengarkan:

- Pemanggilan `stop()`.
- Sinyal OS yang terikat (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Uncaught exception atau unhandled rejection (dapat dikonfigurasi).

Saat salah satu dari kondisi ini terjadi, kernel bertransisi ke `Stopping` dan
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
daftar melalui `app.use()`, lalu melakukan await pada `app.start()`. Gunakan saat Anda tidak
memerlukan status perantara `Created`.

### `titan()` — titik masuk paling sederhana {#titan--the-simplest-entry-point}

Simple API di `@omnitron-dev/titan/application` (ekspor default dari
`@omnitron-dev/titan/application`; root paket `@omnitron-dev/titan` tidak
memiliki ekspor default) membungkus semuanya:

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Nilai default yang cerdas: logging yang rapi di mode dev, JSON di prod, graceful
shutdown aktif, dan scan paths sudah diatur. Gunakan untuk prototipe dan aplikasi kecil;
untuk stack produksi, gunakan `Application.create` secara eksplisit agar
konfigurasinya terlihat jelas.

## Diagnostik bootstrap {#bootstrap-diagnostics}

Atur `debug: true` atau `logging: { level: 'debug' }` untuk melihat setiap fase
dalam log terstruktur. Cari field `phase` dan `provider` untuk
melacak urutan siklus hidup.

## Anti-pattern {#anti-patterns}

- **Memanggil `start` dua kali.** Ini adalah no-op setelah pemanggilan start pertama
  yang berhasil, tetapi mengandalkan idempotensi dapat menyembunyikan bug.
- **Melakukan logging dari konstruktor.** Konstruktor berjalan selama resolusi
  container, sebelum `LoggerModule` dimulai sepenuhnya. Gunakan `onInit`
  atau `onStart` sebagai gantinya.
- **Membuka koneksi di dalam konstruktor.** Konstruktor seharusnya
  ringan. Buka resource yang mahal di dalam `onStart`.
- **Menangkap error `start` dan melanjutkan eksekusi.** Kegagalan `start`
  membiarkan aplikasi dalam status `Failed`. Lemparkan ulang error dan biarkan supervisor
  memulai ulang prosesnya.
