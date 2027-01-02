---
sidebar_position: 7
id: "id/omnitron/configuration"
slug: "/id/docs/omnitron/configuration"
title: "Konfigurasi"
description: "Setiap field dari omnitron.config.ts, defineEcosystem(), defineSystem()."
locale: "id"
canonicalId: "omnitron/configuration"
canonicalSha256: "1ccc3c62490236fa"
---

# Konfigurasi {#configuration}

Satu repositori adalah satu [proyek dengan banyak stack](./projects.md). Gunakan konfigurasi root untuk definisi aplikasi bersama; konfigurasi tambahan dapat menyumbangkan stack bernama tanpa membuat proyek tambahan.

Omnitron dikendalikan oleh dua file:

| File | Tujuan | Impor |
| ---- | ------ | ----- |
| `omnitron.config.ts` (root repo) | **Ekosistem** — aplikasi apa yang ada, stack, infrastruktur | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (per aplikasi) | **Sistem** — proses apa yang dijalankan oleh aplikasi | `defineSystem({ ... })` |

Ekosistem mengekspor data atau sebuah factory sebagai `default`; bootstrap mengekspor definisi sistemnya. Loader ekosistem memeriksa direktori proyek yang dipilih untuk `omnitron.config.ts`, lalu `.js`, lalu `.mjs`. File eksplisit dapat dipilih dengan `loadEcosystemConfigFile`. Daemon membaca bootstrap setiap aplikasi saat peluncuran.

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

Supervisor, pemantauan (monitoring), dan logging menggunakan nilai default masing-masing ketika bagian konfigurasinya dihilangkan.

### Factory dan pembacaan konfigurasi baru {#factories-and-fresh-configuration-reads}

Sebuah async factory dapat memisahkan input build dari rahasia (secret) runtime:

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

`runtime` adalah fase default. Builder rilis biasa menyediakan `release`; builder tersebut tidak perlu membaca token pada contoh tersebut. Aplikasi terpilih pada contoh tersebut tetap harus mendeklarasikan bootstrap, script, atau referensi rilis yang pasti. Input build dan registrasi yang diimpor berpartisipasi dalam [admisi sumber](./releases.md).

Setiap pembacaan mengevaluasi file aktual dan graf impor native lengkapnya di dalam proses baru yang berumur pendek. Mengubah impor transitif langsung berlaku pada muat ulang berikutnya; tidak ada cache ESM atau CommonJS yang dipertahankan dari pemilihan sebelumnya. TypeScript, `import.meta.url`, `createRequire`, direktori kerja pemanggil, dan environment saat ini tetap mempertahankan arti normalnya. Path aplikasi relatif selanjutnya ditambatkan ke direktori konfigurasi; `cwd` absolut yang eksplisit tetap dipertahankan.

