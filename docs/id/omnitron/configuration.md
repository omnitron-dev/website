---
sidebar_position: 7
id: "id/omnitron/configuration"
slug: "/id/docs/omnitron/configuration"
title: "Konfigurasi"
description: "Setiap field dari omnitron.config.ts, defineEcosystem(), dan defineSystem()."
locale: "id"
canonicalId: "omnitron/configuration"
canonicalSha256: "231866d03fd7c92c"
---

# Konfigurasi {#configuration}

Satu repositori adalah satu [proyek dengan banyak stack](./projects.md). Gunakan konfigurasi
root untuk definisi aplikasi bersama; konfigurasi tambahan dapat menyumbangkan stack
bernama tanpa membuat proyek tambahan.

Omnitron digerakkan oleh dua file:

| File | Tujuan | Impor |
| ---- | ------ | ----- |
| `omnitron.config.ts` (root repo) | **Ecosystem** — aplikasi apa saja yang ada, stack, infrastruktur | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (per aplikasi) | **System** — proses apa saja yang dijalankan aplikasi | `defineSystem({ ... })` |

Ekosistem mengekspor data atau sebuah factory sebagai `default`; bootstrap mengekspor
definisi sistemnya. Loader ekosistem memeriksa direktori proyek yang dipilih untuk
`omnitron.config.ts`, lalu `.js`, lalu `.mjs`. File eksplisit dapat dipilih dengan
`loadEcosystemConfigFile`. Daemon membaca bootstrap masing-masing aplikasi saat peluncuran.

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

Supervisor, pemantauan, dan pencatatan log menggunakan nilai default masing-masing ketika bagian konfigurasinya dihilangkan.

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

`runtime` adalah fase default. Builder rilis biasa menyediakan `release`;
ia tidak perlu membaca token pada contoh tersebut. Aplikasi terpilih dalam contoh
tersebut tetap harus mendeklarasikan bootstrap, script, atau referensi rilis yang tepat. Input build
dan registrasi yang diimpor berpartisipasi dalam [admisi sumber](./releases.md).

Setiap pembacaan mengevaluasi file aktual beserta seluruh grafik impor native-nya di dalam
proses baru berumur pendek. Mengubah impor transitif akan berlaku pada reload berikutnya;
tidak ada cache ESM atau CommonJS yang dipertahankan dari pemilihan sebelumnya. TypeScript,
`import.meta.url`, `createRequire`, direktori kerja pemanggil, dan lingkungan saat ini
mempertahankan makna normalnya. Path aplikasi relatif selanjutnya ditambatkan ke direktori
konfigurasi; `cwd` absolut yang eksplisit tetap dipertahankan.

