---
sidebar_position: 7
id: "id/omnitron/configuration"
slug: "/id/docs/omnitron/configuration"
title: "Konfigurasi"
description: "Setiap bidang pada omnitron.config.ts, defineEcosystem(), dan defineSystem()."
locale: "id"
canonicalId: "omnitron/configuration"
canonicalSha256: "9583dafb299a4363"
---

# Konfigurasi {#configuration}

Satu repositori adalah satu [proyek dengan banyak stack](./projects.md). Gunakan konfigurasi root untuk definisi aplikasi bersama; konfigurasi tambahan dapat menyumbangkan stack bernama tanpa membuat proyek tambahan.

Omnitron dikendalikan oleh dua berkas:

| Berkas | Tujuan | Impor |
| ------ | ------ | ----- |
| `omnitron.config.ts` (root repo) | **Ecosystem** — aplikasi apa saja yang ada, stack, infrastruktur | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (per aplikasi) | **System** — proses apa saja yang dijalankan aplikasi | `defineSystem({ ... })` |

Ekosistem mengekspor data atau sebuah factory sebagai `default`; bootstrap mengekspor definisi sistemnya. Pemuat ekosistem memeriksa direktori proyek yang dipilih untuk mencari `omnitron.config.ts`, lalu `.js`, lalu `.mjs`. Berkas eksplisit dapat dipilih dengan `loadEcosystemConfigFile`. Daemon membaca bootstrap setiap aplikasi saat peluncuran.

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

Supervisor, pemantauan, dan pencatatan log menggunakan nilai bawaannya ketika bagian konfigurasinya dihilangkan.

### Factory dan pembacaan konfigurasi baru {#factories-and-fresh-configuration-reads}

Sebuah factory asinkron dapat memisahkan input build dari secret runtime:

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

`runtime` adalah fase bawaan. Pembangun rilis biasa menyediakan `release`; ia tidak perlu membaca token pada contoh tersebut. Aplikasi yang dipilih pada contoh tersebut tetap harus mendeklarasikan bootstrap, script, atau referensi rilis yang tepat. Input build dan registrasi yang diimpor berpartisipasi dalam [admisi sumber](./releases.md).

Setiap pembacaan mengevaluasi berkas sebenarnya dan seluruh graf impor native-nya di dalam proses baru berumur pendek. Mengubah impor transitif akan langsung berlaku pada pemuatan ulang berikutnya; tidak ada cache ESM atau CommonJS yang dipertahankan dari pemilihan sebelumnya. TypeScript, `import.meta.url`, `createRequire`, direktori kerja pemanggil, dan lingkungan saat ini mempertahankan makna normalnya. Path aplikasi relatif selanjutnya ditambatkan ke direktori konfigurasi; `cwd` absolut yang eksplisit tetap dipertahankan.

