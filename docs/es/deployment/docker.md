---
sidebar_position: 2
id: "es/deployment/docker"
slug: "/es/docs/deployment/docker"
title: "Despliegue con Docker Compose"
description: "Despliega un stack supervisado por Omnitron mediante un único archivo docker-compose."
locale: "es"
canonicalId: "deployment/docker"
canonicalSha256: "e62d957f61d2eab9"
---

# Despliegue con Docker Compose {#docker-compose}

La ruta más rápida desde `pnpm dev` hasta "en ejecución en un servidor".
Adecuado para entornos de preproducción (staging), producción en un único host,
entornos de demostración y paridad con desarrollo.

## El archivo compose mínimo {#the-minimal-compose-file}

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

`omnitron up --foreground` mantiene el daemon adjunto al primer plano
del contenedor para que la política de reinicio de Docker funcione correctamente.

> **La interfaz de Console (puerto 9800) es servida por un contenedor
> `omnitron-nginx` independiente que el daemon aprovisiona a través de la
> API de Docker**, no por el propio proceso del daemon. Los puertos propios del
> daemon son: `9700` (RPC de flota por TCP), `9801` (RPC HTTP de Netron),
> `9802` (WebSocket de Netron), `9803` (`/metrics` + `/healthz`).
> Nginx redirige `9800 → 9801/9802` mediante `host.docker.internal`. Si
> ejecutas el daemon dentro de este contenedor y quieres que gestione
> contenedores hermanos de infraestructura/consola, monta el socket de Docker
> (`/var/run/docker.sock`) y accede al daemon desde el host. En cambio, muchos
> despliegues en un único contenedor ejecutan el daemon con
> `--no-infra` y lo exponen detrás de su propio nginx (el servicio `nginx`
> mostrado más abajo).

## El Dockerfile {#the-dockerfile}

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

Decisiones clave:

- **Multietapa**: los artefactos de compilación permanecen en la etapa de
  compilación (`builder`); la imagen de ejecución se mantiene ligera (~150 MB).
- **`tini` como PID 1**: recolecta los procesos zombi de los workers bifurcados;
  reenvía las señales correctamente al daemon.
- **Usuario no root**: endurecimiento de seguridad estándar.
- **Sin `npm install` en tiempo de ejecución**: imagen predecible.

## Archivo `.env` {#env-file}

Genera secretos aleatorios en tu shell y escribe los valores literales en `.env`
(Docker Compose **no** ejecuta sustituciones de shell `$(...)` dentro de los
archivos `.env`; incluir `$(openssl ...)` en `.env` establecería la cadena literal
del comando como contraseña):

```bash
# Run once in your shell to create a gitignored .env with real random values:
umask 077
printf 'DB_PASS=%s\nJWT_SECRET=%s\n' \
  "$(openssl rand -hex 32)" \
  "$(openssl rand -hex 48)" > .env
```

`docker compose` carga automáticamente `.env` desde el directorio de trabajo.
Para despliegues reales, obtén los valores desde un gestor de secretos e inyéctalos
como variables de entorno al iniciar el contenedor.

## Volúmenes {#volumes}

Tres volúmenes persistentes:

| Volumen | Punto de montaje | Propósito |
| ------- | ---------------- | --------- |
| `pg-data` | `/var/lib/postgresql/data` | Datos de Postgres |
| `redis-data` | `/data` | Instantáneas de Redis |
| `omnitron-data` | `/var/lib/omnitron` | Estado del daemon (`OMNITRON_HOME`): estado SQLite en `data/daemon-state.db`, secretos, logs |

**Realiza copias de seguridad de `pg-data` con regularidad**: es el único volumen
cuya pérdida resulta catastrófica. El resto puede reconstruirse.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app pnpm omnitron backup create
```

## Compilar y desplegar {#build--ship}

```bash
# Build local:
docker compose build

# Tag + push to a registry:
docker build -t registry.example.com/platform:$(git rev-parse --short HEAD) .
docker push registry.example.com/platform:$(git rev-parse --short HEAD)

# Deploy on the target host:
ssh server "cd /srv/platform && docker compose pull && docker compose up -d"
```

## Comprobaciones de estado {#health-checks}

La configuración `healthcheck` de compose para el contenedor de la aplicación:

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

`omnitron ping` devuelve 0 cuando el daemon está accesible.

## Registro de logs {#logging}

Los logs de la aplicación van a stdout (pino JSON); compose los reenvía a su
controlador de registro:

```yaml
services:
  app:
    logging:
      driver: 'json-file'
      options:
        max-size: '50m'
        max-file: '10'
```

Para producción, envíalos a Loki / Datadog / Cloudwatch mediante el
controlador de registro de Docker:

```yaml
services:
  app:
    logging:
      driver: 'loki'
      options:
        loki-url: 'https://loki.example.com/loki/api/v1/push'
```

## Límites de recursos {#resource-limits}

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

`docker compose up` respeta estos valores como límites blandos; `docker swarm
deploy` los aplica de forma estricta.

## Actualización del stack {#updating-the-stack}

Actualización gradual sin tiempo de inactividad en un único host:

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Para reemplazar workers sin tiempo de inactividad y sin reiniciar el contenedor, apunta
a una aplicación específica en modo bootstrap con `omnitron reload <app>`:

```bash
docker compose exec app pnpm omnitron reload my-api
```

Pasar un `<app>` específico invoca `reloadApp`, que realiza una recarga gradual de
workers para aplicaciones en modo bootstrap (con drenado sin tiempo de inactividad
entre pools de múltiples instancias) y recurre a un reinicio estándar en modo clásico.
Omitir `<app>` (o pasar `all`) invoca `restartAll()`, reiniciando todas las
aplicaciones en lugar de realizar una recarga gradual.

## Compose para desarrollo {#compose-for-dev}

Un archivo `docker-compose.dev.yml` independiente:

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

Arranque:

```bash
docker compose -f docker-compose.dev.yml up -d
pnpm dev                                # app runs on host
```

## Lo que esto no te ofrece {#what-this-doesnt-give-you}

- **Múltiples hosts** — para ello, usa `docker swarm deploy` o migra a
  Kubernetes.
- **Autoescalado por aplicación** basado en métricas de CPU/memoria —
  el autoescalador de Omnitron funciona dentro del daemon, no a nivel de
  contenedor.
- **TLS / DNS gestionados** — coloca nginx-proxy / Caddy / Traefik
  delante, o un balanceador de carga gestionado.
- **Multirregión** — despliega por región; coordina mediante DNS o el
  modo de clúster de Omnitron.

Para esos casos, consulta [Kubernetes](./kubernetes.md) o
[Clúster + Flota](./../omnitron/cluster.md).

## Consulta también {#see-also}

- [Resumen del despliegue](./index.md)
- [Mejores prácticas](./../omnitron/best-practices.md)
- [Configuración](./../omnitron/configuration.md) — referencia de `omnitron.config.ts`
