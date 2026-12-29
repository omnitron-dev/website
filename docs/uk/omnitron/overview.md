---
sidebar_position: 1
id: "uk/omnitron/overview"
slug: "/uk/docs/omnitron/overview"
title: "Огляд операцій"
description: "Використовуйте супервізор для запуску проєктів, керування вузлами, автоматизації роботи та відновлення застосунків на підконтрольній вам інфраструктурі."
locale: "uk"
canonicalId: "omnitron/overview"
canonicalSha256: "17d6577235d123ec"
---

# Робота з Omnitron {#operating-with-omnitron}

Супервізор Omnitron керує проєктами, процесами, релізами та інфраструктурою на машинах, які ви контролюєте. Його CLI, Console та інтеграції з агентами використовують ту саму площину керування. Застосунок Titan також може працювати безпосередньо під Node.js. [Обов’язки середовища виконання та супервізора](../foundations/titan-vs-omnitron.md)

У резидентному режимі бекенд, власник (owner) і сторож (guardian) виконують окремі задачі. [Ілюстрована архітектура](./architecture.md) простежує шлях команди через них, пояснює поля виконання в Console та показує, як вузли формують приватний флот. [Посібник із володіння даними](../foundations/privacy.md) описує межі даних.

[Реєстр дозволяє публічне читання](../getting-started/package-registry.md#access). Для глобального встановлення передайте адресу реєстру явно.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Якщо у вас уже є запущений контролер, почніть із [перевірок стану лише для читання](./cli.md#check-a-running-node). Під час нового встановлення перегляньте його конфігурацію перед запуском `omnitron up`. Запуск демона також може запустити налаштовані стеки.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Коли [вебконсоль](./console.md) запущена, використовуйте `omnitron webapp open`, щоб відкрити її. Щоб стежити за новими записами журналу в реальному часі, додайте `--follow` до команди перегляду журналів.

## Що ви отримуєте {#what-you-get}

| Шар | Відповідальність |
| --- | ---------------- |
| **CLI** | Єдина точка входу `omnitron` для застосунків, стеків, розгортань, інфраструктури, діагностики та оновлень бекенду. |
| **Daemon** | Типізована площина керування Netron зі стійким локальним станом. У пов’язаному (coupled) режимі безпосередньо володіє застосунками; у резидентному режимі тримає їх у незалежному власнику (owner). |
| **Orchestrator** | Конвеєр запуску для кожного застосунку: компіляція TS / завантаження модуля / форк процесу / підключення DI / старт життєвого циклу / відстеження файлів у режимі розробки |
| **Process tree** | Один процес ОС на кожен оголошений `IProcessEntry`; ≥ 1 екземплярів на процес; автоматичний перезапуск з експоненційною затримкою |
| **Services** | Захищений ролями RPC демона для автентифікації, розгортання, інвентаризації флоту, секретів, інфраструктури та діагностики. Доступність залежить від ролі демона. |
| **Agent Studio** | Підключайте адаптери до кімнати проєкту, призначайте роботу та зберігайте спільні нотатки. [Робота в команді](./studio.md#team-room) |
| **Flows** | Попередньо переглядайте події, переглядайте ревізію графа та інспектуйте його доставки. [Створення монітора дискового простору](./flows.md#disk-space) |
| **Webapp** | Односторінкова консоль на React + Vite — та сама поверхня RPC; розташована в `apps/omnitron/webapp/` |
| **Infrastructure** | Розгортає контейнери Postgres / Redis / S3-сумісні / користувацькі контейнери через Docker (dev) або bare-metal хуки (prod) |
| **MCP** | Вбудований інтерфейс Model Context Protocol — дозволяє агентам (IDE-асистентам, CI-ботам) зчитувати стан і запускати операції |

## Коли варто використовувати Omnitron {#when-you-reach-for-omnitron}

- **Запуск проєкту.** Зареєструйте репозиторій, виберіть його застосунки та оголосіть стек для кожного середовища. [Проєкти та стеки](./projects.md)
- **Керування вузлом або флотом.** Простежте команду життєвого циклу через бекенд і власника, а потім перевірте хост, який її фактично виконав. [Архітектура вузла](./architecture.md)
- **Делегування або автоматизація роботи.** Доручіть команді проєкту обмежене завдання в [Studio](./studio.md#team-room) або підключіть подію хоста до явно перевіреного [потоку](./flows.md).
- **Розслідування збою.** [Простежте попередження про стан у Console](./console.md#read-a-warning) та порівняйте застосунок із його останніми спостереженнями. [Операційна діагностика](./diagnostics.md)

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

Діаграма показує **резидентний режим**: власник (owner) утримує застосунки, поки сторож (guardian) замінює бекенд. У типовому пов’язаному (coupled) режимі бекенд також володіє життєвим циклом застосунків. Перехід із пов’язаного режиму в резидентний потребує початкового перезапуску застосунків; подальші сумісні передачі керування бекендом можуть зберігати ці процеси. Див. [заміну бекенду](./backend-handoff.md).

Звичайні виклики CLI є короткоживучими RPC-клієнтами. Команди відстеження та спостереження підтримують з’єднання або цикл опитування стільки, скільки потрібно оператору.

## Структура файлової системи {#filesystem-layout}

Типово Omnitron зберігає файли площини керування у `~/.omnitron/`. Змінна `OMNITRON_HOME` вибирає інший каталог екземпляра. Нижче наведено вибіркову структуру:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Приватний сокет керування
- `daemon.pid` — Ідентифікатор процесу бекенду
- `data/`
  - `daemon-state.db` — Реєстри, зашифроване сховище секретів (`state_kv`), намір виконання та збережений стан
  - `application-logs.sqlite` — Журнал доставки логів застосунків
  - `backend-logs.sqlite` — Журнал доставки логів бекенду
- `runtime/`
  - `releases/` — Перевірені встановлені середовища виконання бекенду
- `execution/` — Керувальні файли резидентного власника та сторожа
- `secrets.enc` — Застарілий файл одноразового імпорту секретів (мігрується в `daemon-state.db` і видаляється під час першого завантаження)
- `logs/`
  - `omnitron.log` — Журнал бекенду
  - `omnitron.error.log` — Помилки бекенду
- `projects/` — Стан проєктів і стеків, включно з архівами логів застосунків
- `backups/` — Дампи баз даних і збережені архіви ресурсів
:::

Поточним сховищем стану є SQLite; `state.json` слугує лише джерелом імпорту для старіших установок. Резервні копії використовують каталог `backups/` у межах вибраного `OMNITRON_HOME`; окремого налаштування каталогу резервних копій немає. Збірки проєктів, томи контейнерів та визначення нативних сервісів мають власні розташування. [Посібник зі спостережуваності](./observability.md#putting-it-together--what-the-daemon-stores) розрізняє сховище для запитів, журнали доставки та архіви логів.

## Типові кінцеві точки {#default-endpoints}

| Площина | Кінцева точка | Призначення |
| ------- | ------------- | ----------- |
| Керування | `unix://~/.omnitron/daemon.sock` (права `0o600`, лише власник) | CLI ↔ демон — сервіс `OmnitronDaemon` + решта вбудованих сервісів |
| TCP | `tcp://127.0.0.1:9700` типово | Автентифікований RPC демона; налаштуйте адресу прив’язки для віддаленого доступу |
| Console | `http://localhost:9800` типово | Інтерфейс браузера; кінцеві точки публікації та бекенду визначаються налаштованим шлюзом |

Unix-сокет є **межею довіри** — права доступу лише для власника роблять локальні виклики CLI неявно автентифікованими. TCP і HTTP вимагають JWT.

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

Кожен `IProcessEntry`, оголошений у `defineSystem(...)`, стає рівно одним форком (або пулом, якщо `instances > 1`). Дочірній процес імпортує **лише** файл цього модуля — без повторного завантаження всього початкового завантажувача — тому залежності залишаються ізольованими на рівні процесу.

## Багатопроєктність і багатостековість {#multi-project--multi-stack}

Один **проєкт** володіє одним або кількома **стеками**. Кожен стек вибирає конфігурацію застосунків, інфраструктуру та розміщення для певного середовища:

| Проєкт | Стек | Застосунки |
| ------ | ---- | ---------- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Команди, що працюють зі стеками (`omnitron stack status <project> <stack>`), діють саме на цей стек. Середовища можуть спільно використовувати один вузол або розміщуватися на різних вузлах; вони залишаються конфігураціями того самого проєкту. Див. [проєкти та стеки](./projects.md) для команд розміщення та життєвого циклу.

## Вбудована спостережуваність {#built-in-observability}

Супервізор перехоплює стан і вивід процесів. Додаткові сигнали залежать від інструментації застосунку та налаштованих збирачів:

| Сигнал | Де зберігається |
| ------ | --------------- |
| Вивід застосунку та структуровані логи | Стійке перехоплення та ротовані файли для кожного застосунку; див. [логи](./observability.md#logs) |
| Метрики процесів | агрегуються демоном, надаються через RPC + текстовий формат Prometheus |
| Перевірки стану | Перевірки, надані застосунком, та оголошені перевірки готовності |
| Відстеження збоїв | Кількість перезапусків, остання помилка, стан затримки |
| Розподілені трасування | Налаштоване трасування застосунку та збирачі |

І CLI, і вебзастосунок зчитують ці дані через демон — розгортати окремого агента метрик не потрібно.

## Вебзастосунок (Omnitron Console) {#webapp-omnitron-console}

Консоль — це SPA на React + Vite + MUI, що розташована в `apps/omnitron/webapp/` і взаємодіє з демоном через інтеграцію `@omnitron-dev/netron-react` та браузерний клієнт. Вона надає вам:

- Перегляд проєктів і стеків із картками стану кожного застосунку
- Потоки живих логів із фільтрацією
- Графіки метрик (CPU / RSS / затримка циклу подій / затримка RPC)
- Перевірки стану та історія перезапусків
- Інвентаризація інфраструктури (контейнери Docker)
- Редактор секретів (працює із зашифрованим сховищем демона)
- Огляд флоту на віддалених демонах

Опублікований пакет містить ресурси Console. `omnitron webapp start` узгоджує шлюз обслуговування; `omnitron webapp open` відкриває налаштовану адресу. `omnitron webapp build` призначено для робочої копії вихідного коду. Для розробки запустіть `pnpm dev` у `apps/omnitron/webapp/`, щоб запустити dev-сервер Vite з HMR.

→ Повний довідник вебзастосунку: [console](./console.md).

## Сумісність {#compatibility}

| Компонент | Вимога |
| --------- | ------ |
| Node.js | Використовуйте підтримуване середовище виконання з [довідника сумісності](../reference/compatibility.md); нативні залежності перевірено для цільових Node та ОС |
| ОС | macOS, Linux. Windows працює для CLI + команд без супервізора; демон передбачає використання Unix-сокетів |
| Docker | Потрібен для команд `infra` (розгортання Postgres / Redis / тощо) |
| Bun / Deno | Застосунки можуть працювати на Bun/Deno окремо, але демон очікує Node |

## Куди рухатися далі {#where-to-go-next}

- **Поглиблений огляд архітектури:** [Архітектура](./architecture.md) —
  кожен компонент, кожна площина, кожен потік даних.
- **Довідник CLI:** [CLI](./cli.md) — кожна команда, кожен прапорець.
- **Внутрішня будова демона:** [Daemon](./daemon.md) — PID, сховище стану,
  планувальник, життєвий цикл.
- **Оркестратор:** [Orchestrator](./orchestrator.md) —
  початкове завантаження, спостерігач за файлами, розв’язувач залежностей.
- **RPC-сервіси:** [Довідник сервісів](./services-reference.md) —
  усі вбудовані сервіси та їхні методи.
- **Інтерфейс Console:** [Console](./console.md).