Factory mengembalikan objek deklaratif biasa, array, dan nilai primitif berhingga. Nilai `undefined` opsional dipertahankan. Fungsi di dalam hasil, aksesor, instance kelas, siklus, simbol, dan nilai bigint ditolak alih-alih dihapus atau dipaksa konversinya secara diam-diam. Letakkan hook siklus hidup yang dapat dieksekusi di `defineSystem`, bukan di hasil ekosistem. Sebuah factory tidak boleh memulai layanan atau bergantung pada pengubahan `process.env` milik controller: prosesnya akan keluar setelah pembacaan selesai. Konfigurasi tetap merupakan kode eksekusi tepercaya dengan akses sistem berkas dan jaringan; isolasi ini mengontrol kesegaran dan masa hidup, bukan izin.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` memiliki nilai bawaan 60 detik dan menerima nilai positif hingga sepuluh menit. Pembacaan definisi dan ekosistem menggunakan siklus hidup child yang sama: pemanggil menunggu hasil dan keluarnya proses, batas waktu akan menghentikan paksa pembaca, dan pemutusan koneksi induk mengakhiri pembacaan asinkron yang tertunda. Output bersifat privat dan dibatasi hingga 1 MiB; data yang dikembalikan dibatasi hingga 16 MiB. Kegagalan menyimpan alasan dan penyebab yang dibatasi panjangnya serta telah disensor kredensialnya. Output impor tidak mencemari JSON CLI.

### Bidang tingkat atas — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Bidang           | Tipe                                                       | Wajib    | Bawaan                               |
| ---------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`        | `string`                                                   |          | —                                    |
| `apps`           | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`         | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                     |          | —                                    |
| `gateway`        | `{ port?, configDir?, image? }`                            |          | port `8080`, image `openresty/openresty:alpine` |
| `supervision`    | `{ strategy, maxRestarts, window, backoff }`               |    ✓     | one_for_one / 5 / 60 000 ms / expo   |
| `monitoring`     | `{ healthCheck, metrics }`                                 |    ✓     | 15 detik / 5 detik                   |
| `logging`        | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |    ✓     | info / 50 MB / 10 / true / 14 hari   |

`StackName` adalah `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Setiap entri dalam `apps[]`:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   ReleaseArtifactReference; // { readonly release: string; readonly manifestSha256: string; readonly app: string }
  releaseEntry?:  string;      // compiled entry path inside an installed release artifact
  requestOnlyEntry?: string;   // compiled request-only entry for shifted-port migration verification
  releaseRoot?:   string;      // physical root directory marking an installed release boundary
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy; // supports afterExhaustion: 'manual' | 'retry'
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  staticCheckoutFiles?: string[]; // exact cwd-relative tracked static browser assets on classic watch:false apps eligible for sdk reattest
  readiness?:     AppReadinessConfig;
}
```

| Bidang          | Tujuan                                                                    |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | ID aplikasi unik — digunakan oleh setiap perintah CLI                     |
| `bootstrap`     | Path bootstrap sumber atau hasil kompilasi, relatif terhadap `cwd` atau absolut |
| `script`        | Path ke `main.ts` klasik (aplikasi proses-tunggal lawas)                  |
| `enabled`       | `false` melewatkan aplikasi saat `startAll`                               |
| `critical`      | Crash melebihi `maxRestarts` akan menjatuhkan **daemon**                  |
| `dependsOn`     | Menunggu hingga aplikasi-aplikasi ini melaporkan kondisi sehat sebelum memulai aplikasi ini |
| `env`           | Env tingkat aplikasi yang digabungkan di atas env proses                  |
| `cwd`           | Basis untuk path relatif; otomatis ditandai ke direktori konfigurasi      |
| `restartPolicy` | Penimpaan per aplikasi atas `supervision` ekosistem (termasuk `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) yang mengimpor artefak rilis produsen terverifikasi |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Titik masuk terkompilasi, titik masuk verifikasi khusus permintaan, dan root batas terpasang untuk aplikasi berbasis rilis |
| `startupTimeout`| Maksimal ms untuk jabat tangan kesiapan sebelum dianggap gagal (bawaan: `60_000` ms untuk child bootstrap, `30_000` ms untuk aplikasi `script` klasik) |
| `watch`         | Pemantauan berkas mode dev: string=direktori; konfigurasi lengkap; atau `false` |
| `staticCheckoutFiles` | Aset browser statis terlacak yang persis relatif terhadap cwd (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) pada aplikasi `watch: false` klasik yang memenuhi syarat untuk `omnitron sdk reattest` khusus checkout |

