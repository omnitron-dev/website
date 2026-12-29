---
sidebar_position: 4
id: "uk/foundations/titan-vs-omnitron"
slug: "/uk/docs/foundations/titan-vs-omnitron"
title: "Titan проти Omnitron"
description: "Titan працює автономно. Omnitron — це опціональна платформа вищого рівня, побудована поверх нього."
locale: "uk"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "0fb580061f46e289"
---

# Titan проти Omnitron {#titan-vs-omnitron}

Це **два окремі шари**. Більшість проєктів використовують **лише Titan** — це повноцінний бекенд-фреймворк. **Omnitron є опціональним** — це платформа вищого рівня, яка здійснює супервізію, розгортання та керування багатьма застосунками Titan разом.

На цій сторінці чітко проведено межу, щоб ви знали, що саме варто встановлювати, а що можна пропустити.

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

**Titan = середовище виконання.** Створіть бекенд, надайте RPC і запустіть його.

**Omnitron = оператор.** Керуйте багатьма бекендами, забезпечте інтерфейс оператора (UI / CLI / поверхня для агентів).

## Лише Titan (без Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` — це **самодостатній бекенд-фреймворк**.
Ви можете побудувати повноцінний продакшн-сервіс лише за допомогою Titan і потрібних вам модулів. Жодного демона, жодного додаткового рантайму, жодних накладних витрат на оператора — лише процес Node.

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
| **Серверний Netron RPC** з усіма 4 транспортами (HTTP/WS/TCP/Unix) | ядро Titan (підшляхи експорту: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Серверне middleware автентифікації (JWT, контекст RLS, обмеження частоти запитів) | ядро Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Серверна маршрутизація між кількома бекендами | ядро Titan (`titan/netron/multi-backend`) |
| Модульна система | ядро Titan |
| Хуки життєвого циклу (`onInit` / `onStart` / `onStop` / `onDestroy`) | ядро Titan |
| Коректне завершення роботи (graceful shutdown) | ядро Titan |
| Валідація | ядро Titan + zod |
| Типізовані помилки через мережу | ядро Titan |
| Структуроване логування | `LoggerModule` (вбудований) |
| Конфігурація з валідацією за схемою | `ConfigModule` (вбудований) |
| Автентифікація JWT + JWKS | `titan-auth` |
| База даних + RLS + міграції | `titan-database` |
| Багаторівневий кеш | `titan-cache` |
| Cron / інтервали / тайм-аути | `titan-scheduler` |
| Перевірки стану (health probes) для k8s | `titan-health` |
| Розподілені блокування | `titan-lock` |
| Обмеження частоти запитів (rate limiting) | `titan-ratelimit` |
| Пули воркерів / керування процесами | `titan-pm` |
| Реєстр метрик, історія та опціональний текстовий експорт | `titan-metrics` |
| Канали сповіщень і контракти розширень | `titan-notifications` |
| Виявлення сервісів (service discovery) | `titan-discovery` |
| Внутрішньопроцесна шина подій | `titan-events` |
| Керований клієнт Redis | `titan-redis` |
| Локальне та S3 об'єктне сховище | `titan-storage` |
| SMTP-мейлер і SQL outbox | `titan-mailer` |
| Сервіси документації та MCP-адаптер | `titan-lumen` |
| Ретранслятор телеметрії на базі WAL | `titan-telemetry-relay` |
| Міжвкладкова браузерна автентифікація | `netron-browser` + `AuthenticationClient` |
| React-хуки для RPC | `netron-react` |
| Дизайн-система інтерфейсу | `prism` |

**Це повноцінний стек.** Запускайте його під керуванням будь-якого супервізора процесів: PM2, systemd, Docker, Kubernetes, Fly, Railway, Render — Titan є звичайним процесом Node.

## Що додає Omnitron {#what-omnitron-adds}

`@omnitron-dev/omnitron` — це **опціональна платформа вищого рівня**, яка **всередині використовує Titan** (вона сама є застосунком Titan) і **здійснює супервізію інших застосунків Titan**.

Вона додає **поверх** того, що вже надає Titan:

| Можливість | Що робить |
| ---------- | --------- |
| **Супервізія** | У резидентному режимі owner керує застосунками, а guardian здійснює супервізію бекенду. [Межі ролей](../omnitron/architecture.md#component-map) |
| **Життєвий цикл кількох застосунків** | `omnitron up` запускає флот застосунків Titan із декларативним порядком (`dependsOn`) |
| **75+ підкоманд CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` для будь-якого застосунку |
| **Вебконсоль (Omnitron Console)** | React + Vite + Prism UI: дашборди, логи, метрики, трейси, огляд флоту, MCP — за адресою `http://localhost:9800` |
| **20+ RPC-сервісів керування** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Декларативна інфраструктура** | `omnitronConfig` для кожного застосунку описує Postgres/Redis/S3/власні демони; reconciler розгортає їх через Docker (dev) або bare-metal хуки (prod) |
| **Модель Project + Stack** | Багато проєктів × багато середовищ (dev/staging/prod) під спільною супервізією |
| **Кластерний режим** | Кілька вузлів із вибором лідера через lease у PostgreSQL (`leaseTtlMs` 15 с, `heartbeatInterval` 2 с) + реплікація стану |
| **Флот (Fleet)** | Інвентар віддалених демонів + операції між вузлами |
| **Гаряче перезавантаження в dev** | Спостерігач файлів перезбирає та перезапускає застосунки під час збереження |
| **Агрегація логів по застосунках** | Ротація, термін зберігання, структуровані запити — `omnitron logs api -f -g error -l warn` |
| **Персистентний стан** | Обраний реліз та адміністративні зупинки зберігаються після перезапуску демона. [Керування стеком](../omnitron/cli.md#stack-management) |
| **Зашифроване сховище секретів** | `omnitron secret set/get/list/delete` із шифруванням у стані спокою |
| **Сервіс резервного копіювання** | `omnitron backup create/restore` для керованих баз даних |
| **Робочі процеси розгортання** | [Попередній перегляд і перевірка релізу](../deployment/index.md#preview-the-change) для зареєстрованого стеку |
| **CI/CD пайплайни** | Повноцінне визначення та виконання пайплайнів |
| **Інтеграція з Kubernetes** | `omnitron k8s pods/deploy scale` із того самого CLI |
| **Інвентар вузлів + моніторинг стану** | Перевірки стану через SSH, 90-денні шкали аптайму |
| **MCP-сервер для AI-агентів** | `omnitron kb mcp` надає агентам 60 типізованих інструментів (49 інструментів демона + 11 інструментів KB) |
| **База знань** | Гібридний повнотекстовий і семантичний пошук по кодовій базі |
| **API-шлюз** | Опціональний шлюз OpenResty із режимом обслуговування на Lua |
| **Приховані сервіси Tor** | Опціональна публікація операторських інтерфейсів у `.onion` |

Це не «Titan із додатками» — це окрема платформа, яка *використовує* Titan як основу свого середовища виконання.

## Коли вам потрібен Omnitron {#when-you-need-omnitron}

Обирайте Omnitron, якщо виконується **будь-яка** з цих умов:

- **≥ 2 застосунків Titan**, які потрібно запускати, зупиняти й інспектувати разом.
- **Кілька середовищ** — стеки dev / staging / prod на одному хості без оркестрації контейнерів.
- **Багатовузловий флот** — координація застосунків на різних машинах з єдиної поверхні оператора.
- **Вебконсоль** — вам потрібен графічний інтерфейс для операцій, а не лише CLI.
- **Декларативна інфраструктура** — `omnitronConfig: { database: true, redis: true, s3: true }`, щоб не перейматися ручним розгортанням.
- **Інтеграція з AI-агентами** — `omnitron kb mcp`, щоб агенти могли керувати платформою.
- **RBAC рівня оператора** — три ролі (viewer / operator / admin) поверх користувацької автентифікації вашого застосунку.

## Коли він не потрібен {#when-you-dont}

Omnitron буде **надмірним** для таких випадків:

- **Один застосунок Titan** на одній машині — цілком достатньо `node dist/main.js`.
- **Уже контейнеризовано** — якщо вашим супервізором є Docker Compose / Kubernetes / Fly, супервізія Omnitron дублюватиме їхні функції. Запускайте застосунки Titan безпосередньо в контейнерах.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy, AWS Lambda. Демон Omnitron розрахований на Node та Unix-сокети, тому не підходить для цих середовищ.
- **Одноцільовий мікросервіс** — одна команда, один сервіс, одне розгортання. Накладні витрати платформи не окупляться.
- **Менші проєкти (≤ 2 застосунків, одна команда)** — Titan разом із вашим звичним менеджером процесів буде простішим рішенням.

## Шляхи міграції {#migration-paths}

### Почніть лише з Titan {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Додайте Omnitron пізніше {#add-omnitron-later}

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

Вихідний код застосунку Titan — `@Service`, `@Module`, `@Public`, бізнес-логіка, модулі — **не змінюється**. Ті самі кінцеві точки Netron працюють і далі; клієнти продовжують працювати без жодних модифікацій.

### Відмовтеся від Omnitron пізніше {#drop-omnitron-later}

У зворотному напрямку це так само просто: замініть `omnitron up` на `node dist/main.js` (використовуючи початковий запуск у стилі `main.ts`) або на ваш оркестратор контейнерів. Titan продовжить працювати.

## Порівняння витрат {#cost-comparison}

| Критерій | Лише Titan | Titan + Omnitron |
| -------- | ---------- | ---------------- |
| Розмір бандла під час виконання | ~5–15 МБ у пам'яті на застосунок | + демон ~50 МБ |
| Час запуску | Секунди (залежить від модулів) | + демон ~1–2 с |
| Крива навчання оператора | Прочитати документацію Titan | Прочитати документацію Titan + CLI Omnitron |
| Поверхня експлуатації | Менеджер процесів + хостинг БД/Redis | Демон + інтерфейс оператора |
| Гаряче перезавантаження в dev | `tsx watch` / `nodemon` | Вбудовано в `omnitron up` |
| Агрегація логів | stdout → збирач логів | Вбудований кільцевий буфер + ротація |
| Супервізія кількох застосунків | Ваш оркестратор контейнерів | Вбудовано |
| Керування конфігурацією | `omnitron.config.ts` не потрібен | `omnitron.config.ts` описує екосистему |

## Що охоплює документація для кожного шару {#what-the-docs-cover-for-each}

| Розділ | Шар |
| ------ | --- |
| [Огляд Titan](../titan/overview.md) | Ядро Titan |
| [Модулі Titan](../titan/modules) | Офіційні пакетні модулі — усі можна використовувати без Omnitron |
| [Фронтенд / Netron](../frontend/netron) | Клієнтська частина в браузері; працює незалежно від того, чи бекенд запущено лише на Titan, чи під супервізією Omnitron |
| [Огляд Omnitron](../omnitron/overview.md) | Специфічно для Omnitron |
| [CLI Omnitron](../omnitron/cli.md) | Понад 75 команд — актуальні лише якщо ви використовуєте Omnitron |
| [Посібники з розгортання](../deployment) | Обидва шари — шляхи встановлення для окремого Titan і під супервізією Omnitron |
| [Навчальний посібник](../tutorial) | Створюється на базі Titan; на останньому кроці розгортається за допомогою Docker Compose та використовує `@omnitron-dev/omnitron/migration` для автономних міграцій (без демона Omnitron) |

## Реальні показники {#real-numbers}

Ілюстративний базовий орієнтир для невеликого проєкту (один застосунок Titan, один Postgres, два HTTP-маршрути — перед вибором ресурсів виміряйте власне навантаження та обладнання):

| Конфігурація | Орієнтовна RAM | Орієнтовний час запуску | Рядки конфігурації |
| ------------ | -------------- | ----------------------- | ------------------ |
| Лише Titan, `node dist/main.js` | ~80 МБ | ~1.5 с | ~15 рядків (`main.ts`) |
| Titan + демон Omnitron | ~130 МБ (застосунок + демон) | ~2.5 с | + 20 рядків (`omnitron.config.ts` + `bootstrap.ts`) |

Для одного застосунку накладні витрати демона помітні; натомість для кількох застосунків на одному хості один демон здійснює супервізію всіх застосунків разом, не дублюючи супервізію для кожного сервісу.

## Стисло (TL;DR) {#tldr}

**Titan — це фреймворк. Імовірно, він вам потрібен.**

**Omnitron — це платформа. Імовірно, вона вам не потрібна — доки не знадобиться.**

| У вас є… | Використовуйте |
| -------- | -------------- |
| Один застосунок Titan | Лише Titan + ваш менеджер процесів |
| 2–5 застосунків Titan в одному репозиторії | Titan + (PM2 або Docker Compose або Omnitron) |
| Кілька середовищ / кілька вузлів | Omnitron |
| Потрібні ops UI + CLI + MCP для агентів | Omnitron |
| Edge / serverless | Лише Titan (Omnitron не підходить) |
| Максимально можливий масштаб | Titan + Kubernetes (Omnitron опціонально всередині k8s) |

## Дивіться також {#see-also}

- [Архітектура](./architecture.md) — як влаштована композиція Titan
- [Принципи](./principles.md) — правила, що лежать в основі обох шарів
- [Порівняння](../comparison.md) — як весь стек порівнюється з альтернативами
- [Огляд Omnitron](../omnitron/overview.md) — якщо ви вирішили, що вам потрібен Omnitron
- [Розгортання](../deployment) — як доставляти в продакшн у будь-якому з варіантів
