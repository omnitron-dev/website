---
sidebar_position: 1
id: "ru/titan/di/overview"
slug: "/ru/docs/titan/di/overview"
title: "Внедрение зависимостей"
description: "Nexus — IoC-контейнер, который управляет каждым объектом под контролем Titan."
locale: "ru"
canonicalId: "titan/di/overview"
canonicalSha256: "d4c36f631f53f358"
---

# Внедрение зависимостей {#dependency-injection}

DI-контейнер служит единым источником истины для каждого объекта в
приложении Titan. Он называется **Nexus** и поставляется в подпути
`@omnitron-dev/titan/nexus`.

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

Эта страница — отправная точка. Подробная механика описана в тематических разделах.

## Что делает DI-контейнер {#what-a-di-container-does}

Три основные задачи:

1. **Регистрация** — вы сообщаете контейнеру: «этот токен соответствует
   этому провайдеру».
2. **Разрешение** — вы запрашиваете токен у контейнера; он создаёт
   экземпляр (или возвращает кешированный экземпляр) в соответствии с тем, что указано в провайдере.
3. **Время жизни** — контейнер решает, когда созданный экземпляр
   переиспользуется, ограничивается областью видимости или уничтожается.

В приложении Titan вам почти никогда не придётся вызывать `container.resolve` самостоятельно.
Вы объявляете класс с зависимостями в конструкторе; контейнер
анализирует сигнатуру конструктора, разрешает каждую зависимость и
внедряет их.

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

## Что Nexus добавляет сверх базового DI-контейнера {#what-nexus-brings-beyond-a-basic-di-container}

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

> Экспериментальные модули Service Mesh, распределённой трассировки и отладчика DevTools
> были удалены (`NEXUS_FEATURES.SERVICE_MESH`,
> `DISTRIBUTED_TRACING` и `DEVTOOLS` имеют значение `false`). Экспорт
> графа зависимостей и наблюдатели жизненного цикла сохранены как стабильные
> средства диагностики — см. [DevTools](./devtools.md).

- **Мультитокены** — один токен может содержать несколько провайдеров
  (`createMultiToken<T>('Validators')`, разрешаемых через `resolveAll` или `@InjectAll`).
- **Контекстное внедрение** — `ContextManager` и стратегии
  (`RoleBasedStrategy`, `EnvironmentStrategy`, `FeatureFlagStrategy`,
  `TenantStrategy`) разрешают разные провайдеры в зависимости от запроса,
  тенанта или фича-флага.
- **Middleware для DI** — `RetryMiddleware`, `CachingMiddleware`,
  `LoggingMiddleware`, `RateLimitMiddleware`,
  `CircuitBreakerMiddleware`, `ValidationMiddleware`,
  `TransactionMiddleware` оборачивают сам процесс разрешения зависимостей.
- **Кроссплатформенность** — Node, Bun, Deno, браузер. Определение среды выполнения
  через `Runtime`, `detectRuntime()`, `isBun()`, `isNode()`, `isDeno()`,
  `isBrowser()`.
- **Хуки жизненного цикла** — `LifecycleManager`, `LifecycleEvent`,
  `LifecycleObserver`, а также встроенные наблюдатели (`AuditObserver`,
  `MemoryObserver`, `PerformanceObserver`).

Вам не нужно осваивать новую ментальную модель — Nexus это «тот самый DI, который вы
уже знаете», — однако в углублённых разделах описаны возможности, выходящие за рамки
базового уровня.

## Полный пример {#a-complete-example}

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

В приложении Titan вам не нужно писать вызовы `container.register` —
`@Module`, `@Service` и `@Injectable` преобразуются в те же самые
регистрации автоматически под капотом.

## Что гарантирует контейнер {#what-the-container-guarantees}

| Гарантия | Пояснение |
| --- | --- |
| **Топологическое разрешение** | Зависимости создаются раньше зависимых от них объектов |
| **Обнаружение циклов** | Выбрасывает `CircularDependencyError` во время разрешения |
| **Корректность областей видимости** | `Singleton` каждый раз возвращает один и тот же экземпляр |
| **Освобождение ресурсов** | `container.dispose()` выполняет завершение жизненного цикла |
| **Типобезопасность** | Токены типизированы; `resolve(LOGGER)` возвращает `ILogger` |
| **Асинхронное разрешение** | `resolveAsync<T>(token)` для асинхронных провайдеров |

## Предоставляемые типы ошибок {#error-types-exposed}

Иерархия ошибок Nexus (`NexusError` → специализированные подклассы):

| Класс ошибки | Когда возникает |
| --- | --- |
| `RegistrationError` | Некорректная регистрация провайдера |
| `ResolutionError` | Общий сбой разрешения зависимости |
| `DependencyNotFoundError` | Провайдер для токена не зарегистрирован |
| `CircularDependencyError` | Обнаружена циклическая зависимость в конструкторе |
| `ScopeMismatchError` | Более узкая область видимости захвачена в более широкой |
| `NotInjectableError` | У класса отсутствует декоратор `@Injectable` |
| `DuplicateRegistrationError` | Два провайдера для одного и того же одиночного токена |
| `InvalidProviderError` | Некорректное определение провайдера |
| `InitializationError` | При создании экземпляра провайдера возникло исключение |
| `AsyncResolutionError` | Синхронный вызов `resolve()` для асинхронного провайдера |
| `ContainerDisposedError` | Разрешение после освобождения контейнера |
| `DisposalError` | Ошибка во время освобождения ресурсов |
| `NexusAggregateError` | Пакет из нескольких ошибок (например, при параллельном освобождении ресурсов) |
| `ModuleError` | Ошибка конфигурации на уровне модуля |

## Подробные разделы {#read-the-deep-pages}

| Тема | Когда читать |
| --- | --- |
| [Провайдеры](./providers.md) | Типы провайдеров и сценарии их применения |
| [Области видимости](./scopes.md) | Transient / Singleton / Scoped / Request |
| [Токены](./tokens.md) | Классовые, символьные, мульти-, ленивые, асинхронные и опциональные токены |
| [Множественное внедрение](./multi-injection.md) | Паттерны плагинов, цепочки middleware |
| [Контекстное внедрение](./contextual-injection.md) | На уровне запроса / тенанта / окружения |
| [Middleware](./middleware.md) | Обёртка самого процесса разрешения зависимостей |
| [Циклические зависимости](./circular-dependencies.md) | Диагностика и устранение циклов |
| [DevTools](./devtools.md) | Инспектирование контейнера во время выполнения |
