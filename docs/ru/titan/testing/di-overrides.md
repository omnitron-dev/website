---
sidebar_position: 2
id: "ru/titan/testing/di-overrides"
slug: "/ru/docs/titan/testing/di-overrides"
title: "Переопределения в DI"
description: "Замена провайдеров для тестов — фейки, стабы, реализации в памяти."
locale: "ru"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "5f35420691cd7f9b"
---

# Переопределения в DI {#di-overrides}

Центральная роль контейнера упрощает тестирование: замените любой провайдер тестовым дублёром, и каждый потребитель получит этот дублёр без изменений в коде. Эта страница представляет собой справочник по тому, *как* подменять провайдер в тесте Titan — на уровне контейнера, на уровне `Application.create` и с помощью вспомогательных средств `@omnitron-dev/testing/titan`.

## Как работает переопределение {#how-overriding-works}

Контейнер Nexus индексирует регистрации по токену и **отклоняет дублирующие регистрации по умолчанию** (`DuplicateRegistrationError`), если вы не передадите `{ override: true }`. Поэтому переопределение требует либо регистрации с `{ override: true }` до того, как зависимый синглтон будет разрешён, либо замены модуля, который регистрирует токен.

Определение провайдера имеет стандартную форму Nexus (один из вариантов: `useClass`, `useValue`, `useFactory`, `useToken` или голый конструктор — см. `Provider` в `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Чтобы заменить существующую регистрацию в контейнере или `Application`, передайте `{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` предоставляет тот же интерфейс через `app.register(token, provider, { override: true })`.

## Переопределение в `Application` и через `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` добавляет провайдеры — она НЕ переопределяет токены модулей"}
`Application.create({ modules: [AppModule], providers: [...] })` регистрирует каждый
кортеж `[token, providerDefinition]` **без `{ override: true }`**
(`packages/titan/src/application/application.ts`). Если `AppModule` (или любой
импортированный модуль) уже зарегистрировал `Database`, передача
`providers: [[Database, { useClass: FakeDatabase }]]` выбросит
`DuplicateRegistrationError`.
:::

Чтобы переопределить в интеграционном тесте провайдер, который модуль уже регистрирует, используйте один из следующих трёх подходов:

1. **Вызов `app.container.register(..., { override: true })` до запуска** на `new Application(...)` (используйте `app.container` при прямой регистрации токенов классов, так как `Application.register` / `Application.resolve` требуют `Token<T>`):

```typescript
import { Application } from '@omnitron-dev/titan';

const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
await app.start();
```

2. **Тестовая замена на уровне модуля** (`FakeDatabaseModule`, импортируемый модулем `TestAppModule` вместо `DatabaseModule` и передаваемый в `Application.create(TestAppModule, ...)` — см. [Переопределения на уровне модулей](#module-level-overrides) ниже).
3. **`createTestModule(...)`** из `@omnitron-dev/testing/titan` (для тестов на уровне контейнера с `.override(token).useClass(...)` / `.mock(...)` — см. ниже).

Используйте `Application.create({ modules: [UsersModule], providers: [[token, def]] })`, когда предоставляете **незарегистрированные** корневые зависимости (токены, которые `UsersModule` ожидает, но сам не регистрирует):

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

После регистрации всех модулей и провайдеров `Application.create()` вызывает `container.eagerlyInitialize()`, поэтому синглтон-провайдеры — включая ваши фейки — создаются до завершения `create()`.

## Фейк, мок и стаб {#fake-vs-mock-vs-stub}

Три подхода — и все допустимы:

- **Фейк (Fake)** — рабочая реализация на базе более простого хранилища (база данных в памяти, кеш в памяти). Лучше всего подходит для интеграционных тестов связывания компонентов.
- **Мок (Mock)** — программируемый дублёр, который записывает вызовы и возвращает настроенные ответы (`vi.fn()`). Лучше всего подходит для модульных тестов бизнес-логики.
- **Стаб (Stub)** — жёстко заданный ответ без программирования поведения.

## Канонический фейк {#a-canonical-fake}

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

Подключите его с `{ override: true }` перед `start()`, а затем сбрасывайте в `beforeEach`:

```typescript
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(AppModule);
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();

beforeEach(() => {
  (app.container.resolve(Database) as FakeDatabase).reset();
});
```

Один и тот же фейк работает на любом уровне тестирования — модульном, интеграционном и e2e.

## Вспомогательные средства `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

Пакет тестирования поставляет вспомогательные средства уровня контейнера в подпути **`@omnitron-dev/testing/titan`** (запись `"./titan"` в карте `exports` пакета). Они **не** экспортируются из корня пакета — всегда импортируйте их из этого подпути:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Они оборачивают `TestContainer` (подкласс `Container`), а не запущенный экземпляр `Application`. Используйте их, когда вам нужно точечное мокирование, шпионаж и запись взаимодействий без поднятия полного жизненного цикла.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` возвращает `TestModule` (`createTestModule` в `packages/testing/src/titan/test-module.ts`). Его параметры (`TestModuleOptions`, тот же файл, строки 11–21):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

Только `.override(token).useValue/useClass/useFactory` передаёт `{ override: true }` под капотом. `options.mocks`, `.mock()` и `.stub()` регистрируют **без** `{ override: true }` — используйте их для незарегистрированных токенов (передача уже зарегистрированного токена выбросит `DuplicateRegistrationError`; используйте `.override()` для замены существующей регистрации). Обратите также внимание, что `.stub()` оборачивает свойства, не являющиеся функциями, в `vi.fn(() => value)`:

```typescript
import { createTestModule } from '@omnitron-dev/testing/titan';

const harness = createTestModule({
  providers: [[USERS_SERVICE, { useClass: UsersService }]],
  mocks:     [{ token: DATABASE, mock: new FakeDatabase() }],
});

// Fluent overrides & mocks (each returns `this`):
harness
  .override(CLOCK).useValue({ now: () => 0 })
  .mock(MAILER, { send: vi.fn() }, /* spy */ true)
  .stub(FEATURE_FLAGS, { isEnabled: () => true });

const users = harness.get(USERS_SERVICE);  // resolves from the test container
```

Справочник методов (`TestModule`):

| Метод | Действие |
| ------ | ------ |
| `mock(token, mock, spy?)` | Регистрирует `mock` как значение незарегистрированного токена (без `{ override: true }`); при необходимости оборачивает его методы в шпионы. |
| `stub(token, partial)` | Регистрирует частичную реализацию для незарегистрированного токена (оборачивает свойства, не являющиеся функциями, в `vi.fn(() => value)`). |
| `override(token)` | Возвращает `{ useValue, useClass, useFactory }` с `{ override: true }` — заменяет существующие регистрации. |
| `spy(token, method)` | Устанавливает шпион на метод уже зарегистрированного экземпляра. |
| `get(token)` | Разрешает зависимость из тестового контейнера. |
| `resetMocks()` / `clearMocks()` / `restore()` | Управление жизненным циклом моков. |
| `cleanup()` | Очищает и восстанавливает тестовый контейнер. |

> **Предупреждение (`v0.4.51`):** `TestModule.createApplication()` выбрасывает `TypeError`, так как пытается присвоить значение свойству `Application.container`, у которого есть только геттер. Используйте `harness.get(token)` для тестов уровня контейнера или создавайте `new Application({ processHandlers: false, disableGracefulShutdown: true })` + `app.registerModule(...)` + `app.container.register(..., { override: true })` + `await app.start()` (или тестовый модуль в `Application.create`) для тестов полного жизненного цикла (см. [Интеграция](./integration.md)).

### `MockProvider` и `createMockProvider` {#mockprovider-and-createmockprovider}

Два отдельных вспомогательных средства (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (строки 112–126) — оборачивает обычный объект так, чтобы каждая функция стала `vi.fn()`. Передайте полученный экземпляр напрямую в провайдер `useValue`:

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

**`createMockProvider(config)`** (строки 95–97) — создаёт `MockProviderDI` из объекта конфигурации (`MockProviderConfig`, строки 9–15: `{ token, value?, factory?, spy?, autoMock? }`). Вызовите `.getProvider()`, чтобы получить определение провайдера Nexus:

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

При `autoMock: true` (и отсутствии `value`/`factory`) провайдер представляет собой прокси, который лениво возвращает `vi.fn()` для каждого запрашиваемого свойства — удобно для зависимости, которую необходимо удовлетворить, но которая никогда не вызывается.

## Переопределения на уровне модулей {#module-level-overrides}

Иногда нужно переопределить целый *модуль*, а не один провайдер. Определите тестовый вариант и импортируйте его вместо настоящего:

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

Это удобно для подмены инфраструктуры (базы данных, Redis, файлового хранилища) на удобные для тестов реализации сразу во множестве тестов. Обратите внимание, что здесь используется форма декоратора модуля `{ provide, useClass }`, отличная от формы кортежей `create({ providers: [[token, def]] })`.

## Шпионаж без замены {#spying-without-replacing}

Иногда нужно наблюдать за вызовами, не меняя поведение:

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

Шпион оборачивает реализацию, а не заменяет её. Вспомогательный метод `TestModule.spy(token, method)` делает то же самое для тестового контейнера.

## Паттерн «два настоящих, один фейк» {#the-two-real-one-fake-pattern}

Типичная настройка для интеграционного теста — настоящий логгер, настоящая конфигурация, фейковая база данных, настоящие сервисы (когда `UsersModule` сам не регистрирует `Database`, параметр `providers` предоставляет её напрямую):

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Позволяет отлавливать ошибки связывания без затрат на настоящую базу данных.

## Антипаттерны {#anti-patterns}

- **Чрезмерное переопределение.** Тест, в котором замокан каждый провайдер, тестирует сам тест, а не код. Переопределяйте только то, чем вам нужно управлять.
- **Изменяемые общие фейки между тестами.** Два теста, разделяющие один экземпляр `FakeDatabase`, видят данные друг друга. Используйте свежий фейк для каждого теста или вызывайте `reset()` в `beforeEach`.
- **Тестирование фреймворка.** Вопрос «разрешает ли контейнер провайдеры?» — это задача фреймворка. Тестируйте свой код и доверяйте фреймворку.
