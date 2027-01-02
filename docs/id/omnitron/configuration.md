---
sidebar_position: 7
id: "id/omnitron/configuration"
slug: "/id/docs/omnitron/configuration"
title: "Konfigurasi"
description: "Setiap field pada omnitron.config.ts, defineEcosystem(), defineSystem()."
locale: "id"
canonicalId: "omnitron/configuration"
canonicalSha256: "ac354c24f860d744"
---

# Konfigurasi {#configuration}

Satu repositori adalah satu [proyek dengan banyak stack](./projects.md). Gunakan konfigurasi root untuk definisi aplikasi bersama; konfigurasi tambahan dapat berkontribusi menyediakan stack bernama tanpa membuat proyek tambahan.

Omnitron digerakkan oleh dua file:

| File | Tujuan | Impor |
| ---- | ------ | ----- |
| `omnitron.config.ts` (root repo) | **Ekosistem** — aplikasi apa saja yang ada, stack, infrastruktur | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (per aplikasi) | **Sistem** — proses apa saja yang dijalankan aplikasi | `defineSystem({ ... })` |

Ekosistem mengekspor data atau factory sebagai `default`; bootstrap mengekspor definisi sistemnya. Pemuat ekosistem memeriksa direktori proyek yang dipilih untuk mencari `omnitron.config.ts`, lalu `.js`, lalu `.mjs`. File eksplisit dapat dipilih dengan `loadEcosystemConfigFile`. Daemon membaca bootstrap setiap aplikasi saat peluncuran.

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

Supervisor, pemantauan, dan logging menggunakan nilai bawaannya ketika bagian konfigurasinya dihilangkan.

### Factory dan pembacaan konfigurasi baru {#factories-and-fresh-configuration-reads}

Sebuah async factory dapat memisahkan input build dari secret runtime:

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

`runtime` adalah fase bawaan. Builder rilis standar menyediakan `release`; builder tersebut tidak perlu membaca token pada contoh di atas. Aplikasi yang dipilih dalam contoh tetap harus mendeklarasikan bootstrap, skrip, atau referensi rilis persis. Input build dan registrasi yang diimpor berpartisipasi dalam [admisi sumber](./releases.md).

Setiap pembacaan mengevaluasi file aktual beserta graf impor native lengkapnya dalam proses baru berumur pendek. Mengubah impor transitif berlaku pada pemuatan ulang berikutnya; tidak ada cache ESM atau CommonJS yang dipertahankan dari pemilihan sebelumnya. TypeScript, `import.meta.url`, `createRequire`, direktori kerja pemanggil, dan lingkungan saat ini tetap mempertahankan makna normalnya. Path aplikasi relatif selanjutnya ditambatkan ke direktori konfigurasi; `cwd` absolut yang eksplisit tetap dipertahankan.

Factory mengembalikan objek deklaratif biasa, array, dan nilai primitif terbatas. Nilai `undefined` opsional dipertahankan. Fungsi di dalam hasil, aksesor, instance kelas, siklus, symbol, dan nilai bigint ditolak alih-alih dihapus atau dipaksa konversi secara diam-diam. Letakkan hook siklus hidup yang dapat dieksekusi di dalam `defineSystem`, bukan di dalam hasil ekosistem. Factory tidak boleh memulai layanan atau bergantung pada pengubahan `process.env` milik controller: prosesnya akan keluar setelah pembacaan selesai. Konfigurasi tetap merupakan kode tepercaya yang dapat dieksekusi dengan akses sistem file dan jaringan; isolasi ini mengendalikan kesegaran dan masa hidup, bukan izin akses.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` memiliki nilai bawaan 60 detik dan menerima nilai positif hingga sepuluh menit. Pembacaan definisi dan ekosistem menggunakan siklus hidup child yang sama: pemanggil menunggu hasil dan keluarnya proses, tenggat waktu mematikan pembaca, dan pemutusan koneksi parent mengakhiri pembacaan asinkron yang tertunda. Output bersifat privat dan dibatasi hingga 1 MiB; data yang dikembalikan dibatasi hingga 16 MiB. Kegagalan mempertahankan alasan dan penyebab yang terbatas dengan kredensial yang disamarkan. Output impor tidak mengotori JSON CLI.

### Field tingkat atas — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Field          | Tipe                                                       | Wajib | Bawaan                               |
| -------------- | ---------------------------------------------------------- | :---: | ------------------------------------ |
| `project`      | `string`                                                   |       | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |   ✓   | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |       | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |       | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |       | port `8080`, image `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |       | one_for_one / 5 / 60 000 ms / expo (opsional di `defineEcosystem`, diisi pada `IEcosystemConfig` yang telah diselesaikan) |
| `monitoring`   | `{ healthCheck, metrics }`                                 |       | 15 dtk / 5 dtk (opsional di `defineEcosystem`, diisi pada `IEcosystemConfig` yang telah diselesaikan) |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |       | info / 50 MB / 10 / true / 14 hari (opsional di `defineEcosystem`, diisi pada `IEcosystemConfig` yang telah diselesaikan) |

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

