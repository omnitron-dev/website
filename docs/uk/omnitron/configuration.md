---
sidebar_position: 7
id: "uk/omnitron/configuration"
slug: "/uk/docs/omnitron/configuration"
title: "Конфігурація"
description: "Кожне поле omnitron.config.ts, defineEcosystem(), defineSystem()."
locale: "uk"
canonicalId: "omnitron/configuration"
canonicalSha256: "231866d03fd7c92c"
---

# Конфігурація {#configuration}

Один репозиторій — це один [проєкт із багатьма стеками](./projects.md). Використовуйте кореневу
конфігурацію для спільних визначень застосунків; додаткові конфігурації можуть
додавати іменовані стеки без створення нових проєктів.

Omnitron керується двома файлами:

| Файл | Призначення | Імпортує |
| ---- | ----------- | -------- |
| `omnitron.config.ts` (корінь репозиторію) | **Екосистема** — які застосунки існують, стеки, інфраструктура | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (для кожного застосунку) | **Система** — які процеси запускає застосунок | `defineSystem({ ... })` |

Екосистема експортує дані або фабрику як `default`; файл початкового завантаження (bootstrap) експортує своє
визначення системи. Завантажувач екосистеми шукає у вибраному каталозі проєкту
`omnitron.config.ts`, потім `.js`, потім `.mjs`. Явний файл можна вибрати за допомогою
`loadEcosystemConfigFile`. Демон зчитує файл початкового завантаження кожного застосунку під час запуску.

Перевірено за `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts,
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

Супервізор, моніторинг і логування використовують значення за замовчуванням, якщо відповідні розділи конфігурації не вказані.

### Фабрики та свіже зчитування конфігурації {#factories-and-fresh-configuration-reads}

Асинхронна фабрика може відокремлювати вхідні дані збірки від секретів середовища виконання:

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

`runtime` є фазою за замовчуванням. Звичайний збирач релізів передає `release`;
йому не потрібно зчитувати токен із прикладу. Вибраний застосунок із прикладу
усе одно має оголошувати bootstrap, script або точне посилання на реліз. Вхідні дані збірки
та імпортовані реєстрації беруть участь у [допуску вихідного коду](./releases.md).

Кожне зчитування обчислює фактичний файл та його повний нативний граф імпортів у новому,
короткоживучому процесі. Зміна транзитивного імпорту набуває чинності під час наступного перезавантаження;
немає збереженого кешу ESM або CommonJS від попереднього вибору. TypeScript,
`import.meta.url`, `createRequire`, робочий каталог виклику та поточне
середовище зберігають свої звичайні значення. Відносні шляхи застосунків згодом
прив'язуються до каталогу конфігурації; явно вказаний абсолютний `cwd` зберігається.

Фабрика повертає прості декларативні об'єкти, масиви та скінченні примітивні значення.
Опціональні значення `undefined` зберігаються. Функції всередині результату, аксесори,
екземпляри класів, цикли, символи та значення bigint відхиляються замість мовчазного
видалення чи приведення типів. Розміщуйте виконувані хуки життєвого циклу в `defineSystem`, а не в
результаті екосистеми. Фабрика не повинна запускати сервіси або покладатися на зміну
`process.env` контролера: її процес завершується після зчитування. Конфігурація залишається
довіреним виконуваним кодом із доступом до файлової системи та мережі; ця ізоляція керує
свіжістю та часом життя, а не дозволами.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` за замовчуванням становить 60 секунд і приймає додатне значення
до десяти хвилин. Зчитування визначень та екосистеми використовують однаковий життєвий цикл дочірнього процесу:
викликач очікує на результат і завершення процесу, перевищення дедлайну завершує процес зчитування, а
від'єднання батьківського процесу припиняє очікуюче асинхронне зчитування. Вивід є приватним і
обмеженим 1 МіБ; повернуті дані обмежені 16 МіБ. Помилки зберігають обмежену
причину та першопричину з відредагованими обліковими даними. Вивід імпорту не засмічує JSON-вивід CLI.

