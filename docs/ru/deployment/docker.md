---
sidebar_position: 2
id: "ru/deployment/docker"
slug: "/ru/docs/deployment/docker"
title: "Развёртывание через Docker Compose"
description: "Разверните стек под управлением Omnitron с помощью единого файла docker-compose."
locale: "ru"
canonicalId: "deployment/docker"
canonicalSha256: "7fc589029f0a7928"
---

# Развёртывание через Docker Compose {#docker-compose}

Самый быстрый путь от `pnpm dev` до запуска на сервере.
Подходит для стейджинга, продакшена на одном хосте,
демо-сред и обеспечения паритета с окружением разработки.

## Минимальный Compose-файл {#the-minimal-compose-file}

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

Команда `omnitron up --foreground` удерживает демон на переднем
плане контейнера, чтобы политика перезапуска Docker работала корректно.

> **Интерфейс Console (порт 9800) обслуживается отдельным
> контейнером `omnitron-nginx`, который демон разворачивает через
> Docker API**, а не самим процессом демона. Собственные порты
> демона: `9700` (TCP fleet RPC), `9801` (Netron HTTP RPC),
> `9802` (Netron WebSocket), `9803` (`/metrics` + `/healthz`).
> Nginx проксирует `9800 → 9801/9802` через `host.docker.internal`. Если
> вы запускаете демон внутри этого контейнера и хотите, чтобы он управлял
> соседними инфраструктурными контейнерами и консолью, смонтируйте сокет Docker
> (`/var/run/docker.sock`) и сделайте демон доступным на хосте. Во многих
> развёртываниях с одним контейнером вместо этого демон запускают с флагом
> `--no-infra` и ставят перед ним собственный nginx (сервис `nginx`
> ниже).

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

# Point OMNITRON_HOME at the persistent volume (never repurpose login HOME).
ENV NODE_ENV=production OMNITRON_HOME=/var/lib/omnitron
EXPOSE 3001 9801 9802 9803

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["pnpm", "omnitron", "up", "--foreground"]
```

Ключевые решения:

- **Многоэтапная сборка (multi-stage)**: артефакты сборки остаются
  на этапе builder; итоговый образ среды выполнения остаётся небольшим (~150 МБ).
- **`tini` как PID 1**: собирает зомби-процессы от форкнутых воркеров
  и корректно пересылает сигналы демону.
- **Непривилегированный пользователь**: стандартное усиление безопасности.
- **Без `npm install` во время выполнения**: предсказуемый образ.

## Файл `.env` {#env-file}

Сгенерируйте случайные секреты в вашей оболочке и запишите буквальные значения в `.env`
(Docker Compose **не** выполняет подстановки оболочки `$(...)` внутри файлов `.env` —
если указать `$(openssl ...)` в `.env`, в качестве пароля будет использована
буквальная строка команды):

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose` автоматически загружает `.env` из рабочего каталога.
Для реальных развёртываний берите секреты из менеджера секретов и передавайте их
как переменные окружения при запуске контейнера.

## Тома {#volumes}

Три постоянных тома:

| Том | Точка монтирования | Назначение |
| --- | ------------------ | ---------- |
| `pg-data` | `/var/lib/postgresql/data` | Данные Postgres |
| `redis-data` | `/data` | Снимки Redis |
| `omnitron-data` | `/var/lib/omnitron` | Состояние демона (`OMNITRON_HOME`): база SQLite в `data/daemon-state.db`, секреты, логи |

**Регулярно делайте резервные копии `pg-data`** — это единственный том,
потеря которого катастрофична. Всё остальное можно восстановить.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app omnitron backup create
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

## Проверки состояния {#health-checks}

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

Логи приложения выводятся в stdout (pino JSON); compose перенаправляет их в свой
драйвер логирования:

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

В продакшене отправляйте логи в Loki / Datadog / Cloudwatch через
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
deploy` применяет их жёстко.

## Обновление стека {#updating-the-stack}

Последовательное обновление без простоя (zero-downtime) на одном хосте:

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Для настоящего обновления без простоя выполняйте внутри контейнера
`omnitron reload` вместо перезапуска:

```bash
docker compose exec app omnitron reload
```

Это работает, потому что команда reload перезапускает воркеры по циклу внутри работающего
демона — без перезапуска контейнера.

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

## Чего этот подход не даёт {#what-this-doesnt-give-you}

- **Несколько хостов** — для этого используйте `docker swarm deploy` или перейдите на
  Kubernetes.
- **Автомасштабирование отдельных приложений** по метрикам CPU/памяти —
  автомасштабирование Omnitron работает внутри демона, а не на уровне
  контейнеров.
- **Управляемый TLS / DNS** — поставьте перед стеком nginx-proxy / Caddy / Traefik
  или управляемый балансировщик нагрузки.
- **Несколько регионов** — разворачивайте по регионам и координируйте через DNS или
  кластерный режим Omnitron.

Для этих задач смотрите [Kubernetes](./kubernetes.md) или
[Кластер и флот](./../omnitron/cluster.md).

## Смотрите также {#see-also}

- [Обзор развёртывания](./index.md)
- [Лучшие практики](./../omnitron/best-practices.md)
- [Конфигурация](./../omnitron/configuration.md) — справочник по `omnitron.config.ts`