Satu entri ekosistem mendeskripsikan satu aplikasi. Deklarasikan jumlah replika pada masing-masing entri proses `defineSystem` dengan `processes[].instances`; entri `script` klasik memulai satu proses. Tidak ada penimpaan `instances` di tingkat seluruh aplikasi. Pengali non-satuan dalam konfigurasi yang ada akan ditolak sebelum perubahan siklus hidup, alih-alih memulai lebih sedikit proses dari yang diminta secara diam-diam. Pengubahan ukuran pool saat runtime menggunakan `omnitron scale <app> <count> --process <pool>` dan tidak menulis ulang topologi yang dideklarasikan.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` berisi 1–16 pemeriksaan dengan nama unik. `intervalMs` (1–300 detik, bawaan 5 detik) membatasi penggunaan ulang hasil; `timeoutMs` (100 ms–10 detik, bawaan 3 detik) membatasi setiap pemeriksaan HTTP. Probe HTTP mendeklarasikan `url`, `expectedStatus` sukses opsional, dan `expect` opsional dengan 1–16 bidang skalar JSON yang persis. Satu probe heartbeat per aplikasi klasik mendeklarasikan `file` relatif terhadap `cwd` dan `maxAgeMs` (1 detik–24 jam). Gabungkan beberapa pemeriksaan domain dalam laporan tersebut. Aplikasi bootstrap melaporkan pekerjaan yang selesai melalui `hooks.onHealthCheck`. Lihat [contoh kesiapan dan heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Watcher sistem berkas membandingkan segmen jalur secara utuh: `['test']` mengecualikan direktori pengujian; `['test/**']` bukan merupakan glob dan tidak cocok dengan segmen mana pun. Nilai default mencakup `node_modules`, `dist`, `.git`, dan direktori pengujian. Perubahan sumber bootstrap menggunakan grafik impor compiler, termasuk pustaka workspace. Lihat [resep pengembangan](./recipes.md) untuk kedua mode watcher.

Watch adalah kebijakan aplikasi di dalam owner bersama. Rilis yang terpasang dikecualikan dari watcher maupun kompilasi sumber, meskipun aplikasi lain menggunakan mode pengembangan. `releaseRoot` miliknya menandai batas eksekusi yang terpasang; tanda terima peluncuran dan pemeriksaan integritas tetap mengautentikasi berkasnya. Jangan menambahkan `releaseRoot` ke entri sumber untuk melewati penerimaan rilis.

`watch: false` menonaktifkan build ulang dan restart otomatis untuk entri sumber; restart eksplisit tetap mengompilasi sumber TypeScript saat ini. Menonaktifkan watch menunggu pelepasan watcher dan membatalkan restart otomatis yang masih dalam antrean. Mengaktifkannya kembali akan menyelaraskan perubahan yang dibuat saat dinonaktifkan, tanpa memerlukan pengeditan ulang.

Jika sebuah aplikasi didefinisikan ulang secara eksplisit saat restart sedang menghentikannya, permintaan restart sebelumnya akan dibatalkan, termasuk definisi ulang yang identik. Aplikasi tetap berhenti dengan definisinya saat ini; periksa aplikasi tersebut dan mulai secara eksplisit. Menonaktifkan watch global saja memungkinkan restart yang sudah diterima tetap selesai selama definisi aplikasi tidak berubah.

Menghentikan dan melanjutkan stack yang terpasang tetap mempertahankan rilis terverifikasinya secara independen dari kebijakan watch ini. Jaminan ini memerlukan execution owner yang telah diperbarui; memperbarui controller saja tidak dapat mengubah watcher yang sudah dimuat di owner versi lama.

### `IStackConfig` {#istackconfig}

Sebuah stack membatasi cakupan suatu lingkungan di dalam proyek. Proses boot dan pemulihan otomatis menerima stack yang diaktifkan secara independen: ketersediaan Docker lokal tidak menghalangi lampiran remote atau stack yang menggunakan infrastruktur eksternal. Kegagalan penyediaan tetap melekat pada stack yang terdampak, yang mencoba ulang dengan backoff eksponensialnya sendiri dari satu hingga lima belas menit. Stack yang sedang berjalan maupun yang terdegradasi tetap berada di bawah supervisi aplikasi; pemulihan tidak melakukan restart secara menyeluruh.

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
  capacity?:          StackCapacity; // opt-in shared traffic & replica reserve budget
  release?:           StackReleaseRequirements;
}
```

