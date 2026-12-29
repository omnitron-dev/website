---
sidebar_position: 8
id: "id/omnitron/infrastructure"
slug: "/id/docs/omnitron/infrastructure"
title: "Infrastruktur"
description: "Penyediaan deklaratif Postgres / Redis / S3 / kontainer kustom."
locale: "id"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "fa36922b8881d3ad"
---

# Infrastruktur {#infrastructure}

Omnitron memperlakukan infrastruktur sebagai **dependensi deklaratif dari
aplikasi Anda**. Sebuah aplikasi mendeklarasikan apa yang dibutuhkannya (basis data Postgres,
instans Redis, daemon blockchain kustom, apa saja).
Stack pemilik menyediakan layanan yang belum ada, me-resolve parameter koneksi, dan
menyuntikkannya saat aplikasi dimulai. Alokasi node atau stack yang dikelola secara eksternal menggunakan
pengaturan koneksi eksplisit tanpa menyediakan salinan lain dari layanan tersebut.

Gunakan [ruang kerja topologi](./topology.md) untuk memeriksa penempatan dan binding.
Perbaikan lintas node, penempatan sadar sumber daya, dan pemulihan data mengikuti
[desain control-plane](./resilient-control-plane.md); penyediaan kontainer saja
tidak mengimplementasikan jaminan tersebut.

