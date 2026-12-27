---
sidebar_position: 8
id: "id/omnitron/infrastructure"
slug: "/id/docs/omnitron/infrastructure"
title: "Infrastruktur"
description: "Provisi deklaratif untuk Postgres / Redis / S3 / kontainer kustom."
locale: "id"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "17cb9103432824e6"
---

# Infrastruktur {#infrastructure}

Omnitron memperlakukan infrastruktur sebagai **dependensi deklaratif dari
aplikasi Anda**. Sebuah aplikasi mendeklarasikan apa yang dibutuhkannya (basis data Postgres,
instans Redis, daemon blockchain kustom, apa saja). Stack
pemilik memprovisi layanan yang belum tersedia, menyelesaikan parameter koneksi, dan
menyuntikkannya saat aplikasi dimulai. Alokasi node atau stack yang dikelola secara eksternal menggunakan
pengaturan koneksi eksplisit tanpa memprovisi salinan lain dari layanan tersebut.

Gunakan [ruang kerja topologi](./topology.md) untuk memeriksa penempatan dan pengikatan.
Perbaikan lintas node, penempatan yang sadar sumber daya, dan pemulihan data mengikuti
[desain control-plane](./resilient-control-plane.md); memprovisi kontainer saja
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
- `infrastructure-gate.ts` — penghalang kesiapan (memblokir start aplikasi hingga dependensi sehat)
- `phantom-endpoint-janitor.ts` — membersihkan resolusi yang sudah mati
- `presets/` — preset bawaan (postgres, redis, minio, openresty, tor)
- `runtime/` — kontrak runtime penyedia
- `types.ts` — tipe publik
:::

## Dua lapisan deklarasi {#two-layers-of-declaration}

| Lapisan | Yang Anda deklarasikan | Lokasi |
| ------- | ---------------------- | ------ |
| **Ekosistem** | Layanan apa yang ada untuk keseluruhan proyek | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Aplikasi** | Yang dibutuhkan aplikasi spesifik ini | `config/default.json` → `omnitron: { ... }` |

Lapisan ekosistem menyatakan "kami menjalankan Postgres pada port 5432 dengan basis data
berikut"; lapisan aplikasi menyatakan "saya membutuhkan akses ke basis data `main`
dengan variabel lingkungan berikut". Resolver menghubungkan keduanya
bersama.

## Kepemilikan infrastruktur {#infrastructure-ownership}

Penemuan dependensi menjawab apa yang dibutuhkan aplikasi. Hal tersebut tidak memberi setiap
node izin untuk memprovisi dependensi itu atau menjalankan migrasinya. Properti `infrastructureOwnership`
milik stack mendeklarasikan tanggung jawab tersebut:

| Mode | Tanggung jawab |
| --- | --- |
| `stack` (default) | Stack menggabungkan kebutuhan yang ditemukan dengan deklarasi infrastruktur, memprovisi layanan, dan memiliki migrasinya |
| `controller` | Alokasi node lokal yang dihasilkan memulai aplikasi menggunakan pengaturan koneksi yang dipasok controller; `managedOrigin` miliknya mengidentifikasi proyek/stack sumber |
| `external` | Stack memulai aplikasi terhadap layanan yang ada yang dikonfigurasi secara eksplisit; operator eksternal memiliki tanggung jawab provisi dan migrasi |

Alokasi yang dihasilkan menyertakan kedua bidang tersebut bersama-sama:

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
alokasi nodenya tidak boleh menafsirkan ulang kebutuhan aplikasi sebagai kontainer
`sample/deployed` baru, mengganti endpoint basis data/Redis default, atau menjalankan ulang
migrasi. Alokasi yang dihasilkan mempertahankan konfigurasi aplikasi yang telah diselesaikan
dan pengikatan sumber eksplisitnya. Hal ini mengatur tahap provisi dan migrasi
Omnitron; hook startup milik aplikasi tetap mengikuti konfigurasi aplikasi
itu sendiri dan harus mematuhi kebijakan kepemilikan yang sama.

