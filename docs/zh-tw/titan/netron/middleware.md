---
sidebar_position: 3
id: "zh-tw/titan/netron/middleware"
slug: "/zh-tw/docs/titan/netron/middleware"
title: "RPC 中介軟體"
description: "針對橫切關注點的逐次呼叫封裝。"
locale: "zh-tw"
canonicalId: "titan/netron/middleware"
canonicalSha256: "a079a8ed4c3b3a72"
---

# RPC 中介軟體 {#rpc-middleware}

RPC 中介軟體會封裝透過 HTTP 傳送的 Netron 呼叫，並在伺服器端的分派（dispatch）前後執行。適合用於統一套用的橫切關注點（cross-cutting concerns），例如驗證檢查、速率限制、追蹤、日誌記錄與指標收集。

中介軟體是**一種 HTTP 傳輸層功能**。其管線位於 `netron/transport/http/middleware/`，而實際對外介面是 `MiddlewarePipeline` 類別（位於 `netron/transport/http/middleware/pipeline.ts` 的 `MiddlewarePipeline`）——並不存在 `INetronMiddleware` 介面，也沒有 `netron.use()` 方法。持久性傳輸（WebSocket / TCP / Unix）**不會**實例化此管線；它們在封包分派時，會呼叫與 HTTP 驗證中介軟體相同的調用授權函式：包含已註冊的 ACL、宣告的方法需求以及選用的預設拒絕（default-deny）設定。調用封裝器會接收產生的授權內容（authority context）。因此，本頁所介紹的模式適用於透過 HTTP 提供服務的情境。（下方使用的傳輸無關 *context* 型別 `NetronMiddlewareContext`，僅定義一次於 `netron/transport/http/middleware/types.ts` 中的 `NetronMiddlewareContext`，並由 HTTP 專屬擴充型別重複使用。）

> 請勿與封裝容器解析的 **DI 中介軟體**混淆。兩者的差異請參閱 [DI 中介軟體](../di/middleware.md)。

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

- `peer` — 處理該呼叫的 `LocalPeer | RemotePeer`。
- `serviceName` / `methodName` — 被調用的服務與方法名稱。
- `input` — 呼叫的輸入；`result` — 回傳值（在 `next()` 前後設定）。
- `error` — 若分派過程擲出錯誤則會設定此欄位。
- `metadata` — 用於儲存逐次呼叫資料的 `Map<string, unknown>`；驗證內容與授權標頭都存放於此（`ctx.metadata.get('authContext')`）。
- `timing` — `{ start, middlewareTimes }`。
- `signal` / `deadline` — 選用的 `AbortSignal` 與本機 `performance.now()` 調用期限，與 `getCurrentInvocationContext()` 共用。
- `skipRemaining` — 設為 `true` 可短路跳過該階段剩餘的中介軟體。

HTTP 專屬的 `HttpMiddlewareContext` 在此基礎上擴充了 `request`、`response`、`route`、`params`、`query`、`body`、`cookies`。

`next()` 會調用下一個中介軟體（或進行分派）。它回傳 `Promise<void>`——沒有可回傳的結果值；請改為讀寫 `ctx.result`。

## 註冊中介軟體 {#registering-middleware}

中介軟體是註冊在 HTTP 伺服器的 `MiddlewarePipeline`（`httpServer.globalPipeline`）上，而非 `Netron`。該管線提供以下方法：

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

每次註冊皆可傳入選用的 `MiddlewareConfig`（`{ name, priority?, condition?, onError?, services?, methods? }`）與一個 `MiddlewareStage`。實務上，HTTP 伺服器會自行掛載預設項目（request-id、權杖擷取、`NetronAuthMiddleware`）；應用程式啟動程式碼則會在建構傳輸層時加入自訂中介軟體。

## 階段與執行順序 {#stages-and-order}

管線依序執行五個**階段**（`MiddlewareStage`），而在同一階段內，中介軟體會依據 `priority` 排序（數值越小越先執行，預設為 `100`）：

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — 最早執行；HTTP 伺服器會在此註冊 request-id 與權杖擷取。
- **`PRE_INVOKE`** — 在方法執行前；驗證／授權（`NetronAuthMiddleware`）、速率限制與輸入驗證屬於此階段。
- **`POST_INVOKE` / `POST_PROCESS`** — 在分派之後；回應格式調整、壓縮與日誌記錄。
- **`ERROR`** — 當某個階段擲出錯誤時執行。

請為成本較低的檢查（例如在繁重的解析之前進行速率限制查詢）設定較小的 `priority`，使其優先執行。

