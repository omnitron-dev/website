---
sidebar_position: 2
id: "pl/deployment/docker"
slug: "/pl/docs/deployment/docker"
title: "Wdrożenie z Docker Compose"
description: "Wdróż stos zarządzany przez Omnitron za pomocą pojedynczego pliku docker-compose."
locale: "pl"
canonicalId: "deployment/docker"
canonicalSha256: "e62d957f61d2eab9"
---

# Docker Compose {#docker-compose}

Najszybsza droga od `pnpm dev` do „uruchomienia na serwerze”.
Rozwiązanie odpowiednie dla środowisk stagingowych, produkcji na pojedynczym hoście,
środowisk demonstracyjnych oraz zachowania spójności ze środowiskiem deweloperskim.

## Minimalny plik compose {#the-minimal-compose-file}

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

Polecenie `omnitron up --foreground` utrzymuje demona na pierwszym planie
kontenera, dzięki czemu działa polityka restartu Dockera.

> **Interfejs Console UI (port 9800) jest serwowany przez osobny
> kontener `omnitron-nginx`, który demon uruchamia poprzez
> Docker API**, a nie przez sam proces demona. Własne porty
> demona to: `9700` (TCP fleet RPC), `9801` (Netron HTTP RPC),
> `9802` (Netron WebSocket), `9803` (`/metrics` + `/healthz`).
> Nginx przekierowuje ruch `9800 → 9801/9802` przez `host.docker.internal`. Jeśli
> uruchamiasz demona wewnątrz tego kontenera i chcesz, aby zarządzał
> sąsiednimi kontenerami infrastruktury/konsoli, zamontuj gniazdo Dockera
> (`/var/run/docker.sock`) i łącz się z demonem na hoście. Wiele
> wdrożeń jednokontenerowych uruchamia zamiast tego demona z flagą
> `--no-infra` i stawia przed nim własnego nginxa (usługa `nginx`
> poniżej).

## Plik Dockerfile {#the-dockerfile}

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

Kluczowe decyzje:

- **Budowanie wieloetapowe (multi-stage)**: artefakty budowania pozostają w etapie
  budującym; obraz uruchomieniowy pozostaje mały (~150 MB).
- **`tini` jako PID 1**: sprząta procesy zombie po rozwidlonych workerach;
  prawidłowo przekazuje sygnały do demona.
- **Użytkownik bez uprawnień roota**: standardowe wzmocnienie bezpieczeństwa.
- **Brak `npm install` w czasie uruchamiania**: przewidywalny obraz.

## Plik `.env` {#env-file}

Wygeneruj losowe sekrety w powłoce i zapisz ich dosłowne wartości w pliku `.env`
(Docker Compose **nie** wykonuje podstawień powłoki `$(...)` wewnątrz plików `.env`
— umieszczenie `$(openssl ...)` w `.env` ustawiłoby dosłowny ciąg polecenia
jako hasło):

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose` automatycznie wczytuje `.env` z katalogu roboczego.
W przypadku rzeczywistych wdrożeń pobieraj sekrety z menedżera sekretów i wstrzykuj je jako
zmienne środowiskowe przy starcie kontenera.

## Wolumeny {#volumes}

Trzy trwałe wolumeny:

| Wolumen | Punkt montowania | Przeznaczenie |
| ------ | ----- | ------- |
| `pg-data` | `/var/lib/postgresql/data` | Dane Postgresa |
| `redis-data` | `/data` | Migawki Redisa |
| `omnitron-data` | `/var/lib/omnitron` | Stan demona (`OMNITRON_HOME`): stan SQLite w `data/daemon-state.db`, sekrety, logi |

**Regularnie twórz kopie zapasowe `pg-data`** — to jedyny wolumen, którego
utrata jest katastrofalna. Pozostałe można odtworzyć.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app pnpm omnitron backup create
```

## Budowanie i wysyłka {#build--ship}

```bash
# Build local:
docker compose build

# Tag + push to a registry:
docker build -t registry.example.com/platform:$(git rev-parse --short HEAD) .
docker push registry.example.com/platform:$(git rev-parse --short HEAD)

# Deploy on the target host:
ssh server "cd /srv/platform && docker compose pull && docker compose up -d"
```

## Kontrole stanu (health checks) {#health-checks}

Konfiguracja `healthcheck` w compose dla kontenera aplikacji:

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

`omnitron ping` zwraca 0, gdy demon jest osiągalny.

## Logowanie {#logging}

Logi aplikacji trafiają na stdout (pino JSON); compose przekazuje je do swojego
sterownika logowania:

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

Na produkcji wysyłaj logi do Loki / Datadog / Cloudwatch za pomocą
sterownika logowania Dockera:

```yaml
services:
  app:
    logging:
      driver: 'loki'
      options:
        loki-url: 'https://loki.example.com/loki/api/v1/push'
```

## Limity zasobów {#resource-limits}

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

`docker compose up` traktuje je jako limity miękkie; `docker swarm
deploy` wymusza ich przestrzeganie.

## Aktualizacja stosu {#updating-the-stack}

Aktualizacja krocząca bez przestojów (zero-downtime) na pojedynczym hoście:

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Aby podmienić workery bez przestojów i bez restartowania kontenera, wskaż
konkretną aplikację w trybie bootstrap za pomocą `omnitron reload <app>`:

```bash
docker compose exec app pnpm omnitron reload my-api
```

Przekazanie konkretnego `<app>` wywołuje `reloadApp`, które wykonuje kroczące
przeładowanie workerów dla aplikacji w trybie bootstrap (z opróżnianiem połączeń
bez przestojów w pulach wieloinstancyjnych) i przełącza się na standardowy restart
w trybie klasycznym. Pominięcie `<app>` (lub przekazanie `all`) wywołuje `restartAll()`,
restartując każdą aplikację zamiast wykonywać przeładowanie kroczące.

## Compose dla środowiska deweloperskiego {#compose-for-dev}

Osobny plik `docker-compose.dev.yml`:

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

Uruchomienie:

```bash
docker compose -f docker-compose.dev.yml up -d
pnpm dev                                # app runs on host
```

## Czego to rozwiązanie nie zapewnia {#what-this-doesnt-give-you}

- **Praca na wielu hostach** — w tym celu użyj `docker swarm deploy` lub przejdź na
  Kubernetes.
- **Autoskalowanie per aplikacja** na podstawie metryk CPU/pamięci —
  autoskaler Omnitron działa wewnątrz demona, a nie na
  poziomie kontenera.
- **Zarządzany TLS / DNS** — postaw przed nim nginx-proxy / Caddy / Traefik
  lub zarządzany LB.
- **Wieloregionowość** — wdrażaj osobno dla każdego regionu; koordynuj przez DNS lub
  tryb klastra Omnitron.

W tych przypadkach zobacz [Kubernetes](./kubernetes.md) lub
[Klaster i flota](./../omnitron/cluster.md).

## Zobacz też {#see-also}

- [Przegląd wdrażania](./index.md)
- [Dobre praktyki](./../omnitron/best-practices.md)
- [Konfiguracja](./../omnitron/configuration.md) — dokumentacja `omnitron.config.ts`
