---
sidebar_position: 4
id: "ru/deployment/paas"
slug: "/ru/docs/deployment/paas"
title: "PaaS-платформы (Fly.io / Railway / Render)"
description: "Готовые конфигурации развёртывания на PaaS для быстрого выхода в продакшен."
locale: "ru"
canonicalId: "deployment/paas"
canonicalSha256: "b039aadc4d42e8af"
---

# PaaS-платформы {#paas}

Когда скорость доставки важнее полного контроля над инфраструктурой.
Ниже рассмотрены три популярных варианта. Все они работают по одной схеме:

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
  # lives on port 9803, which is loopback-only (127.0.0.1) in v0.4.49.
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

Fly автоматически передаёт переменные окружения `DATABASE_URL` и `REDIS_URL`
из подключённых ресурсов. Постоянный том сохраняет
`~/.omnitron/` между развёртываниями.

Для работы в нескольких регионах:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Машина в каждом регионе видит локальные Postgres и Redis (Fly
реплицирует их). Для кластерного режима Omnitron настройте координацию
через PostgreSQL как источник истины (`cluster.discovery: 'postgres'`, `clusterId`, `recipientId` и
`OMNITRON_CLUSTER_DATABASE_URL`, указывающий на доступный для записи основной узел — устаревшее
голосование `cluster.peers` не поддерживается; подробнее см. в разделе [Кластер](../omnitron/cluster.md)).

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

Railway проверяет опубликованный порт, поэтому `healthcheckPath` должен обращаться
к маршруту на HTTP-транспорте приложения — это **`/health`** (JSON
`{"status":"online"}`), а не `/healthz`. Маршрут `/healthz`
существует только на отдельном порте метрик демона (`9803`).

Порядок действий:

1. Отправьте репозиторий на GitHub.
2. Выполните `railway up` или подключите репозиторий через панель управления.
3. Добавьте Postgres и Redis из шаблонов Railway (в один клик каждый).
4. Задайте `JWT_SECRET` и `OMNITRON_DATABASE_URL` (используя строку подключения привязанного Postgres) через панель управления.
5. Railway автоматически обнаружит Dockerfile и выполнит развёртывание.

Переменные окружения (подставляются автоматически):

- `DATABASE_URL` — из привязанного Postgres
- `REDIS_URL` — из привязанного Redis
- `PORT` — назначается Railway. Omnitron не считывает `PORT`; каждый
  процесс явно объявляет порт в своём параметре `transports.http.port`
  (например, `3001`). Привяжите опубликованный порт к нему или подставьте
  порт в конфигурацию процесса из переменной окружения, заданной вами самостоятельно.

Для постоянных томов (состояние Omnitron) добавьте Volume в
панели управления, смонтируйте его по пути `/var/lib/omnitron` и задайте переменной `OMNITRON_HOME` тот
же путь, чтобы демон записывал своё состояние напрямую в этот том.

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

Остальное Render берёт на себя. `generateValue: true` генерирует секрет JWT
при первом развёртывании.

## Общие приёмы для разных PaaS {#common-patterns-across-paas}

### Команда запуска {#boot-command}

Всегда используйте:

```bash
pnpm omnitron up --foreground --master --no-infra
```

`--foreground` удерживает Node в основном процессе, чтобы супервизор PaaS видел
работающий процесс, а демон управлял обработкой сигналов; `--master`
предотвращает выход при первом запуске без TTY на свежем томе `OMNITRON_HOME`;
`--no-infra` пропускает локальное развёртывание Docker, когда подключены управляемые Postgres
(переданный через `OMNITRON_DATABASE_URL`) и Redis.

### Путь проверки работоспособности {#health-check-path}

