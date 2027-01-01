---
sidebar_position: 8
id: "id/omnitron/infrastructure"
slug: "/id/docs/omnitron/infrastructure"
title: "Infrastruktur"
description: "Penyediaan deklaratif Postgres / Redis / S3 / kontainer kustom."
locale: "id"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "91d608ed3c01e882"
---

# Infrastruktur {#infrastructure}

Omnitron memperlakukan infrastruktur sebagai **dependensi deklaratif dari
aplikasi Anda**. Sebuah aplikasi mendeklarasikan apa yang dibutuhkannya (basis data Postgres,
instans Redis, daemon blockchain kustom, apa saja). Stack
pemilik menyediakan layanan yang belum ada, me-resolve parameter koneksi, dan
menginjeksikannya saat aplikasi dimulai. Alokasi node atau stack yang dikelola secara eksternal menggunakan
pengaturan koneksi eksplisit tanpa menyediakan salinan lain dari layanan tersebut.

Gunakan [ruang kerja topologi](./topology.md) untuk memeriksa penempatan dan binding.
Perbaikan lintas-node, penempatan sadar-sumber-daya, dan pemulihan data mengikuti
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
- `host-ingress.service.ts` — Siklus hidup ingress host bersama
- `host-ingress-config.ts` — Konfigurasi gateway host
- `infrastructure-gate.ts` — penghalang kesiapan (memblokir startup aplikasi sampai dependensi sehat)
- `phantom-endpoint-janitor.ts` — Membersihkan resolusi yang mati
- `presets/` — preset bawaan (postgres, redis, minio, openresty, tor)
- `runtime/` — Kontrak runtime penyedia
- `types.ts` — tipe publik
:::

## Dua lapisan deklarasi {#two-layers-of-declaration}

| Lapisan | Apa yang Anda deklarasikan | Di mana |
| ----- | ---------------- | ----- |
| **Ekosistem** | Layanan apa yang ada untuk seluruh proyek | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplikasi** | Apa yang dibutuhkan aplikasi spesifik ini | `config/default.json` → `omnitron: { ... }` |

Lapisan ekosistem menyatakan "kami menjalankan Postgres di port 5432 dengan basis data
berikut"; lapisan aplikasi menyatakan "saya butuh akses ke basis data `main`
dengan variabel env ini". Resolver menghubungkan keduanya.

## Kepemilikan infrastruktur {#infrastructure-ownership}

Penemuan dependensi menjawab apa yang dibutuhkan aplikasi. Hal ini tidak memberikan izin kepada setiap
node untuk menyediakan dependensi tersebut atau menjalankan migrasinya. Properti `infrastructureOwnership`
milik stack mendeklarasikan tanggung jawab tersebut:

| Mode | Tanggung Jawab |
| --- | --- |
| `stack` (default) | Stack menggabungkan persyaratan yang ditemukan dengan deklarasi infrastruktur, menyediakan layanan, dan memiliki migrasinya |
| `controller` | Alokasi node lokal yang dihasilkan memulai aplikasi menggunakan pengaturan koneksi yang disediakan controller; `managedOrigin`-nya mengidentifikasi proyek/stack sumber |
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
alokasi node-nya tidak boleh menafsirkan ulang persyaratan aplikasi sebagai kontainer
`sample/deployed` baru, mengganti endpoint basis data/Redis default, atau menjalankan ulang
migrasi. Alokasi yang dihasilkan mempertahankan konfigurasi aplikasi yang telah di-resolve
dan binding sumber eksplisitnya. Hal ini mengatur tahap penyediaan dan migrasi
Omnitron; hook startup milik aplikasi tetap mengikuti konfigurasi aplikasi itu
sendiri dan harus mematuhi kebijakan kepemilikan yang sama.

Mode non-pemilik hanya berlaku untuk alokasi aplikasi lokal, bukan stack
remote/cluster milik controller. Mode ini menolak deklarasi infrastruktur tingkat stack dan
`serviceOverrides`, serta mengabaikan default ekosistem milik stack lain;
berikan koneksi aplikasi secara eksplisit. Stack pemilik
masih dapat menggunakan override eksternal per-layanan ketika hanya sebagian dependensi
yang bersifat eksternal. Diagnostik kepemilikan membedakan kasus ini dari daemon
Docker yang tidak tersedia. Kesiapan eksternal tetap berstatus **unknown** hingga keterjangkauan endpoint,
kredensial, dan skema diverifikasi oleh pemeriksaan yang sesuai; melewati penyediaan
bukanlah bukti bahwa suatu basis data telah siap.

Pembaruan kepemilikan dapat melepaskan monitor dalam proses yang usang ketika suatu stack menjadi
non-pemilik. Hal ini tidak menghentikan atau menghapus kontainer, mengubah volume, atau menjalankan migrasi.
Alokasi lama dengan `managedOrigin` tanpa mode kepemilikan eksplisit akan gagal
secara tertutup (*fail closed*) hingga dimigrasikan. Konfigurasi yang dihasilkan tanpa binding dari versi lama tidak dapat diidentifikasi
dari namanya; konfigurasi tersebut memerlukan binding sumber yang diaudit dan runtime yang kompatibel. Generator
baru tidak memperbaiki node yang sedang berjalan secara retroaktif.

