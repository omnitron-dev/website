---
sidebar_position: 4
id: "id/deployment/paas"
slug: "/id/docs/deployment/paas"
title: "Layanan PaaS (Fly.io / Railway / Render)"
description: "Deploy PaaS yang terarah untuk waktu menuju produksi yang cepat."
locale: "id"
canonicalId: "deployment/paas"
canonicalSha256: "2fcde1f43b020586"
---

# PaaS {#paas}

Untuk saat Anda mengutamakan kecepatan rilis dibandingkan kontrol operasional.
Tiga opsi populer dibahas di bawah ini. Semuanya memiliki alur yang sama:

1. Push Dockerfile Anda.
2. Konfigurasikan variabel lingkungan / secret.
3. Sediakan layanan terkelola Postgres + Redis dari penyedia yang sama.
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
  # lives on port 9803, bound to loopback by default.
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

# Secrets:
fly secrets set JWT_SECRET=$(openssl rand -hex 48)

# Deploy:
fly deploy
```

Fly menyuntikkan variabel lingkungan `DATABASE_URL` dan `REDIS_URL` secara
otomatis dari resource yang terpasang. Volume persisten menjaga
`~/.omnitron/` tetap tersimpan di antara proses deploy.

Untuk multi-region:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Mesin di setiap region melihat Postgres/Redis lokal (Fly
mereplikasinya). Untuk mode klaster Omnitron, konfigurasikan koordinasi
otoritatif PostgreSQL (`cluster.discovery: 'postgres'`, `clusterId`, `recipientId`, dan
`OMNITRON_CLUSTER_DATABASE_URL` yang mengarah ke primary yang dapat ditulis — mekanisme
voting `cluster.peers` lama tidak didukung; lihat [Klaster](../omnitron/cluster.md)).

## Railway {#railway}

`railway.json`:

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build":   { "builder": "DOCKERFILE" },
  "deploy": {
    "startCommand":         "pnpm omnitron up --foreground",
    "healthcheckPath":      "/health",
    "healthcheckTimeout":   30,
    "restartPolicyType":    "ON_FAILURE",
    "restartPolicyMaxRetries": 10
  }
}
```

Railway memeriksa port yang dipublikasikan, sehingga `healthcheckPath` harus
mengarah ke rute pada transport HTTP aplikasi — yaitu **`/health`** (JSON
`{"status":"online"}`), bukan `/healthz`. Rute `/healthz` hanya
tersedia pada port metrik daemon yang terpisah (`9803`).

Alur kerja:

1. Push repositori ke GitHub.
2. Jalankan `railway up` atau hubungkan melalui dasbor.
3. Tambahkan Postgres + Redis dari templat Railway (masing-masing satu klik).
4. Atur `JWT_SECRET` melalui dasbor.
5. Railway mendeteksi Dockerfile secara otomatis dan melakukan deploy.

Variabel lingkungan (disuntikkan otomatis):

- `DATABASE_URL` — dari Postgres yang ditautkan
- `REDIS_URL` — dari Redis yang ditautkan
- `PORT` — ditetapkan oleh Railway. Omnitron tidak membaca `PORT`; setiap
  proses mendeklarasikan port secara eksplisit di `transports.http.port`
  miliknya (misalnya `3001`). Sematkan port yang dipublikasikan ke nilai tersebut,
  atau masukkan port ke dalam konfigurasi proses menggunakan variabel lingkungan yang Anda atur sendiri.

Untuk volume persisten (state Omnitron), tambahkan Volume di
dasbor, pasang di `/var/lib/omnitron`, dan atur `OMNITRON_HOME` ke
jalur yang sama agar daemon menulis state-nya langsung ke dalam volume tersebut.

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

Render menangani sisanya. `generateValue: true` membuat secret
JWT secara otomatis pada deploy pertama.

## Pola umum di berbagai PaaS {#common-patterns-across-paas}

### Perintah boot {#boot-command}

Selalu gunakan:

```bash
pnpm omnitron up --foreground
```

`--foreground` menjaga Node tetap terpasang sehingga supervisor PaaS melihat
proses yang berjalan; daemon mengambil alih penanganan sinyal.

### Jalur pemeriksaan kesehatan {#health-check-path}

