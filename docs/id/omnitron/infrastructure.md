---
sidebar_position: 8
id: "id/omnitron/infrastructure"
slug: "/id/docs/omnitron/infrastructure"
title: "Infrastruktur"
description: "Penyediaan deklaratif Postgres / Redis / S3 / kontainer kustom."
locale: "id"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "c25c763c21affd96"
---

# Infrastruktur {#infrastructure}

Omnitron memperlakukan infrastruktur sebagai **dependensi deklaratif dari
aplikasi Anda**. Sebuah aplikasi mendeklarasikan apa yang dibutuhkannya (basis data Postgres,
instans Redis, daemon blockchain kustom, apa saja). Stack
pemilik menyediakan layanan yang belum ada, menyelesaikan parameter koneksi, dan
menyuntikkannya saat aplikasi dimulai. Alokasi node atau stack yang dikelola secara eksternal menggunakan
pengaturan koneksi eksplisit tanpa menyediakan salinan lain dari layanan tersebut.

Gunakan [ruang kerja topologi](./topology.md) untuk memeriksa penempatan dan binding.
Perbaikan lintas node, penempatan yang sadar sumber daya, dan pemulihan data mengikuti
[desain control-plane](./resilient-control-plane.md); menyediakan kontainer saja
tidak mengimplementasikan jaminan tersebut.

