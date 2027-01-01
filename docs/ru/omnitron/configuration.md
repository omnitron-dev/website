---
sidebar_position: 7
id: "ru/omnitron/configuration"
slug: "/ru/docs/omnitron/configuration"
title: "Конфигурация"
description: "Все поля omnitron.config.ts, defineEcosystem() и defineSystem()."
locale: "ru"
canonicalId: "omnitron/configuration"
canonicalSha256: "9583dafb299a4363"
---

# Конфигурация {#configuration}

Один репозиторий — это один [проект со множеством стеков](./projects.md). Используйте корневую
конфигурацию для общих определений приложений; дополнительные конфигурации могут
добавлять именованные стеки без создания новых проектов.

Omnitron управляется двумя файлами:

| Файл | Назначение | Импорты |
| ---- | ---------- | ------- |
| `omnitron.config.ts` (корень репозитория) | **Экосистема** — какие приложения существуют, стеки, инфраструктура | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (на приложение) | **Система** — какие процессы запускает приложение | `defineSystem({ ... })` |

Конфигурация экосистемы экспортирует данные или фабрику как `default`; файл bootstrap экспортирует
определение системы. Загрузчик экосистемы проверяет выбранную директорию проекта на наличие
`omnitron.config.ts`, затем `.js`, затем `.mjs`. Конкретный файл можно указать явно с помощью
`loadEcosystemConfigFile`. Демон считывает bootstrap каждого приложения при запуске.

Проверено по `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts,
define-system.ts, defaults.ts).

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

Супервизор, мониторинг и логирование используют значения по умолчанию, если соответствующие разделы конфигурации не указаны.

### Фабрики и свежее чтение конфигурации {#factories-and-fresh-configuration-reads}

Асинхронная фабрика позволяет отделить входные параметры сборки от секретов времени выполнения:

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

`runtime` — фаза по умолчанию. Обычный сборщик релизов передаёт `release`;
ему не нужно считывать токен из примера. Выбранное в примере приложение
всё равно должно объявлять `bootstrap`, `script` или точную ссылку на релиз. Входные параметры сборки
и импортируемые регистрации участвуют в [допуске исходного кода](./releases.md).

При каждом чтении фактический файл и весь его нативный граф импортов вычисляются в новом
короткоживущем процессе. Изменение транзитивного импорта вступает в силу при следующей перезагрузке;
кэш ESM или CommonJS от предыдущего выбора не сохраняется. TypeScript,
`import.meta.url`, `createRequire`, рабочая директория вызывающего процесса и текущее
окружение сохраняют своё обычное поведение. Относительные пути приложений затем
привязываются к директории конфигурации; явно заданный абсолютный путь `cwd` сохраняется.

Фабрика возвращает обычные декларативные объекты, массивы и конечные примитивные значения.
Необязательные значения `undefined` сохраняются. Функции внутри результата, аксессоры,
экземпляры классов, циклические ссылки, значения `symbol` и `bigint` отклоняются, а не
удаляются или преобразуются молча. Исполняемые хуки жизненного цикла размещайте в `defineSystem`, а не в
результате работы фабрики экосистемы. Фабрика не должна запускать сервисы или рассчитывать на изменение
`process.env` контроллера: её процесс завершается после чтения. Конфигурация остаётся
доверенным исполняемым кодом с доступом к файловой системе и сети; такая изоляция управляет
актуальностью данных и временем жизни процесса, а не правами доступа.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

Параметр `EcosystemLoadOptions.timeoutMs` по умолчанию равен 60 секундам и принимает положительное значение
вплоть до десяти минут. Чтение определений и конфигурации экосистемы использует единый жизненный цикл дочернего процесса:
вызывающая сторона ожидает результат и завершение процесса, истечение таймаута принудительно завершает читающий процесс, а
отключение родительского процесса прерывает незавершённое асинхронное чтение. Вывод изолирован и
ограничен 1 МиБ; объём возвращаемых данных ограничен 16 МиБ. При сбоях сохраняются ограниченные по размеру
причина и первопричина ошибки с удалёнными учётными данными. Вывод при импорте не загрязняет JSON-вывод CLI.

### Поля верхнего уровня — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Поле           | Тип                                                        | Обязательно | По умолчанию                         |
| -------------- | ---------------------------------------------------------- | :---------: | ------------------------------------ |
| `project`      | `string`                                                   |             | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |      ✓      | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |             | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |             | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |             | порт `8080`, образ `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |      ✓      | one_for_one / 5 / 60 000 мс / expo   |
| `monitoring`   | `{ healthCheck, metrics }`                                 |      ✓      | 15 с / 5 с                           |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |      ✓      | info / 50 МБ / 10 / true / 14 дней   |

