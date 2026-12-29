---
sidebar_position: 6
id: "zh-tw/titan/di/contextual-injection"
slug: "/zh-tw/docs/titan/di/contextual-injection"
title: "情境注入"
description: "依據執行時期情境解析不同的提供者 — 目前使用者、環境、功能旗標、租戶。"
locale: "zh-tw"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "9ca4bcba43507da2"
---

# 情境注入 {#contextual-injection}

情境注入能讓單一 Token 依據執行時期情境——例如目前的使用者、啟用中的租戶、環境或功能旗標——解析為**不同的提供者**。相同的相依性，依照每個請求或每個生命週期範圍選擇不同的實作。

整個子系統位於 [`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.43/packages/titan/src/nexus/context.ts)，包含四個核心組成部分：

- **`ContextProvider`** — 用於存放情境值的鍵/值容器（`get`/`set`/`has`/…），並支援父層鏈結繼承。
- **`ContextManager`** — 擁有目前啟用的 `ContextProvider`（透過 `AsyncLocalStorage` 針對每個非同步流程進行隔離）以及解析策略的註冊表。
- **`ResolutionStrategy`** — `{ name, applies(token, ctx), select(providers, ctx) }`；給定候選提供者陣列與 `ResolutionContext`，從中挑選一個提供者。
- **`ContextAwareProvider`** — `{ provide(ctx), canProvide?(ctx) }`；其值由解析情境計算而來的提供者。

```typescript
import {
  ContextKeys,
  InjectContext,
  TenantStrategy,
  ContextManager,
  createContextKey,
  getContextManager,
  RoleBasedStrategy,
  EnvironmentStrategy,
  FeatureFlagStrategy,
  DefaultContextProvider,
  createContextAwareProvider,
  type ContextKey,
  type ContextProvider,
  type ResolutionStrategy,
  type ContextAwareProvider,
} from '@omnitron-dev/titan/nexus';
```

## 何時需要使用 {#when-you-need-it}

以下三種情境最終都可歸結為「此相依性取決於提出請求的對象」：

1. **多租戶（Multi-tenancy）。** 租戶 A 使用與租戶 B 不同的儲存後端。
2. **功能旗標（Feature flags）。** 新使用者使用新版付款處理器；舊使用者則維持使用舊版。
3. **依角色區分的行為。** 管理員會看到具備稽核功能的查詢；一般使用者則看到一般查詢。

若沒有情境注入，你就必須在每個使用端撰寫 `if (tenant === 'X') { useA() } else { useB() }`。情境注入則將這項決策邏輯移入容器中處理。

## 解析流程如何傳遞情境 {#how-resolution-threads-context}

```mermaid
flowchart TD
  Req[Incoming request]
  Set["Middleware: ctx.set(KEY, value)<br/>on the current ContextProvider"]
  Run["runWithContext(ctx, handler)<br/>(AsyncLocalStorage frame)"]
  RC["createResolutionContext(container, scope)<br/>→ folds context values into metadata"]
  Sel["selectProvider(token, providers, rc)<br/>→ runs strategies in order"]
  Resolved[Chosen provider]
  Req --> Set --> Run --> RC --> Sel --> Resolved
```

關於此流程，有兩項事實值得先釐清：

1. **情境值存在於 `ContextProvider` 上，而非 `ContextManager`。** `ContextManager.getCurrentContext()` 會回傳目前啟用的 `ContextProvider`，而 `get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` 皆是*該*物件（即 `nexus/context.ts` 中的 `ContextProvider` 介面）上的方法。
2. **策略選擇是明確的呼叫動作。** 單純呼叫 `container.resolve(token)` 時，策略絕不會「自動」執行。擁有多個候選提供者的程式碼會呼叫 `ContextManager.selectProvider(token, providers, resolutionContext)`，該方法會依序遍歷已註冊的策略並回傳單一提供者（`ContextManager.selectProvider`）。其讀取的 `ResolutionContext.metadata` 是由 `createResolutionContext` 建立的，透過 `toObject()` 將目前的 `ContextProvider` 展平為一般物件（`createResolutionContext`）。

四個核心建構區塊：

- **`ContextProvider`** — 每個執行流程獨立的鍵/值容器。
- **`ContextKey<T>`** — 代表單一情境資料的強型別鍵。
- **`ResolutionStrategy`** — 將 `(candidate providers, context)` 映射為單一提供者。
- **`ContextAwareProvider`** — 其值由解析情境計算而來的提供者。

## 內建策略 {#built-in-strategies}

| 策略 | 讀取內容 |
| ----------------------- | ---------------------------------- |
| `TenantStrategy` | 來自情境的租戶 ID |
| `RoleBasedStrategy` | 目前使用者的角色 |
| `EnvironmentStrategy` | `context.metadata['environment']`（透過 `ContextKeys.Environment` 設定 — 不會自動讀取 `process.env.NODE_ENV`） |
| `FeatureFlagStrategy` | 旗標查詢 |

這些策略會與 `ContextManager` 搭配運作以驅動解析流程。

## 定義情境鍵值 {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys` 是框架所使用的預先定義鍵值註冊表（完整定義請參閱原始碼）。

## 為每個請求設定情境 {#setting-context-per-request}

`ContextManager` 擁有策略註冊表與目前啟用的情境。鍵/值存取方法——`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild`——位於 `getCurrentContext()` 所回傳的 **`ContextProvider`** 上，因此請求中介軟體會透過管理器來設定值：

`ContextManager` 不會自動註冊為容器提供者；請明確註冊一個執行個體，或從 `@omnitron-dev/titan/nexus` 呼叫 `getContextManager()`。

```typescript
import { ContextManager, ContextKeys } from '@omnitron-dev/titan/nexus';

@Injectable()
class TenantMiddleware {
  constructor(private readonly contextManager: ContextManager) {}

  async handle(ctx: any, next: () => Promise<any>) {
    const tenantId = ctx.headers.get('x-tenant-id');
    // Set on the active ContextProvider, not on the manager itself.
    this.contextManager.getCurrentContext().set(ContextKeys.Tenant, {
      id: tenantId,
      name: tenantId,
    });
    return next();
  }
}
```

若要將情境繫結至單一非同步流程——使並行請求不會互相看到彼此的值——請使用 `runWithContext` 包裝請求處理函式。目前啟用的 `ContextProvider` 會儲存在 `AsyncLocalStorage` 框架中，因此回呼內的每一次 `getCurrentContext()` 呼叫（包含跨越 `await` 之後）都會看到同一個提供者（`ContextManager.runWithContext`）：

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> Nexus `Container` 持有自己的 `ContextManager` 與根 `ContextProvider`。`container.getContext()` 會回傳該提供者，而 `container.withContext(fn)` 會在容器的情境框架內執行 `fn`（`Container.getContext` / `Container.withContext`）——這在 HTTP 層之外接線情境時相當方便。

## 端對端範例：情境驅動的提供者選擇 {#end-to-end-context-driven-provider-selection}

以下為完整迴圈範例，對應 `test/nexus/context/context.spec.ts` 中的整合測試。我們會填入請求範圍的情境、在其中執行處理函式、建立 `ResolutionContext`，並讓策略從候選陣列中挑選正確的提供者：

```typescript
import {
  ContextManager,
  ContextKeys,
  Scope,
} from '@omnitron-dev/titan/nexus';

const manager = new ContextManager(); // default strategies pre-registered

// 1. Build the request context and fill it with the facts strategies read.
const requestContext = manager.createScopedContext();
requestContext.set(ContextKeys.User, { id: '1', name: 'Ada', roles: ['admin'] });
requestContext.set(ContextKeys.Tenant, { id: 'tenant1', name: 'Acme' });
requestContext.set(ContextKeys.Environment, 'production');
requestContext.set(ContextKeys.Features, ['newUI']);

// 2. The candidate providers for one logical token. Each carries the
//    discriminator its strategy looks at (environment / tenant / feature /
//    requiredRole). These are plain descriptors, not container registrations.
const providers = [
  { environment: 'development', value: 'dev-service' },
  { environment: 'production', value: 'prod-service' },
];

// 3. Run the handler inside the context, then select.
const chosen = await manager.runWithContext(requestContext, async () => {
  const resolutionContext = manager.createResolutionContext(
    /* container */ undefined,
    Scope.Request,
  );
  // resolutionContext.metadata now contains { user, tenant, environment,
  // features, ... } flattened from the current ContextProvider.

  return manager.selectProvider(SOME_TOKEN, providers, resolutionContext);
});

chosen.value; // 'prod-service' — EnvironmentStrategy matched 'production'
```

走讀 `ContextManager.selectProvider` 的執行過程：

- 當候選提供者只有 0 或 1 個時，`selectProvider` 會直接短路回傳。
- 否則，它會**依註冊順序**（預設依序為 `environment`、`feature-flag`、`tenant`、`role-based`）疊代策略，並對每個策略呼叫 `applies(token, ctx)`。
- 第一個 `applies` 回傳 `true` 的策略會執行 `select(providers, ctx)`；若回傳真值（truthy）的提供者，即由該提供者勝出。在此範例中，`EnvironmentStrategy.applies` 為 true（metadata 中含有 `environment`），且其 `select` 符合 `provider.environment === 'production'`。
- 若沒有任何策略適用（或沒有策略選出提供者），則會退回使用 `providers[0]`。

由於 `environment` 最先註冊，當 `environment` 與 `tenant` 皆可符合時，`environment` 會優先勝出——註冊順序即為平手時的裁決依據。

## 建置情境感知提供者 {#building-a-context-aware-provider}

`createContextAwareProvider` 是 `ContextAwareProvider` 介面（`{ provide(context), canProvide?(context) }`）的身分輔助函式（位於 `nexus/context.ts` 的 `createContextAwareProvider`）。它會原封不動回傳傳入的引數，唯一的用途是提供完整的型別結構。`provide` 回呼會接收目前啟用的 `ResolutionContext` 並回傳值（或其 Promise）；選用的 `canProvide` 則允許提供者選擇不套用至特定情境：

```typescript
import { createContextAwareProvider } from '@omnitron-dev/titan/nexus';

const storageProvider = createContextAwareProvider<IStorage>({
  provide(context) {
    const tenant = context.metadata?.['tenant'];
    return tenant?.tier === 'enterprise' ? new S3Storage() : new LocalStorage();
  },
  canProvide(context) {
    return context.metadata?.['tenant'] !== undefined;
  },
});

const storage = await storageProvider.provide(resolutionContext);
```

所有分支邏輯都寫在 `provide` 內部；你可以從 `context.metadata` 讀取所需的任何資料，該物件是由 `createResolutionContext` 透過 `toObject()` 從目前的 `ContextProvider` 填入的——因此以 `ContextKeys.Tenant`（名稱為 `'tenant'`）設定的鍵值，可在 `context.metadata['tenant']` 讀取到。

這是與 `ResolutionStrategy` **截然不同**的機制。情境感知提供者會依據情境計算出*單一*值；而策略則是在*多個*預先建置的提供者之間做選擇。當該值能以低成本即時計算時，請使用情境感知提供者；當你有多個具體實作需要挑選時，請使用策略（搭配 `selectProvider`）。

## 與生命週期範圍的組合 {#composition-with-scopes}

情境提供者通常位於 `Request` 範圍中——因為情境會隨每個請求而異，解析結果也理應如此。若將情境提供者設為 `Singleton`，它只會在首次解析時計算並快取結果，進而失去情境注入的意義。

| 生命週期範圍 | 搭配情境注入時的行為 |
| ------------- | ------------------------------------------------------------- |
| `Singleton` | 策略在首次解析時執行一次；結果會永久快取 |
| `Request` | 策略在每個請求中執行一次；結果在該請求期間快取 |
| `Transient` | 每次解析時皆會執行策略 |

`Request` 幾乎總是正確的選擇。（這假設你已將 `selectProvider`/`provide` 接線至註冊於該範圍的工廠函式中——範圍決定了該工廠重新執行的頻率，而策略或情境感知的 `provide` 正是在工廠內被呼叫的。）

## `@InjectContext` 裝飾器 {#injectcontext-decorator}

`@InjectContext(key)` 是一個**參數**裝飾器，用於標記建構函式（或方法）參數，使其接收由 `ContextKey` 所識別的單一情境**值**——它不會注入 `ContextManager`：

```typescript
import { InjectContext, ContextKeys } from '@omnitron-dev/titan/nexus';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @InjectContext(ContextKeys.Tenant) private readonly tenant: { id: string; name: string },
  ) {}

  @Public()
  async whoAmI() {
    return this.tenant?.id;
  }
}
```

在底層，此裝飾器僅會記錄中繼資料：它會透過 `Reflect.defineMetadata('context:inject', …)` 將該鍵值寫入以參數索引為鍵的 `context:inject` 映射表中（`InjectContext` 裝飾器）。目前無論是 `container.resolve()` 或任何內建的 Titan 服務層，都不會自動讀取 `'context:inject'` 中繼資料——請在你自己的自訂工廠或解析器中取用它，或直接呼叫 `getContextManager().getCurrentContext().get(key)`。

請節制使用此裝飾器。將情境拉入商業邏輯程式碼中，會模糊情境注入原本想劃分的界線：理想情況下，服務應該直接被傳入正確的*實作*，而永遠不需要自行檢查情境。

## 自訂策略 {#custom-strategies}

實作 `ResolutionStrategy` —— `{ name, applies(token, ctx), select(providers, ctx) }` —— 並透過 `contextManager.registerStrategy(...)` 進行註冊：

```typescript
import type { ResolutionStrategy } from '@omnitron-dev/titan/nexus';

const PaymentTierStrategy: ResolutionStrategy = {
  name: 'payment-tier',
  applies: (_token, ctx) => ctx.metadata?.['user']?.tier !== undefined,
  select: (providers, ctx) => {
    const tier = ctx.metadata?.['user']?.tier;     // 'free' | 'premium' | …
    return providers.find((p) => p.tier === tier) ?? providers[0];
  },
};
```

`select` 會接收候選提供者**陣列**與 `ResolutionContext`，並回傳選定的提供者。`applies` 則用來控管該策略是否針對特定的 Token／情境執行。

`registerStrategy` 會以 `name` 作為策略的鍵值，因此註冊與內建策略同名的策略將會覆蓋原本的策略；若想在預設策略之外新增策略，請使用新的名稱，或呼叫 `unregisterStrategy('environment')` 移除內建策略。新註冊的策略會附加於尾端，因此會在四個預設策略*之後*才被諮詢——順序相當重要，因為第一個同時符合 `applies` 且回傳提供者的策略將會勝出（策略註冊與 `selectProvider`）。

## 反模式 {#anti-patterns}

- **將情境注入用於靜態決策。** 若「使用哪種儲存空間」在啟動時就已決定，請使用一般提供者（或在註冊時使用 `EnvironmentStrategy`）。情境注入會帶來額外的執行時期成本。
- **在服務內部手動讀取情境。** 情境注入的重點在於將決策推入策略或情境感知提供者中，而非寫進商業邏輯裡。
- **忘記設定情境。** 若策略從一個從未設定過的情境讀取 `tenant`，就會找不到任何可比對的項目，導致 `selectProvider` 退回使用 `providers[0]`。請務必確保設定情境的中介軟體在選擇發生之前（於 `runWithContext` 內部）執行。
- **帶有副作用的策略。** 策略會在解析過程中被查詢；它們應該是情境的純函式（pure functions）。
