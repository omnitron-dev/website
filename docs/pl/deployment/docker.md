---
sidebar_position: 2
id: "pl/deployment/docker"
slug: "/pl/docs/deployment/docker"
title: "Konfiguracja Docker Compose"
description: "Wdróż stos nadzorowany przez Omnitron za pomocą pojedynczego pliku docker-compose."
locale: "pl"
canonicalId: "deployment/docker"
canonicalSha256: "f1d45b3be7786dbb"
---

# Konfiguracja Docker Compose {#docker-compose}

Najszybsza droga od `pnpm dev` do „uruchomione na serwerze”.
Rozwiązanie odpowiednie dla środowisk stagingowych, produkcji na pojedynczym hoście,
środowisk demo oraz zachowania spójności z lokalnym środowiskiem deweloperskim.

## Minimalny plik Compose {#the-minimal-compose-file}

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

Polecenie `omnitron up --foreground` utrzymuje demona na pierwszym
planie w kontenerze, dzięki czemu polityka restartów Dockera działa prawidłowo.

> **Interfejs Console UI (port 9800) jest serwowany przez osobny
> kontener `omnitron-nginx`, który demon udostępnia przez
> Docker API**, a nie przez sam proces demona. Własne porty
> demona to: `9700` (TCP fleet RPC), `9801` (Netron HTTP RPC),
> `9802` (Netron WebSocket), `9803` (`/metrics` + `/healthz`).
> Nginx przekierowuje `9800 → 9801/9802` przez `host.docker.internal`. Jeśli
> uruchamiasz demona wewnątrz tego kontenera i chcesz, aby zarządzał
> on sąsiednimi kontenerami infrastruktury lub konsoli, zamontuj gniazdo Dockera
> (`/var/run/docker.sock`) i komunikuj się z demonem na hoście. Wiele
> wdrożeń jednokontenerowych uruchamia zamiast tego demona z flagą
> `--no-infra` i wystawia przed nim własnego nginxa (usługa `nginx`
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

Najważniejsze decyzje:

- **Wielowarstwowe budowanie (multi-stage)**: artefakty budowania pozostają
  w etapie builder; obraz uruchomieniowy pozostaje niewielki (~150 MB).
- **`tini` jako PID 1**: zbiera procesy zombie po rozwidlonych workerach;
  poprawnie przekazuje sygnały do demona.
- **Użytkownik bez uprawnień roota**: standardowe wzmocnienie bezpieczeństwa.
- **Brak `npm install` w czasie uruchomienia**: przewidywalny obraz.

## Plik `.env` {#env-file}

Wygeneruj losowe sekrety w powłoce i zapisz ich dosłowne wartości w pliku `.env`
(Docker Compose **nie** wykonuje podstawień powłoki `$(...)` wewnątrz plików `.env`
— wpisanie `$(openssl ...)` w `.env` ustawiłoby dosłowny ciąg polecenia
jako hasło):

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

Narzędzie `docker compose` automatycznie wczytuje plik `.env` z katalogu roboczego.
W rzeczywistych wdrożeniach pobieraj sekrety z menedżera sekretów i wstrzykuj je
jako zmienne środowiskowe podczas startu kontenera.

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
docker compose exec app omnitron backup create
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

## Sprawdzanie kondycji {#health-checks}

Konfiguracja `healthcheck` w Compose dla kontenera aplikacji:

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

Polecenie `omnitron ping` zwraca kod 0, gdy demon jest osiągalny.

## Logowanie {#logging}

Logi aplikacji trafiają na standardowe wyjście stdout (pino JSON); Compose przekazuje je do swojego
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

Na produkcji kieruj logi do Loki / Datadog / Cloudwatch za pomocą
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

Polecenie `docker compose up` traktuje te wartości jako limity miękkie; `docker swarm
deploy` wymusza je twardo.

## Aktualizacja stosu {#updating-the-stack}

Aktualizacja krocząca bez przestojów na pojedynczym hoście:

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Aby podmienić workery bez przestojów i bez restartowania kontenera, wskaż
konkretną aplikację w trybie bootstrap za pomocą `omnitron reload <app>`:

```bash
docker compose exec app omnitron reload my-api
```

Przekazanie konkretnego `<app>` wywołuje `reloadApp`, co wykonuje kroczące
przeładowanie workerów dla aplikacji w trybie bootstrap (z opróżnianiem połączeń
bez przestojów w pulach wieloinstancyjnych), a w trybie klasycznym przechodzi do
standardowego restartu. Pominięcie `<app>` (lub przekazanie `all`) wywołuje
`restartAll()`, restartując każdą aplikację zamiast wykonywać kroczące
przeładowanie.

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

- **Pracy na wielu hostach** — w tym celu użyj `docker swarm deploy` albo przejdź na
  Kubernetes.
- **Autoskalowania na poziomie pojedynczej aplikacji** na podstawie metryk CPU/pamięci —
  autoskaler Omnitron działa wewnątrz demona, a nie na poziomie
  kontenerów.
- **Zarządzanego TLS / DNS** — postaw przed aplikacją nginx-proxy / Caddy / Traefik
  albo skorzystaj z zarządzanej usługi równoważenia ruchu (LB).
- **Wdrożeń wieloregionowych** — wdrażaj per region; koordynuj przez DNS lub
  tryb klastra Omnitron.

W tych przypadkach zobacz [Kubernetes](./kubernetes.md) lub
[Klaster i flota](./../omnitron/cluster.md).

## Zobacz także {#see-also}

- [Przegląd wdrażania](./index.md)
- [Dobre praktyki](./../omnitron/best-practices.md)
- [Konfiguracja](./../omnitron/configuration.md) — dokumentacja referencyjna `omnitron.config.ts`
