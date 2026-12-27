---
sidebar_position: 2
id: "uk/deployment/docker"
slug: "/uk/docs/deployment/docker"
title: "Розгортання через Docker Compose"
description: "Розгортайте стек під керуванням Omnitron як єдиний файл docker-compose."
locale: "uk"
canonicalId: "deployment/docker"
canonicalSha256: "ee450e1374445fe0"
---

# Розгортання через Docker Compose {#docker-compose}

Найшвидший шлях від `pnpm dev` до «запуску на сервері».
Підходить для проміжного середовища (staging), продакшену на одному хості,
демонстраційних середовищ та узгодженості з локальною розробкою.

## Мінімальний compose-файл {#the-minimal-compose-file}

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

`omnitron up --foreground` утримує демон на передньому плані
контейнера, щоб політика перезапуску Docker працювала належним чином.

> **Інтерфейс Console UI (порт 9800) обслуговується окремим
> контейнером `omnitron-nginx`, який демон розгортає через
> Docker API**, а не самим процесом демона. Власні порти
> демона: `9700` (TCP fleet RPC), `9801` (Netron HTTP RPC),
> `9802` (Netron WebSocket), `9803` (`/metrics` + `/healthz`).
> Nginx проксіює `9800 → 9801/9802` через `host.docker.internal`. Якщо
> ви запускаєте демон усередині цього контейнера і хочете, щоб він керував
> сусідніми інфраструктурними контейнерами та контейнерами консолі, змонтуйте сокет Docker
> (`/var/run/docker.sock`) і звертайтеся до демона на хості. Натомість у багатьох
> одноконтейнерних розгортаннях демон запускають із
> `--no-infra` і ставлять перед ним власний nginx (сервіс `nginx`
> нижче).

## Файл Dockerfile {#the-dockerfile}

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

Ключові рішення:

- **Багатоетапне збирання (Multi-stage)**: артефакти збирання залишаються на етапі builder;
  образ часу виконання лишається компактним (~150 МБ).
- **`tini` як PID 1**: прибирає зомбі-процеси від дочірніх воркерів;
  коректно передає сигнали демону.
- **Непривілейований користувач**: стандартне посилення безпеки.
- **Без `npm install` під час запуску**: передбачуваний образ.

## Файл `.env` {#env-file}

```bash
# .env (gitignored)
DB_PASS=$(openssl rand -hex 32)
JWT_SECRET=$(openssl rand -hex 48)
```

`docker compose` автоматично завантажує `.env` із робочого каталогу.
Для реальних розгортань отримуйте секрети зі сховища секретів і передавайте
їх як змінні середовища під час запуску контейнера.

## Томи {#volumes}

Три постійні томи:

| Том | Точка монтування | Призначення |
| --- | ---------------- | ----------- |
| `pg-data` | `/var/lib/postgresql/data` | Дані Postgres |
| `redis-data` | `/data` | Знімки Redis |
| `omnitron-data` | `/var/lib/omnitron` | Стан демона (`$HOME/.omnitron`): стан SQLite у `data/daemon-state.db`, секрети, журнали |

**Регулярно створюйте резервні копії `pg-data`** — це єдиний том,
втрата якого є критичною. Усе інше можна відновити.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app omnitron backup create
```

## Збирання та доставка {#build--ship}

```bash
# Build local:
docker compose build

# Tag + push to a registry:
docker build -t registry.example.com/platform:$(git rev-parse --short HEAD) .
docker push registry.example.com/platform:$(git rev-parse --short HEAD)

# Deploy on the target host:
ssh server "cd /srv/platform && docker compose pull && docker compose up -d"
```

## Перевірка справності {#health-checks}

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

## Журналювання {#logging}

Журнали застосунку виводяться в stdout (pino JSON); compose переспрямовує їх до свого
драйвера журналювання:

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

Для продакшену надсилайте журнали до Loki / Datadog / Cloudwatch через
драйвер журналювання Docker:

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

Плавне оновлення без простою на одному хості:

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Для справжнього оновлення без простою запускайте демон у контейнері з
`omnitron reload` замість перезапуску:

```bash
docker compose exec app omnitron reload
```

Це працює, оскільки перезавантаження циклічно оновлює воркери всередині запущеного
демона — без перезапуску контейнера.

## Compose для розробки {#compose-for-dev}

Окремий файл `docker-compose.dev.yml`:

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

## Чого це рішення не надає {#what-this-doesnt-give-you}

- **Багатохостове розгортання** — для цього використовуйте `docker swarm deploy` або переходьте на
  Kubernetes.
- **Автомасштабування на рівні окремого застосунку** на основі метрик CPU/пам'яті —
  автомасштабувальник Omnitron працює всередині демона, а не на
  рівні контейнерів.
- **Керований TLS / DNS** — розмістіть спереду nginx-proxy / Caddy / Traefik
  або керований балансувальник навантаження (LB).
- **Мультирегіональність** — розгортайте в кожному регіоні окремо; координуйте через DNS або
  кластерний режим Omnitron.

Для таких сценаріїв дивіться [Kubernetes](./kubernetes.md) або
[Кластер і флот](./../omnitron/cluster.md).

## Дивіться також {#see-also}

- [Огляд розгортання](./index.md)
- [Найкращі практики](./../omnitron/best-practices.md)
- [Конфігурація](./../omnitron/configuration.md) — довідник `omnitron.config.ts`
