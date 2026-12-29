---
sidebar_position: 7
id: "id/omnitron/configuration"
slug: "/id/docs/omnitron/configuration"
title: "Konfigurasi"
description: "Setiap bidang pada omnitron.config.ts, defineEcosystem(), dan defineSystem()."
locale: "id"
canonicalId: "omnitron/configuration"
canonicalSha256: "d5285bb2ba1846db"
---

# Konfigurasi {#configuration}

Satu repositori adalah satu [proyek dengan banyak stack](./projects.md). Gunakan konfigurasi
akar untuk definisi aplikasi bersama; konfigurasi tambahan dapat menyumbangkan
stack bernama tanpa membuat proyek tambahan.

Omnitron digerakkan oleh dua berkas:

| Berkas | Tujuan | Impor |
| ------ | ------ | ----- |
| `omnitron.config.ts` (akar repositori) | **Ecosystem** — aplikasi yang ada, stack, infrastruktur | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (per aplikasi) | **System** — proses yang dijalankan aplikasi | `defineSystem({ ... })` |

Ekosistem mengekspor data atau factory sebagai `default`; bootstrap mengekspor
definisi sistemnya. Pemuat ekosistem memeriksa direktori proyek yang dipilih untuk
`omnitron.config.ts`, lalu `.js`, lalu `.mjs`. Berkas eksplisit dapat dipilih dengan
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

Supervisor, pemantauan, dan pencatatan log menggunakan nilai default mereka ketika bagian konfigurasinya dihilangkan.

### Factory dan pembacaan konfigurasi baru {#factories-and-fresh-configuration-reads}

Sebuah factory asinkron dapat memisahkan input build dari rahasia runtime:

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

`runtime` adalah fase default. Pembuat rilis standar menyuplai `release`;
ia tidak perlu membaca token contoh tersebut. Aplikasi yang dipilih dalam contoh
tersebut tetap harus mendeklarasikan bootstrap, skrip, atau referensi rilis yang tepat.
Input build dan registrasi yang diimpor berpartisipasi dalam [admisi sumber](./releases.md).

Setiap pembacaan mengevaluasi berkas yang sebenarnya beserta graf impor native lengkapnya
dalam proses baru berumur pendek. Mengubah impor transitif akan berlaku pada pemuatan ulang
berikutnya; tidak ada cache ESM atau CommonJS yang tersimpan dari pemilihan sebelumnya.
TypeScript, `import.meta.url`, `createRequire`, direktori kerja pemanggil, dan lingkungan
saat ini mempertahankan makna normalnya. Jalur aplikasi relatif selanjutnya ditambatkan
ke direktori konfigurasi; `cwd` absolut yang eksplisit tetap dipertahankan.

Factory mengembalikan objek deklaratif biasa, array, dan nilai primitif berhingga.
Nilai `undefined` opsional tetap dipertahankan. Fungsi di dalam hasil, aksesor,
instans kelas, siklus, simbol, dan nilai bigint ditolak alih-alih dihapus atau
dikonversi secara diam-diam. Letakkan hook siklus hidup yang dapat dieksekusi di
`defineSystem`, bukan di hasil ekosistem. Sebuah factory tidak boleh memulai layanan
atau bergantung pada pengubahan `process.env` milik pengendali: prosesnya keluar setelah
pembacaan selesai. Konfigurasi tetap menjadi kode tepercaya yang dapat dieksekusi dengan
akses sistem berkas dan jaringan; isolasi ini mengontrol kesegaran dan masa pakai, bukan izin.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` memiliki default 60 detik dan menerima nilai positif
hingga sepuluh menit. Pembacaan definisi dan ekosistem menggunakan siklus hidup anak yang sama:
pemanggil menunggu hasil dan keluarnya proses, batas waktu akan menghentikan pembaca, dan
pemutusan koneksi induk mengakhiri pembacaan asinkron yang tertunda. Keluaran bersifat privat
dan dibatasi hingga 1 MiB; data yang dikembalikan dibatasi hingga 16 MiB. Kegagalan menyimpan
alasan dan penyebab yang dibatasi serta telah disensor kredensialnya. Keluaran impor tidak
mencemari JSON CLI.

### Bidang tingkat atas — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Bidang           | Tipe                                                       | Wajib | Default                              |
| ---------------- | ---------------------------------------------------------- | :---: | ------------------------------------ |
| `project`        | `string`                                                   |       | —                                    |
| `apps`           | `IEcosystemAppEntry[]`                                     |   ✓   | —                                    |
| `stacks`         | `Record<StackName, IStackConfig>`                          |       | —                                    |
| `infrastructure` | `InfrastructureConfig`                                     |       | —                                    |
| `gateway`        | `{ port?, configDir?, image? }`                            |       | port `8080`, image `openresty/openresty:alpine` |
| `supervision`    | `{ strategy, maxRestarts, window, backoff }`               |   ✓   | one_for_one / 5 / 60 000 ms / expo   |
| `monitoring`     | `{ healthCheck, metrics }`                                 |   ✓   | 15 detik / 5 detik                   |
| `logging`        | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |   ✓   | info / 50 MB / 10 / true / 14 hari   |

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
  readiness?:     AppReadinessConfig;
}
```

