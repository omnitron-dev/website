---
sidebar_position: 7
id: "ru/omnitron/configuration"
slug: "/ru/docs/omnitron/configuration"
title: "Конфигурация"
description: "Каждое поле omnitron.config.ts, defineEcosystem() и defineSystem()."
locale: "ru"
canonicalId: "omnitron/configuration"
canonicalSha256: "d550fb0ea68e9e97"
---

# Конфигурация {#configuration}

Один репозиторий — это один [проект с множеством стеков](./projects.md). Используйте корневую конфигурацию для общих определений приложений; дополнительные конфигурации могут добавлять именованные стеки без создания дополнительных проектов.

Omnitron управляется двумя файлами:

| Файл | Назначение | Импорты |
| ---- | ------- | ------- |
| `omnitron.config.ts` (корень репозитория) | **Экосистема** — какие приложения существуют, стеки, инфраструктура | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (для каждого приложения) | **Система** — какие процессы запускает приложение | `defineSystem({ ... })` |

Экосистема экспортирует данные или фабрику как `default`; bootstrap экспортирует определение своей системы. Загрузчик экосистемы проверяет выбранный каталог проекта на наличие `omnitron.config.ts`, затем `.js`, затем `.mjs`. Конкретный файл можно указать с помощью `loadEcosystemConfigFile`. Демон считывает bootstrap каждого приложения при запуске.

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

`runtime` является фазой по умолчанию. Обычный сборщик релизов передаёт `release`; ему не нужно считывать токен из примера. Выбранное в примере приложение всё равно должно объявлять bootstrap, script или точную ссылку на релиз. Входные данные сборки и импортируемые регистрации участвуют в [допуске источников](./releases.md).

Каждое чтение вычисляет сам файл и весь его нативный граф импортов в новом короткоживущем процессе. Изменение транзитивного импорта вступает в силу при следующей перезагрузке; кэш ESM или CommonJS от предыдущего выбора не сохраняется. TypeScript, `import.meta.url`, `createRequire`, вызывающий рабочий каталог и текущее окружение сохраняют своё обычное поведение. Относительные пути приложений затем привязываются к каталогу конфигурации; явно заданный абсолютный `cwd` сохраняется.

