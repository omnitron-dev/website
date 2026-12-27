---
sidebar_position: 1
id: "ru/titan/decorators/index"
slug: "/ru/docs/titan/decorators"
title: "Декораторы"
description: "Все декораторы в составе Titan: что они делают, когда их использовать и откуда импортировать."
locale: "ru"
canonicalId: "titan/decorators/index"
canonicalSha256: "f3f8f07f288bd5f0"
---

# Декораторы {#decorators}

Декораторы Titan импортируются из двух точек входа:

| Путь импорта                           | Состав                                                      |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | Базовый набор: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | Полный набор: всё перечисленное выше плюс `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `contract`, `Timeout`, `Retryable`, `Log`, `Monitor` |

В повседневном коде импортируйте базовый набор из основной точки входа. Обращайтесь
к подпути `/decorators`, когда требуются дополнительные декораторы.

## Декораторы уровня класса {#class-level}

### `@Module(options)` {#moduleoptions}

Помечает класс как модуль. Без этого декоратора класс остаётся невидимым для
реестра модулей.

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

Помечает класс как разрешаемый через DI. Контейнер сможет создавать его
экземпляры; параметры его конструктора разрешаются как зависимости.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` подразумевает `@Injectable()`. Используйте `@Injectable()` для
вспомогательных классов, не являющихся сервисами (репозиториев, мапперов, внутренних утилит).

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

// Defaults — derived from class name
@Service()
class UsersService {}
```

Полный идентификатор имеет вид `name@version`. Имя должно соответствовать
`/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — только латинские буквы, цифры и
точки (точки задают пространства имён). Если указана версия, она должна быть
корректной версией в формате semver.

`@Service` подразумевает `@Injectable()`.

→ [Сервисы Netron](../netron/services.md)

### Сокращённые декораторы областей видимости {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

Декораторы `Singleton` и `Transient` также реэкспортируются из основной точки входа;
`Scoped` и `Request` находятся в `/decorators`.

→ [Области видимости](../di/scopes.md)

### `@Global()` {#global}

Помечает модуль как глобальный — его экспорты становятся видимыми для каждого
модуля приложения без явного импорта.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

Используйте экономно. Этот декоратор предназначен для инфраструктуры фреймворка.

## Декораторы уровня метода — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

Открывает доступ к методу (или свойству) через Netron. Объект параметров может
содержать настройки `auth`, `rateLimit`, `cache`, `audit`, `prefetch`, `transports`,
`readonly`. Методы без `@Public` видимы внутри процесса, но недоступны для удалённого вызова по RPC.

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

Декоратор `@Public` является **явным разрешением (opt-in)**. По умолчанию доступ
остаётся внутренним — методы, безопасные внутри процесса, не должны незаметно
становиться доступными по RPC без явного решения.