Penghentian pemeliharaan dengan `--keep-infrastructure` juga mempertahankan kebijakan
pelestarian yang tahan lama. Mulai pelestarian yang ditinjau akan memeriksa ulang sumber daya asli
yang ada tanpa menyediakan atau menjalankan ulang penyiapan dan migrasi. Mulai biasa
dan mulai otomatis tidak dapat melewati kebijakan tersebut. Ikuti [tinjauan mulai pelestarian](./cli.md#restart-with-preserved-infrastructure)
saat melanjutkan rilis yang dipertahankan; pilih rekonsiliasi yang ditinjau secara terpisah
hanya jika perubahan tersebut memang dimaksudkan.

## Kesiapan mencakup penyiapan layanan yang diperlukan {#readiness-includes-required-service-setup}

Kontainer yang berjalan, pemeriksaan kesehatan asli yang berhasil, dan penyiapan layanan yang selesai
adalah tiga fakta terpisah. Omnitron menyimpan ketiganya. Preset dengan `postProvision` harus
selesai dengan sukses sebelum infrastruktur menjadi siap. Pembuatan basis data PostgreSQL
dan ekstensi yang diperlukan, serta pembuatan bucket MinIO dengan akses anonim
dinonaktifkan, merupakan penyiapan yang wajib. Keberhasilan parsial tidak mengizinkan stack melaporkan
status siap; diagnostik mengidentifikasi deklarasi yang gagal.

Gunakan `omnitron infra status --stack <project>/<stack>` atau `omnitron stack status
<project> <stack>` untuk melihat status penyiapan dan alasannya. Console menampilkan bukti yang sama
di Kontainer dan infrastruktur stack. Kolom kesehatan Docker tetap merupakan hasil pemeriksaan
asli; kolom tersebut dapat bertuliskan `healthy` di sebelah penyiapan yang gagal. `pending` berarti penyiapan
belum selesai, `ready` mengonfirmasi penyelesaian untuk generasi kontainer yang diamati,
dan `failed` menyertakan alasannya. Pengamatan penyiapan yang tidak ada berstatus **tidak terverifikasi**;
daemon yang lebih lama atau daftar khusus-asli tidak dapat membuktikan penyiapan berhasil. Ketika
daemon lokal tidak tersedia, `infra status` tanpa cakupan menandai data khusus-asli.

Tanpa `--stack`, inventaris mencakup mesin ini. Dengan `--stack example/dev`,
controller me-resolve proyek dan stack publik, lalu memilih kontainer lokal
berdasarkan label kepemilikan yang terdaftar. Untuk stack remote atau cluster, jawabannya
berasal dari node-nodenya. Node yang melaporkan nol layanan diidentifikasi secara terpisah
dari node yang tidak melaporkan inventarisnya. Cakupan per-node yang tidak lengkap mengembalikan
kode keluar bukan nol dan mempertahankan baris dari node yang merespons. Jika controller
tidak dapat me-resolve stack yang diminta, perintah akan melaporkan kegagalan.

Penyiapan yang gagal dicoba ulang dengan backoff terbatas selama kesehatan asli mengizinkannya. Hal ini
tidak memulai ulang kontainer yang sehat. Identitas kontainer baru, waktu
mulai ulang, atau deklarasi penyiapan yang berubah membatalkan konfirmasi sebelumnya. Serah terima
backend mempertahankan pengamatan; polling asli tidak dapat menghapus penyiapan yang gagal. Backend
yang lebih lama tidak memberlakukan diagnostik penyiapan baru ini setelah rollback.

Hook preset kustom harus idempoten dan melempar galat (*throw*) pada kegagalan langkah wajib apa pun.
Ekstensi PostgreSQL harus tersedia di image yang dipilih. Percobaan ulang penyiapan MinIO memulihkan
`anonymous=none` bahkan untuk bucket yang dibuat oleh konfigurasi lama. Kesalahan penyiapan
menggunakan diagnostik Titan dan menyensor kredensial layanan yang diketahui sebelum membatasi teks.
Hasil kesiapan infrastruktur tidak menjamin migrasi skema aplikasi,
layanan eksternal, atau kesehatan aplikasi ujung-ke-ujung; hal-hal tersebut memiliki pemeriksaan terpisah.

Pemeriksaan regresi asli `node test/runtime/preset-readiness.mjs dist` (dari
`apps/omnitron` setelah build) memerlukan image preset PostgreSQL dan MinIO yang tersimpan di cache.
Pemeriksaan ini hanya membuat kontainer privat tanpa jaringan atau port yang dipublikasikan, dengan
CPU/memori terbatas dan data berbasis memori, serta menghapus kontainer tersebut setelahnya.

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

- **Singkatan preset** — `{ preset: 'postgres', config?: {...} }`.
  Registri preset mengembangkannya menjadi `IServiceRequirement` lengkap.
- **Persyaratan lengkap** — objek `IServiceRequirement` langsung untuk
  layanan kustom.

### Preset bawaan {#built-in-presets}

| Preset | Tipe | Port default | Catatan |
| ------ | ---- | ------------- | ----- |
| `postgres` | basis data | `5432` | Ekstensi, basis data, versi dapat dikonfigurasi |
| `redis` | cache | `6379` | Kebijakan maxmemory dapat dikonfigurasi |
| `minio` | penyimpanan | `9000` (API), `9001` (konsol) | Bucket, kuota, publik/privat |
| `openresty` | gateway | `8080` | Memasang `configDir`, Lua dapat dimuat ulang secara langsung |
| `tor` | daemon | dapat dikonfigurasi | Dukungan layanan tersembunyi |

Preset memiliki versi: menaikkan versi omnitron dapat mengubah
default preset, tetapi setiap proyek menyematkan konfigurasi ekosistemnya sendiri.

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
`services: { ... }` terpadu adalah bentuk kanonis untuk ke depannya.

## Lapisan aplikasi — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

Di `config/default.json` masing-masing aplikasi:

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

Resolver menggabungkannya dengan deklarasi tingkat ekosistem
dan menghasilkan injeksi env per aplikasi.

### Boolean singkatan {#shorthand-booleans}

| Deklarasi | Efek |
| ----------- | ------ |
| `"database": true` | Membuat satu basis data secara otomatis untuk aplikasi ini di Postgres bersama; menginjeksikan `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Petunjuk dialek (arsitektur preset mendukung alternatif; saat ini hanya `postgres` yang tersedia sebagai bawaan) |
| `"redis": true` | Menetapkan indeks DB Redis secara otomatis di kontainer Redis bersama; menginjeksikan `REDIS_URL` |
| `"s3": true` | Bucket default pada MinIO bersama (dibangun dari Dockerfile MinIO bawaan kecuali disematkan melalui `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket bernama dengan kuota |

`database.dedicated` dan `redis.dedicated` ada di antarmuka TypeScript untuk kompatibilitas masa depan tetapi **tidak dibaca** oleh resolver — setiap aplikasi dalam sebuah stack berbagi satu kontainer PostgreSQL (basis data terpisah) dan satu kontainer Redis (indeks DB terpisah). Gunakan stack terpisah atau host `serviceOverrides.external` eksplisit ketika aplikasi memerlukan server yang terisolasi.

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

### Pembuatan templat variabel env {#env-variable-templating}

Nilai `env` mendukung tiga placeholder templat:

| Templat | Menghasilkan |
| -------- | ----------- |
| `${host}` | Nama host / IP yang di-resolve penyedia |
| `${port:<name>}` | Port yang di-resolve untuk port bernama tersebut |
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

`networkMode` memungkinkan satu deklarasi menyediakan secara berbeda per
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
resolver memilih varian yang cocok.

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

**Gerbang infrastruktur** (`infrastructure-gate.ts`) memblokir startup
aplikasi hingga setiap layanan dengan `critical: true` sehat. Layanan non-kritis
bersifat upaya terbaik (*best-effort*).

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

- `external: { host, ports }` — menonaktifkan penyediaan, mengarah ke
  server yang sudah ada.
- `docker: { ... }` — menimpa konfigurasi Docker.
- `bareMetal: { ... }` — menimpa konfigurasi bare-metal.
- `disabled: true` — melewati layanan ini sepenuhnya untuk stack ini.

Override juga dapat dicakupkan ke aplikasi menggunakan kunci `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Penyedia Docker {#docker-provider}

Docker adalah bawaan untuk stack `dev` / `test`. Penyedia ini:

1. Menarik image (jika belum tersedia secara lokal).
2. Membuat jaringan kontainer jika belum ada.
3. Memulai kontainer dengan port / volume / env yang dideklarasikan.
4. Melakukan polling pemeriksaan kesehatan Docker hingga sehat (atau `startupTimeout`).
5. Melaporkan `ContainerState` ke resolver.

Siklus hidup kontainer direkonsiliasi — penyedia secara berkala
memverifikasi bahwa layanan yang dideklarasikan sesuai dengan kontainer yang berjalan. Kontainer yang menyimpang
dimulai ulang; kontainer yatim (orphaned) dihapus.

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
dan env kontainer adalah `environment` (bukan `env`). Tidak ada
field `privileged` / `capabilities`.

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

Ukuran memori menggunakan unit biner Docker. Batas atau reservasi RAM bernilai positif
harus minimal 6 MiB; reservasi tidak dapat melebihi batas keras (hard limit) yang bukan nol.
Reservasi adalah target lunak, bukan batas keras. Nilai memori atau CPU nol menghapus
batas tersebut; hal ini tidak mengonfigurasi swap. Nilai CPU harus berhingga (finite), non-negatif, dan
dapat direpresentasikan secara tepat dalam nano CPU. Ukuran memori bersama (shared-memory) nol memilih
nilai bawaan Docker. `docker.shmSize` tingkat atas, jika ada, menimpa
`docker.resources.shmSize`.

Validasi dijalankan sebelum membuat jaringan, volume, atau kontainer. Setelah pembuatan,
Omnitron memeriksa `HostConfig` Docker yang sebenarnya, termasuk penimpaan kuota CPU;
label spesifikasi yang diinginkan saja bukan bukti bahwa batas tersebut diterapkan. Pengamatan
yang sama berpartisipasi dalam rekonsiliasi infrastruktur dan adopsi handoff.

**Deployment yang sudah ada:** versi sebelumnya dapat menyimpan deklarasi sumber daya
tanpa meneruskannya ke Docker. Rekonsiliasi kini melaporkan kontainer tersebut sebagai
memerlukan pembuatan ulang, termasuk layanan stateful. Periksa rencana, volume
bernama (named volumes), pin image, dan batas aktual sebelum jendela pemeliharaan. Handoff backend
harus menolak infrastruktur yang tidak cocok alih-alih menerimanya secara diam-diam;
ID kontainer pengganti diharapkan muncul saat pembuatan ulang diperlukan. Volume bernama
yang ada digunakan kembali, tetapi penggantian kontainer mengganggu layanan.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Volume bernama dibuat sesuai permintaan dan tetap bertahan melewati restart
kontainer. Bind mount membaca dari jalur host secara langsung.

## Penyedia bare-metal {#bare-metal-provider}

Untuk stack `prod` (atau di mana pun Anda tidak menginginkan Docker), deklarasikan
petunjuk provisi bare-metal. Petunjuk ini memberi tahu Omnitron cara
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

Untuk host eksternal yang tidak Anda kelola, pilih `serviceOverride`
stack dengan `external: { host, ports }` (lihat di bawah) —
hal tersebut menonaktifkan provisi dan hanya menghubungkan koneksi.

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

Tidak ada lapisan penemuan layanan (service-discovery) di sini (tidak ada penyedia `consul` / `k8s`) —
konfigurasi bare-metal menjelaskan instalasi + tata letak pada disk.
Endpoint eksternal aktif dihubungkan melalui `serviceOverrides.external`.

### Melacak paket host {#tracking-host-packages}

Deklarasikan dependensi host di bawah varian bare-metal yang menggunakannya. Misalnya, layanan yang menggunakan proxy Tor sistem dapat melacak rilis stabil untuk distribusi host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Repositori HTTPS opsional memilih saluran biner `<VERSION_CODENAME>/main`. Konfigurasikan di node dengan kunci `Signed-By` yang tercakup (scoped). Tanpa repositori, kebijakan APT host akan memilih kandidatnya. Dependensi systemd seperti `Requires=tor@default.service` mengurutkan layanan dan tidak membawa batasan versi paket.

`omnitron infra inspect <project>/<stack>` membaca indeks lokal serta melaporkan versi terinstal dan kandidat, penahanan paket (package holds), dan ketidakcocokan sumber. Administrator dapat membaca bukti yang sama di **Stacks → Diagnose → Inspect hosts** pada Console. Provisi stack menyegarkan daftar paket dalam direktori status APT `0700` privat tanpa hak istimewa sebelum menyelesaikan versi. Pratinjau mencantumkan dependensi transitif baru. Provisi memeriksa pilihan tersebut lagi dan menolak penghapusan, penurunan versi (downgrade), perubahan pada paket terinstal lain, atau set dependensi yang berubah. Skrip pengelola paket dapat memulai ulang layanan, jadi tinjau pemutakhiran langsung (live upgrade) dalam jendela pemeliharaan. Pemeriksaan paket berjalan saat inspeksi dan provisi. Konfigurasikan pemeliharaan patch terjadwal pada host ketika Anda memerlukan pembaruan di antara deployment.

Untuk layanan bare-metal yang dikirimkan sebagai arsip terverifikasi alih-alih paket distribusi, deklarasikan `binaryRelease` (`name`, `version`, `executables`, dan `archives[arch]` per arsitektur dengan `url`, `sha256`, serta `directory` opsional). Provisi memverifikasi digest arsip dan mengekstrak file eksekusi di bawah `/opt/omnitron/binaries/<name>/<version>` menggunakan pemverifikasi Python 3.9+ pada host.

Preset Docker `tor` memiliki siklus hidup paket yang terpisah. Entrypoint Alpine 3.24-nya menyelesaikan Tor dari cabang stabil saat startup, termasuk ketika kontainer sudah memiliki paket yang terinstal. Proses yang sedang berjalan mempertahankan biner mereka saat ini hingga dimulai ulang. Periksa proxy sistem dan gateway onion secara independen.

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
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` mencetak ini.

Kesehatan (health) adalah probe Docker terkini hanya selama kontainer berstatus `running`. Kontainer yang berhenti,
dijeda, atau sedang dimulai ulang melaporkan status siklus hidupnya dan `health: none`;
probe tersimpan Docker dari proses sebelumnya tidak digunakan ulang sebagai putusan saat ini.
`startedAt` dan `healthCheck` (`{ completedAt, exitCode }`) diisi pada
`IStackInfraStatus['services'][name]` hanya ketika kontainer berstatus `running`,
`exitCode` adalah bilangan bulat yang aman (safe integer), dan perbandingan berpresisi nanodetik mengonfirmasi
`completedAt >= startedAt` — probe dari inkarnasi kontainer sebelumnya
dibuang meskipun berada dalam milidetik yang sama. `healthCheck` adalah metadata diagnostik
untuk probe native terakhir yang selesai (berbeda dari agregat `health`, dan dapat
berulang di seluruh polling selama belum ada probe yang lebih baru yang selesai). Admisi preservasi
dan `doctor` (`infra.health-probe`) mewajibkan probe native yang baru:
string agregat `healthy` dari Docker tidak lagi mencukupi jika probe terakhir yang selesai
untuk `(containerId, startedAt)` saat ini tidak ada, kedaluwarsa (lebih lama dari 60 detik secara bawaan atau `interval + timeout`),
atau gagal (`exitCode !== 0` atau `failingStreak > 0`); preflight preservasi memblokir dengan `probe-unverified`.
Kegagalan keluar (exit failures), OOM kill, dan alasannya tetap tersedia di `error`. Pembacaan yang sama
mengalir ke CLI, Console (**Not ready**), dan topologi.

Setelah daemon Docker lokal dimulai ulang, kontainer `always`/`unless-stopped` yang dipertahankan
yang keluar dengan kode `255` dipulihkan secara otomatis ketika sibling dimulai ulang
dalam dua menit, dan gateway checkout yang dimuat ulang memverifikasi pohon (tree) yang ter-mount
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

### Menerapkan deklarasi yang berubah {#applying-changed-declarations}

Setelah membaca ulang konfigurasi proyek, memulai stack yang berhenti atau gagal akan
me-resolve deklarasi infrastruktur saat ini lagi. Manajer lokal dan node penerima
menerapkan rencana ini melalui jalur provisi yang sama. Observer yang sudah ada
digunakan kembali; deklarasi pertamanya bukanlah cache permanen. Memulai stack yang
sudah berjalan tetap bersifat idempoten dan tidak men-deploy perubahan konfigurasi.

Image, environment, mount, perintah, atau pemeriksaan kesehatan native yang berubah
akan melalui rekonsiliasi spesifikasi normal. Hanya kontainer yang terdampak yang
dibuat ulang; layanan yang tidak berubah mempertahankan identitas native-nya. Volume
bernama tetap berada di tempatnya. Mengubah penyiapan database atau bucket akan
membatalkan hasil kesiapan sebelumnya meskipun spesifikasi kontainer tidak berubah,
dan penyiapan yang diperlukan harus berhasil kembali. Penggantian kontainer dapat
mengganggu layanan yang terdampak: rencanakan gangguan tersebut dan verifikasi
kompatibilitas data/skema sebelum menerapkan deklarasi yang berubah.

Kandidat yang lengkap di-resolve sebelum menggantikan definisi sebelumnya. Penyapuan
kesehatan, rekonsiliasi native, dan pembersihan endpoint sebelumnya diselesaikan
terlebih dahulu. Provisi konkuren, penghentian, penyegaran kepemilikan, atau serah
terima backend tidak dapat secara diam-diam mengakui operasi yang bertentangan untuk
stack yang sama. Percobaan ulang yang gagal mempertahankan observer dan status yang
diinginkan yang telah diterima untuk keperluan diagnosis dan percobaan ulang. Resolusi
yang tidak valid membiarkan definisi sebelumnya tetap utuh.

Menghapus deklarasi akan melepaskan observer-nya; tindakan ini **tidak** menghapus
kontainer tersebut maupun datanya. Penghapusan eksplisit tetap memerlukan jalur
penghentian yang ditinjau seperti biasa untuk sumber daya yang dimiliki oleh stack
tersebut. Penyegaran kepemilikan khusus pemantauan juga tetap terpisah: hal ini tidak
dapat mengubah spesifikasi kontainer yang dipertahankan.

Jalankan `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
dari `apps/omnitron` setelah melakukan build untuk menguji rekonfigurasi native,
percobaan ulang idempoten, dan mulai/henti yang ditinjau dengan sentinel volume yang
dipertahankan. Fixture ini menggunakan dua kontainer terisolasi dari `alpine:3.24` yang
di-cache, tidak memublikasikan port apa pun, dan hanya menghapus kontainer miliknya
sendiri serta volume sementara setelah verifikasi.

### Kontainer yang Anda hentikan kembali berjalan {#a-container-you-stopped-comes-back}

Ini adalah cabang yang paling sering ditemui operator pertama kali dan mudah
disalahartikan sebagai hal lain. **Layanan yang dideklarasikan tetapi tidak berjalan
akan dimulai kembali dalam satu tick** — hingga 30 detik setelah Anda menghentikannya,
`docker stop` tampak seperti dibatalkan. Daemon mencatat `Service not running — auto-restarting`.

Hal ini penting untuk diketahui sebelum Anda mencoba mereproduksi gangguan terhadap
infrastruktur: `docker stop sample-dev-redis` hanya bertahan hingga tick rekonsiliasi
berikutnya, bukan menahan layanan tetap mati. `RestartCount` milik kontainer itu
sendiri tetap `0` — bukan Docker yang melakukannya — sementara `StartedAt` bergeser,
dan itulah cara Anda membedakannya dari kebijakan restart Docker. Untuk menahan layanan
tetap mati, hentikan melalui `omnitron infra down` (yang merupakan niat yang
dideklarasikan, bukan penyimpangan yang diperbaiki rekonsiler), atau jalankan
kontainer sementara yang tidak dikelola oleh daemon.

### Kapan rekonsiler berhenti mencoba {#when-it-stops-trying}

Restart yang gagal memasuki backoff eksponensial: 30 detik, berlipat ganda hingga
batas maksimum 15 menit. Pemulihan kontainer yang berjalan tetapi **unhealthy**
menggunakan jeda yang sama dan menghitung setiap upaya pembuatan ulang, termasuk
pembuatan yang berhasil tetapi kontainer barunya belum menjadi healthy. Status
`starting`, kesehatan yang tidak diketahui, dan pemanggilan create yang berhasil tidak
menetapkan pemulihan. Kontainer yang berjalan dan teramati sebagai `healthy` (atau
tidak mendeklarasikan probe native), tanpa penyiapan wajib yang gagal, akan menghapus
jeda tersebut. Backoff tetap terlihat di log diagnostik daemon.

Pemulihan unhealthy memerlukan semua hal berikut:

- Probe Docker yang selesai dan gagal yang berbeda untuk ID kontainer lengkap dan
  `StartedAt` yang sama; membaca ulang satu hasil yang di-cache tidak dihitung sebagai
  kegagalan lain.
- Setidaknya 60 detik sejak pengamatan valid pertama atas inkarnasi unhealthy tersebut,
  dengan kegagalan baru pada atau setelah tenggat waktu tersebut.
- Probe terakhir tidak lebih lama dari 60 detik, tidak bertanggal di masa depan atau
  sebelum kontainer saat ini dimulai. Bukti native yang hilang atau tidak valid
  membiarkan kontainer tetap di tempatnya dan mencatat alasan pemulihan menunggu.
- Jeda percobaan ulang yang telah kedaluwarsa dan inspeksi native baru sesaat sebelum
  penghapusan. Kontainer yang telah pulih, di-restart, atau diganti akan membatalkan
  keputusan tersebut.

Status `restarting` milik Docker sendiri diserahkan kepada kebijakan restart
native-nya. Pemulihan kesehatan otomatis dan provisi biasa menggunakan kunci mutasi
per kontainer yang sama, dan keduanya diselesaikan sebelum kepemilikan pemantauan
diserahterimakan. Hanya ID native yang tepat dengan label alokasi Omnitron yang cocok
yang dapat dihapus. Output perintah probe dikecualikan dari `healthCheck`; metadata
hanya berisi waktu selesai dan kode keluar, sehingga output perintah tidak dapat bocor
melalui bidang diagnostik ini.

Serah terima backend mempertahankan bukti kegagalan native dan jeda percobaan ulang.
Mengimpor snapshot yang lebih lama akan memulai jendela konfirmasi baru: jumlah polling
historis tidak dapat membuktikan kegagalan yang terpisah. Rollback ke backend yang
lebih lama mengembalikan kebijakan pemulihan versi tersebut; hal itu tidak
mempertahankan jaminan keamanan yang lebih baru.

Untuk memverifikasi stempel waktu probe Docker yang sebenarnya dan masa tenggang yang
telah berlalu, jalankan `node test/runtime/native-health-recovery.mjs dist` dari
`apps/omnitron` setelah melakukan build. Pengujian ini menggunakan image `alpine:3.24`
yang di-cache dalam satu kontainer sekali pakai dengan 0.25 CPU, memori 32 MiB, tanpa
jaringan, port, atau volume. Pengujian ini mengamati kegagalan dan pemulihan aktual
setidaknya selama 60 detik, lalu hanya menghapus kontainernya sendiri.

## Pembersih endpoint hantu {#phantom-endpoint-janitor}

Aplikasi yang mengalami crash atau dihapus meninggalkan injeksi env usang di state
store. Pembersih hantu menyapu hal ini:

- Endpoint yang hanya dirujuk oleh aplikasi yang dihapus → ditandai sebagai phantom.
- Endpoint phantom yang lebih lama dari jendela retensi dihapus dari state store.
- Kontainer Docker yang mendasarinya tidak dihapus kecuali diminta secara eksplisit
  (operator mungkin ingin tetap menyimpan datanya).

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
merujuk pada key di penyimpanan secret terenkripsi milik daemon (`omnitron secret set X ...`).
Secret di-resolve **pada waktu injeksi** — tidak pernah ditulis ke disk.

## Pemeriksaan kesehatan per layanan {#health-checks-per-service}

Pemeriksaan kesehatan adalah satu pasangan `{ type, target }` terdiskriminasi
tunggal, bukan sekumpulan blok probe bersarang:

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
dan node RPC). Gerbang infrastruktur menggunakan ini untuk memutuskan kapan harus
membuka gerbang mulai bagi aplikasi yang bergantung padanya.

### Probe JSON-RPC terbatas dan akun probe privat {#bounded-jsonrpc-probes}

Pemeriksaan kesehatan JSON-RPC tetap menggunakan perintah `CMD-SHELL` dan
`containerSpecHash` yang ada kecuali Anda memilih untuk mengaktifkan
`boundedProbe: true` (`docker.healthCheck` eksplisit selalu diprioritaskan). Mengubah
status `boundedProbe` akan mengubah pemeriksaan kesehatan Docker yang bersifat imutabel
dan memerlukan penggantian kontainer yang ditinjau di kedua arah
(`--infrastructure preserve` menolak ketidakcocokan spesifikasi):

- **Batas waktu teranggarkan & flag `curl` yang aman:** Memerlukan `timeout` Docker
  luar `>= 2ms` (default `'10s'`). Omnitron menganggarkan total waktu transfer sebesar
  80% dari timeout Docker dan timeout koneksi sebesar setengahnya hingga maksimal `2s`
  (min `1ms`; misalnya, `10s` → `2s` connect, `8s` `--max-time`) serta menjalankan
  `curl -q -sf --globoff --noproxy '*'` (menonaktifkan `.curlrc`, proxy, dan globbing
  URL). Tanpa `requireResult`, ini menggantikan shell luar dengan
  `exec curl ... --output /dev/null`.
- **Validasi JSON-RPC 2.0 ketat (`requireResult: true`):** Memerlukan
  `boundedProbe: true`, `curl` 8.4+ dan `jq` di dalam kontainer. Membatasi ukuran
  respons pada `--max-filesize 65536` (64 KiB) dan memverifikasi kode keluar curl `0`,
  HTTP `200`, serta satu objek JSON-RPC 2.0 (`jsonrpc == "2.0"`, `id == "health"`, tanpa
  bidang `error`, `has("result")`, `.result != null` — `false` dan `0` adalah valid —
  dan angka berhingga). Ketiadaan `jq` membuat probe gagal; body dan error parsing
  dibuang sehingga output probe tidak dapat bocor.
- **Kredensial probe yang diprovisi vault (`probeNetrcFile` / `probeNetrcAuth`):**
  Provisikan atau rotasikan kredensial dengan
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  yang menulis `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dalam direktori
  `0700`). Mount **direktori induknya** secara read-only (`readonly: true`, jangan
  pernah melakukan bind file secara langsung, yang mengunci inode lama di sepanjang
  rotasi atomik) di `docker.volumes`, lalu atur
  `probeNetrcFile: "<mountTarget>/health.netrc"`, `probeNetrcAuth: "basic" | "digest"`,
  `boundedProbe: true`, dan hilangkan `auth` inline. Daemon yang diautentikasi cookie
  memerlukan `command` kustom atau `docker.healthCheck`.

