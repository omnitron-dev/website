---
sidebar_position: 4
id: "id/deployment/paas"
slug: "/id/docs/deployment/paas"
title: "Layanan PaaS (Fly.io / Railway / Render)"
description: "Deployment PaaS terarah untuk mempercepat waktu menuju produksi."
locale: "id"
canonicalId: "deployment/paas"
canonicalSha256: "b039aadc4d42e8af"
---

# Layanan PaaS {#paas}

Untuk saat Anda mengutamakan kecepatan rilis dibandingkan kontrol operasional.
Tiga opsi populer dibahas di bawah ini. Semuanya memiliki alur yang sama:

1. Push Dockerfile Anda.
2. Konfigurasikan variabel lingkungan / secret.
3. Sediakan Postgres + Redis terkelola dari penyedia yang sama.
4. Selesai.

## Fly.io {#flyio}

`fly.toml`:

```toml
app = "platform"
primary_region = "fra"

[build]
  dockerfile = "Dockerfile"

[env]
  NODE_ENV = "production"
  OMNITRON_HOME = "/var/lib/omnitron"   # persistent controller state

[mounts]
  source      = "omnitron_data"
  destination = "/var/lib/omnitron"

[http_service]
  internal_port = 3001                 # public app (Titan HTTP transport)
  force_https   = true
  auto_stop_machines  = false
  auto_start_machines = true
  min_machines_running = 1
  # The app transport serves /health (JSON {status:"online"}); use that for the
  # HTTP check below. There is no /healthz on this port — the daemon's /healthz
  # lives on port 9803, which is loopback-only (127.0.0.1) in v0.4.49.
  [[http_service.checks]]
    method   = "GET"
    path     = "/health"
    interval = "15s"
    timeout  = "5s"

[[vm]]
  cpu_kind = "shared"
  cpus     = 2
  memory_mb = 2048
```

```bash
# Provision DB:
fly postgres create --name platform-pg --region fra
fly postgres attach platform-pg

# Provision Redis:
fly redis create --name platform-redis --region fra
fly redis attach platform-redis

# Secrets (also set OMNITRON_DATABASE_URL to the attached Postgres URL for master boot):
fly secrets set JWT_SECRET=$(openssl rand -hex 48) OMNITRON_DATABASE_URL="<postgres-url>"

# Deploy:
fly deploy
```

Fly menyuntikkan variabel lingkungan `DATABASE_URL` dan `REDIS_URL` secara otomatis dari
resource yang terpasang. Volume persisten menjaga
`~/.omnitron/` tetap tersimpan di seluruh deploy.

Untuk multi-region:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Mesin di setiap region melihat Postgres/Redis lokal (Fly
mereplikasinya). Untuk mode cluster Omnitron, konfigurasikan koordinasi
yang berwenang pada PostgreSQL (`cluster.discovery: 'postgres'`, `clusterId`, `recipientId` dan
`OMNITRON_CLUSTER_DATABASE_URL` yang mengarah ke primary yang dapat ditulis — voting
`cluster.peers` lawas tidak didukung; lihat [Cluster](../omnitron/cluster.md)).

## Railway {#railway}

