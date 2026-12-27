---
sidebar_position: 7
id: "id/omnitron/configuration"
slug: "/id/docs/omnitron/configuration"
title: "Konfigurasi"
description: "Setiap field pada omnitron.config.ts, defineEcosystem(), dan defineSystem()."
locale: "id"
canonicalId: "omnitron/configuration"
canonicalSha256: "d550fb0ea68e9e97"
---

# Konfigurasi {#configuration}

Satu repositori merupakan satu [proyek dengan banyak stack](./projects.md). Gunakan
konfigurasi root untuk definisi aplikasi bersama; konfigurasi tambahan dapat
menyumbangkan stack bernama tanpa membuat proyek tambahan.

Omnitron dikendalikan oleh dua file:

| File | Tujuan | Impor |
| ---- | ------ | ----- |
| `omnitron.config.ts` (root repo) | **Ecosystem** — aplikasi apa saja yang ada, stack, infrastruktur | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (per aplikasi) | **System** — proses apa saja yang dijalankan aplikasi | `defineSystem({ ... })` |

Ecosystem mengekspor data atau sebuah factory sebagai `default`; bootstrap mengekspor
definisi sistemnya. Loader ecosystem memeriksa direktori proyek yang dipilih untuk
`omnitron.config.ts`, lalu `.js`, kemudian `.mjs`. File eksplisit dapat dipilih dengan
`loadEcosystemConfigFile`. Daemon membaca bootstrap setiap aplikasi saat peluncuran.

Diverifikasi terhadap `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts,
define-system.ts, defaults.ts).

## `defineEcosystem(config)` — `omnitron.config.ts` {#defineecosystemconfig--omnitronconfigts}

```typescript
import { fileURLToPath } from 'node:url';
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  project: 'my-monorepo',
  apps: [{
    name: 'api',
    cwd: fileURLToPath(new URL('./apps/api/', import.meta.url)),
    bootstrap: fileURLToPath(new URL('./apps/api/dist/bootstrap.js', import.meta.url)),
  }],
});
```

Supervisor, pemantauan (monitoring), dan logging menggunakan nilai bawaannya ketika bagian konfigurasinya dihilangkan.

### Factory dan pembacaan konfigurasi baru {#factories-and-fresh-configuration-reads}

Factory asinkron dapat memisahkan input build dari secret runtime:

```typescript
import { readFile } from 'node:fs/promises';
import { defineEcosystem } from '@omnitron-dev/omnitron';
import type { EcosystemPhase } from '@omnitron-dev/omnitron/config';
import { selectedApplication } from './selected-registration.js';

export default async ({ phase }: { phase: EcosystemPhase }) => defineEcosystem({
  apps: [{
    name: 'api',
    ...selectedApplication,
    ...(phase === 'runtime' && {
      env: { API_TOKEN: (await readFile(new URL('./.local/api-token', import.meta.url), 'utf8')).trim() },
    }),
  }],
});
```

`runtime` adalah fase bawaan. Pembangun rilis biasa menyediakan `release`;
ia tidak perlu membaca token contoh tersebut. Aplikasi yang dipilih pada contoh
tetap harus mendeklarasikan bootstrap, skrip, atau referensi rilis yang tepat. Input build
dan registrasi yang diimpor berpartisipasi dalam [admisi sumber](./releases.md).

Setiap pembacaan mengevaluasi file aktual beserta graf impor native lengkapnya di dalam
proses baru yang berumur pendek. Mengubah impor transitif akan langsung berlaku pada pemuatan ulang berikutnya;
tidak ada cache ESM atau CommonJS yang dipertahankan dari pemilihan sebelumnya. TypeScript,
`import.meta.url`, `createRequire`, direktori kerja pemanggil, dan environment saat ini
mempertahankan makna normalnya. Path aplikasi relatif selanjutnya
ditambatkan ke direktori konfigurasi; `cwd` absolut yang eksplisit tetap dipertahankan.

Factory mengembalikan objek deklaratif biasa, array, dan nilai primitif terhingga.
Nilai `undefined` opsional dipertahankan. Fungsi di dalam hasil, accessor,
instance kelas, siklus referensi (cycles), symbol, dan nilai bigint ditolak alih-alih dihapus atau
dikonversi secara diam-diam. Letakkan hook siklus hidup yang dapat dieksekusi di dalam `defineSystem`, bukan di dalam
hasil ecosystem. Sebuah factory tidak boleh menjalankan layanan atau bergantung pada pengubahan
`process.env` milik controller: prosesnya akan keluar setelah pembacaan selesai. Konfigurasi tetap
merupakan kode yang dapat dieksekusi secara tepercaya dengan akses sistem file dan jaringan; isolasi ini mengontrol
kesegaran (freshness) dan masa hidup, bukan izin.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` memiliki nilai bawaan 60 detik dan menerima nilai positif
hingga sepuluh menit. Pembacaan definisi dan ecosystem menggunakan siklus hidup proses anak yang sama:
pemanggil menunggu hasil dan keluarnya proses, batas waktu (deadline) akan mematikan pembaca, dan
pemutusan koneksi induk mengakhiri pembacaan asinkron yang tertunda. Output bersifat privat dan
dibatasi hingga 1 MiB; data yang dikembalikan dibatasi hingga 16 MiB. Kegagalan mempertahankan alasan dan penyebab
yang dibatasi ukurannya serta telah disensor kredensialnya. Output impor tidak mengotori JSON CLI.

