---
sidebar_position: 3
id: "zh-tw/titan/decorators/method-traits"
slug: "/zh-tw/docs/titan/decorators/method-traits"
title: "方法特徵"
description: "在單一方法上組合裝飾器——順序、語意與常見堆疊組合。"
locale: "zh-tw"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "e02e7eb3644a17d1"
---

# 方法特徵 {#method-traits}

「方法特徵」（method trait）是透過裝飾器套用的跨切關注點。多數方法只會有一種特徵或完全沒有；某些方法則會堆疊多種特徵。

## 表達相同邏輯的兩種方式 {#two-ways-to-express-the-same-thing}

`@Public(options)` 接受與個別使用 `@Auth`、`@RateLimit`、`@Cache` 及 `@Audit` 設定相同的組態。這兩種寫法在效果上完全等價。

### 內嵌式（單一裝飾器）： {#inline-single-decorator}

```typescript
@Public({
  auth:      { roles: ['admin'] },
  rateLimit: { limit: 10, window: 60_000 },
  cache:     { ttl: 30_000 },
})
async dangerousOp(input: Input) { /* … */ }
```

### 組合式（堆疊裝飾器）： {#composed-stacked-decorators}

```typescript
@Public()
@Auth({ roles: ['admin'] })
@RateLimit({ limit: 10, window: 60_000 })
@Cache({ ttl: 30_000 })
async dangerousOp(input: Input) { /* … */ }
```

請依據專案選擇一種風格。內嵌式較為精簡；組合式由上而下閱讀較直覺，且易於分組管理。

## 順序規則（組合使用時） {#the-order-rule-when-composing}

裝飾器在宣告階段會**由外而內**求值；在呼叫階段則會**由內而外**執行。

```typescript
@Public()                                              //  ← outer, processes last
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, processes first
async dangerousOp(input: Input) { /* … */ }
```

`@Validate` 會最先執行，接著是 `@RateLimit`，然後是 `@Auth`，最後由 `@Public` 完成分派。這種執行時期的順序對於「先驗證再進行速率限制」等堆疊組合至關重要，能避免格式錯誤的請求消耗速率配額。

## 常見堆疊組合 {#common-stacks}

### 公開讀取端點 {#public-read-endpoint}

```typescript
@Public({
  cache:     { ttl: 30_000 },
  rateLimit: { limit: 100, window: 60_000 },
})
@Validate({ input: IdSchema })
async findById(id: string) { /* … */ }
```

- 快取放在最外層——命中快取時即可略過後續所有處理。
- 先進行速率限制，再進行驗證。

### 需驗證的寫入端點 {#authenticated-write-endpoint}

```typescript
@Public({
  auth:      { scopes: ['orders:write'] },
  rateLimit: { limit: 10, window: 60_000 },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- 速率限制套用於*所有*呼叫端（無論是否已通過驗證）。
- 驗證裝飾器會強制檢查權限範圍（scope）。

### 僅限管理員的端點 {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

不設速率限制——管理員操作屬於審慎且低頻的行為。
不設快取——管理員操作每次都應實際執行。

### 內部方法（非 RPC） {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

內部方法會使用 `@Retry`、`@Memoize`、`@Timeout`（來自 `/decorators/utility.ts`）等裝飾器——但不應使用 `@Public`、`@Auth` 或 `@RateLimit`，因為這些僅在網路邊界才有意義。

## 結合生命週期裝飾器 {#combining-lifecycle-decorators}

`@PostConstruct` 與 `@PreDestroy` 用於標記生命週期階段的方法。它們**不會**與方法特徵堆疊——被標記的方法會在生命週期期間執行，而不是作為一般呼叫的包裝器（wrapper）。

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

如果你需要在生命週期作業中使用記憶化（memoisation），請將具記憶化功能的輔助方法抽離出來：

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## 透過 `createMethodInterceptor` 自訂特徵 {#custom-traits-via-createmethodinterceptor}

如果你需要內建裝飾器未涵蓋的特徵，可以自行編寫：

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

自訂攔截器會與內建裝飾器一同以由內而外的方式堆疊執行。

## 類別層級與方法層級 {#class-level-vs-method-level}

許多特徵也支援套用至類別層級——它們會套用到該類別上的每一個 `@Public` 方法：

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                          // class-level
@RateLimit({ limit: 100, window: 60_000 })               // class-level
class OrdersService {
  @Public() async list() { /* inherits class-level traits */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })                    // overrides class-level
  async create(input: CreateInput) { /* … */ }
}
```

方法層級的裝飾器會針對該方法**覆寫**類別層級的設定。

## 反模式 {#anti-patterns}

- **將快取放在需驗證方法的外部。** 命中快取會略過驗證檢查——任何能預熱快取的人都能讀取其內容。請將 `@Auth` 放在 `@Cache` 外層，或使用包含使用者身分的 `keyGenerator` 依使用者分別快取。
- **將速率限制放在驗證內部。** 未經驗證的濫用請求會以全速衝擊你的驗證後端。請在驗證*之前*進行速率限制（或將速率限制套用於類別層級以涵蓋所有方法）。
- **在低成本端點上先進行速率限制再驗證。** 格式錯誤的請求應在消耗速率配額之前就被拒絕——`@Validate` 應該放在內層（最先執行）。
- **堆疊功能重疊的裝飾器。** 同時使用 `@Cache` 與 `@Memoize` 會對同一次呼叫進行兩次快取。請擇一使用——跨呼叫共享請選 `@Cache`，單一執行個體內請選 `@Memoize`。

→ 返回 [裝飾器](./index.md)。
