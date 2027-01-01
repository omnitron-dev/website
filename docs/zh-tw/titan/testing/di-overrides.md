---
sidebar_position: 2
id: "zh-tw/titan/testing/di-overrides"
slug: "/zh-tw/docs/titan/testing/di-overrides"
title: "DI 覆寫"
description: "在測試中替換提供者——假物件（Fake）、模擬（Mock）、虛設常式（Stub）與記憶體內實作。"
locale: "zh-tw"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "0ed812e86453ad11"
---

# DI 覆寫 {#di-overrides}

容器的核心角色讓測試變得十分容易：只要將任何提供者替換為測試替身，所有相依的消費者無需修改任何程式碼，就會自動解析該替身。本頁說明在 Titan 測試中*如何*替換提供者的完整參考——包含在容器層級、`Application.create` 層級，以及透過 `@omnitron-dev/testing/titan` 輔助函式進行替換。

## 覆寫的運作方式 {#how-overriding-works}

Nexus 容器以 token 作為註冊的鍵值，並且**預設會拒絕重複註冊**（拋出 `DuplicateRegistrationError`），除非你傳入 `{ override: true }`。因此，進行覆寫必須在相依的單例（singleton）被解析之前，以 `{ override: true }` 註冊新提供者，或是替換掉原本註冊該 token 的模組。

提供者定義採用標準的 Nexus 結構（`useClass`、`useValue`、`useFactory`、`useToken` 之一，或直接傳入建構函式——請參閱 `packages/titan/src/nexus/types.ts` 中的 `Provider`）：

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

若要替換容器或 `Application` 上既有的註冊，請傳入 `{ override: true }`：

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` 提供了與 `app.register(token, provider, { override: true })` 相同的介面。

## 在 `Application` 上覆寫 vs `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` 只會新增提供者——並不會覆寫模組的 token"}
`Application.create({ modules: [AppModule], providers: [...] })` 會**在未帶入 `{ override: true }` 的情況下**註冊每一個 `[token, providerDefinition]` 元組（`packages/titan/src/application/application.ts`）。如果 `AppModule`（或任何匯入的模組）已經註冊了 `Database`，傳入 `providers: [[Database, { useClass: FakeDatabase }]]` 將會拋出 `DuplicateRegistrationError`。
:::

在整合測試中，若要覆寫某個模組已經註冊的提供者，請使用下列三種模式之一：

1. **在 `new Application(...)` 啟動前呼叫 `app.register(..., { override: true })`**：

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

2. **模組層級的測試替換**（由 `TestAppModule` 匯入 `FakeDatabaseModule` 而非 `DatabaseModule`，再傳給 `Application.create(TestAppModule, ...)`——請參閱下方的[模組層級的覆寫](#module-level-overrides)）。
3. **來自 `@omnitron-dev/testing/titan` 的 `createTestModule(...)`**（適用於搭配 `.override(token).useClass(...)` / `.mock(...)` 的容器層級測試——見下文說明）。

當需要提供**尚未註冊**的根層級相依性（即 `UsersModule` 預期使用但本身並未註冊的 token）時，請使用 `Application.create({ modules: [UsersModule], providers: [[token, def]] })`：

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

在所有模組與提供者都註冊完成後，`Application.create()` 會呼叫 `container.eagerlyInitialize()`，因此包含你的假物件在內的所有單例提供者，都會在 `create()` 完成解析前建構完畢。

## Fake、Mock 與 Stub 的比較 {#fake-vs-mock-vs-stub}

這三種測試替身各有適用場景，皆為有效做法：

- **Fake** — 由較簡化的儲存層支援的可運作實作（例如記憶體內資料庫、記憶體內快取）。最適合用於驗證接線的整合測試。
- **Mock** — 可程式化的替身，會記錄呼叫並回傳設定好的回應（例如 `vi.fn()`）。最適合用於商業邏輯的單元測試。
- **Stub** — 回傳寫死（hard-coded）回應的物件，無需額外程式化設定。

## 標準 Fake 範例 {#a-canonical-fake}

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

在 `start()` 之前使用 `{ override: true }` 進行接線，接著在 `beforeEach` 中重設其狀態：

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

同一個 Fake 可在單元測試、整合測試與端對端測試等各個層級中重複使用。

## `@omnitron-dev/testing/titan` 輔助函式 {#the-omnitron-devtestingtitan-helpers}

測試套件在 **`@omnitron-dev/testing/titan`** 子路徑（套件 `exports` 對應表中的 `"./titan"` 項目）下提供了容器層級的測試輔助函式。它們**不會**從套件根目錄匯出——請務必從該子路徑匯入：

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

這些輔助函式封裝的是 `TestContainer`（`Container` 的子類別），而非已啟動的 `Application`。當你需要細粒度的模擬（mocking）、監控（spying）與互動記錄，又不想啟動完整的應用程式生命週期時，即可使用它們。

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` 會回傳一個 `TestModule`（位於 `packages/testing/src/titan/test-module.ts` 中的 `createTestModule`）。其選項（`TestModuleOptions`，同檔案第 11–21 行）如下：

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