Factory mengembalikan objek deklaratif biasa, array, dan nilai primitif berhingga. Nilai `undefined` opsional tetap dipertahankan. Fungsi di dalam hasil, accessor, instance kelas, siklus (cycle), symbol, dan nilai bigint akan ditolak alih-alih dihapus atau dipaksa konversinya secara diam-diam. Letakkan hook siklus hidup (lifecycle) yang dapat dieksekusi di `defineSystem`, bukan di hasil ekosistem. Factory tidak boleh memulai layanan atau bergantung pada pengubahan `process.env` milik controller: prosesnya akan keluar setelah pembacaan selesai. Konfigurasi tetap berupa kode eksekusi tepercaya dengan akses sistem file dan jaringan; isolasi ini mengontrol kesegaran (freshness) dan masa hidup, bukan izin.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` memiliki nilai default 60 detik dan menerima nilai positif hingga sepuluh menit. Pembacaan definisi dan ekosistem menggunakan siklus hidup child yang sama: pemanggil menunggu hasil dan keluarnya proses, batas waktu (deadline) menghentikan paksa pembaca, dan pemutusan koneksi parent mengakhiri pembacaan asinkron yang tertunda. Output bersifat privat dan dibatasi hingga 1 MiB; data yang dikembalikan dibatasi hingga 16 MiB. Kegagalan menyimpan alasan dan penyebab yang dibatasi ukurannya serta telah disensor kredensialnya. Output impor tidak mencemari JSON CLI.

### Field tingkat atas — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Field          | Tipe                                                       | Wajib    | Default                              |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`      | `string`                                                   |          | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |          | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |          | port `8080`, image `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |          | one_for_one / 5 / 60 000 ms / expo (opsional di `defineEcosystem`, terisi pada `IEcosystemConfig` yang telah di-resolve) |
| `monitoring`   | `{ healthCheck, metrics }`                                 |          | 15 detik / 5 detik (opsional di `defineEcosystem`, terisi pada `IEcosystemConfig` yang telah di-resolve) |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |          | info / 50 MB / 10 / true / 14 hari (opsional di `defineEcosystem`, terisi pada `IEcosystemConfig` yang telah di-resolve) |

`StackName` adalah `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Setiap entri di `apps[]`:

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
  internalServices?: InternalServicePlan; // owner-generated internal-group launch pins; forbidden in project input
}
```

| Field           | Tujuan                                                                    |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | ID aplikasi unik — digunakan oleh setiap perintah CLI                     |
| `bootstrap`     | Path bootstrap sumber atau terkompilasi, relatif terhadap `cwd` atau absolut |
| `script`        | Path ke `main.ts` klasik (aplikasi proses tunggal lawas)                  |
| `enabled`       | `false` dilewati selama `startAll`                                        |
| `critical`      | Crash yang melampaui `maxRestarts` akan menjatuhkan **daemon**            |
| `dependsOn`     | Menunggu hingga aplikasi-aplikasi ini melaporkan kondisi sehat sebelum memulai aplikasi ini |
| `env`           | Variabel env tingkat aplikasi yang digabungkan di atas env proses         |
| `cwd`           | Basis untuk path relatif; otomatis ditandai ke direktori konfigurasi      |
| `restartPolicy` | Penimpaan per aplikasi untuk `supervision` ekosistem (termasuk `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) yang mengimpor artifak rilis produsen terverifikasi |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Entry point terkompilasi, entri verifikasi khusus permintaan (request-only), dan root batas terpasang untuk aplikasi berbasis rilis |
| `startupTimeout`| Maksimum ms untuk handshake siap (ready) sebelum dianggap gagal (default: `60_000` ms untuk child bootstrap, `30_000` ms untuk aplikasi `script` klasik) |
| `watch`         | Pemantauan file mode dev: string=direktori; konfigurasi lengkap; atau `false` |
| `staticCheckoutFiles` | Aset statis browser terlacak yang persis relatif terhadap `cwd` (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) pada aplikasi `watch: false` klasik yang memenuhi syarat untuk `omnitron sdk reattest` khusus checkout |
| `internalServices` | `InternalServicePlan` yang dibuat oleh owner yang membawa metadata kontainer dan endpoint jaringan terisolasi yang disematkan (pinned) untuk worker terpasang; ditolak jika disuplai di dalam konfigurasi proyek |

