---
sidebar_position: 1
id: "ru/titan/decorators/index"
slug: "/ru/docs/titan/decorators"
title: "Декораторы"
description: "Все декораторы, поставляемые в составе Titan: что они делают, когда их использовать и откуда импортировать."
locale: "ru"
canonicalId: "titan/decorators/index"
canonicalSha256: "238700796648601c"
---

# Декораторы {#decorators}

Декораторы Titan импортируются из двух точек входа:

| Путь импорта                           | Состав                                                      |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Базовый набор: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Полный набор: всё перечисленное выше плюс `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor`, а также вспомогательные средства для пользовательских декораторов (`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions`) |

В повседневной разработке импортируйте базовый набор из основной точки входа. Обращайтесь к подпути `/decorators`, когда требуются дополнительные декораторы.

## Уровень класса {#class-level}

### `@Module(options)` {#moduleoptions}

Помечает класс как модуль. Без этого декоратора класс невидим для реестра модулей.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ [Определение модулей](../modules-system/defining-modules.md)

### `@Injectable(options?)` {#injectableoptions}

Помечает класс как разрешаемый через DI. Контейнер может создавать его экземпляры; параметры его конструктора разрешаются как зависимости.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` подразумевает `@Injectable()`. Используйте `@Injectable()` для вспомогательных классов, не являющихся сервисами (репозиториев, мапперов, внутренних утилит).

→ [Провайдеры](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

Помечает класс как RPC-сервис Netron.

```typescript
// String form — name + optional version
@Service('users@1.0.0')
class UsersService {}

// Object form
@Service({ name: 'users', version: '1.0.0' })
class UsersService {}

// Just a name (version becomes empty / unversioned)
@Service('users')
class UsersService {}

// Shared ServiceDescriptor form (from @omnitron-dev/netron-protocol)
@Service(UsersDescriptor)
class UsersService {}

// Defaults — derived from class name
@Service()
class UsersService {}
```

Полный идентификатор имеет вид `name@version`. Имя должно соответствовать регулярному выражению `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — только латинские буквы, цифры и точки (точки используются для пространств имён). Если указана версия, она должна соответствовать формату semver.

`@Service` подразумевает `@Injectable()`.

→ [Сервисы Netron](../netron/services.md)

### Сокращения для областей видимости {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` и `Transient` также реэкспортируются из основной точки входа; `Scoped` и `Request` находятся в `/decorators`.

→ [Области видимости](../di/scopes.md)

### `@Global()` {#global}

Помечает модуль как глобальный — его экспорты становятся видны каждому модулю приложения без явного импорта.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Используйте с осторожностью. Зарезервировано для инфраструктуры фреймворка.

## Уровень метода — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Открывает метод (или свойство) через Netron. Объект параметров может содержать `auth`, `transports`, `readonly`, `holds`, а также поля, предназначенные только для метаданных (`rateLimit`, `cache`, `audit`, `prefetch`). Методы без `@Public` видны внутри процесса, но недоступны для вызова по RPC.