Diverifikasi terhadap `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — layanan orkestrator
- `service-resolver.ts` — memilih penyedia yang tepat per stack
- `container-runtime.ts` — penyedia Docker
- `stack-infra-manager.ts` — siklus hidup per stack
- `server-registry.ts` — registri koneksi bare-metal
- `config-normalizer.ts` — validasi skema
- `host-ingress.service.ts` — Siklus hidup host ingress bersama
- `host-ingress-config.ts` — Konfigurasi gateway host
- `infrastructure-gate.ts` — penghalang kesiapan (memblokir awal aplikasi sampai dependensi sehat)
- `phantom-endpoint-janitor.ts` — Membersihkan resolusi mati
- `presets/` — preset bawaan (postgres, redis, minio, openresty, tor)
- `runtime/` — Kontrak runtime penyedia
- `types.ts` — tipe publik
:::

## Dua lapisan deklarasi {#two-layers-of-declaration}

| Lapisan | Apa yang Anda deklarasikan | Di mana |
| ------- | -------------------------- | ------- |
| **Ekosistem** | Layanan apa yang ada untuk seluruh proyek | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplikasi** | Apa yang dibutuhkan aplikasi spesifik ini | `config/default.json` → `omnitron: { ... }` |

Lapisan ekosistem mengatakan "kami menjalankan Postgres di port 5432 dengan basis data
ini"; lapisan aplikasi mengatakan "saya butuh akses ke basis data `main`
dengan variabel env ini". Resolver menghubungkan keduanya
bersama.

## Kepemilikan infrastruktur {#infrastructure-ownership}

Penemuan dependensi menjawab apa yang dibutuhkan aplikasi. Hal ini tidak memberi setiap
node izin untuk menyediakan dependensi tersebut atau menjalankan migrasinya. Properti
`infrastructureOwnership` pada stack mendeklarasikan tanggung jawab tersebut:

| Mode | Tanggung jawab |
| ---- | -------------- |
| `stack` (default) | Stack menggabungkan persyaratan yang ditemukan dengan deklarasi infrastruktur, menyediakan layanan, dan memiliki migrasinya |
| `controller` | Alokasi node lokal yang dihasilkan memulai aplikasi menggunakan pengaturan koneksi yang disuplai controller; `managedOrigin`-nya mengidentifikasi proyek/stack sumber |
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
alokasi node-nya tidak boleh menafsirkan ulang persyaratan aplikasi sebagai kontainer
`sample/deployed` baru, mengganti endpoint basis data/Redis default, atau menjalankan ulang
migrasi. Alokasi yang dihasilkan mempertahankan konfigurasi aplikasi yang telah di-resolve
dan binding sumber eksplisitnya. Hal ini mengatur tahap penyediaan dan migrasi
Omnitron; hook startup milik aplikasi tetap mengikuti konfigurasi aplikasi itu
sendiri dan harus mematuhi kebijakan kepemilikan yang sama.

Mode non-pemilik hanya berlaku untuk alokasi aplikasi lokal, bukan stack
remote/cluster milik controller. Mode ini menolak deklarasi infrastruktur tingkat stack dan
`serviceOverrides`, serta mengabaikan default ekosistem milik stack lain;
suplai koneksi aplikasi secara eksplisit. Stack pemilik
masih dapat menggunakan override eksternal per layanan ketika hanya sebagian dependensi
yang bersifat eksternal. Diagnostik kepemilikan membedakan kasus ini dari daemon Docker
yang tidak tersedia. Kesiapan eksternal tetap **tidak diketahui** sampai keterjangkauan endpoint,
kredensial, dan skema diverifikasi oleh pemeriksaan yang sesuai; melewatkan penyediaan
bukanlah bukti bahwa basis data siap.

Penyegaran kepemilikan dapat melepaskan monitor dalam proses yang usang ketika sebuah stack menjadi
non-pemilik. Hal ini tidak menghentikan atau menghapus kontainer, mengubah volume, atau menjalankan migrasi.
Alokasi lama dengan `managedOrigin` tetapi tanpa mode kepemilikan eksplisit gagal
secara tertutup hingga dimigrasikan. Konfigurasi hasil pembuatan yang lebih lama dan tidak terikat tidak dapat diidentifikasi
dari namanya; ia memerlukan binding sumber yang diaudit dan runtime yang kompatibel. Generator baru
tidak memperbaiki node yang sedang berjalan secara retroaktif.

Penghentian pemeliharaan dengan `--keep-infrastructure` juga mempertahankan kebijakan
pelestarian yang tahan lama. Mulai pelestarian yang ditinjau memeriksa ulang sumber daya asli
yang ada tanpa menyediakan atau menjalankan ulang penyiapan dan migrasi. Mulai biasa
dan autostart tidak dapat melewati kebijakan tersebut. Ikuti [tinjauan mulai pelestarian](./cli.md#restart-with-preserved-infrastructure)
saat melanjutkan rilis yang dipertahankan; pilih rekonsiliasi yang ditinjau secara terpisah
hanya jika perubahan tersebut memang dimaksudkan.

## Kesiapan mencakup penyiapan layanan yang diperlukan {#readiness-includes-required-service-setup}

Kontainer yang berjalan, probe kesehatan asli yang berhasil, dan penyiapan layanan yang selesai
adalah fakta yang terpisah. Omnitron menyimpan ketiganya. Preset dengan `postProvision` harus
selesai dengan sukses sebelum infrastruktur menjadi siap. Pembuatan basis data PostgreSQL
dan ekstensi yang diperlukan, serta pembuatan bucket MinIO dengan akses anonim
dinonaktifkan, merupakan penyiapan yang wajib. Keberhasilan parsial tidak mengizinkan stack melaporkan
siap; diagnostik mengidentifikasi deklarasi yang gagal.

Gunakan `omnitron infra status --stack <project>/<stack>` atau `omnitron stack status
<project> <stack>` untuk melihat status penyiapan dan alasannya. Console menampilkan bukti yang sama
di Containers dan infrastruktur stack. Kolom kesehatan Docker tetap berupa hasil
probe asli; ia dapat bertuliskan `healthy` di samping penyiapan yang gagal. `pending` berarti penyiapan
belum selesai, `ready` mengonfirmasi penyelesaian untuk generasi kontainer yang diamati,
dan `failed` menyertakan alasannya. Pengamatan penyiapan yang tidak ada berstatus **tidak terverifikasi**;
daemon yang lebih lama atau daftar khusus asli tidak dapat membuktikan penyiapan berhasil. Ketika
daemon lokal tidak tersedia, `infra status` tanpa cakupan melabeli data khusus asli.

Tanpa `--stack`, inventaris mencakup mesin ini. Dengan `--stack example/dev`,
controller me-resolve proyek dan stack publik, lalu memilih kontainer lokal
berdasarkan label kepemilikan terdaftar mereka. Untuk stack remote atau cluster, jawabannya
berasal dari node-nodenya. Node yang melaporkan nol layanan diidentifikasi secara terpisah
dari node yang tidak melaporkan inventarisnya. Cakupan per node yang tidak lengkap mengembalikan
kode keluar bukan nol dan mempertahankan baris dari node yang merespons. Jika controller
tidak dapat me-resolve stack yang diminta, perintah melaporkan kegagalan.

Penyiapan yang gagal dicoba ulang dengan backoff terbatas selama kesehatan asli mengizinkannya. Hal ini
tidak memulai ulang kontainer yang sehat. Identitas kontainer baru, waktu mulai
ulang, atau deklarasi penyiapan yang berubah membatalkan konfirmasi sebelumnya. Serah terima
backend mempertahankan pengamatan; polling asli tidak dapat menghapus penyiapan yang gagal. Backend
yang lebih lama tidak memberlakukan diagnostik penyiapan baru ini setelah rollback.

Hook preset kustom harus idempoten dan melempar error pada setiap kegagalan langkah yang wajib.
Ekstensi PostgreSQL harus ada di image yang dipilih. Percobaan ulang penyiapan MinIO memulihkan
`anonymous=none` bahkan untuk bucket yang dibuat oleh konfigurasi yang lebih lama. Error penyiapan
menggunakan diagnostik Titan dan menyunting kredensial layanan yang diketahui sebelum membatasi teks.
Hasil kesiapan infrastruktur tidak membuktikan migrasi skema aplikasi,
layanan eksternal, atau kesehatan aplikasi ujung ke ujung; hal-hal tersebut memiliki pemeriksaan terpisah.

Pemeriksaan regresi asli `node test/runtime/preset-readiness.mjs dist` (dari
`apps/omnitron` setelah membangun) memerlukan image preset PostgreSQL dan MinIO yang di-cache.
Pemeriksaan ini hanya membuat kontainer privat tanpa jaringan atau port yang dipublikasikan, dengan
CPU/memori terbatas dan data berbasis memori, serta menghapus kontainer persis tersebut setelahnya.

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

- **Preset singkat** — `{ preset: 'postgres', config?: {...} }`. Registri
  preset memperluasnya menjadi `IServiceRequirement` lengkap.
- **Persyaratan lengkap** — objek `IServiceRequirement` langsung untuk
  layanan kustom.

### Preset bawaan {#built-in-presets}

| Preset | Tipe | Port default | Catatan |
| ------ | ---- | ------------ | ------- |
| `postgres` | database | `5432` | Ekstensi, basis data, versi yang dapat dikonfigurasi |
| `redis` | cache | `6379` | Kebijakan maxmemory yang dapat dikonfigurasi |
| `minio` | storage | `9000` (API), `9001` (console) | Bucket, kuota, publik/privat |
| `openresty` | gateway | `8080` | Memasang `configDir`, Lua yang dapat dimuat ulang panas |
| `tor` | daemon | dapat dikonfigurasi | Dukungan layanan tersembunyi |

Preset diberi versi: menaikkan versi omnitron dapat mengubah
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

Masih berfungsi untuk kompatibilitas ke belakang, tetapi peta
`services: { ... }` terpadu adalah bentuk kanonik ke depannya.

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
| `"database": { "dialect": "mysql" }` | Petunjuk dialek (arsitektur preset mendukung alternatif; hanya `postgres` yang tersedia sebagai bawaan saat ini) |
| `"redis": true` | Menetapkan indeks DB Redis secara otomatis di kontainer Redis bersama; menyuntikkan `REDIS_URL` |
| `"s3": true` | Bucket default di MinIO bersama (dibangun dari Dockerfile MinIO bawaan kecuali disematkan melalui `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket bernama dengan kuota |

