---
sidebar_position: 2
id: "uk/titan/testing/di-overrides"
slug: "/uk/docs/titan/testing/di-overrides"
title: "Перевизначення DI"
description: "Заміна провайдерів для тестів — фейки, заглушки та реалізації в пам'яті."
locale: "uk"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "0ed812e86453ad11"
---

# Перевизначення DI {#di-overrides}

Центральна роль контейнера спрощує тестування: замініть будь-який провайдер тестовим двійником, і кожен споживач отримає цей двійник без жодних змін у коді. Ця сторінка є довідником про те, *як* замінювати провайдери в тестах Titan — на рівні контейнера, на рівні `Application.create` та за допомогою допоміжних засобів із `@omnitron-dev/testing/titan`.

## Як працює перевизначення {#how-overriding-works}

Контейнер Nexus індексує реєстрації за токеном і **за замовчуванням відхиляє повторні реєстрації** (`DuplicateRegistrationError`), якщо ви не передасте `{ override: true }`. Тому для перевизначення потрібно або зареєструвати провайдер із `{ override: true }` до того, як буде отримано залежний синглтон, або замінити модуль, який реєструє цей токен.

Визначення провайдера має стандартну форму Nexus (один із варіантів: `useClass`, `useValue`, `useFactory`, `useToken` або безпосередній конструктор — див. `Provider` у `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Щоб замінити наявну реєстрацію в контейнері або `Application`, передайте `{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` надає такий самий інтерфейс через `app.register(token, provider, { override: true })`.

## Перевизначення в `Application` проти `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` додає провайдери — він НЕ перевизначає токени модулів"}
`Application.create({ modules: [AppModule], providers: [...] })` реєструє кожен кортеж `[token, providerDefinition]` **без `{ override: true }`** (`packages/titan/src/application/application.ts`). Якщо `AppModule` (або будь-який імпортований модуль) уже зареєстрував `Database`, передача `providers: [[Database, { useClass: FakeDatabase }]]` викине `DuplicateRegistrationError`.
:::

Щоб перевизначити провайдер, який уже зареєстровано модулем, в інтеграційному тесті скористайтеся одним із таких трьох патернів:

1. **Виклик `app.register(..., { override: true })` перед запуском** на `new Application(...)`:

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
app.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **Тестова заміна на рівні модуля** (`FakeDatabaseModule`, імпортований у `TestAppModule` замість `DatabaseModule`, що передається в `Application.create(TestAppModule, ...)` — див. [Перевизначення на рівні модуля](#module-level-overrides) нижче).
3. **`createTestModule(...)`** із `@omnitron-dev/testing/titan` (для тестів на рівні контейнера з `.override(token).useClass(...)` / `.mock(...)` — див. нижче).

Використовуйте `Application.create({ modules: [UsersModule], providers: [[token, def]] })`, коли потрібно передати **незареєстровані** залежності кореневого рівня (токени, яких очікує `UsersModule`, але сам не реєструє):

```typescript
// CreateOptions.providers shape:
// providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
const app = await Application.create({
  modules: [UsersModule], // expects Database, Clock, Cache — does not register them
  providers: [
    [Database, { useClass: FakeDatabase }],          // construct a fake
    [Clock,    { useValue: { now: () => 0 } }],       // pin a value
    [Cache,    { useFactory: () => new MapCache() }], // build per resolution
  ],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Після реєстрації всіх модулів і провайдерів `Application.create()` викликає `container.eagerlyInitialize()`, тож синглтон-провайдери — включно з вашими фейками — створюються до завершення `create()`.

## Фейк, мок і заглушка {#fake-vs-mock-vs-stub}

Три підходи, усі коректні:

- **Фейк (Fake)** — робоча реалізація на основі простішого сховища (база даних у пам'яті, кеш у пам'яті). Найкраще підходить для інтеграційних тестів зв'язування компонентів.
- **Мок (Mock)** — програмований двійник, який записує виклики та повертає налаштовані відповіді (`vi.fn()`). Найкраще підходить для модульних тестів бізнес-логіки.
- **Заглушка (Stub)** — жорстко задана відповідь без можливості програмування.

## Канонічний фейк {#a-canonical-fake}

```typescript
import type { Database, User, NewUser } from './types.js';

export class FakeDatabase implements Database {
  private readonly users = new Map<string, User>();

  async findUser(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async createUser(input: NewUser): Promise<User> {
    const user = { id: crypto.randomUUID(), ...input };
    this.users.set(user.id, user);
    return user;
  }

  async deleteUser(id: string): Promise<void> {
    this.users.delete(id);
  }

  /** Test affordance: wipe between tests. */
  reset(): void {
    this.users.clear();
  }
}
```

Підключіть його з `{ override: true }` до виклику `start()`, а потім скидайте стан у `beforeEach`:

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

Один і той самий фейк працює на кожному рівні тестування — модульному, інтеграційному та e2e.

## Допоміжні засоби `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

Пакет для тестування надає допоміжні засоби рівня контейнера під підшляхом **`@omnitron-dev/testing/titan`** (запис `"./titan"` у карті `exports` пакета). Вони **не** експортуються з кореня пакета — завжди імпортуйте їх із цього підшляху:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Вони обгортають `TestContainer` (підклас `Container`), а не запущений `Application`. Використовуйте їх, коли вам потрібне точкове мокування, шпигування та запис взаємодій без підняття повного життєвого циклу.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` повертає `TestModule` (`createTestModule` у `packages/testing/src/titan/test-module.ts`). Його параметри (`TestModuleOptions`, той самий файл, рядки 11–21):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

`mocks` тут є каналом перевизначення — кожен запис реєструє `{ useValue: mock }` для свого токена (із можливістю обгортання у шпигун). `TestModule` також надає плинний (fluent) API:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

Довідник методів (`TestModuleBuilder.mock`–159):

| Метод | Дія |
| ------ | ------ |
| `mock(token, mock, spy?)` | Реєструє `mock` як значення токена; за потреби обгортає його методи у шпигуни. |
| `stub(token, partial)` | Реєструє часткову реалізацію. |
| `override(token)` | Повертає `{ useValue, useClass, useFactory }` — оберіть один варіант. |
| `spy(token, method)` | Встановлює шпигун на метод уже зареєстрованого екземпляра. |
| `get(token)` | Отримує залежність із тестового контейнера. |
| `resetMocks()` / `clearMocks()` / `restore()` | Керування життєвим циклом моків. |
| `cleanup()` | Зупиняє застосунок (якщо було викликано `createApplication()`) і відновлює контейнер. |

> `TestModule.createApplication()` створює `Application` і приєднує тестовий контейнер, але **не викликає `start()`** — він призначений для тестів розв'язання залежностей у контейнері, а не для тестів життєвого циклу. Щоб перевірити реальний життєвий цикл (`onStart`, порядок модулів, хуки), ініціалізуйте застосунок через `new Application({ processHandlers: false, disableGracefulShutdown: true })` + `app.registerModule(...)` + `app.register(..., { override: true })` (або тестовий модуль у `Application.create`) і викличте `app.start()` самостійно (див. [Інтеграція](./integration.md)).

### `MockProvider` і `createMockProvider` {#mockprovider-and-createmockprovider}

Два окремі допоміжні засоби (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (рядки 112–126) — обгортає звичайний об'єкт так, що кожна функція стає `vi.fn()`. Передайте створений екземпляр безпосередньо у провайдер `useValue`:

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(MAILER, { useValue: mailer }, { override: true });
await app.start();

// `mailer.send` is a vi.fn — assert on it directly:
expect(mailer.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'ada@x.com' }));
```

**`createMockProvider(config)`** (рядки 95–97) — створює `MockProviderDI` з об'єкта конфігурації (`MockProviderConfig`, рядки 9–15: `{ token, value?, factory?, spy?, autoMock? }`). Викличте `.getProvider()`, щоб отримати визначення провайдера Nexus:

```typescript
import { createMockProvider } from '@omnitron-dev/testing/titan';

const dbMock = createMockProvider({
  token: DATABASE,
  value: new FakeDatabase(),
});

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.register(DATABASE, dbMock.getProvider(), { override: true }); // → { useValue: ... }
await app.start();
```

Із `autoMock: true` (і без `value`/`factory`) провайдер є проксі, який ліниво повертає `vi.fn()` для кожної властивості, до якої звертаються, — зручно для залежності, яку потрібно задовольнити, але яка ніколи не викликається.

## Перевизначення на рівні модуля {#module-level-overrides}

Іноді потрібно перевизначити цілий *модуль*, а не окремий провайдер. Оголосіть тестовий варіант та імпортуйте його замість справжнього:

```typescript
@Module({
  providers: [{ provide: Database, useClass: FakeDatabase }],
  exports:   [Database],
})
class FakeDatabaseModule {}

@Module({
  imports: [
    FakeDatabaseModule,   // instead of DatabaseModule
    UsersModule,
    OrdersModule,
  ],
})
class TestAppModule {}

const app = await Application.create(TestAppModule, {
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Це зручно для заміни інфраструктури (бази даних, Redis, файлового сховища) на придатні для тестів реалізації в багатьох тестах одразу. Зверніть увагу, що тут використовується форма декоратора модуля `{ provide, useClass }`, яка відрізняється від форми кортежів `create({ providers: [[token, def]] })`.

## Шпигування без заміни {#spying-without-replacing}

Іноді потрібно спостерігати за викликами без зміни поведінки:

```typescript
import { vi } from 'vitest';
import { LOGGER_TOKEN } from '@omnitron-dev/titan/module/logger';

// Resolve LOGGER_TOKEN (`ILogger`) — LoggerModule does not register the
// LoggerService class token, and LoggerService itself has no `.info()` method.
const real = app.resolve(LOGGER_TOKEN);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith(expect.objectContaining({ port: 3000 }), 'ready');
```

Шпигун обгортає реалізацію, не замінюючи її. Допоміжний метод `TestModule.spy(token, method)` робить те саме щодо тестового контейнера.

## Патерн «два реальні, один фейковий» {#the-two-real-one-fake-pattern}

Поширена конфігурація для інтеграційних тестів — реальний логер, реальна конфігурація, фейкова база даних, реальні сервіси (коли `UsersModule` сам не реєструє `Database`, `providers` передає її безпосередньо):

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Дозволяє виявляти помилки зв'язування без витрат на реальну базу даних.

## Антипатерни {#anti-patterns}

- **Надмірне перевизначення.** Тест, у якому замоковано кожен провайдер, перевіряє сам тест, а не код. Перевизначайте лише те, що вам потрібно контролювати.
- **Спільні змінні фейки між тестами.** Два тести, які спільно використовують один `FakeDatabase`, бачать дані один одного. Використовуйте свіжий фейк для кожного тесту або викликайте `reset()` у `beforeEach`.
- **Тестування фреймворку.** Відповідальність «чи розв'язує контейнер провайдери?» належить фреймворку. Тестуйте власний код; довіряйте фреймворку.
