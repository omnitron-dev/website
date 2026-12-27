---
sidebar_position: 4
id: "uk/foundations/titan-vs-omnitron"
slug: "/uk/docs/foundations/titan-vs-omnitron"
title: "Titan проти Omnitron"
description: "Titan працює автономно. Omnitron — це опційна платформа вищого рівня, побудована поверх нього."
locale: "uk"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "1447a22a3378a317"
---

# Titan проти Omnitron {#titan-vs-omnitron}

Це **два окремі рівні**. Більшість проєктів використовують **лише Titan** — це повноцінний бекенд-фреймворк. **Omnitron є опційним** — це платформа вищого рівня, яка здійснює нагляд, розгортає та обслуговує багато застосунків Titan разом.

На цій сторінці проведено чітку межу, щоб ви знали, що саме встановлювати, а що пропустити.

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

**Omnitron = оператор.** Наглядайте за багатьма бекендами, надавайте інтерфейс оператора / CLI / інтерфейс для агентів.

## Лише Titan (без Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` — це **самодостатній бекенд-фреймворк**. Ви можете створити повноцінний продакшн-сервіс лише з Titan і потрібними вам модулями. Жодного демона, жодного додаткового середовища виконання, жодних накладних витрат на оператора — просто процес Node.

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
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

const app = await Application.create(AppModule, {
  netron: { http: { port: 3000 } },
});