| Field                    | Efek                                                                                 |
| ------------------------ | ------------------------------------------------------------------------------------ |
| `type`                   | `local` — satu host; `remote` — satu host remote; `cluster` — multi-node             |
| `infrastructureOwnership` | `stack` (default) memiliki penyediaan/migrasi; `controller` adalah alokasi node non-pemilik yang dihasilkan; `external` menggunakan layanan yang ada yang dikonfigurasi secara eksplisit |
| `managedOrigin`          | Binding proyek/stack sumber yang wajib untuk alokasi `controller`; tidak pernah disimpulkan dari basename proyek |
| `watch`                  | Default `true` untuk aplikasi sumber yang dikelola; nonaktifkan secara eksplisit bila diperlukan |
| `nodes`                  | Untuk `remote`/`cluster`: daftar peserta `IStackNode`                                |
| `infrastructure`         | Penimpaan per-stack dari `infrastructure` ekosistem                                  |
| `settings`               | Awalan kontainer, offset port, env, tingkat log                                      |
| `apps`                   | `'all'` atau daftar eksplisit — aplikasi ekosistem mana yang berjalan di stack ini   |
| `portRange`              | Mengalokasikan port secara otomatis untuk layanan stack dalam rentang ini            |
| `serviceOverrides`       | Penimpaan per-layanan atas infrastruktur yang dideklarasikan (mengarahkan ke host eksternal, dll.) |
| `capacity`               | `StackCapacity` opsional (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, serta `monthlyCostPerHost` opsional) yang digunakan oleh `omnitron topology capacity` dan penerimaan jeda deployment bergulir |
| `release`                | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`       | Penunjuk instalasi rilis terverifikasi lokal penerima (tidak pernah dikirim melalui RPC handoff) |

Mode non-pemilik hanya berlaku untuk alokasi aplikasi lokal. Mode ini mempertahankan pengaturan koneksi aplikasi yang eksplisit, menolak deklarasi infrastruktur tingkat stack serta `serviceOverrides`, dan mengabaikan default infrastruktur ekosistem yang mungkin dimiliki oleh stack lain. Penemuan kebutuhan tidak memberi wewenang kepada node untuk membuat layanan pengganti atau menjalankan migrasinya. Lihat [kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership).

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

Setiap node remote menjalankan daemon omnitron-nya sendiri (biasanya sebagai **slave**). Daemon master mengoordinasikan replikasi status melalui layanan `OmnitronSync`.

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

| Strategi       | Perilaku                                                                           |
| -------------- | ---------------------------------------------------------------------------------- |
| `one_for_one`  | Hanya me-restart aplikasi yang crash; yang lain tetap berjalan                     |
| `one_for_all`  | Me-restart semua aplikasi ketika satu aplikasi crash (restart stack atomik)        |
| `rest_for_one` | Me-restart aplikasi yang crash + setiap aplikasi yang dimulai setelahnya (perbaikan berantai) |

Default: `one_for_one` / `5` restart / jendela `60 000` ms /
backoff eksponensial `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Field                   | Efek                                                                 |
| ----------------------- | -------------------------------------------------------------------- |
| `healthCheck.interval`  | Seberapa sering probe dijalankan (default 15 dtk)                    |
| `healthCheck.timeout`   | Batas waktu per probe (default 5 dtk)                                |
| `metrics.interval`      | Irama pengambilan sampel (default 5 dtk)                             |
| `metrics.historyMaxAge` | Durasi riwayat persisten (default `7d`); Titan memvalidasi durasi tersebut |
| `metrics.retention`     | Pengaturan numerik lama; tidak mengontrol penyimpanan persisten      |
| `alertSink`             | Target pengiriman Netron opsional `{ app, service, method, host? }` untuk peringatan daemon |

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

`maxSize` dan `maxFiles` membatasi **berkas** yang dirotasi di disk.
`databaseRetentionDays` membatasi **tabel** — penyimpanan yang berbeda dengan mode
kegagalan yang berbeda, dan sebelum opsi ini ada, tabel tidak memiliki batas sama sekali:
host pengembangan pernah mencapai 13 GB `logs`. Dua minggu cukup lama untuk
menyelidiki insiden dari akhir pekan dan cukup singkat agar tabel berhenti
menjadi hal terbesar di disk.

Retensi menghapus baris; retensi tidak mengecilkan ukuran berkas. Postgres menyimpan
halaman yang dibebaskan di dalam tabel dan menggunakannya kembali, sehingga tabel yang pernah besar
tetap besar di disk — `doctor` melaporkannya secara terpisah sebagai `db.bloated` dan memberi tahu Anda
untuk mengklaim ulang ruangnya dengan `VACUUM FULL` atau `pg_repack`. Tabel `logs` yang jauh lebih besar
daripada jumlah baris aktifnya berarti retensi bekerja dan ruangnya hanya belum
dikembalikan ke sistem.

Daemon menonaktifkan retensi (**off**) ketika kunci tersebut tidak ada dalam konfigurasi yang
diterimanya — nilai default yang keliru di dalam kolektor akan menghapus riwayat yang
tidak pernah diminta untuk dihapus. Konfigurasi yang dimuat dengan cara normal membawa nilai default
di atas; konfigurasi yang dirakit secara manual tidak.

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