Diverifikasi terhadap `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — layanan orkestrator
- `service-resolver.ts` — memilih provider yang tepat per stack
- `container-runtime.ts` — provider Docker
- `stack-infra-manager.ts` — siklus hidup per stack
- `server-registry.ts` — registri koneksi bare-metal
- `config-normalizer.ts` — validasi skema
- `host-ingress.service.ts` — Siklus hidup ingress host bersama
- `host-ingress-config.ts` — Konfigurasi gateway host
- `infrastructure-gate.ts` — penghalang kesiapan (memblokir start aplikasi hingga dependensi sehat)
- `phantom-endpoint-janitor.ts` — Membersihkan resolusi yang mati
- `presets/` — preset bawaan (postgres, redis, minio, openresty, tor)
- `runtime/` — Kontrak runtime provider
- `types.ts` — tipe publik
:::

## Dua lapisan deklarasi {#two-layers-of-declaration}

| Lapisan | Apa yang Anda deklarasikan | Di mana |
| ------- | -------------------------- | ------- |
| **Ekosistem** | Layanan apa yang tersedia untuk seluruh proyek | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplikasi** | Apa yang dibutuhkan aplikasi spesifik ini | `config/default.json` → `omnitron: { ... }` |

Lapisan ekosistem menyatakan "kami menjalankan Postgres di port 5432 dengan basis data
ini"; lapisan aplikasi menyatakan "saya butuh akses ke basis data `main`
dengan variabel env ini". Resolver menghubungkan keduanya
bersama.

## Kepemilikan infrastruktur {#infrastructure-ownership}

Penemuan dependensi menjawab apa yang dibutuhkan sebuah aplikasi. Hal ini tidak memberikan izin kepada setiap
node untuk menyediakan dependensi tersebut atau menjalankan migrasinya. Field
`infrastructureOwnership` milik stack mendeklarasikan tanggung jawab tersebut:

| Mode | Tanggung jawab |
| --- | --- |
| `stack` (default) | Stack menggabungkan kebutuhan yang ditemukan dengan deklarasi infrastruktur, menyediakan layanan, dan memiliki migrasinya |
| `controller` | Alokasi node lokal yang dihasilkan memulai aplikasi menggunakan pengaturan koneksi yang disuplai controller; `managedOrigin`-nya mengidentifikasi proyek/stack sumber |
| `external` | Stack memulai aplikasi terhadap layanan yang sudah ada yang dikonfigurasi secara eksplisit; operator eksternal memiliki penyediaan dan migrasi |

Alokasi yang dihasilkan menyertakan kedua field secara bersamaan:

```typescript
stacks: {
  deployed: {
    type: 'local',
    apps: ['api'],
    infrastructureOwnership: 'controller',
    managedOrigin: { project: 'sample', stack: 'test' },
  },
}
```

Controller tetap bertanggung jawab atas infrastruktur stack sumber. Memulai ulang
alokasi node-nya tidak boleh menafsirkan ulang kebutuhan aplikasi sebagai kontainer
`sample/deployed` baru, mengganti endpoint basis data/Redis default, atau menjalankan ulang
migrasi. Alokasi yang dihasilkan mempertahankan konfigurasi aplikasi yang telah diselesaikan
dan binding sumber eksplisitnya. Hal ini mengatur tahap penyediaan dan migrasi
Omnitron; hook startup milik aplikasi tetap mengikuti konfigurasi
aplikasi itu sendiri dan harus mematuhi kebijakan kepemilikan yang sama.

Mode non-pemilik hanya berlaku untuk alokasi aplikasi lokal, bukan stack
remote/cluster milik controller. Mode ini menolak deklarasi infrastruktur tingkat stack dan
`serviceOverrides`, serta mengabaikan default ekosistem milik stack lain;
suplai koneksi aplikasi secara eksplisit. Stack pemilik
masih dapat menggunakan override eksternal per layanan ketika hanya sebagian dependensi
yang bersifat eksternal. Diagnostik kepemilikan membedakan kasus-kasus ini dari daemon
Docker yang tidak tersedia. Kesiapan eksternal tetap berstatus **unknown** hingga keterjangkauan endpoint,
kredensial, dan skema diverifikasi oleh pemeriksaan yang sesuai; melewatkan penyediaan
bukanlah bukti bahwa basis data siap.

Pembaruan kepemilikan dapat melepaskan monitor in-process yang usang ketika sebuah stack menjadi
non-pemilik. Ini tidak menghentikan atau menghapus kontainer, mengubah volume, atau menjalankan migrasi.
Alokasi lama dengan `managedOrigin` tetapi tanpa mode kepemilikan eksplisit akan gagal
secara tertutup (fail closed) hingga dimigrasikan. Konfigurasi tergenerasi yang lebih lama dan tidak terikat tidak dapat diidentifikasi
dari namanya; konfigurasi tersebut memerlukan binding sumber yang diaudit dan runtime yang kompatibel. Generator
baru tidak memperbaiki node yang sedang berjalan secara retroaktif.

Penghentian pemeliharaan dengan `--keep-infrastructure` juga mempertahankan kebijakan
pelestarian yang persisten. Start pelestarian yang ditinjau memeriksa ulang sumber daya native
yang ada tanpa menyediakan atau menjalankan ulang penyiapan dan migrasi. Start biasa
dan autostart tidak dapat melewati kebijakan tersebut. Ikuti [tinjauan start pelestarian](./cli.md#restart-with-preserved-infrastructure)
saat melanjutkan rilis yang dipertahankan; pilih rekonsiliasi yang ditinjau secara terpisah
hanya jika perubahan tersebut memang dimaksudkan.

## Kesiapan mencakup penyiapan layanan yang diperlukan {#readiness-includes-required-service-setup}

Kontainer yang berjalan, probe kesehatan native yang berhasil, dan penyiapan layanan yang selesai
adalah tiga fakta yang terpisah. Omnitron mempertahankan ketiganya. Preset dengan `postProvision` harus
selesai dengan sukses sebelum infrastruktur menjadi siap. Pembuatan basis data PostgreSQL
dan ekstensi yang diperlukan, serta pembuatan bucket MinIO dengan akses anonim
dinonaktifkan, merupakan penyiapan yang wajib. Keberhasilan parsial tidak mengizinkan stack melaporkan
siap; diagnostik mengidentifikasi deklarasi yang gagal.

Gunakan `omnitron infra status --stack <project>/<stack>` atau `omnitron stack status
<project> <stack>` untuk melihat status penyiapan dan alasannya. Console menampilkan bukti yang sama
di bagian Containers dan infrastruktur stack. Kolom kesehatan Docker tetap menjadi hasil
probe native; kolom ini bisa menunjukkan `healthy` di samping penyiapan yang gagal. `pending` berarti penyiapan belum
selesai, `ready` mengonfirmasi penyelesaian untuk generasi kontainer yang diamati,
dan `failed` menyertakan alasannya. Observasi penyiapan yang tidak ada berarti **belum terverifikasi**;
daemon yang lebih lama atau daftar khusus native tidak dapat membuktikan penyiapan berhasil. Ketika
daemon lokal tidak tersedia, `infra status` tanpa cakupan memberi label pada data khusus native.

Tanpa `--stack`, inventaris mencakup mesin ini. Dengan `--stack example/dev`,
controller menyelesaikan proyek dan stack publik, lalu memilih kontainer lokal
berdasarkan label kepemilikan terdaftarnya. Untuk stack remote atau cluster, jawabannya
berasal dari node-nya. Node yang melaporkan nol layanan diidentifikasi secara terpisah
dari node yang tidak melaporkan inventarisnya. Cakupan per-node yang tidak lengkap mengembalikan
kode keluar bukan nol dan mempertahankan baris dari node yang merespons. Jika controller
tidak dapat menyelesaikan stack yang diminta, perintah akan melaporkan kegagalan.

Penyiapan yang gagal dicoba ulang dengan backoff terbatas selama kesehatan native mengizinkannya. Hal ini
tidak memulai ulang kontainer yang kondisinya sehat. Identitas kontainer baru, waktu restart,
atau deklarasi penyiapan yang berubah membatalkan konfirmasi sebelumnya. Serah terima backend
mempertahankan observasi; polling native tidak dapat menghapus penyiapan yang gagal. Backend
yang lebih lama tidak menegakkan diagnostik penyiapan baru ini setelah rollback.

Hook preset kustom harus bersifat idempoten dan melempar galat pada setiap kegagalan langkah wajib.
Ekstensi PostgreSQL harus ada di dalam image yang dipilih. Percobaan ulang penyiapan MinIO memulihkan
`anonymous=none` bahkan untuk bucket yang dibuat oleh konfigurasi lama. Galat penyiapan
menggunakan diagnostik Titan dan menyensor kredensial layanan yang diketahui sebelum membatasi teks.
Hasil kesiapan infrastruktur tidak membuktikan migrasi skema aplikasi,
layanan eksternal, atau kesehatan aplikasi end-to-end; hal-hal tersebut memiliki pemeriksaan terpisah.

Pemeriksaan regresi native `node test/runtime/preset-readiness.mjs dist` (dari
`apps/omnitron` setelah membangun) memerlukan image preset PostgreSQL dan MinIO yang di-cache.
Perintah ini hanya membuat kontainer privat tanpa jaringan atau port yang dipublikasikan, CPU/memori
terbatas dan data berbasis memori, lalu menghapus kontainer tersebut setelahnya.

## Lapisan ekosistem — `InfrastructureConfig` {#ecosystem-layer--infrastructureconfig}

```typescript
// omnitron.config.ts
export default defineEcosystem({
  // ...
  infrastructure: {
    services: {
      db:      { preset: 'postgres', config: { databases: { main: {}, ledger: {} } } },
      cache:   { preset: 'redis' },
      storage: { preset: 'minio', config: { buckets: ['uploads'] } },
      gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    },
  },
});
```

Dua bentuk didukung per entri:

- **Singkatan preset** — `{ preset: 'postgres', config?: {...} }`. Registri
  preset mengembangkannya menjadi `IServiceRequirement` lengkap.
- **Persyaratan lengkap** — objek `IServiceRequirement` langsung untuk
  layanan kustom.

### Preset bawaan {#built-in-presets}

| Preset | Tipe | Port default | Catatan |
| ------ | ---- | ------------ | ------- |
| `postgres` | database | `5432` | Ekstensi, basis data, versi dapat dikonfigurasi |
| `redis` | cache | `6379` | Kebijakan maxmemory dapat dikonfigurasi |
| `minio` | storage | `9000` (API), `9001` (console) | Bucket, kuota, publik/privat |
| `openresty` | gateway | `8080` | Memasang `configDir`, Lua dapat dimuat ulang secara langsung (hot-reload) |
| `tor` | daemon | dapat dikonfigurasi | Dukungan hidden service |

Preset memiliki versi: menaikkan versi omnitron dapat mengubah
default preset, tetapi setiap proyek mengunci konfigurasi ekosistemnya sendiri.

### Bentuk lama {#legacy-shape}

```typescript
infrastructure: {
  postgres:   { ... },
  redis:      { ... },
  minio:      { ... },
  gateway:    { ... },
  tor:        { ... },
  containers: { my-service: { ... } },
}
```

Masih berfungsi untuk kompatibilitas mundur, tetapi peta
`services: { ... }` yang terpadu adalah bentuk kanonis ke depannya.

## Lapisan aplikasi — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

Di `config/default.json` setiap aplikasi:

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

Resolver menggabungkan ini dengan deklarasi tingkat ekosistem
dan menghasilkan injeksi env per aplikasi.

### Boolean singkat {#shorthand-booleans}

| Deklarasi | Efek |
| --------- | ---- |
| `"database": true` | Membuat satu basis data secara otomatis untuk aplikasi ini di Postgres bersama; menyuntikkan `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Petunjuk dialek (arsitektur preset mendukung alternatif; saat ini hanya `postgres` yang tersedia secara bawaan) |
| `"redis": true` | Menetapkan indeks DB Redis secara otomatis di kontainer Redis bersama; menyuntikkan `REDIS_URL` |
| `"s3": true` | Bucket default di MinIO bersama (dibangun dari Dockerfile MinIO bawaan kecuali dikunci melalui `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket bernama dengan kuota |

`database.dedicated` dan `redis.dedicated` ada pada antarmuka TypeScript untuk kompatibilitas masa depan tetapi **tidak dibaca** oleh resolver — setiap aplikasi dalam satu stack berbagi satu kontainer PostgreSQL (basis data terpisah) dan satu kontainer Redis (indeks DB terpisah). Gunakan stack terpisah atau host `serviceOverrides.external` eksplisit ketika aplikasi membutuhkan server yang terisolasi.

### Infrastruktur kustom {#custom-infrastructure}

Untuk aplikasi yang membutuhkan infrastruktur di luar preset, deklarasikan
`IServiceRequirement` lengkap di bawah `infrastructure: { <name>: {...} }`.

## `IServiceRequirement` — bentuk universal {#iservicerequirement--the-universal-shape}

```typescript
interface IServiceRequirement {
  description?: string;
  type?: 'database' | 'cache' | 'daemon' | 'gateway' | 'storage' | 'sidecar' | 'tool';

  // Named ports this service exposes
  ports: Record<string, number>;

  // Env vars to inject INTO THE APP (not the service container)
  env: Record<string, string>;

  // Optional health check definition
  healthCheck?: IServiceHealthCheck;

  // Other services this service depends on
  dependsOn?: string[];

  // Secrets injected via ${secret:name} templates
  secrets?: Record<string, string | SecretRef>;

  // Docker provisioning (dev/test)
  docker?: IDockerServiceConfig;

  // Bare-metal provisioning (prod)
  bareMetal?: IBareMetalServiceConfig;

  version?:        string;
  networkMode?:    string;       // 'regtest' | 'testnet' | 'mainnet' | custom
  critical?:       boolean;      // default true; app blocks on this
  startupTimeout?: number;       // default 120 000
}
```

### Templating variabel env {#env-variable-templating}

Nilai `env` mendukung tiga placeholder template:

| Template | Diselesaikan menjadi |
| -------- | -------------------- |
| `${host}` | Hostname / IP yang diselesaikan provisioner |
| `${port:<name>}` | Port yang diselesaikan untuk port bernama tersebut |
| `${secret:<name>}` | Nilai rahasia yang didekripsi saat runtime |

Contoh:

```json
{
  "infrastructure": {
    "search": {
      "type": "daemon",
      "ports": { "http": 9200 },
      "env": {
        "SEARCH_URL":      "http://${host}:${port:http}",
        "SEARCH_API_KEY":  "${secret:searchApiKey}"
      },
      "docker": { "image": "elasticsearch:8.11.0" }
    }
  }
}
```

Aplikasi menerima nilai literal `SEARCH_URL=http://localhost:9200` dan
`SEARCH_API_KEY=<decrypted value>` saat startup.

### Mode jaringan {#network-modes}

`networkMode` memungkinkan satu deklarasi melakukan penyediaan secara berbeda per
lingkungan:

```json
{
  "ledger-daemon": {
    "type": "daemon",
    "ports": { "rpc": 18443 },
    "env":   { "LEDGER_URL": "http://${host}:${port:rpc}" },
    "docker": {
      "variants": {
        "regtest": { "image": "ledger:latest", "command": ["--regtest"] },
        "testnet": { "image": "ledger:latest", "command": ["--testnet"] },
        "mainnet": { "image": "ledger:latest", "command": ["--mainnet"] }
      }
    }
  }
}
```

Atur `networkMode` di tingkat stack atau melalui variabel env;
resolver memilih varian yang cocok. Ketika override stack mengganti
`networkMode` pada layanan yang sudah mendeklarasikan `networkMode` default, varian
yang dideklarasikan untuk provisioner aktif (`docker` atau `bareMetal`)
diperlukan, dan setiap field perintah atau template yang ada pada blok dasar
(`command`/`entrypoint` untuk Docker; `unitTemplate`/`configTemplate`/`installCommand`
untuk bare-metal) harus disuplai secara eksplisit oleh varian atau override alih-alih
mewarisi perintah jaringan asli secara diam-diam.

## Alur penyediaan {#provisioning-flow}

```mermaid
sequenceDiagram
  participant A as App declaration
  participant E as Ecosystem config
  participant R as Resolver
  participant CR as Container runtime
  participant SR as Server registry
  participant G as Infrastructure gate
  participant App as App process

  A->>R: merge app + ecosystem declarations
  E->>R: stack-level overrides
  R->>R: pick provider per service (docker vs bare-metal)
  alt provider = docker
    R->>CR: provision container
    CR->>CR: pull image, create network, start container
    CR-->>R: ContainerState
  else provider = bare-metal
    R->>SR: connect to declared server
    SR-->>R: connection info
  end
  R->>R: build env map (resolve ${host} / ${port:name} / ${secret:name})
  R->>G: signal service ready
  G->>App: release start gate
  App->>App: receives env, connects to infrastructure
```

**Gerbang infrastruktur** (`infrastructure-gate.ts`) memblokir start aplikasi
hingga setiap layanan `critical: true` sehat. Layanan non-kritis
bersifat best-effort.

## Override tingkat stack {#stack-level-overrides}

```typescript
stacks: {
  dev: {
    type: 'local',
    serviceOverrides: {
      // All apps using 'search' connect to a dev cluster:
      search: { external: { host: '10.0.1.5', ports: { http: 9200 } } },
    },
  },
  prod: {
    type: 'cluster',
    serviceOverrides: {
      // Use specific image in prod:
      search: { docker: { image: 'elasticsearch:8.11.0-secured' } },
    },
  },
}
```

Bentuk `IServiceOverride`:

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — nonaktifkan penyediaan, arahkan ke server yang sudah ada.
- `docker: { ... }` — timpa konfigurasi Docker.
- `bareMetal: { ... }` — timpa konfigurasi bare-metal.
- `startupTimeout?: number` — timpa batas waktu kesiapan startup (ms).
- `critical?: true` — promosikan layanan opsional menjadi wajib untuk stack ini; override lingkup aplikasi (`app/service`) tidak dapat melonggarkan `critical: true` bersama.
- `internalProbeAuth?: 'basic' | 'digest'` — paksa [probe kesehatan JSON-RPC terbatas](#bounded-jsonrpc-probes) dengan volume `probe-netrc` khusus baca-saja yang dipasang di `/run/probe/health.netrc` (`boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, tanpa `jsonrpc.auth` inline). Override lingkup aplikasi tidak dapat mengubah `internalProbeAuth` bersama.
- `disabled: true` — lewati layanan ini sepenuhnya untuk stack ini.

Override juga dapat dibatasi pada lingkup aplikasi menggunakan kunci
`<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Provider Docker {#docker-provider}

Docker merupakan bawaan untuk stack `dev` / `test`. Provider ini:

1. Menarik image (jika belum ada secara lokal).
2. Membuat jaringan kontainer jika belum ada.
3. Menjalankan kontainer dengan port / volume / env yang dideklarasikan.
4. Melakukan polling pemeriksaan kesehatan (healthcheck) Docker hingga sehat (atau mencapai `startupTimeout`).
5. Melaporkan `ContainerState` ke resolver.

Siklus hidup kontainer direkonsiliasi — provider secara berkala
memverifikasi bahwa layanan yang dideklarasikan sesuai dengan kontainer yang berjalan. Kontainer yang menyimpang
akan dimulai ulang; kontainer yatim (orphaned) akan dihapus.

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerNetworkConfig {
  name:      string;
  driver?:   string;
  subnet?:   string;
  gateway?:  string;
  internal?: true;     // stack-local isolated rootless bridge `omni-internal-<sha256>`
}

interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  publishPorts?: readonly string[];                   // explicit distinct named ports published on loopback (for internal networks)
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped' ('no' required/default for internal groups)
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway' (forbidden on internal groups)
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

Perhatikan bahwa `volumes` adalah sebuah **map** (`name → path | spec`), bukan array,
dan env kontainer adalah `environment` (bukan `env`). Tidak ada field
`privileged` / `capabilities`.

#### Grup layanan internal terisolasi {#isolated-internal-service-groups}

Mengatur `docker.network: { name: '<group>', internal: true }` mengikutsertakan layanan
ke dalam bridge Docker terisolasi lokal-stack bernama
`omni-internal-<sha256([project, stack, group])>` dengan label kepemilikan
(`omnitron.network-group`, `omnitron.network-id`). Jaringan biasa dan
ID jaringan Docker yang disingkat ditolak untuk bergabung ke grup internal.
Layanan internal menerapkan pengerasan (hardening) yang ketat:

- **Tanpa restart otomatis atau eskalasi hak akses:** `restart` secara bawaan bernilai dan
  mewajibkan `'no'` (serta restart otomatis untuk exit-255 yang dipertahankan dinonaktifkan),
  `critical` tidak boleh `false`, `extraHosts`, mount `docker.sock`, namespace
  host, dan eskalasi hak akses dilarang, serta listener yang dipublikasikan
  hanya untuk loopback (`127.0.0.1`).
- **Publikasi port eksplisit (`publishPorts`):** membatasi listener loopback ke
  daftar tidak kosong berisi port bernama yang unik. Template env aplikasi
  `${port:<name>}` hanya boleh merujuk pada port yang dipublikasikan, pemeriksaan kesehatan kontainer
  tetap menggunakan port kontainer internal, dan override lingkup aplikasi tidak dapat menghapus
  atau memperluas daftar `publishPorts` bersama.
- **Penguncian volume privat rootless:** volume bernama baru hanya dialokasikan pada
  engine Docker rootless lokal (`name=rootless`) dari direktori `_data` kosong,
  mencatat `omnitron.volume-owner`, UUIDv4 baru `omnitron.volume-creation`, dan
  tanda terima SHA-256 `omnitron.internal-volumes` yang hanya diteruskan di antara
  pembuatan ulang pendahulu yang terverifikasi.
- **Observasi worker:** controller menyebarkan `managedServiceGroups` ke
  alokasi node, mengunci identitas kontainer, proses, dan endpoint sebelum peluncuran,
  memaksa proses tersupervisi di aplikasi tersebut menjadi `critical: true`, dan mengekspos
  `RUNTIME_CONTEXT.observeInternalGroup(group)` (mengembalikan `workersReady: true`
  hanya ketika semua worker dan rilis peluncurannya dipastikan online). Lihat
  [Orchestrator — observasi layanan internal](./orchestrator.md#internal-service-group-observation).

### Batas sumber daya kontainer {#container-resource-limits}

`docker.resources` berlaku untuk kontainer layanan dan aplikasi Docker melalui
alokator yang sama:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Ukuran memori menggunakan unit biner Docker. Batas atau reservasi RAM positif
minimal harus 6 MiB; reservasi tidak boleh melebihi batas keras (hard limit) yang bukan nol.
Reservasi merupakan target lunak, bukan batas keras. Nilai memori atau CPU nol akan menghapus
batas tersebut; hal ini tidak mengonfigurasi swap. Nilai CPU harus berhingga, nonnegatif, dan
dapat direpresentasikan secara tepat dalam nano CPU. Ukuran memori bersama (shared-memory) bernilai nol akan memilih bawaan
Docker. `docker.shmSize` tingkat atas, jika ada, akan menimpa
`docker.resources.shmSize`.

Validasi dijalankan sebelum membuat jaringan, volume, atau kontainer. Setelah pembuatan,
Omnitron memeriksa `HostConfig` Docker yang sebenarnya, termasuk override kuota CPU;
label spesifikasi yang diinginkan saja bukanlah bukti bahwa batas tersebut diterapkan. Observasi yang sama
berperan dalam rekonsiliasi infrastruktur dan adopsi handoff.

**Deployment yang sudah ada:** versi sebelumnya dapat menyimpan deklarasi sumber daya
tanpa meneruskannya ke Docker. Rekonsiliasi sekarang melaporkan kontainer tersebut sebagai
memerlukan pembuatan ulang, termasuk layanan stateful. Periksa rencana, volume
bernama, pin image, dan batas aktual sebelum jendela pemeliharaan. Handoff backend
harus menolak infrastruktur yang tidak sesuai alih-alih menerimanya secara diam-diam;
ID kontainer pengganti diharapkan muncul ketika pembuatan ulang diperlukan. Volume bernama yang ada
tetap digunakan kembali, tetapi penggantian kontainer akan menginterupsi layanan.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Volume bernama dibuat sesuai permintaan dan bertahan melewati restart
kontainer. Bind mount membaca dari jalur host secara langsung.

## Provider bare-metal {#bare-metal-provider}

Untuk stack `prod` (atau di mana pun Anda tidak menginginkan Docker), deklarasikan
petunjuk penyediaan bare-metal. Petunjuk ini memberi tahu Omnitron cara
menginstal / menemukan / memvalidasi layanan pada host target:

```typescript
{
  type: 'database',
  ports: { tcp: 5432 },
  env: { DATABASE_URL: 'postgres://${secret:db_user}:${secret:db_pass}@${host}:${port:tcp}/main' },
  bareMetal: {
    systemdUnit:     'postgresql',
    dataDir:         '/var/lib/postgresql/data',
    validateCommand: 'pg_isready',
  },
  secrets: {
    db_user: { secret: 'db_user' },
    db_pass: { secret: 'db_pass' },
  },
}
```

Untuk host eksternal yang tidak Anda kelola, sebaiknya gunakan `serviceOverride`
stack dengan `external: { host, ports }` (lihat di bawah) —
ini menonaktifkan penyediaan dan hanya menghubungkan koneksinya.

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
  binaryRelease?: {
    name:        string;
    version:     string;
    executables: string[];
    archives:    Record<string, { url: string; sha256: string; directory?: string }>;
  };
  installCommand?:  string;   // install the service executable
  systemdUnit?:     string;   // systemd service name
  configFile?:      string;   // config path on the target machine
  configTemplate?:  string;   // template (uses ${...} syntax)
  dataDir?:         string;   // data dir; omnitron ensures it exists
  user?:            string;   // user to run the service as
  bindAddress?:     string;   // bind address for remote/cluster stacks
  validateCommand?: string;   // check whether the service is installed
  variants?:        Record<string, Partial<IBareMetalServiceConfig>>; // per networkMode
}
```

Tidak ada lapisan service-discovery di sini (tidak ada provider `consul` / `k8s`) —
konfigurasi bare-metal mendeskripsikan instalasi + tata letak pada disk.
Endpoint eksternal aktif dihubungkan melalui `serviceOverrides.external`.

### Melacak paket host {#tracking-host-packages}

Deklarasikan dependensi host di bawah varian bare-metal yang menggunakannya. Misalnya, layanan yang menggunakan proxy Tor sistem dapat melacak rilis stabil untuk distribusi host tersebut.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Repositori HTTPS opsional memilih kanal biner `<VERSION_CODENAME>/main`. Konfigurasikan pada node dengan kunci `Signed-By` yang dibatasi lingkupnya. Tanpa repositori, kebijakan APT host akan memilih kandidatnya. Dependensi systemd seperti `Requires=tor@default.service` mengatur urutan layanan dan tidak membawa batasan versi paket.

`omnitron infra inspect <project>/<stack>` membaca indeks lokal dan melaporkan versi terpasang dan kandidat, penahanan paket (package holds), serta ketidakcocokan sumber. Administrator dapat membaca bukti yang sama di **Stacks → Diagnose → Inspect hosts** pada Console. Penyediaan stack menyegarkan daftar paket di direktori state APT privat non-hak-istimewa `0700` sebelum menyelesaikan versi. Pratinjau mencantumkan setiap dependensi transitif baru. Penyediaan memeriksa kembali pilihan tersebut dan menolak penghapusan, penurunan versi (downgrade), perubahan pada paket terpasang lainnya, atau set dependensi yang berubah. Skrip pengelola paket dapat memulai ulang layanan, jadi tinjau pemutakhiran langsung dalam jendela pemeliharaan. Pemeriksaan paket berjalan saat inspeksi dan penyediaan. Konfigurasikan pemeliharaan patch terjadwal pada host bila Anda memerlukan pembaruan di antara deployment.

Untuk layanan bare-metal yang dikirimkan sebagai arsip terverifikasi alih-alih paket distribusi, deklarasikan `binaryRelease` (`name`, `version`, `executables`, dan `archives[arch]` per arsitektur dengan `url`, `sha256`, serta `directory` opsional). Penyediaan memverifikasi digest arsip dan mengekstrak file eksekusi di bawah `/opt/omnitron/binaries/<name>/<version>` menggunakan pemverifikasi Python 3.9+ milik host.

Preset Docker `tor` memiliki siklus hidup paket yang terpisah. Entrypoint Alpine 3.24 miliknya menyelesaikan Tor dari cabang stabil saat startup, termasuk ketika kontainer sudah memiliki paket terpasang. Proses yang berjalan mempertahankan biner saat ini hingga dimulai ulang. Periksa proxy sistem dan gateway onion secara independen.

## Status kontainer {#container-state}

Layanan RPC `OmnitronInfra` mengekspos:

```typescript
interface ContainerState {
  name:        string;
  image:       string;
  status:      'not_found' | 'created' | 'running' | 'paused' | 'restarting' | 'exited' | 'dead';
  containerId?: string;
  ports?:      Record<string, number>;
  health?:     'healthy' | 'unhealthy' | 'starting' | 'none';
  healthCheckDeclared?: boolean;
  healthCheck?: {
    completedAt:    string;
    exitCode:       number;
    startedAt?:     string;
    failingStreak?: number;
    retries?:       number;
    maxAgeMs?:      number;
  };
  startedAt?:  string;
  internalNetwork?: { group: string; id: string };
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` mencetak informasi ini.

Kesehatan merupakan probe Docker terkini hanya ketika kontainer berstatus `running`. Kontainer yang berhenti,
dijeda, atau sedang memulai ulang melaporkan status siklus hidupnya dan `health: none`;
probe tersimpan milik Docker dari eksekusi sebelumnya tidak digunakan kembali sebagai keputusan saat ini.
`startedAt` dan `healthCheck` (`{ completedAt, exitCode }`) diisi pada
`IStackInfraStatus['services'][name]` hanya saat kontainer berstatus `running`,
`exitCode` berupa bilangan bulat aman (safe integer), dan perbandingan presisi nanodetik memastikan
`completedAt >= startedAt` — probe dari inkarnasi kontainer sebelumnya
dibuang meskipun berada dalam milidetik yang sama. `healthCheck` adalah metadata diagnostik
untuk probe native terakhir yang selesai (berbeda dari `health` agregat, dan nilainya
dapat berulang di setiap polling selama belum ada probe baru yang selesai). Admisi preservasi
dan `doctor` (`infra.health-probe`) mewajibkan probe native yang baru:
string `healthy` agregat Docker tidak lagi memadai jika probe selesai terbaru
untuk `(containerId, startedAt)` saat ini hilang, kedaluwarsa (lebih lama dari
60 detik secara bawaan atau `interval + timeout`), atau gagal (`exitCode !== 0` atau
`failingStreak > 0`); preflight preservasi melaporkan `probe-pending` ketika probe yang kedaluwarsa
atau gagal berada pada generasi kontainer yang tidak berubah dan seharusnya sehat
(memungkinkan penerimaan pasca-mulai menunggu dalam batas waktu observasinya) dan
memblokir dengan `probe-unverified` ketika bukti probe tidak dapat dipastikan.
Kegagalan exit, OOM kill, dan alasannya tetap tersedia di `error`. Pembacaan yang sama
menyuplai CLI, Console (**Not ready**), dan topologi.

Setelah daemon Docker lokal dimulai ulang, kontainer `always`/`unless-stopped` yang dipertahankan
dan keluar dengan kode `255` dipulihkan secara otomatis ketika kontainer sekerabat dimulai ulang
dalam waktu dua menit, dan gateway checkout yang dimuat ulang memverifikasi pohon terpasang
serta byte Lua terhadap worker pengganti (gunakan `omnitron stack revalidate --checkout-restart`
atau `xec update revalidate` untuk menjembatani backend yang lebih lama).

## Loop rekonsiliasi {#reconcile-loop}

Rekonsiliator berkala berjalan di dalam daemon:

```mermaid
flowchart LR
  T((tick)) --> Read[Read declared services]
  Read --> List[List actual containers]
  List --> Diff[Diff declared vs actual]
  Diff --> Decide{action}
  Decide -- missing --> Create[Create + start]
  Decide -- stopped --> Start[Start it again]
  Decide -- changed-spec --> Recreate[Stop + remove + create]
  Decide -- unhealthy --> Confirm{Fresh failures + elapsed grace?}
  Confirm -- no --> Wait[Keep container and report reason]
  Confirm -- yes --> Delay{Recovery backoff elapsed?}
  Delay -- no --> Wait
  Delay -- yes --> Verify{Same incarnation still failing?}
  Verify -- no --> Wait
  Verify -- yes --> Rebuild[Remove + create under service lock]
  Decide -- restarting --> Yield[Yield to Docker]
  Decide -- ok --> NoOp[Skip]
  Create --> Update[Update state]
  Start --> Update
  Recreate --> Update
  Rebuild --> Update
```

Rekonsiliator berjalan setiap 30 detik, serta sesuai permintaan (`omnitron infra up` /
`infra down`).

### Menerapkan deklarasi yang berubah {#applying-changed-declarations}

Setelah membaca ulang konfigurasi proyek, memulai stack yang berhenti atau gagal
akan menyelesaikan ulang deklarasi infrastruktur saat ini. Manajer lokal dan node
penerima menerapkan rencana ini melalui jalur provisi yang sama. Observer yang
sudah ada digunakan kembali; deklarasi pertamanya bukanlah cache permanen. Memulai
stack yang sudah berjalan tetap bersifat idempoten dan tidak menerapkan perubahan konfigurasi.

Image, environment, mount, command, atau pemeriksaan kesehatan native yang berubah
melewati rekonsiliasi spesifikasi normal. Hanya kontainer yang terdampak yang dibuat
ulang; layanan yang tidak berubah tetap mempertahankan identitas native-nya. Volume
bernama tetap di tempatnya. Mengubah pengaturan database atau bucket membatalkan
validitas hasil kesiapan sebelumnya meskipun spesifikasi kontainer tidak berubah, dan
pengaturan yang diperlukan harus berhasil kembali. Penggantian kontainer dapat
mengganggu layanan yang terdampak: rencanakan gangguan tersebut dan verifikasi
kompatibilitas data/skema sebelum menerapkan deklarasi yang berubah.

Kandidat lengkap diselesaikan sebelum mengganti definisi sebelumnya. Penyapuan
kesehatan sebelumnya, rekonsiliasi native, dan pembersihan endpoint dikosongkan
terlebih dahulu. Provisi konkuren, penghentian, penyegaran kepemilikan, atau serah
terima backend tidak dapat secara diam-diam mengakui operasi yang bertentangan
untuk stack yang sama. Percobaan ulang yang gagal mempertahankan observer dan status
yang diinginkan yang telah diterima untuk diagnosis dan percobaan ulang. Resolusi
yang tidak valid membiarkan definisi sebelumnya tetap utuh.

Menghapus deklarasi akan melepaskan observer-nya; tindakan ini **tidak** menghapus
kontainer tersebut atau datanya. Penghapusan eksplisit tetap memerlukan jalur
penghentian yang ditinjau secara normal untuk sumber daya yang dimiliki oleh stack.
Penyegaran kepemilikan yang hanya untuk pemantauan juga tetap terpisah: tindakan ini
tidak dapat mengubah spesifikasi kontainer yang dipertahankan.

Jalankan `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
dari `apps/omnitron` setelah membangun untuk menguji rekonfigurasi native, percobaan
ulang idempoten, dan penghentian/pengaktifan yang ditinjau dengan sentinel volume yang
dipertahankan. Fixture ini menggunakan dua kontainer terisolasi dari `alpine:3.24`
yang di-cache, tidak mempublikasikan port apa pun, dan hanya menghapus kontainernya
sendiri serta volume sementara setelah verifikasi.

### Kontainer yang Anda hentikan muncul kembali {#a-container-you-stopped-comes-back}

Ini adalah cabang yang paling sering ditemui operator pertama kali dan mudah
disalahartikan sebagai hal lain. **Layanan yang dideklarasikan tetapi tidak berjalan
akan dimulai ulang dalam satu tick** — hingga 30 detik setelah Anda menghentikannya,
`docker stop` tampak dibatalkan. Daemon mencatat log `Service not running — auto-restarting`.

Hal ini penting diketahui sebelum Anda mencoba mereproduksi gangguan terhadap
infrastruktur: `docker stop sample-dev-redis` hanya bertahan hingga tick
rekonsiliasi berikutnya, bukan membuat layanan tetap mati. `RestartCount` milik
kontainer itu sendiri tetap `0` — bukan Docker yang melakukannya — sementara
`StartedAt` berubah, yang merupakan cara Anda membedakannya dari kebijakan restart
Docker. Untuk menjaga agar layanan tetap mati, hentikan melalui `omnitron infra down`
(yang merupakan intensi yang dideklarasikan, bukan penyimpangan yang dikoreksi oleh
rekonsiliator), atau jalankan kontainer sementara yang tidak dikelola oleh daemon.

### Kapan rekonsiliator berhenti mencoba {#when-it-stops-trying}

Restart yang gagal akan memasuki backoff eksponensial: 30 detik, berlipat ganda
hingga batas maksimum 15 menit. Pemulihan kontainer yang berjalan dengan status
**unhealthy** menggunakan penundaan yang sama dan menghitung setiap upaya pembuatan
ulang, termasuk pembuatan yang berhasil tetapi kontainer barunya belum menjadi sehat.
`starting`, kesehatan yang tidak diketahui, dan panggilan pembuatan yang berhasil
tidak menandakan pemulihan. Kontainer yang berjalan dan diamati sebagai `healthy`
(atau tidak mendeklarasikan probe native), tanpa ada pengaturan wajib yang gagal,
akan menghapus penundaan tersebut. Backoff tetap terlihat di log diagnostik daemon.

Pemulihan status unhealthy memerlukan semua hal berikut:

- Probe Docker yang selesai dan gagal secara terpisah untuk ID kontainer lengkap dan
  `StartedAt` yang sama; membaca ulang satu hasil yang di-cache tidak dihitung
  sebagai kegagalan lain.
- Setidaknya 60 detik sejak pengamatan valid pertama dari inkarnasi unhealthy
  tersebut, dengan kegagalan baru pada atau setelah batas waktu tersebut.
- Probe terakhir tidak lebih lama dari 60 detik, tidak bertanggal di masa depan atau
  sebelum waktu mulai kontainer saat ini. Bukti native yang hilang atau tidak valid
  membiarkan kontainer tetap di tempatnya dan mencatat alasan mengapa pemulihan
  sedang menunggu.
- Penundaan percobaan ulang yang telah kedaluwarsa dan inspeksi native baru sesaat
  sebelum penghapusan. Kontainer yang telah pulih, di-restart, atau diganti akan
  membatalkan keputusan tersebut.

Status `restarting` milik Docker sendiri diserahkan pada kebijakan restart
native-nya. Pemulihan kesehatan otomatis dan provisi biasa menggunakan kunci mutasi
per-kontainer yang sama, dan keduanya dikosongkan sebelum kepemilikan pemantauan
diserahterimakan. Hanya ID native yang persis dengan label alokasi Omnitron yang
cocok yang dapat dihapus. Output perintah probe dikecualikan dari `healthCheck`;
metadata hanya berisi waktu penyelesaian dan kode keluar, sehingga output perintah
tidak dapat bocor melalui bidang diagnostik ini.

Serah terima backend mempertahankan bukti kegagalan native dan penundaan percobaan
ulang. Mengimpor snapshot yang lebih lama memulai jendela konfirmasi baru: jumlah
polling historis tidak dapat membuktikan kegagalan yang berbeda. Rollback ke backend
yang lebih lama akan memulihkan kebijakan pemulihan versi tersebut; hal itu tidak
mempertahankan jaminan keamanan yang lebih baru.

Untuk memverifikasi timestamp probe Docker yang sebenarnya dan masa tenggang yang
telah berlalu, jalankan `node test/runtime/native-health-recovery.mjs dist` dari
`apps/omnitron` setelah membangun. Pengujian ini menggunakan image `alpine:3.24`
yang di-cache dalam satu kontainer sekali pakai dengan 0,25 CPU, memori 32 MiB,
tanpa jaringan, port, atau volume. Pengujian ini mengamati kegagalan dan pemulihan
aktual selama setidaknya 60 detik, lalu hanya menghapus kontainernya sendiri.

## Pembersih endpoint phantom {#phantom-endpoint-janitor}

Aplikasi yang mengalami crash atau dihapus akan meninggalkan injeksi env usang di
state store. Pembersih phantom menyapu hal ini:

- Endpoint yang hanya direferensikan oleh aplikasi yang telah dihapus → ditandai sebagai phantom.
- Endpoint phantom yang lebih tua dari jendela retensi dihapus dari state store.
- Kontainer Docker yang mendasarinya tidak dihapus kecuali diminta secara eksplisit
  (operator mungkin ingin tetap menyimpan data).

## Secret dalam infrastruktur {#secrets-in-infrastructure}

Dideklarasikan melalui `secrets` per layanan:

```json
{
  "secrets": {
    "db_password": { "secret": "production_db_password" },
    "api_key":     { "secret": "search_api_key" }
  },
  "env": {
    "DB_PASS": "${secret:db_password}",
    "API_KEY": "${secret:api_key}"
  }
}
```

String sebelum `:` adalah nama logis yang digunakan dalam template; `{ secret: 'X' }`
merujuk pada kunci di penyimpanan secret terenkripsi milik daemon
(`omnitron secret set X ...`). Secret diselesaikan **pada waktu injeksi** — tidak
pernah ditulis ke disk.

## Pemeriksaan kesehatan per layanan {#health-checks-per-service}

Pemeriksaan kesehatan adalah satu pasangan `{ type, target }` yang terdiskriminasi,
bukan sekumpulan blok probe bersarang:

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: {
    port: string;
    method: string;
    path?: string;
    auth?: { type?: 'digest' | 'basic'; user: string; password: string } | { type: 'cookie'; file: string };
    report?: string[];               // fields surfaced by `omnitron infra inspect`
    boundedProbe?: boolean;          // opt-in: exec curl budgeted inside Docker timeout
    requireResult?: boolean;         // requires boundedProbe + curl 8.4+ + jq
    resultProfile?: 'strict-v1';     // opt-in: process-group watchdog + streaming jq duplicate-field rejection
    probeNetrcFile?: string;         // absolute container path to read-only localhost netrc
    probeNetrcAuth?: 'basic' | 'digest';
  };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

Empat jenis probe — `http`, `tcp`, `command`, dan `jsonrpc` (untuk daemon JSON-RPC 2.0
dan node RPC). Gerbang infrastruktur menggunakan probe ini untuk memutuskan kapan
harus membuka gerbang mulai bagi aplikasi dependen.

### Probe JSON-RPC terbatas dan akun probe privat {#bounded-jsonrpc-probes}

Pemeriksaan kesehatan JSON-RPC mempertahankan perintah `CMD-SHELL` dan
`containerSpecHash` yang ada kecuali Anda memilih untuk mengaktifkan
`boundedProbe: true` (`docker.healthCheck` yang eksplisit selalu diutamakan). Mengubah
toggle `boundedProbe` akan mengubah pemeriksaan kesehatan Docker yang bersifat
imutabel dan memerlukan penggantian kontainer yang ditinjau di kedua arah
(`--infrastructure preserve` menolak ketidakcocokan spesifikasi):

- **Batas waktu teranggarkan & flag `curl` yang aman:** Memerlukan `timeout >= 2ms`
  Docker luar (default `'10s'`). Omnitron menganggarkan total waktu transfer sebesar
  80% dari batas waktu Docker dan batas waktu koneksi setengahnya hingga maksimal `2s`
  (min `1ms`; misalnya, `10s` → koneksi `2s`, `--max-time` `8s`) serta menjalankan
  `curl -q -sf --globoff --noproxy '*'` (menonaktifkan `.curlrc`, proxy, dan globbing
  URL). Tanpa `requireResult`, ia mengganti shell luar dengan `exec curl ... --output /dev/null`.
- **Validasi JSON-RPC 2.0 yang ketat (`requireResult: true`):** Memerlukan
  `boundedProbe: true`, `curl` 8.4+, dan `jq` di dalam kontainer. Membatasi ukuran
  respons pada `--max-filesize 65536` (64 KiB) dan memverifikasi kode keluar curl `0`,
  HTTP `200`, serta satu objek JSON-RPC 2.0 (`jsonrpc == "2.0"`, `id == "health"`,
  tidak ada bidang `error`, `has("result")`, `.result != null` — `false` dan `0`
  dianggap valid — dan angka terbatas). Jika `jq` tidak ada, probe akan gagal; isi
  respons dan error parsing dibuang agar output probe tidak dapat bocor.
- **Profil streaming ketat (`resultProfile: 'strict-v1'`):** Penguatan opsional yang
  memerlukan `boundedProbe: true`, `requireResult: true`, `timeout >= 1s` Docker luar,
  `/bin/sh` POSIX, `curl` 8.4+, `jq` 1.7+ (`--stream`), `timeout` GNU coreutils
  (pensinyalan grup proses tanpa `--foreground`), dan init kontainer yang menuai
  proses turunan yang telah keluar. `curl` menerima 70% dari batas waktu Docker
  (`--max-filesize 65536`), pengawas `LC_ALL=C timeout --signal=KILL` independen pada
  80% menghentikan seluruh grup proses (termasuk parser `jq` yang macet), dan
  `jq -ne --stream` menolak bidang amplop tingkat atas yang duplikat (termasuk ejaan
  ter-escape dan nilai objek yang terpisah), kedalaman bersarang `> 64`, serta angka
  non-finite/NaN sebelum `jq` dapat meringkasnya. Menghilangkan `resultProfile`
  mempertahankan perintah yang dihasilkan sebelumnya secara byte-demi-byte.
- **Kredensial probe yang diprovisikan oleh vault (`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`):**
  Provisikan atau rotasikan kredensial dengan
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  yang menulis `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dalam
  direktori `0700`). Pasang **direktori induk** secara read-only (`readonly: true`,
  jangan pernah menggunakan bind file langsung yang menyematkan inode lama saat rotasi
  atomik) di `docker.volumes`, lalu atur `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`, dan hilangkan `auth`
  inline. Pada grup layanan terisolasi, menyetel override stack
  `internalProbeAuth: 'basic' | 'digest'` secara otomatis memberlakukan
  `boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, dan
  volume `probe-netrc` read-only khusus yang dipasang di `/run/probe/health.netrc`
  (diisi dari inode `health.netrc` lokal yang disematkan setelah pembuatan kontainer
  tanpa menulis kredensial ke dalam digest atau tanda terima; `jsonrpc.auth` inline
  dilarang). Daemon yang diautentikasi dengan cookie memerlukan `command` khusus atau
  `docker.healthCheck`.

## Integrasi API gateway {#api-gateway-integration}

Ketika `gateway` dikonfigurasi (preset atau kustom), Omnitron mewujudkan konfigurasi
OpenResty dari `configDir` Anda ditambah peta upstream yang dibuat secara otomatis
(dirender oleh `gateway-render.ts` dan `presets/gateway-openresty.ts`).

```mermaid
flowchart LR
  Apps[Per-app HTTP ports]
  Apps --> Upstream[Generated upstream map]
  ConfigDir[Operator-written nginx config<br/>references upstreams by name]
  Upstream --> Mount[Mount into OpenResty container]
  ConfigDir --> Mount
  Mount --> Gateway[OpenResty / Lua]
  Gateway --> Browser
```

Ini berarti proses aplikasi Anda dapat berpindah port dan konfigurasi nginx yang ditulis
operator tidak berubah — peta upstream yang dihasilkan selalu menunjuk ke lokasi saat
ini. Atur `GATEWAY_UPSTREAM_TRANSPORT=unix` saat merutekan ke soket domain Unix
lokal; Omnitron hanya membuka aturan firewall TCP host bersyarat ketika upstream TCP
memerlukannya.

## Ingress publik milik host {#host-owned-public-ingress}

Untuk host Linux produksi multi-tenant, `OmnitronInfra` memiliki satu kontainer
OpenResty publik yang berdiri sendiri terlepas dari stack aplikasi dan restart daemon.
Kontainer ini membawa label `omnitron.host-ingress.*` khusus dan secara sengaja
menghilangkan label `omnitron.managed`, proyek, dan stack agar pembongkaran stack serta
`infra down` biasa tidak pernah memilihnya. State dan snapshot sertifikat privat yang
immutabel berada di `~/.omnitron/host-ingress` (cadangkan dengan izin akses yang ketat);
publikasi menggunakan `--pull never` terhadap image yang disematkan dengan digest
`@sha256:...`, kunci `flock` Linux, dan batas kontainer yang terukur (`1` worker, `1` CPU,
`256 MiB` RAM, `64` PID, `64 MiB` tmpfs).

Konfigurasikan host satu kali (pengaturan bersifat immutabel setelah dikonfigurasi;
listener kontrol hanya melakukan bind ke `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` menentukan `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot`, dan `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
atau `{ "mode": "direct", "trustedCidrs": [] }`). Host HTTP yang tidak dikenal dan
TLS SNI yang tidak dikenal akan ditolak.

