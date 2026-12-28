---
sidebar_position: 4
id: "ru/deployment/paas"
slug: "/ru/docs/deployment/paas"
title: "PaaS-платформы (Fly.io / Railway / Render)"
description: "Готовые сценарии развёртывания на PaaS для быстрого выхода в продакшен."
locale: "ru"
canonicalId: "deployment/paas"
canonicalSha256: "4b05caee3b53e204"
---

# PaaS {#paas}

Когда скорость доставки важнее полного контроля над инфраструктурой.
Ниже рассмотрены три популярных варианта. Все они устроены одинаково:

1. Отправьте ваш Dockerfile.
2. Настройте переменные окружения и секреты.
3. Подключите управляемые Postgres и Redis от того же провайдера.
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

Fly автоматически добавляет переменные окружения `DATABASE_URL` и `REDIS_URL` из
подключённых ресурсов. Постоянный том сохраняет
`~/.omnitron/` между развёртываниями.

Для нескольких регионов:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Машина в каждом регионе видит локальные Postgres и Redis (Fly
реплицирует их). Для кластерного режима Omnitron укажите в `cluster.peers`
внутренние DNS-имена Fly.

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

Railway проверяет опубликованный порт, поэтому `healthcheckPath` должен обращаться
к маршруту на HTTP-транспорте приложения — это **`/health`** (JSON
`{"status":"online"}`), а не `/healthz`. Маршрут `/healthz` существует только
на отдельном порту метрик демона (`9803`).

Порядок работы:

1. Отправьте репозиторий на GitHub.
2. Выполните `railway up` или подключите репозиторий через панель управления.
3. Добавьте Postgres и Redis из шаблонов Railway (в один клик каждый).
4. Задайте `JWT_SECRET` через панель управления.
5. Railway автоматически обнаружит Dockerfile и выполнит развёртывание.

Переменные окружения (добавляются автоматически):

- `DATABASE_URL` — от подключённого Postgres
- `REDIS_URL` — от подключённого Redis
- `PORT` — назначается Railway. Omnitron не считывает `PORT`; каждый
  процесс явно объявляет порт в параметре `transports.http.port`
  (например, `3001`). Привяжите опубликованный порт к этому значению или подставьте
  порт в конфигурацию процесса через собственную переменную окружения.

Для постоянных томов (состояния Omnitron) добавьте том (Volume) в
панели управления, смонтируйте его по пути `/var/lib/omnitron` и задайте для `OMNITRON_HOME`
тот же путь, чтобы демон записывал своё состояние непосредственно в этот том.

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

Остальное Render возьмёт на себя. Параметр `generateValue: true` генерирует
JWT-секрет при первом развёртывании.

## Общие паттерны для PaaS {#common-patterns-across-paas}

### Команда запуска {#boot-command}

Всегда используйте:

```bash
pnpm omnitron up --foreground
```

Флаг `--foreground` оставляет процесс Node на переднем плане, чтобы супервизор PaaS видел
работающий процесс; демон берёт обработку сигналов на себя.

### Путь проверки работоспособности {#health-check-path}

