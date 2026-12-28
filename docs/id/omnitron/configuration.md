---
sidebar_position: 7
id: "id/omnitron/configuration"
slug: "/id/docs/omnitron/configuration"
title: "Konfigurasi"
description: "Setiap kolom pada omnitron.config.ts, defineEcosystem(), dan defineSystem()."
locale: "id"
canonicalId: "omnitron/configuration"
canonicalSha256: "6a0f66d625da390d"
---

# Konfigurasi {#configuration}

Satu repositori adalah satu [proyek dengan banyak stack](./projects.md). Gunakan konfigurasi root untuk definisi aplikasi bersama; konfigurasi tambahan dapat menyumbangkan stack bernama tanpa membuat proyek tambahan.

Omnitron dikendalikan oleh dua berkas:

| Berkas | Tujuan | Impor |
| ---- | ------- | ------- |
| `omnitron.config.ts` (root repo) | **Ecosystem** — aplikasi yang ada, stack, infrastruktur | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (per aplikasi) | **System** — proses yang dijalankan aplikasi | `defineSystem({ ... })` |

Ecosystem mengekspor data atau sebuah factory sebagai `default`; bootstrap mengekspor definisi sistemnya. Pemuat ecosystem memeriksa direktori proyek yang dipilih untuk `omnitron.config.ts`, lalu `.js`, lalu `.mjs`. Berkas eksplisit dapat dipilih dengan `loadEcosystemConfigFile`. Daemon membaca bootstrap setiap aplikasi saat peluncuran.

Diverifikasi terhadap `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts, define-system.ts, defaults.ts).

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

Supervisor, pemantauan, dan pencatatan log menggunakan nilai bawaannya ketika bagian konfigurasinya tidak disertakan.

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

`runtime` adalah fase bawaan. Pembuat rilis biasa memasok `release`; pembuat tersebut tidak perlu membaca token pada contoh di atas. Aplikasi yang dipilih pada contoh tersebut tetap harus mendeklarasikan bootstrap, script, atau referensi rilis yang tepat. Input build dan registrasi yang diimpor berpartisipasi dalam [admisi sumber](./releases.md).

Setiap pembacaan mengevaluasi berkas aktual beserta seluruh graf impor bawaannya dalam proses baru yang berumur pendek. Mengubah impor transitif akan langsung berlaku pada pemuatan ulang berikutnya; tidak ada cache ESM atau CommonJS yang dipertahankan dari pemilihan sebelumnya. TypeScript, `import.meta.url`, `createRequire`, direktori kerja pemanggil, dan lingkungan saat ini mempertahankan makna normalnya. Jalur aplikasi relatif selanjutnya ditambatkan ke direktori konfigurasi; `cwd` absolut yang eksplisit tetap dipertahankan.

Factory mengembalikan objek deklaratif polos, array, dan nilai primitif berhingga. Nilai opsional `undefined` tetap dipertahankan. Fungsi di dalam hasil, aksesor, instance kelas, siklus referensi, symbol, dan nilai bigint akan ditolak, bukan dihapus secara diam-diam atau dipaksa konversi. Letakkan hook siklus hidup yang dapat dieksekusi di dalam `defineSystem`, bukan di hasil ecosystem. Sebuah factory tidak boleh memulai layanan atau bergantung pada perubahan `process.env` pengontrol: prosesnya akan keluar setelah pembacaan selesai. Konfigurasi tetap merupakan kode eksekusi tepercaya dengan akses sistem berkas dan jaringan; isolasi ini mengontrol kesegaran dan masa hidup, bukan izin akses.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` bernilai bawaan 60 detik dan menerima nilai positif hingga sepuluh menit. Pembacaan definisi dan ecosystem menggunakan siklus hidup proses anak yang sama: pemanggil menunggu hasil dan keluarnya proses, batas waktu akan menghentikan pembaca, dan pemutusan koneksi induk mengakhiri pembacaan asinkron yang tertunda. Output bersifat privat dan dibatasi hingga 1 MiB; data yang dikembalikan dibatasi hingga 16 MiB. Kegagalan menyimpan alasan dan penyebab yang dibatasi ukurannya serta telah disensor kredensialnya. Output impor tidak mengotori JSON CLI.