Factory mengembalikan objek deklaratif biasa, array, dan nilai primitif terhingga.
Nilai `undefined` opsional dipertahankan. Fungsi di dalam hasil, accessor,
instance kelas, siklus, symbol, dan nilai bigint ditolak alih-alih dihapus atau
dikoersi secara diam-diam. Letakkan hook siklus hidup yang dapat dieksekusi di `defineSystem`, bukan di
hasil ekosistem. Sebuah factory tidak boleh memulai layanan atau bergantung pada perubahan
`process.env` milik controller: prosesnya keluar setelah pembacaan selesai. Konfigurasi tetaplah
kode eksekusi tepercaya dengan akses sistem file dan jaringan; isolasi ini mengontrol
kesegaran dan masa hidup, bukan izin.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` memiliki default 60 detik dan menerima nilai positif
hingga sepuluh menit. Pembacaan definisi dan ekosistem menggunakan siklus hidup child yang sama:
pemanggil menunggu hasil dan keluarnya proses, batas waktu akan menghentikan pembaca, dan
pemutusan koneksi induk mengakhiri pembacaan asinkron yang tertunda. Output bersifat privat dan
dibatasi hingga 1 MiB; data yang dikembalikan dibatasi hingga 16 MiB. Kegagalan mempertahankan alasan
dan penyebab yang terbatasi serta tersensor kredensialnya. Output impor tidak mencemari JSON CLI.

### Field tingkat atas — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Field            | Tipe                                                       | Wajib | Default                              |
| ---------------- | ---------------------------------------------------------- | :---: | ------------------------------------ |
| `project`        | `string`                                                   |       | —                                    |
| `apps`           | `IEcosystemAppEntry[]`                                     |   ✓   | —                                    |
| `stacks`         | `Record<StackName, IStackConfig>`                          |       | —                                    |
| `infrastructure` | `InfrastructureConfig`                                     |       | —                                    |
| `gateway`        | `{ port?, configDir?, image? }`                            |       | port `8080`, image `openresty/openresty:alpine` |
| `supervision`    | `{ strategy, maxRestarts, window, backoff }`               |       | one_for_one / 5 / 60 000 ms / expo (opsional di `defineEcosystem`, terisi pada `IEcosystemConfig` yang di-resolve) |
| `monitoring`     | `{ healthCheck, metrics }`                                 |       | 15 detik / 5 detik (opsional di `defineEcosystem`, terisi pada `IEcosystemConfig` yang di-resolve) |
| `logging`        | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |       | info / 50 MB / 10 / true / 14 hari (opsional di `defineEcosystem`, terisi pada `IEcosystemConfig` yang di-resolve) |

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

| Field           | Tujuan                                                                   |
| --------------- | ------------------------------------------------------------------------ |
| `name`          | ID aplikasi unik — digunakan oleh setiap perintah CLI                    |
| `bootstrap`     | Path bootstrap sumber atau terkompilasi, relatif terhadap `cwd` atau absolut |
| `script`        | Path ke `main.ts` klasik (aplikasi proses tunggal lawas)                 |
| `enabled`       | `false` akan melewati aplikasi ini saat `startAll`                       |
| `critical`      | Crash melebihi `maxRestarts` akan menjatuhkan **daemon**                 |
| `dependsOn`     | Tunggu hingga aplikasi-aplikasi ini melaporkan kondisi sehat sebelum memulai aplikasi ini |
| `env`           | Env tingkat aplikasi yang digabungkan di atas env proses                 |
| `cwd`           | Basis untuk path relatif; otomatis ditetapkan ke direktori konfigurasi   |
| `restartPolicy` | Penimpaan per aplikasi untuk `supervision` ekosistem (termasuk `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) yang mengimpor artefak rilis produsen terverifikasi |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Titik masuk terkompilasi, titik masuk verifikasi khusus permintaan, dan root batas terpasang untuk aplikasi berbasis rilis |
| `startupTimeout`| Maksimum ms untuk jabat tangan kesiapan sebelum dianggap gagal (default: `60_000` ms untuk child bootstrap, `30_000` ms untuk aplikasi `script` klasik) |
| `watch`         | Pemantauan file mode pengembangan: string=direktori; konfigurasi lengkap; atau `false` |
| `staticCheckoutFiles` | Aset statis browser terlacak yang persis relatif terhadap cwd (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) pada aplikasi klasik `watch: false` yang memenuhi syarat untuk `omnitron sdk reattest` khusus checkout |

