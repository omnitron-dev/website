---
sidebar_position: 1
id: "uk/titan/decorators/index"
slug: "/uk/docs/titan/decorators"
title: "Декоратори"
description: "Усі декоратори у складі Titan — що вони роблять, коли їх використовувати та звідки імпортувати."
locale: "uk"
canonicalId: "titan/decorators/index"
canonicalSha256: "f3f8f07f288bd5f0"
---

# Декоратори {#decorators}

Декоратори Titan імпортуються з двох точок входу:

| Шлях імпорту                           | Набір                                                       |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Базовий набір: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Повний набір: усе зазначене вище, а також `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `contract`, `Timeout`, `Retryable`, `Log`, `Monitor` |

Для повсякденної роботи імпортуйте базовий набір із головної точки входу.
Використовуйте підшлях `/decorators`, коли вам потрібні додаткові декоратори.

## Рівень класу {#class-level}

### `@Module(options)` {#moduleoptions}

Позначає клас як модуль. Без цього декоратора клас залишається невидимим
для реєстру модулів.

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

Позначає клас як такий, що підлягає розв'язанню через DI. Контейнер може
створювати його екземпляри, а параметри конструктора розв'язуються як залежності.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` неявно передбачає `@Injectable()`. Використовуйте `@Injectable()`
для допоміжних класів, що не є сервісами (репозиторіїв, маперів, внутрішніх утиліт).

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

// Defaults — derived from class name
@Service()
class UsersService {}
```

Кваліфікований ідентифікатор має вигляд `name@version`. Назва повинна відповідати
шаблону `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — лише латинські літери, цифри та
крапки (крапки використовуються для просторів імен). Якщо вказано версію, вона
має бути коректною відповідно до semver.

`@Service` неявно передбачає `@Injectable()`.

→ [Сервіси Netron](../netron/services.md)

### Скорочення областей видимості {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` і `Transient` також реекспортуються з головної точки входу;
`Scoped` і `Request` доступні в `/decorators`.

→ [Області видимості](../di/scopes.md)

### `@Global()` {#global}

Позначає модуль як глобальний — його експорти стають видимими для кожного модуля
в застосунку без явного імпортування.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Використовуйте ощадливо. Зарезервовано для інфраструктури фреймворку.

