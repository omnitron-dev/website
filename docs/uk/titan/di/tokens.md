---
sidebar_position: 4
id: "uk/titan/di/tokens"
slug: "/uk/docs/titan/di/tokens"
title: "Токени"
description: "Класові, символьні, мульти-, ліниві, асинхронні, опціональні, конфігураційні та потокові — сімейство токенів."
locale: "uk"
canonicalId: "titan/di/tokens"
canonicalSha256: "b2d4b07cb53edce3"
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

Кожен токен реалізує такий інтерфейс:

```typescript
interface Token<T = any> {
  readonly id:       symbol;
  readonly name:     string;
  readonly metadata: TokenMetadata;
  readonly type?:    T;
  toString(): string;
}
```

Фантомне поле `type?: T` зберігає тип значення для перевірки на етапі компіляції; під час виконання токени зіставляються за посилальною рівністю (ідентичність визначається символом `id`).

## Види токенів {#token-kinds}

### Класовий токен — сам клас {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Коли у вас є конкретний клас, сам клас **і є** токеном. Це ідіоматична форма для класів сервісів.

### Символьний токен — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Ім'я є одночасно налагоджувальною міткою **та** ключем реєстру: `createToken` кешує токени за іменем у глобальному для процесу реєстрі, тож два виклики `createToken('Logger')` (без метаданих) повернуть **той самий** екземпляр токена. Під час виконання токени все одно зіставляються за ідентичністю `symbol` — реєстр лише гарантує, що для певного імені ця ідентичність буде спільною.

Використовуйте для: інтерфейсів, наборів конфігурації, сторонніх типів.

### Мультитокен — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator,    multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

container.resolve(VALIDATORS);  // IValidator[]
```

Використовуйте для: реєстрації плагінів, ланцюжків проміжного ПЗ (middleware), валідаторів. Див. [Мультиін'єкція](./multi-injection.md).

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

Позначає токен як лінивий (`isLazy: true`); використовуйте його разом із `container.resolveLazy(AUTH)`, щоб відкласти створення екземпляра до першого використання. Це корисно для розриву циклічних графів імпорту. Див. [Циклічні залежності](./circular-dependencies.md).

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

Типізований токен спеціально для наборів конфігурації. Модуль `@omnitron-dev/titan/module/config` використовує такі токени внутрішньо.

### Потоковий токен — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Токен для потокових значень (асинхронних ітерабельних об'єктів). Використовується в просунутих патернах, де провайдер безперервно генерує дані.

### Токен з областю видимості — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Закріплює типову область видимості (scope) безпосередньо за токеном; провайдери, зареєстровані для нього, успадковують цю область видимості, якщо її не перевизначено явно.

## Допоміжна функція клас → токен {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Корисно, коли потрібно передавати токен далі (у логи, повідомлення про помилки), не виводячи його повторно з класу.

## Ін'єкція токенів {#injecting-tokens}

У класі використовуйте `@Inject(TOKEN)` для некласових токенів:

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

Класові токени не потребують `@Inject` — Titan використовує метадані конструктора, які генерує TypeScript. Токени на основі символів завжди потребують `@Inject`, оскільки TypeScript не може емітувати їх у метадані.

## Унікальність токенів {#token-uniqueness}

Під час виконання токени зіставляються за ідентичністю `symbol`, а `createToken` підтримує цю ідентичність через глобальний для процесу реєстр із ключами за іменем: два виклики `createToken('Logger')` (без метаданих) повертають **той самий** токен. Передання метаданих оминає кеш і створює новий некешований токен.

Для зрозумілості коду все одно оголошуйте спільний токен один раз у спільному модулі та імпортуйте його скрізь, замість того щоб покладатися на реєстр за іменами для узгодження незалежно створених токенів.

## Узгодження щодо іменування токенів {#token-naming-conventions}

| Правило             | Приклад                            |
| ------------------- | ---------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`     |
| Описова назва       | `'Logger'`, `'DatabasePool'`       |
| Суфікс `_TOKEN`     | `LOGGER_TOKEN` (модулі екосистеми) |
| Суфікс `_OPTIONS`   | `LOGGER_OPTIONS`, `CACHE_OPTIONS`  |

Модулі екосистеми (`titan-cache`, `titan-redis` тощо) послідовно використовують суфікс `_TOKEN` для своїх експортованих токенів.

## Антипатерни {#anti-patterns}

- **Рядкові токени.** Деякі DI-фреймворки приймають `'logger'` як токен; Nexus цього не робить. Використовуйте `createToken` для типізованої ідентичності.
- **Токени, оголошені у файлі реалізації.** Споживач, який ін'єктує `LOGGER`, не повинен імпортувати реалізацію лише для того, щоб отримати токен. Розміщуйте токени в окремому файлі (або в barrel-файлі `*.tokens.ts`), який також імпортує сама реалізація.
- **Повторне створення токенів у місцях використання.** Хоча `createToken` узгоджує прості імена через свій глобальний реєстр, повторне виведення токена в кожному місці виклику є ненадійним (описка або будь-який аргумент метаданих порушує ідентичність). Завжди імпортуйте той самий екземпляр токена.