`database.dedicated` dan `redis.dedicated` ada pada antarmuka TypeScript untuk kompatibilitas masa depan tetapi **tidak dibaca** oleh resolver — setiap aplikasi dalam satu stack berbagi satu kontainer PostgreSQL (basis data terpisah) dan satu kontainer Redis (indeks DB terpisah). Gunakan stack terpisah atau host `serviceOverrides.external` eksplisit ketika aplikasi memerlukan server yang terisolasi.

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
| `${host}` | Nama host / IP yang di-resolve oleh penyedia |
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

**Gerbang infrastruktur** (`infrastructure-gate.ts`) memblokir awal
aplikasi hingga setiap layanan `critical: true` sehat. Layanan non-kritis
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

- `external: { host, ports }` — menonaktifkan penyediaan, mengarah ke
  server yang sudah ada.
- `docker: { ... }` — mengganti konfigurasi Docker.
- `bareMetal: { ... }` — mengganti konfigurasi bare-metal.
- `disabled: true` — melewati layanan ini sepenuhnya untuk stack ini.

Override juga dapat dicakup per aplikasi menggunakan kunci
`<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Penyedia Docker {#docker-provider}

Docker adalah default untuk stack `dev` / `test`. Penyedia ini:

1. Menarik image (jika tidak tersedia secara lokal).
2. Membuat jaringan kontainer jika belum ada.
3. Memulai kontainer dengan port / volume / env yang dideklarasikan.
4. Melakukan polling pada healthcheck Docker hingga sehat (atau `startupTimeout`).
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

Ukuran memori menggunakan unit biner Docker. Batas atau reservasi RAM positif
harus minimal 6 MiB; reservasi tidak boleh melebihi batas keras (hard limit) yang bukan nol.
Reservasi merupakan target lunak, bukan batas mutlak. Nilai memori atau CPU nol akan menghapus
batas tersebut; ini tidak mengonfigurasi swap. Nilai CPU harus berhingga, non-negatif, dan
dapat direpresentasikan secara tepat dalam nano CPU. Ukuran memori bersama nol memilih
default Docker. `docker.shmSize` tingkat atas, jika ada, menimpa
`docker.resources.shmSize`.

Validasi berjalan sebelum membuat jaringan, volume, atau kontainer. Setelah pembuatan,
Omnitron memeriksa `HostConfig` Docker aktual, termasuk penimpaan kuota CPU;
label spesifikasi yang diinginkan saja bukanlah bukti bahwa batas tersebut ditegakkan. Pengamatan
yang sama berpartisipasi dalam rekonsiliasi infrastruktur dan adopsi serah terima.

**Deployment yang sudah ada:** versi sebelumnya dapat menyimpan deklarasi sumber daya
tanpa meneruskannya ke Docker. Rekonsiliasi sekarang melaporkan kontainer tersebut sebagai
perlu dibuat ulang, termasuk layanan stateful. Periksa rencana, named
volume, pin image, dan batas aktual sebelum jendela pemeliharaan. Serah terima backend
harus menolak infrastruktur yang tidak cocok alih-alih menerimanya secara diam-diam;
ID kontainer pengganti diharapkan muncul saat pembuatan ulang diperlukan. Named volume
yang sudah ada digunakan kembali, tetapi penggantian kontainer mengganggu layanan.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Named volume dibuat sesuai permintaan dan bertahan melewati restart
kontainer. Bind mount membaca langsung dari path host apa adanya.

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

Untuk host eksternal yang tidak Anda kelola, sebaiknya gunakan `serviceOverride`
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

Tidak ada lapisan service-discovery di sini (tidak ada penyedia `consul` / `k8s`)
— konfigurasi bare-metal mendeskripsikan instalasi + tata letak pada disk.
Endpoint eksternal langsung dihubungkan melalui `serviceOverrides.external`.

### Melacak paket host {#tracking-host-packages}

Deklarasikan dependensi host di bawah varian bare-metal yang menggunakannya. Sebagai contoh, layanan yang menggunakan proxy Tor sistem dapat melacak rilis stabil untuk distribusi host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Repositori HTTPS opsional memilih saluran biner `<VERSION_CODENAME>/main`. Konfigurasikan di node dengan kunci `Signed-By` yang cakupannya dibatasi. Tanpa repositori, kebijakan APT host yang akan memilih kandidatnya. Dependensi systemd seperti `Requires=tor@default.service` mengatur urutan layanan dan tidak membawa batasan versi paket.

`omnitron infra inspect <project>/<stack>` membaca indeks lokal dan melaporkan versi terinstal serta kandidat, penahanan paket (package hold), dan ketidakcocokan sumber. Administrator dapat membaca bukti yang sama di **Stacks → Diagnose → Inspect hosts** pada Console. Provisi stack menyegarkan daftar paket dalam direktori status APT privat `0700` tanpa hak istimewa sebelum menyelesaikan versi. Pratinjau mencantumkan dependensi transitif baru apa pun. Provisi memeriksa kembali pilihan tersebut dan menolak penghapusan, penurunan versi (downgrade), perubahan pada paket terinstal lainnya, atau himpunan dependensi yang berubah. Skrip pengelola paket dapat memulai ulang layanan, jadi tinjau pemutakhiran langsung dalam jendela pemeliharaan. Pemeriksaan paket berjalan saat inspeksi dan provisi. Konfigurasikan pemeliharaan patch terjadwal pada host saat Anda memerlukan pembaruan di antara deployment.

Untuk layanan bare-metal yang dikirimkan sebagai arsip terverifikasi alih-alih paket distribusi, deklarasikan `binaryRelease` (`name`, `version`, `executables`, dan `archives[arch]` per arsitektur dengan `url`, `sha256`, serta `directory` opsional). Provisi memverifikasi digest arsip dan mengekstrak file eksekusi di bawah `/opt/omnitron/binaries/<name>/<version>` menggunakan pemverifikasi Python 3.9+ milik host.

Preset Docker `tor` memiliki siklus hidup paket yang terpisah. Entrypoint Alpine 3.24 miliknya menyelesaikan Tor dari cabang stabil saat startup, termasuk ketika kontainer sudah memiliki paket yang terinstal. Proses yang berjalan mempertahankan biner mereka saat ini hingga dimulai ulang. Periksa proxy sistem dan onion gateway secara terpisah.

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

Kesehatan (`health`) merupakan probe Docker saat ini hanya ketika kontainer berstatus `running`. Kontainer yang dihentikan,
dijeda, atau sedang restart melaporkan status siklus hidupnya dan `health: none`;
probe tersimpan milik Docker dari eksekusi sebelumnya tidak digunakan kembali sebagai penilaian saat ini.
`startedAt` dan `healthCheck` (`{ completedAt, exitCode }`) diisi pada
`IStackInfraStatus['services'][name]` hanya ketika kontainer berstatus `running`,
`exitCode` merupakan bilangan bulat aman (safe integer), dan perbandingan presisi nanodetik mengonfirmasi
`completedAt >= startedAt` — probe dari inkarnasi kontainer sebelumnya
dibuang meskipun berada dalam milidetik yang sama. `healthCheck` adalah metadata diagnostik
untuk probe native terakhir yang selesai (berbeda dari `health` agregat, dan nilainya
dapat berulang di seluruh polling selama belum ada probe baru yang selesai).
Kegagalan keluar (exit failure), OOM kill, beserta alasannya tetap tersedia di `error`. Pembacaan yang sama
memasok data ke CLI, Console, dan topologi.

## Loop rekonsiliasi {#reconcile-loop}

Rekonsiler berkala berjalan di dalam daemon:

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

### Menerapkan deklarasi yang diubah {#applying-changed-declarations}

Setelah membaca ulang konfigurasi proyek, memulai stack yang dihentikan atau gagal
akan menyelesaikan kembali deklarasi infrastruktur saat ini. Manajer lokal dan
node penerima menerapkan rencana ini melalui jalur provisi yang sama. Observer yang ada
digunakan kembali; deklarasi pertamanya bukanlah cache permanen. Memulai
stack yang sudah berjalan tetap idempoten dan tidak men-deploy perubahan konfigurasi.

Perubahan image, environment, mount, perintah, atau pemeriksaan kesehatan native melewati
rekonsiliasi spesifikasi normal. Hanya kontainer yang terdampak yang dibuat ulang;
layanan yang tidak berubah mempertahankan identitas native mereka. Named volume tetap berada di tempatnya.
Mengubah penyiapan database atau bucket membatalkan hasil kesiapan sebelumnya meskipun
spesifikasi kontainer tidak berubah, dan penyiapan yang diperlukan harus berhasil kembali.
Penggantian kontainer dapat mengganggu layanan yang terdampak: rencanakan gangguan tersebut
dan verifikasi kompatibilitas data/skema sebelum menerapkan deklarasi yang diubah.

Kandidat lengkap diselesaikan sebelum menggantikan definisi sebelumnya.
Sapuan kesehatan sebelumnya, rekonsiliasi native, dan pembersihan endpoint diselesaikan (drain) terlebih dahulu.
Provisi, penghentian, penyegaran kepemilikan, atau serah terima backend yang berjalan bersamaan tidak dapat secara diam-diam
mengakui operasi yang bertentangan untuk stack yang sama. Percobaan ulang yang gagal mempertahankan
observer dan status yang diinginkan yang diterima untuk diagnosis dan percobaan ulang. Resolusi yang tidak valid
membiarkan definisi sebelumnya tetap utuh.

Menghapus deklarasi melepaskan observer-nya; ini **tidak** menghapus
kontainer tersebut atau datanya. Penghapusan eksplisit tetap memerlukan jalur penghentian yang ditinjau secara normal
untuk sumber daya yang dimiliki oleh stack. Penyegaran kepemilikan khusus pemantauan juga
tetap terpisah: ia tidak dapat mengubah spesifikasi kontainer yang dipertahankan.

Jalankan `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
dari `apps/omnitron` setelah build untuk menguji rekonfigurasi native, percobaan ulang
idempoten, dan penghentian/mulai yang ditinjau dengan sentinel volume yang dipertahankan. Fixture ini menggunakan
dua kontainer terisolasi dari cache `alpine:3.24`, tidak memublikasikan port apa pun, dan
hanya menghapus kontainer miliknya sendiri serta volume sementara setelah verifikasi.