此處的 `mocks` 即為覆寫通道——每個項目都會為對應的 token 註冊 `{ useValue: mock }`（並可選擇性包入 spy）。`TestModule` 同時也提供流暢（fluent）API：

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

方法參考（`TestModuleBuilder.mock`–159）：

| 方法 | 作用 |
| ---- | ---- |
| `mock(token, mock, spy?)` | 將 `mock` 註冊為該 token 的值；可選擇性地將其方法包入 spy。 |
| `stub(token, partial)` | 註冊部分實作（partial implementation）。 |
| `override(token)` | 回傳 `{ useValue, useClass, useFactory }`——請從中擇一使用。 |
| `spy(token, method)` | 監控已註冊實例上的指定方法。 |
| `get(token)` | 從測試容器中解析相依性。 |
| `resetMocks()` / `clearMocks()` / `restore()` | 控制 mock 的生命週期。 |
| `cleanup()` | 停止應用程式（若有呼叫 `createApplication()`）並還原容器狀態。 |

> `TestModule.createApplication()` 會建構一個 `Application` 並掛載測試容器，但**不會呼叫 `start()`**——它適用於容器解析測試，而非生命週期測試。若要測試完整的實際生命週期（`onStart`、模組載入順序、勾點），請使用 `new Application({ processHandlers: false, disableGracefulShutdown: true })` + `app.registerModule(...)` + `app.register(..., { override: true })`（或在 `Application.create` 中使用測試模組）來啟動，並自行呼叫 `app.start()`（請參閱[整合測試](./integration.md)）。

### `MockProvider` 與 `createMockProvider` {#mockprovider-and-createmockprovider}

兩個各自獨立的輔助函式（`packages/testing/src/titan/nexus/mock-provider.ts`）：

**`MockProvider`**（第 112–126 行）——封裝一個純物件，使其中的每個函式都變成 `vi.fn()`。可直接將該實例交給 `useValue` 提供者使用：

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

**`createMockProvider(config)`**（第 95–97 行）——從設定物件（`MockProviderConfig`，第 9–15 行：`{ token, value?, factory?, spy?, autoMock? }`）建置 `MockProviderDI`。呼叫 `.getProvider()` 即可取得 Nexus 提供者定義：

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

當設定 `autoMock: true`（且未提供 `value` / `factory`）時，該提供者會是一個代理物件（proxy），針對每個存取的屬性延遲回傳一個 `vi.fn()`——非常適合用來滿足測試時必須存在、但實際上不會被呼叫的相依性。

## 模組層級的覆寫 {#module-level-overrides}

有時你會想覆寫整個*模組*，而不僅僅是單一提供者。此時可以定義一個測試專用變體，並改為匯入該測試模組而非正式模組：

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

這非常適合在大量測試中，將基礎設施（資料庫、Redis、檔案儲存）替換成便於測試的實作。請注意，這裡使用的是模組裝飾器的 `{ provide, useClass }` 結構，與 `create({ providers: [[token, def]] })` 的元組結構不同。

## 不替換實作的監控（Spy） {#spying-without-replacing}

有時你只想觀察函式呼叫，而不想改變原有的行為：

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

Spy 只會封裝原本的實作，而不會將其替換掉。`TestModule.spy(token, method)` 輔助函式也能針對測試容器達成相同效果。

## 「兩真一假」模式 {#the-two-real-one-fake-pattern}

一種常見的整合測試配置——真實的記錄器（logger）、真實的設定（config）、假的資料庫，以及真實的服務（當 `UsersModule` 本身並未註冊 `Database` 時，透過 `providers` 直接提供）：

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

這能在不付出啟動真實資料庫成本的前提下，有效捕捉接線錯誤。

## 反模式 {#anti-patterns}

- **過度覆寫。** 如果測試中每個提供者都被 mock 了，那你測試的只是測試本身，而不是程式碼。只覆寫你確實需要控制的相依性即可。
- **跨測試共用可變的 Fake。** 若兩個測試共用同一個 `FakeDatabase`，彼此就會看到對方的資料。請為每個測試建立全新的 Fake，或在 `beforeEach` 中呼叫 `reset()`。
- **測試框架本身。** 「容器是否能正確解析提供者？」是框架的職責。請專注測試你的程式碼，並信任框架的行為。
