---
sidebar_position: 1
id: "uk/titan/di/overview"
slug: "/uk/docs/titan/di/overview"
title: "Впровадження залежностей"
description: "Nexus — IoC-контейнер, який володіє кожним об'єктом під керуванням Titan."
locale: "uk"
canonicalId: "titan/di/overview"
canonicalSha256: "6b9b3f56e80d89dc"
---

# Впровадження залежностей {#dependency-injection}

DI-контейнер є єдиним джерелом істини для кожного об'єкта в
застосунку Titan. Він називається **Nexus** і постачається в
підмодулі `@omnitron-dev/titan/nexus`.

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

Ця сторінка є точкою входу. Механіка описана в довідниках на окремих сторінках.

## Що робить DI-контейнер {#what-a-di-container-does}

Три завдання:

1. **Реєстрація** — ви вказуєте контейнеру: «цей токен відповідає
   цьому провайдеру».
2. **Розв'язання** — ви запитуєте токен у контейнера; він створює
   (або повертає кешований екземпляр) те, що визначає провайдер.
3. **Час життя** — контейнер вирішує, коли створений екземпляр
   перевикористовується, обмежується областю видимості (scope) або звільняється.

У застосунку Titan ви майже ніколи не викликаєте `container.resolve` самостійно.
Ви оголошуєте клас із залежностями в конструкторі; контейнер
аналізує сигнатуру конструктора, розв'язує кожну залежність і
впроваджує їх.

```typescript
@Service({ name: 'users' })
export class UsersService {
  // The container resolves Database and LoggerService from the
  // module's import graph and injects them here.
  constructor(
    private readonly db:     Database,
    private readonly logger: LoggerService,
  ) {}
}
```

## Що Nexus додає понад базовий DI-контейнер {#what-nexus-brings-beyond-a-basic-di-container}

```mermaid
flowchart LR
  subgraph Core
    Reg[Registration]
    Res[Resolution]
    Sc[Scoping]
    Lc[Lifecycle]
  end
  subgraph Advanced
    Mt[Multi-tokens]
    Cx[Contextual injection]
    Mw[DI middleware pipeline]
    Ld[Lazy / Async / Conditional]
  end
  subgraph Diagnostics
    Dt[Dependency-graph export]
    Lc2[Lifecycle observers]
  end
  Core --> Advanced
  Advanced --> Diagnostics
```

> Експериментальні модулі Service Mesh, Distributed Tracing та
> налагоджувача DevTools було видалено (`NEXUS_FEATURES.SERVICE_MESH`,
> `DISTRIBUTED_TRACING` і `DEVTOOLS` мають значення `false`). Експорт
> графа залежностей і спостерігачі життєвого циклу залишилися як стабільні
> засоби діагностики — див. [DevTools](./devtools.md).

- **Мультитокени** — один токен може містити кілька провайдерів
  (`createMultiToken<T[]>('Validators')`).
- **Контекстне впровадження** — `ContextManager` + стратегії
  (`RoleBasedStrategy`, `EnvironmentStrategy`, `FeatureFlagStrategy`,
  `TenantStrategy`) розв'язують різні провайдери для кожного запиту /
  орендаря (tenant) / фіча-прапора.
- **DI-middleware** — `RetryMiddleware`, `CachingMiddleware`,
  `LoggingMiddleware`, `RateLimitMiddleware`,
  `CircuitBreakerMiddleware`, `ValidationMiddleware`,
  `TransactionMiddleware` обгортають сам процес розв'язання.
- **Кросплатформність** — Node, Bun, Deno, браузер. Визначення середовища виконання
  через `Runtime`, `detectRuntime()`, `isBun()`, `isNode()`, `isDeno()`,
  `isBrowser()`.
- **Хуки життєвого циклу** — `LifecycleManager`, `LifecycleEvent`,
  `LifecycleObserver`, а також вбудовані спостерігачі (`AuditObserver`,
  `MemoryObserver`, `PerformanceObserver`).

Вам не потрібно вивчати нову ментальну модель — Nexus це «той самий DI, який ви
вже знаєте», — але поглиблені сторінки охоплюють можливості, що виходять за
межі базових.

