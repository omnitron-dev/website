---
sidebar_position: 2
id: "id/titan/concepts/architecture"
slug: "/id/docs/titan/concepts/architecture"
title: "Arsitektur"
description: "Subsistem, batasan, dan kepemilikan masing-masing komponen saat runtime."
locale: "id"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "69e1df91671c893a"
---

# Arsitektur {#architecture}

Titan adalah orkestrator atas sembilan subsistem yang terfokus. Setiap subsistem
memiliki satu tanggung jawab, satu titik masuk, dan kontrak bertipe dengan
subsistem lainnya. Memahami batasan-batasan ini membuat framework ini
jauh lebih mudah dipahami.

## Sembilan subsistem {#the-nine-subsystems}

```mermaid
flowchart TB
  Client[Client / CLI / Console]

  subgraph App["Application Kernel"]
    direction TB
    Bootstrap["Bootstrap<br/>(create + start)"]
    Lifecycle["Lifecycle State Machine"]
    EventBus["Event Bus"]
    ModuleRegistry["Module Registry"]
    ConfigStore["Config Store"]
    HealthAggregator["Health Aggregator"]
    ShutdownCoord["Shutdown Coordinator"]
    ProcessHost["Process Host<br/>(signals, exit)"]
    ServiceExposer["Service Exposer<br/>(Netron binding)"]
  end

  subgraph DI["Nexus DI Container"]
    Providers[Providers]
    Scopes[Scopes]
    Middleware[DI Middleware]
  end

  subgraph Netron["Netron RPC"]
    Services["@Service classes"]
    Transports[Transports]
    NetMiddleware[RPC Middleware]
  end

  Client --> Transports
  Bootstrap --> ModuleRegistry --> DI
  Lifecycle --> ModuleRegistry
  ServiceExposer --> Netron
  DI --> Services
  Transports --> NetMiddleware --> Services
```

Setiap blok pada diagram adalah tipe nyata dengan antarmuka publik yang
terdokumentasi. Tidak ada satu pun dari mereka yang saling mengenal kecuali
melalui kontrak yang dideklarasikan di `src/types/`.

## Tanggung jawab subsistem {#subsystem-responsibilities}

### Bootstrap (`Application.create`, `.start`, `.stop`) {#bootstrap-applicationcreate-start-stop}

Lapisan bootstrap adalah satu-satunya titik masuk. Lapisan ini hanya
melakukan tiga hal dan tidak yang lain:

1. Membangun **Container** (lihat DI di bawah).
2. Me-resolve dan menginstansiasi **Module Registry** (lihat Modul di bawah).
3. Menyerahkan kendali ke mesin status **Lifecycle**.

Setelah bootstrap selesai, objek `Application` berperan sebagai fasad —
objek ini menyimpan referensi ke subsistem lainnya dan mengekspos
kapabilitasnya melalui permukaan publik yang ringkas (`use`, `resolve`,
`on`, `emit`, `config`).

→ Referensi: [Bootstrap Aplikasi](../application/bootstrap.md)

### Mesin status Lifecycle {#lifecycle-state-machine}

Mendorong transisi antar-status (`created → starting → started →
stopping → stopped`) dan memicu hook sesuai **urutan dependensi** pada
setiap transisi. Mengelola timeout, aturan paralelisme, dan jaminan
hard-exit.

Status. Properti publik `app.state` melaporkan enum **`ApplicationState`** —
enam nilai yang merupakan sumbu kasar tempat kernel bertransisi:

| `ApplicationState` | Arti                                                        |
| ------------------ | ----------------------------------------------------------- |
| `created`          | Container selesai dibangun, belum ada hook yang dipicu      |
| `starting`         | Urutan start berjalan (hook `onStart` + start modul)        |
| `started`          | Start selesai; permukaan layanan sudah aktif                |
| `stopping`         | Urutan stop berjalan (urutan dependensi terbalik)           |
| `stopped`          | Stop selesai                                                |
| `failed`           | Sebuah fase melempar error; aplikasi dalam status rusak     |

Enum **`LifecycleState`** yang terpisah dan lebih terperinci (`created`,
`initializing`, `initialized`, `starting`, `running`, `stopping`,
`stopped`, `shuttingDown`, `error`) diekspos melalui
`getProcessMetrics().state` untuk diagnostik. Jangan tertukar di antara
keduanya: `app.state` adalah `ApplicationState`.

