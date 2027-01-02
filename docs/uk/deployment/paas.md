---
sidebar_position: 4
id: "uk/deployment/paas"
slug: "/uk/docs/deployment/paas"
title: "PaaS-платформи (Fly.io / Railway / Render)"
description: "Готові підходи до розгортання на PaaS для швидкого виходу в продакшн."
locale: "uk"
canonicalId: "deployment/paas"
canonicalSha256: "b33c6d03c1609d54"
---

# PaaS-платформи {#paas}

Варіант для випадків, коли швидкість випуску важливіша за операційний контроль.
Нижче розглянуто три популярні платформи. Усі вони працюють за однаковою схемою:

1. Завантажте свій Dockerfile.
2. Налаштуйте змінні середовища та секрети.
3. Підключіть керовані Postgres і Redis від того самого провайдера.
4. Готово.

## Fly.io {#flyio}

`fly.toml`:

```toml
app = "platform"
primary_region = "fra"

[build]
  dockerfile = "Dockerfile"

[env]
  NODE_ENV = "production"
  OMNITRON_HOME = "/var/lib/omnitron"   # persistent controller state

[mounts]
  source      = "omnitron_data"
  destination = "/var/lib/omnitron"

[http_service]
  internal_port = 3001                 # public app (Titan HTTP transport)
  force_https   = true
  auto_stop_machines  = false
  auto_start_machines = true
  min_machines_running = 1
  # The app transport serves /health (JSON {status:"online"}); use that for the
  # HTTP check below. There is no /healthz on this port — the daemon's /healthz
  # lives on port 9803, which is loopback-only (127.0.0.1) in v0.4.48.
  [[http_service.checks]]
    method   = "GET"
    path     = "/health"
    interval = "15s"
    timeout  = "5s"

[[vm]]
  cpu_kind = "shared"
  cpus     = 2
  memory_mb = 2048
```

```bash
# Provision DB:
fly postgres create --name platform-pg --region fra
fly postgres attach platform-pg

# Provision Redis:
fly redis create --name platform-redis --region fra
fly redis attach platform-redis

# Secrets (also set OMNITRON_DATABASE_URL to the attached Postgres URL for master boot):
fly secrets set JWT_SECRET=$(openssl rand -hex 48) OMNITRON_DATABASE_URL="<postgres-url>"

# Deploy:
fly deploy
```

Fly автоматично передає змінні середовища `DATABASE_URL` та `REDIS_URL` із
підключених ресурсів. Постійний том зберігає
`~/.omnitron/` між розгортаннями.

Для мультирегіональної конфігурації:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Машина в кожному регіоні бачить локальні Postgres і Redis (Fly
реплікує їх). Для кластерного режиму Omnitron налаштуйте координацію
на базі авторитетного PostgreSQL (`cluster.discovery: 'postgres'`, `clusterId`, `recipientId` та
`OMNITRON_CLUSTER_DATABASE_URL`, що вказує на доступний для запису primary-вузол — застаріле
голосування через `cluster.peers` не підтримується; див. [Кластер](../omnitron/cluster.md)).

## Railway {#railway}

