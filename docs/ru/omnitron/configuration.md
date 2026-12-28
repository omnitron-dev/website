---
sidebar_position: 7
id: "ru/omnitron/configuration"
slug: "/ru/docs/omnitron/configuration"
title: "Конфигурация"
description: "Все поля omnitron.config.ts, defineEcosystem() и defineSystem()."
locale: "ru"
canonicalId: "omnitron/configuration"
canonicalSha256: "6a0f66d625da390d"
---

# Конфигурация {#configuration}

Один репозиторий — это один [проект с несколькими стеками](./projects.md). Используйте корневую конфигурацию для общих определений приложений; дополнительные конфигурации могут добавлять именованные стеки без создания дополнительных проектов.

Управление Omnitron осуществляется через два файла:

| Файл | Назначение | Импорты |
| ---- | ---------- | ------- |
| `omnitron.config.ts` (корень репозитория) | **Экосистема** — какие приложения существуют, стеки, инфраструктура | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (для каждого приложения) | **Система** — какие процессы запускает приложение | `defineSystem({ ... })` |

Экосистема экспортирует данные или фабрику как `default`; bootstrap-файл экспортирует своё определение системы. Загрузчик экосистемы проверяет выбранный каталог проекта на наличие `omnitron.config.ts`, затем `.js`, затем `.mjs`. Указать конкретный файл можно с помощью `loadEcosystemConfigFile`. Демон считывает bootstrap-файл каждого приложения при запуске.

Проверено по `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts, define-system.ts, defaults.ts).

## `defineEcosystem(config)` — `omnitron.config.ts` {#defineecosystemconfig--omnitronconfigts}

```typescript
import { fileURLToPath } from 'node:url';
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  project: 'my-monorepo',
  apps: [{
    name: 'api',
    cwd: fileURLToPath(new URL('./apps/api/', import.meta.url)),
    bootstrap: fileURLToPath(new URL('./apps/api/dist/bootstrap.js', import.meta.url)),
  }],
});
```

Супервизор, мониторинг и логирование используют значения по умолчанию, если соответствующие разделы конфигурации опущены.

### Фабрики и актуальное чтение конфигурации {#factories-and-fresh-configuration-reads}

Асинхронная фабрика позволяет отделить входные параметры сборки от секретов среды выполнения:

```typescript
import { readFile } from 'node:fs/promises';
import { defineEcosystem } from '@omnitron-dev/omnitron';
import type { EcosystemPhase } from '@omnitron-dev/omnitron/config';
import { selectedApplication } from './selected-registration.js';