await app.start();
process.on('SIGTERM', () => app.stop());
```

Запустіть за допомогою:

```bash
node dist/main.js
```

Ви отримуєте **все**:

| Можливість | Джерело |
| ---------- | ------- |
| DI на основі декораторів | ядро Titan |
| **Серверний Netron RPC** з усіма 4 транспортами (HTTP/WS/TCP/Unix) | ядро Titan (підшляхи експорту: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Серверне middleware автентифікації (JWT, контекст RLS, обмеження частоти запитів) | ядро Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Мультибекенд-маршрутизація на боці сервера | ядро Titan (`titan/netron/multi-backend`) |
| Модульна система | ядро Titan |
| Хуки життєвого циклу (`onInit` / `onStart` / `onStop` / `onDestroy`) | ядро Titan |
| Коректне завершення роботи (graceful shutdown) | ядро Titan |
| Валідація | ядро Titan + zod |
| Типізовані помилки через мережу | ядро Titan |
| Структуроване логування | `LoggerModule` (вбудований) |
| Конфігурація з валідацією за схемою | `ConfigModule` (вбудований) |
| JWT-автентифікація + JWKS | `titan-auth` |
| База даних + RLS + міграції | `titan-database` |
| Багаторівневий кеш | `titan-cache` |
| Cron / інтервали / тайм-аути | `titan-scheduler` |
| Перевірки стану (health probes) для k8s | `titan-health` |
| Розподілені блокування | `titan-lock` |
| Обмеження частоти запитів | `titan-ratelimit` |
| Пули воркерів / керування процесами | `titan-pm` |
| Реєстр метрик, історія та опційний текстовий експорт | `titan-metrics` |
| Канали сповіщень і контракти розширень | `titan-notifications` |
| Виявлення сервісів (service discovery) | `titan-discovery` |
| Внутрішньопроцесна шина подій | `titan-events` |
| Міжвкладкова браузерна автентифікація | `netron-browser` + `AuthenticationClient` |
| React-хуки для RPC | `netron-react` |
| Дизайн-система інтерфейсу | `prism` |

**Це повноцінний стек.** Запускайте його під керуванням будь-якого супервізора процесів: PM2, systemd, Docker, Kubernetes, Fly, Railway, Render — Titan є звичайним процесом Node.

## Що додає Omnitron {#what-omnitron-adds}

`@omnitron-dev/omnitron` — це **опційна платформа вищого рівня**, яка **внутрішньо використовує Titan** (вона сама є застосунком Titan) і **наглядає за іншими застосунками Titan**.

Додає **поверх** того, що вже надає Titan:

| Можливість | Що вона робить |
| ---------- | -------------- |
| **Нагляд** | У резидентному режимі owner керує застосунками, а guardian здійснює нагляд за бекендом. [Межі ролей](../omnitron/architecture.md#component-map) |
| **Життєвий цикл багатьох застосунків** | `omnitron up` запускає флот застосунків Titan із декларативним порядком (`dependsOn`) |
| **75+ підкоманд CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` для будь-якого застосунку |
| **Вебконсоль (Omnitron Console)** | Інтерфейс React + Vite + Prism: дашборди, логи, метрики, трасування, перегляд флоту, MCP — за адресою `http://localhost:9800` |
| **20+ RPC-сервісів керування** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Декларативна інфраструктура** | `omnitronConfig` для кожного застосунку оголошує Postgres/Redis/S3/власні демони; реконсилятор розгортає їх через Docker (dev) або bare-metal хуки (prod) |
| **Модель проєктів і стеків** | Багато проєктів × багато середовищ (dev/staging/prod) під спільним наглядом |
| **Кластерний режим** | Багатовузловий режим зі спрощеним вибором лідера Raft і реплікацією стану |
| **Флот** | Інвентар віддалених демонів + міжвузлові операції |
| **Гаряче перезавантаження в dev** | Спостерігач файлів перезбирає й перезапускає застосунки під час збереження |
| **Агрегація логів по застосунках** | Ротація, зберігання, структуровані запити — `omnitron logs api -f -g error -l warn` |
| **Постійний стан** | Обраний реліз і адміністративні зупинки зберігаються після перезапуску демона. [Керування стеком](../omnitron/cli.md#stack-management) |
| **Зашифроване сховище секретів** | `omnitron secret set/get/list/delete` із шифруванням даних у стані спокою |
| **Сервіс резервного копіювання** | `omnitron backup create/restore` для керованих баз даних |
| **Процеси розгортання** | [Попередній перегляд і перевірка релізу](../deployment/index.md#preview-the-change) для зареєстрованого стека |
| **Конвеєри CI/CD** | Повноцінне визначення та виконання конвеєрів |
| **Інтеграція з Kubernetes** | `omnitron k8s pods/deploy scale` із того самого CLI |
| **Інвентар вузлів + моніторинг стану** | Перевірки стану через SSH, графіки безвідмовної роботи за 90 днів |
| **MCP-сервер для ШІ-агентів** | `omnitron kb mcp` надає агентам ~40 типізованих інструментів |
| **База знань** | Гібридний повнотекстовий і семантичний пошук по кодовій базі |
| **API-шлюз** | Опційний шлюз OpenResty із режимом обслуговування на Lua |
| **Приховані сервіси Tor** | Опційна публікація інтерфейсів оператора через `.onion` |

Це не «Titan із додатками» — це окрема платформа, яка просто *використовує* Titan як основу свого середовища виконання.

## Коли вам потрібен Omnitron {#when-you-need-omnitron}

Звертайтеся до Omnitron, якщо виконується **будь-яка** з таких умов:

- **≥ 2 застосунків Titan**, які потрібно запускати, зупиняти й інспектувати разом.
- **Багато середовищ** — стеки dev / staging / prod на одному хості без оркестрації контейнерів.
- **Багатовузоловий флот** — координація застосунків на різних машинах з єдиного інтерфейсу оператора.
- **Вебконсоль** — вам потрібен графічний інтерфейс для операцій, а не лише CLI.
- **Декларативна інфраструктура** — `omnitronConfig: { database: true, redis: true, s3: true }`, і можна забути про ручне розгортання ресурсів.
- **Інтеграція з ШІ-агентами** — `omnitron kb mcp`, щоб агенти могли керувати платформою.
- **RBAC рівня оператора** — три ролі (viewer / operator / admin) поверх автентифікації користувачів вашого застосунку.

## Коли він не потрібен {#when-you-dont}

Omnitron буде **надлишковим** для:

- **Одного застосунку Titan**, що працює на одній машині — цілком достатньо `node dist/main.js`.
- **Уже контейнеризованих проєктів** — якщо супервізором виступає Docker Compose / Kubernetes / Fly, нагляд Omnitron дублюватиме його функції. Запускайте застосунки Titan безпосередньо в контейнерах.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy, AWS Lambda. Демон Omnitron розрахований на Node і сокети Unix, тому не підходить для цих середовищ виконання.
- **Вузькоспеціалізованого мікросервісу** — одна команда, один сервіс, одне розгортання. Накладні витрати платформи не окупляться.
- **Невеликих проєктів (≤ 2 застосунків, одна команда)** — Titan разом із вашим звичним менеджером процесів буде простішим рішенням.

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

Вихідний код застосунку Titan — `@Service`, `@Module`, `@Public`, бізнес-логіка, модулі — **не змінюється**. Працюють ті самі кінцеві точки Netron; клієнти продовжують працювати без жодних модифікацій.

### Відмовтеся від Omnitron пізніше {#drop-omnitron-later}

У зворотному напрямку це так само просто: замініть `omnitron up` на `node dist/main.js` (використовуючи початковий запуск у стилі `main.ts`) або на ваш оркестратор контейнерів. Titan продовжить працювати.

## Порівняння витрат {#cost-comparison}

| Аспект | Лише Titan | Titan + Omnitron |
| ------ | ---------- | ---------------- |
| Розмір бандла під час виконання | ~5–15 МБ резидентної пам'яті на застосунок | + демон ~50 МБ |
| Час запуску | Секунди (залежить від модулів) | + демон ~1–2 с |
| Крива навчання оператора | Прочитати документацію Titan | Прочитати документацію Titan + Omnitron CLI |
| Поверхня керування операціями | Менеджер процесів + хостинг БД/Redis | Демон + інтерфейс операцій |
| Гаряче перезавантаження в dev | `tsx watch` / `nodemon` | Вбудоване в `omnitron up` |
| Агрегація логів | stdout → агент збору логів | Вбудований кільцевий буфер + ротація |
| Нагляд за багатьма застосунками | Ваш оркестратор контейнерів | Вбудований |
| Керування конфігурацією | `omnitron.config.ts` не потрібен | `omnitron.config.ts` описує екосистему |

## Що охоплює документація для кожного рівня {#what-the-docs-cover-for-each}

| Розділ | Рівень |
| ------ | ------ |
| [Огляд Titan](../titan/overview.md) | Ядро Titan |
| [Модулі Titan](../titan/modules) | Офіційні пакети модулів — усі придатні для використання без Omnitron |
| [Фронтенд / Netron](../frontend/netron) | Клієнтська частина в браузері; працює як із чистим Titan, так і під наглядом Omnitron |
| [Огляд Omnitron](../omnitron/overview.md) | Специфічний для Omnitron |
| [Omnitron CLI](../omnitron/cli.md) | 75+ команд — актуальні лише за умови використання Omnitron |
| [Посібники з розгортання](../deployment) | Обидва рівні — сценарії встановлення для автономного Titan і під наглядом Omnitron |
| [Навчальний посібник](../tutorial) | Побудовано на Titan; на останньому кроці додається Docker (без Omnitron) |

## Реальні показники {#real-numbers}

Невеликий проєкт (один застосунок Titan, один екземпляр Postgres, два HTTP-маршрути):

| Конфігурація | ОЗП | Час запуску | Рядки конфігурації |
| ------------ | --- | ----------- | ------------------ |
| Лише Titan, `node dist/main.js` | ~80 МБ | 1,5 с | ~15 рядків (`main.ts`) |
| Titan + демон Omnitron | ~130 МБ (80 + 50 демон) | 2,5 с | + 20 рядків (`omnitron.config.ts` + `bootstrap.ts`) |

Для 1 застосунку співвідношення невигідне. Для 5 застосунків: той самий демон, ~150 МБ загалом проти 5 × 80 = 400 МБ, якби нагляд дублювався для кожного застосунку.

## Короткий підсумок {#tldr}

**Titan — це фреймворк. Імовірно, він вам потрібен.**

**Omnitron — це платформа. Імовірно, вона вам не потрібна — аж доки не знадобиться.**

| Якщо у вас… | Використовуйте |
| ----------- | -------------- |
| Один застосунок Titan | Лише Titan + ваш менеджер процесів |
| 2–5 застосунків Titan в одному репозиторії | Titan + (PM2 або Docker Compose, або Omnitron) |
| Кілька середовищ / кілька вузлів | Omnitron |
| Потрібен інтерфейс операцій + CLI + MCP для агентів | Omnitron |
| Edge / serverless | Лише Titan (Omnitron не підходить) |
| Максимально можливий масштаб | Titan + Kubernetes (Omnitron опційний усередині k8s) |

## Дивіться також {#see-also}

- [Архітектура](./architecture.md) — як влаштовано композицію в Titan
- [Принципи](./principles.md) — правила, що лежать в основі обох рівнів
- [Порівняння](../comparison.md) — порівняння всього стека з альтернативами
- [Огляд Omnitron](../omnitron/overview.md) — якщо ви вирішили використовувати Omnitron
- [Розгортання](../deployment) — як розгортати в кожному з варіантів
