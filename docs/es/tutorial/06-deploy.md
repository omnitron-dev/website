---
sidebar_position: 7
id: "es/tutorial/deploy"
slug: "/es/docs/tutorial/deploy"
title: "6. Despliegue"
description: "Empaqueta la API y el portal del tutorial, aplica las migraciones de la base de datos y sirve ambos bajo un único origen HTTPS."
locale: "es"
canonicalId: "tutorial/deploy"
canonicalSha256: "0962f370aba3d162"
---

# Paso 6 — Despliegue {#step-6-deploy}

Ejecuta la API y el portal en un único host. Caddy termina el cifrado TLS y enruta las solicitudes bajo `/api` hacia Netron. Nginx sirve la aplicación estática de React. PostgreSQL guarda los datos de la aplicación y el historial de migraciones en un volumen con nombre.

## Compilar la API {#build-the-api}

Conserva el gestor de paquetes del [paso 1](./01-scaffold.md#create-the-monorepo). Configura `injectWorkspacePackages: true` en `pnpm-workspace.yaml`. Instala la CLI de migración como una dependencia de tiempo de ejecución de la API para que llegue al directorio de despliegue.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/omnitron@0.4.51
pnpm install
```

Confirma el archivo lock actualizado en el repositorio. En `.dockerignore`, excluye `.git`, `**/node_modules`, `**/dist`, `.env` y `**/.env*`.

`apps/api/Dockerfile` empaqueta la aplicación con sus dependencias de producción.

```dockerfile
FROM node:22-alpine AS build
WORKDIR /workspace
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json ./
COPY apps apps
COPY packages packages
RUN pnpm install --frozen-lockfile
RUN pnpm --filter api build && pnpm --filter api deploy --prod /out

FROM node:22-alpine
WORKDIR /app
RUN apk add --no-cache tini
COPY --from=build --chown=node:node /out/ ./
USER node
ENV NODE_ENV=production
EXPOSE 3001
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "dist/main.js"]
```

Crea `apps/api/omnitron.migrations.js` junto a `migrations/`. Configura `"files": ["dist", "migrations", "omnitron.migrations.js"]` en `apps/api/package.json` para que `pnpm deploy` incluya el servidor compilado, el SQL y la configuración del ejecutor. Cada archivo SQL tiene un nombre estable y una suma de verificación. El ejecutor registra su finalización en la base de datos de la aplicación.

```javascript
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { createPostgresMigrationDatabase, defineMigrationConfig, defineSqlMigration } from '@omnitron-dev/omnitron/migration';

const migrations = await Promise.all(['001_users', '002_auth'].map(async name =>
  defineSqlMigration(name, await readFile(new URL(`./migrations/${name}.sql`, import.meta.url), 'utf8'))));

export default defineMigrationConfig({
  name: 'platform',
  migrations,
  async connect() {
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
    const db = createPostgresMigrationDatabase(pool);
    return { db, close: async () => { try { await db.destroy(); } finally { await pool.end(); } } };
  },
});
```

Usa un volumen de aplicación nuevo para este despliegue. Para una base de datos existente, reconcilia su historial de migraciones registrado antes de adoptar el ejecutor. [Adoptar una base de datos existente](../omnitron/migrations.md#adopt-an-existing-application)

## Compilar la aplicación web {#build-the-webapp}

`apps/web/Dockerfile`:

```dockerfile
FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.json ./
COPY apps     apps
COPY packages packages
RUN pnpm install --frozen-lockfile

ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
RUN pnpm -F web build

FROM nginx:alpine
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
```

`apps/web/nginx.conf`:

```nginx
server {
  listen 80 default_server;
  root /usr/share/nginx/html;
  index index.html;

  # SPA fallback
  location / {
    try_files $uri $uri/ /index.html;
  }

  # Static-asset caching
  location /assets/ {
    try_files $uri =404;
    expires 1y;
    add_header Cache-Control "public, immutable";
  }
}
```

## docker-compose.yml {#docker-composeyml}

```yaml
services:
  api:
    build:
      context:    .
      dockerfile: apps/api/Dockerfile
    restart: unless-stopped
    environment:
      NODE_ENV:     production
      DATABASE_URL: postgres://platform:${DB_PASS}@postgres:5432/platform
      API_HOST:     0.0.0.0
      JWT_SECRET:   ${JWT_SECRET}
      API_LOG_LEVEL: info
    depends_on:
      postgres: { condition: service_healthy }
      migrate:  { condition: service_completed_successfully }
    healthcheck:
      test:     ['CMD', 'wget', '-qO-', 'http://localhost:3001/health']
      interval: 30s
      timeout:  10s
      retries:  3

  migrate:
    build:
      context:    .
      dockerfile: apps/api/Dockerfile
    command: ['node_modules/.bin/omnitron', 'migrate', 'up', '--config', 'omnitron.migrations.js']
    environment:
      DATABASE_URL: postgres://platform:${DB_PASS}@postgres:5432/platform
    depends_on:
      postgres: { condition: service_healthy }
    restart: 'no'

  web:
    build:
      context:    .
      dockerfile: apps/web/Dockerfile
      args:
        VITE_API_URL: https://${APP_DOMAIN}/api
    restart: unless-stopped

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

  caddy:
    image: caddy:2-alpine
    restart: unless-stopped
    environment:
      APP_DOMAIN: ${APP_DOMAIN:?set APP_DOMAIN}
    ports:
      - '80:80'
      - '443:443'
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy-data:/data
      - caddy-config:/config
    depends_on:
      - api
      - web

