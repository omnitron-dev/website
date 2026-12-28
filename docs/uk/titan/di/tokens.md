---
sidebar_position: 4
id: "uk/titan/di/tokens"
slug: "/uk/docs/titan/di/tokens"
title: "Токени"
description: "Класові, символьні, мульти-, ліниві, асинхронні, опціональні, конфігураційні та потокові — сімейство токенів."
locale: "uk"
canonicalId: "titan/di/tokens"
canonicalSha256: "bef9f4e5b56d1a44"
---

# Токени {#tokens}

Токен — це ключ, за яким контейнер шукає провайдера. Nexus надає багате сімейство конструкторів токенів для різних сценаріїв використання.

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

## Інтерфейс токена {#token-interface}

Кожен токен реалізує:

```typescript
interface Token<T = any> {
  readonly id:       symbol;
  readonly name:     string;
  readonly metadata: TokenMetadata;
  readonly type?:    T;
  toString(): string;
}
```

Фантомна властивість `type?: T` зберігає тип значення для перевірки на етапі компіляції; під час виконання токени зіставляються за рівністю посилань (ідентичність = символ `id`).

## Види токенів {#token-kinds}

### Токен класу — сам клас {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Коли у вас є конкретний клас, він сам **і є** токеном. Це ідіоматична форма для класів сервісів.

### Символьний токен — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Ім'я є водночас і міткою для налагодження, **і** ключем у реєстрі: `createToken` кешує токени за ім'ям у глобальному для процесу реєстрі, тому два виклики `createToken('Logger')` (без метаданих) повертають **той самий** екземпляр токена. Під час виконання токени все одно зіставляються за ідентичністю `symbol` — реєстр просто гарантує, що для заданого імені використовується спільна ідентичність.

Застосовуйте для: інтерфейсів, наборів конфігурації, сторонніх типів.

### Мультитокен — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Використовуйте `resolveAll(token)` (або `@InjectAll(token)` із `@omnitron-dev/titan/decorators`) — виклик `container.resolve(VALIDATORS)` поверне лише першого провайдера. Застосовуйте для: реєстрації плагінів, ланцюжків проміжного ПЗ (middleware), валідаторів. Дивіться [Мультиін'єкція](./multi-injection.md).

### Опціональний токен — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

`isOptionalToken(token)` розрізняє такі токени під час виконання.

### Лінивий токен — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

Позначає токен як лінивий (`isLazy: true`); поєднуйте його з `container.resolveLazy(AUTH)`, щоб відкласти створення екземпляра до першого використання. Корисно для розриву циклічних графів імпортів. Дивіться [Циклічні залежності](./circular-dependencies.md).

### Асинхронний токен — `createAsyncToken<T>(name)` {#async-token--createasynctokentname}

```typescript
const REMOTE = createAsyncToken<RemoteService>('Remote');

container.register(REMOTE, {
  useFactory: async () => connectRemote(),
  async:      true,
});

const remote = await container.resolveAsync(REMOTE);
```

### Конфігураційний токен — `createConfigToken<T>(name, { validate?, defaults? })` {#config-token--createconfigtokentname--validate-defaults-}

Типізований токен спеціально для наборів конфігурації. Модуль `@omnitron-dev/titan/module/config` використовує такі токени всередині.

### Потоковий токен — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Токен для потокової передачі значень (асинхронних ітерованих об'єктів). Використовується в просунутих патернах, де провайдер безперервно генерує дані.

### Токен з областю видимості — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Закріплює область видимості за замовчуванням у самому токені; зареєстровані для нього провайдери успадковують цю область видимості, якщо її не перевизначено явно.

## Допоміжна функція «клас → токен» {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Корисно, коли потрібно передавати токен далі (у логи, повідомлення про помилки), не виводячи його повторно з класу.

## Ін'єкція токенів {#injecting-tokens}

У класі використовуйте `@Inject(TOKEN)` для токенів, що не є класами:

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

Токени класів не потребують `@Inject` — Titan використовує метадані конструктора, які генерує TypeScript. Токенам на основі символів `@Inject` потрібен завжди, оскільки TypeScript не може згенерувати для них метадані.

## Унікальність токенів {#token-uniqueness}

Під час виконання токени зіставляються за ідентичністю `symbol`, а `createToken` підкріплює цю ідентичність глобальним для процесу реєстром із ключами за іменем: два виклики `createToken('Logger')` (без метаданих) повертають **той самий** токен. Передання метаданих обходить кеш і створює новий, некешований токен.

Утім, для ясності оголошуйте спільний токен один раз у спільному модулі та імпортуйте його всюди, а не покладайтеся на реєстр за іменами для узгодження незалежно створених токенів.

## Угоди щодо іменування токенів {#token-naming-conventions}

| Угода               | Приклад                            |
| ------------------- | ---------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`     |
| Описова назва       | `'Logger'`, `'DatabasePool'`       |
| Суфікс `_TOKEN`     | `LOGGER_TOKEN` (модулі екосистеми) |
| Суфікс `_OPTIONS`   | `LOGGER_OPTIONS`, `CACHE_OPTIONS`  |

Модулі екосистеми (`titan-cache`, `titan-redis` тощо) послідовно використовують суфікс `_TOKEN` для своїх експортованих токенів.

## Антипатерни {#anti-patterns}

- **Голі рядкові або символьні токени.** Хоча `ServiceIdentifier<T>` приймає сирі токени `string` і `symbol` на етапі компіляції та під час виконання, прості рядки не несуть фантомного типу значення й створюють ризик непомітних колізій через одруківки. Віддавайте перевагу `createToken<T>(name)` для типізованої ідентичності.
- **Токени, оголошені у файлі реалізації.** Споживач, який виконує ін'єкцію `LOGGER`, не повинен імпортувати реалізацію лише для того, щоб отримати токен. Розміщуйте токени в окремому файлі (або в barrel-файлі `*.tokens.ts`), який також імпортує і сама реалізація.
- **Повторне створення токенів у місцях використання.** Хоча `createToken` узгоджує прості імена через свій глобальний реєстр, повторне створення токена в кожному місці виклику є крихким підходом (одруківка або будь-який аргумент метаданих порушує ідентичність). Завжди імпортуйте той самий екземпляр токена.
