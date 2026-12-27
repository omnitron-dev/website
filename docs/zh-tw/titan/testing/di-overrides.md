---
sidebar_position: 2
id: "zh-tw/titan/testing/di-overrides"
slug: "/zh-tw/docs/titan/testing/di-overrides"
title: "DI 覆寫"
description: "為測試替換提供者 — 假物件（fake）、虛設常式（stub）與記憶體內實作。"
locale: "zh-tw"
canonicalId: "titan/testing/di-overrides"
canonicalSha256: "55f8d9f003ac8e05"
---

# DI 覆寫 {#di-overrides}

容器的核心角色讓測試變得相當容易：只要將任何提供者（provider）替換成測試替身（test double），所有取用端（consumer）無須修改任何程式碼，就會自動解析到該替身。本頁說明在 Titan 測試中替換提供者的**方式**——包含在容器層級、`Application.create` 層級，以及透過 `@omnitron-dev/testing/titan` 輔助工具。

## 覆寫的運作方式 {#how-overriding-works}

Nexus 容器以 token 作為註冊的鍵值，並且**針對同一 token 的最後一次註冊會勝出**。因此，覆寫就只是在原始註冊完成之後，以不同的提供者定義重新註冊同一個 token。

提供者定義採用標準的 Nexus 結構（`useClass`、`useValue`、`useFactory`、`useToken` 或單純的建構函式之一——請參閱 `packages/titan/src/nexus/types.ts` 中的 `Provider` 與 `Provider`）：

```typescript
import { Container } from '@omnitron-dev/titan/nexus';

const container = new Container();

container.register(DATABASE, { useClass: FakeDatabase });
container.register(USERS_SERVICE, { useClass: UsersService });
// UsersService resolves with FakeDatabase as its `database` dep.
```

若要強制覆寫既有的註冊，請傳入 `{ override: true }`：

```typescript
container.register(DATABASE, { useClass: RealDatabase });
container.register(DATABASE, { useClass: FakeDatabase }, { override: true });
// resolve(DATABASE) → FakeDatabase
```

`Application` 也提供了相同的介面：`app.register(token, provider, { override: true })`。

## 透過 `Application.create` 進行覆寫 {#overriding-through-applicationcreate}

當你為了整合測試而啟動完整應用程式時，請傳入 `providers` 選項——它是由 `[token, providerDefinition]` **元組（tuple）**組成的陣列：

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

`providers` 的結構由 `packages/titan/src/application/application.ts` 中 `IModuleOptions.imports` 內的 `CreateOptions` 所定義：

```typescript
providers?: Array<[InjectionToken<unknown>, Provider<unknown>]>;
```

`create()` 會在模組完成接線**之後**將這些項目註冊進容器（`Application.create`–288 — 模組位於第 269–274 行，`providers` 緊接在後），因此每個元組的定義都會覆寫模組針對同一 token 所宣告的內容。這裡並沒有獨立的 `overrides` 選項——`providers` 本身就是覆寫機制。

每個元組的提供者定義皆採用標準的 Nexus 結構：

```typescript
providers: [
  [Database, { useClass: FakeDatabase }],          // construct a fake
  [Clock,    { useValue: { now: () => 0 } }],       // pin a value
  [Cache,    { useFactory: () => new MapCache() }], // build per resolution
]
```

在所有模組與提供者都註冊完成後，`create()` 會呼叫 `container.eagerlyInitialize()`（`Application.create`），因此所有單例（singleton）提供者——包含你的假物件（fake）——都會在 `create()` 解析完成前先建構完畢。

## Fake、mock 與 stub 的比較 {#fake-vs-mock-vs-stub}

三種風格各有適用情境：

- **Fake** — 由較簡單的儲存層（記憶體內資料庫、記憶體內快取）支援的可運作實作。最適合用來測試接線的整合測試。
- **Mock** — 可程式化的替身，用於記錄呼叫並回傳設定好的回應（`vi.fn()`）。最適合商業邏輯的單元測試。
- **Stub** — 寫死的固定回應，不需要額外程式化設定。

## 標準 fake 範例 {#a-canonical-fake}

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

透過 `providers` 進行接線，然後在 `beforeEach` 中重設其狀態：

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

同一個 fake 可在所有測試層級中運作——單元測試、整合測試與端對端（e2e）測試皆可。

## `@omnitron-dev/testing/titan` 輔助工具 {#the-omnitron-devtestingtitan-helpers}

測試套件在 **`@omnitron-dev/testing/titan`** 子路徑下（套件 `exports` 對應表中的 `"./titan"` 項目）提供了容器層級的測試輔助工具。它們**不會**從套件根路徑匯出——請務必從子路徑匯入：

```typescript
import {
  createTestModule,
  MockProvider,
  createMockProvider,
} from '@omnitron-dev/testing/titan';
```

這些輔助工具包裝的是 `TestContainer`（`Container` 的子類別），而非已啟動的 `Application`。當你需要細粒度的 mock、監看（spy）與互動記錄，但不想啟動完整生命週期時，請使用它們。

