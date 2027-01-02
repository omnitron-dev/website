---
sidebar_position: 7
id: "uk/omnitron/configuration"
slug: "/uk/docs/omnitron/configuration"
title: "Конфігурація"
description: "Кожне поле omnitron.config.ts, defineEcosystem() та defineSystem()."
locale: "uk"
canonicalId: "omnitron/configuration"
canonicalSha256: "cb817ef99f9a8814"
---

# Конфігурація {#configuration}

Один репозиторій — це один [проєкт із багатьма стеками](./projects.md). Використовуйте кореневу конфігурацію для спільних визначень застосунків; додаткові конфігурації можуть додавати іменовані стеки без створення додаткових проєктів.

Робота Omnitron визначається двома файлами:

| Файл | Призначення | Імпорти |
| ---- | ----------- | ------- |
| `omnitron.config.ts` (корінь репозиторію) | **Екосистема** — які застосунки існують, стеки, інфраструктура | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (для кожного застосунку) | **Система** — які процеси запускає застосунок | `defineSystem({ ... })` |

Екосистема експортує дані або фабрику як `default`; bootstrap-файл експортує своє визначення системи. Завантажувач екосистеми перевіряє вибраний каталог проєкту на наявність `omnitron.config.ts`, далі `.js`, далі `.mjs`. Конкретний файл можна вказати за допомогою `loadEcosystemConfigFile`. Демон зчитує bootstrap-файл кожного застосунку під час запуску.

Перевірено відповідно до `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts, define-system.ts, defaults.ts).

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

Супервізор, моніторинг і логування використовують значення за замовчуванням, якщо відповідні розділи конфігурації пропущено.

### Фабрики та свіже зчитування конфігурації {#factories-and-fresh-configuration-reads}

Асинхронна фабрика може відокремлювати вхідні дані збірки від секретів часу виконання:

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

`runtime` є фазою за замовчуванням. Звичайний збирач релізів передає `release`; йому не потрібно зчитувати токен із наведеного прикладу. Вибраний у прикладі застосунок усе одно повинен оголошувати bootstrap, скрипт або точне посилання на реліз. Вхідні дані збірки та імпортовані реєстрації беруть участь у [допуску джерел](./releases.md).

Кожне зчитування обчислює фактичний файл і його повний нативний граф імпортів у новому короткоживучому процесі. Зміна транзитивного імпорту набуває чинності під час наступного перезавантаження; жодного кешу ESM чи CommonJS від попереднього вибору не зберігається. TypeScript, `import.meta.url`, `createRequire`, робочий каталог виклику та поточне середовище зберігають свої звичайні значення. Відносні шляхи застосунків згодом прив'язуються до каталогу конфігурації; явно вказаний абсолютний `cwd` зберігається.

Фабрика повертає прості декларативні об'єкти, масиви та скінченні примітивні значення. Необов'язкові значення `undefined` зберігаються. Функції всередині результату, аксесори, екземпляри класів, цикли, символи та значення bigint відхиляються, а не тихо видаляються чи приводяться до іншого типу. Розміщуйте виконувані хуки життєвого циклу в `defineSystem`, а не в результаті екосистеми. Фабрика не повинна запускати сервіси або покладатися на зміну `process.env` контролера: її процес завершується після зчитування. Конфігурація залишається довіреним виконуваним кодом із доступом до файлової системи та мережі; ця ізоляція контролює свіжість і час життя, а не дозволи.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` за замовчуванням становить 60 секунд і приймає додатне значення до десяти хвилин. Зчитування визначень та екосистеми використовують той самий життєвий цикл дочірнього процесу: сторона виклику чекає на результат і завершення процесу, дедлайн примусово завершує зчитувач, а відключення батьківського процесу перериває незавершене асинхронне зчитування. Вивід є приватним і обмежений 1 МіБ; повернені дані обмежені 16 МіБ. Помилки зберігають обмежену за обсягом причину та першопричину з очищеними обліковими даними. Вивід під час імпорту не засмічує JSON виводу CLI.