## Integrasi API gateway {#api-gateway-integration}

Ketika `gateway` dikonfigurasi (preset atau kustom), Omnitron mematerialisasikan
konfigurasi OpenResty dari `configDir` Anda ditambah peta upstream yang dibuat secara
otomatis. `gateway-generator.ts` melakukan hal ini.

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

Ini berarti proses aplikasi Anda dapat berpindah port dan konfigurasi nginx yang
ditulis operator tidak berubah — peta upstream yang dihasilkan selalu menunjuk ke
lokasi saat ini. Atur `GATEWAY_UPSTREAM_TRANSPORT=unix` saat merutekan ke soket domain
Unix lokal; Omnitron hanya membuka aturan firewall TCP host kondisional ketika upstream
TCP memerlukannya.

## Ingress publik milik host {#host-owned-public-ingress}

Untuk host Linux produksi multi-penyewa, `OmnitronInfra` memiliki satu kontainer OpenResty publik secara independen dari stack aplikasi dan restart daemon. Kontainer ini membawa label `omnitron.host-ingress.*` khusus dan secara sengaja menghilangkan label `omnitron.managed`, proyek, dan stack agar pembongkaran stack maupun `infra down` biasa tidak pernah memilihnya. State dan snapshot sertifikat privat yang tidak dapat diubah disimpan di `~/.omnitron/host-ingress` (cadangkan dengan izin akses yang ketat); publikasi menggunakan `--pull never` terhadap image yang disematkan melalui digest `@sha256:...`, kunci `flock` Linux, serta batas kontainer yang terukur (`1` worker, `1` CPU, `256 MiB` RAM, `64` PID, `64 MiB` tmpfs).