### Field tingkat atas — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Field            | Tipe                                                              | Wajib    | Bawaan                                                |
| ---------------- | ----------------------------------------------------------------- | :------: | ----------------------------------------------------- |
| `project`        | `string`                                                          |          | —                                                     |
| `apps`           | `IEcosystemAppEntry[]`                                            |    ✓     | —                                                     |
| `stacks`         | `Record<StackName, IStackConfig>`                                 |          | —                                                     |
| `infrastructure` | `InfrastructureConfig`                                            |          | —                                                     |
| `gateway`        | `{ port?, configDir?, image? }`                                   |          | port `8080`, image `openresty/openresty:alpine`       |
| `supervision`    | `{ strategy, maxRestarts, window, backoff }`                      |    ✓     | one_for_one / 5 / 60 000 ms / expo                    |
| `monitoring`     | `{ healthCheck, metrics }`                                        |    ✓     | 15 detik / 5 detik                                    |
| `logging`        | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }`   |    ✓     | info / 50 MB / 10 / true / 14 hari                    |

`StackName` adalah `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Setiap entri dalam `apps[]`:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy;
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  readiness?:     AppReadinessConfig;
}
```

| Field           | Tujuan                                                                          |
| --------------- | ------------------------------------------------------------------------------- |
| `name`          | ID aplikasi unik — digunakan oleh setiap perintah CLI                           |
| `bootstrap`     | Path bootstrap sumber atau hasil kompilasi, relatif terhadap `cwd` atau absolut |
| `script`        | Path ke `main.ts` klasik (aplikasi proses tunggal lawas)                        |
| `enabled`       | `false` akan dilewati saat `startAll`                                           |
| `critical`      | Crash melewati `maxRestarts` akan menjatuhkan **daemon**                        |
| `dependsOn`     | Menunggu hingga aplikasi-aplikasi ini melaporkan sehat sebelum memulai aplikasi ini |
| `env`           | Variabel env tingkat aplikasi yang digabungkan di atas env proses               |
| `cwd`           | Basis untuk path relatif; otomatis ditetapkan ke direktori konfigurasi          |
| `restartPolicy` | Penimpaan per aplikasi untuk `supervision` ecosystem                            |
| `startupTimeout`| Maksimum ms untuk handshake siap sebelum dianggap gagal                         |
| `watch`         | Pemantauan file mode dev: string=direktori; konfigurasi lengkap; atau `false`   |

Satu entri ecosystem mendeskripsikan satu aplikasi. Deklarasikan jumlah replika pada
masing-masing entri proses `defineSystem` menggunakan `processes[].instances`; entri `script`
klasik memulai satu proses. Tidak ada penimpaan `instances` di tingkat aplikasi.
Pengali bukan satuan (non-unit multiplier) dalam konfigurasi yang ada akan ditolak sebelum
perubahan siklus hidup terjadi, alih-alih secara diam-diam memulai proses lebih sedikit dari yang diminta.
Pengubahan ukuran pool saat runtime menggunakan `omnitron scale <app> <count> --process <pool>` dan
tidak menulis ulang topologi yang dideklarasikan.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` berisi 1–16 pemeriksaan dengan nama unik. `intervalMs` (1–300 detik,
bawaan 5 detik) membatasi penggunaan ulang hasil; `timeoutMs` (100 ms–10 detik, bawaan
3 detik) membatasi setiap pemeriksaan HTTP. Probe HTTP mendeklarasikan `url`, `expectedStatus`
sukses yang opsional, dan `expect` opsional dengan 1–16 field skalar JSON yang tepat.
Satu probe heartbeat per aplikasi klasik mendeklarasikan `file` relatif terhadap `cwd`
dan `maxAgeMs` (1 detik–24 jam). Gabungkan beberapa pemeriksaan domain dalam laporan tersebut.
Aplikasi bootstrap melaporkan pekerjaan yang telah selesai melalui `hooks.onHealthCheck`.
Lihat [contoh readiness dan heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Pemantau sistem file membandingkan keseluruhan segmen path: `['test']` mengecualikan direktori
test; `['test/**']` bukanlah glob dan tidak cocok dengan segmen mana pun. Nilai bawaan mencakup
`node_modules`, `dist`, `.git`, dan direktori pengujian. Perubahan sumber bootstrap menggunakan
graf impor compiler, termasuk pustaka workspace. Lihat
[resep pengembangan](./recipes.md) untuk kedua mode pemantau.

Watch adalah kebijakan aplikasi di dalam owner bersama. Rilis terpasang dikecualikan
dari pemantau maupun kompilasi sumber, bahkan ketika aplikasi lain
menggunakan mode pengembangan. `releaseRoot` miliknya menandai batas eksekusi terpasang;
tanda terima peluncuran dan pemeriksaan integritas tetap mengautentikasi file-filenya. Jangan menambahkan
`releaseRoot` ke entri sumber untuk melewati admisi rilis.

`watch: false` menekan pembangunan ulang dan restart otomatis untuk entri sumber;
restart eksplisit tetap mengompilasi sumber TypeScript-nya saat ini. Menonaktifkan watch
akan menunggu pembersihan pemantau dan membatalkan restart otomatis yang sedang antre. Mengaktifkannya kembali
akan merekonsiliasi perubahan yang dibuat saat dinonaktifkan, tanpa memerlukan penyuntingan ulang.

Jika sebuah aplikasi didefinisikan ulang secara eksplisit saat restart sudah dalam proses menghentikannya,
permintaan restart sebelumnya akan dibatalkan, termasuk definisi ulang yang identik.
Aplikasi tetap berhenti dengan definisinya saat ini; periksa dan mulai ulang
secara eksplisit. Menonaktifkan watch global saja memungkinkan restart yang sudah diterima
untuk selesai ketika definisi aplikasi tidak berubah.

Menghentikan dan melanjutkan stack terpasang mempertahankan rilis terverifikasinya secara independen
dari kebijakan watch ini. Jaminan ini memerlukan execution owner yang telah diperbarui; memperbarui
controller saja tidak dapat mengubah pemantau yang sudah dimuat di owner versi lama.

### `IStackConfig` {#istackconfig}

Sebuah stack membatasi cakupan suatu lingkungan di dalam proyek. Boot dan pemulihan otomatis
menerima stack yang aktif secara independen: ketersediaan Docker lokal tidak menghalangi
keterhubungan jarak jauh (remote attachment) atau stack yang menggunakan infrastruktur eksternal. Kegagalan provisi
tetap melekat pada stack yang terdampak, yang akan mencoba ulang dengan exponential backoff
miliknya sendiri dari satu hingga lima belas menit. Stack yang berjalan dan terdegradasi tetap berada di bawah
supervisi aplikasi; pemulihan tidak me-restart seluruhnya sekaligus.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
}
```

| Field                     | Efek                                                                                                                                                                  |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`                    | `local` — host tunggal; `remote` — satu host jarak jauh; `cluster` — multi-node                                                                                       |
| `infrastructureOwnership` | `stack` (bawaan) memiliki provisi/migrasi; `controller` adalah alokasi node non-pemilik yang dihasilkan; `external` menggunakan layanan yang sudah ada yang dikonfigurasi secara eksplisit |
| `managedOrigin`           | Pengikatan proyek/stack sumber yang wajib untuk alokasi `controller`; tidak pernah disimpulkan dari basename proyek                                                  |
| `watch`                   | Bawaan `true` untuk aplikasi sumber terkelola; nonaktifkan secara eksplisit bila diperlukan                                                                            |
| `nodes`                   | Untuk `remote`/`cluster`: daftar partisipan `IStackNode`                                                                                                              |
| `infrastructure`          | Penimpaan per-stack untuk `infrastructure` ecosystem                                                                                                                  |
| `settings`                | Prefiks kontainer, offset port, env, level log                                                                                                                        |
| `apps`                    | `'all'` atau daftar eksplisit — aplikasi ecosystem mana yang berjalan di stack ini                                                                                    |
| `portRange`               | Alokasikan port secara otomatis untuk layanan stack dalam rentang ini                                                                                                 |
| `serviceOverrides`        | Penimpaan per-layanan untuk infrastruktur yang dideklarasikan (arahkan ke host eksternal, dll.)                                                                       |

