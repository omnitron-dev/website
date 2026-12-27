---
sidebar_position: 2
id: "es/deployment/docker"
slug: "/es/docs/deployment/docker"
title: "Despliegue con Docker Compose"
description: "Despliega un stack supervisado por Omnitron mediante un único archivo docker-compose."
locale: "es"
canonicalId: "deployment/docker"
canonicalSha256: "ee450e1374445fe0"
---

# Despliegue con Docker Compose {#docker-compose}

La ruta más rápida desde `pnpm dev` hasta "en ejecución en un servidor".
Adecuada para entornos de staging, producción en un único host,
demostraciones y paridad con desarrollo.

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

`omnitron up --foreground` mantiene el daemon adjunto al primer plano
del contenedor para que la política de reinicio de Docker funcione.

> **La interfaz de la Consola (puerto 9800) se sirve desde un contenedor
> `omnitron-nginx` independiente que el daemon aprovisiona a través de
> la API de Docker**, no desde el propio proceso del daemon. Los puertos
> propios del daemon son: `9700` (RPC de flota por TCP), `9801` (RPC HTTP
> de Netron), `9802` (WebSocket de Netron), `9803` (`/metrics` + `/healthz`).
> Nginx hace proxy de `9800 → 9801/9802` mediante `host.docker.internal`.
> Si ejecutas el daemon dentro de este contenedor y quieres que gestione
> contenedores hermanos de infraestructura o consola, monta el socket de
> Docker (`/var/run/docker.sock`) y accede al daemon en el host. Muchos
> despliegues de un solo contenedor ejecutan en su lugar el daemon con
> `--no-infra` y colocan delante su propio nginx (el servicio `nginx`
> mostrado más abajo).

## El Dockerfile {#the-dockerfile}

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

Decisiones clave:

- **Multietapa**: los artefactos de compilación quedan en la etapa
  builder; la imagen de ejecución se mantiene ligera (~150 MB).
- **`tini` como PID 1**: recoge los procesos zombi de los workers
  bifurcados y reenvía correctamente las señales al daemon.
- **Usuario sin privilegios de root**: medida estándar de endurecimiento.
- **Sin `npm install` en tiempo de ejecución**: imagen predecible.

## Archivo `.env` {#env-file}

```bash
# .env (gitignored)
DB_PASS=$(openssl rand -hex 32)
JWT_SECRET=$(openssl rand -hex 48)
```

`docker compose` carga automáticamente `.env` desde el directorio de trabajo.
Para despliegues reales, obtén las variables desde un gestor de secretos e
inyéctalas como entorno al iniciar el contenedor.

## Volúmenes {#volumes}

Tres volúmenes persistentes:

| Volumen | Punto de montaje | Propósito |
| ------- | ---------------- | --------- |
| `pg-data` | `/var/lib/postgresql/data` | Datos de Postgres |
| `redis-data` | `/data` | Instantáneas de Redis |
| `omnitron-data` | `/var/lib/omnitron` | Estado del daemon (`$HOME/.omnitron`): estado SQLite en `data/daemon-state.db`, secretos y registros |

**Haz copias de seguridad de `pg-data` con regularidad**: es el único
volumen cuya pérdida resulta catastrófica. El resto puede reconstruirse.

```bash
# Backup
docker compose exec postgres pg_dumpall -U platform > backup.sql

# Or use the built-in:
docker compose exec app omnitron backup create
```

## Compilar y distribuir {#build--ship}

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

El `healthcheck` de compose para el contenedor de la aplicación:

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

`omnitron ping` devuelve 0 cuando el daemon es accesible.

## Registros {#logging}

Los registros de la aplicación van a stdout (pino JSON); compose los
reenvía a su controlador de registro:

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

`docker compose up` respeta estos valores como límites blandos;
`docker swarm deploy` los aplica de forma estricta.

## Actualización del stack {#updating-the-stack}

Actualización gradual sin tiempo de inactividad en un único host:

```bash
# Pull the new image:
docker compose pull app

# Recreate just the app container (DB + Redis stay up):
docker compose up -d --no-deps app
```

Para lograr un tiempo de inactividad verdaderamente nulo, ejecuta el
daemon en el contenedor con `omnitron reload` en lugar de reiniciarlo:

```bash
docker compose exec app omnitron reload
```

Esto funciona porque reload rota los workers dentro del daemon en
ejecución, sin reiniciar el contenedor.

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

## Qué no te ofrece este enfoque {#what-this-doesnt-give-you}

- **Múltiples hosts**: para eso, usa `docker swarm deploy` o migra a
  Kubernetes.
- **Autoescalado por aplicación** basado en métricas de CPU o memoria:
  el autoescalador de Omnitron funciona dentro del daemon, no a nivel
  de contenedor.
- **TLS / DNS gestionados**: coloca delante nginx-proxy / Caddy / Traefik
  o un balanceador de carga gestionado.
- **Múltiples regiones**: despliega por región y coordina mediante DNS
  o el modo clúster de Omnitron.

Para esos casos, consulta [Kubernetes](./kubernetes.md) o
[Clúster y flota](./../omnitron/cluster.md).

## Consulta también {#see-also}

- [Resumen de despliegue](./index.md)
- [Buenas prácticas](./../omnitron/best-practices.md)
- [Configuración](./../omnitron/configuration.md) — referencia de `omnitron.config.ts`