### Kolom tingkat atas — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Kolom          | Tipe                                                       | Wajib    | Bawaan                               |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`      | `string`                                                   |          | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |          | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |          | port `8080`, image `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |    ✓     | one_for_one / 5 / 60 000 ms / expo  |
| `monitoring`   | `{ healthCheck, metrics }`                                 |    ✓     | 15 dtk / 5 dtk                       |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |    ✓     | info / 50 MB / 10 / true / 14 hari   |

`StackName` adalah `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Setiap entri dalam `apps[]`:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   { project: string; stack?: string; app?: string }; // imported producer release reference
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy; // supports afterExhaustion: 'manual' | 'retry'
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  readiness?:     AppReadinessConfig;
}
```

| Kolom           | Tujuan                                                                    |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | ID aplikasi unik — digunakan oleh setiap perintah CLI                     |
| `bootstrap`     | Jalur bootstrap sumber atau terkompilasi, relatif terhadap `cwd` atau absolut |
| `script`        | Jalur ke `main.ts` klasik (aplikasi proses tunggal warisan)               |
| `enabled`       | `false` dilewati selama `startAll`                                        |
| `critical`      | Crash melewati `maxRestarts` akan menjatuhkan **daemon**                  |
| `dependsOn`     | Menunggu hingga aplikasi ini melaporkan status sehat sebelum memulai aplikasi ini |
| `env`           | Env tingkat aplikasi yang digabungkan di atas env proses                  |
| `cwd`           | Basis untuk jalur relatif; otomatis diarahkan ke direktori konfigurasi   |
| `restartPolicy` | Penimpaan per aplikasi atas `supervision` ecosystem (termasuk `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | Mengimpor artefak rilis terverifikasi dari proyek/stack produsen terdaftar lainnya |
| `startupTimeout`| Maksimum ms untuk jabat tangan kesiapan sebelum dianggap gagal            |
| `watch`         | Pemantauan berkas mode dev: string=direktori; konfigurasi lengkap; atau `false` |

Satu entri ecosystem mendeskripsikan satu aplikasi. Deklarasikan jumlah replika pada masing-masing entri proses `defineSystem` dengan `processes[].instances`; entri `script` klasik memulai satu proses. Tidak ada penimpaan `instances` di tingkat aplikasi. Pengali bukan satuan dalam konfigurasi yang ada akan ditolak sebelum perubahan siklus hidup, alih-alih secara diam-diam memulai proses lebih sedikit dari yang diminta. Pengubahan ukuran pool saat runtime menggunakan `omnitron scale <app> <count> --process <pool>` dan tidak menulis ulang topologi yang dideklarasikan.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` berisi 1–16 pemeriksaan dengan nama unik. `intervalMs` (1–300 detik, bawaan 5 detik) membatasi penggunaan ulang hasil; `timeoutMs` (100 ms–10 detik, bawaan 3 detik) membatasi setiap pemeriksaan HTTP. Probe HTTP mendeklarasikan `url`, `expectedStatus` sukses opsional, dan `expect` opsional dengan 1–16 kolom skalar JSON persis. Satu probe heartbeat per aplikasi klasik mendeklarasikan `file` relatif terhadap `cwd` dan `maxAgeMs` (1 detik–24 jam). Gabungkan beberapa pemeriksaan domain di dalam laporan tersebut. Aplikasi bootstrap melaporkan pekerjaan yang telah selesai melalui `hooks.onHealthCheck`. Lihat [contoh kesiapan dan heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Pemantau sistem berkas membandingkan seluruh segmen jalur: `['test']` mengecualikan direktori test; `['test/**']` bukan merupakan glob dan tidak cocok dengan segmen mana pun. Nilai bawaan mencakup `node_modules`, `dist`, `.git`, dan direktori pengujian. Perubahan sumber bootstrap menggunakan graf impor kompilator, termasuk pustaka workspace. Lihat [resep pengembangan](./recipes.md) untuk kedua mode pemantau.

Watch adalah kebijakan aplikasi dalam satu pemilik bersama. Rilis terinstal dikecualikan dari pemantau maupun kompilasi sumber, bahkan ketika aplikasi lain menggunakan mode pengembangan. `releaseRoot`-nya menandai batas eksekusi terinstal; tanda terima peluncuran dan pemeriksaan integritas tetap mengautentikasi berkasnya. Jangan menambahkan `releaseRoot` ke entri sumber untuk melewati admisi rilis.

`watch: false` menekan pembangunan ulang dan mulai ulang otomatis untuk entri sumber; mulai ulang eksplisit tetap mengompilasi sumber TypeScript saat ini. Menonaktifkan watch akan menunggu pembersihan pemantau dan membatalkan mulai ulang otomatis yang antre. Mengaktifkannya kembali akan merekonsiliasi perubahan yang dilakukan saat dinonaktifkan, tanpa memerlukan pengeditan ulang.

Jika suatu aplikasi didefinisikan ulang secara eksplisit ketika proses mulai ulang sedang menghentikannya, permintaan mulai ulang sebelumnya akan dibatalkan, termasuk pendefinisian ulang yang identik. Aplikasi tetap berhenti dengan definisinya saat ini; periksa dan mulai secara eksplisit. Menonaktifkan watch global saja tetap membiarkan mulai ulang yang sudah diterima selesai apabila definisi aplikasi tidak berubah.

Menghentikan dan melanjutkan kembali stack terinstal akan mempertahankan rilis terverifikasinya secara independen dari kebijakan watch ini. Jaminan ini memerlukan pemilik eksekusi yang telah diperbarui; memperbarui pengontrol saja tidak dapat mengubah pemantau yang sudah dimuat di pemilik lama.

### `IStackConfig` {#istackconfig}

Sebuah stack melingkupi suatu lingkungan di dalam proyek. Boot dan pemulihan otomatis menerima stack yang diaktifkan secara independen: ketersediaan Docker lokal tidak menghalangi lampiran jarak jauh atau stack yang menggunakan infrastruktur eksternal. Kegagalan provisi tetap melekat pada stack yang terdampak, yang mencoba ulang dengan backoff eksponensialnya sendiri dari satu hingga lima belas menit. Stack yang berjalan dan terdegradasi tetap berada di bawah supervisi aplikasi; pemulihan tidak memulai ulang semuanya secara menyeluruh.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  installedHandoff?:   ManagedHandoff;
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
  release?:           StackReleaseRequirements;
}
```

| Kolom             | Efek                                                                                |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — host tunggal; `remote` — host jarak jauh tunggal; `cluster` — multi-node  |
| `infrastructureOwnership` | `stack` (bawaan) memiliki provisi/migrasi; `controller` adalah alokasi node non-pemilik yang dihasilkan; `external` menggunakan layanan yang sudah ada yang dikonfigurasi secara eksplisit |
| `managedOrigin`   | Pengikatan proyek/stack sumber yang wajib untuk alokasi `controller`; tidak pernah disimpulkan dari nama dasar proyek |
| `watch`           | Bawaan `true` untuk aplikasi sumber terkelola; nonaktifkan secara eksplisit bila diperlukan |
| `nodes`           | Untuk `remote`/`cluster`: daftar peserta `IStackNode`                               |
| `infrastructure`  | Penimpaan per stack atas `infrastructure` ecosystem                                 |
| `settings`        | Awalan kontainer, offset port, env, tingkat log                                     |
| `apps`            | `'all'` atau daftar eksplisit — aplikasi ecosystem mana yang berjalan di stack ini  |
| `portRange`       | Mengalokasikan port secara otomatis untuk layanan stack dalam rentang jendela ini   |
| `serviceOverrides`| Penimpaan per layanan atas infrastruktur yang dideklarasikan (mengarahkan ke host eksternal, dll.) |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote` |
| `installedHandoff`| Penunjuk instalasi rilis terverifikasi lokal penerima (tidak pernah dikirim melalui RPC handoff) |

Mode non-pemilik hanya berlaku untuk alokasi aplikasi lokal. Mode ini mempertahankan pengaturan koneksi aplikasi yang eksplisit, menolak deklarasi infrastruktur tingkat stack dan `serviceOverrides`, serta mengabaikan nilai bawaan infrastruktur ecosystem yang mungkin milik stack lain. Penemuan kebutuhan tidak memberi otorisasi kepada node untuk membuat layanan pengganti atau menjalankan migrasinya. Lihat [kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership).

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  nodeId?: string;                                 // registered node ID; required for clustered lifecycle effects
  host:    string;
  port?:   number;                                 // daemon port; default 9700
  role:    'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:   string[];                               // default 'all'
  ssh?:    { user?; privateKey?; port? };
  label?:  string;
}
```

Setiap node jarak jauh menjalankan daemon omnitron miliknya sendiri (biasanya sebagai **slave**). Daemon master mengoordinasikan replikasi state melalui layanan `OmnitronSync`.

### `IStackSettings` {#istacksettings}

```typescript
type StackEnvValue = string | { readonly secret: string };