volumes:
  pg-data:
  caddy-data:
  caddy-config:
```

## Caddyfile (TLS aprovisionado automáticamente) {#caddyfile-tls-auto-provisioned}

```caddyfile
{$APP_DOMAIN} {
  encode gzip
  handle_path /api/* {
    reverse_proxy api:3001
  }
  handle {
    reverse_proxy web:80
  }
}
```

## .env (ignorado por Git) {#env-gitignored}

Configura `APP_DOMAIN`, `DB_PASS` y `JWT_SECRET` en el host de despliegue. Genera cada secreto por separado con `openssl rand -hex 32`. Un archivo `.env` de Compose contiene valores literales. Protégelo con permisos `0600` y conserva los mismos valores al reiniciar la pila.

## Desplegar {#deploy-script}

Desde la revisión de la aplicación descargada en el host de destino, valida el archivo Compose, compila e inicia los servicios. Su tarea de migración debe completarse con éxito antes de que arranque la API.

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps --all
docker compose logs migrate
```

Para lanzamientos gestionados de forma centralizada en nodos registrados, Omnitron puede compilar una aplicación fijada a una versión, transferir artefactos verificados y registrar recibos de arranque. [Desplegar un lanzamiento cualificado](../omnitron/releases.md#deploy-a-qualified-release)

## DNS {#dns}

Apunta el dominio de `APP_DOMAIN` a este host y permite conexiones entrantes en los puertos 80 y 443. Caddy obtiene y renueva el certificado usando su volumen de datos persistente.

## Verificar {#verify}

Reemplaza el nombre de host de ejemplo por tu dominio configurado. Comprueba la disponibilidad HTTP, inicia sesión a través del portal, obtén la lista de usuarios y cierra sesión. Usa una cuenta de prueba dedicada para este recorrido.

```bash
curl --fail https://app.example.com/api/health
docker compose run --rm migrate node_modules/.bin/omnitron migrate verify --config omnitron.migrations.js
```

Las comprobaciones de sesión del [paso 3](./03-auth.md#verify) ejercitan los mismos endpoints de Netron bajo la ruta pública `/api`.

## Actualizaciones {#updates}

Revisa las nuevas sumas de verificación de las migraciones y prueba el candidato contra una copia desechable. Conserva la revisión de la aplicación desplegada actualmente. Aplica el candidato con el mismo nombre de proyecto de Compose, los mismos secretos y volúmenes con nombre, y luego repite las comprobaciones de estado y de sesión. Un único contenedor de API interrumpe brevemente las solicitudes mientras Compose lo reemplaza. Cuando las nuevas escrituras sean incompatibles con la aplicación anterior, usa una corrección hacia adelante o una compilación de recuperación compatible.

## Copias de seguridad {#backups}

Realiza un volcado en formato personalizado de PostgreSQL antes de los cambios de esquema. Usa un destino privado en un almacenamiento independiente del volumen de la aplicación. Restáuralo en una base de datos separada y ejecuta allí las comprobaciones de la aplicación.

```bash
umask 077
docker compose exec -T postgres pg_dump -U platform -Fc platform > platform-before-update.dump
docker compose exec -T postgres pg_restore --list < platform-before-update.dump
```

## Monitorización {#monitoring}

- **Disponibilidad.** Monitoriza el endpoint público `/api/health` y la comprobación de estado del contenedor de la API.
- **Registros.** Inspecciona los eventos recientes de arranque y de la aplicación con `docker compose logs --tail 100 api migrate`.
- **Métricas.** Titan Metrics registra mediciones de la aplicación. Para exponer su formato de texto a un recolector, registra y autoriza una ruta HTTP que llame a `getPrometheusText()`. [Titan Metrics](../titan/modules/metrics.mdx)

## Qué has desplegado {#what-youve-shipped}

El portal llama a Netron a través de un único origen HTTPS. La API lee PostgreSQL, valida la sesión y aplica los requisitos de rol. Las migraciones de la base de datos y su historial sobreviven al reemplazo de los contenedores de la aplicación.

## Próximos pasos {#where-to-go-from-here}

- [Ejecutar procesos de aplicación bajo supervisión](../omnitron/overview.md)
- [Inspeccionar un proyecto en Console](../omnitron/console.md)
- [Operar una flota de nodos](../omnitron/cluster.md)
- [Verificar la preparación para producción](../deployment/production-readiness.md)

## Confirmar cambios {#commit}

```bash
git add .
git commit -m "step 6: docker deploy + caddy TLS"
git tag v0.1.0
```

## ¡Enhorabuena! {#congratulations}

Has ejercitado la misma API desde un servicio, un navegador y un portal desplegado. La [referencia](../intro.md) enlaza con los contratos detrás de cada paso.
