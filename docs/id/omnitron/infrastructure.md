---
sidebar_position: 8
id: "id/omnitron/infrastructure"
slug: "/id/docs/omnitron/infrastructure"
title: "Infrastruktur"
description: "Penyediaan deklaratif Postgres / Redis / S3 / container kustom."
locale: "id"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "541cad14af49de83"
---

# Infrastruktur {#infrastructure}

Omnitron memperlakukan infrastruktur sebagai **dependensi deklaratif dari aplikasi Anda**. Sebuah aplikasi mendeklarasikan apa yang dibutuhkannya (database Postgres, instance Redis, daemon blockchain kustom, apa pun). Stack pemilik akan menyediakan layanan yang belum ada, me-resolve parameter koneksi, dan menyuntikkannya saat aplikasi dimulai. Alokasi node atau stack yang dikelola secara eksternal menggunakan pengaturan koneksi eksplisit tanpa menyediakan salinan lain dari layanan tersebut.

Gunakan [workspace topologi](./topology.md) untuk memeriksa penempatan dan binding. Perbaikan lintas-node, penempatan yang sadar sumber daya, dan pemulihan data mengikuti [desain control-plane](./resilient-control-plane.md); menyediakan container saja tidak mengimplementasikan jaminan tersebut.

Diverifikasi terhadap `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — layanan orkestrator
- `service-resolver.ts` — memilih provider yang tepat per stack
- `container-runtime.ts` — provider Docker
- `stack-infra-manager.ts` — siklus hidup per stack
- `server-registry.ts` — registri koneksi bare-metal
- `config-normalizer.ts` — validasi skema
- `host-ingress.service.ts` — siklus hidup ingress host bersama
- `host-ingress-config.ts` — konfigurasi gateway host
- `infrastructure-gate.ts` — penghalang kesiapan (memblokir start aplikasi hingga dependensi sehat)
- `phantom-endpoint-janitor.ts` — membersihkan resolusi yang sudah mati
- `presets/` — preset bawaan (postgres, redis, minio, openresty, tor)
- `runtime/` — kontrak runtime provider
- `types.ts` — tipe publik
:::

## Dua lapisan deklarasi {#two-layers-of-declaration}

| Lapisan | Apa yang Anda deklarasikan | Di mana |
| ------- | -------------------------- | ------- |
| **Ekosistem** | Layanan apa yang ada untuk seluruh proyek | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplikasi** | Apa yang dibutuhkan oleh aplikasi spesifik ini | `config/default.json` → `omnitron: { ... }` |

Lapisan ekosistem menyatakan "kami menjalankan Postgres di port 5432 dengan database ini"; lapisan aplikasi menyatakan "saya butuh akses ke database `main` dengan variabel env ini". Resolver menghubungkan keduanya.

## Kepemilikan infrastruktur {#infrastructure-ownership}

Penemuan dependensi menjawab apa yang dibutuhkan suatu aplikasi. Hal itu tidak otomatis memberi izin kepada setiap node untuk menyediakan dependensi tersebut atau menjalankan migrasinya. Field `infrastructureOwnership` milik stack mendeklarasikan tanggung jawab tersebut:

| Mode | Tanggung jawab |
| ---- | -------------- |
| `stack` (default) | Stack menggabungkan kebutuhan yang ditemukan dengan deklarasi infrastruktur, menyediakan layanan, dan memiliki tanggung jawab atas migrasinya |
| `controller` | Alokasi node lokal yang dihasilkan memulai aplikasi menggunakan pengaturan koneksi yang dipasok controller; `managedOrigin`-nya mengidentifikasi proyek/stack sumber |
| `external` | Stack memulai aplikasi terhadap layanan yang sudah ada yang dikonfigurasi secara eksplisit; operator eksternal bertanggung jawab atas penyediaan dan migrasi |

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

Controller tetap bertanggung jawab atas infrastruktur stack sumber. Memulai ulang alokasi node-nya tidak boleh menafsirkan ulang kebutuhan aplikasi sebagai container `sample/deployed` baru, mengganti endpoint database/Redis default, atau menjalankan ulang migrasi. Alokasi yang dihasilkan mempertahankan konfigurasi aplikasi yang telah di-resolve dan binding sumbernya yang eksplisit. Ini mengatur tahap penyediaan dan migrasi Omnitron; hook startup milik aplikasi tetap mengikuti konfigurasi aplikasi itu sendiri dan harus menghormati kebijakan kepemilikan yang sama.

Mode non-pemilik hanya berlaku untuk alokasi aplikasi lokal, bukan stack remote/cluster milik controller. Mode ini menolak deklarasi infrastruktur tingkat stack dan `serviceOverrides`, serta mengabaikan default ekosistem milik stack lain; berikan koneksi aplikasi secara eksplisit. Stack pemilik tetap dapat menggunakan override eksternal per layanan ketika hanya sebagian dependensi yang bersifat eksternal. Diagnostik kepemilikan membedakan kasus-kasus ini dari daemon Docker yang tidak tersedia. Kesiapan eksternal tetap berstatus **unknown** hingga keterjangkauan endpoint, kredensial, dan skema diverifikasi oleh pemeriksaan yang sesuai; melewati penyediaan bukanlah bukti bahwa database sudah siap.

Pembaruan kepemilikan dapat melepaskan monitor in-process yang usang ketika sebuah stack menjadi non-pemilik. Ini tidak menghentikan atau menghapus container, mengubah volume, atau menjalankan migrasi. Alokasi lama dengan `managedOrigin` tetapi tanpa mode kepemilikan eksplisit akan gagal secara tertutup (*fail closed*) hingga dimigrasikan. Konfigurasi hasil generate lama yang tidak terikat tidak dapat diidentifikasi dari namanya; konfigurasi tersebut memerlukan binding sumber yang diaudit dan runtime yang kompatibel. Generator baru tidak memperbaiki node yang sedang berjalan secara retroaktif.

Penghentian pemeliharaan dengan `--keep-infrastructure` juga mempertahankan kebijakan preservasi yang tahan lama. Start preservasi yang telah ditinjau memeriksa ulang resource native yang ada tanpa melakukan penyediaan atau menjalankan ulang penyiapan dan migrasi. Start biasa dan autostart tidak dapat melewati kebijakan tersebut. Ikuti [tinjauan start preservasi](./cli.md#restart-with-preserved-infrastructure) saat melanjutkan rilis yang dipertahankan; pilih rekonsiliasi yang ditinjau secara terpisah hanya ketika perubahan tersebut memang dimaksudkan.

## Kesiapan mencakup penyiapan layanan yang diperlukan {#readiness-includes-required-service-setup}

Container yang berjalan, probe kesehatan native yang berhasil, dan penyiapan layanan yang selesai adalah tiga fakta terpisah. Omnitron mempertahankan ketiganya. Preset dengan `postProvision` harus selesai dengan sukses sebelum infrastruktur menjadi siap. Pembuatan database PostgreSQL beserta ekstensi yang diperlukan, serta pembuatan bucket MinIO dengan akses anonim dinonaktifkan, adalah penyiapan yang wajib. Keberhasilan parsial tidak mengizinkan stack untuk melaporkan status siap; diagnostik akan mengidentifikasi deklarasi yang gagal.

Gunakan `omnitron infra status --stack <project>/<stack>` atau `omnitron stack status <project> <stack>` untuk melihat status penyiapan dan alasannya. Console menampilkan bukti yang sama di Containers dan infrastruktur stack. Kolom kesehatan Docker tetap merupakan hasil probe native; kolom tersebut dapat menampilkan `healthy` di samping penyiapan yang gagal. `pending` berarti penyiapan belum selesai, `ready` mengonfirmasi penyelesaian untuk generasi container yang diamati, dan `failed` menyertakan alasannya. Pengamatan penyiapan yang tidak ada berstatus **tidak terverifikasi**; daemon yang lebih lama atau daftar yang hanya bersifat native tidak dapat membuktikan penyiapan berhasil. Ketika daemon lokal tidak tersedia, `infra status` tanpa cakupan (*unscoped*) memberi label data native-only.

Tanpa `--stack`, inventaris mencakup mesin ini. Dengan `--stack example/dev`, controller me-resolve proyek dan stack publik, lalu memilih container lokal berdasarkan label kepemilikan yang terdaftar. Untuk stack remote atau cluster, jawabannya berasal dari node-nodenya. Node yang melaporkan nol layanan diidentifikasi secara terpisah dari node yang tidak melaporkan inventarisnya. Cakupan per-node yang tidak lengkap mengembalikan kode keluar bukan nol (*nonzero exit code*) dan mempertahankan baris dari node yang merespons. Jika controller tidak dapat me-resolve stack yang diminta, perintah akan melaporkan kegagalan tersebut.

Penyiapan yang gagal dicoba ulang dengan backoff terbatas selama kesehatan native mengizinkannya. Ini tidak memulai ulang container yang sehat. Identitas container baru, waktu mulai ulang, atau deklarasi penyiapan yang berubah akan membatalkan konfirmasi sebelumnya. Serah terima (*handoff*) backend mempertahankan hasil pengamatan; polling native tidak dapat menghapus penyiapan yang gagal. Backend yang lebih lama tidak menegakkan diagnostik penyiapan baru ini setelah rollback.

Hook preset kustom harus idempoten dan melempar error pada setiap kegagalan langkah yang diwajibkan. Ekstensi PostgreSQL harus ada di dalam image yang dipilih. Percobaan ulang penyiapan MinIO memulihkan `anonymous=none` bahkan untuk bucket yang dibuat oleh konfigurasi lama. Error penyiapan menggunakan diagnostik Titan dan menyunting (*redact*) kredensial layanan yang diketahui sebelum membatasi panjang teks. Hasil kesiapan infrastruktur tidak membuktikan migrasi skema aplikasi, layanan eksternal, atau kesehatan aplikasi end-to-end; hal-hal tersebut memiliki pemeriksaan terpisah.

Pemeriksaan regresi native `node test/runtime/preset-readiness.mjs dist` (dari `apps/omnitron` setelah build) memerlukan image preset PostgreSQL dan MinIO yang sudah di-cache. Pemeriksaan ini hanya membuat container privat tanpa jaringan atau port yang dipublikasikan, dengan CPU/memori terbatas dan data berbasis memori, serta menghapus container yang persis sama tersebut setelahnya.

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

- **Shorthand preset** — `{ preset: 'postgres', config?: {...} }`. Registri preset mengekspansinya menjadi `IServiceRequirement` lengkap.
- **Kebutuhan lengkap** — objek `IServiceRequirement` langsung untuk layanan kustom.

### Preset bawaan {#built-in-presets}

| Preset | Tipe | Port default | Catatan |
| ------ | ---- | ------------ | ------- |
| `postgres` | database | `5432` | Ekstensi, database, dan versi dapat dikonfigurasi |
| `redis` | cache | `6379` | Kebijakan maxmemory dapat dikonfigurasi |
| `minio` | storage | `9000` (API), `9001` (console) | Bucket, kuota, publik/privat |
| `openresty` | gateway | `8080` | Me-mount `configDir`, Lua dapat dimuat ulang tanpa henti (*hot-reloadable*) |
| `tor` | daemon | dapat dikonfigurasi | Dukungan hidden service |

Preset memiliki versi: menaikkan versi omnitron dapat mengubah default preset, tetapi setiap proyek mengunci (*pin*) konfigurasi ekosistemnya sendiri.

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

Masih berfungsi untuk kompatibilitas mundur, tetapi map `services: { ... }` terpadu adalah bentuk kanonis untuk ke depannya.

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

Resolver menggabungkan ini dengan deklarasi tingkat ekosistem dan menghasilkan injeksi env per aplikasi.

### Boolean shorthand {#shorthand-booleans}

| Deklarasi | Efek |
| --------- | ---- |
| `"database": true` | Otomatis membuat satu database untuk aplikasi ini di Postgres bersama; menyuntikkan `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Petunjuk dialek (arsitektur preset mendukung alternatif; saat ini hanya `postgres` yang tersedia sebagai bawaan) |
| `"redis": true` | Otomatis menetapkan indeks DB Redis di container Redis bersama; menyuntikkan `REDIS_URL` |
| `"s3": true` | Bucket default di MinIO bersama (dibangun dari Dockerfile MinIO bawaan kecuali di-pin melalui `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket bernama dengan kuota |

`database.dedicated` dan `redis.dedicated` ada pada antarmuka TypeScript untuk kompatibilitas masa depan tetapi **tidak dibaca** oleh resolver — setiap aplikasi dalam sebuah stack berbagi satu container PostgreSQL (database terpisah) dan satu container Redis (indeks DB terpisah). Gunakan stack terpisah atau host `serviceOverrides.external` eksplisit ketika aplikasi memerlukan server yang terisolasi.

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

### Templating variabel env {#env-variable-templating}

Nilai `env` mendukung tiga placeholder template:

| Template | Di-resolve menjadi |
| -------- | ------------------ |
| `${host}` | Hostname / IP hasil resolusi provisioner |
| `${port:<name>}` | Port hasil resolusi untuk port bernama tersebut |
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

`networkMode` memungkinkan satu deklarasi melakukan penyediaan secara berbeda per lingkungan:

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

Tetapkan `networkMode` di tingkat stack atau melalui variabel env; resolver memilih varian yang cocok.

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

**Infrastructure gate** (`infrastructure-gate.ts`) memblokir start aplikasi hingga setiap layanan `critical: true` sehat. Layanan non-kritis bersifat *best-effort*.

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — menonaktifkan penyediaan, mengarahkan ke server yang sudah ada.
- `docker: { ... }` — menimpa (*override*) konfigurasi Docker.
- `bareMetal: { ... }` — menimpa konfigurasi bare-metal.
- `startupTimeout?: number` — menimpa batas waktu kesiapan startup (ms).
- `disabled: true` — melewati layanan ini sepenuhnya untuk stack ini.

Override juga dapat dilingkupi per aplikasi menggunakan key `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Penyedia Docker {#docker-provider}

Docker adalah penyedia bawaan untuk stack `dev` / `test`. Penyedia ini:

1. Mengunduh image (jika belum tersedia secara lokal).
2. Membuat jaringan kontainer jika belum ada.
3. Menjalankan kontainer dengan port / volume / env yang dideklarasikan.
4. Memeriksa healthcheck Docker secara berkala hingga sehat (atau mencapai `startupTimeout`).
5. Melaporkan `ContainerState` ke resolver.

Siklus hidup kontainer direkonsiliasi — penyedia secara berkala
memverifikasi bahwa layanan yang dideklarasikan sesuai dengan kontainer yang sedang berjalan.
Kontainer yang menyimpang akan dimulai ulang; kontainer yatim (orphaned) akan dihapus.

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

Ukuran memori menggunakan unit biner Docker. Batas atau reservasi RAM yang bernilai
positif minimal harus 6 MiB; reservasi tidak boleh melebihi batas keras (hard limit) yang bukan nol.
Reservasi merupakan target lunak (soft target), bukan batas keras. Nilai memori atau CPU nol menghapus batas
tersebut; ini tidak mengonfigurasi swap. Nilai CPU harus berhingga, non-negatif, dan
dapat direpresentasikan secara tepat dalam nano CPU. Ukuran memori bersama (shared memory) bernilai nol akan memilih
bawaan Docker. `docker.shmSize` tingkat atas, jika ada, menimpa
`docker.resources.shmSize`.

Validasi dijalankan sebelum membuat jaringan, volume, atau kontainer. Setelah pembuatan,
Omnitron memeriksa `HostConfig` Docker yang sebenarnya, termasuk penimpaan kuota CPU;
label spesifikasi yang diinginkan saja bukan bukti bahwa batas tersebut diberlakukan. Pengamatan
yang sama berpartisipasi dalam rekonsiliasi infrastruktur dan adopsi handoff.

**Deployment yang sudah ada:** versi sebelumnya dapat menyimpan deklarasi sumber daya
tanpa meneruskannya ke Docker. Rekonsiliasi sekarang melaporkan kontainer tersebut sebagai
perlu dibuat ulang, termasuk layanan stateful. Periksa rencana, named
volume, pin image, dan batas aktual sebelum jendela pemeliharaan. Handoff backend
harus menolak infrastruktur yang tidak cocok alih-alih menerimanya secara diam-diam;
ID kontainer pengganti diharapkan muncul ketika pembuatan ulang diperlukan.
Named volume yang sudah ada digunakan kembali, tetapi penggantian kontainer akan mengganggu layanan.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Named volume dibuat sesuai permintaan dan tetap bertahan melewati
restart kontainer. Bind mount membaca langsung dari path host apa adanya.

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

Untuk host eksternal yang tidak Anda kelola, sebaiknya gunakan
`serviceOverride` stack dengan `external: { host, ports }` (lihat di bawah) —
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
— konfigurasi bare-metal menjelaskan instalasi + tata letak di disk.
Endpoint eksternal aktif dihubungkan melalui `serviceOverrides.external`.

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

Repositori HTTPS opsional memilih saluran biner `<VERSION_CODENAME>/main`-nya. Konfigurasikan pada node dengan kunci `Signed-By` yang terlingkup. Tanpa repositori, kebijakan APT host akan memilih kandidatnya. Dependensi systemd seperti `Requires=tor@default.service` mengatur urutan layanan dan tidak membawa batasan versi paket.

`omnitron infra inspect <project>/<stack>` membaca indeks lokal dan melaporkan versi terpasang serta kandidat, penahanan paket (package hold), dan ketidakcocokan sumber. Administrator dapat membaca bukti yang sama di bawah **Stacks → Diagnose → Inspect hosts** di Console. Provisi stack menyegarkan daftar paket di direktori status APT privat `0700` tanpa hak istimewa sebelum menyelesaikan versi. Pratinjau mencantumkan setiap dependensi transitif baru. Provisi memeriksa pilihan tersebut lagi dan menolak penghapusan, penurunan versi (downgrade), perubahan pada paket terpasang lainnya, atau set dependensi yang berubah. Skrip pengelola paket dapat memulai ulang layanan, jadi tinjau pemutakhiran aktif dalam jendela pemeliharaan. Pemeriksaan paket berjalan saat inspeksi dan provisi. Konfigurasikan pemeliharaan patch terjadwal pada host ketika Anda memerlukan pembaruan di antara deployment.

Untuk layanan bare-metal yang dikirimkan sebagai arsip terverifikasi alih-alih paket distribusi, deklarasikan `binaryRelease` (`name`, `version`, `executables`, dan `archives[arch]` per arsitektur dengan `url`, `sha256`, serta `directory` opsional). Provisi memverifikasi digest arsip dan mengekstrak file eksekusi di bawah `/opt/omnitron/binaries/<name>/<version>` menggunakan pemverifikasi Python 3.9+ milik host.

Preset Docker `tor` memiliki siklus hidup paket yang terpisah. Entrypoint Alpine 3.24-nya menyelesaikan Tor dari cabang stabil saat startup, termasuk ketika kontainer sudah memiliki paket yang terpasang. Proses yang berjalan tetap mempertahankan biner mereka saat ini hingga dimulai ulang. Periksa proxy sistem dan onion gateway secara independen.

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

`omnitron infra status` / `omnitron infra ps` mencetak informasi ini.

Status kesehatan adalah probe Docker saat ini hanya ketika kontainer berstatus `running`. Kontainer yang dihentikan,
dijeda, atau sedang dimulai ulang melaporkan status siklus hidupnya dan `health: none`;
probe Docker yang tersimpan dari eksekusi sebelumnya tidak digunakan kembali sebagai putusan saat ini.
`startedAt` dan `healthCheck` (`{ completedAt, exitCode }`) diisi pada
`IStackInfraStatus['services'][name]` hanya ketika kontainer berstatus `running`,
`exitCode` adalah bilangan bulat yang aman, dan perbandingan presisi nanodetik memastikan
`completedAt >= startedAt` — probe dari inkarnasi kontainer sebelumnya
dibuang meskipun berada dalam milidetik yang sama. `healthCheck` adalah metadata diagnostik
untuk probe native terakhir yang selesai (berbeda dari `health` agregat, dan nilainya dapat
berulang di seluruh pemeriksaan berkala selama belum ada probe baru yang selesai). Penerimaan
preservasi dan `doctor` (`infra.health-probe`) mewajibkan probe native yang segar:
string agregat `healthy` milik Docker tidak lagi memadai jika probe selesai terbaru
untuk `(containerId, startedAt)` saat ini tidak ada, usang (lebih lama dari
60 detik secara bawaan atau `interval + timeout`), atau gagal (`exitCode !== 0` atau
`failingStreak > 0`); pemeriksaan awal preservasi melaporkan `probe-pending` ketika probe
yang usang atau gagal berada pada generasi kontainer yang tidak berubah dan seharusnya sehat
(memungkinkan penerimaan pasca-mulai untuk menunggu dalam batas waktu pengamatannya) dan
memblokir dengan `probe-unverified` ketika bukti probe tidak dapat dipastikan.
Kegagalan keluar (exit failure), OOM kill, dan alasannya tetap tersedia di `error`. Pembacaan yang sama
menjadi masukan bagi CLI, Console (**Not ready**), dan topologi.

Setelah restart daemon Docker lokal, kontainer `always`/`unless-stopped` yang dipertahankan
dan keluar dengan kode `255` akan dipulihkan secara otomatis ketika kontainer rekannya dimulai ulang
dalam dua menit, dan gateway checkout yang dimuat ulang akan memverifikasi pohon yang terpasang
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

Rekonsiler berjalan setiap 30 detik, serta saat diminta (`omnitron infra up` /
`infra down`).

### Menerapkan deklarasi yang berubah {#applying-changed-declarations}

Setelah membaca ulang konfigurasi proyek, memulai stack yang dihentikan atau gagal akan
menyelesaikan ulang deklarasi infrastruktur saat ini. Manajer lokal dan
node penerima menerapkan rencana ini melalui jalur provisioning yang sama. Observer yang sudah ada
digunakan kembali; deklarasi pertamanya bukanlah cache permanen. Memulai
stack yang sudah berjalan tetap bersifat idempoten dan tidak men-deploy perubahan konfigurasi.

Perubahan pada image, environment, mount, command, atau pemeriksaan kesehatan native akan melalui
rekonsiliasi spesifikasi normal. Hanya kontainer yang terdampak yang dibuat ulang;
layanan yang tidak berubah mempertahankan identitas native mereka. Named volume tetap di tempatnya.
Mengubah penyiapan database atau bucket membatalkan hasil kesiapan sebelumnya meskipun
spesifikasi kontainer tidak berubah, dan penyiapan yang diperlukan harus berhasil kembali.
Penggantian kontainer dapat mengganggu layanan yang terdampak: rencanakan gangguan tersebut
dan verifikasi kompatibilitas data/skema sebelum menerapkan deklarasi yang berubah.

Kandidat lengkap diselesaikan sebelum menggantikan definisi sebelumnya.
Sapuan kesehatan sebelumnya, rekonsiliasi native, dan pembersihan endpoint selesai dikosongkan terlebih dahulu.
Provisioning bersamaan, penghentian, penyegaran kepemilikan, atau serah terima backend tidak dapat secara diam-diam
menyetujui operasi yang berkonflik untuk stack yang sama. Percobaan ulang yang gagal mempertahankan
observer dan status yang diinginkan yang telah diterima untuk diagnosis dan percobaan ulang. Resolusi yang tidak valid
membiarkan definisi sebelumnya tetap utuh.

Menghapus deklarasi akan melepaskan observer-nya; ini **tidak** menghapus
kontainer tersebut atau datanya. Penghapusan eksplisit tetap memerlukan jalur penghentian yang ditinjau
secara normal untuk sumber daya yang dimiliki oleh stack. Penyegaran kepemilikan khusus pemantauan juga
tetap terpisah: hal ini tidak dapat mengubah spesifikasi kontainer yang dipertahankan.

Jalankan `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
dari `apps/omnitron` setelah melakukan build untuk menguji rekonfigurasi native, percobaan ulang
idempoten, dan penghentian/mulai yang ditinjau dengan sentinel volume yang dipertahankan. Fixture ini menggunakan
dua kontainer terisolasi dari `alpine:3.24` yang di-cache, tidak memublikasikan port apa pun, dan hanya menghapus
kontainernya sendiri serta volume sementara setelah verifikasi.

### Kontainer yang Anda hentikan kembali berjalan {#a-container-you-stopped-comes-back}

Ini adalah cabang yang paling sering ditemui operator pertama kali dan mudah disalahartikan sebagai
hal lain. **Layanan yang dideklarasikan tetapi tidak berjalan akan dimulai kembali
dalam satu tick** — hingga 30 detik setelah Anda menghentikannya, `docker stop`
terlihat seperti dibatalkan. Daemon mencatat log `Service not running — auto-restarting`.

Hal ini penting diketahui sebelum Anda mencoba mereproduksi gangguan terhadap
infrastruktur: `docker stop sample-dev-redis` hanya bertahan hingga tick
rekonsiliasi berikutnya, bukan menahan layanan tetap mati. `RestartCount` milik kontainer itu sendiri
tetap `0` — bukan Docker yang melakukannya — sementara `StartedAt` berubah, yang merupakan cara Anda
membedakannya dari kebijakan restart Docker. Untuk menahan layanan tetap mati, hentikan layanan
melalui `omnitron infra down` (yang merupakan maksud yang dideklarasikan, bukan drift yang
dikoreksi rekonsiler), atau jalankan kontainer sekali pakai yang tidak dikelola oleh daemon.

### Kapan ia berhenti mencoba {#when-it-stops-trying}

Restart yang gagal memasuki exponential backoff: 30 detik, berlipat ganda hingga batas atas
15 menit. Pemulihan kontainer **unhealthy** yang sedang berjalan menggunakan jeda yang sama
dan menghitung setiap upaya pembuatan ulang, termasuk pembuatan yang berhasil namun kontainer barunya
belum menjadi sehat. Status `starting`, kesehatan tidak diketahui, dan panggilan create yang berhasil
tidak membuktikan pemulihan. Kontainer berjalan yang teramati sebagai `healthy`
(atau tidak mendeklarasikan probe native), tanpa penyiapan wajib yang gagal, akan menghapus jeda tersebut.
Backoff tetap terlihat di log diagnostik daemon.

Pemulihan unhealthy memerlukan semua hal berikut:

- Probe Docker berbeda yang telah selesai dan gagal untuk ID kontainer penuh dan
  `StartedAt` yang sama; membaca ulang satu hasil yang di-cache tidak dihitung sebagai kegagalan lain.
- Setidaknya 60 detik sejak pengamatan valid pertama atas inkarnasi unhealthy tersebut,
  dengan kegagalan baru pada atau setelah tenggat waktu.
- Probe terakhir tidak lebih lama dari 60 detik, tidak bertanggal di masa depan atau sebelum
  waktu mulai kontainer saat ini. Bukti native yang hilang atau tidak valid membiarkan
  kontainer tetap di tempatnya dan mencatat log mengapa pemulihan menunggu.
- Jeda percobaan ulang yang telah kedaluwarsa dan inspeksi native terbaru segera sebelum
  penghapusan. Kontainer yang pulih, di-restart, atau diganti membatalkan keputusan tersebut.

Status `restarting` milik Docker sendiri diserahkan ke kebijakan restart native-nya. Pemulihan
kesehatan otomatis dan provisioning biasa menggunakan kunci mutasi per-kontainer yang sama,
dan keduanya selesai dikosongkan sebelum kepemilikan pemantauan diserahterimakan. Hanya ID native yang persis
dengan label alokasi Omnitron yang cocok yang dapat dihapus. Output perintah probe
dikecualikan dari `healthCheck`; metadata hanya berisi waktu penyelesaian
dan kode keluar, sehingga output perintah tidak dapat bocor melalui bidang diagnostik ini.

Serah terima backend mempertahankan bukti kegagalan native dan jeda percobaan ulang. Mengimpor
snapshot yang lebih lama memulai jendela konfirmasi baru: jumlah polling historis tidak dapat
membuktikan kegagalan yang berbeda. Rollback ke backend yang lebih lama mengembalikan kebijakan
pemulihan versi tersebut; hal ini tidak mempertahankan jaminan keamanan yang lebih baru.

Untuk memverifikasi stempel waktu probe nyata Docker dan masa tenggang yang berlalu, jalankan
`node test/runtime/native-health-recovery.mjs dist` dari `apps/omnitron` setelah
melakukan build. Pengujian ini menggunakan image `alpine:3.24` yang di-cache dalam satu kontainer sekali pakai dengan
0,25 CPU, memori 32 MiB, tanpa jaringan, port, atau volume. Pengujian mengamati kegagalan
dan pemulihan aktual setidaknya selama 60 detik, lalu hanya menghapus kontainernya sendiri.

## Pembersih endpoint phantom {#phantom-endpoint-janitor}

Aplikasi yang crash atau dihapus meninggalkan injeksi env usang
di penyimpanan status. Janitor phantom menyapu hal-hal ini:

- Endpoint yang hanya dirujuk oleh aplikasi yang telah dihapus → ditandai sebagai phantom.
- Endpoint phantom yang lebih tua dari jendela retensi dihapus
  dari penyimpanan status.
- Kontainer Docker yang mendasarinya tidak dihapus kecuali diminta secara
  eksplisit (operator mungkin ingin menyimpan datanya).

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
`{ secret: 'X' }` merujuk pada sebuah kunci di penyimpanan secret terenkripsi
milik daemon (`omnitron secret set X ...`). Secret di-resolve
**pada waktu injeksi** — tidak pernah ditulis ke disk.

## Pemeriksaan kesehatan per layanan {#health-checks-per-service}

Pemeriksaan kesehatan adalah satu pasangan `{ type, target }` terdiskriminasi tunggal,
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

Empat tipe probe — `http`, `tcp`, `command`, dan `jsonrpc` (untuk daemon JSON-RPC 2.0
dan node RPC). Gerbang infrastruktur menggunakan ini untuk memutuskan kapan harus
melepaskan gerbang mulai bagi aplikasi yang bergantung padanya.

### Probe JSON-RPC terbatas dan akun probe privat {#bounded-jsonrpc-probes}

Pemeriksaan kesehatan JSON-RPC mempertahankan perintah `CMD-SHELL` dan
`containerSpecHash` yang sudah ada kecuali Anda mengaktifkan `boundedProbe: true` (`docker.healthCheck`
eksplisit selalu diutamakan). Mengubah `boundedProbe` akan mengubah
pemeriksaan kesehatan Docker yang bersifat immutable dan memerlukan penggantian kontainer yang ditinjau di
kedua arah (`--infrastructure preserve` menolak ketidakcocokan spesifikasi):

- **Batas waktu teranggarkan & flag `curl` yang aman:** Memerlukan `timeout` Docker luar `>= 2ms`
  (bawaan `'10s'`). Omnitron menganggarkan total waktu transfer sebesar 80% dari timeout
  Docker dan timeout koneksi sebesar setengahnya hingga `2s` (min `1ms`; misalnya, `10s`
  → koneksi `2s`, `--max-time` `8s`) serta menjalankan `curl -q -sf --globoff --noproxy '*'`
  (menonaktifkan `.curlrc`, proxy, dan URL globbing). Tanpa `requireResult`, ia
  mengganti shell luar dengan `exec curl ... --output /dev/null`.
- **Validasi JSON-RPC 2.0 ketat (`requireResult: true`):** Memerlukan
  `boundedProbe: true`, `curl` 8.4+, dan `jq` di dalam kontainer. Membatasi ukuran
  respons pada `--max-filesize 65536` (64 KiB) dan memverifikasi kode keluar curl `0`, HTTP `200`,
  serta satu objek JSON-RPC 2.0 (`jsonrpc == "2.0"`, `id == "health"`, tidak ada
  bidang `error`, `has("result")`, `.result != null` — `false` dan `0` adalah valid —
  dan angka finite). Tidak adanya `jq` menggagalkan probe; isi respons dan error parsing
  dibuang agar output probe tidak dapat bocor.
- **Profil streaming ketat (`resultProfile: 'strict-v1'`):** Penguatan opsional yang
  memerlukan `boundedProbe: true`, `requireResult: true`, `timeout` Docker luar
  `>= 1s`, POSIX `/bin/sh`, `curl` 8.4+, `jq` 1.7+ (`--stream`), GNU
  coreutils `timeout` (pensinyalan grup proses tanpa `--foreground`), dan init
  kontainer yang menuai proses turunan yang keluar. `curl` menerima 70% dari
  timeout Docker (`--max-filesize 65536`), pengawas `LC_ALL=C timeout
  --signal=KILL` independen pada 80% menghentikan seluruh grup proses (termasuk
  parser `jq` yang macet), dan `jq -ne --stream` menolak bidang envelope tingkat atas
  yang duplikat (termasuk ejaan ter-escape dan nilai objek yang terpisah),
  kedalaman bersarang `> 64`, serta angka non-finite/NaN sebelum `jq` dapat meringkasnya.
  Menghilangkan `resultProfile` mempertahankan perintah yang dihasilkan yang sudah ada
  byte demi byte.
- **Kredensial probe yang disediakan vault (`probeNetrcFile` / `probeNetrcAuth`):**
  Sediakan atau rotasikan kredensial dengan
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  yang menulis `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` di dalam
  direktori `0700`). Mount **direktori induknya** secara read-only (`readonly: true`,
  jangan pernah melakukan bind file secara langsung, yang mengunci inode lama saat rotasi atomik) di
  `docker.volumes`, lalu atur `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`, dan hilangkan `auth`
  inline. Daemon yang diautentikasi cookie memerlukan `command` kustom atau `docker.healthCheck`.

## Integrasi API gateway {#api-gateway-integration}

Ketika `gateway` dikonfigurasi (preset atau kustom), Omnitron
mewujudkan konfigurasi OpenResty dari `configDir` Anda ditambah
peta upstream yang dibuat otomatis (dirender oleh `gateway-render.ts` dan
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

Ini berarti proses aplikasi Anda dapat berpindah port dan konfigurasi nginx yang ditulis
operator tidak berubah — peta upstream yang dihasilkan
selalu menunjuk ke lokasi saat ini. Atur `GATEWAY_UPSTREAM_TRANSPORT=unix`
saat melakukan perutean ke soket domain Unix lokal; Omnitron hanya membuka aturan
firewall TCP host kondisional ketika upstream TCP memerlukannya.

## Ingress publik milik host {#host-owned-public-ingress}

Untuk host Linux produksi multi-penyewa, `OmnitronInfra` memiliki satu kontainer
OpenResty publik secara independen dari stack aplikasi dan restart daemon.
Kontainer ini membawa label `omnitron.host-ingress.*` khusus dan sengaja tidak
menyertakan label `omnitron.managed`, proyek, maupun stack sehingga pembongkaran
stack dan `infra down` biasa tidak pernah memilihnya. State dan snapshot
sertifikat privat yang imutabel disimpan di `~/.omnitron/host-ingress` (cadangkan
dengan izin akses yang ketat); publikasi menggunakan `--pull never` terhadap
image yang disematkan melalui digest `@sha256:...`, lock `flock` Linux, serta
batas kontainer yang terukur (`1` worker, `1` CPU, RAM `256 MiB`, `64` PID,
tmpfs `64 MiB`).

Konfigurasikan host sekali saja (pengaturan bersifat imutabel setelah
konfigurasi; listener kontrol hanya mengikat ke `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` menentukan `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot`, dan `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
atau `{ "mode": "direct", "trustedCidrs": [] }`). Host HTTP yang tidak dikenal
dan TLS SNI yang tidak dikenal akan ditolak.

Aplikasi memublikasikan rute melalui generasi compare-and-swap yang dikunci oleh
tuple pemilik lengkap `(project, stack, app)` (`expectedGeneration: null` hanya
pada publikasi pertama; upstream dibatasi pada literal `127.0.0.1` atau `::1`;
`maxBodyBytes` default-nya `16 MiB` dengan batas `1–128 MiB`):

| Perintah | Efek |
| ------- | ------ |
| `omnitron --json infra ingress status` | Status baca-saja: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Pemeriksaan penerimaan baca-saja (kepemilikan, port yang dicadangkan, skema, kecocokan SAN/kunci sertifikat; melaporkan `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging imutabel + `nginx -t` nyata tanpa mengubah `current` (`nativeConfigValidated: true`, mengembalikan `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Publikasi symlink atomik + konfirmasi generasi loopback (mendukung `preparedOwnerRevision` dan `takeover` legacy awal) |
| `omnitron --json infra ingress remove <manifest>` | Menghapus satu pemilik `(project, stack, app)` sambil menjaga penyewa lain tetap utuh |
| `omnitron --json infra ingress restore <manifest>` | Mengembalikan satu pemilik ke `fromGeneration` yang dijaga oleh `expectedGeneration` + `expectedOwnerRevision` tanpa memengaruhi penyewa lain |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Mengembalikan serah terima origin legacy sequence-1 awal sebelum penyewa kedua bergabung |
| `omnitron --json infra ingress recover` | Menyelesaikan atau mengembalikan publikasi atau jurnal takeover yang terputus setelah crash |

Untuk menempatkan satu penyewa ke mode pemeliharaan selama deployment tanpa
mengganggu penyewa lain, pertahankan domain, TLS, dan `reservedPorts`-nya lalu
ganti lokasinya dengan `[{ "path": "/", "deny": 503 }]` (menyajikan `503`,
`Retry-After: 60`, `Cache-Control: no-store`). Untuk migrasi awal dari origin
host-network milik aplikasi, sertakan deskriptor `takeover` (`containerId`,
`containerName`, `expectedLabels`, dan probe DER leaf `certificateSha256` yang
disematkan) pada `validate`/`apply` pertama;
`stack start --infrastructure preserve --dry-run` melacak pendahulu yang
terverifikasi di bawah `retainedIngress`. Perintah `stack stop` penuh kini dapat
menyelesaikan penghapusan proyek asal setelah rutenya ditarik, memverifikasi
generasi penayangan yang lebih baru, proxy host aktif, dan identitas pendahulu
yang dipensiunkan sambil memblokir pembuatan ulang otomatis selama penghentian
yang belum selesai. Lihat [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-INGRESS.md).

## Root penyimpanan dan reservasi batch {#storage-roots-and-batch-reservations}

Job jangka panjang yang memperbesar volume lokal atau penyimpanan objek MinIO dapat mengoordinasikan kapasitas melalui reservasi SQLite milik controller alih-alih berebut ruang disk yang tersedia. Simpan identitas filesystem lokal instans (`device` + `inode`) untuk citra VM, backing storage, dan direktori scratch menggunakan `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (nilai awal dapat diisi melalui `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT`, dan `OMNITRON_STORAGE_SCRATCH_ROOT`, disimpan di bawah `SavedDaemonConfig.storageRoots` dan tidak pernah diekspos dalam pengaturan daemon RPC). Pada master daemon terkelola yang mengonfigurasi root penyimpanan virtual, root yang sama ini juga mengaktifkan [perlindungan cadangan metrik controller](./observability.md#metric-persistence-and-confirmation).

Tiga subpath publik mengekspos helper admisi, anggaran, dan attachment worker tepercaya bersama:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`, serta tipe
  `StorageDeclineOptions`, `StorageRecoveryOptions`, `StorageJobKey`,
  `StorageRecovery`, `StorageObligation`) — mereservasi pertumbuhan puncak di
  seluruh perangkat bersama, batas per-mount, dan root VM/backing/scratch
  (memperhitungkan pertumbuhan `2x` pada `minio-data`), mengirimkan setiap batch
  terhadap observasi baru (`OmnitronInfra.observeStorage`, `reserveStorage`,
  `submitStorage`, `settleStorage`), serta menjaga tiket yang masih tertunda
  tetap tersimpan di seluruh restart controller. Teruskan
  `observedSettlement: true` pada `StorageBatch` untuk mewajibkan kesetaraan
  tiket persis pada `submitStorage`/`settleStorage` dan observasi pasca-penulisan
  baru (`settleStorage({ ticket, outcome, snapshot })`) yang cocok dengan pemilik
  dan topologi saat ini sebelum melepaskan kapasitas (jika controller lama tidak
  menyertakan `observedSettlement: true` pada lease yang dikembalikan,
  `runStorageBatch` membatalkan reservasi yang belum dikirimkan dan mengembalikan
  `{ state: 'reconcile', batch }` alih-alih melakukan fallback ke penulisan tanpa
  perlindungan). Batch berversi mengirimkan `jobVersion` 64-hex dan
  `withdrawalDigest` pada `reserveStorage` (mewajibkan
  `snapshot.readyDecline === true` saat `withdrawalDigest` disetel) serta
  memverifikasi `outstandingVersionDigest`, `withdrawalDigest`, dan
  `outstandingTopology` melalui `storageStatus` setelah `reserveStorage` maupun
  `submitStorage` sebelum mengklaim/mengeksekusi atau menyelesaikan; ketika
  `withdrawalDigest` disetel, penolakan kapasitas (`paused_capacity` termasuk
  `insufficient` / `expired`), ketiadaan `observedSettlement: true` pada lease
  yang dikembalikan, atau kedaluwarsa tiket pra-dispatch mempertahankan
  reservasi dan mengembalikan `{ state: 'reconcile', batch }` hingga
  `declineReady` memverifikasi penarikan dan menaikkan revisi.
  Sebelum persiapan restart runtime, penahanan rollback, atau serah terima
  backend, `OmnitronDaemon` memanggil `StorageAdmission.assertDrained()` dan
  menolak serah terima selama masih ada penahanan penyimpanan yang belum
  diselesaikan. Setelah balasan yang hilang, lakukan rekonsiliasi melalui
  `OmnitronInfra.storageStatus` sebelum menyelesaikan atau mengirimkan ulang.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — menghitung cadangan
  per filesystem (1/64 kapasitas yang dibatasi antara 1–8 GiB) dan headroom
  penulisan MinIO (batas bawah 1% ditambah 1 GiB untuk bagian berukuran tidak
  diketahui atau `2x` untuk bagian berukuran diketahui), serta mengekspos
  `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`) yang dipancarkan oleh
  `omnitron --json backend install` ketika pemeriksaan cadangan menolak sebelum
  membuat salinan. Console **Containers → Check space** dan
  `omnitron doctor --volumes-only` membaca margin yang sama ini.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — memunculkan
  `BootstrapProcess` terinstal instans-tunggal khusus yang **baru** di dalam
  proses pemilik tepercaya dan melampirkan satu `StorageExecutor` klaim-tunggal
  ke instans Titan terinstal tanpa bergabung dengan worker yang ada atau
  menemukan executor dari ekspor worker maupun konfigurasi. Memvalidasi objek
  opsi 9-kunci yang ketat (`bootstrapPath` sebagai entri aktif asli,
  `processName`, `definitionName` opsional saat alias rilis berbeda dari
  `defineSystem().name`, konstruktor `root` persis, `InstalledRuntimeContext`
  yang terverifikasi langsung dengan `entry.mode === 'bootstrap'`, `executor`
  klaim-tunggal, `approval` non-nullish, `recoveryId` opsional, dan pemeriksaan
  keaktifan/lease `current()` yang dipanggil pada setiap batas startup). Menolak
  standby, `requestOnly`, `activation: 'after-ready'`, `portOffset`,
  `bundledModulePath`, pool multi-instans, atau hook `afterCreate` yang hilang.
  Menjalankan `executor.prepareAttachment(app, root, approval, recoveryId)`
  sebelum `afterCreate(app, ModuleClass)`, selalu memanggil `cancel()` di dalam
  `finally` dan menunggu `attached` ketika `{ staged: true }`, mempertahankan
  executor tetap terbuka hanya saat `attached === true` terkonfirmasi, serta
  menjamin teardown penutupan-tunggal idempoten saat penolakan, kegagalan, atau
  `shutdown()`.

