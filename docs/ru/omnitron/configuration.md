---
sidebar_position: 7
id: "ru/omnitron/configuration"
slug: "/ru/docs/omnitron/configuration"
title: "Конфигурация"
description: "Все поля omnitron.config.ts, defineEcosystem(), defineSystem()."
locale: "ru"
canonicalId: "omnitron/configuration"
canonicalSha256: "ac354c24f860d744"
---

# Конфигурация {#configuration}

Один репозиторий соответствует одному [проекту с множеством стеков](./projects.md). Используйте корневую конфигурацию для общих определений приложений; дополнительные конфигурации могут добавлять именованные стеки без создания отдельных проектов.

Управление Omnitron осуществляется с помощью двух файлов:

| Файл | Назначение | Импорты |
| ---- | ---------- | ------- |
| `omnitron.config.ts` (корень репозитория) | **Экосистема** — состав приложений, стеки, инфраструктура | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (для каждого приложения) | **Система** — процессы, запускаемые приложением | `defineSystem({ ... })` |

Конфигурация экосистемы экспортирует данные или фабрику как `default`; файл bootstrap экспортирует определение системы. Загрузчик экосистемы ищет в выбранном каталоге проекта сначала `omnitron.config.ts`, затем `.js`, затем `.mjs`. Указать конкретный файл явно можно с помощью `loadEcosystemConfigFile`. Демон считывает файл bootstrap каждого приложения при запуске.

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

### Фабрики и актуальное чтение конфигурации {#factories-and-fresh-configuration-reads}

Асинхронная фабрика позволяет отделить входные данные сборки от секретов времени выполнения:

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

Фаза по умолчанию — `runtime`. Обычный сборщик релизов передаёт `release`,
поэтому ему не требуется читать токен из приведённого примера. Выбранное
в примере приложение всё равно должно объявлять bootstrap, скрипт или точную
ссылку на релиз. Входные данные сборки и импортированные регистрации участвуют
в [проверке источников](./releases.md).

При каждом чтении актуальный файл и весь его нативный граф импортов вычисляются
в новом кратковременном процессе. Изменение транзитивного импорта вступает в силу
при следующей перезагрузке — сохранённый кэш ESM или CommonJS от предыдущей
выборки отсутствует. TypeScript, `import.meta.url`, `createRequire`, рабочий
каталог вызывающего процесса и текущее окружение сохраняют своё обычное
поведение. Относительные пути приложений затем привязываются к каталогу
конфигурации; явно указанный абсолютный `cwd` сохраняется без изменений.

Фабрика возвращает простые декларативные объекты, массивы и конечные
примитивные значения. Необязательные значения `undefined` сохраняются. Функции
внутри результата, аксессоры, экземпляры классов, циклические ссылки, символы
и значения bigint отклоняются, а не удаляются или приводятся молча. Размещайте
исполняемые хуки жизненного цикла в `defineSystem`, а не в результате фабрики
экосистемы. Фабрика не должна запускать сервисы или рассчитывать на изменение
`process.env` контроллера: её процесс завершается сразу после чтения.
Конфигурация остаётся доверенным исполняемым кодом с доступом к файловой системе
и сети; эта изоляция управляет актуальностью и временем жизни, а не правами доступа.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

Параметр `EcosystemLoadOptions.timeoutMs` по умолчанию равен 60 секундам и
принимает положительное значение вплоть до десяти минут. Чтение определений и
экосистемы использует единый жизненный цикл дочернего процесса: вызывающая
сторона ожидает результата и завершения процесса, истечение таймаута
принудительно завершает процесс чтения, а отключение родителя прекращает
ожидающее асинхронное чтение. Вывод является приватным и ограничен 1 МиБ;
объём возвращаемых данных ограничен 16 МиБ. При ошибках сохраняются
ограниченные по размеру причина и первопричина с удалёнными учётными данными.
Вывод при импорте не загрязняет JSON-вывод CLI.