Satu entri ekosistem mendeskripsikan satu aplikasi. Deklarasikan jumlah replika pada masing-masing entri proses `defineSystem` dengan `processes[].instances`; entri `script` klasik memulai satu proses. Tidak ada penimpaan `instances` di tingkat aplikasi. Pengali bukan satuan (non-unit multiplier) dalam konfigurasi yang ada akan ditolak sebelum perubahan siklus hidup alih-alih memulai proses lebih sedikit dari yang diminta secara diam-diam. Pengubahan ukuran pool runtime menggunakan `omnitron scale <app> <count> --process <pool>` dan tidak menulis ulang topologi yang dideklarasikan.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` berisi 1–16 pemeriksaan dengan nama unik. `intervalMs` (1–300 detik,
default 5 detik) membatasi penggunaan ulang hasil; `timeoutMs` (100 ms–10 detik,
default 3 detik) membatasi setiap pemeriksaan HTTP. Probe HTTP mendeklarasikan
`url`, `expectedStatus` opsional untuk status berhasil, dan `expect` opsional
dengan 1–16 bidang skalar JSON yang persis. Satu probe heartbeat per aplikasi
klasik mendeklarasikan `file` relatif terhadap `cwd` dan `maxAgeMs` (1 detik–24 jam).
Gabungkan beberapa pemeriksaan domain dalam laporan tersebut. Aplikasi bootstrap
melaporkan pekerjaan yang selesai melalui `hooks.onHealthCheck`. Lihat
[contoh readiness dan heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Watcher sistem berkas membandingkan segmen jalur secara utuh: `['test']`
mengecualikan direktori pengujian; `['test/**']` bukan glob dan tidak cocok
dengan segmen mana pun. Default mencakup `node_modules`, `dist`, `.git`, dan
direktori pengujian. Perubahan sumber bootstrap menggunakan grafik impor compiler,
 termasuk pustaka workspace. Lihat [panduan pengembangan](./recipes.md) untuk
kedua mode watcher.

Watch adalah kebijakan aplikasi di dalam owner bersama. Rilis yang terpasang
dikecualikan dari watcher maupun kompilasi sumber, meskipun aplikasi lain
menggunakan mode pengembangan. `releaseRoot`-nya menandai batas eksekusi
terpasang; bukti peluncuran dan pemeriksaan integritas tetap mengautentikasi
berkasnya. Jangan tambahkan `releaseRoot` ke entri sumber untuk melewati
admisi rilis.

`watch: false` menekan pembangunan ulang dan restart otomatis untuk entri sumber;
restart eksplisit tetap mengompilasi sumber TypeScript-nya saat ini. Menonaktifkan
watch akan menunggu pelepasan watcher dan membatalkan restart otomatis yang
mengantre. Mengaktifkannya kembali akan merekonsiliasi perubahan yang dibuat
saat dinonaktifkan, tanpa memerlukan suntingan lain.

Jika suatu aplikasi didefinisikan ulang secara eksplisit saat restart sudah
menghentikannya, permintaan restart sebelumnya dibatalkan, termasuk definisi
ulang yang identik. Aplikasi tetap berhenti dengan definisinya saat ini; periksa
aplikasi tersebut dan mulai secara eksplisit. Menonaktifkan watch global saja
memungkinkan restart yang sudah diterima selesai jika definisi aplikasi tidak berubah.

Menghentikan dan melanjutkan stack yang terpasang mempertahankan rilis
terverifikasinya secara independen dari kebijakan watch ini. Jaminan ini memerlukan
execution owner yang diperbarui; memperbarui controller saja tidak dapat mengubah
watcher yang sudah dimuat di owner yang lebih lama.

### `IStackConfig` {#istackconfig}

Stack membatasi cakupan suatu lingkungan di dalam proyek. Boot dan pemulihan
otomatis menerima stack yang diaktifkan secara independen: ketersediaan Docker
lokal tidak membatasi pemasangan jarak jauh atau stack yang menggunakan
infrastruktur eksternal. Kegagalan provisi tetap melekat pada stack yang
terdampak, yang mencoba ulang dengan exponential backoff-nya sendiri dari satu
hingga lima belas menit. Stack yang berjalan dan terdegradasi tetap berada di
bawah pengawasan aplikasi; pemulihan tidak me-restart seluruhnya secara menyeluruh.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  managedServiceGroups?: ReadonlyArray<{ app: string; service: string; group: string }>; // controller-generated allocation metadata for isolated internal groups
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

| Bidang             | Efek                                                                                |
| ------------------ | ----------------------------------------------------------------------------------- |
| `type`             | `local` — host tunggal; `remote` — satu host jarak jauh; `cluster` — multi-node     |
| `infrastructureOwnership` | `stack` (default) memiliki provisi/migrasi; `controller` adalah alokasi node non-pemilik yang dihasilkan; `external` menggunakan layanan yang sudah ada yang dikonfigurasi secara eksplisit |
| `managedOrigin`    | Pengikatan proyek/stack sumber yang wajib untuk alokasi `controller`; tidak pernah disimpulkan dari nama dasar proyek |
| `managedServiceGroups` | Pengikatan `{ app, service, group }` yang dihasilkan controller dan dipropagasikan ke alokasi node untuk [grup layanan internal terisolasi](./infrastructure.md#isolated-internal-service-groups) |
| `watch`            | Default `true` untuk aplikasi sumber terkelola; nonaktifkan secara eksplisit bila diperlukan |
| `nodes`            | Untuk `remote`/`cluster`: daftar peserta `IStackNode`                              |
| `infrastructure`   | Penimpaan per-stack atas `infrastructure` ekosistem                                |
| `settings`         | Prefiks kontainer, offset port, env, tingkat log                                    |
| `apps`             | `'all'` atau daftar eksplisit — aplikasi ekosistem mana yang berjalan di stack ini |
| `portRange`        | Alokasi port otomatis untuk layanan stack dalam rentang ini                         |
| `serviceOverrides` | Penimpaan per-layanan atas infrastruktur yang dideklarasikan (`external`, `docker`, `bareMetal`, `startupTimeout`, `critical: true`, `internalProbeAuth: 'basic' \| 'digest'`, `disabled`) |
| `capacity`         | `StackCapacity` opsional (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, opsional `monthlyCostPerHost`) yang digunakan oleh `omnitron topology capacity` dan admisi jeda deployment bergulir |
| `release`          | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff` | Penunjuk instalasi rilis terverifikasi lokal pada penerima (tidak pernah diberikan melalui RPC handoff) |