Mode non-pemilik hanya berlaku untuk alokasi aplikasi lokal. Mode ini mempertahankan pengaturan koneksi aplikasi yang eksplisit, menolak deklarasi infrastruktur tingkat stack dan `serviceOverrides`, serta mengabaikan nilai bawaan infrastruktur ecosystem yang mungkin dimiliki oleh stack lain. Penemuan kebutuhan (requirement discovery) tidak mengizinkan sebuah node untuk membuat layanan pengganti atau menjalankan migrasinya. Lihat [kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership).

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  host:   string;
  port?:  number;                                  // daemon port; default 9700
  role:   'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:  string[];                                // default 'all'
  ssh?:   { user?; privateKey?; port? };
  label?: string;
}
```

Setiap node jarak jauh menjalankan daemon omnitron-nya sendiri (biasanya sebagai
**slave**). Daemon master mengoordinasikan replikasi state melalui
layanan `OmnitronSync`.

### `IStackSettings` {#istacksettings}

```typescript
interface IStackSettings {
  redisDbOffset?:    number;   // stack gets non-overlapping Redis DB range
  containerPrefix?: string;    // default `${project}-${stack}`
  env?:             Record<string, string>;
  logLevel?:        'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:     { postgres?, redis?, minio? };
}
```

Offset port memungkinkan Anda menjalankan stack `dev` dan `staging` secara berdampingan
pada host yang sama:

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — kebijakan restart {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| Strategi        | Perilaku                                                                           |
| --------------- | ---------------------------------------------------------------------------------- |
| `one_for_one`   | Hanya me-restart aplikasi yang crash; yang lain tetap berjalan                     |
| `one_for_all`   | Me-restart semua aplikasi saat salah satu crash (restart stack atomik)             |
| `rest_for_one`  | Me-restart aplikasi yang crash + setiap aplikasi yang dijalankan setelahnya (perbaikan berantai) |

Default: `one_for_one` / `5` restart / jendela `60 000` ms /
backoff eksponensial `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
}
```

| Field                     | Efek                                                                      |
| ------------------------- | ------------------------------------------------------------------------- |
| `healthCheck.interval`    | Seberapa sering probe dijalankan (default 15 dtk)                         |
| `healthCheck.timeout`     | Batas waktu per-probe (default 5 dtk)                                     |
| `metrics.interval`        | Kadens pengambilan sampel (default 5 dtk)                                 |
| `metrics.historyMaxAge`   | Durasi riwayat persisten (`7d` secara default); Titan memvalidasi durasinya |
| `metrics.retention`       | Pengaturan numerik lama; tidak mengontrol penyimpanan persisten           |

### `logging` {#logging}

```typescript
logging: {
  level:    'info',            // fatal | error | warn | info | debug | trace
  maxSize:  '50mb',            // per-app file size threshold
  maxFiles: 10,                // rotated files to keep
  compress: true,              // gzip rotated files
  databaseRetentionDays: 14,   // age limit for rows in the `logs` table
}
```

`maxSize` dan `maxFiles` membatasi **file** yang dirotasi di disk.
`databaseRetentionDays` membatasi **tabel** — penyimpanan berbeda dengan
mode kegagalan berbeda, dan sebelum opsi ini ada, tabel tersebut tidak memiliki batasan sama sekali:
host pengembangan mencapai 13 GB untuk `logs`. Dua minggu cukup lama untuk
menyelidiki insiden dari akhir pekan dan cukup singkat agar tabel tidak lagi
menjadi hal terbesar di disk.

Retensi menghapus baris; hal ini tidak mengecilkan ukuran file. Postgres menyimpan halaman yang
telah dibebaskan di dalam tabel dan menggunakannya kembali, sehingga tabel yang pernah berukuran besar tetap
besar di disk — `doctor` melaporkannya secara terpisah sebagai `db.bloated` dan memberi tahu Anda
untuk mengklaim ulang ruang tersebut dengan `VACUUM FULL` atau `pg_repack`. Tabel `logs` yang jauh lebih besar daripada
jumlah baris aktifnya berarti retensi bekerja dan ruang tersebut hanya belum dikembalikan.

Daemon menonaktifkan (**off**) retensi saat kunci tersebut tidak ada dalam konfigurasi yang
diterimanya — nilai default yang salah di dalam kolektor akan menghapus riwayat
yang tidak diminta oleh siapa pun untuk dihapus. Konfigurasi yang dimuat dengan cara normal membawa nilai default
di atas; sedangkan yang dirakit secara manual tidak.

Penimpaan per aplikasi berada di `IAppDefinition.observability.logging`
(lihat `defineSystem` di bawah).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Saat dikonfigurasi, Omnitron menyediakan kontainer gateway OpenResty/Lua
per stack — reverse proxy, mode pemeliharaan (dikendalikan
dari Redis), pembatasan laju (rate limiting), dan captcha PoW di masa mendatang.

## `defineSystem(definition)` — `bootstrap.ts` per aplikasi {#definesystemdefinition--per-app-bootstrapts}

```typescript
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './modules/http.module.js',
      transports: { http: { port: 3000 } },
      health:     { enabled: true },
    },
    {
      name:   'worker',
      module: './modules/worker.module.js',
      instances: 3,
      scaling: { strategy: 'auto', maxInstances: 10, targetCPU: 70 },
    },
  ],
  observability: { metrics: true, logging: { level: 'info' } },
});
```

### Field tingkat atas — `IAppDefinition` {#top-level-fields--iappdefinition}

| Field            | Tipe                                                                                                                                      | Wajib |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | :---: |
| `name`           | `string`                                                                                                                                  |   ✓   |
| `version`        | `string`                                                                                                                                  |   ✓   |
| `processes`      | `IProcessEntry[]` — harus berisi ≥ 1                                                                                                      |   ✓   |
| `requires`       | `IAppRequirements` *(usang; gunakan `omnitronConfig.infrastructure` di `config/default.json`)*                                            |       |
| `auth`           | Manajer autentikasi tingkat aplikasi / konfigurasi JWT                                                                                    |       |
| `config`         | `{ sources?, envPrefix? }`                                                                                                                |       |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                              |       |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                                    |       |
| `omnitronConfig` | `OmnitronAppConfig` — infrastruktur deklaratif (database, redis, s3, layanan kustom)                                                      |       |
| `env`            | `Record<string, string>`                                                                                                                  |       |
| `cwd`            | `string`                                                                                                                                  |       |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                        |       |

### `IProcessEntry` — inti dari `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Setiap entri menjadi tepat satu fork (atau pool berisi N fork saat
`instances > 1`).

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
  auth?:           IAppDefinition['auth'] | false;
  health?:         { enabled?, interval?, timeout?, retries? };
  startupTimeout?: number;     // default 30_000
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  hooks?:          /* same shape as IAppDefinition.hooks */;
  observability?:  { metrics?, logging? };
}
```

#### Topologi — service mesh lintas proses {#topology--cross-process-service-mesh}

```typescript
processes: [
  // Worker exposes its @Service to other processes:
  { name: 'aggregator', module: './aggregator.module.js',
    topology: { expose: true } },

  // Consumer injects proxies to specific sibling services:
  { name: 'gateway', module: './gateway.module.js',
    topology: { access: ['AggregatorService'] } },
]
```

- `expose: true` — Omnitron secara otomatis menemukan metadata `@Service`
  dari proses ini dan mendaftarkan proxy di konteks Netron privat
  milik aplikasi. Pool menggunakan pengiriman terdistribusi beban (load-balanced dispatch); singleton mengikuti
  child process mereka saat ini.
- `access: [...]` — daftar nama layanan Netron yang dibutuhkan proses
  ini. Bootstrap menyuntikkan proxy ke dalam DI di bawah
  `createToken('topology:{ServiceName}')`.

Nama layanan diselesaikan dalam satu peluncuran aplikasi. Nama yang identik di proyek
atau stack lain bersifat independen; penyedia duplikat di dalam satu aplikasi akan menggagalkan
startup. Lihat [isolasi layanan aplikasi](./topology.md#application-service-isolation).

`access` mendeklarasikan proxy saudara (sibling) yang disuntikkan. Proses dalam satu aplikasi berbagi
namespace layanan privatnya. Hal ini tidak menciptakan isolasi OS atau otorisasi
per metode di antara saudara-saudara tersebut.

#### Transport {#transports}

```typescript
interface IHttpTransportConfig {
  port: number;
  host?: string;
  cors?: any;
  // ...
}

