---
sidebar_position: 2
id: "zh-tw/titan/testing/di-overrides"
slug: "/zh-tw/docs/titan/testing/di-overrides"
title: "DI 覆寫"
description: "為測試替換提供者 — 假物件、虛設常式與記憶體內實作。"
locale: "zh-tw"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "5f35420691cd7f9b"
---

# DI 覆寫 {#di-overrides}

容器的核心角色讓測試變得容易：將任何提供者替換為測試替身，所有取用端不需修改程式碼即可解析到該替身。本頁說明在 Titan 測試中*如何*替換提供者 — 包含在容器層級、`Application.create` 層級，以及使用 `@omnitron-dev/testing/titan` 輔助工具的方式。

## 覆寫的運作方式 {#how-overriding-works}

Nexus 容器以權杖（token）作為註冊的鍵值，且**預設會拒絕重複註冊**（`DuplicateRegistrationError`），除非您傳入 `{ override: true }`。因此，覆寫需要在相依的單例被解析之前，以 `{ override: true }` 進行註冊，或替換註冊該權杖的模組。

提供者定義採用標準的 Nexus 結構（`useClass`、`useValue`、`useFactory`、`useToken` 或純建構函式之一 — 請參閱 `packages/titan/src/nexus/types.ts` 中的 `Provider`）：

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

`Application` 透過 `app.register(token, provider, { override: true })` 公開相同的介面。

## 在 `Application` 上覆寫 vs `Application.create({ providers })` {#overriding-through-applicationcreate}

:::caution{title="`Application.create({ providers })` 會新增提供者 — 它不會覆寫模組權杖"}
`Application.create({ modules: [AppModule], providers: [...] })` 註冊每個 `[token, providerDefinition]` 元組時**不會帶入 `{ override: true }`**（`packages/titan/src/application/application.ts`）。如果 `AppModule`（或任何匯入的模組）已經註冊了 `Database`，傳入 `providers: [[Database, { useClass: FakeDatabase }]]` 將會拋出 `DuplicateRegistrationError`。
:::

若要在整合測試中覆寫模組已經註冊的提供者，請使用以下三種模式之一：

1. **啟動前在 `new Application(...)` 上呼叫 `app.container.register(..., { override: true })`**（直接註冊類別權杖時請使用 `app.container`，因為 `Application.register` / `Application.resolve` 需要 `Token<T>`）：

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