interface IStackSettings {
  redisDbOffset?:              number;   // stack gets non-overlapping Redis DB range
  containerPrefix?:            string;   // default `${project}-${stack}`
  env?:                        Record<string, StackEnvValue>;
  appEnv?:                     Record<string, Record<string, StackEnvValue>>; // per-app env/secret overrides
  logLevel?:                   'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:                { postgres?, redis?, minio? };
  deploymentLeaseWaitSeconds?: number;
  maintenance?:                { noticeSeconds?: number; etaSeconds?: number; disabled?: boolean };
}
```

Offset port memungkinkan Anda menjalankan stack `dev` dan `staging` secara berdampingan pada host yang sama:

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

| Strategi        | Perilaku                                                                 |
| --------------- | ------------------------------------------------------------------------ |
| `one_for_one`   | Me-restart hanya aplikasi yang crash; yang lain tetap berjalan           |
| `one_for_all`   | Me-restart semua aplikasi saat satu aplikasi crash (restart stack atomik)|
| `rest_for_one`  | Me-restart aplikasi yang crash + setiap aplikasi yang dimulai setelahnya (perbaikan berantai) |

Default: `one_for_one` / `5` kali restart / jendela `60 000` ms / exponential backoff `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
}
```

| Field                     | Efek                                                                              |
| ------------------------- | --------------------------------------------------------------------------------- |
| `healthCheck.interval`    | Seberapa sering probe dijalankan (default 15 s)                                   |
| `healthCheck.timeout`     | Batas waktu per probe (default 5 s)                                               |
| `metrics.interval`        | Interval pengambilan sampel (default 5 s)                                         |
| `metrics.historyMaxAge`   | Durasi riwayat persisten (default `7d`); Titan memvalidasi durasinya              |
| `metrics.retention`       | Pengaturan numerik lama; tidak mengontrol penyimpanan persisten                   |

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
`databaseRetentionDays` membatasi **tabel** — penyimpanan berbeda dengan mode kegagalan yang berbeda, dan sebelum opsi ini ada, tabel tidak memiliki batasan sama sekali: host pengembangan pernah mencapai 13 GB untuk `logs`. Dua minggu cukup lama untuk menginvestigasi insiden dari akhir pekan dan cukup singkat agar tabel tersebut tidak lagi menjadi komponen terbesar di disk.

Retensi menghapus baris; retensi tidak mengecilkan ukuran file. Postgres mempertahankan halaman yang sudah dibebaskan di dalam tabel dan menggunakannya kembali, sehingga tabel yang pernah membesar tetap besar di disk — `doctor` melaporkannya secara terpisah sebagai `db.bloated` dan memberi tahu Anda untuk mengklaim ulang ruang tersebut dengan `VACUUM FULL` atau `pg_repack`. Tabel `logs` yang jauh lebih besar daripada jumlah baris aktifnya berarti retensi bekerja dan ruangnya hanya belum dikembalikan.

Daemon menonaktifkan retensi (**off**) ketika kunci tersebut tidak ada di dalam konfigurasi yang diterimanya — default yang salah di dalam collector akan menghapus riwayat yang tidak pernah diminta siapa pun untuk dihapus. Konfigurasi yang dimuat dengan cara normal membawa nilai default di atas; konfigurasi yang dirakit secara manual tidak.

Penimpaan (override) per aplikasi berada di `IAppDefinition.observability.logging`
(lihat `defineSystem` di bawah).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Saat dikonfigurasi, Omnitron menyediakan kontainer gateway OpenResty/Lua per stack — reverse proxy, mode pemeliharaan (digerakkan dari Redis), rate limiting, serta PoW captcha di masa mendatang.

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

| Field            | Tipe                                                                                                                                | Wajib    |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :------: |
| `name`           | `string`                                                                                                                            |    ✓     |
| `version`        | `string`                                                                                                                            |    ✓     |
| `processes`      | `IProcessEntry[]` — harus berisi ≥ 1                                                                                                |    ✓     |
| `requires`       | `IAppRequirements` *(tidak digunakan lagi; gunakan `omnitronConfig.infrastructure` di `config/default.json`)*                       |          |
| `auth`           | Konfigurasi pengelola autentikasi tingkat aplikasi / JWT                                                                            |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |          |
| `omnitronConfig` | `OmnitronAppConfig` — infrastruktur deklaratif (database, redis, s3, layanan kustom)                                                |          |
| `env`            | `Record<string, string>`                                                                                                            |          |
| `cwd`            | `string`                                                                                                                            |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |          |

### `IProcessEntry` — inti dari `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Setiap entri menjadi tepat satu fork (atau sebuah pool berisi N fork saat `instances > 1`).

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
  rateLimit?:      ProcessRateLimit; // shared HTTP + WS TransportRequestLimiter per worker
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

