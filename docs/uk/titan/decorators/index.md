---
sidebar_position: 1
id: "uk/titan/decorators/index"
slug: "/uk/docs/titan/decorators"
title: "Декоратори"
description: "Усі декоратори у складі Titan — що вони роблять, коли їх використовувати та що імпортувати."
locale: "uk"
canonicalId: "titan/decorators/index"
canonicalSha256: "ad88120cf59749de"
---

# Декоратори {#decorators}

Декоратори Titan доступні з двох точок імпорту:

| Шлях імпорту                           | Склад                                                       |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Базовий набір: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Повний набір: усе перелічене вище, а також `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Value`, `InjectEnv`, `InjectConfig`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Contracts`, `contractBuilder`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor` і допоміжні утиліти для власних декораторів (`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions` — зверніть увагу, що `CustomDecoratorConfig.hooks.onResolve` не реалізовано під час виконання у версії `v0.4.47`) |

У повсякденному коді імпортуйте базовий набір із головної точки входу. Звертайтеся
до підшляху `/decorators`, коли вам потрібні додаткові декоратори.

## Рівень класу {#class-level}

### `@Module(options)` {#moduleoptions}

Позначає клас як модуль. Без нього клас є невидимим для
реєстру модулів.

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

Позначає клас як доступний для розв'язання через DI. Контейнер може
створити його екземпляр, а параметри конструктора розв'язуються як залежності.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` автоматично передбачає `@Injectable()`. Використовуйте `@Injectable()`
для допоміжних класів, які не є сервісами (репозиторіїв, маперів, внутрішніх утиліт).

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

Повний кваліфікований ідентифікатор має вигляд `name@version`. Ім'я повинно відповідати
шаблону `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — лише латинські літери, цифри та
крапки (крапки використовуються для просторів імен). Якщо вказано версію, вона повинна
відповідати стандарту semver.

`@Service` автоматично передбачає `@Injectable()`.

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

`Singleton` і `Transient` також повторно експортуються з головної точки входу;
`Scoped` і `Request` містяться в `/decorators`.

→ [Області видимості](../di/scopes.md)

### `@Global()` {#global}

Позначає модуль як глобальний — його експорти стають видимими для кожного модуля
в застосунку без явного імпорту.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Використовуйте помірно. Призначено для інфраструктури фреймворку.

## Рівень методу — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Відкриває метод (або властивість) через Netron. Об'єкт параметрів може
містити `auth`, `transports`, `readonly`, `holds`, а також поля лише для метаданих
(`rateLimit`, `cache`, `audit`, `prefetch`). Методи без `@Public`
доступні всередині процесу, але не можуть викликатися через RPC.

> **Поля із застосуванням під час виконання та поля лише для метаданих:** Під час виконання Netron застосовує `auth`,
> `transports`, `readonly` і `holds` (`holds: true` виключає тривалість очікування long-poll
> із вікон затримки HTTP). Поля `rateLimit`, `cache`, `audit` і
> `prefetch` лише записують метадані Reflect — Titan/Netron **не**
> застосовує обмеження частоти запитів, кешування відповідей, аудит або попередню вибірку на основі цих
> полів автоматично. Використовуйте `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`,
> `@omnitron-dev/titan-cache` або middleware Netron, коли вам потрібне застосування цих правил під час виконання.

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

`@Public` працює за принципом **явного ввімкнення (opt-in)**. Типово методи залишаються внутрішніми — методи,
що безпечно працюють усередині процесу, не повинні непомітно ставати доступними для виклику через RPC
без явного рішення.

Список `transports` члена класу звужує власний список сервісу; він не може його розширювати.
Якщо параметр не вказано, обмежень немає, а `[]` забороняє всі віддалені транспорти. Це саме
правило діє для методів і властивостей, HTTP і постійних транспортів. Дивіться
[межі транспортів](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` та окремий `@Auth(...)` поєднуються в будь-якому
порядку декораторів; параметри транспорту ніколи не скасовують вимог авторизації.

### `@Auth(config)` {#authconfig}