## Повний приклад {#a-complete-example}

```typescript
import {
  Container,
  createContainer,
  createToken,
  Scope,
} from '@omnitron-dev/titan/nexus';

interface ILogger {
  info(message: string): void;
}

const LOGGER = createToken<ILogger>('Logger');

class ConsoleLogger implements ILogger {
  info(message: string) { console.log(message); }
}

class UsersService {
  constructor(private readonly logger: ILogger) {}
  list() { this.logger.info('listing users'); return []; }
}

const container = createContainer();

container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(UsersService, {
  useClass: UsersService,
  inject:   [LOGGER],
  scope:    Scope.Singleton,
});

const users = container.resolve(UsersService);
users.list();
```

У застосунку Titan ви не пишете виклики `container.register` —
`@Module`, `@Service` та `@Injectable` транслюються в ті самі
реєстрації за лаштунками.

## Що гарантує контейнер {#what-the-container-guarantees}

| Гарантія                                      | Пояснення                                                      |
| --------------------------------------------- | -------------------------------------------------------------- |
| **Топологічне розв'язання**                   | Залежності створюються раніше за залежні компоненти            |
| **Виявлення циклів**                          | Викидає `CircularDependencyError` під час розв'язання          |
| **Коректність областей видимості**            | `Singleton` щоразу повертає той самий екземпляр                |
| **Звільнення ресурсів**                       | `container.dispose()` виконує завершення життєвого циклу       |
| **Типобезпека**                               | Токени типізовані; `resolve(LOGGER)` повертає `ILogger`        |
| **Асинхронне розв'язання**                    | `resolveAsync<T>(token)` для асинхронних провайдерів           |

## Доступні типи помилок {#error-types-exposed}

Ієрархія помилок Nexus (`NexusError` → спеціалізовані підкласи):

| Клас помилки                      | Коли виникає                                                 |
| --------------------------------- | ------------------------------------------------------------ |
| `RegistrationError`               | Недійсна реєстрація провайдера                               |
| `ResolutionError`                 | Загальна помилка розв'язання                                 |
| `DependencyNotFoundError`         | Провайдер для токена не зареєстровано                        |
| `CircularDependencyError`         | Виявлено цикл у конструкторах                                |
| `ScopeMismatchError`              | Вужча область видимості захоплена в ширшій                   |
| `NotInjectableError`              | У класу відсутній декоратор `@Injectable`                    |
| `DuplicateRegistrationError`      | Два провайдери для одного одиночного токена                  |
| `InvalidProviderError`            | Визначення провайдера сформовано некоректно                  |
| `InitializationError`             | Конструктор провайдера викинув помилку                       |
| `AsyncResolutionError`            | Синхронний `resolve()` для асинхронного провайдера           |
| `ContainerDisposedError`          | Розв'язання після звільнення контейнера                      |
| `DisposalError`                   | Помилка під час завершення роботи                            |
| `NexusAggregateError`             | Кілька помилок об'єднано в пакет (напр., паралельне звільнення) |
| `ModuleError`                     | Помилка конфігурації на рівні модуля                         |

## Читайте докладні розділи {#read-the-deep-pages}

| Тема                                              | Коли читати                                                           |
| ------------------------------------------------- | --------------------------------------------------------------------- |
| [Провайдери](./providers.md)                      | Типи провайдерів і коли використовувати кожен                         |
| [Області видимості](./scopes.md)                  | Transient / Singleton / Scoped / Request                              |
| [Токени](./tokens.md)                             | Токени класів, символів, мульти-, ліниві, асинхронні, опціональні     |
| [Мультивпровадження](./multi-injection.md)        | Патерни плагінів, ланцюжки middleware                                 |
| [Контекстне впровадження](./contextual-injection.md) | Для кожного запиту / орендаря / середовища                         |
| [Middleware](./middleware.md)                     | Обгортання самого процесу розв'язання                                 |
| [Циклічні залежності](./circular-dependencies.md) | Діагностика та усунення циклів                                        |
| [DevTools](./devtools.md)                         | Інспектування контейнера під час виконання                            |
