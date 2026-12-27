---
sidebar_position: 4
id: "ru/foundations/titan-vs-omnitron"
slug: "/ru/docs/foundations/titan-vs-omnitron"
title: "Titan и Omnitron"
description: "Titan работает автономно. Omnitron — подключаемая по желанию высокоуровневая платформа поверх него."
locale: "ru"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "1447a22a3378a317"
---

# Titan и Omnitron {#titan-vs-omnitron}

Это **два отдельных слоя**. В большинстве проектов используется **только Titan** — это полноценный бэкенд-фреймворк. **Omnitron подключается по желанию** — это высокоуровневая платформа, которая контролирует, развёртывает и обслуживает множество приложений Titan вместе.

На этой странице чётко проведена граница между ними, чтобы вы знали, что устанавливать, а что можно пропустить.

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

**Titan — это среда выполнения.** Создайте бэкенд, откройте RPC, запустите его.

**Omnitron — это оператор.** Контролируйте множество бэкендов и получите UI оператора, CLI и интерфейс для агентов.

## Только Titan (без Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` — это **самодостаточный бэкенд-фреймворк**. Вы можете построить полноценный продакшен-сервис, используя только Titan и нужные вам модули. Никакого демона, никакой дополнительной среды выполнения, никаких накладных расходов оператора — просто процесс Node.

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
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

const app = await Application.create(AppModule, {
  netron: { http: { port: 3000 } },
});