Mode non-pemilik hanya berlaku untuk alokasi aplikasi lokal, bukan stack
remote/klaster milik controller. Mode ini menolak deklarasi infrastruktur tingkat stack dan
`serviceOverrides`, serta mengabaikan default ekosistem milik stack lain;
berikan koneksi aplikasi secara eksplisit. Stack pemilik
masih dapat menggunakan penimpaan eksternal per layanan jika hanya sebagian dependensi
yang bersifat eksternal. Diagnostik kepemilikan membedakan kasus-kasus ini dari daemon Docker
yang tidak tersedia. Kesiapan eksternal tetap **tidak diketahui** hingga keterjangkauan endpoint,
kredensial, dan skema diverifikasi oleh pemeriksaan yang sesuai; melewatkan provisi
bukanlah bukti bahwa basis data sudah siap.

Pembaruan kepemilikan dapat melepaskan pemantau dalam proses yang usang ketika stack menjadi
non-pemilik. Hal ini tidak menghentikan atau menghapus kontainer, mengubah volume, atau menjalankan migrasi.
Alokasi warisan dengan `managedOrigin` tetapi tanpa mode kepemilikan eksplisit akan gagal
secara tertutup hingga dimigrasikan. Konfigurasi hasil generasi lama yang tidak terikat tidak dapat diidentifikasi
dari namanya; konfigurasi tersebut memerlukan pengikatan sumber yang diaudit dan runtime yang kompatibel. Generator baru
tidak memperbaiki node yang sedang berjalan secara retroaktif.

