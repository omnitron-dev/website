---
sidebar_position: 4
id: "ru/titan/di/tokens"
slug: "/ru/docs/titan/di/tokens"
title: "Токены"
description: "Классовые, символьные, мульти-, ленивые, асинхронные, опциональные, конфигурационные, потоковые — семейство токенов."
locale: "ru"
canonicalId: "titan/di/tokens"
canonicalSha256: "9765d2fbebc03952"
---

# Токены {#tokens}

Токен — это ключ, который контейнер использует для поиска провайдера. Nexus предоставляет богатое семейство конструкторов токенов для различных сценариев использования.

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

Фантомное поле `type?: T` несёт тип значения для проверки на этапе компиляции; во время выполнения токены сопоставляются по ссылочному равенству (идентичность = символ `id`).

## Виды токенов {#token-kinds}

### Классовый токен — сам класс {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Когда у вас есть конкретный класс, этот класс **и является** токеном. Это идиоматичная форма для классов сервисов.

### Символьный токен — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Имя служит одновременно отладочной меткой **и** ключом реестра: `createToken` кеширует токены по имени в глобальном для процесса реестре, поэтому два вызова `createToken('Logger')` (без метаданных) возвращают **один и тот же** экземпляр токена. Во время выполнения токены по-прежнему сопоставляются по идентичности `symbol` — реестр лишь гарантирует, что для данного имени используется общая идентичность.

Используйте для: интерфейсов, наборов конфигурации, сторонних типов.

### Мульти-токен — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Используйте `resolveAll(token)` (или `@InjectAll(token)` из `@omnitron-dev/titan/decorators`) — `container.resolve(VALIDATORS)` возвращает только первый провайдер. Используйте для: регистрации плагинов, цепочек middleware, валидаторов. См. [Мульти-инъекция](./multi-injection.md).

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

Помечает токен как ленивый (`isLazy: true`); используйте его в паре с `container.resolveLazy(AUTH)`, чтобы отложить создание до первого обращения. Полезно для разрыва циклических графов импорта. См. [Циклические зависимости](./circular-dependencies.md).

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

Типизированный токен специально для наборов конфигурации, несущий необязательные метаданные `validate` и `defaults` для потребителей, которые читают определения токенов конфигурации.

### Потоковый токен — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Токен для потоковых значений (асинхронных итерируемых объектов). Используется в продвинутых паттернах, где провайдер непрерывно отдаёт данные.

### Токен области видимости — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Прикрепляет к токену поле метаданных `scope` для документирования и инспекции (`RegistrationService` не применяет `token.scope` автоматически — задайте `scope` в определении провайдера, `@Injectable({ scope })` или в параметрах регистрации, чтобы применить область видимости жизненного цикла).

## Хелпер класс → токен {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Полезно, когда нужно передавать токен (в логи, сообщения об ошибках), не выводя его повторно из класса.

## Внедрение токенов {#injecting-tokens}

В классе используйте `@Inject(TOKEN)` для неклассовых токенов:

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

Классовым токенам `@Inject` не требуется — Titan использует метаданные конструктора, генерируемые TypeScript. Токенам на основе символов `@Inject` нужен всегда, так как TypeScript не может сгенерировать для них метаданные.

## Уникальность токенов {#token-uniqueness}

Во время выполнения токены сопоставляются по идентичности `symbol`, а `createToken` поддерживает эту идентичность с помощью глобального для процесса реестра с ключом по имени: два вызова `createToken('Logger')` (без метаданных) возвращают **один и тот же** токен. Передача метаданных обходит кеш и возвращает новый некешированный токен.

Для ясности всё равно объявляйте общий токен один раз в общем модуле и импортируйте его повсюду, вместо того чтобы полагаться на реестр по имени для согласования независимо созданных токенов.

## Соглашения об именовании токенов {#token-naming-conventions}

| Соглашение          | Пример                             |
| ------------------- | ---------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`     |
| Описательное имя    | `'Logger'`, `'DatabasePool'`       |
| Суффикс `_TOKEN`    | `LOGGER_TOKEN` (модули экосистемы) |
| Суффикс `_OPTIONS`  | `LOGGER_OPTIONS`, `CACHE_OPTIONS`  |

Модули экосистемы (`titan-cache`, `titan-redis` и т. д.) последовательно используют суффикс `_TOKEN` для своих экспортируемых токенов.

## Антипаттерны {#anti-patterns}

- **Голые строковые или символьные токены.** Хотя `ServiceIdentifier<T>` принимает сырые токены `string` и `symbol` как на этапе компиляции, так и во время выполнения, голые строки не несут фантомного типа значения и приводят к незаметным коллизиям из-за опечаток. Предпочитайте `createToken<T>(name)` для типизированной идентичности.
- **Токены, объявленные в файле реализации.** Потребителю, которому внедряется `LOGGER`, не должно требоваться импортировать реализацию только ради получения токена. Размещайте токены в отдельном файле (или в barrel-файле `*.tokens.ts`), который также импортирует и реализация.
- **Повторное создание токенов в местах использования.** Хотя `createToken` согласует голые имена через глобальный реестр, повторное получение токена в каждом месте вызова ненадёжно (опечатка или любой аргумент метаданных нарушают идентичность). Всегда импортируйте один и тот же экземпляр токена.
