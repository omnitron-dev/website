---
sidebar_position: 2
id: "uk/titan/testing/di-overrides"
slug: "/uk/docs/titan/testing/di-overrides"
title: "Перевизначення DI"
description: "Заміна провайдерів для тестів — фейки, заглушки та реалізації в пам'яті."
locale: "uk"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "55f8d9f003ac8e05"
---

# Перевизначення DI {#di-overrides}

Центральна роль контейнера робить тестування простим: замініть будь-який провайдер на тестовий двійник, і кожен споживач отримає цей двійник без жодних змін у коді. Ця сторінка є довідником про те, *як* замінити провайдер у тесті Titan — на рівні контейнера, на рівні `Application.create` та за допомогою допоміжних засобів `@omnitron-dev/testing/titan`.

## Як працює перевизначення {#how-overriding-works}

Контейнер Nexus індексує реєстрації за токеном, і **перемагає остання реєстрація для токена**. Отже, перевизначення — це просто повторна реєстрація токена з іншим визначенням провайдера після того, як початкова реєстрація вже відбулася.

Визначення провайдера має стандартну форму Nexus (один із варіантів `useClass`, `useValue`, `useFactory`, `useToken` або безпосередній конструктор — див. `Provider` у `Provider` в `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Щоб примусово перезаписати існуючу реєстрацію, передайте `{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` надає такий самий інтерфейс у вигляді `app.register(token, provider, { override: true })`.

## Перевизначення через `Application.create` {#overriding-through-applicationcreate}

Коли ви запускаєте повноцінний застосунок для інтеграційного тесту, передайте опцію `providers` — масив **кортежів** `[token, providerDefinition]`:

```typescript
import { Application } from '@omnitron-dev/titan';

const app = await Application.create({
  modules:   [AppModule],
  providers: [
    [Database, { useClass: FakeDatabase }],
    [REDIS,    { useValue: fakeRedis     }],
  ],
  disableGracefulShutdown: true,
});
```

Структура `providers` визначена типом `CreateOptions` у `IModuleOptions.imports` в `packages/titan/src/application/application.ts`:

```typescript
providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
```

`create()` реєструє їх у контейнері **після** підключення модулів (`Application.create`–288 — модулі в рядках 269–274, `providers` одразу після них), тому визначення з кожного кортежу перекриває те, що модуль оголосив для того самого токена. Окремої опції `overrides` немає — механізмом перевизначення виступає саме `providers`.

Визначення провайдера в кожному кортежі використовує стандартну форму Nexus:

```typescript
providers: [
  [Database, { useClass: FakeDatabase }],          // construct a fake
  [Clock,    { useValue: { now: () => 0 } }],       // pin a value
  [Cache,    { useFactory: () => new MapCache() }], // build per resolution
]
```

Після реєстрації всіх модулів і провайдерів `create()` викликає `container.eagerlyInitialize()` (`Application.create`), тому синглтон-провайдери — включно з вашими фейками — створюються до того, як завершиться проміс `create()`.

## Фейк, мок і заглушка {#fake-vs-mock-vs-stub}

Три підходи, і всі коректні:

- **Fake (фейк)** — робоча реалізація на базі простішого сховища (база даних у пам'яті, кеш у пам'яті). Найкраще підходить для інтеграційних тестів зв'язування компонентів.
- **Mock (мок)** — програмований двійник, який записує виклики та повертає налаштовані відповіді (`vi.fn()`). Найкраще підходить для модульних тестів бізнес-логіки.
- **Stub (заглушка)** — жорстко закодована відповідь без можливості програмування.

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

Підключіть його через `providers`, а потім скидайте стан у `beforeEach`:

```typescript
const app = await Application.create({
  modules:   [AppModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
await app.start();

beforeEach(() => {
  (app.resolve(Database) as FakeDatabase).reset();
});
```

Той самий фейк працює на всіх рівнях тестування — модульному, інтеграційному та e2e.

## Допоміжні засоби `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

Пакет тестування постачає допоміжні засоби рівня контейнера під підшляхом **`@omnitron-dev/testing/titan`** (запис `"./titan"` у карті `exports` пакета). Вони **не** експортуються з кореня пакета — завжди імпортуйте їх із підшляху:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Вони обгортають `TestContainer` (підклас `Container`), а не запущений `Application`. Використовуйте їх, коли потрібне точкове мокування, шпигування (spying) та запис взаємодій без підняття повного життєвого циклу.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` повертає `TestModule` (`createTestModule` у `packages/testing/src/titan/test-module.ts`). Його опції (`TestModuleOptions`, той самий файл, рядки 11–21):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

`mocks` тут виступає каналом перевизначення — кожен запис реєструє `{ useValue: mock }` для свого токена (з опціональною обгорткою spy). `TestModule` також надає ланцюжковий (fluent) API:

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
| `mock(token, mock, spy?)` | Реєструє `mock` як значення токена; опціонально обгортає його методи в spy. |
| `stub(token, partial)` | Реєструє часткову реалізацію. |
| `override(token)` | Повертає `{ useValue, useClass, useFactory }` — оберіть один варіант. |
| `spy(token, method)` | Встановлює spy на метод уже зареєстрованого екземпляра. |
| `get(token)` | Отримує залежність із тестового контейнера. |
| `resetMocks()` / `clearMocks()` / `restore()` | Керування життєвим циклом моків. |
| `cleanup()` | Зупиняє застосунок (якщо викликався `createApplication()`) і відновлює контейнер. |

> `TestModule.createApplication()` створює екземпляр `Application` і приєднує тестовий контейнер, але **не викликає `start()`** — цей метод призначений для тестів розв'язання залежностей у контейнері, а не для тестів життєвого циклу. Щоб перевірити реальний життєвий цикл (`onStart`, порядок модулів, хуки), запустіть застосунок через `Application.create({ ..., providers: [...] })` і викличте `app.start()` самостійно (див. [Інтеграція](./integration.md)).

### `MockProvider` та `createMockProvider` {#mockprovider-and-createmockprovider}

Два окремі допоміжні засоби (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (рядки 112–126) — обгортає звичайний об'єкт так, щоб кожна функція стала `vi.fn()`. Передавайте екземпляр безпосередньо у провайдер `useValue`:

```typescript
import { MockProvider } from '@omnitron-dev/testing/titan';

const mailer = new MockProvider({
  send:  async () => ({ id: 'msg_1' }),
  flush: () => {},
});

const app = await Application.create({
  modules:   [AppModule],
  providers: [[MAILER, { useValue: mailer }]],
  disableGracefulShutdown: true,
});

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

const app = await Application.create({
  modules:   [AppModule],
  providers: [[DATABASE, dbMock.getProvider()]],  // → { useValue: ... }
  disableGracefulShutdown: true,
});
```

З параметром `autoMock: true` (і без `value`/`factory`) провайдер стає проксі-об'єктом, який ліниво повертає `vi.fn()` для кожної властивості, до якої відбувається звернення — зручно для залежності, яку потрібно задовольнити, але яка ніколи не викликається.

## Перевизначення на рівні модуля {#module-level-overrides}

Іноді потрібно перевизначити цілий *модуль*, а не окремий провайдер. Оголосіть тестовий варіант модуля та імпортуйте його замість справжнього:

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
  disableGracefulShutdown: true,
});
```

Це корисно для підміни інфраструктури (база даних, redis, файлове сховище) на зручні для тестування реалізації в багатьох тестах. Зверніть увагу, що тут використовується форма декоратора модуля `{ provide, useClass }`, яка відрізняється від форми кортежів `create({ providers: [[token, def]] })`.

## Шпигування без заміни {#spying-without-replacing}

Іноді потрібно спостерігати за викликами без зміни поведінки:

```typescript
import { vi } from 'vitest';

const real = app.resolve(LoggerService);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith('ready', expect.objectContaining({ port: 3000 }));
```

Spy обгортає реалізацію, а не замінює її. Допоміжний метод `TestModule.spy(token, method)` робить те саме для тестового контейнера.

## Патерн «два реальні, один фейковий» {#the-two-real-one-fake-pattern}

Типова інтеграційна конфігурація — реальний логер, реальна конфігурація, фейкова база даних, реальні сервіси:

```typescript
const app = await Application.create({
  modules:   [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
```

Дозволяє виявляти помилки зв'язування залежностей без витрат на справжню базу даних.

## Антипатерни {#anti-patterns}

- **Надмірне перевизначення.** Тест, у якому змоковано кожен провайдер, тестує сам тест, а не код. Перевизначайте лише те, що вам потрібно контролювати.
- **Змінювані спільні фейки між тестами.** Два тести, які спільно використовують один `FakeDatabase`, бачать дані одне одного. Використовуйте свіжий фейк для кожного тесту або викликайте `reset()` у `beforeEach`.
- **Тестування фреймворку.** Питання «чи розв'язує контейнер провайдери?» — це зона відповідальності фреймворку. Тестуйте власний код; довіряйте фреймворку.
