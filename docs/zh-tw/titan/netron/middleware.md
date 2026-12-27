---
sidebar_position: 3
id: "zh-tw/titan/netron/middleware"
slug: "/zh-tw/docs/titan/netron/middleware"
title: "RPC 中介軟體"
description: "針對橫切關注點的單次呼叫包裝。"
locale: "zh-tw"
canonicalId: "titan/netron/middleware"
canonicalSha256: "ecf71613ca05ed8b"
---

# RPC 中介軟體 {#rpc-middleware}

RPC 中介軟體會包裝透過 HTTP 進行的 Netron 呼叫。它會在伺服器端執行，並環繞在分派（dispatch）前後。請將它用於一致套用的橫切關注點——例如身分驗證檢查、速率限制、追蹤、日誌記錄與指標收集。

中介軟體是**一項 HTTP 傳輸層功能**。其管線位於 `netron/transport/http/middleware/`，而實際的對外介面是 `MiddlewarePipeline` 類別（`netron/transport/http/middleware/pipeline.ts` 中的 `MiddlewarePipeline`）——系統中並沒有 `INetronMiddleware` 介面，也沒有 `netron.use()` 方法。持續性傳輸層（WebSocket / TCP / Unix）**不會**實體化此管線。它們會在封包分派時呼叫與 HTTP 身分驗證中介軟體相同的呼叫授權函式：包含已註冊的 ACL、宣告的方法需求以及可選的預設拒絕（default-deny）設定。呼叫包裝器會接收產生的權限上下文。因此，本頁中的模式僅適用於透過 HTTP 提供服務的情境。（以下使用的傳輸層無關*上下文*型別 `NetronMiddlewareContext` 僅在 `netron/transport/http/middleware/types.ts` 中定義為 `NetronMiddlewareContext`，並由 HTTP 專屬的擴充型別重複使用。）

> 請勿與包裝容器解析（container resolution）的 **DI 中介軟體**混淆。兩者的區別請參閱 [DI 中介軟體](../di/middleware.md)。

## 中介軟體函式 {#the-middleware-function}

中介軟體是一個單純的函式，而非帶有 `handle()` 方法的類別：

```typescript
import {
  type MiddlewareFunction,
  type NetronMiddlewareContext,
  MiddlewareStage,
} from '@omnitron-dev/titan/netron/transport/http/middleware';

const timing: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  await next();                       // returns void; result lives on ctx.result
  record(ctx.serviceName, ctx.methodName, performance.now() - t0);
};
```

`ctx`（`NetronMiddlewareContext`）包含以下屬性：

- `peer` — 處理該次呼叫的 `LocalPeer | RemotePeer`。
- `serviceName` / `methodName` — 正在被呼叫的服務與方法名稱。
- `input` — 呼叫的輸入值；`result` — 回傳值（於 `next()` 前後設定）。
- `error` — 若分派過程拋出錯誤則會設定此屬性。
- `metadata` — 用於存放單次呼叫資料的 `Map<string, unknown>`；身分驗證上下文與授權標頭皆存放在此（`ctx.metadata.get('authContext')`）。
- `timing` — `{ start, middlewareTimes }`。
- `skipRemaining` — 設為 `true` 可短路跳過目前階段的其餘部分。

HTTP 專屬的 `HttpMiddlewareContext` 會在此基礎上擴充 `request`、`response`、`route`、`params`、`query`、`body` 與 `cookies`。

`next()` 會呼叫下一個中介軟體（或進行分派）。它回傳 `Promise<void>`——沒有需要回傳的結果；請改為讀寫 `ctx.result`。

## 註冊中介軟體 {#registering-middleware}

中介軟體是註冊在 HTTP 伺服器的 `MiddlewarePipeline` 上，而非 `Netron` 上。該管線提供以下方法：

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

每次註冊皆可傳入一個可選的 `MiddlewareConfig`（`{ name, priority?, condition?, onError?, services?, methods? }`）與一個 `MiddlewareStage`。實務上，HTTP 伺服器會自行串接預設項目（request-id、權杖擷取、`NetronAuthMiddleware`）；而應用程式啟動（bootstrap）程式碼則會在建構傳輸層的位置加入自訂中介軟體。

## 階段與執行順序 {#stages-and-order}