| Field           | Tujuan                                                                    |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | ID aplikasi unik — digunakan oleh setiap perintah CLI                     |
| `bootstrap`     | Path bootstrap sumber atau terkompilasi, relatif terhadap `cwd` atau absolut |
| `script`        | Path ke `main.ts` klasik (aplikasi proses tunggal lawas)                  |
| `enabled`       | `false` melewati aplikasi saat `startAll`                                 |
| `critical`      | Crash yang melampaui `maxRestarts` akan menjatuhkan **daemon**            |
| `dependsOn`     | Menunggu hingga aplikasi-aplikasi ini melaporkan kondisi sehat sebelum memulai aplikasi ini |
| `env`           | Env tingkat aplikasi yang digabungkan di atas env proses                  |
| `cwd`           | Basis untuk path relatif; otomatis ditetapkan ke direktori konfigurasi    |
| `restartPolicy` | Penimpaan per aplikasi atas `supervision` ekosistem (termasuk `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) yang mengimpor artefak rilis produsen terverifikasi |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Titik masuk terkompilasi, titik masuk verifikasi khusus permintaan, dan root batas terpasang untuk aplikasi berbasis rilis |
| `startupTimeout`| Maksimum ms untuk handshake siap sebelum dianggap gagal (bawaan: `60_000` ms untuk child bootstrap, `30_000` ms untuk aplikasi `script` klasik) |
| `watch`         | Pemantauan file mode dev: string=direktori; konfigurasi lengkap; atau `false` |
| `staticCheckoutFiles` | Aset browser statis terlacak yang persis relatif terhadap cwd (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) pada aplikasi `watch: false` klasik yang memenuhi syarat untuk `omnitron sdk reattest` khusus checkout |

Satu entri ekosistem mendeskripsikan satu aplikasi. Deklarasikan jumlah replika pada masing-masing entri proses `defineSystem` dengan `processes[].instances`; entri `script` klasik memulai satu proses. Tidak ada penimpaan `instances` di tingkat aplikasi. Pengali bukan-satu dalam konfigurasi yang ada ditolak sebelum perubahan siklus hidup, alih-alih diam-diam memulai lebih sedikit proses daripada yang diminta. Pengubahan ukuran pool saat runtime menggunakan `omnitron scale <app> <count> --process <pool>` dan tidak menulis ulang topologi yang dideklarasikan.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` berisi 1–16 pemeriksaan bernama unik. `intervalMs` (1–300 detik, bawaan 5 detik) membatasi penggunaan ulang hasil; `timeoutMs` (100 ms–10 detik, bawaan 3 detik) membatasi setiap pemeriksaan HTTP. Probe HTTP mendeklarasikan `url`, `expectedStatus` opsional yang berhasil, dan `expect` opsional dengan 1–16 field skalar JSON yang persis. Satu probe heartbeat per aplikasi klasik mendeklarasikan `file` relatif terhadap `cwd` dan `maxAgeMs` (1 detik–24 jam). Gabungkan beberapa pemeriksaan domain dalam laporan tersebut. Aplikasi bootstrap melaporkan pekerjaan yang telah selesai melalui `hooks.onHealthCheck`. Lihat [contoh kesiapan dan heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Pemantau sistem berkas membandingkan segmen jalur secara utuh: `['test']`
mengecualikan direktori pengujian; `['test/**']` bukan pola glob dan tidak cocok
dengan segmen mana pun. Nilai bawaan mencakup `node_modules`, `dist`, `.git`,
dan direktori pengujian. Perubahan sumber bootstrap menggunakan graf impor
kompiler, termasuk pustaka workspace. Lihat
[resep pengembangan](./recipes.md) untuk kedua mode pemantau.

Watch adalah kebijakan aplikasi di dalam satu owner bersama. Rilis yang terpasang
dikecualikan dari pemantau maupun kompilasi sumber, bahkan ketika aplikasi lain
menggunakan mode pengembangan. `releaseRoot` miliknya menandai batas eksekusi
yang terpasang; tanda terima peluncuran dan pemeriksaan integritas tetap
mengautentikasi berkas-berkasnya. Jangan tambahkan `releaseRoot` ke entri sumber
untuk melewati penerimaan rilis.

`watch: false` menahan build ulang dan mulai ulang otomatis untuk sebuah entri
sumber; mulai ulang eksplisit tetap mengompilasi sumber TypeScript-nya yang
sekarang. Menonaktifkan watch akan menunggu penghentian pemantau dan
membatalkan mulai ulang otomatis yang sudah antre. Mengaktifkannya kembali akan
menyelaraskan perubahan yang dibuat saat dinonaktifkan, tanpa memerlukan
penyuntingan lain.

Jika suatu aplikasi didefinisikan ulang secara eksplisit saat proses mulai
ulang sedang menghentikannya, permintaan mulai ulang sebelumnya dibatalkan,
termasuk pendefinisian ulang yang identik. Aplikasi tetap berhenti dengan
definisinya saat ini; periksa aplikasi tersebut dan mulai secara eksplisit.
Menonaktifkan watch global saja tetap membiarkan mulai ulang yang sudah diterima
berjalan hingga selesai ketika definisi aplikasi tidak berubah.

Menghentikan dan melanjutkan stack yang terpasang tetap mempertahankan rilis
terverifikasinya secara independen dari kebijakan watch ini. Jaminan ini
memerlukan execution owner yang telah diperbarui; memperbarui controller saja
tidak dapat mengubah pemantau yang sudah dimuat di owner versi lama.

### `IStackConfig` {#istackconfig}

Sebuah stack membatasi cakupan suatu lingkungan di dalam proyek. Boot dan
pemulihan otomatis menerima stack yang diaktifkan secara independen:
ketersediaan Docker lokal tidak membatasi koneksi jarak jauh atau stack yang
menggunakan infrastruktur eksternal. Kegagalan provisi tetap melekat pada stack
yang terdampak, yang mencoba ulang dengan backoff eksponensialnya sendiri dari
satu hingga lima belas menit. Stack yang berjalan dan yang mengalami degradasi
tetap berada di bawah supervisi aplikasi; pemulihan tidak memulai ulang
seluruhnya sekaligus.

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

| Bidang             | Efek                                                                              |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — host tunggal; `remote` — host jarak jauh tunggal; `cluster` — multi-node       |
| `infrastructureOwnership` | `stack` (bawaan) memiliki provisi/migrasi; `controller` adalah alokasi node non-pemilik yang dihasilkan; `external` menggunakan layanan yang sudah ada dan dikonfigurasi secara eksplisit |
| `managedOrigin`   | Pengikatan proyek/stack sumber yang wajib untuk alokasi `controller`; tidak pernah disimpulkan dari basename proyek |
| `watch`           | Bawaan `true` untuk aplikasi sumber terkelola; nonaktifkan secara eksplisit bila diperlukan                                        |
| `nodes`           | Untuk `remote`/`cluster`: daftar peserta `IStackNode`                          |
| `infrastructure`  | Penimpaan per-stack atas `infrastructure` ekosistem                                   |
| `settings`        | Prefiks kontainer, offset port, env, tingkat log                                     |
| `apps`            | `'all'` atau daftar eksplisit — aplikasi ekosistem mana yang berjalan di stack ini                  |
| `portRange`       | Alokasi port otomatis untuk layanan stack di dalam rentang ini                          |
| `serviceOverrides`| Penimpaan per-layanan atas infrastruktur yang dideklarasikan (mengarahkan ke host eksternal, dll.)     |
| `capacity`        | `StackCapacity` opsional (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, `monthlyCostPerHost` opsional) yang digunakan oleh `omnitron topology capacity` dan penerimaan jeda deployment bergulir |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Penunjuk instalasi rilis terverifikasi lokal-penerima (tidak pernah dikirim melalui RPC handoff) |

Mode non-pemilik hanya berlaku untuk alokasi aplikasi lokal. Mode tersebut
mempertahankan pengaturan koneksi aplikasi yang eksplisit, menolak deklarasi
infrastruktur tingkat stack dan `serviceOverrides`, serta mengabaikan nilai
bawaan infrastruktur ekosistem yang mungkin dimiliki stack lain. Penemuan
kebutuhan tidak memberi otorisasi kepada node untuk membuat layanan pengganti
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

Setiap node jarak jauh menjalankan daemon omnitron-nya sendiri (biasanya sebagai
**slave**). Daemon master mengoordinasikan replikasi state melalui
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

Offset port memungkinkan Anda menjalankan stack `dev` dan `staging` berdampingan
pada host yang sama:

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — kebijakan mulai ulang {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| Strategi        | Perilaku                                                          |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one`   | Mulai ulang hanya aplikasi yang crash; yang lain tetap berjalan                      |
| `one_for_all`   | Mulai ulang semua aplikasi ketika satu aplikasi crash (mulai ulang stack secara atomik)           |
| `rest_for_one`  | Mulai ulang aplikasi yang crash + setiap aplikasi yang dimulai setelahnya (perbaikan berantai) |

Nilai bawaan: `one_for_one` / `5` kali mulai ulang / jendela `60 000` ms /
backoff eksponensial `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Bidang                     | Efek                                          |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval`    | Seberapa sering probe dijalankan (bawaan 15 dtk)             |
| `healthCheck.timeout`     | Batas waktu per probe (bawaan 5 dtk)                |
| `metrics.interval`        | Irama pengambilan sampel (bawaan 5 dtk)                    |
| `metrics.historyMaxAge`   | Durasi riwayat persisten (bawaan `7d`); Titan memvalidasi durasi tersebut. Pada master terkelola dengan `storageRoots` virtual, `ControllerMetricsStorage` melindungi cadangan host dan menyesuaikan irama pengarsipan ([observabilitas](./observability.md#virtual-host-reserve-protection)) |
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
kegagalan yang berbeda, dan sebelum opsi ini ada, tabel tidak memiliki batas
sama sekali: host pengembangan mencapai 13 GB `logs`. Dua minggu cukup lama
untuk menyelidiki insiden dari akhir pekan dan cukup singkat agar tabel berhenti
menjadi hal terbesar di disk.

Retensi menghapus baris; ia tidak mengecilkan berkasnya. Postgres menyimpan
halaman yang dibebaskan di dalam tabel dan menggunakannya kembali, sehingga
tabel yang pernah berukuran besar tetap besar di disk — `doctor` melaporkannya
secara terpisah sebagai `db.bloated` dan memberi tahu Anda untuk mengklaim ulang
ruangnya dengan `VACUUM FULL` atau `pg_repack`. Tabel `logs` yang jauh lebih
besar daripada jumlah baris aktifnya berarti retensi bekerja dan ruangnya hanya
belum dikembalikan.

Daemon menonaktifkan (**off**) retensi ketika kunci tersebut tidak ada dalam
konfigurasi yang diterimanya — nilai bawaan yang keliru di dalam kolektor akan
menghapus riwayat yang tidak pernah diminta siapa pun untuk dihapus. Konfigurasi
yang dimuat dengan cara biasa membawa nilai bawaan di atas; konfigurasi yang
dirakit secara manual tidak.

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

Saat dikonfigurasi, Omnitron memprovisi sebuah kontainer gateway OpenResty/Lua
per stack — reverse proxy, mode pemeliharaan (digerakkan dari Redis), pembatasan
laju, serta PoW captcha di masa mendatang.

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
| `auth`           | Manajer autentikasi / konfigurasi JWT tingkat aplikasi                                                                              |       |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |       |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |       |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |       |
| `omnitronConfig` | `OmnitronAppConfig` — infrastruktur deklaratif (database, redis, s3, layanan kustom)                                               |       |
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
  dari proses ini dan mendaftarkan proxy dalam konteks Netron privat milik
  aplikasi. Pool menggunakan pengiriman dengan penyeimbangan beban; singleton
  mengikuti proses anaknya saat ini.
- `access: [...]` — daftar nama layanan Netron yang dibutuhkan proses ini.
  Bootstrap menyuntikkan proxy ke dalam DI di bawah
  `createToken('topology:{ServiceName}')`.

Nama layanan diresolusi dalam satu peluncuran aplikasi. Nama yang identik di
proyek atau stack lain bersifat independen; penyedia duplikat di dalam satu
aplikasi akan menggagalkan startup. Lihat [isolasi layanan aplikasi](./topology.md#application-service-isolation).

`access` mendeklarasikan proxy saudara yang disuntikkan. Proses-proses dalam
satu aplikasi berbagi namespace layanan privatnya. Hal ini tidak menciptakan
isolasi OS maupun otorisasi per metode di antara proses saudara tersebut.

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

Strategi `auto` menggunakan autoscaler `titan-pm` — orkestrator menambah /
menghapus worker berdasarkan target (secara default bernilai
`maxInstances: instances * 4`, `targetCPU: 70`, `targetMemory: 80`,
`queueThreshold: 10`, dan `cooldownPeriod: 30_000` jika tidak disertakan).
`fixed` mempertahankan jumlah `instances` yang dideklarasikan terlepas dari beban.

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

`auth: false` menonaktifkannya secara eksplisit; jika tidak disertakan, proses
akan mewarisi autentikasi aplikasi.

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
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` tidak dibaca; setiap aplikasi mendapatkan database sendiri di dalam container PostgreSQL bersama milik stack) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` tidak dibaca; setiap aplikasi berbagi container Redis milik stack dengan indeks DB yang ditetapkan) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — container kustom      |

`services` mengaktifkan kapabilitas bersama yang disambungkan oleh daemon
untuk Anda, alih-alih infrastruktur yang disediakan olehnya:

| Flag | Apa yang disambungkan |
| ---- | --------------------- |
| `discovery` | Mendaftarkan aplikasi ke service discovery |
| `notifications` | Menghubungkan aplikasi ke database Redis notifikasi |
| `pricing` | Menyuntikkan `pricingRedis` — host, port, kata sandi, dan **indeks database Redis milik aplikasi pricing sendiri** — sehingga aplikasi ini dapat membaca data harga langsung di sumbernya alih-alih meminta melalui RPC |

`pricing` adalah flag yang penting untuk diketahui keberadaannya: secara desain
ia bersifat lintas aplikasi, indeks database dialokasikan oleh daemon alih-alih
ditulis oleh Anda, dan tidak ada mekanisme lain yang memberi sebuah aplikasi
koneksi ke Redis milik aplikasi lain.

Omnitron membaca konfigurasi ini, menyediakan infrastruktur yang belum ada,
dan menyuntikkan variabel lingkungan yang telah diresolusi (`DATABASE_URL`,
`REDIS_URL`, `SEARCH_URL`) ke dalam aplikasi saat startup. Aplikasi tidak pernah
menuliskan alamat infrastruktur secara hardcode.

→ Referensi lengkap: [Infrastruktur](./infrastructure.md).

### Hook siklus hidup {#lifecycle-hooks}

`hooks` di tingkat aplikasi maupun di tingkat proses memiliki bentuk yang sama:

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

Hook tingkat proses menimpa hook tingkat aplikasi. Untuk entri modul kelas
(termasuk named export), `afterCreate(app, RootModule)` menerima
`ModuleConstructor` tepat yang dimuat dan diteruskan ke `Application.create`
sehingga binding lokal worker dan
[`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations)
berbagi identitas kelas tanpa ketidakcocokan double-bundle (tidak ada untuk
fallback factory atau namespace; hook `afterCreate(app)` berargumen tunggal yang
sudah ada tetap kompatibel). Gunakan `beforeStart` untuk pemeriksaan kewajaran
skema, `prepare` (dengan `activation: 'after-ready'` pada proses instance
tunggal, sebagai pengganti `afterStart`) untuk membatasi aktivasi hingga
kesiapan worker dan probe terverifikasi (ketika ada proses yang mendeklarasikan
`activation`, `shutdown.timeout` default menjadi `15_000` ms /
`PREPARED_SHUTDOWN_MS`), `afterStart` untuk pemanasan cache, dan `onHealthCheck`
untuk menampilkan pemeriksaan kustom ke probe kesehatan. Kembalikan `checks`
bernama dengan nilai `message` yang dapat ditindaklanjuti: bidang sembarang
seperti `details` bukan bagian dari kontrak kesehatan proses. Daemon
mempertahankan nama pemeriksaan dan pesan untuk CLI maupun Console. Lihat
[kesiapan domain](./diagnostics.md#domain-readiness).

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

Rute kustom berdampingan dengan layanan yang diekspos Netron pada transport
HTTP yang sama.

## Konfigurasi daemon — `IDaemonConfig` (bukan konfigurasi proyek) {#daemon-config--idaemonconfig-not-project-config}

Konfigurasi daemon itu sendiri — jalur, port, peran, klaster, rahasia,
pemantau kesehatan — **tidak** berada di `omnitron.config.ts`. Nilai default
sudah tertanam langsung (lihat [Daemon / default konfigurasi](./daemon.md#daemon-configuration)).
Simpan kebijakan instance yang didukung di `~/.omnitron/config.json` (atau
`OMNITRON_HOME` yang dipilih). Flag CLI dan variabel lingkungan hanya menimpa
pengaturan yang secara eksplisit diekspos olehnya. Ini adalah pengaturan
startup, bukan mutasi langsung.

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
(`~/.omnitron/config.json`), bukan pada `IDaemonConfig` itu sendiri:
`webapp?: boolean` (apakah server Console dijalankan secara otomatis),
`releaseStore?: ReleaseStoreConfig` (penyimpanan artifak kompatibel S3
`{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`),
dan `storageRoots?: StorageRootPolicy` (identitas sistem berkas lokal instance
yang disimpan oleh `omnitron storage roots`, awalnya dapat diisi melalui
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT`, dan
`OMNITRON_STORAGE_SCRATCH_ROOT`, tidak pernah digabungkan ke dalam pengaturan
daemon yang terlihat oleh RPC, serta juga mengaktifkan
[`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)
pada master terkelola ketika dikonfigurasi dalam mode virtual).

### Kebijakan cadangan database {#database-backup-policy}

Gabungkan bidang ini ke dalam `config.json` daemon yang sudah ada, dengan
mempertahankan pengaturan lain serta izin berkas privatnya:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Nilainya berupa bilangan bulat positif dalam milidetik, paling banyak `86400000`
(24 jam). Jika tidak disertakan, nilai yang dipilih adalah 30 menit. Anggaran
waktu yang sama mencakup setiap dump dan restore PostgreSQL lokal maupun
Docker, termasuk stream, kompresi, dan publikasi berkas yang tahan lama. Nilai
yang tidak valid akan menolak startup sebelum RPC cadangan dan jadwal tersedia.
Transfer objek S3 dan arsip Tor tidak menggunakan pengaturan ini.

Muat kebijakan yang telah diubah melalui restart terencana atau
[penggantian backend](./backend-handoff.md) yang telah ditinjau. Baca
`databaseTimeoutMs` yang berlaku dan eksekusi terjadwal terakhir dengan
`omnitron backup schedules --json`. Tenggat waktu mencakup waktu yang dihabiskan
untuk menulis arsip yang terus membesar. Saat waktu habis, diagnostik melaporkan
fase dan jumlah byte arsip yang telah diproses. Untuk dump gzip, hitungan ini
merupakan byte terkompresi. PostgreSQL melaporkan progres transfer yang tidak
terkompresi secara terpisah. Pastikan penyimpanan memiliki ruang yang cukup
untuk keseluruhan arsip saat menambah anggaran waktu. SQL yang diterapkan
sebelum restore kedaluwarsa dapat tetap tertinggal di dalam database. Lihat
[cadangan dan pemulihan](./cli.md#backups).

#### Kecualikan database lokal dari dump terjadwal {#scheduled-database-exclusions}

Sumber 0.4.13 menambahkan `backups.scheduledDatabaseExclusions` ke `config.json`
milik daemon. Atur nilainya ke daftar target `project/stack/database` yang
tepat. Sebuah entri yang menyebutkan `project/stack` mencakup setiap database
PostgreSQL dalam stack tersebut di host ini. Misalnya, seorang pengembang dapat
mengecualikan cache yang dapat dibuat ulang dan lingkungan uji coba, sementara
jadwal per jam yang sudah ada terus melindungi database lainnya.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Daftar yang tidak disertakan atau kosong akan mengikutsertakan setiap database
yang memenuhi syarat. Daemon menerapkan kebijakan ini saat startup pada
eksekusi terjadwal `all`, `full`, dan database tunggal. Cadangan control-plane,
status daemon, dan sumber daya lainnya tetap menggunakan cakupan normalnya.
Setelah restart atau penggantian backend yang telah ditinjau,
`omnitron backup schedules --json` menampilkan pengecualian yang dimuat,
database yang dapat dijangkau yang dicakupnya, serta pengecualian yang dicatat
oleh setiap eksekusi. Pencadangan dan pemulihan manual tetap menggunakan asal
database yang tercatat. Rotasi terjadwal tetap menyimpan arsip milik database
yang dikecualikan. Rotasi ini juga mempertahankan arsip yang lebih lama apabila
asal yang tercatat dapat cocok dengan suatu pengecualian. Database lainnya
tetap menggunakan rotasi normalnya.

## DTO Runtime (dikembalikan oleh RPC) {#runtime-dtos-returned-by-rpc}

Bentuk-bentuk ini muncul dalam keluaran JSON `omnitron status` dan di data
aplikasi web.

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

Didefinisikan di `src/config/types.ts` — rujuk ke berkas tersebut untuk bentuk
bidang yang persis (`AggregatedHealthDto.apps[name]` juga menyertakan
`observedAt` opsional). CLI dan aplikasi web mengonsumsinya secara langsung
melalui `DaemonClient` yang bertipe.

## Validasi {#validation}

`defineSystem()` memvalidasi secara sinkron saat modul dimuat menggunakan `validateProcessTopology`
(juga diekspor dari `@omnitron-dev/omnitron` dan `@omnitron-dev/omnitron/config`):

| Pemeriksaan                                   | Melempar                                        |
| --------------------------------------------- | ----------------------------------------------- |
| `name` tidak ada atau bukan string            | `DefineSystemError`                             |
| `processes` kosong                            | `DefineSystemError('At least one process must be defined')` |
| Deskriptor proses bukan plain object atau non-enumerable | `DefineSystemError` (`validateProcessTopology`) |
| Proses tanpa `name`                           | `DefineSystemError('Every process must have a name')` |
| Proses tanpa `module`                         | `DefineSystemError('Process X must have a module path')` |
| Nama proses duplikat                          | `DefineSystemError('Duplicate process name X')` |
| Port HTTP bukan integer 1–65535               | `DefineSystemError('Process X has invalid HTTP port N')` |
| Port WebSocket bukan integer 1–65535          | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Port HTTP/WS tetap dengan `instances > 1` atau alamat bind yang tumpang tindih (`0.0.0.0`, `[::]`, IPv6 terkanonisasi) | `DefineSystemError` (`validateProcessTopology`) |
| Batas auto-scaling tidak valid (harus memenuhi `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` dengan `instances > 1`, tanpa `hooks.prepare`, atau digabungkan dengan `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` pada proses tanpa port HTTP/WS atau kebijakan yang tidak dapat diserialisasi | `DefineSystemError` (`validateRateLimits`) |

Konfigurasi yang tidak valid akan gagal pada `import('bootstrap.js')` — daemon
menampilkan error dan menandai aplikasi sebagai `errored`.

## Perilaku loader {#loader-behaviour}

`loadEcosystemConfig(cwd)` di `loader.ts` memeriksa `omnitron.config.ts`,
`omnitron.config.js`, dan `omnitron.config.mjs` **secara langsung di dalam `cwd`** — ia
tidak menelusuri direktori induk. Saat menjalankan `omnitron up`, resolusi memeriksa:

1. `--config <path>` eksplisit.
2. `--project <name>` eksplisit di registri proyek.
3. Proyek terdaftar yang cocok dengan `cwd` (`omnitron.config.ts` langsung di dalam `cwd`).
4. Proyek terdaftar pertama, lalu `loadEcosystemConfig(cwd)`.

Stack yang didefinisikan pengguna dan disimpan di `omnitron.stacks.json` pada direktori proyek
digabungkan di bawah deklarasi dari `omnitron.config.ts` (`config.stacks` diprioritaskan
jika terjadi tabrakan nama). `@omnitron-dev/omnitron/config` juga mengekspor
`createOmnitronConfigSchema(z)` (validator Zod untuk blok `omnitron` di
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION`, dan `DAEMON_SERVICE_ID`.

`cwd` pada `IEcosystemAppEntry` secara otomatis ditetapkan ke direktori
konfigurasi yang mendeklarasikan aplikasi — path relatif di dalam entri aplikasi
diresolusi terhadap root proyek, bukan direktori kerja daemon.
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

## Anti-pattern {#anti-patterns}

- **Menyimpan secret di `omnitron.config.ts`.** File tersebut
  di-commit. Gunakan `omnitron secret set` dan baca melalui `process.env`
  di dalam aplikasi.
- **Mencampur `bootstrap` dan `script` pada aplikasi yang sama.** Pilih satu:
  `bootstrap` untuk kode baru, `script` hanya untuk aplikasi klasik
  lawas.
- **Melakukan hardcode nomor port di seluruh stack.** Gunakan `portOffsets` agar
  dev / staging dapat berjalan berdampingan pada satu host.
- **`instances > 1` tanpa `topology.expose`.** Worker pool
  tidak terlihat oleh proses sibling tanpa `expose`. Tambahkan `expose` atau
  hapus pool tersebut.
- **`critical: true` di mana-mana.** Jika demikian, crash apa pun akan menjatuhkan
  daemon. Cadangkan `critical` untuk satu aplikasi yang ketiadaannya
  benar-benar membuat deployment tidak valid.
- **Mengedit `config/default.json` secara manual untuk menambahkan infrastruktur**
  alih-alih menggunakan `OmnitronAppConfig`. Skemanya
  divalidasi — pendekatan deklaratif adalah cara yang tepat.

## Kebijakan SSH interaktif {#interactive-ssh-policy}

`IDaemonConfig.terminal` menerima `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs`, dan `disconnectTimeoutMs` saat mengonstruksi atau memulai daemon secara terprogram (`DaemonStartOptions`). Properti ini tidak dibaca dari `omnitron.config.ts`. Lihat [tabel kebijakan SSH dan nilai default](./terminal.md#session-lifetime-and-limits).


## Ekspor workspace file {#file-workspace-exports}

`files` di `~/.omnitron/config.json` mengonfigurasi akses file administrator per node; ini bukan pengaturan ekosistem proyek. Jika diabaikan, sistem file `/` akan diekspos dalam batas izin OS daemon. Atur `enabled: false` atau `roots: []` untuk menonaktifkan ekspor. Array `roots` eksplisit menggantikan nilai default dengan entri `{ id, label, path, readOnly?, protectedPaths? }` (hingga 128 path terproteksi relatif terhadap root per root). Lihat [Workspace file](./files.md#configure-access-per-node) untuk contoh konfigurasi dan batasannya.

## Lihat juga {#see-also}

- [Arsitektur](./architecture.md) — apa yang digerakkan oleh konfigurasi ini
- [Daemon](./daemon.md) — konfigurasi dan siklus hidupnya sendiri
- [Orkestrator](./orchestrator.md) — wujud `defineSystem`
  saat diluncurkan
- [Infrastruktur](./infrastructure.md) — pembahasan mendalam `OmnitronAppConfig`
- [CLI](./cli.md) — perintah yang membaca konfigurasi ini