→ Referensi: [Lifecycle](../application/lifecycle.md), [Shutdown](../application/shutdown.md)

### Event Bus {#event-bus}

Menyiarkan event framework (`module:registered`, `config:changed`,
`lifecycle:phase`, `shutdown:complete`, dll.) ke subscriber yang terdaftar
melalui `app.on(event, handler)`. Nama event berasal dari enum
`ApplicationEvent`; lihat [Event Aplikasi](../application/events.md) untuk
daftar lengkap beserta payload yang dibawa masing-masing event.

→ Referensi: [Event Aplikasi](../application/events.md)

### Module Registry {#module-registry}

Mengetahui setiap modul yang dimuat ke dalam aplikasi. Menghitung graf
dependensi antar-modul. Mendeteksi impor melingkar (circular import).
Menggerakkan inisialisasi secara terurut.

Sebuah modul adalah deskriptor statis atau dinamis:

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ Referensi: [Modul](../modules-system/defining-modules.md), [Modul Dinamis](../modules-system/dynamic-modules.md)

### Config Store {#config-store}

Sumber konfigurasi bertipe, berlapis, dan mendukung hot-reload. Beberapa
sumber digabungkan dengan semantik deep-merge; sumber terakhir menang untuk
setiap key. Validator diterapkan per sumber atau secara global.

→ Referensi: [Konfigurasi](../configuration/overview.md)

### Health Aggregator {#health-aggregator}

Mengumpulkan probe kesehatan dari indikator yang terdaftar (database, redis,
ruang disk, kustom). Mengekspos satu `IHealthStatus` (`healthy | degraded |
unhealthy`) beserta detail per indikator. Digunakan oleh `/healthz`, load
balancer, dan orkestrator Omnitron.

→ Referensi: [Kesehatan](../application/health.md)

### Shutdown Coordinator {#shutdown-coordinator}

Graceful shutdown bertahap. Tugas mendeklarasikan prioritas, timeout, dan
flag critical; prioritas dikelompokkan ke dalam salah satu dari tiga fase
(`pre-stop → stop-runtime → dispose`). Jika batas waktu fase atau tugas mana
pun habis, `LifecycleController` langsung membatalkan shutdown dengan
`LifecycleTimeoutError` alih-alih melanjutkan ke fase berikutnya, sementara
watchdog global menegakkan hard exit.

→ Referensi: [Shutdown](../application/shutdown.md)

### Process Host {#process-host}

Mengikat sinyal OS (`SIGTERM`, `SIGINT`, `SIGHUP`), menyiapkan handler
uncaught exception / unhandled rejection, dan mengekspos metrik runtime
(`uptime`, `memoryUsage`, `cpuUsage`, `pid`). Nonaktifkan pengikatan sinyal
OS dan error fatal dengan `processHandlers: false` jika Anda menyematkan
Titan di dalam proses yang lebih besar atau test harness
(`disableGracefulShutdown: true` bersifat terpisah dan hanya melewati
pengisian tugas shutdown bawaan).

### Service Exposer {#service-exposer}

Jembatan antara kontainer DI dan Netron. Ketika provider yang ditandai
`@Service` di-resolve, Service Exposer mendaftarkannya ke `LocalPeer`
Netron yang sedang berjalan sehingga metode `@Public`-nya dapat dipanggil
melalui jaringan.

→ Referensi: [Layanan Netron](../netron/services.md)

## Dua lapisan RPC {#the-two-rpc-layers}

Netron memiliki dua lapisan middleware yang mudah tertukar:

- **Middleware DI** — membungkus **resolusi kontainer**. Berjalan pada waktu
  konstruksi. Digunakan untuk kebutuhan lintas-bagian graf objek (logging
  instansiasi, percobaan ulang saat konstruksi gagal, caching instance yang
  telah di-resolve).
- **Middleware RPC** — membungkus **pemanggilan Netron**. Berjalan per
  panggilan. Digunakan untuk kebutuhan lintas-bagian jaringan (autentikasi,
  rate limiting, tracing, penyesuaian serialisasi).

