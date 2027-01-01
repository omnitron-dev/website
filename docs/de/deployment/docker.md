---
sidebar_position: 2
id: "de/deployment/docker"
slug: "/de/docs/deployment/docker"
title: "Deployment mit Docker Compose"
description: "Stellen Sie einen von Omnitron überwachten Stack als einzelne docker-compose-Datei bereit."
locale: "de"
canonicalId: "deployment/docker"
canonicalSha256: "3a4ff959231b73cc"
---

# Deployment mit Docker Compose {#docker-compose}

Der schnellste Weg von `pnpm dev` zu „läuft auf einem Server“.
Geeignet für Staging, Single-Host-Produktion, Demo-Umgebungen
und Dev-Parität.

## Die minimale Compose-Datei {#the-minimal-compose-file}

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

`omnitron up --foreground` hält den Daemon im Vordergrund
des Containers, sodass die Neustart-Richtlinie von Docker greift.

> **Die Console UI (Port 9800) wird von einem separaten
> `omnitron-nginx`-Container bereitgestellt, den der Daemon über die
> Docker-API provisioniert**, nicht vom Daemon-Prozess selbst. Die eigenen
> Ports des Daemons sind: `9700` (TCP-Fleet-RPC), `9801` (Netron-HTTP-RPC),
> `9802` (Netron-WebSocket), `9803` (`/metrics` + `/healthz`).
> Nginx leitet `9800 → 9801/9802` über `host.docker.internal` per Proxy weiter.
> Wenn Sie den Daemon in diesem Container ausführen und möchten, dass er
> benachbarte Infra-/Console-Container verwaltet, binden Sie den Docker-Socket
> (`/var/run/docker.sock`) ein und sprechen Sie den Daemon auf dem Host an. Viele
> Single-Container-Deployments starten den Daemon stattdessen mit
> `--no-infra` und schalten ihren eigenen Nginx davor (den `nginx`-Service
> weiter unten).

## Das Dockerfile {#the-dockerfile}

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

Zentrale Entscheidungen:

- **Multi-Stage**: Build-Artefakte verbleiben in der Builder-Stage;
  das Runtime-Image bleibt schlank (~150 MB).
- **`tini` als PID 1**: Räumt Zombie-Prozesse geforkter Worker ab;
  leitet Signale korrekt an den Daemon weiter.
- **Non-Root-Benutzer**: Standard-Härtung.
- **Kein `npm install` zur Laufzeit**: Vorhersagbares Image.

## Die `.env`-Datei {#env-file}

Generieren Sie zufällige Secrets in Ihrer Shell und schreiben Sie die literalen Werte in `.env`
(Docker Compose führt **keine** `$(...)`-Shell-Substitutionen innerhalb von `.env`-Dateien
aus — wenn Sie `$(openssl ...)` in `.env` einfügen, wird die wörtliche
Befehlszeichenkette als Ihr Passwort gesetzt):

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose` lädt `.env` automatisch aus dem Arbeitsverzeichnis.
Für produktive Deployments beziehen Sie Secrets aus einem Secret-Manager und
injizieren sie beim Container-Start als Umgebungsvariablen.

## Volumes {#volumes}

Drei persistente Volumes:

| Volume | Mount | Zweck |
| ------ | ----- | ----- |
| `pg-data` | `/var/lib/postgresql/data` | Postgres-Daten |
| `redis-data` | `/data` | Redis-Snapshots |
| `omnitron-data` | `/var/lib/omnitron` | Daemon-Status (`OMNITRON_HOME`): SQLite-Status unter `data/daemon-state.db`, Secrets, Logs |

**Sichern Sie `pg-data` regelmäßig** — das ist das einzige Volume, dessen
Verlust katastrophal wäre. Der Rest lässt sich rekonstruieren.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app omnitron backup create
```

## Bauen + Ausliefern {#build--ship}

```bash
# Build local:
docker compose build

# Tag + push to a registry:
docker build -t registry.example.com/platform:$(git rev-parse --short HEAD) .
docker push registry.example.com/platform:$(git rev-parse --short HEAD)

# Deploy on the target host:
ssh server "cd /srv/platform && docker compose pull && docker compose up -d"
```

## Health-Checks {#health-checks}

Der Compose-`healthcheck` für den App-Container:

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

`omnitron ping` liefert 0 zurück, wenn der Daemon erreichbar ist.

## Logging {#logging}

App-Logs gehen an stdout (Pino-JSON); Compose leitet sie an seinen
Logging-Treiber weiter:

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

Für die Produktion senden Sie Logs über den Docker-Logging-Treiber
an Loki / Datadog / Cloudwatch:

```yaml
services:
  app:
    logging:
      driver: 'loki'
      options:
        loki-url: 'https://loki.example.com/loki/api/v1/push'
```

## Ressourcenlimits {#resource-limits}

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

`docker compose up` berücksichtigt diese als Soft-Limits; `docker swarm
deploy` erzwingt sie.

## Den Stack aktualisieren {#updating-the-stack}

Zero-Downtime-Rolling-Update auf einem einzelnen Host:

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Für einen Worker-Austausch ohne Ausfallzeit und ohne Neustart des Containers
wählen Sie gezielt eine App im Bootstrap-Modus mit `omnitron reload <app>` aus:

```bash
docker compose exec app omnitron reload my-api
```

Die Angabe einer bestimmten `<app>` ruft `reloadApp` auf, was bei Apps im
Bootstrap-Modus ein Rolling-Worker-Reload durchführt (mit Zero-Downtime-Draining
über Multi-Instanz-Pools hinweg) und im Classic-Modus auf einen Standard-Neustart
zurückfällt. Das Weglassen von `<app>` (oder die Übergabe von `all`) ruft
`restartAll()` auf, wodurch jede App neu gestartet wird, anstatt ein
Rolling-Reload durchzuführen.

## Compose für die Entwicklung {#compose-for-dev}

Eine separate `docker-compose.dev.yml`:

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

Starten:

```bash
docker compose -f docker-compose.dev.yml up -d
pnpm dev                                # app runs on host
```

## Was Ihnen dies nicht bietet {#what-this-doesnt-give-you}

- **Multi-Host** — verwenden Sie dafür `docker swarm deploy` oder wechseln Sie zu
  Kubernetes.
- **Pro-App-Autoscaling** basierend auf CPU-/Speicher-Metriken —
  das Autoscaling von Omnitron arbeitet innerhalb des Daemons, nicht auf
  Container-Ebene.
- **Verwaltetes TLS / DNS** — schalten Sie nginx-proxy / Caddy / Traefik
  davor oder nutzen Sie einen verwalteten Load-Balancer.
- **Multi-Region** — stellen Sie pro Region bereit; koordinieren Sie über DNS oder
  den Omnitron-Cluster-Modus.

Lesen Sie dazu [Kubernetes](./kubernetes.md) oder
[Cluster + Fleet](./../omnitron/cluster.md).

## Siehe auch {#see-also}

- [Deployment-Übersicht](./index.md)
- [Best Practices](./../omnitron/best-practices.md)
- [Konfiguration](./../omnitron/configuration.md) — `omnitron.config.ts`-Referenz
