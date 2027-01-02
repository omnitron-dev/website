---
sidebar_position: 7
id: "uk/tutorial/deploy"
slug: "/uk/docs/tutorial/deploy"
title: "6. Розгортання"
description: "Запакуйте навчальний API та портал, застосуйте міграції бази даних і обслуговуйте обидва через єдине джерело HTTPS."
locale: "uk"
canonicalId: "tutorial/deploy"
canonicalSha256: "401698645b2b3ef3"
---

# Крок 6 — Розгортання {#step-6-deploy}

Запустіть API та портал на одному хості. Caddy термінує TLS і маршрутизує запити за шляхом `/api` до Netron. Nginx обслуговує статичний застосунок React. PostgreSQL зберігає дані застосунку та історію міграцій в іменованому томі.

## Збирання API {#build-the-api}

Використовуйте пакетний менеджер із [кроку 1](./01-scaffold.md#create-the-monorepo). Установіть `injectWorkspacePackages: true` у файлі `pnpm-workspace.yaml`. Додайте CLI міграцій як залежність часу виконання для API, щоб він потрапив до каталогу розгортання.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/omnitron@0.4.47
pnpm install
```

Закомітьте оновлений lock-файл. У файлі `.dockerignore` виключіть `.git`, `**/node_modules`, `**/dist`, `.env` та `**/.env*`.

Файл `apps/api/Dockerfile` пакує застосунок разом із його продакшен-залежностями.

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

Створіть файл `apps/api/omnitron.migrations.js` поруч із `migrations/`. Додайте `"files": ["dist", "migrations", "omnitron.migrations.js"]` у `apps/api/package.json`, щоб `pnpm deploy` включив скомпільований сервер, SQL-файли та конфігурацію виконавця. Кожен SQL-файл має стабільну назву та контрольну суму. Виконавець фіксує своє завершення в базі даних застосунку.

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

Для цього розгортання використовуйте новий том застосунку. Для наявної бази даних узгодьте зафіксовану історію міграцій перед переходом на цього виконавця. [Переведення наявної бази даних](../omnitron/migrations.md#adopt-an-existing-application)

## Збирання вебзастосунку {#build-the-webapp}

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

## Caddyfile (автоматичне забезпечення TLS) {#caddyfile-tls-auto-provisioned}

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

## .env (у gitignore) {#env-gitignored}

Задайте `APP_DOMAIN`, `DB_PASS` і `JWT_SECRET` на хості розгортання. Згенеруйте кожен секрет окремо командою `openssl rand -hex 32`. Файл `.env` для Compose містить буквальні значення. Захистіть його правами доступу `0600` і зберігайте ті самі значення під час перезапуску стеку.

## Розгортання {#deploy-script}

У розгорнутій ревізії застосунку на цільовому хості перевірте валідність файлу Compose, зберіть і запустіть сервіси. Задача міграції має завершитися успішно до запуску API.

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps --all
docker compose logs migrate
```

Для централізовано керованих релізів на зареєстрованих вузлах Omnitron може зібрати зафіксовану версію застосунку, передати верифіковані артефакти й зафіксувати квитанції запуску. [Розгортання кваліфікованого релізу](../omnitron/releases.md#deploy-a-qualified-release)

## DNS {#dns}

Спрямуйте домен із `APP_DOMAIN` на цей хост і дозвольте вхідні з'єднання на портах 80 і 443. Caddy отримує та оновлює сертифікат, використовуючи свій збережений том даних.

## Перевірка {#verify}

Замініть приклад імені хоста на ваш налаштований домен. Перевірте готовність HTTP, увійдіть через портал, отримайте список користувачів і вийдіть. Для цієї перевірки використовуйте окремий тестовий обліковий запис.

```bash
curl --fail https://app.example.com/api/health
docker compose run --rm migrate node_modules/.bin/omnitron migrate verify --config omnitron.migrations.js
```

Перевірки сесії з [кроку 3](./03-auth.md#verify) тестують ті самі ендпоїнти Netron за публічним шляхом `/api`.

## Оновлення {#updates}

Перегляньте контрольні суми нових міграцій і протестуйте кандидата на тимчасовій копії. Збережіть поточну розгорнуту ревізію застосунку. Застосуйте кандидата з тією самою назвою проєкту Compose, секретами та іменованими томами, після чого повторіть перевірки справності та сесії. Окремий контейнер API ненадовго перериває обробку запитів, поки Compose його замінює. Якщо нові записи несумісні з попереднім застосунком, використовуйте пряме виправлення або сумісну збірку відновлення.

## Резервне копіювання {#backups}

Зробіть дамп PostgreSQL у власному форматі (custom-format) перед змінами схеми. Використовуйте приватне розташування у сховищі, незалежному від тома застосунку. Відновіть його в окрему базу даних і виконайте там перевірки застосунку.

```bash
umask 077
docker compose exec -T postgres pg_dump -U platform -Fc platform > platform-before-update.dump
docker compose exec -T postgres pg_restore --list < platform-before-update.dump
```

## Моніторинг {#monitoring}

- **Готовність.** Моніторте публічний ендпоїнт `/api/health` та перевірку справності контейнера API.
- **Журнали.** Переглядайте останні події запуску та роботи застосунку командою `docker compose logs --tail 100 api migrate`.
- **Метрики.** Titan Metrics реєструє вимірювання застосунку. Щоб відкрити його текстовий формат для скрапера, зареєструйте й авторизуйте HTTP-маршрут, який викликає `getPrometheusText()`. [Titan Metrics](../titan/modules/metrics.mdx)

## Що ви розгорнули {#what-youve-shipped}

Портал звертається до Netron через єдине джерело HTTPS. API читає дані з PostgreSQL, перевіряє сесію та застосовує вимоги ролей. Міграції бази даних та їхня історія зберігаються після заміни контейнерів застосунку.

## Що далі {#where-to-go-from-here}

- [Запуск процесів застосунку під наглядом](../omnitron/overview.md)
- [Інспектування проєкту в Console](../omnitron/console.md)
- [Керування флотом вузлів](../omnitron/cluster.md)
- [Перевірка готовності до продакшену](../deployment/production-readiness.md)

## Коміт {#commit}

```bash
git add .
git commit -m "step 6: docker deploy + caddy TLS"
git tag v0.1.0
```

## Вітаємо {#congratulations}

Ви протестували один і той самий API із сервісу, браузера та розгорнутого порталу. Розділ [довідник](../intro.md) містить посилання на контракти, що лежать в основі кожного кроку.