Список `transports` у члена класса сужает собственный список сервиса и не может
его расширять. Если параметр опущен, ограничения отсутствуют, а `[]` запрещает
все удалённые транспорты. Это же правило распространяется на методы и свойства,
HTTP и постоянные транспорты. См. [границы транспортов](../netron/transports.md#configuring-transports).
`@Public({ transports: [...] })` и отдельный `@Auth(...)` сочетаются в любом
порядке объявления; настройки транспорта никогда не отменяют требования авторизации.

### `@Auth(config)` {#authconfig}

Настраивает аутентификацию и авторизацию для метода. Используйте
вместе с `@Public()` для более чёткого разделения ответственности. Структура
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

Система политик (см. `BuiltInPolicies` в
`@omnitron-dev/titan/netron/auth`) предоставляет готовые к повторному использованию политики:
`requireRole`, `requireAnyRole`, `requireAllRoles`,
`requirePermission` и аналогичные.

→ [Аутентификация Netron](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

Настраивает ограничение частоты запросов. Базовая структура:

```typescript
@Public()
@RateLimit({ limit: 100, window: 60_000 })   // 100 requests per minute
async searchDocuments(query: string) { /* … */ }
```

Расширенная структура (на основе уровней доступа):

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free',    limit: 10,  burst: 20  },
  tiers:       { premium:        { limit: 100, burst: 150 } },
  window:      60_000,
})
async searchDocuments(query: string) { /* … */ }
```

Актуальное определение `RateLimitConfig` находится в
`@omnitron-dev/titan/netron/auth/rate-limiter.ts`.

Этот декоратор ЗАПИСЫВАЕТ ограничение: он сохраняет метаданные, которые считывает
слой авторизации Netron. Второй декоратор с тем же именем, экспортируемый из
`@omnitron-dev/titan-ratelimit`, ОБОРАЧИВАЕТ метод и самостоятельно применяет
ограничение. Они различаются путём импорта и параметрами — здесь `window`,
а там `windowMs` — поэтому при их смешивании код скомпилируется, но будет работать
не так, как кажется при чтении.

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

Кэширует результат выполнения метода. Структура:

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

### `@Validate({ input, output })` и `@Contract(contract)` {#validateschema-options-and-contractcontract}

Выполняют валидацию входных (и опционально выходных) данных по схемам Zod.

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

`@Validate` — это декоратор **метода**. Он принимает объект параметров
`MethodContract` (`{ input?, output?, errors?, stream?, options? }`)
со схемами Zod — не отдельную схему и не декоратор параметра.

Другие декораторы валидации: `ValidateInput`, `ValidateOutput`,
`NoValidation`, `Contracts` (уровня класса), `contract` (конструктор).

→ [Валидация](../validation/overview.md)

## Декораторы уровня метода — утилиты {#method-level--utilities}

### `@Memoize()` {#memoize}

Мемоизация результатов метода на уровне экземпляра с ключом на основе
`JSON.stringify` от аргументов. Хранится только в памяти; живёт столько же, сколько сам экземпляр.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

Повторяет вызов метода при сбое с **фиксированной** задержкой между
попытками. По умолчанию `attempts` равен 3, а `delay` — 1000 мс.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

Для экспоненциальной задержки и решений на основе классификаторов используйте
вспомогательную функцию `computeBackoff` из `@omnitron-dev/titan/utils` в собственном
цикле повторов. См. [Отказоустойчивость / Повторы](../resilience/retry.md).

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

Помечает метод как устаревший. Задаёт только метаданные; сам фреймворк
не выводит предупреждений в журнал.

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

Дополнительные вспомогательные перехватчики из
`@omnitron-dev/titan/decorators/utility.ts`. Используются реже; актуальные
сигнатуры смотрите в исходном коде.

## Декораторы уровня параметров {#parameter-level}

### `@Inject(token)` {#injecttoken}

Задаёт DI-токен для параметра. Обязателен для символьных токенов
и мультитокенов; необязателен для токенов-классов (определяется автоматически
по метаданным конструктора).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

Делает зависимость необязательной. Если провайдер не зарегистрирован,
параметр получает значение `undefined`.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

Внедряют все провайдеры, зарегистрированные для мультитокена.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

Внедряют значения из источников конфигурации. `@Value` выполняет поиск по
дереву конфигурации; `@InjectEnv` читает `process.env`; `@InjectConfig` получает
значения через `ConfigService` (см. [Конфигурация](../configuration/overview.md)).

### `@Lazy(tokenFactory)` {#lazytokenfactory}

Внедряет токен, разрешаемый лениво при первом обращении. Используется для разрыва
циклических зависимостей.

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

Эквивалентны реализации интерфейсов `OnInit` / `OnDestroy`. См.
[Декораторы жизненного цикла](./lifecycle.md).

## Порядок декораторов {#decorator-order}

При наложении нескольких декораторов они объявляются **сначала внешние**;
во время вызова выполнение происходит **изнутри наружу**:

```typescript
@Public()                                              //  ← outer
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, runs first
async dangerousOp(input: Input) { /* … */ }
```

→ Рекомендации по комбинированию см. в разделе [Характеристики методов](./method-traits.md).

## Антипаттерны {#anti-patterns}

- **Применение `@Public` к приватным методам.** Приватные методы
  не предназначены для внешнего вызова; открытие к ним доступа по RPC
  создаёт риск для безопасности.
- **Смешивание встроенной конфигурации и отдельных декораторов.** Запись `@Public({ auth: …, rateLimit: …, cache: … })` эквивалентна стеку `@Public() @Auth(…) @RateLimit(…) @Cache(…)`. Выберите единый стиль для проекта и придерживайтесь его.
- **Использование `@Memoize` для кэширования между экземплярами.** Мемоизация
  действует в пределах одного экземпляра. Для общего кэша между вызовами и клиентами
  используйте `@Cache`.
- **Декорирование конструкторов.** Декораторы на конструкторе в Titan
  не работают — фреймворк считывает декораторы уровня класса,
  а не конструктора. Перенесите метаданные на сам класс.
