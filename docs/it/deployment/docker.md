---
sidebar_position: 2
id: "it/deployment/docker"
slug: "/it/docs/deployment/docker"
title: "Distribuzione con Docker Compose"
description: "Distribuisci uno stack gestito da Omnitron come singolo file docker-compose."
locale: "it"
canonicalId: "deployment/docker"
canonicalSha256: "3a4ff959231b73cc"
---

# Distribuzione con Docker Compose {#docker-compose}

Il percorso più rapido da `pnpm dev` a «in esecuzione su un server».
Adatto per staging, produzione su singolo host, ambienti demo
e parità con l'ambiente di sviluppo.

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

`omnitron up --foreground` mantiene il demone collegato in foreground
nel container in modo che la policy di riavvio di Docker funzioni.

> **La Console UI (porta 9800) viene servita da un container
> `omnitron-nginx` separato di cui il demone effettua il provisioning tramite
> l'API Docker**, non dal processo del demone stesso. Le porte proprie del
> demone sono: `9700` (RPC TCP del fleet), `9801` (RPC HTTP di Netron),
> `9802` (WebSocket di Netron), `9803` (`/metrics` + `/healthz`).
> Nginx effettua il proxy `9800 → 9801/9802` tramite `host.docker.internal`. Se
> esegui il demone all'interno di questo container e vuoi che gestisca
> i container infra/console adiacenti, monta il socket Docker
> (`/var/run/docker.sock`) e raggiungi il demone sull'host. Molte
> distribuzioni a singolo container eseguono invece il demone con
> `--no-infra` e lo espongono tramite un proprio nginx (il servizio `nginx`
> mostrato sotto).

## Il Dockerfile {#the-dockerfile}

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

Scelte chiave:

- **Multi-stage**: gli artefatti di build restano nello stage
  builder; l'immagine runtime rimane leggera (~150 MB).
- **`tini` come PID 1**: raccoglie i processi zombie dei worker forkati;
  inoltra correttamente i segnali al demone.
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
Per distribuzioni reali, recupera i valori da un secret manager e iniettali come
variabili d'ambiente all'avvio del container.

## Volumi {#volumes}

Tre volumi persistenti:

| Volume | Mount | Scopo |
| ------ | ----- | ----- |
| `pg-data` | `/var/lib/postgresql/data` | Dati di Postgres |
| `redis-data` | `/data` | Snapshot di Redis |
| `omnitron-data` | `/var/lib/omnitron` | Stato del demone (`OMNITRON_HOME`): stato SQLite in `data/daemon-state.db`, segreti, log |

**Esegui regolarmente il backup di `pg-data`** — è l'unico volume la cui
perdita è catastrofica. Il resto può essere ricostruito.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app omnitron backup create
```

## Build e rilascio {#build--ship}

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

Il `healthcheck` di compose per il container dell'app:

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

`omnitron ping` restituisce 0 quando il demone è raggiungibile.

## Logging {#logging}

I log dell'app vengono inviati su stdout (JSON pino); compose li inoltra al proprio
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

Per la produzione, invia i log a Loki / Datadog / Cloudwatch tramite il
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

`docker compose up` li rispetta come limiti soft; `docker swarm
deploy` li impone rigorosamente.

## Aggiornamento dello stack {#updating-the-stack}

Rolling update senza downtime su un singolo host:

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Per la sostituzione dei worker senza downtime e senza riavviare il container, indica una
specifica app in bootstrap-mode con `omnitron reload <app>`:

```bash
docker compose exec app omnitron reload my-api
```

Specificare un `<app>` invoca `reloadApp`, che esegue un ricaricamento rolling dei worker
per le app in bootstrap-mode (con draining senza downtime su pool multi-istanza)
e ricorre a un riavvio standard in classic mode. Omettere `<app>` (o
passare `all`) invoca `restartAll()`, riavviando tutte le app anziché eseguire
un ricaricamento rolling.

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

## Cosa non offre questa configurazione {#what-this-doesnt-give-you}

- **Multi-host** — per questo, usa `docker swarm deploy` o passa a
  Kubernetes.
- **Autoscaling per singola app** basato su metriche CPU/memoria —
  l'autoscaler di Omnitron opera all'interno del demone, non a livello di
  container.
- **TLS / DNS gestiti** — posiziona nginx-proxy / Caddy / Traefik
  davanti, oppure usa un load balancer gestito.
- **Multi-regione** — distribuisci per regione; coordina tramite DNS o
  la modalità cluster di Omnitron.

Per queste esigenze, consulta [Kubernetes](./kubernetes.md) o
[Cluster + Fleet](./../omnitron/cluster.md).

## Vedi anche {#see-also}

- [Panoramica della distribuzione](./index.md)
- [Best practice](./../omnitron/best-practices.md)
- [Configurazione](./../omnitron/configuration.md) — riferimento di `omnitron.config.ts`