- `expose: true` — Omnitron menemukan metadata `@Service` secara otomatis dari proses ini dan mendaftarkan proxy di dalam konteks Netron privat milik aplikasi. Pool menggunakan dispatch dengan load-balancing; singleton mengikuti proses anaknya saat ini.
- `access: [...]` — daftar nama layanan Netron yang dibutuhkan proses ini. Bootstrap menginjeksikan proxy ke dalam DI di bawah `createToken('topology:{ServiceName}')`.

Nama layanan di-resolve di dalam satu peluncuran aplikasi. Nama yang identik di proyek atau stack lain bersifat independen; penyedia duplikat di dalam satu aplikasi akan menggagalkan startup. Lihat [isolasi layanan aplikasi](./topology.md#application-service-isolation).

`access` mendeklarasikan proxy sibling yang diinjeksikan. Proses-proses di dalam satu aplikasi berbagi namespace layanan privatnya. Hal ini tidak menciptakan isolasi OS atau otorisasi per metode di antara sibling tersebut.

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

Atur `transports.http.port` atau `.websocket.port` untuk mengekspos Netron pada protokol tersebut dari proses spesifik ini.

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

Strategi `auto` menggunakan autoscaler `titan-pm` — orkestrator menambah / menghapus worker berdasarkan target. `fixed` mempertahankan jumlah `instances` yang dideklarasikan terlepas dari beban.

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

`auth: false` menonaktifkannya secara eksplisit; jika dihilangkan, mewarisi autentikasi aplikasi.

### `OmnitronAppConfig` — infrastruktur deklaratif (`config/default.json` per aplikasi) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Berada di `config/default.json` di bawah kunci `omnitron` (bukan di `bootstrap.ts`):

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
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` tidak dibaca; setiap aplikasi mendapatkan database miliknya sendiri di dalam kontainer PostgreSQL bersama milik stack) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` tidak dibaca; setiap aplikasi berbagi kontainer Redis milik stack dengan indeks DB yang ditetapkan) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — kontainer kustom      |