### Kontainer yang Anda hentikan hidup kembali {#a-container-you-stopped-comes-back}

Ini adalah cabang perilaku yang pertama kali ditemui operator dan mudah disalahartikan sebagai
hal lain. **Layanan yang dideklarasikan tetapi tidak berjalan akan dimulai kembali
dalam satu tick** — hingga 30 detik setelah Anda menghentikannya, `docker stop`
tampak dibatalkan. Daemon mencatat log `Service not running — auto-restarting`.

Hal ini penting diketahui sebelum Anda mencoba mereproduksi gangguan terhadap
infrastruktur: `docker stop sample-dev-redis` hanya bertahan hingga tick
rekonsiliasi berikutnya, alih-alih menahan layanan tetap mati. `RestartCount` milik kontainer sendiri
tetap `0` — bukan Docker yang melakukannya — sementara `StartedAt` bergeser, yang menjadi cara Anda
membedakannya dari kebijakan restart Docker. Untuk menahan layanan tetap mati, hentikan
melalui `omnitron infra down` (yang merupakan maksud yang dideklarasikan, bukan penyimpangan yang
dikoreksi rekonsiler), atau jalankan kontainer sementara yang tidak dikelola oleh daemon.

### Kapan sistem berhenti mencoba {#when-it-stops-trying}

