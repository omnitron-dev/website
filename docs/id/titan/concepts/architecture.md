---
sidebar_position: 2
id: "id/titan/concepts/architecture"
slug: "/id/docs/titan/concepts/architecture"
title: "Arsitektur"
description: "Subsistem, batasan, dan apa yang memiliki apa saat runtime."
locale: "id"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "bace854d1d59d58c"
---

# Arsitektur {#architecture}

Titan adalah orkestrator yang mengelola sembilan subsistem yang terfokus. Setiap subsistem
memiliki satu tanggung jawab, satu titik masuk, dan kontrak bertipe dengan subsistem
lainnya. Memahami batasan-batasan ini membuat framework jauh lebih mudah
untuk dipahami.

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

Setiap blok dalam diagram adalah tipe nyata dengan antarmuka publik yang
terdokumentasi. Tidak satu pun dari mereka mengetahui tentang satu sama lain kecuali melalui
kontrak yang dideklarasikan di `src/types/`.

## Tanggung jawab subsistem {#subsystem-responsibilities}

### Bootstrap (`Application.create`, `.start`, `.stop`) {#bootstrap-applicationcreate-start-stop}

Lapisan bootstrap adalah satu-satunya titik masuk. Lapisan ini hanya melakukan tiga hal dan
tidak lebih:

1. Membangun **Container** (lihat DI di bawah).
2. Me-resolve dan menginstansiasi **Module Registry** (lihat Modul di bawah).
3. Menyerahkan kendali ke state machine **Lifecycle**.

Setelah bootstrap selesai, objek `Application` berperan sebagai fasad — ia
menyimpan referensi ke subsistem lainnya dan mengekspos kemampuannya
melalui permukaan publik yang kecil (`use`, `resolve`, `on`, `emit`,
`config`).

→ Referensi: [Bootstrap Aplikasi](../application/bootstrap.md)

### State machine lifecycle {#lifecycle-state-machine}

Menggerakkan transisi antar state (`created → starting → started →
stopping → stopped`) dan memicu hook dalam **urutan dependensi** pada setiap
transisi. Mengelola timeout, aturan paralelisme, dan jaminan
hard-exit.

State. Properti publik `app.state` melaporkan enum **`ApplicationState`** —
enam nilai, sumbu kasar yang dilalui oleh kernel:

| `ApplicationState` | Arti                                                     |
| ------------------ | -------------------------------------------------------- |
| `created`          | Container dibangun, belum ada hook yang dipicu           |
| `starting`         | Urutan start berjalan (hook `onStart` + start modul)     |
| `started`          | Start selesai; permukaan layanan aktif                   |
| `stopping`         | Urutan stop berjalan (urutan dependensi terbalik)        |
| `stopped`          | Stop selesai                                             |
| `failed`           | Sebuah fase melempar error; aplikasi dalam kondisi rusak |

Enum **`LifecycleState`** yang terpisah dan lebih terperinci (`created`,
`initializing`, `initialized`, `starting`, `running`, `stopping`,
`stopped`, `shuttingDown`, `error`) diekspos melalui
`getProcessMetrics().state` untuk diagnostik. Jangan tertukar antara keduanya:
`app.state` adalah `ApplicationState`.

→ Referensi: [Lifecycle](../application/lifecycle.md), [Shutdown](../application/shutdown.md)

### Event Bus {#event-bus}

Menyiarkan event framework (`module:registered`, `config:changed`,
`lifecycle:phase`, `shutdown:complete`, dll.) ke subscriber yang terdaftar
melalui `app.on(event, handler)`. Nama event berasal dari enum
`ApplicationEvent`; lihat [Event Aplikasi](../application/events.md)
untuk daftar lengkap dan payload yang dibawa oleh masing-masing event.

→ Referensi: [Event Aplikasi](../application/events.md)

### Module Registry {#module-registry}

Mengetahui setiap modul yang dimuat ke dalam aplikasi. Menghitung
graf dependensi antar modul. Mendeteksi impor sirkular. Menggerakkan
inisialisasi berurutan.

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

Sumber konfigurasi yang bertipe, berlapis, dan mendukung hot-reload. Beberapa sumber
digabungkan dengan semantik deep-merge; sumber terakhir menang untuk setiap kunci.
Validator diterapkan per sumber atau secara global.

→ Referensi: [Konfigurasi](../configuration/overview.md)

### Health Aggregator {#health-aggregator}

Mengumpulkan pemeriksaan kesehatan dari indikator yang terdaftar (database, redis,
ruang disk, kustom). Mengekspos satu `IHealthStatus` (`healthy |
degraded | unhealthy`) beserta detail per indikator. Digunakan oleh `/healthz`,
load balancer, dan orkestrator Omnitron.

→ Referensi: [Kesehatan](../application/health.md)

### Shutdown Coordinator {#shutdown-coordinator}

Graceful shutdown bertahap. Task mendeklarasikan prioritas, timeout, dan
flag kritis; prioritas dikelompokkan ke dalam salah satu dari tiga fase
(`pre-stop → stop-runtime → dispose`). Koordinator menjalankan setiap fase
hingga selesai (atau timeout), lalu melanjutkan ke fase berikutnya. Hard exit setelah
fase terakhir.

→ Referensi: [Shutdown](../application/shutdown.md)