`services` mengaktifkan kapabilitas bersama yang disambungkan oleh daemon untuk Anda, bukan infrastruktur yang disediakannya:

| Flag | Yang disambungkan |
| ---- | ------------- |
| `discovery` | Mendaftarkan aplikasi ke service discovery |
| `notifications` | Menghubungkan aplikasi ke database Redis notifications |
| `pricing` | Menginjeksikan `pricingRedis` — host, port, password, dan **indeks database Redis milik aplikasi pricing itu sendiri** — sehingga aplikasi ini dapat membaca data harga langsung dari sumbernya alih-alih memintanya melalui RPC |

`pricing` adalah satu-satunya yang perlu diketahui keberadaannya: opsi ini bersifat lintas aplikasi secara desain, indeks database-nya dialokasikan oleh daemon bukan ditulis oleh Anda, dan tidak ada hal lain yang memberi sebuah aplikasi koneksi ke Redis milik aplikasi lain.

Omnitron membaca konfigurasi ini, menyediakan infrastruktur yang belum ada, dan menginjeksikan variabel lingkungan yang sudah di-resolve (`DATABASE_URL`, `REDIS_URL`, `SEARCH_URL`) ke dalam aplikasi saat startup. Aplikasi tidak pernah melakukan hardcode alamat infrastruktur.