Restart yang gagal masuk ke backoff eksponensial: 30 detik, berlipat ganda hingga batas atas
15 menit. Pemulihan kontainer berjalan yang **unhealthy** menggunakan penundaan yang sama
dan menghitung setiap upaya pembuatan ulang, termasuk pembuatan yang berhasil tetapi
kontainer barunya belum menjadi sehat (`healthy`). Status `starting`, kesehatan yang tidak diketahui, dan panggilan create yang berhasil
tidak menetapkan pemulihan. Kontainer berjalan yang teramati sebagai `healthy`
(atau tidak mendeklarasikan probe native), tanpa penyiapan wajib yang gagal, menghapus penundaan tersebut.
Backoff tetap terlihat di log diagnostik daemon.

Pemulihan kondisi unhealthy memerlukan semua hal berikut:

- Probe Docker gagal yang selesai dan berbeda untuk ID kontainer lengkap serta
  `StartedAt` yang sama; membaca ulang satu hasil yang di-cache tidak dihitung sebagai kegagalan lain.
- Setidaknya 60 detik sejak pengamatan valid pertama dari inkarnasi unhealthy
  tersebut, dengan kegagalan baru pada atau setelah tenggat waktu.
- Probe terakhir tidak lebih lama dari 60 detik, tidak bertanggal di masa depan atau sebelum
  kontainer saat ini dimulai. Bukti native yang hilang atau tidak valid membiarkan
  kontainer tetap di tempatnya dan mencatat alasan pemulihan sedang menunggu.
