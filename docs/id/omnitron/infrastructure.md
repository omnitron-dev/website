---
sidebar_position: 8
id: "id/omnitron/infrastructure"
slug: "/id/docs/omnitron/infrastructure"
title: "Infrastruktur"
description: "Provisi deklaratif untuk Postgres / Redis / S3 / kontainer kustom."
locale: "id"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "fec84a35bf44ed9e"
---

# Infrastruktur {#infrastructure}

Omnitron memperlakukan infrastruktur sebagai **dependensi deklaratif bagi aplikasi Anda**. Sebuah aplikasi mendeklarasikan apa yang dibutuhkannya (basis data Postgres, instans Redis, daemon blockchain kustom, apa saja). Stack pemilik melakukan provisi layanan yang belum tersedia, menyelesaikan parameter koneksi, dan menyuntikkannya saat aplikasi dimulai. Alokasi node atau stack yang dikelola secara eksternal menggunakan pengaturan koneksi eksplisit tanpa melakukan provisi salinan lain dari layanan tersebut.

Gunakan [ruang kerja topologi](./topology.md) untuk memeriksa penempatan dan pengikatan (*binding*). Perbaikan lintas-node, penempatan yang sadar sumber daya, dan pemulihan data mengikuti [desain control-plane](./resilient-control-plane.md); melakukan provisi kontainer saja tidak mengimplementasikan jaminan tersebut.

