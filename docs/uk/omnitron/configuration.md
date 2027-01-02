---
sidebar_position: 7
id: "uk/omnitron/configuration"
slug: "/uk/docs/omnitron/configuration"
title: "Конфігурація"
description: "Усі поля omnitron.config.ts, defineEcosystem(), defineSystem()."
locale: "uk"
canonicalId: "omnitron/configuration"
canonicalSha256: "ac354c24f860d744"
---

# Конфігурація {#configuration}

Один репозиторій — це один [проєкт із багатьма стеками](./projects.md). Використовуйте кореневу
конфігурацію для спільних визначень застосунків; додаткові конфігурації можуть
додавати іменовані стеки без створення нових проєктів.

Omnitron керується двома файлами:

| Файл | Призначення | Імпортує |
| ---- | ----------- | -------- |
| `omnitron.config.ts` (корінь репозиторію) | **Екосистема** — які існують застосунки, стеки, інфраструктура | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (для кожного застосунку) | **Система** — які процеси запускає застосунок | `defineSystem({ ... })` |

Екосистема експортує дані або фабрику як `default`; файл завантаження (bootstrap) експортує
визначення своєї системи. Завантажувач екосистеми перевіряє вибраний каталог проєкту на
наявність `omnitron.config.ts`, далі `.js`, далі `.mjs`. Конкретний файл можна вибрати за допомогою
`loadEcosystemConfigFile`. Демон зчитує файл завантаження кожного застосунку під час запуску.

Перевірено відповідно до `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts,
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

Супервізор, моніторинг і логування використовують усталені значення, якщо відповідні розділи конфігурації опущено.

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

`runtime` є усталеною фазою. Звичайний збирач релізів передає `release`;
йому не потрібно зчитувати токен із прикладу. Вибраний у прикладі застосунок
усе одно має оголошувати bootstrap, скрипт або точне посилання на реліз. Вхідні дані збірки
та імпортовані реєстрації беруть участь у [прийнятті вихідного коду](./releases.md).

Кожне зчитування обчислює фактичний файл і весь його нативний граф імпортів у новому,
короткоживучому процесі. Зміна транзитивного імпорту набуває чинності під час наступного перезавантаження;
від попереднього вибору не залишається збереженого кешу ESM або CommonJS. TypeScript,
`import.meta.url`, `createRequire`, робочий каталог виклику та поточне
середовище зберігають свої звичні значення. Відносні шляхи застосунків надалі
прив'язуються до каталогу конфігурації; явно вказаний абсолютний `cwd` зберігається.

Фабрика повертає прості декларативні об'єкти, масиви та скінченні примітивні значення.
Необов'язкові значення `undefined` зберігаються. Функції всередині результату, аксесори,
екземпляри класів, цикли, символи та значення bigint відхиляються, а не мовчки
видаляються або приводяться до іншого типу. Розміщуйте виконувані хуки життєвого циклу в `defineSystem`, а не в
результаті екосистеми. Фабрика не повинна запускати сервіси або покладатися на зміну
`process.env` контролера: її процес завершується після зчитування. Конфігурація залишається
довіреним виконуваним кодом із доступом до файлової системи та мережі; ця ізоляція контролює
свіжість і час життя, а не дозволи.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` усталено становить 60 секунд і приймає додатне значення
до десяти хвилин. Зчитування визначення та екосистеми використовують той самий життєвий цикл дочірнього процесу:
викликач очікує на результат і завершення процесу, дедлайн перериває процес зчитування, а
від'єднання батьківського процесу завершує очікуване асинхронне зчитування. Вивід є приватним і
обмежений 1 МіБ; повернені дані обмежені 16 МіБ. Збої зберігають обмежену
причину та першопричину з відредагованими обліковими даними. Вивід імпорту не засмічує JSON-вивід CLI.

