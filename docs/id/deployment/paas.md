---
sidebar_position: 4
id: "id/deployment/paas"
slug: "/id/docs/deployment/paas"
title: "Platform PaaS (Fly.io / Railway / Render)"
description: "Deployment PaaS yang terstruktur untuk meluncur cepat ke produksi."
locale: "id"
canonicalId: "deployment/paas"
canonicalSha256: "0af23db4f55f026d"
---

# PaaS {#paas}

Saat Anda mengutamakan kecepatan rilis dibandingkan kontrol operasional.
Tiga opsi populer dibahas di bawah ini. Semuanya memiliki alur yang sama:

1. Push Dockerfile Anda.
2. Konfigurasikan env var / secret.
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

Fly secara otomatis menyuntikkan env var `DATABASE_URL` dan `REDIS_URL` dari
resource yang terpasang. Volume persisten mempertahankan
`~/.omnitron/` di seluruh deploy.

Untuk multi-region:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Mesin di setiap region melihat Postgres/Redis lokal (Fly
mereplikasinya). Untuk mode cluster Omnitron, atur `cluster.peers`
ke nama DNS internal Fly.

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

Railway melakukan probe pada port yang dipublikasikan, sehingga `healthcheckPath` harus mengarah
ke rute pada transport HTTP aplikasi — yaitu **`/health`** (JSON
`{"status":"online"}`), bukan `/healthz`. Rute `/healthz` hanya
ada di port metrik terpisah milik daemon (`9803`).

Alur kerja:

1. Push repositori ke GitHub.
2. Jalankan `railway up` atau hubungkan melalui dashboard.
3. Tambahkan Postgres + Redis dari template Railway (masing-masing satu klik).
4. Atur `JWT_SECRET` melalui dashboard.
5. Railway secara otomatis mendeteksi Dockerfile dan melakukan deploy.

Env var (disuntikkan otomatis):

- `DATABASE_URL` — dari Postgres yang ditautkan
- `REDIS_URL` — dari Redis yang ditautkan
- `PORT` — ditetapkan oleh Railway. Omnitron tidak membaca `PORT`; setiap
  proses mendeklarasikan port secara eksplisit di `transports.http.port`
  (misalnya `3001`). Arahkan port yang dipublikasikan ke port tersebut, atau masukkan port
  sebagai template ke konfigurasi proses dari env var yang Anda atur sendiri.

Untuk volume persisten (state Omnitron), tambahkan Volume di
dashboard, mount di `/var/lib/omnitron`, dan atur `HOME` ke
path yang sama agar daemon menulis state `~/.omnitron`-nya di sana.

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
      - { key: HOME, value: /var/lib/omnitron }   # daemon state → $HOME/.omnitron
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

Render menangani sisanya. `generateValue: true` membuat JWT
secret baru saat deploy pertama.

## Pola umum di seluruh PaaS {#common-patterns-across-paas}

### Perintah boot {#boot-command}

Selalu gunakan:

```bash
pnpm omnitron up --foreground
```

`--foreground` membuat Node tetap terpasang (attached) sehingga supervisor PaaS melihat
proses yang sedang berjalan; daemon mengambil alih penanganan sinyal.

### Path health check {#health-check-path}

