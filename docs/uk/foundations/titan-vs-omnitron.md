---
sidebar_position: 4
id: "uk/foundations/titan-vs-omnitron"
slug: "/uk/docs/foundations/titan-vs-omnitron"
title: "Titan проти Omnitron"
description: "Titan працює автономно. Omnitron — це опціональна платформа вищого рівня, побудована поверх нього."
locale: "uk"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "d88e485425a78122"
---

# Titan проти Omnitron {#titan-vs-omnitron}

Це **два окремі рівні**. Більшість проєктів використовують **лише Titan** — це повноцінний бекенд-фреймворк. **Omnitron є опціональним** — це платформа вищого рівня, яка здійснює нагляд, розгортання та експлуатацію багатьох застосунків Titan разом.

Ця сторінка чітко окреслює межу між ними, щоб ви знали, що варто встановлювати, а що можна пропустити.

## Короткий огляд {#at-a-glance}

```mermaid
flowchart TB
  subgraph Titan["Titan — backend framework (always)"]
    direction LR
    App["Application.create(module)"]
    DI[Nexus DI container]
    Net[Netron RPC<br/>HTTP / WS / TCP / Unix]
    Lif[Lifecycle hooks]
    Mods[Modules: auth, cache, db, ...]
  end

  subgraph Omnitron["Omnitron — supervisor + control plane (opt-in)"]
    direction LR
    Daemon[Long-running daemon]
    CLI[75+ CLI commands]
    Console[Web console]
    Infra[Declarative infra provisioning]
    Cluster[Cluster + fleet]
    MCP[MCP server for AI agents]
  end

  Titan -. you can use this alone .-> Run1[node dist/index.js]
  Titan --> Omnitron
  Omnitron --> Run2[omnitron up — supervises N Titan apps]

  classDef titan fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  classDef omni fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  class Titan titan
  class Omnitron omni
```

**Titan = середовище виконання.** Створюйте бекенд, надавайте RPC, запускайте його.

**Omnitron = оператор.** Здійснюйте нагляд за багатьма бекендами, надавайте інтерфейс оператора / CLI / інтерфейс для агентів.

## Titan самостійно (без Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` — це **самодостатній бекенд-фреймворк**. Ви можете створити повноцінний продакшн-сервіс лише за допомогою Titan і потрібних вам модулів. Жодного демона, жодного додаткового середовища виконання, жодних накладних витрат на оператора — лише процес Node.

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanAuthModule }     from '@omnitron-dev/titan-auth';

@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { /* ... */ }
}

@Module({
  imports: [
    TitanDatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    TitanAuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
  ],
  providers: [UsersService],
})
class AppModule {}

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', {
  name: 'api',
  options: { host: '0.0.0.0', port: 3000 },
});