`railway.json`:

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build":   { "builder": "DOCKERFILE" },
  "deploy": {
    "startCommand":         "pnpm omnitron up --foreground --master --no-infra",
    "healthcheckPath":      "/health",
    "healthcheckTimeout":   30,
    "restartPolicyType":    "ON_FAILURE",
    "restartPolicyMaxRetries": 10
  }
}
```

Railway опитує опублікований порт, тому `healthcheckPath` має звертатися
до маршруту на HTTP-транспорті застосунку — це **`/health`** (JSON
`{"status":"online"}`), а не `/healthz`. Маршрут `/healthz`
існує лише на окремому порту метрик демона (`9803`).

Порядок роботи:

1. Відправте репозиторій на GitHub.
2. Виконайте `railway up` або підключіть репозиторій через панель керування.
3. Додайте Postgres і Redis із шаблонів Railway (по одному кліку на кожен).
4. Задайте `JWT_SECRET` та `OMNITRON_DATABASE_URL` (використовуючи рядок підключення прив'язаного Postgres) через панель керування.
5. Railway автоматично розпізнає Dockerfile і виконає розгортання.

Змінні середовища (додаються автоматично):

- `DATABASE_URL` — від прив'язаного Postgres
- `REDIS_URL` — від прив'язаного Redis
- `PORT` — призначається Railway. Omnitron не читає `PORT`; кожен
  процес оголошує явний порт у своєму `transports.http.port`
  (наприклад, `3001`). Прив'яжіть опублікований порт до нього або підставте
  порт у конфігурацію процесу зі змінної середовища, яку ви задаєте самостійно.

Для постійних томів (стан Omnitron) додайте Volume у
панелі керування, змонтуйте його в `/var/lib/omnitron` та встановіть `OMNITRON_HOME` на
той самий шлях, щоб демон записував свій стан безпосередньо в цей том.

## Render {#render}

`render.yaml`:

```yaml
services:
  - type: web
    name: platform
    runtime: docker
    dockerfilePath: ./Dockerfile
    plan: standard
    region: oregon
    autoDeploy: true
    healthCheckPath: /health          # app transport route; /healthz is daemon-only (port 9803)
    envVars:
      - { key: NODE_ENV, value: production }
      - { key: OMNITRON_HOME, value: /var/lib/omnitron }   # persistent controller state directory
      - { key: JWT_SECRET, generateValue: true }
      - { fromDatabase: { name: platform-pg, property: connectionString }, key: DATABASE_URL }
      - { fromDatabase: { name: platform-pg, property: connectionString }, key: OMNITRON_DATABASE_URL }
      - { fromService:  { name: platform-redis, type: redis, property: connectionString }, key: REDIS_URL }
    disk:
      name: omnitron-state
      mountPath: /var/lib/omnitron
      sizeGB: 5

databases:
  - name: platform-pg
    plan: standard
    region: oregon

  - type: redis
    name: platform-redis
    plan: standard
    region: oregon
```

```bash
# Or just connect the repo via the dashboard — render.yaml is auto-detected.
```

Усе інше Render бере на себе. `generateValue: true` генерує секрет
JWT під час першого розгортання.

## Спільні патерни для різних PaaS {#common-patterns-across-paas}

### Команда запуску {#boot-command}

Завжди використовуйте:

```bash
pnpm omnitron up --foreground --master --no-infra
```

`--foreground` тримає Node у головному процесі, щоб супервізор PaaS бачив
активний процес, а демон самостійно обробляв сигнали; `--master`
запобігає виходу без TTY під час першого запуску на чистому томі `OMNITRON_HOME`;
`--no-infra` пропускає локальне розгортання Docker, коли підключено керовані Postgres
(передається через `OMNITRON_DATABASE_URL`) і Redis.

### Шлях перевірки стану {#health-check-path}

Для перевірки **опублікованого порту застосунку** використовуйте `/health` —
HTTP-транспорт Titan повертає там `200` `{"status":"online"}`.
Маршрут `/healthz` у стилі Prometheus (звичайний текст `200 ok`) працює
лише на **порту метрик демона** (`9803`), який у версії `v0.4.48` жорстко
прив'язаний до loopback (`127.0.0.1`), а отже недоступний для
зовнішніх перевірок портів PaaS — завжди вказуйте маршрут `/health` застосунку.
Ані `/readyz`, ані HTTP-маршруту готовності з коробки немає — див.
[примітку щодо Kubernetes](./kubernetes.md#per-app-deployment), щоб
додати такий маршрут через `customRoutes`.

### Постійний том {#persistent-volume}

Змонтуйте том, наприклад, у `/var/lib/omnitron` та встановіть `OMNITRON_HOME` на
той самий шлях, щоб стан демона (PID, стан SQLite,
сховище секретів) зберігався без перевикористання домашнього каталогу `HOME`. Без цього кожне
розгортання запускає чистий демон — це підходить для stateless-навантажень, але призводить до втрати історії аптайму та
секретів при перезапуску.

### Секрети {#secrets}

Передавайте їх лише через менеджер секретів PaaS. Ніколи не зберігайте в `omnitron.config.ts`
або `config/default.json`.

### Міграції бази даних {#database-migrations}

Більшість PaaS підтримують команду «pre-deploy» або «release»:

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Використовуйте автономну команду `omnitron migrate up --config <file>` для контейнеризованих release-команд
без запуску демона. Вона виконується один раз на розгортання, перш ніж новий образ почне приймати
трафік.

### Масштабування {#scaling}

| PaaS | Спосіб |
| ---- | --- |
| Fly | `fly scale count N --region X` |
| Railway | Повзунок у панелі керування (репліки) |
| Render | Залежить від тарифу; автомасштабування на платних тарифах |

Масштабування на рівні PaaS є **горизонтальним** (більше подів). Масштабування на рівні
Omnitron (пули воркерів усередині пода) налаштовується **для кожного процесу окремо**
в `defineSystem` — задайте `instances` для процесу та додайте йому
блок `scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
Блоку `scaling` на рівні всього застосунку не існує.