Untuk pemeriksaan terhadap **port aplikasi yang dipublikasikan**, gunakan `/health` —
transport HTTP Titan mengembalikan `200` `{"status":"online"}`
di sana. Rute bergaya Prometheus `/healthz` (`200 ok` teks biasa) hanya
tersedia di **port metrik daemon** (`9803`); targetkan rute tersebut dengan
pemeriksaan yang mendukung port (Fly `[checks]`) jika PaaS Anda mengizinkannya.
Baik `/readyz` maupun rute kesiapan HTTP tidak tersedia secara bawaan
— lihat [catatan k8s](./kubernetes.md#per-app-deployment) untuk
menambahkannya melalui `customRoutes`.

### Volume persisten {#persistent-volume}

Mount volume di, misalnya, `/var/lib/omnitron` dan atur `HOME` ke
path yang sama agar `~/.omnitron` milik daemon (PID, state SQLite,
penyimpanan secret) tetap bertahan. Tanpa ini, setiap deploy adalah daemon
baru — tidak masalah untuk workload stateless, tetapi riwayat uptime dan
secret akan hilang saat restart.

### Secret {#secrets}

Selalu melalui manajer secret PaaS. Jangan pernah di `omnitron.config.ts`
atau `config/default.json`.

### Migrasi database {#database-migrations}

Sebagian besar PaaS mendukung perintah "pre-deploy" atau "release":

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron infra migrate"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Dijalankan sekali per deploy, sebelum image baru menerima trafik.

### Penskalaan {#scaling}

| PaaS | Cara |
| ---- | ---- |
| Fly | `fly scale count N --region X` |
| Railway | Slider dashboard (replika) |
| Render | Berdasarkan paket; auto-scaling pada paket berbayar |

Penskalaan PaaS bersifat **horizontal** (lebih banyak pod). Penskalaan tingkat
Omnitron (pool worker di dalam satu pod) dikonfigurasikan **per proses**
di `defineSystem` — atur `instances` pada proses dan berikan
blok `scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
Tidak ada blok `scaling` di tingkat aplikasi.

### Log {#logs}

Setiap PaaS mengumpulkan stdout kontainer. Untuk produksi:

- **Fly** — `fly logs` untuk live tail; kirim ke Datadog/Logtail.
- **Railway** — Live tail di dashboard; webhook ke agregator log
  eksternal.
- **Render** — Live tail di dashboard; stream log ke S3/SIEM.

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

Lalu ekspos port untuk masing-masing aplikasi melalui konfigurasi multi-port PaaS (Fly) atau
beberapa layanan terpisah (Railway).

Deployment kontainer tunggal lebih murah tetapi menghilangkan isolasi —
semua aplikasi berbagi resource kontainer yang sama.

## Keterbatasan PaaS {#paas-limitations}

- **Sistem file sementara (ephemeral)** — tanpa volume eksplisit,
  `~/.omnitron/` akan direset pada setiap deploy. Volume wajib digunakan
  untuk produksi.
- **Hosting PostgreSQL** — Postgres terkelola di setiap PaaS
  memadai untuk ratusan req/s. Untuk data berskala TB, pindahkan ke AWS RDS
  / GCP Cloud SQL.
- **Batas komputasi** — tingkat harga PaaS membatasi CPU / RAM. Workload
  berat akan melampaui batas tersebut.
- **Mode cluster** — pola cluster + fleet Omnitron mengasumsikan
  daemon berumur panjang dengan alamat yang diketahui. PaaS sering
  menjadwalkan ulang kontainer di host yang berbeda. Sebagai gantinya, gunakan
  daemon node tunggal per region dengan Postgres / Redis terkelola.

Untuk kontrol lebih besar, lihat [Kubernetes](./kubernetes.md) atau
[Docker Compose di VM](./docker.md).

## Perkiraan kasar biaya {#cost-rough-order}

Kira-kira per bulan untuk penyiapan produksi skala kecil:

| PaaS | Komputasi + DB + Redis | Total |
| ---- | ---------------------- | ----- |
| Fly | shared CPU, 2 GB + DB kecil + Redis kecil | $30–60 |
| Railway | paket starter + DB + Redis | $20–50 |
| Render | paket standar + DB + Redis | $50–100 |

Angka sangat bervariasi tergantung trafik. PaaS unggul di kisaran $0–$300/bulan;
di atas itu, Kubernetes lebih kompetitif dari segi biaya.

## Lihat juga {#see-also}

- [Docker Compose](./docker.md) — alternatif host tunggal
- [Kubernetes](./kubernetes.md) — ketika PaaS tidak lagi mencukupi
- [Bare-metal](./bare-metal.md) — opsi server sendiri
- [Konfigurasi](./../omnitron/configuration.md)
