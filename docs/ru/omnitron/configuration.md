---
sidebar_position: 7
id: "ru/omnitron/configuration"
slug: "/ru/docs/omnitron/configuration"
title: "Конфигурация"
description: "Каждое поле omnitron.config.ts, defineEcosystem(), defineSystem()."
locale: "ru"
canonicalId: "omnitron/configuration"
canonicalSha256: "cb817ef99f9a8814"
---

# Конфигурация {#configuration}

Один репозиторий соответствует одному [проекту с несколькими стеками](./projects.md). Используйте корневую конфигурацию для общих определений приложений; дополнительные конфигурации могут добавлять именованные стеки без создания дополнительных проектов.

Управление Omnitron осуществляется двумя файлами:

| Файл | Назначение | Импортирует |
| ---- | ---------- | ----------- |
| `omnitron.config.ts` (корень репозитория) | **Экосистема** — какие приложения существуют, стеки, инфраструктура | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (для каждого приложения) | **Система** — какие процессы запускает приложение | `defineSystem({ ... })` |

Файл экосистемы экспортирует данные или фабрику как `default`; файл bootstrap экспортирует определение системы. Загрузчик экосистемы проверяет выбранный каталог проекта на наличие `omnitron.config.ts`, затем `.js`, затем `.mjs`. Конкретный файл можно указать явно с помощью `loadEcosystemConfigFile`. Демон считывает файл bootstrap каждого приложения при запуске.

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

Если разделы конфигурации для супервизора, мониторинга и логирования опущены, используются их значения по умолчанию.

### Фабрики и актуальное чтение конфигурации {#factories-and-fresh-configuration-reads}

Асинхронная фабрика позволяет отделить входные данные сборки от секретов среды выполнения:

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

`runtime` — это фаза по умолчанию. Обычный сборщик релизов передаёт `release`; ему не нужно считывать токен из примера. Выбранное в примере приложение всё равно должно объявлять bootstrap, скрипт или точную ссылку на релиз. Входные данные сборки и импортируемые регистрации участвуют в [допуске исходного кода](./releases.md).

При каждом чтении фактический файл и весь его нативный граф импортов вычисляются в новом короткоживущем процессе. Изменение транзитивного импорта вступает в силу при следующей перезагрузке; кэш ESM или CommonJS от предыдущей выборки не сохраняется. TypeScript, `import.meta.url`, `createRequire`, рабочий каталог вызывающего процесса и текущее окружение сохраняют своё обычное поведение. Относительные пути приложений затем привязываются к каталогу конфигурации; явно заданный абсолютный `cwd` сохраняется.

Фабрика возвращает простые декларативные объекты, массивы и конечные примитивные значения. Необязательные значения `undefined` сохраняются. Функции внутри результата, аксессоры, экземпляры классов, циклические ссылки, символы (`symbol`) и значения `bigint` отклоняются, а не удаляются или преобразуются незаметно. Исполняемые хуки жизненного цикла следует размещать в `defineSystem`, а не в результате фабрики экосистемы. Фабрика не должна запускать сервисы или рассчитывать на изменение `process.env` контроллера: её процесс завершается сразу после чтения. Конфигурация остаётся доверенным исполняемым кодом с доступом к файловой системе и сети; эта изоляция управляет актуальностью данных и временем жизни процесса, а не правами доступа.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

По умолчанию `EcosystemLoadOptions.timeoutMs` равен 60 секундам и принимает положительное значение до десяти минут. Чтение определений и чтение экосистемы используют одинаковый жизненный цикл дочернего процесса: вызывающая сторона ожидает результата и завершения процесса, истечение таймаута принудительно завершает процесс чтения, а отключение родительского процесса прерывает ожидающее асинхронное чтение. Вывод является приватным и ограничен 1 МиБ; объём возвращаемых данных ограничен 16 МиБ. При ошибках сохраняются ограниченные по размеру причина и первопричина с удалёнными учётными данными. Вывод во время импорта не загрязняет JSON-вывод CLI.

