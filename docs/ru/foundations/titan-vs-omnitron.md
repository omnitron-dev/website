---
sidebar_position: 4
id: "ru/foundations/titan-vs-omnitron"
slug: "/ru/docs/foundations/titan-vs-omnitron"
title: "Titan против Omnitron"
description: "Titan работает самостоятельно. Omnitron — подключаемая платформа более высокого уровня, построенная поверх него."
locale: "ru"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "a3a58e575a3462c3"
---

# Titan против Omnitron {#titan-vs-omnitron}

Это **два отдельных слоя**. В большинстве проектов используется **только Titan** — это полноценный бэкенд-фреймворк. **Omnitron подключается по желанию** — это платформа более высокого уровня, которая контролирует, развёртывает и обслуживает множество приложений Titan совместно.

Эта страница проводит чёткую границу, чтобы вы точно знали, что нужно установить, а что можно пропустить.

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

**Titan = среда выполнения.** Создайте бэкенд, откройте RPC и запустите его.

**Omnitron = оператор.** Контролируйте множество бэкендов и предоставьте интерфейс оператора: UI, CLI и поверхность для агентов.

## Только Titan (без Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` — это **самодостаточный бэкенд-фреймворк**. Вы можете создать полноценный продакшен-сервис, используя только Titan и нужные вам модули. Никаких демонов, дополнительных сред выполнения и накладных расходов на управление — просто процесс Node.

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
process.on('SIGTERM', () => app.stop());
```

Запуск:

```bash
node dist/main.js
```

Вы получаете **всё необходимое**:

| Возможность | Откуда берётся |
| ----------- | -------------- |
| Декораторный DI | ядро Titan |
| **Серверный Netron RPC** со всеми 4 транспортами (HTTP/WS/TCP/Unix) | ядро Titan (подпути экспорта: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Серверный auth-middleware (JWT, контекст RLS, rate-limit) | ядро Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Мультибэкендовая серверная маршрутизация | ядро Titan (`titan/netron/multi-backend`) |
| Модульная система | ядро Titan |
| Хуки жизненного цикла (`onInit` / `onStart` / `onStop` / `onDestroy`) | ядро Titan |
| Корректное завершение работы (graceful shutdown) | ядро Titan |
| Валидация | ядро Titan + zod |
| Типизированные ошибки по сети | ядро Titan |
| Структурированное логирование | `LoggerModule` (встроенный) |
| Конфигурация с валидацией по схеме | `ConfigModule` (встроенный) |
| JWT-аутентификация + JWKS | `titan-auth` |
| База данных + RLS + миграции | `titan-database` |
| Многоуровневый кэш | `titan-cache` |
| Cron / интервалы / таймауты | `titan-scheduler` |
| Пробы состояния (health probes) для k8s | `titan-health` |
| Распределённые блокировки | `titan-lock` |
| Ограничение частоты запросов (rate limiting) | `titan-ratelimit` |
| Пулы воркеров / управление процессами | `titan-pm` |
| Реестр метрик, история и опциональный текстовый экспорт | `titan-metrics` |
| Каналы уведомлений и контракты расширений | `titan-notifications` |
| Обнаружение сервисов (service discovery) | `titan-discovery` |
| Внутрипроцессная шина событий | `titan-events` |
| Кросс-вкладочная аутентификация в браузере | `netron-browser` + `AuthenticationClient` |
| React-хуки для RPC | `netron-react` |
| Дизайн-система UI | `prism` |

**Это полноценный стек.** Запускайте его под любым супервизором процессов: PM2, systemd, Docker, Kubernetes, Fly, Railway, Render — Titan является обычным процессом Node.

## Что добавляет Omnitron {#what-omnitron-adds}

`@omnitron-dev/omnitron` — это **опциональная платформа более высокого уровня**, которая **внутри использует Titan** (сама является приложением Titan) и **контролирует другие приложения Titan**.

Добавляет **поверх** того, что Titan уже предоставляет:

| Возможность | Что делает |
| ----------- | ---------- |
| **Супервизия** | В резидентном режиме владелец управляет приложениями, а guardian контролирует бэкенд. [Границы ролей](../omnitron/architecture.md#component-map) |
| **Жизненный цикл нескольких приложений** | `omnitron up` запускает парк приложений Titan с декларативным порядком (`dependsOn`) |
| **75+ подкоманд CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` для любого приложения |
| **Веб-консоль (Omnitron Console)** | UI на React + Vite + Prism: дашборды, логи, метрики, трассировки, обзор парка, MCP — по адресу `http://localhost:9800` |
| **20+ управляющих RPC-сервисов** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Декларативная инфраструктура** | `omnitronConfig` для каждого приложения объявляет Postgres/Redis/S3/пользовательские демоны; реконсилятор развёртывает их через Docker (dev) или bare-metal-хуки (prod) |
| **Модель Проект + Стек** | Множество проектов × множество окружений (dev/staging/prod), контролируемых параллельно |
| **Кластерный режим** | Многоузловой режим с упрощённым выбором лидера по Raft и репликацией состояния |
| **Парк (Fleet)** | Инвентарь удалённых демонов и межузловые операции |
| **Горячая перезагрузка в dev** | Наблюдатель за файлами пересобирает и перезапускает приложения при сохранении |
| **Агрегация логов по приложениям** | Ротация, хранение, структурированные запросы — `omnitron logs api -f -g error -l warn` |
| **Персистентное состояние** | Выбранный релиз и административные остановки переживают перезапуск демона. [Управление стеками](../omnitron/cli.md#stack-management) |
| **Зашифрованное хранилище секретов** | `omnitron secret set/get/list/delete` с шифрованием при хранении (at-rest) |
| **Сервис резервного копирования** | `omnitron backup create/restore` для управляемых баз данных |
| **Рабочие процессы развёртывания** | [Предпросмотр и проверка релиза](../deployment/index.md#preview-the-change) для зарегистрированного стека |
| **Конвейеры CI/CD** | Полноценное определение и выполнение пайплайнов |
| **Интеграция с Kubernetes** | `omnitron k8s pods/deploy scale` из того же CLI |
| **Инвентарь узлов + мониторинг состояния** | Проверки состояния по SSH, графики аптайма за 90 дней |
| **MCP-сервер для ИИ-агентов** | `omnitron kb mcp` предоставляет агентам 62 типизированных инструмента (51 инструмент демона + 11 инструментов базы знаний) |
| **База знаний** | Гибридный полнотекстовый и семантический поиск по кодовой базе |
| **API-шлюз** | Опциональный шлюз OpenResty с режимом обслуживания на Lua |
| **Скрытые сервисы Tor** | Опциональная публикация `.onion` для операторских интерфейсов |

Это не «Titan с дополнениями» — это отдельная платформа, которая *использует* Titan в качестве своей базовой среды выполнения.

## Когда вам нужен Omnitron {#when-you-need-omnitron}

Выбирайте Omnitron, если к вам относится **любой** из следующих пунктов:

- **≥ 2 приложений Titan**, которые нужно запускать, останавливать и инспектировать вместе.
- **Несколько окружений** — стеки dev / staging / prod на одном хосте без оркестрации контейнеров.
- **Многоузловой парк** — координация приложений на нескольких машинах из единого интерфейса оператора.
- **Веб-консоль** — вам нужен UI для эксплуатации, а не только CLI.
- **Декларативная инфраструктура** — укажите `omnitronConfig: { database: true, redis: true, s3: true }` и забудьте о ручной настройке ресурсов.
- **Интеграция с ИИ-агентами** — `omnitron kb mcp`, чтобы агенты могли управлять платформой.
- **RBAC операторского уровня** — три роли (viewer / operator / admin) поверх пользовательской аутентификации вашего приложения.

## Когда он не нужен {#when-you-dont}

Omnitron будет **избыточным** для:

- **Одного приложения Titan**, работающего на одном сервере — достаточно `node dist/main.js`.
- **Уже контейнеризированных систем** — если в качестве супервизора используется Docker Compose / Kubernetes / Fly, контроль со стороны Omnitron будет дублировать его функции. Запускайте приложения Titan напрямую в контейнерах.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy, AWS Lambda. Демон Omnitron рассчитан на Node и Unix-сокеты; он не подходит для этих сред выполнения.
- **Узкоспециализированного микросервиса** — одна команда, один сервис, одно развёртывание. Накладные расходы платформы здесь не окупаются.
- **Небольших проектов (≤ 2 приложений, одна команда)** — Titan и привычный менеджер процессов будут проще.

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

Исходный код приложения Titan — `@Service`, `@Module`, `@Public`, бизнес-логика, модули — **не меняется**. Работают те же эндпоинты Netron; клиенты продолжают работать без каких-либо правок.

### Откажитесь от Omnitron позже {#drop-omnitron-later}

Обратный переход так же прост: замените `omnitron up` на `node dist/main.js` (используя исходный запуск в стиле `main.ts`) или на ваш оркестратор контейнеров. Titan продолжит работать.

## Сравнение накладных расходов {#cost-comparison}

| Аспект | Только Titan | Titan + Omnitron |
| ------ | ------------ | ---------------- |
| Размер бандла в памяти во время работы | ~5–15 МБ резидентной памяти на приложение | + демон ~50 МБ |
| Время запуска | Секунды (зависит от модулей) | + демон ~1–2 с |
| Порог входа для оператора | Изучить документацию Titan | Изучить документацию Titan + Omnitron CLI |
| Поверхность эксплуатации | Менеджер процессов + хостинг БД/Redis | Демон + UI для эксплуатации |
| Горячая перезагрузка в dev | `tsx watch` / `nodemon` | Встроено в `omnitron up` |
| Агрегация логов | stdout → агент сбора логов | Встроенный кольцевой буфер + ротация |
| Супервизия нескольких приложений | Ваш оркестратор контейнеров | Встроено |
| Управление конфигурацией | `omnitron.config.ts` не нужен | `omnitron.config.ts` описывает экосистему |

## Что охватывает документация для каждого слоя {#what-the-docs-cover-for-each}

| Раздел | Слой |
| ------ | ---- |
| [Обзор Titan](../titan/overview.md) | Ядро Titan |
| [Модули Titan](../titan/modules) | Официальные пакеты модулей — все можно использовать без Omnitron |
| [Фронтенд / Netron](../frontend/netron) | Браузерная часть; работает независимо от того, запущен ли бэкенд только на Titan или под управлением Omnitron |
| [Обзор Omnitron](../omnitron/overview.md) | Специфика Omnitron |
| [Omnitron CLI](../omnitron/cli.md) | Более 75 команд — актуально только при использовании Omnitron |
| [Руководства по развёртыванию](../deployment) | Оба слоя — сценарии установки для чистого Titan и под управлением Omnitron |
| [Учебник](../tutorial) | Построен на Titan; на последнем шаге добавляется Docker (без Omnitron) |

## Реальные цифры {#real-numbers}

Небольшой проект (одно приложение Titan, один Postgres, два HTTP-маршрута):

| Конфигурация | ОЗУ | Время запуска | Строк конфигурации |
| ------------ | --- | ------------- | ------------------ |
| Только Titan, `node dist/main.js` | ~80 МБ | 1,5 с | ~15 строк (`main.ts`) |
| Titan + демон Omnitron | ~130 МБ (80 + 50 демон) | 2,5 с | + 20 строк (`omnitron.config.ts` + `bootstrap.ts`) |

Для 1 приложения соотношение невыгодное. Для 5 приложений: тот же демон, ~150 МБ всего против 5 × 80 = 400 МБ, если бы супервизия для каждого приложения дублировалась.

## Кратко (TL;DR) {#tldr}

**Titan — это фреймворк. Скорее всего, он вам нужен.**

**Omnitron — это платформа. Скорее всего, она вам не нужна — пока не возникнет реальная необходимость.**

| У вас есть… | Используйте |
| ----------- | ----------- |
| Одно приложение Titan | Только Titan + ваш менеджер процессов |
| 2–5 приложений Titan в одном репозитории | Titan + (PM2, Docker Compose или Omnitron) |
| Несколько окружений / несколько узлов | Omnitron |
| Нужны ops UI + CLI + MCP для агентов | Omnitron |
| Edge / serverless | Только Titan (Omnitron не подходит) |
| Максимально возможный масштаб | Titan + Kubernetes (Omnitron опционально внутри k8s) |

## Смотрите также {#see-also}

- [Архитектура](./architecture.md) — как устроен Titan
- [Принципы](./principles.md) — правила, лежащие в основе обоих слоёв
- [Сравнение](../comparison.md) — сравнение всего стека с альтернативами
- [Обзор Omnitron](../omnitron/overview.md) — если вы решили использовать Omnitron
- [Развёртывание](../deployment) — как поставлять приложение в любом из вариантов