| Field            | Tipe                                                                                                                                | Wajib    |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :------: |
| `name`           | `string`                                                                                                                            |    ✓     |
| `version`        | `string`                                                                                                                            |    ✓     |
| `processes`      | `IProcessEntry[]` — harus berisi ≥ 1                                                                                                |    ✓     |
| `requires`       | `IAppRequirements` *(usang; gunakan `omnitronConfig.infrastructure` di `config/default.json`)*                                      |          |
| `auth`           | Konfigurasi auth manager / JWT tingkat aplikasi                                                                                     |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |          |
| `omnitronConfig` | `OmnitronAppConfig` — infrastruktur deklaratif (database, redis, s3, layanan kustom)                                                |          |
| `env`            | `Record<string, string>`                                                                                                            |          |
| `cwd`            | `string`                                                                                                                            |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |          |

### `IProcessEntry` — inti dari `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Setiap entri menjadi tepat satu fork (atau sebuah pool berisi N fork saat
`instances > 1`).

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
  startupTimeout?: number;     // default 60_000 for bootstrap children (30_000 for classic script apps)
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  activation?:     'after-ready'; // defers activation via hooks.prepare until all workers & probes pass (single-instance only)
  hooks?:          /* same shape as IAppDefinition.hooks, plus prepare?: (app, signal) => Promise<PreparedOperation> */;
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

- `expose: true` — Omnitron menemukan metadata `@Service` secara otomatis
  dari proses ini dan mendaftarkan proxy ke dalam konteks Netron privat
  aplikasi. Pool menggunakan dispatch berbasis load-balance; singleton
  mengikuti child process-nya saat ini.
- `access: [...]` — daftar nama layanan Netron yang dibutuhkan proses ini.
  Bootstrap menyuntikkan proxy ke dalam DI di bawah
  `createToken('topology:{ServiceName}')`.

Nama layanan di-resolve dalam satu peluncuran aplikasi. Nama yang identik di
proyek atau stack lain bersifat independen; penyedia ganda di dalam satu
aplikasi akan menggagalkan startup. Lihat [isolasi layanan aplikasi](./topology.md#application-service-isolation).

`access` mendeklarasikan proxy saudara yang disuntikkan. Proses-proses dalam
satu aplikasi berbagi namespace layanan privatnya. Hal ini tidak menciptakan
isolasi OS atau otorisasi per metode di antara proses saudara tersebut.

#### Transpor {#transports}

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

`auth: false` menonaktifkan secara eksplisit; jika dihilangkan, mewarisi
autentikasi aplikasi.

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
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` tidak dibaca; setiap aplikasi mendapatkan basis datanya sendiri di dalam kontainer PostgreSQL bersama milik stack) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` tidak dibaca; setiap aplikasi berbagi kontainer Redis milik stack dengan indeks DB yang ditetapkan) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — kontainer kustom      |

`services` mengaktifkan kapabilitas bersama yang dihubungkan oleh daemon untuk
Anda, alih-alih infrastruktur yang diprovisikannya:

| Flag | Yang dihubungkan |
| ---- | ---------------- |
| `discovery` | Mendaftarkan aplikasi ke service discovery |
| `notifications` | Menghubungkan aplikasi ke basis data Redis notifikasi |
| `pricing` | Menyuntikkan `pricingRedis` — host, port, kata sandi, dan **indeks basis data Redis milik aplikasi pricing itu sendiri** — sehingga aplikasi ini dapat membaca data harga langsung di sumbernya alih-alih meminta melalui RPC |

`pricing` adalah flag yang penting untuk Anda ketahui keberadaannya: flag ini
bersifat lintas aplikasi berdasarkan desain, indeks basis datanya dialokasikan
oleh daemon alih-alih ditulis oleh Anda, dan tidak ada hal lain yang memberi
sebuah aplikasi koneksi ke dalam Redis milik aplikasi lain.

Omnitron membaca konfigurasi ini, memprovisi infrastruktur yang belum ada, dan
menyuntikkan variabel lingkungan yang telah di-resolve (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) ke dalam aplikasi saat startup. Aplikasi tidak pernah melakukan
hardcode alamat infrastruktur.

→ Referensi lengkap: [Infrastruktur](./infrastructure.md).

### Hook siklus hidup {#lifecycle-hooks}

`hooks` tingkat aplikasi dan tingkat proses memiliki bentuk yang sama:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  prepare?:      (app: any, signal: AbortSignal) => Promise<PreparedOperation>; // required when activation: 'after-ready'
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