Aplikasi memublikasikan rute melalui generasi compare-and-swap yang dikunci oleh
tuple pemilik lengkap `(project, stack, app)` (`expectedGeneration: null` hanya pada
publikasi pertama; upstream dibatasi ke literal `127.0.0.1` atau `::1`; `maxBodyBytes`
memiliki nilai default `16 MiB` dengan batas `1–128 MiB`):

| Perintah | Efek |
| ------- | ------ |
| `omnitron --json infra ingress status` | Status baca-saja: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Pemeriksaan admisi baca-saja (kepemilikan, port yang dicadangkan, skema, kecocokan SAN/kunci sertifikat; melaporkan `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging immutabel + `nginx -t` nyata tanpa mengubah `current` (`nativeConfigValidated: true`, mengembalikan `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Publikasi symlink atomik + konfirmasi generasi loopback (mendukung `preparedOwnerRevision` dan `takeover` lama awal) |
| `omnitron --json infra ingress remove <manifest>` | Menghapus satu pemilik `(project, stack, app)` sambil menjaga tenant lain tetap utuh |
| `omnitron --json infra ingress restore <manifest>` | Melakukan rollback satu pemilik ke `fromGeneration` yang dijaga oleh `expectedGeneration` + `expectedOwnerRevision` tanpa memengaruhi tenant lain |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Melakukan rollback serah terima origin lama sequence-1 awal sebelum tenant kedua bergabung |
| `omnitron --json infra ingress recover` | Menyelesaikan atau melakukan rollback jurnal publikasi atau takeover yang terputus setelah crash |

Untuk menempatkan satu tenant ke dalam mode pemeliharaan selama deployment tanpa mengganggu
tenant lain, pertahankan domain, TLS, dan `reservedPorts` miliknya lalu ganti
lokasi-lokasinya dengan `[{ "path": "/", "deny": 503 }]` (menyajikan `503`, `Retry-After: 60`,
`Cache-Control: no-store`). Untuk migrasi awal dari origin jaringan-host milik aplikasi,
sertakan deskriptor `takeover` (`containerId`, `containerName`,
`expectedLabels`, dan probe DER leaf `certificateSha256` yang disematkan) pada
`validate`/`apply` pertama; `stack start --infrastructure preserve --dry-run` melacak
pendahulu yang terverifikasi di bawah `retainedIngress`. `stack stop` penuh kini dapat
menyelesaikan penghapusan proyek asli setelah rute-rutenya ditarik,
memverifikasi generasi penyajian berikutnya, proxy host aktif, dan identitas pendahulu yang
dihentikan sambil memblokir pembuatan ulang otomatis selama penghentian yang belum selesai.
Lihat [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-INGRESS.md).

## Root penyimpanan dan reservasi batch {#storage-roots-and-batch-reservations}

Pekerjaan berdurasi panjang yang memperbesar volume lokal atau penyimpanan objek MinIO dapat
mengoordinasikan kapasitas melalui reservasi SQLite milik controller alih-alih berebut
ruang disk kosong. Simpan identitas sistem berkas lokal-instans (`device` + `inode`)
untuk image VM, penyimpanan pendukung, dan direktori scratch dengan
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
(nilai awal dapat di-seed melalui `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT`, dan `OMNITRON_STORAGE_SCRATCH_ROOT`, disimpan secara persisten
di bawah `SavedDaemonConfig.storageRoots` dan tidak pernah diekspos di pengaturan daemon RPC).
Pada daemon master terkelola dengan root penyimpanan virtual yang dikonfigurasi, root yang sama
ini juga mengaktifkan [perlindungan cadangan metrik controller](./observability.md#metric-persistence-and-confirmation).

Tiga subpath publik mengekspos helper admisi bersama, anggaran, dan pemasangan
worker tepercaya:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `readStorageHeadroom`,
  `storageTopology`, `storageSuccessor`, `StorageJournalFullError`, serta tipe
  `StorageHeadroom`, `StoragePeak`, `StoragePeakHeadroom`,
  `StorageDeclineGuard`, `StorageDeclineGuardRequest`, `StorageDeclineRelease`,
  `StorageUnapprovedDecline`, `StorageDeclineOptions`, `StorageRecoveryOptions`,
  `StorageJobKey`, `StorageRecovery`, `StorageObligation`) — mencadangkan
  pertumbuhan puncak di seluruh perangkat bersama, batas per-mount, dan root
  VM/backing/scratch (memperhitungkan pertumbuhan `2x` pada `minio-data`), mengirimkan setiap batch
  terhadap observasi baru (`OmnitronInfra.observeStorage`, `storageStatus`,
  `guardStorageDecline`, `reserveStorage`, `submitStorage`, `settleStorage`),
  dan mempertahankan tiket yang belum diselesaikan di seluruh restart controller. Teruskan
  `observedSettlement: true` pada `StorageBatch` untuk mewajibkan kesetaraan tiket mendalam yang
  persis (`isDeepStrictEqual`) pada `submitStorage`/`settleStorage`, pemeriksaan ulang
  penuh atas **setiap** hold aktif sebelum pengiriman (gagal jika ada hold yang
  berubah saat observasi baru berjalan), dan observasi pasca-penulisan baru
  (`settleStorage({ ticket, outcome, snapshot })`) yang cocok dengan pemilik dan
  topologi saat ini sebelum melepaskan kapasitas (jika controller lama menghilangkan
  `observedSettlement: true` pada lease yang dikembalikan, `runStorageBatch` membatalkan
  reservasi yang belum dikirim dan mengembalikan `{ state: 'reconcile', batch }`
  alih-alih kembali ke penulisan tanpa perlindungan). Panggil
  `readStorageHeadroom(authority, policy, observation)` (secara opsional meneruskan
  argumen ke-4 `peak: StoragePeak`) untuk menghitung headroom dasar pasif yang diperiksa
  pemilik (`StorageHeadroom`) atau headroom puncak-terencana gabungan
  (`StoragePeakHeadroom`, termasuk `requiredBytes`, `deficitBytes`, dan
  `fitsPeak`) menggunakan model anggaran pool yang persis sama dengan admisi tanpa
  menyegarkan inventaris atau mencadangkan ruang (`storageStatus({ ...scope, headroom: snapshotId })`
  mengikat `StorageStatus.headroom` terhadap snapshot yang dipertahankan pemilik dan
  garis dasar hold aktif). Gunakan `storageTopology(snapshot)` dan
  `storageSuccessor(previous, successor)` untuk memeriksa kunci topologi dan memvalidasi
  epoch eksekusi yang lebih baru di seluruh pergantian instans. Batch berversi mengirimkan
  64-hex `jobVersion` dan `withdrawalDigest` pada `reserveStorage` (mewajibkan
  `snapshot.readyDecline === true` saat `withdrawalDigest` ditetapkan) dan memverifikasi
  `outstandingVersionDigest`, `withdrawalDigest`, dan `outstandingTopology` melalui
  `storageStatus` setelah `reserveStorage` maupun `submitStorage` sebelum
  mengklaim/mengeksekusi atau menyelesaikan; saat `withdrawalDigest` ditetapkan, penolakan
  kapasitas (`paused_capacity` termasuk `insufficient` / `expired`), ketiadaan
  `observedSettlement: true` pada lease yang dikembalikan, atau kedaluwarsa tiket pra-pengiriman
  akan mempertahankan reservasi dan mengembalikan `{ state: 'reconcile', batch }` hingga
  `declineReady` memverifikasi penarikan dan memajukan revisi.
  Sebelum persiapan restart runtime, penahanan rollback, atau serah terima backend,
  `OmnitronDaemon` memanggil `StorageAdmission.assertDrained()` dan menolak serah terima
  selama masih ada hold penyimpanan atau penjaga penurunan aktif yang belum diselesaikan. Setelah
  balasan hilang, lakukan rekonsiliasi melalui `OmnitronInfra.storageStatus` sebelum menyelesaikan
  atau mengirimkan lagi.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — menghitung
  cadangan per sistem berkas (kapasitas 1/64 yang dibatasi pada 1–8 GiB) dan headroom
  penulisan MinIO (batas bawah 1% ditambah 1 GiB untuk bagian berukuran tidak diketahui atau `2x`
  untuk bagian berukuran diketahui), serta mengekspos `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`)
  yang dipancarkan oleh `omnitron --json backend install` saat pemeriksaan cadangan menolak sebelum
  membuat salinan. Console **Containers → Check space** dan
  `omnitron doctor --volumes-only` membaca margin yang sama ini.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — meluncurkan
  `BootstrapProcess` terinstal berinstans-tunggal khusus yang **baru** di dalam
  proses pemilik tepercaya dan memasang satu `StorageExecutor` klaim-tunggal ke
  instans Titan yang terinstal tanpa bergabung dengan worker yang ada atau menemukan
  eksekutor dari ekspor atau konfigurasi worker. Memvalidasi objek opsi 9-kunci yang ketat
  (`bootstrapPath` sebagai entri aktif asli, `processName`, `definitionName` opsional
  saat alias rilis berbeda dari `defineSystem().name`,
  konstruktor `root` persis, `InstalledRuntimeContext` terverifikasi-langsung dengan
  `entry.mode === 'bootstrap'`, `executor` klaim-tunggal, `approval` non-nullish,
  `recoveryId` opsional, dan pemeriksaan keaktifan/lease `current()` yang dipanggil pada setiap
  batas startup). Menolak standby, `requestOnly`, `activation: 'after-ready'`,
  `portOffset`, `bundledModulePath`, pool multi-instans, atau hook
  `afterCreate` yang tidak ada. Menjalankan `executor.prepareAttachment(app, root, approval,
  recoveryId)` sebelum `afterCreate(app, ModuleClass)`, selalu memanggil `cancel()`
  di dalam `finally` dan menunggu `attached` saat `{ staged: true }`, menjaga eksekutor
  tetap terbuka hanya jika `attached === true` terkonfirmasi, serta menjamin pembongkaran
  penutupan-tunggal yang idempoten saat penolakan, kegagalan, atau `shutdown()`.

