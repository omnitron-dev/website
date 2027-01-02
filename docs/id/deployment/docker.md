---
sidebar_position: 2
id: "id/deployment/docker"
slug: "/id/docs/deployment/docker"
title: "Penerapan dengan Docker Compose"
description: "Terapkan stack yang diawasi Omnitron sebagai satu file docker-compose."
locale: "id"
canonicalId: "deployment/docker"
canonicalSha256: "e62d957f61d2eab9"
---

# Penerapan dengan Docker Compose {#docker-compose}

Jalur tercepat dari `pnpm dev` menuju "berjalan di server".
Cocok untuk staging, produksi single-host, lingkungan demo,
dan paritas pengembangan.

## File compose minimal {#the-minimal-compose-file}

```yaml
# docker-compose.yml
version: '3.9'

services:
  app:
    image: my-platform:latest
    restart: unless-stopped
    environment:
      NODE_ENV: production
      DATABASE_URL:          postgres://platform:${DB_PASS}@postgres:5432/platform
      OMNITRON_DATABASE_URL: postgres://platform:${DB_PASS}@postgres:5432/platform
      REDIS_URL:             redis://redis:6379
      JWT_SECRET:            ${JWT_SECRET}
      OMNITRON_HOME:         /var/lib/omnitron   # persistent controller state directory
    volumes:
      - omnitron-data:/var/lib/omnitron
    ports:
      - '3001:3001'      # api HTTP (per-app Netron transport)
      # Daemon RPC (9801) binds 127.0.0.1 by default; only publish '9801:9801'
      # after rotating the seeded admin password and setting "host": "0.0.0.0"
      # in /var/lib/omnitron/config.json.
    depends_on:
      postgres: { condition: service_healthy }
      redis:    { condition: service_healthy }
    command: ['pnpm', 'omnitron', 'up', '--foreground', '--master', '--no-infra']

  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER:     platform
      POSTGRES_PASSWORD: ${DB_PASS}
      POSTGRES_DB:       platform
    volumes:
      - pg-data:/var/lib/postgresql/data
    healthcheck:
      test:     ['CMD', 'pg_isready', '-U', 'platform']
      interval: 10s
      timeout:  5s
      retries:  5

  redis:
    image: redis:7-alpine
    restart: unless-stopped
    command: redis-server --maxmemory 256mb --maxmemory-policy allkeys-lru
    volumes:
      - redis-data:/data
    healthcheck:
      test:     ['CMD', 'redis-cli', 'ping']
      interval: 10s
      timeout:  5s
      retries:  5

  nginx:
    image: nginx:alpine
    restart: unless-stopped
    ports:
      - '80:80'
      - '443:443'
    volumes:
      - ./infra/nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./infra/nginx/certs:/etc/nginx/certs:ro
    depends_on:
      - app

volumes:
  pg-data:
  redis-data:
  omnitron-data:
```

`omnitron up --foreground` membuat daemon tetap berjalan di
foreground kontainer agar kebijakan restart Docker dapat berfungsi.

> **Console UI (port 9800) dilayani oleh kontainer `omnitron-nginx`
> terpisah yang disediakan oleh daemon melalui Docker API**, bukan
> oleh proses daemon itu sendiri. Port milik daemon sendiri adalah:
> `9700` (TCP fleet RPC), `9801` (Netron HTTP RPC), `9802` (Netron
> WebSocket), `9803` (`/metrics` + `/healthz`). Nginx meneruskan
> proxy `9800 → 9801/9802` melalui `host.docker.internal`. Jika Anda
> menjalankan daemon di dalam kontainer ini dan ingin daemon
> mengelola kontainer infra/console pendamping, mount socket Docker
> (`/var/run/docker.sock`) dan akses daemon pada host. Banyak
> deployment kontainer tunggal justru menjalankan daemon dengan
> `--no-infra` dan menempatkan nginx milik mereka sendiri di depannya
> (layanan `nginx` di bawah ini).

## Dockerfile {#the-dockerfile}

```dockerfile
# Dockerfile
# `@omnitron-dev/omnitron` requires Node.js >=22.14.0 (on 22.x) or >=23.6.0.
FROM node:22-alpine AS builder
WORKDIR /app

# Install the pinned workspace pnpm version (or rely on package.json "packageManager")
RUN corepack enable && corepack prepare pnpm@12.31.0 --activate

# Copy manifests for cache efficiency
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages packages
COPY apps     apps
COPY omnitron.config.ts ./

# Install + build
RUN pnpm install --frozen-lockfile
RUN pnpm build

# ---- Runtime stage ----
FROM node:22-alpine
WORKDIR /app

RUN apk add --no-cache tini && corepack enable && corepack prepare pnpm@12.31.0 --activate

# Copy built artefacts and workspace manifests (required by `pnpm omnitron`)
COPY --from=builder /app/package.json ./
COPY --from=builder /app/pnpm-workspace.yaml ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages      ./packages
COPY --from=builder /app/apps          ./apps
COPY --from=builder /app/omnitron.config.ts ./

# Non-root user
RUN addgroup -S omni && adduser -S omni -G omni && \
    mkdir -p /var/lib/omnitron && chown -R omni:omni /var/lib/omnitron
USER omni

# Point OMNITRON_HOME at the persistent volume (never repurpose login HOME).
ENV NODE_ENV=production OMNITRON_HOME=/var/lib/omnitron
EXPOSE 3001 9801 9802 9803

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["pnpm", "omnitron", "up", "--foreground", "--master", "--no-infra"]
```

Pilihan utama:

- **Multi-stage**: artefak build ditinggalkan pada tahap builder;
  image runtime tetap kecil (~150 MB).