Фабрика возвращает обычные декларативные объекты, массивы и конечные примитивные значения. Необязательные значения `undefined` сохраняются. Функции внутри результата, аксессоры, экземпляры классов, циклические ссылки, значения типа symbol и bigint отклоняются, а не удаляются или преобразуются незаметно. Исполняемые хуки жизненного цикла размещайте в `defineSystem`, а не в результате экосистемы. Фабрика не должна запускать сервисы или полагаться на изменение `process.env` контроллера: её процесс завершается сразу после чтения. Конфигурация остаётся доверенным исполняемым кодом с доступом к файловой системе и сети; данная изоляция контролирует актуальность и время жизни, а не права доступа.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` по умолчанию составляет 60 секунд и принимает положительное значение до десяти минут. Чтение определений и экосистемы использует единый жизненный цикл дочернего процесса: вызывающая сторона ожидает результат и завершение процесса, превышение таймаута принудительно завершает процесс чтения, а отключение родительского процесса прерывает ожидающее асинхронное чтение. Вывод является приватным и ограничен 1 МиБ; возвращаемые данные ограничены 16 МиБ. При сбоях сохраняются ограниченные по размеру причина и первопричина с очищенными учётными данными. Вывод импортов не засоряет JSON-вывод CLI.

### Поля верхнего уровня — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Поле           | Тип                                                        | Обязательно | По умолчанию                                         |
| -------------- | ---------------------------------------------------------- | :---------: | ---------------------------------------------------- |
| `project`      | `string`                                                   |             | —                                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |      ✓      | —                                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |             | —                                                    |
| `infrastructure` | `InfrastructureConfig`                                   |             | —                                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |             | порт `8080`, образ `openresty/openresty:alpine`      |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |      ✓      | one_for_one / 5 / 60 000 мс / expo                   |
| `monitoring`   | `{ healthCheck, metrics }`                                 |      ✓      | 15 с / 5 с                                           |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |      ✓      | info / 50 МБ / 10 / true / 14 дней                   |

`StackName` — это `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Каждая запись в `apps[]`:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy;
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  readiness?:     AppReadinessConfig;
}
```

| Поле             | Назначение                                                                              |
| ---------------- | --------------------------------------------------------------------------------------- |
| `name`           | Уникальный идентификатор приложения — используется каждой командой CLI                  |
| `bootstrap`      | Путь к исходному или скомпилированному bootstrap, относительно `cwd` или абсолютный     |
| `script`         | Путь к классическому `main.ts` (устаревшие однопроцессные приложения)                   |
| `enabled`        | `false` пропускает приложение во время `startAll`                                       |
| `critical`       | Сбой, превысивший `maxRestarts`, останавливает **демон**                                |
| `dependsOn`      | Ожидать, пока эти приложения не сообщат о работоспособности, перед запуском данного     |
| `env`            | Переменные окружения уровня приложения, объединяемые поверх окружения процесса          |
| `cwd`            | Базовый каталог для относительных путей; автоматически устанавливается в каталог конфигурации |
| `restartPolicy`  | Переопределение политики `supervision` экосистемы для отдельного приложения             |
| `startupTimeout` | Максимальное время в мс для рукопожатия готовности до признания запуска неудачным       |
| `watch`          | Отслеживание файлов в режиме разработки: строка = каталог; полная конфигурация; или `false` |

Запись экосистемы описывает одно приложение. Указывайте количество реплик для отдельных записей процессов в `defineSystem` с помощью `processes[].instances`; классическая запись `script` запускает один процесс. Переопределение `instances` на уровне всего приложения отсутствует. Множитель, отличный от единицы, в существующей конфигурации отклоняется до начала изменений жизненного цикла, вместо того чтобы незаметно запускать меньше процессов, чем запрошено. Изменение размера пула во время выполнения выполняется командой `omnitron scale <app> <count> --process <pool>` и не перезаписывает объявленную топологию.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` содержит от 1 до 16 проверок с уникальными именами. `intervalMs` (1–300 секунд, по умолчанию 5 секунд) ограничивает повторное использование результата; `timeoutMs` (100 мс–10 секунд, по умолчанию 3 секунды) ограничивает каждую HTTP-проверку. HTTP-пробы объявляют `url`, необязательный успешный `expectedStatus` и необязательный `expect` с 1–16 точными скалярными полями JSON. Одна проверка heartbeat на классическое приложение объявляет `file` относительно `cwd` и `maxAgeMs` (1 секунда–24 часа). Объединяйте несколько доменных проверок в этом отчёте. Приложения с bootstrap сообщают о выполненной работе через `hooks.onHealthCheck`. См. [примеры проверок готовности и heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Наблюдатель файловой системы сравнивает целые сегменты пути: `['test']` исключает каталог test; `['test/**']` не является glob-шаблоном и не соответствует ни одному сегменту. Значения по умолчанию включают `node_modules`, `dist`, `.git` и каталоги тестов. Отслеживание изменений исходного кода bootstrap использует граф импортов компилятора, включая библиотеки рабочего пространства. См. [рецепт для разработки](./recipes.md) для обоих режимов наблюдателя.

Наблюдение (watch) — это политика приложения в рамках общего владельца. Установленные релизы исключаются как из наблюдателей, так и из компиляции исходного кода, даже если другие приложения используют режим разработки. Их `releaseRoot` обозначает границу установленного выполнения; квитанции запуска и проверки целостности по-прежнему подтверждают подлинность его файлов. Не добавляйте `releaseRoot` в запись исходного кода для обхода допуска релизов.

`watch: false` подавляет автоматическую пересборку и перезапуск для записи исходного кода; явный перезапуск при этом всё равно компилирует текущие исходники TypeScript. Отключение watch ожидает освобождения наблюдателя и отменяет поставленные в очередь автоматические перезапуски. Повторное включение учитывает изменения, внесённые пока наблюдение было отключено, без необходимости дополнительного редактирования.

Если приложение явно переопределяется, пока перезапуск уже останавливает его, более ранний запрос на перезапуск отменяется, включая случай идентичного переопределения. Приложение остаётся остановленным со своим текущим определением; проверьте его и запустите явно. Отключение только глобального режима watch позволяет уже допущенному перезапуску завершиться, если определение приложения не изменилось.

Остановка и возобновление установленного стека сохраняют его верифицированный релиз независимо от этой политики watch. Эти гарантии требуют обновлённого владельца выполнения; обновление только контроллера не может изменить наблюдатель, уже загруженный в более старом владельце.

### `IStackConfig` {#istackconfig}

Стек задаёт область окружения внутри проекта. Загрузка и автоматическое восстановление допускают включённые стеки независимо друг от друга: доступность локального Docker не блокирует удалённое подключение или стеки, использующие внешнюю инфраструктуру. Ошибки развёртывания инфраструктуры остаются привязанными к затронутому стеку, который повторяет попытки с собственной экспоненциальной задержкой от одной до пятнадцати минут. Работающие и деградировавшие стеки остаются под наблюдением супервизора приложений; восстановление не перезапускает их целиком.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
}
```

| Поле                      | Эффект                                                                                                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`                    | `local` — один хост; `remote` — один удалённый хост; `cluster` — многоузловой кластер                                                       |
| `infrastructureOwnership` | `stack` (по умолчанию) владеет развёртыванием/миграциями; `controller` — сгенерированное выделение узла без владения инфраструктурой; `external` использует явно настроенные существующие сервисы |
| `managedOrigin`           | Обязательная привязка исходного проекта/стека для выделений `controller`; никогда не выводится из базового имени проекта                    |
| `watch`                   | По умолчанию `true` для управляемых приложений из исходников; отключайте явно при необходимости                                            |
| `nodes`                   | Для `remote`/`cluster`: список участников `IStackNode`                                                                                      |
| `infrastructure`          | Переопределение `infrastructure` экосистемы на уровне стека                                                                                 |
| `settings`                | Префикс контейнеров, смещения портов, переменные окружения, уровень логирования                                                            |
| `apps`                    | `'all'` или явный список — какие приложения экосистемы работают в этом стеке                                                                |
| `portRange`               | Автоматическое выделение портов для сервисов стека в этом диапазоне                                                                         |
| `serviceOverrides`        | Переопределение объявленной инфраструктуры для отдельного сервиса (указание на внешний хост и т. д.)                                        |

