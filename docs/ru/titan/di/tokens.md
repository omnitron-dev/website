---
sidebar_position: 4
id: "ru/titan/di/tokens"
slug: "/ru/docs/titan/di/tokens"
title: "Токены"
description: "Классы, символы, мультитокены, ленивые, асинхронные, опциональные, конфигурационные, потоковые — семейство токенов."
locale: "ru"
canonicalId: "titan/di/tokens"
canonicalSha256: "bef9f4e5b56d1a44"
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

Каждый токен реализует:

```typescript
interface Token<T = any> {
  readonly id:       symbol;
  readonly name:     string;
  readonly metadata: TokenMetadata;
  readonly type?:    T;
  toString(): string;
}
```

Фантомное поле `type?: T` хранит тип значения для проверки на этапе
компиляции; во время выполнения токены сопоставляются по равенству ссылок
(идентичность определяется символом `id`).

## Виды токенов {#token-kinds}

### Токен класса — сам класс {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Когда у вас есть конкретный класс, сам класс **является** токеном. Это
идиоматичный вариант для сервисных классов.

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
идентичности `symbol` — реестр лишь гарантирует общую идентичность для
заданного имени.

Используйте для: интерфейсов, наборов конфигурации, сторонних типов.

### Мультитокен — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Используйте `resolveAll(token)` (или `@InjectAll(token)` из
`@omnitron-dev/titan/decorators`) — `container.resolve(VALIDATORS)` возвращает
только первый провайдер. Используйте для: регистрации плагинов, цепочек middleware, валидаторов.
См. [Мультивнедрение](./multi-injection.md).

### Опциональный токен — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

`isOptionalToken(token)` позволяет отличать такие токены во время выполнения.

### Ленивый токен — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

Помечает токен как ленивый (`isLazy: true`); используйте его вместе с
`container.resolveLazy(AUTH)`, чтобы отложить создание экземпляра до первого обращения.
Полезно для разрыва циклических графов импорта. См.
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

Типизированный токен, предназначенный специально для наборов конфигурации. Модуль
`@omnitron-dev/titan/module/config` использует такие токены внутри.

### Потоковый токен — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Токен для потоковой передачи значений (асинхронных итерируемых объектов). Применяется в продвинутых
сценариях, где провайдер непрерывно выдаёт данные.

### Токен с областью видимости — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Закрепляет область видимости по умолчанию за токеном; провайдеры, зарегистрированные для него,
наследуют эту область видимости, если она не переопределена явно.

## Вспомогательная функция: класс → токен {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Удобно, когда нужно передавать токен (например, в логи или сообщения об ошибках),
не выводя его заново из класса.

## Внедрение токенов {#injecting-tokens}

В классе используйте `@Inject(TOKEN)` для токенов, не являющихся классами:

```typescript
import { Inject } from '@omnitron-dev/titan';
import { InjectAll } from '@omnitron-dev/titan/decorators';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)        private readonly logger:     ILogger,
    @InjectAll(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database)      private readonly db:         Database,  // class token
  ) {}
}
```

Для токенов классов `@Inject` не требуется — Titan использует метаданные
конструктора, сгенерированные TypeScript. Для символьных токенов `@Inject`
нужен всегда, поскольку TypeScript не может сгенерировать их метаданные.

## Уникальность токенов {#token-uniqueness}

Во время выполнения токены сопоставляются по идентичности `symbol`, а `createToken`
подкрепляет эту идентичность глобальным для процесса реестром с ключами по имени: два
вызова `createToken('Logger')` (без метаданных) возвращают **один и тот же**
токен. Передача метаданных обходит кеш и создаёт новый,
некешируемый токен.

Для ясности всё равно объявляйте общий токен один раз в общем модуле и
импортируйте его везде, вместо того чтобы полагаться на реестр по имени для
согласования независимо созданных токенов.

## Соглашения об именовании токенов {#token-naming-conventions}

| Соглашение          | Пример                                |
| ------------------- | ------------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`        |
| Описательное имя    | `'Logger'`, `'DatabasePool'`          |
| Суффикс `_TOKEN`    | `LOGGER_TOKEN` (модули экосистемы)    |
| Суффикс `_OPTIONS`  | `LOGGER_OPTIONS`, `CACHE_OPTIONS`     |

Модули экосистемы (`titan-cache`, `titan-redis` и т. д.) последовательно используют
суффикс `_TOKEN` для экспортируемых токенов.

## Антипаттерны {#anti-patterns}

- **Голые строковые или символьные токены.** Хотя `ServiceIdentifier<T>` принимает обычные
  токены `string` и `symbol` на этапе компиляции и во время выполнения, голые строки не несут
  фантомного типа значения и повышают риск незаметных коллизий из-за опечаток. Предпочитайте
  `createToken<T>(name)` для типизированной идентичности.
- **Токены, объявленные в файле реализации.** Потребителю, внедряющему
  `LOGGER`, не должно требоваться импортировать реализацию
  только ради получения токена. Выносите токены в отдельный файл (или
  barrel-файл `*.tokens.ts`), который также импортируется реализацией.
- **Повторное создание токенов в местах использования.** Хотя `createToken`
  согласует простые имена через глобальный реестр, повторное создание
  токена в каждой точке вызова ненадёжно (опечатка или любой аргумент
  метаданных нарушит идентичность). Всегда импортируйте один и тот же экземпляр токена.