Для проверки **опубликованного порта приложения** используйте `/health` —
HTTP-транспорт Titan возвращает там `200` `{"status":"online"}`.
Маршрут `/healthz` в стиле Prometheus (обычный текст `200 ok`) доступен
только на **порту метрик демона** (`9803`); направляйте на него
проверку с указанием порта (например, `[checks]` в Fly), если ваша PaaS-платформа это поддерживает.
Ни `/readyz`, ни отдельного HTTP-маршрута готовности из коробки нет —
о том, как добавить такой маршрут через `customRoutes`, см. в [заметке по k8s](./kubernetes.md#per-app-deployment).

### Постоянный том {#persistent-volume}

Смонтируйте том, например, в `/var/lib/omnitron` и задайте `OMNITRON_HOME` равным
тому же пути, чтобы состояние демона (PID, состояние SQLite,
хранилище секретов) сохранялось без переопределения пользовательского `HOME`. Без тома каждое
развёртывание запускает чистый демон — это подходит для нагрузок без сохранения состояния, но при перезапуске теряются история времени работы и
секреты.

### Секреты {#secrets}

Всегда передавайте секреты через менеджер секретов PaaS. Никогда не храните их в `omnitron.config.ts`
или `config/default.json`.

### Миграции базы данных {#database-migrations}

Большинство PaaS поддерживают команды этапа «pre-deploy» или «release»:

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Используйте автономную команду `omnitron migrate up --config <file>` для контейнеризированных команд релиза
без демона. Она выполняется один раз за развёртывание, до того как новый образ начнёт принимать
трафик.

### Масштабирование {#scaling}

| PaaS | Способ |
| ---- | ------ |
| Fly | `fly scale count N --region X` |
| Railway | Ползунок в панели управления (реплики) |
| Render | Зависит от тарифа; автомасштабирование на платных тарифах |

Масштабирование на уровне PaaS является **горизонтальным** (увеличение числа подов). Масштабирование на уровне Omnitron
(пулы воркеров внутри одного пода) настраивается **для каждого процесса**
в `defineSystem` — задайте `instances` у процесса и добавьте ему
блок `scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
Блока `scaling` на уровне всего приложения не существует.

### Логи {#logs}

Каждая PaaS собирает stdout контейнера. Для продакшена:

- **Fly** — `fly logs` для просмотра в реальном времени; отправка в Datadog/Logtail.
- **Railway** — просмотр в реальном времени в панели управления; вебхук во внешний
  агрегатор логов.
- **Render** — просмотр в реальном времени в панели управления; потоковая передача логов в S3/SIEM.

Установите `logging.level` в `'info'` в продакшене; значение `'debug'` используйте только
для ограниченных по времени расследований.

## Несколько приложений в одном сервисе PaaS {#multi-app-on-one-paas-service}

Один демон Omnitron может управлять несколькими приложениями Titan в
одном контейнере. Настройте это в `omnitron.config.ts`:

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

Затем откройте порты для каждого приложения через многопортовую конфигурацию PaaS (Fly) или
несколько сервисов (Railway).

Развёртывание в одном контейнере обходится дешевле, но лишает изоляции —
все приложения делят общие ресурсы контейнера.

## Ограничения PaaS {#paas-limitations}

- **Эфемерность файловой системы** — без явно подключённых томов
  каталог `~/.omnitron/` сбрасывается при каждом развёртывании. Для продакшена тома
  обязательны.
- **Хостинг PostgreSQL** — управляемый Postgres на каждой PaaS отлично
  подходит для сотен запросов в секунду. Для объёмов данных терабайтного масштаба переходите на AWS RDS
  или GCP Cloud SQL.
- **Ограничения вычислительных ресурсов** — тарифные планы PaaS ограничивают CPU и RAM. Тяжёлые
  нагрузки перерастают эти лимиты.
- **Кластерный режим** — паттерны кластера и флота в Omnitron предполагают
  долгоживущие демоны с известными адресами. PaaS часто
  переносит контейнеры на другие хосты. Вместо этого используйте одноузловой
  демон в каждом регионе с управляемыми Postgres и Redis.

Если вам требуется больше контроля, см. [Kubernetes](./kubernetes.md) или
[Docker Compose на виртуальной машине](./docker.md).

## Примерная оценка стоимости {#cost-rough-order}

Ориентировочно в месяц для небольшой продакшен-конфигурации:

| PaaS | Вычисления + БД + Redis | Итого |
| ---- | ----------------------- | ----- |
| Fly | общий CPU, 2 ГБ + небольшая БД + небольшой Redis | $30–60 |
| Railway | стартовый тариф + БД + Redis | $20–50 |
| Render | стандартный тариф + БД + Redis | $50–100 |

Суммы сильно зависят от трафика. PaaS отлично подходит для бюджета в диапазоне $0–$300/мес;
выше этой отметки Kubernetes сравнивается по стоимости.

## См. также {#see-also}

- [Docker Compose](./docker.md) — альтернатива для одного хоста
- [Kubernetes](./kubernetes.md) — когда вы перерастаете возможности PaaS
- [Bare-metal](./bare-metal.md) — вариант на собственном сервере
- [Конфигурация](./../omnitron/configuration.md)