> **Принудительно применяемые поля и поля только для метаданных:** Во время выполнения Netron применяет `auth`, `transports`, `readonly` и `holds` (`holds: true` исключает время ожидания long-poll из окон HTTP-задержек). Поля `rateLimit`, `cache`, `audit` и `prefetch` лишь записывают метаданные Reflect — Titan и Netron **не** применяют автоматически ограничение частоты запросов, кэширование ответов, аудит или предзагрузку на основании этих полей. Если вам требуется применение ограничений во время выполнения, используйте `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`, `@omnitron-dev/titan-cache` или middleware Netron.

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Enforced RPC options:
  @Public({
    auth:       { roles: ['admin'] },
    transports: ['ws', 'tcp'],
    holds:      false,
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

Декоратор `@Public` является **явным (opt-in)**. По умолчанию методы остаются внутренними — методы, корректно работающие внутри процесса, не должны незаметно становиться доступными по RPC без явного решения.

Список `transports` конкретного элемента сужает собственный список транспортов сервиса, но не может расширить его. Отсутствие этого параметра означает отсутствие ограничений, а `[]` запрещает все удалённые транспорты. Это же правило распространяется на методы и свойства, а также на HTTP и постоянные транспорты. См. [границы транспортов](../netron/transports.md#configuring-transports). Декоратор `@Public({ transports: [...] })` и отдельный `@Auth(...)` комбинируются в любом порядке объявления; параметры транспорта никогда не отменяют требования авторизации.

### `@Auth(config)` {#authconfig}

Настраивает аутентификацию и авторизацию для метода. Используйте вместе с `@Public()` для более чёткого разделения ответственности. Структура `AuthConfig`:

```typescript
@Public()
@Auth({
  roles:       ['admin'],          // ANY role grants access
  permissions: ['users:read'],     // ALL permissions required
  scopes:      ['user.read'],      // ALL OAuth2 scopes required
  policies:    ['policy.name'],    // or { all: [...] } / { any: [...] } / expression
  allowAnonymous: false,
  inherit:        true,
  override:       false,
})
async findById(id: string) { /* … */ }
```

Фреймворк политик (см. `BuiltInPolicies` в `@omnitron-dev/titan/netron/auth`) предоставляет переиспользуемые политики `requireRole`, `requireAnyRole`, `requireAllRoles`, `requirePermission` и аналогичные.

→ [Аутентификация Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Записывает метаданные Reflect для ограничения частоты запросов (`method:rateLimit`) в метод, используя `RateLimitConfig` из `@omnitron-dev/titan/netron/auth`:

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free', limit: 10, burst: 20 },
  tiers: {
    premium: { name: 'premium', limit: 100, burst: 150 },
  },
  window: 60_000,
})
async searchDocuments(query: string) { /* … */ }
```

У `RateLimitConfig` нет свойства `limit` на верхнем уровне — лимиты настраиваются через `defaultTier` и `tiers` (каждый объект `RateLimitTier` требует поле `name: string`).

> **Только метаданные:** `@RateLimit` из `@omnitron-dev/titan/decorators` только прикрепляет метаданные Reflect; Netron **не** применяет ограничение автоматически при диспетчеризации. Для применения ограничений частоты запросов во время выполнения используйте `TransportRequestLimiter` на транспорте, HTTP-middleware ограничения частоты запросов Netron или обёртывающий декоратор `@RateLimit`, экспортируемый из `@omnitron-dev/titan-ratelimit` (который принимает `windowMs` вместо `window`).

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Записывает метаданные Reflect для кэширования (`method:cache`) в метод:

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional
  invalidateOn: ['user:updated'],                // optional
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

> **Только метаданные:** `@Cache` из `@omnitron-dev/titan/decorators` **не** обёртывает и не кэширует сам вызов метода — он лишь сохраняет метаданные для пользовательских перехватчиков или инструментов. Для реального кэширования внедрите `CacheService` из `@omnitron-dev/titan-cache` или используйте `@Memoize()` для мемоизации в памяти на уровне экземпляра.

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` и `@Contract(contract)` {#validateschema-options-and-contractcontract}

Проверяют входные (и при необходимости выходные) данные с помощью схем Zod.

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  // input is parsed and trusted here.
}

// Input-only shorthand — equivalent to @Validate({ input: schema })
@Public()
@ValidateInput(CreateUserSchema)
async createAlt(input: z.infer<typeof CreateUserSchema>) { /* … */ }

@Public()
@Validate({ input: FindByIdInput, output: UserSchema })
async findById(input: { id: string }) { /* input and output validated */ }
```

`@Validate` — это декоратор **метода**. Он принимает объект параметров `MethodContract` (`{ input?, output?, errors?, stream?, options? }`) со схемами Zod, а не отдельную схему напрямую, и не является декоратором параметра.

Другие экспорты валидации из `@omnitron-dev/titan/decorators`: `ValidateInput`, `ValidateOutput`, `NoValidation`, `WithValidationOptions`, `Contract` (декоратор уровня класса), `contract` (построитель) и `Contracts` (пространство имён шаблонов контрактов, таких как `Contracts.crud(...)`).

→ [Валидация](../validation/overview.md)

## Уровень метода — утилиты {#method-level--utilities}

### `@Memoize()` {#memoize}

Мемоизация результатов метода на уровне экземпляра, где ключом служит `JSON.stringify` аргументов. Хранится только в памяти; живёт столько же, сколько и сам экземпляр.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Повторяет вызов метода при сбое с **фиксированной** задержкой между попытками. По умолчанию `attempts` равно 3, а `delay` — 1000 мс.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Для экспоненциальной задержки и фильтрации по предикату непосредственно на уровне декоратора используйте `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` из `@omnitron-dev/titan/decorators` или объедините `computeBackoff` из `@omnitron-dev/titan/utils` с собственным циклом повторов. См. [Отказоустойчивость / Повторные попытки](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Помечает метод как устаревший и **записывает предупреждение в лог при каждом вызове** (через `logger` / `_logger` / `log` экземпляра либо с откатом на предупреждение в консоль).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Дополнительные вспомогательные перехватчики методов (плюс `TimeoutError`), экспортируемые из `@omnitron-dev/titan/decorators`. В отличие от RPC-декораторов, записывающих только метаданные, эти декораторы обёртывают `descriptor.value` во время выполнения.

## Уровень параметра {#parameter-level}

### `@Inject(token)` {#injecttoken}

Указывает токен DI для данного параметра. Обязателен для символьных токенов и мультитокенов; необязателен для токенов классов (определяется автоматически из метаданных конструктора).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Делает зависимость необязательной. Если провайдер не зарегистрирован, параметр получает `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Внедряет все провайдеры, зарегистрированные для мультитокена.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

Условно внедряет `token`, когда выполняется `condition(context)`, а в противном случае использует резервное значение `fallback`.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Выполняют внедрение из источников конфигурации. `@Value` разрешает значение по дереву конфигурации; `@InjectEnv` читает `process.env`; `@InjectConfig` читает через `ConfigService` (см. [Конфигурация](../configuration/overview.md)).

## Уровень свойства {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

**Декоратор свойства** (не декоратор параметра конструктора), который определяет ленивый геттер на свойстве класса и разрешает зависимость при первом обращении. Используется для разрыва циклических зависимостей.

→ [Циклические зависимости](../di/circular-dependencies.md)

## Декораторы жизненного цикла {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Помечают методы, которые выполняются на фазах жизненного цикла `onInit` / `onDestroy`.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Эквивалентно реализации интерфейсов `OnInit` / `OnDestroy`. См. [Декораторы жизненного цикла](./lifecycle.md).

## Порядок декораторов {#decorator-order}

Различайте **декораторы метаданных** и **обёртывающие перехватчики**:

- `@Public`, `@Auth`, `@RateLimit`, `@Cache` и `@Validate` вызывают только `Reflect.defineMetadata(...)`. Их наложение в любом порядке создаёт абсолютно одинаковые метаданные; порядок выполнения во время вызова определяется конвейером запросов Netron, а не порядком объявления.
- Обёртывающие перехватчики, созданные с помощью `createMethodInterceptor` (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`, `@Deprecated`), оборачивают `descriptor.value`, поэтому самая внешняя обёртка выполняется первой при входе в метод и последней при возврате из него.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ Рекомендации по комбинированию декораторов см. в разделе [Трейты методов](./method-traits.md).

## Антипаттерны {#anti-patterns}

- **Декорирование приватных методов с помощью `@Public`.** Приватные методы не предназначены для вызова извне; открытие их для вызова по RPC создаёт угрозу безопасности.
- **Ожидание, что `@RateLimit` или `@Cache` из `@omnitron-dev/titan/decorators` будут применять ограничения или кэширование во время выполнения.** Они записывают только метаданные Reflect; для применения во время выполнения используйте `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` и `@omnitron-dev/titan-cache`.
- **Использование `@Memoize` для кэширования между экземплярами.** Мемоизация работает только в пределах одного экземпляра. Для общего кэширования между вызовами и экземплярами внедряйте `CacheService` из `@omnitron-dev/titan-cache`.
- **Декорирование конструкторов.** Декораторы на конструкторах в Titan ничего не делают — фреймворк считывает декораторы уровня класса, а не уровня конструктора. Перенесите метаданные на сам класс.