export default async ({ phase }: { phase: EcosystemPhase }) => defineEcosystem({
  apps: [{
    name: 'api',
    ...selectedApplication,
    ...(phase === 'runtime' && {
      env: { API_TOKEN: (await readFile(new URL('./.local/api-token', import.meta.url), 'utf8')).trim() },
    }),
  }],
});
```

`runtime` является фазой по умолчанию. Обычный сборщик релизов передаёт `release`; ему не нужно считывать токен из примера. Выбранное приложение в примере по-прежнему должно объявлять bootstrap-файл, скрипт или точную ссылку на релиз. Входные параметры сборки и импортированные регистрации участвуют в [допуске исходного кода](./releases.md).

Каждое чтение выполняет фактический файл и весь его нативный граф импортов в новом короткоживущем процессе. Изменение транзитивного импорта вступает в силу при следующей перезагрузке; кэш ESM или CommonJS от предыдущего выбора не сохраняется. TypeScript, `import.meta.url`, `createRequire`, вызывающий рабочий каталог и текущее окружение сохраняют своё обычное значение. Относительные пути приложений затем привязываются к каталогу конфигурации; явно заданный абсолютный `cwd` сохраняется.

Фабрика возвращает простые декларативные объекты, массивы и конечные примитивные значения. Необязательные значения `undefined` сохраняются. Функции внутри результата, аксессоры, экземпляры классов, циклические ссылки, символы (`symbol`) и значения `bigint` отклоняются, а не удаляются или приводятся к другому типу молча. Исполняемые хуки жизненного цикла размещайте в `defineSystem`, а не в результате экосистемы. Фабрика не должна запускать сервисы или полагаться на изменение `process.env` контроллера: её процесс завершается сразу после чтения. Конфигурация остаётся доверенным исполняемым кодом с доступом к файловой системе и сети; эта изоляция управляет актуальностью и временем жизни, а не разрешениями.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

Параметр `EcosystemLoadOptions.timeoutMs` по умолчанию равен 60 секундам и принимает положительное значение до десяти минут. Чтение определений и экосистемы использует один и тот же жизненный цикл дочернего процесса: вызывающая сторона ожидает результат и завершение процесса, по истечении таймаута читатель принудительно завершается, а отключение родительского процесса прерывает ожидающее асинхронное чтение. Вывод является приватным и ограничен 1 МиБ; возвращаемые данные ограничены 16 МиБ. При сбоях сохраняются ограниченные по размеру причина и первопричина с удалёнными учётными данными. Вывод импорта не засоряет JSON-вывод CLI.

### Поля верхнего уровня — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Поле             | Тип                                                        | Обязательно | По умолчанию                               |
| ---------------- | ---------------------------------------------------------- | :---------: | ------------------------------------------ |
| `project`        | `string`                                                   |             | —                                          |
| `apps`           | `IEcosystemAppEntry[]`                                     |      ✓      | —                                          |
| `stacks`         | `Record<StackName, IStackConfig>`                          |             | —                                          |
| `infrastructure` | `InfrastructureConfig`                                     |             | —                                          |
| `gateway`        | `{ port?, configDir?, image? }`                            |             | порт `8080`, образ `openresty/openresty:alpine` |
| `supervision`    | `{ strategy, maxRestarts, window, backoff }`               |      ✓      | one_for_one / 5 / 60 000 мс / expo         |
| `monitoring`     | `{ healthCheck, metrics }`                                 |      ✓      | 15 с / 5 с                                 |
| `logging`        | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |      ✓      | info / 50 МБ / 10 / true / 14 дней         |

`StackName` — это `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Каждая запись в `apps[]`:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   { project: string; stack?: string; app?: string }; // imported producer release reference
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy; // supports afterExhaustion: 'manual' | 'retry'
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  readiness?:     AppReadinessConfig;
}
```

| Поле             | Назначение                                                                |
| ---------------- | ------------------------------------------------------------------------- |
| `name`           | Уникальный идентификатор приложения — используется во всех командах CLI   |
| `bootstrap`      | Путь к исходному или скомпилированному bootstrap-файлу относительно `cwd` либо абсолютный |
| `script`         | Путь к классическому `main.ts` (устаревшие однопроцессные приложения)     |
| `enabled`        | `false` пропускает приложение при выполнении `startAll`                   |
| `critical`       | Сбой с превышением `maxRestarts` приводит к остановке **демона**          |
| `dependsOn`      | Ожидать перехода указанных приложений в состояние готовности перед запуском текущего |
| `env`            | Переменные окружения уровня приложения, объединяемые поверх окружения процесса |
| `cwd`            | Базовый каталог для относительных путей; автоматически устанавливается в каталог конфигурации |
| `restartPolicy`  | Переопределение политики `supervision` экосистемы на уровне приложения (включая `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`    | Импорт верифицированного артефакта релиза из другого зарегистрированного проекта или стека-производителя |
| `startupTimeout` | Максимальное время в мс для рукопожатия готовности до признания запуска неудачным |
| `watch`          | Отслеживание файлов в режиме разработки: строка = каталог; полная конфигурация; или `false` |

Запись экосистемы описывает одно приложение. Указывайте количество реплик в отдельных записях процессов `defineSystem` с помощью `processes[].instances`; классическая запись `script` запускает один процесс. Переопределения `instances` на уровне всего приложения не существует. Отличный от единицы множитель в существующей конфигурации отклоняется ещё до изменений жизненного цикла вместо того, чтобы молча запускать меньше процессов, чем запрошено. Изменение размера пула во время выполнения осуществляется командой `omnitron scale <app> <count> --process <pool>` и не перезаписывает объявленную топологию.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` содержит от 1 до 16 проверок с уникальными именами. `intervalMs` (1–300 секунд, по умолчанию 5 секунд) ограничивает время повторного использования результата; `timeoutMs` (100 мс–10 секунд, по умолчанию 3 секунды) ограничивает каждую HTTP-проверку. HTTP-пробы объявляют `url`, необязательный успешный статус `expectedStatus` и необязательный объект `expect` с 1–16 точными скалярными JSON-полями. Одна проба heartbeat на классическое приложение объявляет `file` относительно `cwd` и `maxAgeMs` (1 секунда–24 часа). Объединяйте несколько предметных проверок в одном таком отчёте. Приложения с bootstrap сообщают о выполненной работе через `hooks.onHealthCheck`. См. [примеры проверок готовности и heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Наблюдатель файловой системы сравнивает целые сегменты пути: `['test']` исключает каталог `test`; `['test/**']` не является glob-шаблоном и не совпадёт ни с одним сегментом. Значения по умолчанию включают `node_modules`, `dist`, `.git` и тестовые каталоги. Отслеживание изменений исходного кода bootstrap использует граф импортов компилятора, включая библиотеки рабочего пространства. См. [рецепт разработки](./recipes.md) для обоих режимов наблюдателя.

Режим отслеживания (`watch`) — это политика приложения в рамках общего владельца выполнения. Установленные релизы исключены как из наблюдателей, так и из компиляции исходников, даже если другие приложения работают в режиме разработки. Их `releaseRoot` отмечает границу установленного выполнения; квитанции запуска и проверки целостности по-прежнему подтверждают подлинность его файлов. Не добавляйте `releaseRoot` к записи исходного кода, чтобы обойти допуск релизов.

Значение `watch: false` подавляет автоматическую пересборку и перезапуск для записи исходного кода; явный перезапуск по-прежнему компилирует актуальные исходники TypeScript. Отключение отслеживания ожидает освобождения наблюдателя и отменяет поставленные в очередь автоматические перезапуски. Повторное включение учитывает изменения, внесённые за время отключения, без необходимости ещё одной правки.

Если приложение явно переопределяется в момент, когда перезапуск уже останавливает его, более ранний запрос на перезапуск отменяется — включая случай идентичного переопределения. Приложение остаётся остановленным с текущим определением; проверьте его состояние и запустите явно. Отключение только глобального отслеживания позволяет уже допущенному перезапуску завершиться, если определение приложения не изменилось.

Остановка и возобновление установленного стека сохраняют его верифицированный релиз независимо от этой политики отслеживания. Эти гарантии требуют обновлённого владельца выполнения; обновление одного лишь контроллера не может изменить наблюдатель, уже загруженный в более старом владельце.

### `IStackConfig` {#istackconfig}

Стек задаёт границы окружения внутри проекта. Загрузка и автоматическое восстановление допускают включённые стеки независимо друг от друга: локальная доступность Docker не блокирует подключение к удалённым узлам или стеки, использующие внешнюю инфраструктуру. Ошибки выделения ресурсов остаются привязанными к затронутому стеку, который повторяет попытки с собственной экспоненциальной задержкой от одной до пятнадцати минут. Работающие и деградировавшие стеки остаются под супервизией приложений; восстановление не перезапускает их целиком.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  installedHandoff?:   ManagedHandoff;
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
  release?:           StackReleaseRequirements;
}
```

| Поле                      | Эффект                                                                             |
| ------------------------- | ---------------------------------------------------------------------------------- |
| `type`                    | `local` — один хост; `remote` — один удалённый хост; `cluster` — многоузловая конфигурация |
| `infrastructureOwnership` | `stack` (по умолчанию) отвечает за развёртывание и миграции; `controller` — сгенерированное выделение на узле без владения; `external` использует явно настроенные существующие сервисы |
| `managedOrigin`           | Обязательная привязка к исходному проекту и стеку для выделений `controller`; никогда не выводится автоматически из базового имени проекта |
| `watch`                   | По умолчанию `true` для управляемых приложений из исходников; отключайте явно при необходимости |
| `nodes`                   | Для `remote`/`cluster`: список участников `IStackNode`                             |
| `infrastructure`          | Переопределение `infrastructure` экосистемы на уровне стека                        |
| `settings`                | Префикс контейнеров, смещения портов, переменные окружения, уровень логирования   |
| `apps`                    | `'all'` или явный список — какие приложения экосистемы запускаются в этом стеке    |
| `portRange`               | Автоматическое выделение портов для сервисов стека в этом диапазоне                |
| `serviceOverrides`        | Переопределение объявленной инфраструктуры для конкретного сервиса (указание внешнего хоста и т. п.) |
| `release`                 | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote` |
| `installedHandoff`        | Локальные для получателя указатели на верифицированную установку релиза (никогда не передаются по handoff RPC) |