Konfigurasikan host satu kali (pengaturan bersifat tidak dapat diubah setelah konfigurasi; listener kontrol hanya mengikat ke `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` menentukan `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot`, dan `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` atau `{ "mode": "direct", "trustedCidrs": [] }`). Host HTTP yang tidak dikenal dan TLS SNI yang tidak dikenal akan ditolak.

Aplikasi menerbitkan rute melalui generasi compare-and-swap yang dikunci berdasarkan tuple pemilik `(project, stack, app)` lengkap (`expectedGeneration: null` hanya pada publikasi pertama; upstream dibatasi hanya pada literal `127.0.0.1` atau `::1`; `maxBodyBytes` bernilai bawaan `16 MiB` dengan batas `1–128 MiB`):

| Perintah | Efek |
| ------- | ------ |
| `omnitron --json infra ingress status` | Status baca-saja: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Pemeriksaan admisi baca-saja (kepemilikan, port yang dicadangkan, skema, kecocokan SAN/kunci sertifikat; melaporkan `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Penyiapan tidak dapat diubah + `nginx -t` nyata tanpa memodifikasi `current` (`nativeConfigValidated: true`, mengembalikan `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Publikasi symlink atomik + konfirmasi generasi loopback (mendukung `preparedOwnerRevision` dan `takeover` awal dari versi lama) |
| `omnitron --json infra ingress remove <manifest>` | Menghapus satu pemilik `(project, stack, app)` sambil mempertahankan penyewa lain tetap utuh |
| `omnitron --json infra ingress restore <manifest>` | Mengembalikan satu pemilik ke `fromGeneration` yang dijaga oleh `expectedGeneration` + `expectedOwnerRevision` tanpa memengaruhi penyewa lain |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Mengembalikan serah terima origin lama urutan-1 awal sebelum penyewa kedua bergabung |
| `omnitron --json infra ingress recover` | Menyelesaikan atau mengembalikan publikasi yang terinterupsi atau jurnal takeover setelah terjadi crash |

Untuk menempatkan satu penyewa ke dalam mode pemeliharaan selama deployment tanpa mengganggu penyewa lain, pertahankan domain, TLS, dan `reservedPorts`-nya lalu ganti lokasinya dengan `[{ "path": "/", "deny": 503 }]` (melayani `503`, `Retry-After: 60`, `Cache-Control: no-store`). Untuk migrasi awal dari origin jaringan host milik aplikasi, sertakan deskriptor `takeover` (`containerId`, `containerName`, `expectedLabels`, dan probe `certificateSha256` DER leaf yang disematkan) pada `validate`/`apply` pertama; `stack start --infrastructure preserve --dry-run` melacak pendahulu yang terverifikasi di bawah `retainedIngress`. Perintah `stack stop` penuh kini dapat menyelesaikan penghapusan proyek asal setelah rutenya ditarik, memverifikasi generasi penayangan yang lebih baru, proxy host yang aktif, dan identitas pendahulu yang dipensiunkan sambil memblokir pembuatan ulang otomatis selama penghentian yang belum selesai. Lihat [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-INGRESS.md).

## Root penyimpanan dan reservasi batch {#storage-roots-and-batch-reservations}

Pekerjaan berdurasi panjang yang memperbesar volume lokal atau penyimpanan objek MinIO dapat mengoordinasikan kapasitas melalui reservasi SQLite milik controller alih-alih berebut ruang disk kosong. Simpan identitas sistem berkas lokal instans (`device` + `inode`) untuk image VM, penyimpanan pendukung, dan direktori scratch dengan `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (nilai awal dapat diisi melalui `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT`, dan `OMNITRON_STORAGE_SCRATCH_ROOT`, disimpan secara persisten di bawah `SavedDaemonConfig.storageRoots` dan tidak pernah diekspos dalam pengaturan daemon RPC). Pada daemon master terkelola dengan root penyimpanan virtual yang terkonfigurasi, root yang sama ini juga mengaktifkan [perlindungan cadangan metrik controller](./observability.md#metric-persistence-and-confirmation).

Dua subjalur publik mengekspos helper admisi dan anggaran bersama:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`, `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`) — mencadangkan pertumbuhan puncak di seluruh perangkat bersama, batas per-mount, dan root VM/backing/scratch (memperhitungkan pertumbuhan `2x` pada `minio-data`), mengirimkan setiap batch berdasarkan observasi baru (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`, `settleStorage`), dan mempertahankan tiket yang belum diselesaikan di seluruh restart controller. Teruskan `observedSettlement: true` pada `StorageBatch` untuk mewajibkan kesetaraan tiket yang tepat pada `submitStorage`/`settleStorage` dan observasi pasca-tulis yang baru (`settleStorage({ ticket, outcome, snapshot })`) yang cocok dengan pemilik dan topologi saat ini sebelum melepaskan kapasitas (jika controller lama menghilangkan `observedSettlement: true` pada lease yang dikembalikan, `runStorageBatch` membatalkan reservasi yang belum dikirim dan mengembalikan `{ state: 'reconcile', batch }` alih-alih kembali ke penulisan tanpa perlindungan). Setelah balasan hilang, lakukan rekonsiliasi melalui `OmnitronInfra.storageStatus` sebelum menyelesaikan atau mengirim ulang.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`, `minioHeadroom`, `storageMargin`) — menghitung cadangan per sistem berkas (1/64 kapasitas yang dibatasi pada 1–8 GiB) dan ruang ekstra penulisan MinIO (batas bawah 1% ditambah 1 GiB untuk bagian berukuran tidak diketahui atau `2x` untuk bagian berukuran diketahui). Console **Containers → Check space** dan `omnitron doctor --volumes-only` membaca margin yang sama ini.

