---
sidebar_position: 3
id: "zh-tw/titan/netron/middleware"
slug: "/zh-tw/docs/titan/netron/middleware"
title: "RPC 中介軟體"
description: "針對跨領域關注點的單次呼叫包裝。"
locale: "zh-tw"
canonicalId: "titan/netron/middleware"
canonicalSha256: "dcd77b3bb2a25a96"
---

# RPC 中介軟體 {#rpc-middleware}

RPC 中介軟體會包裝透過 HTTP 進行的 Netron 呼叫。它會在伺服器端、分派（dispatch）前後執行。適用於一致套用的跨領域關注點（cross-cutting concerns）——例如驗證檢查、速率限制、追蹤、日誌記錄與指標統計。

中介軟體是 **HTTP 傳輸層的功能**。其管線（pipeline）位於 `netron/transport/http/middleware/`，而實際對外介面為 `MiddlewarePipeline` 類別（位於 `netron/transport/http/middleware/pipeline.ts` 的 `MiddlewarePipeline`）——並不存在 `INetronMiddleware` 介面，也沒有 `netron.use()` 方法。長連線傳輸層（WebSocket / TCP / Unix）**不會**具現化此管線。它們會在封包分派時，呼叫與 HTTP 驗證中介軟體相同的叫用授權函式：包含已註冊的 ACL、宣告的方法需求以及選用的預設拒絕（default-deny）。叫用包裝器會接收產生的權限內容（authority context）。因此，本頁介紹的模式適用於透過 HTTP 提供服務的情境。（下方使用的傳輸層無關 *context* 型別 `NetronMiddlewareContext`，僅在 `netron/transport/http/middleware/types.ts` 中定義一次 `NetronMiddlewareContext`，並由 HTTP 專屬的擴充型別重複使用。）

> 請勿與包裝容器解析的 **DI 中介軟體**混淆。兩者的差異請參閱 [DI 中介軟體](../di/middleware.md)。

## 中介軟體函式 {#the-middleware-function}

中介軟體是一個純函式，而非帶有 `handle()` 方法的類別：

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
- `serviceName` / `methodName` — 正在叫用的服務與方法名稱。
- `input` — 呼叫輸入；`result` — 回傳值（於 `next()` 執行前後設定）。
- `error` — 若分派過程擲出錯誤，會設定於此。
- `metadata` — 用於存放單次呼叫資料的 `Map<string, unknown>`；驗證內容與授權標頭皆存放在此（`ctx.metadata.get('authContext')`）。
- `timing` — `{ start, middlewareTimes }`。
- `skipRemaining` — 設為 `true` 可短路跳過（short-circuit）該階段剩餘的中介軟體。

HTTP 專屬的 `HttpMiddlewareContext` 在此基礎上擴充了 `request`、`response`、`route`、`params`、`query`、`body` 與 `cookies`。

`next()` 會叫用下一個中介軟體（或進行分派）。它回傳 `Promise<void>`——本身沒有回傳值；請改為讀寫 `ctx.result`。

## 註冊中介軟體 {#registering-middleware}

中介軟體會註冊在 HTTP 伺服器的 `MiddlewarePipeline` 上，而非 `Netron` 上。該管線提供以下方法：

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

每次註冊都會接收選用的 `MiddlewareConfig`（`{ name, priority?, condition?, onError?, services?, methods? }`）與一個 `MiddlewareStage`。實務上，HTTP 伺服器會自行接線預設項目（request-id、權杖擷取、`NetronAuthMiddleware`）；應用程式啟動程式碼則在建構傳輸層的位置加入自訂中介軟體。

## 階段與執行順序 {#stages-and-order}

管線會依序執行五個**階段**（`MiddlewareStage`），而在同一階段內，中介軟體會依據 `priority` 排序（數值較小者優先執行，預設為 `100`）：

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — 最早執行；HTTP 伺服器會在此註冊 request-id 與權杖擷取。
- **`PRE_INVOKE`** — 方法執行前；驗證／授權（`NetronAuthMiddleware`）、速率限制與輸入驗證屬於此階段。
- **`POST_INVOKE` / `POST_PROCESS`** — 分派完成後；回應塑形、壓縮與日誌記錄。
- **`ERROR`** — 當某個階段擲出錯誤時執行。

請透過賦予較低的 `priority` 數值，將成本較低的檢查（例如先查詢速率限制，再進行繁重的解析）安排在昂貴操作之前。

