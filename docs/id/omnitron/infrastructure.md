---
sidebar_position: 8
id: "id/omnitron/infrastructure"
slug: "/id/docs/omnitron/infrastructure"
title: "Infrastruktur"
description: "Penyediaan deklaratif untuk Postgres / Redis / S3 / kontainer kustom."
locale: "id"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "bbe9d29340ced1b6"
---

# Infrastruktur {#infrastructure}

Omnitron memperlakukan infrastruktur sebagai **dependensi deklaratif dari
aplikasi Anda**. Sebuah aplikasi mendeklarasikan apa yang dibutuhkannya (database Postgres,
instance Redis, daemon blockchain kustom, apa saja). Stack
pemilik menyediakan layanan yang belum ada, me-resolve parameter koneksi, dan
menyuntikkannya saat startup aplikasi. Alokasi node atau stack yang dikelola secara eksternal menggunakan
pengaturan koneksi eksplisit tanpa menyediakan salinan lain dari layanan tersebut.

Gunakan [ruang kerja topologi](./topology.md) untuk memeriksa penempatan dan binding.
Perbaikan lintas-node, penempatan berbasis sumber daya, dan pemulihan data mengikuti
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
- `infrastructure-gate.ts` — penghalang kesiapan (memblokir mulai aplikasi hingga dependensi sehat)
- `phantom-endpoint-janitor.ts` — Membersihkan resolusi yang mati
- `presets/` — preset bawaan (postgres, redis, minio, openresty, tor)
- `runtime/` — Kontrak runtime penyedia
- `types.ts` — tipe publik
:::

## Dua lapisan deklarasi {#two-layers-of-declaration}

| Lapisan | Apa yang Anda deklarasikan | Di mana |
| ------- | -------------------------- | ------- |
| **Ekosistem** | Layanan apa yang tersedia untuk seluruh proyek | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplikasi** | Apa yang dibutuhkan aplikasi spesifik ini | `config/default.json` → `omnitron: { ... }` |

Lapisan ekosistem menyatakan "kami menjalankan Postgres pada port 5432 dengan
database ini"; lapisan aplikasi menyatakan "saya membutuhkan akses ke database `main`
dengan env var ini". Resolver menghubungkan keduanya.

## Kepemilikan infrastruktur {#infrastructure-ownership}

Penemuan dependensi menjawab apa yang dibutuhkan oleh sebuah aplikasi. Ini tidak memberikan
izin kepada setiap node untuk menyediakan dependensi tersebut atau menjalankan migrasinya.
`infrastructureOwnership` milik sebuah stack mendeklarasikan tanggung jawab tersebut:

| Mode | Tanggung jawab |
| --- | --- |
| `stack` (default) | Stack menggabungkan kebutuhan yang ditemukan dengan deklarasi infrastruktur, menyediakan layanan, dan memiliki migrasinya |
| `controller` | Alokasi node lokal yang dihasilkan memulai aplikasi menggunakan pengaturan koneksi yang disuplai oleh controller; `managedOrigin`-nya mengidentifikasi proyek/stack sumber |
| `external` | Stack memulai aplikasi terhadap layanan yang sudah ada yang dikonfigurasi secara eksplisit; operator eksternal memiliki penyediaan dan migrasi |

Alokasi yang dihasilkan menyertakan kedua bidang secara bersamaan:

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
`sample/deployed` baru, mengganti endpoint database/Redis default, atau menjalankan ulang
migrasi. Alokasi yang dihasilkan mempertahankan konfigurasi aplikasi yang telah di-resolve
dan binding sumber eksplisitnya. Hal ini mengatur tahap penyediaan dan migrasi
Omnitron; hook startup milik aplikasi tetap mengikuti konfigurasi aplikasi itu sendiri
dan harus mematuhi kebijakan kepemilikan yang sama.

Mode non-kepemilikan hanya berlaku untuk alokasi aplikasi lokal, bukan stack
remote/klaster milik controller. Mode ini menolak deklarasi infrastruktur tingkat stack dan
`serviceOverrides`, serta mengabaikan default ekosistem milik stack lain;
sediakan koneksi aplikasi secara eksplisit. Stack pemilik
masih dapat menggunakan override eksternal per layanan ketika hanya sebagian dependensi
yang bersifat eksternal. Diagnostik kepemilikan membedakan kasus-kasus ini dari daemon
Docker yang tidak tersedia. Kesiapan eksternal tetap **tidak diketahui** hingga keterjangkauan endpoint,
kredensial, dan skema diverifikasi melalui pemeriksaan yang sesuai; melewatkan penyediaan
bukanlah bukti bahwa database sudah siap.