await app.start();
// Application.create() installs graceful SIGTERM/SIGINT shutdown handlers automatically
// (pass `processHandlers: false` only when a host manages signals itself).
```

Запуск командою:

```bash
node dist/main.js
```

Ви отримуєте **все необхідне**:

| Можливість | Звідки походить |
| ---------- | --------------- |
| Декораторний DI | ядро Titan |
| **Серверний Netron RPC** з усіма 4 транспортами (HTTP/WS/TCP/Unix) | ядро Titan (експорти підшляхів: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Серверне middleware автентифікації (JWT, контекст RLS, обмеження частоти запитів) | ядро Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Серверна маршрутизація між кількома бекендами | ядро Titan (`titan/netron/multi-backend`) |
| Система модулів | ядро Titan |
| Хуки життєвого циклу (`onInit` / `onStart` / `onStop` / `onDestroy`) | ядро Titan |
| Коректне завершення роботи | ядро Titan |
| Валідація | ядро Titan + zod |
| Типізовані помилки по мережі | ядро Titan |
| Структуроване логування | `LoggerModule` (вбудований) |
| Конфігурація з валідацією за схемою | `ConfigModule` (вбудований) |
| JWT-автентифікація + JWKS | `titan-auth` |
| База даних + RLS + міграції | `titan-database` |
| Багаторівневе кешування | `titan-cache` |
| Cron / інтервали / таймаути | `titan-scheduler` |
| Перевірки стану для k8s | `titan-health` |
| Розподілені блокування | `titan-lock` |
| Обмеження частоти запитів | `titan-ratelimit` |
| Пули воркерів / керування процесами | `titan-pm` |
| Реєстр метрик, історія та опціональний текстовий експорт | `titan-metrics` |
| Канали сповіщень та контракти розширень | `titan-notifications` |
| Виявлення сервісів | `titan-discovery` |
| Внутрішньопроцесна шина подій | `titan-events` |
| Керований клієнт Redis | `titan-redis` |
| Локальне та S3-об'єктне сховище | `titan-storage` |
| SMTP-мейлер і SQL outbox | `titan-mailer` |
| Документні сервіси та MCP-адаптер | `titan-lumen` |
| Релей телеметрії на базі WAL | `titan-telemetry-relay` |
| Крос-вкладкова браузерна автентифікація | `netron-browser` + `AuthenticationClient` |
| React-хуки для RPC | `netron-react` |
| Дизайн-система інтерфейсу | `prism` |

**Це повноцінний стек.** Запускайте його під будь-яким супервізором процесів: PM2, systemd, Docker, Kubernetes, Fly, Railway, Render — Titan є звичайним процесом Node.

## Що додає Omnitron {#what-omnitron-adds}

`@omnitron-dev/omnitron` — це **опціональна платформа вищого рівня**, яка **використовує Titan усередині** (вона сама є застосунком Titan) і **здійснює нагляд за іншими застосунками Titan**.

Додає **поверх** того, що вже надає Titan:

| Можливість | Що робить |
| ---------- | --------- |
| **Нагляд** | У резидентному режимі owner керує застосунками, а guardian наглядає за бекендом. [Межі ролей](../omnitron/architecture.md#component-map) |
| **Життєвий цикл кількох застосунків** | `omnitron up` запускає парк застосунків Titan із декларативним порядком запуску (`dependsOn`) |
| **75+ підкоманд CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` для будь-якого застосунку |
| **Вебконсоль (Omnitron Console)** | Інтерфейс на React + Vite + Prism: дашборди, логи, метрики, трейси, огляд парку вузлів, Agent Studio, потоки, розгортання, резервні копії — за адресою `http://localhost:9800` |
| **20+ RPC-сервісів керування** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Декларативна інфраструктура** | `omnitronConfig` для кожного застосунку описує Postgres/Redis/S3/власні демони; реконсилятор розгортає їх через Docker (dev) або bare-metal-хуки (prod) |
| **Модель проєкту та стека** | Багато проєктів × багато середовищ (dev/staging/prod) під спільним наглядом |
| **Кластерний режим** | Багатовузловий режим із вибором лідера на базі lease у PostgreSQL (`leaseTtlMs` 15 с, `heartbeatInterval` 2 с) + реплікація стану |
| **Парк вузлів (Fleet)** | Інвентаризація віддалених демонів + міжвузлові операції |
| **Гаряче перезавантаження у dev** | Відстежувач файлів перезбирає та перезапускає застосунки при збереженні |
| **Агрегація логів по застосунках** | Ротація, збереження, структуровані запити — `omnitron logs api -f -g error -l warn` |
| **Персистентний стан** | Вибраний реліз та адміністративні зупинки зберігаються після перезапуску демона. [Керування стеком](../omnitron/cli.md#stack-management) |
| **Шифроване сховище секретів** | `omnitron secret set/get/list/delete` із шифруванням у стані спокою |
| **Сервіс резервного копіювання** | `omnitron backup create/restore` для керованих баз даних |
| **Робочі процеси розгортання** | [Попередній перегляд і перевірка релізу](../deployment/index.md#preview-the-change) для зареєстрованого стека |
| **CI/CD-пайплайни** | Повноцінне визначення та виконання пайплайнів |
| **Інтеграція з Kubernetes** | `omnitron k8s pods/deploy scale` з того самого CLI |
| **Інвентаризація вузлів + моніторинг стану** | Перевірки стану через SSH, 90-денні шкали аптайму |
| **MCP-сервер для ШІ-агентів** | `omnitron kb mcp` надає агентам 62 типізовані інструменти (51 інструмент демона + 11 інструментів KB) |
| **База знань** | Гібридний повнотекстовий і семантичний пошук по кодовій базі |
| **API-шлюз** | Опціональний шлюз OpenResty з режимом обслуговування на Lua |
| **Приховані сервіси Tor** | Опціональна публікація операторських інтерфейсів у `.onion` |

Це не «Titan із доповненнями» — це окрема платформа, яка *використовує* Titan як основу свого середовища виконання.

## Коли вам потрібен Omnitron {#when-you-need-omnitron}

Обирайте Omnitron, якщо виконується **будь-яка** з цих умов:

- **≥ 2 застосунків Titan**, які потрібно запускати, зупиняти та інспектувати разом.
- **Кілька середовищ** — стеки dev / staging / prod на одному хості без оркестрації контейнерів.
- **Багатовузловий парк** — координація застосунків між машинами з єдиного операторського інтерфейсу.
- **Вебконсоль** — вам потрібен UI для операційної роботи, а не лише CLI.
- **Декларативна інфраструктура** — `omnitronConfig: { database: true, redis: true, s3: true }`, щоб більше не перейматися ручним налаштуванням.
- **Інтеграція ШІ-агентів** — `omnitron kb mcp`, щоб агенти могли керувати платформою.
- **Операторський RBAC** — три ролі (viewer / operator / admin) поверх користувацької автентифікації вашого застосунку.

## Коли він не потрібен {#when-you-dont}

Omnitron буде **надмірним** для:

- **Одного застосунку Titan**, що працює на одній машині — цілком достатньо `node dist/main.js`.
- **Уже контейнеризованого середовища** — якщо вашим супервізором є Docker Compose / Kubernetes / Fly, функції нагляду Omnitron дублюватимуть його. Запускайте застосунки Titan безпосередньо в контейнерах.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy, AWS Lambda. Демон Omnitron розрахований на Node та сокети Unix і не підходить для цих середовищ виконання.
- **Одноцільового мікросервісу** — одна команда, один сервіс, одне розгортання. Накладні витрати фреймворку себе не виправдають.
- **Менших проєктів (≤ 2 застосунків, одна команда)** — Titan разом із вашим звичним менеджером процесів буде простішим рішенням.

## Шляхи міграції {#migration-paths}

### Початок лише з Titan {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Додавання Omnitron пізніше {#add-omnitron-later}

Той самий застосунок Titan **працює без змін** під керуванням Omnitron. Просто додайте конфігурацію екосистеми:

```typescript
// omnitron.config.ts (new file at repo root)
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  apps: [
    { name: 'api', bootstrap: './apps/api/dist/bootstrap.js' },
  ],
});
```

Перетворіть `main.ts` на `bootstrap.ts`:

```typescript
// apps/api/src/bootstrap.ts — was main.ts
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './app.module.js',
      transports: { http: { port: 3000 } },
    },
  ],
});
```

Запустіть:

```bash
omnitron up                      # starts daemon + api
```

Вихідний код застосунку Titan — `@Service`, `@Module`, `@Public`, бізнес-логіка, модулі — **не змінюється**. Ті самі ендпоінти Netron продовжують працювати; клієнти працюють без жодних модифікацій.

### Відмова від Omnitron пізніше {#drop-omnitron-later}

У зворотному напрямку це так само просто: замініть `omnitron up` на `node dist/main.js` (використовуючи початковий запуск у стилі `main.ts`) або на ваш оркестратор контейнерів. Titan продовжить працювати.

## Порівняння витрат {#cost-comparison}

| Аспект | Лише Titan | Titan + Omnitron |
| ------ | ---------- | ---------------- |
| Розмір у пам'яті під час виконання | ~5–15 МБ резидентної пам'яті на застосунок | + демон ~50 МБ |
| Час запуску | Секунди (залежить від модулів) | + демон ~1–2 с |
| Крива навчання для оператора | Вивчити документацію Titan | Вивчити Titan + CLI Omnitron |
| Операційна поверхня | Менеджер процесів + хостинг БД/Redis | Демон + операційний UI |
| Гаряче перезавантаження у dev | `tsx watch` / `nodemon` | Вбудовано в `omnitron up` |
| Агрегація логів | stdout → агент збору логів | Вбудований кільцевий буфер + ротація |
| Нагляд за кількома застосунками | Ваш оркестратор контейнерів | Вбудовано |
| Керування конфігурацією | `omnitron.config.ts` не потрібен | `omnitron.config.ts` описує екосистему |

## Що охоплює документація для кожного рівня {#what-the-docs-cover-for-each}

| Розділ | Рівень |
| ------ | ------ |
| [Огляд Titan](../titan/overview.md) | Ядро Titan |
| [Модулі Titan](../titan/modules) | Офіційні пакетні модулі — усі можна використовувати без Omnitron |
| [Фронтенд / Netron](../frontend/netron) | Клієнтська частина в браузері; працює незалежно від того, чи бекенд запущений як Titan самостійно, чи під наглядом Omnitron |
| [Огляд Omnitron](../omnitron/overview.md) | Специфічно для Omnitron |
| [CLI Omnitron](../omnitron/cli.md) | 75+ команд — актуально лише якщо ви використовуєте Omnitron |
| [Посібники з розгортання](../deployment) | Обидва рівні — способи встановлення для автономного Titan і для роботи під наглядом Omnitron |
| [Навчальний посібник](../tutorial) | Створює застосунок на Titan; останній крок розгортається через Docker Compose і використовує `@omnitron-dev/omnitron/migration` для автономних міграцій (без демона Omnitron) |

## Реальні цифри {#real-numbers}

Ілюстративний базовий орієнтир для невеликого проєкту (один застосунок Titan, один екземпляр Postgres, два HTTP-маршрути — перед визначенням ресурсів виміряйте власне навантаження та обладнання):

| Конфігурація | Орієнтовна RAM | Орієнтовний час запуску | Рядки конфігурації |
| ------------ | -------------- | ----------------------- | ------------------ |
| Лише Titan, `node dist/main.js` | ~80 МБ | ~1.5 с | ~15 рядків (`main.ts`) |
| Titan + демон Omnitron | ~130 МБ (застосунок + демон) | ~2.5 с | + 20 рядків (`omnitron.config.ts` + `bootstrap.ts`) |

Для одного застосунку накладні витрати на демона помітні; натомість для кількох застосунків на одному хості один демон наглядає за всіма застосунками разом, замість дублювання нагляду для кожного сервісу.

## Коротко (TL;DR) {#tldr}

**Titan — це фреймворк. Імовірно, він вам потрібен.**

**Omnitron — це платформа. Імовірно, вона вам не потрібна — аж доки не знадобиться.**

| У вас є… | Використовуйте |
| -------- | -------------- |
| Один застосунок Titan | Лише Titan + ваш менеджер процесів |
| 2–5 застосунків Titan в одному репозиторії | Titan + (PM2 або Docker Compose або Omnitron) |
| Кілька середовищ / кілька вузлів | Omnitron |
| Потрібен операційний UI + CLI + MCP для агентів | Omnitron |
| Edge / serverless | Лише Titan (Omnitron не підходить) |
| Максимально можливий масштаб | Titan + Kubernetes (Omnitron опціональний усередині k8s) |

## Дивіться також {#see-also}

- [Архітектура](./architecture.md) — як влаштована композиція в Titan
- [Принципи](./principles.md) — правила, що лежать в основі обох рівнів
- [Порівняння](../comparison.md) — як увесь стек порівнюється з альтернативами
- [Огляд Omnitron](../omnitron/overview.md) — якщо ви вирішили, що хочете використовувати Omnitron
- [Розгортання](../deployment) — як доставити застосунок у будь-якому з варіантів
