---
sidebar_position: 4
id: "uk/titan/di/tokens"
slug: "/uk/docs/titan/di/tokens"
title: "Токени"
description: "Класові, символьні, мульти-, ліниві, асинхронні, опціональні, конфігураційні, потокові — сімейство токенів."
locale: "uk"
canonicalId: "titan/di/tokens"
canonicalSha256: "9765d2fbebc03952"
---

# Токени {#tokens}

Токен — це ключ, який контейнер використовує для пошуку провайдера. Nexus
постачає багате сімейство конструкторів токенів для різних сценаріїв використання.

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

Фантомна властивість `type?: T` несе тип значення для перевірки на етапі
компіляції; під час виконання токени зіставляються за посилальною рівністю
(ідентичність = символ `id`).

## Види токенів {#token-kinds}

### Токен класу — сам клас {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

Коли у вас є конкретний клас, сам клас **і є** токеном. Це
ідіоматична форма для класів сервісів.

### Символьний токен — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

Назва слугує водночас міткою для налагодження **та** ключем реєстру: `createToken`
кешує токени за назвою у глобальному для процесу реєстрі, тому два виклики
`createToken('Logger')` (без метаданих) повертають **той самий**
екземпляр токена. Під час виконання токени все одно зіставляються за ідентичністю `symbol`
— реєстр лише гарантує, що ця ідентичність є спільною для
певної назви.

Використовуйте для: інтерфейсів, наборів конфігурації, сторонніх типів.

### Мультитокен — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Використовуйте `resolveAll(token)` (або `@InjectAll(token)` з
`@omnitron-dev/titan/decorators`) — `container.resolve(VALIDATORS)` повертає лише
першого провайдера. Використовуйте для: реєстрації плагінів, ланцюжків middleware, валідаторів.
Див. [Множинне впровадження](./multi-injection.md).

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

Позначає токен як лінивий (`isLazy: true`); використовуйте його разом із
`container.resolveLazy(AUTH)`, щоб відкласти створення екземпляра до першого використання.
Корисно для розриву циклічних графів імпортів. Див.
[Циклічні залежності](./circular-dependencies.md).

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

Типізований токен спеціально для наборів конфігурації, що містить опціональні
метадані `validate` та `defaults` для споживачів, які зчитують визначення
конфігураційних токенів.

### Потоковий токен — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

Токен для потокових значень (асинхронних ітерабельних об'єктів). Використовується у просунутих
патернах, де провайдер безперервно генерує дані.

### Токен області дії — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

Додає до токена поле метаданих `scope` для документування та
інспектування (`RegistrationService` не застосовує `token.scope`
автоматично — вказуйте `scope` у визначенні провайдера, `@Injectable({ scope })`
або параметрах реєстрації, щоб забезпечити область дії життєвого циклу).

## Допоміжна функція клас → токен {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

Корисно, коли потрібно передавати токен (у логах, повідомленнях про помилки),
не виводячи його щоразу з класу.

## Впровадження токенів {#injecting-tokens}

У класі використовуйте `@Inject(TOKEN)` для некласових токенів:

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

Класові токени не потребують `@Inject` — Titan використовує згенеровані TypeScript
метадані конструктора. Токени на основі символів завжди потребують `@Inject`,
оскільки TypeScript не може їх емітувати.

## Унікальність токенів {#token-uniqueness}

Під час виконання токени зіставляються за ідентичністю `symbol`, а `createToken`
підтримує цю ідентичність за допомогою глобального для процесу реєстру з ключами за назвою: два
виклики `createToken('Logger')` (без метаданих) повертають **той самий**
токен. Передача метаданих обходить кеш і створює новий,
некешований токен.

Для ясності все одно оголошуйте спільний токен один раз у спільному модулі та
імпортуйте його скрізь, замість того щоб покладатися на реєстр за назвою для
узгодження незалежно створених токенів.

## Угоди щодо найменування токенів {#token-naming-conventions}

| Угода               | Приклад                            |
| ------------------- | ---------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`     |
| Описова назва       | `'Logger'`, `'DatabasePool'`       |
| Суфікс `_TOKEN`     | `LOGGER_TOKEN` (модулі екосистеми) |
| Суфікс `_OPTIONS`   | `LOGGER_OPTIONS`, `CACHE_OPTIONS`  |

Модулі екосистеми (`titan-cache`, `titan-redis` тощо) послідовно використовують
суфікс `_TOKEN` для своїх експортованих токенів.

## Антипатерни {#anti-patterns}

- **Голі рядкові або символьні токени.** Хоча `ServiceIdentifier<T>` приймає сирі
  токени `string` і `symbol` на етапі компіляції та під час виконання, звичайні рядки не
  несуть фантомного типу значення і створюють ризик непомітних колізій через одруківки. Надавайте перевагу
  `createToken<T>(name)` для типізованої ідентичності.
- **Токени, оголошені у файлі реалізації.** Споживач, який
  впроваджує `LOGGER`, не повинен імпортувати реалізацію
  лише для того, щоб отримати токен. Розміщуйте токени в окремому файлі (або у
  barrel-файлі `*.tokens.ts`), який також імпортується реалізацією.
- **Повторне створення токенів у місцях споживання.** Хоча `createToken`
  узгоджує прості назви через свій глобальний реєстр, повторне виведення
  токена в кожному місці виклику є ненадійним (одруківка або будь-який аргумент
  метаданих порушує ідентичність). Завжди імпортуйте той самий екземпляр токена.