### Job penyimpanan tepercaya dan jurnal lokal terbatas {#trusted-storage-jobs}

Untuk scheduler tepercaya yang harus bertahan dari crash worker tanpa
mengeksekusi ganda atau melepaskan kapasitas tereservasi secara prematur,
pasangkan `openStorageJournal` dengan `bindStorageJob` (lihat
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/docs/storage-jobs.md)):

- **Penyematan kebijakan (`StorageJobPolicy`) & prapemeriksaan cakupan (`doctor --storage-job`)**:
  menyematkan `project`, `stack`, `job`, `expectedOwner`, hingga `32` tujuan
  `(service, role)` unik (`role` berupa `'postgres-data' | 'postgres-wal' |
  'minio-data'`, `containerId` 64-hex, `startedAt`, `mount` absolut, `maxBytes`
  positif), dan `maxScratchBytes` opsional. Setiap penyematan `'postgres-data'`
  memerlukan penyematan `'postgres-wal'` yang cocok untuk `service` yang sama
  (dan sebaliknya). Jalankan `omnitron --json doctor --storage-job <policy.json>`
  (`<= 128 KiB`, dimiliki oleh pemanggil, tanpa tautan atau izin tulis
  grup/publik; saling eksklusif dengan `--compare-volumes`) untuk memverifikasi
  cakupan kebijakan terhadap satu panggilan `OmnitronInfra.observeStorage()`
  tanpa mereservasi ruang atau mengirim penulisan (`data.jobCoverage` dengan
  ordinal tujuan berbasis-1, `'scratch'`, `writeVerified: false`, dan temuan
  `infra.storage-job` pada cakupan yang tidak lengkap).
