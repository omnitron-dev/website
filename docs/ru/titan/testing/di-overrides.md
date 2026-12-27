---
sidebar_position: 2
id: "ru/titan/testing/di-overrides"
slug: "/ru/docs/titan/testing/di-overrides"
title: "Переопределение в DI"
description: "Замена провайдеров для тестов — фейки, стабы и реализации в памяти."
locale: "ru"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "55f8d9f003ac8e05"
---

# Переопределение в DI {#di-overrides}

Центральная роль контейнера упрощает тестирование: замените любой провайдер тестовым дублёром, и каждый потребитель получит этот дублёр без изменений в коде. Эта страница служит справочником о том, *как* подменять провайдеры в тестах Titan — на уровне контейнера, на уровне `Application.create` и с помощью вспомогательных утилит `@omnitron-dev/testing/titan`.

## Как работает переопределение {#how-overriding-works}

Контейнер Nexus индексирует регистрации по токену, и **побеждает последняя регистрация для токена**. Таким образом, переопределение — это просто повторная регистрация токена с другим определением провайдера после того, как исходная регистрация уже выполнена.

Определение провайдера имеет стандартную форму Nexus (один из вариантов `useClass`, `useValue`, `useFactory`, `useToken` или просто конструктор — см. `Provider` в `Provider` в `packages/titan/src/nexus/types.ts`):

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

Чтобы принудительно выполнить повторную регистрацию поверх существующей, передайте `{ override: true }`:

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` предоставляет тот же интерфейс в виде `app.register(token, provider, { override: true })`.

## Переопределение через `Application.create` {#overriding-through-applicationcreate}

Когда вы запускаете полное приложение для интеграционного теста, передайте параметр `providers` — массив **кортежей** `[token, providerDefinition]`:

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

Структура `providers` определяется типом `CreateOptions` в `IModuleOptions.imports` в `packages/titan/src/application/application.ts`:

```typescript
providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
```

`create()` регистрирует их в контейнере **после** связывания модулей (`Application.create`–288 — модули на строках 269–274, `providers` сразу после), поэтому определение в каждом кортеже перекрывает всё, что модуль объявил для того же токена. Отдельного параметра `overrides` нет — механизмом переопределения служит сам `providers`.

Определение провайдера в каждом кортеже использует стандартную форму Nexus:

```typescript
providers: [
  [Database, { useClass: FakeDatabase }],          // construct a fake
  [Clock,    { useValue: { now: () => 0 } }],       // pin a value
  [Cache,    { useFactory: () => new MapCache() }], // build per resolution
]
```

После регистрации всех модулей и провайдеров `create()` вызывает `container.eagerlyInitialize()` (`Application.create`), поэтому синглтон-провайдеры — включая ваши фейки — создаются ещё до того, как завершится `create()`.

## Фейк, мок и стаб {#fake-vs-mock-vs-stub}

Три подхода, и все они допустимы:

- **Фейк (fake)** — рабочая реализация на базе более простого хранилища (база данных в памяти, кэш в памяти). Лучше всего подходит для интеграционных тестов связывания.
- **Мок (mock)** — программируемый дублёр, который записывает вызовы и возвращает настроенные ответы (`vi.fn()`). Лучше всего подходит для модульных тестов бизнес-логики.
- **Стаб (stub)** — жёстко заданный ответ без какой-либо настройки.

## Канонический пример фейка {#a-canonical-fake}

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

Подключите его через `providers`, а затем сбрасывайте в `beforeEach`:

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

Один и тот же фейк работает на всех уровнях тестирования — модульном, интеграционном и e2e.

## Вспомогательные утилиты `@omnitron-dev/testing/titan` {#the-omnitron-devtestingtitan-helpers}

Пакет для тестирования поставляет вспомогательные утилиты уровня контейнера по подпути **`@omnitron-dev/testing/titan`** (запись `"./titan"` в карте `exports` пакета). Они **не** экспортируются из корня пакета — всегда импортируйте их из этого подпути:

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

Эти утилиты оборачивают `TestContainer` (подкласс `Container`), а не запущенный экземпляр `Application`. Используйте их, когда вам нужны точечное мокирование, шпионаж и запись взаимодействий без развёртывания полного жизненного цикла.

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` возвращает `TestModule` (`createTestModule` в `packages/testing/src/titan/test-module.ts`). Его параметры (`TestModuleOptions`, строки 11–21 того же файла):

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

