---
sidebar_position: 7
id: "de/tutorial/deploy"
slug: "/de/docs/tutorial/deploy"
title: "6. Bereitstellung"
description: "Paketieren Sie die Tutorial-API und das Portal, führen Sie Datenbankmigrationen aus und stellen Sie beides über einen gemeinsamen HTTPS-Origin bereit."
locale: "de"
canonicalId: "tutorial/deploy"
canonicalSha256: "7aeae3294305b529"
---

# Schritt 6 — Deployment {#step-6-deploy}

Betreiben Sie die API und das Portal auf einem einzigen Host. Caddy übernimmt die TLS-Terminierung und leitet Anfragen unter `/api` an Netron weiter. Nginx liefert die statische React-Anwendung aus. PostgreSQL speichert die Anwendungsdaten und die Migrationshistorie in einem benannten Volume.

## API bauen {#build-the-api}

Behalten Sie den Paketmanager aus [Schritt 1](./01-scaffold.md#create-the-monorepo) bei.
Setzen Sie `injectWorkspacePackages: true` in `pnpm-workspace.yaml`. Installieren Sie die
Migrations-CLI als Runtime-Abhängigkeit der API, damit sie in das
Deployment-Verzeichnis gelangt.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/omnitron@0.4.42
pnpm install
```

Committen Sie das aktualisierte Lockfile. Schließen Sie in `.dockerignore` die Pfade `.git`,
`**/node_modules`, `**/dist`, `.env` und `**/.env*` aus.

`apps/api/Dockerfile` paketiert die Anwendung zusammen mit ihren Produktionsabhängigkeiten.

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

Erstellen Sie `apps/api/omnitron.migrations.js` neben `migrations/`. Setzen Sie `"files": ["dist", "migrations", "omnitron.migrations.js"]` in `apps/api/package.json`, damit `pnpm deploy` den kompilierten Server, die SQL-Dateien und die Runner-Konfiguration einschließt. Jede SQL-Datei hat einen stabilen Namen und eine Prüfsumme. Der Runner protokolliert den Abschluss in der Anwendungsdatenbank.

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

Verwenden Sie für dieses Deployment ein neues Anwendungs-Volume. Gleichen Sie bei einer bestehenden Datenbank zunächst die protokollierte Migrationshistorie ab, bevor Sie den Runner übernehmen. [Bestehende Datenbank übernehmen](../omnitron/migrations.md#adopt-an-existing-application)

## Web-App bauen {#build-the-webapp}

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

## Caddyfile (automatische TLS-Bereitstellung) {#caddyfile-tls-auto-provisioned}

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

## .env (von Git ignoriert) {#env-gitignored}

Setzen Sie `APP_DOMAIN`, `DB_PASS` und `JWT_SECRET` auf dem Deployment-Host. Generieren Sie jedes Secret einzeln mit `openssl rand -hex 32`. Eine `.env`-Datei für Compose enthält literale Werte. Schützen Sie diese mit den Dateirechten `0600` und behalten Sie beim Neustart des Stacks dieselben Werte bei.

## Deployment {#deploy-script}

Validieren Sie auf dem Zielhost in der ausgecheckten Anwendungsrevision die Compose-Datei, bauen Sie die Services und starten Sie sie. Der Migrations-Job muss erfolgreich abgeschlossen sein, bevor die API startet.

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps --all
docker compose logs migrate
```

Für zentral verwaltete Releases auf registrierten Nodes kann Omnitron eine gepinnte Anwendung bauen, verifizierte Artefakte übertragen und Startquittungen erfassen. [Qualifiziertes Release bereitstellen](../omnitron/releases.md#deploy-a-qualified-release)

## DNS {#dns}

Lassen Sie die in `APP_DOMAIN` konfigurierte Domain auf diesen Host verweisen und erlauben Sie eingehende Verbindungen auf den Ports 80 und 443. Caddy beschafft und erneuert das Zertifikat über sein beibehaltenes Daten-Volume.

## Überprüfen {#verify}

Ersetzen Sie den Beispiel-Hostnamen durch Ihre konfigurierte Domain. Prüfen Sie die HTTP-Bereitschaft, melden Sie sich über das Portal an, rufen Sie die Benutzerliste ab und melden Sie sich wieder ab. Verwenden Sie für diesen Durchlauf ein eigenes Testkonto.

```bash
curl --fail https://app.example.com/api/health
docker compose run --rm migrate node_modules/.bin/omnitron migrate verify --config omnitron.migrations.js
```

Die Session-Prüfungen aus [Schritt 3](./03-auth.md#verify) sprechen dieselben Netron-Endpunkte unter dem öffentlichen Pfad `/api` an.

## Updates {#updates}

Prüfen Sie neue Migrationsprüfsummen und testen Sie den Kandidaten anhand einer Wegwerfkopie. Bewahren Sie die aktuell bereitgestellte Anwendungsrevision auf. Wenden Sie den Kandidaten mit demselben Compose-Projektnamen, denselben Secrets und denselben benannten Volumes an und wiederholen Sie anschließend die Health- und Session-Prüfungen. Ein einzelner API-Container unterbricht Anfragen kurzzeitig, während Compose ihn ersetzt. Wenn neue Schreibvorgänge mit der vorherigen Anwendung inkompatibel sind, verwenden Sie eine Vorwärtskorrektur oder einen kompatiblen Recovery-Build.

## Backups {#backups}

Erstellen Sie vor Schemaänderungen einen PostgreSQL-Dump im Custom-Format. Verwenden Sie ein privates Ziel auf einem vom Anwendungs-Volume unabhängigen Speicher. Stellen Sie den Dump in einer separaten Datenbank wieder her und führen Sie dort die Anwendungsprüfungen aus.

```bash
umask 077
docker compose exec -T postgres pg_dump -U platform -Fc platform > platform-before-update.dump
docker compose exec -T postgres pg_restore --list < platform-before-update.dump
```

## Monitoring {#monitoring}

- **Bereitschaft.** Überwachen Sie den öffentlichen Endpunkt `/api/health` sowie den Health-Check des API-Containers.
- **Logs.** Prüfen Sie aktuelle Start- und Anwendungsereignisse mit `docker compose logs --tail 100 api migrate`.
- **Metriken.** Titan Metrics erfasst Anwendungsmesswerte. Um das Textformat für einen Scraper bereitzustellen, registrieren und autorisieren Sie eine HTTP-Route, die `getPrometheusText()` aufruft. [Titan Metrics](../titan/modules/metrics.mdx)

## Was Sie bereitgestellt haben {#what-youve-shipped}

Das Portal ruft Netron über einen einzigen HTTPS-Origin auf. Die API liest aus PostgreSQL, validiert die Session und wendet Rollenanforderungen an. Datenbankmigrationen und ihre Historie überdauern den Austausch der Anwendungscontainer.

## Wie es weitergeht {#where-to-go-from-here}

- [Anwendungsprozesse überwacht ausführen](../omnitron/overview.md)
- [Projekt in Console inspizieren](../omnitron/console.md)
- [Eine Flotte von Nodes betreiben](../omnitron/cluster.md)
- [Produktionsreife prüfen](../deployment/production-readiness.md)

## Commit {#commit}

```bash
git add .
git commit -m "step 6: docker deploy + caddy TLS"
git tag v0.1.0
```

## Herzlichen Glückwunsch {#congratulations}

Sie haben dieselbe API über einen Service, einen Browser und ein bereitgestelltes Portal angesprochen. Die [Referenz](../intro.md) verlinkt auf die Verträge hinter jedem Schritt.
