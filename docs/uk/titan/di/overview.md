---
sidebar_position: 1
id: "uk/titan/di/overview"
slug: "/uk/docs/titan/di/overview"
title: "Впровадження залежностей"
description: "Nexus — IoC-контейнер, якому належить кожен керований Titan об'єкт."
locale: "uk"
canonicalId: "titan/di/overview"
canonicalSha256: "d4c36f631f53f358"
---

# Впровадження залежностей {#dependency-injection}

DI-контейнер є єдиним джерелом істини для кожного об'єкта у застосунку Titan. Він називається **Nexus** і постачається у підшляху `@omnitron-dev/titan/nexus`.

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

Ця сторінка є точкою входу. Деталі механізмів наведено на окремих сторінках довідника.

## Що робить DI-контейнер {#what-a-di-container-does}

Три основні завдання:

1. **Реєстрація** — ви вказуєте контейнеру: «цей токен відповідає цьому провайдеру».
2. **Розв'язання** — ви запитуєте токен у контейнера; він створює (або повертає кешований екземпляр) те, що визначає провайдер.
3. **Час життя** — контейнер вирішує, коли створений екземпляр використовується повторно, обмежується областю видимості або звільняється.

У застосунку Titan ви майже ніколи не викликаєте `container.resolve` самостійно. Ви оголошуєте клас із залежностями в конструкторі; контейнер аналізує сигнатуру конструктора, розв'язує кожну залежність і впроваджує їх.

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

> Експериментальні модулі Service Mesh, Distributed Tracing та налагоджувача DevTools були видалені (`NEXUS_FEATURES.SERVICE_MESH`, `DISTRIBUTED_TRACING` і `DEVTOOLS` усі мають значення `false`). Експорт графа залежностей та спостерігачі життєвого циклу збереглися як стабільні засоби діагностики — див. [DevTools](./devtools.md).

- **Мультитокени** — один токен може містити кілька провайдерів (`createMultiToken<T>('Validators')`, розв'язується через `resolveAll` або `@InjectAll`).
- **Контекстне впровадження** — `ContextManager` + стратегії (`RoleBasedStrategy`, `EnvironmentStrategy`, `FeatureFlagStrategy`, `TenantStrategy`) розв'язують різні провайдери залежно від запиту / тенанта / feature flag.
- **DI middleware** — `RetryMiddleware`, `CachingMiddleware`, `LoggingMiddleware`, `RateLimitMiddleware`, `CircuitBreakerMiddleware`, `ValidationMiddleware`, `TransactionMiddleware` обгортають сам процес розв'язання.
- **Кросплатформність** — Node, Bun, Deno, браузер. Визначення середовища виконання через `Runtime`, `detectRuntime()`, `isBun()`, `isNode()`, `isDeno()`, `isBrowser()`.
- **Хуки життєвого циклу** — `LifecycleManager`, `LifecycleEvent`, `LifecycleObserver`, а також вбудовані спостерігачі (`AuditObserver`, `MemoryObserver`, `PerformanceObserver`).

Вам не потрібно вивчати нову ментальну модель — Nexus це «DI, яким ви його вже знаєте», — проте глибші сторінки охоплюють можливості, що виходять за межі базових.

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

У застосунку Titan ви не пишете виклики `container.register` — декоратори `@Module`, `@Service` та `@Injectable` під капотом транслюються в ті самі реєстрації.

## Що гарантує контейнер {#what-the-container-guarantees}

| Гарантія | Пояснення |
| --- | --- |
| **Топологічне розв'язання** | Залежності створюються до об'єктів, які від них залежать |
| **Виявлення циклів** | Викидає `CircularDependencyError` під час розв'язання |
| **Коректність областей видимості** | `Singleton` щоразу повертає один і той самий екземпляр |
| **Звільнення ресурсів** | `container.dispose()` виконує завершення життєвого циклу |
| **Типобезпека** | Токени типізовані; `resolve(LOGGER)` повертає `ILogger` |
| **Асинхронне розв'язання** | `resolveAsync<T>(token)` для асинхронних провайдерів |

## Типи помилок {#error-types-exposed}

Ієрархія помилок Nexus (`NexusError` → спеціалізовані підкласи):

| Клас помилки | Коли виникає |
| --- | --- |
| `RegistrationError` | Некоректна реєстрація провайдера |
| `ResolutionError` | Загальний збій розв'язання |
| `DependencyNotFoundError` | Провайдер для токена не зареєстровано |
| `CircularDependencyError` | Виявлено циклічну залежність у конструкторі |
| `ScopeMismatchError` | Вужча область видимості захоплена в ширшій області |
| `NotInjectableError` | У класу відсутній декоратор `@Injectable` |
| `DuplicateRegistrationError` | Два провайдери для одного одиночного токена |
| `InvalidProviderError` | Неправильно сформоване визначення провайдера |
| `InitializationError` | Помилка під час конструювання провайдера |
| `AsyncResolutionError` | Синхронний виклик `resolve()` для асинхронного провайдера |
| `ContainerDisposedError` | Спроба розв'язання після звільнення контейнера |
| `DisposalError` | Помилка під час завершення роботи |
| `NexusAggregateError` | Кілька помилок, об'єднаних в одну (наприклад, під час паралельного звільнення) |
| `ModuleError` | Помилка конфігурації на рівні модуля |

## Докладніше на сторінках {#read-the-deep-pages}

| Тема | Коли читати |
| --- | --- |
| [Провайдери](./providers.md) | Типи провайдерів і коли використовувати кожен із них |
| [Області видимості](./scopes.md) | Transient / Singleton / Scoped / Request |
| [Токени](./tokens.md) | Класові, символьні, мульти-, ліниві, асинхронні та опціональні токени |
| [Мультивпровадження](./multi-injection.md) | Патерни плагінів, ланцюжки middleware |
| [Контекстне впровадження](./contextual-injection.md) | На рівні запиту / тенанта / середовища |
| [Middleware](./middleware.md) | Обгортання самого процесу розв'язання |
| [Циклічні залежності](./circular-dependencies.md) | Діагностика та усунення циклів |
| [DevTools](./devtools.md) | Інспектування контейнера під час виконання |