Penghentian pemeliharaan dengan `--keep-infrastructure` juga mempertahankan kebijakan
preservasi yang tahan lama. Start preservasi yang telah ditinjau memeriksa ulang sumber daya asli
yang ada tanpa memprovisi atau menjalankan ulang penyiapan dan migrasi. Start biasa
dan autostart tidak dapat melewati kebijakan tersebut. Ikuti [tinjauan start preservasi](./cli.md#restart-with-preserved-infrastructure)
saat melanjutkan rilis yang dipertahankan; pilih rekonsiliasi yang ditinjau secara terpisah
hanya jika perubahan tersebut memang dimaksudkan.

## Kesiapan mencakup penyiapan layanan yang diwajibkan {#readiness-includes-required-service-setup}

Kontainer yang berjalan, probe kesehatan asli yang berhasil, dan penyiapan layanan yang selesai
adalah fakta yang terpisah. Omnitron menyimpan ketiganya. Preset dengan `postProvision` harus
selesai dengan sukses sebelum infrastruktur menjadi siap. Pembuatan basis data PostgreSQL
dan ekstensi yang diperlukan, serta pembuatan bucket MinIO dengan akses anonim
dinonaktifkan, merupakan penyiapan yang diwajibkan. Keberhasilan parsial tidak mengizinkan stack melaporkan
siap; diagnostik mengidentifikasi deklarasi yang gagal.

Gunakan `omnitron infra status --stack <project>/<stack>` atau `omnitron stack status
<project> <stack>` untuk melihat status dan alasan penyiapan. Console menampilkan bukti yang sama
di Containers dan infrastruktur stack. Kolom kesehatan Docker tetap merupakan hasil
probe asli; kolom tersebut bisa menampilkan `healthy` di samping penyiapan yang gagal. `pending` berarti penyiapan belum
selesai, `ready` mengonfirmasi penyelesaian untuk generasi kontainer yang diamati,
dan `failed` menyertakan alasannya. Pengamatan penyiapan yang tidak ada berstatus **tidak terverifikasi**;
daemon lama atau daftar native-only tidak dapat membuktikan penyiapan berhasil. Saat
daemon lokal tidak tersedia, `infra status` tanpa cakupan memberi label pada data native-only.

Tanpa `--stack`, inventaris mencakup mesin ini. Dengan `--stack example/dev`,
controller menyelesaikan proyek dan stack publik, lalu memilih kontainer lokal
berdasarkan label kepemilikan terdaftarnya. Untuk stack remote atau klaster, jawabannya
berasal dari node-nodenya. Node yang melaporkan nol layanan diidentifikasi secara terpisah
dari node yang tidak melaporkan inventarisnya. Cakupan per node yang tidak lengkap mengembalikan
kode keluar bukan nol dan mempertahankan baris dari node yang merespons. Jika controller
tidak dapat menyelesaikan stack yang diminta, perintah melaporkan kegagalan.

Penyiapan yang gagal dicoba ulang dengan backoff terbatas selama kesehatan asli mengizinkannya. Hal ini
tidak memulai ulang kontainer yang sehat. Identitas kontainer baru, waktu mulai ulang,
atau deklarasi penyiapan yang berubah membatalkan konfirmasi sebelumnya. Serah terima backend
mempertahankan pengamatan; polling asli tidak dapat menghapus penyiapan yang gagal. Backend
yang lebih lama tidak memberlakukan diagnostik penyiapan baru ini setelah rollback.

Hook preset kustom harus idempoten dan melempar galat pada setiap kegagalan langkah yang diwajibkan.
Ekstensi PostgreSQL harus tersedia di citra yang dipilih. Percobaan ulang penyiapan MinIO memulihkan
`anonymous=none` bahkan untuk bucket yang dibuat oleh konfigurasi yang lebih lama. Galat penyiapan
menggunakan diagnostik Titan dan menyensor kredensial layanan yang dikenal sebelum membatasi teks.
Hasil kesiapan infrastruktur tidak membuktikan migrasi skema aplikasi,
layanan eksternal, atau kesehatan aplikasi ujung-ke-ujung; hal-hal tersebut memiliki pemeriksaan terpisah.

Pemeriksaan regresi asli `node test/runtime/preset-readiness.mjs dist` (dari
`apps/omnitron` setelah membangun) memerlukan citra preset PostgreSQL dan MinIO yang di-cache.
Pemeriksaan ini hanya membuat kontainer privat tanpa jaringan atau port yang dipublikasikan, dengan batas
CPU/memori dan data berbasis memori, lalu menghapus kontainer tersebut setelahnya.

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
  preset memperluasnya menjadi `IServiceRequirement` penuh.
- **Kebutuhan penuh** — objek `IServiceRequirement` langsung untuk
  layanan kustom.

### Preset bawaan {#built-in-presets}

| Preset | Tipe | Port default | Catatan |
| ------ | ---- | ------------ | ------- |
| `postgres` | database | `5432` | Ekstensi, basis data, dan versi dapat dikonfigurasi |
| `redis` | cache | `6379` | Kebijakan maxmemory dapat dikonfigurasi |
| `minio` | storage | `9000` (API), `9001` (console) | Bucket, kuota, publik/privat |
| `openresty` | gateway | `8080` | Memasang `configDir`, Lua yang dapat dimuat ulang langsung |
| `tor` | daemon | dapat dikonfigurasi | Dukungan layanan tersembunyi |

Preset memiliki versi: menaikkan versi omnitron dapat mengubah
default preset, tetapi setiap proyek menyematkan konfigurasi ekosistemnya sendiri.

### Bentuk warisan {#legacy-shape}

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

Masih berfungsi untuk kompatibilitas ke belakang, tetapi peta `services: { ... }`
yang terpadu adalah bentuk kanonis ke depannya.

## Lapisan aplikasi — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

Di `config/default.json` milik setiap aplikasi:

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
dan menghasilkan injeksi variabel lingkungan per aplikasi.

### Boolean singkat {#shorthand-booleans}

| Deklarasi | Efek |
| --------- | ---- |
| `"database": true` | Membuat satu basis data secara otomatis untuk aplikasi ini di Postgres bersama; menyuntikkan `DATABASE_URL` |
| `"database": { "dedicated": true }` | Memprovisi kontainer Postgres khusus |
| `"database": { "dialect": "mysql" }` | Petunjuk dialek (arsitektur preset mendukung alternatif; saat ini hanya `postgres` yang tersedia sebagai bawaan) |
| `"redis": true` | Menetapkan indeks DB Redis secara otomatis; menyuntikkan `REDIS_URL` |
| `"redis": { "dedicated": true }` | Kontainer Redis khusus |
| `"s3": true` | Bucket default pada MinIO bersama |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket bernama dengan kuota |

### Infrastruktur kustom {#custom-infrastructure}

Untuk aplikasi yang membutuhkan infrastruktur di luar preset, deklarasikan
`IServiceRequirement` penuh di bawah `infrastructure: { <name>: {...} }`.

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

### Templating variabel lingkungan {#env-variable-templating}

Nilai `env` mendukung tiga placeholder templat:

| Templat | Diselesaikan menjadi |
| ------- | -------------------- |
| `${host}` | Nama host / IP yang diselesaikan oleh provisioner |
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

Aplikasi menerima `SEARCH_URL=http://localhost:9200` literal dan
`SEARCH_API_KEY=<decrypted value>` saat startup.

### Mode jaringan {#network-modes}

`networkMode` memungkinkan satu deklarasi memprovisi secara berbeda per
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

Atur `networkMode` di tingkat stack atau melalui variabel lingkungan;
resolver memilih varian yang sesuai.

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

**Gerbang infrastruktur** (`infrastructure-gate.ts`) memblokir start aplikasi
hingga setiap layanan `critical: true` sehat. Layanan non-kritis
bersifat best-effort.

## Penimpaan tingkat stack {#stack-level-overrides}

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

- `external: { host, ports }` — menonaktifkan provisi, mengarahkan ke
  server yang ada.
- `docker: { ... }` — menimpa konfigurasi Docker.
- `bareMetal: { ... }` — menimpa konfigurasi bare-metal.
- `disabled: true` — melewati layanan ini sepenuhnya untuk stack ini.

Penimpaan juga dapat dicakup per aplikasi menggunakan kunci `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Penyedia Docker {#docker-provider}

Docker adalah bawaan untuk stack `dev` / `test`. Penyedia ini:

1. Melakukan pull image (jika tidak tersedia secara lokal).
2. Membuat jaringan kontainer jika belum ada.
3. Menjalankan kontainer dengan port / volume / env yang dideklarasikan.
4. Memeriksa healthcheck Docker secara berkala hingga sehat (atau mencapai `startupTimeout`).
5. Melaporkan `ContainerState` ke resolver.

Siklus hidup kontainer direkonsiliasi — penyedia secara berkala
memverifikasi bahwa layanan yang dideklarasikan sesuai dengan kontainer yang sedang berjalan. Kontainer yang menyimpang
akan dimulai ulang; kontainer yatim (*orphaned*) akan dihapus.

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
harus minimal 6 MiB; reservasi tidak boleh melebihi batas keras (*hard limit*) yang bukan nol.
Reservasi merupakan target lunak (*soft target*), bukan batas mutlak. Nilai memori atau CPU nol menghapus
batas tersebut; hal ini tidak mengonfigurasi swap. Nilai CPU harus berhingga, non-negatif, dan
dapat direpresentasikan secara tepat dalam nano CPU. Ukuran *shared-memory* bernilai nol memilih nilai bawaan
Docker. `docker.shmSize` tingkat atas, jika ada, menimpa
`docker.resources.shmSize`.

Validasi dijalankan sebelum membuat jaringan, volume, atau kontainer. Setelah pembuatan,
Omnitron memeriksa `HostConfig` Docker aktual, termasuk penimpaan kuota CPU;
label spesifikasi yang diinginkan (*desired-spec*) saja bukan bukti bahwa batas tersebut benar-benar diterapkan. Pengamatan
yang sama digunakan dalam rekonsiliasi infrastruktur dan adopsi serah terima (*handoff*).

**Deployment yang sudah ada:** versi sebelumnya dapat menyimpan deklarasi sumber daya
tanpa meneruskannya ke Docker. Rekonsiliasi sekarang melaporkan kontainer tersebut sebagai
perlu dibuat ulang, termasuk layanan *stateful*. Periksa rencana, named
volume, pin image, dan batas aktual sebelum jendela pemeliharaan. Serah terima
backend (*backend handoff*) harus menolak infrastruktur yang tidak cocok alih-alih menerimanya secara diam-diam;
ID kontainer pengganti diharapkan muncul ketika pembuatan ulang diperlukan. Named
volume yang ada digunakan kembali, tetapi penggantian kontainer mengganggu layanan.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Named volume dibuat sesuai permintaan dan tetap bertahan melewati
restart kontainer. Bind mount membaca langsung dari path host secara apa adanya.

## Penyedia bare-metal {#bare-metal-provider}

Untuk stack `prod` (atau di mana pun Anda tidak menginginkan Docker), deklarasikan
petunjuk provisi (*provisioning hints*) bare-metal. Petunjuk ini memberi tahu Omnitron cara
menginstal / menemukan / memvalidasi layanan di host target:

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
itu menonaktifkan provisi dan hanya menghubungkan koneksinya.

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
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

Tidak ada lapisan *service-discovery* di sini (tidak ada penyedia `consul` / `k8s`)
— konfigurasi bare-metal menjelaskan instalasi + tata letak di disk.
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

Repositori HTTPS opsional memilih saluran biner `<VERSION_CODENAME>/main`-nya. Konfigurasikan di node dengan kunci `Signed-By` yang dibatasi cakupannya. Tanpa repositori, kebijakan APT host akan memilih kandidatnya. Dependensi systemd seperti `Requires=tor@default.service` mengatur urutan layanan dan tidak membawa batasan versi paket.

`omnitron infra inspect <project>/<stack>` membaca indeks lokal dan melaporkan versi yang terinstal serta kandidat, paket yang ditahan (*package hold*), dan ketidakcocokan sumber. Administrator dapat membaca bukti yang sama di **Stacks → Diagnose → Inspect hosts** pada Console. Provisi stack menyegarkan indeks sebelum menentukan versi. Pratinjau mencantumkan setiap dependensi transitif baru. Provisi memeriksa pilihan tersebut lagi dan menolak penghapusan, penurunan versi (*downgrade*), perubahan pada paket terinstal lainnya, atau kumpulan dependensi yang berubah. Skrip pengelola paket dapat memulai ulang layanan, jadi tinjau pembaruan langsung (*live upgrade*) dalam jendela pemeliharaan. Pemeriksaan paket berjalan saat inspeksi dan provisi. Konfigurasikan pemeliharaan patch terjadwal pada host ketika Anda memerlukan pembaruan di antara deployment.

Preset Docker `tor` memiliki siklus hidup paket yang terpisah. Entrypoint Alpine 3.24-nya menyelesaikan paket Tor dari cabang stabil saat startup, termasuk ketika kontainer sudah memiliki paket yang terinstal. Proses yang berjalan mempertahankan biner saat ini hingga dimulai ulang. Periksa proxy sistem dan gateway onion secara terpisah.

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

Status kesehatan merupakan probe Docker saat ini hanya selama kontainer berstatus `running`. Kontainer yang berhenti,
dijeda (*paused*), atau sedang memulai ulang (*restarting*) melaporkan status siklus hidupnya dan `health: none`;
probe Docker yang tersimpan dari proses sebelumnya tidak digunakan kembali sebagai penilaian saat ini.
Kegagalan keluar (*exit failure*), penghentian OOM (*OOM kill*), dan alasannya tetap tersedia di `error`. Pembacaan yang sama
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

### Menerapkan deklarasi yang berubah {#applying-changed-declarations}

Setelah membaca ulang konfigurasi proyek, memulai stack yang berhenti atau gagal akan
menyelesaikan ulang deklarasi infrastruktur saat ini. Manajer lokal dan
node penerima menerapkan rencana ini melalui jalur provisi yang sama. Observer
yang ada digunakan kembali; deklarasi pertamanya bukanlah cache permanen. Memulai
stack yang sudah berjalan tetap bersifat idempoten dan tidak men-deploy perubahan konfigurasi.

Image, environment, mount, perintah, atau pemeriksaan kesehatan (*health check*) native yang berubah akan melalui
rekonsiliasi spesifikasi normal. Hanya kontainer yang terdampak yang dibuat ulang;
layanan yang tidak berubah tetap mempertahankan identitas native-nya. Named volume tetap berada di tempatnya.
Mengubah penyiapan database atau bucket membatalkan hasil kesiapan (*readiness*) sebelumnya meskipun
spesifikasi kontainer tidak berubah, dan penyiapan yang diwajibkan harus berhasil kembali.
Penggantian kontainer dapat mengganggu layanan yang terdampak: rencanakan gangguan tersebut
dan verifikasi kompatibilitas data/skema sebelum menerapkan deklarasi yang berubah.

Kandidat lengkap diselesaikan sebelum menggantikan definisi sebelumnya.
Pemindaian kesehatan sebelumnya, rekonsiliasi native, dan pembersihan endpoint dikuras (*drain*) terlebih dahulu.
Provisi bersamaan, penghentian, penyegaran kepemilikan, atau serah terima backend tidak dapat
mengakui operasi yang saling bertentangan untuk stack yang sama secara diam-diam. Percobaan ulang yang gagal mempertahankan
observer dan keadaan yang diinginkan (*desired state*) yang diterima untuk diagnosis dan percobaan ulang. Resolusi yang tidak valid
membiarkan definisi sebelumnya tetap utuh.

Menghapus deklarasi akan melepaskan observer-nya; tindakan ini **tidak** menghapus
kontainer tersebut atau datanya. Penghapusan eksplisit tetap memerlukan jalur penghentian yang ditinjau
seperti biasa untuk sumber daya yang dimiliki oleh stack. Penyegaran kepemilikan yang hanya untuk pemantauan juga
tetap terpisah: hal ini tidak dapat mengubah spesifikasi kontainer yang dipertahankan.

Jalankan `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
dari `apps/omnitron` setelah proses build untuk menguji rekonfigurasi native, percobaan ulang idempoten,
serta penghentian/pengaktifan yang ditinjau dengan sentinel volume yang dipertahankan. Fikstur tersebut menggunakan
dua kontainer terisolasi dari `alpine:3.24` yang di-cache, tidak memublikasikan port, dan hanya menghapus
kontainer miliknya sendiri serta volume sementara setelah verifikasi.

### Kontainer yang Anda hentikan hidup kembali {#a-container-you-stopped-comes-back}

Ini adalah skenario yang paling sering ditemui operator dan mudah disalahartikan sebagai
hal lain. **Layanan yang dideklarasikan tetapi tidak berjalan akan dimulai lagi
dalam satu tick** — hingga 30 detik setelah Anda menghentikannya, `docker stop`
tampak seperti dibatalkan. Daemon mencatat log `Service not running — auto-restarting`.

Hal ini penting diketahui sebelum Anda mencoba mereproduksi gangguan pada
infrastruktur: `docker stop sample-dev-redis` hanya bertahan hingga tick
rekonsiliasi berikutnya, bukan menahan layanan tetap mati. `RestartCount` milik kontainer sendiri
tetap `0` — bukan Docker yang melakukannya — sementara `StartedAt` berubah, yang merupakan cara Anda
membedakannya dari kebijakan restart Docker. Untuk menahan layanan tetap mati, hentikan
melalui `omnitron infra down` (yang merupakan maksud yang dideklarasikan, bukan penyimpangan yang
dikoreksi oleh rekonsiler), atau jalankan kontainer sekali pakai yang tidak dikelola oleh daemon.

### Kapan ia berhenti mencoba {#when-it-stops-trying}

Restart yang gagal akan memasuki *exponential backoff*: 30 detik, berlipat ganda hingga batas maksimum
15 menit. Pemulihan kontainer berjalan yang **tidak sehat** (*unhealthy*) menggunakan jeda yang sama
dan menghitung setiap upaya pembuatan ulang, termasuk pembuatan yang berhasil tetapi kontainer
barunya belum menjadi sehat. Status `starting`, status kesehatan yang tidak diketahui, dan panggilan pembuatan
yang berhasil belum membuktikan pemulihan. Kontainer berjalan yang teramati sebagai `healthy`
(atau tidak mendeklarasikan probe native), tanpa kegagalan penyiapan yang diwajibkan, akan menghapus jeda tersebut.
Backoff tetap terlihat di log diagnostik daemon.

Pemulihan kondisi tidak sehat memerlukan semua hal berikut:

- Probe Docker yang telah selesai dan gagal secara berbeda untuk ID kontainer lengkap dan
  `StartedAt` yang sama; membaca ulang satu hasil yang di-cache tidak dihitung sebagai kegagalan lain.
- Setidaknya 60 detik sejak pengamatan valid pertama dari inkarnasi tidak sehat
  tersebut, dengan kegagalan baru pada atau setelah tenggat waktu.
- Probe terakhir tidak lebih lama dari 60 detik, tidak bertanggal di masa depan atau sebelum
  kontainer saat ini dimulai. Bukti native yang hilang atau tidak valid membiarkan
  kontainer tetap berada di tempatnya dan mencatat alasan mengapa pemulihan menunggu.
- Jeda percobaan ulang yang telah kedaluwarsa dan inspeksi native terbaru sesaat sebelum
  penghapusan. Kontainer yang pulih, dimulai ulang, atau diganti akan membatalkan keputusan tersebut.

Status `restarting` milik Docker sendiri diserahkan ke kebijakan restart native-nya. Pemulihan
kesehatan otomatis dan provisi biasa menggunakan kunci mutasi per-kontainer yang sama,
dan keduanya selesai (*drain*) sebelum kepemilikan pemantauan diserahterimakan. Hanya ID
native yang persis sama dengan label alokasi Omnitron yang cocok yang dapat dihapus. Output perintah probe
dikecualikan dari `healthCheck`; metadata tersebut hanya berisi waktu penyelesaian
dan kode keluar (*exit code*), sehingga output perintah tidak dapat bocor melalui field diagnostik ini.

Serah terima backend mempertahankan bukti kegagalan native dan jeda percobaan ulang. Mengimpor
snapshot yang lebih lama memulai jendela konfirmasi baru: jumlah polling historis tidak dapat
membuktikan kegagalan yang berbeda. Rollback ke backend yang lebih lama mengembalikan kebijakan
pemulihan versi tersebut; hal ini tidak mempertahankan jaminan keamanan yang lebih baru.

Untuk memverifikasi stempel waktu probe nyata Docker dan masa tenggang yang telah berlalu, jalankan
`node test/runtime/native-health-recovery.mjs dist` dari `apps/omnitron` setelah
proses build. Skrip ini menggunakan image `alpine:3.24` yang di-cache dalam satu kontainer sekali pakai dengan
0,25 CPU, memori 32 MiB, tanpa jaringan, port, atau volume. Skrip ini mengamati kegagalan
dan pemulihan aktual selama minimal 60 detik, lalu hanya menghapus kontainernya sendiri.

## Pembersih endpoint phantom {#phantom-endpoint-janitor}

Aplikasi yang mengalami crash atau dihapus meninggalkan injeksi env yang usang
di state store. Pembersih phantom (*phantom janitor*) menyapu sisa-sisa ini:

- Endpoint yang hanya direferensikan oleh aplikasi yang telah dihapus → ditandai sebagai phantom.
- Endpoint phantom yang lebih tua dari jendela retensi dihapus
  dari state store.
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

String sebelum `:` adalah nama logis yang digunakan dalam templat;
`{ secret: 'X' }` merujuk pada sebuah kunci di penyimpanan secret
terenkripsi milik daemon (`omnitron secret set X ...`). Secret diselesaikan
**saat waktu injeksi** — tidak pernah ditulis ke disk.

## Pemeriksaan kesehatan per layanan {#health-checks-per-service}

Pemeriksaan kesehatan adalah pasangan `{ type, target }` terdiskriminasi tunggal,
bukan sekumpulan blok probe bersarang:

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

Empat jenis probe — `http`, `tcp`, `command`, dan `jsonrpc` (yang
terakhir untuk daemon blockchain). Gerbang infrastruktur menggunakan probe ini
untuk memutuskan kapan membuka gerbang mulai (*start gate*) bagi aplikasi dependen.

## Integrasi API gateway {#api-gateway-integration}

Saat `gateway` dikonfigurasi (preset atau kustom), Omnitron
mematerialisasikan konfigurasi OpenResty dari `configDir` Anda ditambah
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

Artinya proses aplikasi Anda dapat berpindah port tanpa mengubah konfigurasi
nginx yang ditulis oleh operator — peta upstream yang dihasilkan
selalu mengarah ke lokasi saat ini.

## Antarmuka CLI {#cli-surface}

| Perintah | Efek |
| ------- | ------ |
| `omnitron infra up` | Menyediakan seluruh infrastruktur |
| `omnitron infra down` | Menghentikan dan menghapus kontainer mandiri yang dimiliki berdasarkan ID Docker yang teramati. Volume-nya tetap dipertahankan. Flag lawas `--volumes` mengembalikan error. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventaris host lokal atau kontainer yang teramati serta pengaturan dari stack yang dipilih |
| `omnitron infra logs [service] [-f] [-n N]` | Mengikuti log kontainer secara real-time |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Membuka shell PostgreSQL milik stack lokal atau menjalankan SQL satu kali. Perintah ini mengembalikan status keluar klien. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Membuka shell Redis milik stack lokal atau mengeksekusi perintah Redis pada database yang dipilih. |
| `omnitron infra migrate [app] [--dry-run]` | Menyelesaikan dan menjalankan skrip migrasi paket workspace sesuai urutan dependensi. Gunakan `--dry-run` untuk memeriksa paket. |
| `omnitron infra reset --yes` | Membuat ulang kontainer mandiri yang dimiliki dan menggunakan kembali volume yang sudah ada. |

Ketika beberapa stack memiliki layanan yang sama pada satu host, pilih stack pemiliknya secara eksplisit. CLI mencocokkan label proyek dan stack lalu membuka kontainer yang diperiksa berdasarkan ID. Database aplikasi dalam cakupan yang tidak ada akan mengakhiri perintah dengan error. Untuk stack jarak jauh, buka terminal pada nodenya dan jalankan perintah tersebut di sana.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Referensi lengkap: [CLI / Infrastruktur](./cli.md#infrastructure).

## Mode kegagalan {#failure-modes}

| Gejala | Penyebab | Perbaikan |
| ------- | ----- | --- |
| Aplikasi terjebak pada "waiting for infrastructure" | Layanan kritis tidak sehat atau mengalami timeout | `omnitron infra status` untuk memeriksa; naikkan `startupTimeout` |
| `omnitron infra up` melaporkan tabrakan port | Dua stack berebut port yang sama | Gunakan `portOffsets` pada pengaturan stack |
| Reconciler terus membuat ulang kontainer | Image berubah tetapi cache sudah usang | `docker pull` atau `omnitron infra reset` |
| Variabel env phantom di aplikasi | Deklarasi layanan lama belum dibersihkan | Phantom janitor menanganinya secara otomatis; jalankan ulang setelah jendela retensi |
| Health check lulus tetapi aplikasi tidak dapat terhubung | Firewall jaringan / ketidaksesuaian jaringan Docker | Pastikan kontainer berada di jaringan yang tepat; periksa `omnitron infra logs <service>` |

## Anti-pola {#anti-patterns}

- **Melakukan hardcode `DATABASE_URL` di dalam kode aplikasi.** Tujuan utama
  subsistem ini adalah menyuntikkannya. Baca `process.env.DATABASE_URL`.
- **Melewatkan `critical: true` pada layanan esensial.** Tanpanya,
  aplikasi berjalan sebelum database siap dan langsung crash
  keras. Nilai default-nya adalah `true`; biarkan demikian.
- **Berbagi instans `redis` antara dev dan staging tanpa offset
  DB.** Keyspace akan bertabrakan. Gunakan `portOffsets` dan
  `redisDbOffset`.
- **Menggunakan reset kontainer untuk mengosongkan database.** Reset mempertahankan named volume. Gunakan prosedur pemeliharaan database yang telah ditinjau untuk mengubah isinya.
- **Menyematkan secret di template env sebagai literal.** Gunakan
  template `${secret:X}`; daemon mendekripsinya saat penyuntikan.
- **Melewati resolver untuk menulis Docker compose secara manual.**
  Penyimpangan dari `omnitron.config.ts` menyebabkan reconciler bekerja berulang-ulang (thrashing).

## Kesiapan sebelum provisioning {#readiness-before-provisioning}

Gunakan `omnitron stack diagnose <project> <stack>` atau **Stacks → Diagnose** sebelum
memulai lingkungan. Ini adalah sebuah observasi, bukan eksekusi dry-run dari
hook aplikasi. Perintah ini menyelesaikan rencana infrastruktur lokal menggunakan
resolver yang sama dengan provisioning, tanpa memesan port atau mendaftarkan pemilik baru.

Kebutuhan database dan bucket yang disimpulkan secara otomatis tetap bertahan meskipun ada penimpaan port
atau kredensial secara eksplisit. Deklarasi yang saling bertentangan untuk kontainer yang sama akan menolak
rencana alih-alih memilih spesifikasi aplikasi pertama secara diam-diam.
Preset layanan yang tidak valid akan menggagalkan resolusi alih-alih kembali ke rencana
lawas yang berbeda. Lihat [Laporan kesiapan Console](./console.md#stacks) untuk cakupan dan
[Kode keluar CLI](./cli.md#stack-management) untuk otomatisasi.

## Lihat juga {#see-also}

- [Konfigurasi](./configuration.md) — tempat `infrastructure: { ... }` berada
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Referensi layanan](./services-reference.md) — metode `OmnitronInfra`
- [Arsitektur](./architecture.md#infrastructure-subsystem) — di mana bagian ini berada