Налаштовує автентифікацію та авторизацію для методу. Використовуйте
разом із `@Public()` для чіткішого розділення відповідальності. Структура
`AuthConfig`:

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

Система політик (див. `BuiltInPolicies` в
`@omnitron-dev/titan/netron/auth`) надає багаторазові політики
`requireRole`, `requireAnyRole`, `requireAllRoles`,
`requirePermission` та інші подібні.

→ [Автентифікація в Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Записує метадані Reflect для обмеження частоти запитів (`method:rateLimit`) на методі за допомогою
`RateLimitConfig` із `@omnitron-dev/titan/netron/auth`:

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

`RateLimitConfig` не має властивості `limit` верхнього рівня — обмеження налаштовуються через
`defaultTier` і `tiers` (кожен `RateLimitTier` вимагає `name: string`).

> **Лише метадані:** `@RateLimit` із `@omnitron-dev/titan/decorators` лише
> додає метадані Reflect; Netron **не** застосовує їх автоматично під час
> диспетчеризації. Щоб застосовувати обмеження частоти запитів під час виконання, використовуйте `TransportRequestLimiter` на
> транспорті, HTTP middleware обмеження частоти запитів Netron або декоратор-обгортку `@RateLimit`,
> що експортується з `@omnitron-dev/titan-ratelimit` (який приймає `windowMs`
> замість `window`).

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Записує метадані Reflect для кешування (`method:cache`) на методі:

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

> **Лише метадані:** `@Cache` із `@omnitron-dev/titan/decorators` **не**
> обгортає та не кешує сам виклик методу — він лише зберігає метадані для власних
> перехоплювачів або інструментів. Для реального кешування інжектуйте `CacheService` із
> `@omnitron-dev/titan-cache` або використовуйте `@Memoize()` для мемоїзації в пам'яті
> на рівні екземпляра.

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` та `@Contract(contract)` {#validateschema-options-and-contractcontract}

Прив'язують схеми Zod до класу сервісу (`@Contract`) або окремих методів
(`@Validate`, `@ValidateInput`, `@ValidateOutput`):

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

> **Автоматична диспетчеризація RPC проти `ValidationMiddleware`:** У версії `v0.4.47` диспетчеризація RPC
> Netron застосовує **лише** схеми `input` декоратора `@Contract(...)` на рівні класу
> (викидаючи `TitanError` `400 INVALID_ARGUMENT`). Розміщуйте `@Contract` **над**
> `@Service` (або передавайте `contract` усередині `@Service({ name, version, contract })`),
> щоб транспорти WebSocket / TCP / Unix отримували метадані контракту. Декоратори
> методів (`@Validate`, `@ValidateInput`, `@ValidateOutput`, `@NoValidation`,
> `@WithValidationOptions`) і перевірки `output`/`stream` виконуються лише при обгортанні
> через `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` /
> `wrapService` / `wrapMethod`) із `@omnitron-dev/titan/validation`.

`@Validate` — це декоратор **методу**, який приймає об'єкт `MethodContract`
(`{ input?, output?, errors?, stream?, options? }`), а не голу схему й не
декоратор параметра. Інші експорти валідації з
`@omnitron-dev/titan/decorators`: `ValidateInput`, `ValidateOutput`,
`NoValidation`, `WithValidationOptions`, `Contract`, `contract`,
`contractBuilder` і `Contracts` (простір імен шаблонів, таких як
`Contracts.crud(...)`).

→ [Валідація](../validation/overview.md)

## Рівень методу — утиліти {#method-level--utilities}

### `@Memoize()` {#memoize}

Мемоїзація результатів методу на рівні екземпляра з ключем на основі `JSON.stringify`
аргументів. Лише в пам'яті; зберігається протягом життєвого циклу екземпляра.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Повторює виконання методу в разі збою з **фіксованою** затримкою між
спробами. Значення за замовчуванням: `attempts` — 3, `delay` — 1000 мс.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Для експоненційної затримки та фільтрації за предикатом безпосередньо у вигляді декоратора використовуйте
`@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` із
`@omnitron-dev/titan/decorators` або поєднуйте `computeBackoff` із
`@omnitron-dev/titan/utils` із власним циклом повторних спроб. Дивіться
[Стійкість / Повторні спроби](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Позначає метод як застарілий і **записує попередження до журналу при кожному виклику** (через
`logger` / `_logger` / `log` екземпляра або через резервне попередження в консоль).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Додаткові допоміжні перехоплювачі методів (а також `TimeoutError`), що експортуються з
`@omnitron-dev/titan/decorators`. На відміну від декораторів RPC, які записують лише метадані, ці декоратори
обгортають `descriptor.value` під час виконання.

## Рівень параметра {#parameter-level}

### `@Inject(token)` {#injecttoken}

Задає DI-токен для цього параметра. Обов'язковий для символьних
токенів і мультитокенів; необов'язковий для токенів класів (визначається автоматично
з метаданих конструктора).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Робить залежність необов'язковою. Якщо провайдер не зареєстрований,
параметр отримує `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Інжектує всі провайдери, зареєстровані за мультитокеном.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

Умовно інжектує `token`, коли предикат без аргументів
`condition(): boolean` повертає `true`, а в іншому разі використовує резервне значення `fallback`.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Інжектує значення з джерел конфігурації. `@Value` розв'язує значення через
дерево конфігурації; `@InjectEnv` зчитує `process.env`; `@InjectConfig` зчитує
через `ConfigService` (див. [Конфігурація](../configuration/overview.md)).

## Рівень властивості {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

**Декоратор властивості** (не декоратор параметра конструктора), який визначає
лінивий геттер на властивості класу та розв'язує залежність під час першого звернення.
Використовується для розриву циклічних залежностей.

→ [Циклічні залежності](../di/circular-dependencies.md)

## Декоратори життєвого циклу {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

Позначають методи, що виконуються під час фаз життєвого циклу `onInit` / `onDestroy`.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

Еквівалентно реалізації інтерфейсів `OnInit` / `OnDestroy`. Дивіться
[Декоратори життєвого циклу](./lifecycle.md).

## Порядок декораторів {#decorator-order}

Розрізняйте **декоратори метаданих** і **перехоплювачі-обгортки**:

- `@Public`, `@Auth`, `@RateLimit`, `@Cache` і `@Validate` лише викликають
  `Reflect.defineMetadata(...)`. Розташування декораторів метаданих методу в будь-якому
  порядку формує абсолютно однакові метадані; порядок виконання під час виклику
  визначається конвеєром запитів Netron, а не порядком оголошення. (Для
  валідації на рівні класу розміщуйте `@Contract(...)` **над** `@Service(...)` — або
  передавайте `contract` у `@Service({ name, version, contract })` — оскільки декоратори класу
  обчислюються знизу вгору, і `@Contract` об'єднується з наявними
  метаданими `'netron:service'`.)
- Перехоплювачі-обгортки, створені за допомогою `createMethodInterceptor` (`@Memoize`,
  `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`, `@Deprecated`), обгортають
  `descriptor.value`, тому зовнішня обгортка виконується першою на вході та останньою на виході.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ Дивіться [Властивості методів](./method-traits.md) для рекомендацій щодо комбінування.

## Антипатерни {#anti-patterns}

- **Декорування приватних методів за допомогою `@Public`.** Приватні методи
  не призначені для виклику ззовні; надання їм можливості виклику через RPC
  становить загрозу безпеці.
- **Очікування, що `@RateLimit` або `@Cache` із `@omnitron-dev/titan/decorators`
  застосовуватимуть обмеження чи кешування під час виконання.** Вони записують лише метадані Reflect;
  для застосування під час виконання використовуйте `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` та
  `@omnitron-dev/titan-cache`.
- **Використання `@Memoize` для кешування між різними екземплярами.** Мемоїзація працює
  на рівні окремого екземпляра. Для спільного кешування між викликами та екземплярами інжектуйте
  `CacheService` із `@omnitron-dev/titan-cache`.
- **Декорування конструкторів.** Декоратори на конструкторах у Titan нічого не
  роблять — фреймворк зчитує декоратори рівня класу, а не конструктора.
  Перенесіть метадані на клас.
