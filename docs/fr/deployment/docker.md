---
sidebar_position: 2
id: "fr/deployment/docker"
slug: "/fr/docs/deployment/docker"
title: "Déploiement avec Docker Compose"
description: "Déployer une stack supervisée par Omnitron à l'aide d'un unique fichier docker-compose."
locale: "fr"
canonicalId: "deployment/docker"
canonicalSha256: "e62d957f61d2eab9"
---

# Déploiement avec Docker Compose {#docker-compose}

Le chemin le plus rapide pour passer de `pnpm dev` à une exécution sur serveur.
Adapté aux environnements de préproduction, de production sur un hôte unique, de démonstration et à la parité avec l'environnement de développement.

## Le fichier Compose minimal {#the-minimal-compose-file}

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

`omnitron up --foreground` maintient le démon attaché au premier plan du conteneur afin que la politique de redémarrage de Docker fonctionne correctement.

> **L'interface Console (port 9800) est servie par un conteneur `omnitron-nginx` distinct que le démon provisionne via l'API Docker**, et non par le processus du démon lui-même. Les ports propres au démon sont : `9700` (RPC TCP de flotte), `9801` (RPC HTTP Netron), `9802` (WebSocket Netron) et `9803` (`/metrics` + `/healthz`).
> Nginx assure le proxy `9800 → 9801/9802` via `host.docker.internal`. Si vous exécutez le démon à l'intérieur de ce conteneur et souhaitez qu'il gère les conteneurs frères d'infrastructure et de console, montez le socket Docker (`/var/run/docker.sock`) et accédez au démon sur l'hôte. De nombreux déploiements sur un seul conteneur exécutent plutôt le démon avec `--no-infra` et placent leur propre instance Nginx devant lui (le service `nginx` ci-dessous).

## Le Dockerfile {#the-dockerfile}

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

Choix clés :

- **Multi-stage** : les artefacts de build restent dans l'étape de construction ; l'image d'exécution reste légère (~150 Mo).
- **`tini` en PID 1** : récupère les processus zombies issus des workers forkés et transmet correctement les signaux au démon.
- **Utilisateur non-root** : durcissement standard de la sécurité.
- **Pas de `npm install` à l'exécution** : image prévisible.

## Fichier `.env` {#env-file}

Générez des secrets aléatoires dans votre shell et écrivez leurs valeurs littérales dans `.env` (Docker Compose n'exécute **pas** les substitutions shell `$(...)` dans les fichiers `.env` — mettre `$(openssl ...)` dans `.env` définirait la chaîne de commande littérale comme mot de passe) :

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose` charge automatiquement `.env` depuis le répertoire de travail.
Pour de véritables déploiements, récupérez vos secrets depuis un gestionnaire de secrets et injectez-les comme variables d'environnement au démarrage du conteneur.

## Volumes {#volumes}

Trois volumes persistants :

| Volume | Point de montage | Rôle |
| ------ | ---------------- | ---- |
| `pg-data` | `/var/lib/postgresql/data` | Données PostgreSQL |
| `redis-data` | `/data` | Instantanés Redis |
| `omnitron-data` | `/var/lib/omnitron` | État du démon (`OMNITRON_HOME`) : état SQLite dans `data/daemon-state.db`, secrets, journaux |

**Sauvegardez `pg-data` régulièrement** — c'est le seul volume dont la perte serait catastrophique. Les autres peuvent être reconstruits.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app pnpm omnitron backup create
```

## Construction et déploiement {#build--ship}

```bash
# Build local:
docker compose build

# Tag + push to a registry:
docker build -t registry.example.com/platform:$(git rev-parse --short HEAD) .
docker push registry.example.com/platform:$(git rev-parse --short HEAD)

# Deploy on the target host:
ssh server "cd /srv/platform && docker compose pull && docker compose up -d"
```

## Contrôles de santé {#health-checks}

La directive `healthcheck` de Compose pour le conteneur applicatif :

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

`omnitron ping` renvoie 0 lorsque le démon est joignable.

## Journalisation {#logging}

Les journaux de l'application sont écrits sur stdout (JSON pino) ; Compose les transmet à son pilote de journalisation :

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

En production, envoyez-les vers Loki, Datadog ou CloudWatch via le pilote de journalisation Docker :

```yaml
services:
  app:
    logging:
      driver: 'loki'
      options:
        loki-url: 'https://loki.example.com/loki/api/v1/push'
```

## Limites de ressources {#resource-limits}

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

`docker compose up` respecte ces paramètres comme des limites souples ; `docker swarm deploy` les impose strictement.

## Mettre à jour la stack {#updating-the-stack}

Mise à jour progressive sans interruption de service sur un hôte unique :

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Pour remplacer les workers sans interruption de service et sans redémarrer le conteneur, ciblez une application en mode bootstrap spécifique avec `omnitron reload <app>` :

```bash
docker compose exec app pnpm omnitron reload my-api
```

Passer un argument `<app>` spécifique invoque `reloadApp`, qui effectue un rechargement progressif des workers pour les applications en mode bootstrap (avec drainage sans interruption de service sur les pools multi-instances) et se rabat sur un redémarrage standard en mode classique. Omettre `<app>` (ou passer `all`) invoque `restartAll()`, ce qui redémarre chaque application au lieu d'effectuer un rechargement progressif.

## Compose pour le développement {#compose-for-dev}

Un fichier `docker-compose.dev.yml` distinct :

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

Démarrage :

```bash
docker compose -f docker-compose.dev.yml up -d
pnpm dev                                # app runs on host
```

## Ce que cette approche ne fournit pas {#what-this-doesnt-give-you}

- **Multi-hôte** — pour cela, utilisez `docker swarm deploy` ou passez à Kubernetes.
- **Mise à l'échelle automatique par application** basée sur les métriques CPU/mémoire — l'autoscaler d'Omnitron fonctionne à l'intérieur du démon, et non au niveau du conteneur.
- **TLS / DNS gérés** — placez nginx-proxy, Caddy ou Traefik en frontal, ou utilisez un répartiteur de charge géré.
- **Multi-région** — déployez par région et coordonnez via DNS ou le mode cluster d'Omnitron.

Pour ces besoins, consultez [Kubernetes](./kubernetes.md) ou [Cluster et flotte](./../omnitron/cluster.md).

## Voir aussi {#see-also}

- [Vue d'ensemble du déploiement](./index.md)
- [Bonnes pratiques](./../omnitron/best-practices.md)
- [Configuration](./../omnitron/configuration.md) — référence de `omnitron.config.ts`
