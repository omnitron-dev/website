---
sidebar_position: 7
id: "pl/tutorial/deploy"
slug: "/pl/docs/tutorial/deploy"
title: "6. Wdrożenie"
description: "Spakuj API i portal z samouczka, zastosuj migracje bazy danych i udostępnij oba przez jedno źródło HTTPS."
locale: "pl"
canonicalId: "tutorial/deploy"
canonicalSha256: "7aeae3294305b529"
---

# Krok 6 — Wdrożenie {#step-6-deploy}

Uruchom API i portal na jednym hoście. Caddy obsługuje terminację TLS i kieruje żądania spod ścieżki `/api` do Netron. Nginx serwuje statyczną aplikację React. PostgreSQL przechowuje dane aplikacji oraz historię migracji w nazwanym wolumenie.

## Budowanie API {#build-the-api}

Zachowaj menedżer pakietów z [kroku 1](./01-scaffold.md#create-the-monorepo).
Ustaw `injectWorkspacePackages: true` w pliku `pnpm-workspace.yaml`. Zainstaluj
CLI do migracji jako zależność uruchomieniową (runtime) API, aby trafiło do
katalogu wdrożeniowego.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/omnitron@0.4.42
pnpm install
```

Zatwierdź zaktualizowany plik blokady (lockfile). W pliku `.dockerignore` wyklucz `.git`,
`**/node_modules`, `**/dist`, `.env` oraz `**/.env*`.

Plik `apps/api/Dockerfile` pakuje aplikację wraz z jej zależnościami produkcyjnymi.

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

Utwórz plik `apps/api/omnitron.migrations.js` obok katalogu `migrations/`. Ustaw `"files": ["dist", "migrations", "omnitron.migrations.js"]` w pliku `apps/api/package.json`, aby polecenie `pnpm deploy` dołączało skompilowany serwer, pliki SQL oraz konfigurację narzędzia uruchamiającego migracje (runnera). Każdy plik SQL ma stałą nazwę i sumę kontrolną. Runner zapisuje fakt wykonania migracji w bazie danych aplikacji.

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

Dla tego wdrożenia użyj nowego wolumenu aplikacji. W przypadku istniejącej bazy danych uzgodnij jej zapisaną historię migracji przed przejściem na runnera. [Przejmij istniejącą bazę danych](../omnitron/migrations.md#adopt-an-existing-application)

## Budowanie aplikacji webowej {#build-the-webapp}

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

## Caddyfile (automatyczne wystawianie TLS) {#caddyfile-tls-auto-provisioned}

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

## .env (ignorowany przez Git) {#env-gitignored}

Ustaw zmienne `APP_DOMAIN`, `DB_PASS` oraz `JWT_SECRET` na hoście wdrożeniowym. Wygeneruj każdy sekret osobno za pomocą `openssl rand -hex 32`. Plik `.env` dla Compose przechowuje dosłowne wartości. Zabezpiecz go uprawnieniami `0600` i zachowaj te same wartości przy restartowaniu stosu.

## Wdrożenie {#deploy-script}

Z poziomu pobranej rewizji aplikacji na hoście docelowym zweryfikuj plik Compose, zbuduj obrazy i uruchom usługi. Zadanie migracji musi zakończyć się powodzeniem przed uruchomieniem API.

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps --all
docker compose logs migrate
```

W przypadku centralnie zarządzanych wydań na zarejestrowanych węzłach Omnitron może zbudować przypiętą wersję aplikacji, przesłać zweryfikowane artefakty oraz zapisać potwierdzenia uruchomienia. [Wdróż zakwalifikowane wydanie](../omnitron/releases.md#deploy-a-qualified-release)

## DNS {#dns}

Skieruj domenę określoną w `APP_DOMAIN` na ten host i zezwól na ruch przychodzący na portach 80 i 443. Caddy pobiera i odnawia certyfikat, korzystając ze swojego trwałego wolumenu danych.

## Weryfikacja {#verify}

Zastąp przykładową nazwę hosta swoją skonfigurowaną domeną. Sprawdź gotowość HTTP, zaloguj się przez portal, pobierz listę użytkowników i wyloguj się. Do tego przejścia użyj dedykowanego konta testowego.

```bash
curl --fail https://app.example.com/api/health
docker compose run --rm migrate node_modules/.bin/omnitron migrate verify --config omnitron.migrations.js
```

Testy sesji z [kroku 3](./03-auth.md#verify) weryfikują te same punkty końcowe Netron pod publiczną ścieżką `/api`.

## Aktualizacje {#updates}

Sprawdź sumy kontrolne nowych migracji i przetestuj wersję kandydującą na jednorazowej kopii. Zachowaj aktualnie wdrożoną rewizję aplikacji. Wdróż wersję kandydującą z tą samą nazwą projektu Compose, tymi samymi sekretami oraz nazwanymi wolumenami, a następnie powtórz testy stanu (health checks) i sesji. Pojedynczy kontener API na krótko przerywa obsługę żądań podczas jego podmiany przez Compose. Gdy nowe zapisy są niekompatybilne z poprzednią wersją aplikacji, zastosuj poprawkę w przód (forward correction) lub kompatybilną kompilację odzyskiwania.

## Kopie zapasowe {#backups}

Wykonaj zrzut bazy PostgreSQL w formacie custom przed wprowadzeniem zmian w schemacie. Użyj prywatnej lokalizacji docelowej w przestrzeni dyskowej niezależnej od wolumenu aplikacji. Odtwórz zrzut w osobnej bazie danych i uruchom na niej testy aplikacji.

```bash
umask 077
docker compose exec -T postgres pg_dump -U platform -Fc platform > platform-before-update.dump
docker compose exec -T postgres pg_restore --list < platform-before-update.dump
```

## Monitorowanie {#monitoring}

- **Gotowość.** Monitoruj publiczny punkt końcowy `/api/health` oraz test stanu (health check) kontenera API.
- **Logi.** Przeglądaj ostatnie zdarzenia uruchomienia i działania aplikacji za pomocą `docker compose logs --tail 100 api migrate`.
- **Metryki.** Titan Metrics rejestruje pomiary aplikacji. Aby udostępnić jego format tekstowy scraperowi, zarejestruj i autoryzuj trasę HTTP wywołującą `getPrometheusText()`. [Titan Metrics](../titan/modules/metrics.mdx)

## Co zostało wdrożone {#what-youve-shipped}

Portal komunikuje się z Netron przez jedno źródło HTTPS. API odczytuje dane z PostgreSQL, waliduje sesję i egzekwuje wymagania dotyczące ról. Migracje bazy danych oraz ich historia są zachowywane mimo podmiany kontenerów aplikacji.

## Co dalej {#where-to-go-from-here}

- [Uruchamianie procesów aplikacji pod nadzorem](../omnitron/overview.md)
- [Inspekcja projektu w Console](../omnitron/console.md)
- [Zarządzanie flotą węzłów](../omnitron/cluster.md)
- [Sprawdzanie gotowości produkcyjnej](../deployment/production-readiness.md)

## Zatwierdzenie zmian {#commit}

```bash
git add .
git commit -m "step 6: docker deploy + caddy TLS"
git tag v0.1.0
```

## Gratulacje {#congratulations}

Przetestowałeś to samo API z poziomu usługi, przeglądarki oraz wdrożonego portalu. [Dokumentacja referencyjna](../intro.md) zawiera odnośniki do kontraktów stojących za każdym z kroków.
