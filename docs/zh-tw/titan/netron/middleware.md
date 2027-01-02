---
sidebar_position: 3
id: "zh-tw/titan/netron/middleware"
slug: "/zh-tw/docs/titan/netron/middleware"
title: "RPC 中介軟體"
description: "為跨領域關注點提供每次呼叫的包裝處理。"
locale: "zh-tw"
canonicalId: "titan/netron/middleware"
canonicalSha256: "e85bbfabd38ec128"
---

# RPC 中介軟體 {#rpc-middleware}

RPC 中介軟體會在伺服器端分派前後包裝透過 HTTP 進行的 Netron 呼叫。適合用於統一套用的跨領域關注點，例如身分驗證檢查、速率限制、追蹤、日誌記錄與指標收集。

中介軟體是**一種 HTTP 傳輸層功能**。其管線位於 `netron/transport/http/middleware/`，而實際對外的核心介面是 `MiddlewarePipeline` 類別（位於 `netron/transport/http/middleware/pipeline.ts` 中的 `MiddlewarePipeline`）——並不存在 `INetronMiddleware` 介面，也沒有 `netron.use()` 方法。持續性傳輸層（WebSocket / TCP / Unix）**不會**具現化此管線。它們會在封包分派時呼叫與 HTTP 身分驗證中介軟體相同的調用授權函式：已註冊的 ACL、宣告的方法需求，以及可選的預設拒絕（default-deny）策略。調用包裝器會接收產生的權限上下文。因此，本頁介紹的模式適用於透過 HTTP 提供服務的情境。（以下使用的傳輸無關*上下文*型別 `NetronMiddlewareContext` 僅在 `netron/transport/http/middleware/types.ts` 中定義一次，並由 HTTP 專屬擴充型別重複使用。）

> 請勿與包裝容器解析過程的 **DI 中介軟體**混淆。兩者的差異請參閱 [DI 中介軟體](../di/middleware.md)。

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

- `peer` — 處理該呼叫的 `LocalPeer | RemotePeer`。
- `serviceName` / `methodName` — 被調用的服務與方法名稱。
- `input` — 呼叫輸入參數；`result` — 回傳值（於 `next()` 執行前後設定）。
- `error` — 分派期間擲出錯誤時設定。
- `metadata` — 用於儲存每次呼叫資料的 `Map<string, unknown>`；身分驗證上下文與授權標頭都存放在此處（`ctx.metadata.get('authContext')`）。
- `timing` — `{ start, middlewareTimes }`。
- `signal` / `deadline` — 可選的 `AbortSignal` 與本機 `performance.now()` 調用期限，會與 `getCurrentInvocationContext()` 共用。
- `skipRemaining` — 設為 `true` 可短路跳過該階段剩餘的中介軟體。

HTTP 專屬的 `HttpMiddlewareContext` 在此基礎上擴充了 `request`、`response`、`route`、`params`、`query`、`body` 與 `cookies`。

`next()` 只會調用**同一階段**內的下一個中介軟體——`HttpServer` 會將 `PRE_PROCESS`、`PRE_INVOKE`、方法分派、`POST_INVOKE`、`POST_PROCESS` 與 `ERROR` 作為獨立的管線階段依序執行，因此 `next()` 永遠不會包裝方法分派本身。它會回傳 `Promise<void>`（對於 HTTP 回應承載資料，`HttpServer` 序列化的是 `(ctx as { output?: unknown }).output`，而非 `ctx.result`）。

## 註冊中介軟體 {#registering-middleware}

中介軟體是註冊在 HTTP 伺服器的 `MiddlewarePipeline`（`httpServer.globalPipeline`）上，而不是在 `Netron` 上。該管線提供以下方法：

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

每次註冊都會接收一個可選的 `MiddlewareConfig`（`{ name, priority?, condition?, onError?, services?, methods? }`）與一個 `MiddlewareStage`。實務上，HTTP 伺服器會先接上自身的預設中介軟體（request-id、權杖擷取、`NetronAuthMiddleware`）；應用程式啟動程式碼則會在建構傳輸層的地方加入自訂中介軟體。