### Pekerjaan penyimpanan tepercaya dan jurnal lokal terbatas {#trusted-storage-jobs}

Untuk penjadwal tepercaya yang harus tetap bertahan saat worker mengalami crash tanpa mengeksekusi ganda atau melepaskan kapasitas yang telah dicadangkan secara prematur, pasangkan `openStorageJournal` dengan `bindStorageJob` (lihat [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/docs/storage-jobs.md)):

- **Penjepitan kebijakan (`StorageJobPolicy`) & prapemeriksaan cakupan (`doctor --storage-job`)**:
  menjepit `project`, `stack`, `job`, `expectedOwner`, hingga `32` destinasi `(service, role)` yang unik (`role` dalam `'postgres-data' | 'postgres-wal' | 'minio-data'`, `containerId` 64-heksa, `startedAt`, `mount` absolut, `maxBytes` positif), serta `maxScratchBytes` opsional. Setiap penjepitan `'postgres-data'` memerlukan penjepitan `'postgres-wal'` yang cocok untuk `service` yang sama (dan sebaliknya). Jalankan `omnitron --json doctor --storage-job <policy.json>` (`<= 128 KiB`, dimiliki oleh pemanggil, tanpa tautan atau izin tulis grup/publik; saling eksklusif dengan `--compare-volumes`) untuk memverifikasi cakupan kebijakan terhadap satu pemanggilan `OmnitronInfra.observeStorage()` tanpa mencadangkan ruang atau mengirim penulisan (`data.jobCoverage` dengan ordinal destinasi berbasis 1, `'scratch'`, `writeVerified: false`, serta temuan `infra.storage-job` jika cakupan tidak lengkap).