### Логи {#logs}

Кожна PaaS збирає stdout контейнера. Для продакшну:

- **Fly** — `fly logs` для перегляду в реальному часі; надсилання до Datadog/Logtail.
- **Railway** — перегляд у реальному часі в панелі керування; webhook до зовнішнього
  агрегатора логів.
- **Render** — перегляд у реальному часі в панелі керування; потокове передавання логів до S3/SIEM.

Встановіть `logging.level` у `'info'` у продакшні; `'debug'` використовуйте лише
для обмежених у часі розслідувань.

## Кілька застосунків на одному PaaS-сервісі {#multi-app-on-one-paas-service}

Один демон Omnitron може керувати кількома застосунками Titan в
одному контейнері. Налаштуйте це в `omnitron.config.ts`:

```typescript
export default defineEcosystem({
  apps: [
    { name: 'api',    bootstrap: './apps/api/dist/bootstrap.js' },
    { name: 'worker', bootstrap: './apps/worker/dist/bootstrap.js' },
    { name: 'ws',     bootstrap: './apps/ws/dist/bootstrap.js' },
  ],
  // ...
});
```

Після цього відкрийте порти для кожного з них через конфігурацію кількох портів PaaS (Fly) або
через кілька сервісів (Railway).

Розгортання в одному контейнері дешевше, але позбавляє ізоляції —
усі застосунки спільно використовують ресурси контейнера.

## Обмеження PaaS {#paas-limitations}

- **Ефемерність файлової системи** — без явно підключених томів
  `~/.omnitron/` скидається під час кожного розгортання. Томи є обов'язковими
  для продакшну.
- **Хостинг PostgreSQL** — керований Postgres на кожній PaaS чудово
  підходить для сотень запитів на секунду. Для даних терабайтного масштабу переходьте на AWS RDS
  або GCP Cloud SQL.
- **Обмеження обчислювальних ресурсів** — тарифні плани PaaS обмежують CPU та RAM. Високі
  навантаження переростають ці межі.
- **Кластерний режим** — патерни кластера та флоту Omnitron розраховані на
  довгоживучі демони з відомими адресами. PaaS часто
  перезапускає та переміщує контейнери на інші хости. Натомість використовуйте одно-вузловий
  демон у кожному регіоні з керованими Postgres і Redis.

Для більшого контролю див. [Kubernetes](./kubernetes.md) або
[Docker Compose на віртуальній машині](./docker.md).

## Орієнтовна вартість {#cost-rough-order}

Приблизно на місяць для невеликої продакшн-конфігурації:

| PaaS | Обчислення + БД + Redis | Разом |
| ---- | ---------------------- | ----- |
| Fly | спільний CPU, 2 GB + мала БД + малий Redis | $30–60 |
| Railway | стартовий тариф + БД + Redis | $20–50 |
| Render | стандартний тариф + БД + Redis | $50–100 |

Суми суттєво залежать від трафіку. PaaS найкраще проявляє себе в діапазоні $0–$300/міс;
вище цієї межі Kubernetes наздоганяє за вартістю.

## Дивіться також {#see-also}

- [Docker Compose](./docker.md) — альтернатива для одного хоста
- [Kubernetes](./kubernetes.md) — коли ви переростете PaaS
- [Bare-metal](./bare-metal.md) — варіант із власним сервером
- [Конфігурація](./../omnitron/configuration.md)