Режимы без владения применяются только к локальным выделениям приложений. Они сохраняют явные настройки подключения приложений, отклоняют объявления инфраструктуры уровня стека и `serviceOverrides` и игнорируют значения по умолчанию инфраструктуры экосистемы, которые могут принадлежать другим стекам. Обнаружение требований не даёт узлу права создавать замещающие сервисы или запускать их миграции. См. [владение инфраструктурой](./infrastructure.md#infrastructure-ownership).

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  host:   string;
  port?:  number;                                  // daemon port; default 9700
  role:   'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:  string[];                                // default 'all'
  ssh?:   { user?; privateKey?; port? };
  label?: string;
}
```

На каждом удалённом узле работает собственный демон omnitron (обычно в роли **slave**). Главный демон (master) координирует репликацию состояния через сервис `OmnitronSync`.

### `IStackSettings` {#istacksettings}

```typescript
interface IStackSettings {
  redisDbOffset?:    number;   // stack gets non-overlapping Redis DB range
  containerPrefix?: string;    // default `${project}-${stack}`
  env?:             Record<string, string>;
  logLevel?:        'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:     { postgres?, redis?, minio? };
}
```

Смещения портов позволяют запускать стеки `dev` и `staging` рядом на одном и том же хосте:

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

| Стратегия       | Поведение                                                                                     |
| --------------- | --------------------------------------------------------------------------------------------- |
| `one_for_one`   | Перезапускается только упавшее приложение; остальные продолжают работу                        |
| `one_for_all`   | При падении одного приложения перезапускаются все (атомарный перезапуск стека)                |
| `rest_for_one`  | Перезапускается упавшее приложение и все приложения, запущенные после него (каскадное восстановление) |

Значения по умолчанию: `one_for_one` / `5` перезапусков / окно `60 000` мс /
экспоненциальная задержка `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
}
```

| Поле                      | Действие                                                                  |
| ------------------------- | ------------------------------------------------------------------------- |
| `healthCheck.interval`    | Как часто выполняются проверки состояния (по умолчанию 15 с)              |
| `healthCheck.timeout`     | Таймаут одной проверки (по умолчанию 5 с)                                 |
| `metrics.interval`        | Интервал сбора метрик (по умолчанию 5 с)                                  |
| `metrics.historyMaxAge`   | Срок хранения постоянной истории (`7d` по умолчанию); длительность валидируется Titan |
| `metrics.retention`       | Устаревшая числовая настройка; не управляет постоянным хранилищем         |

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

Параметры `maxSize` и `maxFiles` ограничивают ротируемые **файлы** на диске.
Параметр `databaseRetentionDays` ограничивает **таблицу** — это другое хранилище с иным
режимом отказа, и пока этого параметра не было, размер таблицы вообще ничем не ограничивался:
на хосте разработки таблица `logs` дорастала до 13 ГБ. Двух недель достаточно, чтобы
расследовать инцидент, произошедший на выходных, и при этом таблица перестаёт быть
самым крупным объектом на диске.

Политика хранения удаляет строки, но не сжимает файл. Postgres оставляет освободившиеся
страницы внутри таблицы и переиспользует их, поэтому таблица, которая однажды разрослась,
остаётся большой на диске — `doctor` отдельно сообщает об этом как о `db.bloated` и предлагает
вернуть место с помощью `VACUUM FULL` или `pg_repack`. Если таблица `logs` намного больше, чем
следует из числа актуальных строк, это значит, что очистка по сроку хранения работает, просто
место не возвращается операционной системе.

Демон **отключает** очистку по сроку хранения, если этот ключ отсутствует в переданной ему
конфигурации: неудачное значение по умолчанию внутри коллектора могло бы удалить историю,
которую никто не просил удалять. Конфигурации, загруженные штатным способом, содержат указанное
выше значение по умолчанию; собранная вручную — нет.

Переопределения для отдельных приложений задаются в `IAppDefinition.observability.logging`
(см. `defineSystem` ниже).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Если шлюз настроен, Omnitron разворачивает по одному контейнеру шлюза OpenResty/Lua
на стек — обратный прокси, режим обслуживания (управляемый через Redis),
ограничение частоты запросов (rate limiting) и в перспективе PoW-капча.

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
| `auth`           | Конфигурация менеджера аутентификации / JWT на уровне приложения                                                                    |             |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |             |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |             |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |             |
| `omnitronConfig` | `OmnitronAppConfig` — декларативная инфраструктура (database, redis, s3, пользовательские сервисы)                                  |             |
| `env`            | `Record<string, string>`                                                                                                            |             |
| `cwd`            | `string`                                                                                                                            |             |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |             |

### `IProcessEntry` — основа `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Каждая запись превращается ровно в один дочерний процесс (fork) — или в пул из N процессов,
если `instances > 1`.

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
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