`railway.json`:

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build":   { "builder": "DOCKERFILE" },
  "deploy": {
    "startCommand":         "pnpm omnitron up --foreground --master --no-infra",
    "healthcheckPath":      "/health",
    "healthcheckTimeout":   30,
    "restartPolicyType":    "ON_FAILURE",
    "restartPolicyMaxRetries": 10
  }
}
```

Railway melakukan probe pada port yang dipublikasikan, jadi `healthcheckPath` harus mengenai
rute pada transport HTTP aplikasi — yaitu **`/health`** (JSON
`{"status":"online"}`), bukan `/healthz`. Rute `/healthz` hanya
ada pada port metrik daemon yang terpisah (`9803`).

Alur kerja:

1. Push repositori ke GitHub.
2. Jalankan `railway up` atau hubungkan melalui dashboard.
3. Tambahkan Postgres + Redis dari template Railway (satu klik masing-masing).
4. Atur `JWT_SECRET` dan `OMNITRON_DATABASE_URL` (menggunakan string koneksi Postgres yang tertaut) melalui dashboard.
5. Railway mendeteksi Dockerfile secara otomatis dan melakukan deploy.

Variabel lingkungan (disuntikkan secara otomatis):

- `DATABASE_URL` — dari Postgres yang tertaut
- `REDIS_URL` — dari Redis yang tertaut
- `PORT` — ditetapkan oleh Railway. Omnitron tidak membaca `PORT`; setiap
  proses mendeklarasikan port eksplisit di dalam `transports.http.port` miliknya
  (misalnya `3001`). Pin port yang dipublikasikan ke nilai tersebut, atau masukkan
  port tersebut ke konfigurasi proses dari variabel lingkungan yang Anda atur sendiri.

Untuk volume persisten (state Omnitron), tambahkan Volume di
dashboard, mount di `/var/lib/omnitron`, dan atur `OMNITRON_HOME` ke
path yang sama sehingga daemon menulis state-nya langsung ke dalam volume tersebut.

## Render {#render}

`render.yaml`:

```yaml
services:
  - type: web
    name: platform
    runtime: docker
    dockerfilePath: ./Dockerfile
    plan: standard
    region: oregon
    autoDeploy: true
    healthCheckPath: /health          # app transport route; /healthz is daemon-only (port 9803)
    envVars:
      - { key: NODE_ENV, value: production }
      - { key: OMNITRON_HOME, value: /var/lib/omnitron }   # persistent controller state directory
      - { key: JWT_SECRET, generateValue: true }
      - { fromDatabase: { name: platform-pg, property: connectionString }, key: DATABASE_URL }
      - { fromDatabase: { name: platform-pg, property: connectionString }, key: OMNITRON_DATABASE_URL }
      - { fromService:  { name: platform-redis, type: redis, property: connectionString }, key: REDIS_URL }
    disk:
      name: omnitron-state
      mountPath: /var/lib/omnitron
      sizeGB: 5

databases:
  - name: platform-pg
    plan: standard
    region: oregon

  - type: redis
    name: platform-redis
    plan: standard
    region: oregon
```

```bash
# Or just connect the repo via the dashboard — render.yaml is auto-detected.
```

Render menangani sisanya. `generateValue: true` menghasilkan secret JWT
pada deploy pertama.

## Pola umum di seluruh PaaS {#common-patterns-across-paas}

### Perintah boot {#boot-command}

Selalu gunakan:

```bash
pnpm omnitron up --foreground --master --no-infra
```

`--foreground` membuat Node tetap terpasang sehingga supervisor PaaS melihat
proses yang berjalan dan daemon memegang kendali penanganan sinyal; `--master`
mencegah keluar saat startup pertama non-TTY pada volume `OMNITRON_HOME` yang baru;
`--no-infra` melewati penyediaan Docker lokal ketika Postgres terkelola
(disediakan melalui `OMNITRON_DATABASE_URL`) dan Redis sudah terpasang.

### Path health check {#health-check-path}

Untuk pemeriksaan terhadap **port aplikasi yang dipublikasikan**, gunakan `/health` —
transport HTTP Titan mengembalikan `200` `{"status":"online"}`
di sana. Endpoint `/healthz` bergaya Prometheus (`200 ok` polos) hanya
ada di **port metrik daemon** (`9803`), yang di-hardcode
ke loopback (`127.0.0.1`) pada `v0.4.49` sehingga tidak dapat dijangkau oleh
pemeriksaan port PaaS eksternal — selalu targetkan rute `/health` aplikasi.
Baik `/readyz` maupun rute kesiapan (readiness) HTTP tidak tersedia secara bawaan
— lihat [catatan k8s](./kubernetes.md#per-app-deployment) untuk
menambahkannya melalui `customRoutes`.

### Volume persisten {#persistent-volume}

Mount volume di, misalnya, `/var/lib/omnitron` dan atur `OMNITRON_HOME` ke
path yang sama sehingga state daemon (PID, state SQLite,
penyimpanan secret) tetap tersimpan tanpa mengalihfungsikan `HOME` login. Tanpanya, setiap
deploy adalah daemon baru — cocok untuk beban kerja stateless, tetapi kehilangan riwayat uptime +
secret saat restart.

### Rahasia (Secrets) {#secrets}

Selalu melalui pengelola secret PaaS. Jangan pernah di dalam `omnitron.config.ts`
atau `config/default.json`.

### Migrasi database {#database-migrations}

Sebagian besar PaaS mendukung perintah "pre-deploy" atau "release":

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Gunakan `omnitron migrate up --config <file>` mandiri untuk perintah rilis
terkontainerisasi tanpa daemon. Dijalankan sekali per deploy, sebelum image baru menerima
lalu lintas.

### Penskalaan {#scaling}

| PaaS | Cara |
| ---- | ---- |
| Fly | `fly scale count N --region X` |
| Railway | Penggeser dashboard (replika) |
| Render | Berbasis paket; penskalaan otomatis pada paket berbayar |

Penskalaan PaaS bersifat **horizontal** (lebih banyak pod). Penskalaan di tingkat
Omnitron (pool worker di dalam satu pod) dikonfigurasi **per proses**
di `defineSystem` — atur `instances` pada sebuah proses dan berikan
blok `scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
Tidak ada blok `scaling` di tingkat aplikasi.

