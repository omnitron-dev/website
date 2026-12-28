---
sidebar_position: 2
id: "tr/deployment/docker"
slug: "/tr/docs/deployment/docker"
title: "Docker Compose ile Dağıtım"
description: "Omnitron tarafından denetlenen bir yığını tek bir docker-compose dosyası olarak dağıtın."
locale: "tr"
canonicalId: "deployment/docker"
canonicalSha256: "7fc589029f0a7928"
---

# Docker Compose ile Dağıtım {#docker-compose}

`pnpm dev` aşamasından "sunucuda çalışır" duruma geçmenin en hızlı yolu.
Hazırlık (staging), tek sunuculu üretim (production), demo
ortamları ve geliştirme ortamı eşitliği (dev parity) için uygundur.

## Minimal compose dosyası {#the-minimal-compose-file}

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
      JWT_SECRET:    ${JWT_SECRET}
      OMNITRON_HOME: /var/lib/omnitron   # persistent controller state directory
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

`omnitron up --foreground`, Docker'ın yeniden başlatma politikasının
çalışabilmesi için daemon'ı konteynerin ön planına (foreground) bağlı tutar.

> **Console UI (9800 numaralı port), daemon sürecinin kendisi tarafından değil,
> daemon'ın Docker API üzerinden sağladığı ayrı bir `omnitron-nginx` konteyneri
> tarafından sunulur.** Daemon'ın kendi portları şunlardır: `9700` (TCP filo RPC),
> `9801` (Netron HTTP RPC), `9802` (Netron WebSocket), `9803` (`/metrics` + `/healthz`).
> Nginx, `host.docker.internal` üzerinden `9800 → 9801/9802` yönlendirmesi yapar.
> Daemon'ı bu konteynerin içinde çalıştırıyor ve kardeş altyapı/konsol
> konteynerlerini yönetmesini istiyorsanız, Docker soketini
> (`/var/run/docker.sock`) bağlayın ve daemon'a ana makine (host) üzerinden erişin.
> Tek konteynerli birçok dağıtımda bunun yerine daemon `--no-infra` ile
> çalıştırılır ve önüne kendi nginx servisleri (aşağıdaki `nginx` servisi) konur.

## Dockerfile yapısı {#the-dockerfile}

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

# Point OMNITRON_HOME at the persistent volume (never repurpose login HOME).
ENV NODE_ENV=production OMNITRON_HOME=/var/lib/omnitron
EXPOSE 3001 9801 9802 9803

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["pnpm", "omnitron", "up", "--foreground"]
```

Temel tercihler:

- **Çok aşamalı (Multi-stage)**: Derleme artıkları builder aşamasında
  bırakılır; çalışma zamanı imajı küçük (~150 MB) kalır.
- **`tini` PID 1**: Çatallanan (forked) worker süreçlerinden kalan
  zombi süreçleri temizler; sinyalleri daemon'a doğru şekilde iletir.
- **Root olmayan kullanıcı (Non-root user)**: Standart güvenlik sıkılaştırması.
- **Çalışma zamanında `npm install` yok**: Öngörülebilir imaj.

## `.env` dosyası {#env-file}

Kabuğunuzda rastgele gizli anahtarlar üretin ve gerçek (literal) değerleri
`.env` dosyasına yazın (Docker Compose `.env` dosyaları içinde `$(...)` kabuk
ikamelerini **çalıştırmaz** — `.env` içine `$(openssl ...)` koymak parolanızı
doğrudan o komut metni olarak ayarlar):

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose`, çalışma dizinindeki `.env` dosyasını otomatik olarak yükler.
Gerçek dağıtımlar için değerleri bir gizli anahtar yöneticisinden (secret manager)
alın ve konteyner başlangıcında ortam değişkeni olarak enjekte edin.

## Kalıcı birimler (Volumes) {#volumes}

Üç kalıcı birim:

| Birim | Bağlama Noktası | Amaç |
| ------ | ----- | ------- |
| `pg-data` | `/var/lib/postgresql/data` | Postgres verileri |
| `redis-data` | `/data` | Redis anlık görüntüleri (snapshots) |
| `omnitron-data` | `/var/lib/omnitron` | Daemon durumu (`OMNITRON_HOME`): `data/daemon-state.db` konumunda SQLite durumu, gizli anahtarlar, loglar |

**`pg-data` birimini düzenli olarak yedekleyin** — kaybı felakete yol açacak
tek birim budur. Geri kalanı yeniden oluşturulabilir.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app omnitron backup create
```

## Derleme ve yayınlama {#build--ship}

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

Uygulama logları stdout'a (pino JSON) gider; compose bunları kendi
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

Üretim ortamı için docker loglama sürücüsü aracılığıyla
Loki / Datadog / Cloudwatch'a gönderin:

```yaml
services:
  app:
    logging:
      driver: 'loki'
      options:
        loki-url: 'https://loki.example.com/loki/api/v1/push'
```

## Kaynak limitleri {#resource-limits}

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

`docker compose up` bunları esnek (soft) limitler olarak dikkate alır;
`docker swarm deploy` ise zorunlu kılar.

## Yığını güncelleme {#updating-the-stack}

Tek bir ana makinede kesintisiz (zero-downtime) sıralı güncelleme:

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Gerçek anlamda kesintisiz güncelleme için, konteyner içindeki daemon'ı
yeniden başlatmak yerine `omnitron reload` ile çalıştırın:

```bash
docker compose exec app omnitron reload
```

Bu yöntem, reload işleminin worker'ları çalışan daemon içinde
döngüye sokması sayesinde çalışır — konteyner yeniden başlatılmaz.

## Geliştirme için Compose {#compose-for-dev}

Ayrı bir `docker-compose.dev.yml`:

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

## Neleri sağlamaz {#what-this-doesnt-give-you}

- **Çoklu ana makine (Multi-host)** — bunun için `docker swarm deploy`
  kullanın veya Kubernetes'e geçin.
- **CPU/bellek metriklerine dayalı uygulama bazlı otomatik ölçekleme** —
  Omnitron'un otomatik ölçekleyicisi konteyner düzeyinde değil,
  daemon içinde çalışır.
- **Yönetilen TLS / DNS** — önüne nginx-proxy / Caddy / Traefik ya da
  yönetilen bir yük dengeleyici (LB) koyun.
- **Çoklu bölge (Multi-region)** — her bölge için ayrı dağıtım yapın;
  koordinasyonu DNS veya Omnitron küme (cluster) modu üzerinden sağlayın.

Bunlar için [Kubernetes](./kubernetes.md) veya
[Küme + Filo](./../omnitron/cluster.md) belgelerine bakın.

## Ayrıca bakınız {#see-also}

- [Dağıtıma genel bakış](./index.md)
- [En iyi uygulamalar](./../omnitron/best-practices.md)
- [Yapılandırma](./../omnitron/configuration.md) — `omnitron.config.ts` referansı
