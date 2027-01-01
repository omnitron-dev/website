---
sidebar_position: 8
id: "id/omnitron/infrastructure"
slug: "/id/docs/omnitron/infrastructure"
title: "Infrastruktur"
description: "Penyediaan deklaratif untuk Postgres / Redis / S3 / kontainer kustom."
locale: "id"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "e0cf3009a85e6383"
---

# Infrastruktur {#infrastructure}

Omnitron memperlakukan infrastruktur sebagai **dependensi deklaratif dari
aplikasi Anda**. Sebuah aplikasi mendeklarasikan apa yang dibutuhkannya (basis data Postgres,
instans Redis, daemon blockchain kustom, apa saja). Stack
pemilik menyediakan layanan yang belum ada, menyelesaikan parameter koneksi, dan
menyuntikkannya saat aplikasi dimulai. Alokasi node atau stack yang dikelola secara eksternal menggunakan
pengaturan koneksi eksplisit tanpa menyediakan salinan lain dari layanan tersebut.

Gunakan [ruang kerja topologi](./topology.md) untuk memeriksa penempatan dan binding.
Perbaikan lintas-node, penempatan sadar sumber daya, dan pemulihan data mengikuti
[desain control-plane](./resilient-control-plane.md); menyediakan kontainer saja
tidak mengimplementasikan jaminan tersebut.