await app.start();
process.on('SIGTERM', () => app.stop());
```

Запустите командой:

```bash
node dist/main.js
```

Вы получаете **всё необходимое**:

| Возможность | Откуда предоставляется |
| ----------- | ---------------------- |
| Декораторный DI | ядро Titan |
| **Серверный Netron RPC** со всеми 4 транспортами (HTTP/WS/TCP/Unix) | ядро Titan (подпути экспорта: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Серверные middleware аутентификации (JWT, контекст RLS, ограничение частоты запросов) | ядро Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Мультибэкендная серверная маршрутизация | ядро Titan (`titan/netron/multi-backend`) |
| Модульная система | ядро Titan |
| Хуки жизненного цикла (`onInit` / `onStart` / `onStop` / `onDestroy`) | ядро Titan |
| Плавное завершение работы | ядро Titan |
| Валидация | ядро Titan + zod |
| Типизированные ошибки по сети | ядро Titan |
| Структурированное логирование | `LoggerModule` (встроенный) |
| Конфигурация с проверкой по схеме | `ConfigModule` (встроенный) |
| JWT-аутентификация + JWKS | `titan-auth` |
| База данных + RLS + миграции | `titan-database` |
| Многоуровневое кэширование | `titan-cache` |
| Cron / интервалы / таймауты | `titan-scheduler` |
| Проверки работоспособности для k8s | `titan-health` |
| Распределённые блокировки | `titan-lock` |
| Ограничение частоты запросов | `titan-ratelimit` |
| Пулы воркеров / управление процессами | `titan-pm` |
| Реестр метрик, история и опциональный текстовый экспорт | `titan-metrics` |
| Каналы уведомлений и контракты расширений | `titan-notifications` |
| Обнаружение сервисов | `titan-discovery` |
| Внутрипроцессная шина событий | `titan-events` |
| Межвкладочная браузерная аутентификация | `netron-browser` + `AuthenticationClient` |
| React-хуки для RPC | `netron-react` |
| Дизайн-система UI | `prism` |

**Это полноценный стек.** Запускайте его под управлением любого супервизора процессов: PM2, systemd, Docker, Kubernetes, Fly, Railway, Render — Titan представляет собой обычный процесс Node.

## Что добавляет Omnitron {#what-omnitron-adds}

`@omnitron-dev/omnitron` — это **опциональная высокоуровневая платформа**, которая **внутри использует Titan** (сама является приложением Titan) и **контролирует другие приложения Titan**.

Она добавляет **поверх** того, что Titan уже предоставляет:

| Возможность | Что делает |
| ----------- | ---------- |
| **Супервизия** | В резидентном режиме владелец управляет приложениями, а страж контролирует бэкенд. [Границы ролей](../omnitron/architecture.md#component-map) |
| **Жизненный цикл нескольких приложений** | `omnitron up` запускает парк приложений Titan с декларативным порядком запуска (`dependsOn`) |
| **75+ подкоманд CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` для любого приложения |
| **Веб-консоль (Omnitron Console)** | UI на React + Vite + Prism: дашборды, логи, метрики, трассировки, обзор парка, MCP — по адресу `http://localhost:9800` |
| **20+ RPC-сервисов управления** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Декларативная инфраструктура** | `omnitronConfig` для каждого приложения описывает Postgres/Redis/S3/пользовательские демоны; реконсилятор подготавливает их через Docker (dev) или хуки для bare-metal (prod) |
| **Модель Project + Stack** | Множество проектов × множество окружений (dev/staging/prod), контролируемых бок о бок |
| **Кластерный режим** | Многоузловой режим с упрощённым выбором лидера по Raft + репликацией состояния |
| **Парк (Fleet)** | Инвентаризация удалённых демонов + межузловые операции |
| **Горячая перезагрузка в dev** | Наблюдатель за файлами пересобирает + перезапускает приложения при сохранении |
| **Агрегация логов по приложениям** | Ротация, хранение, структурированные запросы — `omnitron logs api -f -g error -l warn` |
| **Сохраняемое состояние** | Выбранный релиз и административные остановки переживают перезапуск демона. [Управление стеком](../omnitron/cli.md#stack-management) |
| **Зашифрованное хранилище секретов** | `omnitron secret set/get/list/delete` с шифрованием данных в покое |
| **Сервис резервного копирования** | `omnitron backup create/restore` для управляемых баз данных |
| **Рабочие процессы развёртывания** | [Предпросмотр и проверка релиза](../deployment/index.md#preview-the-change) для зарегистрированного стека |
| **CI/CD-конвейеры** | Полноценное определение + выполнение конвейеров |
| **Интеграция с Kubernetes** | `omnitron k8s pods/deploy scale` из того же CLI |
| **Инвентаризация узлов + мониторинг работоспособности** | Проверки работоспособности по SSH, 90-дневные шкалы аптайма |
| **MCP-сервер для ИИ-агентов** | `omnitron kb mcp` предоставляет агентам ~40 типизированных инструментов |
| **База знаний** | Гибридный полнотекстовый + семантический поиск по кодовой базе |
| **API-шлюз** | Опциональный шлюз OpenResty с режимом обслуживания на Lua |
| **Скрытые сервисы Tor** | Опциональная публикация `.onion` для операторских интерфейсов |

Это не «Titan с дополнениями» — это отдельная платформа, которая *использует* Titan в качестве своей базовой среды выполнения.

## Когда вам нужен Omnitron {#when-you-need-omnitron}

Выбирайте Omnitron, если выполняется **любое** из следующих условий:

- **≥ 2 приложений Titan**, которые нужно запускать, останавливать и инспектировать вместе.
- **Несколько окружений** — стеки dev / staging / prod на одном хосте без оркестрации контейнеров.
- **Многоузловой парк** — координация приложений на разных машинах из единого операторского интерфейса.
- **Веб-консоль** — вам нужен UI для эксплуатации, а не только CLI.
- **Декларативная инфраструктура** — укажите `omnitronConfig: { database: true, redis: true, s3: true }` и забудьте о ручной подготовке окружения.
- **Интеграция с ИИ-агентами** — `omnitron kb mcp`, чтобы агенты могли управлять платформой.
- **RBAC уровня оператора** — три роли (viewer / operator / admin) поверх пользовательской аутентификации вашего приложения.

## Когда он не нужен {#when-you-dont}

Omnitron будет **избыточным** для следующих случаев:

- **Единственное приложение Titan** на одной машине — команды `node dist/main.js` вполне достаточно.
- **Уже в контейнерах** — если супервизором выступает Docker Compose / Kubernetes / Fly, супервизия Omnitron будет дублировать их функции. Запускайте приложения Titan напрямую в контейнерах.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy, AWS Lambda. Демон Omnitron рассчитан на Node и Unix-сокеты; для этих сред он не подходит.
- **Узкоспециализированный микросервис** — одна команда, один сервис, одно развёртывание. Накладные расходы платформы себя не оправдают.
- **Небольшие проекты (≤ 2 приложений, одна команда)** — связка Titan и привычного менеджера процессов будет проще.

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

Исходный код приложения Titan — `@Service`, `@Module`, `@Public`, бизнес-логика, модули — **не меняется**. Продолжают работать те же эндпоинты Netron; клиенты работают без каких-либо доработок.

### Откажитесь от Omnitron позже {#drop-omnitron-later}

В обратную сторону это так же просто: замените `omnitron up` на `node dist/main.js` (используя исходный запуск в стиле `main.ts`) или на ваш оркестратор контейнеров. Titan продолжит работать.

## Сравнение затрат {#cost-comparison}

| Параметр | Только Titan | Titan + Omnitron |
| -------- | ------------ | ---------------- |
| Размер бандла в памяти | ~5–15 МБ резидентной памяти на приложение | + демон ~50 МБ |
| Время запуска | Секунды (зависит от модулей) | + демон ~1–2 с |
| Порог входа для оператора | Изучить документацию Titan | Изучить Titan + Omnitron CLI |
| Поверхность эксплуатации | Менеджер процессов + хостинг БД/Redis | Демон + UI эксплуатации |
| Горячая перезагрузка в dev | `tsx watch` / `nodemon` | Встроена в `omnitron up` |
| Агрегация логов | stdout → сборщик логов | Встроенный кольцевой буфер + ротация |
| Супервизия нескольких приложений | Ваш оркестратор контейнеров | Встроена |
| Управление конфигурацией | `omnitron.config.ts` не нужен | `omnitron.config.ts` описывает экосистему |

## Какие разделы документации к чему относятся {#what-the-docs-cover-for-each}

| Раздел | Слой |
| ------ | ---- |
| [Обзор Titan](../titan/overview.md) | Ядро Titan |
| [Модули Titan](../titan/modules) | Официальные пакеты модулей — все можно использовать без Omnitron |
| [Фронтенд / Netron](../frontend/netron) | Браузерная часть; работает независимо от того, запущен ли бэкенд только на Titan или под контролем Omnitron |
| [Обзор Omnitron](../omnitron/overview.md) | Специфика Omnitron |
| [Omnitron CLI](../omnitron/cli.md) | 75+ команд — актуально только при использовании Omnitron |
| [Руководства по развёртыванию](../deployment) | Оба слоя — пути установки для автономного Titan и под управлением Omnitron |
| [Учебник](../tutorial) | Создаётся на Titan; на последнем шаге добавляется Docker (без Omnitron) |

## Реальные цифры {#real-numbers}

Небольшой проект (одно приложение Titan, один Postgres, два HTTP-маршрута):

| Конфигурация | RAM | Время запуска | Строки конфигурации |
| ------------ | --- | ------------- | ------------------- |
| Только Titan, `node dist/main.js` | ~80 МБ | 1,5 с | ~15 строк (`main.ts`) |
| Titan + демон Omnitron | ~130 МБ (80 + 50 демон) | 2,5 с | + 20 строк (`omnitron.config.ts` + `bootstrap.ts`) |

Для 1 приложения соотношение невыгодно. Для 5 приложений: тот же демон, ~150 МБ всего против 5 × 80 = 400 МБ, если бы супервизия дублировалась для каждого приложения.

## Краткий итог {#tldr}

**Titan — это фреймворк. Скорее всего, он вам нужен.**

**Omnitron — это платформа. Скорее всего, она вам не нужна — пока не возникнет реальная потребность.**

| Ваша ситуация… | Используйте |
| -------------- | ----------- |
| Одно приложение Titan | Только Titan + ваш менеджер процессов |
| 2–5 приложений Titan в одном репозитории | Titan + (PM2, Docker Compose или Omnitron) |
| Несколько окружений / несколько узлов | Omnitron |
| Нужен UI эксплуатации + CLI + MCP для агентов | Omnitron |
| Edge / serverless | Только Titan (Omnitron не подходит) |
| Максимально возможный масштаб | Titan + Kubernetes (Omnitron опционально внутри k8s) |

## Смотрите также {#see-also}

- [Архитектура](./architecture.md) — как устроен Titan
- [Принципы](./principles.md) — правила, лежащие в основе обоих слоёв
- [Сравнение](../comparison.md) — как весь стек соотносится с альтернативами
- [Обзор Omnitron](../omnitron/overview.md) — если вы решили использовать Omnitron
- [Развёртывание](../deployment) — как доставлять приложения в любом из вариантов