### Pekerjaan penyimpanan tepercaya dan jurnal lokal terbatas {#trusted-storage-jobs}

Untuk penjadwal tepercaya yang harus bertahan dari crash worker tanpa mengeksekusi ganda atau melepaskan kapasitas yang dicadangkan sebelum waktunya, pasangkan `openStorageJournal` dengan `bindStorageJob` (lihat [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/docs/storage-jobs.md)):

- **Penetapan kebijakan (`StorageJobPolicy`)**: menetapkan `project`, `stack`, `job`, `expectedOwner`, hingga `32` tujuan `(service, role)` unik (`role` dalam `'postgres-data' | 'postgres-wal' | 'minio-data'`, `containerId` 64-heksadesimal, `startedAt`, `mount` absolut, `maxBytes` positif), dan `maxScratchBytes` opsional. Setiap penyematan `'postgres-data'` memerlukan penyematan `'postgres-wal'` yang cocok untuk `service` yang sama (dan sebaliknya).
- **Invarian runtime dan sistem berkas (`openStorageJournal`)**: memuat `node:sqlite` secara malas dan memerlukan **POSIX + `node:sqlite` dengan `enableDefensive` dan `StatementSync.prototype.iterate`** (baseline teruji: **Node.js 24.13.0**). Jalur jurnal harus berupa jalur kanonis bebas symlink di dalam direktori `0700` yang dimiliki oleh `process.getuid()`, dengan berkas tautan tunggal `0600` (`umask 077` disarankan) dan `integrityKey` 32-byte stabil yang disimpan di luar SQLite (dinolkan saat `close()`). Teruskan `create: true` **satu kali** selama provisi dan hilangkan pada start biasa. Semua metadata dan catatan per-slot diberi padding dengan lebar tetap dan disegel dengan HMAC-SHA256 sehingga pembaruan terminal tidak pernah memperbesar basis data saat kapasitas penuh dan tidak ada ID bisnis, pemilik, mount, atau hash dalam teks biasa yang muncul di disk.
- **Kapasitas terbatas (`StorageJournalFullError`)**: `maxEntries` bernilai bawaan `1024` ID sepanjang masa pakai (termasuk entri yang telah diselesaikan dan dikembalikan). `store.capacity()` melaporkan `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — pada `maxEntries = 1024`, `maxDatabaseBytes` adalah `8.25 MiB` (`(maxEntries + 32) * 8192`), `settlementReserveBytes` adalah `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`), dan `quotaBytes` adalah `25.75 MiB`. Menghabiskan anggaran ID atau kuota sistem berkas akan memunculkan `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`, `reason: 'limit' | 'storage'`).
- **Eksekusi versus pemulihan**: panggil `store.approve(approval)` hanya untuk operasi berwenang yang belum pernah terlihat sebelumnya, simpan `StorageJobKey` yang dikembalikan secara persisten, lalu jalankan `jobs.run(key.id)`. `run(id)` menggunakan `observedSettlement: true`, memverifikasi pemilik dan tanda terima saat ini sebelum menggunakan satu-satunya klaim penyelesaian yang tahan lama (mempertahankan kelayakan penyelesaian jika akses kedaluwarsa selama pembacaan tanda terima akhir), dan mengembalikan `{ state: 'reconcile', batch }` pada hasil apa pun yang tidak pasti. Setelah restart, buka kembali jurnal tanpa `create: true`, verifikasi `store.matchesApproval(reconstructed, savedKey)`, lalu panggil `jobs.reconcile(savedKey.id)` — `reconcile` tidak pernah mencadangkan, mengirim, atau mengeksekusi pekerjaan baru dan tidak pernah memanggil `approve()`.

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

## Ikatan infrastruktur yang dipertahankan {#retained-infrastructure-bindings}

Saat memigrasikan stack keluar dari infrastruktur lama milik host (`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`) berjalan melalui soket Unix lokal sebagai protokol kustodian eksplisit menggunakan penyegelan bilateral Ed25519 + X25519 ECDH-ES/A256GCM:

| Perintah | Efek |
| ------- | ------ |
| `omnitron retained-bindings identity` | Mencetak identitas kunci publik kustodian untuk penyegelan bilateral |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Menyetujui tiket ikatan lama yang telah ditinjau terhadap digest deklarasi yang tepat |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Menyegel atau menerapkan kapsul ikatan yang disetujui ke berkas keluaran baru |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Mencabut tiket ikatan yang sebelumnya disetujui |

## Permukaan CLI {#cli-surface}

| Perintah | Efek |
| ------- | ------ |
| `omnitron infra up` | Menyediakan seluruh infrastruktur |
| `omnitron infra down` | Menghentikan dan menghapus kontainer mandiri yang dimiliki berdasarkan ID Docker yang teramati. Volume kontainer tersebut tetap dipertahankan. Flag `--volumes` yang lama mengembalikan error. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventaris host lokal atau kontainer dan penyiapan yang teramati pada stack yang dipilih |
| `omnitron infra logs [service] [-f] [-n N]` | Memantau log kontainer |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Membuka shell PostgreSQL milik stack lokal atau menjalankan SQL satu kali. Perintah ini mengembalikan status keluar klien. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Membuka shell Redis milik stack lokal atau mengeksekusi perintah Redis pada basis data yang dipilih. |
| `omnitron infra migrate [app] [--dry-run]` | Menyelesaikan dan menjalankan skrip migrasi paket ruang kerja dalam urutan dependensi. Gunakan `--dry-run` untuk memeriksa paket. |
| `omnitron infra reset --yes` | Membuat ulang kontainer mandiri yang dimiliki dan menggunakan kembali volume yang sudah ada. |

Ketika beberapa stack memiliki layanan yang sama pada satu host, pilih stack pemiliknya secara eksplisit. CLI mencocokkan label proyek dan stack serta membuka kontainer yang diperiksa berdasarkan ID. Basis data aplikasi terlingkup yang hilang akan mengakhiri perintah dengan error. Untuk stack jarak jauh, buka terminal di node-nya dan jalankan perintah di sana.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Referensi lengkap: [CLI / Infrastruktur](./cli.md#infrastructure).

## Mode kegagalan {#failure-modes}

| Gejala | Penyebab | Solusi |
| ------ | -------- | ------ |
| Aplikasi terjebak di "waiting for infrastructure" | Layanan kritis tidak sehat atau mengalami timeout | Jalankan `omnitron infra status` untuk memeriksa; naikkan `startupTimeout` |
| `omnitron infra up` melaporkan tabrakan port | Dua stack berebut port yang sama | Gunakan `portOffsets` di pengaturan stack |
| Reconciler terus membuat ulang container | Image berubah tetapi cache usang | Jalankan `docker pull` atau `omnitron infra reset` |
| Variabel env phantom di aplikasi | Deklarasi layanan lama tidak dibersihkan | Phantom janitor menanganinya secara otomatis; jalankan ulang setelah jendela retensi |
| Health check lolos tetapi aplikasi tidak bisa terhubung | Firewall jaringan / ketidakcocokan jaringan Docker | Pastikan container berada di jaringan yang tepat; periksa `omnitron infra logs <service>` |

## Anti-pola {#anti-patterns}

- **Melakukan hardcode `DATABASE_URL` di kode aplikasi.** Tujuan utama subsistem ini adalah menyuntikkannya. Baca dari `process.env.DATABASE_URL`.
- **Melewatkan `critical: true` pada layanan esensial.** Tanpanya, aplikasi berjalan sebelum database siap dan langsung crash. Nilai bawaannya adalah `true`; biarkan tetap demikian.
- **Berbagi satu instance `redis` antara dev dan staging tanpa offset DB.** Keyspace akan bertabrakan. Gunakan `portOffsets` dan `redisDbOffset`.
- **Menggunakan reset container untuk mengosongkan database.** Reset tetap mempertahankan named volume. Gunakan prosedur pemeliharaan database itu sendiri yang telah ditinjau untuk mengubah isinya.
- **Menyematkan secret di template env sebagai literal.** Gunakan template `${secret:X}`; daemon akan mendekripsinya saat penyuntikan.
- **Melewati resolver untuk menulis Docker compose secara manual.** Penyimpangan dari `omnitron.config.ts` menyebabkan reconciler mengalami thrashing.

## Kesiapan sebelum provisioning {#readiness-before-provisioning}

Gunakan `omnitron stack diagnose <project> <stack>` atau **Stacks → Diagnose** sebelum
memulai sebuah environment. Langkah ini merupakan observasi, bukan eksekusi dry-run
dari hook aplikasi. Perintah ini meresolusi rencana infrastruktur lokal menggunakan
resolver yang sama seperti saat provisioning, tanpa memesan port atau mendaftarkan pemilik baru.

Kebutuhan database dan bucket yang disimpulkan secara otomatis tetap bertahan terhadap
override port atau kredensial secara eksplisit. Deklarasi yang saling bertentangan untuk
container yang sama akan menolak rencana tersebut alih-alih memilih spesifikasi aplikasi
pertama secara diam-diam. Preset layanan yang tidak valid akan menggagalkan resolusi
alih-alih kembali ke rencana lama yang berbeda. Lihat [laporan kesiapan Console](./console.md#stacks)
untuk cakupan dan [kode keluar CLI](./cli.md#stack-management) untuk otomatisasi.

## Lihat juga {#see-also}

- [Konfigurasi](./configuration.md) — tempat `infrastructure: { ... }` berada
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Referensi layanan](./services-reference.md) — metode `OmnitronInfra`
- [Arsitektur](./architecture.md#infrastructure-subsystem) — tempat subsistem ini berada
