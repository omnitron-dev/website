---
sidebar_position: 7
id: "ru/tutorial/deploy"
slug: "/ru/docs/tutorial/deploy"
title: "6. Развёртывание"
description: "Упакуйте учебный API и портал, примените миграции базы данных и обслуживайте оба приложения через единый HTTPS-источник."
locale: "ru"
canonicalId: "tutorial/deploy"
canonicalSha256: "0962f370aba3d162"
---

# Шаг 6 — Развёртывание {#step-6-deploy}

Запустите API и портал на одном хосте. Caddy терминирует TLS и маршрутизирует запросы по пути `/api` в Netron. Nginx раздаёт статическое React-приложение. PostgreSQL хранит данные приложения и историю миграций в именованном томе.

## Сборка API {#build-the-api}

Используйте тот же пакетный менеджер, что и на [шаге 1](./01-scaffold.md#create-the-monorepo). Задайте `injectWorkspacePackages: true` в файле `pnpm-workspace.yaml`. Установите CLI для миграций как зависимость времени выполнения (runtime dependency) для API, чтобы он попал в каталог развёртывания.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/omnitron@0.4.51
pnpm install
```

Зафиксируйте обновлённый lock-файл в коммите. В `.dockerignore` исключите `.git`, `**/node_modules`, `**/dist`, `.env` и `**/.env*`.

`apps/api/Dockerfile` упаковывает приложение вместе с его production-зависимостями.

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

Создайте `apps/api/omnitron.migrations.js` рядом с каталогом `migrations/`. Укажите `"files": ["dist", "migrations", "omnitron.migrations.js"]` в `apps/api/package.json`, чтобы `pnpm deploy` включал скомпилированный сервер, SQL-файлы и конфигурацию исполнителя миграций. У каждого SQL-файла стабильные имя и контрольная сумма. Исполнитель записывает факт завершения миграции в базу данных приложения.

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

Используйте для этого развёртывания новый том приложения. Для существующей базы данных согласуйте её сохранённую историю миграций перед переходом на этот исполнитель. [Подключение существующей базы данных](../omnitron/migrations.md#adopt-an-existing-application)

## Сборка веб-приложения {#build-the-webapp}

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

## Caddyfile (автоматическое получение TLS-сертификата) {#caddyfile-tls-auto-provisioned}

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

## .env (игнорируется Git) {#env-gitignored}

Задайте `APP_DOMAIN`, `DB_PASS` и `JWT_SECRET` на хосте развёртывания. Сгенерируйте каждый секрет отдельно с помощью `openssl rand -hex 32`. Файл `.env` для Compose содержит буквальные значения. Защитите его правами доступа `0600` и сохраняйте те же значения при перезапуске стека.

## Развёртывание {#deploy-script}

Из развёрнутой на целевом хосте ревизии приложения проверьте корректность файла Compose, соберите и запустите сервисы. Задача миграции должна завершиться успешно до запуска API.

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps --all
docker compose logs migrate
```

Для централизованно управляемых релизов на зарегистрированных узлах Omnitron может собрать зафиксированную версию приложения, передать проверенные артефакты и записать квитанции запуска. [Развёртывание квалифицированного релиза](../omnitron/releases.md#deploy-a-qualified-release)

## DNS {#dns}

Направьте домен из `APP_DOMAIN` на этот хост и разрешите входящие подключения на порты 80 и 443. Caddy получает и продлевает сертификат, используя свой сохранённый том данных.

## Проверка {#verify}

Замените имя хоста из примера на ваш настроенный домен. Проверьте готовность по HTTP, войдите через портал, получите список пользователей и выйдите из системы. Используйте для этого пошагового руководства отдельную тестовую учётную запись.

```bash
curl --fail https://app.example.com/api/health
docker compose run --rm migrate node_modules/.bin/omnitron migrate verify --config omnitron.migrations.js
```

Проверки сессии из [шага 3](./03-auth.md#verify) обращаются к тем же конечным точкам Netron по публичному пути `/api`.

## Обновления {#updates}

Проверьте контрольные суммы новых миграций и протестируйте кандидат на временной копии. Сохраните текущую развёрнутую ревизию приложения. Примените кандидата с тем же именем проекта Compose, теми же секретами и именованными томами, затем повторите проверки работоспособности и сессии. Единичный контейнер API ненадолго прерывает обработку запросов, пока Compose заменяет его. Если новые операции записи несовместимы с предыдущей версией приложения, используйте прямое исправление (forward correction) или совместимую сборку для восстановления.

## Резервное копирование {#backups}

Перед изменением схемы снимите дамп PostgreSQL в пользовательском формате (custom format). Используйте закрытое хранилище, не зависящее от тома приложения. Восстановите дамп в отдельную базу данных и выполните там проверки приложения.

```bash
umask 077
docker compose exec -T postgres pg_dump -U platform -Fc platform > platform-before-update.dump
docker compose exec -T postgres pg_restore --list < platform-before-update.dump
```

## Мониторинг {#monitoring}

- **Готовность.** Отслеживайте публичную конечную точку `/api/health` и проверку состояния (health check) контейнера API.
- **Журналы.** Просматривайте недавние события запуска и работы приложения с помощью `docker compose logs --tail 100 api migrate`.
- **Метрики.** Titan Metrics записывает показатели работы приложения. Чтобы отдавать их в текстовом формате системе сбора метрик, зарегистрируйте и авторизуйте HTTP-маршрут, вызывающий `getPrometheusText()`. [Titan Metrics](../titan/modules/metrics.mdx)

## Что вы развернули {#what-youve-shipped}

Портал вызывает Netron через единый HTTPS-источник. API читает данные из PostgreSQL, проверяет сессию и применяет требования к ролям. Миграции базы данных и их история сохраняются при замене контейнеров приложения.

## Что изучить дальше {#where-to-go-from-here}

- [Запуск процессов приложения под супервизией](../omnitron/overview.md)
- [Инспекция проекта в Console](../omnitron/console.md)
- [Управление парком узлов](../omnitron/cluster.md)
- [Проверка готовности к production](../deployment/production-readiness.md)

## Коммит {#commit}

```bash
git add .
git commit -m "step 6: docker deploy + caddy TLS"
git tag v0.1.0
```

## Поздравляем {#congratulations}

Вы опробовали один и тот же API из сервиса, браузера и развёрнутого портала. В [справочнике](../intro.md) приведены ссылки на контракты, лежащие в основе каждого шага.