### Поля верхнего уровня — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Поле           | Тип                                                        | Обязательно | По умолчанию                         |
| -------------- | ---------------------------------------------------------- | :---------: | ------------------------------------ |
| `project`      | `string`                                                   |             | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |      ✓      | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |             | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |             | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |             | порт `8080`, образ `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |             | one_for_one / 5 / 60 000 мс / expo (необязательно в `defineEcosystem`, заполняется в разрешённом `IEcosystemConfig`) |
| `monitoring`   | `{ healthCheck, metrics }`                                 |             | 15 с / 5 с (необязательно в `defineEcosystem`, заполняется в разрешённом `IEcosystemConfig`) |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |             | info / 50 МБ / 10 / true / 14 дней (необязательно в `defineEcosystem`, заполняется в разрешённом `IEcosystemConfig`) |

`StackName` — это `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Каждая запись в `apps[]`:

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
| `bootstrap`     | Путь к исходному или скомпилированному файлу bootstrap (относительно `cwd` или абсолютный) |
| `script`        | Путь к классическому `main.ts` (устаревшие однопроцессные приложения)     |
| `enabled`       | `false` пропускает приложение при выполнении `startAll`                   |
| `critical`      | Аварийное завершение сверх `maxRestarts` останавливает **демон**          |
| `dependsOn`     | Ожидать перехода указанных приложений в состояние `healthy` перед запуском текущего |
| `env`           | Переменные окружения уровня приложения, накладываемые поверх окружения процесса |
| `cwd`           | Базовый каталог для относительных путей; автоматически устанавливается в каталог конфигурации |
| `restartPolicy` | Переопределение параметров `supervision` экосистемы для конкретного приложения (включая `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) для импорта проверенного релизного артефакта производителя |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Скомпилированная точка входа, точка входа для проверки только запросов и корневой каталог установленной границы для релизных приложений |
| `startupTimeout`| Максимальное время (в мс) ожидания сигнала готовности до признания запуска неудачным (по умолчанию: `60_000` мс для дочерних процессов с bootstrap, `30_000` мс для классических приложений со `script`) |
| `watch`         | Отслеживание файлов в режиме разработки: строка = каталог; полная конфигурация; или `false` |
| `staticCheckoutFiles` | Точные отслеживаемые статические браузерные ресурсы относительно `cwd` (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) для классических приложений с `watch: false`, допускающих повторную аттестацию только по чекауту через `omnitron sdk reattest` |

Запись в экосистеме описывает одно приложение. Количество реплик задаётся для отдельных записей процессов в `defineSystem` с помощью `processes[].instances`; классическая запись `script` запускает один процесс. Переопределения `instances` на уровне всего приложения не существует. Неединичный множитель в существующей конфигурации отклоняется до начала изменений жизненного цикла вместо того, чтобы незаметно запускать меньше процессов, чем запрошено. Изменение размера пула во время выполнения осуществляется командой `omnitron scale <app> <count> --process <pool>` и не перезаписывает объявленную топологию.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` содержит от 1 до 16 проверок с уникальными именами. `intervalMs` (1–300 секунд, по умолчанию 5 секунд) ограничивает повторное использование результата; `timeoutMs` (100 мс–10 секунд, по умолчанию 3 секунды) ограничивает каждую HTTP-проверку. HTTP-пробы объявляют `url`, необязательный код успешного ответа `expectedStatus` и необязательное поле `expect` с 1–16 точными скалярными JSON-полями. Одна проба пульса (heartbeat) для классического приложения объявляет `file` относительно `cwd` и `maxAgeMs` (1 секунда–24 часа). Объединяйте несколько доменных проверок в одном таком отчёте. Приложения с bootstrap сообщают о выполненной работе через `hooks.onHealthCheck`. См. [примеры проверок готовности и пульса](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Наблюдатель файловой системы сравнивает полные сегменты пути: `['test']` исключает каталог `test`; `['test/**']` не является glob-шаблоном и не совпадает ни с одним сегментом. Значения по умолчанию включают `node_modules`, `dist`, `.git` и каталоги с тестами. Отслеживание изменений исходного кода начальной загрузки использует граф импортов компилятора, включая библиотеки рабочей области. Подробнее об обоих режимах наблюдателя см. в разделе [рецепт для разработки](./recipes.md).

Watch — это политика приложения в рамках общего владельца. Установленные релизы исключаются как из наблюдателей, так и из компиляции исходного кода, даже если другие приложения используют режим разработки. Их свойство `releaseRoot` отмечает границу установленного выполнения; квитанции запуска и проверки целостности по-прежнему подтверждают подлинность их файлов. Не добавляйте `releaseRoot` к записи исходного кода, чтобы обойти допуск релиза.

`watch: false` подавляет автоматическую пересборку и перезапуск для записи исходного кода; явный перезапуск при этом всё равно компилирует её текущие исходники TypeScript. Отключение наблюдения ожидает завершения работы наблюдателя и отменяет поставленные в очередь автоматические перезапуски. Повторное включение согласовывает изменения, сделанные во время отключения, без необходимости дополнительного редактирования.

Если приложение явно переопределяется, пока перезапуск уже останавливает его, предыдущий запрос на перезапуск отменяется, включая идентичное переопределение. Приложение остаётся остановленным с его текущим определением; проверьте его и запустите явно. Отключение только глобального наблюдения позволяет уже принятому перезапуску завершиться, если определение приложения не изменилось.

Остановка и возобновление установленного стека сохраняет его проверенный релиз независимо от этой политики наблюдения. Эти гарантии требуют обновлённого владельца выполнения; обновление только контроллера не может изменить наблюдатель, уже загруженный в более старом владельце.

### `IStackConfig` {#istackconfig}

Стек задаёт область окружения внутри проекта. Начальная загрузка и автоматическое восстановление допускают включённые стеки независимо: доступность локального Docker не блокирует удалённое подключение или стеки, использующие внешнюю инфраструктуру. Ошибки развёртывания остаются привязанными к затронутому стеку, который повторяет попытки с собственной экспоненциальной задержкой от одной до пятнадцати минут. Работающие и деградировавшие стеки остаются под супервизией приложений; восстановление не перезапускает их целиком.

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

| Поле              | Действие                                                                            |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — один хост; `remote` — один удалённый хост; `cluster` — мультиузловой       |
| `infrastructureOwnership` | `stack` (по умолчанию) владеет развёртыванием и миграциями; `controller` — генерируемое невладеющее выделение узла; `external` использует явно настроенные существующие сервисы |
| `managedOrigin`   | Обязательная привязка к исходному проекту/стеку для выделений `controller`; никогда не выводится из базового имени проекта |
| `watch`           | По умолчанию `true` для управляемых приложений из исходников; отключайте явно при необходимости |
| `nodes`           | Для `remote`/`cluster`: список участников `IStackNode`                              |
| `infrastructure`  | Переопределение `infrastructure` экосистемы на уровне стека                         |
| `settings`        | Префикс контейнеров, смещения портов, переменные окружения, уровень логирования      |
| `apps`            | `'all'` или явный список — какие приложения экосистемы запускаются в этом стеке     |
| `portRange`       | Автоматическое выделение портов для сервисов стека в этом диапазоне                 |
| `serviceOverrides`| Переопределение объявленной инфраструктуры по отдельным сервисам (указание внешнего хоста и т. п.) |
| `capacity`        | Опциональный `StackCapacity` (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, опциональный `monthlyCostPerHost`), используемый `omnitron topology capacity` и допуском паузы при плавном развёртывании |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Локальные для получателя указатели установленного проверенного релиза (никогда не передаются по RPC передачи управления) |

Невладеющие режимы применяются только к локальным выделениям приложений. Они сохраняют явные настройки подключения приложений, отклоняют объявления инфраструктуры на уровне стека и `serviceOverrides`, а также игнорируют значения инфраструктуры экосистемы по умолчанию, которые могут принадлежать другим стекам. Обнаружение требований не даёт узлу полномочий создавать замещающие сервисы или выполнять их миграции. См. [владение инфраструктурой](./infrastructure.md#infrastructure-ownership).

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

На каждом удалённом узле запускается собственный демон omnitron (обычно в роли **slave**). Главный демон координирует репликацию состояния через сервис `OmnitronSync`.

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

Смещения портов позволяют запускать стеки `dev` и `staging` рядом друг с другом на одном хосте:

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

| Стратегия       | Поведение                                                          |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one`   | Перезапускать только упавшее приложение; остальные продолжают работу |
| `one_for_all`   | Перезапускать все приложения при падении одного (атомарный перезапуск стека) |
| `rest_for_one`  | Перезапускать упавшее приложение и все приложения, запущенные после него (каскадное восстановление) |

Значения по умолчанию: `one_for_one` / `5` перезапусков / окно `60 000` мс /
экспоненциальная задержка `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Поле                      | Действие                                        |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval`    | Как часто выполняются проверки (по умолчанию 15 с) |
| `healthCheck.timeout`     | Тайм-аут одной проверки (по умолчанию 5 с)      |
| `metrics.interval`        | Интервал сбора метрик (по умолчанию 5 с)        |
| `metrics.historyMaxAge`   | Срок хранения постоянной истории (по умолчанию `7d`); Titan проверяет корректность длительности. На управляемых мастерах с виртуальными `storageRoots` компонент `ControllerMetricsStorage` защищает резервы хоста и адаптирует частоту архивации ([наблюдаемость](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention`       | Устаревшая числовая настройка; не управляет постоянным хранилищем |
| `alertSink`               | Опциональный получатель Netron `{ app, service, method, host? }` для оповещений демона |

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
`databaseRetentionDays` ограничивает **таблицу** — это другое хранилище с другим режимом отказа, и до появления этого параметра таблица вообще не имела ограничений: хост разработки достиг 13 ГБ в `logs`. Двух недель достаточно, чтобы расследовать инцидент с выходных, и достаточно мало, чтобы таблица перестала быть самым большим объектом на диске.

Политика хранения удаляет строки, но не сжимает файл. Postgres оставляет освобождённые страницы внутри таблицы и переиспользует их, поэтому таблица, которая когда-то была большой, остаётся большой на диске — `doctor` сообщает об этом отдельно как `db.bloated` и предлагает вернуть место с помощью `VACUUM FULL` или `pg_repack`. Таблица `logs`, размер которой намного превышает количество живых строк, означает, что политика хранения работает, а место просто не возвращается системе.

Демон **отключает** политику хранения, когда ключ отсутствует в получаемой им конфигурации — неверное значение по умолчанию, выбранное внутри сборщика, удалило бы историю, которую никто не просил удалять. Конфигурации, загруженные обычным способом, содержат приведённое выше значение по умолчанию; собранная вручную конфигурация — нет.

Переопределения для отдельных приложений находятся в `IAppDefinition.observability.logging`
(см. `defineSystem` ниже).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

При наличии настройки Omnitron разворачивает контейнер шлюза OpenResty/Lua для каждого стека — обратный прокси, режим обслуживания (управляемый из Redis), ограничение частоты запросов, в будущем PoW-капча.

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

| Поле             | Тип                                                                                                                                 | Обязательно |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :---------: |
| `name`           | `string`                                                                                                                            |      ✓      |
| `version`        | `string`                                                                                                                            |      ✓      |
| `processes`      | `IProcessEntry[]` — должен содержать ≥ 1 элемента                                                                                   |      ✓      |
| `requires`       | `IAppRequirements` *(устарело; используйте `omnitronConfig.infrastructure` в `config/default.json`)*                                |             |
| `auth`           | Конфигурация менеджера аутентификации уровня приложения / JWT                                                                       |             |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |             |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |             |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |             |
| `omnitronConfig` | `OmnitronAppConfig` — декларативная инфраструктура (база данных, Redis, S3, пользовательские сервисы)                               |             |
| `env`            | `Record<string, string>`                                                                                                            |             |
| `cwd`            | `string`                                                                                                                            |             |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |             |

### `IProcessEntry` — основа `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Каждая запись становится ровно одним дочерним процессом (или пулом из N дочерних процессов при `instances > 1`).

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

- `expose: true` — Omnitron автоматически обнаруживает метаданные `@Service` из этого процесса и регистрирует прокси в приватном контексте Netron приложения. Пулы используют диспетчеризацию с балансировкой нагрузки; синглтоны привязаны к своему текущему дочернему процессу.
- `access: [...]` — список имён сервисов Netron, необходимых этому процессу. Bootstrap внедряет прокси в DI под токеном `createToken('topology:{ServiceName}')`.

Имена сервисов разрешаются в пределах одного запуска приложения. Одинаковые имена в другом проекте или стеке независимы; дублирующиеся провайдеры внутри одного приложения приводят к ошибке запуска. См. [изоляцию сервисов приложения](./topology.md#application-service-isolation).

`access` объявляет внедряемые прокси соседних процессов. Процессы одного приложения разделяют его приватное пространство имён сервисов. Это не создаёт изоляции на уровне ОС или авторизации для отдельных методов между такими соседними процессами.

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

Укажите `transports.http.port` или `.websocket.port`, чтобы открыть доступ к Netron по соответствующим протоколам из этого конкретного процесса.

#### Масштабирование (режим пула, `instances > 1`) {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,         // default: instances * 4
  targetCPU:       70,         // default: 70 (% per instance)
  targetMemory:    80,         // default: 80 (% heap)
  queueThreshold:  100,        // default: 10 pending RPC calls before scale-up
  cooldownPeriod:  60_000,     // default: 30_000 ms
}
```

Стратегия `auto` использует автомасштабировщик `titan-pm` — оркестратор добавляет или удаляет воркеры на основе целевых показателей (по умолчанию `maxInstances: instances * 4`, `targetCPU: 70`, `targetMemory: 80`, `queueThreshold: 10` и `cooldownPeriod: 30_000`, если значения не заданы). Стратегия `fixed` сохраняет объявленное количество `instances` независимо от нагрузки.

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

`auth: false` явно отключает аутентификацию; если поле не задано, наследуется аутентификация приложения.

### `OmnitronAppConfig` — декларативная инфраструктура (`config/default.json` приложения) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Находится в `config/default.json` под ключом `omnitron` (не в `bootstrap.ts`):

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

| Поле              | Тип                                                                                                                                                                        |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` не считывается; каждое приложение получает собственную базу данных в общем контейнере PostgreSQL стека) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` не считывается; все приложения используют общий контейнер Redis стека с выделенным индексом БД)                          |
| `s3`              | `boolean \| { bucket?, quota? }`                                                                                                                                           |
| `services`        | `{ discovery?, notifications?, pricing? }`                                                                                                                                 |
| `infrastructure`  | `Record<string, IServiceRequirement>` — пользовательские контейнеры                                                                                                        |

`services` включает общие возможности, которые демон подключает за вас, а не инфраструктуру, которую он разворачивает:

| Флаг | Что подключает |
| ---- | -------------- |
| `discovery` | Регистрирует приложение в службе обнаружения сервисов |
| `notifications` | Подключает приложение к базе данных Redis для уведомлений |
| `pricing` | Внедряет `pricingRedis` — хост, порт, пароль и **собственный индекс базы данных Redis приложения ценообразования** — чтобы это приложение могло считывать данные о ценах напрямую из источника вместо запросов по RPC |

О флаге `pricing` стоит знать отдельно: он задуман как межприложенческий по своей природе, индекс базы данных выделяется демоном, а не прописывается вами вручную, и ничто другое не даёт приложению подключение к Redis другого приложения.

Omnitron считывает эти параметры, разворачивает недостающую инфраструктуру и внедряет разрешённые переменные окружения (`DATABASE_URL`, `REDIS_URL`, `SEARCH_URL`) в приложение при запуске. Приложение никогда не зашивает адреса инфраструктуры жёстко в коде.

→ Полный справочник: [Инфраструктура](./infrastructure.md).

### Хуки жизненного цикла {#lifecycle-hooks}

Хуки на уровне приложения и на уровне процесса имеют одинаковую структуру:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any, RootModule?: ModuleConstructor) => Promise<void>;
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

Хуки уровня процесса переопределяют хуки уровня приложения. Для записей модулей в виде классов (включая именованные экспорты) `afterCreate(app, RootModule)` получает именно тот загруженный `ModuleConstructor`, который был передан в `Application.create`, чтобы локальные для воркера привязки и [`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations) разделяли идентичность класса без несоответствий из-за двойной сборки (аргумент отсутствует для фабричных функций или резервных пространств имён; существующие одноаргументные хуки `afterCreate(app)` сохраняют совместимость). Используйте `beforeStart` для базовой проверки целостности схемы, `prepare` (с `activation: 'after-ready'` на одноэкземплярных процессах вместо `afterStart`) для допуска к активации только после подтверждённой готовности воркера и пробы (когда любой процесс объявляет `activation`, значение `shutdown.timeout` по умолчанию становится `15_000` мс / `PREPARED_SHUTDOWN_MS`), `afterStart` для прогрева кеша и `onHealthCheck` для передачи пользовательских проверок в пробу работоспособности. Возвращайте именованные проверки `checks` с понятными для действий значениями `message`: произвольные поля, такие как `details`, не входят в контракт состояния процесса. Демон сохраняет имена проверок и сообщения как для CLI, так и для Console. См. [готовность домена](./diagnostics.md#domain-readiness).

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

Пользовательские маршруты работают на том же HTTP-транспорте наравне с сервисами, открытыми через Netron.

## Конфигурация демона — `IDaemonConfig` (не конфигурация проекта) {#daemon-config--idaemonconfig-not-project-config}

Собственная конфигурация демона — пути, порты, роль, кластер, секреты, монитор работоспособности — **не** находится в `omnitron.config.ts`. Значения по умолчанию зашиты в код (см. [Демон / конфигурация по умолчанию](./daemon.md#daemon-configuration)). Поддерживаемую политику экземпляра сохраняйте в `~/.omnitron/config.json` (или в выбранном каталоге `OMNITRON_HOME`). Флаги CLI и переменные окружения переопределяют только те параметры, которые они явно предоставляют. Это параметры запуска, а не изменения на лету.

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
  cluster?:    { enabled, discovery?: 'postgres' | 'redis' | 'static', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean; protectedPaths?: string[] }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? }; // intervalMs defaults to 60 000 ms in DEFAULT_DAEMON_CONFIG
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

Три дополнительных параметра уровня экземпляра хранятся в `SavedDaemonConfig` (`~/.omnitron/config.json`), а не в самом `IDaemonConfig`: `webapp?: boolean` (запускать ли сервер Console автоматически), `releaseStore?: ReleaseStoreConfig` (S3-совместимое хранилище артефактов `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`) и `storageRoots?: StorageRootPolicy` (локальные для экземпляра идентификаторы файловой системы, сохраняемые командой `omnitron storage roots`, изначально задаваемые через `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` и `OMNITRON_STORAGE_SCRATCH_ROOT`, никогда не объединяемые с видимыми по RPC настройками демона, а также активирующие [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) на управляемых мастер-узлах при настройке в виртуальном режиме).

### Политика резервного копирования баз данных {#database-backup-policy}

Объедините это поле с существующим файлом `config.json` демона, сохранив его остальные настройки и приватные права доступа к файлу:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Значение представляет собой положительное целое число в миллисекундах, не превышающее `86400000` (24 часа). Если параметр не задан, используется значение 30 минут. Этот же лимит времени распространяется на каждый локальный или Docker-дамп и восстановление PostgreSQL, включая потоки, сжатие и надёжную публикацию файла. Некорректные значения отклоняются при запуске ещё до того, как станут доступны RPC и расписания резервного копирования. Передача объектов S3 и архивы Tor этот параметр не используют.

Применяйте изменённую политику через плановый перезапуск или проверенную [замену бэкенда](./backend-handoff.md). Прочитать действующее значение `databaseTimeoutMs` и сведения о последнем плановом проходе можно командой `omnitron backup schedules --json`. В лимит времени входит и время записи растущего архива. По истечении тайм-аута диагностика сообщает этап и количество обработанных байтов архива. Для gzip-дампа это число сжатых байтов. PostgreSQL сообщает о прогрессе передачи несжатых данных отдельно. При увеличении бюджета времени убедитесь, что в хранилище достаточно места для всего архива. SQL-операции, применённые до истечения тайм-аута восстановления, могут остаться в базе данных. См. [резервное копирование и восстановление](./cli.md#backups).

#### Исключение локальных баз данных из плановых дампов {#scheduled-database-exclusions}

Начиная с версии 0.4.13 в `config.json` демона добавлен параметр `backups.scheduledDatabaseExclusions`. Задайте в нём список точных целей вида `project/stack/database`. Запись вида `project/stack` охватывает каждую базу данных PostgreSQL в этом стеке на данном хосте. Например, разработчик может исключить воспроизводимый кеш и временную среду, пока существующее почасовое расписание продолжает защищать остальные базы данных.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Если список не задан или пуст, включается каждая подходящая база данных. Демон применяет эту политику при запуске к плановым проходам `all`, `full` и проходам для одной базы данных. Резервные копии плоскости управления, состояния демона и других ресурсов сохраняют свою обычную область действия. После проверенного перезапуска или замены бэкенда команда `omnitron backup schedules --json` показывает загруженные исключения, доступные базы данных, которые они охватывают, и исключения, зафиксированные в каждом проходе. Ручное резервное копирование и восстановление по-прежнему используют записанный источник базы данных. Плановая ротация сохраняет архивы, принадлежащие исключённой базе данных. Она также сохраняет более старые архивы, если их записанный источник может совпадать с исключением. Для остальных баз данных действует обычная ротация.

## DTO времени выполнения (возвращаемые по RPC) {#runtime-dtos-returned-by-rpc}

Эти структуры появляются в JSON-выводе `omnitron status` и в данных веб-приложения.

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
  workspace?: RuntimeStackScope | null; // { project: string; stack: string } | null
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

Определены в `src/config/types.ts` — обратитесь к этому файлу за точным описанием полей (`AggregatedHealthDto.apps[name]` также включает необязательное поле `observedAt`). CLI и веб-приложение работают с ними напрямую через типизированный `DaemonClient`.

## Валидация {#validation}

`defineSystem()` выполняет синхронную валидацию при загрузке модуля с помощью `validateProcessTopology`
(также экспортируется из `@omnitron-dev/omnitron` и `@omnitron-dev/omnitron/config`):

| Проверка                                         | Исключение                                          |
| --------------------------------------------- | ----------------------------------------------- |
| `name` отсутствует или не является строкой                  | `DefineSystemError`                             |
| `processes` пуст                             | `DefineSystemError('At least one process must be defined')` |
| Необычные (non-plain) или неперечислимые (non-enumerable) дескрипторы процессов | `DefineSystemError` (`validateProcessTopology`) |
| Процесс без `name`                        | `DefineSystemError('Every process must have a name')` |
| Процесс без `module`                      | `DefineSystemError('Process X must have a module path')` |
| Дублирующееся имя процесса                        | `DefineSystemError('Duplicate process name X')` |
| HTTP-порт не является целым числом в диапазоне 1–65535                 | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket-порт не является целым числом в диапазоне 1–65535            | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Фиксированный порт HTTP/WS при `instances > 1` или пересекающиеся адреса привязки (`0.0.0.0`, `[::]`, канонизированный IPv6) | `DefineSystemError` (`validateProcessTopology`) |
| Некорректные границы автомасштабирования (должно выполняться `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` при `instances > 1`, отсутствии `hooks.prepare` или в сочетании с `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` у процесса без HTTP/WS-порта или с несериализуемой политикой | `DefineSystemError` (`validateRateLimits`) |

Некорректные конфигурации завершаются ошибкой на этапе `import('bootstrap.js')` — демон
выводит эту ошибку и переводит приложение в статус `errored`.

## Поведение загрузчика {#loader-behaviour}

`loadEcosystemConfig(cwd)` в `loader.ts` проверяет наличие `omnitron.config.ts`,
`omnitron.config.js` и `omnitron.config.mjs` **непосредственно внутри `cwd`** — он не
поднимается по родительским каталогам. При запуске `omnitron up` разрешение конфигурации проверяет:

1. Явный флаг `--config <path>`.
2. Явный флаг `--project <name>` в реестре проектов.
3. Зарегистрированный проект, соответствующий `cwd` (`omnitron.config.ts` непосредственно в `cwd`).
4. Первый зарегистрированный проект, затем `loadEcosystemConfig(cwd)`.

Пользовательские стеки, сохранённые в `omnitron.stacks.json` в каталоге проекта,
объединяются под объявлениями из `omnitron.config.ts` (`config.stacks` имеет
приоритет при совпадении имён). `@omnitron-dev/omnitron/config` также экспортирует
`createOmnitronConfigSchema(z)` (Zod-валидатор для блока `omnitron` в
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` и `DAEMON_SERVICE_ID`.

Значение `cwd` в `IEcosystemAppEntry` автоматически устанавливается равным каталогу
конфигурации, в которой объявлено приложение — относительные пути внутри записи
приложения разрешаются относительно корня проекта, а не рабочего каталога
демона. Переопределять его вручную требуется редко.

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
  - `nginx/` — конфигурации шлюза (на которые ссылается ecosystem.gateway)
- `package.json`
:::

## Антипаттерны {#anti-patterns}

- **Хранение секретов в `omnitron.config.ts`.** Этот файл
  попадает в репозиторий. Используйте `omnitron secret set` и читайте секреты через `process.env`
  внутри приложения.
- **Смешивание `bootstrap` и `script` в одном приложении.** Выберите что-то одно:
  `bootstrap` для нового кода, `script` только для устаревших классических
  приложений.
- **Жёсткое задание номеров портов в разных стеках.** Используйте `portOffsets`, чтобы
  dev- и staging-окружения могли сосуществовать на одном хосте.
- **`instances > 1` без `topology.expose`.** Воркеры пула
  невидны соседним процессам без `expose`. Либо добавьте его, либо
  откажитесь от пула.
- **`critical: true` повсеместно.** В этом случае любой исчерпанный цикл перезапусков переводит
  приложение в состояние `crashed` и эскалирует его супервизор (останавливая соседние дочерние процессы при
  `one_for_all` / `rest_for_one`, не завершая при этом работу демона или несвязанных
  приложений). Оставляйте `critical` только для процессов или приложений, отсутствие которых действительно
  делает стек неработоспособным.
- **Ручное редактирование `config/default.json` для добавления инфраструктуры**
  вместо использования `OmnitronAppConfig`. Схема проходит
  валидацию — декларативный подход является правильным.

## Политика интерактивного SSH {#interactive-ssh-policy}

`IDaemonConfig.terminal` принимает параметры `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` и `disconnectTimeoutMs` при программном создании или запуске демона (`DaemonStartOptions`). Эти параметры не считываются из `omnitron.config.ts`. См. [таблицу политик SSH и значения по умолчанию](./terminal.md#session-lifetime-and-limits).


## Экспорт файлового рабочего пространства {#file-workspace-exports}

Параметр `files` в `~/.omnitron/config.json` настраивает доступ администратора к файлам на каждом узле; это не настройка экосистемы проекта. Если он не указан, предоставляется доступ к файловой системе `/` в пределах прав ОС для процесса демона. Укажите `enabled: false` или `roots: []`, чтобы отключить экспорт. Явный массив `roots` заменяет значение по умолчанию записями `{ id, label, path, readOnly?, protectedPaths? }` (до 128 защищённых путей относительно корня на каждый корневой каталог). См. [Файловое рабочее пространство](./files.md#configure-access-per-node) для примеров конфигурации и ограничений.

## См. также {#see-also}

- [Архитектура](./architecture.md) — чем управляют эти конфигурации
- [Демон](./daemon.md) — собственная конфигурация и жизненный цикл
- [Оркестратор](./orchestrator.md) — во что преобразуется `defineSystem`
  при запуске
- [Инфраструктура](./infrastructure.md) — подробный разбор `OmnitronAppConfig`
- [CLI](./cli.md) — команды, читающие эту конфигурацию