- Penundaan percobaan ulang yang kedaluwarsa dan inspeksi native baru sesaat sebelum
  penghapusan. Kontainer yang pulih, dimulai ulang, atau diganti akan membatalkan keputusan tersebut.

Status `restarting` milik Docker sendiri diserahkan kepada kebijakan restart native-nya.
Pemulihan kesehatan otomatis dan provisi biasa menggunakan kunci mutasi per-kontainer
yang sama, dan keduanya selesai (drain) sebelum kepemilikan pemantauan diserahterimakan. Hanya
ID native persis dengan label alokasi Omnitron yang cocok yang dapat dihapus. Output perintah
probe dikecualikan dari `healthCheck`; metadata tersebut hanya berisi waktu selesai
dan exit code, sehingga output perintah tidak dapat bocor melalui field diagnostik ini.

Serah terima backend mempertahankan bukti kegagalan native dan penundaan percobaan ulang. Mengimpor
snapshot yang lebih lama memulai jendela konfirmasi baru: jumlah polling historis tidak dapat
membuktikan kegagalan yang terpisah. Rollback ke backend yang lebih lama memulihkan kebijakan
pemulihan versi tersebut; hal itu tidak mempertahankan jaminan keamanan yang lebih baru.

Untuk memverifikasi stempel waktu probe Docker yang sebenarnya dan masa tenggang yang berlalu, jalankan
`node test/runtime/native-health-recovery.mjs dist` dari `apps/omnitron` setelah
build. Pengujian ini menggunakan image `alpine:3.24` yang di-cache dalam satu kontainer sekali pakai dengan
0,25 CPU, memori 32 MiB, tanpa jaringan, port, atau volume. Pengujian ini mengamati kegagalan
dan pemulihan aktual selama minimal 60 detik, lalu hanya menghapus kontainernya sendiri.

## Pembersih endpoint phantom {#phantom-endpoint-janitor}

Aplikasi yang mengalami crash atau dihapus meninggalkan injeksi env
usang di state store. Pembersih phantom menyapu bersih entri tersebut:

- Endpoint yang hanya direferensikan oleh aplikasi yang sudah dihapus → ditandai sebagai phantom.
- Endpoint phantom yang lebih lama dari jendela retensi dihapus
  dari state store.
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
**pada waktu injeksi** — tidak pernah ditulis ke disk.

## Health check per layanan {#health-checks-per-service}

Health check adalah satu pasangan `{ type, target }` yang terdiskriminasi,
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
dan node RPC). Gerbang infrastruktur menggunakan tipe-tipe ini untuk menentukan
kapan gerbang start dibuka bagi aplikasi dependen.

### Probe JSON-RPC terbatas dan akun probe privat {#bounded-jsonrpc-probes}

Health check JSON-RPC mempertahankan perintah `CMD-SHELL` dan
`containerSpecHash` yang ada kecuali Anda memilih untuk mengaktifkan `boundedProbe: true` (`docker.healthCheck`
eksplisit selalu didahulukan). Mengaktifkan atau menonaktifkan `boundedProbe` mengubah
health check Docker yang bersifat imutabel dan memerlukan penggantian kontainer yang ditinjau
di kedua arah (`--infrastructure preserve` menolak ketidakcocokan spesifikasi):

- **Batas waktu teranggarkan & flag `curl` yang aman:** Memerlukan `timeout >= 2ms` Docker luar
  (default `'10s'`). Omnitron menganggarkan total waktu transfer sebesar 80% dari timeout
  Docker dan connect timeout sebesar setengahnya hingga `2s` (min `1ms`; misalnya, `10s`
  → `2s` connect, `8s` `--max-time`) dan menjalankan `curl -q -sf --globoff --noproxy '*'`
  (menonaktifkan `.curlrc`, proxy, dan URL globbing). Tanpa `requireResult`, perintah ini
  mengganti shell luar dengan `exec curl ... --output /dev/null`.
- **Validasi JSON-RPC 2.0 ketat (`requireResult: true`):** Memerlukan
  `boundedProbe: true`, `curl` 8.4+, dan `jq` di dalam kontainer. Membatasi ukuran
  respons pada `--max-filesize 65536` (64 KiB) serta memverifikasi kode keluar curl `0`, HTTP `200`,
  dan satu objek JSON-RPC 2.0 tunggal (`jsonrpc == "2.0"`, `id == "health"`, tidak ada
  field `error`, `has("result")`, `.result != null` — `false` dan `0` valid —
  serta angka berhingga). Ketiadaan `jq` membuat probe gagal; body dan error parsing
  dibuang agar output probe tidak dapat bocor.
- **Kredensial probe yang diprovisikan oleh vault (`probeNetrcFile` / `probeNetrcAuth`):**
  Provisikan atau rotasikan kredensial dengan
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  yang menulis `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` di dalam
  direktori `0700`). Mount **direktori induk** secara read-only (`readonly: true`,
  jangan pernah melakukan bind file langsung, karena hal itu mengunci inode lama selama rotasi atomik) di
  `docker.volumes`, lalu atur `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`, dan hilangkan `auth`
  inline. Daemon dengan autentikasi cookie memerlukan `command` kustom atau `docker.healthCheck`.

