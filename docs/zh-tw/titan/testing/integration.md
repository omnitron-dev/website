---
sidebar_position: 3
id: "zh-tw/titan/testing/integration"
slug: "/zh-tw/docs/titan/testing/integration"
title: "整合測試"
description: "使用模擬基礎設施啟動真實的 Application。"
locale: "zh-tw"
canonicalId: "titan/testing/integration"
canonicalSha256: "8214c6829901c034"
---

# 整合測試 {#integration-tests}

整合測試會使用選擇性模擬的基礎設施，啟動一個真實的 Titan `Application`。它能捕捉純單元測試無法發現的接線、生命週期與模組組合錯誤。

假物件（fake）會透過 `providers` 選項注入——這是一個由 `[token, providerDefinition]` 元組（tuple）組成的陣列，`Application.create` 會在你的模組之後註冊它們，因此它們會覆蓋模組本身的提供者。完整機制請參閱 [DI 覆寫](./di-overrides.md)。

## 模式 {#the-pattern}

```typescript
import { Application } from '@omnitron-dev/titan';

describe('UsersModule (integration)', () => {
  let app: Application;
  let users: UsersService;

  beforeAll(async () => {
    app = await Application.create({
      modules:   [AppModule],
      providers: [
        [Database, { useClass: FakeDatabase }],
        [REDIS,    { useValue: fakeRedis     }],
      ],
      disableGracefulShutdown: true,
    });
    await app.start();
    users = await app.resolve(UsersService);
  });

  afterAll(async () => {
    await app.stop();
  });

  beforeEach(async () => {
    await (await app.resolve(Database)).reset();   // FakeDatabase impl
  });

  it('creates a user and finds it', async () => {
    const created = await users.create({ email: 'ada@x.com' });
    const found   = await users.findById(created.id);
    expect(found).toEqual(created);
  });
});
```

## 從真實的 Application 中獲得什麼 {#what-you-get-from-a-real-application}

- **生命週期**會實際執行。每個提供者的 `onInit` 與 `onStart` 都會運行，能捕捉「忘記 await `connect()`」這類錯誤。
- **接線**是真實的。容器會從你的模組而非測試設定中解析提供者，能捕捉遺漏或型別錯誤的匯出。
- **裝飾器**會實際套用。`@Cache`、`@RateLimit`、`@Auth`、`@Validate` 全都會執行，能捕捉裝飾器順序錯誤。
- **事件**會實際觸發。訂閱者會收到 `module:initialized` 等生命週期事件，能捕捉在訂閱時崩潰的處理常式。

你跳過的部分：

- 傳輸層。呼叫會直接透過容器進行，而不經過網路傳輸。
- 真實的後端（資料庫、Redis、第三方 API）。這些會透過 `providers` 元組陣列進行模擬。

## 測試夾具生命週期 {#fixture-lifetime}

三種模式：

### 每個測試套件 — 最快 {#per-suite--fastest}

```typescript
beforeAll(...);          // boot once
afterAll(...);           // shut down once
beforeEach(...);         // reset state per test
```

適合大多數測試共用相同設定的情境。風險：如果忘記在 `beforeEach` 重設，狀態可能會在測試之間洩漏。

### 每個測試 — 最安全 {#per-test--safest}

```typescript
beforeEach(async () => {
  app = await Application.create(...);
  await app.start();
});

afterEach(async () => {
  await app.stop();
});
```

速度較慢（每個測試都要啟動一次），但不會有狀態洩漏。當測試需要各自獨立的組態時請使用此模式。

### 混合模式 {#hybrid}

```typescript
beforeAll(...);          // boot the heavy stuff (modules) once
beforeEach(...);         // reset light stuff (database, cache) per test
```

對多數測試套件而言是最佳平衡點。

## 輔助函式 {#helpers}

常見的測試設定值得撰寫輔助函式。`providers` 選項的型別為 `Array<[InjectionToken<unknown>, Provider<unknown>]>`（位於 `packages/titan/src/application/application.ts` 中的 `CreateOptions`、`IModuleOptions.imports`），因此每個套件的啟動函式只需展開任何額外的元組即可：

```typescript
// test/setup.ts
import { Application } from '@omnitron-dev/titan';
import type { InjectionToken, Provider } from '@omnitron-dev/titan/nexus';

export async function bootTestApp(
  extraProviders: Array<[InjectionToken<unknown>, Provider<unknown>]> = [],
) {
  const app = await Application.create({
    modules:   [AppModule],
    providers: [
      [Database, { useClass: FakeDatabase }],
      ...extraProviders,
    ],
    disableGracefulShutdown: true,
  });
  await app.start();
  return app;
}
```

可減少每個測試檔案的樣板程式碼：

```typescript
const app = await bootTestApp([[REDIS, { useValue: fakeRedis }]]);
```

若需進行容器層級的模擬（mocking）、監看（spying）與互動記錄，而不啟動完整的生命週期，請使用 [DI 覆寫](./di-overrides.md)中記載的 `@omnitron-dev/testing/titan` 輔助工具（`createTestModule`、`MockProvider`、`createMockProvider`）。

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

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await app.start();

  expect(order).toEqual(['A', 'B']);

  await app.stop();
});
```

## 測試非同步啟動失敗 {#testing-async-startup-failures}

```typescript
it('aborts start when onInit throws', async () => {
  @Injectable()
  class Broken implements OnInit {
    async onInit() { throw new Error('boom'); }
  }

  @Module({ providers: [Broken] })
  class TestModule {}

  const app = await Application.create(TestModule, { disableGracefulShutdown: true });
  await expect(app.start()).rejects.toThrow('boom');

  // Failed start rolls back started modules and disposes the
  // container; the app settles in ApplicationState.Failed ('failed').
  expect(app.state).toBe('failed');
});
```

## 反模式 {#anti-patterns}

- **在所有測試套件間共用同一個 app。** 會破壞測試隔離性。每個套件都應該有自己的實例；或者在使用單一實例時嚴格執行重設。
- **忘記設定 `disableGracefulShutdown`。** 若未設定此選項，每個測試 app 都會安裝 SIGTERM 處理常式；多個測試 app 會彼此覆蓋衝突。
- **使用真實後端。** 測試會變得緩慢且不穩定（flaky）。請使用假物件；將真實後端測試保留給獨立、執行頻率較低的測試套件。
- **測試單一方法的接線。** 這是單元測試的工作。整合測試應該涵蓋模組層級的互動。

→ 返回[測試概觀](./overview.md)。
