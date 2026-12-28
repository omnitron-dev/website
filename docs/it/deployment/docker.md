---
sidebar_position: 2
id: "it/deployment/docker"
slug: "/it/docs/deployment/docker"
title: "Distribuzione con Docker Compose"
description: "Distribuisci uno stack supervisionato da Omnitron tramite un singolo file docker-compose."
locale: "it"
canonicalId: "deployment/docker"
canonicalSha256: "7fc589029f0a7928"
---

# Distribuzione con Docker Compose {#docker-compose}

Il percorso più rapido da `pnpm dev` a "in esecuzione su un server".
Adatto per staging, produzione su singolo host, ambienti
demo e parità con l'ambiente di sviluppo.

## Il file compose minimale {#the-minimal-compose-file}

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

`omnitron up --foreground` mantiene il daemon collegato al
foreground del container in modo che la policy di riavvio di Docker funzioni.

> **La Console UI (porta 9800) è servita da un container
> `omnitron-nginx` separato di cui il daemon esegue il provisioning tramite
> l'API di Docker**, non dal processo del daemon stesso. Le porte proprie
> del daemon sono: `9700` (RPC TCP fleet), `9801` (RPC HTTP Netron),
> `9802` (WebSocket Netron), `9803` (`/metrics` + `/healthz`).
> Nginx fa da proxy per `9800 → 9801/9802` tramite `host.docker.internal`. Se
> esegui il daemon all'interno di questo container e vuoi che gestisca
> container di infrastruttura/console fratelli, monta il socket Docker
> (`/var/run/docker.sock`) e raggiungi il daemon sull'host. Molti
> deployment a container singolo eseguono invece il daemon con
> `--no-infra` e lo espongono tramite il proprio nginx (il servizio `nginx`
> mostrato di seguito).

## Il Dockerfile {#the-dockerfile}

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

Scelte chiave:

- **Multi-stage**: gli artefatti di build restano nello stage
  builder; l'immagine runtime rimane compatta (~150 MB).
- **`tini` PID 1**: raccoglie i processi zombie dai worker eseguiti tramite fork;
  inoltra correttamente i segnali al daemon.
- **Utente non-root**: hardening standard.
- **Nessun `npm install` a runtime**: immagine prevedibile.

## File `.env` {#env-file}

Genera segreti casuali nella tua shell e scrivi i valori letterali in `.env`
(Docker Compose **non** esegue sostituzioni di shell `$(...)` all'interno dei file
`.env` — inserire `$(openssl ...)` in `.env` imposterebbe la stringa letterale del comando
come password):

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose` carica automaticamente `.env` dalla directory di lavoro.
Per deployment reali, recupera i segreti da un secret manager e iniettali come
variabili d'ambiente all'avvio del container.

## Volumi {#volumes}

Tre volumi persistenti:

| Volume | Mount | Scopo |
| ------ | ----- | ----- |
| `pg-data` | `/var/lib/postgresql/data` | Dati Postgres |
| `redis-data` | `/data` | Snapshot Redis |
| `omnitron-data` | `/var/lib/omnitron` | Stato del daemon (`OMNITRON_HOME`): stato SQLite in `data/daemon-state.db`, segreti, log |

**Esegui regolarmente il backup di `pg-data`** — è l'unico volume la cui
perdita è catastrofica. Il resto può essere ricostruito.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app omnitron backup create
```

## Build e distribuzione {#build--ship}

```bash
# Build local:
docker compose build

# Tag + push to a registry:
docker build -t registry.example.com/platform:$(git rev-parse --short HEAD) .
docker push registry.example.com/platform:$(git rev-parse --short HEAD)

# Deploy on the target host:
ssh server "cd /srv/platform && docker compose pull && docker compose up -d"
```

## Health check {#health-checks}

L'`healthcheck` di compose per il container dell'applicazione:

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

`omnitron ping` restituisce 0 quando il daemon è raggiungibile.

## Logging {#logging}

I log dell'applicazione vanno su stdout (JSON pino); compose li inoltra al proprio
driver di logging:

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

Per la produzione, inviali a Loki / Datadog / Cloudwatch tramite il
driver di logging di Docker:

```yaml
services:
  app:
    logging:
      driver: 'loki'
      options:
        loki-url: 'https://loki.example.com/loki/api/v1/push'
```

## Limiti di risorse {#resource-limits}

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

`docker compose up` rispetta questi valori come limiti soft; `docker swarm
deploy` li impone in modo vincolante.

## Aggiornamento dello stack {#updating-the-stack}

Rolling update a zero-downtime su un singolo host:

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Per un vero zero-downtime, esegui il daemon nel container con
`omnitron reload` invece del riavvio:

```bash
docker compose exec app omnitron reload
```

Questo funziona perché `reload` ricicla i worker all'interno del daemon
in esecuzione — senza riavvio del container.

## Compose per lo sviluppo {#compose-for-dev}

Un file `docker-compose.dev.yml` separato:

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

Avvio:

```bash
docker compose -f docker-compose.dev.yml up -d
pnpm dev                                # app runs on host
```

## Cosa non ti offre questa soluzione {#what-this-doesnt-give-you}

- **Multi-host** — per quello, usa `docker swarm deploy` o passa a
  Kubernetes.
- **Autoscaling per singola app** basato su metriche CPU/memoria —
  l'autoscaler di Omnitron funziona all'interno del daemon, non a
  livello di container.
- **TLS / DNS gestiti** — posiziona nginx-proxy / Caddy / Traefik
  davanti, oppure un load balancer gestito.
- **Multi-regione** — distribuisci per singola regione; coordina tramite DNS o
  modalità cluster di Omnitron.

Per questi scenari, consulta [Kubernetes](./kubernetes.md) o
[Cluster e Fleet](./../omnitron/cluster.md).

## Vedi anche {#see-also}

- [Panoramica sul deployment](./index.md)
- [Best practice](./../omnitron/best-practices.md)
- [Configurazione](./../omnitron/configuration.md) — riferimento di `omnitron.config.ts`