Pembaruan kepemilikan dapat melepaskan monitor dalam-proses yang sudah usang ketika sebuah stack menjadi
non-kepemilikan. Ini tidak menghentikan atau menghapus kontainer, mengubah volume, atau menjalankan migrasi.
Alokasi lawas dengan `managedOrigin` tetapi tanpa mode kepemilikan eksplisit akan gagal
secara tertutup hingga dimigrasikan. Konfigurasi hasil generasi yang lebih lama dan tidak terikat tidak dapat diidentifikasi
dari namanya; konfigurasi tersebut memerlukan binding sumber yang diaudit dan runtime yang kompatibel. Generator baru
tidak memperbaiki node yang sedang berjalan secara retroaktif.

Penghentian pemeliharaan dengan `--keep-infrastructure` juga mempertahankan kebijakan
pelestarian yang persisten. Mulai pelestarian yang ditinjau memeriksa ulang sumber daya native
yang ada tanpa menyediakan atau menjalankan ulang penyiapan dan migrasi. Mulai biasa
dan autostart tidak dapat melewati kebijakan tersebut. Ikuti [tinjauan mulai pelestarian](./cli.md#restart-with-preserved-infrastructure)
saat melanjutkan rilis yang dipertahankan; pilih rekonsiliasi yang ditinjau secara terpisah
hanya ketika perubahan tersebut memang dimaksudkan.

## Kesiapan mencakup penyiapan layanan yang diperlukan {#readiness-includes-required-service-setup}

Kontainer yang berjalan, pemeriksaan kesehatan native yang berhasil, dan penyiapan layanan yang selesai
adalah tiga fakta yang terpisah. Omnitron menyimpan ketiganya. Sebuah preset dengan `postProvision` harus
selesai dengan sukses sebelum infrastruktur menjadi siap. Pembuatan database PostgreSQL
dan ekstensi yang diperlukan, serta pembuatan bucket MinIO dengan akses anonim
dinonaktifkan, adalah penyiapan yang wajib. Keberhasilan parsial tidak mengizinkan stack untuk melaporkan
siap; diagnostik akan mengidentifikasi deklarasi yang gagal.

Gunakan `omnitron infra status --stack <project>/<stack>` atau `omnitron stack status
<project> <stack>` untuk melihat status penyiapan dan alasannya. Console menampilkan bukti yang sama
di Containers dan infrastruktur stack. Kolom kesehatan Docker tetap berupa hasil pemeriksaan
native; kolom tersebut dapat bertuliskan `healthy` di samping penyiapan yang gagal. `pending` berarti penyiapan belum
selesai, `ready` mengonfirmasi penyelesaian untuk generasi kontainer yang diamati,
dan `failed` menyertakan alasannya. Observasi penyiapan yang tidak ada berarti **belum terverifikasi**;
daemon yang lebih lama atau daftar yang hanya native tidak dapat membuktikan bahwa penyiapan berhasil. Ketika
daemon lokal tidak tersedia, `infra status` tanpa cakupan menandai data yang hanya native.

Tanpa `--stack`, inventaris mencakup mesin ini. Dengan `--stack example/dev`,
controller me-resolve proyek dan stack publik, lalu memilih kontainer lokal
berdasarkan label kepemilikan yang terdaftar. Untuk stack remote atau klaster, jawabannya
berasal dari node-nodenya. Node yang melaporkan nol layanan diidentifikasi secara terpisah
dari node yang tidak melaporkan inventarisnya. Cakupan per-node yang tidak lengkap mengembalikan
kode keluar bukan nol dan mempertahankan baris dari node yang merespons. Jika controller
tidak dapat me-resolve stack yang diminta, perintah akan melaporkan kegagalan.

Penyiapan yang gagal dicoba ulang dengan backoff terbatas selama kesehatan native mengizinkannya. Ini
tidak memulai ulang kontainer yang sehat. Identitas kontainer baru, waktu mulai
ulang, atau deklarasi penyiapan yang berubah membatalkan konfirmasi sebelumnya. Serah terima backend
mempertahankan observasi; polling native tidak dapat menghapus penyiapan yang gagal. Backend
yang lebih lama tidak menegakkan diagnostik penyiapan baru ini setelah rollback.

Hook preset kustom harus idempoten dan melempar error pada setiap kegagalan langkah yang diwajibkan.
Ekstensi PostgreSQL harus tersedia di image yang dipilih. Percobaan ulang penyiapan MinIO memulihkan
`anonymous=none` bahkan untuk bucket yang dibuat oleh konfigurasi yang lebih lama. Kesalahan penyiapan
menggunakan diagnostik Titan dan menyensor kredensial layanan yang diketahui sebelum membatasi teks.
Hasil kesiapan infrastruktur tidak membuktikan migrasi skema aplikasi,
layanan eksternal, atau kesehatan aplikasi ujung-ke-ujung; hal-hal tersebut memiliki pemeriksaan terpisah.

Pemeriksaan regresi native `node test/runtime/preset-readiness.mjs dist` (dari
`apps/omnitron` setelah membangun) memerlukan image preset PostgreSQL dan MinIO yang sudah di-cache.
Pemeriksaan ini hanya membuat kontainer privat tanpa jaringan atau port yang dipublikasikan, dengan
CPU/memori terbatas dan data berbasis memori, serta menghapus kontainer tersebut tepat setelahnya.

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

- **Singkatan preset** — `{ preset: 'postgres', config?: {...} }`.
  Registri preset mengekspansinya menjadi `IServiceRequirement` lengkap.
- **Kebutuhan lengkap** — objek `IServiceRequirement` langsung untuk
  layanan kustom.

### Preset bawaan {#built-in-presets}

| Preset | Tipe | Port default | Catatan |
| ------ | ---- | ------------ | ------- |
| `postgres` | database | `5432` | Ekstensi, database, versi yang dapat dikonfigurasi |
| `redis` | cache | `6379` | Kebijakan maxmemory yang dapat dikonfigurasi |
| `minio` | storage | `9000` (API), `9001` (console) | Bucket, kuota, publik/privat |
| `openresty` | gateway | `8080` | Memasang `configDir`, Lua yang dapat di-hot-reload |
| `tor` | daemon | dapat dikonfigurasi | Dukungan hidden service |

Preset diberi versi: menaikkan versi omnitron dapat mengubah
default preset, tetapi setiap proyek menyematkan konfigurasi ekosistemnya sendiri.

### Bentuk lawas {#legacy-shape}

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
`services: { ... }` terpadu adalah bentuk kanonik untuk ke depannya.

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

### Boolean ringkas {#shorthand-booleans}

| Deklarasi | Efek |
| --------- | ---- |
| `"database": true` | Otomatis membuat satu database untuk aplikasi ini di Postgres bersama; menyuntikkan `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Petunjuk dialek (arsitektur preset mendukung alternatif; hanya `postgres` yang tersedia sebagai bawaan saat ini) |
| `"redis": true` | Otomatis menetapkan indeks DB Redis di kontainer Redis bersama; menyuntikkan `REDIS_URL` |
| `"s3": true` | Bucket default di MinIO bersama (dibangun dari Dockerfile MinIO bawaan kecuali disematkan melalui `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket bernama dengan kuota |

`database.dedicated` dan `redis.dedicated` ada pada antarmuka TypeScript untuk kompatibilitas masa depan tetapi **tidak dibaca** oleh resolver — setiap aplikasi dalam sebuah stack berbagi satu kontainer PostgreSQL (database terpisah) dan satu kontainer Redis (indeks DB terpisah). Gunakan stack terpisah atau host `serviceOverrides.external` eksplisit ketika sebuah aplikasi memerlukan server yang terisolasi.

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

| Template | Di-resolve menjadi |
| -------- | ------------------ |
| `${host}` | Hostname / IP yang di-resolve oleh provisioner |
| `${port:<name>}` | Port yang di-resolve untuk port bernama tersebut |
| `${secret:<name>}` | Nilai secret yang didekripsi saat runtime |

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

Tetapkan `networkMode` di tingkat stack atau melalui env var;
resolver memilih varian yang sesuai.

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

**Gerbang infrastruktur** (`infrastructure-gate.ts`) memblokir mulai
aplikasi hingga setiap layanan dengan `critical: true` dalam keadaan sehat. Layanan non-kritis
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

Override juga dapat dilingkupi per aplikasi menggunakan kunci `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Penyedia Docker {#docker-provider}

Docker adalah default untuk stack `dev` / `test`. Penyedia ini:

1. Menarik image (jika belum tersedia secara lokal).
2. Membuat jaringan kontainer jika belum ada.
3. Memulai kontainer dengan port / volume / env yang dideklarasikan.
4. Melakukan polling pada pemeriksaan kesehatan Docker hingga berstatus healthy (atau hingga `startupTimeout`).
5. Melaporkan `ContainerState` ke resolver.

Siklus hidup kontainer direkonsiliasi — penyedia ini secara berkala
memverifikasi bahwa layanan yang dideklarasikan sesuai dengan kontainer yang sedang berjalan. Kontainer yang menyimpang
akan dimulai ulang; kontainer yatim (orphaned) akan dihapus.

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
dan env kontainer menggunakan `environment` (bukan `env`). Tidak ada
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
minimal harus 6 MiB; reservasi tidak boleh melebihi batas keras (hard limit) yang bukan nol.
Reservasi merupakan target lunak (soft target), bukan batas mutlak. Nilai memori atau CPU nol menghapus
batas tersebut; nilai ini tidak mengonfigurasi swap. Nilai CPU harus berhingga, non-negatif, dan
dapat direpresentasikan secara eksak dalam nano CPU. Ukuran shared-memory bernilai nol memilih
default Docker. `docker.shmSize` tingkat atas, jika ada, menimpa
`docker.resources.shmSize`.

Validasi berjalan sebelum membuat jaringan, volume, atau kontainer. Setelah pembuatan,
Omnitron memeriksa `HostConfig` Docker yang sebenarnya, termasuk penimpaan kuota CPU;
label spesifikasi yang diinginkan saja bukan bukti bahwa batas tersebut benar-benar diterapkan. Pengamatan
yang sama berpartisipasi dalam rekonsiliasi infrastruktur dan adopsi serah terima (handoff).

**Deployment yang sudah ada:** versi sebelumnya dapat menyimpan deklarasi sumber daya
tanpa meneruskannya ke Docker. Rekonsiliasi sekarang melaporkan kontainer tersebut
perlu dibuat ulang, termasuk layanan stateful. Periksa rencana, named
volume, pin image, dan batas aktual sebelum jendela pemeliharaan. Serah terima backend
harus menolak infrastruktur yang tidak cocok alih-alih menerimanya secara diam-diam;
ID kontainer pengganti diharapkan muncul ketika pembuatan ulang diperlukan. Named volume
yang ada digunakan kembali, tetapi penggantian kontainer akan mengganggu layanan.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Named volume dibuat sesuai permintaan dan tetap bertahan saat kontainer
dimulai ulang. Bind mount membaca langsung dari path host apa adanya.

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

Untuk host eksternal yang tidak Anda kelola, lebih baik gunakan `serviceOverride`
stack dengan `external: { host, ports }` (lihat di bawah) —
ini menonaktifkan provisi dan hanya menghubungkan koneksinya.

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

Tidak ada lapisan service-discovery di sini (tidak ada penyedia `consul` / `k8s`) —
konfigurasi bare-metal mendeskripsikan instalasi + tata letak di disk.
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

Repositori HTTPS opsional memilih kanal biner `<VERSION_CODENAME>/main`-nya. Konfigurasikan pada node dengan kunci `Signed-By` yang tercakup (scoped). Tanpa repositori, kebijakan APT host akan memilih kandidatnya. Dependensi systemd seperti `Requires=tor@default.service` mengatur urutan layanan dan tidak membawa batasan versi paket.

`omnitron infra inspect <project>/<stack>` membaca indeks lokal dan melaporkan versi terinstal serta kandidat, penahanan paket (package holds), dan ketidakcocokan sumber. Administrator dapat membaca bukti yang sama di **Stacks → Diagnose → Inspect hosts** pada Console. Provisi stack menyegarkan daftar paket di direktori status APT `0700` privat tanpa hak istimewa sebelum menyelesaikan versi. Pratinjau mencantumkan dependensi transitif baru apa pun. Provisi memeriksa kembali pilihan tersebut dan menolak penghapusan, penurunan versi (downgrade), perubahan pada paket terinstal lainnya, atau rangkaian dependensi yang berubah. Skrip pemelihara paket dapat memulai ulang layanan, jadi tinjau peningkatan langsung dalam jendela pemeliharaan. Pemeriksaan paket berjalan saat inspeksi dan provisi. Konfigurasikan pemeliharaan patch terjadwal pada host ketika Anda memerlukan pembaruan di antara deployment.

Untuk layanan bare-metal yang dikirimkan sebagai arsip terverifikasi alih-alih paket distribusi, deklarasikan `binaryRelease` (`name`, `version`, `executables`, dan `archives[arch]` per arsitektur dengan `url`, `sha256`, serta `directory` opsional). Provisi memverifikasi digest arsip dan mengekstrak executable di bawah `/opt/omnitron/binaries/<name>/<version>` menggunakan pemverifikasi Python 3.9+ milik host.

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
  healthCheck?: { completedAt: string; exitCode: number };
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

Health merupakan probe Docker saat ini hanya ketika kontainer dalam kondisi `running`. Kontainer yang berhenti,
dijeda, atau sedang dimulai ulang melaporkan status siklus hidupnya dan `health: none`;
probe tersimpan Docker dari eksekusi sebelumnya tidak digunakan kembali sebagai putusan saat ini.
Kegagalan keluar (exit failures), penghentian OOM (OOM kills), dan alasannya tetap tersedia di `error`. Pembacaan yang sama
memasok data ke CLI, Console, dan topologi.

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

Rekonsiler berjalan setiap 30 detik, ditambah sesuai permintaan (`omnitron infra up` /
`infra down`).

### Menerapkan deklarasi yang berubah {#applying-changed-declarations}

Setelah membaca ulang konfigurasi proyek, memulai stack yang berhenti atau gagal
akan menyelesaikan kembali deklarasi infrastruktur saat ini. Manajer lokal dan
node penerima menerapkan rencana ini melalui jalur provisi yang sama. Observer yang ada
digunakan kembali; deklarasi pertamanya bukanlah cache permanen. Memulai
stack yang sudah berjalan tetap bersifat idempoten dan tidak men-deploy perubahan konfigurasi.

Perubahan pada image, environment, mount, perintah, atau pemeriksaan kesehatan native akan melalui
rekonsiliasi spesifikasi normal. Hanya kontainer yang terdampak yang dibuat ulang;
layanan yang tidak berubah tetap mempertahankan identitas native-nya. Named volume tetap berada di tempatnya.
Mengubah penyiapan basis data atau bucket akan membatalkan hasil kesiapan sebelumnya meskipun
spesifikasi kontainer tidak berubah, dan penyiapan yang wajib harus berhasil kembali.
Penggantian kontainer dapat mengganggu layanan yang terdampak: rencanakan gangguan tersebut
dan verifikasi kompatibilitas data/skema sebelum menerapkan deklarasi yang berubah.

Kandidat lengkap diselesaikan sebelum menggantikan definisi sebelumnya.
Penyapuan kesehatan sebelumnya, rekonsiliasi native, dan pembersihan endpoint dikosongkan (drain) terlebih dahulu.
Provisi bersamaan, penghentian, penyegaran kepemilikan, atau serah terima backend tidak dapat mengakui secara diam-diam
operasi yang berkonflik untuk stack yang sama. Percobaan ulang yang gagal mempertahankan
observer dan status yang diinginkan yang telah diterima untuk keperluan diagnosis dan percobaan ulang. Resolusi yang tidak valid
membiarkan definisi sebelumnya tetap utuh.

Menghapus sebuah deklarasi akan melepaskan observer-nya; tindakan ini **tidak** menghapus
kontainer tersebut atau datanya. Penghapusan eksplisit tetap memerlukan jalur penghentian yang ditinjau secara biasa
untuk sumber daya yang dimiliki oleh stack. Penyegaran kepemilikan khusus pemantauan juga
tetap terpisah: ia tidak dapat mengubah spesifikasi kontainer yang dipertahankan.

Jalankan `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
dari `apps/omnitron` setelah membangun untuk menguji rekonfigurasi native, percobaan ulang
idempoten, dan penghentian/mulai yang ditinjau dengan sentinel volume yang dipertahankan. Fixture ini menggunakan
dua kontainer terisolasi dari `alpine:3.24` yang di-cache, tidak memublikasikan port, dan hanya menghapus
kontainer serta volume sementara miliknya sendiri setelah verifikasi.

### Kontainer yang Anda hentikan hidup kembali {#a-container-you-stopped-comes-back}

Ini adalah perilaku yang paling pertama ditemui operator dan mudah disalahartikan sebagai
hal lain. **Layanan yang dideklarasikan tetapi tidak berjalan akan dimulai kembali
dalam satu tick** — hingga 30 detik setelah Anda menghentikannya, `docker stop`
tampak dibatalkan. Daemon mencatat log `Service not running — auto-restarting`.

Hal ini penting diketahui sebelum Anda mencoba mereproduksi gangguan (outage) pada
infrastruktur: `docker stop sample-dev-redis` hanya bertahan hingga tick
rekonsiliasi berikutnya, bukan membuat layanan tetap mati. `RestartCount` milik kontainer itu sendiri
tetap `0` — bukan Docker yang melakukannya — sementara `StartedAt` berubah, yang menjadi cara Anda
membedakannya dari kebijakan restart Docker. Untuk menjaga layanan tetap mati, hentikan
melalui `omnitron infra down` (yang merupakan intensi terdeklarasi, bukan penyimpangan yang
diperbaiki rekonsiler), atau jalankan kontainer sementara (throwaway) yang tidak dikelola oleh daemon.

### Kapan rekonsiler berhenti mencoba {#when-it-stops-trying}

Mulai ulang yang gagal akan memasuki exponential backoff: 30 detik, berlipat ganda hingga batas maksimum
15 menit. Pemulihan kontainer yang sedang berjalan namun berstatus **unhealthy** menggunakan jeda yang sama
dan menghitung setiap upaya pembuatan ulang, termasuk pembuatan yang berhasil tetapi
kontainer barunya belum menjadi healthy. Status `starting`, health yang tidak diketahui, dan panggilan create
yang berhasil tidak menetapkan pemulihan. Kontainer berjalan yang teramati berstatus `healthy`
(atau tidak mendeklarasikan probe native), tanpa kegagalan penyiapan wajib, akan menghapus jeda tersebut.
Backoff tetap terlihat di log diagnostik daemon.

Pemulihan kondisi unhealthy memerlukan semua hal berikut:

- Probe Docker berbeda yang telah selesai dan gagal untuk ID kontainer lengkap dan
  `StartedAt` yang sama; membaca ulang satu hasil yang di-cache tidak dihitung sebagai kegagalan lain.
- Setidaknya 60 detik sejak pengamatan valid pertama atas inkarnasi unhealthy
  tersebut, dengan kegagalan baru pada atau setelah tenggat waktu tersebut.
- Probe terakhir yang usianya tidak lebih dari 60 detik, tidak bertanggal di masa depan atau sebelum
  kontainer saat ini dimulai. Bukti native yang hilang atau tidak valid akan membiarkan
  kontainer tetap di tempatnya dan mencatat log mengapa pemulihan sedang menunggu.
- Jeda percobaan ulang yang telah kedaluwarsa dan inspeksi native terbaru sesaat sebelum
  penghapusan. Kontainer yang telah pulih, dimulai ulang, atau diganti akan membatalkan keputusan tersebut.

Status `restarting` milik Docker sendiri diserahkan ke kebijakan restart native-nya. Pemulihan
kesehatan otomatis dan provisi biasa menggunakan kunci mutasi per kontainer yang sama,
dan keduanya dikosongkan (drain) sebelum kepemilikan pemantauan diserahterimakan. Hanya ID
native persis dengan label alokasi Omnitron yang cocok yang dapat dihapus. Output perintah probe
dikecualikan dari `healthCheck`; metadata hanya berisi waktu penyelesaian
dan kode keluar (exit code), sehingga output perintah tidak dapat bocor melalui field diagnostik ini.

Serah terima backend mempertahankan bukti kegagalan native dan jeda percobaan ulang. Mengimpor
snapshot yang lebih lama akan memulai jendela konfirmasi baru: jumlah polling historis tidak dapat
membuktikan kegagalan yang terpisah. Rollback ke backend yang lebih lama mengembalikan kebijakan
pemulihan versi tersebut; hal itu tidak mempertahankan jaminan keamanan yang lebih baru.

Untuk memverifikasi stempel waktu probe Docker yang sebenarnya dan masa tenggang yang berlalu, jalankan
`node test/runtime/native-health-recovery.mjs dist` dari `apps/omnitron` setelah
membangun. Pengujian ini menggunakan image `alpine:3.24` yang di-cache dalam satu kontainer sekali pakai dengan
0,25 CPU, memori 32 MiB, tanpa jaringan, port, atau volume. Ia mengamati kegagalan
dan pemulihan aktual selama setidaknya 60 detik, lalu hanya menghapus kontainernya sendiri.

## Janitor endpoint phantom {#phantom-endpoint-janitor}

Aplikasi yang mengalami crash atau dihapus akan meninggalkan injeksi env usang
di state store. Janitor phantom menyapu entri ini:

- Endpoint yang hanya direferensikan oleh aplikasi yang telah dihapus → ditandai sebagai phantom.
- Endpoint phantom yang lebih tua dari jendela retensi akan dihapus
  dari state store.
- Kontainer Docker yang mendasarinya tidak dihapus kecuali diminta secara eksplisit
  (operator mungkin ingin tetap menyimpan datanya).

## Rahasia dalam infrastruktur {#secrets-in-infrastructure}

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

String sebelum `:` adalah nama logis yang digunakan dalam templat;
`{ secret: 'X' }` merujuk pada sebuah kunci di penyimpanan rahasia terenkripsi milik daemon
(`omnitron secret set X ...`). Rahasia diselesaikan
**pada saat injeksi** — tidak pernah ditulis ke disk.

## Pemeriksaan kesehatan per layanan {#health-checks-per-service}

Pemeriksaan kesehatan adalah satu pasangan `{ type, target }` yang terdiskriminasi, bukan sekumpulan blok probe bersarang:

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: { port: string; method: string; path?: string; auth?: {...} };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

Empat tipe probe — `http`, `tcp`, `command`, dan `jsonrpc` (yang terakhir untuk daemon blockchain). Gerbang infrastruktur menggunakan probe ini untuk menentukan kapan harus membuka gerbang start bagi aplikasi yang bergantung padanya.

## Integrasi gateway API {#api-gateway-integration}

Saat `gateway` dikonfigurasi (preset atau kustom), Omnitron mematerialisasi konfigurasi OpenResty dari `configDir` Anda beserta peta upstream yang dibuat otomatis. `gateway-generator.ts` menangani proses ini.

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

Artinya, proses aplikasi Anda dapat berpindah port tanpa mengubah konfigurasi nginx yang ditulis operator — peta upstream yang dihasilkan selalu mengarah ke lokasi saat ini. Atur `GATEWAY_UPSTREAM_TRANSPORT=unix` saat merutekan ke Unix domain socket lokal; Omnitron hanya membuka aturan firewall TCP host secara kondisional jika upstream TCP memerlukannya.

## Ingress publik milik host {#host-owned-public-ingress}

Untuk host Linux produksi multi-tenant, `OmnitronInfra` memiliki satu kontainer OpenResty publik secara independen dari stack aplikasi dan restart daemon. Kontainer ini membawa label `omnitron.host-ingress.*` khusus dan sengaja tidak menyertakan `omnitron.managed`, label proyek, serta label stack sehingga pembongkaran stack dan perintah `infra down` biasa tidak pernah memilihnya. State dan snapshot sertifikat privat yang imutabel disimpan di `~/.omnitron/host-ingress` (cadangkan dengan izin akses yang ketat); publikasi menggunakan `--pull never` terhadap image yang disematkan dengan digest `@sha256:...`, kunci `flock` Linux, serta batas kontainer terukur (`1` worker, `1` CPU, `256 MiB` RAM, `64` PID, `64 MiB` tmpfs).

Konfigurasikan host sekali saja (pengaturan bersifat imutabel setelah konfigurasi; listener kontrol hanya mengikat ke `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` menentukan `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot`, dan `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` atau `{ "mode": "direct", "trustedCidrs": [] }`). Host HTTP yang tidak dikenal dan TLS SNI yang tidak dikenal akan ditolak.

Aplikasi mempublikasikan rute melalui generasi compare-and-swap yang dikunci berdasarkan tuple pemilik `(project, stack, app)` lengkap (`expectedGeneration: null` hanya pada publikasi pertama; upstream dibatasi pada literal `127.0.0.1` atau `::1`; `maxBodyBytes` default pada `16 MiB` dengan batas `1–128 MiB`):

| Perintah | Efek |
| ------- | ------ |
| `omnitron --json infra ingress status` | Status baca-saja: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Pemeriksaan admisi baca-saja (kepemilikan, port tercadang, skema, kecocokan SAN/kunci sertifikat; melaporkan `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging imutabel + `nginx -t` nyata tanpa memutasi `current` (`nativeConfigValidated: true`, mengembalikan `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Publikasi symlink atomik + pengakuan generasi loopback (mendukung `preparedOwnerRevision` dan `takeover` legacy awal) |
| `omnitron --json infra ingress remove <manifest>` | Menghapus satu pemilik `(project, stack, app)` sambil mempertahankan tenant lain tetap utuh |
| `omnitron --json infra ingress restore <manifest>` | Mengembalikan satu pemilik ke `fromGeneration` yang dijaga oleh `expectedGeneration` + `expectedOwnerRevision` tanpa memengaruhi tenant lain |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Mengembalikan serah terima origin legacy sequence-1 awal sebelum tenant kedua bergabung |
| `omnitron --json infra ingress recover` | Menyelesaikan atau mengembalikan publikasi yang terputus atau jurnal takeover setelah crash |

Untuk menempatkan satu tenant ke mode pemeliharaan selama deployment tanpa mengganggu tenant lain, pertahankan domain, TLS, dan `reservedPorts` miliknya lalu ganti lokasinya dengan `[{ "path": "/", "deny": 503 }]` (menyajikan `503`, `Retry-After: 60`, `Cache-Control: no-store`). Untuk migrasi awal dari origin jaringan host milik aplikasi, sertakan deskriptor `takeover` (`containerId`, `containerName`, `expectedLabels`, dan probe leaf DER `certificateSha256` yang disematkan) pada `validate`/`apply` pertama; `stack start --infrastructure preserve --dry-run` melacak pendahulu terverifikasi di bawah `retainedIngress`. Lihat [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/HOST-INGRESS.md).

## Binding infrastruktur yang dipertahankan {#retained-infrastructure-bindings}

Saat memigrasikan stack dari infrastruktur legacy milik host (`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`) berjalan melalui Unix socket lokal sebagai protokol kustodian eksplisit menggunakan penyegelan bilateral Ed25519 + X25519 ECDH-ES/A256GCM:

| Perintah | Efek |
| ------- | ------ |
| `omnitron retained-bindings identity` | Mencetak identitas kunci publik kustodian untuk penyegelan bilateral |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Menyetujui tiket binding legacy yang telah ditinjau terhadap digest deklarasi yang tepat |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Menyegel atau menerapkan kapsul binding yang disetujui ke berkas keluaran baru |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Mencabut tiket binding yang sebelumnya telah disetujui |

## Antarmuka CLI {#cli-surface}

| Perintah | Efek |
| ------- | ------ |
| `omnitron infra up` | Melakukan provisioning seluruh infrastruktur |
| `omnitron infra down` | Menghentikan dan menghapus kontainer mandiri yang dimiliki berdasarkan ID Docker yang teramati. Volumenya tetap dipertahankan. Flag legacy `--volumes` mengembalikan galat. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventaris host lokal atau kontainer yang teramati serta penyiapan dari stack yang dipilih |
| `omnitron infra logs [service] [-f] [-n N]` | Mengikuti log kontainer |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Membuka shell PostgreSQL milik stack lokal atau menjalankan SQL satu kali. Perintah mengembalikan status keluar klien. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Membuka shell Redis milik stack lokal atau mengeksekusi perintah Redis di basis data yang dipilih. |
| `omnitron infra migrate [app] [--dry-run]` | Menyelesaikan dan menjalankan skrip migrasi paket workspace sesuai urutan dependensi. Gunakan `--dry-run` untuk memeriksa paket. |
| `omnitron infra reset --yes` | Membuat ulang kontainer mandiri yang dimiliki dan menggunakan kembali volume yang sudah ada. |

Jika beberapa stack memiliki layanan yang sama pada satu host, pilih stack pemilik secara eksplisit. CLI mencocokkan label proyek dan stack lalu membuka kontainer yang diperiksa berdasarkan ID. Basis data aplikasi terlingkup yang tidak ada akan mengakhiri perintah dengan galat. Untuk stack jarak jauh, buka terminal pada node-nya dan jalankan perintah di sana.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Referensi lengkap: [CLI / Infrastruktur](./cli.md#infrastructure).

## Mode kegagalan {#failure-modes}

| Gejala | Penyebab | Perbaikan |
| ------- | ----- | --- |
| Aplikasi macet pada "waiting for infrastructure" | Layanan kritis tidak sehat atau kehabisan waktu | `omnitron infra status` untuk memeriksa; naikkan `startupTimeout` |
| `omnitron infra up` melaporkan tabrakan port | Dua stack bersaing memperebutkan port yang sama | Gunakan `portOffsets` di pengaturan stack |
| Reconciler terus membuat ulang kontainer | Image berubah tetapi cache usang | `docker pull` atau `omnitron infra reset` |
| Variabel lingkungan bayangan di aplikasi | Deklarasi layanan lama belum dibersihkan | Phantom janitor menangani secara otomatis; jalankan ulang setelah jendela retensi |
| Pemeriksaan kesehatan lolos tetapi aplikasi tidak dapat terhubung | Firewall jaringan / ketidakcocokan jaringan Docker | Pastikan kontainer berada di jaringan yang benar; periksa `omnitron infra logs <service>` |

## Anti-pola {#anti-patterns}

- **Melakukan hardcode `DATABASE_URL` di kode aplikasi.** Tujuan utama subsistem ini adalah menyuntikkannya. Baca `process.env.DATABASE_URL`.
- **Melewatkan `critical: true` pada layanan esensial.** Tanpanya, aplikasi berjalan sebelum basis data siap dan langsung crash. Nilai default-nya adalah `true`; biarkan demikian.
- **Berbagi instans `redis` antara dev dan staging tanpa offset DB.** Keyspace akan bertabrakan. Gunakan `portOffsets` dan `redisDbOffset`.
- **Menggunakan reset kontainer untuk mengosongkan basis data.** Reset mempertahankan volume bernama. Gunakan prosedur pemeliharaan teruji milik basis data tersebut untuk mengubah isinya.
- **Menyematkan rahasia di templat env sebagai literal.** Gunakan templat `${secret:X}`; daemon mendekripsinya saat penyuntikan.
- **Melewati resolver untuk menulis Docker compose secara manual.** Penyimpangan dari `omnitron.config.ts` menyebabkan thrashing pada reconciler.

## Kesiapan sebelum provisioning {#readiness-before-provisioning}

Gunakan `omnitron stack diagnose <project> <stack>` atau **Stacks → Diagnose** sebelum menjalankan lingkungan. Ini adalah observasi, bukan eksekusi dry-run dari hook aplikasi. Perintah ini menyelesaikan rencana infrastruktur lokal menggunakan resolver yang sama seperti saat provisioning, tanpa mencadangkan port atau mendaftarkan pemilik baru.

Kebutuhan basis data dan bucket yang disimpulkan otomatis tetap bertahan meski ada penimpaan port atau kredensial eksplisit. Deklarasi yang saling bertentangan untuk kontainer yang sama akan menolak rencana alih-alih memilih spesifikasi aplikasi pertama secara diam-diam. Preset layanan yang tidak valid menggagalkan resolusi alih-alih beralih ke rencana legacy yang berbeda. Lihat [laporan kesiapan Console](./console.md#stacks) untuk cakupan dan [kode keluar CLI](./cli.md#stack-management) untuk otomasi.

## Lihat juga {#see-also}

- [Konfigurasi](./configuration.md) — tempat `infrastructure: { ... }` berada
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Referensi layanan](./services-reference.md) — metode `OmnitronInfra`
- [Arsitektur](./architecture.md#infrastructure-subsystem) — tempat bagian ini berperan
