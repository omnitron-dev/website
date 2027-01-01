---
sidebar_position: 2
id: "fr/deployment/docker"
slug: "/fr/docs/deployment/docker"
title: "Déploiement avec Docker Compose"
description: "Déployez une pile supervisée par Omnitron dans un unique fichier docker-compose."
locale: "fr"
canonicalId: "deployment/docker"
canonicalSha256: "3a4ff959231b73cc"
---

# Déploiement avec Docker Compose {#docker-compose}

La voie la plus rapide pour passer de `pnpm dev` à une exécution sur serveur. Adapté aux environnements de préproduction, de production sur hôte unique, de démonstration et de parité avec le développement.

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

`omnitron up --foreground` maintient le démon attaché au premier plan du conteneur afin que la politique de redémarrage de Docker fonctionne correctement.

> **L'interface Console (port 9800) est servie par un conteneur `omnitron-nginx` distinct que le démon provisionne via l'API Docker**, et non par le processus du démon lui-même. Les ports propres au démon sont : `9700` (RPC de flotte TCP), `9801` (RPC HTTP Netron), `9802` (WebSocket Netron), `9803` (`/metrics` + `/healthz`). Nginx redirige `9800 → 9801/9802` via `host.docker.internal`. Si vous exécutez le démon à l'intérieur de ce conteneur et souhaitez qu'il gère les conteneurs d'infrastructure ou de console voisins, montez le socket Docker (`/var/run/docker.sock`) et accédez au démon sur l'hôte. De nombreux déploiements sur conteneur unique exécutent plutôt le démon avec `--no-infra` et le placent derrière leur propre instance Nginx (le service `nginx` ci-dessous).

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
CMD ["pnpm", "omnitron", "up", "--foreground"]
```

Choix clés :

- **Multi-étapes** : les artefacts de compilation restent dans l'étape `builder` ; l'image d'exécution demeure légère (~150 Mo).
- **`tini` en PID 1** : récupère les processus zombies issus des workers forkés ; transmet correctement les signaux au démon.
- **Utilisateur non-root** : durcissement standard de la sécurité.
- **Pas de `npm install` à l'exécution** : image prévisible.

## Fichier `.env` {#env-file}

Générez des secrets aléatoires dans votre shell et écrivez les valeurs littérales dans `.env` (Docker Compose n'exécute **pas** les substitutions shell `$(...)` dans les fichiers `.env` — mettre `$(openssl ...)` dans `.env` définirait la chaîne de commande littérale comme mot de passe) :

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose` charge automatiquement `.env` depuis le répertoire de travail. Pour de véritables déploiements, récupérez les secrets depuis un gestionnaire de secrets et injectez-les comme variables d'environnement au démarrage du conteneur.

## Volumes {#volumes}

Trois volumes persistants :

| Volume | Point de montage | Rôle |
| ------ | ----- | ------- |
| `pg-data` | `/var/lib/postgresql/data` | Données Postgres |
| `redis-data` | `/data` | Instantanés Redis |
| `omnitron-data` | `/var/lib/omnitron` | État du démon (`OMNITRON_HOME`) : état SQLite dans `data/daemon-state.db`, secrets, journaux |

**Sauvegardez `pg-data` régulièrement** — c'est le seul volume dont la perte est catastrophique. Le reste peut être reconstruit.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app omnitron backup create
```

## Compiler et déployer {#build--ship}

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

Le `healthcheck` Compose pour le conteneur applicatif :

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

`omnitron ping` retourne 0 lorsque le démon est joignable.

## Journalisation {#logging}

Les journaux de l'application vont sur stdout (JSON pino) ; Compose les transmet à son pilote de journalisation :

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

Pour la production, envoyez les journaux vers Loki, Datadog ou Cloudwatch via le pilote de journalisation Docker :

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

`docker compose up` respecte ces valeurs comme des limites souples ; `docker swarm deploy` les impose strictement.

## Mettre à jour la pile {#updating-the-stack}

Mise à jour progressive sans interruption sur un hôte unique :

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Pour remplacer des workers sans interruption et sans redémarrer le conteneur, ciblez une application spécifique en mode bootstrap avec `omnitron reload <app>` :

```bash
docker compose exec app omnitron reload my-api
```

Passer un nom `<app>` spécifique invoque `reloadApp`, qui effectue un rechargement progressif des workers pour les applications en mode bootstrap (avec drainage sans interruption sur les pools multi-instances) et se rabat sur un redémarrage standard en mode classique. Omettre `<app>` (ou passer `all`) invoque `restartAll()`, ce qui redémarre toutes les applications plutôt que d'effectuer un rechargement progressif.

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

## Ce que cela ne fournit pas {#what-this-doesnt-give-you}

- **Multi-hôte** — pour cela, utilisez `docker swarm deploy` ou migrez vers Kubernetes.
- **Mise à l'échelle automatique par application** selon les métriques CPU/mémoire — l'autoscaler d'Omnitron fonctionne à l'intérieur du démon, et non au niveau du conteneur.
- **TLS / DNS gérés** — placez nginx-proxy, Caddy ou Traefik en frontal, ou utilisez un répartiteur de charge managé.
- **Multi-région** — déployez par région et coordonnez via DNS ou le mode cluster d'Omnitron.

Pour ces besoins, consultez [Kubernetes](./kubernetes.md) ou [Cluster + Flotte](./../omnitron/cluster.md).

## Voir aussi {#see-also}

- [Vue d'ensemble du déploiement](./index.md)
- [Bonnes pratiques](./../omnitron/best-practices.md)
- [Configuration](./../omnitron/configuration.md) — référence de `omnitron.config.ts`
