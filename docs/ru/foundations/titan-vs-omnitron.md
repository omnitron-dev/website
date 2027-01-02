---
sidebar_position: 4
id: "ru/foundations/titan-vs-omnitron"
slug: "/ru/docs/foundations/titan-vs-omnitron"
title: "Titan против Omnitron"
description: "Titan работает автономно. Omnitron — это подключаемая платформа более высокого уровня, построенная поверх него."
locale: "ru"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "d88e485425a78122"
---

# Titan против Omnitron {#titan-vs-omnitron}

Это **два отдельных уровня**. Большинство проектов используют **только Titan** — это полноценный бэкенд-фреймворк. **Omnitron подключается по желанию** — это платформа более высокого уровня, которая контролирует, развёртывает и управляет множеством приложений Titan вместе.

Эта страница проводит чёткую границу, чтобы вы знали, что устанавливать, а что можно пропустить.

## Краткий обзор {#at-a-glance}

```mermaid
flowchart TB
  subgraph Titan["Titan — backend framework (always)"]
    direction LR
    App["Application.create(module)"]
    DI[Nexus DI container]
    Net[Netron RPC<br/>HTTP / WS / TCP / Unix]
    Lif[Lifecycle hooks]
    Mods[Modules: auth, cache, db, ...]
  end

  subgraph Omnitron["Omnitron — supervisor + control plane (opt-in)"]
    direction LR
    Daemon[Long-running daemon]
    CLI[75+ CLI commands]
    Console[Web console]
    Infra[Declarative infra provisioning]
    Cluster[Cluster + fleet]
    MCP[MCP server for AI agents]
  end

  Titan -. you can use this alone .-> Run1[node dist/index.js]
  Titan --> Omnitron
  Omnitron --> Run2[omnitron up — supervises N Titan apps]

  classDef titan fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  classDef omni fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  class Titan titan
  class Omnitron omni
```

**Titan = среда выполнения.** Создайте бэкенд, откройте RPC, запустите его.

**Omnitron = оператор.** Контролируйте множество бэкендов, предоставляйте операторский UI / CLI / интерфейс для агентов.

## Только Titan (без Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` — это **самодостаточный бэкенд-фреймворк**. Вы можете построить полноценный продакшен-сервис, используя только Titan и нужные вам модули. Никакого демона, никакой дополнительной среды выполнения, никаких накладных расходов оператора — просто процесс Node.

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanAuthModule }     from '@omnitron-dev/titan-auth';

@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { /* ... */ }
}

@Module({
  imports: [
    TitanDatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    TitanAuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
  ],
  providers: [UsersService],
})
class AppModule {}

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', {
  name: 'api',
  options: { host: '0.0.0.0', port: 3000 },
});