## 自訂中介軟體 — 計時 {#a-custom-middleware--timing}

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

Titan 亦在 `NetronBuiltinMiddleware` 與 `HttpBuiltinMiddleware`（`@omnitron-dev/titan/netron/transport/http`）中隨附了現成的中介軟體工廠函式：

| 命名空間 | 現成的中介軟體輔助函式 |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware` |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## 透過裝飾器設定個別方法原則 {#per-method-policy-via-decorators}

方法裝飾器（`@Auth`、`@RateLimit`、`@Cache`）**並非**中介軟體類別——它們只是將 `reflect-metadata` 標記到方法上（`decorators/core.ts` 中的 `Auth` 裝飾器，`:805`、`:822`，用來儲存 `METHOD_AUTH` / `METHOD_RATE_LIMIT` / `METHOD_CACHE`）。驗證中介軟體（以及 WS/TCP 上的內嵌分派路徑）會讀取該中繼資料並加以執行：

```typescript
@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, window: 60_000 })
async dangerousOp() { /* … */ }
```

相同的原則也可以直接以內嵌方式寫在 `@Public` 上（`@Public({ auth: { roles: ['admin'] }, rateLimit: { limit: 5, window: 60_000 } })`）；獨立的裝飾器只是讓各個關注點在視覺上保持分離。

無論採用哪種方式，原則的強制執行都發生在管線的驗證／速率限制步驟*內部*（或在 WS/TCP 上內嵌執行）——並不存在個別方法的獨立中介軟體實例。全域步驟會負責繁重的工作（驗證權杖、解析使用者），而裝飾器中繼資料則提供具體的原則設定。

## 將中介軟體限定於特定方法 {#scoping-middleware-to-specific-methods}

目前沒有 `@Skip` 裝飾器。若要限制（或排除）中介軟體的適用範圍，請使用 `MiddlewareConfig` 上的註冊篩選器——`services` / `methods`（字串清單或 `RegExp`）以及 `condition`：

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

內建的驗證中介軟體（`createAuthMiddleware` / `NetronAuthMiddleware`）也接受 `skipServices` / `skipMethods` 選項（`AuthMiddlewareOptions`），且任何中介軟體都可以設定 `ctx.skipRemaining` 來短路跳過該階段的其餘部分（由管線在 `MiddlewarePipeline` 中檢查 `ctx.skipRemaining` 並據此處理）。

## 修改請求 {#modifying-the-request}

中介軟體可以在呼叫 `next()` 之前修改 `ctx.input`——例如正規化輸入或注入衍生資料：

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

請謹慎進行修改。個別方法的驗證更適合處理內容規則；中介軟體應專注於處理跨領域的轉換（正規化、去除前後空白、轉換為標準格式）。

## 修改回應 {#modifying-the-response}

`next()` 會執行分派並填入 `ctx.result`；你可以在這之後對其進行轉換：

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

這對於回應封包（envelopes）、版本標記或敏感資訊遮罩相當實用。

## 錯誤攔截 {#error-interception}

分派錯誤會以 `next()` 擲出例外的方式浮現（同時也會設定在 `ctx.error` 上）。常見模式如下：

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const mapErrors: MiddlewareFunction = async (ctx, next) => {
  try {
    await next();
  } catch (e) {
    if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
      // Convert framework NOT_FOUND error to project-specific shape.
      throw new ProjectNotFoundError(e.message, { /* … */ });
    }
    throw e;
  }
};
```

請避免直接吞掉錯誤。被中介軟體抑制的錯誤會變成靜默失敗；用戶端將會收到一個看似成功、卻沒有任何實際結果的回應。

## 反模式 {#anti-patterns}

- **多次呼叫 `next()`。** 結果會是未定義的（undefined）。鏈中的部分中介軟體會被執行兩次；用戶端可能會收到兩次回應，或是格式錯誤的回應。
- **依據條件跳過 `next()`。** 如果你略過了方法執行，就必須自行產生回傳值。略過執行適合用於快取中介軟體（直接回傳快取的值）；若是守衛（guard）檢查，請改用擲出錯誤的方式處理。
- **耗時的非同步工作。** 每個中介軟體都會延長呼叫的持續時間。請保持中介軟體輕量快速，或在 `next()` 回傳後再以非同步方式執行（例如非同步日誌記錄）。
- **透過全域變數在多個中介軟體之間共用狀態。** 請使用 `ctx.metadata`——它是針對單次呼叫建立且彼此隔離的。
