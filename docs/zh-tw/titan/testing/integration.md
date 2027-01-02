---
sidebar_position: 3
id: "zh-tw/titan/testing/integration"
slug: "/zh-tw/docs/titan/testing/integration"
title: "整合測試"
description: "搭配假基礎設施啟動真實的 Application。"
locale: "zh-tw"
canonicalId: "titan/testing/integration"
canonicalSha256: "313574dcbdff8939"
---

# 整合測試 {#integration-tests}

整合測試會啟動真實的 Titan `Application`，並選擇性地將基礎設施替換為假實作。它能捕捉純單元測試無法發現的接線（wiring）、生命週期與模組組合錯誤。

在呼叫 `app.start()` 之前，請使用 `new Application(...)` + `app.registerModule(AppModule)` + `app.container.register(token, def, { override: true })` 來替換基礎設施提供者（傳入類別建構函式時請使用 `app.container`，因為 `Application.register` / `resolve` 需要傳入 `Token<T>`；或者在 `TestAppModule` 中替換該基礎設施模組）。請注意，`Application.create({ providers })` 在註冊額外的根提供者時**不會**套用 `{ override: true }`，若某個模組已經註冊過該 token，就會拋出 `DuplicateRegistrationError`。完整機制請參閱 [DI 覆寫](./di-overrides.md)。

## 測試模式 {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = new Application({
      processHandlers:         false,
      disableGracefulShutdown: true,
    });
    await app.registerModule(AppModule);
    app.container.register(Database, { useClass: FakeDatabase }, { override: true });
    app.container.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.container.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.container.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## 使用真實 Application 能驗證什麼 {#what-you-get-from-a-real-application}

- **生命週期**會實際執行：包含提供者的 `onInit` / `onDestroy` 與 `@Module` 的 `onStart` / `onStop`。能捕捉到「忘記 await `connect()`」這類錯誤。
- **接線**是真實的。容器會從您的模組（而非測試設定）解析提供者。能捕捉到遺漏或型別錯誤的匯出。
- **裝飾器**會實際套用：包裝攔截器（`@Retry`、`@Timeout`、`@Memoize`）與 DI 中繼資料都會生效（請注意，RPC 層的 `@Auth` 與 `@Contract` 檢查是在 Netron 連線呼叫時執行，而來自 `@omnitron-dev/titan/decorators` 的 `@RateLimit`/`@Cache` 僅為中繼資料）。
- **事件**會實際觸發。訂閱者會收到 `module:registered`、`module:started`、`module:stopped` 以及生命週期事件。能捕捉到在訂閱時就崩潰的處理常式。

您會略過的部分：

- 傳輸層。呼叫會直接透過容器進行，而不經過網路連線傳輸。
- 真實的後端服務（資料庫、Redis、第三方 API）。請透過 `app.register(..., { override: true })` 或測試模組將其替換為假實作。

## 測試裝置生命週期 {#fixture-lifetime}

有三種常見模式：

### 每個測試套件共用 — 速度最快 {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

適合大多數測試共用相同設定的情境。風險：如果忘記在 `beforeEach` 中重設狀態，狀態可能會在測試之間洩漏。

### 每個測試獨立建立 — 最安全 {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

速度較慢（每個測試都要重新啟動），但不會有狀態洩漏的問題。適合在測試需要不同設定時使用。

### 混合模式 {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

這是大多數測試套件最理想的平衡選擇。

## 輔助函式 {#helpers}

常見的測試設定適合抽成輔助函式，在呼叫 `start()` 之前先註冊 `AppModule`，再使用 `{ override: true }` 套用覆寫：

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  overrides: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = new Application({
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.registerModule(AppModule);
  app.container.register(Database, { useClass: FakeDatabase }, { override: true });
  for (const [token, provider] of overrides) {
    app.container.register(token, provider, { override: true });
  }
  await app.start();
  return app;
}
```

這能減少每個測試檔案中的樣板程式碼：

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

若需要在不啟動完整生命週期的情況下進行容器層級的模擬（mocking）、監視（spying）與互動記錄，請使用 `@omnitron-dev/testing/titan` 提供的輔助函式（`createTestModule`、`MockProvider`、`createMockProvider`），詳細說明請參閱 [DI 覆寫](./di-overrides.md)。

## 測試生命週期勾點 {#testing-lifecycle-hooks}

```typescript
it('calls onInit in dependency order', async () => {
  const order: string[] = [];

  @Injectable()
  class A implements OnInit {
    async onInit() { order.push('A'); }
  }
  @Injectable()
  class B implements OnInit {
    constructor(private a: A) {}
    async onInit() { order.push('B'); }
  }

  @Module({ providers: [A, B] })
  class TestModule {}

  const app = await Application.create(TestModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## 測試非同步啟動失敗 {#testing-async-startup-failures}

由於 `Application.create()` 會執行 `container.eagerlyInitialize()`，因此若積極初始化的提供者（eager provider）在 `onInit()` 中拋出錯誤，會導致 `Application.create()` 本身拒絕（reject）。而若 `@Module` 的 `onStart()` 拋出錯誤，則會導致 `app.start()` 拒絕，並使 `app.state === 'failed'`：

```typescript
it('rejects Application.create when eager onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  await expect(
    Application.create(TestModule, {
      processHandlers:         false,
      disableGracefulShutdown: true,
    }),
  ).rejects.toThrow('boom');
});

it('aborts start and sets failed state when module onStart throws', async () => {
  @Module({})
  class BrokenStartModule {
    async onStart() { throw new Error('start boom'); }
  }

  const app = await Application.create(BrokenStartModule, {
    processHandlers:         false,
    disableGracefulShutdown: true,
  });
  await expect(app.start()).rejects.toThrow('start boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## 反模式 {#anti-patterns}

- **在所有測試套件之間共用同一個應用程式執行個體。** 這會破壞測試隔離性。每個測試套件都應該有自己獨立的執行個體；若共用同一個，則必須嚴格進行重設。
- **忘記設定 `processHandlers: false`。** 若未設定 `processHandlers: false`，每個測試應用程式都會在 `process` 上綁定 `SIGTERM`/`SIGINT`/`SIGHUP` 與嚴重錯誤處理常式，導致多個測試應用程式互相干擾覆蓋。（若同時想略過預設的關閉任務，可搭配 `disableGracefulShutdown: true` 使用。）
- **使用真實的後端服務。** 這會讓測試變得緩慢且不穩定。請改用假實作；將依賴真實後端的測試保留給獨立且執行頻率較低的測試套件。
- **只測試單一方法的接線。** 那是單元測試的職責。整合測試應該涵蓋模組層級的互動。

→ 返回[測試概覽](./overview.md)。
