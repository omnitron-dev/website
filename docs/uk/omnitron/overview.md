---
sidebar_position: 1
id: "uk/omnitron/overview"
slug: "/uk/docs/omnitron/overview"
title: "Огляд операцій"
description: "Використовуйте супервізор для запуску проєктів, керування вузлами, автоматизації роботи та відновлення застосунків на підконтрольній вам інфраструктурі."
locale: "uk"
canonicalId: "omnitron/overview"
canonicalSha256: "d2b15ba8ecd0988a"
---

# Робота з Omnitron {#operating-with-omnitron}

Супервізор Omnitron керує проєктами, процесами, релізами та інфраструктурою на підконтрольних вам машинах. Його CLI, Console та інтеграції з агентами використовують ту саму площину керування. Застосунок Titan також може працювати безпосередньо під керуванням Node.js. [Зони відповідальності середовища виконання та супервізора](../foundations/titan-vs-omnitron.md)

У резидентному режимі бекенд, власник (owner) і сторож (guardian) виконують окремі завдання. [Ілюстрована архітектура](./architecture.md) простежує проходження команди крізь них, пояснює поля виконання в Console та показує, як вузли утворюють приватний флот. У [посібнику з володіння даними](../foundations/privacy.md) описано межі даних.

[Реєстр дозволяє публічне читання](../getting-started/package-registry.md#access). Для глобального встановлення передайте реєстр явно.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Якщо у вас уже є запущений контролер, почніть із [перевірок стану в режимі лише для читання](./cli.md#check-a-running-node). На новому встановленні перегляньте його конфігурацію перед запуском `omnitron up`. Запуск демона також може запускати налаштовані стеки.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Коли [вебконсоль](./console.md) запущена, скористайтеся `omnitron webapp open`, щоб відкрити її. Щоб відстежувати нові записи журналу, додайте `--follow` до команди перегляду журналів.

## Що ви отримуєте {#what-you-get}

| Шар | Відповідальність |
| ----- | -------------- |
| **CLI** | Єдина точка входу `omnitron` для застосунків, стеків, розгортань, інфраструктури, діагностики та оновлень бекенду. |
| **Демон** | Типізована площина керування Netron із надійним локальним станом. У зв’язаному (coupled) режимі володіє застосунками напряму; у резидентному режимі тримає їх у незалежному власнику (owner). |
| **Оркестратор** | Конвеєр запуску для кожного застосунку: компіляція TS / завантаження модуля / форк процесу / підключення DI / старт життєвого циклу / відстеження файлів у dev |
| **Дерево процесів** | Один процес ОС на кожен оголошений `IProcessEntry`; ≥ 1 екземплярів на процес; автоматичний перезапуск з експоненційною затримкою |
| **Сервіси** | Захищений ролями RPC демона для автентифікації, розгортання, інвентаризації флоту, секретів, інфраструктури та діагностики. Доступність залежить від ролі демона. |
| **Agent Studio** | Підключайте адаптери до кімнати проєкту, призначайте роботу та зберігайте спільні нотатки. [Робота в команді](./studio.md#team-room) |
| **Flows** | Попередній перегляд подій, перевірка ревізії графа та інспектування його доставок. [Створення монітора дискового простору](./flows.md#disk-space) |
| **Вебзастосунок** | Односторінкова консоль на React + Vite — та сама поверхня RPC; розташована в `apps/omnitron/webapp/` |
| **Інфраструктура** | Розгортає Postgres / Redis / S3-сумісні сервіси / кастомні контейнери через Docker (dev) або bare-metal хуки (prod) |
| **MCP** | Вбудована поверхня Model Context Protocol — дозволяє агентам (асистентам в IDE, ботам CI) читати стан і запускати операції |

## Коли варто використовувати Omnitron {#when-you-reach-for-omnitron}

- **Запуск проєкту.** Зареєструйте репозиторій, виберіть його застосунки та оголосіть стек для кожного середовища. [Проєкти та стеки](./projects.md)
- **Керування вузлом або флотом.** Простежте команду життєвого циклу крізь бекенд і власника (owner), а потім перевірте хост, на якому вона фактично виконалася. [Архітектура вузла](./architecture.md)
- **Делегування або автоматизація роботи.** Передайте команді проєкту обмежене завдання в [Studio](./studio.md#team-room) або підключіть подію хоста до явно перевіреного [потоку](./flows.md).
- **Розслідування збою.** [Відстежте попередження про стан у Console](./console.md#read-a-warning) та порівняйте застосунок із його останніми спостереженнями. [Операційна діагностика](./diagnostics.md)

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

Діаграма показує **резидентний режим**: власник (owner) утримує застосунки, поки сторож (guardian) замінює бекенд. У стандартному зв’язаному (coupled) режимі життєвим циклом застосунків також володіє бекенд. Перехід зі зв’язаного режиму до резидентного вимагає початкового перезапуску застосунків; подальші сумісні передачі керування бекенду можуть зберігати ці процеси. Див. [заміна бекенду](./backend-handoff.md).

Звичайні виклики CLI є короткочасними RPC-клієнтами. Команди відстеження (`follow` і `watch`) утримують з’єднання або цикл опитування стільки, скільки потрібно оператору.

## Структура файлової системи {#filesystem-layout}

За замовчуванням Omnitron зберігає файли своєї площини керування у `~/.omnitron/`.
Змінна `OMNITRON_HOME` вибирає інший каталог екземпляра. Ось вибірковий опис структури:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Приватний сокет керування
- `daemon.pid` — Ідентифікатор процесу бекенду
- `data/`
  - `daemon-state.db` — Реєстри, зашифроване сховище секретів (`state_kv`), намір виконання та збережений стан
  - `application-logs.sqlite` — Журнал доставки логів застосунків
  - `backend-logs.sqlite` — Журнал доставки логів бекенду
- `runtime/`
  - `releases/` — Перевірені, встановлені середовища виконання бекенду
- `execution/` — Файли керування резидентним власником (owner) і сторожем (guardian)
- `secrets.enc` — Застарілий файл одноразового імпорту секретів (мігрується в `daemon-state.db` і видаляється під час першого завантаження)
- `logs/`
  - `omnitron.log` — Журнал бекенду
  - `omnitron.error.log` — Помилки бекенду
- `projects/` — Стан проєктів і стеків, включно з архівами журналів застосунків
- `backups/` — Дампи баз даних і збережені архіви ресурсів
:::

Поточним сховищем стану є SQLite; `state.json` слугує лише джерелом імпорту для старіших установок. Резервні копії використовують `backups/` усередині вибраного `OMNITRON_HOME`; окремого налаштування каталогу резервних копій немає. Збірки проєктів, томи контейнерів і нативні визначення сервісів мають власні розташування. [Посібник зі спостережуваності](./observability.md#putting-it-together--what-the-daemon-stores) розрізняє сховище запитів, журнали доставки та архіви логів.

## Кінцеві точки за замовчуванням {#default-endpoints}

| Площина | Кінцева точка | Призначення |
| ----- | -------- | ------- |
| Керування | `unix://~/.omnitron/daemon.sock` (режим `0o600`, лише власник) | CLI ↔ демон — сервіс `OmnitronDaemon` + решта вбудованих сервісів |
| TCP | `tcp://127.0.0.1:9700` за замовчуванням | Автентифікований RPC демона; налаштуйте адресу прив’язки для віддаленого доступу |
| Console | `http://localhost:9800` за замовчуванням | Браузерний інтерфейс; публікація та кінцеві точки бекенду відповідають налаштованому шлюзу |

Unix-сокет є **межею довіри** — права доступу лише для власника роблять локальні виклики CLI неявно автентифікованими. TCP та HTTP вимагають JWT.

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
  D-->>Op: { status: 'online', pid: 1234, ... }
```

Кожен `IProcessEntry`, оголошений у `defineSystem(...)`, стає рівно одним форком (або пулом, якщо `instances > 1`). Дочірній процес імпортує **лише** файл цього модуля — без повного повторного завантаження bootstrap — тому залежності залишаються ізольованими на рівні процесів.

## Мультипроєктність і мультистековість {#multi-project--multi-stack}

**Проєкт** володіє одним або кількома **стеками**. Кожен стек вибирає конфігурацію застосунків, інфраструктуру та розміщення для середовища:

| Проєкт | Стек | Застосунки |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Команди, що працюють зі стеками (`omnitron stack status <project> <stack>`), оперують саме цим стеком. Середовища можуть ділити один вузол або бути націленими на різні вузли; вони залишаються конфігураціями того самого проєкту. Див. [проєкти та стеки](./projects.md) для команд розміщення та життєвого циклу.

## Вбудована спостережуваність {#built-in-observability}

Супервізор перехоплює стан і вивід процесів. Додаткові сигнали залежать від інструментування застосунку та налаштованих збирачів:

| Сигнал | Де |
| ------ | ----- |
| Вивід застосунку та структуровані логи | Надійне перехоплення та ротовані файли для кожного застосунку; див. [логи](./observability.md#logs) |
| Метрики по процесах | агрегуються демоном, надаються через RPC + текстовий формат Prometheus |
| Перевірки стану (health probes) | Перевірки, надані застосунком, та оголошені проби готовності |
| Відстеження збоїв | Кількість перезапусків, остання помилка, стан затримки (backoff) |
| Розподілені трасування | Налаштоване трасування застосунку та збирачі |

І CLI, і вебзастосунок читають ці дані через демон — окремого агента метрик розгортати не потрібно.

## Вебзастосунок (Omnitron Console) {#webapp-omnitron-console}

Консоль — це SPA на React + Vite + MUI, що розташована в `apps/omnitron/webapp/` і спілкується з демоном через `@omnitron-dev/prism/netron` (`createMultiBackendClient`). Вона надає вам:

- Перегляд проєктів і стеків із картками стану для кожного застосунку
- Живі потоки логів із фільтрацією
- Графіки метрик (CPU / RSS / затримка event loop / затримка RPC)
- Перевірки стану та історію перезапусків
- Інвентаризацію інфраструктури (контейнери Docker)
- Перегляд флоту по віддалених демонах

(Зашифровані секрети сховища керуються через `omnitron secret` у CLI або локальний MCP, а не через редактор у браузері.)

Опублікований пакунок містить ресурси Console. `omnitron webapp start` узгоджує шлюз обслуговування; `omnitron webapp open` відкриває налаштовану адресу. `omnitron webapp build` призначена для вихідної копії репозиторію. Для розробки запустіть `pnpm dev` у `apps/omnitron/webapp/` для dev-сервера Vite з HMR.

→ Повний довідник вебзастосунку: [console](./console.md).

## Сумісність {#compatibility}

| Компонент | Вимога |
| --------- | ----------- |
| Node.js | Використовуйте підтримуване середовище виконання з [довідника сумісності](../reference/compatibility.md); нативні залежності кваліфіковані для цільової версії Node та ОС |
| ОС | macOS, Linux. Windows працює для CLI + команд без супервізора; демон передбачає використання Unix-сокетів |
| Docker | Потрібен для команд `infra` (розгортання Postgres / Redis / тощо) |
| Bun / Deno | Застосунки можуть працювати на Bun/Deno окремо, але демон очікує Node |

## Куди рухатися далі {#where-to-go-next}

- **Поглиблене вивчення архітектури:** [Архітектура](./architecture.md) —
  кожен компонент, кожна площина, кожен потік даних.
- **Довідник CLI:** [CLI](./cli.md) — кожна команда, кожен прапорець.
- **Внутрішня будова демона:** [Демон](./daemon.md) — PID, сховище стану,
  планувальник, життєвий цикл.
- **Оркестратор:** [Оркестратор](./orchestrator.md) —
  початкове завантаження (bootstrap), відстеження файлів, розв’язання залежностей.
- **Сервіси RPC:** [Довідник сервісів](./services-reference.md) —
  усі вбудовані сервіси та їхні методи.
- **Інтерфейс Console:** [Console](./console.md).
