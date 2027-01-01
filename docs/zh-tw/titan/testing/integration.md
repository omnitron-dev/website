---
sidebar_position: 3
id: "zh-tw/titan/testing/integration"
slug: "/zh-tw/docs/titan/testing/integration"
title: "整合測試"
description: "搭配模擬基礎設施啟動真實的 Application。"
locale: "zh-tw"
canonicalId: "titan/testing/integration"
canonicalSha256: "564355d2937bd5e6"
---

# 整合測試 {#integration-tests}

整合測試會搭配選擇性模擬的基礎設施來啟動真實的 Titan `Application`。它可以捕捉純單元測試無法發現的相依組裝（wiring）、生命週期與模組組合錯誤。

在呼叫 `app.start()` 之前，使用 `new Application(...)` + `app.registerModule(AppModule)` + `app.register(token, def, { override: true })` 來替換基礎設施提供者（或是在 `TestAppModule` 中抽換基礎設施模組）。請注意，`Application.create({ providers })` 會在**沒有** `{ override: true }` 的情況下註冊額外的根提供者，若某個模組已經註冊過該 token，就會拋出 `DuplicateRegistrationError`。完整機制請參閱 [DI 覆寫](./di-overrides.md)。

## 基本模式 {#the-pattern}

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
    app.register(Database, { useClass: FakeDatabase }, { override: true });
    app.register(REDIS,    { useValue: fakeRedis },     { override: true });
    await app.start();
    users = app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (app.resolve(Database) as FakeDatabase).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## 使用真實 Application 能獲得什麼 {#what-you-get-from-a-real-application}

- **生命週期**會實際執行：包含提供者的 `onInit` / `onDestroy` 以及 `@Module` 的 `onStart` / `onStop`。能捕捉「忘記 await `connect()`」之類的錯誤。
- **相依組裝（Wiring）**是真實的：容器會從您的模組（而非測試設定）解析提供者，能捕捉遺漏或型別錯誤的匯出項目。
- **裝飾器**會實際套用：封裝攔截器（`@Retry`、`@Timeout`、`@Memoize`）與 DI 中繼資料都會生效（請注意，RPC 層的 `@Auth` 與 `@Contract` 檢查會在 Netron 線路呼叫時執行，而來自 `@omnitron-dev/titan/decorators` 的 `@RateLimit` / `@Cache` 僅為中繼資料）。
- **事件**會正常觸發：訂閱者會收到 `module:registered`、`module:started`、`module:stopped` 與生命週期事件，能捕捉在訂閱處理時發生崩潰的處理常式。

您略過的項目：

- 傳輸層：呼叫會直接透過容器進行，而不經過網路連線。
- 真實後端（資料庫、Redis、第三方 API）：透過 `app.register(..., { override: true })` 或測試模組將其替換為模擬實作（fake）。

## Fixture 生命週期 {#fixture-lifetime}

共有三種模式：

### 每個測試套件一次 — 最快 {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

適用於多數測試共用相同設定的情況。風險：如果您忘記在 `beforeEach` 中重設，狀態可能會在測試之間洩漏。

### 每個測試一次 — 最安全 {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

速度較慢（每個測試都會重新啟動），但不會有狀態洩漏問題。適用於各測試需要不同設定的情況。

### 混合模式 {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

對多數測試套件來說是最恰當的平衡。

## 輔助函式 {#helpers}

常見的測試設定適合抽成輔助函式，在 `start()` 之前註冊 `AppModule` 並以 `{ override: true }` 套用覆寫：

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
  app.register(Database, { useClass: FakeDatabase }, { override: true });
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

若需在不啟動完整生命週期的情況下進行容器層級的模擬（mocking）、監測（spying）與互動記錄，請使用 [DI 覆寫](./di-overrides.md) 中說明的 `@omnitron-dev/testing/titan` 輔助函式（`createTestModule`、`MockProvider`、`createMockProvider`）。

## 測試生命週期鉤子 {#testing-lifecycle-hooks}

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

由於 `Application.create()` 會執行 `container.eagerlyInitialize()`，若即時初始化（eager）提供者的 `onInit()` 拋出例外，會導致 `Application.create()` 本身拒絕（reject）。若 `@Module` 的 `onStart()` 拋出例外，則會使 `app.start()` 拒絕，並讓 `app.state === 'failed'`：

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

- **在所有測試套件間共用同一個 app。**這會破壞測試隔離性。請為每個套件建立獨立的實例；若共用單一實例，則務必嚴格重設狀態。
- **忘記設定 `processHandlers: false`。**若未設定 `processHandlers: false`，每個測試 app 都會在 `process` 上綁定 `SIGTERM`/`SIGINT`/`SIGHUP` 與嚴重錯誤處理常式，導致多個測試 app 彼此互相干擾。（當您也想略過預設的關閉任務時，可一併搭配 `disableGracefulShutdown: true` 使用。）
- **使用真實後端。**這會讓測試變慢且不穩定。請使用模擬實作，並將使用真實後端的測試保留給獨立且執行頻率較低的測試套件。
- **只測試單一方法的相依組裝。**那是單元測試的工作。整合測試應該涵蓋模組層級的互動。

→ 返回 [測試概觀](./overview.md)。