### Поля верхнього рівня — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Поле           | Тип                                                        | Обов'язкове | За замовчуванням                     |
| -------------- | ---------------------------------------------------------- | :---------: | ------------------------------------ |
| `project`      | `string`                                                   |             | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |      ✓      | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |             | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |             | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |             | порт `8080`, образ `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |             | one_for_one / 5 / 60 000 мс / expo (опціонально в `defineEcosystem`, заповнюється у розв'язаному `IEcosystemConfig`) |
| `monitoring`   | `{ healthCheck, metrics }`                                 |             | 15 с / 5 с (опціонально в `defineEcosystem`, заповнюється у розв'язаному `IEcosystemConfig`) |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |             | info / 50 МБ / 10 / true / 14 днів (опціонально в `defineEcosystem`, заповнюється у розв'язаному `IEcosystemConfig`) |

`StackName` — це `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Кожен запис у `apps[]`:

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

| Поле            | Призначення                                                               |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | Унікальний ідентифікатор застосунку — використовується кожною CLI-командою |
| `bootstrap`     | Шлях до вихідного або скомпільованого файлу початкового завантаження, відносний до `cwd` або абсолютний |
| `script`        | Шлях до класичного `main.ts` (застарілі однопроцесні застосунки)          |
| `enabled`       | `false` пропускає застосунок під час `startAll`                           |
| `critical`      | Аварійне завершення понад `maxRestarts` зупиняє **демон**                 |
| `dependsOn`     | Очікувати, доки ці застосунки не повідомлять про справний стан перед запуском цього |
| `env`           | Змінні середовища рівня застосунку, що накладаються поверх змінних середовища процесу |
| `cwd`           | Базовий каталог для відносних шляхів; автоматично встановлюється на каталог конфігурації |
| `restartPolicy` | Перевизначення `supervision` екосистеми на рівні застосунку (включно з `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`), що імпортує верифікований артефакт релізу виробника |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Скомпільована точка входу, точка входу перевірки лише для запитів та встановлений корінь межі для застосунків на основі релізу |
| `startupTimeout`| Максимальний час у мс для рукостискання готовності, перш ніж запуск вважатиметься невдалим (за замовчуванням: `60_000` мс для дочірніх процесів bootstrap, `30_000` мс для класичних застосунків зі `script`) |
| `watch`         | Відстеження файлів у режимі розробки: рядок = каталог; повна конфігурація; або `false` |
| `staticCheckoutFiles` | Точні відстежувані статичні браузерні активи, відносні до `cwd` (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) у класичних застосунках з `watch: false`, придатні для повторної атестації лише з чекауту через `omnitron sdk reattest` |

