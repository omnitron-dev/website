---
sidebar_position: 7
id: "it/tutorial/deploy"
slug: "/it/docs/tutorial/deploy"
title: "6. Distribuzione"
description: "Impacchetta l'API e il portale del tutorial, applica le migrazioni del database e servi entrambi su un'unica origine HTTPS."
locale: "it"
canonicalId: "tutorial/deploy"
canonicalSha256: "9d844eb4fd638a6d"
---

# Passaggio 6 — Distribuzione {#step-6-deploy}

Esegui l'API e il portale su un singolo host. Caddy termina TLS e instrada le richieste sotto `/api` verso Netron. Nginx serve l'applicazione React statica. PostgreSQL conserva i dati dell'applicazione e la cronologia delle migrazioni in un volume con nome.

## Compilazione dell'API {#build-the-api}

Mantieni il package manager del [passaggio 1](./01-scaffold.md#create-the-monorepo).
Imposta `injectWorkspacePackages: true` in `pnpm-workspace.yaml`. Installa la
CLI per le migrazioni come dipendenza di runtime dell'API in modo che raggiunga la
directory di distribuzione.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/omnitron@0.4.45
pnpm install
```

Esegui il commit del lockfile aggiornato. In `.dockerignore`, escludi `.git`,
`**/node_modules`, `**/dist`, `.env` e `**/.env*`.

`apps/api/Dockerfile` impacchetta l'applicazione con le relative dipendenze di produzione.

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

Crea `apps/api/omnitron.migrations.js` accanto a `migrations/`. Imposta `"files": ["dist", "migrations", "omnitron.migrations.js"]` in `apps/api/package.json` affinché `pnpm deploy` includa il server compilato, i file SQL e la configurazione del runner. Ogni file SQL ha un nome e un checksum stabili. Il runner registra il completamento nel database dell'applicazione.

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

Usa un nuovo volume per l'applicazione per questa distribuzione. Per un database esistente, riconcilia la cronologia delle migrazioni registrata prima di adottare il runner. [Adottare un database esistente](../omnitron/migrations.md#adopt-an-existing-application)

## Compilazione della webapp {#build-the-webapp}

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

## Caddyfile (TLS con provisioning automatico) {#caddyfile-tls-auto-provisioned}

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

## .env (ignorato da Git) {#env-gitignored}

Imposta `APP_DOMAIN`, `DB_PASS` e `JWT_SECRET` sull'host di destinazione. Genera ogni segreto separatamente con `openssl rand -hex 32`. Un file `.env` di Compose contiene valori letterali. Proteggilo con i permessi `0600` e mantieni gli stessi valori al riavvio dello stack.

## Distribuzione {#deploy-script}

Dalla revisione dell'applicazione estratta sull'host di destinazione, convalida il file Compose, compila e avvia i servizi. Il job di migrazione deve completarsi con successo prima dell'avvio dell'API.

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps --all
docker compose logs migrate
```

Per rilasci gestiti centralmente sui nodi registrati, Omnitron può compilare un'applicazione fissata a una versione specifica, trasferire gli artefatti verificati e registrare le ricevute di avvio. [Distribuire un rilascio qualificato](../omnitron/releases.md#deploy-a-qualified-release)

## DNS {#dns}

Punta il dominio indicato in `APP_DOMAIN` a questo host e consenti le connessioni in ingresso sulle porte 80 e 443. Caddy ottiene e rinnova il certificato utilizzando il proprio volume dati persistente.

## Verifica {#verify}

Sostituisci il nome host di esempio con il dominio configurato. Controlla la disponibilità HTTP, accedi tramite il portale, recupera l'elenco degli utenti ed esci. Usa un account di test dedicato per questa procedura.

```bash
curl --fail https://app.example.com/api/health
docker compose run --rm migrate node_modules/.bin/omnitron migrate verify --config omnitron.migrations.js
```

I controlli di sessione del [passaggio 3](./03-auth.md#verify) esercitano gli stessi endpoint Netron sotto il percorso pubblico `/api`.

## Aggiornamenti {#updates}

Verifica i checksum delle nuove migrazioni e testa la versione candidata su una copia usa e getta. Conserva la revisione dell'applicazione attualmente distribuita. Applica la versione candidata con lo stesso nome di progetto Compose, gli stessi segreti e gli stessi volumi con nome, quindi ripeti i controlli di integrità e di sessione. Un singolo container API interrompe brevemente le richieste mentre Compose lo sostituisce. Quando le nuove scritture risultano incompatibili con l'applicazione precedente, usa una correzione in avanti o una build di ripristino compatibile.

## Backup {#backups}

Esegui un dump PostgreSQL in formato personalizzato prima di modificare lo schema. Usa una destinazione privata su uno storage indipendente dal volume dell'applicazione. Ripristinalo in un database separato ed esegui lì i controlli dell'applicazione.

```bash
umask 077
docker compose exec -T postgres pg_dump -U platform -Fc platform > platform-before-update.dump
docker compose exec -T postgres pg_restore --list < platform-before-update.dump
```

## Monitoraggio {#monitoring}

- **Disponibilità (Readiness).** Monitora l'endpoint pubblico `/api/health` e l'health check del container API.
- **Log.** Ispeziona gli eventi recenti di avvio e dell'applicazione con `docker compose logs --tail 100 api migrate`.
- **Metriche.** Titan Metrics registra le misurazioni dell'applicazione. Per esporre il formato testuale a uno scraper, registra e autorizza una rotta HTTP che chiama `getPrometheusText()`. [Titan Metrics](../titan/modules/metrics.mdx)

## Cosa hai distribuito {#what-youve-shipped}

Il portale chiama Netron attraverso un'unica origine HTTPS. L'API legge da PostgreSQL, convalida la sessione e applica i requisiti di ruolo. Le migrazioni del database e la relativa cronologia sopravvivono alla sostituzione dei container dell'applicazione.

## Prossimi passi {#where-to-go-from-here}

- [Esegui i processi dell'applicazione sotto supervisione](../omnitron/overview.md)
- [Ispeziona un progetto nella Console](../omnitron/console.md)
- [Gestisci un parco nodi](../omnitron/cluster.md)
- [Verifica l'idoneità alla produzione](../deployment/production-readiness.md)

## Commit {#commit}

```bash
git add .
git commit -m "step 6: docker deploy + caddy TLS"
git tag v0.1.0
```

## Congratulazioni {#congratulations}

Hai testato la stessa API da un servizio, da un browser e da un portale distribuito. Il [riferimento](../intro.md) rimanda ai contratti alla base di ogni passaggio.
