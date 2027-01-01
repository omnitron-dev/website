---
sidebar_position: 2
id: "ru/titan/testing/di-overrides"
slug: "/ru/docs/titan/testing/di-overrides"
title: "Переопределения DI"
description: "Подмена провайдеров для тестов: фейки, стабы и реализации в памяти."
locale: "ru"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "0ed812e86453ad11"
---

# Переопределения DI {#di-overrides}

Центральная роль контейнера упрощает тестирование: достаточно заменить любой провайдер на тестовый двойник, и все потребители будут получать его без каких-либо изменений в коде. На этой странице описаны способы подмены провайдера в тестах Titan — на уровне контейнера, на уровне `Application.create` и с помощью хелперов из `@omnitron-dev/testing/titan`.

## Как работает переопределение {#how-overriding-works}

Контейнер Nexus индексирует регистрации по токену и **по умолчанию отклоняет дублирующиеся регистрации** (`DuplicateRegistrationError`), если не передать `{ override: true }`. Таким образом, для переопределения необходимо либо выполнить регистрацию с `{ override: true }` до разрешения зависимого синглтона, либо заменить сам модуль, который регистрирует токен.

Определение провайдера имеет стандартную форму Nexus (одно из `useClass`, `useValue`, `useFactory`, `useToken` или конструктор напрямую — см. `Provider` в `packages/titan/src/nexus/types.ts`):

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

`Application` предоставляет аналогичный метод: `app.register(token, provider, { override: true })`.

## Переопределение через `Application` vs `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` добавляет провайдеры — он НЕ переопределяет токены модулей"}
`Application.create({ modules: [AppModule], providers: [...] })` регистрирует каждый кортеж `[token, providerDefinition]` **без `{ override: true }`** (`packages/titan/src/application/application.ts`). Если `AppModule` (или любой импортированный модуль) уже зарегистрировал `Database`, передача `providers: [[Database, { useClass: FakeDatabase }]]` вызовет `DuplicateRegistrationError`.
:::

Чтобы переопределить в интеграционном тесте провайдер, который уже зарегистрирован модулем, используйте один из трёх подходов:

1. **Вызов `app.register(..., { override: true })` до запуска** на экземпляре `new Application(...)`:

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

