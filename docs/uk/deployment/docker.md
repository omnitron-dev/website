---
sidebar_position: 2
id: "uk/deployment/docker"
slug: "/uk/docs/deployment/docker"
title: "Розгортання через Docker Compose"
description: "Розгортайте стек під керуванням Omnitron за допомогою єдиного файлу docker-compose."
locale: "uk"
canonicalId: "deployment/docker"
canonicalSha256: "e62d957f61d2eab9"
---

# Розгортання через Docker Compose {#docker-compose}

Найшвидший шлях від `pnpm dev` до «запущено на сервері».
Підходить для стейджингу, продакшену на одному хості,
демо-середовищ і відповідності до dev-середовища.

## Мінімальний файл compose {#the-minimal-compose-file}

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

`omnitron up --foreground` утримує демон приєднаним до переднього
плану контейнера, щоб працювала політика перезапуску Docker.

> **Інтерфейс Console (порт 9800) обслуговується окремим
> контейнером `omnitron-nginx`, який демон розгортає через
> Docker API**, а не самим процесом демона. Власні порти
> демона: `9700` (TCP fleet RPC), `9801` (Netron HTTP RPC),
> `9802` (Netron WebSocket), `9803` (`/metrics` + `/healthz`).
> Nginx проксує `9800 → 9801/9802` через `host.docker.internal`. Якщо
> ви запускаєте демон усередині цього контейнера і хочете, щоб він
> керував сусідніми інфраструктурними контейнерами або контейнером консолі,
> змонтуйте сокет Docker (`/var/run/docker.sock`) і забезпечте доступ
> до демона на хості. Натомість багато розгортань в одному контейнері
> запускають демон із `--no-infra` і ставлять перед ним власний nginx
> (сервіс `nginx` нижче).

## Файл Dockerfile {#the-dockerfile}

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

Ключові рішення:

- **Багатоетапна збірка (multi-stage)**: артефакти збірки залишаються
  на етапі builder; фінальний runtime-образ залишається компактним (~150 МБ).
- **`tini` як PID 1**: збирає зомбі-процеси від дочірніх (forked)
  воркерів; коректно пересилає сигнали демону.
- **Непривілейований користувач**: стандартне посилення безпеки.
- **Без `npm install` під час виконання**: передбачуваний образ.

## Файл `.env` {#env-file}

Згенеруйте випадкові секрети у вашій оболонці та запишіть буквальні значення до `.env`
(Docker Compose **не** виконує підстановки оболонки `$(...)` усередині файлів `.env`
— якщо вказати `$(openssl ...)` у `.env`, паролем стане буквальний рядок команди):

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose` автоматично завантажує `.env` із робочої директорії.
Для реальних розгортань беріть секрети зі сховища секретів (secret manager)
і передавайте їх як змінні середовища під час запуску контейнера.

## Томи (Volumes) {#volumes}

Три постійні томи:

| Том | Точка монтування | Призначення |
| --- | ---------------- | ----------- |
| `pg-data` | `/var/lib/postgresql/data` | Дані Postgres |
| `redis-data` | `/data` | Знімки Redis |
| `omnitron-data` | `/var/lib/omnitron` | Стан демона (`OMNITRON_HOME`): стан SQLite у `data/daemon-state.db`, секрети, логи |

**Регулярно створюйте резервні копії `pg-data`** — це єдиний том,
втрата якого є катастрофічною. Усе інше можна відновити.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app pnpm omnitron backup create
```

## Збірка та доставка {#build--ship}

```bash
# Build local:
docker compose build

# Tag + push to a registry:
docker build -t registry.example.com/platform:$(git rev-parse --short HEAD) .
docker push registry.example.com/platform:$(git rev-parse --short HEAD)

# Deploy on the target host:
ssh server "cd /srv/platform && docker compose pull && docker compose up -d"
```

## Перевірки стану (Health checks) {#health-checks}

Секція `healthcheck` у compose для контейнера застосунку:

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

`omnitron ping` повертає 0, коли демон доступний.

## Логування {#logging}

Логи застосунку надходять у stdout (pino JSON); compose передає їх
своєму драйверу логування:

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

Для продакшену надсилайте логи в Loki / Datadog / Cloudwatch через
драйвер логування Docker:

```yaml
services:
  app:
    logging:
      driver: 'loki'
      options:
        loki-url: 'https://loki.example.com/loki/api/v1/push'
```

## Обмеження ресурсів {#resource-limits}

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

`docker compose up` враховує їх як м'які обмеження; `docker swarm
deploy` застосовує їх примусово.

## Оновлення стека {#updating-the-stack}

Плавне оновлення без простою (zero-downtime rolling update) на одному хості:

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Для заміни воркерів без простою і без перезапуску контейнера вкажіть
конкретний застосунок у режимі bootstrap за допомогою `omnitron reload <app>`:

```bash
docker compose exec app pnpm omnitron reload my-api
```

Передача конкретного `<app>` викликає `reloadApp`, який виконує плавне
перезавантаження воркерів для застосунків у режимі bootstrap (із поступовим
вичерпанням запитів без простою у багатоінстансних пулах) і повертається до
стандартного перезапуску в класичному режимі. Якщо пропустити `<app>` (або
передати `all`), викликається `restartAll()`, що перезапускає всі застосунки
замість плавного перезавантаження.

## Compose для розробки {#compose-for-dev}

Окремий `docker-compose.dev.yml`:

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

Запуск:

```bash
docker compose -f docker-compose.dev.yml up -d
pnpm dev                                # app runs on host
```

## Чого це не дає {#what-this-doesnt-give-you}

- **Робота на кількох хостах (multi-host)** — для цього використовуйте
  `docker swarm deploy` або переходьте на Kubernetes.
- **Автомасштабування окремих застосунків** на основі метрик CPU/пам'яті —
  автомасштабувальник Omnitron працює всередині демона, а не на рівні
  контейнерів.
- **Керований TLS / DNS** — поставте попереду nginx-proxy / Caddy / Traefik
  або керований балансувальник навантаження (LB).
- **Мультирегіональність** — розгортайте в кожному регіоні окремо;
  координуйте через DNS або кластерний режим Omnitron.

Для цих сценаріїв дивіться [Kubernetes](./kubernetes.md) або
[Кластер і флот](./../omnitron/cluster.md).

## Дивіться також {#see-also}

- [Огляд розгортання](./index.md)
- [Найкращі практики](./../omnitron/best-practices.md)
- [Конфігурація](./../omnitron/configuration.md) — довідник `omnitron.config.ts`
