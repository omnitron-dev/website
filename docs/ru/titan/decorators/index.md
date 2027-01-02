---
sidebar_position: 1
id: "ru/titan/decorators/index"
slug: "/ru/docs/titan/decorators"
title: "Декораторы"
description: "Все декораторы, входящие в Titan — что они делают, когда их использовать и откуда импортировать."
locale: "ru"
canonicalId: "titan/decorators/index"
canonicalSha256: "ad0474b2e1930c84"
---

# Декораторы {#decorators}

Декораторы Titan импортируются из двух точек входа:

| Путь импорта                           | Состав                                                      |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Базовый набор: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Полный набор: всё перечисленное выше, а также `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Value`, `InjectEnv`, `InjectConfig`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Contracts`, `contractBuilder`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor` и вспомогательные средства для пользовательских декораторов (`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions` — обратите внимание, что `CustomDecoratorConfig.hooks.onResolve` не реализован в среде выполнения в версии `v0.4.49`) |

Для повседневного кода импортируйте базовый набор из основной точки входа. Обращайтесь к подпути `/decorators`, когда вам требуются дополнительные возможности.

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

Квалифицированный идентификатор имеет вид `name@version`. Имя должно соответствовать регулярному выражению `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — только латинские буквы, цифры и точки (точки используются для пространств имён). Версия, если она указана, должна быть корректной версией в формате semver.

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

Помечает модуль как глобальный — его экспорты видны каждому модулю в приложении без явного импорта.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Используйте с осторожностью. Предназначен для инфраструктуры фреймворка.

## Уровень метода — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Открывает метод (или свойство) через Netron. Объект параметров может содержать `auth`, `transports`, `readonly`, `holds`, а также слоты только для метаданных (`rateLimit`, `cache`, `audit`, `prefetch`). Методы без `@Public` доступны внутри процесса, но не могут вызываться по RPC.

> **Применяемые поля и поля только для метаданных:** Во время выполнения Netron применяет `auth`, `transports`, `readonly` и `holds` (`holds: true` исключает длительность ожидания long-poll из окон задержки HTTP). Поля `rateLimit`, `cache`, `audit` и `prefetch` лишь записывают метаданные Reflect — Titan/Netron **не** применяют автоматически ограничение частоты запросов, кэширование ответов, аудит или предвыборку на основе этих полей. Если вам требуется применение ограничений во время выполнения, используйте `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`, `@omnitron-dev/titan-cache` или middleware Netron.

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

`@Public` подключается **явно (opt-in)**. По умолчанию методы являются внутренними — методы, которые корректно выглядят внутри процесса, не должны незаметно становиться доступными по RPC без явного решения.

Список `transports` у члена класса сужает собственный список сервиса и не может его расширять. Отсутствие списка означает отсутствие ограничений, а `[]` запрещает все удалённые транспорты. То же правило действует для методов и свойств, HTTP и постоянных транспортов. См. [границы транспортов](../netron/transports.md#configuring-transports). Декораторы `@Public({ transports: [...] })` и отдельный `@Auth(...)` комбинируются в любом порядке; параметры транспорта никогда не отменяют требования авторизации.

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

Фреймворк политик (см. `BuiltInPolicies` в `@omnitron-dev/titan/netron/auth`) предоставляет готовые к повторному использованию политики `requireRole`, `requireAnyRole`, `requireAllRoles`, `requirePermission` и аналогичные им.

→ [Аутентификация Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Записывает метаданные Reflect для ограничения частоты запросов (`method:rateLimit`) на методе с использованием `RateLimitConfig` из `@omnitron-dev/titan/netron/auth`:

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

`RateLimitConfig` не имеет свойства `limit` верхнего уровня — ограничения настраиваются через `defaultTier` и `tiers` (каждый `RateLimitTier` требует `name: string`).

> **Только метаданные:** `@RateLimit` из `@omnitron-dev/titan/decorators` лишь прикрепляет метаданные Reflect; Netron **не** применяет его автоматически при диспетчеризации. Для применения ограничений частоты запросов во время выполнения используйте `TransportRequestLimiter` на транспорте, HTTP-middleware ограничения частоты запросов Netron или оборачивающий декоратор `@RateLimit`, экспортируемый из `@omnitron-dev/titan-ratelimit` (который принимает `windowMs` вместо `window`).

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Записывает метаданные Reflect для кэширования (`method:cache`) на методе:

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

> **Только метаданные:** `@Cache` из `@omnitron-dev/titan/decorators` **не** оборачивает и не кэширует сам вызов метода — он лишь сохраняет метаданные для пользовательских перехватчиков или инструментов. Для реального кэширования внедрите `CacheService` из `@omnitron-dev/titan-cache` или используйте `@Memoize()` для мемоизации в памяти на уровне экземпляра.

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` и `@Contract(contract)` {#validateschema-options-and-contractcontract}

Прикрепляют схемы Zod к классу сервиса (`@Contract`) или к отдельным методам (`@Validate`, `@ValidateInput`, `@ValidateOutput`):

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service, Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

const UsersContract = contract(
  {
    create:   { input: CreateUserSchema },
    findById: { input: FindByIdInput, output: UserSchema },
  },
  { name: 'users', version: '1.0.0' },
);

// Place @Contract ABOVE @Service (or pass @Service({ name, version, contract })).
// Netron RPC dispatch automatically validates `contract.input` (failing with 400 INVALID_ARGUMENT).
@Contract(UsersContract)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // input has been validated against UsersContract.methods.create.input.
  }

  // @Validate / @ValidateInput / @ValidateOutput record method metadata;
  // enforce them (and `output` / `stream` schemas, throwing 422 ValidationError)
  // via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).
  @ValidateInput(CreateUserSchema)
  async createLocal(input: z.infer<typeof CreateUserSchema>) { /* … */ }

  @Validate({ input: FindByIdInput, output: UserSchema })
  async findByIdLocal(input: { id: string }) { /* … */ }
}
```

> **Автоматическая диспетчеризация RPC и `ValidationMiddleware`:** В версии `v0.4.49` диспетчер RPC Netron проверяет **только** схемы `input` из `@Contract(...)` на уровне класса (выбрасывая `TitanError` `400 INVALID_ARGUMENT`). Размещайте `@Contract` **над** `@Service` (или передавайте `contract` внутри `@Service({ name, version, contract })`), чтобы транспорты WebSocket / TCP / Unix получили метаданные контракта. Декораторы методов (`@Validate`, `@ValidateInput`, `@ValidateOutput`, `@NoValidation`, `@WithValidationOptions`) и проверки `output`/`stream` выполняются только при оборачивании через `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`) из `@omnitron-dev/titan/validation`.

`@Validate` — это декоратор **метода**, принимающий объект `MethodContract` (`{ input?, output?, errors?, stream?, options? }`), а не просто схему и не декоратор параметра. Другие экспорты валидации из `@omnitron-dev/titan/decorators`: `ValidateInput`, `ValidateOutput`, `NoValidation`, `WithValidationOptions`, `Contract`, `contract`, `contractBuilder` и `Contracts` (пространство имён шаблонов, таких как `Contracts.crud(...)`).

→ [Валидация](../validation/overview.md)

## Уровень метода — утилиты {#method-level--utilities}

### `@Memoize()` {#memoize}

Мемоизация результатов метода на уровне экземпляра с ключом из `JSON.stringify` от аргументов. Только в памяти; живёт столько же, сколько и сам экземпляр.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Повторяет выполнение метода при сбое с **фиксированной** задержкой между попытками. По умолчанию `attempts` равно 3, а `delay` — 1000 мс.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Для экспоненциальной задержки и фильтрации по предикату непосредственно в виде декоратора используйте `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` из `@omnitron-dev/titan/decorators` или объедините `computeBackoff` из `@omnitron-dev/titan/utils` с собственным циклом повторов. См. [Отказоустойчивость / Повторные попытки](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Помечает метод как устаревший и **записывает предупреждение в журнал при каждом вызове** (через `logger` / `_logger` / `log` экземпляра или резервное предупреждение в консоль).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Дополнительные служебные перехватчики методов (а также `TimeoutError`), экспортируемые из `@omnitron-dev/titan/decorators`. В отличие от RPC-декораторов, работающих только с метаданными, они оборачивают `descriptor.value` во время выполнения.

## Уровень параметра {#parameter-level}

### `@Inject(token)` {#injecttoken}

Указывает DI-токен для этого параметра. Обязателен для символьных токенов и мульти-токенов; необязателен для токенов-классов (определяется автоматически по метаданным конструктора).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Делает зависимость необязательной. Если ни один провайдер не зарегистрирован, параметр получает `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Внедряет все провайдеры, зарегистрированные для мульти-токена.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