## Integrasi API gateway {#api-gateway-integration}

Saat `gateway` dikonfigurasi (preset atau kustom), Omnitron
mematerialisasi konfigurasi OpenResty dari `configDir` Anda ditambah
peta upstream yang dibuat secara otomatis. Hal ini dilakukan oleh `gateway-generator.ts`.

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
ditulis operator tidak berubah — peta upstream yang dihasilkan
selalu mengarah ke lokasi saat ini. Atur `GATEWAY_UPSTREAM_TRANSPORT=unix`
saat melakukan routing ke Unix domain socket lokal; Omnitron hanya membuka aturan
firewall TCP host bersyarat jika upstream TCP memerlukannya.

## Ingress publik milik host {#host-owned-public-ingress}

Untuk host Linux produksi multi-tenant, `OmnitronInfra` memiliki satu kontainer
OpenResty publik secara independen dari stack aplikasi dan restart daemon.
Kontainer ini membawa label khusus `omnitron.host-ingress.*` dan sengaja tidak menyertakan
label `omnitron.managed`, project, dan stack agar pembongkaran stack dan
`infra down` biasa tidak pernah memilihnya. State dan snapshot sertifikat privat yang imutabel
disimpan di `~/.omnitron/host-ingress` (cadangkan dengan izin akses yang ketat);
publikasi menggunakan `--pull never` terhadap image yang di-pin oleh digest `@sha256:...`,
kunci `flock` Linux, dan batas kontainer yang terikat (`1` worker, `1` CPU,
`256 MiB` RAM, `64` PID, `64 MiB` tmpfs).

Konfigurasikan host sekali (pengaturan bersifat imutabel setelah konfigurasi; listener
kontrol hanya melakukan bind ke `127.0.0.1`):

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
publikasi pertama; upstream dibatasi hanya pada literal `127.0.0.1` atau
`::1`; `maxBodyBytes` default ke `16 MiB` dengan batas `1–128 MiB`):

