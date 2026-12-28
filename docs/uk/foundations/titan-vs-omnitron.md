---
sidebar_position: 4
id: "uk/foundations/titan-vs-omnitron"
slug: "/uk/docs/foundations/titan-vs-omnitron"
title: "Titan проти Omnitron"
description: "Titan працює автономно. Omnitron — це опційна платформа вищого рівня, побудована поверх нього."
locale: "uk"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "a3a58e575a3462c3"
---

# Titan проти Omnitron {#titan-vs-omnitron}

Це **два окремі рівні**. Більшість проєктів використовують **лише Titan** — це повноцінний бекенд-фреймворк. **Omnitron є опційним** — це платформа вищого рівня, яка здійснює нагляд, розгортання та спільне керування багатьма застосунками Titan.

Ця сторінка проводить чітку межу, щоб ви знали, що потрібно встановлювати, а що можна пропустити.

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

**Omnitron = оператор.** Здійснюйте нагляд за багатьма бекендами, надавайте інтерфейс оператора, CLI та інтерфейс для агентів.

## Лише Titan (без Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` — це **самодостатній бекенд-фреймворк**. Ви можете побудувати повноцінний продакшн-сервіс лише за допомогою Titan і потрібних вам модулів. Жодного демона, жодного додаткового середовища виконання, жодних накладних витрат оператора — просто процес Node.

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
process.on('SIGTERM', () => app.stop());
```

Запуск командою:

```bash
node dist/main.js
```

Ви отримуєте **все**:

| Можливість | Звідки вона береться |
| ---------- | -------------------- |
| Декораторний DI | ядро Titan |
| **Серверний Netron RPC** з усіма 4 транспортами (HTTP/WS/TCP/Unix) | ядро Titan (експорти підшляхів: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Серверне middleware автентифікації (JWT, контекст RLS, rate-limit) | ядро Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Серверна маршрутизація між кількома бекендами | ядро Titan (`titan/netron/multi-backend`) |
| Модульна система | ядро Titan |
| Хуки життєвого циклу (`onInit` / `onStart` / `onStop` / `onDestroy`) | ядро Titan |
| Коректне завершення роботи (graceful shutdown) | ядро Titan |
| Валідація | ядро Titan + zod |
| Типізовані помилки через мережу | ядро Titan |
| Структуроване логування | `LoggerModule` (вбудований) |
| Конфігурація з валідацією за схемою | `ConfigModule` (вбудований) |
| JWT-автентифікація + JWKS | `titan-auth` |
| База даних + RLS + міграції | `titan-database` |
| Багаторівневе кешування | `titan-cache` |
| Cron / інтервали / таймаути | `titan-scheduler` |
| Проби стану (health probes) для k8s | `titan-health` |
| Розподілені блокування | `titan-lock` |
| Обмеження частоти запитів (rate limiting) | `titan-ratelimit` |
| Пули воркерів / керування процесами | `titan-pm` |
| Реєстр метрик, історія та опційний текстовий експорт | `titan-metrics` |
| Канали сповіщень та контракти розширень | `titan-notifications` |
| Виявлення сервісів (service discovery) | `titan-discovery` |
| Внутрішньопроцесна шина подій | `titan-events` |
| Міжвкладкова браузерна автентифікація | `netron-browser` + `AuthenticationClient` |
| React-хуки для RPC | `netron-react` |
| Дизайн-система інтерфейсу | `prism` |

**Це повноцінний стек.** Запускайте його під керуванням будь-якого супервізора процесів: PM2, systemd, Docker, Kubernetes, Fly, Railway, Render — Titan є звичайним процесом Node.

## Що додає Omnitron {#what-omnitron-adds}

`@omnitron-dev/omnitron` — це **опційна платформа вищого рівня**, яка **внутрішньо використовує Titan** (вона сама є застосунком Titan) і **здійснює нагляд за іншими застосунками Titan**.

Вона додає **поверх** того, що вже надає Titan:

| Можливість | Що вона робить |
| ---------- | -------------- |
| **Нагляд (Supervision)** | У резидентному режимі власник керує застосунками, а guardian здійснює нагляд за бекендом. [Межі ролей](../omnitron/architecture.md#component-map) |
| **Життєвий цикл кількох застосунків** | `omnitron up` запускає флот застосунків Titan із декларативним порядком запуску (`dependsOn`) |
| **Понад 75 підкоманд CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` для будь-якого застосунку |
| **Вебконсоль (Omnitron Console)** | Інтерфейс на React + Vite + Prism: дашборди, логи, метрики, трейси, огляд флоту, MCP — за адресою `http://localhost:9800` |
| **Понад 20 RPC-сервісів керування** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Декларативна інфраструктура** | `omnitronConfig` для кожного застосунку описує Postgres/Redis/S3/власні демони; реконсилятор розгортає їх через Docker (dev) або bare-metal-хуки (prod) |
| **Модель проєктів і стеків** | Багато проєктів × багато середовищ (dev/staging/prod) під спільним наглядом |
| **Кластерний режим** | Кілька вузлів зі спрощеним вибором лідера Raft і реплікацією стану |
| **Флот (Fleet)** | Інвентар віддалених демонів + міжвузлові операції |
| **Гаряче перезавантаження в dev** | Відстежувач файлів перезбирає та перезапускає застосунки при збереженні |
| **Агрегація логів по застосунках** | Ротація, збереження, структуровані запити — `omnitron logs api -f -g error -l warn` |
| **Персистентний стан** | Обраний реліз і адміністративні зупинки зберігаються після перезапуску демона. [Керування стеком](../omnitron/cli.md#stack-management) |
| **Шифроване сховище секретів** | `omnitron secret set/get/list/delete` із шифруванням у стані спокою |
| **Сервіс резервного копіювання** | `omnitron backup create/restore` для керованих баз даних |
| **Робочі процеси розгортання** | [Попередній перегляд і перевірка релізу](../deployment/index.md#preview-the-change) для зареєстрованого стеку |
| **Пайплайни CI/CD** | Вбудоване визначення та виконання пайплайнів |
| **Інтеграція з Kubernetes** | `omnitron k8s pods/deploy scale` із того самого CLI |
| **Інвентар вузлів + моніторинг стану** | Перевірки стану через SSH, 90-денні шкали аптайму |
| **MCP-сервер для ШІ-агентів** | `omnitron kb mcp` надає агентам 62 типізовані інструменти (51 інструмент демона + 11 інструментів БЗ) |
| **База знань** | Гібридний повнотекстовий і семантичний пошук по кодовій базі |
| **API-шлюз** | Опційний шлюз OpenResty із режимом обслуговування на Lua |
| **Приховані сервіси Tor** | Опційна публікація операторських інтерфейсів у `.onion` |

Це не «Titan із доповненнями» — це окрема платформа, яка *використовує* Titan як основу свого середовища виконання.

## Коли вам потрібен Omnitron {#when-you-need-omnitron}

Обирайте Omnitron, якщо виконується **будь-яка** з таких умов:

- **≥ 2 застосунків Titan**, які потрібно запускати, зупиняти й інспектувати разом.
- **Мультисередовищність** — стеки dev / staging / prod на одному хості без оркестрації контейнерів.
- **Багатовузловий флот** — координація застосунків на різних машинах з єдиної операторської панелі.
- **Вебконсоль** — вам потрібен графічний інтерфейс для операцій, а не лише CLI.
- **Декларативна інфраструктура** — вкажіть `omnitronConfig: { database: true, redis: true, s3: true }` і забудьте про ручне налаштування ресурсів.
- **Інтеграція із ШІ-агентами** — `omnitron kb mcp`, щоб агенти могли керувати платформою.
- **RBAC на рівні оператора** — три ролі (viewer / operator / admin) поверх автентифікації користувачів вашого застосунку.

## Коли він не потрібен {#when-you-dont}

Omnitron буде **надмірним** для:

- **Одного застосунку Titan**, що працює на одному сервері — цілком достатньо `node dist/main.js`.
- **Уже контейнеризованої інфраструктури** — якщо вашим супервізором є Docker Compose / Kubernetes / Fly, нагляд Omnitron дублюватиме його функції. Запускайте застосунки Titan безпосередньо в контейнерах.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy, AWS Lambda. Демон Omnitron розрахований на Node + Unix-сокети й не підходить для таких середовищ виконання.
- **Одноцільового мікросервісу** — одна команда, один сервіс, одне розгортання. Накладні витрати платформи не окупляться.
- **Менших проєктів (≤ 2 застосунків, одна команда)** — Titan + ваш звичний менеджер процесів буде простішим рішенням.

## Шляхи міграції {#migration-paths}

### Початок роботи лише з Titan {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Додавання Omnitron пізніше {#add-omnitron-later}

Той самий застосунок Titan **працює без змін** під керуванням Omnitron. Достатньо додати конфігурацію екосистеми:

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

Вихідний код застосунку Titan — `@Service`, `@Module`, `@Public`, бізнес-логіка, модулі — **не змінюється**. Ті самі ендпоїнти Netron продовжують працювати; клієнти працюють далі без жодних модифікацій.

### Відмова від Omnitron пізніше {#drop-omnitron-later}

Зворотний перехід так само простий: замініть `omnitron up` на `node dist/main.js` (використовуючи початковий запуск у стилі `main.ts`) або на ваш оркестратор контейнерів. Titan продовжить працювати.

## Порівняння витрат {#cost-comparison}

| Аспект | Лише Titan | Titan + Omnitron |
| ------ | ---------- | ---------------- |
| Розмір бандла під час виконання | ~5–15 МБ у пам'яті на застосунок | + демон ~50 МБ |
| Час запуску | Секунди (залежить від модулів) | + демон ~1–2 с |
| Крива навчання оператора | Прочитати документацію Titan | Прочитати документацію Titan + Omnitron CLI |
| Поверхня керування | Менеджер процесів + хостинг БД/Redis | Демон + операційний UI |
| Гаряче перезавантаження в dev | `tsx watch` / `nodemon` | Вбудовано в `omnitron up` |
| Агрегація логів | stdout → агент збору логів | Вбудований кільцевий буфер + ротація |
| Нагляд за кількома застосунками | Ваш оркестратор контейнерів | Вбудовано |
| Керування конфігурацією | `omnitron.config.ts` не потрібен | `omnitron.config.ts` описує екосистему |

## Що охоплює документація для кожного рівня {#what-the-docs-cover-for-each}

| Розділ | Рівень |
| ------ | ------ |
| [Огляд Titan](../titan/overview.md) | Ядро Titan |
| [Модулі Titan](../titan/modules) | Офіційні пакети модулів — усі придатні для використання без Omnitron |
| [Фронтенд / Netron](../frontend/netron) | Клієнтська частина в браузері; працює незалежно від того, чи бекенд працює лише на Titan, чи під наглядом Omnitron |
| [Огляд Omnitron](../omnitron/overview.md) | Специфічно для Omnitron |
| [Omnitron CLI](../omnitron/cli.md) | Понад 75 команд — актуальні лише якщо ви використовуєте Omnitron |
| [Посібники з розгортання](../deployment) | Обидва рівні — шляхи встановлення для автономного Titan і варіанту під наглядом Omnitron |
| [Посібник](../tutorial) | Побудова з Titan; на останньому кроці додається Docker (без Omnitron) |

## Реальні цифри {#real-numbers}

Невеликий проєкт (один застосунок Titan, один Postgres, два HTTP-маршрути):

| Конфігурація | ОЗП | Час запуску | Рядків конфігурації |
| ------------ | --- | ----------- | ------------------- |
| Лише Titan, `node dist/main.js` | ~80 МБ | 1.5 с | ~15 рядків (`main.ts`) |
| Titan + демон Omnitron | ~130 МБ (80 + 50 демон) | 2.5 с | + 20 рядків (`omnitron.config.ts` + `bootstrap.ts`) |

Для 1 застосунку: співвідношення невигідне. Для 5 застосунків: той самий демон, ~150 МБ загалом проти 5 × 80 = 400 МБ, якби нагляд за кожним застосунком дублювався.

## Підсумок {#tldr}

**Titan — це фреймворк. Імовірно, він вам потрібен.**

**Omnitron — це платформа. Імовірно, вона вам не потрібна — аж поки не знадобиться.**

| У вас є… | Використовуйте |
| -------- | -------------- |
| Один застосунок Titan | Лише Titan + ваш менеджер процесів |
| 2–5 застосунків Titan в одному репозиторії | Titan + (PM2, Docker Compose або Omnitron) |
| Кілька середовищ / кілька вузлів | Omnitron |
| Потрібні операційний UI + CLI + MCP для агентів | Omnitron |
| Edge / serverless | Лише Titan (Omnitron не підходить) |
| Максимально можливий масштаб | Titan + Kubernetes (Omnitron опційний усередині k8s) |

## Дивіться також {#see-also}

- [Архітектура](./architecture.md) — як влаштовано композицію в Titan
- [Принципи](./principles.md) — правила, що лежать в основі обох рівнів
- [Порівняння](../comparison.md) — як весь стек порівнюється з альтернативами
- [Огляд Omnitron](../omnitron/overview.md) — якщо ви вже вирішили використовувати Omnitron
- [Розгортання](../deployment) — як постачати застосунки в обох варіантах
