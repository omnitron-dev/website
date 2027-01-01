---
sidebar_position: 3
id: "zh-tw/titan/decorators/method-traits"
slug: "/zh-tw/docs/titan/decorators/method-traits"
title: "方法特徵"
description: "在單一方法上組合裝飾器——順序、語意與常見堆疊組合。"
locale: "zh-tw"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "7dd2a85bbf6ada57"
---

# 方法特徵 {#method-traits}

「方法特徵（method trait）」是透過裝飾器套用的橫切關注點。
大多數方法只有一個特徵或完全沒有；某些方法則會堆疊多個特徵。

## 表達相同概念的兩種方式 {#two-ways-to-express-the-same-thing}

`@Public(options)` 接受的中繼資料與 `@Auth`、`@RateLimit` 及
`@Cache` 個別設定的相同（目前沒有 `@Audit` 裝飾器；`audit` 與
`prefetch` 僅作為 `@Public(options)` 內的中繼資料鍵存在）。

> **執行時期強制執行說明：** Netron 會在分派期間強制執行 `@Auth` / `@Public({ auth })`、
> `transports`、`readonly` 與 `holds`。來自 `@omnitron-dev/titan/decorators` 的 `@RateLimit`、`@Cache`、
> `audit` 與 `prefetch` 僅會儲存
> Reflect 中繼資料——Netron **不會**據此強制執行速率限制或回應快取。
> 請透過 `TransportRequestLimiter`、HTTP 中介軟體或 `@omnitron-dev/titan-ratelimit` 強制執行速率限制，並使用 `@omnitron-dev/titan-cache` 進行共用快取。

### 內聯寫法（單一裝飾器）： {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### 組合寫法（堆疊裝飾器）： {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

請依專案需求選擇一種風格。內聯寫法較為精簡；組合寫法由上而下閱讀，且便於分組。

## 順序規則（組合使用時） {#the-order-rule-when-composing}

中繼資料裝飾器（`@Public`、`@Auth`、`@Validate`、`@RateLimit`、`@Cache`）
只會呼叫 `Reflect.defineMetadata(...)`——重新排列它們的順序**不會**改變呼叫時期的執行順序，該順序由 Netron 固定的請求管線所控制（傳輸層准入 → 身分驗證／授權 → 類別層級 `@Contract` 輸入驗證 → 方法呼叫）。請記住 `@Validate` 只有在透過 `new ValidationMiddleware(new ValidationEngine())` 包裝時才會執行；若要啟用自動 Netron RPC 輸入驗證，請在 `@Service` 上方附加類別層級的 `@Contract`。

包裝攔截器（`@Memoize`、`@Retry`、`@Retryable`、`@Timeout`、`@Log`、
`@Monitor`、`@Deprecated` 以及自訂的 `createMethodInterceptor` 裝飾器）
會替換 `descriptor.value`：TypeScript 會由下而上套用裝飾器，因此最外層的包裝器在進入呼叫時會**最先**執行，在回傳時則**最後**執行。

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

- 使用 `TransportRequestLimiter` 或 `@omnitron-dev/titan-ratelimit` 強制執行傳輸層／個別用戶端的速率配額。
- Auth 會在處理函式執行前強制驗證所需的範圍（scope）。

### 僅限管理員的端點 {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

不設速率限制——管理員操作是審慎且不頻繁的。
不設快取——管理員操作應每次都實際執行。

### 內部方法（非 RPC） {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

內部方法使用 `@Retry`、`@Retryable`、`@Memoize`、`@Timeout`（皆由 `@omnitron-dev/titan/decorators` 匯出）——而不使用套用於 RPC 邊界的 `@Public` 或 `@Auth`。

## 結合生命週期裝飾器 {#combining-lifecycle-decorators}

`@PostConstruct` 與 `@PreDestroy` 用於標記生命週期階段的方法。
它們**不會**與方法特徵堆疊——被標記的方法會在生命週期期間執行，而不是作為一般呼叫的包裝器。

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

若需要在生命週期作業中使用記憶化（memoisation），請將記憶化輔助方法獨立抽離：

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## 透過 `createMethodInterceptor` 自訂特徵 {#custom-traits-via-createmethodinterceptor}

如果內建特徵無法滿足您的需求，可以自行撰寫：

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

自訂攔截器會與內建攔截器由內而外依序堆疊。

## 類別層級與方法層級 {#class-level-vs-method-level}

`@Auth`、`@RateLimit` 與 `@Cache` **僅為方法裝飾器**——將其套用於類別會導致 TypeScript 編譯失敗，並寫入 Netron 方法讀取器絕不會查詢的中繼資料。服務層級的預設設定應放在 `@Service(...)` 上（例如 `transports` 或 `contract`）或 Netron 中介軟體中，而個別方法的授權則直接放在每個 `@Public()` 方法上。

> **傳輸選項型別有所差異：** `@Service({ transports })` 接受
> `ITransport[]` **執行個體**（傳入字串會在類別裝飾時期拋出 `BadRequest`），而 `@Public({ transports })` 則接受 `string[]` 傳輸名稱。

```typescript
import { Auth, Public, Service } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';

@Service({
  name: 'orders',
  version: '1.0.0',
  transports: [new HttpTransport(), new WebSocketTransport()],
})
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

- **將 `@Auth` 或 `@RateLimit` 套用於類別。** 兩者皆為僅限方法使用的裝飾器；請將 `@Auth` 放在每個受保護的 `@Public()` 方法上。
- **依賴僅寫入中繼資料的 `@RateLimit` / `@Cache` 來強制執行限制或快取。** 兩者在 Netron 執行時期皆不會實際執行；請改用 `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` 與 `@omnitron-dev/titan-cache`。
- **誤以為裝飾器的宣告順序會改變 Netron 管線順序。** 中繼資料裝飾器（`@Public`、`@Auth`、`@Validate`）不會包裝方法；只有 `createMethodInterceptor` 包裝器會依順序堆疊。
- **在已驗證主體（authenticated principals）之間共用每個執行個體的 `@Memoize`。** `@Memoize` 僅依據序列化的引數作為鍵值——若方法的結果會依呼叫者身分而異，切勿在未將主體納入鍵值的情況下使用它。

→ 返回[裝飾器](./index.md)。
