---
sidebar_position: 4
id: "ru/foundations/titan-vs-omnitron"
slug: "/ru/docs/foundations/titan-vs-omnitron"
title: "Titan и Omnitron"
description: "Titan работает автономно. Omnitron — подключаемая по желанию высокоуровневая платформа поверх него."
locale: "ru"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "0fb580061f46e289"
---

# Titan и Omnitron {#titan-vs-omnitron}

Это **два отдельных слоя**. Большинство проектов используют **только
Titan** — это полноценный бэкенд-фреймворк. **Omnitron подключается
по желанию** — это высокоуровневая платформа, которая контролирует,
разворачивает и обслуживает множество приложений Titan вместе.

Эта страница проводит чёткую границу, чтобы вы знали, что устанавливать,
а что пропустить.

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

**Omnitron = оператор.** Контролируйте множество бэкендов, получите
пользовательский интерфейс оператора, CLI и интерфейс для агентов.

## Только Titan (без Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` — **самодостаточный бэкенд-фреймворк**.
Вы можете построить полноценный продакшен-сервис, используя только Titan и
нужные вам модули. Без демона, без дополнительной среды выполнения, без
накладных расходов оператора — просто процесс Node.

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

Вы получаете **всё необходимое**:

| Возможность | Откуда берётся |
| ----------- | -------------- |
| DI на декораторах | ядро Titan |
| **Серверный Netron RPC** со всеми 4 транспортами (HTTP/WS/TCP/Unix) | ядро Titan (экспорты подпутей: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Серверные middleware авторизации (JWT, контекст RLS, ограничение частоты запросов) | ядро Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Серверная маршрутизация между несколькими бэкендами | ядро Titan (`titan/netron/multi-backend`) |
| Модульная система | ядро Titan |
| Хуки жизненного цикла (`onInit` / `onStart` / `onStop` / `onDestroy`) | ядро Titan |
| Корректное завершение работы | ядро Titan |
| Валидация | ядро Titan + zod |
| Типизированные ошибки по сети | ядро Titan |
| Структурированное логирование | `LoggerModule` (встроенный) |
| Конфигурация с валидацией по схеме | `ConfigModule` (встроенный) |
| JWT-аутентификация + JWKS | `titan-auth` |
| База данных + RLS + миграции | `titan-database` |
| Многоуровневый кэш | `titan-cache` |
| Cron / интервалы / таймауты | `titan-scheduler` |
| Проверки работоспособности (health probes) для k8s | `titan-health` |
| Распределённые блокировки | `titan-lock` |
| Ограничение частоты запросов | `titan-ratelimit` |
| Пулы воркеров / управление процессами | `titan-pm` |
| Реестр метрик, история и опциональный текстовый экспорт | `titan-metrics` |
| Каналы уведомлений и контракты расширений | `titan-notifications` |
| Обнаружение сервисов | `titan-discovery` |
| Внутрипроцессная шина событий | `titan-events` |
| Управляемый клиент Redis | `titan-redis` |
| Локальное и S3-объектное хранилище | `titan-storage` |
| SMTP-рассылка и SQL outbox | `titan-mailer` |
| Сервисы документации и MCP-адаптер | `titan-lumen` |
| Ретранслятор телеметрии на базе WAL | `titan-telemetry-relay` |
| Межвкладочная браузерная аутентификация | `netron-browser` + `AuthenticationClient` |
| React-хуки для RPC | `netron-react` |
| Дизайн-система UI | `prism` |

**Это законченный стек.** Запускайте его под любым менеджером
процессов: PM2, systemd, Docker, Kubernetes, Fly, Railway,
Render — Titan представляет собой обычный процесс Node.

## Что добавляет Omnitron {#what-omnitron-adds}

`@omnitron-dev/omnitron` — **опциональная высокоуровневая
платформа**, которая **использует Titan внутри** (она сама является
приложением Titan) и **контролирует другие приложения Titan**.

Она добавляет **поверх** того, что уже даёт вам Titan:

| Возможность | Что делает |
| ----------- | ---------- |
| **Супервизия** | В резидентном режиме владелец (owner) управляет приложениями, а страж (guardian) контролирует бэкенд. [Границы ролей](../omnitron/architecture.md#component-map) |
| **Жизненный цикл нескольких приложений** | `omnitron up` запускает парк приложений Titan в декларативном порядке (`dependsOn`) |
| **Более 75 подкоманд CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` для любого приложения |
| **Веб-консоль (Omnitron Console)** | Интерфейс на React + Vite + Prism: дашборды, логи, метрики, трассировки, обзор парка, MCP — по адресу `http://localhost:9800` |
| **Более 20 RPC-сервисов управления** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Декларативная инфраструктура** | `omnitronConfig` в каждом приложении описывает Postgres/Redis/S3 и пользовательские демоны; реконсилятор разворачивает их через Docker (dev) или bare-metal-хуки (prod) |
| **Модель «Проект + Стек»** | Множество проектов × множество окружений (dev/staging/prod) под параллельным контролем |
| **Кластерный режим** | Многоузловая работа с выбором лидера через аренду (lease) в PostgreSQL (`leaseTtlMs` 15 с, `heartbeatInterval` 2 с) + репликация состояния |
| **Парк (Fleet)** | Реестр удалённых демонов + межузловые операции |
| **Горячая перезагрузка в разработке** | Наблюдатель за файлами пересобирает и перезапускает приложения при сохранении |
| **Агрегация логов по приложениям** | Ротация, хранение, структурированные запросы — `omnitron logs api -f -g error -l warn` |
| **Сохраняемое состояние** | Выбранный релиз и административные остановки переживают перезапуск демона. [Управление стеком](../omnitron/cli.md#stack-management) |
| **Шифрованное хранилище секретов** | `omnitron secret set/get/list/delete` с шифрованием при хранении |
| **Сервис резервного копирования** | `omnitron backup create/restore` для управляемых баз данных |
| **Рабочие процессы развёртывания** | [Предпросмотр и проверка релиза](../deployment/index.md#preview-the-change) для зарегистрированного стека |
| **CI/CD-пайплайны** | Полноценное описание и выполнение пайплайнов |
| **Интеграция с Kubernetes** | `omnitron k8s pods/deploy scale` из того же CLI |
| **Инвентаризация узлов + мониторинг состояния** | Проверки состояния по SSH, графики аптайма за 90 дней |
| **MCP-сервер для ИИ-агентов** | `omnitron kb mcp` предоставляет агентам 60 типизированных инструментов (49 инструментов демона + 11 инструментов базы знаний) |
| **База знаний** | Гибридный полнотекстовый и семантический поиск по кодовой базе |
| **API-шлюз** | Опциональный шлюз OpenResty с режимом обслуживания на Lua |
| **Скрытые сервисы Tor** | Опциональная публикация операторских интерфейсов в `.onion` |

Это не «Titan с дополнениями» — это отдельная платформа, которая
*использует* Titan в качестве базовой среды выполнения.

## Когда нужен Omnitron {#when-you-need-omnitron}

Выбирайте Omnitron, если применимо **любое** из следующего:

- **≥ 2 приложений Titan**, которые нужно запускать, останавливать и инспектировать вместе.
- **Несколько окружений** — стеки dev / staging / prod на одном
  хосте без оркестрации контейнеров.
- **Многоузловой парк** — координация приложений на разных машинах из
  единого интерфейса оператора.
- **Веб-консоль** — вам нужен графический интерфейс для эксплуатации, а не только CLI.
- **Декларативная инфраструктура** — `omnitronConfig: { database: true,
  redis: true, s3: true }`, чтобы забыть о ручной подготовке окружения.
- **Интеграция с ИИ-агентами** — `omnitron kb mcp`, чтобы агенты могли
  управлять платформой.
- **RBAC уровня оператора** — три роли (viewer / operator /
  admin) поверх пользовательской авторизации вашего приложения.

## Когда он не нужен {#when-you-dont}

Omnitron **избыточен** для:

- **Единственного приложения Titan** на одном сервере — достаточно
  `node dist/main.js`.
- **Уже контейнеризованных систем** — если вашим супервизором выступает Docker Compose /
  Kubernetes / Fly, функции супервизии Omnitron дублируют его. Запускайте
  приложения Titan напрямую в контейнерах.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy,
  AWS Lambda. Демон Omnitron рассчитан на Node и сокеты Unix;
  он не подходит для таких сред.
- **Одноцелевого микросервиса** — одна команда, один сервис, одно
  развёртывание. Накладные расходы платформы не окупятся.
- **Небольших проектов (≤ 2 приложений, одна команда)** — Titan + ваш
  привычный менеджер процессов будут проще.

## Пути миграции {#migration-paths}

### Начните только с Titan {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Добавьте Omnitron позже {#add-omnitron-later}

То же самое приложение Titan **работает без изменений** под управлением Omnitron. Просто
добавьте конфигурацию экосистемы:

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

Исходный код приложения Titan — `@Service`, `@Module`, `@Public`,
бизнес-логика, модули — **не меняется**. Те же эндпоинты Netron
продолжают работать; клиенты продолжают работу без доработок.

### Откажитесь от Omnitron позже {#drop-omnitron-later}

В обратную сторону это так же просто: замените `omnitron up` на `node
dist/main.js` (с использованием исходного запуска в стиле `main.ts`) или на
ваш оркестратор контейнеров. Titan продолжит работать.

## Сравнение затрат {#cost-comparison}

| Аспект | Только Titan | Titan + Omnitron |
| ------ | ------------ | ---------------- |
| Объём в памяти при выполнении | ~5–15 МБ резидентной памяти на приложение | + демон ~50 МБ |
| Время запуска | Секунды (зависит от модулей) | + демон ~1–2 с |
| Порог входа для оператора | Изучить документацию Titan | Изучить Titan + Omnitron CLI |
| Поверхность эксплуатации | Менеджер процессов + хостинг БД/Redis | Демон + веб-интерфейс эксплуатации |
| Горячая перезагрузка в разработке | `tsx watch` / `nodemon` | Встроена в `omnitron up` |
| Агрегация логов | stdout → сборщик логов | Встроенный кольцевой буфер + ротация |
| Супервизия нескольких приложений | Ваш оркестратор контейнеров | Встроена |
| Управление конфигурацией | `omnitron.config.ts` не нужен | `omnitron.config.ts` описывает экосистему |

## Что охватывает документация для каждого слоя {#what-the-docs-cover-for-each}

| Раздел | Слой |
| ------ | ---- |
| [Обзор Titan](../titan/overview.md) | Ядро Titan |
| [Модули Titan](../titan/modules) | Официальные пакеты модулей — все можно использовать без Omnitron |
| [Фронтенд / Netron](../frontend/netron) | Клиентская часть для браузера; работает как с автономным Titan, так и с управляемым Omnitron |
| [Обзор Omnitron](../omnitron/overview.md) | Специфика Omnitron |
| [Omnitron CLI](../omnitron/cli.md) | Более 75 команд — актуально только при использовании Omnitron |
| [Руководства по развёртыванию](../deployment) | Оба слоя — пути установки для автономного Titan и под управлением Omnitron |
| [Учебное руководство](../tutorial) | Сборка на Titan; на последнем шаге выполняется развёртывание через Docker Compose и используется `@omnitron-dev/omnitron/migration` для автономных миграций (без демона Omnitron) |

## Реальные цифры {#real-numbers}

Ориентировочные базовые показатели для небольшого проекта (одно приложение Titan, один экземпляр Postgres, два
HTTP-маршрута — перед расчётом ресурсов измерьте собственную нагрузку и оборудование):

| Конфигурация | Ориентировочная RAM | Ориентировочное время запуска | Строк конфигурации |
| ------------ | ------------------- | ----------------------------- | ------------------ |
| Только Titan, `node dist/main.js` | ~80 МБ | ~1,5 с | ~15 строк (`main.ts`) |
| Titan + демон Omnitron | ~130 МБ (приложение + демон) | ~2,5 с | + 20 строк (`omnitron.config.ts` + `bootstrap.ts`) |

Для одного приложения накладные расходы демона заметны; при размещении нескольких приложений на
одном хосте единый демон контролирует все приложения сразу, вместо того чтобы дублировать
супервизию для каждого сервиса.

## Итог (TL;DR) {#tldr}

**Titan — это фреймворк. Скорее всего, он вам нужен.**

**Omnitron — это платформа. Скорее всего, она вам не нужна — пока не возникнет потребность.**

| Ваша ситуация… | Что использовать |
| -------------- | ---------------- |
| Одно приложение Titan | Только Titan + ваш менеджер процессов |
| 2–5 приложений Titan в одном репозитории | Titan + (PM2, Docker Compose или Omnitron) |
| Несколько окружений / несколько узлов | Omnitron |
| Нужны интерфейс эксплуатации + CLI + MCP для агентов | Omnitron |
| Edge / serverless | Только Titan (Omnitron не подходит) |
| Максимально возможный масштаб | Titan + Kubernetes (Omnitron опционален внутри k8s) |

## Смотрите также {#see-also}

- [Архитектура](./architecture.md) — как устроен Titan
- [Принципы](./principles.md) — правила, лежащие в основе обоих слоёв
- [Сравнение](../comparison.md) — как весь стек соотносится с альтернативами
- [Обзор Omnitron](../omnitron/overview.md) — если вы решили, что вам нужен Omnitron
- [Развёртывание](../deployment) — как поставлять приложение в любом из вариантов