→ Referensi lengkap: [Infrastruktur](./infrastructure.md).

### Lifecycle hook {#lifecycle-hooks}

`hooks` tingkat aplikasi dan tingkat proses memiliki bentuk yang sama:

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

Hook tingkat proses menimpa hook tingkat aplikasi. Gunakan `beforeStart` untuk pemeriksaan kewajaran skema, `afterStart` untuk pemanasan cache, dan `onHealthCheck` untuk menampilkan pemeriksaan kustom ke health probe. Kembalikan `checks` bernama dengan nilai `message` yang dapat ditindaklanjuti: field arbitrer seperti `details` bukan bagian dari kontrak health proses. Daemon mempertahankan nama dan pesan pemeriksaan baik untuk CLI maupun Console. Lihat [kesiapan domain](./diagnostics.md#domain-readiness).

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

Rute kustom berada berdampingan dengan layanan yang diekspos Netron pada transport HTTP yang sama.

## Konfigurasi daemon — `IDaemonConfig` (bukan project-config) {#daemon-config--idaemonconfig-not-project-config}

Konfigurasi milik daemon sendiri — path, port, peran, klaster, rahasia,
health-monitor — **tidak** berada di `omnitron.config.ts`. Nilai bawaan
sudah tertanam di dalamnya (lihat [Daemon / nilai bawaan konfigurasi](./daemon.md#daemon-configuration)).
Simpan kebijakan instans yang didukung di `~/.omnitron/config.json` (atau
`OMNITRON_HOME` yang dipilih). Flag CLI dan variabel lingkungan hanya menimpa pengaturan
yang diekspos secara eksplisit. Pengaturan ini adalah pengaturan startup, bukan mutasi langsung.

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; effectiveBindHost() defaults to 127.0.0.1 on master, 0.0.0.0 on slave when omitted
  advertiseHost?: string;  // advertised cluster host when different from bind address
  httpPort:    number;     // default 9800
  consoleBindHost?: string; // bind address for Console HTTP/WS listener
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json (legacy import path; live state is data/daemon-state.db)
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  ownerRecovery?: { authorityFile?: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? }; // legacy alias
  releaseStore?:     { root?: string; retention?: { keepPerStack?: number; maxAgeDays?: number } };
  releaseBuildConcurrency?: number;
  executionHost?:    { mode?: 'coupled' | 'resident'; socketPath?: string };
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  webapp?:           { enabled?: boolean; distDir?: string };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

### Kebijakan pencadangan basis data {#database-backup-policy}

Gabungkan bidang ini ke dalam `config.json` daemon yang ada, dengan mempertahankan pengaturan
lain serta izin berkas privatnya:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Nilainya berupa bilangan bulat positif dalam milidetik, maksimal `86400000` (24 jam).
Jika dihilangkan, nilai bawaannya adalah 30 menit. Anggaran waktu yang sama mencakup setiap
dump dan pemulihan PostgreSQL lokal maupun Docker, termasuk aliran data, kompresi, dan publikasi
berkas yang tahan lama. Nilai yang tidak valid akan menolak startup sebelum RPC pencadangan dan jadwal
tersedia. Transfer objek S3 dan arsip Tor tidak menggunakan pengaturan ini.

Muat kebijakan yang diubah melalui restart terencana atau
[penggantian backend](./backend-handoff.md) yang ditinjau. Baca `databaseTimeoutMs`
yang berlaku serta proses terjadwal terakhir dengan
`omnitron backup schedules --json`. Batas waktu tersebut mencakup waktu yang dihabiskan untuk menulis
arsip yang terus bertambah. Saat kedaluwarsa, diagnostik melaporkan fase dan byte arsip yang
diproses. Untuk dump gzip, hitungan ini berupa byte terkompresi. PostgreSQL melaporkan
progres transfer tidak terkompresi secara terpisah. Pastikan penyimpanan memiliki ruang untuk
seluruh arsip saat menambah anggaran waktu. SQL yang diterapkan sebelum pemulihan
kedaluwarsa dapat tetap berada di dalam basis data. Lihat [pencadangan dan pemulihan](./cli.md#backups).

#### Mengecualikan basis data lokal dari dump terjadwal {#scheduled-database-exclusions}

Sumber 0.4.13 menambahkan `backups.scheduledDatabaseExclusions` ke `config.json`
daemon. Atur ke daftar target
`project/stack/database` yang tepat. Entri yang menyebutkan `project/stack` mencakup setiap
basis data PostgreSQL di stack tersebut pada host ini. Sebagai contoh, seorang pengembang dapat
mengecualikan cache yang dapat direproduksi ulang dan lingkungan scratch sementara jadwal per jam yang ada
terus melindungi basis data lainnya.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Daftar yang dihilangkan atau kosong menyertakan setiap basis data yang memenuhi syarat. Daemon menerapkan
kebijakan tersebut saat startup untuk proses terjadwal `all`, `full`, dan basis data tunggal.
Pencadangan control-plane, daemon-state, dan sumber daya lainnya tetap menggunakan cakupan normalnya.
Setelah restart yang ditinjau atau penggantian backend, `omnitron backup schedules --json`
menampilkan pengecualian yang dimuat, basis data yang dapat dijangkau yang dicakupnya, serta pengecualian
yang dicatat oleh setiap proses. Pencadangan dan pemulihan manual tetap menggunakan asal basis data yang
tercatat. Rotasi terjadwal mempertahankan arsip milik basis data yang dikecualikan. Rotasi ini
juga mempertahankan arsip yang lebih lama ketika asal yang tercatat dapat cocok dengan suatu pengecualian.
Basis data lainnya tetap menggunakan rotasi normalnya.

## DTO Runtime (dikembalikan oleh RPC) {#runtime-dtos-returned-by-rpc}

Bentuk data ini muncul pada output JSON `omnitron status` dan di dalam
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

Didefinisikan di `src/config/types.ts` — rujuk ke sana untuk bentuk bidang
yang tepat. CLI dan aplikasi web mengonsumsinya secara langsung melalui
`DaemonClient` yang bertipe.

## Validasi {#validation}

`defineSystem()` melakukan validasi secara sinkron saat pemuatan modul:

| Pemeriksaan                                   | Melemparkan                                     |
| --------------------------------------------- | ----------------------------------------------- |
| `name` tidak ada atau bukan string            | `DefineSystemError`                             |
| `processes` kosong                            | `DefineSystemError('At least one process must be defined')` |
| Proses tanpa `name`                           | `DefineSystemError('Every process must have a name')` |
| Proses tanpa `module`                         | `DefineSystemError('Process X must have a module path')` |
| Nama proses duplikat                          | `DefineSystemError('Duplicate process name X')` |
| Port HTTP bukan bilangan bulat 1–65535        | `DefineSystemError('Process X has invalid HTTP port N')` |
| Port WebSocket bukan bilangan bulat 1–65535   | `DefineSystemError('Process X has invalid WebSocket port N')` |

Konfigurasi yang tidak valid gagal saat `import('bootstrap.js')` — daemon
memunculkan kesalahan tersebut dan menandai aplikasi sebagai `errored`.

## Perilaku loader {#loader-behaviour}

`loader.ts` mendeteksi `omnitron.config.ts` secara otomatis dari CWD ke atas
saat CLI berjalan. Urutan resolusi:

1. `--config <path>` eksplisit pada `omnitron up`.
2. `omnitron.config.ts` di CWD.
3. `omnitron.config.ts` dengan menelusuri direktori induk ke atas hingga root sistem berkas.

`cwd` pada `IEcosystemAppEntry` diisi otomatis ke direktori tempat
konfigurasi yang mendeklarasikan aplikasi tersebut berada — path relatif di dalam entri
aplikasi diselesaikan terhadap root proyek, bukan direktori kerja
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
    - `dist/bootstrap.js` — artefak hasil kompilasi
  - `ingest/`
- `infra/`
  - `nginx/` — konfigurasi gateway (dirujuk oleh ecosystem.gateway)
- `package.json`
:::

## Anti-pola {#anti-patterns}

- **Menaruh rahasia di `omnitron.config.ts`.** Berkas ini
  di-commit. Gunakan `omnitron secret set` dan baca melalui `process.env`
  di dalam aplikasi.
- **Mencampur `bootstrap` dan `script` pada aplikasi yang sama.** Pilih salah satu:
  `bootstrap` untuk kode baru, `script` hanya untuk aplikasi klasik lama.
- **Menulis nomor port secara hardcode di seluruh stack.** Gunakan `portOffsets` agar
  dev / staging dapat berjalan berdampingan pada satu host.
- **`instances > 1` tanpa `topology.expose`.** Worker pool
  tidak terlihat oleh sesamanya tanpa `expose`. Tambahkan opsi tersebut atau
  hapus pool-nya.
- **`critical: true` di mana-mana.** Jika demikian, crash apa pun akan membuat
  daemon mati. Khususkan `critical` hanya untuk satu aplikasi yang ketiadaannya
  benar-benar membatalkan deployment.
- **Mengedit `config/default.json` secara manual untuk menambahkan infrastruktur**
  alih-alih menggunakan `OmnitronAppConfig`. Skemanya
  divalidasi — pendekatan deklaratif adalah jalur yang tepat.

## Kebijakan SSH interaktif {#interactive-ssh-policy}

`IDaemonConfig.terminal` menerima `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs`, dan `disconnectTimeoutMs` saat mengonstruksi atau memulai daemon secara terprogram (`DaemonStartOptions`). Nilai ini tidak dibaca dari `omnitron.config.ts`. Lihat [tabel dan nilai bawaan kebijakan SSH](./terminal.md#session-lifetime-and-limits).


## Ekspor ruang kerja berkas {#file-workspace-exports}

`files` di `~/.omnitron/config.json` mengonfigurasi akses berkas administrator per node; ini bukan pengaturan ekosistem proyek. Jika dihilangkan, sistem berkas `/` akan diekspos sesuai izin OS daemon. Atur `enabled: false` atau `roots: []` untuk menonaktifkan ekspor. Array `roots` yang eksplisit menggantikan nilai bawaan dengan entri `{ id, label, path, readOnly? }`. Lihat [Ruang kerja berkas](./files.md#configure-access-per-node) untuk contoh konfigurasi dan batasannya.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — apa yang digerakkan oleh konfigurasi ini
- [Daemon](./daemon.md) — konfigurasi dan siklus hidup milik sendiri
- [Orkestrator](./orchestrator.md) — menjadi apa `defineSystem`
  saat peluncuran
- [Infrastruktur](./infrastructure.md) — pembahasan mendalam `OmnitronAppConfig`
- [CLI](./cli.md) — perintah yang membaca konfigurasi ini