Diverifikasi terhadap `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — layanan orkestrator
- `service-resolver.ts` — memilih penyedia yang tepat per stack
- `container-runtime.ts` — penyedia Docker
- `stack-infra-manager.ts` — siklus hidup per stack
- `server-registry.ts` — registri koneksi bare-metal
- `config-normalizer.ts` — validasi skema
- `host-ingress.service.ts` — Siklus hidup host ingress bersama
- `host-ingress-config.ts` — Konfigurasi host gateway
- `infrastructure-gate.ts` — pembatas kesiapan (memblokir startup aplikasi hingga dependensi sehat)
- `phantom-endpoint-janitor.ts` — Membersihkan resolusi yang mati
- `presets/` — preset bawaan (postgres, redis, minio, openresty, tor)
- `runtime/` — Kontrak runtime penyedia
- `types.ts` — tipe publik
:::

## Dua lapisan deklarasi {#two-layers-of-declaration}

| Lapisan | Apa yang Anda deklarasikan | Di mana |
| ------- | -------------------------- | ------- |
| **Ekosistem** | Layanan apa yang tersedia untuk seluruh proyek | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplikasi** | Apa yang dibutuhkan oleh aplikasi spesifik ini | `config/default.json` → `omnitron: { ... }` |

Lapisan ekosistem menyatakan "kami menjalankan Postgres pada port 5432 dengan basis data berikut"; lapisan aplikasi menyatakan "saya membutuhkan akses ke basis data `main` dengan variabel lingkungan berikut". Resolver menghubungkan keduanya bersama-sama.

## Kepemilikan infrastruktur {#infrastructure-ownership}

Penemuan dependensi menjawab apa yang dibutuhkan oleh sebuah aplikasi. Hal tersebut tidak memberikan izin kepada setiap node untuk melakukan provisi dependensi tersebut atau menjalankan migrasinya. `infrastructureOwnership` milik sebuah stack mendeklarasikan tanggung jawab tersebut:

| Mode | Tanggung jawab |
| --- | --- |
| `stack` (bawaan) | Stack menggabungkan kebutuhan yang ditemukan dengan deklarasi infrastruktur, melakukan provisi layanan, dan memiliki migrasinya |
| `controller` | Alokasi node lokal yang dihasilkan menjalankan aplikasi menggunakan pengaturan koneksi yang disediakan oleh controller; `managedOrigin`-nya mengidentifikasi proyek/stack sumber |
| `external` | Stack menjalankan aplikasi terhadap layanan yang sudah ada dan dikonfigurasi secara eksplisit; operator eksternal memiliki provisi dan migrasi |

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

Controller tetap bertanggung jawab atas infrastruktur stack sumber. Memulai ulang alokasi node-nya tidak boleh menafsirkan ulang kebutuhan aplikasi sebagai kontainer `sample/deployed` baru, mengganti endpoint basis data/Redis bawaan, atau menjalankan ulang migrasi. Alokasi yang dihasilkan mempertahankan konfigurasi aplikasi yang telah diselesaikan beserta pengikatan sumber eksplisitnya. Hal ini mengatur tahap provisi dan migrasi Omnitron; *startup hook* milik aplikasi tetap mengikuti konfigurasi aplikasi itu sendiri dan harus mematuhi kebijakan kepemilikan yang sama.

Mode non-pemilik hanya berlaku untuk alokasi aplikasi lokal, bukan stack jarak jauh/klaster milik controller. Mode ini menolak deklarasi infrastruktur tingkat stack dan `serviceOverrides`, serta mengabaikan nilai bawaan ekosistem milik stack lain; sediakan koneksi aplikasi secara eksplisit. Stack pemilik tetap dapat menggunakan *override* eksternal per layanan ketika hanya sebagian dependensi yang bersifat eksternal. Diagnostik kepemilikan membedakan kasus-kasus ini dari daemon Docker yang tidak tersedia. Kesiapan eksternal tetap **tidak diketahui** (*unknown*) hingga keterjangkauan endpoint, kredensial, dan skema diverifikasi oleh pemeriksaan yang sesuai; melewati provisi bukanlah bukti bahwa sebuah basis data sudah siap.

Pembaruan kepemilikan dapat melepaskan monitor *in-process* yang sudah usang ketika sebuah stack menjadi non-pemilik. Hal ini tidak menghentikan atau menghapus kontainer, mengubah volume, maupun menjalankan migrasi. Alokasi lawas yang memiliki `managedOrigin` tetapi tidak memiliki mode kepemilikan eksplisit akan gagal secara tertutup (*fail closed*) hingga dimigrasikan. Konfigurasi hasil generasi lama yang tidak terikat tidak dapat diidentifikasi dari namanya; konfigurasi tersebut memerlukan pengikatan sumber yang diaudit dan runtime yang kompatibel. Generator baru tidak memperbaiki node yang sedang berjalan secara retroaktif.

Penghentian pemeliharaan dengan `--keep-infrastructure` juga mempertahankan kebijakan preservasi yang tahan lama. Mulai ulang preservasi yang ditinjau memeriksa kembali sumber daya asli (*native*) yang ada tanpa melakukan provisi atau menjalankan ulang penyiapan dan migrasi. Mulai ulang biasa dan *autostart* tidak dapat melewati kebijakan tersebut. Ikuti [tinjauan mulai ulang preservasi](./cli.md#restart-with-preserved-infrastructure) saat melanjutkan rilis yang dipertahankan; pilih rekonsiliasi yang ditinjau secara terpisah hanya jika perubahan tersebut memang dimaksudkan.

## Kesiapan mencakup penyiapan layanan yang diwajibkan {#readiness-includes-required-service-setup}

Kontainer yang berjalan, pemeriksaan kesehatan asli (*native health probe*) yang berhasil, dan penyiapan layanan yang selesai adalah tiga fakta terpisah. Omnitron menyimpan ketiganya. Preset dengan `postProvision` harus selesai dengan sukses sebelum infrastruktur menjadi siap. Pembuatan basis data PostgreSQL dan ekstensi yang diwajibkan, serta pembuatan bucket MinIO dengan akses anonim dinonaktifkan, merupakan penyiapan yang diwajibkan. Keberhasilan parsial tidak mengizinkan stack melaporkan status siap; diagnostik mengidentifikasi deklarasi yang gagal.

Gunakan `omnitron infra status --stack <project>/<stack>` atau `omnitron stack status <project> <stack>` untuk melihat status penyiapan beserta alasannya. Console menampilkan bukti yang sama di bagian Containers dan infrastruktur stack. Kolom kesehatan Docker tetap menampilkan hasil pemeriksaan asli; kolom tersebut dapat menunjukkan `healthy` di samping penyiapan yang gagal. `pending` berarti penyiapan belum selesai, `ready` mengonfirmasi penyelesaian untuk generasi kontainer yang diamati, dan `failed` menyertakan alasannya. Pengamatan penyiapan yang tidak ada berstatus **belum terverifikasi**; daemon yang lebih lama atau daftar yang hanya menampilkan status asli tidak dapat membuktikan penyiapan berhasil. Ketika daemon lokal tidak tersedia, `infra status` tanpa cakupan menandai data yang hanya berasal dari status asli.

Tanpa `--stack`, inventaris mencakup mesin ini. Dengan `--stack example/dev`, controller menyelesaikan proyek dan stack publik, lalu memilih kontainer lokal berdasarkan label kepemilikan yang terdaftar. Untuk stack jarak jauh atau klaster, jawabannya berasal dari node-nodenya. Node yang melaporkan nol layanan diidentifikasi secara terpisah dari node yang tidak melaporkan inventarisnya. Cakupan per-node yang tidak lengkap mengembalikan kode keluar bukan nol (*nonzero exit code*) dan mempertahankan baris dari node yang merespons. Jika controller tidak dapat menyelesaikan stack yang diminta, perintah tersebut melaporkan kegagalan.

Penyiapan yang gagal dicoba ulang dengan *backoff* terbatas selama kesehatan asli mengizinkannya. Hal ini tidak memulai ulang kontainer yang sehat. Identitas kontainer baru, waktu mulai ulang, atau deklarasi penyiapan yang berubah akan membatalkan konfirmasi sebelumnya. Serah terima backend mempertahankan hasil pengamatan; *polling* asli tidak dapat menghapus penyiapan yang gagal. Backend yang lebih lama tidak menegakkan diagnostik penyiapan baru ini setelah *rollback*.

*Hook* preset kustom harus idempoten dan melempar kesalahan (*throw*) pada setiap kegagalan langkah yang diwajibkan. Ekstensi PostgreSQL harus tersedia di image yang dipilih. Percobaan ulang penyiapan MinIO memulihkan `anonymous=none` bahkan untuk bucket yang dibuat oleh konfigurasi yang lebih lama. Kesalahan penyiapan menggunakan diagnostik Titan dan menyensor kredensial layanan yang dikenal sebelum membatasi panjang teks. Hasil kesiapan infrastruktur tidak membuktikan migrasi skema aplikasi, layanan eksternal, atau kesehatan aplikasi ujung-ke-ujung; hal-hal tersebut memiliki pemeriksaan terpisah.

Pemeriksaan regresi asli `node test/runtime/preset-readiness.mjs dist` (dari `apps/omnitron` setelah proses build) memerlukan image preset PostgreSQL dan MinIO yang sudah di-cache. Pemeriksaan ini hanya membuat kontainer privat tanpa jaringan atau port yang dipublikasikan, dengan CPU/memori terbatas serta data berbasis memori, dan menghapus kontainer-kontainer tersebut setelah selesai.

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

- **Singkatan preset** — `{ preset: 'postgres', config?: {...} }`. Registri preset mengekspansinya menjadi `IServiceRequirement` lengkap.
- **Kebutuhan lengkap** — objek `IServiceRequirement` langsung untuk layanan kustom.

### Preset bawaan {#built-in-presets}

| Preset | Tipe | Port bawaan | Catatan |
| ------ | ---- | ----------- | ------- |
| `postgres` | basis data | `5432` | Ekstensi, basis data, dan versi dapat dikonfigurasi |
| `redis` | cache | `6379` | Kebijakan maxmemory dapat dikonfigurasi |
| `minio` | penyimpanan | `9000` (API), `9001` (konsol) | Bucket, kuota, publik/privat |
| `openresty` | gateway | `8080` | Memasang `configDir`, Lua yang dapat dimuat ulang secara langsung (*hot-reloadable*) |
| `tor` | daemon | dapat dikonfigurasi | Dukungan layanan tersembunyi (*hidden service*) |

Preset diberi versi: menaikkan versi omnitron dapat mengubah nilai bawaan preset, tetapi setiap proyek menyematkan konfigurasi ekosistemnya sendiri.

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

Masih berfungsi untuk kompatibilitas mundur, tetapi peta `services: { ... }` yang terpadu merupakan bentuk kanonis ke depannya.

## Lapisan aplikasi — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

Di dalam `config/default.json` setiap aplikasi:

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

Resolver menggabungkan ini dengan deklarasi tingkat ekosistem dan menghasilkan injeksi variabel lingkungan per aplikasi.

### Boolean singkatan {#shorthand-booleans}

| Deklarasi | Efek |
| --------- | ---- |
| `"database": true` | Otomatis membuat satu basis data untuk aplikasi ini di Postgres bersama; menyuntikkan `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Petunjuk dialek (arsitektur preset mendukung alternatif; saat ini hanya `postgres` yang tersedia sebagai bawaan) |
| `"redis": true` | Otomatis menetapkan indeks DB Redis di kontainer Redis bersama; menyuntikkan `REDIS_URL` |
| `"s3": true` | Bucket bawaan pada MinIO bersama (dibangun dari Dockerfile MinIO bawaan kecuali disematkan melalui `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket bernama dengan kuota |

`database.dedicated` dan `redis.dedicated` ada pada antarmuka TypeScript untuk kompatibilitas masa depan tetapi **tidak dibaca** oleh resolver — setiap aplikasi dalam sebuah stack berbagi satu kontainer PostgreSQL (basis data terpisah) dan satu kontainer Redis (indeks DB terpisah). Gunakan stack terpisah atau host `serviceOverrides.external` eksplisit ketika sebuah aplikasi memerlukan server yang terisolasi.

### Infrastruktur kustom {#custom-infrastructure}

Untuk aplikasi yang membutuhkan infrastruktur di luar preset, deklarasikan `IServiceRequirement` lengkap di bawah `infrastructure: { <name>: {...} }`.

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

### Templat variabel lingkungan {#env-variable-templating}

Nilai `env` mendukung tiga placeholder templat:

| Templat | Diterjemahkan menjadi |
| ------- | --------------------- |
| `${host}` | Nama host / IP yang diselesaikan oleh provisioner |
| `${port:<name>}` | Port yang diselesaikan untuk port bernama tersebut |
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

Aplikasi menerima nilai literal `SEARCH_URL=http://localhost:9200` dan `SEARCH_API_KEY=<decrypted value>` saat startup.

### Mode jaringan {#network-modes}

`networkMode` memungkinkan satu deklarasi melakukan provisi secara berbeda per lingkungan:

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

Atur `networkMode` di tingkat stack atau melalui variabel lingkungan; resolver memilih varian yang cocok. Ketika sebuah *override* stack mengalihkan `networkMode` pada layanan yang sudah mendeklarasikan `networkMode` bawaan, varian yang dideklarasikan untuk provisioner aktif (`docker` atau `bareMetal`) diwajibkan, dan setiap bidang perintah atau templat yang ada pada blok dasar (`command`/`entrypoint` untuk Docker; `unitTemplate`/`configTemplate`/`installCommand` untuk bare-metal) harus disediakan secara eksplisit oleh varian atau *override* daripada mewarisi perintah jaringan asli secara diam-diam.

## Alur provisi {#provisioning-flow}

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

**Gerbang infrastruktur** (`infrastructure-gate.ts`) memblokir startup aplikasi hingga setiap layanan dengan `critical: true` dalam keadaan sehat. Layanan non-kritis bersifat *best-effort*.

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

Struktur `IServiceOverride`:

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — menonaktifkan provisi, mengarahkan ke
  server yang sudah ada.
- `docker: { ... }` — menimpa konfigurasi Docker.
- `bareMetal: { ... }` — menimpa konfigurasi bare-metal.
- `startupTimeout?: number` — menimpa batas waktu kesiapan startup (ms).
- `critical?: true` — mempromosikan layanan opsional menjadi wajib untuk stack ini; override bercakupan aplikasi (`app/service`) tidak dapat melonggarkan `critical: true` bersama.
- `internalProbeAuth?: 'basic' | 'digest'` — memaksa [probe kesehatan JSON-RPC terbatas](#bounded-jsonrpc-probes) dengan volume `probe-netrc` read-only khusus yang di-mount di `/run/probe/health.netrc` (`boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, tanpa `jsonrpc.auth` inline). Override bercakupan aplikasi tidak dapat mengubah `internalProbeAuth` bersama.
- `disabled: true` — melewati layanan ini sepenuhnya untuk stack ini.

Override juga dapat diberi cakupan aplikasi menggunakan kunci `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Provider Docker {#docker-provider}

Docker adalah default untuk stack `dev` / `test`. Provider ini:

1. Menarik image (jika belum tersedia secara lokal).
2. Membuat jaringan kontainer jika belum ada.
3. Memulai kontainer dengan port / volume / env yang dideklarasikan.
4. Melakukan polling healthcheck Docker hingga sehat (atau mencapai `startupTimeout`).
5. Melaporkan `ContainerState` ke resolver.

Siklus hidup kontainer direkonsiliasi — provider secara berkala
memverifikasi bahwa layanan yang dideklarasikan sesuai dengan kontainer yang berjalan. Kontainer
yang menyimpang akan dimulai ulang; kontainer yatim (*orphaned*) akan dihapus.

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

Perhatikan bahwa `volumes` adalah **map** (`name → path | spec`), bukan array,
dan env kontainer adalah `environment` (bukan `env`). Tidak ada
field `privileged` / `capabilities`.

#### Grup layanan internal terisolasi {#isolated-internal-service-groups}

Menetapkan `docker.network: { name: '<group>', internal: true }` memasukkan layanan
ke dalam bridge Docker terisolasi lokal-stack bernama
`omni-internal-<sha256([project, stack, group])>` dengan label kepemilikan
(`omnitron.network-group`, `omnitron.network-id`). Jaringan biasa dan
ID jaringan Docker yang disingkat ditolak untuk bergabung ke grup internal.
Layanan internal menerapkan *hardening* yang ketat:

- **Tanpa restart tanpa pengawasan atau eskalasi hak akses:** `restart` secara default bernilai dan
  mewajibkan `'no'` (serta restart tanpa pengawasan exit-255 yang dipertahankan dinonaktifkan),
  `critical` tidak boleh `false`, `extraHosts`, mount `docker.sock`, namespace
  host dan eskalasi hak akses dilarang, dan listener yang dipublikasikan
  hanya berupa loopback (`127.0.0.1`).
- **Publikasi port eksplisit (`publishPorts`):** membatasi listener loopback pada
  daftar port bernama yang berbeda dan tidak kosong. Template env aplikasi
  `${port:<name>}` hanya boleh merujuk pada port yang dipublikasikan, pemeriksaan kesehatan kontainer
  tetap menggunakan port internal kontainer, dan override bercakupan aplikasi tidak dapat menghapus
  atau memperluas daftar `publishPorts` bersama.
- **Penyematan volume privat rootless:** volume bernama baru hanya dialokasikan pada
  engine Docker rootless lokal (`name=rootless`) dari direktori `_data` yang kosong,
  mencatat `omnitron.volume-owner`, UUIDv4 baru `omnitron.volume-creation`, dan
  tanda terima SHA-256 `omnitron.internal-volumes` yang hanya diteruskan melalui
  pembuatan ulang pendahulu yang terverifikasi.
- **Observasi worker:** controller menyebarkan `managedServiceGroups` ke
  alokasi node, menyematkan identitas kontainer, proses, dan endpoint sebelum peluncuran,
  memaksa proses yang diawasi di aplikasi tersebut ke `critical: true`, dan mengekspos
  `RUNTIME_CONTEXT.observeInternalGroup(group)` (mengembalikan `workersReady: true`
  hanya ketika seluruh worker dan rilis peluncurannya dipastikan online). Lihat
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
harus minimal 6 MiB; reservasi tidak boleh melebihi batas keras (*hard limit*) yang bukan nol.
Reservasi adalah target lunak, bukan batas keras. Memori atau CPU bernilai nol akan menghapus
batas tersebut; hal itu tidak mengonfigurasi swap. Nilai CPU harus terbatas (*finite*), non-negatif, dan
dapat direpresentasikan secara tepat dalam nano CPU. Ukuran *shared-memory* nol memilih default
Docker. `docker.shmSize` tingkat atas, jika ada, menimpa
`docker.resources.shmSize`.

Validasi berjalan sebelum membuat jaringan, volume, atau kontainer. Setelah pembuatan,
Omnitron memeriksa `HostConfig` Docker yang sebenarnya, termasuk override kuota CPU;
label spesifikasi yang diinginkan saja bukan bukti bahwa batas telah diterapkan. Observasi
yang sama berpartisipasi dalam rekonsiliasi infrastruktur dan adopsi serah terima (*handoff*).

**Deployment yang sudah ada:** versi sebelumnya dapat menyimpan deklarasi sumber daya
tanpa meneruskannya ke Docker. Rekonsiliasi kini melaporkan kontainer tersebut sebagai
memerlukan pembuatan ulang, termasuk layanan stateful. Periksa rencana, volume
bernama, penyematan image, dan batas aktual sebelum jendela pemeliharaan. Serah terima backend
harus menolak infrastruktur yang tidak cocok alih-alih menerimanya secara diam-diam;
ID kontainer pengganti diharapkan muncul ketika pembuatan ulang diperlukan. Volume bernama
yang ada digunakan kembali, tetapi penggantian kontainer akan menghentikan layanan sementara.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Volume bernama dibuat sesuai permintaan dan bertahan melewati restart
kontainer. Bind mount membaca dari path host secara apa adanya.

## Provider bare-metal {#bare-metal-provider}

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

Untuk host eksternal yang tidak Anda kelola, pilihlah
`serviceOverride` stack dengan `external: { host, ports }` (lihat di bawah) —
hal itu menonaktifkan provisi dan hanya menghubungkan koneksinya.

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

Tidak ada lapisan service-discovery di sini (tidak ada provider `consul` / `k8s`)
— konfigurasi bare-metal mendeskripsikan instalasi + tata letak pada disk.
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

Repositori HTTPS opsional memilih saluran biner `<VERSION_CODENAME>/main`-nya. Konfigurasikan pada node dengan kunci `Signed-By` bercakupan khusus. Tanpa repositori, kebijakan APT host akan memilih kandidatnya. Dependensi systemd seperti `Requires=tor@default.service` mengurutkan layanan dan tidak membawa batasan versi paket.

`omnitron infra inspect <project>/<stack>` membaca indeks lokal dan melaporkan versi terinstal dan kandidat, penahanan paket (*package holds*), dan ketidakcocokan sumber. Administrator dapat membaca bukti yang sama di **Stacks → Diagnose → Inspect hosts** pada Console. Provisi stack menyegarkan daftar paket di direktori state APT `0700` privat tanpa hak istimewa sebelum menyelesaikan versi. Pratinjau mencantumkan setiap dependensi transitif baru. Provisi memeriksa kembali pilihan tersebut dan menolak penghapusan, penurunan versi (*downgrade*), perubahan pada paket terinstal lain, atau kumpulan dependensi yang berubah. Skrip pengelola paket dapat memulai ulang layanan, jadi tinjau peningkatan langsung di dalam jendela pemeliharaan. Pemeriksaan paket berjalan saat inspeksi dan provisi. Konfigurasikan pemeliharaan patch terjadwal pada host bila Anda memerlukan pembaruan di antara deployment.

Untuk layanan bare-metal yang dikirimkan sebagai arsip terverifikasi alih-alih paket distribusi, deklarasikan `binaryRelease` (`name`, `version`, `executables`, dan `archives[arch]` per arsitektur dengan `url`, `sha256`, serta `directory` opsional). Provisi memverifikasi digest arsip dan mengekstrak file eksekusi di bawah `/opt/omnitron/binaries/<name>/<version>` menggunakan pemverifikasi Python 3.9+ milik host.

Preset Docker `tor` memiliki siklus hidup paket yang terpisah. Entrypoint Alpine 3.24 miliknya menyelesaikan Tor dari cabang stabil saat startup, termasuk ketika kontainer sudah memiliki paket yang terinstal. Proses yang berjalan mempertahankan biner mereka saat ini hingga dimulai ulang. Periksa proxy sistem dan gateway onion secara independen.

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

Kesehatan merupakan probe Docker terkini hanya selama kontainer berstatus `running`. Kontainer yang berhenti,
dijeda, atau sedang restart melaporkan status siklus hidupnya dan `health: none`;
probe tersimpan Docker dari eksekusi sebelumnya tidak digunakan kembali sebagai keputusan saat ini.
`startedAt` dan `healthCheck` (`{ completedAt, exitCode }`) diisi pada
`IStackInfraStatus['services'][name]` hanya ketika kontainer berstatus `running`,
`exitCode` adalah bilangan bulat yang aman, dan perbandingan presisi nanodetik memastikan
`completedAt >= startedAt` — probe dari inkarnasi kontainer sebelumnya akan
dibuang meskipun berada dalam milidetik yang sama. `healthCheck` adalah metadata diagnostik
untuk probe native terakhir yang selesai (berbeda dari agregat `health`, dan nilainya
dapat berulang di berbagai polling selama belum ada probe baru yang selesai). Admisi preservasi
dan `doctor` (`infra.health-probe`) mewajibkan probe native yang segar:
string agregat `healthy` dari Docker tidak lagi mencukupi jika probe selesai terbaru
untuk `(containerId, startedAt)` saat ini tidak ada, basi (lebih lama dari
60 detik secara default atau `interval + timeout`), atau gagal (`exitCode !== 0` atau
`failingStreak > 0`); preflight preservasi melaporkan `probe-pending` ketika probe yang basi
atau gagal berada pada generasi kontainer yang tidak berubah dan sehat secara keseluruhan
(memungkinkan penerimaan pasca-mulai untuk menunggu dalam batas waktu observasinya) serta
memblokir dengan `probe-unverified` ketika bukti probe tidak dapat dipastikan.
Kegagalan keluar (*exit failures*), pembunuhan OOM (*OOM kills*), dan alasannya tetap tersedia di `error`. Pembacaan yang sama
memasok data ke CLI, Console (**Not ready**), dan topologi.

Setelah restart daemon Docker lokal, kontainer `always`/`unless-stopped` yang dipertahankan
dan keluar dengan kode `255` akan dipulihkan secara otomatis ketika *sibling*-nya dimulai ulang
dalam dua menit, dan gateway checkout yang dimuat ulang memverifikasi tree yang di-mount
serta byte Lua-nya terhadap worker pengganti (gunakan `omnitron stack revalidate --checkout-restart`
atau `xec update revalidate` untuk menjembatani backend yang lebih lama).

## Loop rekonsiliasi {#reconcile-loop}

Sebuah reconciler berkala berjalan di dalam daemon:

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

Reconciler berjalan setiap 30 detik, serta sesuai permintaan (`omnitron infra up` /
`infra down`).

### Menerapkan deklarasi yang diubah {#applying-changed-declarations}

Setelah membaca ulang konfigurasi proyek, memulai stack yang berhenti atau gagal
akan me-resolve ulang deklarasi infrastruktur saat ini. Manajer lokal dan node
penerima menerapkan rencana ini melalui jalur provisi yang sama. Observer yang
sudah ada digunakan kembali; deklarasi pertamanya bukanlah cache permanen. Memulai
stack yang sudah berjalan tetap bersifat idempoten dan tidak menerapkan perubahan
konfigurasi.

Perubahan pada image, environment, mount, command, atau pemeriksaan kesehatan
native melewati rekonsiliasi spesifikasi normal. Hanya container yang terdampak
yang dibuat ulang; layanan yang tidak berubah tetap mempertahankan identitas
native mereka. Volume bernama tetap berada di tempatnya. Mengubah penyiapan
database atau bucket membatalkan validitas hasil kesiapan sebelumnya meskipun
spesifikasi container tidak berubah, dan penyiapan yang diwajibkan harus berhasil
kembali. Penggantian container dapat mengganggu layanan yang terdampak: rencanakan
gangguan tersebut dan verifikasi kompatibilitas data/skema sebelum menerapkan
deklarasi yang diubah.

Kandidat lengkap di-resolve sebelum menggantikan definisi sebelumnya. Penyapuan
kesehatan, rekonsiliasi native, dan pembersihan endpoint yang lebih awal
diselesaikan terlebih dahulu. Provisi bersamaan, penghentian, penyegaran
kepemilikan, atau serah terima backend tidak dapat secara diam-diam mengakui
operasi yang saling bertentangan untuk stack yang sama. Percobaan ulang yang
gagal tetap mempertahankan observer dan state yang diinginkan yang telah diterima
untuk keperluan diagnosis dan percobaan ulang. Resolusi yang tidak valid
membiarkan definisi sebelumnya tetap utuh.

Menghapus deklarasi akan melepaskan observer-nya; hal ini **tidak** menghapus
container tersebut atau datanya. Penghapusan eksplisit tetap memerlukan jalur
penghentian yang ditinjau secara normal untuk sumber daya yang dimiliki oleh
stack. Penyegaran kepemilikan khusus pemantauan juga tetap terpisah: hal ini
tidak dapat mengubah spesifikasi container yang dipertahankan.

Jalankan `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
dari `apps/omnitron` setelah melakukan build untuk menguji rekonfigurasi native,
percobaan ulang yang idempoten, serta penghentian/mulai yang ditinjau dengan
sentinel volume yang dipertahankan. Fixture ini menggunakan dua container
terisolasi dari `alpine:3.24` yang di-cache, tidak memublikasikan port apa pun,
dan hanya menghapus container miliknya sendiri serta volume sementara setelah
verifikasi.

### Container yang Anda hentikan muncul kembali {#a-container-you-stopped-comes-back}

Ini adalah cabang perilaku yang paling sering ditemui operator pertama kali dan
mudah disalahartikan sebagai hal lain. **Layanan yang dideklarasikan dan sedang
tidak berjalan akan dimulai kembali dalam satu tick** — hingga 30 detik setelah
Anda menghentikannya, `docker stop` tampak seperti dibatalkan. Daemon mencatat
log `Service not running — auto-restarting`.

Hal ini penting untuk diketahui sebelum Anda mencoba mereproduksi gangguan
terhadap infrastruktur: `docker stop sample-dev-redis` hanya bertahan hingga
tick rekonsiliasi berikutnya, alih-alih menahan layanan tetap mati. `RestartCount`
milik container itu sendiri tetap `0` — bukan Docker yang melakukannya —
sementara `StartedAt` berubah, yang menjadi cara Anda membedakannya dari
kebijakan restart Docker. Untuk menahan agar layanan tetap mati, hentikan melalui
`omnitron infra down` (yang merupakan maksud yang dideklarasikan, bukan
penyimpangan yang dikoreksi oleh reconciler), atau jalankan container sementara
yang tidak dikelola oleh daemon.

### Kapan ia berhenti mencoba {#when-it-stops-trying}

Restart yang gagal akan memasuki exponential backoff: 30 detik, berlipat ganda
hingga batas maksimum 15 menit. Pemulihan container berjalan yang berstatus
**unhealthy** menggunakan penundaan yang sama dan menghitung setiap upaya
pembuatan ulang, termasuk pembuatan yang berhasil tetapi container barunya belum
menjadi sehat. Status `starting`, status kesehatan tidak diketahui, dan
pemanggilan create yang berhasil belum menandakan pemulihan. Container berjalan
yang teramati sebagai `healthy` (atau tidak mendeklarasikan probe native), tanpa
ada penyiapan wajib yang gagal, akan menghapus penundaan tersebut. Backoff tetap
terlihat di log diagnostik daemon.

Pemulihan status unhealthy memerlukan semua hal berikut:

- Probe Docker berbeda yang selesai dan gagal untuk ID container lengkap dan
  `StartedAt` yang sama; membaca ulang satu hasil yang di-cache tidak dihitung
  sebagai kegagalan lain.
- Setidaknya 60 detik sejak pengamatan valid pertama dari inkarnasi unhealthy
  tersebut, dengan kegagalan baru pada atau setelah tenggat waktu.
- Probe terakhir tidak lebih lama dari 60 detik, tidak bertanggal di masa depan
  atau sebelum container saat ini dimulai. Bukti native yang hilang atau tidak
  valid membiarkan container tetap di tempat dan mencatat alasan mengapa pemulihan
  menunggu.
- Penundaan percobaan ulang yang telah kedaluwarsa dan inspeksi native terbaru
  sesaat sebelum penghapusan. Container yang telah pulih, di-restart, atau
  diganti akan membatalkan keputusan tersebut.

Status `restarting` milik Docker sendiri diserahkan kepada kebijakan restart
native-nya. Pemulihan kesehatan otomatis dan provisi biasa menggunakan kunci
mutasi per-container yang sama, dan keduanya diselesaikan sebelum kepemilikan
pemantauan diserahterimakan. Hanya ID native yang persis dengan label alokasi
Omnitron yang cocok yang dapat dihapus. Output perintah probe dikecualikan dari
`healthCheck`; metadata hanya berisi waktu penyelesaian dan exit code, sehingga
output perintah tidak dapat bocor melalui kolom diagnostik ini.

Serah terima backend mempertahankan bukti kegagalan native dan penundaan
percobaan ulang. Mengimpor snapshot yang lebih lama akan memulai jendela
konfirmasi baru: jumlah polling historis tidak dapat membuktikan kegagalan yang
berbeda. Rollback ke backend yang lebih lama akan memulihkan kebijakan pemulihan
versi tersebut; hal itu tidak mempertahankan jaminan keamanan yang lebih baru.

Untuk memverifikasi stempel waktu probe nyata milik Docker dan masa tenggang
yang berlalu, jalankan `node test/runtime/native-health-recovery.mjs dist` dari
`apps/omnitron` setelah melakukan build. Pengujian ini menggunakan image
`alpine:3.24` yang di-cache dalam satu container sekali pakai dengan 0.25 CPU,
memori 32 MiB, tanpa jaringan, port, atau volume. Pengujian ini mengamati
kegagalan dan pemulihan aktual setidaknya selama 60 detik, lalu hanya menghapus
container miliknya sendiri.

## Janitor endpoint phantom {#phantom-endpoint-janitor}

Aplikasi yang mengalami crash atau dihapus meninggalkan injeksi env yang usang
di penyimpanan state. Janitor phantom menyapu hal ini:

- Endpoint yang hanya direferensikan oleh aplikasi yang telah dihapus → ditandai
  sebagai phantom.
- Endpoint phantom yang lebih tua dari jendela retensi dihapus dari penyimpanan
  state.
- Container Docker yang mendasarinya tidak dihapus kecuali diminta secara
  eksplisit (operator mungkin ingin tetap menyimpan datanya).

## Secret di infrastruktur {#secrets-in-infrastructure}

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
`{ secret: 'X' }` merujuk pada kunci di penyimpanan secret terenkripsi milik
daemon (`omnitron secret set X ...`). Secret di-resolve **pada saat injeksi**
— tidak pernah ditulis ke disk.

## Pemeriksaan kesehatan per layanan {#health-checks-per-service}

Pemeriksaan kesehatan adalah satu pasangan terdiskriminasi `{ type, target }`,
bukan serangkaian blok probe bersarang:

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

Empat tipe probe — `http`, `tcp`, `command`, dan `jsonrpc` (untuk daemon
JSON-RPC 2.0 dan node RPC). Gerbang infrastruktur menggunakan probe ini untuk
memutuskan kapan membuka gerbang mulai bagi aplikasi yang bergantung padanya.

### Probe JSON-RPC terbatas dan akun probe privat {#bounded-jsonrpc-probes}

Pemeriksaan kesehatan JSON-RPC mempertahankan perintah `CMD-SHELL` dan
`containerSpecHash` yang ada kecuali Anda memilih untuk mengaktifkan
`boundedProbe: true` (`docker.healthCheck` eksplisit selalu diprioritaskan).
Mengaktifkan atau menonaktifkan `boundedProbe` akan mengubah pemeriksaan
kesehatan Docker yang bersifat immutable dan memerlukan penggantian container
yang ditinjau di kedua arah (`--infrastructure preserve` menolak
ketidakcocokan spesifikasi):

- **Batas waktu teranggarkan & flag `curl` yang aman:** Memerlukan
  `timeout >= 2ms` Docker luar (default `'10s'`). Omnitron menganggarkan total
  waktu transfer sebesar 80% dari timeout Docker dan timeout koneksi sebesar
  setengahnya hingga maksimal `2s` (min `1ms`; misalnya, `10s` → koneksi `2s`,
  `--max-time` `8s`) serta menjalankan `curl -q -sf --globoff --noproxy '*'`
  (menonaktifkan `.curlrc`, proxy, dan URL globbing). Tanpa `requireResult`, ia
  mengganti shell luar dengan `exec curl ... --output /dev/null`.
- **Validasi JSON-RPC 2.0 ketat (`requireResult: true`):** Memerlukan
  `boundedProbe: true`, `curl` 8.4+, dan `jq` di dalam container. Membatasi
  ukuran respons pada `--max-filesize 65536` (64 KiB) dan memverifikasi curl
  exit `0`, HTTP `200`, serta satu objek JSON-RPC 2.0 (`jsonrpc == "2.0"`,
  `id == "health"`, tanpa kolom `error`, `has("result")`, `.result != null` —
  `false` dan `0` valid — serta angka berhingga). Tidak adanya `jq` menggagalkan
  probe; body dan error parsing dibuang sehingga output probe tidak dapat bocor.
- **Profil streaming ketat (`resultProfile: 'strict-v1'`):** Penguatan opsional
  yang memerlukan `boundedProbe: true`, `requireResult: true`, `timeout >= 1s`
  Docker luar, POSIX `/bin/sh`, `curl` 8.4+, `jq` 1.7+ (`--stream`), GNU
  coreutils `timeout` (pensinyalan process-group tanpa `--foreground`), dan init
  container yang menuai proses turunan yang telah keluar. `curl` menerima 70%
  dari timeout Docker (`--max-filesize 65536`), watchdog
  `LC_ALL=C timeout --signal=KILL` independen pada 80% menghentikan seluruh
  process group (termasuk parser `jq` yang macet), dan `jq -ne --stream` menolak
  kolom envelope tingkat atas yang duplikat (termasuk ejaan ter-escape dan
  nilai objek yang terpisah), kedalaman bersarang `> 64`, serta angka
  non-finite/NaN sebelum `jq` dapat menciutkannya. Menghilangkan `resultProfile`
  mempertahankan perintah yang dihasilkan saat ini secara byte-demi-byte.
- **Kredensial probe yang disediakan vault (`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`):**
  Sediakan atau rotasi kredensial dengan
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  yang menulis `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dalam
  direktori `0700`). Mount **direktori induknya** secara read-only
  (`readonly: true`, jangan pernah melakukan bind file langsung, yang mengunci
  inode lama melintasi rotasi atomik) di `docker.volumes`, lalu atur
  `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`, dan hilangkan
  `auth` inline. Pada grup layanan terisolasi, menyetel override stack
  `internalProbeAuth: 'basic' | 'digest'` secara otomatis memberlakukan
  `boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, dan
  volume `probe-netrc` read-only khusus yang di-mount di
  `/run/probe/health.netrc` (diisi dari inode `health.netrc` lokal yang
  disematkan setelah pembuatan container tanpa menulis kredensial ke dalam
  digest atau tanda terima; `jsonrpc.auth` inline dilarang). Daemon yang
  diautentikasi cookie memerlukan `command` kustom atau `docker.healthCheck`.

## Integrasi gateway API {#api-gateway-integration}

Ketika `gateway` dikonfigurasi (preset atau kustom), Omnitron mewujudkan
konfigurasi OpenResty dari `configDir` Anda ditambah peta upstream yang dibuat
secara otomatis (dirender oleh `gateway-render.ts` dan
`presets/gateway-openresty.ts`).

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
ditulis operator tidak berubah — peta upstream yang dihasilkan selalu menunjuk
ke lokasi saat ini. Atur `GATEWAY_UPSTREAM_TRANSPORT=unix` saat melakukan
perutean ke soket domain Unix lokal; Omnitron hanya membuka aturan firewall TCP
host kondisional ketika upstream TCP memerlukannya.

## Ingress publik milik host {#host-owned-public-ingress}

Untuk host Linux produksi multi-tenant, `OmnitronInfra` memiliki satu kontainer OpenResty publik secara terpisah dari stack aplikasi maupun restart daemon. Kontainer ini membawa label `omnitron.host-ingress.*` khusus dan sengaja tidak menyertakan `omnitron.managed`, label proyek, serta label stack agar pembongkaran stack dan perintah `infra down` biasa tidak pernah memilihnya. State dan snapshot sertifikat privat yang bersifat immutable disimpan di `~/.omnitron/host-ingress` (cadangkan dengan izin akses yang ketat); publikasi menggunakan `--pull never` terhadap image yang dipasangkan ke digest `@sha256:...`, kunci `flock` Linux, dan batas kontainer yang terukur (`1` worker, `1` CPU, `256 MiB` RAM, `64` PID, `64 MiB` tmpfs).

Konfigurasikan host satu kali (pengaturan bersifat immutable setelah dikonfigurasi; listener kontrol hanya melakukan bind ke `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` menentukan `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot`, dan `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` atau `{ "mode": "direct", "trustedCidrs": [] }`). Host HTTP yang tidak dikenal dan TLS SNI yang tidak dikenal akan ditolak.

Aplikasi memublikasikan rute melalui generasi compare-and-swap yang dikunci oleh tuple pemilik lengkap `(project, stack, app)` (`expectedGeneration: null` hanya pada publikasi pertama; upstream dibatasi hanya pada literal `127.0.0.1` atau `::1`; `maxBodyBytes` bernilai default `16 MiB` dengan batas `1–128 MiB`):

| Perintah | Efek |
| ------- | ------ |
| `omnitron --json infra ingress status` | Status hanya-baca: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Pemeriksaan admisi hanya-baca (kepemilikan, port yang dicadangkan, skema, kecocokan SAN/key sertifikat; melaporkan `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging immutable + `nginx -t` aktual tanpa memutasi `current` (`nativeConfigValidated: true`, mengembalikan `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Publikasi symlink atomik + pengakuan generasi loopback (mendukung `preparedOwnerRevision` dan `takeover` legacy awal) |
| `omnitron --json infra ingress remove <manifest>` | Menghapus satu pemilik `(project, stack, app)` sambil mempertahankan tenant lain tetap utuh |
| `omnitron --json infra ingress restore <manifest>` | Mengembalikan satu pemilik ke `fromGeneration` yang dijaga oleh `expectedGeneration` + `expectedOwnerRevision` tanpa memengaruhi tenant lain |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Mengembalikan handoff origin legacy urutan-1 awal sebelum ada tenant kedua yang bergabung |
| `omnitron --json infra ingress recover` | Menyelesaikan atau mengembalikan jurnal publikasi atau takeover yang terhenti setelah crash |

Untuk menempatkan satu tenant ke dalam mode pemeliharaan selama deployment tanpa mengganggu tenant lain, pertahankan domain, TLS, dan `reservedPorts` miliknya lalu ganti lokasinya dengan `[{ "path": "/", "deny": 503 }]` (menyajikan `503`, `Retry-After: 60`, `Cache-Control: no-store`). Untuk migrasi awal dari origin host-network milik aplikasi, sertakan deskriptor `takeover` (`containerId`, `containerName`, `expectedLabels`, dan probe `certificateSha256` DER leaf yang dipasangkan) pada `validate`/`apply` pertama; `stack start --infrastructure preserve --dry-run` melacak pendahulu yang terverifikasi di bawah `retainedIngress`. Perintah `stack stop` penuh kini dapat menyelesaikan penghapusan proyek asal setelah rutenya ditarik, memverifikasi generasi penyajian yang lebih baru, proxy host aktif, dan identitas pendahulu yang dihentikan sambil memblokir pembuatan ulang otomatis selama penghentian yang belum tuntas. Lihat [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-INGRESS.md).

## Root penyimpanan dan reservasi batch {#storage-roots-and-batch-reservations}

Job berdurasi panjang yang memperbesar volume lokal atau penyimpanan objek MinIO dapat mengoordinasikan kapasitas melalui reservasi SQLite milik controller alih-alih saling berebut ruang disk kosong. Simpan identitas filesystem lokal-instans (`device` + `inode`) untuk image VM, penyimpanan backing, dan direktori scratch dengan `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (nilai awal dapat di-seed melalui `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT`, dan `OMNITRON_STORAGE_SCRATCH_ROOT`, disimpan secara persisten di bawah `SavedDaemonConfig.storageRoots`, dan tidak pernah diekspos dalam pengaturan daemon RPC). Pada daemon master terkelola dengan root penyimpanan virtual yang terkonfigurasi, root yang sama ini juga mengaktifkan [perlindungan cadangan metrik controller](./observability.md#metric-persistence-and-confirmation).

Tiga subpath publik mengekspos helper admisi bersama, anggaran, dan pemasangan trusted-worker:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `readStorageHeadroom`,
  `storageTopology`, `storageSuccessor`, `storageRecoveryDigest`,
  `StorageJournalFullError`, serta tipe
  `StorageHeadroom`, `StoragePeak`, `StoragePeakHeadroom`,
  `StorageDeclineGuard`, `StorageDeclineGuardRequest`, `StorageDeclineRelease`,
  `StorageUnapprovedDecline`, `StorageDeclineOptions`, `StorageRecoveryOptions`,
  `StorageRecoveryPermit`, `StorageRecoveryReceipt`, `StorageRecoveryGuardRequest`,
  `StorageCommitReceipt`, `StorageCommitReadOptions`,
  `StorageJobKey`, `StorageRecovery`, `StorageObligation`) — mencadangkan
  pertumbuhan puncak di seluruh perangkat bersama, batas per-mount, dan root
  VM/backing/scratch (memperhitungkan pertumbuhan `2x` pada `minio-data`),
  mengirimkan setiap batch berdasarkan observasi baru
  (`OmnitronInfra.observeStorage`, `storageStatus`, `guardStorageDecline`,
  `guardStorageRecovery`, `readStorageRecovery`, `reserveStorage`,
  `submitStorage`, `settleStorage`, `acknowledgeStorageCommit`), dan menjaga
  tiket yang masih tertunda di seluruh restart controller. Berikan
  `observedSettlement: true` pada `StorageBatch` untuk mewajibkan kesetaraan
  tiket mendalam secara persis (`isDeepStrictEqual`) pada
  `submitStorage`/`settleStorage`, pemeriksaan ulang penuh terhadap **setiap**
  hold aktif sebelum pengiriman (gagal jika ada hold yang berubah saat
  observasi baru berjalan), serta observasi pasca-tulis yang baru
  (`settleStorage({ ticket, outcome, snapshot })`) yang cocok dengan pemilik dan
  topologi saat ini sebelum melepaskan kapasitas (jika controller legacy tidak
  menyertakan `observedSettlement: true` pada lease yang dikembalikan,
  `runStorageBatch` membatalkan reservasi yang belum dikirimkan dan mengembalikan
  `{ state: 'reconcile', batch }` alih-alih kembali ke penulisan tanpa
  perlindungan). Panggil `readStorageHeadroom(authority, policy, observation)`
  (secara opsional dengan memberikan argumen ke-4 `peak: StoragePeak`) untuk
  menghitung headroom baseline pasif yang diperiksa oleh pemilik
  (`StorageHeadroom`) atau headroom puncak terencana gabungan
  (`StoragePeakHeadroom`, termasuk `requiredBytes`, `deficitBytes`, dan
  `fitsPeak`) menggunakan model anggaran pool yang persis sama dengan admisi
  tanpa menyegarkan inventaris atau mencadangkan ruang
  (`storageStatus({ ...scope, headroom: snapshotId })` mengikat
  `StorageStatus.headroom` terhadap snapshot yang dipertahankan pemilik dan
  baseline hold langsung). Gunakan `storageTopology(snapshot)` dan
  `storageSuccessor(previous, successor)` untuk memeriksa kunci topologi dan
  memvalidasi epoch eksekusi yang lebih baru di seluruh perpindahan instans.
  Batch berversi mengirimkan `jobVersion` 64-heksadesimal dan `withdrawalDigest`
  pada `reserveStorage` (mewajibkan `snapshot.readyDecline === true` saat
  `withdrawalDigest` ditetapkan) serta memverifikasi `outstandingVersionDigest`,
  `withdrawalDigest`, dan `outstandingTopology` melalui `storageStatus` setelah
  `reserveStorage` maupun `submitStorage` sebelum melakukan klaim/eksekusi
  atau penyelesaian; saat `withdrawalDigest` ditetapkan, penolakan kapasitas
  (`paused_capacity` termasuk `insufficient` / `expired`), tidak adanya
  `observedSettlement: true` pada lease yang dikembalikan, atau kedaluwarsa
  tiket pra-pengiriman akan mempertahankan reservasi dan mengembalikan
  `{ state: 'reconcile', batch }` hingga `declineReady` memverifikasi penarikan
  dan memajukan revisi. Sebelum persiapan restart runtime, penahanan rollback,
  atau handoff backend, `OmnitronDaemon` memanggil
  `StorageAdmission.assertDrained()` dan menolak handoff selama masih ada hold
  penyimpanan, penjagaan decline atau recovery aktif, atau penyelesaian
  `retainCommit` yang belum diakui (`commits.pending`) yang belum tuntas.
  Setelah balasan yang hilang, lakukan rekonsiliasi melalui
  `OmnitronInfra.storageStatus` sebelum menyelesaikan atau mengirimkan ulang.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — menghitung cadangan
  per-filesystem (1/64 kapasitas yang dibatasi pada 1–8 GiB) dan headroom tulis
  MinIO (batas bawah 1% ditambah 1 GiB untuk part berukuran tidak diketahui
  atau `2x` untuk part berukuran diketahui), serta mengekspos
  `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`) yang dipancarkan oleh
  `omnitron --json backend install` saat pemeriksaan cadangan menolak sebelum
  membuat salinan. Console **Containers → Check space** dan
  `omnitron doctor --volumes-only` membaca margin yang sama ini.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) —
  memunculkan `BootstrapProcess` terpasang instans-tunggal khusus yang **baru**
  di dalam proses pemilik tepercaya dan memasang satu `StorageExecutor`
  klaim-tunggal ke instans Titan terpasang tanpa bergabung dengan worker yang
  ada atau menemukan executor dari ekspor worker maupun konfigurasi. Memvalidasi
  objek opsi 9-kunci yang ketat (`bootstrapPath` sebagai entri aktif asal,
  `processName`, `definitionName` opsional saat alias rilis berbeda dari
  `defineSystem().name`, konstruktor `root` yang persis sama,
  `InstalledRuntimeContext` yang terverifikasi langsung dengan
  `entry.mode === 'bootstrap'`, `executor` klaim-tunggal, `approval`
  non-nullish, `recoveryId` opsional, dan pemeriksaan liveness/lease
  `current()` yang dipanggil pada setiap batas startup). Menolak standby,
  `requestOnly`, `activation: 'after-ready'`, `portOffset`, `bundledModulePath`,
  pool multi-instans, atau hook `afterCreate` yang tidak ada. Menjalankan
  `executor.prepareAttachment(app, root, approval, recoveryId)` sebelum
  `afterCreate(app, ModuleClass)`, selalu memanggil `cancel()` di dalam
  `finally` dan melakukan await terhadap `attached` saat `{ staged: true }`,
  menjaga executor tetap terbuka hanya saat `attached === true` terkonfirmasi,
  serta menjamin pembongkaran single-close yang idempoten pada saat penolakan,
  kegagalan, atau `shutdown()`.

### Tugas penyimpanan tepercaya dan jurnal lokal terbatas {#trusted-storage-jobs}

Untuk penjadwal tepercaya yang harus bertahan dari crash worker tanpa mengeksekusi ganda atau melepaskan kapasitas yang dicadangkan sebelum waktunya, pasangkan `openStorageJournal` dengan `bindStorageJob` (lihat [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/storage-jobs.md)):

- **Penyematan kebijakan (`StorageJobPolicy`) & pra-pemeriksaan cakupan (`doctor --storage-job`)**:
  menyematkan `project`, `stack`, `job`, `expectedOwner`, hingga `32` tujuan
  `(service, role)` yang unik (`role` berupa `'postgres-data' | 'postgres-wal' |
  'minio-data'`, `containerId` heksadesimal 64 karakter, `startedAt`, `mount` absolut,
  `maxBytes` bernilai positif), serta `maxScratchBytes` opsional. Setiap penyematan `'postgres-data'` memerlukan
  penyematan `'postgres-wal'` yang cocok untuk `service` yang sama (dan sebaliknya). Jalankan
  `omnitron --json doctor --storage-job <policy.json>` (`<= 128 KiB`, dimiliki oleh
  pemanggil, tanpa tautan atau izin tulis grup/publik; saling eksklusif dengan
  `--compare-volumes`) untuk memverifikasi cakupan kebijakan terhadap satu
  pemanggilan `OmnitronInfra.observeStorage()` tanpa mencadangkan ruang atau mengirim penulisan
  (`data.jobCoverage` dengan ordinal tujuan berbasis 1, `'scratch'`,
  `writeVerified: false`, dan temuan `infra.storage-job` pada cakupan yang tidak lengkap).
- **Invarian runtime dan sistem berkas (`openStorageJournal`)**: memuat
  `node:sqlite` secara lambat (lazy) dan memerlukan **POSIX + `node:sqlite` dengan
  `enableDefensive` dan `StatementSync.prototype.iterate`** (baseline teruji:
  **Node.js 24.13.0**). Jalur jurnal harus berupa jalur kanonik bebas symlink
  di dalam direktori `0700` yang dimiliki oleh `process.getuid()`, dengan berkas tautan tunggal `0600`
  (`umask 077` disarankan) dan `integrityKey` 32-byte yang stabil
  yang disimpan di luar SQLite (dinolkan saat `close()`). Teruskan
  `create: true` **sekali** saat provisi dan abaikan pada pengaktifan biasa.
  Semua metadata dan rekaman per-slot diberi bantalan lebar tetap dan disegel dengan HMAC-SHA256
  sehingga pembaruan terminal tidak pernah memperbesar ukuran basis data saat kapasitas penuh dan tidak ada
  ID bisnis, pemilik, mount, atau hash dalam teks biasa yang muncul di disk.
- **Kapasitas terbatas (`StorageJournalFullError`)**: `maxEntries` memiliki nilai bawaan
  `1024` ID seumur hidup (termasuk entri yang telah diselesaikan dan yang di-rollback).
  `store.capacity()` melaporkan `{ limit, used, remaining, maxDatabaseBytes,
  settlementReserveBytes, quotaBytes }` — pada `maxEntries = 1024`,
  `maxDatabaseBytes` adalah `8.25 MiB` (`(maxEntries + 32) * 8192`),
  `settlementReserveBytes` adalah `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`), dan
  `quotaBytes` adalah `25.75 MiB`. Menghabiskan anggaran ID atau kuota sistem berkas
  akan melempar `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Eksekusi, penarikan, dan pemulihan berpagar**: panggil `store.approve(approval)`
  hanya untuk operasi resmi yang belum pernah dilihat sebelumnya, simpan `StorageJobKey` yang dikembalikan,
  lalu jalankan `jobs.run(key.id)`. `run(id)` menggunakan
  `observedSettlement: true`, memverifikasi pemilik saat ini, versi tugas yang tersimpan,
  bukti penarikan, dan topologi penyimpanan sebelum eksekusi, serta mengembalikan
  `{ state: 'reconcile', batch }` pada hasil yang tidak pasti. Setelah dimulai ulang,
  buka kembali jurnal tanpa `create: true`, verifikasi
  `store.matchesApproval(reconstructed, savedKey)`, dan panggil
  `jobs.reconcile(savedKey.id)` — `reconcile` tidak pernah mencadangkan, mengirimkan, atau
  mengeksekusi pekerjaan baru dan tidak pernah memanggil `approve()`.
  - **`StorageApproval.evidence` & pencarian kewajiban/klaim baca-saja**: lampirkan
    `evidence: { proofSha256, review }` opsional (keduanya SHA-256 heksadesimal 64 karakter huruf kecil)
    untuk mengikat persetujuan ke skema `'storage-job/2'` (`+192` byte slot yang dicadangkan,
    diperlukan secara verbatim di `matchesApproval`; persetujuan lama tetap
    `'storage-job/1'`). Gunakan `store.readObligation(id, authority)` (`authority`:
    `storageStatus` + `observeStorage`) untuk memeriksa `StorageObligation` berbukti yang belum terselesaikan
    (termasuk reservasi yang kedaluwarsa tetapi masih menggantung) tanpa
    menerbitkan, mengklaim, mengirimkan, atau menyelesaikan, dan `store.readClaim(key,
    approval)` untuk snapshot lokal `{ deadlineMs, dispatched }` bahkan setelah
    pemilik menutup tiket (kedaluwarsa tidak pernah menghapus klaim, dan kedua nilai tersebut tidak
    membuktikan commit aplikasi).
  - **Penjaga penolakan pra-persetujuan (`OmnitronInfra.guardStorageDecline` & `TrustedJournal.declineUnapproved`):**
    saat menolak kandidat sebelum `approve()` di-commit, dapatkan
    eksklusi namespace yang tahan lama melalui `guardStorageDecline` (`StorageDeclineGuard`,
    terikat ke `attemptId`, `guardId`, `owner`, `revision`, `versionDigest`,
    `topology`, dan `guardBinding` SHA-256), yang memblokir `reserve`, `submit`,
    `declineReady`, dan serah terima pemilik hingga dilepaskan dengan
    `result: 'declined-unapproved' | 'approval-won'` serta `receiptDigest` (atau
    diklaim ulang di bawah `recovery: { successor, fenceDigest }`). Di jurnal lokal,
    `store.unapprovedKey(input)`, `store.declineUnapproved(input)`
    (menulis terminal `'storage-job/declined-unapproved/1'` pada slot jurnal yang sama
    untuk bersaing secara atomik dengan `approve()`), dan
    `store.readUnapprovedDecline(input)` mencatat serta mengonfirmasi penolakan pra-persetujuan
    meskipun terjadi balasan yang hilang.
  - **`store.declineReady(options: StorageDeclineOptions)`**: secara atomik
    mentransisikan entri `'ready'` yang belum diklaim menjadi `'withdrawn'` (`StorageJobEntry['state']`),
    memeriksa `storageStatus({ ...scope, declineId })` (`declineCheck: { id, released, sampledAfterMs }`),
    mensyaratkan `measuredAt` dari observasi penarikan lebih besar secara ketat
    daripada `sampledAfterMs` (jam pemilik), mengikat penjaga `approval-won` sebelumnya
    melalui `release?: Readonly<StorageDeclineRelease>`, mengirimkan
    `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })`,
    dan mengembalikan `true` hanya setelah mengonfirmasi bahwa pengendali mencatat `declined`
    pada `revision + 1` tanpa tanda terima aplikasi (`StorageJobJournal.withdrawalDigest?`
    menyediakan digest bukti). Pengakuan yang hilang akan menjaga kewajiban tetap terbuka.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)` & penugasan sesi pemulihan eksklusif (`guardStorageRecovery` / `readStorageRecovery`)**: penyelesaian
    percobaan-tunggal darurat untuk tugas berversi yang terbukti telah di-commit, kedaluwarsa, dan dikirimkan
    setelah kehilangan pemilik yang tidak terduga di bawah hibah eksekusi
    `successor` yang lebih baru secara ketat (epoch lebih tinggi dan digest kebijakan akar yang identik).
    Mensyaratkan `readFence(key)` mengembalikan `StorageRecovery`
    (`outcome: 'committed'`, `successor`, `fenceDigest` heksadesimal 64 karakter, ditambah
    `permitDigest` saat sesi pemulihan ditugaskan), dua observasi baru
    setelah kedaluwarsa tiket di bawah `successor`, topologi penyimpanan yang tidak berubah,
    serta mencatat batas bawah `minimumEpoch` yang tahan lama di buku besar (ledger). Saat
    sesi penerima dibuat selama pemulihan, simpan UUIDv4 baru dan
    `StorageRecoveryPermit` lengkap (termasuk `effectDigest` SHA-256 huruf kecil dan
    `sessionDigest` presisi penuh) sebelum memanggil
    `OmnitronInfra.guardStorageRecovery({ action: 'acquire', permit })`, konfirmasi
    `state: 'assigned'` dan `storageRecoveryDigest(permit)` melalui
    `readStorageRecovery(permit)`, ikat `permitDigest` di `readFence(key)`, dan
    teruskan `permit` ke `store.recoverCommitted` (mensyaratkan observasi yang lebih baru secara ketat
    daripada `recoveryAcquiredMs`), konfirmasi `state: 'settled'`, simpan di pihak
    penerima, lalu lepaskan dengan `{ action: 'release', permit, recovery,
    snapshot }` menggunakan observasi pasca-penyelesaian yang baru hingga
    `readStorageRecovery(permit)` melaporkan `state: 'released'`. Selama penjaga pemulihan
    aktif, admisi, penjaga penolakan, `declineReady` (`declineCheck`
    ditahan), dan serah terima pemilik tetap diblokir, serta pembaca pemulihan konkuren
    tetap pasif.
  - **Tanda terima commit yang dipertahankan (`retainCommit: true`, `store.readCommitted`, `acknowledgeStorageCommit`)**:
    aktifkan secara sukarela pada jurnal **baru** dengan menetapkan `retainCommit: true` pada
    `StorageJobPolicy` maupun `openStorageJournal` (mengubah segel kebijakan dan versi tugas;
    mensyaratkan `snapshot.commitReceipts === true` dan
    `StorageApproval.evidence` dengan `proofSha256` + `review`). Pengendali
    mencadangkan 1 dari **256** slot commit bersama di seluruh penahanan yang dipertahankan yang sedang berjalan
    dan penyelesaian yang belum diakui (`paused_capacity` dengan `reason: 'busy'`,
    `resource: 'commit limit'` saat penuh, tanpa penggusuran; rollback atau
    pembatalan membebaskan slot sementara commit biasa menggantikannya secara atomik
    dengan digest penyelesaian dan memblokir `assertDrained()` hingga diakui).
    Bahkan setelah batch berikutnya dimulai atau setelah crash pemilik (dengan hibah
    `successor` eksplisit), `store.readCommitted({ key, approval, authority,
    successor? })` melakukan dua pemeriksaan `storageStatus` kunci-persis pasif (tanpa
    mengubah sampel kapasitas terbaru) ditambah dua pemeriksaan `readReceipt` independen
    dan mengembalikan `{ key, outcome: 'committed', settledRevision,
    successor?, proofSha256, review }`. Commit transaksi aplikasi lokal
    terlebih dahulu, lalu panggil `authority.acknowledgeStorageCommit(receipt)` secara serial
    (mengulangi hanya ACK persis terakhir per cakupan setelah balasan yang hilang).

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

Saat memigrasikan stack dari infrastruktur lama milik host (`postgres`,
`minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`)
berjalan melalui soket Unix lokal sebagai protokol kustodian eksplisit menggunakan
penyegelan bilateral Ed25519 + X25519 ECDH-ES/A256GCM:

| Perintah | Efek |
| ------- | ------ |
| `omnitron retained-bindings identity` | Mencetak identitas kunci publik kustodian untuk penyegelan bilateral |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Menyetujui tiket binding lama yang telah ditinjau terhadap digest deklarasi persisnya |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Menyegel atau menerapkan kapsul binding yang disetujui ke berkas keluaran baru |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Mencabut tiket binding yang sebelumnya disetujui |

## Antarmuka CLI {#cli-surface}

| Perintah | Efek |
| ------- | ------ |
| `omnitron infra up` | Memprovisikan seluruh infrastruktur |
| `omnitron infra down` | Menghentikan dan menghapus kontainer mandiri yang dimiliki berdasarkan ID Docker yang teramati. Volume kontainer tetap dipertahankan. Flag `--volumes` lama mengembalikan kesalahan. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventaris host lokal atau kontainer dan pengaturan yang teramati dari stack yang dipilih |
| `omnitron infra logs [service] [-f] [-n N]` | Mengikuti (tail) log kontainer |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Membuka shell PostgreSQL stack lokal atau menjalankan SQL satu kali. Perintah ini mengembalikan status keluar klien. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Membuka shell Redis stack lokal atau mengeksekusi perintah Redis pada basis data yang dipilih. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Meninjau, mengeksekusi, atau memeriksa migrasi untuk stack terdaftar (termasuk migrasi rilis lokal yang telah disiapkan dengan `--release --ledger`) atau menjalankan skrip migrasi ruang kerja mandiri sesuai urutan dependensi. Lihat [Migrasi basis data](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Membuat ulang kontainer mandiri yang dimiliki dan menggunakan kembali volume yang ada. |

Ketika beberapa stack memiliki layanan yang sama pada satu host, pilih stack pemiliknya secara eksplisit. CLI mencocokkan label proyek dan stack serta membuka kontainer yang diperiksa berdasarkan ID. Basis data aplikasi tercakup yang tidak ditemukan akan mengakhiri perintah dengan kesalahan. Untuk stack jarak jauh, buka terminal pada nodenya dan jalankan perintah tersebut di sana.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Referensi lengkap: [CLI / Infrastruktur](./cli.md#infrastructure).

## Mode kegagalan {#failure-modes}

| Gejala | Penyebab | Perbaikan |
| ------ | -------- | --------- |
| Aplikasi terjebak pada "waiting for infrastructure" | Layanan kritis tidak sehat atau mengalami timeout | Jalankan `omnitron infra status` untuk memeriksa; naikkan `startupTimeout` |
| `omnitron infra up` melaporkan bentrokan port | Dua stack memperebutkan port yang sama | Gunakan `portOffsets` di pengaturan stack |
| Reconciler terus membuat ulang kontainer | Image berubah tetapi cache usang | Jalankan `docker pull` atau `omnitron infra reset` |
| Variabel lingkungan hantu (phantom) di aplikasi | Deklarasi layanan lama belum dibersihkan | Phantom janitor menanganinya secara otomatis; jalankan ulang setelah jendela retensi berakhir |
| Pemeriksaan kesehatan lolos tetapi aplikasi tidak dapat terhubung | Firewall jaringan / ketidakcocokan jaringan Docker | Pastikan kontainer berada di jaringan yang tepat; periksa `omnitron infra logs <service>` |

## Anti-pola {#anti-patterns}

- **Melakukan hardcode `DATABASE_URL` dalam kode aplikasi.** Tujuan utama
  subsistem ini adalah menyuntikkannya secara otomatis. Baca `process.env.DATABASE_URL`.
- **Melewatkan `critical: true` pada layanan esensial.** Tanpanya,
  aplikasi akan mulai sebelum basis data siap dan mengalami crash
  total. Nilai bawaannya adalah `true`; biarkan tetap demikian.
- **Berbagi instans `redis` antara dev dan staging tanpa offset
  DB.** Keyspace akan bertabrakan. Gunakan `portOffsets` dan
  `redisDbOffset`.
- **Menggunakan reset kontainer untuk mengosongkan basis data.** Reset mempertahankan volume bernama. Gunakan prosedur pemeliharaan basis data yang telah ditinjau untuk mengubah isinya.
- **Menyematkan rahasia (secret) dalam templat env sebagai literal.** Gunakan
  templat `${secret:X}`; daemon akan mendekripsinya pada saat penyuntikan.
- **Melewati resolver untuk menulis Docker compose secara manual.**
  Penyimpangan dari `omnitron.config.ts` menyebabkan reconciler bekerja berulang tanpa henti (thrashing).

## Kesiapan sebelum penyediaan {#readiness-before-provisioning}

Gunakan `omnitron stack diagnose <project> <stack>` atau **Stacks → Diagnose** sebelum
menjalankan lingkungan. Ini adalah observasi, bukan eksekusi dry-run dari
hook aplikasi. Perintah ini menyelesaikan rencana infrastruktur lokal menggunakan
resolver yang sama seperti saat penyediaan, tanpa mencadangkan port atau mendaftarkan pemilik baru.

Persyaratan basis data dan bucket yang disimpulkan secara otomatis tetap bertahan meskipun ada penimpaan port
atau kredensial secara eksplisit. Deklarasi yang bertentangan untuk kontainer yang sama akan menolak
rencana alih-alih secara diam-diam memilih spesifikasi aplikasi pertama.
Preset layanan yang tidak valid akan menggagalkan penyelesaian alih-alih kembali ke rencana
lama yang berbeda. Lihat [laporan kesiapan Console](./console.md#stacks) untuk cakupan dan
[kode keluar CLI](./cli.md#stack-management) untuk otomasi.

## Lihat juga {#see-also}

- [Konfigurasi](./configuration.md) — tempat `infrastructure: { ... }` berada
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Referensi layanan](./services-reference.md) — metode `OmnitronInfra`
- [Arsitektur](./architecture.md#infrastructure-subsystem) — tempat komponen ini berperan
