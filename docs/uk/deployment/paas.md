---
sidebar_position: 4
id: "uk/deployment/paas"
slug: "/uk/docs/deployment/paas"
title: "PaaS-платформи (Fly.io / Railway / Render)"
description: "Готові конфігурації PaaS-розгортань для швидкого виходу в продакшн."
locale: "uk"
canonicalId: "deployment/paas"
canonicalSha256: "4b05caee3b53e204"
---

# PaaS-платформи {#paas}

Коли швидкість випуску важливіша за операційний контроль.
Нижче розглянуто три популярні варіанти. Усі вони працюють за однаковою схемою:

1. Відправте свій Dockerfile.
2. Налаштуйте змінні середовища та секрети.
3. Розгорніть керовані Postgres і Redis від того самого провайдера.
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
  # lives on port 9803, bound to loopback by default.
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

# Secrets:
fly secrets set JWT_SECRET=$(openssl rand -hex 48)

# Deploy:
fly deploy
```

Fly автоматично додає змінні середовища `DATABASE_URL` і `REDIS_URL` із
підключених ресурсів. Постійний том зберігає
`~/.omnitron/` між розгортаннями.

Для багаторегіонального розгортання:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Машина в кожному регіоні бачить локальний Postgres/Redis (Fly
реплікує їх). Для кластерного режиму Omnitron задайте в `cluster.peers`
внутрішні DNS-імена Fly.

## Railway {#railway}

`railway.json`:

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build":   { "builder": "DOCKERFILE" },
  "deploy": {
    "startCommand":         "pnpm omnitron up --foreground",
    "healthcheckPath":      "/health",
    "healthcheckTimeout":   30,
    "restartPolicyType":    "ON_FAILURE",
    "restartPolicyMaxRetries": 10
  }
}
```

Railway перевіряє опублікований порт, тому `healthcheckPath` має звертатися до
маршруту на HTTP-транспорті застосунку — це **`/health`** (JSON
`{"status":"online"}`), а не `/healthz`. Маршрут `/healthz` існує
лише на окремому порту метрик демона (`9803`).

Порядок роботи:

1. Відправте репозиторій на GitHub.
2. Виконайте `railway up` або підключіть через панель керування.
3. Додайте Postgres і Redis із шаблонів Railway (в один клік кожен).
4. Задайте `JWT_SECRET` через панель керування.
5. Railway автоматично виявить Dockerfile і виконає розгортання.

Змінні середовища (додаються автоматично):

- `DATABASE_URL` — із підключеного Postgres
- `REDIS_URL` — із підключеного Redis
- `PORT` — призначається Railway. Omnitron не читає `PORT`; кожен
  процес явно оголошує порт у своєму `transports.http.port`
  (наприклад, `3001`). Прив'яжіть опублікований порт до нього або підставте
  порт у конфігурацію процесу зі змінної середовища, яку ви задаєте самостійно.

Для постійних томів (стан Omnitron) додайте Volume у
панелі керування, змонтуйте його в `/var/lib/omnitron` і задайте `OMNITRON_HOME` із
тим самим шляхом, щоб демон записував свій стан безпосередньо в цей том.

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

Решту бере на себе Render. `generateValue: true` створює JWT-секрет
під час першого розгортання.

## Спільні патерни для PaaS {#common-patterns-across-paas}

### Команда запуску {#boot-command}

Завжди використовуйте:

```bash
pnpm omnitron up --foreground
```

`--foreground` утримує Node у передньому плані, щоб супервізор PaaS бачив
активний процес; обробку сигналів бере на себе демон.

### Шлях перевірки працездатності {#health-check-path}