### `createTestModule` / `TestModule` {#createtestmodule--testmodule}

`createTestModule(options)` 會回傳一個 `TestModule`（位於 `packages/testing/src/titan/test-module.ts` 的 `createTestModule`）。其選項（`TestModuleOptions`，同檔案第 11–21 行）：

```typescript
interface TestModuleOptions {
  modules?:   IModule[];
  providers?: Array<[InjectionToken<any>, ProviderDefinition<any>]>;
  mocks?:     Array<{ token: InjectionToken<any>; mock: any; spy?: boolean }>;
  config?:    Partial<IApplicationConfig>;
  autoMock?:  boolean;
}
```

這裡的覆寫通道是 `mocks`——每個項目都會為其 token 註冊 `{ useValue: mock }`（並可選擇性包裝 spy）。`TestModule` 也提供了流暢（fluent）API：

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

| 方法 | 效果 |
| ------ | ------ |
| `mock(token, mock, spy?)` | 將 `mock` 註冊為 token 的值；可選擇將其方法包裝為 spy。 |
| `stub(token, partial)` | 註冊部分實作。 |
| `override(token)` | 回傳 `{ useValue, useClass, useFactory }` — 擇一使用。 |
| `spy(token, method)` | 監看已註冊實例的某個方法。 |
| `get(token)` | 從測試容器解析相依項目。 |
| `resetMocks()` / `clearMocks()` / `restore()` | Mock 生命週期控制。 |
| `cleanup()` | 停止應用程式（若曾呼叫 `createApplication()`）並還原容器。 |

> `TestModule.createApplication()` 會建構一個 `Application` 並附加測試容器，但**不會呼叫 `start()`**——它適用於容器解析測試，而非生命週期測試。若要驗證真實的生命週期（`onStart`、模組順序、hook），請使用 `Application.create({ ..., providers: [...] })` 啟動並自行呼叫 `app.start()`（請參閱[整合測試](./integration.md)）。

### `MockProvider` 與 `createMockProvider` {#mockprovider-and-createmockprovider}

兩個各自獨立的輔助工具（`packages/testing/src/titan/nexus/mock-provider.ts`）：

**`MockProvider`**（第 112–126 行）— 包裝一個一般物件，使每個函式都成為 `vi.fn()`。將該實例直接交給 `useValue` 提供者即可：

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

**`createMockProvider(config)`**（第 95–97 行）— 從組態物件（`MockProviderConfig`，第 9–15 行：`{ token, value?, factory?, spy?, autoMock? }`）建置 `MockProviderDI`。呼叫 `.getProvider()` 即可取得 Nexus 提供者定義：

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

當設定 `autoMock: true`（且未提供 `value` 或 `factory`）時，該提供者會是一個 proxy，針對每次存取的屬性延遲回傳一個 `vi.fn()`——非常適合用於必須滿足相依性但實際上不會被呼叫的依賴項目。

## 模組層級覆寫 {#module-level-overrides}

有時你會想覆寫整個**模組**，而不只是單一提供者。你可以定義一個測試變體並匯入它來取代真實模組：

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

這在需要跨多個測試將基礎設施（資料庫、Redis、檔案儲存）替換成測試友善實作時非常實用。請注意，此處使用的是模組裝飾器（module-decorator）的 `{ provide, useClass }` 結構，與 `create({ providers: [[token, def]] })` 的元組結構不同。

## 不替換實作的監看（Spy） {#spying-without-replacing}

有時你只想觀察呼叫狀況，而不改變原本的行為：

```typescript
import { vi } from 'vitest';

const real = app.resolve(LoggerService);
const spy  = vi.spyOn(real, 'info');

// run code that should log
expect(spy).toHaveBeenCalledWith('ready', expect.objectContaining({ port: 3000 }));
```

Spy 會包裝既有實作，而不會將其替換掉。`TestModule.spy(token, method)` 輔助方法在測試容器中也是以相同方式運作。

## 「兩個真實、一個假物件」模式 {#the-two-real-one-fake-pattern}

一種常見的整合測試設定——真實的 logger、真實的 config、假資料庫（fake database），以及真實的服務（service）：

```typescript
const app = await Application.create({
  modules:   [LoggerModule, ConfigModule.forRoot({ /* ... */ }), UsersModule],
  providers: [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
```

這樣無需負擔真實資料庫的成本，就能抓出接線錯誤。

## 反模式 {#anti-patterns}

- **過度覆寫。** 如果測試中的每個提供者都被 mock 了，那你測試的只是測試本身，而不是程式碼。只覆寫你需要控制的項目即可。
- **在測試之間共用可變的 fake。** 若兩個測試共用同一個 `FakeDatabase`，就會互相看到對方的資料。請為每個測試建立全新的 fake，或在 `beforeEach` 中呼叫 `reset()`。
- **測試框架本身。** 「容器能否正確解析提供者？」是框架的責任。請專注測試你的程式碼，並信任框架。
