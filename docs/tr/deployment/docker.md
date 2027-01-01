---
sidebar_position: 2
id: "tr/deployment/docker"
slug: "/tr/docs/deployment/docker"
title: "Docker Compose ile Dağıtım"
description: "Omnitron gözetimindeki bir yığını tek bir docker-compose dosyası olarak dağıtın."
locale: "tr"
canonicalId: "deployment/docker"
canonicalSha256: "3a4ff959231b73cc"
---

# Docker Compose ile Dağıtım {#docker-compose}

`pnpm dev` aşamasından "sunucuda çalışma" aşamasına giden en hızlı yol.
Hazırlık (staging), tek sunuculu üretim, demo ortamları ve geliştirme
eşitliği için uygundur.

## En sade compose dosyası {#the-minimal-compose-file}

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
çalışabilmesi için arka plan servisini (daemon) konteynerin ön planına
bağlı tutar.

> **Console arayüzü (9800 portu), arka plan servisi sürecinin kendisi
> tarafından değil, arka plan servisinin Docker API üzerinden sağladığı
> ayrı bir `omnitron-nginx` konteyneri tarafından sunulur.** Arka plan
> servisinin kendi portları şunlardır: `9700` (TCP filo RPC), `9801`
> (Netron HTTP RPC), `9802` (Netron WebSocket), `9803` (`/metrics` + `/healthz`).
> Nginx, `host.docker.internal` üzerinden `9800 → 9801/9802` yönlendirmesini
> yapar. Arka plan servisini bu konteynerin içinde çalıştırıyor ve kardeş
> altyapı/Console konteynerlerini yönetmesini istiyorsanız, Docker soketini
> (`/var/run/docker.sock`) bağlayın (mount) ve ana makine üzerinden arka plan
> servisine erişin. Birçok tek konteynerli dağıtımda ise bunun yerine arka
> plan servisi `--no-infra` ile çalıştırılır ve önüne kendi nginx'i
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
CMD ["pnpm", "omnitron", "up", "--foreground"]
```

Temel tercihler:

- **Çok aşamalı (Multi-stage)**: derleme çıktıları builder aşamasında
  bırakılır; çalışma zamanı imajı küçük kalır (~150 MB).
- **`tini` PID 1**: çatallanan (fork) worker süreçlerinden kalan zombi
  süreçleri temizler; sinyalleri arka plan servisine doğru şekilde iletir.
- **Root olmayan kullanıcı**: standart güvenlik sıkılaştırması.
- **Çalışma zamanında `npm install` yok**: öngörülebilir imaj.

## `.env` dosyası {#env-file}

Kabuğunuzda rastgele gizli anahtarlar (secret) oluşturun ve gerçek değerleri
`.env` dosyasına yazın (Docker Compose, `.env` dosyaları içinde `$(...)`
kabuk ikamelerini **çalıştırmaz** — `.env` içine `$(openssl ...)` yazmak,
parolanız olarak komutun düz metnini atayacaktır):

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose`, çalışma dizinindeki `.env` dosyasını otomatik olarak yükler.
Gerçek dağıtımlarda değerleri bir gizli anahtar yöneticisinden (secret manager)
alın ve konteyner başlatılırken ortam değişkeni olarak enjekte edin.

## Birimler (Volumes) {#volumes}

Üç kalıcı birim:

| Birim | Bağlama Noktası | Amaç |
| ----- | --------------- | ---- |
| `pg-data` | `/var/lib/postgresql/data` | Postgres verileri |
| `redis-data` | `/data` | Redis anlık görüntüleri |
| `omnitron-data` | `/var/lib/omnitron` | Arka plan servisi durumu (`OMNITRON_HOME`): `data/daemon-state.db` konumundaki SQLite durumu, gizli anahtarlar, günlükler |

**`pg-data` birimini düzenli olarak yedekleyin** — kaybı telafi edilemez
olan tek birim budur. Geri kalanlar yeniden oluşturulabilir.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app omnitron backup create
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

Arka plan servisine erişilebildiğinde `omnitron ping` 0 döndürür.

## Günlükleme (Logging) {#logging}

Uygulama günlükleri stdout'a (pino JSON) yazılır; compose bunları kendi
günlük sürücüsüne iletir:

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

Üretim ortamında Docker günlük sürücüsü aracılığıyla Loki / Datadog /
Cloudwatch sistemlerine gönderin:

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

`docker compose up` bunları esnek sınırlar (soft limits) olarak dikkate alır;
`docker swarm deploy` ise bunları zorunlu kılar.

## Yığını güncelleme {#updating-the-stack}

Tek ana makinede kesintisiz kademeli güncelleme (rolling update):

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Konteyneri yeniden başlatmadan kesintisiz worker değişimi için bootstrap
modundaki belirli bir uygulamayı `omnitron reload <app>` ile hedefleyin:

```bash
docker compose exec app omnitron reload my-api
```

Belirli bir `<app>` geçmek, bootstrap modundaki uygulamalar için kademeli
worker yeniden yüklemesi (çok örnekli havuzlarda kesintisiz boşaltma/draining
ile) gerçekleştiren ve klasik modda standart yeniden başlatmaya geri dönen
`reloadApp` işlevini çağırır. `<app>` değerini atlamak (veya `all` geçmek),
kademeli yeniden yükleme yerine her uygulamayı yeniden başlatan `restartAll()`
işlevini çağırır.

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

## Bu yaklaşımın sağlamadıkları {#what-this-doesnt-give-you}

- **Çoklu ana makine (Multi-host)** — bunun için `docker swarm deploy`
  kullanın veya Kubernetes'e geçin.
- **CPU/bellek metriklerine dayalı uygulama bazlı otomatik ölçeklendirme** —
  Omnitron'un otomatik ölçekleyicisi konteyner düzeyinde değil, arka plan
  servisi içinde çalışır.
- **Yönetilen TLS / DNS** — önüne nginx-proxy / Caddy / Traefik veya
  yönetilen bir yük dengeleyici (LB) koyun.
- **Çoklu bölge (Multi-region)** — bölge başına dağıtım yapın; DNS veya
  Omnitron küme (cluster) modu aracılığıyla koordine edin.

Bunlar için [Kubernetes](./kubernetes.md) veya
[Küme + Filo](./../omnitron/cluster.md) belgelerine bakın.

## Ayrıca bakınız {#see-also}

- [Dağıtıma genel bakış](./index.md)
- [En iyi uygulamalar](./../omnitron/best-practices.md)
- [Yapılandırma](./../omnitron/configuration.md) — `omnitron.config.ts` başvuru kılavuzu
