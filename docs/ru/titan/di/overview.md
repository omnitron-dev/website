---
sidebar_position: 1
id: "ru/titan/di/overview"
slug: "/ru/docs/titan/di/overview"
title: "Внедрение зависимостей"
description: "Nexus — IoC-контейнер, который владеет каждым объектом под управлением Titan."
locale: "ru"
canonicalId: "titan/di/overview"
canonicalSha256: "6b9b3f56e80d89dc"
---

# Внедрение зависимостей {#dependency-injection}

DI-контейнер — это единый источник истины для каждого объекта в
приложении Titan. Он называется **Nexus** и поставляется в подмодуле
`@omnitron-dev/titan/nexus`.

```typescript
import { Container, createContainer } from '@omnitron-dev/titan/nexus';
```

Эта страница — отправная точка. Механика подробно описана в тематических справочных разделах.

## Что делает DI-контейнер {#what-a-di-container-does}

Три задачи:

1. **Регистрация** — вы сообщаете контейнеру: «этот токен соответствует
   этому провайдеру».
2. **Разрешение** — вы запрашиваете у контейнера токен; он создаёт
   (или возвращает кэшированный экземпляр) того, что указано провайдером.
3. **Время жизни** — контейнер решает, когда созданный экземпляр
   переиспользуется, ограничивается областью видимости (scoped) или уничтожается.

В приложении Titan вам почти никогда не приходится вызывать `container.resolve` самостоятельно.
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

## Что Nexus даёт сверх базового DI-контейнера {#what-nexus-brings-beyond-a-basic-di-container}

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

> Экспериментальные модули Service Mesh, Distributed Tracing и отладчик DevTools
> были удалены (`NEXUS_FEATURES.SERVICE_MESH`,
> `DISTRIBUTED_TRACING` и `DEVTOOLS` имеют значение `false`). Экспорт
> графа зависимостей и наблюдатели жизненного цикла сохранились как стабильные
> средства диагностики — см. [DevTools](./devtools.md).

- **Мульти-токены** — один токен может содержать несколько провайдеров
  (`createMultiToken<T[]>('Validators')`).
- **Контекстное внедрение** — `ContextManager` + стратегии
  (`RoleBasedStrategy`, `EnvironmentStrategy`, `FeatureFlagStrategy`,
  `TenantStrategy`) разрешают разные провайдеры для каждого запроса /
  арендатора (tenant) / флага функциональности.
- **DI middleware** — `RetryMiddleware`, `CachingMiddleware`,
  `LoggingMiddleware`, `RateLimitMiddleware`,
  `CircuitBreakerMiddleware`, `ValidationMiddleware`,
  `TransactionMiddleware` оборачивают сам процесс разрешения.
- **Кроссплатформенность** — Node, Bun, Deno, браузер. Определение среды выполнения
  через `Runtime`, `detectRuntime()`, `isBun()`, `isNode()`, `isDeno()`,
  `isBrowser()`.
- **Хуки жизненного цикла** — `LifecycleManager`, `LifecycleEvent`,
  `LifecycleObserver`, а также встроенные наблюдатели (`AuditObserver`,
  `MemoryObserver`, `PerformanceObserver`).

Вам не нужно изучать новую ментальную модель — Nexus это «тот самый DI, который вы
уже знаете», — но в более глубоких разделах рассматриваются возможности, выходящие за
рамки базовых.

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

В приложении Titan вы не пишете вызовы `container.register` —
`@Module`, `@Service` и `@Injectable` под капотом транслируются в те же самые
регистрации.

## Что гарантирует контейнер {#what-the-container-guarantees}

| Гарантия                                      | Объяснение                                                     |
| --------------------------------------------- | -------------------------------------------------------------- |
| **Топологическое разрешение**                 | Зависимости создаются раньше зависимых от них объектов         |
| **Обнаружение циклов**                        | Выбрасывает `CircularDependencyError` во время разрешения      |
| **Корректность областей видимости**           | `Singleton` каждый раз возвращает один и тот же экземпляр      |
| **Освобождение ресурсов**                     | `container.dispose()` запускает завершение жизненного цикла    |
| **Типобезопасность**                          | Токены типизированы; `resolve(LOGGER)` возвращает `ILogger`    |
| **Асинхронное разрешение**                    | `resolveAsync<T>(token)` для асинхронных провайдеров           |

## Доступные типы ошибок {#error-types-exposed}

Иерархия ошибок Nexus (`NexusError` → специализированные подклассы):

| Класс ошибки                      | Когда возникает                                   |
| --------------------------------- | ------------------------------------------------- |
| `RegistrationError`               | Некорректная регистрация провайдера               |
| `ResolutionError`                 | Общая ошибка разрешения                           |
| `DependencyNotFoundError`         | Провайдер для токена не зарегистрирован           |
| `CircularDependencyError`         | Обнаружена циклическая зависимость в конструкторе |
| `ScopeMismatchError`              | Более узкая область видимости захвачена в более широкой |
| `NotInjectableError`              | У класса отсутствует декоратор `@Injectable`      |
| `DuplicateRegistrationError`      | Два провайдера для одного одиночного токена       |
| `InvalidProviderError`            | Некорректно заданное определение провайдера       |
| `InitializationError`             | При создании провайдера возникло исключение       |
| `AsyncResolutionError`            | Синхронный `resolve()` для асинхронного провайдера |
| `ContainerDisposedError`          | Попытка разрешения после уничтожения контейнера   |
| `DisposalError`                   | Ошибка при освобождении ресурсов                  |
| `NexusAggregateError`             | Пакет из нескольких ошибок (например, при параллельном уничтожении) |
| `ModuleError`                     | Ошибка конфигурации на уровне модуля              |

## Подробные разделы {#read-the-deep-pages}

| Тема                                          | Когда читать                                              |
| --------------------------------------------- | --------------------------------------------------------- |
| [Провайдеры](./providers.md)                  | Типы провайдеров и когда какой использовать               |
| [Области видимости](./scopes.md)              | Transient / Singleton / Scoped / Request                  |
| [Токены](./tokens.md)                         | Токены классов, символов, мульти-, ленивые, асинхронные, опциональные |
| [Мульти-внедрение](./multi-injection.md)      | Паттерны плагинов, цепочки middleware                     |
| [Контекстное внедрение](./contextual-injection.md) | На уровне запроса / арендатора / окружения           |
| [Middleware](./middleware.md)                 | Обёртывание самого процесса разрешения                    |
| [Циклические зависимости](./circular-dependencies.md) | Диагностика и устранение циклов                   |
| [DevTools](./devtools.md)                     | Инспектирование контейнера во время выполнения            |
