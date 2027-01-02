---
sidebar_position: 1
id: "uk/titan/application/index"
slug: "/uk/docs/titan/application"
title: "Застосунок"
description: "Ядро застосунку Titan — чим воно володіє, що надає назовні та як його використовувати."
locale: "uk"
canonicalId: "titan/application/index"
canonicalSha256: "0525581f3f9ee997"
---

# Застосунок {#application}

Об'єкт `Application` — це ядро середовища виконання. Він володіє контейнером,
життєвим циклом, реєстром модулів і шиною подій. Кожен процес Titan
має рівно один такий об'єкт.

## Публічний інтерфейс {#public-surface}

```typescript
import {
  Application,
  createApp,
  createAndStartApp,
  startApp,
  ApplicationToken,
  type IApplication,
  type IApplicationOptions,
} from '@omnitron-dev/titan';
```

| Символ                  | Призначення                                              |
| ----------------------- | -------------------------------------------------------- |
| `Application`           | Клас-оркестратор                                         |
| `Application.create()`  | Статична **асинхронна** фабрика; реєструє модулі + основні модулі, повертає налаштований (не запущений) застосунок |
| `createApp`             | Синхронний `new Application(options)` — лише обгортає конструктор; **не** реєструє модулі чи основні модулі (вони запускаються ліниво під час `start()`) |
| `createAndStartApp()`   | Початкове завантаження одним викликом: `createApp` + `app.use(...)` для кожного модуля + `app.start()` |
| `startApp`              | Синхронний `createApp` + `await app.start()`              |
| `IApplication`          | Публічний інтерфейс                                      |
| `IApplicationOptions`   | Параметри конструктора                                   |
| `ApplicationToken`      | DI-токен для ін'єкції застосунку в провайдер             |

## Мінімальний застосунок {#the-minimal-app}

```typescript
import { Application, Module, Injectable, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Injectable()
@Service({ name: 'Calculator' })
class CalculatorService {
  @Public()
  add(a: number, b: number): number {
    return a + b;
  }
}

@Module({
  providers: [CalculatorService],
})
class AppModule {}

const app = await Application.create({ modules: [AppModule] });
await app.start();
```

Послідовно відбуваються три дії:

1. `Application.create` будує контейнер, реєструє `AppModule`
   і розв'язує `CalculatorService` (область видимості singleton, за замовчуванням).
2. `app.start()` виконує фази життєвого циклу для кожного провайдера.
3. Застосунок **працює**. Виклики `CalculatorService.add`
   перенаправляються через контейнер.

> **Робота з мережею не входить до ядра.** Ядро Titan саме по собі не прив'язує
> транспорти HTTP/WebSocket/TCP/Unix. Транспорти Netron
> підключаються через окремі модулі (або через ваше власне налаштування провайдера,
> яке створює `Netron` і реєструє транспорт). Патерни прив'язки транспортів
> дивіться в [Netron RPC](../netron.md).

## `Application.create` — два перевантаження {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions` розширює `IApplicationOptions` підключенням модулів:

```typescript
const app = await Application.create({
  // From IApplicationOptions
  name:    'my-api',
  version: '2.3.1',
  container: undefined,
  config:    undefined,
  debug:     false,
  logging:   { level: 'info' },
  gracefulShutdownTimeout: 30_000,
  processHandlers:         true,
  disableGracefulShutdown: false,
  disableCoreModules:      false,

  // Module wiring
  modules:    [AppModule],
  imports:    [],            // module tokens to import without registering classes
  providers:  [],            // [token, providerDef][] tuples for root-level providers

  // Auto-discovery (off by default)
  autoDiscovery: false,
  scanPaths:     ['./src/modules', './dist/modules', './lib/modules'], // default in Application.create(); titan() uses ['./modules', './src/modules']
  excludePaths:  [],
});
```

Усі поля є необов'язковими. Фреймворк обирає розумні значення за замовчуванням —
виклик без аргументів повертає придатний до використання (хоча й порожній) застосунок.

## Основні модулі {#core-modules}

Коли `disableCoreModules` має значення `false` (за замовчуванням), фреймворк
автоматично завантажує три основні сервіси:

- `ConfigModule` — типізована конфігурація з джерелами у вигляді файлів/env/об'єктів/argv.
  Дивіться [Конфігурацію](../configuration/overview.md).
- `LoggerModule` — структуроване логування на базі pino. Дивіться
  [Логування](../logging/overview.md).
- `Netron` (`NETRON_TOKEN`) — екземпляр Netron RPC у вигляді синглтона, налаштований із
  `config.netron`. Дивіться [Netron RPC](../netron.md).

Передайте `disableCoreModules: true`, якщо ви надаєте власні прив'язки конфігурації,
логера та Netron.

## Застосунок як учасник DI {#the-application-as-a-di-participant}

Застосунок реєструє себе в контейнері під токеном
`ApplicationToken`. Виконуйте його ін'єкцію там, де вам потрібен доступ до його публічного
API:

```typescript
import { ApplicationToken, type IApplication, Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Service({ name: 'AdminService' })
export class AdminService {
  constructor(@Inject(ApplicationToken) private readonly app: IApplication) {}

  @Public()
  state() { return this.app.state; }

  @Public()
  uptime() { return this.app.uptime; }
}
```

Більшість сервісів не повинні залежати від `IApplication` напряму — залежте
від конкретного сервісу, який вам потрібен (`LoggerService`, `ConfigService`).
Звертайтеся до `ApplicationToken` лише тоді, коли вам потрібне саме ядро
(керування життєвим циклом, підписка на події, метрики середовища виконання).

## Що надає ядро {#what-the-kernel-exposes}

Ознайомтеся з довідником для кожної можливості на відповідній сторінці:

| Можливість             | Сторінка                                              |
| ---------------------- | ----------------------------------------------------- |
| Початкове завантаження | [Початкове завантаження](./bootstrap.md)              |
| Хуки життєвого циклу   | [Життєвий цикл](./lifecycle.md)                       |
| Коректне завершення    | [Завершення роботи](./shutdown.md)                    |
| Стан працездатності    | [Стан працездатності](./health.md)                    |
| Події                  | [Події](./events.md)                                  |

## Домовленості {#conventions}

- **Один Application на процес.** Другий виклик `Application.create()`
  у тому самому процесі підтримується, але рідко буває корисним —
  контейнер, життєвий цикл і реєстр Netron мають область видимості процесу.
- **Використання `await` на верхньому рівні.** `Application.create` і `start` є
  асинхронними. Завжди очікуйте їх на верхньому рівні через `await`.
- **Не перехоплюйте кожну помилку.** Збій у `start()` має завершувати
  процес аварійно. Супервізор (оркестратор Omnitron, systemd, K8s)
  перезапустить його. Перехоплення помилки та продовження роботи залишає напівініціалізований
  процес працювати — саме такого стану Titan покликаний уникати.

→ Довідка: [Застосунок Omnitron](../../omnitron/overview.md)