Для проверки **опубликованного порта приложения** используйте `/health` —
HTTP-транспорт Titan возвращает там `200` `{"status":"online"}`.
Маршрут `/healthz` в стиле Prometheus (обычный текст `200 ok`) работает
только на **порте метрик демона** (`9803`), который в `v0.4.49` жёстко привязан
к loopback (`127.0.0.1`) и поэтому недоступен для
внешних проверок портов PaaS — всегда указывайте маршрут `/health` приложения.
Ни `/readyz`, ни отдельного HTTP-маршрута готовности из коробки
нет — о том, как добавить его через `customRoutes`, см. в [заметке для k8s](./kubernetes.md#per-app-deployment).

### Постоянный том {#persistent-volume}

Смонтируйте том, например, в `/var/lib/omnitron` и задайте переменной `OMNITRON_HOME`
тот же путь, чтобы состояние демона (PID, база состояния SQLite,
хранилище секретов) сохранялось без переопределения пользовательского `HOME`. Без него каждое
развёртывание запускает чистый демон — это подходит для нагрузок без сохранения состояния, но приводит к потере истории аптайма и
секретов при перезапуске.

### Секреты {#secrets}

Всегда передавайте их через менеджер секретов PaaS. Никогда не храните их в `omnitron.config.ts`
или `config/default.json`.

### Миграции базы данных {#database-migrations}

Большинство PaaS поддерживают команду «pre-deploy» или «release»:

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Используйте автономную команду `omnitron migrate up --config <file>` для релизных команд в контейнерах
без запуска демона. Она выполняется один раз за развёртывание, до того как новый образ начнёт принимать
трафик.

### Масштабирование {#scaling}

| PaaS | Как настроить |
| ---- | --- |
| Fly | `fly scale count N --region X` |
| Railway | Ползунок в панели управления (реплики) |
| Render | По тарифному плану; автомасштабирование на платных тарифах |

Масштабирование PaaS является **горизонтальным** (больше подов). Масштабирование на уровне
Omnitron (пулы воркеров внутри пода) настраивается **для каждого процесса**
в `defineSystem` — задайте `instances` для процесса и добавьте ему
блок `scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
Блока `scaling` на уровне всего приложения не существует.

### Логи {#logs}

Каждая PaaS собирает stdout контейнера. Для продакшена:

- **Fly** — `fly logs` для просмотра в реальном времени; отправка в Datadog/Logtail.
- **Railway** — просмотр в реальном времени в панели управления; webhook во внешний
  агрегатор логов.
- **Render** — просмотр в реальном времени в панели управления; потоковая передача логов в S3/SIEM.

Задайте `logging.level` значение `'info'` в продакшене; `'debug'` используйте только
для ограниченных по времени расследований.

## Несколько приложений в одном сервисе PaaS {#multi-app-on-one-paas-service}

Один демон Omnitron может управлять несколькими приложениями Titan в
одном контейнере. Настройте их в `omnitron.config.ts`:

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

Затем откройте порты для каждого из них через многопортовую конфигурацию PaaS (Fly) или
отдельные сервисы (Railway).

Развёртывание в одном контейнере дешевле, но лишает изоляции —
все приложения делят общие ресурсы контейнера.

## Ограничения PaaS {#paas-limitations}

- **Эфемерность файловой системы** — без явно подключённых томов
  `~/.omnitron/` сбрасывается при каждом развёртывании. Тома обязательны
  для продакшена.
- **Хостинг PostgreSQL** — управляемый Postgres на любой PaaS
  подходит для сотен запросов в секунду. Для данных терабайтного масштаба переходите на AWS RDS
  или GCP Cloud SQL.
- **Ограничения вычислений** — тарифные планы PaaS ограничивают CPU и RAM. Тяжёлые
  нагрузки перерастают их.
- **Кластерный режим** — паттерны кластера и флота (cluster и fleet) в Omnitron предполагают
  долгоживущие демоны с известными адресами. PaaS часто
  переносит контейнеры на другие хосты. Вместо этого используйте одноузловой
  демон на каждый регион с управляемыми Postgres и Redis.

Если вам требуется больше контроля, см. [Kubernetes](./kubernetes.md) или
[Docker Compose на ВМ](./docker.md).

## Примерный порядок стоимости {#cost-rough-order}

Ориентировочно в месяц для небольшой продакшен-конфигурации:

| PaaS | Вычисления + БД + Redis | Итого |
| ---- | ---------------------- | ----- |
| Fly | shared CPU, 2 GB + небольшая БД + небольшой Redis | $30–60 |
| Railway | стартовый тариф + БД + Redis | $20–50 |
| Render | тариф Standard + БД + Redis | $50–100 |

Цифры сильно зависят от трафика. PaaS отлично подходит для диапазона $0–$300/мес.;
выше этого предела Kubernetes догоняет по стоимости.

## Смотрите также {#see-also}

- [Docker Compose](./docker.md) — альтернатива на одном хосте
- [Kubernetes](./kubernetes.md) — когда вы перерастёте PaaS
- [Bare-metal](./bare-metal.md) — вариант с собственным сервером
- [Конфигурация](./../omnitron/configuration.md)