Условно внедряет `token`, когда предикат без аргументов `condition(): boolean` возвращает `true`, в противном случае используя резервное значение `fallback`.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Выполняют внедрение из источников конфигурации. `@Value` разрешает значение через дерево конфигурации; `@InjectEnv` читает `process.env`; `@InjectConfig` читает через `ConfigService` (см. [Конфигурация](../configuration/overview.md)).

## Уровень свойства {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

**Декоратор свойства** (не декоратор параметра конструктора), который определяет ленивый геттер на свойстве класса и разрешает зависимость при первом обращении. Используется для разрыва циклических зависимостей.

→ [Циклические зависимости](../di/circular-dependencies.md)

## Декораторы жизненного цикла {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Помечают методы, которые выполняются на этапах жизненного цикла `onInit` / `onDestroy`.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Эквивалентно реализации интерфейсов `OnInit` / `OnDestroy`. См. [Декораторы жизненного цикла](./lifecycle.md).

## Порядок декораторов {#decorator-order}

Различайте **декораторы метаданных** и **оборачивающие перехватчики**:

- `@Public`, `@Auth`, `@RateLimit`, `@Cache` и `@Validate` лишь вызывают `Reflect.defineMetadata(...)`. Размещение декораторов метаданных метода друг над другом в любом порядке даёт абсолютно одинаковые метаданные; порядок выполнения во время вызова определяется конвейером запросов Netron, а не порядком объявления. (Для валидации на уровне класса размещайте `@Contract(...)` **над** `@Service(...)` — или передавайте `contract` в `@Service({ name, version, contract })` — поскольку декораторы класса вычисляются снизу вверх, и `@Contract` объединяется с уже существующими метаданными `'netron:service'`.)
- Оборачивающие перехватчики, построенные с помощью `createMethodInterceptor` (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`, `@Deprecated`), оборачивают `descriptor.value`, поэтому самый внешний перехватчик выполняется первым при входе и последним при возврате.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ Рекомендации по комбинированию декораторов см. в разделе [Свойства методов](./method-traits.md).

## Антипаттерны {#anti-patterns}

- **Применение `@Public` к приватным методам.** Приватные методы не предназначены для вызова извне; открытие их для RPC-вызовов создаёт риск для безопасности.
- **Ожидание от `@RateLimit` или `@Cache` из `@omnitron-dev/titan/decorators` ограничения частоты запросов или кэширования во время выполнения.** Они записывают только метаданные Reflect; для применения во время выполнения используйте `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` и `@omnitron-dev/titan-cache`.
- **Использование `@Memoize` для кэширования между экземплярами.** Мемоизация выполняется на уровне каждого отдельного экземпляра. Для общего кэширования между вызовами и экземплярами внедряйте `CacheService` из `@omnitron-dev/titan-cache`.
- **Декорирование конструкторов.** Декораторы на конструкторах в Titan ничего не делают — фреймворк считывает декораторы уровня класса, а не уровня конструктора. Перенесите метаданные на класс.