| Perintah | Efek |
| ------- | ------ |
| `omnitron --json infra ingress status` | Status baca-saja: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Pemeriksaan admisi baca-saja (kepemilikan, port tercadang, skema, kecocokan SAN/kunci sertifikat; melaporkan `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging imutabel + `nginx -t` nyata tanpa mengubah `current` (`nativeConfigValidated: true`, mengembalikan `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Publikasi symlink atomik + konfirmasi generasi loopback (mendukung `preparedOwnerRevision` dan `takeover` legacy awal) |
| `omnitron --json infra ingress remove <manifest>` | Menghapus satu pemilik `(project, stack, app)` sambil menjaga tenant lain tetap utuh |
| `omnitron --json infra ingress restore <manifest>` | Mengembalikan satu pemilik ke `fromGeneration` yang dijaga oleh `expectedGeneration` + `expectedOwnerRevision` tanpa memengaruhi tenant lain |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Mengembalikan handoff origin legacy urutan-1 awal sebelum tenant kedua bergabung |
| `omnitron --json infra ingress recover` | Menyelesaikan atau mengembalikan publikasi yang terinterupsi atau jurnal takeover setelah crash |

Untuk menempatkan satu tenant ke mode pemeliharaan selama deployment tanpa mengganggu
tenant lain, pertahankan domain, TLS, dan `reservedPorts`-nya serta ganti
lokasinya dengan `[{ "path": "/", "deny": 503 }]` (menyajikan `503`, `Retry-After: 60`,
`Cache-Control: no-store`). Untuk migrasi awal dari origin host-network milik aplikasi,
berikan deskriptor `takeover` (`containerId`, `containerName`,
`expectedLabels`, dan probe `certificateSha256` DER leaf yang di-pin) pada `validate`/`apply`
pertama; `stack start --infrastructure preserve --dry-run` melacak
pendahulu yang terverifikasi di bawah `retainedIngress`. Lihat
[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-INGRESS.md).

## Binding infrastruktur yang dipertahankan {#retained-infrastructure-bindings}

Saat memigrasikan stack keluar dari infrastruktur legacy milik host (`postgres`,
`minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`)
berjalan melalui Unix socket lokal sebagai protokol kustodian eksplisit menggunakan
penyegelan bilateral Ed25519 + X25519 ECDH-ES/A256GCM:

| Perintah | Efek |
| ------- | ------ |
| `omnitron retained-bindings identity` | Mencetak identitas kunci publik kustodian untuk penyegelan bilateral |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Menyetujui tiket binding legacy yang telah ditinjau terhadap digest deklarasinya yang persis |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Menyegel atau menerapkan kapsul binding yang disetujui ke file output baru |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Mencabut tiket binding yang sebelumnya telah disetujui |

## Antarmuka CLI {#cli-surface}

| Perintah | Efek |
| ------- | ------ |
| `omnitron infra up` | Memprovisikan semua infrastruktur |
| `omnitron infra down` | Menghentikan dan menghapus kontainer standalone yang dimiliki berdasarkan ID Docker yang teramati. Volume-nya tetap dipertahankan. Flag legacy `--volumes` mengembalikan error. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventaris host lokal atau kontainer yang teramati dan penyiapan dari stack yang dipilih |
| `omnitron infra logs [service] [-f] [-n N]` | Mengikuti log kontainer |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Membuka shell PostgreSQL stack lokal atau menjalankan SQL sekali. Perintah ini mengembalikan status keluar klien. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Membuka shell Redis stack lokal atau mengeksekusi perintah Redis di database yang dipilih. |
| `omnitron infra migrate [app] [--dry-run]` | Me-resolve dan menjalankan skrip migrasi paket workspace sesuai urutan dependensi. Gunakan `--dry-run` untuk memeriksa paket-paket tersebut. |
| `omnitron infra reset --yes` | Membuat ulang kontainer standalone yang dimiliki dan menggunakan kembali volume yang sudah ada. |

Saat beberapa stack memiliki layanan yang sama pada satu host, pilih stack pemiliknya secara eksplisit. CLI mencocokkan label project dan stack serta membuka kontainer yang diperiksa berdasarkan ID. Database aplikasi terlingkup yang tidak ditemukan akan mengakhiri perintah dengan error. Untuk stack jarak jauh, buka terminal pada node-nya dan jalankan perintah di sana.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Referensi lengkap: [CLI / Infrastruktur](./cli.md#infrastructure).

## Mode kegagalan {#failure-modes}

| Gejala | Penyebab | Perbaikan |
| ------- | ----- | --- |
| Aplikasi macet pada status "waiting for infrastructure" | Layanan kritis tidak sehat atau melewati batas waktu | `omnitron infra status` untuk memeriksa; naikkan `startupTimeout` |
| `omnitron infra up` melaporkan bentrok port | Dua stack memperebutkan port yang sama | Gunakan `portOffsets` di pengaturan stack |
| Reconciler terus membuat ulang kontainer | Image berubah tetapi cache usang | `docker pull` atau `omnitron infra reset` |
| Variabel env phantom di aplikasi | Deklarasi layanan lama belum dibersihkan | Pembersih phantom menangani secara otomatis; jalankan ulang setelah jendela retensi |
| Health check lolos tetapi aplikasi tidak dapat terhubung | Firewall jaringan / ketidakcocokan jaringan Docker | Pastikan kontainer berada di jaringan yang tepat; periksa `omnitron infra logs <service>` |

## Anti-pola {#anti-patterns}

- **Melakukan hardcode `DATABASE_URL` di kode aplikasi.** Tujuan utama
  subsistem ini adalah untuk menginjeksikannya. Baca `process.env.DATABASE_URL`.
- **Melewatkan `critical: true` pada layanan esensial.** Tanpanya,
  aplikasi mulai berjalan sebelum database siap dan langsung mengalami
  crash keras. Default-nya adalah `true`; biarkan saja.
- **Berbagi satu instance `redis` antara dev dan staging tanpa offset
  DB.** Keyspace akan bertabrakan. Gunakan `portOffsets` dan
  `redisDbOffset`.
- **Menggunakan reset kontainer untuk mengosongkan database.** Reset tetap mempertahankan volume bernama. Gunakan prosedur pemeliharaan milik database itu sendiri yang telah ditinjau untuk mengubah isinya.
- **Menyematkan secret di template env sebagai literal.** Gunakan template
  `${secret:X}`; daemon mendekripsinya pada waktu injeksi.
- **Melewati resolver untuk menulis Docker compose secara manual.**
  Penyimpangan dari `omnitron.config.ts` menyebabkan reconciler bekerja berulang-ulang tanpa henti (thrashing).

## Kesiapan sebelum provisi {#readiness-before-provisioning}

Gunakan `omnitron stack diagnose <project> <stack>` atau **Stacks → Diagnose** sebelum
menjalankan suatu lingkungan. Ini adalah sebuah observasi, bukan eksekusi dry-run dari
hook aplikasi. Perintah ini meresolusi rencana infrastruktur lokal menggunakan
resolver yang sama seperti saat provisi, tanpa mereservasi port atau mendaftarkan pemilik baru.

Kebutuhan database dan bucket yang disimpulkan secara otomatis tetap dipertahankan
meskipun ada override port atau kredensial secara eksplisit. Deklarasi yang bertentangan
untuk kontainer yang sama akan menolak rencana tersebut alih-alih memilih spesifikasi
aplikasi pertama secara diam-diam. Preset layanan yang tidak valid akan menggagalkan
resolusi alih-alih melakukan fallback ke rencana legacy yang berbeda. Lihat
[laporan kesiapan Console](./console.md#stacks) untuk cakupannya dan
[kode keluar CLI](./cli.md#stack-management) untuk otomatisasi.

## Lihat juga {#see-also}

- [Konfigurasi](./configuration.md) — tempat `infrastructure: { ... }` berada
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Referensi layanan](./services-reference.md) — metode `OmnitronInfra`
- [Arsitektur](./architecture.md#infrastructure-subsystem) — bagaimana bagian ini terintegrasi
