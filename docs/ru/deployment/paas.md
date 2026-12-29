---
sidebar_position: 4
id: "ru/deployment/paas"
slug: "/ru/docs/deployment/paas"
title: "PaaS-платформы (Fly.io / Railway / Render)"
description: "Готовые сценарии развёртывания в PaaS для быстрого выхода в продакшен."
locale: "ru"
canonicalId: "deployment/paas"
canonicalSha256: "2fcde1f43b020586"
---

# PaaS-платформы {#paas}

Подходит в тех случаях, когда скорость доставки важнее полного контроля над инфраструктурой.
Ниже рассмотрены три популярных варианта. Все они работают по единой схеме:

1. Отправьте свой Dockerfile.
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

Для мультирегиональной конфигурации:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Машина в каждом регионе видит локальные Postgres и Redis (Fly
реплицирует их). Для кластерного режима Omnitron настройте координацию с
PostgreSQL в качестве источника истины (`cluster.discovery: 'postgres'`, `clusterId`, `recipientId` и
`OMNITRON_CLUSTER_DATABASE_URL`, указывающую на основной узел с правом записи — устаревшее
голосование через `cluster.peers` не поддерживается; см. [Кластер](../omnitron/cluster.md)).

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

Railway опрашивает опубликованный порт, поэтому `healthcheckPath` должен обращаться
к маршруту HTTP-транспорта приложения — это **`/health`** (JSON
`{"status":"online"}`), а не `/healthz`. Маршрут `/healthz`
существует только на отдельном порту метрик демона (`9803`).

Порядок работы:

1. Отправьте репозиторий на GitHub.
2. Выполните `railway up` или подключите репозиторий через панель управления.
3. Добавьте Postgres и Redis из шаблонов Railway (в один клик каждый).
4. Задайте `JWT_SECRET` через панель управления.
5. Railway автоматически обнаружит Dockerfile и выполнит развёртывание.

Переменные окружения (добавляются автоматически):

- `DATABASE_URL` — из подключённого Postgres
- `REDIS_URL` — из подключённого Redis
- `PORT` — назначается Railway. Omnitron не читает `PORT`; каждый
  процесс явно задаёт порт в `transports.http.port`
  (например, `3001`). Закрепите опубликованный порт за этим значением или подставьте
  порт в конфигурацию процесса из переменной окружения, заданной вами самостоятельно.

Для постоянного хранения данных (состояния Omnitron) добавьте том (Volume) в
панели управления, смонтируйте его в `/var/lib/omnitron` и задайте для `OMNITRON_HOME`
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

Остальное Render сделает сам. Параметр `generateValue: true` сгенерирует
JWT-секрет при первом развёртывании.

## Общие подходы для всех PaaS {#common-patterns-across-paas}

### Команда запуска {#boot-command}

Всегда используйте:

```bash
pnpm omnitron up --foreground
```

Флаг `--foreground` не даёт процессу Node отсоединиться, чтобы супервизор PaaS видел
работающий процесс; обработку сигналов демон берёт на себя.

### Маршрут проверки работоспособности {#health-check-path}