## Рівень методу — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Відкриває метод (або властивість) через Netron. Об'єкт параметрів може
містити конфігурацію `auth`, `rateLimit`, `cache`, `audit`, `prefetch`, `transports`,
`readonly`. Методи без `@Public` видимі в межах процесу, але не можуть бути
викликані через RPC.

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Inline configuration of everything @Public knows about.
  @Public({
    auth:      { roles: ['admin'] },
    rateLimit: { limit: 100, window: 60_000 },
    cache:     { ttl: 30_000 },
    transports: ['ws', 'tcp'],
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public` працює за принципом **явного ввімкнення (opt-in)**. За замовчуванням методи є внутрішніми —
методи, які безпечні в межах процесу, не повинні непомітно ставати доступними
для RPC-викликів без явного рішення.

Список `transports` члена класу звужує власний список сервісу; він не може його
розширювати. Якщо параметр не вказано, обмежень немає, а `[]` забороняє всі віддалені
транспорти. Це саме правило стосується методів і властивостей, HTTP та постійних
транспортів. Дивіться [межі транспортів](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` та окремий `@Auth(...)` поєднуються в будь-якому
порядку декораторів; параметри транспорту ніколи не скасовують вимоги авторизації.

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

Фреймворк політик (див. `BuiltInPolicies` у
`@omnitron-dev/titan/netron/auth`) надає готові політики для повторного використання:
`requireRole`, `requireAnyRole`, `requireAllRoles`,
`requirePermission` та подібні.

→ [Автентифікація в Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Налаштовує обмеження частоти запитів (rate limiting). Базова структура:

```typescript
@Public()
@RateLimit({ limit: 100, window: 60_000 })   // 100 requests per minute
async searchDocuments(query: string) { /* … */ }
```

Розширена структура (на основі рівнів / tier):

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free',    limit: 10,  burst: 20  },
  tiers:       { premium:        { limit: 100, burst: 150 } },
  window:      60_000,
})
async searchDocuments(query: string) { /* … */ }
```

Актуальний тип `RateLimitConfig` міститься у файлі
`@omnitron-dev/titan/netron/auth/rate-limiter.ts`.

Цей декоратор ЗАПИСУЄ обмеження: він додає метадані, які зчитує рівень
авторизації Netron. Другий декоратор із такою самою назвою, що експортується з
`@omnitron-dev/titan-ratelimit`, ОБГОРТАЄ метод і самостійно застосовує
обмеження. Вони розрізняються шляхом імпорту та параметрами — тут `window`,
там `windowMs`, — тому код, який їх змішує, скомпілюється, але працюватиме не так,
як виглядає під час читання.

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Кешує результат методу. Структура:

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional; default uses args hash
  invalidateOn: ['user:updated'],                // events that bust this cache
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` та `@Contract(contract)` {#validateschema-options-and-contractcontract}

Виконують валідацію вхідних (і за потреби вихідних) даних за схемами Zod.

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

`@Validate` — це декоратор **методу**. Він приймає об'єкт параметрів `MethodContract`
(`{ input?, output?, errors?, stream?, options? }`) зі схемами Zod, а не голу
схему і не є декоратором параметра.

Інші декоратори валідації: `ValidateInput`, `ValidateOutput`,
`NoValidation`, `Contracts` (на рівні класу), `contract` (білдер).

→ [Валідація](../validation/overview.md)

## Рівень методу — утиліти {#method-level--utilities}

### `@Memoize()` {#memoize}

Мемоїзація результатів методу в межах екземпляра з ключем, сформованим через
`JSON.stringify` аргументів. Зберігається лише в пам'яті та живе стільки ж, скільки й екземпляр.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Повторює виконання методу в разі збою з **фіксованою** затримкою між
спробами. За замовчуванням `attempts` дорівнює 3, а `delay` — 1000 мс.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Для експоненційної затримки та рішень на основі класифікатора помилок використовуйте
допоміжну функцію `computeBackoff` з `@omnitron-dev/titan/utils` у власному
циклі повторів. Дивіться [Відмовостійкість / Повторні спроби](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Позначає метод як застарілий. Використовується лише для метаданих; фреймворк
не записує попереджень у журнал.

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Додаткові утилітні перехоплювачі в
`@omnitron-dev/titan/decorators/utility.ts`. Використовуються рідше; актуальні
сигнатури дивіться у вихідному коді.

## Рівень параметра {#parameter-level}

### `@Inject(token)` {#injecttoken}

Визначає DI-токен для цього параметра. Обов'язковий для символьних токенів
(`symbol`) і мультитокенів; необов'язковий для токенів-класів (визначається
автоматично з метаданих конструктора).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Робить залежність необов'язковою. Якщо жодного провайдера не зареєстровано,
параметр отримує значення `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Впроваджують усі провайдери, зареєстровані для мультитокена.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Впроваджують значення з джерел конфігурації. `@Value` розв'язує значення через
дерево конфігурації; `@InjectEnv` зчитує з `process.env`; `@InjectConfig` зчитує
через `ConfigService` (див. [Конфігурація](../configuration/overview.md)).

### `@Lazy(tokenFactory)` {#lazytokenfactory}

Впроваджує токен, який розв'язується ліниво під час першого використання. Застосовується
для розриву циклічних залежностей.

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

Еквівалентні реалізації інтерфейсів `OnInit` / `OnDestroy`. Дивіться
[Декоратори життєвого циклу](./lifecycle.md).

## Порядок декораторів {#decorator-order}

Під час накладання декораторів вони оголошуються в порядку **ззовні всередину**;
під час виклику виконання відбувається **зсередини назовні**:

```typescript
@Public()                                              //  ← outer
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, runs first
async dangerousOp(input: Input) { /* … */ }
```

→ Дивіться [Трейси методів](./method-traits.md), щоб дізнатися про рекомендації щодо поєднання декораторів.

## Антипатерни {#anti-patterns}

- **Декорування приватних методів за допомогою `@Public`.** Приватні методи
  не призначені для виклику ззовні; надання їм доступу через RPC створює
  ризик для безпеки.
- **Змішування вбудованої конфігурації та окремих декораторів.** `@Public({ auth: …,
  rateLimit: …, cache: … })` еквівалентний стеку `@Public()
  @Auth(…) @RateLimit(…) @Cache(…)`. Оберіть один стиль для проєкту
  й дотримуйтеся його.
- **Використання `@Memoize` для кешування між екземплярами.** Мемоїзація діє
  лише в межах одного екземпляра. Для спільного кешування між викликами та клієнтами
  використовуйте `@Cache`.
- **Декорування конструкторів.** Декоратори на конструкторах у Titan нічого не роблять —
  фреймворк зчитує декоратори рівня класу, а не конструктора. Перенесіть
  метадані на сам клас.