#### Топология — межпроцессная сервисная сетка {#topology--cross-process-service-mesh}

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
  приложения. Пулы используют диспетчеризацию с балансировкой нагрузки; синглтоны привязаны
  к своему текущему дочернему процессу.
- `access: [...]` — список имён сервисов Netron, необходимых этому процессу.
  На этапе начальной загрузки (bootstrap) прокси внедряются в DI под токеном
  `createToken('topology:{ServiceName}')`.

Имена сервисов разрешаются в пределах одного запуска приложения. Одинаковые имена в другом
проекте или стеке независимы друг от друга; дублирующиеся провайдеры внутри одного приложения
приводят к ошибке запуска. См. [изоляция сервисов приложения](./topology.md#application-service-isolation).

Поле `access` объявляет внедряемые прокси соседних процессов. Процессы одного приложения разделяют
его приватное пространство имён сервисов. Оно не создаёт изоляции на уровне ОС или авторизации
на уровне отдельных методов между этими процессами.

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

Задайте `transports.http.port` или `.websocket.port`, чтобы открыть доступ к Netron
по этим протоколам из конкретного процесса.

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

Стратегия `auto` использует автоскейлер `titan-pm` — оркестратор
добавляет и удаляет воркеры в зависимости от целевых показателей. Стратегия `fixed` сохраняет
объявленное количество `instances` независимо от нагрузки.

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

`auth: false` явно отключает аутентификацию; если поле опущено, наследуется настройка
приложения.

### `OmnitronAppConfig` — декларативная инфраструктура (`config/default.json` приложения) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Располагается в файле `config/default.json` под ключом `omnitron` (а не в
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

| Поле              | Тип                                                                 |
| ----------------- | ------------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }`           |
| `redis`           | `boolean \| { prefix?, dedicated? }`                                |
| `s3`              | `boolean \| { bucket?, quota? }`                                    |
| `services`        | `{ discovery?, notifications?, quotes? }`                           |
| `infrastructure`  | `Record<string, IServiceRequirement>` — пользовательские контейнеры |

`services` включает общие возможности, которые демон подключает за вас, а не
инфраструктуру, которую он разворачивает:

| Флаг | Что подключается |
| ---- | ---------------- |
| `discovery` | Регистрирует приложение в системе обнаружения сервисов (service discovery) |
| `notifications` | Подключает приложение к базе данных Redis для уведомлений |
| `quotes` | Передаёт `quotesRedis` — хост, порт, пароль и **индекс базы данных Redis самого приложения котировок** — чтобы текущее приложение могло читать ценовые данные напрямую из источника, вместо того чтобы запрашивать котировки по RPC |

О флаге `quotes` стоит знать отдельно: он изначально задуман как межприложенческий,
индекс базы данных выделяется демоном автоматически, а не задаётся вами вручную, и
никаким другим способом приложение не может получить подключение к Redis другого приложения.

Omnitron считывает эти настройки, разворачивает недостающую инфраструктуру и
при запуске передаёт в приложение разрешённые переменные окружения (`DATABASE_URL`,
`REDIS_URL`, `SEARCH_URL`). Приложению не нужно жёстко прописывать
адреса инфраструктуры в коде.

→ Полный справочник: [Инфраструктура](./infrastructure.md).

### Хуки жизненного цикла {#lifecycle-hooks}

Поле `hooks` на уровне приложения и на уровне процесса имеет одинаковую структуру:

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

Хуки уровня процесса переопределяют хуки уровня приложения. Используйте `beforeStart` для
базовой проверки целостности схем, `afterStart` — для прогрева кеша, а
`onHealthCheck` — для передачи собственных проверок в зонд состояния. Возвращайте именованные
`checks` с информативными значениями `message`: произвольные поля вроде `details`
не входят в контракт состояния процесса. Демон сохраняет имена проверок
и сообщения как для CLI, так и для Console. См. [готовность домена](./diagnostics.md#domain-readiness).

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

Собственная конфигурация демона — пути, порты, роль, кластер, секреты, мониторинг состояния — **не** находится в `omnitron.config.ts`. Значения по умолчанию встроены в код (см. [Демон / значения конфигурации по умолчанию](./daemon.md#daemon-configuration)). Сохраняйте поддерживаемую политику экземпляра в `~/.omnitron/config.json` (или в выбранном `OMNITRON_HOME`). Флаги CLI и переменные окружения переопределяют только те настройки, которые они явно предоставляют. Это параметры запуска, а не динамические изменения на лету.

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; default 127.0.0.1
  httpPort:    number;     // default 9800
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
}
```