Запис екосистеми описує один застосунок. Оголошуйте кількість реплік в
окремих записах процесів `defineSystem` за допомогою `processes[].instances`; класичний
запис `script` запускає один процес. Загального перевизначення `instances` на рівні застосунку
немає. Множник, відмінний від одиниці, в наявній конфігурації відхиляється перед
змінами життєвого циклу замість мовчазного запуску меншої кількості процесів, ніж запитувалося.
Зміна розміру пулу під час виконання використовує `omnitron scale <app> <count> --process <pool>` і
не перезаписує оголошену топологію.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` містить 1–16 унікально іменованих перевірок. `intervalMs` (1–300 секунд,
за замовчуванням 5 секунд) обмежує повторне використання результату; `timeoutMs` (100 мс–10 секунд, за замовчуванням
3 секунди) обмежує кожну HTTP-перевірку. HTTP-проби оголошують `url`, опціональний успішний
`expectedStatus` та опціональний `expect` із 1–16 точними скалярними полями JSON.
Одна проба серцебиття (heartbeat) на класичний застосунок оголошує `file` відносно `cwd`
і `maxAgeMs` (1 секунда–24 години). Об'єднуйте кілька доменних перевірок у цьому звіті.
Застосунки з bootstrap повідомляють про виконану роботу через `hooks.onHealthCheck`.
Див. [приклади перевірки готовності та серцебиття](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Спостерігач файлової системи порівнює цілі сегменти шляху: `['test']` виключає каталог test; `['test/**']` не є glob-шаблоном і не збігається з жодним сегментом. Типові виключення містять `node_modules`, `dist`, `.git` і каталоги тестів. Зміни вихідного коду початкового завантаження використовують граф імпортів компілятора, включно з бібліотеками робочого простору. Докладніше про обидва режими спостерігача див. у [рецепті розробки](./recipes.md).

Спостереження є політикою застосунку в межах спільного власника. Встановлені релізи виключаються як зі спостерігачів, так і з компіляції вихідного коду, навіть якщо інші застосунки використовують режим розробки. Їхній параметр `releaseRoot` позначає межу встановленого виконання; квитанції запуску та перевірки цілісності все одно автентифікують його файли. Не додавайте `releaseRoot` до запису вихідного коду, щоб обійти допуск релізу.

`watch: false` пригнічує автоматичне перезбирання та перезапуск для запису вихідного коду; явний перезапуск усе одно компілює його поточні вихідні файли TypeScript. Вимкнення спостереження очікує завершення роботи спостерігача та скасовує поставлені в чергу автоматичні перезапуски. Увімкнення узгоджує зміни, внесені під час вимкненого стану, без потреби в новому редагуванні.

Якщо застосунок явно перевизначено, коли перезапуск уже зупиняє його, попередній запит на перезапуск скасовується, включно з ідентичним перевизначенням. Застосунок залишається зупиненим зі своїм поточним визначенням; перевірте його та запустіть явно. Лише вимкнення глобального спостереження дозволяє вже допущеному перезапуску завершитися, якщо визначення застосунку не змінилося.

Зупинка та відновлення встановленого стека зберігає його перевірений реліз незалежно від цієї політики спостереження. Ці гарантії вимагають оновленого власника виконання; оновлення самого лише контролера не може змінити спостерігача, вже завантаженого в старішому власнику.

### `IStackConfig` {#istackconfig}

Стек обмежує середовище в межах проєкту. Початкове завантаження та автоматичне відновлення допускають увімкнені стеки незалежно: локальна доступність Docker не блокує віддалене приєднання або стеки, що використовують зовнішню інфраструктуру. Помилки розгортання інфраструктури залишаються прив'язаними до відповідного стека, який повторює спроби з власним експоненційним відступом від однієї до п'ятнадцяти хвилин. Активні та деградовані стеки залишаються під наглядом застосунків; відновлення не перезапускає їх цілком.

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

| Поле                      | Дія                                                                                                                                                                                                                                      |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`                    | `local` — один хост; `remote` — один віддалений хост; `cluster` — багатовузлова конфігурація                                                                                                                                             |
| `infrastructureOwnership` | `stack` (типово) володіє розгортанням/міграціями; `controller` — згенероване розміщення на вузлі без володіння; `external` використовує явно налаштовані наявні сервіси                                                                   |
| `managedOrigin`           | Обов'язкова прив'язка вихідного проєкту/стека для розміщень `controller`; ніколи не виводиться з базового імені проєкту                                                                                                                   |
| `watch`                   | Типово `true` для керованих застосунків із вихідного коду; за потреби вимикайте явно                                                                                                                                                     |
| `nodes`                   | Для `remote`/`cluster`: список учасників `IStackNode`                                                                                                                                                                                    |
| `infrastructure`          | Перевизначення `infrastructure` екосистеми на рівні стека                                                                                                                                                                                |
| `settings`                | Префікс контейнерів, зсуви портів, змінні середовища, рівень журналювання                                                                                                                                                                |
| `apps`                    | `'all'` або явний список — які застосунки екосистеми запускаються в цьому стеку                                                                                                                                                          |
| `portRange`               | Автоматичне виділення портів для сервісів стека в межах цього діапазону                                                                                                                                                                  |
| `serviceOverrides`        | Посервісне перевизначення оголошеної інфраструктури (вказування на зовнішній хост тощо)                                                                                                                                                  |
| `capacity`                | Опційний `StackCapacity` (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, необов'язковий `monthlyCostPerHost`), що використовується командою `omnitron topology capacity` та під час допуску паузи при поступовому розгортанні |
| `release`                 | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }`                                                                                        |
| `installedHandoff`        | Локальні для отримувача вказівники встановлення перевіреного релізу (ніколи не передаються через RPC передачі)                                                                                                                            |

Режими без володіння застосовуються лише до локальних розміщень застосунків. Вони зберігають явні налаштування підключення застосунків, відхиляють оголошення інфраструктури на рівні стека та `serviceOverrides`, а також ігнорують типові параметри інфраструктури екосистеми, які можуть належати іншим стекам. Виявлення вимог не дає вузлу повноважень створювати сервіси на заміну або виконувати їхні міграції. Див. [володіння інфраструктурою](./infrastructure.md#infrastructure-ownership).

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

Кожен віддалений вузол запускає власний демон omnitron (зазвичай як
**slave**). Головний демон координує реплікацію стану через
сервіс `OmnitronSync`.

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

Зсуви портів дають вам змогу запускати стеки `dev` і `staging` паралельно
на одному хості:

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — політика перезапуску {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| Стратегія      | Поведінка                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------- |
| `one_for_one`  | Перезапустити лише застосунок, що зазнав збою; інші продовжують роботу                            |
| `one_for_all`  | Перезапустити всі застосунки, коли один зазнає збою (атомарний перезапуск стека)                  |
| `rest_for_one` | Перезапустити застосунок, що зазнав збою, + кожен застосунок, запущений після нього (каскадне виправлення) |

Типові значення: `one_for_one` / `5` перезапусків / вікно `60 000` мс /
експоненційний відступ `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Поле                    | Дія                                                                                                                                                                                                                                                                           |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `healthCheck.interval`  | Як часто виконуються перевірки (типово 15 с)                                                                                                                                                                                                                                  |
| `healthCheck.timeout`   | Граничний час очікування на одну перевірку (типово 5 с)                                                                                                                                                                                                                       |
| `metrics.interval`      | Періодичність зняття показників (типово 5 с)                                                                                                                                                                                                                                  |
| `metrics.historyMaxAge` | Тривалість постійного зберігання історії (типово `7d`); Titan перевіряє тривалість. На керованих головних вузлах із віртуальними `storageRoots` компонент `ControllerMetricsStorage` захищає резерви хоста й адаптує періодичність архівування ([спостережуваність](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention`     | Застарілий числовий параметр; не керує постійним сховищем                                                                                                                                                                                                                     |
| `alertSink`             | Необов'язкова ціль доставки Netron `{ app, service, method, host? }` для сповіщень демона                                                                                                                                                                                     |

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

`maxSize` і `maxFiles` обмежують ротовані **файли** на диску.
`databaseRetentionDays` обмежує **таблицю** — інше сховище з іншим
режимом відмови, і доки цього параметра не існувало, таблиця взагалі не мала обмежень:
хост розробки досяг 13 ГБ для `logs`. Два тижні — достатньо довго, щоб
розслідувати інцидент із вихідних, і достатньо коротко, щоб таблиця перестала
бути найбільшим об'єктом на диску.

Політика зберігання видаляє рядки, але не зменшує файл. Postgres утримує звільнені
сторінки всередині таблиці та використовує їх повторно, тому таблиця, яка була великою,
залишається великою на диску — `doctor` повідомляє про це окремо як `db.bloated` і
підказує вам звільнити простір за допомогою `VACUUM FULL` або `pg_repack`. Таблиця `logs`,
що значно більша за кількість її актуальних рядків, означає, що зберігання працює,
просто простір не повертається системі.

Демон **вимикає** очищення за строком зберігання, коли ключ відсутній в отриманій
конфігурації — помилкове типове значення, обране всередині збирача, видалило б історію,
яку ніхто не просив його видаляти. Конфігурації, завантажені звичайним способом, містять
наведене вище типове значення; зібрані вручну — ні.

Перевизначення для окремих застосунків містяться в `IAppDefinition.observability.logging`
(див. `defineSystem` нижче).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Коли налаштовано, Omnitron розгортає контейнер шлюзу OpenResty/Lua
для кожного стека — зворотний проксі, режим обслуговування (керований
з Redis), обмеження частоти запитів, майбутня PoW-капча.

## `defineSystem(definition)` — файл `bootstrap.ts` на рівні застосунку {#definesystemdefinition--per-app-bootstrapts}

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

### Поля верхнього рівня — `IAppDefinition` {#top-level-fields--iappdefinition}

| Поле             | Тип                                                                                                                                      | Обов'язкове |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | :---------: |
| `name`           | `string`                                                                                                                                 |      ✓      |
| `version`        | `string`                                                                                                                                 |      ✓      |
| `processes`      | `IProcessEntry[]` — має містити ≥ 1 елемента                                                                                             |      ✓      |
| `requires`       | `IAppRequirements` *(застаріле; використовуйте `omnitronConfig.infrastructure` у `config/default.json`)*                                 |             |
| `auth`           | Менеджер автентифікації на рівні застосунку / конфігурація JWT                                                                           |             |
| `config`         | `{ sources?, envPrefix? }`                                                                                                               |             |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                             |             |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                                   |             |
| `omnitronConfig` | `OmnitronAppConfig` — декларативна інфраструктура (база даних, redis, s3, власні сервіси)                                                |             |
| `env`            | `Record<string, string>`                                                                                                                 |             |
| `cwd`            | `string`                                                                                                                                 |             |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                       |             |

### `IProcessEntry` — основа `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Кожен запис стає рівно одним дочірнім процесом (fork) — або пулом із N процесів, якщо
`instances > 1`.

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

#### Топологія — міжпроцесна сервісна мережа {#topology--cross-process-service-mesh}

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

- `expose: true` — Omnitron автоматично виявляє метадані `@Service`
  із цього процесу та реєструє проксі у приватному контексті Netron
  застосунку. Пули використовують балансування навантаження при диспетчеризації; синглтони спрямовуються до свого
  поточного дочірнього процесу.
- `access: [...]` — список імен сервісів Netron, потрібних цьому
  процесу. Bootstrap впроваджує проксі в DI під токеном
  `createToken('topology:{ServiceName}')`.

Імена сервісів розв'язуються в межах одного запуску застосунку. Ідентичні імена в іншому
проєкті чи стеку є незалежними; дубльовані провайдери всередині одного застосунку спричиняють
помилку запуску. Див. [ізоляцію сервісів застосунку](./topology.md#application-service-isolation).

`access` оголошує впроваджені проксі сусідніх процесів. Процеси в одному застосунку спільно використовують
його приватний простір імен сервісів. Це не створює ізоляції на рівні ОС чи авторизації
для окремих методів між цими сусідніми процесами.

#### Транспорти {#transports}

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

Задайте `transports.http.port` або `.websocket.port`, щоб відкрити Netron
за цими протоколами з цього конкретного процесу.

#### Масштабування (режим пулу, `instances > 1`) {#scaling-pool-mode-instances--1}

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

Стратегія `auto` використовує автомасштабувальник `titan-pm` — оркестратор
додає або видаляє воркери на основі цільових показників. Стратегія `fixed` зберігає
оголошену кількість `instances` незалежно від навантаження.

#### Автентифікація на рівні процесу {#per-process-auth}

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

`auth: false` явно вимикає автентифікацію; якщо параметр пропущено, успадковується
автентифікація застосунку.

### `OmnitronAppConfig` — декларативна інфраструктура (файл `config/default.json` для кожного застосунку) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Розташовується у `config/default.json` під ключем `omnitron` (а не в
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
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` не зчитується; кожен застосунок отримує власну базу даних у спільному контейнері PostgreSQL стеку) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` не зчитується; кожен застосунок спільно використовує контейнер Redis стеку з призначеним індексом БД) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — власні контейнери     |

`services` вмикає спільні можливості, які демон підключає для вас, а не
інфраструктуру, яку він розгортає:

| Прапорець | Що підключає |
| --------- | ------------ |
| `discovery` | Реєструє застосунок у службі виявлення сервісів |
| `notifications` | Підключає застосунок до бази даних Redis для сповіщень |
| `pricing` | Впроваджує `pricingRedis` — хост, порт, пароль та **власний індекс бази даних Redis застосунку ціноутворення** — щоб цей застосунок міг зчитувати дані про ціни безпосередньо з джерела замість запитів через RPC |

Про `pricing` варто знати окремо: за задумом він працює між застосунками,
індекс бази даних виділяє демон, а не ви вручну, і
ніщо інше не надає застосунку підключення до Redis іншого застосунку.

Omnitron зчитує ці параметри, розгортає відсутню інфраструктуру та
під час запуску передає застосунку обчислені змінні середовища (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`). Застосунок ніколи не зашиває адреси
інфраструктури жорстко в коді.

→ Повний довідник: [Інфраструктура](./infrastructure.md).

### Хуки життєвого циклу {#lifecycle-hooks}

Поля `hooks` на рівні застосунку та на рівні процесу мають однакову структуру:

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

Хуки рівня процесу перевизначають хуки рівня застосунку. Використовуйте `beforeStart` для
базової перевірки схем, `prepare` (разом з `activation: 'after-ready'` для процесів з одним екземпляром
замість `afterStart`), щоб прив'язати активацію до підтвердженої готовності воркера та
проб (якщо будь-який процес оголошує `activation`, усталений `shutdown.timeout`
стає `15_000` мс / `PREPARED_SHUTDOWN_MS`), `afterStart` для попереднього прогріву кешу, а
`onHealthCheck` для передачі власних перевірок до проби стану. Повертайте іменовані
`checks` із практично корисними значеннями `message`: довільні поля на кшталт `details`
не входять до контракту перевірки стану процесу. Демон зберігає імена перевірок
і повідомлення як для CLI, так і для Console. Див. [готовність домену](./diagnostics.md#domain-readiness).

### Власні маршрути {#custom-routes}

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

Власні маршрути розміщуються поруч із сервісами, відкритими через Netron, на
тому самому HTTP-транспорті.

## Конфігурація демона — `IDaemonConfig` (не конфігурація проєкту) {#daemon-config--idaemonconfig-not-project-config}

Власна конфігурація демона — шляхи, порти, роль, кластер, секрети,
моніторинг стану — **не** міститься в `omnitron.config.ts`. Усталені значення
вбудовано в код (див. [Демон / усталені налаштування конфігурації](./daemon.md#daemon-configuration)).
Зберігайте підтримувану політику екземпляра у `~/.omnitron/config.json` (або у вибраному
`OMNITRON_HOME`). Прапорці CLI та змінні середовища перевизначають лише ті параметри,
які вони явно експортують. Це налаштування запуску, а не зміни під час виконання.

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
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? }; // intervalMs defaults to 60 000 ms in DEFAULT_DAEMON_CONFIG
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

Три додаткові параметри рівня екземпляра зберігаються в `SavedDaemonConfig`
(`~/.omnitron/config.json`), а не безпосередньо в `IDaemonConfig`: `webapp?: boolean`
(чи запускати сервер Console автоматично), `releaseStore?: ReleaseStoreConfig`
(S3-сумісне сховище артефактів `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`)
та `storageRoots?: StorageRootPolicy` (локальні для екземпляра ідентифікатори файлової системи, які зберігаються командою
`omnitron storage roots`, початково можуть бути задані через `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` і `OMNITRON_STORAGE_SCRATCH_ROOT`, ніколи не об'єднуються
з видимими через RPC налаштуваннями демона, а також активують
[`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) на
керованих майстрах за налаштування у віртуальному режимі).

### Політика резервного копіювання баз даних {#database-backup-policy}

Об'єднайте це поле з наявним файлом `config.json` демона, зберігши інші його
налаштування та приватні права доступу до файлу:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Значення є додатним цілим числом у мілісекундах, щонайбільше `86400000` (24 години).
Якщо параметр пропущено, вибирається 30 хвилин. Той самий часовий бюджет покриває кожен локальний або Docker-дамп
та відновлення PostgreSQL, включно з потоками, стисненням і надійною публікацією файлу. Некоректні значення блокують запуск до того, як RPC резервного копіювання та розклади стануть
доступними. Передавання об'єктів S3 та архіви Tor не використовують це налаштування.

Завантажте змінену політику через запланований перезапуск або перевірену
[заміну бекенда](./backend-handoff.md). Переглянути чинний
`databaseTimeoutMs` та останній запланований прохід можна за допомогою
`omnitron backup schedules --json`. Граничний час враховує час, витрачений на запис
архіву, що зростає. Після вичерпання часу діагностика повідомляє фазу та кількість оброблених
байтів архіву. Для gzip-дампа це кількість стиснутих байтів. PostgreSQL окремо повідомляє
прогрес передавання нестиснутих даних. Збільшуючи часовий бюджет, переконайтеся, що у сховищі достатньо місця для
всього архіву. SQL-команди, застосовані до завершення часу відновлення,
можуть залишитися в базі даних. Див. [резервне копіювання та відновлення](./cli.md#backups).

#### Виключення локальних баз даних із запланованих дампів {#scheduled-database-exclusions}

Починаючи з версії 0.4.13, до `config.json` демона додано `backups.scheduledDatabaseExclusions`.
Задайте його як список точних цілей
`project/stack/database`. Запис з іменем `project/stack` охоплює кожну
базу даних PostgreSQL у цьому стеку на цьому хості. Наприклад, розробник може
виключити відтворюваний кеш і тимчасове середовище, тоді як наявний щогодинний
розклад продовжить захищати інші бази даних.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Пропущений або порожній список включає кожну придатну базу даних. Демон застосовує
політику під час запуску до запланованих проходів `all`, `full` та проходів окремих баз даних.
Резервні копії площини керування, стану демона та інших ресурсів зберігають свою звичайну область охоплення.
Після перевіреного перезапуску або заміни бекенда команда `omnitron backup schedules --json`
показує завантажені виключення, доступні бази даних, які вони охоплюють, та виключення,
зафіксовані кожним проходом. Ручне резервне копіювання та відновлення й надалі використовують зафіксоване походження
бази даних. Запланована ротація зберігає архіви, що належать виключеній базі даних. Вона
також зберігає старіші архіви, якщо їхнє зафіксоване походження може відповідати виключенню.
Інші бази даних зберігають звичайну ротацію.

## DTO середовища виконання (повертаються через RPC) {#runtime-dtos-returned-by-rpc}

Ці структури з'являються у JSON-виводі `omnitron status` та в
даних вебзастосунку.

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

Визначені у `src/config/types.ts` — зверніться до цього файлу за точними структурами
полів (`AggregatedHealthDto.apps[name]` також містить необов'язкове поле `observedAt`). CLI та вебзастосунок використовують їх безпосередньо через
типізований `DaemonClient`.

## Валідація {#validation}

`defineSystem()` виконує синхронну валідацію під час завантаження модуля за допомогою `validateProcessTopology`
(також експортується з `@omnitron-dev/omnitron` і `@omnitron-dev/omnitron/config`):

| Перевірка                                     | Виняток                                         |
| --------------------------------------------- | ----------------------------------------------- |
| `name` відсутнє або не є рядком               | `DefineSystemError`                             |
| `processes` порожній                          | `DefineSystemError('At least one process must be defined')` |
| Непрості або неперелічувані дескриптори процесів | `DefineSystemError` (`validateProcessTopology`) |
| Процес без `name`                             | `DefineSystemError('Every process must have a name')` |
| Процес без `module`                           | `DefineSystemError('Process X must have a module path')` |
| Дубльоване ім'я процесу                       | `DefineSystemError('Duplicate process name X')` |
| HTTP-порт не є цілим числом 1–65535           | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket-порт не є цілим числом 1–65535      | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Фіксований HTTP/WS-порт із `instances > 1` або перекриттям адрес прив'язки (`0.0.0.0`, `[::]`, канонізований IPv6) | `DefineSystemError` (`validateProcessTopology`) |
| Недійсні межі автомасштабування (має виконуватися `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` із `instances > 1`, відсутнім `hooks.prepare` або в поєднанні з `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` у процесі без HTTP/WS-порту або з несеріалізованою політикою | `DefineSystemError` (`validateRateLimits`) |

Недійсні конфігурації завершуються помилкою на етапі `import('bootstrap.js')` — демон
виводить помилку й позначає застосунок як `errored`.

## Поведінка завантажувача {#loader-behaviour}

`loadEcosystemConfig(cwd)` у `loader.ts` перевіряє `omnitron.config.ts`,
`omnitron.config.js` і `omnitron.config.mjs` **безпосередньо всередині `cwd`** — він
не обходить батьківські каталоги. Під час запуску `omnitron up` пошук конфігурації перевіряє:

1. Явно переданий `--config <path>`.
2. Явно переданий `--project <name>` у реєстрі проєктів.
3. Зареєстрований проєкт, що відповідає `cwd` (`omnitron.config.ts` безпосередньо в `cwd`).
4. Перший зареєстрований проєкт, а потім `loadEcosystemConfig(cwd)`.

Стеки, визначені користувачем і збережені в `omnitron.stacks.json` у каталозі проєкту,
об'єднуються під оголошеннями з `omnitron.config.ts` (у разі збігу імен пріоритет
має `config.stacks`). `@omnitron-dev/omnitron/config` також експортує
`createOmnitronConfigSchema(z)` (валідатор Zod для блока `omnitron` у
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` і `DAEMON_SERVICE_ID`.

Поле `cwd` в `IEcosystemAppEntry` автоматично встановлюється на каталог
конфігурації, що оголосила застосунок — відносні шляхи всередині запису застосунку
розв'язуються відносно кореня проєкту, а не робочого каталогу демона.
Перевизначати це вручну потрібно рідко.

## Рекомендована структура {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — скомпільований артефакт
  - `ingest/`
- `infra/`
  - `nginx/` — конфігурації шлюзу (на які посилається ecosystem.gateway)
- `package.json`
:::

## Антипатерни {#anti-patterns}

- **Зберігання секретів в `omnitron.config.ts`.** Цей файл потрапляє до
  репозиторію. Використовуйте `omnitron secret set` і зчитуйте значення через `process.env`
  усередині застосунку.
- **Поєднання `bootstrap` і `script` в одному застосунку.** Оберіть щось одне:
  `bootstrap` для нового коду, `script` — лише для застарілих класичних
  застосунків.
- **Жорстке задання номерів портів у різних стеках.** Використовуйте `portOffsets`, щоб
  середовища dev / staging могли співіснувати на одному хості.
- **`instances > 1` без `topology.expose`.** Воркери пулу
  невидимі для сусідніх процесів без `expose`. Або додайте його, або
  відмовтеся від пулу.
- **`critical: true` всюди.** Тоді будь-який збій зупинятиме
  демона. Залиште `critical` лише для того єдиного застосунку, без якого
  розгортання справді втрачає сенс.
- **Ручне редагування `config/default.json` для додавання інфраструктури**
  замість використання `OmnitronAppConfig`. Схема проходить
  валідацію — декларативний підхід є правильним.

## Політика інтерактивного SSH {#interactive-ssh-policy}

`IDaemonConfig.terminal` приймає `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` і `disconnectTimeoutMs` під час програмного створення або запуску демона (`DaemonStartOptions`). Ці параметри не зчитуються з `omnitron.config.ts`. Див. [таблицю політики SSH і значення за замовчуванням](./terminal.md#session-lifetime-and-limits).


## Експорти файлового робочого простору {#file-workspace-exports}

Параметр `files` у `~/.omnitron/config.json` налаштовує доступ адміністратора до файлів на рівні вузла; це не параметр екосистеми проєкту. Якщо його не вказано, відкривається файлова система `/` у межах прав ОС демона. Установіть `enabled: false` або `roots: []`, щоб вимкнути експорти. Явний масив `roots` замінює значення за замовчуванням на записи `{ id, label, path, readOnly? }`. Приклади конфігурації та обмеження див. у розділі [Файловий робочий простір](./files.md#configure-access-per-node).

## Див. також {#see-also}

- [Архітектура](./architecture.md) — чим керують ці конфігурації
- [Демон](./daemon.md) — власна конфігурація та життєвий цикл
- [Оркестратор](./orchestrator.md) — у що перетворюється `defineSystem`
  під час запуску
- [Інфраструктура](./infrastructure.md) — детальний огляд `OmnitronAppConfig`
- [CLI](./cli.md) — команди, які зчитують цю конфігурацію