Режимы без владения применяются только к локальным выделениям приложений. Они сохраняют явные параметры подключения приложения, отклоняют объявления инфраструктуры уровня стека и `serviceOverrides`, а также игнорируют значения инфраструктуры экосистемы по умолчанию, которые могут относиться к другим стекам. Обнаружение требований не даёт узлу полномочий создавать замещающие сервисы или запускать их миграции. См. [владение инфраструктурой](./infrastructure.md#infrastructure-ownership).

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  nodeId?: string;                                 // registered node ID; required for clustered lifecycle effects
  host:    string;
  port?:   number;                                 // daemon port; default 9700
  role:    'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:   string[];                               // default 'all'
  ssh?:    { user?; privateKey?; port? };
  label?:  string;
}
```

На каждом удалённом узле работает собственный демон omnitron (обычно в роли
**slave**). Главный демон (master) координирует репликацию состояния через
сервис `OmnitronSync`.

### `IStackSettings` {#istacksettings}

```typescript
type StackEnvValue = string | { readonly secret: string };

interface IStackSettings {
  redisDbOffset?:              number;   // stack gets non-overlapping Redis DB range
  containerPrefix?:            string;   // default `${project}-${stack}`
  env?:                        Record<string, StackEnvValue>;
  appEnv?:                     Record<string, Record<string, StackEnvValue>>; // per-app env/secret overrides
  logLevel?:                   'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:                { postgres?, redis?, minio? };
  deploymentLeaseWaitSeconds?: number;
  maintenance?:                { noticeSeconds?: number; etaSeconds?: number; disabled?: boolean };
}
```

Смещения портов позволяют запускать стеки `dev` и `staging` бок о бок
на одном хосте:

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — политика перезапуска {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| Стратегия       | Поведение                                                                                  |
| --------------- | ------------------------------------------------------------------------------------------ |
| `one_for_one`   | Перезапустить только упавшее приложение; остальные продолжают работу                       |
| `one_for_all`   | Перезапустить все приложения при падении одного (атомарный перезапуск стека)             |
| `rest_for_one`  | Перезапустить упавшее приложение и все запущенные после него (каскадное восстановление)    |

Значения по умолчанию: `one_for_one` / `5` перезапусков / окно `60 000` мс /
экспоненциальная задержка `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
}
```

| Поле                      | Действие                                                                           |
| ------------------------- | ---------------------------------------------------------------------------------- |
| `healthCheck.interval`    | Как часто выполняются проверки работоспособности (по умолчанию 15 с)               |
| `healthCheck.timeout`     | Таймаут одной проверки (по умолчанию 5 с)                                          |
| `metrics.interval`        | Интервал сбора выборок (по умолчанию 5 с)                                          |
| `metrics.historyMaxAge`   | Срок хранения постоянной истории (`7d` по умолчанию); Titan проверяет длительность |
| `metrics.retention`       | Устаревшая числовая настройка; не управляет постоянным хранилищем                  |

### `logging` {#logging}

```typescript
logging: {
  level:    'info',            // fatal | error | warn | info | debug | trace
  maxSize:  '50mb',            // per-app file size threshold
  maxFiles: 10,                // rotated files to keep
  compress: true,              // gzip rotated files
  databaseRetentionDays: 14,   // age limit for rows in the `logs` table
}
```

`maxSize` и `maxFiles` ограничивают ротируемые **файлы** на диске.
`databaseRetentionDays` ограничивает **таблицу** — это другое хранилище с другим
сценарием отказа, и до появления этого параметра таблица не имела никаких
ограничений: на хосте разработки `logs` выросли до 13 ГБ. Двух недель достаточно,
чтобы расследовать инцидент, произошедший на выходных, и при этом таблица
перестаёт занимать больше всего места на диске.

Механизм хранения удаляет строки, но не сжимает файл. Postgres оставляет
освободившиеся страницы внутри таблицы и переиспользует их, поэтому таблица,
которая однажды стала большой, остаётся большой и на диске — `doctor` сообщает
об этом отдельно как `db.bloated` и подсказывает освободить место с помощью
`VACUUM FULL` или `pg_repack`. Если таблица `logs` намного больше, чем количество
активных строк в ней, это означает, что очистка по сроку хранения работает, а
место просто не возвращается ОС.

Демон **отключает** ограничение срока хранения, если этот ключ отсутствует в
полученной им конфигурации: неверное значение по умолчанию внутри коллектора
удалило бы историю, которую никто не просил удалять. Конфигурации, загруженные
обычным способом, содержат указанное выше значение по умолчанию; конфигурации,
собранные вручную — нет.

Переопределения на уровне приложения задаются в `IAppDefinition.observability.logging`
(см. `defineSystem` ниже).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Если этот раздел настроен, Omnitron разворачивает контейнер шлюза OpenResty/Lua
для каждого стека — обратный прокси, режим обслуживания (управляемый через
Redis), ограничение частоты запросов и будущую PoW-капчу.

## `defineSystem(definition)` — файл `bootstrap.ts` приложения {#definesystemdefinition--per-app-bootstrapts}

```typescript
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './modules/http.module.js',
      transports: { http: { port: 3000 } },
      health:     { enabled: true },
    },
    {
      name:   'worker',
      module: './modules/worker.module.js',
      instances: 3,
      scaling: { strategy: 'auto', maxInstances: 10, targetCPU: 70 },
    },
  ],
  observability: { metrics: true, logging: { level: 'info' } },
});
```

### Поля верхнего уровня — `IAppDefinition` {#top-level-fields--iappdefinition}

| Поле             | Тип                                                                                                                 | Обязательно |
| ---------------- | ------------------------------------------------------------------------------------------------------------------- | :---------: |
| `name`           | `string`                                                                                                            |      ✓      |
| `version`        | `string`                                                                                                            |      ✓      |
| `processes`      | `IProcessEntry[]` — должно содержать ≥ 1 элемента                                                                   |      ✓      |
| `requires`       | `IAppRequirements` *(устарело; используйте `omnitronConfig.infrastructure` в `config/default.json`)*                |             |
| `auth`           | Менеджер аутентификации уровня приложения / конфигурация JWT                                                        |             |
| `config`         | `{ sources?, envPrefix? }`                                                                                          |             |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                        |             |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`              |             |
| `omnitronConfig` | `OmnitronAppConfig` — декларативная инфраструктура (database, redis, s3, пользовательские сервисы)                  |             |
| `env`            | `Record<string, string>`                                                                                            |             |
| `cwd`            | `string`                                                                                                            |             |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                  |             |