Sebuah entri ekosistem mendeskripsikan satu aplikasi. Deklarasikan jumlah replika pada
masing-masing entri proses `defineSystem` dengan `processes[].instances`; entri `script`
klasik memulai satu proses. Tidak ada penimpaan `instances` di tingkat aplikasi.
Pengali non-unit pada konfigurasi yang ada akan ditolak sebelum perubahan siklus hidup,
alih-alih memulai lebih sedikit proses dari yang diminta secara diam-diam.
Pengubahan ukuran pool runtime menggunakan `omnitron scale <app> <count> --process <pool>` dan
tidak menulis ulang topologi yang dideklarasikan.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` berisi 1–16 pemeriksaan bernama unik. `intervalMs` (1–300 detik,
default 5 detik) membatasi penggunaan ulang hasil; `timeoutMs` (100 ms–10 detik, default
3 detik) membatasi setiap pemeriksaan HTTP. Probe HTTP mendeklarasikan `url`, `expectedStatus`
berhasil yang bersifat opsional, dan `expect` opsional dengan 1–16 field skalar JSON yang tepat.
Satu probe heartbeat per aplikasi klasik mendeklarasikan `file` relatif terhadap `cwd`
dan `maxAgeMs` (1 detik–24 jam). Gabungkan beberapa pemeriksaan domain dalam laporan tersebut.
Aplikasi bootstrap melaporkan pekerjaan yang telah selesai melalui `hooks.onHealthCheck`.
Lihat [contoh kesiapan dan heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Watcher sistem berkas membandingkan segmen jalur secara utuh: `['test']` mengecualikan
direktori test; `['test/**']` bukan merupakan glob dan tidak cocok dengan segmen mana pun.
Nilai bawaan mencakup `node_modules`, `dist`, `.git`, dan direktori test. Perubahan sumber
bootstrap menggunakan graf impor kompiler, termasuk pustaka workspace. Lihat
[panduan pengembangan](./recipes.md) untuk kedua mode watcher tersebut.

Watch merupakan kebijakan aplikasi dalam sebuah owner bersama. Rilis yang terpasang
dikecualikan dari watcher maupun kompilasi sumber, bahkan ketika aplikasi lain
menggunakan mode pengembangan. Nilai `releaseRoot` miliknya menandai batas eksekusi yang
terpasang; tanda terima peluncuran dan pemeriksaan integritas tetap mengautentikasi
berkasnya. Jangan tambahkan `releaseRoot` ke entri sumber untuk melewati admisi rilis.

`watch: false` menekan pembangunan ulang dan restart otomatis untuk entri sumber;
restart eksplisit tetap mengompilasi sumber TypeScript-nya saat ini. Menonaktifkan watch
akan menunggu pembersihan watcher dan membatalkan restart otomatis yang antre. Mengaktifkannya
kembali akan merekonsiliasi perubahan yang dilakukan saat watch nonaktif, tanpa memerlukan
suntingan tambahan.

Jika sebuah aplikasi didefinisikan ulang secara eksplisit saat restart sudah dalam proses
menghentikannya, permintaan restart sebelumnya akan dibatalkan, termasuk definisi ulang yang
identik. Aplikasi tetap berhenti dengan definisinya saat ini; periksa aplikasi tersebut dan
jalankan secara eksplisit. Menonaktifkan watch global saja tetap membiarkan restart yang sudah
diizinkan selesai ketika definisi aplikasi tidak berubah.

Menghentikan dan melanjutkan stack yang terpasang akan mempertahankan rilis terverifikasinya
secara independen dari kebijakan watch ini. Jaminan ini memerlukan execution owner yang telah
diperbarui; memperbarui controller saja tidak dapat mengubah watcher yang sudah dimuat pada
owner yang lebih lama.

### `IStackConfig` {#istackconfig}

Sebuah stack membatasi cakupan suatu lingkungan di dalam proyek. Boot dan pemulihan otomatis
mengizinkan stack yang diaktifkan secara independen: ketersediaan Docker lokal tidak
membatasi pemasangan remote maupun stack yang menggunakan infrastruktur eksternal. Kegagalan
provisi tetap terikat pada stack yang terdampak, yang akan mencoba ulang dengan exponential
backoff miliknya sendiri dari satu hingga lima belas menit. Stack yang sedang berjalan dan
yang mengalami degradasi tetap berada di bawah supervisi aplikasi; pemulihan tidak
me-restart-nya secara keseluruhan.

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

| Bidang            | Efek                                                                                |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — host tunggal; `remote` — satu host remote; `cluster` — multi-node         |
| `infrastructureOwnership` | `stack` (bawaan) memiliki provisi/migrasi; `controller` adalah alokasi node non-pemilik yang dihasilkan otomatis; `external` menggunakan layanan yang sudah ada dan dikonfigurasi secara eksplisit |
| `managedOrigin`   | Ikatan proyek/stack sumber yang wajib untuk alokasi `controller`; tidak pernah disimpulkan dari basename proyek |
| `watch`           | Bawaan `true` untuk aplikasi sumber terkelola; nonaktifkan secara eksplisit bila diperlukan |
| `nodes`           | Untuk `remote`/`cluster`: daftar partisipan `IStackNode`                           |
| `infrastructure`  | Penimpaan `infrastructure` ekosistem per stack                                      |
| `settings`        | Prefiks kontainer, offset port, env, level log                                      |
| `apps`            | `'all'` atau daftar eksplisit — aplikasi ekosistem mana yang berjalan di stack ini  |
| `portRange`       | Alokasi port otomatis untuk layanan stack dalam rentang ini                         |
| `serviceOverrides`| Penimpaan per layanan dari infrastruktur yang dideklarasikan (mengarahkan ke host eksternal, dll.) |
| `capacity`        | `StackCapacity` opsional (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, serta `monthlyCostPerHost` opsional) yang digunakan oleh `omnitron topology capacity` dan admisi jeda deployment bergulir |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Penunjuk instalasi rilis terverifikasi lokal penerima (tidak pernah dikirim melalui RPC handoff) |

Mode non-pemilik hanya berlaku untuk alokasi aplikasi lokal. Mode ini mempertahankan pengaturan koneksi aplikasi yang eksplisit, menolak deklarasi infrastruktur tingkat stack dan `serviceOverrides`, serta mengabaikan nilai bawaan infrastruktur ekosistem yang mungkin milik stack lain. Penemuan kebutuhan tidak memberi otorisasi kepada node untuk membuat layanan pengganti atau menjalankan migrasinya. Lihat [kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership).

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

Setiap node remote menjalankan daemon omnitron-nya sendiri (biasanya sebagai
**slave**). Daemon master mengoordinasikan replikasi status melalui
layanan `OmnitronSync`.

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

Offset port memungkinkan Anda menjalankan stack `dev` dan `staging` secara
berdampingan pada host yang sama:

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

| Strategi        | Perilaku                                                           |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one`   | Me-restart hanya aplikasi yang crash; yang lain tetap berjalan     |
| `one_for_all`   | Me-restart semua aplikasi saat satu mengalami crash (restart stack atomik) |
| `rest_for_one`  | Me-restart aplikasi yang crash + setiap aplikasi yang dimulai setelahnya (perbaikan berantai) |