| Bidang          | Tujuan                                                                    |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | ID aplikasi unik — digunakan oleh setiap perintah CLI                     |
| `bootstrap`     | Jalur bootstrap sumber atau hasil kompilasi, relatif terhadap `cwd` atau absolut |
| `script`        | Jalur ke `main.ts` klasik (aplikasi proses tunggal lawas)                 |
| `enabled`       | `false` melewati aplikasi selama `startAll`                               |
| `critical`      | Crash yang melewati `maxRestarts` akan menghentikan **daemon**            |
| `dependsOn`     | Menunggu hingga aplikasi-aplikasi ini melaporkan sehat sebelum memulai aplikasi ini |
| `env`           | Variabel lingkungan tingkat aplikasi yang digabungkan di atas variabel lingkungan proses |
| `cwd`           | Basis untuk jalur relatif; otomatis ditetapkan ke direktori konfigurasi    |
| `restartPolicy` | Penimpaan `supervision` ekosistem per aplikasi (termasuk `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) yang mengimpor artefak rilis produsen terverifikasi |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Titik masuk terkompilasi, titik masuk verifikasi khusus permintaan, dan akar batas terpasang untuk aplikasi berbasis rilis |
| `startupTimeout`| Maksimum ms untuk jabat tangan siap sebelum dianggap gagal (default: `60_000` ms untuk proses anak bootstrap, `30_000` ms untuk aplikasi `script` klasik) |
| `watch`         | Pemantauan berkas mode pengembangan: string=direktori; konfigurasi lengkap; atau `false` |

Satu entri ekosistem mendeskripsikan satu aplikasi. Deklarasikan jumlah replika pada
masing-masing entri proses `defineSystem` dengan `processes[].instances`; entri `script`
klasik memulai satu proses. Tidak ada penimpaan `instances` di tingkat aplikasi.
Pengganda non-unit dalam konfigurasi yang sudah ada ditolak sebelum perubahan siklus hidup
alih-alih secara diam-diam memulai lebih sedikit proses daripada yang diminta.
Pengubahan ukuran pool saat runtime menggunakan `omnitron scale <app> <count> --process <pool>`
dan tidak menulis ulang topologi yang dideklarasikan.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` berisi 1–16 pemeriksaan bernama unik. `intervalMs` (1–300 detik,
default 5 detik) membatasi penggunaan ulang hasil; `timeoutMs` (100 ms–10 detik, default
3 detik) membatasi setiap pemeriksaan HTTP. Probe HTTP mendeklarasikan `url`, `expectedStatus`
opsional yang berhasil, dan `expect` opsional dengan 1–16 bidang skalar JSON yang tepat.
Satu probe heartbeat per aplikasi klasik mendeklarasikan `file` yang relatif terhadap `cwd`
dan `maxAgeMs` (1 detik–24 jam). Gabungkan beberapa pemeriksaan domain dalam laporan tersebut.
Aplikasi bootstrap melaporkan pekerjaan yang selesai melalui `hooks.onHealthCheck`.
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

Pemantau sistem berkas membandingkan segmen jalur secara utuh: `['test']` mengecualikan
direktori test; `['test/**']` bukan glob dan tidak cocok dengan segmen mana pun. Default
mencakup `node_modules`, `dist`, `.git`, dan direktori pengujian. Perubahan sumber bootstrap
menggunakan graf impor kompilator, termasuk pustaka workspace. Lihat
[resep pengembangan](./recipes.md) untuk kedua mode pemantau.

Pemantauan adalah kebijakan aplikasi dalam satu pemilik bersama. Rilis terpasang
dikecualikan dari kedua pemantau maupun kompilasi sumber, bahkan ketika aplikasi lain
menggunakan mode pengembangan. `releaseRoot` mereka menandai batas eksekusi terpasang;
tanda terima peluncuran dan pemeriksaan integritas tetap mengautentikasi berkasnya. Jangan
tambahkan `releaseRoot` ke entri sumber untuk melewati admisi rilis.

`watch: false` menekan pembangunan ulang dan mulai ulang otomatis untuk entri sumber;
mulai ulang eksplisit tetap mengompilasi sumber TypeScript terkininya. Menonaktifkan pemantauan
menunggu pelepasan pemantau dan membatalkan mulai ulang otomatis yang diantrekan. Mengaktifkannya
kembali merekonsiliasi perubahan yang dilakukan saat dinonaktifkan, tanpa memerlukan suntingan lain.

Jika suatu aplikasi didefinisikan ulang secara eksplisit saat mulai ulang sudah dalam proses
menghentikannya, permintaan mulai ulang sebelumnya akan dibatalkan, termasuk definisi ulang
yang identik. Aplikasi tetap berhenti dengan definisinya saat ini; periksa aplikasi tersebut
dan mulai secara eksplisit. Menonaktifkan pemantauan global saja tetap membiarkan mulai ulang
yang sudah diterima selesai apabila definisi aplikasinya tidak berubah.

Menghentikan dan melanjutkan stack terpasang tetap mempertahankan rilis terverifikasinya secara
independen dari kebijakan pemantauan ini. Jaminan ini memerlukan pemilik eksekusi yang telah
diperbarui; memperbarui pengendali saja tidak dapat mengubah pemantau yang sudah dimuat di
pemilik yang lebih lama.

### `IStackConfig` {#istackconfig}

Sebuah stack membatasi cakupan lingkungan dalam sebuah proyek. Boot dan pemulihan otomatis
menerima stack yang diaktifkan secara independen: ketersediaan Docker lokal tidak membatasi
penautan jarak jauh atau stack yang menggunakan infrastruktur eksternal. Kegagalan penyediaan
tetap melekat pada stack yang terdampak, yang mencoba lagi dengan backoff eksponensialnya sendiri
dari satu hingga lima belas menit. Stack yang berjalan dan terdegradasi tetap berada di bawah
supervisi aplikasi; pemulihan tidak memulai ulang mereka secara menyeluruh.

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

| Bidang                    | Efek                                                                              |
| ------------------------- | --------------------------------------------------------------------------------- |
| `type`                    | `local` — host tunggal; `remote` — satu host jarak jauh; `cluster` — multi-node   |
| `infrastructureOwnership` | `stack` (default) memiliki penyediaan/migrasi; `controller` adalah alokasi node non-pemilik yang dihasilkan; `external` menggunakan layanan yang sudah ada yang dikonfigurasi secara eksplisit |
| `managedOrigin`           | Pengikatan proyek/stack sumber yang wajib untuk alokasi `controller`; tidak pernah disimpulkan dari nama dasar proyek |
| `watch`                   | Default `true` untuk aplikasi sumber terkelola; nonaktifkan secara eksplisit bila diperlukan |
| `nodes`                   | Untuk `remote`/`cluster`: daftar peserta `IStackNode`                             |
| `infrastructure`          | Penimpaan `infrastructure` ekosistem per stack                                    |
| `settings`                | Prefiks kontainer, offset port, env, tingkat log                                  |
| `apps`                    | `'all'` atau daftar eksplisit — aplikasi ekosistem mana yang berjalan di stack ini |
| `portRange`               | Alokasikan port secara otomatis untuk layanan stack dalam rentang ini             |
| `serviceOverrides`        | Penimpaan per layanan dari infrastruktur yang dideklarasikan (mengarahkan ke host eksternal, dll.) |
| `release`                 | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`        | Penunjuk instalasi rilis terverifikasi lokal penerima (tidak pernah disuplai melalui RPC serah terima) |

Mode non-pemilik hanya berlaku untuk alokasi aplikasi lokal. Mode tersebut mempertahankan
pengaturan koneksi aplikasi eksplisit, menolak deklarasi infrastruktur tingkat stack dan
`serviceOverrides`, serta mengabaikan default infrastruktur ekosistem yang mungkin milik stack
lain. Penemuan kebutuhan tidak memberi otorisasi kepada node untuk membuat layanan pengganti
atau menjalankan migrasinya. Lihat [kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership).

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

Setiap node jarak jauh menjalankan daemon omnitron-nya sendiri (biasanya sebagai **slave**). Daemon master mengoordinasikan replikasi state melalui layanan `OmnitronSync`.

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

Offset port memungkinkan Anda menjalankan stack `dev` dan `staging` secara berdampingan di host yang sama:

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
| `one_for_all`   | Me-restart semua aplikasi ketika satu aplikasi crash (restart stack atomik)        |
| `rest_for_one`  | Me-restart aplikasi yang crash + setiap aplikasi yang dijalankan setelahnya (perbaikan berantai) |

Nilai default: `one_for_one` / `5` restart / jendela `60 000` ms /
backoff eksponensial `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Field                     | Efek                                                                                    |
| ------------------------- | --------------------------------------------------------------------------------------- |
| `healthCheck.interval`    | Seberapa sering probe dijalankan (default 15 detik)                                     |
| `healthCheck.timeout`     | Batas waktu per-probe (default 5 detik)                                                 |
| `metrics.interval`        | Ritme pengambilan sampel (default 5 detik)                                              |
| `metrics.historyMaxAge`   | Durasi riwayat persisten (`7d` secara default); Titan memvalidasi durasinya             |
| `metrics.retention`       | Pengaturan numerik lama; tidak mengontrol penyimpanan persisten                         |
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

`maxSize` dan `maxFiles` membatasi **file** yang dirotasi di disk.
`databaseRetentionDays` membatasi **tabel** — penyimpanan yang berbeda dengan
mode kegagalan yang berbeda pula, dan sebelum opsi ini ada, tabel tersebut tidak
memiliki batas sama sekali: host pengembangan mencapai 13 GB untuk `logs`. Dua minggu
cukup lama untuk menginvestigasi insiden dari akhir pekan dan cukup singkat sehingga
tabel tidak lagi menjadi bagian terbesar di disk.

Retensi menghapus baris; ia tidak mengecilkan ukuran file. Postgres menyimpan
halaman yang telah dibebaskan di dalam tabel dan menggunakannya kembali, sehingga
tabel yang pernah besar tetap berukuran besar di disk — `doctor` melaporkannya
secara terpisah sebagai `db.bloated` dan memberi tahu Anda untuk mengklaim ulang
ruangnya dengan `VACUUM FULL` atau `pg_repack`. Tabel `logs` yang jauh lebih besar
daripada jumlah baris aktifnya berarti retensi bekerja dan ruangnya hanya belum
dikembalikan.

Daemon **menonaktifkan** retensi ketika kunci tersebut tidak ada dari konfigurasi
yang diterimanya — nilai default yang salah dipilih di dalam collector akan
menghapus riwayat yang tidak diminta siapa pun untuk dihapus. Konfigurasi yang
dimuat dengan cara normal membawa nilai default di atas; konfigurasi yang dirakit
secara manual tidak.

Override per-aplikasi berada di `IAppDefinition.observability.logging`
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
per stack — reverse proxy, mode pemeliharaan (digerakkan dari Redis),
pembatasan laju (rate limiting), PoW captcha di masa mendatang.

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
| `auth`           | Konfigurasi manajer auth / JWT tingkat aplikasi                                                                                     |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |          |
| `omnitronConfig` | `OmnitronAppConfig` — infrastruktur deklaratif (database, redis, s3, layanan kustom)                                                |          |
| `env`            | `Record<string, string>`                                                                                                            |          |
| `cwd`            | `string`                                                                                                                            |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |          |

### `IProcessEntry` — inti dari `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Setiap entri menjadi tepat satu fork (atau kumpulan N fork ketika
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

- `expose: true` — Omnitron menemukan metadata `@Service` secara otomatis
  dari proses ini dan mendaftarkan proxy dalam konteks Netron privat aplikasi.
  Pool menggunakan pengiriman terimbang beban (load-balanced dispatch); singleton
  mengikuti proses anak yang sedang aktif.
- `access: [...]` — daftar nama layanan Netron yang dibutuhkan proses ini.
  Bootstrap menyuntikkan proxy ke DI di bawah
  `createToken('topology:{ServiceName}')`.

Nama layanan diresolusi dalam satu peluncuran aplikasi. Nama yang identik di proyek
atau stack lain bersifat independen; penyedia duplikat di dalam satu aplikasi akan
menggagalkan startup. Lihat [isolasi layanan aplikasi](./topology.md#application-service-isolation).

`access` mendeklarasikan proxy saudara (sibling) yang disuntikkan. Proses dalam
satu aplikasi berbagi namespace layanan privatnya. Ini tidak menciptakan isolasi
OS atau otorisasi per-metode di antara saudara tersebut.

#### Transportasi {#transports}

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
menambah / menghapus worker berdasarkan target. `fixed` menjaga jumlah
`instances` yang dideklarasikan terlepas dari beban.

#### Auth per-proses {#per-process-auth}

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

`auth: false` menonaktifkan secara eksplisit; jika dihilangkan akan mewarisi
auth aplikasi.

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
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` tidak dibaca; setiap aplikasi mendapatkan database-nya sendiri di kontainer PostgreSQL bersama milik stack) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` tidak dibaca; setiap aplikasi berbagi kontainer Redis milik stack dengan indeks DB yang ditetapkan) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — kontainer kustom      |

`services` mengaktifkan kemampuan bersama yang dihubungkan daemon untuk Anda,
alih-alih infrastruktur yang disediakannya:

| Flag | Apa yang dihubungkan |
| ---- | ------------- |
| `discovery` | Mendaftarkan aplikasi ke service discovery |
| `notifications` | Menghubungkan aplikasi ke database Redis notifikasi |
| `pricing` | Menyuntikkan `pricingRedis` — host, port, password, dan **indeks database Redis milik aplikasi pricing sendiri** — sehingga aplikasi ini dapat membaca data harga langsung di sumbernya alih-alih meminta melalui RPC |

`pricing` adalah opsi yang perlu diketahui keberadaannya: secara desain ia bersifat
lintas aplikasi, indeks database dialokasikan oleh daemon alih-alih ditulis oleh Anda,
dan tidak ada mekanisme lain yang memberi aplikasi koneksi ke Redis milik aplikasi lain.

Omnitron membaca pengaturan ini, menyediakan infrastruktur yang belum ada, dan
menyuntikkan variabel lingkungan yang telah diresolusi (`DATABASE_URL`, `REDIS_URL`,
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
pemeriksaan kewajaran skema, `afterStart` untuk pemanasan cache (cache priming),
`onHealthCheck` untuk menampilkan pemeriksaan kustom ke probe kesehatan. Kembalikan
`checks` bernama dengan nilai `message` yang dapat ditindaklanjuti: field sembarang
seperti `details` bukan bagian dari kontrak kesehatan proses. Daemon mempertahankan
nama dan pesan pemeriksaan untuk CLI dan Console. Lihat [kesiapan domain](./diagnostics.md#domain-readiness).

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

Konfigurasi daemon itu sendiri — jalur, port, peran, klaster, rahasia,
pemantau kesehatan — **tidak** berada di `omnitron.config.ts`. Nilai bawaannya
sudah tertanam di dalamnya (lihat [Daemon / default konfigurasi](./daemon.md#daemon-configuration)).
Simpan kebijakan instans yang didukung di `~/.omnitron/config.json` (atau
`OMNITRON_HOME` yang dipilih). Flag CLI dan variabel lingkungan hanya menimpa pengaturan
yang diekspos secara eksplisit. Pengaturan ini berlaku saat startup, bukan mutasi langsung saat runtime.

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

Dua pengaturan tingkat instans tambahan disimpan di `SavedDaemonConfig`
(`~/.omnitron/config.json`) alih-alih pada `IDaemonConfig` itu sendiri: `webapp?: boolean`
(apakah server Console dimulai secara otomatis) dan `releaseStore?: ReleaseStoreConfig`
(penyimpanan artefak yang kompatibel dengan S3 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`).

### Kebijakan pencadangan basis data {#database-backup-policy}

Gabungkan bidang ini ke dalam `config.json` daemon yang sudah ada, dengan mempertahankan
pengaturan lainnya dan izin file privat:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Nilainya berupa bilangan bulat positif dalam milidetik, maksimal `86400000` (24 jam).
Jika dihilangkan, nilai 30 menit yang dipilih. Batas waktu yang sama mencakup setiap dump
dan pemulihan PostgreSQL lokal maupun Docker, termasuk aliran data, kompresi, dan publikasi
file yang tahan lama. Nilai yang tidak valid akan menolak proses startup sebelum RPC pencadangan dan jadwal
tersedia. Transfer objek S3 dan arsip Tor tidak menggunakan pengaturan ini.

Muat kebijakan yang diubah melalui mulai ulang terencana atau
[penggantian backend](./backend-handoff.md) yang telah ditinjau. Baca nilai efektif
`databaseTimeoutMs` dan eksekusi terjadwal terakhir dengan
`omnitron backup schedules --json`. Batas waktu mencakup waktu yang dihabiskan untuk menulis
arsip yang terus bertambah. Saat kedaluwarsa, diagnostik melaporkan fase dan jumlah byte arsip
yang telah diproses. Untuk dump gzip, hitungan ini adalah byte terkompresi. PostgreSQL melaporkan
progres transfer tak terkompresi secara terpisah. Pastikan penyimpanan memiliki ruang yang cukup untuk
seluruh arsip saat menaikkan batas waktu. SQL yang diterapkan sebelum pemulihan
kedaluwarsa dapat tetap berada di basis data. Lihat [pencadangan dan pemulihan](./cli.md#backups).

#### Kecualikan basis data lokal dari dump terjadwal {#scheduled-database-exclusions}

Sumber 0.4.13 menambahkan `backups.scheduledDatabaseExclusions` ke dalam `config.json`
daemon. Atur nilainya ke daftar target
`project/stack/database` yang tepat. Entri yang menyebutkan `project/stack` mencakup setiap
basis data PostgreSQL di stack tersebut pada host ini. Sebagai contoh, pengembang dapat
mengecualikan cache yang dapat direproduksi ulang dan lingkungan sementara sementara jadwal per jam yang ada
tetap melindungi basis data lainnya.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Daftar yang dihilangkan atau kosong menyertakan setiap basis data yang memenuhi syarat. Daemon menerapkan
kebijakan tersebut saat startup ke eksekusi terjadwal `all`, `full`, dan basis data tunggal.
Pencadangan control-plane, status daemon, dan sumber daya lainnya tetap menggunakan cakupan normalnya.
Setelah mulai ulang yang ditinjau atau penggantian backend, `omnitron backup schedules --json`
menampilkan pengecualian yang dimuat, basis data yang dapat dijangkau yang tercakup olehnya, dan pengecualian
yang dicatat oleh setiap eksekusi. Pencadangan dan pemulihan manual tetap menggunakan asal basis data yang
tercatat. Rotasi terjadwal menyimpan arsip milik basis data yang dikecualikan. Rotasi ini
juga mempertahankan arsip lama ketika asal yang tercatat cocok dengan suatu pengecualian.
Basis data lainnya tetap mengikuti rotasi normalnya.

## DTO runtime (dikembalikan oleh RPC) {#runtime-dtos-returned-by-rpc}

Bentuk struktur ini muncul dalam output JSON `omnitron status` dan di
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
  workspace?: string;
  release?:   unknown;
  generation?: string;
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

Didefinisikan di `src/config/types.ts` — rujuk file tersebut untuk bentuk
bidang yang tepat. CLI dan aplikasi web mengonsumsinya secara langsung melalui
`DaemonClient` yang bertipe.

## Validasi {#validation}

`defineSystem()` memvalidasi secara sinkron saat pemuatan modul:

| Pemeriksaan | Melempar |
| --------------------------------------------- | ----------------------------------------------- |
| `name` tidak ada atau bukan string | `DefineSystemError` |
| `processes` kosong | `DefineSystemError('At least one process must be defined')` |
| Proses tanpa `name` | `DefineSystemError('Every process must have a name')` |
| Proses tanpa `module` | `DefineSystemError('Process X must have a module path')` |
| Nama proses duplikat | `DefineSystemError('Duplicate process name X')` |
| Port HTTP bukan bilangan bulat 1–65535 | `DefineSystemError('Process X has invalid HTTP port N')` |
| Port WebSocket bukan bilangan bulat 1–65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| `rateLimit` pada proses tanpa port HTTP/WS atau kebijakan tidak dapat diserialisasi | `DefineSystemError` (`validateRateLimits`) |

Konfigurasi yang tidak valid gagal saat `import('bootstrap.js')` — daemon
memunculkan galat dan menandai aplikasi sebagai `errored`.

## Perilaku pemuat {#loader-behaviour}

`loadEcosystemConfig(cwd)` di `loader.ts` memeriksa `omnitron.config.ts`,
`omnitron.config.js`, dan `omnitron.config.mjs` **langsung di dalam `cwd`** — fungsi ini
tidak menelusuri direktori induk. Saat menjalankan `omnitron up`, resolusi memeriksa:

1. `--config <path>` secara eksplisit.
2. `--project <name>` secara eksplisit di registri proyek.
3. Proyek terdaftar yang cocok dengan `cwd` (`omnitron.config.ts` langsung di dalam `cwd`).
4. Proyek terdaftar pertama, lalu `loadEcosystemConfig(cwd)`.

Stack yang ditentukan pengguna dan disimpan di `omnitron.stacks.json` dalam direktori proyek
digabungkan di bawah deklarasi dari `omnitron.config.ts` (`config.stacks` mengambil
prioritas jika terjadi tabrakan nama). `@omnitron-dev/omnitron/config` juga mengekspor
`createOmnitronConfigSchema(z)` (validator Zod untuk blok `omnitron` di
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION`, dan `DAEMON_SERVICE_ID`.

`cwd` pada `IEcosystemAppEntry` secara otomatis ditandai ke direktori tempat
konfigurasi mendeklarasikan aplikasi — jalur relatif di dalam entri aplikasi
diselesaikan terhadap root proyek, bukan direktori kerja daemon.
Penimpaan manual jarang diperlukan.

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
  - `nginx/` — konfigurasi gateway (dirujuk oleh ecosystem.gateway)
- `package.json`
:::

## Anti-pola {#anti-patterns}

- **Menaruh rahasia di `omnitron.config.ts`.** File tersebut
  di-commit ke repositori. Gunakan `omnitron secret set` dan baca melalui `process.env`
  di dalam aplikasi.
- **Mencampur `bootstrap` dan `script` pada aplikasi yang sama.** Pilih satu:
  `bootstrap` untuk kode baru, `script` hanya untuk aplikasi klasik
  lama.
- **Menuliskan nomor port secara hardcode di berbagai stack.** Gunakan `portOffsets` agar
  dev / staging dapat berjalan berdampingan pada satu host.
- **`instances > 1` tanpa `topology.expose`.** Worker dalam pool
  tidak terlihat oleh sesamanya tanpa `expose`. Tambahkan itu atau
  hapus pool tersebut.
- **`critical: true` di mana-mana.** Setiap crash akan membuat
  daemon mati. Cadangkan `critical` hanya untuk satu aplikasi yang ketiadaannya
  benar-benar membatalkan deployment.
- **Mengedit `config/default.json` secara manual untuk menambahkan infrastruktur**
  alih-alih menggunakan `OmnitronAppConfig`. Skemanya sudah
  divalidasi — pendekatan deklaratif adalah cara yang tepat.

## Kebijakan SSH interaktif {#interactive-ssh-policy}

`IDaemonConfig.terminal` menerima `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs`, dan `disconnectTimeoutMs` saat membangun atau memulai daemon secara terprogram (`DaemonStartOptions`). Nilai ini tidak dibaca dari `omnitron.config.ts`. Lihat [tabel kebijakan SSH dan nilai bawaannya](./terminal.md#session-lifetime-and-limits).


## Ekspor ruang kerja file {#file-workspace-exports}

`files` di `~/.omnitron/config.json` mengonfigurasi akses file administrator per node; ini bukan pengaturan ekosistem proyek. Jika dihilangkan, sistem file `/` diekspos dalam batas izin OS daemon. Atur `enabled: false` atau `roots: []` untuk menonaktifkan ekspor. Array `roots` eksplisit menggantikan nilai bawaan dengan entri `{ id, label, path, readOnly? }`. Lihat [Ruang kerja file](./files.md#configure-access-per-node) untuk contoh konfigurasi dan batasannya.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — apa yang digerakkan oleh konfigurasi ini
- [Daemon](./daemon.md) — konfigurasi sendiri dan siklus hidup
- [Orkestrator](./orchestrator.md) — wujud `defineSystem` saat peluncuran
- [Infrastruktur](./infrastructure.md) — pembahasan mendalam `OmnitronAppConfig`
- [CLI](./cli.md) — perintah yang membaca konfigurasi ini