interface IWebSocketTransportConfig {
  port: number;
  host?: string;
  path?: string;
  // ...
}
```

Atur `transports.http.port` atau `.websocket.port` untuk mengekspos Netron
pada protokol tersebut dari proses spesifik ini.

#### Penskalaan (mode pool, `instances > 1`) {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,
  targetCPU:       70,         // % per instance
  targetMemory:    80,         // % heap
  queueThreshold:  100,        // pending RPC calls before scale-up
  cooldownPeriod:  60_000,
}
```

Strategi `auto` menggunakan autoscaler `titan-pm` — orkestrator
menambah / menghapus worker berdasarkan target. `fixed` mempertahankan
jumlah `instances` yang dideklarasikan terlepas dari beban.

#### Autentikasi per proses {#per-process-auth}

```typescript
processes: [
  // Inherit app-level auth:
  { name: 'http', module: './http.js' },

  // Override:
  { name: 'metrics', module: './metrics.js', auth: false },  // explicitly no auth
  { name: 'admin',   module: './admin.js',
    auth: { jwt: { enabled: true, tokenCacheTtl: 60 } } },
]
```

`auth: false` menonaktifkan secara eksplisit; jika dihilangkan, akan mewarisi autentikasi
aplikasi.

### `OmnitronAppConfig` — infrastruktur deklaratif (`config/default.json` per aplikasi) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Berada di `config/default.json` di bawah kunci `omnitron` (bukan di
`bootstrap.ts`):