Keduanya bersifat independen. Aplikasi pada umumnya tidak menggunakan
keduanya, menggunakan salah satunya, atau menggunakan keduanya bergantung
pada kebutuhannya.

→ Referensi: [Middleware DI](../di/middleware.md), [Middleware RPC](../netron/middleware.md)

## Letak setiap komponen {#what-lives-where}

| Kebutuhan                           | Subpath                                   |
| ----------------------------------- | ----------------------------------------- |
| Aplikasi + hook siklus hidup (`OnInit`, `OnStart`, `OnStop`, `OnDestroy`) | `@omnitron-dev/titan/application` |
| Shutdown bertahap & gating pekerjaan siap (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `PreparedWork`) | `@omnitron-dev/titan/lifecycle` |
| Antarmuka inti bersama (`ILifecycle`, `IApplication`, `IApplicationOptions`) | `@omnitron-dev/titan/types` |
| Kontainer DI (Nexus)                | `@omnitron-dev/titan/nexus`               |
| Dekorator                           | `@omnitron-dev/titan/decorators`          |
| Validasi                            | `@omnitron-dev/titan/validation`          |
| Error                               | `@omnitron-dev/titan/errors`              |
| RPC Netron                          | `@omnitron-dev/titan/netron`              |
| Transport (subpath di bawah netron) | `…/netron/transport/{http,websocket,tcp,unix}` |
| Autentikasi (subpath di bawah netron) | `…/netron/auth`                         |
| Multi-backend                       | `…/netron/multi-backend`                  |
| Modul config                        | `@omnitron-dev/titan/module/config`       |
| Modul logger                        | `@omnitron-dev/titan/module/logger`       |
| Modul RLS & guard                   | `@omnitron-dev/titan/module/rls`          |
| Diagnostik                          | `@omnitron-dev/titan/diagnostics`         |
| Tracing                             | `@omnitron-dev/titan/tracing`             |
| Utilitas resiliensi & runtime       | `@omnitron-dev/titan/utils`               |

Subpath ini bersifat stabil. Root (tanpa subpath) sengaja hanya mengekspor
ulang permukaan yang kecil — dekorator DI, `Application`,
`startApp`/`createApp`, serta token — dan **bukan** sisanya. `@Public`,
`@Validate`, `@Timeout`, `@RateLimit`, dan `@Cache` termasuk di antara
delapan belas dekorator yang hanya tersedia dari
`@omnitron-dev/titan/decorators`; `OnStart`/`OnStop` berasal dari
`@omnitron-dev/titan/application`. Gunakan subpath terlebih dahulu: di sanalah
simbol tersebut sebenarnya berada, dan itu menjaga ukuran bundle tetap
ramping.

## Batasan antar subsistem {#boundaries-between-subsystems}

Batasan-batasan ini bukan sekadar diagram arsitektur — melainkan aturan
konkret yang ditegakkan oleh framework:

- **Kernel Application tidak pernah memiliki state bisnis.** Kernel hanya
  memiliki metadata tentang modul, provider, dan siklus hidup. State bisnis
  berada di dalam layanan Anda, dimiliki oleh kontainer.
- **Kontainer tidak pernah mengetahui tentang Netron.** Layanan yang
  kebetulan ditandai `@Service` juga didaftarkan ke Netron, tetapi kontainer
  memperlakukannya sebagai provider biasa.
- **Netron tidak pernah mengetahui tentang logika bisnis Anda.** Netron
  mendispatch ke metode. Metode-metode tersebut ditulis dalam TypeScript
  biasa; metode tersebut tidak menyadari bahwa dirinya dipanggil melalui
  jaringan.
- **Modul tidak pernah saling memanggil secara langsung.** Modul mengimpor
  dan mengekspor *provider*. Provider-lah yang diinjeksikan. Sebuah instance
  modul adalah deskriptor pasif, bukan objek yang dapat dialamatkan.

Batasan-batasan inilah alasan mengapa Titan mudah diuji: Anda dapat
mengganti subsistem mana pun secara terisolasi. Anda dapat me-mock
kontainer. Anda dapat melakukan boot tanpa Netron. Anda dapat mengikat
transport tiruan untuk pengujian end-to-end tanpa soket.