Для перевірки **опублікованого порту застосунку** використовуйте `/health` —
HTTP-транспорт Titan повертає там `200` `{"status":"online"}`.
Ендпоінт `/healthz` у стилі Prometheus (звичайний `200 ok`) працює
лише на **порту метрик демона** (`9803`); використовуйте його з перевіркою,
що враховує порт (Fly `[checks]`), якщо ваш PaaS це підтримує.
Ані `/readyz`, ані інший HTTP-маршрут готовності з коробки не надаються —
див. [примітку для k8s](./kubernetes.md#per-app-deployment) щодо додавання
такого маршруту через `customRoutes`.

### Постійний том {#persistent-volume}

Змонтуйте том, наприклад, у `/var/lib/omnitron` і задайте `OMNITRON_HOME` із
тим самим шляхом, щоб стан демона (PID, стан SQLite,
сховище секретів) зберігався без перевикористання домашнього каталогу `HOME`. Без цього кожне
розгортання запускає демон із чистого стану — це підходить для навантажень без збереження стану, але під час перезапуску втрачаються історія безперебійної роботи та
секрети.

### Секрети {#secrets}

Завжди передавайте через менеджер секретів PaaS. Ніколи не зберігайте їх в `omnitron.config.ts`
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

Використовуйте автономну команду `omnitron migrate up --config <file>` для контейнеризованих
команд випуску без демона. Вона виконується один раз за розгортання, до того як новий образ почне
приймати трафік.

### Масштабування {#scaling}

| PaaS | Як це зробити |
| ---- | --- |
| Fly | `fly scale count N --region X` |
| Railway | Повзунок у панелі керування (репліки) |
| Render | Залежить від тарифу; авто-масштабування на платних тарифах |

Масштабування на рівні PaaS є **горизонтальним** (більше подів). Масштабування
на рівні Omnitron (пули воркерів усередині пода) налаштовується **для кожного процесу окремо**
в `defineSystem` — задайте `instances` для процесу й додайте блок
`scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
Блоку `scaling` на рівні всього застосунку не існує.

### Логи {#logs}

Кожна PaaS-платформа збирає stdout контейнера. Для продакшну:

- **Fly** — `fly logs` для перегляду в реальному часі; надсилайте в Datadog/Logtail.
- **Railway** — перегляд у реальному часі в панелі керування; вебхук до зовнішнього
  агрегатора логів.
- **Render** — перегляд у реальному часі в панелі керування; потокова передача логів у S3/SIEM.

У продакшні встановіть `logging.level` у `'info'`; `'debug'` використовуйте лише
для обмежених у часі розслідувань.

## Кілька застосунків в одному PaaS-сервісі {#multi-app-on-one-paas-service}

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

Після цього відкрийте порти для кожного з них через багатопортову конфігурацію PaaS (Fly) або
окремі сервіси (Railway).

Розгортання в одному контейнері дешевше, але позбавляє ізоляції —
усі застосунки ділять ресурси контейнера.

## Обмеження PaaS {#paas-limitations}

- **Ефемерність файлової системи** — без явно підключених томів
  `~/.omnitron/` скидається під час кожного розгортання. Томи обов'язкові
  для продакшну.
- **Хостинг PostgreSQL** — керованого Postgres на кожній PaaS-платформі
  достатньо для сотень запитів на секунду. Для даних масштабу ТБ перейдіть на AWS RDS
  або GCP Cloud SQL.
- **Обмеження обчислень** — тарифні плани PaaS обмежують CPU і RAM. Важкі
  навантаження переростають їх.
- **Кластерний режим** — кластерні й fleet-патерни Omnitron передбачають
  довгоживучі демони з відомими адресами. PaaS часто
  переплановує контейнери на інші хости. Натомість використовуйте однонодовий
  демон у кожному регіоні з керованим Postgres / Redis.

Для більшого контролю дивіться [Kubernetes](./kubernetes.md) або
[Docker Compose на віртуальній машині](./docker.md).

## Орієнтовна вартість {#cost-rough-order}

Приблизно на місяць для невеликої продакшн-конфігурації:

| PaaS | Обчислення + БД + Redis | Разом |
| ---- | ---------------------- | ----- |
| Fly | shared CPU, 2 GB + невелика БД + невеликий Redis | $30–60 |
| Railway | стартовий тариф + БД + Redis | $20–50 |
| Render | стандартний тариф + БД + Redis | $50–100 |

Цифри суттєво залежать від трафіку. PaaS найкраще підходить для діапазону $0–$300/міс.;
за більших витрат Kubernetes зрівнюється за вартістю.

## Дивіться також {#see-also}

- [Docker Compose](./docker.md) — альтернатива на одному хості
- [Kubernetes](./kubernetes.md) — коли ви переростаєте PaaS
- [Bare-metal](./bare-metal.md) — варіант із власним сервером
- [Конфігурація](./../omnitron/configuration.md)
