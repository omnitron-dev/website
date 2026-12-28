---
sidebar_position: 3
id: "zh-tw/titan/decorators/method-traits"
slug: "/zh-tw/docs/titan/decorators/method-traits"
title: "方法特徵"
description: "在單一方法上組合裝飾器 — 順序、語意與常見堆疊組合。"
locale: "zh-tw"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "3d4bd23db5bdbc11"
---

# 方法特徵 {#method-traits}

「方法特徵」（method trait）是透過裝飾器套用的跨領域關注點（cross-cutting concern）。大多數方法只有一個或沒有特徵；有些方法則會堆疊多個特徵。

## 表達相同邏輯的兩種方式 {#two-ways-to-express-the-same-thing}

`@Public(options)` 接受與 `@Auth`、`@RateLimit` 及 `@Cache` 個別設定相同的中介資料（目前沒有 `@Audit` 裝飾器；`audit` 與 `prefetch` 僅作為中介資料鍵存在於 `@Public(options)` 中）。

> **執行時期強制執行注意事項：** Netron 會在分派（dispatch）期間強制執行 `@Auth` / `@Public({ auth })`、`transports`、`readonly` 與 `holds`。來自 `@omnitron-dev/titan/decorators` 的 `@RateLimit`、`@Cache`、`audit` 與 `prefetch` 僅用於儲存 Reflect 中介資料 — Netron **不會**據此強制執行速率限制或回應快取。請透過 `TransportRequestLimiter`、HTTP 中介軟體或 `@omnitron-dev/titan-ratelimit` 來強制執行速率限制，並使用 `@omnitron-dev/titan-cache` 進行共用快取。

### 內聯式（單一裝飾器）： {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### 組合式（堆疊裝飾器）： {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

請依據專案需求選擇一種風格。內聯式較為精簡；組合式則可由上而下閱讀且容易分組。

## 組合時的順序規則 {#the-order-rule-when-composing}

中介資料裝飾器（`@Public`、`@Auth`、`@Validate`、`@RateLimit`、`@Cache`）只會呼叫 `Reflect.defineMetadata(...)` — 重新排列它們並**不會**改變呼叫時的執行順序，該順序由 Netron 固定的請求管線控制（傳輸准入 → 身分驗證／授權 → 資料驗證 → 方法呼叫）。

包裝攔截器（`@Memoize`、`@Retry`、`@Retryable`、`@Timeout`、`@Log`、`@Monitor`、`@Deprecated`，以及自訂的 `createMethodInterceptor` 裝飾器）會替換 `descriptor.value`：TypeScript 是由下而上套用裝飾器，因此最外層的包裝器會在進入呼叫時**最先**執行，並在回傳時**最後**執行。

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## 常見堆疊組合 {#common-stacks}

### 公開讀取端點 {#public-read-endpoint}

```typescript
@Public()
@Validate({ input: IdSchema })
async findById(id: string) {
  return this.cache.getOrSet(`user:${id}`, () => this.repo.findById(id), 30_000);
}
```

### 需驗證的寫入端點 {#authenticated-write-endpoint}

```typescript
@Public({
  auth: { scopes: ['orders:write'] },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- 使用 `TransportRequestLimiter` 或 `@omnitron-dev/titan-ratelimit` 強制執行傳輸層／個別用戶端的速率預算。
- 驗證會在處理函式執行前強制檢查所需的權限範圍（scope）。

### 僅限管理員的端點 {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

無速率限制 — 管理員操作是有意識且不頻繁的。無快取 — 管理員操作應每次都實際執行。

### 內部方法（非 RPC） {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

內部方法使用 `@Retry`、`@Retryable`、`@Memoize`、`@Timeout`（皆由 `@omnitron-dev/titan/decorators` 匯出）— 而非套用於 RPC 邊界的 `@Public` 或 `@Auth`。

## 結合生命週期裝飾器 {#combining-lifecycle-decorators}

`@PostConstruct` 與 `@PreDestroy` 用於標記生命週期階段的方法。它們**不會**與方法特徵堆疊 — 被標記的方法是在生命週期期間執行，而非作為一般呼叫的包裝器。

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

若需要在生命週期作業中使用記憶化（memoisation），請將記憶化的輔助方法抽取出來：

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## 透過 `createMethodInterceptor` 自訂特徵 {#custom-traits-via-createmethodinterceptor}

若您需要內建功能未涵蓋的特徵，可以自行撰寫：

```typescript
import { createMethodInterceptor } from '@omnitron-dev/titan/decorators';

const AuditLog = createMethodInterceptor<{ resource: string }>(
  'AuditLog',
  async (originalMethod, args, context) => {
    const result = await originalMethod(...args);
    auditLog.append({
      resource: context.options?.resource,
      method:   context.propertyKey,
      args,
      at: Date.now(),
    });
    return result;
  },
);
```

使用方式：

```typescript
@Public()
@AuditLog({ resource: 'orders' })
async create(input: Input) { /* … */ }
```

自訂攔截器會與內建攔截器由內而外堆疊。

## 類別層級 vs 方法層級 {#class-level-vs-method-level}

`@Auth`、`@RateLimit` 與 `@Cache` **僅為方法裝飾器** — 將它們套用於類別上會導致 TypeScript 編譯失敗，且寫入的中介資料永遠不會被 Netron 的方法讀取器讀取。服務層級的預設設定應放在 `@Service(...)` 上（例如 `transports`）或 Netron 中介軟體中，而個別方法的授權則應直接加在每個 `@Public()` 方法上：

```typescript
@Service({ name: 'orders', version: '1.0.0', transports: ['http', 'ws'] })
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* ... */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* ... */ }
}
```

## 反模式 {#anti-patterns}

- **將 `@Auth` 或 `@RateLimit` 套用於類別。** 兩者皆為僅限方法的裝飾器；請將 `@Auth` 加在每個受保護的 `@Public()` 方法上。
- **依賴僅含中介資料的 `@RateLimit` / `@Cache` 來強制執行。** 兩者在 Netron 執行時期皆不會實際執行；請改用 `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` 與 `@omnitron-dev/titan-cache`。
- **假設裝飾器的宣告順序會重新排列 Netron 的管線。** 中介資料裝飾器（`@Public`、`@Auth`、`@Validate`）不會包裝方法；只有 `createMethodInterceptor` 包裝器會依順序堆疊。
- **在已驗證的主體（principal）之間共用個別實例的 `@Memoize`。** `@Memoize` 僅以序列化後的引數作為鍵值 — 若方法的結果會因呼叫者身分而異，除非將主體納入鍵值中，否則切勿對其使用 `@Memoize`。

→ 返回[裝飾器](./index.md)。