- **Invarian runtime dan sistem file (`openStorageJournal`)**: memuat `node:sqlite` secara malas dan memerlukan **POSIX + `node:sqlite` dengan `enableDefensive` dan `StatementSync.prototype.iterate`** (baseline teruji: **Node.js 24.13.0**). Path jurnal harus berupa path kanonik bebas symlink di dalam direktori `0700` yang dimiliki oleh `process.getuid()`, dengan file ber-tautan tunggal `0600` (`umask 077` disarankan) serta `integrityKey` 32-byte yang stabil dan disimpan di luar SQLite (dinolkan saat `close()`). Teruskan `create: true` **sekali** saat provisi dan hilangkan pada startup biasa. Seluruh metadata dan rekaman per slot diberi padding lebar tetap serta disegel dengan HMAC-SHA256 sehingga pembaruan terminal tidak pernah memperbesar basis data saat kapasitas penuh dan tidak ada ID bisnis, pemilik, mount, atau hash dalam teks biasa yang muncul di disk.
- **Kapasitas terbatas (`StorageJournalFullError`)**: `maxEntries` secara bawaan bernilai `1024` ID seumur hidup (termasuk entri yang telah diselesaikan dan di-rollback). `store.capacity()` melaporkan `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — pada `maxEntries = 1024`, `maxDatabaseBytes` adalah `8.25 MiB` (`(maxEntries + 32) * 8192`), `settlementReserveBytes` adalah `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`), dan `quotaBytes` adalah `25.75 MiB`. Menghabiskan anggaran ID atau kuota sistem file akan melempar `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`, `reason: 'limit' | 'storage'`).
- **Eksekusi, penarikan, dan pemulihan berpagar**: panggil `store.approve(approval)` hanya untuk operasi berwenang yang belum pernah terlihat sebelumnya, simpan `StorageJobKey` yang dikembalikan secara persisten, lalu jalankan `jobs.run(key.id)`. `run(id)` menggunakan `observedSettlement: true`, memverifikasi pemilik saat ini, versi pekerjaan yang tersimpan, bukti penarikan, dan topologi penyimpanan sebelum eksekusi, serta mengembalikan `{ state: 'reconcile', batch }` pada hasil apa pun yang tidak pasti. Setelah restart, buka kembali jurnal tanpa `create: true`, verifikasi `store.matchesApproval(reconstructed, savedKey)`, dan panggil `jobs.reconcile(savedKey.id)` — `reconcile` tidak pernah mencadangkan, mengirimkan, atau mengeksekusi pekerjaan baru dan tidak pernah memanggil `approve()`.
  - **`StorageApproval.evidence` & pencarian kewajiban/klaim baca-saja**: lampirkan `evidence: { proofSha256, review }` opsional (keduanya SHA-256 64-heksa huruf kecil) untuk mengikat persetujuan ke skema `'storage-job/2'` (`+192` byte slot cadangan, wajib persis sama pada `matchesApproval`; persetujuan lama tetap `'storage-job/1'`). Gunakan `store.readObligation(id, authority)` (`authority`: `storageStatus` + `observeStorage`) untuk memeriksa `StorageObligation` berbukti yang belum terselesaikan (termasuk reservasi yang sudah kedaluwarsa tetapi masih tertunda) tanpa menerbitkan, mengklaim, mengirimkan, atau menyelesaikan, serta `store.readClaim(key, approval)` untuk snapshot lokal `{ deadlineMs, dispatched }` bahkan setelah pemilik menutup tiket (kedaluwarsa tidak pernah menghapus klaim, dan kedua nilai tersebut tidak membuktikan commit aplikasi).
  - **Penjaga penolakan pra-persetujuan (`OmnitronInfra.guardStorageDecline` & `TrustedJournal.declineUnapproved`):** saat menolak kandidat sebelum `approve()` di-commit, peroleh eksklusi namespace yang tahan lama melalui `guardStorageDecline` (`StorageDeclineGuard`, terikat pada `attemptId`, `guardId`, `owner`, `revision`, `versionDigest`, `topology`, dan `guardBinding` SHA-256), yang memblokir `reserve`, `submit`, `declineReady`, dan serah terima pemilik hingga dilepaskan dengan `result: 'declined-unapproved' | 'approval-won'` dan `receiptDigest` (atau diklaim ulang di bawah `recovery: { successor, fenceDigest }`). Di jurnal lokal, `store.unapprovedKey(input)`, `store.declineUnapproved(input)` (menulis status terminal `'storage-job/declined-unapproved/1'` di slot jurnal yang sama untuk bersaing secara atomik dengan `approve()`) dan `store.readUnapprovedDecline(input)` mencatat dan mengonfirmasi penolakan pra-persetujuan di tengah balasan yang hilang.
  - **`store.declineReady(options: StorageDeclineOptions)`**: secara atomik mentransisikan entri `'ready'` yang belum diklaim ke `'withdrawn'` (`StorageJobEntry['state']`), memeriksa `storageStatus({ ...scope, declineId })` (`declineCheck: { id, released, sampledAfterMs }`), mewajibkan `measuredAt` dari pengamatan penarikan agar bernilai mutlak lebih besar daripada `sampledAfterMs` (jam pemilik), mengikat penjaga `approval-won` sebelumnya melalui `release?: Readonly<StorageDeclineRelease>`, mengirimkan `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })`, dan mengembalikan `true` hanya setelah mengonfirmasi bahwa pengendali mencatat `declined` pada `revision + 1` tanpa tanda terima aplikasi (`StorageJobJournal.withdrawalDigest?` memasok ringkasan bukti). Pengakuan yang hilang menjaga kewajiban tetap terbuka.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**: penyelesaian percobaan tunggal darurat untuk pekerjaan berversi yang terbukti telah di-commit, kedaluwarsa, dan terkirim setelah kehilangan pemilik secara tak terduga di bawah hibah eksekusi `successor` yang lebih baru secara ketat (epoch lebih tinggi dan ringkasan kebijakan akar yang identik). Memerlukan `readFence(key)` yang mengembalikan `StorageRecovery` (`outcome: 'committed'`, `successor`, `fenceDigest` 64-heksa), dua pengamatan baru setelah kedaluwarsa tiket di bawah `successor`, topologi penyimpanan yang tidak berubah, serta mencatat batas bawah `minimumEpoch` yang tahan lama di buku besar.

```ts
import { createHash } from 'node:crypto';
import {
  bindStorageJob,
  openStorageJournal,
  StorageJournalFullError,
  type StorageApproval,
  type StorageJobKey,
  type StorageJobPolicy,
  type StorageJobReceipt,
} from '@omnitron-dev/omnitron/storage-batch';
import type { IOmnitronInfraService } from '@omnitron-dev/omnitron/dto/services';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export async function runApprovedStorageJob(
  infra: IOmnitronInfraService,
  policy: StorageJobPolicy,
  integrityKey: Uint8Array,
  executeOnce: (key: Readonly<StorageJobKey>, expiresAt: string) => Promise<void>,
  readReceipt: (key: Readonly<StorageJobKey>) => Promise<StorageJobReceipt | undefined>,
) {
  const store = openStorageJournal({
    file: '/var/lib/scheduler/storage-journal.sqlite',
    integrityKey,
    policy,
    maxEntries: 1024,
    execute: executeOnce,
    readReceipt,
  });

  try {
    const jobs = bindStorageJob(infra, policy, store.journal);
    const approval: StorageApproval = {
      id: 'page-0042',
      revision: 0,
      subjectHash: sha256('svc:catalog-sync'),
      sourceHash: sha256('snapshot-2027-01-01'),
      cursorHash: sha256('cursor-0041'),
      intentHash: sha256('sync-pages:42'),
      scratchBytes: 16 * 1024 * 1024,
      volumes: policy.destinations.map(({ maxBytes, ...pin }) => ({
        ...pin,
        bytes: Math.min(maxBytes, 64 * 1024 * 1024),
      })),
    };

    const key = store.approve(approval);
    const result = await jobs.run(key.id);
    return result.state === 'reconcile'
      ? await jobs.reconcile(key.id)
      : result;
  } catch (error) {
    if (error instanceof StorageJournalFullError) {
      throw new Error(`Storage journal full (${error.reason})`, { cause: error });
    }
    throw error;
  } finally {
    store.close();
  }
}
```

## Binding infrastruktur yang dipertahankan {#retained-infrastructure-bindings}

Saat memigrasikan stack dari infrastruktur lama milik host (`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`) berjalan melalui soket Unix lokal sebagai protokol kustodian eksplisit menggunakan penyegelan bilateral Ed25519 + X25519 ECDH-ES/A256GCM:

| Perintah | Efek |
| ------- | ---- |
| `omnitron retained-bindings identity` | Mencetak identitas kunci publik kustodian untuk penyegelan bilateral |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Menyetujui tiket binding lama yang telah ditinjau terhadap ringkasan deklarasinya yang persis |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Menyegel atau menerapkan kapsul binding yang telah disetujui ke file output baru |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Mencabut tiket binding yang sebelumnya telah disetujui |

## Antarmuka CLI {#cli-surface}

| Perintah | Efek |
| ------- | ---- |
| `omnitron infra up` | Memprovisikan seluruh infrastruktur |
| `omnitron infra down` | Menghentikan dan menghapus kontainer mandiri yang dimiliki berdasarkan ID Docker yang teramati. Volumenya tetap dipertahankan. Flag `--volumes` lama mengembalikan error. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventaris host lokal atau kontainer yang teramati serta penyiapan untuk stack yang dipilih |
| `omnitron infra logs [service] [-f] [-n N]` | Mengikuti log kontainer |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Membuka shell PostgreSQL milik stack lokal atau menjalankan SQL satu kali. Perintah mengembalikan status keluar klien. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Membuka shell Redis milik stack lokal atau mengeksekusi perintah Redis pada basis data yang dipilih. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Meninjau, mengeksekusi, atau memeriksa migrasi untuk stack terdaftar (termasuk migrasi rilis lokal yang telah disiapkan dengan `--release --ledger`) atau menjalankan skrip migrasi workspace mandiri sesuai urutan dependensi. Lihat [Migrasi basis data](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Membuat ulang kontainer mandiri yang dimiliki dan menggunakan kembali volume yang sudah ada. |

Ketika beberapa stack memiliki layanan yang sama pada satu host, pilih stack pemilik secara eksplisit. CLI mencocokkan label proyek dan stack lalu membuka kontainer yang diperiksa berdasarkan ID. Basis data aplikasi terlingkup yang tidak ditemukan akan mengakhiri perintah dengan error. Untuk stack jarak jauh, buka terminal pada nodenya dan jalankan perintah tersebut di sana.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Referensi lengkap: [CLI / Infrastruktur](./cli.md#infrastructure).

## Mode kegagalan {#failure-modes}

| Gejala | Penyebab | Perbaikan |
| ------- | ----- | --- |
| Aplikasi terjebak "waiting for infrastructure" | Layanan kritis tidak sehat atau mengalami timeout | `omnitron infra status` untuk memeriksa; naikkan `startupTimeout` |
| `omnitron infra up` melaporkan tabrakan port | Dua stack memperebutkan port yang sama | Gunakan `portOffsets` di pengaturan stack |
| Rekonsilier terus membuat ulang kontainer | Image berubah tetapi cache usang | `docker pull` atau `omnitron infra reset` |
| Variabel lingkungan hantu di aplikasi | Deklarasi layanan lama belum dibersihkan | Petugas kebersihan hantu menanganinya secara otomatis; jalankan ulang setelah jendela retensi |
| Pemeriksaan kesehatan lulus tetapi aplikasi tidak dapat terhubung | Firewall jaringan / ketidakcocokan jaringan Docker | Verifikasi bahwa kontainer berada di jaringan yang tepat; periksa `omnitron infra logs <service>` |

## Anti-pola {#anti-patterns}

- **Menulis `DATABASE_URL` secara hardcode di kode aplikasi.** Tujuan utama subsistem ini adalah menyuntikkannya. Baca `process.env.DATABASE_URL`.
- **Melewatkan `critical: true` pada layanan penting.** Tanpanya, aplikasi berjalan sebelum basis data siap dan langsung crash. Nilai bawaannya adalah `true`; biarkan saja.
- **Berbagi satu instance `redis` antara dev dan staging tanpa offset DB.** Keyspace akan bertabrakan. Gunakan `portOffsets` dan `redisDbOffset`.
- **Menggunakan reset kontainer untuk mengosongkan basis data.** Reset mempertahankan volume bernama. Gunakan prosedur pemeliharaan basis data itu sendiri yang telah ditinjau untuk mengubah isinya.
- **Menyematkan rahasia di templat env sebagai literal.** Gunakan templat `${secret:X}`; daemon mendekripsinya saat penyuntikan.
- **Melewati resolver untuk menulis Docker compose secara manual.** Penyimpangan dari `omnitron.config.ts` menyebabkan rekonsilier bekerja berulang tanpa henti.

## Kesiapan sebelum provisi {#readiness-before-provisioning}

Gunakan `omnitron stack diagnose <project> <stack>` atau **Stacks → Diagnose** sebelum memulai suatu lingkungan. Ini adalah pengamatan, bukan eksekusi dry-run dari hook aplikasi. Perintah ini menyelesaikan rencana infrastruktur lokal menggunakan resolver yang sama dengan provisi, tanpa mencadangkan port atau mendaftarkan pemilik baru.

Persyaratan basis data dan bucket yang disimpulkan secara otomatis tetap bertahan meski ada penimpaan port atau kredensial secara eksplisit. Deklarasi yang saling bertentangan untuk kontainer yang sama akan menolak rencana alih-alih memilih spesifikasi aplikasi pertama secara diam-diam. Preset layanan yang tidak valid akan menggagalkan resolusi alih-alih beralih ke rencana lama yang berbeda. Lihat [Laporan kesiapan Console](./console.md#stacks) untuk cakupan dan [Kode keluar CLI](./cli.md#stack-management) untuk otomasi.

## Lihat juga {#see-also}

- [Konfigurasi](./configuration.md) — tempat `infrastructure: { ... }` berada
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Referensi layanan](./services-reference.md) — metode `OmnitronInfra`
- [Arsitektur](./architecture.md#infrastructure-subsystem) — letak subsistem ini