## 自訂中介軟體 — 計時 {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

const timingMiddleware: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  try {
    await next();
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'ok',
    }, performance.now() - t0);
  } catch (e) {
    metrics.recordTyped('histogram', 'rpc_duration_ms', {
      app:     'my-api',
      service: ctx.serviceName,
      method:  ctx.methodName,
      outcome: 'error',
    }, performance.now() - t0);
    throw e;
  }
};

pipeline.use(timingMiddleware, { name: 'timing', priority: 5 }, MiddlewareStage.PRE_INVOKE);
```

Titan 亦在 `NetronBuiltinMiddleware` 與 `HttpBuiltinMiddleware`（`@omnitron-dev/titan/netron/transport/http`）上提供現成的中介軟體工廠函式：

| 命名空間 | 內建中介軟體輔助函式 |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware`（外加 `*Middleware` 別名） |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## 透過裝飾器設定個別方法原則 {#per-method-policy-via-decorators}

來自 `@omnitron-dev/titan/decorators` 的方法裝飾器（`@Auth`、`@RateLimit`、`@Cache`）**並非**中介軟體類別——它們是將 `reflect-metadata` 標記至方法上（`METHOD_AUTH`、`METHOD_RATE_LIMIT`、`METHOD_CACHE`）。

- **`@Auth`（以及 `@Public({ auth })`）**會由 Netron 的 HTTP 驗證中介軟體以及 WebSocket / TCP / Unix 上的內嵌分派路徑自動強制執行。
- **來自 `@omnitron-dev/titan/decorators` 的 `@RateLimit` 與 `@Cache`** 在 `v0.4.45` 中僅會附加中繼資料——Netron 分派器**不會**自動強制執行它們。若需個別方法的速率限制，請使用來自 [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) 的 `@RateLimit` 或在 `@Auth({ policies })` 內使用 `BuiltInPolicies.rateLimit`；若需監聽器層級的請求配額，請在傳輸伺服器上設定 `TransportRequestLimiter` / `options.rateLimit`。

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

授權原則也可以直接內嵌寫在 `@Public` 本身上（`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`）。

## 將中介軟體範圍限定至特定方法 {#scoping-middleware-to-specific-methods}

系統沒有 `@Skip` 裝飾器。若要限制（或排除）中介軟體的適用範圍，請使用 `MiddlewareConfig` 上的註冊篩選器——`services` / `methods`（字串清單或 `RegExp`）以及 `condition`：

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

內建驗證中介軟體（`createAuthMiddleware` / `NetronAuthMiddleware`）也接受 `skipServices` / `skipMethods` 選項（`AuthMiddlewareOptions`），且任何中介軟體都可設定 `ctx.skipRemaining` 來短路跳過該階段的剩餘項目（由 `MiddlewarePipeline` 在 `ctx.skipRemaining` 處處理）。

## 修改請求 {#modifying-the-request}

中介軟體可在呼叫 `next()` 之前變更 `ctx.input`——例如正規化輸入或注入衍生資料：

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

請節制地變更輸入。內容規則較適合由個別方法驗證來處理；中介軟體應專注於橫切面的轉換（正規化、前後空白修剪、轉換為標準格式）。

## 修改回應 {#modifying-the-response}

`next()` 會執行分派並填入 `ctx.result`；您可在呼叫後進行轉換：

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

這非常適合用於回應封套（response envelopes）、版本戳記或敏感資料遮罩。

## 錯誤攔截 {#error-interception}

分派錯誤會從 `next()` 擲出（同時也會設定在 `ctx.error` 上）。常見模式如下：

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

請避免直接吞掉錯誤。被中介軟體壓下的錯誤會成為靜默失敗（silent failures）；用戶端將收到成功回應，但實際上並沒有真正的結果。

## 反模式 {#anti-patterns}

- **呼叫 `next()` 超過一次。** 結果將是未定義的。鏈中的部分中介軟體會執行兩次；用戶端可能會收到兩份回應或格式錯誤的回應。
- **依據條件略過 `next()`。** 若您繞過了方法執行，就必須產生一個回傳值。繞過執行對於快取中介軟體是正確的模式（回傳快取的值）；但對於防護檢查（guards），請改為擲出錯誤。
- **耗時的非同步作業。** 每個中介軟體都會延長呼叫的執行時間。請保持中介軟體輕量快速，或在 `next()` 回傳後再以非同步方式執行（例如非同步日誌記錄）。
- **透過全域變數在多個中介軟體之間共用狀態。** 請使用 `ctx.metadata`——它是逐次呼叫獨立且彼此隔離的。