2. **模組層級的測試替換**（由 `TestAppModule` 匯入 `FakeDatabaseModule` 而非 `DatabaseModule`，並傳入 `Application.create(TestAppModule, ...)` — 請參閱下方的[模組層級覆寫](#module-level-overrides)）。
3. **來自 `@omnitron-dev/testing/titan` 的 `createTestModule(...)`**（適用於搭配 `.override(token).useClass(...)` / `.mock(...)` 的容器層級測試 — 請參閱下文）。

當提供**尚未註冊**的根層級相依項目（`UsersModule` 預期使用但本身未註冊的權杖）時，請使用 `Application.create({ modules: [UsersModule], providers: [[token, def]] })`：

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

在所有模組和提供者都註冊完成後，`Application.create()` 會呼叫 `container.eagerlyInitialize()`，因此單例提供者 — 包含您的假物件 — 會在 `create()` 解析前完成建構。

## 假物件（Fake）vs 模擬物件（Mock）vs 虛設常式（Stub） {#fake-vs-mock-vs-stub}

三種方式皆適用：

- **假物件（Fake）** — 以較簡單的儲存機制（記憶體內資料庫、記憶體內快取）支援的可運作實作。最適合用於接線的整合測試。
- **模擬物件（Mock）** — 可程式化的替身，會記錄呼叫並回傳設定的回應（`vi.fn()`）。最適合用於商業邏輯的單元測試。
- **虛設常式（Stub）** — 硬編碼的回應，無須程式化設定。

## 標準的假物件範例 {#a-canonical-fake}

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

在 `start()` 之前使用 `{ override: true }` 完成接線，並在 `beforeEach` 中重置它：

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

同一個假物件適用於所有測試層級 — 單元測試、整合測試與端對端測試。

## `@omnitron-dev/testing/titan` 輔助工具 {#the-omnitron-devtestingtitan-helpers}

測試套件在 **`@omnitron-dev/testing/titan`** 子路徑（套件 `exports` 對應表中的 `"./titan"` 項目）下提供容器層級的測試輔助工具。它們**不會**從套件根路徑匯出 — 請務必從該子路徑匯入：

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

這些工具包裝了 `TestContainer`（`Container` 的子類別），而非已啟動的 `Application`。當您想要在不啟動完整生命週期的情況下進行細粒度的模擬、監看與互動記錄時，請使用它們。

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` 會回傳一個 `TestModule`（位於 `packages/testing/src/titan/test-module.ts` 的 `createTestModule`）。其選項（`TestModuleOptions`，同檔案第 11–21 行）如下：

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

底層只有 `.override(token).useValue/useClass/useFactory` 會傳入 `{ override: true }`。`options.mocks`、`.mock()` 與 `.stub()` 註冊時**不會**帶入 `{ override: true }` — 請將它們用於尚未註冊的權杖（傳入已註冊的權杖會拋出 `DuplicateRegistrationError`；若要替換既有註冊請使用 `.override()`）。此外請注意，`.stub()` 會將非函式屬性包裝為 `vi.fn(() => value)`：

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

方法參考（`TestModule`）：

| 方法 | 效果 |
| ------ | ------ |
| `mock(token, mock, spy?)` | 將 `mock` 註冊為未註冊權杖的值（不含 `{ override: true }`）；可選擇將其方法包裝為 spy。 |
| `stub(token, partial)` | 在未註冊的權杖上註冊部分實作（會將非函式屬性包裝為 `vi.fn(() => value)`）。 |
| `override(token)` | 回傳帶有 `{ override: true }` 的 `{ useValue, useClass, useFactory }` — 替換既有的註冊。 |
| `spy(token, method)` | 監看已註冊執行個體上的某個方法。 |
| `get(token)` | 從測試容器中解析。 |
| `resetMocks()` / `clearMocks()` / `restore()` | 模擬物件的生命週期控制。 |
| `cleanup()` | 清理並還原測試容器。 |

> **警告（`v0.4.51`）：** `TestModule.createApplication()` 會拋出 `TypeError`，因為它嘗試指派給僅有 getter 的 `Application.container` 屬性。
> 容器層級測試請使用 `harness.get(token)`；若要進行完整生命週期測試，請建構 `new Application({ processHandlers: false, disableGracefulShutdown: true })` + `app.registerModule(...)` + `app.container.register(..., { override: true })` + `await app.start()`（或在 `Application.create` 中使用測試模組）（請參閱[整合測試](./integration.md)）。

### `MockProvider` 與 `createMockProvider` {#mockprovider-and-createmockprovider}

兩個不同的輔助工具（`packages/testing/src/titan/nexus/mock-provider.ts`）：

**`MockProvider`**（第 112–126 行）— 包裝純物件，使每個函式都成為 `vi.fn()`。將執行個體直接交給 `useValue` 提供者即可：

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

**`createMockProvider(config)`**（第 95–97 行）— 根據組態物件（`MockProviderConfig`，第 9–15 行：`{ token, value?, factory?, spy?, autoMock? }`）建立 `MockProviderDI`。呼叫 `.getProvider()` 即可取得 Nexus 提供者定義：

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

當設定 `autoMock: true`（且未提供 `value`/`factory`）時，該提供者會是一個代理物件，對每個存取的屬性延遲回傳一個 `vi.fn()` — 對於必須滿足但永遠不會呼叫的相依項目非常方便。

## 模組層級覆寫 {#module-level-overrides}

有時您想要覆寫整個*模組*，而非單一提供者。請定義一個測試變體並匯入它，以取代真實模組：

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

這在需要跨多個測試將基礎設施（資料庫、Redis、檔案儲存）替換為測試友善的實作時非常實用。請注意此處使用的是模組裝飾器 `{ provide, useClass }` 的結構，與 `create({ providers: [[token, def]] })` 的元組結構不同。

## 不替換而進行監看 {#spying-without-replacing}

有時您只想觀察呼叫情況，而不想改變行為：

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

Spy 會包裝實作，而不是替換它。`TestModule.spy(token, method)` 輔助工具對測試容器也能達成相同的效果。

## 「兩個真實，一個假物件」模式 {#the-two-real-one-fake-pattern}

常見的整合測試設定 — 真實的日誌記錄器、真實的組態、假資料庫與真實的服務（當 `UsersModule` 本身未註冊 `Database` 時，由 `providers` 直接提供）：

```typescript
const app = await Application.create({
  modules:                 [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

這能捕捉接線錯誤，同時無須承擔真實資料庫的成本。

## 反模式 {#anti-patterns}

- **過度覆寫。** 若一個測試中每個提供者都被模擬了，那測試的是測試本身，而不是程式碼。只覆寫您需要控制的項目。
- **在測試間共用可變的假物件。** 共用同一個 `FakeDatabase` 的兩個測試會看到彼此的資料。請為每個測試使用全新的假物件，或在 `beforeEach` 中呼叫 `reset()`。
- **測試框架本身。** 「容器是否會解析提供者？」是框架的職責。測試您的程式碼；信任框架。