Hook tingkat proses menimpa hook tingkat aplikasi. Gunakan `beforeStart` untuk
pemeriksaan kewajaran skema, `prepare` (dengan `activation: 'after-ready'` pada
proses single-instance, sebagai pengganti `afterStart`) untuk membatasi aktivasi
pada kesiapan worker dan probe yang terverifikasi (ketika ada proses yang
mendeklarasikan `activation`, `shutdown.timeout` default menjadi `15_000` ms /
`PREPARED_SHUTDOWN_MS`), `afterStart` untuk pemanasan cache, dan `onHealthCheck`
untuk menampilkan pemeriksaan kustom ke probe kesehatan. Kembalikan `checks`
bernama dengan nilai `message` yang dapat ditindaklanjuti: field sembarang
seperti `details` bukan bagian dari kontrak kesehatan proses. Daemon menjaga
nama pemeriksaan dan pesan untuk CLI maupun Console. Lihat [kesiapan domain](./diagnostics.md#domain-readiness).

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

Rute kustom berjalan berdampingan dengan layanan yang diekspos Netron pada
transpor HTTP yang sama.

## Konfigurasi daemon — `IDaemonConfig` (bukan project-config) {#daemon-config--idaemonconfig-not-project-config}

Konfigurasi daemon itu sendiri — path, port, peran, kluster, rahasia,
health-monitor — **tidak** berada di `omnitron.config.ts`. Nilai default
sudah tertanam di dalamnya (lihat [Daemon / default konfigurasi](./daemon.md#daemon-configuration)).
Simpan kebijakan instans yang didukung di `~/.omnitron/config.json` (atau
`OMNITRON_HOME` yang dipilih). Flag CLI dan variabel lingkungan hanya menimpa
pengaturan yang diekspos secara eksplisit. Ini adalah pengaturan startup, bukan
mutasi langsung saat berjalan.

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
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

Tiga pengaturan tingkat instans tambahan disimpan di `SavedDaemonConfig`
(`~/.omnitron/config.json`) alih-alih pada `IDaemonConfig` itu sendiri:
`webapp?: boolean` (apakah server Console dimulai secara otomatis),
`releaseStore?: ReleaseStoreConfig` (penyimpanan artifak yang kompatibel dengan
S3 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`),
dan `storageRoots?: StorageRootPolicy` (identitas sistem berkas lokal instans
yang disimpan oleh `omnitron storage roots`, awalnya dapat diisi melalui
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` dan
`OMNITRON_STORAGE_SCRATCH_ROOT`, serta tidak pernah digabungkan ke pengaturan
daemon yang terlihat melalui RPC).

### Kebijakan pencadangan basis data {#database-backup-policy}

Gabungkan field ini ke `config.json` daemon yang sudah ada, sambil menjaga
pengaturan lainnya dan izin berkas privatnya:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Nilainya berupa bilangan bulat positif dalam milidetik, paling banyak
`86400000` (24 jam). Jika dihilangkan, nilai yang dipilih adalah 30 menit.
Anggaran waktu yang sama mencakup setiap dump dan restore PostgreSQL lokal
atau Docker, termasuk stream, kompresi, dan publikasi berkas yang tahan lama.
Nilai yang tidak valid akan menolak startup sebelum RPC pencadangan dan jadwal
tersedia. Transfer objek S3 dan arsip Tor tidak menggunakan pengaturan ini.

Muat kebijakan yang diubah melalui restart terencana atau [penggantian backend](./backend-handoff.md)
yang telah ditinjau. Baca `databaseTimeoutMs` yang efektif dan proses terjadwal
terakhir dengan `omnitron backup schedules --json`. Batas waktu mencakup waktu
yang dihabiskan untuk menulis arsip yang terus bertumbuh. Saat kedaluwarsa,
diagnostik melaporkan fase dan byte arsip yang telah diproses. Untuk dump gzip,
hitungan ini adalah byte terkompresi. PostgreSQL melaporkan progres transfer
tidak terkompresi secara terpisah. Pastikan penyimpanan memiliki ruang untuk
keseluruhan arsip saat menaikkan anggaran waktu. SQL yang diterapkan sebelum
restore kedaluwarsa dapat tetap berada di dalam basis data. Lihat
[pencadangan dan pemulihan](./cli.md#backups).

#### Mengecualikan basis data lokal dari dump terjadwal {#scheduled-database-exclusions}

Sumber 0.4.13 menambahkan `backups.scheduledDatabaseExclusions` ke `config.json`
milik daemon. Atur nilainya ke daftar target `project/stack/database` yang
persis. Entri yang menyebutkan `project/stack` mencakup setiap basis data
PostgreSQL di stack tersebut pada host ini. Sebagai contoh, seorang developer
dapat mengecualikan cache yang dapat direproduksi dan lingkungan scratch sementara
jadwal per jam yang ada terus melindungi basis data lainnya.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Daftar yang dihilangkan atau kosong menyertakan setiap basis data yang memenuhi
syarat. Daemon menerapkan kebijakan tersebut saat startup pada proses terjadwal
`all`, `full`, dan basis data tunggal. Pencadangan control-plane, daemon-state,
dan sumber daya lainnya tetap mempertahankan cakupan normalnya. Setelah restart
yang ditinjau atau penggantian backend, `omnitron backup schedules --json`
menampilkan pengecualian yang dimuat, basis data yang dapat dijangkau yang
dicakupnya, serta pengecualian yang dicatat oleh setiap proses. Pencadangan dan
pemulihan manual tetap menggunakan asal basis data yang tercatat. Rotasi
terjadwal menyimpan arsip milik basis data yang dikecualikan. Rotasi juga
mempertahankan arsip yang lebih lama ketika asal yang tercatat dapat cocok
dengan suatu pengecualian. Basis data lainnya tetap mempertahankan rotasi
normalnya.

## DTO Runtime (dikembalikan oleh RPC) {#runtime-dtos-returned-by-rpc}

Bentuk-bentuk ini muncul dalam keluaran JSON `omnitron status` dan di dalam
data webapp.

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
  workspace?: string;
  release?:   unknown;
  generation?: string;
  watch?:      SourceWatchReading;   // build state, attempt, accepted & sanitized issue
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
  daemonMemory?: number;
  appsMemory?:   number;
  execution?:   unknown;
  build?:       unknown;
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

Didefinisikan di `src/config/types.ts` — rujuk ke berkas tersebut untuk bentuk
field yang persis (`AggregatedHealthDto.apps[name]` juga menyertakan
`observedAt` opsional). CLI dan webapp menggunakannya secara langsung melalui
`DaemonClient` yang bertipe.

## Validasi {#validation}

`defineSystem()` memvalidasi secara sinkron saat pemuatan modul menggunakan `validateProcessTopology`
(juga diekspor dari `@omnitron-dev/omnitron` dan `@omnitron-dev/omnitron/config`):

| Pemeriksaan                                   | Error yang Dilempar                             |
| --------------------------------------------- | ----------------------------------------------- |
| `name` tidak ada atau bukan string            | `DefineSystemError`                             |
| `processes` kosong                            | `DefineSystemError('At least one process must be defined')` |
| Deskriptor proses non-plain atau non-enumerable | `DefineSystemError` (`validateProcessTopology`) |
| Proses tanpa `name`                           | `DefineSystemError('Every process must have a name')` |
| Proses tanpa `module`                         | `DefineSystemError('Process X must have a module path')` |
| Nama proses duplikat                          | `DefineSystemError('Duplicate process name X')` |
| Port HTTP bukan integer 1–65535               | `DefineSystemError('Process X has invalid HTTP port N')` |
| Port WebSocket bukan integer 1–65535          | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Port HTTP/WS tetap dengan `instances > 1` atau alamat bind yang tumpang tindih (`0.0.0.0`, `[::]`, IPv6 terkanonisasi) | `DefineSystemError` (`validateProcessTopology`) |
| Batas auto-scaling tidak valid (harus memenuhi `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` dengan `instances > 1`, tidak memiliki `hooks.prepare`, atau digabungkan dengan `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` pada proses tanpa port HTTP/WS atau kebijakan yang tidak dapat diserialisasi | `DefineSystemError` (`validateRateLimits`) |

Konfigurasi yang tidak valid akan gagal saat `import('bootstrap.js')` — daemon
menampilkan error tersebut dan menandai aplikasi sebagai `errored`.

## Perilaku loader {#loader-behaviour}

`loadEcosystemConfig(cwd)` di `loader.ts` memeriksa `omnitron.config.ts`,
`omnitron.config.js`, dan `omnitron.config.mjs` **secara langsung di dalam `cwd`** — fungsi ini
tidak menelusuri direktori induk. Saat menjalankan `omnitron up`, resolusi akan memeriksa:

1. `--config <path>` secara eksplisit.
2. `--project <name>` secara eksplisit di registri proyek.
3. Proyek terdaftar yang cocok dengan `cwd` (`omnitron.config.ts` langsung di dalam `cwd`).
4. Proyek terdaftar pertama, lalu `loadEcosystemConfig(cwd)`.

Stack yang didefinisikan pengguna dan disimpan di `omnitron.stacks.json` pada direktori proyek akan
digabungkan di bawah deklarasi dari `omnitron.config.ts` (`config.stacks` mendapat
prioritas saat terjadi bentrok nama). `@omnitron-dev/omnitron/config` juga mengekspor
`createOmnitronConfigSchema(z)` (validator Zod untuk blok `omnitron` di
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION`, dan `DAEMON_SERVICE_ID`.

`cwd` pada `IEcosystemAppEntry` secara otomatis diisi dengan direktori dari
konfigurasi yang mendeklarasikan aplikasi — path relatif di dalam entri aplikasi
diselesaikan terhadap root proyek, bukan direktori kerja daemon.
Penimpaan secara manual jarang diperlukan.

## Struktur direktori yang direkomendasikan {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — artifak hasil kompilasi
  - `ingest/`
- `infra/`
  - `nginx/` — konfigurasi gateway (direferensikan oleh ecosystem.gateway)
- `package.json`
:::

## Anti-pattern {#anti-patterns}

- **Menaruh secret di `omnitron.config.ts`.** File ini di-commit ke repositori.
  Gunakan `omnitron secret set` dan baca melalui `process.env`
  di dalam aplikasi.
- **Mencampur `bootstrap` dan `script` pada aplikasi yang sama.** Pilih salah satu:
  `bootstrap` untuk kode baru, `script` hanya untuk aplikasi klasik
  lama.
- **Melakukan hardcode nomor port di seluruh stack.** Gunakan `portOffsets` agar
  lingkungan dev / staging dapat berjalan berdampingan pada satu host.
- **`instances > 1` tanpa `topology.expose`.** Worker dalam pool
  tidak terlihat oleh proses saudara tanpa `expose`. Tambahkan opsi tersebut atau
  hapus pool-nya.
- **`critical: true` di mana-mana.** Akibatnya, crash apa pun akan menghentikan
  daemon. Gunakan `critical` hanya untuk satu aplikasi yang ketidakhadirannya
  benar-benar membuat deployment tidak valid.
- **Mengedit `config/default.json` secara manual untuk menambahkan infrastruktur**
  alih-alih menggunakan `OmnitronAppConfig`. Skema tersebut
  divalidasi — pendekatan deklaratif adalah cara yang tepat.

## Kebijakan SSH interaktif {#interactive-ssh-policy}

`IDaemonConfig.terminal` menerima `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs`, dan `disconnectTimeoutMs` saat mengonstruksi atau menjalankan daemon secara terprogram (`DaemonStartOptions`). Opsi ini tidak dibaca dari `omnitron.config.ts`. Lihat [tabel kebijakan SSH dan nilai default](./terminal.md#session-lifetime-and-limits).


## Ekspor workspace file {#file-workspace-exports}

`files` di `~/.omnitron/config.json` mengonfigurasi akses file administrator per node; ini bukan pengaturan ekosistem proyek. Jika dihilangkan, sistem file `/` akan diekspos sesuai izin OS daemon. Atur `enabled: false` atau `roots: []` untuk menonaktifkan ekspor. Array `roots` eksplisit menggantikan nilai default dengan entri `{ id, label, path, readOnly? }`. Lihat [Workspace file](./files.md#configure-access-per-node) untuk contoh konfigurasi dan batasannya.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — apa yang digerakkan oleh konfigurasi ini
- [Daemon](./daemon.md) — konfigurasi dan siklus hidupnya sendiri
- [Orkestrator](./orchestrator.md) — bentuk `defineSystem` saat
  peluncuran
- [Infrastruktur](./infrastructure.md) — pembahasan mendalam `OmnitronAppConfig`
- [CLI](./cli.md) — perintah yang membaca konfigurasi ini