Nilai bawaan: `one_for_one` / `5` kali restart / jendela `60 000` ms /
exponential backoff `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Bidang                    | Efek                                            |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval`    | Seberapa sering probe dijalankan (bawaan 15 dtk) |
| `healthCheck.timeout`     | Batas waktu per probe (bawaan 5 dtk)            |
| `metrics.interval`        | Ritme pengambilan sampel (bawaan 5 dtk)         |
| `metrics.historyMaxAge`   | Durasi riwayat persisten (`7d` secara bawaan); Titan memvalidasi durasinya. Pada master terkelola dengan `storageRoots` virtual, `ControllerMetricsStorage` melindungi cadangan host dan menyesuaikan ritme arsip ([observabilitas](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention`       | Pengaturan numerik lama; tidak mengontrol penyimpanan persisten |
| `alertSink`               | Target pengiriman Netron opsional `{ app, service, method, host? }` untuk peringatan daemon |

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
`databaseRetentionDays` membatasi **tabel** — penyimpanan berbeda dengan mode
kegagalan yang berbeda, dan sebelum opsi ini ada, tabel tersebut tidak memiliki
batas sama sekali: host pengembangan mencapai 13 GB `logs`. Dua minggu cukup lama
untuk menyelidiki insiden dari akhir pekan dan cukup singkat agar tabel tersebut
tidak lagi menjadi hal terbesar di disk.

Retensi menghapus baris; ia tidak mengecilkan berkas. Postgres menyimpan halaman
yang dibebaskan di dalam tabel dan menggunakannya kembali, sehingga tabel yang
pernah besar akan tetap besar di disk — `doctor` melaporkannya secara terpisah
sebagai `db.bloated` dan meminta Anda mengklaim ulang ruangnya dengan `VACUUM FULL`
atau `pg_repack`. Tabel `logs` yang jauh lebih besar daripada jumlah baris aktifnya
berarti retensi bekerja dan ruangnya hanya belum dikembalikan.

Daemon menonaktifkan retensi (**off**) ketika kunci tersebut tidak ada dalam
konfigurasi yang diterimanya — nilai bawaan yang salah yang dipilih di dalam
kolektor akan menghapus riwayat yang tidak pernah diminta untuk dihapus.
Konfigurasi yang dimuat secara normal membawa nilai bawaan di atas; konfigurasi
yang dirakit secara manual tidak.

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
per stack — reverse proxy, mode pemeliharaan (dikendalikan dari Redis),
pembatasan laju (rate limiting), serta PoW captcha di masa mendatang.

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

### Bidang tingkat atas — `IAppDefinition` {#top-level-fields--iappdefinition}

| Bidang           | Tipe                                                                                                                                | Wajib |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :---: |
| `name`           | `string`                                                                                                                            |   ✓   |
| `version`        | `string`                                                                                                                            |   ✓   |
| `processes`      | `IProcessEntry[]` — harus berisi ≥ 1                                                                                                |   ✓   |
| `requires`       | `IAppRequirements` *(usang; gunakan `omnitronConfig.infrastructure` di `config/default.json`)*                                      |       |
| `auth`           | Konfigurasi auth manager / JWT tingkat aplikasi                                                                                     |       |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |       |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |       |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |       |
| `omnitronConfig` | `OmnitronAppConfig` — infrastruktur deklaratif (basis data, redis, s3, layanan kustom)                                              |       |
| `env`            | `Record<string, string>`                                                                                                            |       |
| `cwd`            | `string`                                                                                                                            |       |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |       |

### `IProcessEntry` — inti dari `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Setiap entri menjadi tepat satu fork (atau pool berisi N fork ketika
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
  dari proses ini dan mendaftarkan proksi di konteks Netron privat
  aplikasi. Pool menggunakan pengiriman yang diseimbangkan bebannya; singleton mengikuti
  proses anak yang sedang berjalan.
- `access: [...]` — daftar nama layanan Netron yang dibutuhkan proses
  ini. Bootstrap menyuntikkan proksi ke dalam DI di bawah
  `createToken('topology:{ServiceName}')`.

Nama layanan diresolusi dalam satu peluncuran aplikasi. Nama yang identik di proyek
atau stack lain bersifat independen; penyedia duplikat di dalam satu aplikasi akan
menggagalkan startup. Lihat [isolasi layanan aplikasi](./topology.md#application-service-isolation).

`access` mendeklarasikan proksi saudara (*sibling*) yang disuntikkan. Proses dalam satu aplikasi berbagi
namespace layanan privatnya. Hal ini tidak menciptakan isolasi OS atau otorisasi per metode
di antara proses saudara tersebut.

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
menambah / mengurangi worker berdasarkan target. `fixed` mempertahankan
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

| Bidang            | Tipe                                                          |
| ----------------- | ------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` tidak dibaca; setiap aplikasi mendapatkan basis datanya sendiri di kontainer PostgreSQL bersama milik stack) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` tidak dibaca; setiap aplikasi berbagi kontainer Redis milik stack dengan indeks DB yang ditetapkan) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — kontainer kustom      |

`services` mengaktifkan kapabilitas bersama yang dihubungkan oleh daemon untuk Anda,
bukan infrastruktur yang diprovisikannya:

| Flag | Yang dihubungkan |
| ---- | ------------- |
| `discovery` | Mendaftarkan aplikasi ke service discovery |
| `notifications` | Menghubungkan aplikasi ke basis data Redis notifikasi |
| `pricing` | Menyuntikkan `pricingRedis` — host, port, kata sandi, dan **indeks basis data Redis milik aplikasi pricing** — sehingga aplikasi ini dapat membaca data harga langsung di sumbernya alih-alih meminta melalui RPC |

`pricing` adalah satu hal yang penting untuk diketahui keberadaannya: layanan ini dirancang lintas aplikasi,
indeks basis datanya dialokasikan oleh daemon alih-alih ditulis oleh Anda, dan
tidak ada mekanisme lain yang memberi aplikasi koneksi ke Redis milik aplikasi lain.

Omnitron membaca pengaturan ini, memprovisi infrastruktur yang belum ada, dan
menyuntikkan variabel lingkungan yang telah diresolusi (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) ke dalam aplikasi saat startup. Aplikasi tidak pernah menuliskan
alamat infrastruktur secara *hardcode*.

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
pemeriksaan kewajaran skema, `prepare` (dengan `activation: 'after-ready'` pada proses instans
tunggal, sebagai pengganti `afterStart`) untuk menahan aktivasi hingga kesiapan worker dan probe
terverifikasi (ketika ada proses yang mendeklarasikan `activation`, `shutdown.timeout` default
menjadi `15_000` ms / `PREPARED_SHUTDOWN_MS`), `afterStart` untuk pengisian awal cache (*cache priming*),
dan `onHealthCheck` untuk menampilkan pemeriksaan kustom ke probe kesehatan. Kembalikan
`checks` bernama dengan nilai `message` yang dapat ditindaklanjuti: bidang arbitrer seperti `details`
bukan bagian dari kontrak kesehatan proses. Daemon mempertahankan nama pemeriksaan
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
transpor HTTP yang sama.

## Konfigurasi daemon — `IDaemonConfig` (bukan project-config) {#daemon-config--idaemonconfig-not-project-config}

Konfigurasi milik daemon sendiri — jalur, port, peran, kluster, rahasia,
pemantau kesehatan — **tidak** berada di `omnitron.config.ts`. Nilai default
tertanam langsung (lihat [Daemon / default konfigurasi](./daemon.md#daemon-configuration)).
Simpan kebijakan instans yang didukung di `~/.omnitron/config.json` (atau
`OMNITRON_HOME` yang dipilih). Flag CLI dan variabel lingkungan hanya menimpa pengaturan
yang diekspos secara eksplisit. Pengaturan ini berlaku saat startup, bukan mutasi langsung saat berjalan.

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
  cluster?:    { enabled, discovery?: 'postgres' | 'redis' | 'static', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? }; // intervalMs defaults to 60 000 ms in DEFAULT_DAEMON_CONFIG
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

Tiga pengaturan tambahan tingkat instans disimpan di `SavedDaemonConfig`
(`~/.omnitron/config.json`) alih-alih pada `IDaemonConfig` itu sendiri: `webapp?: boolean`
(apakah server Console dimulai secara otomatis), `releaseStore?: ReleaseStoreConfig`
(penyimpanan artefak yang kompatibel dengan S3 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`),
dan `storageRoots?: StorageRootPolicy` (identitas sistem berkas lokal instans yang disimpan oleh
`omnitron storage roots`, awalnya dapat diinisialisasi melalui `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT`, dan `OMNITRON_STORAGE_SCRATCH_ROOT`, tidak pernah digabungkan
ke dalam pengaturan daemon yang terlihat melalui RPC, serta mengaktifkan
[`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) pada
master terkelola saat dikonfigurasi dalam mode virtual).

### Kebijakan pencadangan basis data {#database-backup-policy}

Gabungkan bidang ini ke dalam `config.json` daemon yang sudah ada, sambil mempertahankan pengaturan
lain dan izin berkas privatnya:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Nilainya adalah bilangan bulat positif dalam milidetik, maksimal `86400000` (24 jam).
Jika dihilangkan, nilai yang dipilih adalah 30 menit. Anggaran waktu yang sama mencakup setiap proses dump
dan pemulihan PostgreSQL lokal maupun Docker, termasuk aliran data (*stream*), kompresi, dan publikasi berkas yang tahan lama. Nilai yang tidak valid akan menolak startup sebelum RPC pencadangan dan jadwal
tersedia. Transfer objek S3 dan arsip Tor tidak menggunakan pengaturan ini.

Muat kebijakan yang diubah melalui restart terencana atau
[penggantian backend](./backend-handoff.md) yang telah ditinjau. Baca `databaseTimeoutMs`
yang berlaku dan eksekusi terjadwal terakhir dengan
`omnitron backup schedules --json`. Batas waktu mencakup waktu yang dihabiskan untuk menulis
arsip yang terus bertambah ukurannya. Saat batas waktu habis, diagnostik melaporkan fase dan jumlah byte arsip
yang telah diproses. Untuk dump gzip, hitungan ini berupa byte terkompresi. PostgreSQL melaporkan
progres transfer tidak terkompresi secara terpisah. Pastikan penyimpanan memiliki ruang yang cukup untuk
seluruh arsip saat menaikkan anggaran waktu. SQL yang diterapkan sebelum pemulihan
melewati batas waktu dapat tetap berada di dalam basis data. Lihat [pencadangan dan pemulihan](./cli.md#backups).

#### Mengecualikan basis data lokal dari dump terjadwal {#scheduled-database-exclusions}

Sumber 0.4.13 menambahkan `backups.scheduledDatabaseExclusions` ke `config.json` milik
daemon. Atur ke daftar target
`project/stack/database` yang persis. Entri yang menyebutkan `project/stack` mencakup setiap
basis data PostgreSQL di stack tersebut pada host ini. Misalnya, pengembang dapat
mengecualikan cache yang dapat direproduksi ulang dan lingkungan sementara (*scratch*) sementara jadwal per jam
yang ada tetap melindungi basis data lainnya.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Daftar yang dihilangkan atau kosong menyertakan setiap basis data yang memenuhi syarat. Daemon menerapkan
kebijakan ini saat startup untuk eksekusi terjadwal `all`, `full`, dan basis data tunggal.
Pencadangan control-plane, daemon-state, dan sumber daya lainnya mempertahankan cakupan normalnya.
Setelah restart yang ditinjau atau penggantian backend, `omnitron backup schedules --json`
menampilkan pengecualian yang dimuat, basis data yang dapat dijangkau yang dicakupnya, dan pengecualian
yang dicatat oleh setiap eksekusi. Pencadangan dan pemulihan manual tetap menggunakan asal basis data
yang tercatat. Rotasi terjadwal mempertahankan arsip milik basis data yang dikecualikan. Rotasi ini
juga mempertahankan arsip yang lebih lama ketika asal yang tercatat dapat cocok dengan suatu pengecualian.
Basis data lainnya mempertahankan rotasi normalnya.

## DTO Runtime (dikembalikan oleh RPC) {#runtime-dtos-returned-by-rpc}

Bentuk data ini muncul dalam keluaran JSON `omnitron status` dan di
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
  workspace?: RuntimeStackScope | null; // { project: string; stack: string } | null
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

Didefinisikan di `src/config/types.ts` — lihat file tersebut untuk bentuk bidang
yang persis (`AggregatedHealthDto.apps[name]` juga menyertakan `observedAt` opsional). CLI dan aplikasi web mengonsumsinya secara langsung melalui
`DaemonClient` yang bertipe.

## Validasi {#validation}

`defineSystem()` melakukan validasi secara sinkron saat pemuatan modul menggunakan `validateProcessTopology`
(juga diekspor dari `@omnitron-dev/omnitron` dan `@omnitron-dev/omnitron/config`):

| Pemeriksaan                                   | Error yang Dilempar                             |
| --------------------------------------------- | ----------------------------------------------- |
| `name` tidak ada atau bukan string            | `DefineSystemError`                             |
| `processes` kosong                            | `DefineSystemError('At least one process must be defined')` |
| Deskriptor proses bukan objek plain atau non-enumerable | `DefineSystemError` (`validateProcessTopology`) |
| Proses tanpa `name`                           | `DefineSystemError('Every process must have a name')` |
| Proses tanpa `module`                         | `DefineSystemError('Process X must have a module path')` |
| Nama proses duplikat                          | `DefineSystemError('Duplicate process name X')` |
| Port HTTP bukan bilangan bulat 1–65535        | `DefineSystemError('Process X has invalid HTTP port N')` |
| Port WebSocket bukan bilangan bulat 1–65535   | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Port HTTP/WS tetap dengan `instances > 1` atau alamat bind yang tumpang tindih (`0.0.0.0`, `[::]`, IPv6 yang dikanonisasi) | `DefineSystemError` (`validateProcessTopology`) |
| Batas auto-scaling tidak valid (harus memenuhi `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` dengan `instances > 1`, tanpa `hooks.prepare`, atau digabungkan dengan `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` pada proses tanpa port HTTP/WS atau kebijakan yang tidak dapat diserialisasi | `DefineSystemError` (`validateRateLimits`) |

Konfigurasi yang tidak valid akan gagal saat `import('bootstrap.js')` — daemon
menampilkan error tersebut dan menandai aplikasi sebagai `errored`.

## Perilaku loader {#loader-behaviour}

`loadEcosystemConfig(cwd)` dalam `loader.ts` memeriksa `omnitron.config.ts`,
`omnitron.config.js`, dan `omnitron.config.mjs` **langsung di dalam `cwd`** — ia
tidak menelusuri direktori induk. Saat menjalankan `omnitron up`, resolusi memeriksa:

1. `--config <path>` secara eksplisit.
2. `--project <name>` secara eksplisit dalam registri proyek.
3. Proyek terdaftar yang cocok dengan `cwd` (`omnitron.config.ts` langsung di dalam `cwd`).
4. Proyek terdaftar pertama, lalu `loadEcosystemConfig(cwd)`.

Stack yang ditentukan pengguna dan disimpan dalam `omnitron.stacks.json` di direktori proyek
digabungkan di bawah deklarasi dari `omnitron.config.ts` (`config.stacks` diprioritaskan
jika terjadi bentrokan nama). `@omnitron-dev/omnitron/config` juga mengekspor
`createOmnitronConfigSchema(z)` (validator Zod untuk blok `omnitron` dalam
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION`, dan `DAEMON_SERVICE_ID`.

`cwd` pada `IEcosystemAppEntry` otomatis ditetapkan ke direktori tempat
konfigurasi yang mendeklarasikan aplikasi berada — path relatif di dalam entri
aplikasi diresolusi terhadap root proyek, bukan direktori kerja
daemon. Penggantian manual jarang diperlukan.

## Tata letak yang direkomendasikan {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — artefak terkompilasi
  - `ingest/`
- `infra/`
  - `nginx/` — konfigurasi gateway (direferensikan oleh ecosystem.gateway)
- `package.json`
:::

## Anti-pattern {#anti-patterns}

- **Menyimpan rahasia (secrets) di `omnitron.config.ts`.** File ini
  di-commit ke repositori. Gunakan `omnitron secret set` dan baca melalui `process.env`
  di dalam aplikasi.
- **Mencampur `bootstrap` dan `script` pada aplikasi yang sama.** Pilih salah satu:
  `bootstrap` untuk kode baru, `script` hanya untuk aplikasi klasik
  lawas.
- **Melakukan hardcode nomor port di seluruh stack.** Gunakan `portOffsets` agar
  lingkungan dev / staging dapat berjalan berdampingan di satu host.
- **`instances > 1` tanpa `topology.expose`.** Worker di dalam pool
  tidak terlihat oleh proses sejawat tanpa `expose`. Tambahkan opsi tersebut atau
  hapus pool-nya.
- **`critical: true` di mana-mana.** Akibatnya, crash apa pun akan menghentikan
  daemon. Khususkan `critical` untuk satu aplikasi yang ketiadaannya
  benar-benar membuat deployment tidak valid.
- **Mengedit `config/default.json` secara manual untuk menambahkan infrastruktur**
  alih-alih menggunakan `OmnitronAppConfig`. Skema ini
  tervalidasi — pendekatan deklaratif adalah jalur yang tepat.

## Kebijakan SSH interaktif {#interactive-ssh-policy}

`IDaemonConfig.terminal` menerima `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs`, dan `disconnectTimeoutMs` saat mengonstruksi atau memulai daemon secara terprogram (`DaemonStartOptions`). Properti ini tidak dibaca dari `omnitron.config.ts`. Lihat [tabel kebijakan SSH dan nilai default](./terminal.md#session-lifetime-and-limits).


## Ekspor ruang kerja file {#file-workspace-exports}

`files` di `~/.omnitron/config.json` mengonfigurasi akses file administrator per node; ini bukan pengaturan ekosistem proyek. Jika dihilangkan, sistem file `/` akan diekspos dalam batas izin OS daemon. Tetapkan `enabled: false` atau `roots: []` untuk menonaktifkan ekspor. Array `roots` eksplisit menggantikan default dengan entri `{ id, label, path, readOnly? }`. Lihat [Ruang kerja file](./files.md#configure-access-per-node) untuk contoh konfigurasi dan batasannya.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — apa yang digerakkan oleh konfigurasi ini
- [Daemon](./daemon.md) — konfigurasi dan siklus hidupnya sendiri
- [Orkestrator](./orchestrator.md) — apa yang dihasilkan `defineSystem`
  saat peluncuran
- [Infrastruktur](./infrastructure.md) — pendalaman `OmnitronAppConfig`
- [CLI](./cli.md) — perintah-perintah yang membaca konfigurasi ini
