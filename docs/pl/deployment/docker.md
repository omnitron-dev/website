---
sidebar_position: 2
id: "pl/deployment/docker"
slug: "/pl/docs/deployment/docker"
title: "Wdrożenie z Docker Compose"
description: "Wdróż stos nadzorowany przez Omnitron jako pojedynczy plik docker-compose."
locale: "pl"
canonicalId: "deployment/docker"
canonicalSha256: "ee450e1374445fe0"
---

# Wdrożenie z Docker Compose {#docker-compose}

Najszybsza droga od `pnpm dev` do „działa na serwerze”.
Sprawdza się w środowiskach stagingowych, produkcji na pojedynczym
hoście, środowiskach demonstracyjnych oraz dla zachowania spójności
ze środowiskiem deweloperskim.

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

Polecenie `omnitron up --foreground` utrzymuje demona na pierwszym
planie kontenera, dzięki czemu polityka restartu Dockera działa
poprawnie.

> **Interfejs Console UI (port 9800) jest serwowany przez osobny
> kontener `omnitron-nginx`, który demon tworzy i uruchamia przez
> API Dockera**, a nie przez sam proces demona. Własne porty demona
> to: `9700` (TCP fleet RPC), `9801` (Netron HTTP RPC),
> `9802` (Netron WebSocket), `9803` (`/metrics` + `/healthz`).
> Nginx przekierowuje ruch `9800 → 9801/9802` przez
> `host.docker.internal`. Jeśli uruchamiasz demona w tym kontenerze
> i chcesz, aby zarządzał sąsiednimi kontenerami infrastruktury lub
> konsoli, zamontuj gniazdo Dockera (`/var/run/docker.sock`) i łącz
> się z demonem na hoście. Wiele wdrożeń jednokontenerowych uruchamia
> zamiast tego demona z flagą `--no-infra` i stawia przed nim własnego
> nginxa (usługa `nginx` poniżej).

## Plik Dockerfile {#the-dockerfile}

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

Kluczowe decyzje:

- **Wieloetapowe budowanie (multi-stage)**: artefakty budowania
  zostają w etapie buildera; obraz uruchomieniowy pozostaje mały
  (~150 MB).
- **`tini` jako PID 1**: zbiera procesy zombie z rozwidlonych
  workerów; poprawnie przekazuje sygnały do demona.
- **Użytkownik bez uprawnień roota**: standardowe utwardzanie
  bezpieczeństwa (hardening).
- **Brak `npm install` w czasie uruchamiania**: przewidywalny obraz.

## Plik `.env` {#env-file}

```bash
# .env (gitignored)
DB_PASS=$(openssl rand -hex 32)
JWT_SECRET=$(openssl rand -hex 48)
```

`docker compose` automatycznie wczytuje `.env` z katalogu roboczego.
W rzeczywistych wdrożeniach pobieraj wartości z menedżera sekretów
i wstrzykuj je jako zmienne środowiskowe przy starcie kontenera.

## Wolumeny {#volumes}

Trzy trwałe wolumeny:

| Wolumen | Punkt montowania | Przeznaczenie |
| ------ | ----- | ------- |
| `pg-data` | `/var/lib/postgresql/data` | Dane Postgres |
| `redis-data` | `/data` | Migawki Redis |
| `omnitron-data` | `/var/lib/omnitron` | Stan demona (`$HOME/.omnitron`): stan SQLite w `data/daemon-state.db`, sekrety, logi |

**Regularnie twórz kopie zapasowe `pg-data`** — to jedyny wolumen,
którego utrata jest katastrofalna. Pozostałe można odtworzyć.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app omnitron backup create
```

## Budowanie i wdrażanie {#build--ship}

```bash
# Build local:
docker compose build

# Tag + push to a registry:
docker build -t registry.example.com/platform:$(git rev-parse --short HEAD) .
docker push registry.example.com/platform:$(git rev-parse --short HEAD)

# Deploy on the target host:
ssh server "cd /srv/platform && docker compose pull && docker compose up -d"
```

## Kontrole stanu {#health-checks}

Konfiguracja `healthcheck` w pliku compose dla kontenera aplikacji:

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

Logi aplikacji trafiają na stdout (pino JSON); compose przekazuje
je do swojego sterownika logowania:

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

W środowisku produkcyjnym wysyłaj logi do Loki / Datadog / Cloudwatch
przez sterownik logowania Dockera:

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

`docker compose up` traktuje je jako limity miękkie; `docker swarm deploy`
je egzekwuje.

## Aktualizacja stosu {#updating-the-stack}

Aktualizacja krocząca bez przestojów na pojedynczym hoście:

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Aby uzyskać prawdziwy brak przestojów, przeładuj demona w kontenerze
za pomocą `omnitron reload` zamiast restartu:

```bash
docker compose exec app omnitron reload
```

Działa to dlatego, że reload wymienia workery wewnątrz działającego
demona — bez restartu kontenera.

## Compose do pracy deweloperskiej {#compose-for-dev}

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

## Czego to nie zapewnia {#what-this-doesnt-give-you}

- **Praca na wielu hostach** — w tym celu użyj `docker swarm deploy`
  lub przejdź na Kubernetes.
- **Autoskalowanie dla poszczególnych aplikacji** na podstawie metryk
  CPU/pamięci — autoskaler Omnitron działa wewnątrz demona, a nie na
  poziomie kontenera.
- **Zarządzany TLS / DNS** — umieść z przodu nginx-proxy / Caddy /
  Traefik lub skorzystaj z load balancera obsługiwanego przez dostawcę.
- **Wiele regionów** — wdrażaj osobno w każdym regionie; koordynuj
  przez DNS lub tryb klastrowy Omnitron.

W tych przypadkach zobacz [Kubernetes](./kubernetes.md) lub
[Klaster + flota](./../omnitron/cluster.md).

## Zobacz też {#see-also}

- [Przegląd wdrażania](./index.md)
- [Dobre praktyki](./../omnitron/best-practices.md)
- [Konfiguracja](./../omnitron/configuration.md) — dokumentacja referencyjna `omnitron.config.ts`