### `IProcessEntry` — основа `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Каждая запись превращается ровно в один форк (или в пул из N форков при
`instances > 1`).

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
  rateLimit?:      ProcessRateLimit; // shared HTTP + WS TransportRequestLimiter per worker
  auth?:           IAppDefinition['auth'] | false;
  health?:         { enabled?, interval?, timeout?, retries? };
  startupTimeout?: number;     // default 30_000
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  hooks?:          /* same shape as IAppDefinition.hooks */;
  observability?:  { metrics?, logging? };
}
```

#### Топология — межпроцессная сервисная сеть (service mesh) {#topology--cross-process-service-mesh}

```typescript
processes: [
  // Worker exposes its @Service to other processes:
  { name: 'aggregator', module: './aggregator.module.js',
    topology: { expose: true } },

  // Consumer injects proxies to specific sibling services:
  { name: 'gateway', module: './gateway.module.js',
    topology: { access: ['AggregatorService'] } },
]
```

- `expose: true` — Omnitron автоматически обнаруживает метаданные `@Service`
  из этого процесса и регистрирует прокси в приватном контексте Netron
  приложения. Пулы используют диспетчеризацию с балансировкой нагрузки;
  синглтоны следуют за своим текущим дочерним процессом.
- `access: [...]` — список имён сервисов Netron, необходимых этому процессу.
  Bootstrap внедряет прокси в DI под токеном
  `createToken('topology:{ServiceName}')`.

Имена сервисов разрешаются в пределах одного запуска приложения. Одинаковые
имена в другом проекте или стеке независимы; дублирующиеся провайдеры внутри
одного приложения приводят к сбою запуска. См.
[изоляцию сервисов приложения](./topology.md#application-service-isolation).

`access` объявляет внедряемые прокси соседних процессов. Процессы одного
приложения разделяют его приватное пространство имён сервисов. Это не создаёт
изоляции на уровне ОС или авторизации по отдельным методам между такими
процессами.

#### Транспорты {#transports}

```typescript
interface IHttpTransportConfig {
  port: number;
  host?: string;
  cors?: any;
  // ...
}

