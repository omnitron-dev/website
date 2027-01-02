---
sidebar_position: 2
id: "tr/deployment/docker"
slug: "/tr/docs/deployment/docker"
title: "Docker Compose ile Dağıtım"
description: "Omnitron tarafından yönetilen bir yığını tek bir docker-compose dosyası olarak dağıtın."
locale: "tr"
canonicalId: "deployment/docker"
canonicalSha256: "e62d957f61d2eab9"
---

# Docker Compose {#docker-compose}

`pnpm dev` aşamasından "sunucuda çalışır" duruma geçmenin en hızlı yolu.
Staging, tek sunuculu (single-host) prodüksiyon, demo ortamları ve
geliştirme ortamı eşitliği (dev parity) için uygundur.

## En minimal compose dosyası {#the-minimal-compose-file}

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

`omnitron up --foreground`, Docker'ın yeniden başlatma politikasının
(restart policy) çalışabilmesi için daemon'ı konteynerin ön planına
bağlı tutar.

> **Console arayüzü (port 9800), daemon sürecinin kendisi tarafından
> değil, daemon'ın Docker API üzerinden sağladığı ayrı bir
> `omnitron-nginx` konteyneri tarafından sunulur.** Daemon'ın kendi
> portları şunlardır: `9700` (TCP filo RPC), `9801` (Netron HTTP RPC),
> `9802` (Netron WebSocket), `9803` (`/metrics` + `/healthz`).
> Nginx, `host.docker.internal` üzerinden `9800 → 9801/9802`
> yönlendirmesini yapar. Daemon'ı bu konteyner içinde çalıştırıyor ve
> kardeş altyapı/konsol konteynerlerini yönetmesini istiyorsanız Docker
> soketini (`/var/run/docker.sock`) bağlayın ve daemon'a ana makine (host)
> üzerinden erişin. Birçok tek konteynerli dağıtımda bunun yerine daemon
> `--no-infra` ile çalıştırılır ve önüne kendi nginx servisleri
> (aşağıdaki `nginx` servisi) konur.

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

Önemli tercihler:

- **Çok aşamalı (Multi-stage)**: Derleme çıktıları builder aşamasında
  bırakılır; çalışma zamanı imajı küçük kalır (~150 MB).
- **`tini` PID 1**: Çatallanan worker'lardan kalan zombi süreçleri
  temizler; sinyalleri daemon'a doğru şekilde iletir.
- **Root olmayan kullanıcı**: Standart güvenlik sıkılaştırması.
- **Çalışma zamanında `npm install` yok**: Öngörülebilir imaj.

## `.env` dosyası {#env-file}

Kabuğunuzda rastgele gizli anahtarlar (secret) oluşturun ve gerçek
değerleri `.env` dosyasına yazın (Docker Compose, `.env` dosyaları
içindeki `$(...)` kabuk ikamelerini **çalıştırmaz** — `.env` içine
`$(openssl ...)` yazmak, parola olarak komutun düz metin halini
atamanıza neden olur):

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose`, çalışma dizinindeki `.env` dosyasını otomatik olarak
yükler. Gerçek dağıtımlarda değerleri bir secret yöneticisinden alın ve
konteyner başlatılırken ortam değişkeni (env) olarak enjekte edin.

## Volume'lar {#volumes}

Üç kalıcı volume:

| Volume | Bağlama Noktası | Amaç |
| ------ | --------------- | ---- |
| `pg-data` | `/var/lib/postgresql/data` | Postgres verileri |
| `redis-data` | `/data` | Redis anlık görüntüleri (snapshots) |
| `omnitron-data` | `/var/lib/omnitron` | Daemon durumu (`OMNITRON_HOME`): `data/daemon-state.db` konumundaki SQLite durumu, gizli anahtarlar, loglar |

**`pg-data` volume'unu düzenli olarak yedekleyin** — kaybı felaketle
sonuçlanacak tek volume budur. Geri kalanı yeniden oluşturulabilir.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app pnpm omnitron backup create
```

## Derleme ve dağıtım {#build--ship}

```bash
# Build local:
docker compose build

# Tag + push to a registry:
docker build -t registry.example.com/platform:$(git rev-parse --short HEAD) .
docker push registry.example.com/platform:$(git rev-parse --short HEAD)

# Deploy on the target host:
ssh server "cd /srv/platform && docker compose pull && docker compose up -d"
```

## Sağlık kontrolleri {#health-checks}

Uygulama konteyneri için compose `healthcheck` tanımı:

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

`omnitron ping`, daemon erişilebilir olduğunda 0 döndürür.

## Loglama {#logging}

Uygulama logları stdout'a (pino JSON) yazılır; compose bunları kendi
loglama sürücüsüne iletir:

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

Prodüksiyon ortamında, docker loglama sürücüsü aracılığıyla
Loki / Datadog / Cloudwatch'a gönderin:

```yaml
services:
  app:
    logging:
      driver: 'loki'
      options:
        loki-url: 'https://loki.example.com/loki/api/v1/push'
```

## Kaynak sınırları {#resource-limits}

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

`docker compose up` bunları esnek sınırlar (soft limits) olarak dikkate
alır; `docker swarm deploy` ise zorunlu kılar.

## Yığını güncelleme {#updating-the-stack}

Tek bir sunucuda kesintisiz (zero-downtime) sıralı güncelleme:

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Konteyneri yeniden başlatmadan kesintisiz worker değişimi için,
`omnitron reload <app>` ile belirli bir bootstrap-modlu uygulamayı
hedefleyin:

```bash
docker compose exec app pnpm omnitron reload my-api
```

Belirli bir `<app>` geçmek, bootstrap-modlu uygulamalar için sıralı
worker yeniden yüklemesi (çoklu örnek havuzlarında kesintisiz boşaltma
ile) gerçekleştiren ve klasik modda standart bir yeniden başlatmaya
dönen `reloadApp` işlevini çağırır. `<app>` belirtilmemesi (veya `all`
geçilmesi), sıralı yeniden yükleme yapmak yerine her uygulamayı yeniden
başlatan `restartAll()` işlevini çağırır.

## Geliştirme ortamı için Compose {#compose-for-dev}

Ayrı bir `docker-compose.dev.yml` dosyası:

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

Başlatma:

```bash
docker compose -f docker-compose.dev.yml up -d
pnpm dev                                # app runs on host
```

## Bunun size sağlamadıkları {#what-this-doesnt-give-you}

- **Çoklu sunucu (Multi-host)** — bunun için `docker swarm deploy`
  kullanın veya Kubernetes'e geçin.
- **CPU/bellek metriklerine dayalı uygulama bazlı otomatik ölçekleme** —
  Omnitron'un otomatik ölçekleyicisi konteyner düzeyinde değil, daemon
  içinde çalışır.
- **Yönetilen TLS / DNS** — önüne nginx-proxy / Caddy / Traefik veya
  yönetilen bir yük dengeleyici (LB) koyun.
- **Çoklu bölge (Multi-region)** — bölge bazında dağıtım yapın; DNS veya
  Omnitron küme (cluster) modu ile koordine edin.

Bunlar için [Kubernetes](./kubernetes.md) veya
[Küme + Filo](./../omnitron/cluster.md) belgelerine bakın.

## Ayrıca bakınız {#see-also}

- [Dağıtıma genel bakış](./index.md)
- [En iyi uygulamalar](./../omnitron/best-practices.md)
- [Yapılandırma](./../omnitron/configuration.md) — `omnitron.config.ts` referansı
