---
sidebar_position: 2
id: "ru/deployment/docker"
slug: "/ru/docs/deployment/docker"
title: "Развёртывание в Docker Compose"
description: "Развёртывание стека под управлением Omnitron с помощью единого файла docker-compose."
locale: "ru"
canonicalId: "deployment/docker"
canonicalSha256: "e62d957f61d2eab9"
---

# Развёртывание в Docker Compose {#docker-compose}

Самый быстрый путь от `pnpm dev` к состоянию «запущено на сервере». Подходит для тестовых сред (staging), продакшена на одном сервере, демо-окружений и обеспечения идентичности со средой разработки.

## Минимальный файл Compose {#the-minimal-compose-file}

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

Команда `omnitron up --foreground` удерживает демон на переднем плане контейнера, чтобы политика перезапуска Docker работала корректно.

> **Веб-интерфейс Console (порт 9800) обслуживается отдельным контейнером `omnitron-nginx`, который демон разворачивает через Docker API**, а не самим процессом демона. Собственные порты демона: `9700` (TCP fleet RPC), `9801` (Netron HTTP RPC), `9802` (Netron WebSocket), `9803` (`/metrics` + `/healthz`). Nginx проксирует трафик `9800 → 9801/9802` через `host.docker.internal`. Если вы запускаете демон внутри этого контейнера и хотите, чтобы он управлял соседними контейнерами инфраструктуры или Console, смонтируйте сокет Docker (`/var/run/docker.sock`) и подключайтесь к демону на хосте. Во многих одноконтейнерных развёртываниях демон вместо этого запускают с флагом `--no-infra` и размещают перед ним собственный nginx (сервис `nginx` ниже).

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

Ключевые решения:

- **Многоэтапная сборка (multi-stage)**: артефакты сборки остаются на этапе builder; итоговый образ среды выполнения остаётся небольшим (~150 МБ).
- **`tini` с PID 1**: очищает зомби-процессы от форкнутых воркеров и корректно пересылает сигналы демону.
- **Непривилегированный пользователь**: стандартная мера усиления безопасности.
- **Без `npm install` при запуске**: предсказуемый образ.

## Файл `.env` {#env-file}

Сгенерируйте случайные секреты в вашей оболочке и запишите их буквальные значения в `.env` (Docker Compose **не** выполняет подстановки оболочки `$(...)` внутри файлов `.env` — указание `$(openssl ...)` в `.env` приведёт к тому, что паролем станет сама строка команды):

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose` автоматически загружает `.env` из рабочего каталога. Для реальных развёртываний получайте значения из менеджера секретов и передавайте их как переменные окружения при запуске контейнера.

## Тома (Volumes) {#volumes}

Три постоянных тома:

| Том | Точка монтирования | Назначение |
| --- | ------------------ | ---------- |
| `pg-data` | `/var/lib/postgresql/data` | Данные Postgres |
| `redis-data` | `/data` | Снимки Redis |
| `omnitron-data` | `/var/lib/omnitron` | Состояние демона (`OMNITRON_HOME`): состояние SQLite в `data/daemon-state.db`, секреты, логи |

**Регулярно создавайте резервные копии `pg-data`** — это единственный том, потеря которого катастрофична. Всё остальное можно восстановить.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app pnpm omnitron backup create
```

## Сборка и доставка {#build--ship}

```bash
# Build local:
docker compose build

# Tag + push to a registry:
docker build -t registry.example.com/platform:$(git rev-parse --short HEAD) .
docker push registry.example.com/platform:$(git rev-parse --short HEAD)

# Deploy on the target host:
ssh server "cd /srv/platform && docker compose pull && docker compose up -d"
```

## Проверки состояния (Health checks) {#health-checks}

Параметр `healthcheck` в Compose для контейнера приложения:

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

Команда `omnitron ping` возвращает 0, когда демон доступен.

## Логирование {#logging}

Логи приложения выводятся в stdout (pino JSON); Compose перенаправляет их в свой драйвер логирования:

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

Для продакшена отправляйте логи в Loki / Datadog / Cloudwatch с помощью драйвера логирования Docker:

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

`docker compose up` учитывает их как мягкие ограничения; `docker swarm deploy` применяет их принудительно.

## Обновление стека {#updating-the-stack}

Последовательное обновление без простоя (zero-downtime rolling update) на одном хосте:

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Для замены воркеров без простоя и без перезапуска контейнера укажите конкретное приложение в режиме bootstrap с помощью `omnitron reload <app>`:

```bash
docker compose exec app pnpm omnitron reload my-api
```

Передача конкретного `<app>` вызывает `reloadApp`, который выполняет последовательную перезагрузку воркеров для приложений в режиме bootstrap (с плавным завершением обработки запросов — zero-downtime draining — в пулах из нескольких экземпляров) и откатывается к обычному перезапуску в режиме classic. Если опустить `<app>` (или передать `all`), вызывается `restartAll()`, что перезапускает все приложения вместо выполнения последовательной перезагрузки.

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

## Что этот подход не даёт {#what-this-doesnt-give-you}

- **Мультихост** — для этого используйте `docker swarm deploy` или перейдите на Kubernetes.
- **Автомасштабирование отдельных приложений** по метрикам CPU/памяти — автомасштабирование Omnitron работает внутри демона, а не на уровне контейнеров.
- **Управляемые TLS / DNS** — используйте nginx-proxy / Caddy / Traefik перед стеком или управляемый балансировщик нагрузки.
- **Мультирегиональность** — разворачивайте по регионам; координируйте работу через DNS или кластерный режим Omnitron.

Для этих задач обратитесь к разделам [Kubernetes](./kubernetes.md) или [Кластер и флот](./../omnitron/cluster.md).

## Смотрите также {#see-also}

- [Обзор развёртывания](./index.md)
- [Рекомендации и лучшие практики](./../omnitron/best-practices.md)
- [Конфигурация](./../omnitron/configuration.md) — справочник по `omnitron.config.ts`
