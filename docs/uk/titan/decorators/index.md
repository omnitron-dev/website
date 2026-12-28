---
sidebar_position: 1
id: "uk/titan/decorators/index"
slug: "/uk/docs/titan/decorators"
title: "Декоратори"
description: "Кожен декоратор у складі Titan — що він робить, коли його використовувати та що імпортувати."
locale: "uk"
canonicalId: "titan/decorators/index"
canonicalSha256: "238700796648601c"
---

# Декоратори {#decorators}

Декоратори Titan походять із двох модулів:

| Шлях імпорту                           | Склад                                                       |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Базовий набір: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Повний набір: усе наведене вище, а також `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor` і допоміжні засоби для власних декораторів (`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions`) |

Для повсякденного коду імпортуйте базовий набір із головної точки входу. Звертайтеся до підшляху `/decorators`, коли вам потрібні додаткові можливості.

## Рівень класу {#class-level}

### `@Module(options)` {#moduleoptions}

Позначає клас як модуль. Без нього клас невидимий для реєстру модулів.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ [Визначення модулів](../modules-system/defining-modules.md)

### `@Injectable(options?)` {#injectableoptions}

Позначає клас як доступний для розв'язання через DI. Контейнер може сконструювати його; параметри його конструктора розв'язуються як залежності.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` неявно передбачає `@Injectable()`. Використовуйте `@Injectable()` для допоміжних класів, що не є сервісами (репозиторії, мапери, внутрішні утиліти).

→ [Провайдери](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

Позначає клас як RPC-сервіс Netron.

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

Кваліфікований ідентифікатор має вигляд `name@version`. Ім'я повинно відповідати `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — лише латинські літери, цифри та крапки (крапки використовуються для просторів імен). Якщо вказано версію, вона має бути коректним semver.

`@Service` неявно передбачає `@Injectable()`.

→ [Сервіси Netron](../netron/services.md)

### Скорочення для областей видимості {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` і `Transient` також повторно експортуються з головної точки входу; `Scoped` і `Request` містяться в `/decorators`.

→ [Області видимості](../di/scopes.md)

### `@Global()` {#global}

Позначає модуль як глобальний — його експорти видимі для кожного модуля в застосунку без явного імпортування.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Використовуйте обережно. Зарезервовано для інфраструктури фреймворку.

## Рівень методу — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Відкриває метод (або властивість) через Netron. Об'єкт параметрів може містити `auth`, `transports`, `readonly`, `holds` та слоти лише для метаданих (`rateLimit`, `cache`, `audit`, `prefetch`). Методи без `@Public` видимі всередині процесу, але не можуть бути викликані через RPC.

> **Поля примусового виконання проти полів лише для метаданих:** Під час виконання Netron примусово застосовує `auth`, `transports`, `readonly` та `holds` (`holds: true` виключає тривалість очікування long-poll із вікон затримки HTTP). Поля `rateLimit`, `cache`, `audit` та `prefetch` лише записують метадані Reflect — Titan/Netron **не** забезпечує автоматичне обмеження частоти запитів, кешування відповідей, аудит або попереднє завантаження на основі цих полів. Використовуйте `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`, `@omnitron-dev/titan-cache` або проміжне ПЗ Netron, коли вам потрібне примусове виконання під час роботи.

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

`@Public` працює за принципом **явного увімкнення (opt-in)**. За замовчуванням методи є внутрішніми — методи, які безпечні в межах процесу, не повинні непомітно ставати доступними через RPC без явного рішення.

