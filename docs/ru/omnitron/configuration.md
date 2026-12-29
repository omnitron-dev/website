---
sidebar_position: 7
id: "ru/omnitron/configuration"
slug: "/ru/docs/omnitron/configuration"
title: "Конфигурация"
description: "Все поля omnitron.config.ts, defineEcosystem() и defineSystem()."
locale: "ru"
canonicalId: "omnitron/configuration"
canonicalSha256: "d5285bb2ba1846db"
---

# Конфигурация {#configuration}

Один репозиторий представляет собой один [проект со множеством стеков](./projects.md). Используйте корневую конфигурацию для общих определений приложений; дополнительные конфигурации могут добавлять именованные стеки без создания отдельных проектов.

Работа Omnitron определяется двумя файлами:

| Файл | Назначение | Импорты |
| ---- | ---------- | ------- |
| `omnitron.config.ts` (корень репозитория) | **Экосистема** — какие приложения существуют, стеки, инфраструктура | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (для каждого приложения) | **Система** — какие процессы запускает приложение | `defineSystem({ ... })` |

Экосистема экспортирует данные или фабрику как `default`; файл начальной загрузки (`bootstrap`) экспортирует определение системы. Загрузчик экосистемы проверяет выбранный каталог проекта на наличие `omnitron.config.ts`, затем `.js`, затем `.mjs`. Конкретный файл можно указать явно с помощью `loadEcosystemConfigFile`. Демон считывает файл `bootstrap` каждого приложения при запуске.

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

Если разделы конфигурации супервизора, мониторинга и логирования не указаны, используются их значения по умолчанию.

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

`runtime` является фазой по умолчанию. Обычный сборщик релизов передаёт `release`; ему не нужно читать токен из этого примера. Выбранное в примере приложение по-прежнему должно объявлять `bootstrap`, `script` или точную ссылку на релиз. Входные данные сборки и импортированные регистрации участвуют в [допуске исходников](./releases.md).

Каждое чтение вычисляет фактический файл и весь его нативный граф импорта в новом короткоживущем процессе. Изменение транзитивного импорта вступает в силу при следующей перезагрузке; кэш ESM или CommonJS от предыдущего выбора не сохраняется. TypeScript, `import.meta.url`, `createRequire`, рабочий каталог вызова и текущее окружение сохраняют свои обычные значения. Относительные пути приложений затем привязываются к каталогу конфигурации; явно заданный абсолютный `cwd` сохраняется.

Фабрика возвращает обычные декларативные объекты, массивы и конечные примитивные значения. Опциональные значения `undefined` сохраняются. Функции внутри результата, аксессоры, экземпляры классов, циклические ссылки, значения `symbol` и `bigint` отклоняются, а не удаляются или приводятся к другому типу молча. Исполняемые хуки жизненного цикла размещайте в `defineSystem`, а не в результате экосистемы. Фабрика не должна запускать сервисы или рассчитывать на изменение `process.env` контроллера: её процесс завершается после чтения. Конфигурация остаётся доверенным исполняемым кодом с доступом к файловой системе и сети; эта изоляция управляет актуальностью данных и временем жизни процесса, а не разрешениями.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

По умолчанию `EcosystemLoadOptions.timeoutMs` составляет 60 секунд и принимает положительное значение до десяти минут. Чтение определений и экосистемы использует один и тот же жизненный цикл дочернего процесса: вызывающий код ожидает результат и завершение процесса, превышение лимита времени принудительно завершает процесс чтения, а отключение родительского процесса прерывает ожидающее асинхронное чтение. Вывод изолирован и ограничен 1 МиБ; возвращаемые данные ограничены 16 МиБ. При сбоях сохраняются ограниченные по размеру причина (`reason`) и первопричина (`cause`) со скрытыми учётными данными. Вывод при импорте не засоряет JSON-вывод CLI.