### Поля верхнего уровня — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Поле           | Тип                                                       | Обязательно | По умолчанию                              |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`      | `string`                                                   |          | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |          | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |          | порт `8080`, образ `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |          | one_for_one / 5 / 60 000 мс / expo (необязательно в `defineEcosystem`, заполняется в разрешённом `IEcosystemConfig`) |
| `monitoring`   | `{ healthCheck, metrics }`                                 |          | 15 с / 5 с (необязательно в `defineEcosystem`, заполняется в разрешённом `IEcosystemConfig`) |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |          | info / 50 МБ / 10 / true / 14 дней (необязательно в `defineEcosystem`, заполняется в разрешённом `IEcosystemConfig`) |

`StackName` — это `'dev' | 'test' | 'staging' | 'prod' | string`.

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

| Поле           | Назначение                                                                   |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | Уникальный идентификатор приложения — используется каждой командой CLI    |
| `bootstrap`     | Путь к исходному или скомпилированному файлу bootstrap, относительный к `cwd` или абсолютный |
| `script`        | Путь к классическому `main.ts` (для устаревших однопроцессных приложений) |
| `enabled`       | `false` пропускает приложение при выполнении `startAll`                   |
| `critical`      | Падение чаще `maxRestarts` останавливает **демон**                        |
| `dependsOn`     | Дождаться, пока указанные приложения не сообщат о готовности, перед запуском текущего |
| `env`           | Переменные окружения уровня приложения, накладываемые поверх окружения процесса |
| `cwd`           | Базовый каталог для относительных путей; автоматически устанавливается равным каталогу конфигурации |
| `restartPolicy` | Переопределение политики `supervision` экосистемы для конкретного приложения (включая `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`), импортирующий проверенный артефакт релиза от производителя |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Скомпилированная точка входа, точка входа для проверки только запросов и корень установленной границы для приложений на базе релизов |
| `startupTimeout`| Максимум миллисекунд на ожидание рукопожатия готовности до признания запуска неудачным (по умолчанию: `60_000` мс для дочерних процессов bootstrap, `30_000` мс для классических приложений со `script`) |
| `watch`         | Отслеживание файлов в режиме разработки: строка=каталог; полная конфигурация; или `false` |
| `staticCheckoutFiles` | Точные отслеживаемые статические браузерные ресурсы относительно `cwd` (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) для классических приложений с `watch: false`, подходящих для `omnitron sdk reattest` только по рабочей копии |

Запись в экосистеме описывает одно приложение. Количество реплик указывается в
отдельных записях процессов в `defineSystem` с помощью `processes[].instances`;
классическая запись со `script` запускает один процесс. Переопределения `instances`
на уровне всего приложения не существует. Неединичный множитель в существующей
конфигурации отклоняется до начала изменений жизненного цикла вместо того, чтобы
молча запускать меньше процессов, чем запрошено. Изменение размера пула во время
выполнения осуществляется командой `omnitron scale <app> <count> --process <pool>`
и не перезаписывает объявленную топологию.

### `AppReadinessConfig` {#appreadinessconfig}