管線會依五個**階段**（`MiddlewareStage`）執行，而在同一階段內，中介軟體會依據 `priority` 排序（數值較小者先執行，預設為 `100`）：

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — 最早執行；HTTP 伺服器會在此註冊 request-id 與權杖擷取。
- **`PRE_INVOKE`** — 在方法執行之前；身分驗證／授權（`NetronAuthMiddleware`）、速率限制與輸入驗證皆屬於此階段。
- **`POST_INVOKE` / `POST_PROCESS`** — 在分派之後；負責回應塑形（response shaping）、壓縮與日誌記錄。
- **`ERROR`** — 當某個階段拋出錯誤時執行。

透過賦予較低的 `priority` 數值，將開銷較小的檢查放在開銷較大的操作之前（例如在繁重的解析工作前先進行速率限制查詢）。

## 自訂中介軟體——計時範例 {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }).observe(performance.now() - t0);
  } catch (e) {
    metrics.histogram('rpc.duration_ms', {
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }).observe(performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan 也在 `NetronBuiltinMiddleware`（指標、日誌記錄、斷路器、重試、快取等）與 `HttpBuiltinMiddleware`（CORS、壓縮、請求主體解析、安全性標頭）上提供了現成的工廠函式。

## 透過裝飾器設定個別方法策略 {#per-method-policy-via-decorators}

方法裝飾器（`@Auth`、`@RateLimit`、`@Cache`）**並不是**中介軟體類別——它們是透過 `reflect-metadata` 將中繼資料標記到方法上（位於 `decorators/core.ts` 中的 `Auth` 裝飾器，`:805`、`:822`，儲存 `METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE`）。身分驗證中介軟體（以及在 WS/TCP 上的內嵌分派路徑）會讀取該中繼資料並強制執行：

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

相同的策略也可以直接內嵌寫在 `@Public` 本身上（`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`）；使用獨立的裝飾器只是為了在視覺上將不同的關注點區隔開來。

無論採用哪種方式，策略強制執行都是發生在管線的身分驗證／速率限制步驟*內部*（或在 WS/TCP 上內嵌執行）——並不存在額外獨立的個別方法中介軟體執行個體。全域步驟會處理繁重的工作（驗證權杖、解析使用者）；而裝飾器的中繼資料則負責提供具體的策略規則。

## 將中介軟體限定於特定方法 {#scoping-middleware-to-specific-methods}

系統中沒有 `@Skip` 裝飾器。若要限制（或排除）中介軟體的套用範圍，請使用 `MiddlewareConfig` 上的註冊過濾條件——`services` / `methods`（字串清單或 `RegExp`）以及 `condition`：

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

內建的身分驗證中介軟體（`createAuthMiddleware` / `NetronAuthMiddleware`）也接受 `skipServices` / `skipMethods` 選項（`AuthMiddlewareOptions`），且任何中介軟體皆可設定 `ctx.skipRemaining` 來短路跳過該階段的其餘部分（由 `MiddlewarePipeline` 中的 `ctx.skipRemaining` 檢查處理）。

## 修改請求 {#modifying-the-request}

中介軟體可以在呼叫 `next()` 之前變更 `ctx.input`——例如正規化輸入資料或注入衍生資料：

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

請謹慎變更輸入資料。內容規則更適合交由個別方法的驗證處理；中介軟體應專注於橫切性的轉換工作（例如正規化、修剪空白、轉換為標準格式）。

## 修改回應 {#modifying-the-response}

`next()` 會執行分派並填入 `ctx.result`；你可以在之後對其進行轉換：

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

這對於加上回應封裝（response envelope）、版本標記或敏感資訊遮罩非常實用。

## 錯誤攔截 {#error-interception}

分派過程中的錯誤會透過 `next()` 拋出（同時也會設定在 `ctx.error` 上）。常見模式如下：

```typescript
const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof NotFoundError) {
      // Convert framework error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

請避免吞掉錯誤。若中介軟體將錯誤壓制下來，就會變成靜默失敗（silent failure）；用戶端將收到一個沒有實際結果的成功回應。

## 反模式 {#anti-patterns}

- **多次呼叫 `next()`。** 其結果是未定義的。呼叫鏈中的部分中介軟體將會執行兩次；用戶端可能會收到兩個回應或格式損壞的回應。
- **依據條件跳過 `next()`。** 如果你繞過了目標方法，就必須自行產生一個回傳值。繞過適合用於快取中介軟體（直接回傳快取值）；若是守衛（guard）邏輯，則應該改為拋出錯誤。
- **長時間執行的非同步工作。** 每個中介軟體都會延長呼叫時間。請保持中介軟體輕快，或在 `next()` 回傳之後再以非同步方式執行（例如非同步日誌記錄）。
- **透過全域變數在中介軟體之間共享狀態。** 請使用 `ctx.metadata`——它是針對單次呼叫且彼此隔離的。