### Log {#logs}

Setiap PaaS mengumpulkan stdout kontainer. Untuk produksi:

- **Fly** — `fly logs` untuk tail langsung; kirim ke Datadog/Logtail.
- **Railway** — tail langsung di dashboard; webhook ke agregator log
  eksternal.
- **Render** — tail langsung di dashboard; streaming log ke S3/SIEM.

Atur `logging.level` ke `'info'` di produksi; `'debug'` hanya
untuk investigasi dengan batas waktu tertentu.

## Multi-aplikasi pada satu layanan PaaS {#multi-app-on-one-paas-service}

Satu daemon Omnitron dapat mengawasi beberapa aplikasi Titan dalam
satu kontainer. Konfigurasikan di `omnitron.config.ts`:

```typescript
export default defineEcosystem({
  apps: [
    { name: 'api',    bootstrap: './apps/api/dist/bootstrap.js' },
    { name: 'worker', bootstrap: './apps/worker/dist/bootstrap.js' },
    { name: 'ws',     bootstrap: './apps/ws/dist/bootstrap.js' },
  ],
  // ...
});
```

Kemudian ekspos port untuk masing-masing melalui konfigurasi multi-port PaaS (Fly) atau
beberapa layanan (Railway).

Deployment kontainer tunggal lebih murah tetapi kehilangan isolasi —
semua aplikasi berbagi resource kontainer.

## Batasan PaaS {#paas-limitations}

- **Sifat sementara sistem file** — tanpa volume eksplisit,
  `~/.omnitron/` direset pada setiap deploy. Volume wajib
  untuk produksi.
- **Hosting PostgreSQL** — Postgres terkelola pada setiap PaaS
  memadai untuk ratusan req/s. Untuk data berskala TB, pindah ke AWS RDS
  / GCP Cloud SQL.
- **Batasan komputasi** — tingkat penagihan PaaS membatasi CPU / RAM. Beban kerja
  berat akan melampaui batas tersebut.
- **Mode cluster** — pola cluster + fleet Omnitron mengasumsikan
  daemon berumur panjang dengan alamat yang diketahui. PaaS sering
  menjadwalkan ulang kontainer di host yang berbeda. Gunakan daemon node
  tunggal per region dengan Postgres / Redis terkelola sebagai gantinya.

Untuk kontrol lebih lanjut, lihat [Kubernetes](./kubernetes.md) atau
[Docker Compose di VM](./docker.md).

## Estimasi kasar biaya {#cost-rough-order}

Kurang lebih per bulan untuk penyiapan produksi skala kecil:

| PaaS | Komputasi + DB + Redis | Total |
| ---- | ---------------------- | ----- |
| Fly | CPU bersama, 2 GB + DB kecil + Redis kecil | $30–60 |
| Railway | tingkat pemula + DB + Redis | $20–50 |
| Render | paket standar + DB + Redis | $50–100 |

Angka sangat bervariasi tergantung lalu lintas. PaaS unggul pada rentang
$0–$300/bulan; di luar itu, Kubernetes mulai menyusul dari sisi biaya.

## Lihat juga {#see-also}

- [Docker Compose](./docker.md) — alternatif host tunggal
- [Kubernetes](./kubernetes.md) — ketika Anda sudah melampaui kapasitas PaaS
- [Bare-metal](./bare-metal.md) — opsi server sendiri
- [Konfigurasi](./../omnitron/configuration.md)