### Поля верхнього рівня — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Поле           | Тип                                                        | Обов'язкове | За замовчуванням                     |
| -------------- | ---------------------------------------------------------- | :---------: | ------------------------------------ |
| `project`      | `string`                                                   |             | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |      ✓      | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |             | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |             | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |             | порт `8080`, образ `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |             | one_for_one / 5 / 60 000 мс / expo (необов'язкове в `defineEcosystem`, заповнюється в обчисленому `IEcosystemConfig`) |
| `monitoring`   | `{ healthCheck, metrics }`                                 |             | 15 с / 5 с (необов'язкове в `defineEcosystem`, заповнюється в обчисленому `IEcosystemConfig`) |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |             | info / 50 МБ / 10 / true / 14 днів (необов'язкове в `defineEcosystem`, заповнюється в обчисленому `IEcosystemConfig`) |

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
| `name`          | Унікальний ідентифікатор застосунку — використовується кожною командою CLI |
| `bootstrap`     | Шлях до вихідного або скомпільованого bootstrap-файлу, відносний до `cwd` або абсолютний |
| `script`        | Шлях до класичного `main.ts` (застарілі однопроцесні застосунки)          |
| `enabled`       | `false` пропускає застосунок під час `startAll`                           |
| `critical`      | Падіння понад `maxRestarts` призводить до зупинки **демона**              |
| `dependsOn`     | Чекати, доки ці застосунки не повідомлять про справний стан, перш ніж запускати поточний |
| `env`           | Змінні середовища рівня застосунку, які об'єднуються поверх змінних середовища процесу |
| `cwd`           | Базовий каталог для відносних шляхів; автоматично встановлюється на каталог конфігурації |
| `restartPolicy` | Перевизначення `supervision` екосистеми на рівні застосунку (зокрема `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) для імпорту перевіреного артефакту релізу виробника |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Скомпільована точка входу, точка входу для перевірки лише запитів (request-only) та корінь встановленої межі для застосунків на базі релізу |
| `startupTimeout`| Максимальний час у мс для рукостискання готовності перед тим, як запуск вважатиметься невдалим (за замовчуванням: `60_000` мс для дочірніх bootstrap-процесів, `30_000` мс для класичних застосунків зі `script`) |
| `watch`         | Відстеження файлів у режимі розробки: рядок = каталог; повна конфігурація; або `false` |
| `staticCheckoutFiles` | Точні відстежувані статичні браузерні ресурси, відносні до `cwd` (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`), у класичних застосунках із `watch: false`, які підлягають `omnitron sdk reattest` лише для чекауту |

Запис екосистеми описує один застосунок. Оголошуйте кількість реплік на окремих записах процесів у `defineSystem` за допомогою `processes[].instances`; класичний запис `script` запускає один процес. Загального перевизначення `instances` на рівні всього застосунку не існує. Невідповідний одиниці множник у наявній конфігурації відхиляється до змін життєвого циклу замість того, щоб тихо запускати менше процесів, ніж запитано. Зміна розміру пулу під час виконання використовує `omnitron scale <app> <count> --process <pool>` і не перезаписує оголошену топологію.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` містить від 1 до 16 перевірок з унікальними назвами. `intervalMs` (1–300 секунд, за замовчуванням 5 секунд) обмежує повторне використання результату; `timeoutMs` (100 мс–10 секунд, за замовчуванням 3 секунди) обмежує кожну HTTP-перевірку. HTTP-проби оголошують `url`, необов'язковий успішний `expectedStatus` і необов'язковий `expect` з 1–16 точними скалярними JSON-полями. Одна heartbeat-проба на класичний застосунок оголошує `file` відносно `cwd` і `maxAgeMs` (1 секунда–24 години). Поєднуйте кілька доменних перевірок у цьому звіті. Застосунки з bootstrap повідомляють про виконану роботу через `hooks.onHealthCheck`. Див. [приклади перевірки готовності та heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Спостерігач файлової системи порівнює цілі сегменти шляху: `['test']` виключає тестовий каталог; `['test/**']` не є glob-шаблоном і не відповідає жодному сегменту. Типово виключаються `node_modules`, `dist`, `.git` та тестові каталоги. Відстеження змін початкового коду завантаження використовує граф імпортів компілятора, включно з бібліотеками робочої області. Див. [рецепт розробки](./recipes.md) для опису обох режимів спостерігача.

Спостереження є політикою застосунку в межах спільного власника. Встановлені релізи виключені як зі спостерігачів, так і з компіляції початкового коду, навіть якщо інші застосунки використовують режим розробки. Їхній `releaseRoot` позначає межу встановленого виконання; квитанції запуску та перевірки цілісності все одно автентифікують його файли. Не додавайте `releaseRoot` до запису початкового коду, щоб обійти допуск релізу.

`watch: false` пригнічує автоматичне перезбирання та перезапуск для запису початкового коду; явний перезапуск все одно компілює його поточний код TypeScript. Вимкнення спостереження очікує на звільнення ресурсів спостерігача та скасовує автоматичні перезапуски, що стоять у черзі. Його ввімкнення узгоджує зміни, внесені під час вимкненого стану, не вимагаючи ще одного редагування.

Якщо застосунок явно перевизначено, коли перезапуск уже зупиняє його, попередній запит на перезапуск скасовується, включно з ідентичним перевизначенням. Застосунок залишається зупиненим зі своїм поточним визначенням; перевірте його та запустіть явно. Саме лише вимкнення глобального спостереження дозволяє вже допущеному перезапуску завершитися, якщо визначення застосунку не змінилося.

Зупинка та відновлення встановленого стеку зберігає його перевірений реліз незалежно від цієї політики спостереження. Ці гарантії вимагають оновленого власника виконання; оновлення лише контролера не може змінити спостерігач, уже завантажений у старішому власнику.

### `IStackConfig` {#istackconfig}

Стек обмежує середовище в межах проєкту. Початкове завантаження та автоматичне відновлення допускають увімкнені стеки незалежно: локальна доступність Docker не блокує віддалене підключення або стеки, що використовують зовнішню інфраструктуру. Збої розгортання інфраструктури залишаються прив'язаними до відповідного стеку, який повторює спроби з власною експоненційною затримкою від однієї до п'ятнадцяти хвилин. Робочі та деградовані стеки залишаються під наглядом застосунків; відновлення не перезапускає їх повністю.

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

| Поле              | Ефект                                                                               |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — один хост; `remote` — один віддалений хост; `cluster` — багатовузловий |
| `infrastructureOwnership` | `stack` (типово) володіє розгортанням/міграціями; `controller` — згенерований розподіл вузла без володіння; `external` використовує явно налаштовані наявні сервіси |
| `managedOrigin`   | Обов'язкова прив'язка вихідного проєкту/стеку для розподілів `controller`; ніколи не виводиться з базового імені проєкту |
| `watch`           | Типово `true` для керованих застосунків із початкового коду; вимикайте явно за потреби |
| `nodes`           | Для `remote`/`cluster`: список учасників `IStackNode`                              |
| `infrastructure`  | Перевизначення `infrastructure` екосистеми на рівні стеку                           |
| `settings`        | Префікс контейнерів, зміщення портів, змінні оточення, рівень логування             |
| `apps`            | `'all'` або явний список — які застосунки екосистеми працюють у цьому стеку         |
| `portRange`       | Автоматичний розподіл портів для сервісів стеку в межах цього діапазону            |
| `serviceOverrides`| Перевизначення оголошеної інфраструктури на рівні сервісу (вказівка на зовнішній хост тощо) |
| `capacity`        | Додатковий `StackCapacity` (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, необов'язковий `monthlyCostPerHost`), що використовується командою `omnitron topology capacity` та допуском паузи при поступовому розгортанні |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Локальні для отримувача вказівники встановлення перевіреного релізу (ніколи не передаються через RPC передачі керування) |

Режими без володіння застосовуються лише до локальних розподілів застосунків. Вони зберігають явні налаштування підключення застосунків, відхиляють оголошення інфраструктури на рівні стеку та `serviceOverrides`, а також ігнорують типові налаштування інфраструктури екосистеми, які можуть належати іншим стекам. Виявлення вимог не надає вузлу повноважень створювати сервіси на заміну або виконувати їхні міграції. Див. [володіння інфраструктурою](./infrastructure.md#infrastructure-ownership).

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

Кожен віддалений вузол запускає власний демон omnitron (зазвичай як **підлеглий**). Головний демон координує реплікацію стану через сервіс `OmnitronSync`.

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

Зміщення портів дозволяють запускати стеки `dev` та `staging` поруч на одному хості:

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

| Стратегія       | Поведінка                                                              |
| --------------- | ---------------------------------------------------------------------- |
| `one_for_one`   | Перезапускати лише застосунок, що впав; інші продовжують роботу        |
| `one_for_all`   | Перезапускати всі застосунки при падінні одного (атомарний перезапуск стеку) |
| `rest_for_one`  | Перезапускати застосунок, що впав, + кожен застосунок, запущений після нього (каскадне виправлення) |

Типові значення: `one_for_one` / `5` перезапусків / вікно `60 000` мс /
експоненційна затримка `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Поле                      | Ефект                                          |
| ------------------------- | ---------------------------------------------- |
| `healthCheck.interval`    | Частота виконання перевірок стану (типово 15 с) |
| `healthCheck.timeout`     | Таймаут на одну перевірку (типово 5 с)          |
| `metrics.interval`        | Інтервал збору зразків (типово 5 с)             |
| `metrics.historyMaxAge`   | Тривалість постійної історії (типово `7d`); Titan валідує тривалість. На керованих головних вузлах із віртуальними `storageRoots` компонент `ControllerMetricsStorage` захищає резерви хосту та адаптує періодичність архівування ([спостережуваність](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention`       | Застаріле числове налаштування; не керує постійним сховищем |
| `alertSink`               | Необов'язкова ціль доставки Netron `{ app, service, method, host? }` для сповіщень демона |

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

`maxSize` та `maxFiles` обмежують ротовані **файли** на диску.
`databaseRetentionDays` обмежує **таблицю** — інше сховище з іншим режимом
відмови, і до його появи таблиця не мала жодного обмеження: хост розробки
досяг 13 ГБ у `logs`. Двох тижнів достатньо, щоб розслідувати інцидент із
вихідних, і достатньо мало, щоб таблиця перестала бути найбільшим об'єктом на диску.

Утримання видаляє рядки; воно не зменшує розмір файлу. Postgres зберігає звільнені
сторінки всередині таблиці та повторно використовує їх, тому таблиця, яка була
великою, залишається великою на диску — `doctor` повідомляє про це окремо як
`db.bloated` і підказує вивільнити місце за допомогою `VACUUM FULL` або
`pg_repack`. Таблиця `logs`, значно більша за кількість її живих рядків, означає,
що утримання працює, а місце просто не повертається.

Демон **вимикає** утримання, коли ключ відсутній в отриманій конфігурації — хибне
типове значення, обране всередині колектора, видаляло б історію, яку ніхто не
просив видаляти. Конфігурації, завантажені звичайним способом, містять наведене
вище типове значення; зібрана вручну — ні.

Перевизначення на рівні окремого застосунку містяться в
`IAppDefinition.observability.logging` (див. `defineSystem` нижче).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Коли налаштовано, Omnitron розгортає контейнер шлюзу OpenResty/Lua для кожного
стеку — зворотний проксі, режим обслуговування (керований з Redis), обмеження
швидкості запитів, майбутня PoW-капча.

## `defineSystem(definition)` — `bootstrap.ts` на рівні застосунку {#definesystemdefinition--per-app-bootstrapts}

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
| `processes`      | `IProcessEntry[]` — має містити ≥ 1                                                                                                      |      ✓      |
| `requires`       | `IAppRequirements` *(застаріле; використовуйте `omnitronConfig.infrastructure` у `config/default.json`)*                                 |             |
| `auth`           | Конфігурація менеджера автентифікації / JWT на рівні застосунку                                                                          |             |
| `config`         | `{ sources?, envPrefix? }`                                                                                                               |             |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                             |             |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                                   |             |
| `omnitronConfig` | `OmnitronAppConfig` — декларативна інфраструктура (база даних, redis, s3, користувацькі сервіси)                                         |             |
| `env`            | `Record<string, string>`                                                                                                                 |             |
| `cwd`            | `string`                                                                                                                                 |             |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                       |             |

### `IProcessEntry` — основа `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Кожен запис стає рівно одним форком (або пулом із N форків, якщо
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

#### Топологія — міжпроцесна сервісна сітка {#topology--cross-process-service-mesh}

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
  застосунку. Пули використовують диспетчеризацію з балансуванням навантаження; синглтони слідують за своїм
  поточним дочірнім процесом.
- `access: [...]` — список імен сервісів Netron, потрібних цьому
  процесу. Bootstrap впроваджує проксі у DI під токеном
  `createToken('topology:{ServiceName}')`.

Імена сервісів розв'язуються в межах одного запуску застосунку. Ідентичні імена в іншому
проєкті або стеку є незалежними; дубльовані провайдери всередині одного застосунку спричиняють збій
запуску. Див. [ізоляція сервісів застосунку](./topology.md#application-service-isolation).

`access` оголошує впроваджені сусідні проксі. Процеси в одному застосунку спільно використовують
його приватний простір імен сервісів. Це не створює ізоляції на рівні ОС або по-методної
авторизації між цими сусідніми процесами.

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

Установіть `transports.http.port` або `.websocket.port`, щоб відкрити Netron
за цими протоколами для цього конкретного процесу.

#### Масштабування (режим пулу, `instances > 1`) {#scaling-pool-mode-instances--1}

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

Стратегія `auto` використовує автомасштабувальник `titan-pm` — оркестратор
додає / видаляє воркери відповідно до цільових показників (за замовчуванням
`maxInstances: instances * 4`, `targetCPU: 70`, `targetMemory: 80`,
`queueThreshold: 10` та `cooldownPeriod: 30_000`, якщо не задано). `fixed` зберігає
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

`auth: false` явно вимикає автентифікацію; якщо параметр опущено, успадковується автентифікація
застосунку.

### `OmnitronAppConfig` — декларативна інфраструктура (`config/default.json` на рівні застосунку) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Міститься у `config/default.json` під ключем `omnitron` (не в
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
| `infrastructure`  | `Record<string, IServiceRequirement>` — користувацькі контейнери |

`services` вмикає спільні можливості, які демон підключає для вас, а не
інфраструктуру, яку він розгортає:

| Прапорець | Що підключає |
| --------- | ------------ |
| `discovery` | Реєструє застосунок у сервісі виявлення (service discovery) |
| `notifications` | Підключає застосунок до бази даних Redis для сповіщень |
| `pricing` | Впроваджує `pricingRedis` — хост, порт, пароль та **власний індекс бази даних Redis застосунку ціноутворення**, щоб цей застосунок міг зчитувати дані про ціни безпосередньо з джерела замість запитів через RPC |

Про `pricing` варто знати окремо: за задумом це міжзастосункова можливість,
індекс бази даних виділяється демоном, а не прописується вами вручну, і
ніщо інше не надає застосунку підключення до Redis іншого застосунку.

Omnitron зчитує ці параметри, розгортає відсутню інфраструктуру та
впроваджує розв'язані змінні середовища (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) у застосунок під час запуску. Застосунок ніколи не зашиває
адреси інфраструктури жорстко в код.

→ Повний довідник: [Інфраструктура](./infrastructure.md).

### Хуки життєвого циклу {#lifecycle-hooks}

Хуки рівня застосунку та рівня процесу мають однакову структуру:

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

Хуки рівня процесу перевизначають хуки рівня застосунку. Для записів модулів класів (зокрема
іменованих експортів) `afterCreate(app, RootModule)` отримує точний завантажений
`ModuleConstructor`, переданий до `Application.create`, щоб локальні прив'язки воркера та
[`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations)
мали спільну ідентичність класу без розбіжностей подвійного бандлінгу (відсутньо для фабричних або
просторових (namespace) резервних варіантів; наявні одноаргументні хуки `afterCreate(app)` залишаються
сумісними). Використовуйте `beforeStart` для
перевірки коректності схеми, `prepare` (з `activation: 'after-ready'` на одноекземплярних
процесах замість `afterStart`) для блокування активації до підтвердженої готовності воркера та проби
(коли будь-який процес оголошує `activation`, значення за замовчуванням для `shutdown.timeout`
стає `15_000` мс / `PREPARED_SHUTDOWN_MS`), `afterStart` для прогрівання кешу,
`onHealthCheck` для передачі користувацьких перевірок до проби стану. Повертайте іменовані
`checks` із практичними значеннями `message`: довільні поля на кшталт `details`
не входять до контракту стану процесу. Демон зберігає імена перевірок
та повідомлення як для CLI, так і для Console. Див. [готовність домену](./diagnostics.md#domain-readiness).

### Користувацькі маршрути {#custom-routes}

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

Користувацькі маршрути працюють поруч із сервісами, відкритими через Netron, на
тому самому HTTP-транспорті.

## Конфігурація демона — `IDaemonConfig` (не конфігурація проєкту) {#daemon-config--idaemonconfig-not-project-config}

Власна конфігурація демона — шляхи, порти, роль, кластер, секрети,
монітор стану (`health-monitor`) — **не** міститься в `omnitron.config.ts`. Значення за замовчуванням
вшиті в код (див. [Демон / налаштування конфігурації за замовчуванням](./daemon.md#daemon-configuration)).
Зберігайте підтримувану політику екземпляра у `~/.omnitron/config.json` (або у вибраному
`OMNITRON_HOME`). Прапорці CLI та змінні середовища перевизначають лише ті параметри,
які вони явно відкривають. Це параметри запуску, а не зміни на льоту.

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

Три додаткові параметри рівня екземпляра зберігаються в `SavedDaemonConfig`
(`~/.omnitron/config.json`), а не безпосередньо в `IDaemonConfig`: `webapp?: boolean`
(чи запускати сервер Console автоматично), `releaseStore?: ReleaseStoreConfig`
(S3-сумісне сховище артефактів `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`)
та `storageRoots?: StorageRootPolicy` (локальні для екземпляра ідентифікатори файлових систем, збережені командою
`omnitron storage roots`, які можна початково задати через `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` та `OMNITRON_STORAGE_SCRATCH_ROOT`, що ніколи не зливаються
у видимі через RPC параметри демона, а також активують
[`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) на
керованих майстер-вузлах у віртуальному режимі).

### Політика резервного копіювання баз даних {#database-backup-policy}

Додайте це поле до наявного `config.json` демона, зберігаючи його інші
параметри та приватні права доступу до файлу:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Значення є додатним цілим числом у мілісекундах, щонайбільше `86400000` (24 години).
Якщо параметр опущено, вибирається 30 хвилин. Той самий бюджет часу охоплює кожний локальний або Docker-дамп
та відновлення PostgreSQL, включно з потоками, стисненням і надійною публікацією файлу.
Некоректні значення блокують запуск ще до того, як RPC резервного копіювання та розклади стануть
доступними. Передавання об'єктів S3 та архіви Tor не використовують цей параметр.

Завантажуйте змінену політику через плановий перезапуск або перевірену
[заміну бекенду](./backend-handoff.md). Зчитайте фактичне значення
`databaseTimeoutMs` та останній плановий прохід командою
`omnitron backup schedules --json`. Дедлайн включає час, витрачений на запис
архіву, що зростає. Після вичерпання часу діагностика повідомляє фазу та обсяг оброблених байтів архіву.
Для gzip-дампу це число є кількістю стиснутих байтів. PostgreSQL повідомляє
прогрес нестисненого передавання окремо. Переконайтеся, що у сховищі достатньо місця для
всього архіву, перш ніж збільшувати бюджет. SQL, застосований до завершення відновлення через таймаут,
може залишатися в базі даних. Див. [резервне копіювання та відновлення](./cli.md#backups).

#### Виключення локальних баз даних із планових дампів {#scheduled-database-exclusions}

Джерело версії 0.4.13 додає `backups.scheduledDatabaseExclusions` до `config.json`
демона. Установіть у ньому список точних цілей
`project/stack/database`. Запис із назвою `project/stack` охоплює кожну
базу даних PostgreSQL у цьому стеку на даному хості. Наприклад, розробник може
виключити відтворюваний кеш і тимчасове (scratch) середовище, тоді як чинний щогодинний
розклад продовжить захищати інші бази даних.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Опущений або порожній список включає кожну придатну базу даних. Демон застосовує
цю політику під час запуску до планових проходів `all`, `full` та проходів окремих баз даних.
Резервні копії площини керування, стану демона та інших ресурсів зберігають свій звичайний обсяг.
Після перевіреного перезапуску або заміни бекенду `omnitron backup schedules --json`
показує завантажені виключення, доступні бази даних, які вони охоплюють, та виключення,
зафіксовані кожним проходом. Ручне резервне копіювання та відновлення й надалі використовують зафіксоване походження бази даних.
Планова ротація зберігає архіви, що належать до виключеної бази даних. Вона
також зберігає старіші архіви, якщо їхнє зафіксоване походження може відповідати виключенню.
Для інших баз даних зберігається звичайна ротація.

## DTO часу виконання (повертаються через RPC) {#runtime-dtos-returned-by-rpc}

Ці структури з'являються в JSON-виводі `omnitron status` та в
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

Визначені в `src/config/types.ts` — зверніться туди по точні структури
полів (`AggregatedHealthDto.apps[name]` також містить необов'язкове поле `observedAt`). CLI та вебзастосунок споживають їх безпосередньо через
типізований `DaemonClient`.

## Валідація {#validation}

`defineSystem()` виконує синхронну валідацію під час завантаження модуля за допомогою `validateProcessTopology`
(також експортується з `@omnitron-dev/omnitron` та `@omnitron-dev/omnitron/config`):

| Перевірка                                     | Виняток                                         |
| --------------------------------------------- | ----------------------------------------------- |
| `name` відсутній або не є рядком              | `DefineSystemError`                             |
| `processes` порожній                          | `DefineSystemError('At least one process must be defined')` |
| Непрості або неперелічувані дескриптори процесів | `DefineSystemError` (`validateProcessTopology`) |
| Процес без `name`                             | `DefineSystemError('Every process must have a name')` |
| Процес без `module`                           | `DefineSystemError('Process X must have a module path')` |
| Дублікат імені процесу                        | `DefineSystemError('Duplicate process name X')` |
| HTTP-порт не є цілим числом у діапазоні 1–65535 | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket-порт не є цілим числом у діапазоні 1–65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Фіксований HTTP/WS-порт із `instances > 1` або перетин адрес прив'язки (`0.0.0.0`, `[::]`, канонізований IPv6) | `DefineSystemError` (`validateProcessTopology`) |
| Некоректні межі автомасштабування (має виконуватися `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` з `instances > 1`, відсутнім `hooks.prepare` або у поєднанні з `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` у процесі без HTTP/WS-порту або з несеріалізованою політикою | `DefineSystemError` (`validateRateLimits`) |

Некоректні конфігурації завершуються помилкою на етапі `import('bootstrap.js')` — демон
передає цю помилку далі та позначає застосунок як `errored`.

## Поведінка завантажувача {#loader-behaviour}

`loadEcosystemConfig(cwd)` у `loader.ts` шукає файли `omnitron.config.ts`,
`omnitron.config.js` і `omnitron.config.mjs` **безпосередньо всередині `cwd`** — він
не піднімається до батьківських директорій. Під час запуску `omnitron up` пошук відбувається у такому порядку:

1. Явно вказаний `--config <path>`.
2. Явно вказаний `--project <name>` у реєстрі проєктів.
3. Зареєстрований проєкт, що відповідає `cwd` (`omnitron.config.ts` безпосередньо в `cwd`).
4. Перший зареєстрований проєкт, а потім `loadEcosystemConfig(cwd)`.

Визначені користувачем стеки, збережені у `omnitron.stacks.json` в директорії проєкту,
об'єднуються під оголошеннями з `omnitron.config.ts` (у разі збігу імен пріоритет має
`config.stacks`). `@omnitron-dev/omnitron/config` також експортує
`createOmnitronConfigSchema(z)` (Zod-валідатор для блока `omnitron` у
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` та `DAEMON_SERVICE_ID`.

Поле `cwd` в `IEcosystemAppEntry` автоматично встановлюється на директорію
конфігурації, яка оголосила застосунок — відносні шляхи всередині запису застосунку
розв'язуються відносно кореня проєкту, а не робочої директорії демона.
Перевизначення вручну потрібне вкрай рідко.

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

- **Зберігання секретів в `omnitron.config.ts`.** Цей файл
  комітиться до репозиторію. Використовуйте `omnitron secret set` і зчитуйте значення через `process.env`
  усередині застосунку.
- **Змішування `bootstrap` і `script` в одному застосунку.** Оберіть одне:
  `bootstrap` для нового коду, `script` — лише для застарілих класичних
  застосунків.
- **Жорстке задання номерів портів у різних стеках.** Використовуйте `portOffsets`, щоб
  dev і staging могли співіснувати на одному хості.
- **`instances > 1` без `topology.expose`.** Воркери пулу
  невидимі для сусідніх процесів без `expose`. Або додайте його, або
  відмовтеся від пулу.
- **`critical: true` усюди.** У такому разі будь-який вичерпаний цикл перезапусків позначає
  застосунок як `crashed` і ескалює його до супервізора (завершуючи сусідні дочірні процеси за стратегій
  `one_for_all` / `rest_for_one`, без зупинки демона чи непов'язаних
  застосунків). Залишайте `critical` лише для процесів або застосунків, відсутність яких справді
  робить стек непрацездатним.
- **Ручне редагування `config/default.json` для додавання інфраструктури**
  замість використання `OmnitronAppConfig`. Схема
  валідується — правильним підходом є декларативний опис.

## Політика інтерактивного SSH {#interactive-ssh-policy}

`IDaemonConfig.terminal` приймає параметри `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` і `disconnectTimeoutMs` під час програмного створення або запуску демона (`DaemonStartOptions`). Вони не зчитуються з `omnitron.config.ts`. Див. [таблицю політики SSH і значення за замовчуванням](./terminal.md#session-lifetime-and-limits).


## Експорти файлового робочого простору {#file-workspace-exports}

Параметр `files` у `~/.omnitron/config.json` налаштовує доступ адміністратора до файлів для кожного вузла; це не налаштування екосистеми проєкту. Якщо його не вказано, відкривається файлова система `/` у межах прав ОС демона. Установіть `enabled: false` або `roots: []`, щоб вимкнути експорти. Явно заданий масив `roots` замінює конфігурацію за замовчуванням на записи `{ id, label, path, readOnly?, protectedPaths? }` (до 128 захищених шляхів відносно кореня на один `root`). Див. [Файловий робочий простір](./files.md#configure-access-per-node), щоб переглянути приклади конфігурації та обмеження.

## Див. також {#see-also}

- [Архітектура](./architecture.md) — чим керують ці конфігурації
- [Демон](./daemon.md) — власна конфігурація та життєвий цикл
- [Оркестратор](./orchestrator.md) — у що перетворюється `defineSystem`
  під час запуску
- [Інфраструктура](./infrastructure.md) — детальний огляд `OmnitronAppConfig`
- [CLI](./cli.md) — команди, що зчитують цю конфігурацію