### Политика резервного копирования баз данных {#database-backup-policy}

Объедините это поле с существующим файлом `config.json` демона, сохранив его остальные настройки и приватные права доступа к файлу:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Значение представляет собой положительное целое число в миллисекундах, не более `86400000` (24 часа). Если поле не указано, выбирается 30 минут. Этот же бюджет времени распространяется на каждый локальный или Docker-дамп и восстановление PostgreSQL, включая потоки, сжатие и надёжную публикацию файла. Недопустимые значения блокируют запуск ещё до того, как станут доступны RPC и расписания резервного копирования. Передача объектов S3 и архивы Tor не используют этот параметр.

Загрузите изменённую политику с помощью запланированного перезапуска или проверенной [замены бэкенда](./backend-handoff.md). Прочитать действующее значение `databaseTimeoutMs` и последний проход по расписанию можно командой `omnitron backup schedules --json`. Дедлайн включает время, затраченное на запись растущего архива. По истечении времени диагностика сообщает этап и количество обработанных байтов архива. Для gzip-дампа это число означает сжатые байты. PostgreSQL сообщает о прогрессе передачи несжатых данных отдельно. При увеличении бюджета убедитесь, что в хранилище достаточно места для всего архива. SQL, применённый до истечения таймаута восстановления, может остаться в базе данных. См. [резервное копирование и восстановление](./cli.md#backups).

#### Исключение локальных баз данных из дампов по расписанию {#scheduled-database-exclusions}

В исходном коде версии 0.4.13 в `config.json` демона добавлено поле `backups.scheduledDatabaseExclusions`. Задайте в нём список точных целей вида `project/stack/database`. Запись вида `project/stack` охватывает каждую базу данных PostgreSQL в этом стеке на данном хосте. Например, разработчик может исключить воспроизводимый кэш и временную среду, пока существующее почасовое расписание продолжает защищать остальные базы данных.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Если список не указан или пуст, включаются все подходящие базы данных. Демон применяет политику при запуске к запланированным проходам `all`, `full` и для отдельных баз данных. Резервные копии плоскости управления, состояния демона и других ресурсов сохраняют свою обычную область охвата. После проверенного перезапуска или замены бэкенда команда `omnitron backup schedules --json` показывает загруженные исключения, охватываемые ими доступные базы данных и исключения, зафиксированные каждым проходом. Ручное резервное копирование и восстановление по-прежнему используют зафиксированный источник базы данных. Ротация по расписанию сохраняет архивы, принадлежащие исключённой базе данных. Она также сохраняет более старые архивы, если их зафиксированный источник может совпадать с исключением. Для остальных баз данных сохраняется обычная ротация.

## DTO среды выполнения (возвращаемые через RPC) {#runtime-dtos-returned-by-rpc}

Эти структуры отображаются в JSON-выводе команды `omnitron status` и в данных веб-приложения.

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

Определены в `src/config/types.ts` — точные формы полей смотрите там. CLI и веб-приложение используют их напрямую через типизированный `DaemonClient`.

## Валидация {#validation}

`defineSystem()` выполняет синхронную валидацию при загрузке модуля:

| Проверка                                         | Выбрасывает                                     |
| --------------------------------------------- | ----------------------------------------------- |
| `name` отсутствует или не является строкой | `DefineSystemError` |
| `processes` пуст | `DefineSystemError('At least one process must be defined')` |
| Процесс без `name` | `DefineSystemError('Every process must have a name')` |
| Процесс без `module` | `DefineSystemError('Process X must have a module path')` |
| Дублирующееся имя процесса | `DefineSystemError('Duplicate process name X')` |
| HTTP-порт не является целым числом 1–65535 | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket-порт не является целым числом 1–65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |

Некорректные конфигурации приводят к ошибке на этапе `import('bootstrap.js')` — демон выводит ошибку и помечает приложение как `errored`.

## Поведение загрузчика {#loader-behaviour}

`loader.ts` автоматически находит `omnitron.config.ts`, поднимаясь вверх от CWD при запуске CLI. Порядок разрешения:

1. Явный флаг `--config <path>` в `omnitron up`.
2. `omnitron.config.ts` в CWD.
3. `omnitron.config.ts` при обходе родительских каталогов вплоть до корня файловой системы.

Поле `cwd` в `IEcosystemAppEntry` автоматически устанавливается равным каталогу конфигурации, в которой объявлено приложение — относительные пути внутри записи приложения разрешаются относительно корня проекта, а не рабочего каталога демона. Ручное переопределение требуется редко.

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

- **Размещение секретов в `omnitron.config.ts`.** Этот файл попадает в репозиторий. Используйте `omnitron secret set` и считывайте значения через `process.env` внутри приложения.
- **Смешивание `bootstrap` и `script` в одном приложении.** Выберите что-то одно: `bootstrap` для нового кода, `script` только для устаревших классических приложений.
- **Жёсткая привязка номеров портов между стеками.** Используйте `portOffsets`, чтобы dev и staging могли сосуществовать на одном хосте.
- **`instances > 1` без `topology.expose`.** Воркеры пула невидимы для соседних сервисов без `expose`. Либо добавьте его, либо откажитесь от пула.
- **`critical: true` везде.** В этом случае любой сбой останавливает демон. Оставьте `critical` для одного приложения, отсутствие которого действительно делает развёртывание неработоспособным.
- **Ручное редактирование `config/default.json` для добавления инфраструктуры** вместо использования `OmnitronAppConfig`. Схема валидируется — декларативный подход является правильным.

## Политика интерактивного SSH {#interactive-ssh-policy}

`daemon.terminal` принимает `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` и `disconnectTimeoutMs`. См. [таблицу и пример политики SSH](./terminal.md#session-lifetime-and-limits). Это политика запуска, применяемая демоном независимо от настроек браузера.


## Экспорты файлового рабочего пространства {#file-workspace-exports}

`files` в `~/.omnitron/config.json` настраивает доступ администратора к файлам для каждого узла; это не настройка экосистемы проекта. Если поле не указано, открывается доступ к файловой системе `/` в пределах прав ОС демона. Установите `enabled: false` или `roots: []`, чтобы отключить экспорты. Явный массив `roots` заменяет значение по умолчанию записями `{ id, label, path, readOnly? }`. Примеры конфигурации и ограничения см. в разделе [Файловое рабочее пространство](./files.md#configure-access-per-node).

## Смотрите также {#see-also}

- [Архитектура](./architecture.md) — чем управляют эти конфигурации
- [Демон](./daemon.md) — собственная конфигурация и жизненный цикл
- [Оркестратор](./orchestrator.md) — во что превращается `defineSystem` при запуске
- [Инфраструктура](./infrastructure.md) — подробный разбор `OmnitronAppConfig`
- [CLI](./cli.md) — команды, которые считывают эту конфигурацию
