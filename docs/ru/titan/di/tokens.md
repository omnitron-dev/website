---
sidebar_position: 4
id: "ru/titan/di/tokens"
slug: "/ru/docs/titan/di/tokens"
title: "Токены"
description: "Классовые, символьные, мульти-, ленивые, асинхронные, опциональные, конфигурационные, потоковые — семейство токенов."
locale: "ru"
canonicalId: "titan/di/tokens"
canonicalSha256: "b2d4b07cb53edce3"
---

# Токены {#tokens}

Токен — это ключ, который контейнер использует для поиска провайдера. Nexus
предоставляет богатое семейство конструкторов токенов для различных сценариев использования.

```typescript
import {
  createToken,
  createMultiToken,
  createLazyToken,
  createOptionalToken,
  createAsyncToken,
  createConfigToken,
  createScopedToken,
  createStreamToken,
  isToken,
  isMultiToken,
  isOptionalToken,
  tokenFromClass,
  getTokenName,
} from '@omnitron-dev/titan/nexus';
```

## Интерфейс токена {#token-interface}

Каждый токен реализует следующий интерфейс:

```typescript
interface Token<T = any> {
  readonly id:       symbol;
  readonly name:     string;
  readonly metadata: TokenMetadata;
  readonly type?:    T;
  toString(): string;
}
```

Фантомное поле `type?: T` несёт тип значения для проверки на этапе
компиляции; во время выполнения токены сопоставляются по равенству ссылок
(идентичность = символ `id`).

## Виды токенов {#token-kinds}

### Классовый токен — сам класс {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Когда у вас есть конкретный класс, сам класс **является** токеном. Это
идиоматичная форма для классов сервисов.

### Символьный токен — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Имя служит одновременно отладочной меткой **и** ключом реестра: `createToken`
кеширует токены по имени в глобальном для процесса реестре, поэтому два
вызова `createToken('Logger')` (без метаданных) возвращают **один и тот же**
экземпляр токена. Во время выполнения токены по-прежнему сопоставляются по
идентичности `symbol` — реестр просто гарантирует, что идентичность для
заданного имени является общей.

Используйте для: интерфейсов, наборов конфигурации, сторонних типов.

### Мультитокен — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator,    multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

container.resolve(VALIDATORS);  // IValidator[]
```

Используйте для: регистрации плагинов, цепочек middleware, валидаторов. См.
[Мульти-внедрение](./multi-injection.md).

### Опциональный токен — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

`isOptionalToken(token)` позволяет отличить их во время выполнения.

### Ленивый токен — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

Помечает токен как ленивый (`isLazy: true`); используйте его в паре с
`container.resolveLazy(AUTH)`, чтобы отложить создание до первого обращения.
Полезно для разрыва циклических графов импортов. См.
[Циклические зависимости](./circular-dependencies.md).

### Асинхронный токен — `createAsyncToken<T>(name)` {#async-token--createasynctokentname}

```typescript
const REMOTE = createAsyncToken<RemoteService>('Remote');

container.register(REMOTE, {
  useFactory: async () => connectRemote(),
  async:      true,
});

const remote = await container.resolveAsync(REMOTE);
```

### Токен конфигурации — `createConfigToken<T>(name, { validate?, defaults? })` {#config-token--createconfigtokentname--validate-defaults-}

Типизированный токен специально для наборов конфигурации. Модуль
`@omnitron-dev/titan/module/config` использует такие токены внутри себя.

### Потоковый токен — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Токен для потоковой передачи значений (асинхронных итерируемых объектов). Используется в продвинутых
паттернах, где провайдер непрерывно выдаёт данные.

### Токен области видимости — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Вшивает область видимости по умолчанию в сам токен; провайдеры, зарегистрированные по этому токену,
наследуют область видимости, если она не переопределена явно.

## Вспомогательная функция класс → токен {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Полезно, когда вам нужно передавать токен (в логи, сообщения об ошибках),
не выводя его заново из класса.

## Внедрение токенов {#injecting-tokens}

Внутри класса используйте `@Inject(TOKEN)` для неклассовых токенов:

```typescript
import { Inject } from '@omnitron-dev/titan';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)     private readonly logger:     ILogger,
    @Inject(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database) private readonly db: Database,  // class token
  ) {}
}
```

Классовые токены не требуют `@Inject` — Titan использует метаданные
конструктора, генерируемые TypeScript. Символьные токены всегда требуют `@Inject`,
поскольку TypeScript не может сгенерировать для них метаданные.

## Уникальность токенов {#token-uniqueness}

Во время выполнения токены сопоставляются по идентичности `symbol`, и `createToken`
подкрепляет эту идентичность глобальным для процесса реестром с ключами по имени: два
вызова `createToken('Logger')` (без метаданных) возвращают **один и тот же**
токен. Передача метаданных обходит кеш и возвращает новый
некешированный токен.

Для ясности всё же объявляйте общий токен один раз в общем модуле и
импортируйте его повсюду, вместо того чтобы полагаться на реестр по именам для
согласования независимо созданных токенов.

## Соглашения об именовании токенов {#token-naming-conventions}

| Соглашение          | Пример                             |
| ------------------- | ---------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`     |
| Описательное имя    | `'Logger'`, `'DatabasePool'`       |
| Суффикс `_TOKEN`    | `LOGGER_TOKEN` (модули экосистемы) |
| Суффикс `_OPTIONS`  | `LOGGER_OPTIONS`, `CACHE_OPTIONS`  |

Модули экосистемы (`titan-cache`, `titan-redis` и др.) последовательно используют
суффикс `_TOKEN` для своих экспортируемых токенов.

## Антипаттерны {#anti-patterns}

- **Строковые токены.** Некоторые DI-фреймворки принимают `'logger'` в качестве
  токена; Nexus этого не делает. Используйте `createToken` для типизированной идентичности.
- **Токены, объявленные в файле реализации.** Потребитель, внедряющий
  `LOGGER`, не должен импортировать реализацию
  только ради получения токена. Размещайте токены в отдельном файле (или в
  barrel-файле `*.tokens.ts`), который также импортирует и сама реализация.
- **Повторное создание токенов в местах использования.** Хотя `createToken`
  согласует голые имена через свой глобальный реестр, повторное получение
  токена в каждом месте вызова ненадёжно (опечатка или любой аргумент
  метаданных нарушают идентичность). Всегда импортируйте один и тот же экземпляр токена.