Каналом переопределения здесь выступает `mocks` — каждая запись регистрирует `{ useValue: mock }` для своего токена (с опциональной обёрткой в шпион). `TestModule` также предоставляет текучий (fluent) API:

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

| Метод | Действие |
| ------ | ------ |
| `mock(token, mock, spy?)` | Регистрирует `mock` как значение токена; опционально оборачивает его методы в шпионов. |
| `stub(token, partial)` | Регистрирует частичную реализацию. |
| `override(token)` | Возвращает `{ useValue, useClass, useFactory }` — выберите нужный вариант. |
| `spy(token, method)` | Устанавливает шпион на метод уже зарегистрированного экземпляра. |
| `get(token)` | Разрешает зависимость из тестового контейнера. |
| `resetMocks()` / `clearMocks()` / `restore()` | Управление жизненным циклом моков. |
| `cleanup()` | Останавливает приложение (если вызывался `createApplication()`) и восстанавливает контейнер. |

> `TestModule.createApplication()` создаёт `Application` и подключает к нему тестовый контейнер, но **не вызывает `start()`** — этот метод предназначен для тестов разрешения зависимостей в контейнере, а не для тестов жизненного цикла. Чтобы проверить реальный жизненный цикл (`onStart`, порядок модулей, хуки), запустите приложение через `Application.create({ ..., providers: [...] })` и вызовите `app.start()` самостоятельно (см. [Интеграционное тестирование](./integration.md)).

### `MockProvider` и `createMockProvider` {#mockprovider-and-createmockprovider}

Две отдельные вспомогательные утилиты (`packages/testing/src/titan/nexus/mock-provider.ts`):

**`MockProvider`** (строки 112–126) — оборачивает обычный объект так, чтобы каждая функция стала `vi.fn()`. Передайте полученный экземпляр напрямую в провайдер `useValue`:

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

**`createMockProvider(config)`** (строки 95–97) — создаёт `MockProviderDI` из объекта конфигурации (`MockProviderConfig`, строки 9–15: `{ token, value?, factory?, spy?, autoMock? }`). Вызовите `.getProvider()`, чтобы получить определение провайдера Nexus:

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

При `autoMock: true` (и отсутствии `value`/`factory`) провайдер представляет собой прокси, который лениво возвращает `vi.fn()` для каждого запрашиваемого свойства — это удобно для зависимости, которую необходимо удовлетворить, но вызовы которой не выполняются.

## Переопределения на уровне модуля {#module-level-overrides}

Иногда требуется переопределить целый *модуль*, а не отдельный провайдер. Определите тестовый вариант модуля и импортируйте его вместо настоящего:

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

Это полезно для замены инфраструктуры (базы данных, Redis, файлового хранилища) на удобные для тестирования реализации сразу во многих тестах. Обратите внимание, что здесь используется форма декоратора модуля `{ provide, useClass }`, отличная от формы кортежей `create({ providers: [[token, def]] })`.

## Шпионаж без замены {#spying-without-replacing}

Иногда нужно наблюдать за вызовами, не меняя поведения:

```typescript
import { vi } from 'vitest';

const real = app.resolve(LoggerService);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith('ready', expect.objectContaining({ port: 3000 }));
```

Шпион оборачивает реализацию, а не заменяет её. Вспомогательный метод `TestModule.spy(token, method)` делает то же самое для тестового контейнера.

## Паттерн «два настоящих, один фейк» {#the-two-real-one-fake-pattern}

Распространённая схема для интеграционных тестов — настоящий логгер, настоящая конфигурация, фейковая база данных и настоящие сервисы:

```typescript
const app = await Application.create({
  modules:   [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
```

Позволяет отлавливать ошибки связывания без затрат на реальную базу данных.

## Антипаттерны {#anti-patterns}

- **Чрезмерное переопределение.** Тест, в котором замокан каждый провайдер, проверяет сам тест, а не код. Переопределяйте только то, что вам действительно нужно контролировать.
- **Изменяемые общие фейки между тестами.** Два теста, разделяющие один `FakeDatabase`, видят данные друг друга. Используйте свежий фейк для каждого теста или вызывайте `reset()` в `beforeEach`.
- **Тестирование фреймворка.** Вопрос «разрешает ли контейнер провайдеры?» — это зона ответственности фреймворка. Тестируйте свой код и доверяйте фреймворку.