- **`tini` PID 1**: membersihkan proses zombie dari worker yang
  di-fork; meneruskan sinyal dengan benar ke daemon.
- **Pengguna non-root**: pengamanan standar (hardening).
- **Tanpa `npm install` saat runtime**: image yang dapat diprediksi.

## File `.env` {#env-file}

Buat secret acak di shell Anda dan tulis nilai literalnya ke dalam `.env`
(Docker Compose **tidak** mengeksekusi substitusi shell `$(...)` di dalam
file `.env` — menuliskan `$(openssl ...)` di `.env` akan menetapkan string
perintah literal tersebut sebagai kata sandi Anda):

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose` memuat `.env` secara otomatis dari direktori kerja.
Untuk deployment sebenarnya, ambil dari secret manager dan injeksikan
sebagai variabel lingkungan saat kontainer dijalankan.

## Volume {#volumes}

Tiga volume persisten:

| Volume | Mount | Tujuan |
| ------ | ----- | ------ |
| `pg-data` | `/var/lib/postgresql/data` | Data Postgres |
| `redis-data` | `/data` | Snapshot Redis |
| `omnitron-data` | `/var/lib/omnitron` | State daemon (`OMNITRON_HOME`): state SQLite di `data/daemon-state.db`, secret, log |

**Cadangkan `pg-data` secara berkala** — hanya volume tersebut yang
kehilangannya berakibat fatal. Sisanya dapat direkonstruksi.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app pnpm omnitron backup create
```

## Build + rilis {#build--ship}

```bash
# Build local:
docker compose build

# Tag + push to a registry:
docker build -t registry.example.com/platform:$(git rev-parse --short HEAD) .
docker push registry.example.com/platform:$(git rev-parse --short HEAD)

# Deploy on the target host:
ssh server "cd /srv/platform && docker compose pull && docker compose up -d"
```

## Pemeriksaan kesehatan {#health-checks}

Konfigurasi `healthcheck` compose untuk kontainer aplikasi:

```yaml
services:
  app:
    healthcheck:
      test:         ['CMD', 'pnpm', 'omnitron', 'ping']
      interval:     30s
      timeout:      10s
      retries:      3
      start_period: 30s     # grace for cold start
```

`omnitron ping` mengembalikan 0 saat daemon dapat dijangkau.

## Pencatatan log {#logging}

Log aplikasi dikirim ke stdout (pino JSON); compose meneruskannya ke
driver logging miliknya:

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

Untuk produksi, kirim ke Loki / Datadog / Cloudwatch melalui driver
logging docker:

```yaml
services:
  app:
    logging:
      driver: 'loki'
      options:
        loki-url: 'https://loki.example.com/loki/api/v1/push'
```

## Batasan sumber daya {#resource-limits}

```yaml
services:
  app:
    deploy:
      resources:
        limits:
          cpus:   '2.0'
          memory: 2G
        reservations:
          cpus:   '0.5'
          memory: 512M
```

`docker compose up` memperlakukannya sebagai batas lunak (soft limit);
`docker swarm deploy` menegakkannya secara ketat.

## Memperbarui stack {#updating-the-stack}

Pembaruan bergulir (rolling update) tanpa waktu henti pada satu host:

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Untuk penggantian worker tanpa waktu henti tanpa me-restart kontainer,
targetkan aplikasi mode bootstrap tertentu dengan `omnitron reload <app>`:

```bash
docker compose exec app pnpm omnitron reload my-api
```

Menyertakan `<app>` tertentu akan memanggil `reloadApp`, yang melakukan
muat ulang worker secara bergulir untuk aplikasi mode bootstrap (dengan
draining tanpa waktu henti di seluruh pool multi-instance) dan kembali
ke restart standar pada mode klasik. Tidak menyertakan `<app>` (atau
menyertakan `all`) akan memanggil `restartAll()`, yang me-restart setiap
aplikasi alih-alih melakukan muat ulang bergulir.

## Compose untuk pengembangan {#compose-for-dev}

File `docker-compose.dev.yml` terpisah:

```yaml
version: '3.9'

services:
  postgres:
    extends:
      file: docker-compose.yml
      service: postgres
    ports:
      - '5432:5432'      # expose to host for psql

  redis:
    extends:
      file: docker-compose.yml
      service: redis
    ports:
      - '6379:6379'

# No 'app' service — run the app locally via `pnpm dev`
```

Jalankan:

```bash
docker compose -f docker-compose.dev.yml up -d
pnpm dev                                # app runs on host
```

## Hal yang tidak disediakan oleh pendekatan ini {#what-this-doesnt-give-you}

- **Multi-host** — untuk kebutuhan ini, gunakan `docker swarm deploy`
  atau beralih ke Kubernetes.
- **Autoscaling per aplikasi** berdasarkan metrik CPU/memori —
  autoscaler Omnitron bekerja di dalam daemon, bukan di level kontainer.
- **TLS / DNS terkelola** — tambahkan nginx-proxy / Caddy / Traefik
  di depan, atau gunakan load balancer terkelola.
- **Multi-region** — lakukan deployment per region; koordinasikan melalui
  DNS atau mode cluster Omnitron.

Untuk kebutuhan tersebut, lihat [Kubernetes](./kubernetes.md) atau
[Cluster + Fleet](./../omnitron/cluster.md).

## Lihat juga {#see-also}

- [Ikhtisar deployment](./index.md)
- [Praktik terbaik](./../omnitron/best-practices.md)
- [Konfigurasi](./../omnitron/configuration.md) — referensi `omnitron.config.ts`