Поле `probes` содержит от 1 до 16 проверок с уникальными именами. `intervalMs`
(1–300 секунд, по умолчанию 5 секунд) ограничивает повторное использование
результата; `timeoutMs` (100 мс–10 секунд, по умолчанию 3 секунды) ограничивает
время каждой HTTP-проверки. HTTP-пробы объявляют `url`, необязательный успешный
статус `expectedStatus` и необязательное поле `expect` с 1–16 точными скалярными
полями JSON. Одна heartbeat-проба на классическое приложение объявляет путь `file`
относительно `cwd` и `maxAgeMs` (от 1 секунды до 24 часов). Объединяйте несколько
доменных проверок в этом отчёте. Приложения на базе bootstrap сообщают о выполненной
работе через `hooks.onHealthCheck`. См. [примеры проверок готовности и heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Наблюдатель за файловой системой сравнивает полные сегменты пути: `['test']` исключает каталог
`test`; `['test/**']` не является glob-шаблоном и не совпадает ни с одним сегментом. Значения по умолчанию включают
`node_modules`, `dist`, `.git` и каталоги тестов. Отслеживание изменений исходного кода начальной загрузки использует
граф импортов компилятора, включая библиотеки рабочего пространства. Подробнее об обоих режимах работы наблюдателя см. в
[рецептах разработки](./recipes.md).

Политика `watch` применяется на уровне приложения в рамках общего владельца. Установленные релизы
исключаются как из наблюдателей, так и из компиляции исходников, даже если другие приложения
используют режим разработки. Их `releaseRoot` задаёт границу установленного исполнения;
квитанции запуска и проверки целостности по-прежнему аутентифицируют его файлы. Не добавляйте
`releaseRoot` к записи с исходным кодом, чтобы обойти допуск релиза.

`watch: false` отключает автоматическую пересборку и перезапуск для записи с исходным кодом;
явный перезапуск по-прежнему компилирует её текущие исходники TypeScript. Отключение наблюдения
ожидает освобождения наблюдателя и отменяет поставленные в очередь автоматические перезапуски. Повторное включение
применяет изменения, сделанные пока оно было отключено, без необходимости ещё одной правки.

Если приложение явно переопределяется в тот момент, когда перезапуск уже останавливает его,
предыдущий запрос на перезапуск отменяется, включая идентичное переопределение.
Приложение остаётся остановленным с текущим определением; проверьте его состояние и запустите
его явно. Отключение только глобального `watch` позволяет уже допущенному перезапуску
завершиться, если определение приложения не изменилось.

Остановка и возобновление установленного стека сохраняют его проверенный релиз независимо
от этой политики `watch`. Эти гарантии требуют обновлённого владельца исполнения; обновление
только контроллера не может изменить наблюдатель, уже загруженный в более старом владельце.

### `IStackConfig` {#istackconfig}

Стек задаёт область окружения внутри проекта. Начальная загрузка и автоматическое восстановление
допускают включённые стеки независимо: доступность локального Docker не блокирует
удалённое подключение или стеки, использующие внешнюю инфраструктуру. Ошибки выделения ресурсов
остаются привязанными к затронутому стеку, который повторяет попытки с собственной экспоненциальной
задержкой от одной до пятнадцати минут. Работающие и деградировавшие стеки остаются под
супервизией приложений; восстановление не перезапускает их целиком.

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
| `type`            | `local` — один хост; `remote` — один удалённый хост; `cluster` — многоузловой       |
| `infrastructureOwnership` | `stack` (по умолчанию) владеет выделением ресурсов и миграциями; `controller` — сгенерированное невладеющее распределение узла; `external` использует явно настроенные существующие сервисы |
| `managedOrigin`   | Обязательная привязка исходного проекта/стека для распределений `controller`; никогда не выводится из базового имени проекта |
| `watch`           | По умолчанию `true` для управляемых исходных приложений; отключайте явно при необходимости |
| `nodes`           | Для `remote`/`cluster`: список участников `IStackNode`                              |
| `infrastructure`  | Переопределение `infrastructure` экосистемы на уровне стека                         |
| `settings`        | Префикс контейнеров, смещения портов, переменные окружения, уровень логирования     |
| `apps`            | `'all'` или явный список — какие приложения экосистемы запускаются в этом стеке     |
| `portRange`       | Автоматическое выделение портов для сервисов стека в пределах этого диапазона       |
| `serviceOverrides`| Посервисное переопределение объявленной инфраструктуры (указание на внешний хост и т. п.) |
| `capacity`        | Необязательный параметр `StackCapacity` (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, опциональный `monthlyCostPerHost`), используемый в `omnitron topology capacity` и при допуске паузы плавного развёртывания |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Локальные для получателя указатели на установленный проверенный релиз (никогда не передаются по RPC передачи управления) |

Невладеющие режимы применяются только к локальным распределениям приложений. Они сохраняют явные настройки подключения приложений, отклоняют объявления инфраструктуры на уровне стека и `serviceOverrides`, а также игнорируют значения по умолчанию инфраструктуры экосистемы, которые могут принадлежать другим стекам. Обнаружение требований не даёт узлу права создавать замещающие сервисы или запускать их миграции. См. [владение инфраструктурой](./infrastructure.md#infrastructure-ownership).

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

Каждый удалённый узел запускает собственный демон omnitron (обычно в роли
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
на одном и том же хосте:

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
| `one_for_one`   | Перезапустить только упавшее приложение; остальные продолжают работу |
| `one_for_all`   | Перезапустить все приложения при падении одного (атомарный перезапуск стека) |
| `rest_for_one`  | Перезапустить упавшее приложение и все приложения, запущенные после него (каскадное восстановление) |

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
| `healthCheck.timeout`     | Таймаут на одну проверку (по умолчанию 5 с)     |
| `metrics.interval`        | Периодичность сбора замеров (по умолчанию 5 с)  |
| `metrics.historyMaxAge`   | Срок хранения постоянной истории (по умолчанию `7d`); Titan валидирует длительность. На управляемых master-узлах с виртуальными `storageRoots` `ControllerMetricsStorage` защищает резервы хоста и адаптирует частоту архивации ([наблюдаемость](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention`       | Устаревшая числовая настройка; не управляет постоянным хранилищем |
| `alertSink`               | Опциональный получатель доставки Netron `{ app, service, method, host? }` для оповещений демона |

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
`databaseRetentionDays` ограничивает **таблицу** — это другое хранилище с
иным режимом отказа, и до появления этого параметра таблица не имела ограничений вообще: на
хосте разработки таблица `logs` достигла 13 ГБ. Двух недель достаточно, чтобы
расследовать инцидент, произошедший на выходных, и при этом таблица перестаёт
занимать больше всего места на диске.

Хранение удаляет строки, но не уменьшает размер файла. Postgres оставляет освобождённые
страницы внутри таблицы и переиспользует их, поэтому таблица, которая когда-то выросла, остаётся
большой на диске — `doctor` сообщает об этом отдельно как `db.bloated` и подсказывает
вернуть место с помощью `VACUUM FULL` или `pg_repack`. Таблица `logs`, размер которой намного превышает
число её живых строк, означает, что политика хранения работает, просто место не
возвращается операционной системе.

Демон **отключает** политику хранения, если ключ отсутствует в получаемой им
конфигурации — неверное значение по умолчанию, выбранное внутри сборщика, удалило бы историю,
которую никто не просил удалять. Конфигурации, загружаемые обычным способом, содержат указанное выше
значение по умолчанию; собранные вручную — нет.

Переопределения на уровне отдельных приложений задаются в `IAppDefinition.observability.logging`
(см. `defineSystem` ниже).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Если секция настроена, Omnitron разворачивает контейнер шлюза OpenResty/Lua
для каждого стека — обратный прокси, режим обслуживания (управляемый
из Redis), ограничение частоты запросов и будущая PoW-капча.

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
| `processes`      | `IProcessEntry[]` — должно содержать ≥ 1                                                                                            |      ✓      |
| `requires`       | `IAppRequirements` *(устарело; используйте `omnitronConfig.infrastructure` в `config/default.json`)*                                |             |
| `auth`           | Конфигурация менеджера аутентификации / JWT уровня приложения                                                                       |             |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |             |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |             |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |             |
| `omnitronConfig` | `OmnitronAppConfig` — декларативная инфраструктура (база данных, redis, s3, пользовательские сервисы)                               |             |
| `env`            | `Record<string, string>`                                                                                                            |             |
| `cwd`            | `string`                                                                                                                            |             |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |             |

### `IProcessEntry` — основа `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Каждая запись превращается ровно в один дочерний процесс (fork) — или в пул из N
процессов, если `instances > 1`.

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
  в этом процессе и регистрирует прокси в приватном контексте Netron данного
  приложения. Пулы используют диспетчеризацию с балансировкой нагрузки; синглтоны
  следуют за своим текущим дочерним процессом.
- `access: [...]` — список имён сервисов Netron, необходимых этому процессу.
  На этапе начальной загрузки (bootstrap) прокси внедряются в DI под токеном
  `createToken('topology:{ServiceName}')`.

Имена сервисов разрешаются в пределах одного запуска приложения. Идентичные имена
в другом проекте или стеке независимы; дублирующиеся провайдеры внутри одного
приложения вызывают сбой запуска. См.
[изоляция сервисов приложения](./topology.md#application-service-isolation).

`access` объявляет внедряемые прокси соседних процессов. Процессы одного
приложения разделяют его приватное пространство имён сервисов. Это не создаёт
изоляции на уровне ОС или авторизации по методам между этими соседними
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

Задайте `transports.http.port` или `.websocket.port`, чтобы открыть доступ к
Netron по этим протоколам из данного конкретного процесса.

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

Стратегия `auto` использует автомасштабирование `titan-pm` — оркестратор
добавляет и удаляет воркеры на основе целевых показателей (по умолчанию при
отсутствии явных значений используются `maxInstances: instances * 4`,
`targetCPU: 70`, `targetMemory: 80`, `queueThreshold: 10` и
`cooldownPeriod: 30_000`). Стратегия `fixed` сохраняет объявленное количество
`instances` независимо от нагрузки.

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

`auth: false` явно отключает аутентификацию; при отсутствии поля наследуется
аутентификация приложения.

### `OmnitronAppConfig` — декларативная инфраструктура (файл `config/default.json` приложения) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Располагается в `config/default.json` под ключом `omnitron` (а не в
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

| Поле             | Тип                                                                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `database`       | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` не читается; каждое приложение получает собственную базу данных в общем контейнере PostgreSQL стека) |
| `redis`          | `boolean \| { prefix?, dedicated? }` (`dedicated` не читается; каждое приложение использует общий контейнер Redis стека с выделенным индексом БД)                  |
| `s3`             | `boolean \| { bucket?, quota? }`                                                                                                                                   |
| `services`       | `{ discovery?, notifications?, pricing? }`                                                                                                                         |
| `infrastructure` | `Record<string, IServiceRequirement>` — пользовательские контейнеры                                                                                                |

`services` включает общие возможности, которые демон подключает для вас
автоматически, а не развёртывает как отдельную инфраструктуру:

| Флаг            | Что подключает                                                                                                                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `discovery`     | Регистрирует приложение в системе обнаружения сервисов (service discovery)                                                                                                                       |
| `notifications` | Подключает приложение к базе данных Redis для уведомлений                                                                                                                                        |
| `pricing`       | Внедряет `pricingRedis` — хост, порт, пароль и **собственный индекс базы данных Redis приложения ценообразования (pricing)** — чтобы это приложение могло читать данные о ценах напрямую из источника вместо запросов по RPC |

О существовании `pricing` стоит знать отдельно: этот флаг по замыслу является
межприложенческим, индекс базы данных выделяется демоном, а не задаётся вами
вручную, и ничто другое не даёт приложению подключение к Redis другого
приложения.

Omnitron считывает эти параметры, развёртывает недостающую инфраструктуру и
внедряет разрешённые переменные окружения (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) в приложение при запуске. Приложение никогда не жёстко прописывает
адреса инфраструктуры.

→ Полный справочник: [Инфраструктура](./infrastructure.md).

### Хуки жизненного цикла {#lifecycle-hooks}

Поле `hooks` на уровне приложения и на уровне процесса имеет одинаковую
структуру:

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

Хуки уровня процесса переопределяют хуки уровня приложения. Для классовых точек
входа модулей (включая именованные экспорты) `afterCreate(app, RootModule)`
получает именно тот загруженный `ModuleConstructor`, который передан в
`Application.create`, чтобы локальные привязки воркера и
[`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations)
разделяли идентичность класса без несоответствий из-за двойной сборки (аргумент
отсутствует при использовании резервных вариантов на базе фабрики или
пространства имён; существующие хуки `afterCreate(app)` с одним аргументом
остаются совместимыми). Используйте `beforeStart` для базовой проверки схемы,
`prepare` (вместе с `activation: 'after-ready'` на процессах с одним экземпляром
вместо `afterStart`) — чтобы обусловить активацию подтверждённой готовностью
воркера и проб (когда любой процесс объявляет `activation`, значение
`shutdown.timeout` по умолчанию становится `15_000` мс / `PREPARED_SHUTDOWN_MS`),
`afterStart` — для прогрева кеша, а `onHealthCheck` — для передачи
пользовательских проверок в пробу состояния (health probe). Возвращайте
именованные `checks` с информативными значениями `message`: произвольные поля,
такие как `details`, не входят в контракт состояния процесса. Демон сохраняет
имена проверок и сообщения как для CLI, так и для Console. См.
[готовность домена](./diagnostics.md#domain-readiness).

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

Пользовательские маршруты располагаются рядом с сервисами, открытыми через
Netron, на том же HTTP-транспорте.

## Конфигурация демона — `IDaemonConfig` (не конфигурация проекта) {#daemon-config--idaemonconfig-not-project-config}

Собственная конфигурация демона — пути, порты, роль, кластер, секреты, монитор
состояния (health-monitor) — **не** находится в `omnitron.config.ts`. Значения
по умолчанию встроены в код (см.
[Демон / конфигурация по умолчанию](./daemon.md#daemon-configuration)).
Поддерживаемую политику экземпляра сохраняйте в `~/.omnitron/config.json` (или
в выбранном каталоге `OMNITRON_HOME`). Флаги CLI и переменные окружения
переопределяют только те параметры, которые они явно предоставляют. Это
параметры запуска, а не изменения на лету.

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

Три дополнительных параметра уровня экземпляра хранятся в
`SavedDaemonConfig` (`~/.omnitron/config.json`), а не в самом `IDaemonConfig`:
`webapp?: boolean` (запускать ли сервер Console автоматически),
`releaseStore?: ReleaseStoreConfig` (S3-совместимое хранилище артефактов
`{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`)
и `storageRoots?: StorageRootPolicy` (локальные для экземпляра идентификаторы
файловых систем, сохраняемые командой `omnitron storage roots`, которые можно
первоначально задать через `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` и `OMNITRON_STORAGE_SCRATCH_ROOT`, которые
никогда не объединяются с видимыми по RPC настройками демона, а также
активируют
[`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)
на управляемых мастер-узлах при настройке в виртуальном режиме).

### Политика резервного копирования баз данных {#database-backup-policy}

Объедините это поле с существующим файлом `config.json` демона, сохранив его
остальные параметры и приватные права доступа к файлу:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Значение представляет собой положительное целое число в миллисекундах, не
превышающее `86400000` (24 часа). Если параметр не задан, выбирается 30 минут.
Этот же бюджет времени распространяется на каждый локальный или Docker-дамп и
восстановление PostgreSQL, включая потоки, сжатие и надёжную публикацию файла.
При недопустимых значениях запуск отклоняется ещё до того, как станут доступны
RPC резервного копирования и расписания. Передача объектов S3 и архивы Tor этот
параметр не используют.

Загрузите изменённую политику с помощью планового перезапуска или проверенной
[замены бэкенда](./backend-handoff.md). Просмотреть действующее значение
`databaseTimeoutMs` и последний плановый проход можно командой
`omnitron backup schedules --json`. Ограничение времени включает время,
затраченное на запись растущего архива. По истечении времени в диагностике
отображаются фаза и количество обработанных байтов архива. Для gzip-дампа это
число означает сжатые байты. PostgreSQL сообщает о прогрессе передачи несжатых
данных отдельно. При увеличении бюджета времени убедитесь, что в хранилище
достаточно места для всего архива. SQL-команды, применённые до истечения
времени восстановления, могут остаться в базе данных. См.
[резервное копирование и восстановление](./cli.md#backups).

#### Исключение локальных баз данных из плановых дампов {#scheduled-database-exclusions}

В исходном коде 0.4.13 в `config.json` демона добавлен параметр
`backups.scheduledDatabaseExclusions`. Задайте в нём список точных целей вида
`project/stack/database`. Запись формата `project/stack` охватывает каждую базу
данных PostgreSQL в этом стеке на данном хосте. Например, разработчик может
исключить воспроизводимый кеш и временное окружение, в то время как существующее
почасовое расписание продолжит защищать остальные базы данных.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Отсутствующий или пустой список включает каждую подходящую базу данных. Демон
применяет эту политику при запуске к плановым проходам `all`, `full` и проходам
по одной базе данных. Резервное копирование уровня управления (control-plane),
состояния демона и других ресурсов сохраняет свой обычный охват. После
проверенного перезапуска или замены бэкенда команда
`omnitron backup schedules --json` показывает загруженные исключения,
доступные базы данных, которые они покрывают, и исключения, зафиксированные
каждым проходом. Ручное резервное копирование и восстановление по-прежнему
используют зафиксированный источник базы данных. Плановая ротация сохраняет
архивы, принадлежащие исключённой базе данных. Она также сохраняет более старые
архивы, если их зафиксированный источник может соответствовать исключению. Для
остальных баз данных действует обычная ротация.

## DTO среды выполнения (возвращаемые по RPC) {#runtime-dtos-returned-by-rpc}

Эти структуры появляются в JSON-выводе `omnitron status` и в данных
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

Определены в `src/config/types.ts` — обратитесь туда за точными формами полей
(`AggregatedHealthDto.apps[name]` также содержит необязательное поле
`observedAt`). CLI и веб-приложение используют их напрямую через типизированный
`DaemonClient`.

## Валидация {#validation}

`defineSystem()` выполняет синхронную валидацию при загрузке модуля с помощью `validateProcessTopology`
(также экспортируется из `@omnitron-dev/omnitron` и `@omnitron-dev/omnitron/config`):

| Проверка                                      | Исключение                                      |
| --------------------------------------------- | ----------------------------------------------- |
| `name` отсутствует или не является строкой    | `DefineSystemError`                             |
| `processes` пуст                              | `DefineSystemError('At least one process must be defined')` |
| Непростые или неперечислимые дескрипторы процессов | `DefineSystemError` (`validateProcessTopology`) |
| Процесс без `name`                            | `DefineSystemError('Every process must have a name')` |
| Процесс без `module`                          | `DefineSystemError('Process X must have a module path')` |
| Дублирующееся имя процесса                    | `DefineSystemError('Duplicate process name X')` |
| HTTP-порт не является целым числом от 1 до 65535 | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket-порт не является целым числом от 1 до 65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Фиксированный порт HTTP/WS при `instances > 1` или пересекающиеся адреса привязки (`0.0.0.0`, `[::]`, канонизированный IPv6) | `DefineSystemError` (`validateProcessTopology`) |
| Недопустимые границы автомасштабирования (должно выполняться `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` при `instances > 1`, отсутствии `hooks.prepare` или в сочетании с `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` у процесса без порта HTTP/WS или с несериализуемой политикой | `DefineSystemError` (`validateRateLimits`) |

Некорректные конфигурации приводят к сбою на этапе `import('bootstrap.js')` — демон
выводит ошибку и помечает приложение статусом `errored`.

## Поведение загрузчика {#loader-behaviour}

`loadEcosystemConfig(cwd)` в `loader.ts` проверяет `omnitron.config.ts`,
`omnitron.config.js` и `omnitron.config.mjs` **непосредственно внутри `cwd`** — обход
родительских каталогов не выполняется. При запуске `omnitron up` разрешение конфигурации проверяет:

1. Явно указанный `--config <path>`.
2. Явно указанный `--project <name>` в реестре проектов.
3. Зарегистрированный проект, соответствующий `cwd` (`omnitron.config.ts` непосредственно в `cwd`).
4. Первый зарегистрированный проект, затем `loadEcosystemConfig(cwd)`.

Пользовательские стеки, сохранённые в `omnitron.stacks.json` в каталоге проекта,
объединяются под объявлениями из `omnitron.config.ts` (при совпадении имён приоритет
имеет `config.stacks`). `@omnitron-dev/omnitron/config` также экспортирует
`createOmnitronConfigSchema(z)` (валидатор Zod для блока `omnitron` в
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` и `DAEMON_SERVICE_ID`.

Поле `cwd` в `IEcosystemAppEntry` автоматически устанавливается равным каталогу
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
  - `nginx/` — конфигурации шлюза (на них ссылается ecosystem.gateway)
- `package.json`
:::

## Антипаттерны {#anti-patterns}

- **Размещение секретов в `omnitron.config.ts`.** Этот файл
  попадает в репозиторий. Используйте `omnitron secret set` и считывайте значения через `process.env`
  внутри приложения.
- **Смешивание `bootstrap` и `script` в одном приложении.** Выберите что-то одно:
  `bootstrap` для нового кода, `script` только для устаревших классических
  приложений.
- **Жёсткое задание номеров портов в разных стеках.** Используйте `portOffsets`, чтобы
  среды dev / staging могли сосуществовать на одном хосте.
- **`instances > 1` без `topology.expose`.** Воркеры пула
  невидимы для соседних процессов без `expose`. Либо добавьте его, либо
  откажитесь от пула.
- **`critical: true` повсюду.** В этом случае любой сбой останавливает
  демон. Оставьте `critical` только для одного приложения, отсутствие которого
  действительно делает развёртывание недействительным.
- **Ручное редактирование `config/default.json` для добавления инфраструктуры**
  вместо использования `OmnitronAppConfig`. Схема проходит
  валидацию — декларативный подход является правильным.

## Политика интерактивного SSH {#interactive-ssh-policy}

`IDaemonConfig.terminal` принимает параметры `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` и `disconnectTimeoutMs` при программном создании или запуске демона (`DaemonStartOptions`). Они не считываются из `omnitron.config.ts`. См. [таблицу политик SSH и значения по умолчанию](./terminal.md#session-lifetime-and-limits).


## Экспорт файловой рабочей области {#file-workspace-exports}

Параметр `files` в `~/.omnitron/config.json` настраивает доступ администратора к файлам на уровне узла; это не настройка экосистемы проекта. Если он не указан, открывается доступ к файловой системе `/` в пределах прав ОС демона. Задайте `enabled: false` или `roots: []`, чтобы отключить экспорт. Явный массив `roots` заменяет значение по умолчанию записями `{ id, label, path, readOnly?, protectedPaths? }` (до 128 защищённых путей относительно корня на каждый корневой каталог). См. [Файловая рабочая область](./files.md#configure-access-per-node) для примеров конфигурации и ограничений.

## См. также {#see-also}

- [Архитектура](./architecture.md) — чем управляют эти конфигурации
- [Демон](./daemon.md) — собственная конфигурация и жизненный цикл
- [Оркестратор](./orchestrator.md) — во что преобразуется `defineSystem`
  при запуске
- [Инфраструктура](./infrastructure.md) — подробный разбор `OmnitronAppConfig`
- [CLI](./cli.md) — команды, считывающие эту конфигурацию