## 階段與執行順序 {#stages-and-order}

管線會依序執行五個**階段**（`MiddlewareStage`），而在同一階段內，中介軟體會依據 `priority` 排序（數值較小者優先執行，預設為 `100`）：

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** — 最早執行；HTTP 伺服器會在此註冊 request-id 與權杖擷取。
- **`PRE_INVOKE`** — 在方法執行前執行；身分驗證/授權（`NetronAuthMiddleware`）、速率限制與參數驗證皆屬於此階段。
- **`POST_INVOKE` / `POST_PROCESS`** — 在分派之後執行；負責回應塑形、壓縮與日誌記錄。
- **`ERROR`** — 當任何階段擲出錯誤時執行。

透過賦予較低的 `priority` 數值，將開銷較小的檢查排在昂貴的操作之前（例如在繁重的解析工作之前先執行速率限制查詢）。

## 自訂中介軟體範例 — 計時 {#a-custom-middleware--timing}

```typescript
import { type MiddlewareFunction, MiddlewareStage } from '@omnitron-dev/titan/netron/transport/http/middleware';

// Because each MiddlewareStage runs as a separate pass (next() does not wrap
// dispatch), measure end-to-end call duration using ctx.timing.start across
// POST_INVOKE (success) and ERROR (failure):
const recordSuccessTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'ok',
  }, performance.now() - ctx.timing.start);
  await next();
};

const recordErrorTiming: MiddlewareFunction = async (ctx, next) => {
  metrics.recordTyped('histogram', 'rpc_duration_ms', {
    app:     'my-api',
    service: ctx.serviceName,
    method:  ctx.methodName,
    outcome: 'error',
  }, performance.now() - ctx.timing.start);
  await next();
};

pipeline.use(recordSuccessTiming, { name: 'timing-ok', priority: 5 }, MiddlewareStage.POST_INVOKE);
pipeline.use(recordErrorTiming,   { name: 'timing-err', priority: 5 }, MiddlewareStage.ERROR);
```

Titan 亦在 `NetronBuiltinMiddleware` 與 `HttpBuiltinMiddleware`（`@omnitron-dev/titan/netron/transport/http`）上提供了現成的中介軟體工廠函式：

| 命名空間 | 現成的中介軟體輔助函式 |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware`（以及 `*Middleware` 別名） |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## 透過裝飾器設定個別方法原則 {#per-method-policy-via-decorators}

來自 `@omnitron-dev/titan/decorators` 的方法裝飾器（`@Auth`、`@RateLimit`、`@Cache`）**並非**中介軟體類別——它們只是將 `reflect-metadata` 標記到方法上（`METHOD_AUTH`、`METHOD_RATE_LIMIT`、`METHOD_CACHE`）。

- **`@Auth`（以及 `@Public({ auth })`）** 會由 Netron 的 HTTP 身分驗證中介軟體，以及 WebSocket / TCP / Unix 上的內嵌分派路徑自動強制執行。
- **來自 `@omnitron-dev/titan/decorators` 的 `@RateLimit` 與 `@Cache`** 在 `v0.4.48` 中僅會附加中繼資料——Netron 分派器**不會**自動強制執行它們。若需個別方法的速率限制，請改用 [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) 提供的 `@RateLimit`，或在 `@Auth({ policies })` 中使用 `BuiltInPolicies.rateLimit`；若需整個監聽器層級的請求配額，請在傳輸伺服器上設定 `TransportRequestLimiter` / `options.rateLimit`。

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

授權原則也可以直接內嵌寫在 `@Public` 本身上（`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`）。

## 將中介軟體限定於特定方法 {#scoping-middleware-to-specific-methods}

系統不提供 `@Skip` 裝飾器。若要限制（或排除）中介軟體的套用範圍，請使用 `MiddlewareConfig` 上的註冊篩選條件——`services` / `methods`（字串清單或 `RegExp`）與 `condition`：

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

內建的身分驗證中介軟體（`createAuthMiddleware` / `NetronAuthMiddleware`）亦接受 `skipServices` / `skipMethods` 選項（`AuthMiddlewareOptions`），且任何中介軟體皆可設定 `ctx.skipRemaining` 來短路跳過該階段剩餘的中介軟體（管線會在 `MiddlewarePipeline` 中依據 `ctx.skipRemaining` 處理此行為）。

## 修改請求 {#modifying-the-request}

在 `v0.4.48` 中，`HttpServer.invokeMethod` 會在 `PRE_PROCESS` 與 `PRE_INVOKE` 之後驗證 `message.input`、覆寫 `ctx.input`，並將通過驗證的承載資料傳遞給服務處理函式——因此在執行時期於中介軟體中修改 `ctx.input` **不會**傳遞到服務方法中。若要沿著管線向下傳遞每次請求衍生出的資料，請將其附加到 `ctx.metadata`；若要正規化或修剪 RPC 參數，請在合約上套用 Zod `.transform(...)` 結構描述，或在處理函式內部進行正規化：

```typescript
const attachRequestMeta: MiddlewareFunction = async (ctx, next) => {
  ctx.metadata.set('receivedAt', Date.now());
  await next();
};