await app.start();
// Application.create() installs graceful SIGTERM/SIGINT shutdown handlers automatically
// (pass `processHandlers: false` only when a host manages signals itself).
```

Запуск:

```bash
node dist/main.js
```

Вы получаете **всё**:

| Возможность | Откуда она берётся |
| ------- | ------------------- |
| Декораторный DI | ядро Titan |
| **Серверный Netron RPC** со всеми 4 транспортами (HTTP/WS/TCP/Unix) | ядро Titan (экспорты подпутей: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Серверное middleware аутентификации (JWT, контекст RLS, ограничение частоты запросов) | ядро Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Мультибэкендовая серверная маршрутизация | ядро Titan (`titan/netron/multi-backend`) |
| Модульная система | ядро Titan |
| Хуки жизненного цикла (`onInit` / `onStart` / `onStop` / `onDestroy`) | ядро Titan |
| Корректное завершение работы | ядро Titan |
| Валидация | ядро Titan + zod |
| Типизированные ошибки по сети | ядро Titan |
| Структурированное логирование | `LoggerModule` (встроенный) |
| Конфигурация с валидацией по схеме | `ConfigModule` (встроенный) |
| JWT-аутентификация + JWKS | `titan-auth` |
| База данных + RLS + миграции | `titan-database` |
| Многоуровневое кэширование | `titan-cache` |
| Cron / интервалы / таймауты | `titan-scheduler` |
| Проверки работоспособности (health probes) для k8s | `titan-health` |
| Распределённые блокировки | `titan-lock` |
| Ограничение частоты запросов (rate limiting) | `titan-ratelimit` |
| Пулы воркеров / управление процессами | `titan-pm` |
| Реестр метрик, история и опциональный текстовый экспорт | `titan-metrics` |
| Каналы уведомлений и контракты расширений | `titan-notifications` |
| Обнаружение сервисов | `titan-discovery` |
| Внутрипроцессная шина событий | `titan-events` |
| Управляемый клиент Redis | `titan-redis` |
| Локальное и S3 объектное хранилище | `titan-storage` |
| SMTP-рассылка и SQL outbox | `titan-mailer` |
| Сервисы документации и MCP-адаптер | `titan-lumen` |
| Ретранслятор телеметрии на базе WAL | `titan-telemetry-relay` |
| Кросс-вкладочная браузерная аутентификация | `netron-browser` + `AuthenticationClient` |
| React-хуки для RPC | `netron-react` |
| Дизайн-система UI | `prism` |

**Это полный стек.** Запускайте его под любым супервизором процессов: PM2, systemd, Docker, Kubernetes, Fly, Railway, Render — Titan это просто процесс Node.

## Что добавляет Omnitron {#what-omnitron-adds}

`@omnitron-dev/omnitron` — это **опциональная платформа более высокого уровня**, которая **использует Titan внутри** (сама является приложением Titan) и **управляет другими приложениями Titan**.

Добавляет **поверх** того, что уже даёт вам Titan:

| Возможность | Что она делает |
| ---------- | ------------ |
| **Супервизия** | В резидентном режиме владелец (owner) управляет приложениями, а страж (guardian) контролирует бэкенд. [Границы ролей](../omnitron/architecture.md#component-map) |
| **Жизненный цикл множества приложений** | `omnitron up` запускает парк приложений Titan с декларативным порядком (`dependsOn`) |
| **75+ подкоманд CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` для любого приложения |
| **Веб-консоль (Omnitron Console)** | Интерфейс на React + Vite + Prism: дашборды, логи, метрики, трассировки, обзор парка, Agent Studio, потоки, развёртывания, резервные копии — на `http://localhost:9800` |
| **20+ RPC-сервисов управления** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Декларативная инфраструктура** | `omnitronConfig` для каждого приложения объявляет Postgres/Redis/S3/пользовательские демоны; реконсилятор (reconciler) разворачивает их через Docker (dev) или bare-metal-хуки (prod) |
| **Модель «Проект + Стек»** | Множество проектов × множество окружений (dev/staging/prod) под параллельным контролем |
| **Кластерный режим** | Многоузловой режим с выбором лидера на базе аренд PostgreSQL (`leaseTtlMs` 15 с, `heartbeatInterval` 2 с) + репликация состояния |
| **Парк (Fleet)** | Инвентарь удалённых демонов + кросс-узловые операции |
| **Горячая перезагрузка в dev** | Наблюдатель за файлами пересобирает и перезапускает приложения при сохранении |
| **Агрегация логов по приложениям** | Ротация, хранение, структурированные запросы — `omnitron logs api -f -g error -l warn` |
| **Постоянное состояние** | Выбранный релиз и административные остановки переживают перезапуск демона. [Управление стеками](../omnitron/cli.md#stack-management) |
| **Зашифрованное хранилище секретов** | `omnitron secret set/get/list/delete` с шифрованием при хранении |
| **Сервис резервного копирования** | `omnitron backup create/restore` для управляемых баз данных |
| **Рабочие процессы развёртывания** | [Предпросмотр и проверка релиза](../deployment/index.md#preview-the-change) для зарегистрированного стека |
| **CI/CD-конвейеры** | Полноценное определение и выполнение конвейеров (pipelines) |
| **Интеграция с Kubernetes** | `omnitron k8s pods/deploy scale` из того же CLI |
| **Инвентарь узлов + монитор состояния** | Проверки состояния по SSH, графики аптайма за 90 дней |
| **MCP-сервер для ИИ-агентов** | `omnitron kb mcp` предоставляет агентам 62 типизированных инструмента (51 инструмент демона + 11 инструментов БЗ) |
| **База знаний** | Гибридный полнотекстовый и семантический поиск по кодовой базе |
| **API-шлюз** | Опциональный шлюз OpenResty с режимом обслуживания на Lua |
| **Скрытые сервисы Tor** | Опциональная публикация операторских интерфейсов в `.onion` |

Это не «Titan с довесками» — это отдельная платформа, которая просто *использует* Titan в качестве своей базовой среды выполнения.

## Когда вам нужен Omnitron {#when-you-need-omnitron}

Выбирайте Omnitron, если применимо **хотя бы одно** из следующего:

- **≥ 2 приложений Titan**, которые нужно запускать, останавливать и инспектировать вместе.
- **Мультиокружение** — стеки dev / staging / prod на одном хосте без оркестрации контейнеров.
- **Многоузловой парк** — координация приложений на разных машинах из единого операторского интерфейса.
- **Веб-консоль** — вам нужен UI для эксплуатации, а не только CLI.
- **Декларативная инфраструктура** — `omnitronConfig: { database: true, redis: true, s3: true }`, и можно забыть о ручном выделении ресурсов.
- **Интеграция ИИ-агентов** — `omnitron kb mcp`, чтобы агенты могли управлять платформой.
- **RBAC уровня оператора** — три роли (viewer / operator / admin) поверх пользовательской аутентификации вашего приложения.

## Когда он не нужен {#when-you-dont}

Omnitron **избыточен** для следующих случаев:

- **Одно приложение Titan** на одной машине — достаточно `node dist/main.js`.
- **Уже в контейнерах** — если вашим супервизором выступает Docker Compose / Kubernetes / Fly, супервизия Omnitron будет дублировать его функции. Запускайте приложения Titan напрямую в контейнерах.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy, AWS Lambda. Демон Omnitron предполагает наличие Node и сокетов Unix; он не подходит для этих сред выполнения.
- **Узкоспециализированный микросервис** — одна команда, один сервис, одно развёртывание. Накладные расходы фреймворка не окупятся.
- **Небольшие проекты (≤ 2 приложений, одна команда)** — Titan + ваш привычный менеджер процессов проще.

## Пути миграции {#migration-paths}

### Начните только с Titan {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Добавьте Omnitron позже {#add-omnitron-later}

То же самое приложение Titan **работает без изменений** под управлением Omnitron. Просто добавьте конфигурацию экосистемы:

```typescript
// omnitron.config.ts (new file at repo root)
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  apps: [
    { name: 'api', bootstrap: './apps/api/dist/bootstrap.js' },
  ],
});
```

Преобразуйте `main.ts` в `bootstrap.ts`:

```typescript
// apps/api/src/bootstrap.ts — was main.ts
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './app.module.js',
      transports: { http: { port: 3000 } },
    },
  ],
});
```

Запустите:

```bash
omnitron up                      # starts daemon + api
```

Исходный код приложения Titan — `@Service`, `@Module`, `@Public`, бизнес-логика, модули — **не меняется**. Работают те же конечные точки Netron; клиенты продолжают работать без доработок.

### Откажитесь от Omnitron позже {#drop-omnitron-later}

Столь же просто в обратную сторону: замените `omnitron up` на `node dist/main.js` (используя исходный запуск в стиле `main.ts`) или на ваш оркестратор контейнеров. Titan продолжит работать.

## Сравнение затрат {#cost-comparison}

| Параметр | Только Titan | Titan + Omnitron |
| ------- | ----------- | ---------------- |
| Размер бандла в памяти при работе | ~5–15 МБ резидентной памяти на приложение | + демон ~50 МБ |
| Время запуска | Секунды (зависит от модулей) | + демон ~1–2 с |
| Кривая обучения оператора | Изучить документацию Titan | Изучить Titan + CLI Omnitron |
| Поверхность эксплуатации | Менеджер процессов + хостинг БД/Redis | Демон + UI эксплуатации |
| Горячая перезагрузка в dev | `tsx watch` / `nodemon` | Встроена в `omnitron up` |
| Агрегация логов | stdout → сборщик логов | Встроенный кольцевой буфер + ротация |
| Супервизия множества приложений | Ваш оркестратор контейнеров | Встроенная |
| Управление конфигурацией | `omnitron.config.ts` не нужен | `omnitron.config.ts` описывает экосистему |

## Что охватывает документация для каждого слоя {#what-the-docs-cover-for-each}

| Раздел | Уровень |
| ------- | ----- |
| [Обзор Titan](../titan/overview.md) | Ядро Titan |
| [Модули Titan](../titan/modules) | Официальные пакеты модулей — все можно использовать без Omnitron |
| [Фронтенд / Netron](../frontend/netron) | Клиентская часть в браузере; работает независимо от того, запущен ли бэкенд только на Titan или под управлением Omnitron |
| [Обзор Omnitron](../omnitron/overview.md) | Специфика Omnitron |
| [CLI Omnitron](../omnitron/cli.md) | 75+ команд — актуально только если вы используете Omnitron |
| [Руководства по развёртыванию](../deployment) | Оба уровня — пути установки для автономного Titan и приложений под управлением Omnitron |
| [Учебное руководство](../tutorial) | Создаётся на Titan; на последнем шаге развёртывается через Docker Compose и использует `@omnitron-dev/omnitron/migration` для автономных миграций (без демона Omnitron) |

## Реальные цифры {#real-numbers}

Ориентировочный базовый уровень для небольшого проекта (одно приложение Titan, один Postgres, два HTTP-маршрута — перед планированием ресурсов измеряйте собственную нагрузку и оборудование):

| Конфигурация | Ориентировочная ОЗУ | Ориентировочное время запуска | Строк конфигурации |
| ----- | -------------- | -------------------- | --------------- |
| Только Titan, `node dist/main.js` | ~80 МБ | ~1,5 с | ~15 строк (`main.ts`) |
| Titan + демон Omnitron | ~130 МБ (приложение + демон) | ~2,5 с | + 20 строк (`omnitron.config.ts` + `bootstrap.ts`) |

Для одного приложения накладные расходы демона заметны; при работе множества приложений на одном хосте один демон контролирует их все вместе вместо дублирования супервизии для каждого сервиса.

## Краткий итог {#tldr}

**Titan — это фреймворк. Скорее всего, он вам нужен.**

**Omnitron — это платформа. Скорее всего, она вам не нужна — до тех пор, пока не понадобится.**

| У вас есть… | Используйте |
| --------- | --- |
| Одно приложение Titan | Только Titan + ваш менеджер процессов |
| 2–5 приложений Titan в одном репозитории | Titan + (PM2, Docker Compose или Omnitron) |
| Несколько окружений / несколько узлов | Omnitron |
| Нужен UI эксплуатации + CLI + MCP для агентов | Omnitron |
| Edge / serverless | Только Titan (Omnitron не подходит) |
| Максимально возможный масштаб | Titan + Kubernetes (Omnitron опционально внутри k8s) |

## Смотрите также {#see-also}

- [Архитектура](./architecture.md) — как устроен Titan
- [Принципы](./principles.md) — правила, лежащие в основе обоих уровней
- [Сравнение](../comparison.md) — как весь стек соотносится с альтернативами
- [Обзор Omnitron](../omnitron/overview.md) — если вы решили, что вам нужен Omnitron
- [Развёртывание](../deployment) — как доставить в продакшен в обоих вариантах