Diverifikasi terhadap `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — layanan orkestrator
- `service-resolver.ts` — memilih penyedia yang tepat per stack
- `container-runtime.ts` — penyedia Docker
- `stack-infra-manager.ts` — siklus hidup per stack
- `server-registry.ts` — registri koneksi bare-metal
- `config-normalizer.ts` — validasi skema
- `host-ingress.service.ts` — siklus hidup ingress host bersama
- `host-ingress-config.ts` — konfigurasi gateway host
- `infrastructure-gate.ts` — penghalang kesiapan (menahan start aplikasi hingga dependensi sehat)
- `phantom-endpoint-janitor.ts` — membersihkan resolusi mati
- `presets/` — preset bawaan (postgres, redis, minio, openresty, tor)
- `runtime/` — kontrak runtime penyedia
- `types.ts` — tipe publik
:::

## Dua lapisan deklarasi {#two-layers-of-declaration}

| Lapisan | Apa yang Anda deklarasikan | Di mana |
| ------- | -------------------------- | ------- |
| **Ekosistem** | Layanan apa yang ada untuk seluruh proyek | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplikasi** | Apa yang dibutuhkan aplikasi spesifik ini | `config/default.json` → `omnitron: { ... }` |

Lapisan ekosistem menyatakan "kami menjalankan Postgres di port 5432 dengan basis data
ini"; lapisan aplikasi menyatakan "saya membutuhkan akses ke basis data `main`
dengan variabel env ini". Resolver menghubungkan keduanya
bersama-sama.

## Kepemilikan infrastruktur {#infrastructure-ownership}

Penemuan dependensi menjawab apa yang dibutuhkan oleh sebuah aplikasi. Hal tersebut tidak memberikan izin
kepada setiap node untuk menyediakan dependensi tersebut atau menjalankan migrasinya. `infrastructureOwnership`
milik sebuah stack mendeklarasikan tanggung jawab tersebut:

| Mode | Tanggung jawab |
| --- | --- |
| `stack` (bawaan) | Stack menggabungkan kebutuhan yang ditemukan dengan deklarasi infrastruktur, menyediakan layanan, dan memiliki migrasinya |
| `controller` | Alokasi node lokal yang dihasilkan menjalankan aplikasi menggunakan pengaturan koneksi yang dipasok controller; `managedOrigin`-nya mengidentifikasi proyek/stack sumber |
| `external` | Stack menjalankan aplikasi terhadap layanan yang sudah ada yang dikonfigurasi secara eksplisit; operator eksternal memiliki tanggung jawab penyediaan dan migrasi |

Alokasi yang dihasilkan menyertakan kedua bidang tersebut secara bersamaan:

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
`sample/deployed` baru, mengganti endpoint basis data/Redis bawaan, atau menjalankan ulang
migrasi. Alokasi yang dihasilkan mempertahankan konfigurasi aplikasi yang telah diselesaikan
serta binding sumber eksplisitnya. Hal ini mengatur tahap penyediaan dan migrasi
Omnitron; hook startup milik aplikasi tetap mengikuti konfigurasi
aplikasi itu sendiri dan harus mematuhi kebijakan kepemilikan yang sama.

Mode non-pemilik hanya berlaku untuk alokasi aplikasi lokal, bukan stack
remote/klaster milik controller. Mode ini menolak deklarasi infrastruktur tingkat stack dan
`serviceOverrides`, serta mengabaikan default ekosistem milik stack lain;
berikan koneksi aplikasi secara eksplisit. Stack pemilik tetap
dapat menggunakan override eksternal per layanan ketika hanya sebagian dependensi
yang bersifat eksternal. Diagnostik kepemilikan membedakan kasus-kasus ini dari daemon
Docker yang tidak tersedia. Kesiapan eksternal tetap berstatus **unknown** hingga keterjangkauan endpoint,
kredensial, dan skema diverifikasi oleh pemeriksaan yang sesuai; melewatkan penyediaan
bukanlah bukti bahwa suatu basis data telah siap.

Pembaruan kepemilikan dapat melepaskan monitor dalam-proses yang sudah usang ketika sebuah stack menjadi
non-pemilik. Pembaruan ini tidak menghentikan atau menghapus kontainer, mengubah volume, atau menjalankan migrasi.
Alokasi lama dengan `managedOrigin` tetapi tanpa mode kepemilikan eksplisit akan gagal
secara tertutup hingga dimigrasikan. Konfigurasi tergenerasi lama yang tidak terikat tidak dapat diidentifikasi
dari namanya; konfigurasi tersebut membutuhkan binding sumber yang diaudit dan runtime yang kompatibel. Generator baru
tidak memperbaiki node yang sedang berjalan secara retroaktif.

Penghentian pemeliharaan dengan `--keep-infrastructure` juga mempertahankan kebijakan
preservasi yang tahan lama. Start preservasi yang ditinjau akan memeriksa ulang sumber daya
asli yang ada tanpa menyediakan ulang atau menjalankan ulang penyiapan dan migrasi. Start biasa
dan autostart tidak dapat melewati kebijakan tersebut. Ikuti [tinjauan start preservasi](./cli.md#restart-with-preserved-infrastructure)
saat melanjutkan rilis yang dipertahankan; pilih rekonsiliasi yang ditinjau secara terpisah
hanya jika perubahan tersebut memang dimaksudkan.

## Kesiapan mencakup penyiapan layanan yang diperlukan {#readiness-includes-required-service-setup}

Kontainer yang berjalan, pemeriksaan kesehatan asli yang berhasil, dan penyiapan layanan yang selesai
adalah tiga fakta yang terpisah. Omnitron mempertahankan ketiganya. Preset dengan `postProvision` harus
selesai dengan sukses sebelum infrastruktur menjadi siap. Pembuatan basis data PostgreSQL
dan ekstensi yang diperlukan, serta pembuatan bucket MinIO dengan akses anonim
dinonaktifkan, merupakan penyiapan yang wajib. Keberhasilan parsial tidak mengizinkan stack melaporkan
status siap; diagnostik akan mengidentifikasi deklarasi yang gagal.

Gunakan `omnitron infra status --stack <project>/<stack>` atau `omnitron stack status
<project> <stack>` untuk melihat status dan alasan penyiapan. Console menampilkan bukti yang sama
di Containers dan infrastruktur stack. Kolom kesehatan Docker tetap berupa hasil probe
asli; kolom tersebut dapat menunjukkan `healthy` di samping penyiapan yang gagal. `pending` berarti penyiapan
belum selesai, `ready` mengonfirmasi penyelesaian untuk generasi kontainer yang diamati,
dan `failed` menyertakan alasannya. Pengamatan penyiapan yang tidak ada berarti **belum terverifikasi**;
daemon lama atau daftar native-only tidak dapat membuktikan bahwa penyiapan berhasil. Saat
daemon lokal tidak tersedia, `infra status` tanpa cakupan melabeli data native-only.

Tanpa `--stack`, inventaris mencakup mesin ini. Dengan `--stack example/dev`,
controller menyelesaikan proyek dan stack publik, lalu memilih kontainer lokal
berdasarkan label kepemilikan yang terdaftar. Untuk stack remote atau klaster, jawabannya
berasal dari node-node miliknya. Node yang melaporkan nol layanan diidentifikasi secara terpisah
dari node yang tidak melaporkan inventarisnya. Cakupan per-node yang tidak lengkap mengembalikan
kode keluar bukan nol dan mempertahankan baris dari node yang merespons. Jika controller
tidak dapat menyelesaikan stack yang diminta, perintah akan melaporkan kegagalan.

Penyiapan yang gagal dicoba ulang dengan backoff terbatas selama kesehatan asli mengizinkannya. Hal ini
tidak memulai ulang kontainer yang seharusnya sehat. Identitas kontainer baru, waktu restart,
atau perubahan deklarasi penyiapan membatalkan konfirmasi sebelumnya. Serah terima backend
mempertahankan pengamatan; polling asli tidak dapat menghapus penyiapan yang gagal.
Backend yang lebih lama tidak memberlakukan diagnostik penyiapan baru ini setelah rollback.

Hook preset kustom harus bersifat idempoten dan melempar galat pada setiap kegagalan langkah yang diwajibkan.
Ekstensi PostgreSQL harus tersedia di image yang dipilih. Percobaan ulang penyiapan MinIO memulihkan
`anonymous=none` bahkan untuk bucket yang dibuat oleh konfigurasi lama. Galat penyiapan
menggunakan diagnostik Titan dan menyensor kredensial layanan yang diketahui sebelum membatasi teks.
Hasil kesiapan infrastruktur tidak membuktikan migrasi skema aplikasi,
layanan eksternal, atau kesehatan aplikasi ujung-ke-ujung; semua itu memiliki pemeriksaan terpisah.

Pemeriksaan regresi asli `node test/runtime/preset-readiness.mjs dist` (dari
`apps/omnitron` setelah membangun) memerlukan image preset PostgreSQL dan MinIO yang tersimpan di cache.
Pemeriksaan ini hanya membuat kontainer privat tanpa jaringan atau port yang dipublikasikan, dengan
CPU/memori terbatas dan data berbasis memori, serta menghapus kontainer yang sama persis tersebut setelahnya.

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

Dua bentuk yang didukung per entri:

- **Preset shorthand** — `{ preset: 'postgres', config?: {...} }`.
  Registri preset mengembangkannya menjadi `IServiceRequirement` lengkap.
- **Full requirement** — objek `IServiceRequirement` langsung untuk
  layanan kustom.

### Preset bawaan {#built-in-presets}

| Preset | Tipe | Port bawaan | Catatan |
| ------ | ---- | ----------- | ------- |
| `postgres` | database | `5432` | Ekstensi, basis data, dan versi dapat dikonfigurasi |
| `redis` | cache | `6379` | Kebijakan maxmemory dapat dikonfigurasi |
| `minio` | storage | `9000` (API), `9001` (console) | Bucket, kuota, publik/privat |
| `openresty` | gateway | `8080` | Memasang `configDir`, Lua yang dapat dimuat ulang secara langsung |
| `tor` | daemon | dapat dikonfigurasi | Dukungan layanan tersembunyi |

Preset memiliki versi: menaikkan versi omnitron dapat mengubah
nilai bawaan preset, tetapi setiap proyek menyematkan konfigurasi ekosistemnya sendiri.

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

Masih berfungsi untuk kompatibilitas mundur, tetapi peta `services: { ... }`
yang terpadu adalah bentuk kanonik untuk ke depannya.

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
| `"database": true` | Otomatis membuat satu basis data untuk aplikasi ini di Postgres bersama; menyuntikkan `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Petunjuk dialek (arsitektur preset mendukung alternatif; saat ini hanya `postgres` yang tersedia sebagai bawaan) |
| `"redis": true` | Otomatis menetapkan indeks DB Redis di kontainer Redis bersama; menyuntikkan `REDIS_URL` |
| `"s3": true` | Bucket bawaan di MinIO bersama (dibangun dari Dockerfile MinIO bawaan kecuali disematkan melalui `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket bernama dengan kuota |

`database.dedicated` dan `redis.dedicated` ada pada antarmuka TypeScript untuk kompatibilitas masa depan tetapi **tidak dibaca** oleh resolver — setiap aplikasi dalam satu stack berbagi satu kontainer PostgreSQL (basis data terpisah) dan satu kontainer Redis (indeks DB terpisah). Gunakan stack terpisah atau host `serviceOverrides.external` eksplisit ketika suatu aplikasi memerlukan server yang terisolasi.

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

### Templat variabel env {#env-variable-templating}

Nilai `env` mendukung tiga placeholder templat:

| Templat | Diselesaikan menjadi |
| ------- | -------------------- |
| `${host}` | Nama host / IP yang diselesaikan penyedia |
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
resolver akan memilih varian yang sesuai.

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

**Infrastructure gate** (`infrastructure-gate.ts`) menahan start aplikasi
hingga setiap layanan `critical: true` dalam kondisi sehat. Layanan non-kritis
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

- `external: { host, ports }` — menonaktifkan penyediaan, mengarahkan ke
  server yang sudah ada.
- `docker: { ... }` — menimpa konfigurasi Docker.
- `bareMetal: { ... }` — menimpa konfigurasi bare-metal.
- `disabled: true` — melewati layanan ini sepenuhnya untuk stack ini.

Override juga dapat dicakup per aplikasi menggunakan kunci `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Provider Docker {#docker-provider}

Docker adalah default untuk stack `dev` / `test`. Provider ini:

1. Melakukan pull image (jika belum tersedia secara lokal).
2. Membuat container network jika belum ada.
3. Menjalankan container dengan port / volume / env yang dideklarasikan.
4. Melakukan polling healthcheck Docker hingga sehat (atau `startupTimeout`).
5. Melaporkan `ContainerState` ke resolver.

Siklus hidup container direkonsiliasi — provider secara berkala
memverifikasi bahwa layanan yang dideklarasikan cocok dengan container yang sedang berjalan. Container
yang mengalami drift akan di-restart; container yang orphaned akan dihapus.

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped'
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway'
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

Perhatikan bahwa `volumes` adalah sebuah **map** (`name → path | spec`), bukan array,
dan env container adalah `environment` (bukan `env`). Tidak ada
field `privileged` / `capabilities`.

### Batas resource container {#container-resource-limits}

`docker.resources` berlaku untuk container layanan dan aplikasi Docker melalui
alokator yang sama:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Ukuran memori menggunakan unit biner Docker. Limit atau reservasi RAM positif
minimal harus 6 MiB; reservasi tidak boleh melebihi hard limit yang tidak nol.
Reservasi adalah target lunak (soft target), bukan batas keras (hard cap). Memori atau CPU bernilai nol akan menghapus
limit tersebut; nilai ini tidak mengonfigurasi swap. Nilai CPU harus berhingga (finite), non-negatif, dan
dapat direpresentasikan secara tepat dalam nano CPU. Ukuran shared-memory bernilai nol memilih default
Docker. `docker.shmSize` tingkat atas, jika ada, menimpa
`docker.resources.shmSize`.

Validasi dijalankan sebelum membuat network, volume, atau container. Setelah pembuatan,
Omnitron memeriksa `HostConfig` Docker yang sebenarnya, termasuk penimpaan kuota CPU (CPU-quota override);
label desired-spec saja bukanlah bukti bahwa limit tersebut diterapkan. Pengamatan
yang sama ikut serta dalam rekonsiliasi infrastruktur dan adopsi handoff.

**Deployment yang sudah ada:** versi sebelumnya dapat menyimpan deklarasi resource
tanpa meneruskannya ke Docker. Rekonsiliasi kini melaporkan container tersebut sebagai
memerlukan pembuatan ulang (recreation), termasuk layanan stateful. Periksa plan, named
volume, pin image, dan limit aktual sebelum jendela pemeliharaan (maintenance window). Handoff backend
harus menolak infrastruktur yang tidak cocok alih-alih menerimanya secara diam-diam;
ID container pengganti diharapkan muncul ketika pembuatan ulang diperlukan. Named volume
yang ada digunakan kembali, tetapi penggantian container akan menghentikan layanan sementara.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Named volume dibuat sesuai permintaan (on demand) dan bertahan melewati restart
container. Bind mount membaca dari path host secara verbatim.

## Provider bare-metal {#bare-metal-provider}

Untuk stack `prod` (atau di mana pun Anda tidak menginginkan Docker), deklarasikan
petunjuk provisi bare-metal. Ini memberi tahu Omnitron cara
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

Untuk host eksternal yang tidak Anda kelola, pilihlah `serviceOverride`
stack dengan `external: { host, ports }` (lihat di bawah) —
itu menonaktifkan provisi dan hanya menghubungkan koneksinya.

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

Tidak ada lapisan service-discovery di sini (tidak ada provider `consul` / `k8s`) — konfigurasi bare-metal mendeskripsikan instalasi + tata letak pada disk.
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

Repositori HTTPS opsional memilih kanal biner `<VERSION_CODENAME>/main`-nya. Konfigurasikan di node dengan kunci `Signed-By` yang dibatasi cakupannya (scoped). Tanpa repositori, kebijakan APT host akan memilih kandidatnya. Dependensi systemd seperti `Requires=tor@default.service` mengatur urutan layanan dan tidak membawa batasan versi paket.

`omnitron infra inspect <project>/<stack>` membaca indeks lokal dan melaporkan versi terpasang dan versi kandidat, penahanan paket (package hold), serta ketidakcocokan sumber. Administrator dapat membaca bukti yang sama di **Stacks → Diagnose → Inspect hosts** pada Console. Provisi stack menyegarkan daftar paket dalam direktori status APT privat `0700` tanpa hak akses istimewa (unprivileged) sebelum menentukan versi. Pratinjau mencantumkan dependensi transitif baru apa pun. Provisi memeriksa kembali pilihan tersebut dan menolak penghapusan, penurunan versi (downgrade), perubahan pada paket terpasang lainnya, atau kumpulan dependensi yang berubah. Skrip pengelola paket (package maintainer script) dapat me-restart layanan, jadi tinjau upgrade langsung dalam jendela pemeliharaan. Pemeriksaan paket berjalan saat inspeksi dan provisi. Konfigurasikan pemeliharaan patch terjadwal pada host ketika Anda memerlukan pembaruan di antara deployment.

Untuk layanan bare-metal yang dikirimkan sebagai arsip terverifikasi alih-alih paket distribusi, deklarasikan `binaryRelease` (`name`, `version`, `executables`, dan `archives[arch]` per arsitektur dengan `url`, `sha256`, serta `directory` opsional). Provisi memverifikasi digest arsip dan mengekstrak executable di bawah `/opt/omnitron/binaries/<name>/<version>` menggunakan verifikator Python 3.9+ milik host.

Preset Docker `tor` memiliki siklus hidup paket yang terpisah. Entrypoint Alpine 3.24-nya menentukan Tor dari cabang stabil saat startup, termasuk ketika container sudah memiliki paket yang terpasang. Proses yang sedang berjalan mempertahankan binernya saat ini hingga di-restart. Periksa proxy sistem dan onion gateway secara independen.

## Status container {#container-state}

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
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` mencetak informasi ini.

Kesehatan adalah probe Docker saat ini hanya selama container berstatus `running`. Container yang dihentikan (stopped),
dijeda (paused), atau sedang restart melaporkan status siklus hidupnya dan `health: none`;
probe tersimpan milik Docker dari proses sebelumnya tidak digunakan ulang sebagai putusan saat ini.
`startedAt` dan `healthCheck` (`{ completedAt, exitCode }`) diisi pada
`IStackInfraStatus['services'][name]` hanya ketika container berstatus `running`,
`exitCode` adalah safe integer, dan perbandingan presisi nanodetik memastikan
`completedAt >= startedAt` — probe dari inkarnasi container sebelumnya
dibuang bahkan dalam milidetik yang sama. `healthCheck` adalah metadata diagnostik
untuk probe native terakhir yang selesai (berbeda dari `health` agregat, dan nilainya
dapat berulang di seluruh polling selama belum ada probe baru yang selesai). Admisi preservasi
dan `doctor` (`infra.health-probe`) memberlakukan probe native yang segar (fresh):
string agregat `healthy` milik Docker tidak lagi cukup jika probe terakhir yang selesai
untuk `(containerId, startedAt)` saat ini tidak ada, basi/kedaluwarsa (lebih lama dari
60 detik secara default atau `interval + timeout`), atau gagal (`exitCode !== 0` atau
`failingStreak > 0`); preflight preservasi memblokir dengan `probe-unverified`.
Kegagalan exit, OOM kill, dan alasannya tetap tersedia di `error`. Pembacaan yang sama
memasok data ke CLI, Console (**Not ready**), dan topologi.

Setelah restart daemon Docker lokal, container `always`/`unless-stopped` yang dipertahankan
dan keluar dengan kode `255` akan dipulihkan secara otomatis ketika sibling-nya di-restart
dalam waktu dua menit, dan gateway checkout yang dimuat ulang memverifikasi tree yang di-mount
serta byte Lua-nya terhadap worker pengganti (gunakan `omnitron stack revalidate --checkout-restart`
atau `xec update revalidate` untuk menjembatani backend yang lebih lama).

## Loop rekonsiliasi {#reconcile-loop}

Sebuah rekonsiler berkala berjalan di dalam daemon:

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

Rekonsiler berjalan setiap 30 detik, serta sesuai permintaan (`omnitron infra up` /
`infra down`).

### Menerapkan deklarasi yang diubah {#applying-changed-declarations}

Setelah membaca ulang konfigurasi proyek, memulai stack yang dihentikan atau gagal
akan me-resolve deklarasi infrastruktur saat ini lagi. Manajer lokal dan
node penerima menerapkan rencana ini melalui jalur provisi yang sama. Observer yang
sudah ada digunakan kembali; deklarasi pertamanya bukan merupakan cache permanen. Memulai
stack yang sudah berjalan tetap bersifat idempoten dan tidak men-deploy perubahan konfigurasi.

Perubahan image, environment, mount, perintah, atau pemeriksaan kesehatan native melalui
proses rekonsiliasi spesifikasi normal. Hanya kontainer yang terdampak yang dibuat ulang;
layanan yang tidak berubah tetap mempertahankan identitas native-nya. Named volume tetap berada di tempatnya.
Mengubah penyiapan database atau bucket membatalkan hasil kesiapan sebelumnya meskipun
spesifikasi kontainer tidak berubah, dan penyiapan yang diperlukan harus berhasil kembali.
Penggantian kontainer dapat mengganggu layanan yang terdampak: rencanakan gangguan tersebut
dan verifikasi kompatibilitas data/skema sebelum menerapkan deklarasi yang diubah.

Kandidat lengkap di-resolve sebelum menggantikan definisi sebelumnya.
Pemindaian kesehatan sebelumnya, rekonsiliasi native, dan pembersihan endpoint diselesaikan terlebih dahulu.
Provisi, penghentian, penyegaran kepemilikan, atau serah terima backend yang berjalan bersamaan tidak dapat secara diam-diam
mengakui operasi yang bertentangan untuk stack yang sama. Percobaan ulang yang gagal mempertahankan
observer dan status yang diinginkan yang telah diterima untuk keperluan diagnosis dan percobaan ulang. Resolusi yang tidak valid
membiarkan definisi sebelumnya tetap utuh.

Menghapus deklarasi akan melepaskan observer-nya; hal ini **tidak** menghapus kontainer
tersebut atau datanya. Penghapusan eksplisit tetap memerlukan jalur penghentian yang ditinjau
secara normal untuk sumber daya yang dimiliki oleh stack. Penyegaran kepemilikan khusus pemantauan juga
tetap terpisah: hal ini tidak dapat mengubah spesifikasi kontainer yang dipertahankan.

Jalankan `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
dari `apps/omnitron` setelah proses build untuk menguji konfigurasi ulang native, percobaan ulang
idempoten, serta penghentian/memulai yang ditinjau dengan sentinel volume yang dipertahankan. Fixture ini menggunakan
dua kontainer terisolasi dari `alpine:3.24` yang di-cache, tidak memublikasikan port apa pun, dan hanya menghapus
kontainer miliknya sendiri serta volume sementara setelah verifikasi.

### Kontainer yang Anda hentikan muncul kembali {#a-container-you-stopped-comes-back}

Ini adalah cabang perilaku yang paling sering ditemui operator pertama kali dan mudah disalahartikan
sebagai hal lain. **Layanan yang dideklarasikan namun tidak berjalan akan dimulai ulang
dalam satu tick** — hingga 30 detik setelah Anda menghentikannya, `docker stop`
tampak seperti dibatalkan. Daemon mencatat log `Service not running — auto-restarting`.

Hal ini perlu Anda ketahui sebelum mencoba mereproduksi gangguan pada
infrastruktur: `docker stop sample-dev-redis` hanya bertahan hingga tick
rekonsiliasi berikutnya, alih-alih membuat layanan tetap mati. `RestartCount` milik kontainer sendiri
tetap `0` — Docker tidak melakukannya — sementara `StartedAt` berubah, yang merupakan cara Anda
membedakannya dari kebijakan restart Docker. Untuk menjaga layanan tetap mati, hentikan
melalui `omnitron infra down` (yang merupakan intensi yang dideklarasikan, bukan penyimpangan yang
diperbaiki oleh rekonsiler), atau jalankan kontainer sementara yang tidak dikelola oleh daemon.

### Saat daemon berhenti mencoba {#when-it-stops-trying}

Mulai ulang yang gagal akan memasuki exponential backoff: 30 detik, berlipat ganda hingga batas maksimum
15 menit. Pemulihan kontainer yang berjalan dalam kondisi **unhealthy** menggunakan penundaan yang sama
dan menghitung setiap upaya pembuatan ulang, termasuk pembuatan yang berhasil tetapi kontainer
barunya belum menjadi sehat. Status `starting`, status kesehatan yang tidak diketahui, dan panggilan
pembuatan yang berhasil belum membuktikan pemulihan. Kontainer yang berjalan dan teramati berstatus `healthy`
(atau tidak mendeklarasikan probe native), tanpa penyiapan wajib yang gagal, akan menghapus penundaan tersebut.
Backoff tetap terlihat di log diagnostik daemon.

Pemulihan kondisi unhealthy memerlukan semua hal berikut:

- Probe Docker berbeda yang telah selesai dan gagal untuk ID kontainer lengkap dan
  `StartedAt` yang sama; membaca ulang satu hasil yang di-cache tidak dihitung sebagai kegagalan lain.
- Setidaknya 60 detik sejak pengamatan valid pertama atas inkarnasi unhealthy
  tersebut, dengan kegagalan baru pada atau setelah batas waktu tersebut.
- Probe terakhir tidak lebih lama dari 60 detik, tidak bertanggal di masa depan atau sebelum
  waktu mulai kontainer saat ini. Bukti native yang hilang atau tidak valid membiarkan
  kontainer tetap di tempatnya dan mencatat alasan pemulihan sedang menunggu.
- Penundaan percobaan ulang yang telah kedaluwarsa dan inspeksi native terbaru sesaat sebelum
  penghapusan. Kontainer yang telah pulih, dimulai ulang, atau diganti akan membatalkan keputusan tersebut.

Status `restarting` milik Docker sendiri diserahkan ke kebijakan restart native-nya. Pemulihan
kesehatan otomatis dan provisi normal menggunakan kunci mutasi per-kontainer yang sama,
dan keduanya selesai sebelum kepemilikan pemantauan diserahterimakan. Hanya ID native
yang persis sama dengan label alokasi Omnitron yang cocok yang dapat dihapus. Output perintah
probe dikecualikan dari `healthCheck`; metadata hanya berisi waktu penyelesaian
dan kode keluar, sehingga output perintah tidak dapat bocor melalui bidang diagnostik ini.

Serah terima backend mempertahankan bukti kegagalan native dan penundaan percobaan ulang. Mengimpor
snapshot yang lebih lama akan memulai jendela konfirmasi baru: jumlah polling historis tidak dapat
membuktikan kegagalan yang berbeda. Rollback ke backend versi lebih lama akan mengembalikan kebijakan
pemulihan versi tersebut; itu tidak mempertahankan jaminan keamanan yang lebih baru.

Untuk memverifikasi stempel waktu probe Docker yang sebenarnya dan masa tenggang yang berlalu, jalankan
`node test/runtime/native-health-recovery.mjs dist` dari `apps/omnitron` setelah
proses build. Pengujian ini menggunakan image `alpine:3.24` yang di-cache dalam satu kontainer sekali pakai dengan
0,25 CPU, memori 32 MiB, tanpa jaringan, port, atau volume. Pengujian mengamati kegagalan
dan pemulihan aktual selama minimal 60 detik, lalu hanya menghapus kontainernya sendiri.

## Pembersih endpoint phantom {#phantom-endpoint-janitor}

Aplikasi yang crash atau dihapus meninggalkan injeksi env yang usang
di penyimpanan state. Pembersih phantom menyapu sisa-sisa ini:

- Endpoint yang hanya dirujuk oleh aplikasi yang sudah dihapus → ditandai sebagai phantom.
- Endpoint phantom yang lebih tua dari jendela retensi dihapus
  dari penyimpanan state.
- Kontainer Docker yang mendasarinya tidak dihapus kecuali diminta secara
  eksplisit (operator mungkin ingin tetap menyimpan datanya).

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

String sebelum `:` adalah nama logis yang digunakan dalam template;
`{ secret: 'X' }` merujuk pada kunci di penyimpanan secret terenkripsi
milik daemon (`omnitron secret set X ...`). Secret di-resolve
**pada saat injeksi** — tidak pernah ditulis ke disk.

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
    auth?: { user: string; password: string };
    boundedProbe?: boolean;          // opt-in: exec curl budgeted inside Docker timeout
    requireResult?: boolean;         // requires boundedProbe + curl 8.4+ + jq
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

Empat tipe probe — `http`, `tcp`, `command`, dan `jsonrpc` (untuk daemon JSON-RPC 2.0
dan node RPC). Gerbang infrastruktur menggunakan tipe-tipe ini untuk memutuskan kapan
harus membuka gerbang mulai bagi aplikasi yang bergantung padanya.

### Probe JSON-RPC terbatas dan akun probe privat {#bounded-jsonrpc-probes}

Pemeriksaan kesehatan JSON-RPC mempertahankan perintah `CMD-SHELL` dan
`containerSpecHash` yang ada kecuali Anda mengaktifkan `boundedProbe: true` (`docker.healthCheck`
eksplisit selalu diprioritaskan). Mengubah nilai `boundedProbe` akan mengubah
pemeriksaan kesehatan Docker yang bersifat imutabel dan memerlukan penggantian kontainer yang ditinjau di
kedua arah (`--infrastructure preserve` menolak ketidakcocokan spesifikasi):

- **Batas waktu teranggarkan & flag `curl` yang aman:** Memerlukan `timeout >= 2ms` Docker luar
  (default `'10s'`). Omnitron menganggarkan total waktu transfer sebesar 80% dari batas waktu
  Docker dan batas waktu koneksi sebesar setengahnya hingga `2s` (min `1ms`; misalnya, `10s`
  → `2s` koneksi, `8s` `--max-time`) serta menjalankan `curl -q -sf --globoff --noproxy '*'`
  (menonaktifkan `.curlrc`, proxy, dan URL globbing). Tanpa `requireResult`, ia
  mengganti shell luar dengan `exec curl ... --output /dev/null`.
- **Validasi JSON-RPC 2.0 ketat (`requireResult: true`):** Memerlukan
  `boundedProbe: true`, `curl` 8.4+, dan `jq` di dalam kontainer. Membatasi ukuran respons
  pada `--max-filesize 65536` (64 KiB) dan memverifikasi kode keluar curl `0`, HTTP `200`,
  serta satu objek JSON-RPC 2.0 (`jsonrpc == "2.0"`, `id == "health"`, tanpa
  field `error`, `has("result")`, `.result != null` — `false` dan `0` valid —
  serta angka berhingga). Ketiadaan `jq` membuat probe gagal; body dan error penguraian
  dibuang agar output probe tidak dapat bocor.
- **Kredensial probe yang disediakan vault (`probeNetrcFile` / `probeNetrcAuth`):**
  Sediakan atau rotasi kredensial dengan
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  yang menulis `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` di dalam
  direktori `0700`). Mount **direktori induknya** secara read-only (`readonly: true`,
  jangan pernah melakukan bind file secara langsung yang mengunci inode lama selama rotasi atomik) di
  `docker.volumes`, lalu atur `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`, dan hilangkan `auth` inline.
  Daemon yang diautentikasi dengan cookie memerlukan `command` atau `docker.healthCheck` kustom.

## Integrasi API gateway {#api-gateway-integration}

Saat `gateway` dikonfigurasi (preset atau kustom), Omnitron
mewujudkan konfigurasi OpenResty dari `configDir` Anda ditambah
peta upstream yang dibuat secara otomatis. `gateway-generator.ts` melakukan hal ini.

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

Artinya, proses aplikasi Anda dapat berpindah port dan konfigurasi nginx yang
ditulis oleh operator tidak berubah — peta upstream yang dihasilkan selalu
mengarah ke lokasi saat ini. Atur `GATEWAY_UPSTREAM_TRANSPORT=unix`
saat merutekan ke Unix domain socket lokal; Omnitron hanya membuka aturan
firewall TCP host bersyarat ketika upstream TCP memerlukannya.

## Ingress publik milik host {#host-owned-public-ingress}

Untuk host Linux produksi multi-tenant, `OmnitronInfra` memiliki satu kontainer
OpenResty publik secara independen dari stack aplikasi dan restart daemon.
Kontainer ini membawa label `omnitron.host-ingress.*` khusus dan secara sengaja
menghilangkan `omnitron.managed`, label proyek, dan label stack sehingga teardown
stack maupun `infra down` biasa tidak pernah memilihnya. State dan snapshot
sertifikat privat yang bersifat immutable berada di `~/.omnitron/host-ingress`
(cadangkan dengan izin akses yang ketat); publikasi menggunakan `--pull never`
terhadap image yang dipin dengan digest `@sha256:...`, lock `flock` Linux, dan
batas kontainer yang terukur (`1` worker, `1` CPU, `256 MiB` RAM, `64` PID,
`64 MiB` tmpfs).

Konfigurasikan host satu kali (pengaturan bersifat immutable setelah konfigurasi;
listener kontrol hanya melakukan bind ke `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` menentukan `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot`, dan `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
atau `{ "mode": "direct", "trustedCidrs": [] }`). Host HTTP yang tidak dikenal
dan TLS SNI yang tidak dikenal akan ditolak.

Aplikasi memublikasikan rute melalui generasi compare-and-swap yang dikunci oleh
tuple pemilik lengkap `(project, stack, app)` (`expectedGeneration: null` hanya pada
publikasi pertama; upstream dibatasi ke literal `127.0.0.1` atau `::1`;
`maxBodyBytes` memiliki nilai bawaan `16 MiB` dengan batas `1–128 MiB`):

| Perintah | Efek |
| ------- | ------ |
| `omnitron --json infra ingress status` | Status baca-saja: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Pemeriksaan admisi baca-saja (kepemilikan, port yang dicadangkan, skema, kecocokan SAN/kunci sertifikat; melaporkan `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging immutable + `nginx -t` nyata tanpa mengubah `current` (`nativeConfigValidated: true`, mengembalikan `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Publikasi symlink atomik + pengakuan generasi loopback (mendukung `preparedOwnerRevision` dan `takeover` legacy awal) |
| `omnitron --json infra ingress remove <manifest>` | Menghapus satu pemilik `(project, stack, app)` sambil menjaga tenant lain tetap utuh |
| `omnitron --json infra ingress restore <manifest>` | Mengembalikan satu pemilik ke `fromGeneration` yang dijaga oleh `expectedGeneration` + `expectedOwnerRevision` tanpa memengaruhi tenant lain |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Mengembalikan serah terima origin legacy sequence-1 awal sebelum tenant kedua bergabung |
| `omnitron --json infra ingress recover` | Menyelesaikan atau mengembalikan jurnal publikasi atau takeover yang terputus setelah crash |

Untuk menempatkan satu tenant ke mode pemeliharaan selama deployment tanpa
mengganggu tenant lain, pertahankan domain, TLS, dan `reservedPorts` miliknya
lalu ganti lokasinya dengan `[{ "path": "/", "deny": 503 }]` (menyajikan `503`,
`Retry-After: 60`, `Cache-Control: no-store`). Untuk migrasi awal dari origin
host-network milik aplikasi, berikan deskriptor `takeover` (`containerId`,
`containerName`, `expectedLabels`, dan probe DER leaf `certificateSha256` yang
dipin) pada `validate`/`apply` pertama; `stack start --infrastructure preserve --dry-run`
melacak pendahulu yang terverifikasi di bawah `retainedIngress`. Perintah
`stack stop` penuh kini dapat menyelesaikan penghapusan proyek asli setelah
rutenya ditarik, memverifikasi generasi penyajian berikutnya, proxy host aktif,
dan identitas pendahulu yang dipensiunkan sambil memblokir pembuatan ulang
otomatis selama penghentian yang belum selesai. Lihat
[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/HOST-INGRESS.md).

## Root penyimpanan dan reservasi batch {#storage-roots-and-batch-reservations}

Pekerjaan berdurasi panjang yang memperbesar volume lokal atau penyimpanan objek
MinIO dapat mengoordinasikan kapasitas melalui reservasi SQLite milik
controller alih-alih saling berebut ruang disk kosong. Simpan identitas
filesystem lokal instans (`device` + `inode`) untuk image VM, penyimpanan
pendukung, dan direktori scratch dengan
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
(nilai awal dapat di-seed melalui `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT`, dan `OMNITRON_STORAGE_SCRATCH_ROOT`, disimpan
secara persisten di bawah `SavedDaemonConfig.storageRoots` dan tidak pernah
diekspos di pengaturan daemon RPC).

Dua subpath publik mengekspos helper admisi dan anggaran bersama:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`) — mencadangkan
  pertumbuhan puncak di seluruh perangkat bersama, batas per-mount, serta root
  VM/backing/scratch (memperhitungkan pertumbuhan `2x` pada `minio-data`),
  mengirimkan setiap batch berdasarkan observasi baru
  (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`,
  `settleStorage`), dan mempertahankan tiket yang belum selesai di seluruh
  restart controller. Setelah balasan hilang, lakukan rekonsiliasi melalui
  `OmnitronInfra.storageStatus` sebelum menyelesaikan atau mengirim ulang.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`) — menghitung cadangan per-filesystem
  (1/64 kapasitas yang dibatasi hingga 1–8 GiB) dan headroom penulisan MinIO
  (batas bawah 1% ditambah 1 GiB untuk bagian berukuran tidak diketahui atau
  `2x` untuk bagian berukuran diketahui). Console **Containers → Check space**
  dan `omnitron doctor --volumes-only` membaca margin yang sama ini.

## Binding infrastruktur yang dipertahankan {#retained-infrastructure-bindings}

Saat memigrasikan stack dari infrastruktur milik host legacy (`postgres`,
`minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`)
berjalan melalui soket Unix lokal sebagai protokol kustodian eksplisit
menggunakan penyegelan bilateral Ed25519 + X25519 ECDH-ES/A256GCM:

| Perintah | Efek |
| ------- | ------ |
| `omnitron retained-bindings identity` | Mencetak identitas kunci publik kustodian untuk penyegelan bilateral |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Menyetujui tiket binding legacy yang telah ditinjau terhadap digest deklarasi persisnya |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Menyegel atau menerapkan kapsul binding yang disetujui ke file output baru |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Mencabut tiket binding yang sebelumnya disetujui |

## Antarmuka CLI {#cli-surface}

| Perintah | Efek |
| ------- | ------ |
| `omnitron infra up` | Menyediakan semua infrastruktur |
| `omnitron infra down` | Menghentikan dan menghapus kontainer mandiri yang dimiliki berdasarkan ID Docker yang teramati. Volumenya tetap dipertahankan. Flag `--volumes` legacy mengembalikan error. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventaris host lokal atau kontainer dan penyiapan yang teramati dari stack yang dipilih |
| `omnitron infra logs [service] [-f] [-n N]` | Memantau log kontainer secara langsung |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Membuka shell PostgreSQL milik stack lokal atau menjalankan SQL satu kali. Perintah ini mengembalikan status exit klien. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Membuka shell Redis milik stack lokal atau mengeksekusi perintah Redis di database yang dipilih. |
| `omnitron infra migrate [app] [--dry-run]` | Menyelesaikan dan menjalankan skrip migrasi paket workspace sesuai urutan dependensi. Gunakan `--dry-run` untuk memeriksa paket. |
| `omnitron infra reset --yes` | Membuat ulang kontainer mandiri yang dimiliki dan menggunakan kembali volume yang sudah ada. |

Ketika beberapa stack memiliki layanan yang sama pada satu host, pilih stack pemilik secara eksplisit. CLI mencocokkan label proyek dan stack lalu membuka kontainer yang diperiksa berdasarkan ID. Database aplikasi bercakupan yang tidak ditemukan akan mengakhiri perintah dengan error. Untuk stack jarak jauh, buka terminal di nodenya dan jalankan perintah tersebut di sana.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Referensi lengkap: [CLI / Infrastruktur](./cli.md#infrastructure).

## Mode kegagalan {#failure-modes}

| Gejala | Penyebab | Perbaikan |
| ------- | ----- | --- |
| Aplikasi macet di "waiting for infrastructure" | Layanan kritis tidak sehat atau mengalami timeout | `omnitron infra status` untuk memeriksa; naikkan `startupTimeout` |
| `omnitron infra up` melaporkan bentrokan port | Dua stack bersaing memperebutkan port yang sama | Gunakan `portOffsets` di pengaturan stack |
| Reconciler terus membuat ulang kontainer | Image berubah tetapi cache usang | `docker pull` atau `omnitron infra reset` |
| Variabel env hantu di aplikasi | Deklarasi layanan lama tidak dibersihkan | Phantom janitor menangani secara otomatis; jalankan ulang setelah jendela retensi |
| Health check lolos tetapi aplikasi tidak dapat terhubung | Firewall jaringan / ketidakcocokan jaringan Docker | Verifikasi kontainer berada di jaringan yang tepat; periksa `omnitron infra logs <service>` |

## Anti-pola {#anti-patterns}

- **Menulis `DATABASE_URL` secara hardcode di kode aplikasi.** Tujuan utama
  subsistem ini adalah menyuntikkannya. Baca `process.env.DATABASE_URL`.
- **Melewatkan `critical: true` pada layanan esensial.** Tanpanya, aplikasi
  berjalan sebelum database siap dan langsung crash keras. Nilai bawaannya
  adalah `true`; biarkan demikian.
- **Berbagi satu instans `redis` antara dev dan staging tanpa offset DB.**
  Keyspace akan bertabrakan. Gunakan `portOffsets` dan `redisDbOffset`.
- **Menggunakan reset kontainer untuk mengosongkan database.** Reset mempertahankan volume bernama. Gunakan prosedur pemeliharaan yang telah ditinjau milik database tersebut untuk mengubah isinya.
- **Menyematkan rahasia di template env sebagai literal.** Gunakan template
  `${secret:X}`; daemon mendekripsinya pada saat injeksi.
- **Melewati resolver untuk menulis Docker compose secara manual.**
  Penyimpangan dari `omnitron.config.ts` menyebabkan reconciler bekerja berulang kali tanpa henti.

## Kesiapan sebelum provisi {#readiness-before-provisioning}

Gunakan `omnitron stack diagnose <project> <stack>` atau **Stacks → Diagnose**
sebelum memulai suatu lingkungan. Ini adalah observasi, bukan eksekusi dry-run
dari hook aplikasi. Perintah ini menyelesaikan rencana infrastruktur lokal
menggunakan resolver yang sama seperti provisi, tanpa mencadangkan port atau
mendaftarkan pemilik baru.

Persyaratan database dan bucket yang disimpulkan secara otomatis tetap bertahan
meski ada penimpaan port atau kredensial eksplisit. Deklarasi yang saling
bertentangan untuk kontainer yang sama akan menolak rencana alih-alih memilih
spesifikasi aplikasi pertama secara diam-diam. Preset layanan yang tidak valid
akan menggagalkan resolusi alih-alih beralih ke rencana legacy yang berbeda.
Lihat [laporan kesiapan Console](./console.md#stacks) untuk cakupannya dan
[kode exit CLI](./cli.md#stack-management) untuk otomatisasi.

## Lihat juga {#see-also}

- [Konfigurasi](./configuration.md) — tempat `infrastructure: { ... }` berada
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Referensi layanan](./services-reference.md) — metode `OmnitronInfra`
- [Arsitektur](./architecture.md#infrastructure-subsystem) — tempat bagian ini berperan