```json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       { "bucket": "uploads", "quota": "10gb" },
    "services": {
      "discovery":     true,
      "notifications": true
    },
    "infrastructure": {
      "search": {
        "type": "daemon",
        "ports": { "http": 9200 },
        "env":   { "SEARCH_URL": "http://${host}:${port:http}" },
        "docker": { "image": "elasticsearch:8.11.0" }
      }
    }
  }
}
```

| Field             | Tipe                                                          |
| ----------------- | ------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }`     |
| `redis`           | `boolean \| { prefix?, dedicated? }`                          |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, quotes? }`                     |
| `infrastructure`  | `Record<string, IServiceRequirement>` — kontainer kustom      |

`services` mengaktifkan kapabilitas bersama yang dihubungkan oleh daemon untuk Anda,
alih-alih infrastruktur yang disediakannya:

| Flag | Apa yang dihubungkan |
| ---- | -------------------- |
| `discovery` | Mendaftarkan aplikasi ke penemuan layanan (service discovery) |
| `notifications` | Menghubungkan aplikasi ke basis data Redis notifikasi |
| `quotes` | Menyuntikkan `quotesRedis` — host, port, kata sandi, dan **indeks basis data Redis milik aplikasi quotes sendiri** — sehingga aplikasi ini dapat membaca data harga langsung dari sumbernya alih-alih meminta quotes melalui RPC |