2. **Подмена на уровне модуля** (`FakeDatabaseModule`, импортированный в `TestAppModule` вместо `DatabaseModule` и переданный в `Application.create(TestAppModule, ...)` — см. [Переопределения на уровне модуля](#module-level-overrides) ниже).
3. **`createTestModule(...)`** из `@omnitron-dev/testing/titan` (для тестов на уровне контейнера с `.override(token).useClass(...)` / `.mock(...)` — см. ниже).

Используйте `Application.create({ modules: [UsersModule], providers: [[token, def]] })`, когда нужно передать **незарегистрированные** зависимости корневого уровня (токены, которые `UsersModule` ожидает, но сам не регистрирует):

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

После регистрации всех модулей и провайдеров `Application.create()` вызывает `container.eagerlyInitialize()`, поэтому синглтон-провайдеры — включая ваши фейки — создаются ещё до завершения `create()`.

## Фейк, мок и стаб {#fake-vs-mock-vs-stub}

Существует три подхода, и все они применимы:

- **Фейк (Fake)** — рабочая реализация на базе более простого хранилища (база данных в памяти, кеш в памяти). Лучше всего подходит для интеграционного тестирования связывания компонентов.
- **Мок (Mock)** — программируемый двойник, который записывает вызовы и возвращает настроенные ответы (`vi.fn()`). Лучше всего подходит для модульных тестов бизнес-логики.
- **Стаб (Stub)** — жёстко заданный ответ без какой-либо настройки.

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

Подключите его с `{ override: true }` до вызова `start()`, а затем сбрасывайте состояние в `beforeEach`:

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

Один и тот же фейк работает на всех уровнях тестирования — в модульных, интеграционных и сквозных (e2e) тестах.

## Хелперы `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

Пакет для тестирования предоставляет хелперы уровня контейнера через подпуть **`@omnitron-dev/testing/titan`** (запись `"./titan"` в секции `exports` пакета). Они **не** экспортируются из корня пакета — всегда импортируйте их из этого подпути:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Эти хелперы оборачивают `TestContainer` (подкласс `Container`), а не запущенное приложение `Application`. Используйте их, когда вам нужен точечный мокинг, шпионаж и запись взаимодействий без поднятия полного жизненного цикла.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` возвращает `TestModule` (`createTestModule` в `packages/testing/src/titan/test-module.ts`). Доступные опции (`TestModuleOptions`, тот же файл, строки 11–21):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

Поле `mocks` выступает здесь каналом переопределения — каждая запись регистрирует `{ useValue: mock }` для своего токена (с опциональной обёрткой в шпионы). `TestModule` также предоставляет текучий (fluent) API:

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

Справочник методов (`TestModuleBuilder.mock`–159):

| Метод | Эффект |
| ------ | ------ |
| `mock(token, mock, spy?)` | Регистрирует `mock` как значение токена; опционально оборачивает его методы в шпионы. |
| `stub(token, partial)` | Регистрирует частичную реализацию. |
| `override(token)` | Возвращает `{ useValue, useClass, useFactory }` — выберите один из вариантов. |
| `spy(token, method)` | Устанавливает шпион на метод уже зарегистрированного экземпляра. |
| `get(token)` | Разрешает зависимость из тестового контейнера. |
| `resetMocks()` / `clearMocks()` / `restore()` | Управление жизненным циклом моков. |
| `cleanup()` | Останавливает приложение (если вызывался `createApplication()`) и восстанавливает контейнер. |

> `TestModule.createApplication()` создаёт экземпляр `Application` и
> подключает к нему тестовый контейнер, но **не вызывает `start()`** — этот метод
> предназначен для проверки разрешения зависимостей в контейнере, а не для тестирования жизненного цикла. Чтобы проверить
> реальный жизненный цикл (`onStart`, порядок инициализации модулей, хуки), запустите приложение через
> `new Application({ processHandlers: false, disableGracefulShutdown: true })`
> + `app.registerModule(...)` + `app.register(..., { override: true })` (или через
> тестовый модуль в `Application.create`) и вызовите `app.start()` вручную (см.
> [Интеграционное тестирование](./integration.md)).

### `MockProvider` и `createMockProvider` {#mockprovider-and-createmockprovider}

Два разных хелпера (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (строки 112–126) — оборачивает обычный объект так, что каждая функция становится `vi.fn()`. Полученный экземпляр можно сразу передать в провайдер `useValue`:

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

При `autoMock: true` (и без `value`/`factory`) провайдер представляет собой прокси, который лениво возвращает `vi.fn()` для каждого запрашиваемого свойства — удобно для зависимостей, которые необходимо предоставить, но методы которых никогда не вызываются.

## Переопределения на уровне модуля {#module-level-overrides}

Иногда требуется переопределить целый *модуль*, а не отдельный провайдер. Определите тестовый вариант и импортируйте его вместо настоящего:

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

Это удобно для замены инфраструктурных компонентов (базы данных, Redis, файлового хранилища) на дружественные к тестам реализации сразу во множестве тестов. Обратите внимание, что здесь используется форма декоратора модуля `{ provide, useClass }`, в отличие от кортежей в `create({ providers: [[token, def]] })`.

## Шпионаж без замены {#spying-without-replacing}

Иногда нужно просто наблюдать за вызовами, не меняя поведение:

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

Шпион оборачивает реализацию, а не заменяет её. Хелпер `TestModule.spy(token, method)` делает то же самое в тестовом контейнере.

## Паттерн «два настоящих, один фейк» {#the-two-real-one-fake-pattern}

Распространённая схема интеграционной настройки — настоящий логгер, настоящая конфигурация, фейковая база данных и настоящие сервисы (когда `UsersModule` не регистрирует `Database` сам, `providers` передаёт его напрямую):

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

Такой подход выявляет ошибки связывания без необходимости поднимать настоящую базу данных.

## Антипаттерны {#anti-patterns}

- **Чрезмерное переопределение.** Тест, в котором замокан каждый провайдер, проверяет сам тест, а не ваш код. Переопределяйте только то, чем действительно нужно управлять.
- **Общие изменяемые фейки между тестами.** Два теста, использующие один и тот же экземпляр `FakeDatabase`, будут видеть данные друг друга. Создавайте свежий фейк для каждого теста или вызывайте `reset()` в `beforeEach`.
- **Тестирование фреймворка.** Вопрос «разрешает ли контейнер провайдеры?» — зона ответственности фреймворка. Тестируйте свой код и доверяйте фреймворку.