pipeline.use(attachRequestMeta, { name: 'request-meta' }, MiddlewareStage.PRE_INVOKE);
```

## 修改回應 {#modifying-the-response}

請將回應塑形中介軟體註冊於 `MiddlewareStage.POST_INVOKE`（或 `POST_PROCESS`）。`HttpServer` 會將 `(ctx as { output?: unknown }).output` 序列化為 HTTP 回應（而非 `ctx.result`）：

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  const httpCtx = ctx as { output?: unknown };
  if (typeof httpCtx.output === 'object' && httpCtx.output !== null) {
    httpCtx.output = { ...httpCtx.output, _serverTimeMs: Date.now() };
  }
  await next();
};

pipeline.use(stamp, { name: 'stamp' }, MiddlewareStage.POST_INVOKE);
```

這非常適合用於回應封裝（envelope）、版本標記與敏感資料遮罩（redaction）。

## 錯誤攔截 {#error-interception}

由於 `PRE_INVOKE` 會在分派之前完成，因此在 `PRE_INVOKE` 中使用 `try { await next(); } catch` 並無法捕捉處理函式擲出的錯誤。取而代之的是，`HttpServer` 會將捕捉到的 `TitanError` 指派給 `ctx.error` 並執行 `MiddlewareStage.ERROR`，以進行日誌記錄、指標收集與告警（HTTP 回應仍會根據最初捕捉到的 `TitanError` 進行格式化，因此在 `v0.4.48` 中 `MiddlewareStage.ERROR` 僅用於觀察錯誤，而非重新對應回應主體）：

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

const observeErrors: MiddlewareFunction = async (ctx, next) => {
  if (ctx.error instanceof TitanError && ctx.error.code === ErrorCode.NOT_FOUND) {
    logger.warn({ service: ctx.serviceName, method: ctx.methodName }, ctx.error.message);
  }
  await next();
};

pipeline.use(observeErrors, { name: 'observe-errors' }, MiddlewareStage.ERROR);
```

## 反模式 {#anti-patterns}

- **多次呼叫 `next()`。** 行為未定義。鏈結中的部分中介軟體可能會執行兩次；用戶端可能會收到兩個回應或格式錯誤的回應。
- **依據條件略過 `next()`。** 若繞過方法執行，您必須自行產生回傳值。對於快取中介軟體而言，繞過並回傳快取值是正確的模式；但若是守衛檢查，則應改為擲出錯誤。
- **耗時過長的非同步作業。** 每個中介軟體都會延長呼叫的總時間。請保持中介軟體簡潔快速，或在 `next()` 回傳後非同步執行（例如非同步日誌記錄）。
- **透過全域變數在多個中介軟體之間共用狀態。** 請使用 `ctx.metadata`——它是針對每次呼叫建立且彼此隔離的。