Untuk pemeriksaan terhadap **port aplikasi yang dipublikasikan**, gunakan `/health` —
transport HTTP Titan mengembalikan `200` `{"status":"online"}`
di sana. Rute `/healthz` bergaya Prometheus (`200 ok` teks biasa) hanya ada
pada **port metrik daemon** (`9803`); arahkan ke sana dengan pemeriksaan yang
mendukung spesifikasi port (seperti `[checks]` di Fly) jika PaaS Anda mengizinkannya.
Baik `/readyz` maupun rute kesiapan HTTP tidak tersedia secara bawaan —
lihat [catatan k8s](./kubernetes.md#per-app-deployment) untuk
menambahkannya melalui `customRoutes`.

### Volume persisten {#persistent-volume}

Pasang volume di lokasi seperti `/var/lib/omnitron` dan atur `OMNITRON_HOME` ke
jalur yang sama agar state daemon (PID, state SQLite,
penyimpanan secret) tetap bertahan tanpa mengalihfungsikan `HOME` login. Tanpa volume ini, setiap
deploy akan memulai daemon baru — cocok untuk beban kerja stateless, tetapi akan kehilangan riwayat uptime dan
secret saat restart.

### Secret {#secrets}

Selalu kelola melalui pengelola secret PaaS. Jangan pernah menyimpannya di dalam `omnitron.config.ts`
atau `config/default.json`.

### Migrasi basis data {#database-migrations}

Sebagian besar PaaS mendukung perintah "pre-deploy" atau "release":

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Gunakan perintah mandiri `omnitron migrate up --config <file>` untuk perintah rilis
dalam kontainer tanpa menjalankan daemon. Perintah ini berjalan satu kali per deploy, sebelum image baru
menerima lalu lintas.

### Penskalaan {#scaling}

| PaaS | Cara |
| ---- | ---- |
| Fly | `fly scale count N --region X` |
| Railway | Penggeser dasbor (replika) |
| Render | Berbasis paket; penskalaan otomatis pada paket berbayar |

Penskalaan PaaS bersifat **horizontal** (menambah jumlah pod). Penskalaan tingkat
Omnitron (pool worker di dalam satu pod) dikonfigurasikan **per proses**
di `defineSystem` — atur `instances` pada suatu proses dan berikan blok
`scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
Tidak ada blok `scaling` di tingkat aplikasi.

### Log {#logs}

Setiap PaaS menggabungkan stdout kontainer. Untuk produksi:

- **Fly** — `fly logs` untuk live tail; kirim ke Datadog/Logtail.
- **Railway** — Live tail dasbor; webhook ke agregator log
  eksternal.
- **Render** — Live tail dasbor; streaming log ke S3/SIEM.

Atur `logging.level` ke `'info'` di produksi; gunakan `'debug'` hanya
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

Kemudian ekspos port untuk masing-masing aplikasi melalui konfigurasi multi-port PaaS (Fly) atau
beberapa layanan (Railway).

Deployment dalam satu kontainer lebih murah tetapi menghilangkan isolasi —
semua aplikasi berbagi resource kontainer yang sama.

## Keterbatasan PaaS {#paas-limitations}

- **Sifat sementara sistem berkas** — tanpa volume eksplisit,
  `~/.omnitron/` akan direset pada setiap deploy. Volume wajib digunakan
  untuk produksi.
- **Hosting PostgreSQL** — Postgres terkelola pada setiap PaaS
  memadai untuk ratusan req/s. Untuk data berskala TB, pindahkan ke AWS RDS
  / GCP Cloud SQL.
- **Batasan komputasi** — tingkat paket PaaS membatasi CPU / RAM. Beban
  kerja yang berat akan melampaui kapasitas tersebut.
- **Mode klaster** — pola klaster + fleet Omnitron mengasumsikan
  daemon yang berumur panjang dengan alamat yang diketahui. PaaS sering
  menjadwalkan ulang kontainer di host yang berbeda. Gunakan daemon
  single-node per region dengan Postgres / Redis terkelola sebagai gantinya.

Untuk kontrol lebih lanjut, lihat [Kubernetes](./kubernetes.md) atau
[Docker Compose di VM](./docker.md).

## Perkiraan kasar biaya {#cost-rough-order}

Kira-kira per bulan untuk konfigurasi produksi berskala kecil:

| PaaS | Komputasi + DB + Redis | Total |
| ---- | ---------------------- | ----- |
| Fly | CPU bersama, 2 GB + DB kecil + Redis kecil | $30–60 |
| Railway | paket starter + DB + Redis | $20–50 |
| Render | paket standar + DB + Redis | $50–100 |

Angka tersebut sangat bervariasi tergantung lalu lintas. PaaS sangat cocok untuk kisaran
$0–$300/bulan; di atas itu, Kubernetes menjadi lebih kompetitif dari segi biaya.

## Lihat juga {#see-also}

- [Docker Compose](./docker.md) — alternatif host tunggal
- [Kubernetes](./kubernetes.md) — saat kebutuhan melampaui PaaS
- [Bare-metal](./bare-metal.md) — opsi server sendiri
- [Konfigurasi](./../omnitron/configuration.md)
