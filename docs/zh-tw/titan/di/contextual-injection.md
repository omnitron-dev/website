---
sidebar_position: 6
id: "zh-tw/titan/di/contextual-injection"
slug: "/zh-tw/docs/titan/di/contextual-injection"
title: "上下文注入"
description: "根據執行時期的上下文（目前使用者、環境、功能旗標、租戶）解析出不同的提供者。"
locale: "zh-tw"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "68ab158a7c82f6ab"
---

# 上下文注入 {#contextual-injection}

上下文注入（Contextual Injection）能讓單一 Token 根據執行時期上下文（例如目前使用者、啟用的租戶、環境或功能旗標）解析為**不同的提供者**。相同的相依性、不同的實作，會依每個請求或每個作用域來挑選。

整個子系統位於 [`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/titan/src/nexus/context.ts)，包含四個核心部分：

- **`ContextProvider`** — 一個鍵／值形式的上下文資料集（`get`/`set`/`has`/…），支援透過父層鏈進行繼承。
- **`ContextManager`** — 持有目前啟用的 `ContextProvider`（透過 `AsyncLocalStorage` 依非同步流程進行隔離）以及解析策略的註冊表。
- **`ResolutionStrategy`** — `{ name, applies(token, ctx), select(providers, ctx) }`；在給定候選提供者陣列與 `ResolutionContext` 後，從中挑選一個提供者。
- **`ContextAwareProvider`** — `{ provide(ctx), canProvide?(ctx) }`；其提供的值是根據解析上下文計算出來的提供者。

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

## 何時需要它 {#when-you-need-it}

以下三個場景最終都可歸結為「這個相依性取決於發出請求的對象」：

1. **多租戶（Multi-tenancy）。** 租戶 A 使用與租戶 B 不同的儲存後端。
2. **功能旗標（Feature flags）。** 新使用者取得新的付款處理器；舊使用者則使用既有的傳統處理器。
3. **依角色區分的行為。** 管理員會看到具備稽核功能的查詢；一般使用者則看到一般查詢。

若沒有上下文注入，你得在每個使用端都寫上 `if (tenant === 'X') { useA() } else { useB() }`。上下文注入則將這項決策移入容器中處理。

## 解析過程如何傳遞上下文 {#how-resolution-threads-context}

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

關於此流程，有兩項重點值得先釐清：

1. **上下文值存在於 `ContextProvider` 上，而非 `ContextManager`。** `ContextManager.getCurrentContext()` 會回傳目前啟用的 `ContextProvider`，而 `get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` 全都是*該*物件（即 `nexus/context.ts` 中的 `ContextProvider` 介面）上的方法。
2. **策略挑選是一項明確的呼叫。** 策略絕不會在單純呼叫 `container.resolve(token)` 時「自動」執行。針對某個 Token 擁有多個候選提供者的程式碼，會呼叫 `ContextManager.selectProvider(token, providers, resolutionContext)`，該方法會遍歷已註冊的策略並回傳一個提供者（`ContextManager.selectProvider`）。它所讀取的 `ResolutionContext.metadata` 是由 `createResolutionContext` 建立的，該函式會透過 `toObject()` 將目前的 `ContextProvider` 扁平化為一般物件（`createResolutionContext`）。

四個建構要素：

- **`ContextProvider`** — 每個流程專屬的鍵／值資料集。
- **`ContextKey<T>`** — 用於單一上下文項目的具型別鍵值。
- **`ResolutionStrategy`** — 將 `(candidate providers, context)` 對應為 `one provider`。
- **`ContextAwareProvider`** — 其提供的值會根據解析上下文計算而來的提供者。

## 內建策略 {#built-in-strategies}

| 策略 | 讀取的內容 |
| ----------------------- | ---------------------------------- |
| `TenantStrategy` | 上下文中的租戶 ID |
| `RoleBasedStrategy` | 目前使用者的角色 |
| `EnvironmentStrategy` | NODE_ENV / 由組態驅動的環境 |
| `FeatureFlagStrategy` | 旗標查詢 |

這些策略會與 `ContextManager` 搭配運作來驅動解析。

## 定義上下文鍵 {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys` 是框架所使用的預先定義鍵註冊表（完整標準集合請參閱原始碼）。

## 為每個請求設定上下文 {#setting-context-per-request}

`ContextManager` 擁有策略註冊表與目前啟用的上下文。鍵／值存取方法——`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild`——位於 `getCurrentContext()` 所回傳的 **`ContextProvider`** 上，因此請求中介軟體（Middleware）會透過管理器來設定值：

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

若要將上下文繫結至單一非同步流程——讓並行請求不會彼此看到對方的值——請將請求處理函式包裝在 `runWithContext` 中。目前啟用的 `ContextProvider` 會儲存在 `AsyncLocalStorage` 框架（Frame）內，因此回呼函式內部（包含跨 `await` 呼叫）的每一次 `getCurrentContext()` 呼叫都會看到相同的提供者（`ContextManager.runWithContext`）：

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> Nexus `Container` 持有自身的 `ContextManager` 與根 `ContextProvider`。`container.getContext()` 會回傳該提供者，而 `container.withContext(fn)` 則會在容器的上下文框架內執行 `fn`（`Container.getContext` / `Container.withContext`）——當你在 HTTP 層之外接線上下文時相當方便。

## 端對端範例：由上下文驅動的提供者挑選 {#end-to-end-context-driven-provider-selection}

以下為完整流程，對應 `test/nexus/context/context.spec.ts` 中的整合測試。我們會填入請求作用域的上下文、在其中執行處理函式、建立 `ResolutionContext`，並讓策略從候選陣列中挑選出正確的提供者：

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

逐步解析 `ContextManager.selectProvider`：

- 當候選提供者只有 0 或 1 個時，`selectProvider` 會直接短路回傳。
- 否則，它會**依照註冊順序**（預設依序為 `environment`、`feature-flag`、`tenant`、`role-based`）逐一走訪策略，並對每個策略呼叫 `applies(token, ctx)`。
- 第一個讓 `applies` 回傳 `true` 的策略會執行 `select(providers, ctx)`；若該呼叫回傳有效的（Truthy）提供者，則由該提供者勝出。在此範例中，`EnvironmentStrategy.applies` 為 true（中繼資料包含 `environment`），且其 `select` 符合 `provider.environment === 'production'`。
- 若沒有任何策略適用（或沒有策略挑選出結果），則退回使用 `providers[0]`。

由於 `environment` 最先註冊，當兩者都能符合條件時，`environment` 會優先於 `tenant` —— 註冊順序即為決定優先權的依據。

## 建立上下文感知提供者 {#building-a-context-aware-provider}

`createContextAwareProvider` 是針對 `ContextAwareProvider` 介面——`{ provide(context), canProvide?(context) }`（`nexus/context.ts` 中的 `createContextAwareProvider`）——所提供的識別輔助函式（Identity helper）。它會原封不動地回傳傳入的引數，唯一的用途是為你提供具備型別的結構。`provide` 回呼函式會接收目前啟用的 `ResolutionContext` 並回傳值（或其 Promise）；選用的 `canProvide` 則能讓提供者選擇退出特定上下文：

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

所有分支邏輯都在 `provide` 內部處理；你可從 `context.metadata` 讀取任何所需的資訊，該物件是由 `createResolutionContext` 透過 `toObject()` 從目前的 `ContextProvider` 填入的——因此以 `ContextKeys.Tenant`（名稱為 `'tenant'`）設定的鍵值，可在 `context.metadata['tenant']` 讀取。

這與 `ResolutionStrategy` 是**截然不同**的機制。上下文感知提供者是根據上下文計算出*單一*值；策略則是在*多個*預先建立的提供者之間進行挑選。當該值適合直接就地計算且成本低廉時，請使用上下文感知提供者；當你有多個具體實作可供挑選時，則應使用策略（搭配 `selectProvider`）。

## 與作用域的組合 {#composition-with-scopes}

上下文提供者通常存在於 `Request` 作用域中——上下文會隨每個請求而異，因此解析結果也應隨之改變。若為 `Singleton` 的上下文提供者，只會在第一次解析時執行並快取結果，這就違背了原本的用意。

| 作用域 | 在上下文中的行為 |
| ------------- | ------------------------------------------------------------- |
| `Singleton` | 策略僅在首次解析時執行一次；結果會永久快取 |
| `Request` | 策略在每個請求中執行一次；結果會在該請求期間快取 |
| `Transient` | 每次解析都會重新執行策略 |

`Request` 幾乎總是正確的選擇。（這前提是你已將 `selectProvider`/`provide` 接線至該作用域註冊的工廠函式中——作用域控制該工廠函式重新執行的頻率，而該工廠函式正是呼叫策略或上下文感知 `provide` 的地方。）

## `@InjectContext` 裝飾器 {#injectcontext-decorator}

`@InjectContext(key)` 是一個**參數**裝飾器，用於標記建構函式（或方法）的參數，使其接收由 `ContextKey` 識別的單一上下文**值**——它不會注入 `ContextManager`：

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

在底層，此裝飾器只負責記錄中繼資料：它會透過 `Reflect.defineMetadata('context:inject', …)` 將鍵寫入以參數索引為鍵的 `context:inject` 對映表中（即 `InjectContext` 裝飾器）。整合的執行時期會讀取該中繼資料，並為標記的參數提供 `getCurrentContext().get(key)`。（單純的 `container.resolve()` 本身不會解譯 `context:inject` —— 它是由建立執行個體的服務層來取用的。）

請謹慎使用。將上下文拉入商業邏輯程式碼中，會模糊上下文注入原本想劃清的界線：理想情況下，服務應該直接拿到正確的*實作*，而永遠不需要自行檢查上下文。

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

`select` 會接收候選提供者**陣列**與 `ResolutionContext`，並回傳所選定的提供者。`applies` 則控制針對特定的 Token／上下文是否要執行該策略。

`registerStrategy` 會以 `name` 作為策略的鍵，因此註冊名稱與內建策略相同的策略將會取代原本的策略；若想在預設策略之外新增策略，請使用全新的名稱，或呼叫 `unregisterStrategy('environment')` 來移除內建策略。新註冊的策略會附加在最後，因此會在四個預設策略*之後*才被查詢——順序非常重要，因為第一個同時滿足 `applies` 並回傳提供者的策略將會勝出（策略註冊與 `selectProvider`）。

## 反模式 {#anti-patterns}

- **將上下文注入用於靜態決策。** 如果「要使用哪個儲存後端」在啟動時就已經決定，請使用一般提供者（或在註冊時使用 `EnvironmentStrategy`）。上下文機制會帶來額外的執行時期成本。
- **在服務內部手動讀取上下文。** 上下文注入的重點在於將決策推入策略或上下文感知提供者，而不是寫在商業邏輯裡。
- **忘記設定上下文。** 若策略從一個從未設定過的上下文讀取 `tenant`，就會找不到任何匹配條件，進而導致 `selectProvider` 退回使用 `providers[0]`。請務必確保設定上下文的中介軟體（在 `runWithContext` 內）會在挑選邏輯發生之前執行。
- **帶有副作用的策略。** 策略會在解析期間被查詢；它們應該保持為只依賴上下文的純函式（Pure function）。