Список `transports` члена звужує власний список сервісу; він не може його розширити. Пропущений параметр означає відсутність обмежень, а `[]` забороняє всі віддалені транспорти. Те саме правило поширюється на методи та властивості, HTTP та постійні транспорти. Див. [межі транспортів](../netron/transports.md#configuring-transports). `@Public({ transports: [...] })` та окремий `@Auth(...)` комбінуються в будь-якому порядку декораторів; параметри транспорту ніколи не скасовують вимоги авторизації.

### `@Auth(config)` {#authconfig}

Налаштовує автентифікацію та авторизацію для методу. Використовуйте разом із `@Public()` для чіткішого розділення відповідальності. Структура `AuthConfig`:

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

Фреймворк політик (див. `BuiltInPolicies` у `@omnitron-dev/titan/netron/auth`) надає готові політики для повторного використання: `requireRole`, `requireAnyRole`, `requireAllRoles`, `requirePermission` та подібні.

→ [Автентифікація в Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Записує метадані Reflect для обмеження частоти запитів (`method:rateLimit`) на метод за допомогою `RateLimitConfig` із `@omnitron-dev/titan/netron/auth`:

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

`RateLimitConfig` не має властивості `limit` верхнього рівня — ліміти налаштовуються через `defaultTier` та `tiers` (кожен `RateLimitTier` вимагає `name: string`).

> **Лише метадані:** `@RateLimit` із `@omnitron-dev/titan/decorators` лише прикріплює метадані Reflect; Netron **не** застосовує його автоматично під час диспетчеризації. Щоб обмежувати частоту запитів під час виконання, використовуйте `TransportRequestLimiter` на транспорті, проміжне ПЗ Netron для обмеження частоти HTTP або декоратор-обгортку `@RateLimit`, експортований із `@omnitron-dev/titan-ratelimit` (який приймає `windowMs` замість `window`).

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Записує метадані кешування Reflect (`method:cache`) на метод:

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

> **Лише метадані:** `@Cache` із `@omnitron-dev/titan/decorators` **не** обгортає і не кешує сам виклик методу — він лише зберігає метадані для власних перехоплювачів або інструментів. Для фактичного кешування впровадьте `CacheService` з `@omnitron-dev/titan-cache` або використовуйте `@Memoize()` для мемоїзації в пам'яті на рівні екземпляра.

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` та `@Contract(contract)` {#validateschema-options-and-contractcontract}

Валідують вхідні дані (та за потреби вихідні дані) за схемами Zod.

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

`@Validate` є декоратором **методу**. Він приймає об'єкт параметрів `MethodContract` (`{ input?, output?, errors?, stream?, options? }`) зі схемами Zod — не окрему схему і не є декоратором параметра.

Інші експорти валідації з `@omnitron-dev/titan/decorators`: `ValidateInput`, `ValidateOutput`, `NoValidation`, `WithValidationOptions`, `Contract` (декоратор рівня класу), `contract` (конструктор) та `Contracts` (простір імен шаблонів контрактів, як-от `Contracts.crud(...)`).

→ [Валідація](../validation/overview.md)

## Рівень методу — утиліти {#method-level--utilities}

### `@Memoize()` {#memoize}

Мемоїзація результатів методу в межах екземпляра за ключем `JSON.stringify` від аргументів. Зберігається лише в пам'яті та існує, доки існує екземпляр.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Повторно викликає метод у разі збою з **фіксованою** затримкою між спробами. За замовчуванням `attempts` дорівнює 3, а `delay` — 1000 мс.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Щоб отримати експоненційну затримку та фільтрацію за предикатом безпосередньо як декоратор, використовуйте `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` із `@omnitron-dev/titan/decorators`, або поєднайте `computeBackoff` із `@omnitron-dev/titan/utils` із власним циклом повторних спроб. Див. [Відмовостійкість / Повторні спроби](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Позначає метод як застарілий і **записує попередження в журнал під час кожного виклику** (через `logger` / `_logger` / `log` екземпляра або через резервне попередження в консоль).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Додаткові утилітарні перехоплювачі методів (а також `TimeoutError`), що експортуються з `@omnitron-dev/titan/decorators`. На відміну від RPC-декораторів, що зберігають лише метадані, ці декоратори обгортають `descriptor.value` під час виконання.

## Рівень параметра {#parameter-level}

### `@Inject(token)` {#injecttoken}

Визначає DI-токен для цього параметра. Обов'язковий для символьних токенів та мультитокенів; необов'язковий для токенів класів (визначається автоматично з метаданих конструктора).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Робить залежність необов'язковою. Якщо жоден провайдер не зареєстрований, параметр отримує `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Впроваджують усі провайдери, зареєстровані для мультитокена.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

Умовно впроваджує `token`, якщо виконується `condition(context)`, інакше використовує резервне значення `fallback`.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Впроваджують значення з джерел конфігурації. `@Value` розв'язує значення через дерево конфігурації; `@InjectEnv` читає з `process.env`; `@InjectConfig` читає через `ConfigService` (див. [Конфігурація](../configuration/overview.md)).

## Рівень властивості {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

**Декоратор властивості** (не декоратор параметра конструктора), який визначає лінивий геттер для властивості класу та розв'язує залежність при першому зверненні. Використовується для розриву циклічних залежностей.

→ [Циклічні залежності](../di/circular-dependencies.md)

## Декоратори життєвого циклу {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Позначають методи, які виконуються під час фаз життєвого циклу `onInit` / `onDestroy`.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Еквівалентно реалізації інтерфейсів `OnInit` / `OnDestroy`. Див. [Декоратори життєвого циклу](./lifecycle.md).

## Порядок декораторів {#decorator-order}

Розрізняйте **декоратори метаданих** та **перехоплювачі-обгортки**:

- `@Public`, `@Auth`, `@RateLimit`, `@Cache` і `@Validate` лише викликають `Reflect.defineMetadata(...)`. Їхнє розташування в будь-якому порядку формує абсолютно однакові метадані; порядок виконання під час виклику визначається конвеєром запитів Netron, а не порядком оголошення.
- Перехоплювачі-обгортки, створені за допомогою `createMethodInterceptor` (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`, `@Deprecated`), обгортають `descriptor.value`, тому зовнішня обгортка виконується першою на вході та останньою при поверненні результату.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ Див. [Ознаки методів (Method Traits)](./method-traits.md) щодо рекомендацій із комбінування декораторів.

## Антипатерни {#anti-patterns}

- **Декорування приватних методів за допомогою `@Public`.** Приватні методи не призначені для виклику ззовні; відкриття їх для RPC становить ризик для безпеки.
- **Очікування, що `@RateLimit` або `@Cache` із `@omnitron-dev/titan/decorators` забезпечуватимуть ліміти чи кешування під час виконання.** Вони лише записують метадані Reflect; для примусового виконання під час роботи використовуйте `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` та `@omnitron-dev/titan-cache`.
- **Використання `@Memoize` для кешування між екземплярами.** Мемоїзація працює в межах одного екземпляра. Для спільного кешування між викликами та екземплярами впровадьте `CacheService` із `@omnitron-dev/titan-cache`.
- **Декорування конструкторів.** Декоратори на конструкторах у Titan нічого не роблять — фреймворк зчитує декоратори рівня класу, а не рівня конструктора. Перенесіть метадані на клас.