interface IWebSocketTransportConfig {
  port: number;
  host?: string;
  path?: string;
  // ...
}
```

Задайте `transports.http.port` или `.websocket.port`, чтобы открыть Netron
по этим протоколам именно из этого процесса.

#### Масштабирование (режим пула, `instances > 1`) {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,
  targetCPU:       70,         // % per instance
  targetMemory:    80,         // % heap
  queueThreshold:  100,        // pending RPC calls before scale-up
  cooldownPeriod:  60_000,
}
```

Стратегия `auto` использует автомасштабирование `titan-pm` — оркестратор
добавляет и удаляет воркеры в зависимости от целевых показателей. Стратегия
`fixed` сохраняет заявленное количество `instances` независимо от нагрузки.

#### Аутентификация на уровне процесса {#per-process-auth}

```typescript
processes: [
  // Inherit app-level auth:
  { name: 'http', module: './http.js' },

  // Override:
  { name: 'metrics', module: './metrics.js', auth: false },  // explicitly no auth
  { name: 'admin',   module: './admin.js',
    auth: { jwt: { enabled: true, tokenCacheTtl: 60 } } },
]
```

`auth: false` явно отключает аутентификацию; если параметр опущен,
наследуется настройка аутентификации приложения.

### `OmnitronAppConfig` — декларативная инфраструктура (`config/default.json` приложения) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Размещается в `config/default.json` под ключом `omnitron` (а не в
`bootstrap.ts`):

