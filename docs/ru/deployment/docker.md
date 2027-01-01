---
sidebar_position: 2
id: "ru/deployment/docker"
slug: "/ru/docs/deployment/docker"
title: "Развёртывание с Docker Compose"
description: "Развёртывание стека под управлением Omnitron в виде единого файла docker-compose."
locale: "ru"
canonicalId: "deployment/docker"
canonicalSha256: "3a4ff959231b73cc"
---

# Развёртывание с Docker Compose {#docker-compose}

Самый быстрый путь от `pnpm dev` до «работает на сервере».
Подходит для staging-окружений, production на одном хосте, демо-стендов
и обеспечения идентичности среды разработки.

## Минимальный файл compose {#the-minimal-compose-file}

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

`omnitron up --foreground` удерживает демон привязанным к основному процессу
контейнера (foreground), чтобы корректно работала политика перезапуска Docker.

> **Интерфейс Console (порт 9800) обслуживается отдельным
> контейнером `omnitron-nginx`, который демон разворачивает через
> Docker API**, а не самим процессом демона. Собственные порты
> демона: `9700` (TCP fleet RPC), `9801` (Netron HTTP RPC),
> `9802` (Netron WebSocket), `9803` (`/metrics` + `/healthz`).
> Nginx проксирует `9800 → 9801/9802` через `host.docker.internal`. Если
> вы запускаете демон внутри этого контейнера и хотите, чтобы он управлял
> соседними контейнерами инфраструктуры и Console, смонтируйте сокет Docker
> (`/var/run/docker.sock`) и подключайтесь к демону на хосте. Во многих
> развёртываниях в одном контейнере демон вместо этого запускают с
> `--no-infra` и размещают перед ним собственный nginx (сервис `nginx`
> ниже).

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
CMD ["pnpm", "omnitron", "up", "--foreground"]
```

Ключевые решения:

- **Многоэтапная сборка (multi-stage)**: артефакты сборки остаются на этапе
  builder; итоговый образ для выполнения остаётся небольшим (~150 МБ).
- **`tini` как PID 1**: собирает зомби-процессы от порождённых воркеров
  и корректно пересылает сигналы демону.
- **Пользователь без прав root**: стандартная мера усиления безопасности.
- **Без `npm install` при запуске**: предсказуемый образ.

## Файл `.env` {#env-file}

Сгенерируйте случайные секреты в вашей оболочке и запишите буквальные значения в `.env`
(Docker Compose **не** выполняет подстановки оболочки `$(...)` внутри файлов
`.env` — если поместить `$(openssl ...)` в `.env`, паролем станет буквально
сама строка команды):

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose` автоматически загружает `.env` из рабочего каталога.
Для реальных развёртываний берите секреты из менеджера секретов и передавайте
их как переменные окружения при запуске контейнера.

## Тома (Volumes) {#volumes}

Три постоянных тома:

| Том | Точка монтирования | Назначение |
| --- | ------------------ | ---------- |
| `pg-data` | `/var/lib/postgresql/data` | Данные Postgres |
| `redis-data` | `/data` | Снимки (snapshots) Redis |
| `omnitron-data` | `/var/lib/omnitron` | Состояние демона (`OMNITRON_HOME`): состояние SQLite в `data/daemon-state.db`, секреты, логи |

**Регулярно делайте резервные копии `pg-data`** — это единственный том, потеря
которого катастрофична. Всё остальное можно восстановить.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app omnitron backup create
```

## Сборка и публикация {#build--ship}

```bash
# Build local:
docker compose build

# Tag + push to a registry:
docker build -t registry.example.com/platform:$(git rev-parse --short HEAD) .
docker push registry.example.com/platform:$(git rev-parse --short HEAD)

# Deploy on the target host:
ssh server "cd /srv/platform && docker compose pull && docker compose up -d"
```

## Проверки работоспособности (Health checks) {#health-checks}

Секция `healthcheck` в compose для контейнера приложения:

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

`omnitron ping` возвращает 0, когда демон доступен.

## Логирование {#logging}

Логи приложения выводятся в stdout (pino JSON); compose перенаправляет их
в свой драйвер логирования:

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

Для production отправляйте логи в Loki / Datadog / Cloudwatch через
драйвер логирования docker:

```yaml
services:
  app:
    logging:
      driver: 'loki'
      options:
        loki-url: 'https://loki.example.com/loki/api/v1/push'
```

## Ограничения ресурсов {#resource-limits}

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

`docker compose up` учитывает их как мягкие ограничения; `docker swarm
deploy` применяет их принудительно.

## Обновление стека {#updating-the-stack}

Последовательное обновление без простоя (zero-downtime rolling update) на одном хосте:

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Для замены воркеров без простоя и без перезапуска контейнера укажите
конкретное приложение в режиме bootstrap с помощью `omnitron reload <app>`:

```bash
docker compose exec app omnitron reload my-api
```

Передача конкретного `<app>` вызывает `reloadApp`, который выполняет плавную
поочерёдную перезагрузку воркеров для приложений в режиме bootstrap (с дренированием
запросов без простоя в пулах из нескольких экземпляров) и откатывается к стандартному
перезапуску в режиме classic. Если опустить `<app>` (или передать `all`),
будет вызван `restartAll()`, который перезапустит каждое приложение целиком вместо
выполнения плавной перезагрузки.

## Compose для разработки {#compose-for-dev}

Отдельный файл `docker-compose.dev.yml`:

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

## Чего это решение не даёт {#what-this-doesnt-give-you}

- **Несколько хостов** — для этого используйте `docker swarm deploy` или
  перейдите на Kubernetes.
- **Автомасштабирование отдельных приложений** по метрикам CPU/памяти —
  автомасштабирование Omnitron работает внутри демона, а не на уровне
  контейнеров.
- **Управляемые TLS / DNS** — поставьте перед стеком nginx-proxy / Caddy / Traefik
  или управляемый балансировщик нагрузки.
- **Несколько регионов** — разворачивайте по регионам и координируйте через DNS
  или кластерный режим Omnitron.

Для этих задач обратитесь к разделам [Kubernetes](./kubernetes.md) или
[Кластер и флот](./../omnitron/cluster.md).

## Смотрите также {#see-also}

- [Обзор развёртывания](./index.md)
- [Рекомендации по эксплуатации](./../omnitron/best-practices.md)
- [Конфигурация](./../omnitron/configuration.md) — справочник по `omnitron.config.ts`
