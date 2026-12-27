---
sidebar_position: 2
id: "id/deployment/docker"
slug: "/id/docs/deployment/docker"
title: "Panduan Docker Compose"
description: "Terapkan stack yang diawasi oleh Omnitron sebagai satu file docker-compose."
locale: "id"
canonicalId: "deployment/docker"
canonicalSha256: "ee450e1374445fe0"
---

# Panduan Docker Compose {#docker-compose}

Jalur tercepat dari `pnpm dev` menuju "berjalan di server".
Cocok untuk staging, produksi single-host, lingkungan demo,
dan paritas pengembangan (dev parity).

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
      DATABASE_URL: postgres://platform:${DB_PASS}@postgres:5432/platform
      REDIS_URL:    redis://redis:6379
      JWT_SECRET:   ${JWT_SECRET}
      HOME:         /var/lib/omnitron   # daemon state → $HOME/.omnitron
    volumes:
      - omnitron-data:/var/lib/omnitron
    ports:
      - '3001:3001'      # api HTTP (per-app Netron transport)
      - '9801:9801'      # daemon Netron HTTP RPC
    depends_on:
      postgres: { condition: service_healthy }
      redis:    { condition: service_healthy }
    command: ['omnitron', 'up', '--foreground']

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

`omnitron up --foreground` menjaga daemon tetap terpasang ke
foreground kontainer agar kebijakan restart Docker dapat berfungsi.

> **Console UI (port 9800) disajikan oleh kontainer
> `omnitron-nginx` terpisah yang diprovisikan oleh daemon melalui
> Docker API**, bukan oleh proses daemon itu sendiri. Port milik
> daemon sendiri adalah: `9700` (TCP fleet RPC), `9801` (Netron HTTP RPC),
> `9802` (Netron WebSocket), `9803` (`/metrics` + `/healthz`).
> Nginx melakukan proxy `9800 → 9801/9802` melalui `host.docker.internal`. Jika
> Anda menjalankan daemon di dalam kontainer ini dan ingin daemon mengelola
> kontainer infra/console pendamping, mount soket Docker
> (`/var/run/docker.sock`) dan akses daemon melalui host. Sebagai gantinya,
> banyak penerapan single-container menjalankan daemon dengan
> `--no-infra` dan memasang nginx mereka sendiri di depan (layanan `nginx`
> di bawah ini).

## Dockerfile {#the-dockerfile}

```dockerfile
# Dockerfile
FROM node:22-alpine AS builder
WORKDIR /app

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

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

RUN apk add --no-cache tini && corepack enable && corepack prepare pnpm@latest --activate

# Copy built artefacts only
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages      ./packages
COPY --from=builder /app/apps          ./apps
COPY --from=builder /app/omnitron.config.ts ./

# Non-root user
RUN addgroup -S omni && adduser -S omni -G omni && \
    mkdir -p /var/lib/omnitron && chown -R omni:omni /var/lib/omnitron
USER omni

# Daemon state lives under $HOME/.omnitron — point HOME at the volume.
ENV NODE_ENV=production HOME=/var/lib/omnitron
EXPOSE 3001 9801 9802 9803

ENTRYPOINT ['/sbin/tini', '--']
CMD ['pnpm', 'omnitron', 'up', '--foreground']
```

Pilihan utama:

- **Multi-stage**: artefak build ditinggalkan pada tahap builder;
  image runtime tetap berukuran kecil (~150 MB).
- **`tini` PID 1**: membersihkan proses zombie dari worker hasil fork;
  meneruskan sinyal dengan benar ke daemon.
- **Pengguna non-root**: pengerasan keamanan (hardening) standar.
- **Tanpa `npm install` saat runtime**: image yang dapat diprediksi.

## File `.env` {#env-file}

```bash
# .env (gitignored)
DB_PASS=$(openssl rand -hex 32)
JWT_SECRET=$(openssl rand -hex 48)
```

`docker compose` memuat `.env` secara otomatis dari direktori kerja.
Untuk penerapan nyata, ambil nilai dari secret manager dan suntikkan
sebagai variabel lingkungan saat kontainer dimulai.

## Volume {#volumes}

Tiga volume persisten:

| Volume | Mount | Tujuan |
| ------ | ----- | ------- |
| `pg-data` | `/var/lib/postgresql/data` | Data Postgres |
| `redis-data` | `/data` | Snapshot Redis |
| `omnitron-data` | `/var/lib/omnitron` | State daemon (`$HOME/.omnitron`): state SQLite di `data/daemon-state.db`, rahasia (secrets), log |

**Cadangkan `pg-data` secara berkala** — itu adalah satu-satunya volume yang
kehilangannya berakibat fatal. Sisanya dapat direkonstruksi ulang.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app omnitron backup create
```

## Build + kirim {#build--ship}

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

`healthcheck` compose untuk kontainer aplikasi:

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

`omnitron ping` mengembalikan 0 ketika daemon dapat dijangkau.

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

Untuk produksi, kirim ke Loki / Datadog / Cloudwatch melalui
driver logging docker:

```yaml
services:
  app:
    logging:
      driver: 'loki'
      options:
        loki-url: 'https://loki.example.com/loki/api/v1/push'
```

## Batas sumber daya {#resource-limits}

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

`docker compose up` menghormati pengaturan ini sebagai batas lunak (soft limits); `docker swarm
deploy` memberlakukannya secara ketat.

## Memperbarui stack {#updating-the-stack}

Pembaruan bergulir (rolling update) tanpa waktu henti pada satu host:

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Untuk zero-downtime sejati, jalankan daemon di dalam kontainer dengan
`omnitron reload` alih-alih melakukan restart:

```bash
docker compose exec app omnitron reload
```

Cara ini berhasil karena reload memutar ulang worker di dalam daemon yang
sedang berjalan — tanpa restart kontainer.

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

## Apa yang tidak disediakan oleh pendekatan ini {#what-this-doesnt-give-you}

- **Multi-host** — untuk itu, gunakan `docker swarm deploy` atau beralih ke
  Kubernetes.
- **Autoscaling per aplikasi** berdasarkan metrik CPU/memori —
  autoscaler Omnitron bekerja di dalam daemon, bukan pada
  tingkat kontainer.
- **TLS / DNS terkelola** — pasang nginx-proxy / Caddy / Traefik
  di depan, atau gunakan LB terkelola.
- **Multi-region** — terapkan per region; koordinasikan melalui DNS atau
  mode klaster Omnitron.

Untuk kebutuhan tersebut, lihat [Kubernetes](./kubernetes.md) atau
[Klaster + Fleet](./../omnitron/cluster.md).

## Lihat juga {#see-also}

- [Ringkasan penerapan](./index.md)
- [Praktik terbaik](./../omnitron/best-practices.md)
- [Konfigurasi](./../omnitron/configuration.md) — referensi `omnitron.config.ts`