```json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       { "bucket": "uploads", "quota": "10gb" },
    "services": {
      "discovery":     true,
      "notifications": true
    },
    "infrastructure": {
      "search": {
        "type": "daemon",
        "ports": { "http": 9200 },
        "env":   { "SEARCH_URL": "http://${host}:${port:http}" },
        "docker": { "image": "elasticsearch:8.11.0" }
      }
    }
  }
}
```

| Поле             | Тип                                                                                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `database`       | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` не считывается; каждое приложение получает собственную базу данных в общем контейнере PostgreSQL стека)  |
| `redis`          | `boolean \| { prefix?, dedicated? }` (`dedicated` не считывается; каждое приложение разделяет общий контейнер Redis стека с выделенным индексом БД)                             |
| `s3`             | `boolean \| { bucket?, quota? }`                                                                                                                                                |
| `services`       | `{ discovery?, notifications?, pricing? }`                                                                                                                                      |
| `infrastructure` | `Record<string, IServiceRequirement>` — пользовательские контейнеры                                                                                                             |

`services` включает общие возможности, которые демон подключает для вас
автоматически, а не инфраструктуру, которую он разворачивает:

| Флаг            | Что подключает                                                                                                                                                                                       |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `discovery`     | Регистрирует приложение в системе обнаружения сервисов (service discovery)                                                                                                                           |
| `notifications` | Подключает приложение к базе данных Redis для уведомлений                                                                                                                                            |
| `pricing`       | Внедряет `pricingRedis` — хост, порт, пароль и **собственный индекс базы данных Redis приложения pricing**, чтобы это приложение могло читать данные о ценах напрямую у источника вместо запросов по RPC |

О флаге `pricing` стоит знать отдельно: по замыслу он работает между
приложениями, индекс базы данных выделяется демоном автоматически, а не задаётся
вами, и ничто другое не даёт приложению подключение к Redis другого приложения.

Omnitron считывает эти настройки, разворачивает недостающую инфраструктуру и
внедряет вычисленные переменные окружения (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) в приложение при запуске. Приложение никогда не задаёт адреса
инфраструктуры жёстко в коде.

→ Полный справочник: [Инфраструктура](./infrastructure.md).

### Хуки жизненного цикла {#lifecycle-hooks}

`hooks` на уровне приложения и на уровне процесса имеют одинаковую структуру:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

Хуки уровня процесса переопределяют хуки уровня приложения. Используйте
`beforeStart` для базовых проверок схемы, `afterStart` для прогрева кэша, а
`onHealthCheck` — для передачи пользовательских проверок в пробу
работоспособности. Возвращайте именованные проверки `checks` с информативными
значениями `message`: произвольные поля, такие как `details`, не входят в
контракт состояния процесса. Демон сохраняет имена проверок и сообщения как для
CLI, так и для Console. См. [готовность домена](./diagnostics.md#domain-readiness).

### Пользовательские маршруты {#custom-routes}

```typescript
processes: [{
  name: 'http',
  module: './http.module.js',
  transports: { http: { port: 3000 } },
  customRoutes: [
    { method: 'GET', pattern: '/healthz',
      handler: async () => new Response('ok', { status: 200 }) },
    { method: 'POST', pattern: '/webhooks/github',
      handler: async (req) => handleGithub(req) },
  ],
}]
```

Пользовательские маршруты работают на том же HTTP-транспорте наряду с
сервисами, открытыми через Netron.

## Конфигурация демона — `IDaemonConfig` (не конфигурация проекта) {#daemon-config--idaemonconfig-not-project-config}

Собственная конфигурация демона — пути, порты, роль, кластер, секреты,
мониторинг состояния — **не** находится в `omnitron.config.ts`. Значения по
умолчанию встроены в код (см. [Демон / конфигурация по умолчанию](./daemon.md#daemon-configuration)).
Сохраняйте поддерживаемые политики экземпляра в `~/.omnitron/config.json` (или в выбранном
`OMNITRON_HOME`). Флаги CLI и переменные окружения переопределяют только те параметры,
которые они явно поддерживают. Это параметры запуска, а не изменения на лету.

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; effectiveBindHost() defaults to 127.0.0.1 on master, 0.0.0.0 on slave when omitted
  advertiseHost?: string;  // advertised cluster host when different from bind address
  httpPort:    number;     // default 9800
  consoleBindHost?: string; // bind address for Console HTTP/WS listener
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json (legacy import path; live state is data/daemon-state.db)
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  ownerRecovery?: { authorityFile?: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? }; // legacy alias
  releaseStore?:     { root?: string; retention?: { keepPerStack?: number; maxAgeDays?: number } };
  releaseBuildConcurrency?: number;
  executionHost?:    { mode?: 'coupled' | 'resident'; socketPath?: string };
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  webapp?:           { enabled?: boolean; distDir?: string };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

### Политика резервного копирования баз данных {#database-backup-policy}

Добавьте это поле в существующий файл `config.json` демона, сохраняя остальные
его настройки и закрытые права доступа к файлу:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Значение представляет собой положительное целое число в миллисекундах, не превышающее `86400000` (24 часа).
Если параметр не указан, выбирается 30 минут. Этот же лимит времени распространяется на каждый дамп и
восстановление локальной или Docker-базы PostgreSQL, включая потоки, сжатие и надёжную публикацию
файла. Недопустимые значения блокируют запуск ещё до того, как станут доступны RPC-вызовы и расписания
резервного копирования. Передача объектов S3 и архивы Tor этот параметр не используют.

Примените изменённую политику с помощью планового перезапуска или проверенной
[замены бэкенда](./backend-handoff.md). Проверить действующее значение
`databaseTimeoutMs` и последний запуск по расписанию можно командой
`omnitron backup schedules --json`. Лимит времени включает запись
растущего архива. По истечении времени диагностика сообщает текущую фазу и объём обработанных
байтов архива. Для дампа в формате gzip этот счётчик отражает сжатые байты. PostgreSQL сообщает
прогресс передачи несжатых данных отдельно. Увеличивая лимит времени, убедитесь, что в хранилище достаточно места для
всего архива. SQL-операторы, применённые до истечения времени восстановления,
могут остаться в базе данных. См. [резервное копирование и восстановление](./cli.md#backups).

#### Исключение локальных баз данных из дампов по расписанию {#scheduled-database-exclusions}

В версии 0.4.13 в `config.json` демона добавлено поле `backups.scheduledDatabaseExclusions`.
Укажите в нём список точных целей в формате `project/stack/database`. Запись вида
`project/stack` охватывает каждую базу данных PostgreSQL в этом стеке на данном хосте.
Например, разработчик может исключить воспроизводимый кэш и временное окружение, в то время как
существующее ежечасное расписание продолжит защищать остальные базы данных.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Если список отсутствует или пуст, включаются все подходящие базы данных. Демон применяет
эту политику при запуске к плановым проходам `all`, `full` и проходам по отдельным базам данных.
Резервные копии плоскости управления, состояния демона и других ресурсов сохраняют свою обычную область действия.
После проверенного перезапуска или замены бэкенда команда `omnitron backup schedules --json`
показывает загруженные исключения, охваченные ими доступные базы данных и исключения,
зафиксированные в каждом проходе. Ручное резервное копирование и восстановление по-прежнему используют сохранённый источник базы
данных. Ротация по расписанию сохраняет архивы, относящиеся к исключённой базе данных. Она
также сохраняет более старые архивы, если их зафиксированный источник может подпадать под исключение.
Для остальных баз данных сохраняется обычная ротация.

## DTO времени выполнения (возвращаемые по RPC) {#runtime-dtos-returned-by-rpc}

Эти структуры используются в JSON-выводе команды `omnitron status` и в
данных веб-приложения.

### `ProcessInfoDto` {#processinfodto}

```typescript
interface ProcessInfoDto {
  name:       string;
  pid:        number | null;
  status:     'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
  cpu:        number;
  memory:     number;
  uptime:     number;
  restarts:   number;
  instances:  number;
  port:       number | null;
  mode:       'classic' | 'bootstrap';
  critical:   boolean;
  processes?: SubProcessInfoDto[];   // bootstrap mode
}
```

### `DaemonStatusDto` {#daemonstatusdto}

```typescript
interface DaemonStatusDto {
  version:      string;
  pid:          number;
  uptime:       number;
  apps:         ProcessInfoDto[];
  totalCpu:     number;
  totalMemory:  number;
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

Определены в `src/config/types.ts` — за точным описанием полей обращайтесь
к этому файлу. CLI и веб-приложение используют их напрямую через
типизированный `DaemonClient`.

## Валидация {#validation}

`defineSystem()` выполняет синхронную валидацию при загрузке модуля:

| Проверка                                                      | Выбрасывает исключение                                          |
| ------------------------------------------------------------- | --------------------------------------------------------------- |
| `name` отсутствует или не является строкой                    | `DefineSystemError`                                             |
| `processes` пуст                                              | `DefineSystemError('At least one process must be defined')`     |
| Процесс без `name`                                            | `DefineSystemError('Every process must have a name')`           |
| Процесс без `module`                                          | `DefineSystemError('Process X must have a module path')`        |
| Дублирующееся имя процесса                                    | `DefineSystemError('Duplicate process name X')`                 |
| HTTP-порт не является целым числом в диапазоне 1–65535        | `DefineSystemError('Process X has invalid HTTP port N')`        |
| WebSocket-порт не является целым числом в диапазоне 1–65535   | `DefineSystemError('Process X has invalid WebSocket port N')`   |

Некорректные конфигурации приводят к ошибке на этапе `import('bootstrap.js')` — демон
выводит ошибку и помечает приложение статусом `errored`.

## Поведение загрузчика {#loader-behaviour}

`loader.ts` автоматически находит `omnitron.config.ts`, поднимаясь вверх от текущего рабочего каталога (CWD)
при запуске CLI. Порядок поиска:

1. Явный флаг `--config <path>` в команде `omnitron up`.
2. Файл `omnitron.config.ts` в текущем рабочем каталоге (CWD).
3. Файл `omnitron.config.ts` при обходе родительских каталогов вплоть до корня файловой системы.

Полю `cwd` в `IEcosystemAppEntry` автоматически присваивается каталог
конфигурации, в которой объявлено приложение, — относительные пути внутри записи
приложения разрешаются относительно корня проекта, а не рабочего
каталога демона. Переопределять его вручную требуется редко.

## Рекомендуемая структура каталогов {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — скомпилированный артефакт
  - `ingest/`
- `infra/`
  - `nginx/` — конфигурации шлюза (используются в ecosystem.gateway)
- `package.json`
:::

## Антипаттерны {#anti-patterns}

- **Хранение секретов в `omnitron.config.ts`.** Этот файл попадает в
  систему контроля версий. Используйте `omnitron secret set` и считывайте значения через `process.env`
  внутри приложения.
- **Смешивание `bootstrap` и `script` в одном приложении.** Выберите один вариант:
  `bootstrap` для нового кода, `script` только для устаревших классических
  приложений.
- **Жёсткое задание номеров портов для разных стеков.** Используйте `portOffsets`, чтобы
  dev- и staging-окружения могли сосуществовать на одном хосте.
- **`instances > 1` без `topology.expose`.** Воркеры пула
  невидимы для соседних приложений без `expose`. Либо добавьте его, либо
  откажитесь от пула.
- **`critical: true` везде подряд.** В таком случае любой сбой остановит
  демона целиком. Оставляйте `critical` только для того приложения, отсутствие которого
  действительно делает развёртывание неработоспособным.
- **Ручное редактирование `config/default.json` для добавления инфраструктуры**
  вместо использования `OmnitronAppConfig`. Схема проходит
  валидацию — декларативный подход является правильным путём.

## Политика интерактивного SSH {#interactive-ssh-policy}

`IDaemonConfig.terminal` принимает `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` и `disconnectTimeoutMs` при программном создании или запуске демона (`DaemonStartOptions`). Этот параметр не считывается из `omnitron.config.ts`. См. [таблицу политик SSH и значения по умолчанию](./terminal.md#session-lifetime-and-limits).


## Экспорт файловых рабочих пространств {#file-workspace-exports}

Параметр `files` в `~/.omnitron/config.json` настраивает доступ администратора к файлам на каждом узле; это не настройка экосистемы проекта. Если параметр не указан, открывается доступ к файловой системе `/` в пределах прав демона в ОС. Укажите `enabled: false` или `roots: []`, чтобы отключить экспорт. Явный массив `roots` заменяет конфигурацию по умолчанию на записи вида `{ id, label, path, readOnly? }`. Примеры конфигурации и ограничения см. в разделе [Файловое рабочее пространство](./files.md#configure-access-per-node).

## См. также {#see-also}

- [Архитектура](./architecture.md) — чем управляют эти конфигурации
- [Демон](./daemon.md) — собственная конфигурация и жизненный цикл
- [Оркестратор](./orchestrator.md) — во что преобразуется `defineSystem`
  при запуске
- [Инфраструктура](./infrastructure.md) — подробный разбор `OmnitronAppConfig`
- [CLI](./cli.md) — команды, считывающие эту конфигурацию