Mode non-pemilik hanya berlaku untuk alokasi aplikasi lokal. Mode ini mempertahankan pengaturan koneksi aplikasi secara eksplisit, menolak deklarasi infrastruktur tingkat stack dan `serviceOverrides`, serta mengabaikan default infrastruktur ekosistem yang mungkin milik stack lain. Penemuan kebutuhan tidak memberi wewenang kepada node untuk membuat layanan pengganti atau menjalankan migrasinya. Lihat [kepemilikan infrastruktur](./infrastructure.md#infrastructure-ownership).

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

Setiap node jarak jauh menjalankan daemon omnitron-nya sendiri (biasanya sebagai
**slave**). Daemon master mengoordinasikan replikasi state melalui layanan
`OmnitronSync`.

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

Offset port memungkinkan Anda menjalankan stack `dev` dan `staging` berdampingan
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

| Strategi        | Perilaku                                                                                     |
| --------------- | -------------------------------------------------------------------------------------------- |
| `one_for_one`   | Restart hanya aplikasi yang crash; yang lain terus berjalan                                  |
| `one_for_all`   | Restart semua aplikasi saat satu aplikasi crash (restart stack atomik)                      |
| `rest_for_one`  | Restart aplikasi yang crash + setiap aplikasi yang dimulai setelahnya (perbaikan berjenjang) |

Default: `one_for_one` / `5` restart / jendela `60 000` ms /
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
| `healthCheck.interval`    | Seberapa sering probe berjalan (default 15 dtk) |
| `healthCheck.timeout`     | Tenggat waktu per-probe (default 5 dtk)         |
| `metrics.interval`        | Irama pengambilan sampel (default 5 dtk)        |
| `metrics.historyMaxAge`   | Durasi riwayat persisten (`7d` secara default); Titan memvalidasi durasinya. Pada master terkelola dengan `storageRoots` virtual, `ControllerMetricsStorage` melindungi cadangan host dan menyesuaikan irama pengarsipan ([observabilitas](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention`       | Pengaturan numerik lama; tidak mengendalikan penyimpanan persisten |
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
kegagalan yang berbeda pula, dan sebelum opsi ini ada, tabel sama sekali tidak
memiliki batas: host pengembangan pernah mencapai 13 GB untuk `logs`. Dua minggu
cukup lama untuk menyelidiki insiden dari akhir pekan dan cukup singkat agar
tabel berhenti menjadi hal terbesar di disk.

Retensi menghapus baris; hal itu tidak mengecilkan ukuran berkas. Postgres
menyimpan halaman yang dibebaskan di dalam tabel dan menggunakannya kembali,
sehingga tabel yang pernah besar tetap besar di disk — `doctor` melaporkannya
secara terpisah sebagai `db.bloated` dan memberi tahu Anda untuk mereklamasinya
dengan `VACUUM FULL` atau `pg_repack`. Tabel `logs` yang jauh lebih besar
daripada jumlah baris aktifnya berarti retensi bekerja dan ruangnya hanya belum
dikembalikan.

Daemon mematikan retensi (**off**) ketika kunci tersebut tidak ada dalam
konfigurasi yang diterimanya — default yang salah di dalam kolektor akan
menghapus riwayat yang tidak diminta siapa pun untuk dihapus. Konfigurasi yang
dimuat dengan cara normal membawa default di atas; konfigurasi yang dirakit
secara manual tidak.

Penimpaan per-aplikasi berada di `IAppDefinition.observability.logging`
(lihat `defineSystem` di bawah).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Saat dikonfigurasi, Omnitron menyediakan kontainer gateway OpenResty/Lua per
stack — reverse proxy, mode pemeliharaan (digerakkan dari Redis), pembatasan
laju, serta PoW captcha di masa mendatang.

## `defineSystem(definition)` — `bootstrap.ts` per-aplikasi {#definesystemdefinition--per-app-bootstrapts}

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
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |          |
| `omnitronConfig` | `OmnitronAppConfig` — infrastruktur deklaratif (basis data, redis, s3, layanan kustom)                                              |          |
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

#### Topologi — service mesh lintas-proses {#topology--cross-process-service-mesh}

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
  milik aplikasi. Pool menggunakan dispatch load-balanced; singleton mengikuti
  proses anak yang sedang aktif.
- `access: [...]` — daftar nama layanan Netron yang dibutuhkan proses ini.
  Bootstrap menyuntikkan proxy ke dalam DI di bawah
  `createToken('topology:{ServiceName}')`.

Nama layanan di-resolve dalam satu peluncuran aplikasi. Nama yang identik di proyek
atau stack lain bersifat independen; penyedia duplikat di dalam satu aplikasi akan
menggagalkan startup. Lihat [isolasi layanan aplikasi](./topology.md#application-service-isolation).

`access` mendeklarasikan proxy sibling yang disuntikkan. Proses dalam satu aplikasi
berbagi namespace layanan privatnya. Ini tidak membuat isolasi OS atau otorisasi
per-metode di antara sibling tersebut.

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
  maxInstances:    10,         // default: instances * 4
  targetCPU:       70,         // default: 70 (% per instance)
  targetMemory:    80,         // default: 80 (% heap)
  queueThreshold:  100,        // default: 10 pending RPC calls before scale-up
  cooldownPeriod:  60_000,     // default: 30_000 ms
}
```

Strategi `auto` menggunakan autoscaler `titan-pm` — orkestrator
menambah / menghapus worker berdasarkan target (secara default bernilai
`maxInstances: instances * 4`, `targetCPU: 70`, `targetMemory: 80`,
`queueThreshold: 10`, dan `cooldownPeriod: 30_000` jika diabaikan). `fixed` menjaga
jumlah `instances` yang dideklarasikan terlepas dari beban.

#### Autentikasi per-proses {#per-process-auth}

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

`auth: false` menonaktifkan secara eksplisit; jika diabaikan, akan mewarisi
autentikasi aplikasi.

### `OmnitronAppConfig` — infrastruktur deklaratif (`config/default.json` per-aplikasi) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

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
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` tidak dibaca; setiap aplikasi mendapatkan basis datanya sendiri di kontainer PostgreSQL bersama milik stack) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` tidak dibaca; setiap aplikasi berbagi kontainer Redis milik stack dengan indeks DB yang ditetapkan) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — kontainer kustom      |

`services` mengaktifkan kapabilitas bersama yang disambungkan daemon untuk Anda,
alih-alih infrastruktur yang diprovisikan olehnya:

| Flag | Apa yang disambungkan |
| ---- | --------------------- |
| `discovery` | Mendaftarkan aplikasi ke service discovery |
| `notifications` | Menghubungkan aplikasi ke basis data Redis notifikasi |
| `pricing` | Menyuntikkan `pricingRedis` — host, port, kata sandi, dan **indeks basis data Redis milik aplikasi pricing itu sendiri** — sehingga aplikasi ini dapat membaca data harga langsung di sumbernya alih-alih memintanya melalui RPC |

`pricing` adalah satu-satunya yang perlu Anda ketahui keberadaannya: ini bersifat lintas-aplikasi sejak awal,
indeks basis datanya dialokasikan oleh daemon alih-alih ditulis oleh Anda, dan
tidak ada hal lain yang memberi aplikasi koneksi ke Redis milik aplikasi lain.

Omnitron membaca konfigurasi ini, memprovisikan infrastruktur yang belum ada, dan
menyuntikkan variabel lingkungan yang telah di-resolve (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) ke dalam aplikasi saat startup. Aplikasi tidak pernah menuliskan alamat
infrastruktur secara hardcode.

→ Referensi lengkap: [Infrastruktur](./infrastructure.md).

### Hook siklus hidup {#lifecycle-hooks}

`hooks` tingkat aplikasi dan tingkat proses memiliki bentuk yang sama:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any, RootModule?: ModuleConstructor) => Promise<void>;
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

Hook tingkat proses menimpa hook tingkat aplikasi. Untuk entri modul kelas (termasuk
named export), `afterCreate(app, RootModule)` menerima `ModuleConstructor` persis
yang dimuat dan diteruskan ke `Application.create` sehingga binding lokal-worker dan
[`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations)
berbagi identitas kelas tanpa ketidakcocokan double-bundle (tidak ada untuk factory atau
namespace fallback; hook `afterCreate(app)` berargumen tunggal yang sudah ada tetap
kompatibel). Gunakan `beforeStart` untuk pemeriksaan kewajaran skema, `prepare`
(dengan `activation: 'after-ready'` pada proses instance-tunggal, menggantikan `afterStart`)
untuk membatasi aktivasi hingga kesiapan worker dan probe terverifikasi (saat proses apa pun
mendeklarasikan `activation`, `shutdown.timeout` default menjadi `15_000` ms / `PREPARED_SHUTDOWN_MS`),
`afterStart` untuk pemanasan cache, dan `onHealthCheck` untuk menampilkan pemeriksaan kustom
ke health probe. Worker bootstrap terinstal yang ditugaskan ke grup layanan terisolasi juga menerima
`observeInternalGroup?: (group: string) => Promise<RuntimeInternalGroupObservation>`
pada `InstalledRuntimeContext` yang terverifikasi (`RUNTIME_CONTEXT` dari
`@omnitron-dev/omnitron/runtime`), yang mengembalikan status layanan yang disematkan dan
`workersReady: boolean` sehingga pekerjaan latar belakang dapat menunggu konfirmasi kesiapan worker rekan.
Kembalikan `checks` bernama dengan nilai `message` yang dapat ditindaklanjuti: field sembarang seperti
`details` bukan merupakan bagian dari kontrak kesehatan proses. Daemon menjaga nama pemeriksaan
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

Rute kustom berjalan berdampingan dengan layanan yang diekspos Netron pada
transport HTTP yang sama.

## Konfigurasi daemon — `IDaemonConfig` (bukan konfigurasi proyek) {#daemon-config--idaemonconfig-not-project-config}

Konfigurasi daemon itu sendiri — path, port, peran, klaster, rahasia,
pemantau kesehatan — **tidak** berada di `omnitron.config.ts`. Nilai default
sudah tertanam di dalamnya (lihat [Daemon / default konfigurasi](./daemon.md#daemon-configuration)).
Simpan kebijakan instance yang didukung secara persisten di `~/.omnitron/config.json` (atau
`OMNITRON_HOME` yang dipilih). Flag CLI dan variabel lingkungan hanya menimpa pengaturan
yang dieksposnya secara eksplisit. Pengaturan ini merupakan pengaturan startup, bukan mutasi langsung saat berjalan.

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
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean; protectedPaths?: string[] }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? }; // intervalMs defaults to 60 000 ms in DEFAULT_DAEMON_CONFIG
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

Tiga pengaturan tingkat instance tambahan disimpan di `SavedDaemonConfig`
(`~/.omnitron/config.json`) alih-alih di `IDaemonConfig` itu sendiri: `webapp?: boolean`
(apakah akan memulai server Console secara otomatis), `releaseStore?: ReleaseStoreConfig`
(penyimpanan artefak yang kompatibel dengan S3 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`),
dan `storageRoots?: StorageRootPolicy` (identitas sistem file lokal-instance yang disimpan oleh
`omnitron storage roots`, yang awalnya dapat di-seed melalui `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT`, dan `OMNITRON_STORAGE_SCRATCH_ROOT`, tidak pernah digabungkan
ke dalam pengaturan daemon yang terlihat oleh RPC, dan juga mengaktifkan
[`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) pada
master terkelola saat dikonfigurasi dalam mode virtual).

### Kebijakan pencadangan basis data {#database-backup-policy}

Gabungkan field ini ke dalam `config.json` daemon yang ada, dengan mempertahankan pengaturan
lainnya serta izin file privatnya:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Nilainya adalah bilangan bulat positif dalam milidetik, paling banyak `86400000` (24 jam).
Jika diabaikan, sistem memilih 30 menit. Anggaran waktu yang sama mencakup setiap dump
dan pemulihan PostgreSQL lokal atau Docker, termasuk stream, kompresi, dan publikasi file
yang tahan lama. Nilai yang tidak valid akan menolak startup sebelum RPC pencadangan dan jadwal
tersedia. Transfer objek S3 dan arsip Tor tidak menggunakan pengaturan ini.

Muat kebijakan yang diubah melalui restart terencana atau [penggantian backend](./backend-handoff.md)
yang telah ditinjau. Baca `databaseTimeoutMs` yang efektif dan proses terjadwal terakhir dengan
`omnitron backup schedules --json`. Batas waktu mencakup waktu yang dihabiskan untuk menulis
arsip yang terus bertambah. Saat kedaluwarsa, diagnostik melaporkan fase dan jumlah byte arsip
yang telah diproses. Untuk dump gzip, hitungan ini berupa byte terkompresi. PostgreSQL melaporkan
progres transfer tak terkompresi secara terpisah. Pastikan penyimpanan memiliki ruang untuk
seluruh arsip saat meningkatkan anggaran waktu. SQL yang diterapkan sebelum pemulihan
kedaluwarsa dapat tetap berada di dalam basis data. Lihat [pencadangan dan pemulihan](./cli.md#backups).

#### Mengecualikan basis data lokal dari dump terjadwal {#scheduled-database-exclusions}

Sumber 0.4.13 menambahkan `backups.scheduledDatabaseExclusions` ke `config.json`
milik daemon. Atur nilainya ke daftar target `project/stack/database` yang persis.
Entri yang menyebutkan `project/stack` mencakup setiap basis data PostgreSQL di stack
tersebut pada host ini. Sebagai contoh, pengembang dapat mengecualikan cache yang dapat
direproduksi dan lingkungan scratch sementara jadwal per jam yang ada terus melindungi
basis data lainnya.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Daftar yang diabaikan atau kosong mencakup setiap basis data yang memenuhi syarat. Daemon
menerapkan kebijakan tersebut saat startup ke pass terjadwal `all`, `full`, dan basis data tunggal.
Pencadangan control-plane, daemon-state, dan sumber daya lainnya tetap mempertahankan cakupan normalnya.
Setelah restart terencana atau penggantian backend yang ditinjau, `omnitron backup schedules --json`
menampilkan pengecualian yang dimuat, basis data yang dapat dijangkau yang dicakupnya, dan pengecualian
yang dicatat oleh setiap pass. Pencadangan dan pemulihan manual tetap menggunakan asal basis data
yang tercatat. Rotasi terjadwal menyimpan arsip milik basis data yang dikecualikan. Rotasi juga
mempertahankan arsip yang lebih lama ketika asal yang tercatat dapat cocok dengan pengecualian.
Basis data lain tetap mempertahankan rotasi normalnya.

## DTO Runtime (dikembalikan oleh RPC) {#runtime-dtos-returned-by-rpc}

Bentuk-bentuk ini muncul dalam keluaran JSON `omnitron status` dan di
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

Didefinisikan dalam `src/config/types.ts` — rujuk ke sana untuk bentuk field
yang tepat (`AggregatedHealthDto.apps[name]` juga menyertakan `observedAt` opsional). CLI dan aplikasi web mengonsumsinya langsung melalui
`DaemonClient` yang bertipe.

## Validasi {#validation}

`defineSystem()` melakukan validasi secara sinkron saat pemuatan modul menggunakan `validateProcessTopology`
(juga diekspor dari `@omnitron-dev/omnitron` dan `@omnitron-dev/omnitron/config`):

| Pemeriksaan | Melempar |
| --------------------------------------------- | ----------------------------------------------- |
| `name` tidak ada atau bukan string | `DefineSystemError` |
| `processes` kosong | `DefineSystemError('At least one process must be defined')` |
| Deskriptor proses non-plain atau non-enumerable | `DefineSystemError` (`validateProcessTopology`) |
| Proses tanpa `name` | `DefineSystemError('Every process must have a name')` |
| Proses tanpa `module` | `DefineSystemError('Process X must have a module path')` |
| Nama proses duplikat | `DefineSystemError('Duplicate process name X')` |
| Port HTTP bukan bilangan bulat 1–65535 | `DefineSystemError('Process X has invalid HTTP port N')` |
| Port WebSocket bukan bilangan bulat 1–65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Port HTTP/WS tetap dengan `instances > 1` atau alamat bind yang tumpang tindih (`0.0.0.0`, `[::]`, IPv6 terkanonisasi) | `DefineSystemError` (`validateProcessTopology`) |
| Batas penskalaan otomatis tidak valid (harus memenuhi `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` dengan `instances > 1`, tidak memiliki `hooks.prepare` atau digabungkan dengan `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` pada proses tanpa port HTTP/WS atau kebijakan yang tidak dapat diserialisasi | `DefineSystemError` (`validateRateLimits`) |

Konfigurasi yang tidak valid gagal pada `import('bootstrap.js')` — daemon
memunculkan galat tersebut dan menandai aplikasi sebagai `errored`.

## Perilaku loader {#loader-behaviour}

`loadEcosystemConfig(cwd)` dalam `loader.ts` memeriksa `omnitron.config.ts`,
`omnitron.config.js` dan `omnitron.config.mjs` **secara langsung di dalam `cwd`** — fungsi ini
tidak menelusuri direktori induk. Saat menjalankan `omnitron up`, resolusi memeriksa:

1. `--config <path>` eksplisit.
2. `--project <name>` eksplisit dalam registri proyek.
3. Proyek terdaftar yang cocok dengan `cwd` (`omnitron.config.ts` langsung di dalam `cwd`).
4. Proyek terdaftar pertama, lalu `loadEcosystemConfig(cwd)`.

Stack yang ditentukan pengguna yang disimpan di `omnitron.stacks.json` di direktori proyek
digabungkan di bawah deklarasi dari `omnitron.config.ts` (`config.stacks` mengambil
prioritas jika terjadi tabrakan nama). `@omnitron-dev/omnitron/config` juga mengekspor
`createOmnitronConfigSchema(z)` (validator Zod untuk blok `omnitron` dalam
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION`, dan `DAEMON_SERVICE_ID`.

`cwd` pada `IEcosystemAppEntry` distempel secara otomatis ke direktori tempat
konfigurasi mendeklarasikan aplikasi — path relatif di dalam entri aplikasi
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
    - `dist/bootstrap.js` — artefak hasil kompilasi
  - `ingest/`
- `infra/`
  - `nginx/` — konfigurasi gateway (dirujuk oleh ecosystem.gateway)
- `package.json`
:::

## Anti-pola {#anti-patterns}

- **Menaruh rahasia di `omnitron.config.ts`.** Berkas ini
  di-commit ke repositori. Gunakan `omnitron secret set` dan baca melalui `process.env`
  di dalam aplikasi.
- **Mencampur `bootstrap` dan `script` pada aplikasi yang sama.** Pilih salah satu:
  `bootstrap` untuk kode baru, `script` hanya untuk aplikasi klasik
  lama.
- **Melakukan hardcoding nomor port di seluruh stack.** Gunakan `portOffsets` agar
  dev / staging dapat berjalan berdampingan pada satu host.
- **`instances > 1` tanpa `topology.expose`.** Worker pool
  tidak terlihat oleh sibling tanpa `expose`. Tambahkan properti tersebut atau
  hapus pool-nya.
- **`critical: true` di mana-mana.** Jika demikian, setiap loop restart yang habis akan menandai
  aplikasi sebagai `crashed` dan melakukan eskalasi ke supervisor-nya (menghentikan child sibling di bawah
  `one_for_all` / `rest_for_one`, tanpa mematikan daemon atau aplikasi lain yang tidak
  terkait). Cadangkan `critical` untuk proses atau aplikasi yang ketiadaannya benar-benar
  membuat stack tidak valid.
- **Menyunting `config/default.json` secara manual untuk menambahkan infrastruktur**
  alih-alih menggunakan `OmnitronAppConfig`. Skemanya
  divalidasi — pendekatan deklaratif adalah jalur yang tepat.

## Kebijakan SSH interaktif {#interactive-ssh-policy}

`IDaemonConfig.terminal` menerima `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs`, dan `disconnectTimeoutMs` saat mengonstruksi atau menjalankan daemon secara terprogram (`DaemonStartOptions`). Properti ini tidak dibaca dari `omnitron.config.ts`. Lihat [tabel kebijakan dan nilai bawaan SSH](./terminal.md#session-lifetime-and-limits).


## Ekspor ruang kerja berkas {#file-workspace-exports}

`files` di `~/.omnitron/config.json` mengonfigurasi akses berkas administrator per node; ini bukan pengaturan ekosistem proyek. Jika diabaikan, sistem berkas `/` diekspos sesuai izin OS daemon. Setel `enabled: false` atau `roots: []` untuk menonaktifkan ekspor. Array `roots` eksplisit menggantikan bawaan dengan entri `{ id, label, path, readOnly?, protectedPaths? }` (hingga 128 path terlindungi yang relatif terhadap root per root). Lihat [Ruang kerja berkas](./files.md#configure-access-per-node) untuk contoh konfigurasi dan batasannya.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — apa yang digerakkan oleh konfigurasi ini
- [Daemon](./daemon.md) — konfigurasi dan siklus hidupnya sendiri
- [Orkestrator](./orchestrator.md) — menjadi apa `defineSystem`
  saat peluncuran
- [Infrastruktur](./infrastructure.md) — pembahasan mendalam `OmnitronAppConfig`
- [CLI](./cli.md) — perintah yang membaca konfigurasi ini