### Process Host {#process-host}

Mengikat sinyal OS (`SIGTERM`, `SIGINT`, `SIGHUP`), menyiapkan handler uncaught
exception / unhandled rejection, serta mengekspos metrik runtime
(`uptime`, `memoryUsage`, `cpuUsage`, `pid`). Nonaktifkan dengan
`disableGracefulShutdown: true` jika Anda menyematkan Titan di dalam proses yang lebih besar.

### Service Exposer {#service-exposer}

Jembatan antara container DI dan Netron. Ketika provider yang ditandai
`@Service` di-resolve, Service Exposer mendaftarkannya ke
`LocalPeer` Netron yang sedang berjalan sehingga method `@Public`-nya dapat dipanggil melalui
jaringan.

→ Referensi: [Layanan Netron](../netron/services.md)

## Dua lapisan RPC {#the-two-rpc-layers}

Netron memiliki dua lapisan middleware yang mudah tertukar:

- **Middleware DI** — membungkus **resolusi container**. Berjalan pada
  waktu konstruksi. Digunakan untuk kebutuhan lintas-lapisan pada graf objek
  (mencatat instansiasi, percobaan ulang saat kegagalan konstruksi, caching
  instance yang telah di-resolve).
- **Middleware RPC** — membungkus **panggilan Netron**. Berjalan per panggilan. Digunakan
  untuk kebutuhan lintas-lapisan pada jaringan (autentikasi, rate limiting, tracing,
  penyesuaian serialisasi).

Keduanya bersifat independen. Aplikasi pada umumnya tidak menggunakan keduanya, menggunakan salah satunya, atau menggunakan keduanya
bergantung pada kebutuhannya.

→ Referensi: [Middleware DI](../di/middleware.md), [Middleware RPC](../netron/middleware.md)

## Apa berada di mana {#what-lives-where}

| Kebutuhan                           | Subpath                                   |
| ----------------------------------- | ----------------------------------------- |
| Aplikasi + lifecycle                | `@omnitron-dev/titan/application`         |
| Antarmuka lifecycle                 | `@omnitron-dev/titan/lifecycle`           |
| Container DI (Nexus)                | `@omnitron-dev/titan/nexus`               |
| Dekorator                           | `@omnitron-dev/titan/decorators`          |
| Validasi                            | `@omnitron-dev/titan/validation`          |
| Error                               | `@omnitron-dev/titan/errors`              |
| Netron RPC                          | `@omnitron-dev/titan/netron`              |
| Transport (subpath di bawah netron) | `…/netron/transport/{http,websocket,tcp,unix}` |
| Autentikasi (subpath di bawah netron) | `…/netron/auth`                         |
| Multi-backend                       | `…/netron/multi-backend`                  |
| Modul konfigurasi                   | `@omnitron-dev/titan/module/config`       |
| Modul logger                        | `@omnitron-dev/titan/module/logger`       |
| Tracing                             | `@omnitron-dev/titan/tracing`             |
| Helper ketahanan (resilience)       | `@omnitron-dev/titan/utils`               |

Subpath ini bersifat stabil. Root (tanpa subpath) secara sengaja hanya mengekspor ulang
permukaan yang kecil — dekorator DI, `Application`,
`startApp`/`createApp`, serta token-tokennya — dan **tidak** mengekspor sisanya. `@Public`,
`@Validate`, `@Timeout`, `@RateLimit` dan `@Cache` termasuk di antara
delapan belas dekorator yang hanya tersedia dari `@omnitron-dev/titan/decorators`;
`OnStart`/`OnStop` berasal dari `@omnitron-dev/titan/application`. Gunakan
subpath terlebih dahulu: di sanalah simbol tersebut sebenarnya berada, dan hal ini
menjaga bundle tetap lebih ramping.

## Batasan antar subsistem {#boundaries-between-subsystems}

Batasan-batasan tersebut bukan sekadar diagram arsitektur — melainkan aturan konkret
yang ditegakkan oleh framework:

- **Kernel Application tidak pernah memiliki state bisnis.** Ia memiliki
  metadata tentang modul, provider, dan lifecycle. State bisnis
  berada di dalam layanan Anda, yang dimiliki oleh container.
- **Container tidak pernah mengetahui tentang Netron.** Layanan yang kebetulan
  ditandai `@Service` juga didaftarkan ke Netron, namun
  container memperlakukannya sebagai provider biasa.
- **Netron tidak pernah mengetahui tentang logika bisnis Anda.** Ia meneruskan
  panggilan ke method. Method tersebut ditulis dalam TypeScript biasa; mereka
  tidak menyadari bahwa mereka sedang dipanggil melalui jaringan.
- **Modul tidak pernah saling memanggil secara langsung.** Modul mengimpor dan
  mengekspor *provider*. Provider-lah yang diinjeksikan. Instance modul
  hanyalah deskriptor pasif, bukan objek yang dapat dialamati.

Batasan-batasan inilah yang membuat Titan mudah diuji secara bersih: Anda dapat mengganti
subsistem mana pun secara terisolasi. Anda dapat melakukan mock pada container. Anda dapat melakukan boot
tanpa Netron. Anda dapat mengikat transport tiruan untuk pengujian end-to-end
tanpa socket.