- **Invarian runtime dan filesystem (`openStorageJournal`)**: memuat
  `node:sqlite` secara lazy dan memerlukan **POSIX + `node:sqlite` dengan
  `enableDefensive` dan `StatementSync.prototype.iterate`** (baseline teruji:
  **Node.js 24.13.0**). Path jurnal harus berupa path kanonis bebas symlink di
  dalam direktori `0700` milik `process.getuid()`, dengan berkas tautan-tunggal
  `0600` (`umask 077` direkomendasikan) dan `integrityKey` 32-byte yang stabil
  disimpan di luar SQLite (dinolkan saat `close()`). Teruskan `create: true`
  **sekali** saat provisi dan hilangkan pada startup biasa. Seluruh metadata dan
  rekaman per-slot diberi padding lebar-tetap dan disegel dengan HMAC-SHA256
  sehingga pembaruan terminal tidak pernah memperbesar basis data saat kapasitas
  penuh dan tidak ada ID bisnis, pemilik, mount, atau hash plaintext yang muncul
  di disk.
- **Kapasitas terbatas (`StorageJournalFullError`)**: `maxEntries` secara default
  adalah `1024` ID sepanjang masa pakai (termasuk entri yang telah diselesaikan
  dan di-rollback). `store.capacity()` melaporkan `{ limit, used, remaining,
  maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — pada `maxEntries =
  1024`, `maxDatabaseBytes` adalah `8.25 MiB` (`(maxEntries + 32) * 8192`),
  `settlementReserveBytes` adalah `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`),
  dan `quotaBytes` adalah `25.75 MiB`. Menghabiskan anggaran ID atau kuota
  filesystem akan melempar `StorageJournalFullError`
  (`code: 'STORAGE_JOURNAL_FULL'`, `reason: 'limit' | 'storage'`).
- **Eksekusi, penarikan, dan pemulihan berpagar**: panggil
  `store.approve(approval)` hanya untuk operasi berwenang yang belum pernah
  terlihat sebelumnya, simpan `StorageJobKey` yang dikembalikan secara
  persisten, lalu jalankan `jobs.run(key.id)`. `run(id)` menggunakan
  `observedSettlement: true`, memverifikasi pemilik saat ini, versi job yang
  tersimpan, bukti penarikan, dan topologi penyimpanan sebelum eksekusi, serta
  mengembalikan `{ state: 'reconcile', batch }` pada setiap hasil yang tidak
  pasti. Setelah restart, buka kembali jurnal tanpa `create: true`, verifikasi
  `store.matchesApproval(reconstructed, savedKey)`, lalu panggil
  `jobs.reconcile(savedKey.id)` — `reconcile` tidak pernah mereservasi,
  mengirimkan, atau mengeksekusi pekerjaan baru dan tidak pernah memanggil
  `approve()`.
  - **`StorageApproval.evidence` & pencarian obligasi/klaim baca-saja**:
    lampirkan `evidence: { proofSha256, review }` opsional (keduanya SHA-256
    64-hex huruf kecil) untuk mengikat persetujuan ke skema `'storage-job/2'`
    (`+192` byte slot tereservasi, wajib persis dalam `matchesApproval`;
    persetujuan lama tetap `'storage-job/1'`). Gunakan
    `store.readObligation(id, authority)` (`authority`: `storageStatus` +
    `observeStorage`) untuk memeriksa `StorageObligation` berbukti yang belum
    terselesaikan (termasuk reservasi kedaluwarsa tetapi masih tertunda) tanpa
    menerbitkan, mengklaim, mengirimkan, atau menyelesaikan, dan
    `store.readClaim(key, approval)` untuk snapshot `{ deadlineMs, dispatched }`
    lokal bahkan setelah pemilik menutup tiket (kedaluwarsa tidak pernah
    menghapus klaim, dan tidak ada satu pun nilai tersebut yang membuktikan
    commit aplikasi).
  - **`store.declineReady(options: StorageDeclineOptions)`**: secara atomik
    mentransisikan entri `'ready'` yang belum diklaim ke `'withdrawn'`
    (`StorageJobEntry['state']`), mengirimkan
    `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })`,
    dan mengembalikan `true` hanya setelah mengonfirmasi controller mencatat
    `declined` pada `revision + 1` tanpa tanda terima aplikasi
    (`StorageJobJournal.withdrawalDigest?` memasok digest bukti). Konfirmasi yang
    hilang menjaga obligasi tetap terbuka.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**: penyelesaian
    darurat sekali-coba untuk job berversi yang telah terbukti ter-commit,
    kedaluwarsa, dan telah dikirimkan setelah kehilangan pemilik yang tidak
    terduga di bawah hibah eksekusi `successor` yang secara ketat lebih baru
    (epoch lebih tinggi dan digest kebijakan root identik). Memerlukan
    `readFence(key)` yang mengembalikan `StorageRecovery` (`outcome:
    'committed'`, `successor`, `fenceDigest` 64-hex), dua observasi baru setelah
    tiket kedaluwarsa di bawah `successor`, topologi penyimpanan yang tidak
    berubah, serta mencatat batas bawah `minimumEpoch` yang tahan lama di dalam
    ledger.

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

Saat memigrasikan stack keluar dari infrastruktur lama milik host (`postgres`,
`minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`)
berjalan melalui soket Unix lokal sebagai protokol kustodian eksplisit
menggunakan penyegelan bilateral Ed25519 + X25519 ECDH-ES/A256GCM:

| Perintah | Efek |
| ------- | ------ |
| `omnitron retained-bindings identity` | Mencetak identitas kunci publik kustodian untuk penyegelan bilateral |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Menyetujui tiket binding lama yang telah ditinjau terhadap digest deklarasi persisnya |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Menyegel atau menerapkan kapsul binding yang telah disetujui ke berkas keluaran baru |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Mencabut tiket binding yang sebelumnya telah disetujui |

## Antarmuka CLI {#cli-surface}

| Perintah | Efek |
| -------- | ---- |
| `omnitron infra up` | Menyediakan seluruh infrastruktur |
| `omnitron infra down` | Menghentikan dan menghapus kontainer mandiri yang dimiliki berdasarkan ID Docker yang teramati. Volume kontainer tersebut tetap dipertahankan. Flag `--volumes` lama akan mengembalikan galat. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventaris host lokal atau kontainer yang teramati serta penyiapan dari stack yang dipilih |
| `omnitron infra logs [service] [-f] [-n N]` | Mengikuti (tail) log kontainer |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Membuka shell PostgreSQL stack lokal atau menjalankan SQL satu kali. Perintah ini mengembalikan status keluar klien. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Membuka shell Redis stack lokal atau mengeksekusi perintah Redis pada basis data yang dipilih. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Meninjau, mengeksekusi, atau memeriksa migrasi untuk stack yang terdaftar (termasuk migrasi rilis lokal yang telah disiapkan dengan `--release --ledger`) atau menjalankan skrip migrasi workspace mandiri sesuai urutan dependensi. Lihat [Migrasi basis data](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Membuat ulang kontainer mandiri yang dimiliki dan menggunakan kembali volume yang sudah ada. |

Ketika beberapa stack memiliki layanan yang sama pada satu host, pilih stack pemiliknya secara eksplisit. CLI akan mencocokkan label proyek dan stack serta membuka kontainer yang diperiksa berdasarkan ID. Basis data aplikasi terlingkup yang tidak ditemukan akan mengakhiri perintah dengan galat. Untuk stack jarak jauh, buka terminal pada nodenya dan jalankan perintah tersebut di sana.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Referensi lengkap: [CLI / Infrastruktur](./cli.md#infrastructure).

## Mode kegagalan {#failure-modes}

| Gejala | Penyebab | Perbaikan |
| ------ | -------- | --------- |
| Aplikasi tertahan di "waiting for infrastructure" | Layanan kritis tidak sehat atau kehabisan waktu (timeout) | Jalankan `omnitron infra status` untuk memeriksa; naikkan `startupTimeout` |
| `omnitron infra up` melaporkan bentrokan port | Dua stack berebut port yang sama | Gunakan `portOffsets` di pengaturan stack |
| Reconciler terus-menerus membuat ulang kontainer | Image berubah tetapi cache usang | Jalankan `docker pull` atau `omnitron infra reset` |
| Variabel lingkungan (env var) bayangan di aplikasi | Deklarasi layanan lama belum dibersihkan | Phantom janitor menanganinya secara otomatis; jalankan ulang setelah jendela retensi berakhir |
| Pemeriksaan kesehatan (health check) lolos tetapi aplikasi tidak dapat terhubung | Firewall jaringan / ketidakcocokan jaringan Docker | Pastikan kontainer berada di jaringan yang tepat; periksa `omnitron infra logs <service>` |

## Anti-pola {#anti-patterns}

- **Menuliskan `DATABASE_URL` secara langsung (hardcode) di kode aplikasi.** Tujuan
  utama subsistem ini adalah menyuntikkannya secara otomatis. Baca melalui `process.env.DATABASE_URL`.
- **Melewatkan `critical: true` pada layanan penting.** Tanpanya,
  aplikasi akan berjalan sebelum basis data siap dan langsung mengalami
  crash. Nilai bawaannya adalah `true`; biarkan tetap demikian.
- **Berbagi satu instance `redis` antara dev dan staging tanpa offset
  DB.** Keyspace akan saling bertabrakan. Gunakan `portOffsets` dan
  `redisDbOffset`.
- **Menggunakan reset kontainer untuk mengosongkan basis data.** Reset tetap mempertahankan volume bernama. Gunakan prosedur pemeliharaan basis data sendiri yang telah ditinjau untuk mengubah isinya.
- **Menyematkan rahasia (secret) di templat env sebagai nilai literal.** Gunakan
  templat `${secret:X}`; daemon akan mendekripsinya saat penyuntikan.
- **Melewati resolver untuk menulis Docker compose secara manual.**
  Ketidaksesuaian (drift) dari `omnitron.config.ts` akan menyebabkan reconciler terus-menerus melakukan pembuatan ulang (thrashing).

## Kesiapan sebelum penyediaan {#readiness-before-provisioning}

Gunakan `omnitron stack diagnose <project> <stack>` atau **Stacks → Diagnose** sebelum
menjalankan sebuah lingkungan. Ini merupakan observasi, bukan eksekusi dry-run dari
hook aplikasi. Perintah ini me-resolve rencana infrastruktur lokal menggunakan resolver
yang sama dengan proses penyediaan, tanpa memesan port atau mendaftarkan pemilik baru.

Kebutuhan basis data dan bucket yang disimpulkan secara otomatis tetap dipertahankan meskipun ada
penimpaan (override) port atau kredensial secara eksplisit. Deklarasi yang saling bertentangan untuk kontainer
yang sama akan menolak rencana tersebut alih-alih memilih spesifikasi aplikasi pertama secara diam-diam.
Preset layanan yang tidak valid akan menggagalkan proses resolusi alih-alih kembali ke rencana lama
yang berbeda. Lihat [Laporan kesiapan Console](./console.md#stacks) untuk cakupan dan
[Kode keluar CLI](./cli.md#stack-management) untuk otomatisasi.

## Lihat juga {#see-also}

- [Konfigurasi](./configuration.md) — tempat `infrastructure: { ... }` berada
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Referensi layanan](./services-reference.md) — metode `OmnitronInfra`
- [Arsitektur](./architecture.md#infrastructure-subsystem) — di mana bagian ini berada