Для проверки **опубликованного порта приложения** используйте `/health` —
HTTP-транспорт Titan возвращает там ответ `200` `{"status":"online"}`.
Маршрут `/healthz` в стиле Prometheus (простой текст `200 ok`) доступен
только на **порту метрик демона** (`9803`); используйте его в проверках с явным
указанием порта (например, `[checks]` в Fly), если ваша PaaS это позволяет.
Ни `/readyz`, ни отдельного HTTP-маршрута готовности (readiness) из коробки нет —
о том, как добавить такой маршрут через `customRoutes`, смотрите в [заметке о Kubernetes](./kubernetes.md#per-app-deployment).

### Постоянный том {#persistent-volume}

Смонтируйте том, например, в `/var/lib/omnitron` и задайте для `OMNITRON_HOME`
тот же путь, чтобы состояние демона (PID, база SQLite,
хранилище секретов) сохранялось без переопределения домашнего каталога `HOME`. Без этого каждое
развёртывание запускает демон с чистого листа: для нагрузок без сохранения состояния (stateless) это нормально,
но при перезапуске теряются история времени работы и секреты.

### Секреты {#secrets}

Всегда передавайте их через менеджер секретов PaaS. Никогда не храните их в `omnitron.config.ts`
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

Используйте автономную команду `omnitron migrate up --config <file>` для релизных команд
в контейнерах без запуска демона. Она выполняется один раз за развёртывание, до того как новый образ начнёт принимать
трафик.

### Масштабирование {#scaling}

| PaaS | Способ |
| ---- | ------ |
| Fly | `fly scale count N --region X` |
| Railway | Ползунок реплик в панели управления |
| Render | Зависит от тарифа; автомасштабирование на платных тарифах |

Масштабирование на уровне PaaS является **горизонтальным** (увеличение числа подов). Масштабирование
на уровне Omnitron (пулы воркеров внутри пода) настраивается **для каждого процесса отдельно**
в `defineSystem` — задайте `instances` у процесса и добавьте ему
блок `scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
Блока `scaling` на уровне всего приложения нет.

### Логи {#logs}

Каждая PaaS собирает стандартный вывод (stdout) контейнеров. Для продакшена:

- **Fly** — `fly logs` для просмотра в реальном времени; отправка в Datadog/Logtail.
- **Railway** — просмотр в реальном времени в панели управления; вебхук во внешний
  агрегатор логов.
- **Render** — просмотр в реальном времени в панели управления; потоковая передача логов в S3/SIEM.

В продакшене устанавливайте `logging.level` в `'info'`; уровень `'debug'` используйте только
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
через несколько сервисов (Railway).

Развёртывание в одном контейнере обходится дешевле, но снижает изоляцию —
все приложения разделяют общие ресурсы контейнера.

## Ограничения PaaS {#paas-limitations}

- **Эфемерность файловой системы** — без явно подключённых томов
  каталог `~/.omnitron/` сбрасывается при каждом развёртывании. Для продакшена тома обязательны.
- **Хостинг PostgreSQL** — управляемого Postgres на каждой PaaS
  достаточно для сотен запросов в секунду. При объёмах данных порядка терабайтов переходите на AWS RDS
  или GCP Cloud SQL.
- **Ограничения вычислительных ресурсов** — тарифные планы PaaS ограничивают CPU и RAM. Тяжёлые
  нагрузки перерастают эти лимиты.
- **Кластерный режим** — паттерны кластера и флота (fleet) в Omnitron предполагают
  долгоживущие демоны с известными адресами. PaaS часто
  переносит контейнеры на разные хосты. Вместо этого используйте одноузлового
  демона в каждом регионе с управляемыми Postgres и Redis.

Если вам требуется больше контроля, обратитесь к разделам [Kubernetes](./kubernetes.md) или
[Docker Compose на ВМ](./docker.md).

## Ориентировочная стоимость {#cost-rough-order}

Примерные затраты в месяц для небольшой продакшен-конфигурации:

| PaaS | Вычисления + БД + Redis | Итого |
| ---- | ----------------------- | ----- |
| Fly | shared CPU, 2 ГБ + небольшая БД + небольшой Redis | $30–60 |
| Railway | тариф Starter + БД + Redis | $20–50 |
| Render | тариф Standard + БД + Redis | $50–100 |

Цифры сильно зависят от трафика. PaaS оптимален в диапазоне $0–$300/мес;
при больших бюджетах Kubernetes сравнивается с ним по стоимости.

## Смотрите также {#see-also}

- [Docker Compose](./docker.md) — альтернатива на одном хосте
- [Kubernetes](./kubernetes.md) — когда вы перерастёте возможности PaaS
- [Bare-metal](./bare-metal.md) — вариант на собственном сервере
- [Конфигурация](./../omnitron/configuration.md)
