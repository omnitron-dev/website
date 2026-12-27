---
sidebar_position: 1
id: "uk/omnitron/overview"
slug: "/uk/docs/omnitron/overview"
title: "Огляд операцій"
description: "Використовуйте супервізор для запуску проєктів, керування вузлами, автоматизації роботи та відновлення застосунків на підконтрольній вам інфраструктурі."
locale: "uk"
canonicalId: "omnitron/overview"
canonicalSha256: "23fc54915ed00f6c"
---

# Робота з Omnitron {#operating-with-omnitron}

Супервізор Omnitron керує проєктами, процесами, релізами та інфраструктурою на підконтрольних вам машинах. Його CLI, Console та агентні інтеграції використовують ту саму площину керування. Застосунок Titan також може працювати безпосередньо під Node.js. [Розподіл відповідальності між середовищем виконання та супервізором](../foundations/titan-vs-omnitron.md)

У резидентному режимі бекенд, власник (owner) і сторож (guardian) мають окремі задачі. [Ілюстрована архітектура](./architecture.md) простежує шлях команди через них, пояснює поля виконання в Console і показує, як вузли утворюють приватний флот. [Посібник із володіння даними](../foundations/privacy.md) описує межі даних.

[Реєстр дозволяє публічне читання](../getting-started/package-registry.md#access). Для глобального встановлення передайте реєстр явно.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Якщо у вас уже є запущений контролер, почніть із [перевірок стану лише для читання](./cli.md#check-a-running-node). На новій інсталяції перегляньте її конфігурацію перед запуском `omnitron up`. Запуск демона також може запустити налаштовані стеки.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Коли [вебконсоль](./console.md) запущена, скористайтеся `omnitron webapp open`, щоб відкрити її. Щоб стежити за новими записами журналу, додайте `--follow` до команди перегляду логів.

## Що ви отримуєте {#what-you-get}

| Рівень | Відповідальність |
| ----- | -------------- |
| **CLI** | Єдина точка входу `omnitron` для застосунків, стеків, розгортань, інфраструктури, діагностики та оновлень бекенда. |
| **Демон** | Типізована площина керування Netron із надійним локальним станом. У зв’язаному режимі керує застосунками напряму; у резидентному — тримає їх у незалежному процесі-власнику (owner). |
| **Оркестратор** | Конвеєр запуску для кожного застосунку: компіляція TS / завантаження модуля / форк процесу / підключення DI / запуск життєвого циклу / спостереження за файлами в dev |
| **Дерево процесів** | Один процес ОС на кожен оголошений `IProcessEntry`; ≥ 1 екземпляра на процес; автоматичний перезапуск з експоненційною затримкою |
| **Сервіси** | Захищений ролями RPC демона для автентифікації, розгортання, інвентарю флоту, секретів, інфраструктури та діагностики. Доступність залежить від ролі демона. |
| **Agent Studio** | Підключайте адаптери до кімнати проєкту, призначайте роботу та зберігайте спільні нотатки. [Робота в команді](./studio.md#team-room) |
| **Flows** | Попередній перегляд подій, перевірка ревізії графа та інспектування його доставок. [Створення монітора дискового простору](./flows.md#disk-space) |
| **Вебзастосунок** | Односторінкова консоль на React + Vite — та сама поверхня RPC; розташована в `apps/omnitron/webapp/` |
| **Інфраструктура** | Забезпечує Postgres / Redis / S3-сумісні / власні контейнери через Docker (dev) або хуки для bare-metal (prod) |
| **MCP** | Вбудована поверхня Model Context Protocol — дозволяє агентам (асистентам в IDE, ботам CI) зчитувати стан і запускати операції |

## Коли варто використовувати Omnitron {#when-you-reach-for-omnitron}

- **Запустіть проєкт.** Зареєструйте репозиторій, виберіть його застосунки та оголосіть стек для кожного середовища. [Проєкти та стеки](./projects.md)
- **Керуйте вузлом або флотом.** Простежте команду життєвого циклу через бекенд і власника (owner), а потім перевірте хост, який фактично її виконав. [Архітектура вузла](./architecture.md)
- **Делегуйте або автоматизуйте роботу.** Дайте команді проєкту обмежене завдання в [Studio](./studio.md#team-room) або підключіть подію хоста до явно перевіреного [потоку (flow)](./flows.md).
- **Дослідіть збій.** [Відстежте попередження про стан у Console](./console.md#read-a-warning) та порівняйте застосунок із його останніми спостереженнями. [Операційна діагностика](./diagnostics.md)

## Ментальна модель {#the-mental-model}

```mermaid
flowchart TB
  CLI["CLI"] -->|Unix socket| RPC
  Console["Console"] -->|Netron over HTTP / WebSocket| RPC
  Agent["Agent via MCP"] -->|MCP adapter and local RPC| RPC

  subgraph Instance["Omnitron instance (one per node)"]
    RPC["Backend: Netron RPC services"]
    State[("SQLite state and registries")]
    Guardian["Resident backend guardian"]
    Owner["Application owner"]
    RPC --> State
    Guardian -->|Supervise backend| RPC
    RPC -->|Lifecycle commands| Owner
  end

  Owner -->|Supervise| AppA["Application: API"]
  Owner -->|Supervise| AppB["Application: ingestion"]
  RPC -->|Provision declared resources| Infra
  subgraph Infra["Infrastructure (Docker / bare-metal)"]
    PG[("PostgreSQL")]
    Redis[("Redis")]
    S3[("S3-compatible storage")]
  end
  AppA -. Uses .-> PG
  AppA -. Uses .-> Redis
  AppB -. Uses .-> PG
  AppB -. Uses .-> S3
```

На діаграмі показано **резидентний режим**: власник (owner) утримує застосунки, поки сторож (guardian) замінює бекенд. У типовому зв’язаному режимі бекенд також володіє життєвим циклом застосунків. Перехід зі зв’язаного режиму до резидентного потребує початкового перезапуску застосунків; подальші сумісні передачі керування бекендом можуть зберігати ці процеси. Дивіться [заміна бекенда](./backend-handoff.md).

Звичайні виклики CLI є короткоживучими RPC-клієнтами. Команди стеження та спостереження утримують своє з’єднання або цикл опитування стільки, скільки потрібно оператору.

## Структура файлової системи {#filesystem-layout}

Типово Omnitron зберігає файли своєї площини керування в `~/.omnitron/`.
Змінна `OMNITRON_HOME` вибирає інший каталог екземпляра. Нижче наведено основну структуру:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Приватний сокет керування
- `daemon.pid` — Ідентифікатор процесу бекенда
- `data/`
  - `daemon-state.db` — Реєстри, намір виконання та збережений стан
  - `application-logs.sqlite` — Журнал доставки логів застосунків
  - `backend-logs.sqlite` — Журнал доставки логів бекенда
- `runtime/`
  - `releases/` — Перевірені встановлені середовища виконання бекенда
- `execution/` — Файли керування резидентним власником (owner) і сторожем (guardian)
- `secrets.enc` — Зашифровані секрети файлового провайдера
- `logs/`
  - `omnitron.log` — Журнал бекенда
  - `omnitron.error.log` — Помилки бекенда
- `projects/` — Стан проєктів і стеків, включно з архівами логів застосунків
- `backups/` — Дампи баз даних та архіви захоплених ресурсів
:::

Поточним сховищем стану є SQLite; `state.json` використовується лише як джерело імпорту для старіших інсталяцій. Резервні копії використовують `backups/` у межах вибраного `OMNITRON_HOME`; окремого налаштування для каталогу резервних копій немає. Збірки проєктів, томи контейнерів і визначення нативних сервісів мають власні розташування. [Посібник зі спостережуваності](./observability.md#putting-it-together--what-the-daemon-stores) розрізняє сховище для запитів, журнали доставки та архіви логів.

## Типові кінцеві точки {#default-endpoints}

| Площина | Кінцева точка | Призначення |
| ----- | -------- | ------- |
| Керування | `unix://~/.omnitron/daemon.sock` (режим `0o600`, лише для власника) | CLI ↔ демон — сервіс `OmnitronDaemon` + решта вбудованих сервісів |
| TCP | `tcp://127.0.0.1:9700` типово | Автентифікований RPC демона; налаштуйте адресу прив’язки для віддаленого доступу |
| Console | `http://localhost:9800` типово | Інтерфейс у браузері; публікація та кінцеві точки бекенда відповідають налаштованому шлюзу |

Сокет Unix є **межею довіри** — права доступу до файлу лише для власника роблять локальні виклики CLI неявно автентифікованими. TCP і HTTP вимагають JWT.

## Мінімальний `omnitron.config.ts` {#a-minimal-omnitronconfigts}

Єдиний файл конфігурації в корені репозиторію:

```typescript
import { defineEcosystem } from '@omnitron-dev/omnitron';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineEcosystem({
  apps: [
    {
      name:        'api',
      bootstrap:   path.join(__dirname, 'apps/api/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/api'),
      env:         { NODE_ENV: 'production' },
    },
    {
      name:        'worker',
      bootstrap:   path.join(__dirname, 'apps/worker/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/worker'),
    },
  ],
  supervision: {
    strategy: 'one_for_one',
    maxRestarts: 5,
    window: 60_000,
    backoff: { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
  },
});
```

Файл `bootstrap.ts` кожного застосунку експортує `defineSystem(...)`, який оголошує **процеси** (один процес ОС на кожен `IProcessEntry`).

## Як запускається застосунок {#how-an-app-launches}

```mermaid
sequenceDiagram
  participant Op as Operator (CLI)
  participant D  as Daemon
  participant Orch as Orchestrator
  participant Boot as bootstrap.js
  participant Child as Child process

  Op->>D: start api
  D->>Orch: launch(app: 'api')
  Orch->>Orch: locate bootstrap.js
  Orch->>Boot: import('bootstrap.js')
  Boot-->>Orch: defineSystem({processes: [...]})
  loop per process
    Orch->>Child: fork(module-worker-process.js)
    Child->>Child: Application.create(module)
    Child->>Child: onInit → onStart
    Child-->>Orch: ready handshake
  end
  Orch-->>D: ProcessInfoDto
  D-->>Op: { status: 'running', pid: 1234, ... }
```

Кожен `IProcessEntry`, оголошений у `defineSystem(...)`, стає рівно одним форком (або пулом, коли `instances > 1`). Дочірній процес імпортує **лише** файл цього модуля — без повного повторного завантаження bootstrap — тож залежності залишаються ізольованими на рівні процесів.

## Багато проєктів / багато стеків {#multi-project--multi-stack}

**Проєкт** володіє одним або кількома **стеками**. Кожен стек визначає конфігурацію застосунків, інфраструктуру та розміщення для середовища:

| Проєкт | Стек | Застосунки |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Команди, що працюють зі стеками (`omnitron stack status <project> <stack>`), оперують саме цим стеком. Середовища можуть спільно використовувати вузол або бути націленими на різні вузли; вони залишаються конфігураціями того самого проєкту. Дивіться [проєкти та стеки](./projects.md) для команд розміщення та життєвого циклу.

## Вбудована спостережуваність {#built-in-observability}

Супервізор захоплює стан процесів і вивід. Додаткові сигнали залежать від інструментації застосунку та налаштованих збирачів:

| Сигнал | Де |
| ------ | ----- |
| Вивід застосунку та структуровані логи | Надійне захоплення та ротовані файли для кожного застосунку; дивіться [логи](./observability.md#logs) |
| Метрики для кожного процесу | Агрегуються демоном, доступні через RPC + текстовий формат Prometheus |
| Перевірки стану (health probes) | Перевірки, надані застосунком, та оголошені проби готовності |
| Відстеження збоїв | Кількість перезапусків, остання помилка, стан затримки (backoff) |
| Розподілені траси | Налаштоване трасування застосунку та збирачі |

І CLI, і вебзастосунок зчитують ці дані через демон — розгортати окремого агента метрик не потрібно.

## Вебзастосунок (Omnitron Console) {#webapp-omnitron-console}

Консоль — це SPA на React + Vite + MUI, що розташована в `apps/omnitron/webapp/` і спілкується з демоном через інтеграцію `@omnitron-dev/netron-react` та браузерний клієнт. Вона надає вам:

- Перегляд проєктів і стеків із картками стану для кожного застосунку
- Живі потоки логів із фільтрацією
- Графіки метрик (CPU / RSS / затримка event-loop / затримка RPC)
- Перевірки стану та історію перезапусків
- Інвентар інфраструктури (контейнери Docker)
- Редактор секретів (працює із зашифрованим сховищем демона)
- Огляд флоту для віддалених демонів

Опублікований пакет містить ресурси Console. `omnitron webapp start` узгоджує шлюз обслуговування; `omnitron webapp open` відкриває налаштовану адресу. `omnitron webapp build` призначена для вихідного коду з репозиторію. Для розробки запустіть `pnpm dev` у `apps/omnitron/webapp/`, щоб запустити dev-сервер Vite з HMR.

→ Повний довідник вебзастосунку: [console](./console.md).

## Сумісність {#compatibility}

| Компонент | Вимога |
| --------- | ----------- |
| Node.js | Використовуйте підтримуване середовище виконання з [довідника сумісності](../reference/compatibility.md); нативні залежності кваліфіковані для цільової версії Node та ОС |
| ОС | macOS, Linux. Windows працює для CLI та команд без супервізора; демон передбачає наявність сокетів Unix |
| Docker | Потрібен для команд `infra` (розгортання Postgres / Redis / тощо) |
| Bun / Deno | Застосунки можуть працювати на Bun/Deno окремо, але демон очікує Node |

## Куди рухатися далі {#where-to-go-next}

- **Поглиблений огляд архітектури:** [Архітектура](./architecture.md) — кожен компонент, кожна площина, кожен потік даних.
- **Довідник CLI:** [CLI](./cli.md) — кожна команда, кожен прапорець.
- **Внутрішня будова демона:** [Демон](./daemon.md) — PID, сховище стану, планувальник, життєвий цикл.
- **Оркестратор:** [Оркестратор](./orchestrator.md) — початкове завантаження (bootstrap), спостерігач файлів, розв’язувач залежностей.
- **Сервіси RPC:** [Довідник сервісів](./services-reference.md) — усі вбудовані сервіси та їхні методи.
- **Інтерфейс Console:** [Console](./console.md).