### Поля верхнего уровня — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Поле | Тип | Обязательно | По умолчанию |
| ---- | --- | :---------: | ------------ |
| `project` | `string` | | — |
| `apps` | `IEcosystemAppEntry[]` | ✓ | — |
| `stacks` | `Record<StackName, IStackConfig>` | | — |
| `infrastructure` | `InfrastructureConfig` | | — |
| `gateway` | `{ port?, configDir?, image? }` | | порт `8080`, образ `openresty/openresty:alpine` |
| `supervision` | `{ strategy, maxRestarts, window, backoff }` | ✓ | one_for_one / 5 / 60 000 мс / expo |
| `monitoring` | `{ healthCheck, metrics }` | ✓ | 15 с / 5 с |
| `logging` | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` | ✓ | info / 50 МБ / 10 / true / 14 дней |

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
  readiness?:     AppReadinessConfig;
}
```

| Поле | Назначение |
| ---- | ---------- |
| `name` | Уникальный идентификатор приложения — используется всеми командами CLI |
| `bootstrap` | Путь к исходному или скомпилированному файлу `bootstrap`, относительный от `cwd` или абсолютный |
| `script` | Путь к классическому `main.ts` (устаревшие однопроцессные приложения) |
| `enabled` | `false` пропускает приложение при выполнении `startAll` |
| `critical` | Сбой с превышением `maxRestarts` останавливает сам **демон** |
| `dependsOn` | Ожидать перехода указанных приложений в состояние `healthy` перед запуском этого приложения |
| `env` | Переменные окружения уровня приложения, объединяемые поверх окружения процесса |
| `cwd` | Базовый каталог для относительных путей; автоматически устанавливается равным каталогу конфигурации |
| `restartPolicy` | Переопределение параметра `supervision` экосистемы для конкретного приложения (включая `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom` | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`), импортирующий верифицированный артефакт релиза от поставщика |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Скомпилированная точка входа, точка входа для проверки только запросов и корень установленной границы выполнения для приложений на базе релизов |
| `startupTimeout` | Максимальное время ожидания рукопожатия готовности в мс до признания запуска неудачным (по умолчанию: `60_000` мс для дочерних процессов `bootstrap`, `30_000` мс для классических приложений со `script`) |
| `watch` | Отслеживание файлов в режиме разработки: строка = каталог; полная конфигурация; или `false` |

Запись экосистемы описывает одно приложение. Количество реплик задаётся в отдельных записях процессов `defineSystem` с помощью `processes[].instances`; классическая запись со `script` запускает один процесс. Общего для всего приложения переопределения `instances` не существует. Отличный от единицы множитель в существующей конфигурации отклоняется до изменений жизненного цикла вместо того, чтобы молча запускать меньше процессов, чем запрошено. Изменение размера пула во время выполнения осуществляется командой `omnitron scale <app> <count> --process <pool>` и не перезаписывает объявленную топологию.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` содержит от 1 до 16 проверок с уникальными именами. `intervalMs` (от 1 до 300 секунд, по умолчанию 5 секунд) ограничивает время повторного использования результата; `timeoutMs` (от 100 мс до 10 секунд, по умолчанию 3 секунды) ограничивает время каждой HTTP-проверки. HTTP-пробы объявляют `url`, необязательный успешный статус `expectedStatus` и необязательное поле `expect`, содержащее от 1 до 16 точных скалярных полей JSON. Единственная проба пульса (`heartbeat`) для классического приложения объявляет `file` относительно `cwd` и `maxAgeMs` (от 1 секунды до 24 часов). Объединяйте несколько предметных проверок в одном таком отчёте. Приложения с `bootstrap` сообщают о выполненной работе через `hooks.onHealthCheck`. См. [примеры проверок готовности и пульса](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Наблюдатель файловой системы сравнивает полные сегменты пути: `['test']` исключает каталог тестов; `['test/**']` не является glob-шаблоном и не совпадёт ни с одним сегментом. В значения по умолчанию входят `node_modules`, `dist`, `.git` и каталоги тестов. Изменения исходников `bootstrap` используют граф импорта компилятора, включая библиотеки рабочего пространства. См. [рецепт разработки](./recipes.md) для обоих режимов наблюдения.

Наблюдение (`watch`) — это политика на уровне приложения в рамках общего владельца выполнения. Установленные релизы исключены как из наблюдателей, так и из компиляции исходников, даже если другие приложения используют режим разработки. Их `releaseRoot` обозначает границу установленного выполнения; квитанции запуска и проверки целостности по-прежнему подтверждают подлинность его файлов. Не добавляйте `releaseRoot` в запись исходного кода, чтобы обойти допуск релиза.

`watch: false` подавляет автоматическую пересборку и перезапуск для записи с исходным кодом; явный перезапуск при этом всё равно компилирует текущие исходники TypeScript. Отключение наблюдения ожидает освобождения наблюдателя и отменяет поставленные в очередь автоматические перезапуски. Включение синхронизирует изменения, сделанные во время отключения, не требуя повторного редактирования файлов.

Если приложение явно переопределяется в тот момент, когда перезапуск уже останавливает его, предыдущий запрос на перезапуск отменяется — включая переопределение с идентичной конфигурацией. Приложение остаётся остановленным с текущим определением; проверьте его состояние и запустите вручную. Отключение только глобального наблюдения позволяет уже принятому к выполнению перезапуску завершиться, если определение приложения не изменилось.

Остановка и возобновление работы установленного стека сохраняют его верифицированный релиз независимо от этой политики наблюдения. Эти гарантии требуют обновлённого владельца выполнения; обновление одного лишь контроллера не может изменить наблюдатель, уже загруженный в более старом владельце.

### `IStackConfig` {#istackconfig}

Стек задаёт область окружения внутри проекта. Загрузка и автоматическое восстановление допускают включённые стеки независимо друг от друга: доступность локального Docker не блокирует удалённое подключение или стеки, использующие внешнюю инфраструктуру. Сбои развёртывания остаются привязанными к затронутому стеку, который повторяет попытки с собственной экспоненциальной задержкой от одной до пятнадцати минут. Работающие и деградировавшие стеки остаются под супервизией приложений; восстановление не перезапускает их целиком.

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

| Поле | Эффект |
| ---- | ------ |
| `type` | `local` — один хост; `remote` — один удалённый хост; `cluster` — мультиузловой режим |
| `infrastructureOwnership` | `stack` (по умолчанию) владеет развёртыванием/миграциями; `controller` — сгенерированное выделение узла без владения; `external` использует явно настроенные существующие сервисы |
| `managedOrigin` | Обязательная привязка к исходному проекту/стеку для выделений типа `controller`; никогда не выводится из базового имени проекта |
| `watch` | По умолчанию `true` для управляемых приложений из исходников; отключайте явно при необходимости |
| `nodes` | Для `remote`/`cluster`: список участников `IStackNode` |
| `infrastructure` | Переопределение `infrastructure` экосистемы на уровне стека |
| `settings` | Префикс контейнеров, смещения портов, переменные окружения, уровень логирования |
| `apps` | `'all'` или явный список — какие приложения экосистемы запускаются в этом стеке |
| `portRange` | Автоматическое выделение портов для сервисов стека в этом диапазоне |
| `serviceOverrides` | Переопределение объявленной инфраструктуры для конкретного сервиса (например, указание внешнего хоста и т. п.) |
| `release` | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff` | Локальные для получателя указатели установленного верифицированного релиза (никогда не передаются по RPC передачи управления) |

Режимы без владения применимы только к локальным выделениям приложений. Они сохраняют явные настройки подключения приложений, отклоняют объявления инфраструктуры уровня стека и `serviceOverrides`, а также игнорируют значения инфраструктуры экосистемы по умолчанию, которые могут принадлежать другим стекам. Обнаружение требований не даёт узлу полномочий создавать замещающие сервисы или выполнять их миграции. См. [владение инфраструктурой](./infrastructure.md#infrastructure-ownership).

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

На каждом удалённом узле запущен собственный демон omnitron (обычно в роли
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

Смещения портов позволяют запускать стеки `dev` и `staging` рядом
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
| `one_for_all`   | Перезапустить все приложения при падении одного (атомарный перезапуск стека)               |
| `rest_for_one`  | Перезапустить упавшее приложение + все запущенные после него (каскадное восстановление)    |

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
| `healthCheck.timeout`     | Таймаут одной проверки (по умолчанию 5 с)       |
| `metrics.interval`        | Периодичность снятия замеров (по умолчанию 5 с) |
| `metrics.historyMaxAge`   | Длительность хранения истории (`7d` по умолчанию); Titan валидирует длительность |
| `metrics.retention`       | Устаревшая числовая настройка; не управляет постоянным хранилищем |
| `alertSink`               | Необязательный получатель Netron `{ app, service, method, host? }` для оповещений демона |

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
`databaseRetentionDays` ограничивает **таблицу** — это другое хранилище с
иным характером отказов, и до появления этого параметра таблица не была ограничена вовсе: на
хосте разработки таблица `logs` достигла 13 ГБ. Двух недель достаточно, чтобы
расследовать инцидент с выходных, и при этом таблица перестаёт
быть самым крупным объектом на диске.

Очистка по сроку хранения удаляет строки, но не уменьшает размер файла. Postgres сохраняет освободившиеся
страницы внутри таблицы и переиспользует их, поэтому таблица, которая когда-то была большой, остаётся
большой на диске — `doctor` сообщает об этом отдельно как `db.bloated` и рекомендует
освободить место с помощью `VACUUM FULL` или `pg_repack`. Таблица `logs`, размер которой намного превышает
количество живых строк в ней, означает, что очистка работает, а место просто ещё не возвращено системе.

Демон **отключает** очистку по сроку хранения, если этот ключ отсутствует в получаемой им конфигурации —
неверно выбранное значение по умолчанию внутри сборщика удалило бы историю, которую
никто не просил удалять. Конфигурации, загруженные стандартным способом, содержат указанное выше значение по умолчанию;
собранная вручную конфигурация — нет.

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

При наличии этой настройки Omnitron разворачивает по одному контейнеру шлюза OpenResty/Lua
на стек — обратный прокси, режим обслуживания (управляемый
из Redis), ограничение частоты запросов, в перспективе — PoW-капча.

## `defineSystem(definition)` — `bootstrap.ts` приложения {#definesystemdefinition--per-app-bootstrapts}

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
| `processes`      | `IProcessEntry[]` — должно содержать ≥ 1 элемента                                                                                   |      ✓      |
| `requires`       | `IAppRequirements` *(устарело; используйте `omnitronConfig.infrastructure` в `config/default.json`)*                                |             |
| `auth`           | Менеджер аутентификации уровня приложения / конфигурация JWT                                                                        |             |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |             |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |             |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |             |
| `omnitronConfig` | `OmnitronAppConfig` — декларативная инфраструктура (база данных, redis, s3, пользовательские сервисы)                                |             |
| `env`            | `Record<string, string>`                                                                                                            |             |
| `cwd`            | `string`                                                                                                                            |             |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |             |

### `IProcessEntry` — основа `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Каждая запись становится ровно одним дочерним процессом (или пулом из N дочерних процессов при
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
  hooks?:          /* same shape as IAppDefinition.hooks */;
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
  из этого процесса и регистрирует прокси в приватном контексте
  Netron этого приложения. Пулы используют балансировку нагрузки; синглтоны привязаны к своему
  текущему дочернему процессу.
- `access: [...]` — список имён сервисов Netron, необходимых этому
  процессу. Модуль инициализации (bootstrap) внедряет прокси в DI под токеном
  `createToken('topology:{ServiceName}')`.

Имена сервисов разрешаются в пределах одного запуска приложения. Одинаковые имена в другом
проекте или стеке независимы; дублирующиеся провайдеры внутри одного приложения вызывают ошибку
при запуске. См. [изоляцию сервисов приложения](./topology.md#application-service-isolation).

Поле `access` объявляет внедряемые прокси соседних процессов. Процессы одного приложения разделяют
его приватное пространство имён сервисов. Оно не создаёт изоляции на уровне ОС или авторизации по отдельным методам
между этими соседними процессами.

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
добавляет и удаляет воркеры на основе целевых показателей. `fixed` сохраняет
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

`auth: false` явно отключает аутентификацию; при отсутствии поля наследуются настройки
аутентификации приложения.

### `OmnitronAppConfig` — декларативная инфраструктура (`config/default.json` приложения) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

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

| Поле              | Тип                                                           |
| ----------------- | ------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` не считывается; каждое приложение получает собственную базу данных в общем контейнере PostgreSQL стека) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` не считывается; каждое приложение разделяет контейнер Redis стека с выделенным индексом БД) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — пользовательские контейнеры |

`services` подключает общие возможности, которые демон связывает за вас, а
не инфраструктуру, которую он разворачивает:

| Флаг | Что подключает |
| ---- | -------------- |
| `discovery` | Регистрирует приложение в системе обнаружения сервисов (service discovery) |
| `notifications` | Подключает приложение к базе данных Redis для уведомлений |
| `pricing` | Передаёт `pricingRedis` — хост, порт, пароль и **собственный индекс базы данных Redis приложения ценообразования**, чтобы это приложение могло читать данные о ценах напрямую из источника вместо запросов по RPC |

О флаге `pricing` стоит знать отдельно: он задуман как межприложенческий,
индекс базы данных выделяется демоном, а не задаётся вами вручную, и
ничто другое не даёт приложению подключение к Redis другого приложения.

Omnitron считывает эти настройки, разворачивает недостающую инфраструктуру и
передаёт разрешённые переменные окружения (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) приложению при запуске. Приложение никогда не зашивает
адреса инфраструктуры в код.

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
проверки корректности схемы, `afterStart` — для прогрева кэша,
`onHealthCheck` — для вывода пользовательских проверок в датчик состояния (health probe). Возвращайте именованные
`checks` с информативными значениями `message`: произвольные поля, такие как `details`,
не входят в контракт проверки состояния процесса. Демон сохраняет имена проверок
и сообщения как для CLI, так и для Console. См. [доменную готовность](./diagnostics.md#domain-readiness).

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

Пользовательские маршруты размещаются рядом с сервисами, открытыми через Netron, на том же
HTTP-транспорте.

## Конфигурация демона — `IDaemonConfig` (не конфигурация проекта) {#daemon-config--idaemonconfig-not-project-config}

Собственная конфигурация демона — пути, порты, роль, кластер, секреты, монитор состояния — **не** находится в `omnitron.config.ts`. Значения по умолчанию встроены в код (см. [Демон / значения конфигурации по умолчанию](./daemon.md#daemon-configuration)). Поддерживаемую политику экземпляра сохраняйте в `~/.omnitron/config.json` (или в выбранном каталоге `OMNITRON_HOME`). Флаги CLI и переменные окружения переопределяют только те настройки, которые они явно предоставляют. Это стартовые параметры, а не динамические изменения на лету.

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

Два дополнительных параметра уровня экземпляра хранятся в `SavedDaemonConfig` (`~/.omnitron/config.json`), а не в самом `IDaemonConfig`: `webapp?: boolean` (следует ли автоматически запускать сервер Console) и `releaseStore?: ReleaseStoreConfig` (S3-совместимое хранилище артефактов `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`).

### Политика резервного копирования баз данных {#database-backup-policy}

Добавьте это поле в существующий `config.json` демона, сохранив остальные его параметры и приватные права доступа к файлу:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Значение представляет собой положительное целое число в миллисекундах, не превышающее `86400000` (24 часа). Если параметр не указан, используется значение 30 минут. Этот же лимит времени распространяется на каждый локальный или Docker-дамп и восстановление PostgreSQL, включая потоки, сжатие и надёжную публикацию файлов. Некорректные значения отклоняют запуск демона до того, как станут доступны RPC-вызовы и расписания резервного копирования. Передача объектов S3 и архивы Tor этот параметр не используют.

Примените изменённую политику с помощью планового перезапуска или согласованной [замены бэкенда](./backend-handoff.md). Текущее действующее значение `databaseTimeoutMs` и сведения о последнем запуске по расписанию можно прочитать командой `omnitron backup schedules --json`. Предельное время включает время, затраченное на запись растущего архива. По истечении тайм-аута диагностика сообщает этап и объём обработанных байтов архива. Для дампа gzip это количество сжатых байтов. PostgreSQL сообщает о прогрессе передачи несжатых данных отдельно. При увеличении лимита времени убедитесь, что в хранилище достаточно места для всего архива. SQL-команды, применённые до истечения времени восстановления, могут остаться в базе данных. См. [резервное копирование и восстановление](./cli.md#backups).

#### Исключение локальных баз данных из дампов по расписанию {#scheduled-database-exclusions}

В версии 0.4.13 в `config.json` демона добавлен параметр `backups.scheduledDatabaseExclusions`. Задайте в нём список точных целей вида `project/stack/database`. Запись вида `project/stack` охватывает все базы данных PostgreSQL в этом стеке на данном хосте. Например, разработчик может исключить воспроизводимый кэш и временную среду, пока действующее почасовое расписание продолжает защищать остальные базы данных.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Если список не задан или пуст, включаются все подходящие базы данных. Демон применяет эту политику при запуске к плановым проходам `all`, `full` и резервному копированию отдельных баз данных. Резервные копии плоскости управления, состояния демона и других ресурсов сохраняют свою обычную область действия. После согласованного перезапуска или замены бэкенда команда `omnitron backup schedules --json` показывает загруженные исключения, доступные базы данных, которые они охватывают, и исключения, зафиксированные каждым проходом. Ручное резервное копирование и восстановление по-прежнему используют зафиксированный источник базы данных. Ротация по расписанию сохраняет архивы, принадлежащие исключённой базе данных. Она также сохраняет более старые архивы, если их зафиксированный источник может совпадать с исключением. Для остальных баз данных сохраняется обычная ротация.

## DTO среды выполнения (возвращаются по RPC) {#runtime-dtos-returned-by-rpc}

Эти структуры данных присутствуют в JSON-выводе `omnitron status` и в данных веб-приложения.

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

Определены в `src/config/types.ts` — точные описания полей смотрите там. CLI и веб-приложение используют их напрямую через типизированный `DaemonClient`.

## Валидация {#validation}

`defineSystem()` выполняет синхронную валидацию при загрузке модуля:

| Проверка | Выбрасываемое исключение |
| --------------------------------------------- | ----------------------------------------------- |
| `name` отсутствует или не является строкой | `DefineSystemError` |
| `processes` пуст | `DefineSystemError('At least one process must be defined')` |
| Процесс без `name` | `DefineSystemError('Every process must have a name')` |
| Процесс без `module` | `DefineSystemError('Process X must have a module path')` |
| Дублирующееся имя процесса | `DefineSystemError('Duplicate process name X')` |
| HTTP-порт не является целым числом от 1 до 65535 | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket-порт не является целым числом от 1 до 65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| `rateLimit` у процесса без HTTP/WS-порта или с несериализуемой политикой | `DefineSystemError` (`validateRateLimits`) |

Некорректные конфигурации приводят к ошибке на этапе `import('bootstrap.js')` — демон выводит ошибку и помечает приложение статусом `errored`.

## Поведение загрузчика {#loader-behaviour}

`loadEcosystemConfig(cwd)` в `loader.ts` проверяет наличие `omnitron.config.ts`, `omnitron.config.js` и `omnitron.config.mjs` **непосредственно внутри `cwd`** — поиск не поднимается в родительские каталоги. При выполнении `omnitron up` разрешение конфигурации проверяет:

1. Явный параметр `--config <path>`.
2. Явный параметр `--project <name>` в реестре проектов.
3. Зарегистрированный проект, соответствующий `cwd` (`omnitron.config.ts` непосредственно в `cwd`).
4. Первый зарегистрированный проект, затем `loadEcosystemConfig(cwd)`.

Пользовательские стеки, сохранённые в `omnitron.stacks.json` в каталоге проекта, объединяются под объявлениями из `omnitron.config.ts` (при совпадении имён приоритет имеет `config.stacks`). `@omnitron-dev/omnitron/config` также экспортирует `createOmnitronConfigSchema(z)` (валидатор Zod для блока `omnitron` в `config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`, `DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` и `DAEMON_SERVICE_ID`.

Полю `cwd` в `IEcosystemAppEntry` автоматически присваивается каталог конфигурации, в которой объявлено приложение — относительные пути внутри записи приложения разрешаются относительно корня проекта, а не рабочего каталога демона. Переопределять его вручную требуется редко.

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

- **Хранение секретов в `omnitron.config.ts`.** Этот файл попадает в репозиторий. Используйте `omnitron secret set` и считывайте значения через `process.env` внутри приложения.
- **Смешивание `bootstrap` и `script` в одном приложении.** Выберите один вариант: `bootstrap` для нового кода, `script` только для устаревших классических приложений.
- **Жёсткое задание номеров портов в разных стеках.** Используйте `portOffsets`, чтобы dev и staging могли сосуществовать на одном хосте.
- **`instances > 1` без `topology.expose`.** Воркеры пула невидимы для соседних сервисов без `expose`. Либо добавьте его, либо откажитесь от пула.
- **`critical: true` повсюду.** В этом случае любой сбой останавливает демона. Оставляйте `critical` только для того единственного приложения, отсутствие которого действительно делает развёртывание неработоспособным.
- **Ручное редактирование `config/default.json` для добавления инфраструктуры** вместо использования `OmnitronAppConfig`. Схема валидируется — правильный путь заключается в декларативном описании.

## Политика интерактивного SSH {#interactive-ssh-policy}

`IDaemonConfig.terminal` принимает параметры `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` и `disconnectTimeoutMs` при программном создании или запуске демона (`DaemonStartOptions`). Эти параметры не считываются из `omnitron.config.ts`. См. [таблицу политики SSH и значения по умолчанию](./terminal.md#session-lifetime-and-limits).

## Экспорт файловых рабочих пространств {#file-workspace-exports}

Параметр `files` в `~/.omnitron/config.json` настраивает доступ администратора к файлам на каждом узле; это не параметр экосистемы проекта. Если его не указывать, открывается доступ к файловой системе `/` в пределах прав ОС для демона. Задайте `enabled: false` или `roots: []`, чтобы отключить экспорт. Явно заданный массив `roots` заменяет значение по умолчанию записями вида `{ id, label, path, readOnly? }`. Примеры конфигурации и ограничения см. в разделе [Файловое рабочее пространство](./files.md#configure-access-per-node).

## См. также {#see-also}

- [Архитектура](./architecture.md) — чем управляют эти конфигурации
- [Демон](./daemon.md) — собственная конфигурация и жизненный цикл
- [Оркестратор](./orchestrator.md) — во что превращается `defineSystem` при запуске
- [Инфраструктура](./infrastructure.md) — подробный разбор `OmnitronAppConfig`
- [CLI](./cli.md) — команды, которые считывают эту конфигурацию