`quotes` adalah opsi yang perlu Anda ketahui keberadaannya: opsi ini bersifat lintas aplikasi secara desain,
indeks basis datanya dialokasikan oleh daemon alih-alih ditulis oleh Anda, dan
tidak ada hal lain yang memberikan koneksi bagi suatu aplikasi ke dalam Redis milik aplikasi lain.

Omnitron membaca konfigurasi ini, menyediakan infrastruktur yang belum ada, dan
menyuntikkan variabel lingkungan yang telah diselesaikan (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) ke dalam aplikasi saat startup. Aplikasi tidak pernah menuliskan alamat
infrastruktur secara hardcoded.

→ Referensi lengkap: [Infrastruktur](./infrastructure.md).

### Hook siklus hidup {#lifecycle-hooks}

`hooks` tingkat aplikasi dan tingkat proses memiliki struktur yang sama:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

Hook tingkat proses menimpa tingkat aplikasi. Gunakan `beforeStart` untuk
pemeriksaan kewajaran skema, `afterStart` untuk penyiapan awal cache (cache priming),
`onHealthCheck` untuk menampilkan pemeriksaan kustom ke probe kesehatan. Kembalikan
`checks` bernama dengan nilai `message` yang dapat ditindaklanjuti: field arbitrer seperti `details`
bukan merupakan bagian dari kontrak kesehatan proses. Daemon mempertahankan nama pemeriksaan
dan pesan untuk CLI maupun Console. Lihat [kesiapan domain](./diagnostics.md#domain-readiness).

### Rute kustom {#custom-routes}

```typescript
processes: [{
  name: 'http',
  module: './http.module.js',
  transports: { http: { port: 3000 } },
  customRoutes: [
    { method: 'GET', pattern: '/healthz',
      handler: async () => new Response('ok', { status: 200 }) },
    { method: 'POST', pattern: '/webhooks/github',
      handler: async (req) => handleGithub(req) },
  ],
}]
```

Rute kustom berada berdampingan dengan layanan yang diekspos Netron pada
transport HTTP yang sama.

## Konfigurasi daemon — `IDaemonConfig` (bukan konfigurasi proyek) {#daemon-config--idaemonconfig-not-project-config}

Konfigurasi daemon itu sendiri — jalur, port, peran, kluster, rahasia,
pemantau kesehatan — **tidak** berada di `omnitron.config.ts`. Nilai default
sudah tertanam di dalamnya (lihat [Daemon / default konfigurasi](./daemon.md#daemon-configuration)).
Simpan kebijakan instans yang didukung di `~/.omnitron/config.json` (atau `OMNITRON_HOME`
yang dipilih). Flag CLI dan variabel lingkungan hanya menimpa pengaturan
yang diekspos secara eksplisit. Semua ini adalah pengaturan saat startup, bukan mutasi langsung.

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; default 127.0.0.1
  httpPort:    number;     // default 9800
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
}
```

### Kebijakan pencadangan basis data {#database-backup-policy}

Gabungkan field ini ke dalam `config.json` daemon yang sudah ada, dengan tetap mempertahankan
pengaturan lain serta izin berkas privatnya:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Nilainya berupa bilangan bulat positif dalam milidetik, maksimal `86400000` (24 jam).
Jika diabaikan, sistem memilih 30 menit. Anggaran waktu yang sama mencakup setiap
dump dan pemulihan PostgreSQL lokal atau Docker, termasuk stream, kompresi, dan publikasi
berkas yang tahan lama. Nilai yang tidak valid menolak startup sebelum RPC pencadangan dan jadwal
tersedia. Transfer objek S3 dan arsip Tor tidak menggunakan pengaturan ini.

Muat kebijakan yang diubah melalui restart terencana atau [penggantian backend](./backend-handoff.md)
yang telah ditinjau. Baca nilai `databaseTimeoutMs` yang berlaku dan eksekusi terjadwal terakhir
dengan `omnitron backup schedules --json`. Batas waktu mencakup waktu yang dihabiskan untuk menulis
arsip yang terus membesar. Saat kedaluwarsa, diagnostik melaporkan fase dan jumlah byte arsip
yang telah diproses. Untuk dump gzip, hitungan ini adalah byte terkompresi. PostgreSQL melaporkan
progres transfer yang tidak terkompresi secara terpisah. Pastikan penyimpanan memiliki ruang untuk
keseluruhan arsip saat menambah anggaran waktu. SQL yang diterapkan sebelum pemulihan
kedaluwarsa dapat tetap berada di basis data. Lihat [pencadangan dan pemulihan](./cli.md#backups).

#### Mengecualikan basis data lokal dari dump terjadwal {#scheduled-database-exclusions}

Sumber versi 0.4.13 menambahkan `backups.scheduledDatabaseExclusions` ke `config.json`
milik daemon. Atur nilainya ke daftar target
`project/stack/database` yang persis. Entri yang menyebutkan `project/stack` mencakup setiap
basis data PostgreSQL di stack tersebut pada host ini. Sebagai contoh, seorang pengembang dapat
mengecualikan cache yang dapat direproduksi ulang dan lingkungan uji coba sementara jadwal per jam
yang ada terus melindungi basis data lainnya.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Daftar yang diabaikan atau kosong akan menyertakan setiap basis data yang memenuhi syarat. Daemon menerapkan
kebijakan ini saat startup pada eksekusi terjadwal `all`, `full`, dan basis data tunggal.
Pencadangan control-plane, daemon-state, dan sumber daya lainnya tetap menggunakan cakupan normalnya.
Setelah restart yang ditinjau atau penggantian backend, `omnitron backup schedules --json`
menampilkan pengecualian yang dimuat, basis data yang dapat dijangkau yang tercakup olehnya, serta
pengecualian yang dicatat oleh setiap eksekusi. Pencadangan dan pemulihan manual tetap menggunakan asal
basis data yang tercatat. Rotasi terjadwal menyimpan arsip milik basis data yang dikecualikan.
Rotasi juga mempertahankan arsip yang lebih lama ketika asal yang tercatat berpotensi cocok dengan
suatu pengecualian. Basis data lain tetap menjalankan rotasi normalnya.

## DTO runtime (dikembalikan oleh RPC) {#runtime-dtos-returned-by-rpc}

Bentuk data ini muncul di output JSON `omnitron status` dan di
data aplikasi web.

### `ProcessInfoDto` {#processinfodto}

```typescript
interface ProcessInfoDto {
  name:       string;
  pid:        number | null;
  status:     'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
  cpu:        number;
  memory:     number;
  uptime:     number;
  restarts:   number;
  instances:  number;
  port:       number | null;
  mode:       'classic' | 'bootstrap';
  critical:   boolean;
  processes?: SubProcessInfoDto[];   // bootstrap mode
}
```

### `DaemonStatusDto` {#daemonstatusdto}

```typescript
interface DaemonStatusDto {
  version:      string;
  pid:          number;
  uptime:       number;
  apps:         ProcessInfoDto[];
  totalCpu:     number;
  totalMemory:  number;
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

Didefinisikan di `src/config/types.ts` — rujuk berkas tersebut untuk bentuk field
yang persis. CLI dan aplikasi web mengonsumsinya secara langsung melalui
`DaemonClient` yang bertipe.

## Validasi {#validation}

`defineSystem()` melakukan validasi secara sinkron saat modul dimuat:

| Pemeriksaan                                   | Melempar Error                                  |
| --------------------------------------------- | ----------------------------------------------- |
| `name` tidak ada atau bukan string            | `DefineSystemError`                             |
| `processes` kosong                            | `DefineSystemError('At least one process must be defined')` |
| Proses tanpa `name`                           | `DefineSystemError('Every process must have a name')` |
| Proses tanpa `module`                         | `DefineSystemError('Process X must have a module path')` |
| Nama proses duplikat                          | `DefineSystemError('Duplicate process name X')` |
| Port HTTP bukan bilangan bulat 1–65535        | `DefineSystemError('Process X has invalid HTTP port N')` |
| Port WebSocket bukan bilangan bulat 1–65535   | `DefineSystemError('Process X has invalid WebSocket port N')` |

Konfigurasi yang tidak valid akan gagal pada `import('bootstrap.js')` — daemon
memunculkan error dan menandai aplikasi sebagai `errored`.

## Perilaku loader {#loader-behaviour}

`loader.ts` mendeteksi `omnitron.config.ts` secara otomatis dari CWD ke atas
saat CLI dijalankan. Urutan resolusi:

1. `--config <path>` eksplisit pada `omnitron up`.
2. `omnitron.config.ts` di CWD.
3. `omnitron.config.ts` dengan menelusuri direktori induk hingga root sistem berkas.

`cwd` pada `IEcosystemAppEntry` secara otomatis ditetapkan ke direktori
konfigurasi yang mendeklarasikan aplikasi — jalur relatif di dalam entri
aplikasi diresolusi terhadap root proyek, bukan direktori kerja
daemon. Penimpaan manual jarang diperlukan.

## Tata letak yang direkomendasikan {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — artifak terkompilasi
  - `ingest/`
- `infra/`
  - `nginx/` — konfigurasi gateway (dirujuk oleh ecosystem.gateway)
- `package.json`
:::

## Anti-pola {#anti-patterns}

- **Menyimpan rahasia di `omnitron.config.ts`.** Berkas ini
  di-commit. Gunakan `omnitron secret set` dan baca melalui `process.env`
  di dalam aplikasi.
- **Mencampur `bootstrap` dan `script` pada aplikasi yang sama.** Pilih salah satu:
  `bootstrap` untuk kode baru, `script` hanya untuk aplikasi klasik
  lama.
- **Menuliskan nomor port secara hardcoded di berbagai stack.** Gunakan `portOffsets` agar
  dev / staging dapat berjalan berdampingan pada satu host.
- **`instances > 1` tanpa `topology.expose`.** Worker di dalam pool
  tidak terlihat oleh proses sejawat tanpa `expose`. Tambahkan opsi tersebut atau
  hapus pool-nya.
- **`critical: true` di mana-mana.** Jika demikian, crash apa pun akan menghentikan
  daemon. Cadangkan `critical` untuk satu aplikasi yang ketiadaannya
  benar-benar menggagalkan deployment.
- **Mengedit `config/default.json` secara manual untuk menambahkan infrastruktur**
  alih-alih menggunakan `OmnitronAppConfig`. Skemanya
  divalidasi — pendekatan deklaratif adalah jalur yang tepat.

## Kebijakan SSH interaktif {#interactive-ssh-policy}

`daemon.terminal` menerima `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs`, dan `disconnectTimeoutMs`. Lihat [tabel dan contoh kebijakan SSH](./terminal.md#session-lifetime-and-limits). Ini adalah kebijakan startup yang diberlakukan oleh daemon, terlepas dari pengaturan peramban.


## Ekspor ruang kerja berkas {#file-workspace-exports}

`files` di `~/.omnitron/config.json` mengonfigurasi akses berkas administrator per node; ini bukan pengaturan ekosistem proyek. Mengabaikannya akan mengekspos sistem berkas `/` sesuai izin OS daemon. Atur `enabled: false` atau `roots: []` untuk menonaktifkan ekspor. Array `roots` yang eksplisit menggantikan nilai default dengan entri `{ id, label, path, readOnly? }`. Lihat [Ruang kerja berkas](./files.md#configure-access-per-node) untuk contoh konfigurasi dan batasannya.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — apa yang digerakkan oleh konfigurasi ini
- [Daemon](./daemon.md) — konfigurasi dan siklus hidupnya sendiri
- [Orkestrator](./orchestrator.md) — apa yang dihasilkan `defineSystem`
  saat peluncuran
- [Infrastruktur](./infrastructure.md) — pembahasan mendalam `OmnitronAppConfig`
- [CLI](./cli.md) — perintah yang membaca konfigurasi ini