### Поля верхнього рівня — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Поле           | Тип                                                        | Обов'язкове | Усталено                             |
| -------------- | ---------------------------------------------------------- | :---------: | ------------------------------------ |
| `project`      | `string`                                                   |             | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |      ✓      | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |             | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |             | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |             | порт `8080`, образ `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |             | one_for_one / 5 / 60 000 мс / expo (необов'язково в `defineEcosystem`, заповнюється у розв'язаному `IEcosystemConfig`) |
| `monitoring`   | `{ healthCheck, metrics }`                                 |             | 15 с / 5 с (необов'язково в `defineEcosystem`, заповнюється у розв'язаному `IEcosystemConfig`) |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |        | info / 50 МБ / 10 / true / 14 днів (необов'язково в `defineEcosystem`, заповнюється у розв'язаному `IEcosystemConfig`) |

`StackName` — це `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Кожен елемент у `apps[]`:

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
| `bootstrap`     | Шлях до вихідного або скомпільованого файлу завантаження, відносний до `cwd` або абсолютний |
| `script`        | Шлях до класичного `main.ts` (застарілі однопроцесні застосунки)          |
| `enabled`       | `false` пропускає застосунок під час `startAll`                           |
| `critical`      | Падіння понад `maxRestarts` призводить до зупинки **демона**              |
| `dependsOn`     | Очікувати, доки ці застосунки не повідомлять про справність, перш ніж запускати цей |
| `env`           | Змінні середовища рівня застосунку, що накладаються поверх змінних середовища процесу |
| `cwd`           | Базовий каталог для відносних шляхів; автоматично встановлюється на каталог конфігурації |
| `restartPolicy` | Перевизначення `supervision` екосистеми на рівні застосунку (включно з `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`), що імпортує перевірений артефакт релізу виробника |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Скомпільована точка входу, точка входу перевірки лише за запитом і встановлений корінь межі для застосунків на основі релізів |
| `startupTimeout`| Макс. мс для підтвердження готовності, перш ніж запуск вважатиметься невдалим (усталено: `60_000` мс для дочірніх процесів bootstrap, `30_000` мс для класичних застосунків `script`) |
| `watch`         | Відстеження файлів у режимі розробки: рядок = каталог; повна конфігурація; або `false` |
| `staticCheckoutFiles` | Точні відстежувані статичні браузерні ресурси, вказані відносно `cwd` (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`), у класичних застосунках із `watch: false`, що підходять для `omnitron sdk reattest` лише за чекаутом |

Запис в екосистемі описує один застосунок. Оголошуйте кількість реплік на
окремих записах процесів у `defineSystem` через `processes[].instances`; класичний
запис `script` запускає один процес. Перевизначення `instances` на рівні всього застосунку
немає. Множник, відмінний від одиниці, в наявній конфігурації відхиляється до
змін життєвого циклу, замість того щоб мовчки запускати менше процесів, ніж запитано.
Зміна розміру пулу під час виконання здійснюється через `omnitron scale <app> <count> --process <pool>` і не
переписує оголошену топологію.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` містить 1–16 перевірок з унікальними іменами. `intervalMs` (1–300 секунд,
усталено 5 секунд) обмежує повторне використання результату; `timeoutMs` (100 мс–10 секунд, усталено
3 секунди) обмежує кожну HTTP-перевірку. HTTP-проби оголошують `url`, необов'язковий успішний
`expectedStatus` та необов'язковий `expect` з 1–16 точними скалярними полями JSON.
Одна проба пульсу (heartbeat) на класичний застосунок оголошує `file` відносно `cwd`
і `maxAgeMs` (1 секунда–24 години). Поєднуйте кілька доменних перевірок у цьому звіті.
Застосунки з bootstrap повідомляють про виконану роботу через `hooks.onHealthCheck`.
Див. [приклади перевірки готовності та пульсу](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Спостерігач файлової системи порівнює цілі сегменти шляху: `['test']` виключає
тестовий каталог; `['test/**']` не є glob-шаблоном і не збігається з жодним
сегментом. Типові виключення охоплюють `node_modules`, `dist`, `.git` та тестові
каталоги. Зміни у вихідному коді початкового завантаження (bootstrap)
використовують граф імпортів компілятора, включно з бібліотеками робочої
області. Див. [рецепт розробки](./recipes.md) для обох режимів спостерігача.

Спостереження (`watch`) є політикою застосунку в межах спільного власника
виконання. Встановлені релізи виключаються як зі спостерігачів, так і з
компіляції вихідного коду, навіть коли інші застосунки працюють у режимі
розробки. Їхній `releaseRoot` позначає межу встановленого виконання; квитанції
запуску та перевірки цілісності все одно автентифікують його файли. Не
додавайте `releaseRoot` до запису вихідного коду, щоб обійти допуск релізу.

`watch: false` пригнічує автоматичне перезбирання та перезапуск для запису
вихідного коду; явний перезапуск усе одно компілює його поточні вихідні файли
TypeScript. Вимкнення спостереження очікує звільнення спостерігача та скасовує
поставлені в чергу автоматичні перезапуски. Повторне ввімкнення узгоджує зміни,
внесені під час вимкнення, без потреби в ще одному редагуванні.

Якщо застосунок явно перевизначено, поки перезапуск уже зупиняє його,
попередній запит на перезапуск скасовується — включно з ідентичним
перевизначенням. Застосунок залишається зупиненим зі своїм поточним визначенням;
перевірте його та запустіть явно. Саме лише вимкнення глобального спостереження
дозволяє вже допущеному перезапуску завершитися, якщо визначення застосунку не
змінилося.

Зупинка та відновлення встановленого стеку зберігає його верифікований реліз
незалежно від цієї політики спостереження. Ці гарантії потребують оновленого
власника виконання; оновлення лише контролера не може змінити спостерігач, уже
завантажений у старішому власнику.

### `IStackConfig` {#istackconfig}

Стек окреслює межі середовища в проєкті. Початкове завантаження та автоматичне
відновлення допускають увімкнені стеки незалежно: локальна доступність Docker
не блокує віддалене підключення або стеки, що використовують зовнішню
інфраструктуру. Збої розгортання інфраструктури залишаються прив'язаними до
відповідного стеку, який повторює спроби з власним експоненціальним
відтермінуванням від однієї до п'ятнадцяти хвилин. Працюючі та деградовані стеки
залишаються під наглядом застосунків; відновлення не перезапускає їх цілком.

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
| `infrastructureOwnership` | `stack` (типово) володіє розгортанням/міграціями; `controller` — згенерований вузол-алокація без права володіння; `external` використовує явно налаштовані наявні сервіси                                                                |
| `managedOrigin`           | Обов'язкова прив'язка до вихідного проєкту/стеку для алокацій `controller`; ніколи не виводиться з базового імені проєкту                                                                                                                 |
| `watch`                   | Типово `true` для керованих застосунків із вихідним кодом; вимкніть явно за потреби                                                                                                                                                      |
| `nodes`                   | Для `remote`/`cluster`: список учасників `IStackNode`                                                                                                                                                                                    |
| `infrastructure`          | Перевизначення `infrastructure` екосистеми на рівні стеку                                                                                                                                                                                |
| `settings`                | Префікс контейнерів, зміщення портів, змінні середовища, рівень журналювання                                                                                                                                                             |
| `apps`                    | `'all'` або явний список — які застосунки екосистеми працюють у цьому стеку                                                                                                                                                              |
| `portRange`               | Автоматичний розподіл портів для сервісів стеку в межах цього діапазону                                                                                                                                                                  |
| `serviceOverrides`        | Посервісне перевизначення оголошеної інфраструктури (вказування на зовнішній хост тощо)                                                                                                                                                  |
| `capacity`                | Опційний `StackCapacity` (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, опційний `monthlyCostPerHost`), який використовується в `omnitron topology capacity` та під час допуску пауз для послідовного розгортання |
| `release`                 | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }`                                                                                        |
| `installedHandoff`        | Локальні для отримувача вказівники на встановлення верифікованого релізу (ніколи не передаються через RPC передачі керування)                                                                                                            |

Режими без права володіння застосовуються лише до локальних алокацій
застосунків. Вони зберігають явні параметри підключення застосунків, відхиляють
оголошення інфраструктури на рівні стеку та `serviceOverrides`, а також ігнорують
типові налаштування інфраструктури екосистеми, що можуть належати іншим стекам.
Виявлення вимог не надає вузлу повноважень створювати сервіси на заміну чи
виконувати їхні міграції. Див. [володіння інфраструктурою](./infrastructure.md#infrastructure-ownership).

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

Кожен віддалений вузол запускає власний демон omnitron (зазвичай у ролі
**slave**). Головний демон (master) координує реплікацію стану через сервіс
`OmnitronSync`.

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

Зміщення портів дозволяють запускати стеки `dev` та `staging` поруч на одному
хості:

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

| Стратегія      | Поведінка                                                                                               |
| -------------- | ------------------------------------------------------------------------------------------------------- |
| `one_for_one`  | Перезапустити лише застосунок, що впав; інші продовжують роботу                                         |
| `one_for_all`  | Перезапустити всі застосунки при збої одного (атомарний перезапуск стеку)                               |
| `rest_for_one` | Перезапустити застосунок, що впав, а також кожен застосунок, запущений після нього (каскадне відновлення) |

Типові значення: `one_for_one` / `5` перезапусків / вікно `60 000` мс /
експоненціальне відтермінування `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Поле                      | Дія                                                                                                                                                                                                                            |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `healthCheck.interval`    | Як часто виконуються перевірки стану (типово 15 с)                                                                                                                                                                             |
| `healthCheck.timeout`     | Граничний час очікування однієї перевірки (типово 5 с)                                                                                                                                                                         |
| `metrics.interval`        | Інтервал збору вимірювань (типово 5 с)                                                                                                                                                                                         |
| `metrics.historyMaxAge`   | Тривалість постійного зберігання історії (типово `7d`); Titan валідує тривалість. На керованих master-вузлах із віртуальними `storageRoots` компонент `ControllerMetricsStorage` захищає резерви хоста та адаптує періодичність архівування ([спостережуваність](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention`       | Застарілий числовий параметр; не керує постійним сховищем                                                                                                                                                                      |
| `alertSink`               | Опційна ціль доставляння Netron `{ app, service, method, host? }` для сповіщень демона                                                                                                                                         |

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
`databaseRetentionDays` обмежує **таблицю** — інше сховище з іншим сценарієм
відмови, і доки цей параметр не з'явився, таблиця не мала жодних обмежень: на
хості розробки `logs` досягла 13 ГБ. Два тижні — достатній термін, щоб
розслідувати інцидент із вихідних, і водночас досить короткий, щоб таблиця
перестала бути найбільшим об'єктом на диску.

Політика зберігання видаляє рядки, але не зменшує розмір файлу. Postgres
зберігає звільнені сторінки всередині таблиці та повторно їх використовує, тож
таблиця, яка колись була великою, залишається великою на диску — `doctor`
повідомляє про це окремо як `db.bloated` і підказує звільнити місце за допомогою
`VACUUM FULL` або `pg_repack`. Таблиця `logs`, значно більша за кількість її
активних рядків, означає, що політика зберігання працює, а простір просто не
повертається системі.

Демон **вимикає** політику зберігання, коли ключ відсутній в отриманій
конфігурації — хибне типове значення, обране всередині колектора, видалило б
історію, яку ніхто не просив видаляти. Конфігурації, завантажені звичайним
способом, містять зазначене вище типове значення; конфігурація, зібрана вручну,
— ні.

Перевизначення для окремих застосунків містяться в
`IAppDefinition.observability.logging` (див. `defineSystem` нижче).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Якщо налаштовано, Omnitron розгортає контейнер шлюзу OpenResty/Lua для кожного
стеку — зворотний проксі, режим технічного обслуговування (керований через
Redis), обмеження частоти запитів (rate limiting), майбутня PoW-капча.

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

| Поле             | Тип                                                                                                                                 | Обов’язкове |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :---------: |
| `name`           | `string`                                                                                                                            |      ✓      |
| `version`        | `string`                                                                                                                            |      ✓      |
| `processes`      | `IProcessEntry[]` — має містити ≥ 1                                                                                                 |      ✓      |
| `requires`       | `IAppRequirements` *(застаріло; використовуйте `omnitronConfig.infrastructure` у `config/default.json`)*                            |             |
| `auth`           | Конфігурація менеджера автентифікації / JWT на рівні застосунку                                                                     |             |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |             |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |             |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |             |
| `omnitronConfig` | `OmnitronAppConfig` — декларативна інфраструктура (база даних, redis, s3, власні сервіси)                                           |             |
| `env`            | `Record<string, string>`                                                                                                            |             |
| `cwd`            | `string`                                                                                                                            |             |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |             |

### `IProcessEntry` — основа `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Кожен запис стає рівно одним дочірнім процесом (fork) (або пулом із N процесів, коли `instances > 1`).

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

- `expose: true` — Omnitron автоматично виявляє метадані `@Service` із цього процесу та реєструє проксі у приватному контексті Netron цього застосунку. Пули використовують балансування навантаження при диспетчеризації; синглтони слідують за своїм поточним дочірнім процесом.
- `access: [...]` — перелік імен сервісів Netron, потрібних цьому процесу. Bootstrap впроваджує проксі в DI під токеном `createToken('topology:{ServiceName}')`.

Імена сервісів розв’язуються в межах одного запуску застосунку. Ідентичні імена в іншому проєкті або стеку є незалежними; дублювання провайдерів у межах одного застосунку призводить до збою запуску. Див. [ізоляцію сервісів застосунку](./topology.md#application-service-isolation).

`access` оголошує впроваджені проксі сусідніх процесів. Процеси в одному застосунку спільно використовують його приватний простір імен сервісів. Це не створює ізоляції на рівні ОС або авторизації для окремих методів між такими сусідніми процесами.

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

Укажіть `transports.http.port` або `.websocket.port`, щоб відкрити доступ до Netron через відповідні протоколи з цього конкретного процесу.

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

Стратегія `auto` використовує автоскейлер `titan-pm` — оркестратор додає або видаляє воркери на основі цільових показників (за замовчуванням, якщо не вказано, використовуються `maxInstances: instances * 4`, `targetCPU: 70`, `targetMemory: 80`, `queueThreshold: 10` і `cooldownPeriod: 30_000`). Стратегія `fixed` зберігає оголошену кількість `instances` незалежно від навантаження.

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

`auth: false` явно вимикає автентифікацію; якщо поле опущено, успадковується автентифікація застосунку.

### `OmnitronAppConfig` — декларативна інфраструктура (файл `config/default.json` на рівні застосунку) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Розміщується в `config/default.json` під ключем `omnitron` (а не в `bootstrap.ts`):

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

| Поле             | Тип                                                           |
| ---------------- | ------------------------------------------------------------- |
| `database`       | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` не зчитується; кожен застосунок отримує власну базу даних у спільному контейнері PostgreSQL цього стеку) |
| `redis`          | `boolean \| { prefix?, dedicated? }` (`dedicated` не зчитується; кожен застосунок спільно використовує контейнер Redis цього стеку з призначеним індексом БД) |
| `s3`             | `boolean \| { bucket?, quota? }`                              |
| `services`       | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure` | `Record<string, IServiceRequirement>` — власні контейнери     |

`services` вмикає спільні можливості, які демон підключає для вас, а не інфраструктуру, яку він розгортає:

| Прапорець | Що підключає |
| --------- | ------------ |
| `discovery` | Реєструє застосунок у сервісі виявлення (service discovery) |
| `notifications` | Підключає застосунок до бази даних Redis для сповіщень |
| `pricing` | Впроваджує `pricingRedis` — хост, порт, пароль та **власний індекс бази даних Redis застосунку ціноутворення** — щоб цей застосунок міг зчитувати дані про ціни безпосередньо в джерелі замість запитів через RPC |

Про `pricing` варто знати окремо: за задумом цей механізм є міжзастосунковим, індекс бази даних виділяє демон, а не задаєте ви вручну, і жоден інший параметр не надає застосунку підключення до Redis іншого застосунку.

Omnitron зчитує ці параметри, розгортає відсутню інфраструктуру та передає визначені змінні середовища (`DATABASE_URL`, `REDIS_URL`, `SEARCH_URL`) до застосунку під час запуску. Застосунок ніколи не зашиває адреси інфраструктури жорстко в коді.

→ Повний довідник: [Інфраструктура](./infrastructure.md).

### Хуки життєвого циклу {#lifecycle-hooks}

`hooks` на рівні застосунку та на рівні процесу мають однакову структуру:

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

Хуки рівня процесу перевизначають хуки рівня застосунку. Для модулів-класів (включно з іменованими експортами) `afterCreate(app, RootModule)` отримує саме той завантажений `ModuleConstructor`, що був переданий до `Application.create`, тож локальні для воркера прив’язки та [`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations) мають спільну ідентичність класу без розбіжностей подвійного бандлінгу (відсутній для фабричних або namespace-резервів; наявні одноаргументні хуки `afterCreate(app)` залишаються сумісними). Використовуйте `beforeStart` для базової перевірки схеми, `prepare` (з `activation: 'after-ready'` у процесах з одним екземпляром, замість `afterStart`) — щоб блокувати активацію до підтвердженої готовності воркера та проби (коли будь-який процес оголошує `activation`, стандартний `shutdown.timeout` стає `15_000` мс / `PREPARED_SHUTDOWN_MS`), `afterStart` — для прогріву кешу, а `onHealthCheck` — для передачі власних перевірок до проби працездатності. Повертайте іменовані `checks` зі змістовними значеннями `message`: довільні поля на кшталт `details` не входять до контракту працездатності процесу. Демон зберігає імена перевірок і повідомлення як для CLI, так і для Console. Див. [готовність домену](./diagnostics.md#domain-readiness).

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

Власні маршрути працюють поруч із сервісами, відкритими через Netron, на тому самому HTTP-транспорті.

## Конфігурація демона — `IDaemonConfig` (не project-config) {#daemon-config--idaemonconfig-not-project-config}

Власна конфігурація демона — шляхи, порти, роль, кластер, секрети, монітор працездатності — **не** зберігається в `omnitron.config.ts`. Значення за замовчуванням вшиті в код (див. [Демон / стандартні параметри конфігурації](./daemon.md#daemon-configuration)). Підтримувану політику екземпляра зберігайте в `~/.omnitron/config.json` (або у вибраному `OMNITRON_HOME`). Прапорці CLI та змінні середовища перевизначають лише ті параметри, які вони явно експонують. Це параметри запуску, а не динамічні зміни під час роботи.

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

Три додаткові параметри рівня екземпляра зберігаються в `SavedDaemonConfig` (`~/.omnitron/config.json`), а не безпосередньо в `IDaemonConfig`: `webapp?: boolean` (чи запускати сервер Console автоматично), `releaseStore?: ReleaseStoreConfig` (S3-сумісне сховище артефактів `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`) та `storageRoots?: StorageRootPolicy` (локальні для екземпляра ідентифікатори файлової системи, збережені командою `omnitron storage roots`, які початково можна задати через `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` та `OMNITRON_STORAGE_SCRATCH_ROOT`, ніколи не об’єднуються з видимими через RPC параметрами демона, а також активують [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) на керованих майстрах у разі налаштування у віртуальному режимі).

### Політика резервного копіювання баз даних {#database-backup-policy}

Додайте це поле до наявного `config.json` демона, зберігши інші його параметри та приватні права доступу до файлу:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Значення є додатним цілим числом у мілісекундах, не більше `86400000` (24 години). Якщо параметр не вказано, вибирається 30 хвилин. Цей самий бюджет часу поширюється на кожен локальний або Docker-дамп та відновлення PostgreSQL, включно з потоками, стисненням і надійною публікацією файлу. Некоректні значення блокують запуск ще до того, як стануть доступними RPC резервного копіювання та розклади. Передачі об’єктів S3 та архіви Tor не використовують цей параметр.

Завантажуйте змінену політику через плановий перезапуск або перевірену [заміну бекенду](./backend-handoff.md). Зчитати чинний `databaseTimeoutMs` та останній прохід за розкладом можна командою `omnitron backup schedules --json`. Кінцевий строк включає час, витрачений на запис архіву, що зростає. Після вичерпання часу діагностика повідомляє фазу та кількість оброблених байтів архіву. Для дампа у форматі gzip це число позначає стиснуті байти. PostgreSQL звітує про прогрес передачі нестиснутих даних окремо. Під час збільшення бюджету часу переконайтеся, що у сховищі достатньо місця для всього архіву. SQL, застосований до завершення таймауту відновлення, може залишитися в базі даних. Див. [резервне копіювання та відновлення](./cli.md#backups).

#### Виключення локальних баз даних із планових дампів {#scheduled-database-exclusions}

Починаючи з версії 0.4.13 у `config.json` демона додано `backups.scheduledDatabaseExclusions`. Задайте в ньому список точних цілей `project/stack/database`. Запис з іменем `project/stack` охоплює кожну базу даних PostgreSQL у цьому стеку на даному хості. Наприклад, розробник може виключити відтворюваний кеш і тимчасове (scratch) середовище, тоді як наявний щогодинний розклад продовжить захищати решту баз даних.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Якщо список не задано або він порожній, до копіювання включаються всі придатні бази даних. Демон застосовує цю політику під час запуску до планових проходів `all`, `full` та однобазових проходів. Резервні копії площини керування (control-plane), стану демона (daemon-state) та інших ресурсів зберігають свою звичайну область дії. Після перевіреного перезапуску або заміни бекенду команда `omnitron backup schedules --json` показує завантажені виключення, доступні бази даних, які вони охоплюють, а також виключення, зафіксовані під час кожного проходу. Ручне резервне копіювання та відновлення й надалі використовують зафіксоване походження бази даних. Планова ротація зберігає архіви, що належать виключеній базі даних. Вона також зберігає старіші архіви, якщо їхнє зафіксоване походження може відповідати виключенню. Інші бази даних зберігають свій звичайний порядок ротації.

## DTO часу виконання (повертаються через RPC) {#runtime-dtos-returned-by-rpc}

Ці структури з’являються у виводі JSON команди `omnitron status` та в даних вебзастосунку.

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

Визначені у `src/config/types.ts` — зверніться до цього файлу, щоб побачити точні структури полів (`AggregatedHealthDto.apps[name]` також містить необов’язкове поле `observedAt`). CLI та вебзастосунок використовують їх безпосередньо через типізований `DaemonClient`.

## Валідація {#validation}

`defineSystem()` виконує синхронну валідацію під час завантаження модуля за допомогою `validateProcessTopology`
(також експортується з `@omnitron-dev/omnitron` і `@omnitron-dev/omnitron/config`):

| Перевірка                                     | Виняток                                         |
| --------------------------------------------- | ----------------------------------------------- |
| `name` відсутній або не є рядком              | `DefineSystemError`                             |
| Порожній `processes`                          | `DefineSystemError('At least one process must be defined')` |
| Непрості (non-plain) або неперелічувані (non-enumerable) дескриптори процесів | `DefineSystemError` (`validateProcessTopology`) |
| Процес без `name`                             | `DefineSystemError('Every process must have a name')` |
| Процес без `module`                           | `DefineSystemError('Process X must have a module path')` |
| Дублювання імені процесу                      | `DefineSystemError('Duplicate process name X')` |
| HTTP-порт не є цілим числом від 1 до 65535    | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket-порт не є цілим числом від 1 до 65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Фіксований HTTP/WS-порт при `instances > 1` або перетин адрес прив'язки (`0.0.0.0`, `[::]`, канонізований IPv6) | `DefineSystemError` (`validateProcessTopology`) |
| Некоректні межі автомасштабування (має виконуватися `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` при `instances > 1`, відсутній `hooks.prepare` або поєднання з `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` на процесі без HTTP/WS-порту або несеріалізовна політика | `DefineSystemError` (`validateRateLimits`) |

Некоректні конфігурації завершуються помилкою на етапі `import('bootstrap.js')` — демон
фіксує помилку й позначає застосунок як `errored`.

## Поведінка завантажувача {#loader-behaviour}

`loadEcosystemConfig(cwd)` у `loader.ts` перевіряє `omnitron.config.ts`,
`omnitron.config.js` та `omnitron.config.mjs` **безпосередньо всередині `cwd`** — вона
не обходить батьківські каталоги. Під час виконання `omnitron up` пошук конфігурації відбувається так:

1. Явний `--config <path>`.
2. Явний `--project <name>` у реєстрі проєктів.
3. Зареєстрований проєкт, що відповідає `cwd` (`omnitron.config.ts` безпосередньо в `cwd`).
4. Перший зареєстрований проєкт, а потім `loadEcosystemConfig(cwd)`.

Визначені користувачем стеки, збережені в `omnitron.stacks.json` у каталозі проєкту,
об'єднуються під оголошеннями з `omnitron.config.ts` (`config.stacks` має
пріоритет у разі збігу імен). `@omnitron-dev/omnitron/config` також експортує
`createOmnitronConfigSchema(z)` (Zod-валідатор для блоку `omnitron` у
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` і `DAEMON_SERVICE_ID`.

`cwd` у `IEcosystemAppEntry` автоматично встановлюється на каталог
конфігурації, яка оголосила застосунок — відносні шляхи всередині запису
застосунку розв'язуються відносно кореня проєкту, а не робочого каталогу
демона. Ручне перевизначення потрібне рідко.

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
  - `nginx/` — конфігурації шлюзу (використовуються в ecosystem.gateway)
- `package.json`
:::

## Антипатерни {#anti-patterns}

- **Зберігання секретів в `omnitron.config.ts`.** Цей файл
  фіксується в системі контролю версій. Використовуйте `omnitron secret set` і зчитуйте значення через `process.env`
  всередині застосунку.
- **Змішування `bootstrap` і `script` в одному застосунку.** Оберіть щось одне:
  `bootstrap` для нового коду, `script` лише для застарілих класичних
  застосунків.
- **Жорстке прописування номерів портів у стеках.** Використовуйте `portOffsets`, щоб
  dev і staging могли співіснувати на одному хості.
- **`instances > 1` без `topology.expose`.** Воркери пулу
  невидимі для сусідніх процесів без `expose`. Або додайте його, або
  відмовтеся від пулу.
- **`critical: true` скрізь.** Тоді будь-який збій зупиняє
  демон. Зарезервуйте `critical` лише для того застосунку, відсутність якого
  справді робить розгортання непрацездатним.
- **Ручне редагування `config/default.json` для додавання інфраструктури**
  замість використання `OmnitronAppConfig`. Схема проходить
  валідацію — декларативний підхід є правильним шляхом.

## Політика інтерактивного SSH {#interactive-ssh-policy}

`IDaemonConfig.terminal` приймає `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` і `disconnectTimeoutMs` під час програмного створення або запуску демона (`DaemonStartOptions`). Ці параметри не зчитуються з `omnitron.config.ts`. Див. [таблицю політики SSH та значення за замовчуванням](./terminal.md#session-lifetime-and-limits).


## Експорти робочої області файлів {#file-workspace-exports}

`files` у `~/.omnitron/config.json` налаштовує доступ адміністратора до файлів для кожного вузла; це не параметр екосистеми проєкту. Якщо параметр не вказано, відкривається доступ до файлової системи `/` у межах прав ОС демона. Установіть `enabled: false` або `roots: []`, щоб вимкнути експорти. Явний масив `roots` замінює стандартне налаштування записами `{ id, label, path, readOnly?, protectedPaths? }` (до 128 захищених шляхів відносно кореня на кожен `root`). Приклади конфігурації та обмеження див. у розділі [Робоча область файлів](./files.md#configure-access-per-node).

## Див. також {#see-also}

- [Архітектура](./architecture.md) — чим керують ці конфігурації
- [Демон](./daemon.md) — власна конфігурація та життєвий цикл
- [Оркестратор](./orchestrator.md) — на що перетворюється `defineSystem`
  під час запуску
- [Інфраструктура](./infrastructure.md) — докладний огляд `OmnitronAppConfig`
- [CLI](./cli.md) — команди, які читають цю конфігурацію