`StackName` имеет тип `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Каждый элемент в `apps[]`:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   ReleaseArtifactReference; // { readonly release: string; readonly manifestSha256: string; readonly app: string }
  releaseEntry?:  string;      // compiled entry path inside an installed release artifact
  requestOnlyEntry?: string;   // compiled request-only entry for shifted-port migration verification
  releaseRoot?:   string;      // physical root directory marking an installed release boundary
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy; // supports afterExhaustion: 'manual' | 'retry'
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  staticCheckoutFiles?: string[]; // exact cwd-relative tracked static browser assets on classic watch:false apps eligible for sdk reattest
  readiness?:     AppReadinessConfig;
}
```

| Поле            | Назначение                                                                |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | Уникальный идентификатор приложения — используется в каждой команде CLI   |
| `bootstrap`     | Путь к исходному или скомпилированному bootstrap-файлу относительно `cwd` или абсолютный |
| `script`        | Путь к классическому `main.ts` (устаревшие однопроцессные приложения)     |
| `enabled`       | Значение `false` пропускает приложение при выполнении `startAll`          |
| `critical`      | Падение сверх лимита `maxRestarts` останавливает сам **демон**            |
| `dependsOn`     | Ожидать отчёта о работоспособности от перечисленных приложений перед запуском этого |
| `env`           | Переменные окружения уровня приложения, объединяемые поверх окружения процесса |
| `cwd`           | Базовая директория для относительных путей; автоматически привязывается к директории конфигурации |
| `restartPolicy` | Переопределение политики `supervision` экосистемы для конкретного приложения (включая `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) для импорта верифицированного релизного артефакта-поставщика |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Скомпилированная точка входа, точка входа для проверки только по запросу и установленный корень изоляции для приложений на базе релизов |
| `startupTimeout`| Максимальное время ожидания рукопожатия готовности в мс до признания запуска неудачным (по умолчанию: `60_000` мс для дочерних процессов с bootstrap, `30_000` мс для классических приложений со `script`) |
| `watch`         | Отслеживание файлов в режиме разработки: строка=директория; полная конфигурация; или `false` |
| `staticCheckoutFiles` | Точные отслеживаемые статические файлы браузера относительно `cwd` (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) в классических приложениях с `watch: false`, подходящие для `omnitron sdk reattest` только по рабочей копии |

Запись экосистемы описывает одно приложение. Задавайте количество реплик в
отдельных записях процессов `defineSystem` с помощью `processes[].instances`; классическая
запись `script` запускает один процесс. Переопределение `instances` на уровне всего приложения
отсутствует. Множитель, отличный от единицы, в существующей конфигурации отклоняется до
изменений жизненного цикла вместо того, чтобы молча запускать меньше процессов, чем запрошено.
Масштабирование пула во время выполнения выполняется командой `omnitron scale <app> <count> --process <pool>` и не
перезаписывает объявленную топологию.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` содержит от 1 до 16 проверок с уникальными именами. `intervalMs` (от 1 до 300 секунд,
по умолчанию 5 секунд) ограничивает повторное использование результата; `timeoutMs` (от 100 мс до 10 секунд, по умолчанию
3 секунды) задаёт лимит времени для каждой HTTP-проверки. HTTP-пробы объявляют `url`, необязательный успешный статус
`expectedStatus` и необязательное поле `expect` с 1–16 точными скалярными полями JSON.
Одна heartbeat-проба на классическое приложение объявляет `file` относительно `cwd`
и `maxAgeMs` (от 1 секунды до 24 часов). Объединяйте несколько предметных проверок в этом отчёте.
Приложения с bootstrap сообщают о выполненной работе через `hooks.onHealthCheck`.
См. [примеры проверок готовности и heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Наблюдатель файловой системы сравнивает полные сегменты пути: `['test']` исключает каталог тестов; `['test/**']` не является glob-шаблоном и не соответствует ни одному сегменту. Значения по умолчанию включают `node_modules`, `dist`, `.git` и каталоги с тестами. Изменения исходного кода начальной загрузки используют граф импортов компилятора, включая библиотеки рабочей области. Подробнее об обоих режимах наблюдателя см. в [рецепте разработки](./recipes.md).

Наблюдение (watch) является политикой приложения в рамках общего владельца. Установленные релизы исключаются как из наблюдателей, так и из компиляции исходников, даже если другие приложения работают в режиме разработки. Их параметр `releaseRoot` обозначает границу установленного исполнения; квитанции запуска и проверки целостности по-прежнему подтверждают подлинность его файлов. Не добавляйте `releaseRoot` в запись исходного кода для обхода допуска релиза.

`watch: false` подавляет автоматическую пересборку и перезапуск для записи исходного кода; явный перезапуск по-прежнему компилирует её текущие исходники TypeScript. Отключение наблюдения ожидает завершения работы наблюдателя и отменяет поставленные в очередь автоматические перезапуски. Повторное включение применяет изменения, сделанные во время отключения, без необходимости вносить новую правку.

Если приложение явно переопределяется в момент, когда перезапуск уже останавливает его, более ранний запрос на перезапуск отменяется, включая идентичное переопределение. Приложение остаётся остановленным с его текущим определением; проверьте его и запустите явно. Отключение только глобального наблюдения позволяет уже допущенному перезапуску завершиться, если определение приложения не изменилось.

Остановка и возобновление установленного стека сохраняют его верифицированный релиз независимо от этой политики наблюдения. Эти гарантии требуют обновлённого владельца исполнения; обновление одного лишь контроллера не может изменить наблюдатель, уже загруженный в более старом владельце.

### `IStackConfig` {#istackconfig}

Стек задаёт область действия окружения внутри проекта. Загрузка и автоматическое восстановление допускают включённые стеки независимо друг от друга: доступность локального Docker не блокирует удалённое подключение или стеки, использующие внешнюю инфраструктуру. Ошибки провижининга остаются привязанными к затронутому стеку, который повторяет попытки с собственной экспоненциальной задержкой от одной до пятнадцати минут. Работающие и деградировавшие стеки остаются под супервизией приложений; восстановление не перезапускает их целиком.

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
  capacity?:          StackCapacity; // opt-in shared traffic & replica reserve budget
  release?:           StackReleaseRequirements;
}
```

| Поле | Эффект |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type` | `local` — один хост; `remote` — один удалённый хост; `cluster` — многоузловая конфигурация |
| `infrastructureOwnership` | `stack` (по умолчанию) владеет провижинингом и миграциями; `controller` — сгенерированное распределение узла без владения; `external` — использует явно настроенные существующие сервисы |
| `managedOrigin` | Обязательная привязка исходного проекта и стека для распределений `controller`; никогда не выводится из базового имени проекта |
| `watch` | По умолчанию `true` для управляемых исходных приложений; при необходимости отключайте явно |
| `nodes` | Для `remote`/`cluster`: список участников `IStackNode` |
| `infrastructure` | Переопределение `infrastructure` экосистемы на уровне стека |
| `settings` | Префикс контейнеров, смещения портов, переменные окружения, уровень логирования |
| `apps` | `'all'` или явный список — какие приложения экосистемы запускаются в этом стеке |
| `portRange` | Автоматическое выделение портов для сервисов стека в этом диапазоне |
| `serviceOverrides`| Переопределение объявленной инфраструктуры для отдельного сервиса (указание на внешний хост и т. д.) |
| `capacity` | Опциональный `StackCapacity` (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, опциональный `monthlyCostPerHost`), используемый в `omnitron topology capacity` и при допуске паузы скользящего развёртывания |
| `release` | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Локальные для получателя указатели установленного верифицированного релиза (никогда не передаются по RPC передачи управления) |

Режимы без владения применяются только к локальным распределениям приложений. Они сохраняют явные настройки подключения приложений, отклоняют объявления инфраструктуры уровня стека и `serviceOverrides`, а также игнорируют значения инфраструктуры экосистемы по умолчанию, которые могут принадлежать другим стекам. Обнаружение требований не даёт узлу полномочий создавать замещающие сервисы или запускать их миграции. См. [владение инфраструктурой](./infrastructure.md#infrastructure-ownership).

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

Каждый удалённый узел запускает собственный демон omnitron (обычно в роли **slave**). Главный демон (master) координирует репликацию состояния через сервис `OmnitronSync`.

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

Смещения портов позволяют запускать стеки `dev` и `staging` рядом на одном и том же хосте:

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — политика перезапусков {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| Стратегия | Поведение |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one` | Перезапустить только упавшее приложение; остальные продолжают работу |
| `one_for_all` | Перезапустить все приложения при падении одного (атомарный перезапуск стека) |
| `rest_for_one` | Перезапустить упавшее приложение и каждое приложение, запущенное после него (каскадное исправление) |

Значения по умолчанию: `one_for_one` / `5` перезапусков / окно `60 000` мс / экспоненциальная задержка `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Поле | Эффект |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval` | Частота запуска проверок работоспособности (по умолчанию 15 с) |
| `healthCheck.timeout` | Таймаут одной проверки (по умолчанию 5 с) |
| `metrics.interval` | Периодичность снятия метрик (по умолчанию 5 с) |
| `metrics.historyMaxAge` | Срок хранения постоянной истории (по умолчанию `7d`); Titan валидирует длительность |
| `metrics.retention` | Устаревший числовой параметр; не управляет постоянным хранилищем |
| `alertSink` | Опциональный целевой получатель Netron `{ app, service, method, host? }` для оповещений демона |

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

`maxSize` и `maxFiles` ограничивают ротируемые **файлы** на диске. `databaseRetentionDays` ограничивает **таблицу** — это другое хранилище с другим режимом отказа, и до появления этого параметра таблица не имела никаких ограничений: хост разработки достигал 13 ГБ в `logs`. Две недели — достаточно долгий срок, чтобы расследовать инцидент, произошедший на выходных, и достаточно короткий, чтобы таблица перестала быть самым крупным объектом на диске.

Политика хранения удаляет строки, но не сжимает файл. Postgres сохраняет освободившиеся страницы внутри таблицы и использует их повторно, поэтому разросшаяся таблица остаётся большой на диске — `doctor` сообщает об этом отдельно как `db.bloated` и рекомендует вернуть место с помощью `VACUUM FULL` или `pg_repack`. Если таблица `logs` намного больше, чем количество живых строк в ней, это означает, что политика хранения работает, а место просто не возвращается системе.

Демон **отключает** политику хранения, когда этот ключ отсутствует в получаемой им конфигурации — неверное значение по умолчанию, выбранное внутри сборщика, удалило бы историю, которую никто не просил удалять. Конфигурации, загруженные обычным способом, содержат указанное выше значение по умолчанию; собранные вручную — нет.

Переопределения для отдельных приложений находятся в `IAppDefinition.observability.logging` (см. `defineSystem` ниже).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

При наличии настройки Omnitron развёртывает контейнер шлюза OpenResty/Lua для каждого стека — обратный прокси, режим обслуживания (управляемый из Redis), ограничение частоты запросов и будущую PoW-капчу.

## `defineSystem(definition)` — файл `bootstrap.ts` для каждого приложения {#definesystemdefinition--per-app-bootstrapts}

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

| Поле             | Тип                                                                                                                                      | Обязательно |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | :---------: |
| `name`           | `string`                                                                                                                                 |      ✓      |
| `version`        | `string`                                                                                                                                 |      ✓      |
| `processes`      | `IProcessEntry[]` — должно содержать ≥ 1 элемента                                                                                        |      ✓      |
| `requires`       | `IAppRequirements` *(устарело; используйте `omnitronConfig.infrastructure` в `config/default.json`)*                                     |             |
| `auth`           | Менеджер аутентификации / конфигурация JWT на уровне приложения                                                                          |             |
| `config`         | `{ sources?, envPrefix? }`                                                                                                               |             |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                             |             |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                                   |             |
| `omnitronConfig` | `OmnitronAppConfig` — декларативная инфраструктура (база данных, Redis, S3, пользовательские сервисы)                                    |             |
| `env`            | `Record<string, string>`                                                                                                                 |             |
| `cwd`            | `string`                                                                                                                                 |             |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                       |             |

### `IProcessEntry` — основа `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Каждая запись превращается ровно в один форк (или пул из N форков, если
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
  startupTimeout?: number;     // default 60_000 for bootstrap children (30_000 for classic script apps)
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  activation?:     'after-ready'; // defers activation via hooks.prepare until all workers & probes pass (single-instance only)
  hooks?:          /* same shape as IAppDefinition.hooks, plus prepare?: (app, signal) => Promise<PreparedOperation> */;
  observability?:  { metrics?, logging? };
}
```

#### Топология — межпроцессная сервисная сеть {#topology--cross-process-service-mesh}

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
  приложения. Пулы используют диспетчеризацию с балансировкой нагрузки; синглтоны
  следуют за своим текущим дочерним процессом.
- `access: [...]` — список имён сервисов Netron, которые требуются этому
  процессу. На этапе начальной загрузки прокси внедряются в DI под токеном
  `createToken('topology:{ServiceName}')`.

Имена сервисов разрешаются в пределах одного запуска приложения. Одинаковые имена
в другом проекте или стеке независимы; дублирующиеся провайдеры внутри одного
приложения приводят к сбою запуска. См. [изоляцию сервисов приложения](./topology.md#application-service-isolation).

`access` объявляет внедряемые прокси соседних процессов. Процессы в одном
приложении разделяют его приватное пространство имён сервисов. Это не создаёт
изоляции на уровне ОС или авторизации по отдельным методам между такими процессами.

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
по этим протоколам из данного конкретного процесса.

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

Стратегия `auto` использует автомасштабировщик `titan-pm` — оркестратор
добавляет или удаляет воркеры в соответствии с целевыми показателями. Стратегия
`fixed` сохраняет объявленное количество `instances` независимо от нагрузки.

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

`auth: false` явно отключает аутентификацию; если поле опущено, наследуется
настройка аутентификации приложения.

### `OmnitronAppConfig` — декларативная инфраструктура (файл `config/default.json` для каждого приложения) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Находится в `config/default.json` под ключом `omnitron` (не в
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

| Поле              | Тип                                                                                                                                                |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` не читается; каждое приложение получает собственную базу данных в общем контейнере PostgreSQL стека) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` не читается; каждое приложение разделяет общий контейнер Redis стека с назначенным индексом БД) |
| `s3`              | `boolean \| { bucket?, quota? }`                                                                                                                   |
| `services`        | `{ discovery?, notifications?, pricing? }`                                                                                                         |
| `infrastructure`  | `Record<string, IServiceRequirement>` — пользовательские контейнеры                                                                                |

`services` включает общие возможности, которые демон подключает за вас, а не
инфраструктуру, которую он разворачивает:

| Флаг | Что подключает |
| ---- | -------------- |
| `discovery` | Регистрирует приложение в системе обнаружения сервисов |
| `notifications` | Подключает приложение к базе данных Redis для уведомлений |
| `pricing` | Внедряет `pricingRedis` — хост, порт, пароль и **собственный индекс базы данных Redis приложения pricing** — чтобы это приложение могло читать данные о ценах напрямую у источника вместо запросов по RPC |

О флаге `pricing` стоит знать отдельно: по задумке он работает между приложениями,
индекс базы данных выделяется демоном, а не задаётся вами вручную, и ничто другое
не даёт приложению подключение к Redis другого приложения.

Omnitron считывает эти параметры, разворачивает недостающую инфраструктуру и
внедряет разрешённые переменные окружения (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) в приложение при запуске. Приложение никогда не зашивает адреса
инфраструктуры в код.

→ Полный справочник: [Инфраструктура](./infrastructure.md).

### Хуки жизненного цикла {#lifecycle-hooks}

Поля `hooks` на уровне приложения и на уровне процесса имеют одинаковую структуру:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  prepare?:      (app: any, signal: AbortSignal) => Promise<PreparedOperation>; // required when activation: 'after-ready'
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

Хуки на уровне процесса переопределяют хуки уровня приложения. Используйте `beforeStart`
для базовой проверки корректности схемы, `prepare` (с `activation: 'after-ready'` для процессов
с одним экземпляром вместо `afterStart`), чтобы открывать активацию только после подтверждённой
готовности воркера и проб (когда любой процесс объявляет `activation`, значение по умолчанию для
`shutdown.timeout` становится `15_000` мс / `PREPARED_SHUTDOWN_MS`), `afterStart` для прогрева
кэша, `onHealthCheck` для передачи пользовательских проверок в пробу состояния. Возвращайте
именованные `checks` с информативными значениями `message`: произвольные поля вроде `details` не
входят в контракт состояния процесса. Демон сохраняет имена проверок и сообщения как для CLI,
так и для Консоли. См. [готовность домена](./diagnostics.md#domain-readiness).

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

Пользовательские маршруты работают на том же HTTP-транспорте наряду с сервисами,
опубликованными через Netron.

## Конфигурация демона — `IDaemonConfig` (не конфигурация проекта) {#daemon-config--idaemonconfig-not-project-config}

Собственная конфигурация демона — пути, порты, роль, кластер, секреты,
монитор состояния — **не** находится в `omnitron.config.ts`. Значения по умолчанию
встроены в код (см. [Демон / конфигурация по умолчанию](./daemon.md#daemon-configuration)).
Поддерживаемые политики экземпляра сохраняются в `~/.omnitron/config.json` (или в выбранном
каталоге `OMNITRON_HOME`). Флаги CLI и переменные окружения переопределяют только те параметры,
которые они явно предоставляют. Это параметры запуска, а не изменения на лету.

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
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

Три дополнительных параметра уровня экземпляра хранятся в `SavedDaemonConfig`
(`~/.omnitron/config.json`), а не в самом `IDaemonConfig`: `webapp?: boolean`
(запускать ли сервер Консоли автоматически), `releaseStore?: ReleaseStoreConfig`
(S3-совместимое хранилище артефактов `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`)
и `storageRoots?: StorageRootPolicy` (локальные для экземпляра идентификаторы файловых систем,
сохраняемые командой `omnitron storage roots`, которые изначально можно задать через
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` и `OMNITRON_STORAGE_SCRATCH_ROOT`,
и которые никогда не объединяются с настройками демона, доступными по RPC).

### Политика резервного копирования баз данных {#database-backup-policy}

Добавьте это поле в существующий файл `config.json` демона, сохранив его остальные
параметры и приватные права доступа к файлу:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Значение представляет собой положительное целое число в миллисекундах, не более
`86400000` (24 часа). Если параметр опущен, выбирается значение 30 минут. Тот же лимит
времени распространяется на каждый локальный или Docker-дамп и восстановление PostgreSQL,
включая потоки, сжатие и надёжную публикацию файла. При некорректных значениях запуск
отклоняется ещё до того, как станут доступны RPC и расписания резервного копирования.
Передача объектов S3 и архивы Tor этот параметр не используют.

Применяйте изменённую политику через плановый перезапуск или проверенную
[замену бэкенда](./backend-handoff.md). Текущее действующее значение `databaseTimeoutMs`
и последний запуск по расписанию можно прочитать командой
`omnitron backup schedules --json`. Ограничение времени включает в себя время, затраченное
на запись растущего архива. При истечении времени диагностика сообщает этап и количество
обработанных байтов архива. Для дампа в формате gzip этот счётчик учитывает сжатые байты.
PostgreSQL сообщает о прогрессе передачи несжатых данных отдельно. При увеличении лимита
времени убедитесь, что в хранилище достаточно места для всего архива. SQL-команды, применённые
до истечения таймаута восстановления, могут остаться в базе данных. См. [резервное копирование и восстановление](./cli.md#backups).

#### Исключение локальных баз данных из плановых дампов {#scheduled-database-exclusions}

В версии 0.4.13 в файл `config.json` демона добавлен параметр
`backups.scheduledDatabaseExclusions`. Задайте в нём список точных целей вида
`project/stack/database`. Запись формата `project/stack` охватывает каждую базу данных
PostgreSQL в этом стеке на данном хосте. Например, разработчик может исключить
воспроизводимый кэш и временное окружение, в то время как существующее почасовое
расписание продолжит защищать остальные базы данных.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Если список опущен или пуст, включаются все подходящие базы данных. Демон применяет
эту политику при запуске к плановым проходам `all`, `full` и копированию отдельных баз данных.
Резервные копии плоскости управления, состояния демона и других ресурсов сохраняют свою
обычную область действия. После проверенного перезапуска или замены бэкенда команда
`omnitron backup schedules --json` показывает загруженные исключения, охваченные ими
доступные базы данных и исключения, зафиксированные при каждом проходе. Ручное резервное
копирование и восстановление по-прежнему используют зафиксированный источник базы данных.
Плановая ротация сохраняет архивы, относящиеся к исключённой базе данных. Она также сохраняет
более старые архивы, если их зафиксированный источник может соответствовать исключению.
Для остальных баз данных сохраняется обычная ротация.

## DTO времени выполнения (возвращаемые по RPC) {#runtime-dtos-returned-by-rpc}

Эти структуры появляются в JSON-выводе команды `omnitron status` и в данных
веб-приложения.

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
  workspace?: string;
  release?:   unknown;
  generation?: string;
  watch?:      SourceWatchReading;   // build state, attempt, accepted & sanitized issue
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
  daemonMemory?: number;
  appsMemory?:   number;
  execution?:   unknown;
  build?:       unknown;
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

Определены в `src/config/types.ts` — за точными структурами полей обращайтесь
туда (`AggregatedHealthDto.apps[name]` также включает необязательное поле `observedAt`).
CLI и веб-приложение используют их напрямую через типизированный `DaemonClient`.

## Валидация {#validation}

`defineSystem()` выполняет синхронную валидацию при загрузке модуля с помощью `validateProcessTopology`
(функция также экспортируется из `@omnitron-dev/omnitron` и `@omnitron-dev/omnitron/config`):

| Проверка | Исключение |
| --------------------------------------------- | ----------------------------------------------- |
| `name` отсутствует или не является строкой | `DefineSystemError` |
| `processes` пуст | `DefineSystemError('At least one process must be defined')` |
| Непростые или неперечислимые дескрипторы процессов | `DefineSystemError` (`validateProcessTopology`) |
| Процесс без `name` | `DefineSystemError('Every process must have a name')` |
| Процесс без `module` | `DefineSystemError('Process X must have a module path')` |
| Дублирующееся имя процесса | `DefineSystemError('Duplicate process name X')` |
| HTTP-порт не является целым числом в диапазоне 1–65535 | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket-порт не является целым числом в диапазоне 1–65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Фиксированный HTTP/WS-порт при `instances > 1` или пересекающиеся адреса привязки (`0.0.0.0`, `[::]`, канонизированный IPv6) | `DefineSystemError` (`validateProcessTopology`) |
| Некорректные границы автомасштабирования (должно выполняться `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` при `instances > 1`, отсутствии `hooks.prepare` или в сочетании с `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` у процесса без HTTP/WS-порта или с несериализуемой политикой | `DefineSystemError` (`validateRateLimits`) |

Некорректные конфигурации приводят к ошибке на этапе `import('bootstrap.js')` — демон
выводит ошибку и помечает приложение статусом `errored`.

## Поведение загрузчика {#loader-behaviour}

Функция `loadEcosystemConfig(cwd)` в `loader.ts` ищет `omnitron.config.ts`,
`omnitron.config.js` и `omnitron.config.mjs` **непосредственно внутри `cwd`** — она
не поднимается по родительским каталогам. При запуске `omnitron up` поиск выполняется в следующем порядке:

1. Явно указанный `--config <path>`.
2. Явно указанный `--project <name>` в реестре проектов.
3. Зарегистрированный проект, соответствующий `cwd` (`omnitron.config.ts` непосредственно в `cwd`).
4. Первый зарегистрированный проект, затем `loadEcosystemConfig(cwd)`.

Пользовательские стеки, сохранённые в `omnitron.stacks.json` в каталоге проекта,
объединяются с приоритетом в пользу объявлений из `omnitron.config.ts` (при совпадении имён `config.stacks` имеет приоритет). Пакет `@omnitron-dev/omnitron/config` также экспортирует
`createOmnitronConfigSchema(z)` (Zod-валидатор для блока `omnitron` в
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` и `DAEMON_SERVICE_ID`.

Поле `cwd` в `IEcosystemAppEntry` автоматически заполняется каталогом
конфига, в котором объявлено приложение — относительные пути внутри записи
приложения разрешаются относительно корня проекта, а не рабочего каталога
демона. Ручное переопределение требуется редко.

## Рекомендуемая структура {#recommended-layout}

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
  - `nginx/` — конфигурации шлюза (на них ссылается ecosystem.gateway)
- `package.json`
:::

## Антипаттерны {#anti-patterns}

- **Размещение секретов в `omnitron.config.ts`.** Этот файл
  фиксируется в системе контроля версий. Используйте `omnitron secret set` и считывайте значения через `process.env`
  внутри приложения.
- **Смешивание `bootstrap` и `script` в одном приложении.** Выберите что-то одно:
  `bootstrap` для нового кода, `script` только для устаревших классических
  приложений.
- **Жёсткое задание номеров портов для разных стеков.** Используйте `portOffsets`, чтобы
  dev и staging могли сосуществовать на одном хосте.
- **`instances > 1` без `topology.expose`.** Воркеры пула
  не видны соседним процессам без `expose`. Либо добавьте его, либо
  откажитесь от пула.
- **`critical: true` повсюду.** В этом случае любой сбой останавливает
  демона. Оставляйте `critical` только для одного приложения, отсутствие которого
  действительно делает развёртывание неработоспособным.
- **Ручное редактирование `config/default.json` для добавления инфраструктуры**
  вместо использования `OmnitronAppConfig`. Схема проходит
  валидацию — декларативный подход является правильным путём.

## Политика интерактивного SSH {#interactive-ssh-policy}

`IDaemonConfig.terminal` принимает параметры `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` и `disconnectTimeoutMs` при программном создании или запуске демона (`DaemonStartOptions`). Эти параметры не считываются из `omnitron.config.ts`. См. [таблицу политик SSH и значения по умолчанию](./terminal.md#session-lifetime-and-limits).


## Экспорт файлового рабочего пространства {#file-workspace-exports}

Раздел `files` в `~/.omnitron/config.json` настраивает доступ администратора к файлам на уровне каждого узла; это не параметр экосистемы проекта. Если он не задан, открывается доступ к файловой системе `/` в пределах прав ОС для демона. Установите `enabled: false` или `roots: []`, чтобы отключить экспорт. Явно заданный массив `roots` заменяет значение по умолчанию записями `{ id, label, path, readOnly? }`. Примеры конфигурации и ограничения см. в разделе [Файловое рабочее пространство](./files.md#configure-access-per-node).

## См. также {#see-also}

- [Архитектура](./architecture.md) — чем управляют эти конфигурации
- [Демон](./daemon.md) — собственная конфигурация и жизненный цикл
- [Оркестратор](./orchestrator.md) — во что превращается `defineSystem`
  при запуске
- [Инфраструктура](./infrastructure.md) — подробный разбор `OmnitronAppConfig`
- [CLI](./cli.md) — команды, которые считывают эту конфигурацию
