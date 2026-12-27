---
sidebar_position: 4
id: "uk/deployment/paas"
slug: "/uk/docs/deployment/paas"
title: "PaaS-платформи (Fly.io / Railway / Render)"
description: "Готові сценарії розгортання на PaaS для швидкого виходу в продакшн."
locale: "uk"
canonicalId: "deployment/paas"
canonicalSha256: "0af23db4f55f026d"
---

# PaaS-платформи {#paas}

Коли швидкість випуску важливіша за операційний контроль.
Нижче розглянуто три популярні варіанти. Усі вони працюють за однаковою схемою:

1. Відправте ваш Dockerfile.
2. Налаштуйте змінні середовища / секрети.
3. Розгорніть керовані Postgres + Redis від того самого провайдера.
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

Fly автоматично підставляє змінні середовища `DATABASE_URL` і `REDIS_URL` із
підключених ресурсів. Постійний том зберігає
`~/.omnitron/` між розгортаннями.

Для багаторегіональної конфігурації:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Машина в кожному регіоні бачить локальні Postgres/Redis (Fly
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

Railway опитує опублікований порт, тому `healthcheckPath` має звертатися до
маршруту на HTTP-транспорті застосунку — це **`/health`** (JSON
`{"status":"online"}`), а не `/healthz`. Маршрут `/healthz` існує
лише на окремому порту метрик демона (`9803`).

Порядок дій:

1. Надішліть репозиторій у GitHub.
2. Виконайте `railway up` або підключіться через панель керування.
3. Додайте Postgres + Redis із шаблонів Railway (по одному кліку на кожен).
4. Задайте `JWT_SECRET` через панель керування.
5. Railway автоматично виявить Dockerfile і виконає розгортання.

Змінні середовища (підставляються автоматично):

- `DATABASE_URL` — із підключеного Postgres
- `REDIS_URL` — із підключеного Redis
- `PORT` — призначається Railway. Omnitron не читає `PORT`; кожен
  процес оголошує явний порт у своєму `transports.http.port`
  (наприклад, `3001`). Прив'яжіть опублікований порт до нього або підставте
  порт у конфігурацію процесу зі змінної середовища, яку ви задаєте самостійно.

Для постійних томів (стан Omnitron) додайте Volume у
панелі керування, змонтуйте його в `/var/lib/omnitron` і задайте для `HOME` той
самий шлях, щоб демон записував свій стан `~/.omnitron` туди.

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
      - { key: HOME, value: /var/lib/omnitron }   # daemon state → $HOME/.omnitron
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

Решту бере на себе Render. `generateValue: true` генерує JWT-секрет
під час першого розгортання.

## Загальні підходи для PaaS {#common-patterns-across-paas}

### Команда запуску {#boot-command}

Завжди використовуйте:

```bash
pnpm omnitron up --foreground
```

`--foreground` утримує процес Node на передньому плані, щоб супервізор PaaS бачив
запущений процес; обробку сигналів демон бере на себе.

### Шлях перевірки працездатності {#health-check-path}

Для перевірки на **опублікованому порту застосунку** використовуйте `/health` —
HTTP-транспорт Titan повертає там `200` `{"status":"online"}`.
Маршрут `/healthz` у стилі Prometheus (звичайний `200 ok`) працює
лише на **порту метрик демона** (`9803`); звертайтеся до нього за допомогою
перевірки з урахуванням порту (`[checks]` у Fly), якщо ваша PaaS-платформа це дозволяє.
Ні `/readyz`, ні HTTP-маршруту готовності «з коробки» немає — дивіться [примітку щодо k8s](./kubernetes.md#per-app-deployment), щоб
додати його через `customRoutes`.

### Постійний том {#persistent-volume}

Змонтуйте том, наприклад, у `/var/lib/omnitron` і задайте для `HOME`
той самий шлях, щоб зберігався каталог демона `~/.omnitron` (PID, стан SQLite,
сховище секретів). Без цього кожне розгортання запускає «чистого»
демона — це підходить для навантажень без збереження стану, але призводить до втрати історії аптайму та
секретів під час перезапуску.

### Секрети {#secrets}

Завжди передавайте секрети через менеджер секретів PaaS. Ніколи не зберігайте їх в `omnitron.config.ts`
або `config/default.json`.

### Міграції бази даних {#database-migrations}

Більшість PaaS підтримують команду «pre-deploy» або «release»:

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron infra migrate"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Виконується один раз за розгортання, перш ніж новий образ почне приймати трафік.

### Масштабування {#scaling}

| PaaS | Як це зробити |
| ---- | ------------- |
| Fly | `fly scale count N --region X` |
| Railway | Повзунок у панелі керування (кількість реплік) |
| Render | Залежить від тарифу; автомасштабування на платних тарифах |

Масштабування на рівні PaaS є **горизонтальним** (більше подів). Масштабування
на рівні Omnitron (пули воркерів усередині пода) налаштовується **для кожного процесу окремо**
в `defineSystem` — задайте `instances` для процесу й додайте йому блок
`scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
Блоку `scaling` на рівні застосунку немає.

### Логи {#logs}

Кожна PaaS збирає stdout контейнера. Для продакшну:

- **Fly** — `fly logs` для перегляду в реальному часі; надсилайте логи в Datadog/Logtail.
- **Railway** — перегляд у реальному часі на панелі керування; вебхук до зовнішнього агрегатора
  логів.
- **Render** — перегляд у реальному часі на панелі керування; потоки логів у S3/SIEM.

Задайте для `logging.level` значення `'info'` у продакшні; `'debug'` використовуйте лише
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

Після цього відкрийте порти для кожного з них через багатопортову конфігурацію PaaS (Fly) або
окремі сервіси (Railway).

Розгортання в одному контейнері дешевше, але позбавляє ізоляції —
усі застосунки спільно використовують ресурси контейнера.

## Обмеження PaaS {#paas-limitations}

- **Ефемерність файлової системи** — без явно підключених томів
  `~/.omnitron/` скидається під час кожного розгортання. Томи є обов'язковими
  для продакшну.
- **Хостинг PostgreSQL** — керований Postgres на кожній PaaS
  добре справляється із сотнями запитів на секунду. Для обсягів даних рівня терабайтів переходьте на AWS RDS
  / GCP Cloud SQL.
- **Обчислювальні ліміти** — тарифні плани PaaS обмежують CPU / RAM. Важкі
  навантаження переростають ці межі.
- **Кластерний режим** — патерни кластера та флоту в Omnitron передбачають
  наявність довгоживучих демонів із відомими адресами. PaaS часто
  переносить контейнери на різні хости. Натомість використовуйте одновузловий
  демон у кожному регіоні з керованими Postgres / Redis.

Для більшого контролю дивіться [Kubernetes](./kubernetes.md) або
[Docker Compose на віртуальній машині](./docker.md).

## Орієнтовна вартість {#cost-rough-order}

Приблизно на місяць для невеликої продакшн-конфігурації:

| PaaS | Обчислення + БД + Redis | Разом |
| ---- | ----------------------- | ----- |
| Fly | спільний CPU, 2 GB + мала БД + малий Redis | $30–60 |
| Railway | стартовий тариф + БД + Redis | $20–50 |
| Render | стандартний тариф + БД + Redis | $50–100 |

Суми сильно залежать від трафіку. PaaS найкраще проявляє себе в діапазоні $0–$300/міс;
вище цього порогу Kubernetes наздоганяє за вартістю.

## Дивіться також {#see-also}

- [Docker Compose](./docker.md) — альтернатива для одного хоста
- [Kubernetes](./kubernetes.md) — коли ви переростете PaaS
- [Bare-metal](./bare-metal.md) — варіант на власному сервері
- [Конфігурація](./../omnitron/configuration.md)
