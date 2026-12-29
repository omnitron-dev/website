---
sidebar_position: 3
id: "zh-tw/titan/netron/middleware"
slug: "/zh-tw/docs/titan/netron/middleware"
title: "RPC 中介軟體"
description: "針對橫切關注點進行逐次呼叫包裝。"
locale: "zh-tw"
canonicalId: "titan/netron/middleware"
canonicalSha256: "a5b6c4846798488b"
---

# RPC 中介軟體 {#rpc-middleware}

RPC 中介軟體會包裝透過 HTTP 進行的 Netron 呼叫。它會在伺服器端於分派（dispatch）前後執行，適合用於需要一致套用的橫切關注點，例如身分驗證檢查、速率限制、追蹤、日誌記錄與指標收集。

中介軟體是 **HTTP 傳輸層的功能**。其管線位於 `netron/transport/http/middleware/`，而實際對外介面為 `MiddlewarePipeline` 類別（位於 `netron/transport/http/middleware/pipeline.ts` 的 `MiddlewarePipeline`）——並沒有 `INetronMiddleware` 介面，也沒有 `netron.use()` 方法。持久性傳輸層（WebSocket / TCP / Unix）**不會**實例化此管線。它們會在封包分派時呼叫與 HTTP 身分驗證中介軟體相同的呼叫授權函式：已註冊的 ACL、宣告的方法需求，以及可選的預設拒絕（default-deny）。呼叫包裝器會接收產生的權限上下文（authority context）。因此，本頁介紹的模式適用於透過 HTTP 提供服務的情況。（下方使用的傳輸無關*上下文*型別 `NetronMiddlewareContext` 僅在 `netron/transport/http/middleware/types.ts` 中的 `NetronMiddlewareContext` 定義一次，並由 HTTP 專用的擴充型別重複使用。）

> 請勿與包裝容器解析（container resolution）的 **DI 中介軟體**混淆。兩者的差異請參閱 [DI 中介軟體](../di/middleware.md)。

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

- `peer` —— 處理此呼叫的 `LocalPeer | RemotePeer`。
- `serviceName` / `methodName` —— 正在被呼叫的服務與方法名稱。
- `input` —— 呼叫的輸入；`result` —— 回傳值（在 `next()` 執行前後設定）。
- `error` —— 若分派過程擲出錯誤則會設定此屬性。
- `metadata` —— 用於存放逐次呼叫資料的 `Map<string, unknown>`；身分驗證上下文與授權標頭皆存放於此（`ctx.metadata.get('authContext')`）。
- `timing` —— `{ start, middlewareTimes }`。
- `skipRemaining` —— 設為 `true` 可短路跳過該階段剩餘的中介軟體。

HTTP 專用的 `HttpMiddlewareContext` 在此基礎上擴充了 `request`、`response`、`route`、`params`、`query`、`body`、`cookies`。

`next()` 會呼叫下一個中介軟體（或進行分派）。它回傳 `Promise<void>`——不會直接回傳結果；請改為讀寫 `ctx.result`。

## 註冊中介軟體 {#registering-middleware}

中介軟體是註冊在 HTTP 伺服器的 `MiddlewarePipeline`（`httpServer.globalPipeline`）上，而不是在 `Netron` 上。該管線提供以下方法：

```typescript
pipeline.use(fn, config?, stage?);                    // global
pipeline.useForService('users@1.0.0', fn, config?);   // one service
pipeline.useForMethod('users@1.0.0', 'findById', fn); // one method
```

每次註冊都會接收一個可選的 `MiddlewareConfig`（`{ name, priority?, condition?, onError?, services?, methods? }`）與一個 `MiddlewareStage`。實務上，HTTP 伺服器會自行接上預設項目（request-id、權杖擷取、`NetronAuthMiddleware`）；應用程式啟動程式碼則會在建構傳輸層的位置加入自訂中介軟體。

## 階段與執行順序 {#stages-and-order}

管線會依序執行五個**階段**（`MiddlewareStage`），而在同一階段內，中介軟體會依 `priority` 排序（數值較小者先執行，預設為 `100`）：

```
PRE_PROCESS → PRE_INVOKE → [dispatch] → POST_INVOKE → POST_PROCESS
                                                          ↘ ERROR (on throw)
```

- **`PRE_PROCESS`** —— 最早執行；HTTP 伺服器會在此註冊 request-id 與權杖擷取。
- **`PRE_INVOKE`** —— 在方法執行前；身分驗證/授權（`NetronAuthMiddleware`）、速率限制與輸入驗證屬於此階段。
- **`POST_INVOKE` / `POST_PROCESS`** —— 在分派完成後；回應塑形、壓縮與日誌記錄。
- **`ERROR`** —— 當某個階段擲出錯誤時執行。

為開銷較低的檢查指派較低的 `priority` 數值，使其在開銷較高的檢查之前執行（例如先查詢速率限制，再進行繁重的剖析）。

## 自訂中介軟體 —— 計時 {#a-custom-middleware--timing}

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

Titan 也在 `NetronBuiltinMiddleware` 與 `HttpBuiltinMiddleware`（`@omnitron-dev/titan/netron/transport/http`）上提供了現成的中介軟體工廠函式：

| 命名空間 | 現成的中介軟體輔助函式 |
| --- | --- |
| `NetronBuiltinMiddleware` | `requestId`, `logging`, `metrics`, `tracingMiddleware`, `validationMiddleware`, `rateLimit`, `circuitBreaker`, `timeoutMiddleware`, `retryMiddleware`, `cachingMiddleware`, `authenticationMiddleware`, `authorizationMiddleware`, `compressionMiddleware`（外加 `*Middleware` 別名） |
| `HttpBuiltinMiddleware` | `cors`, `compression`, `bodyParserMiddleware`, `securityHeadersMiddleware`, `requestIdMiddleware`, `requestLoggingMiddleware` |

## 透過裝飾器設定逐方法原則 {#per-method-policy-via-decorators}

來自 `@omnitron-dev/titan/decorators` 的方法裝飾器（`@Auth`、`@RateLimit`、`@Cache`）**並非**中介軟體類別——它們只是透過 `reflect-metadata` 將中繼資料標記到方法上（`METHOD_AUTH`、`METHOD_RATE_LIMIT`、`METHOD_CACHE`）。

- **`@Auth`（以及 `@Public({ auth })`）** **會**由 Netron 的 HTTP 身分驗證中介軟體，以及 WebSocket / TCP / Unix 上的行內分派路徑自動強制執行。
- **來自 `@omnitron-dev/titan/decorators` 的 `@RateLimit` 與 `@Cache`** 在 `v0.4.43` 中僅會附加中繼資料——Netron 分派器**不會**自動強制執行它們。若需逐方法的速率限制，請使用來自 [`@omnitron-dev/titan-ratelimit`](../modules/ratelimit.mdx) 的 `@RateLimit`，或在 `@Auth({ policies })` 中使用 `BuiltInPolicies.rateLimit`；若需整個監聽器層級的請求預算限制，請在傳輸伺服器上設定 `TransportRequestLimiter` / `options.rateLimit`。

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';
import { RateLimit } from '@omnitron-dev/titan-ratelimit';

@Public()
@Auth({ roles: ['admin'], scopes: ['write:users'] })
@RateLimit({ limit: 5, windowMs: 60_000 })
async dangerousOp() { /* … */ }
```

授權原則也可以直接行內寫在 `@Public` 本身上（`@Public({ auth: { roles: ['admin'], scopes: ['write:users'] } })`）。

## 將中介軟體限定至特定方法 {#scoping-middleware-to-specific-methods}

目前沒有 `@Skip` 裝飾器。若要限制（或排除）中介軟體的適用範圍，請使用 `MiddlewareConfig` 上的註冊篩選條件——`services` / `methods`（字串清單或 `RegExp`）以及 `condition`：

```typescript
pipeline.use(authMiddleware, {
  name: 'auth',
  methods: /^(?!ping$).*/,        // everything except `ping`
});
```

內建的身分驗證中介軟體（`createAuthMiddleware` / `NetronAuthMiddleware`）也支援 `skipServices` / `skipMethods` 選項（`AuthMiddlewareOptions`），且任何中介軟體都可以設定 `ctx.skipRemaining` 來短路跳過該階段剩餘的中介軟體（`MiddlewarePipeline` 會依 `ctx.skipRemaining` 執行）。

## 修改請求 {#modifying-the-request}

中介軟體可以在呼叫 `next()` 之前變更 `ctx.input`——例如正規化輸入或注入衍生資料：

```typescript
const trim: MiddlewareFunction = async (ctx, next) => {
  if (Array.isArray(ctx.input)) {
    ctx.input = ctx.input.map(a => typeof a === 'string' ? a.trim() : a);
  }
  await next();
};
```

請節制地變更輸入資料。內容規則更適合由逐方法驗證來處理；中介軟體應專注於橫切性的轉換（正規化、去除前後空白、轉換為標準格式）。

## 修改回應 {#modifying-the-response}

`next()` 會執行分派並填入 `ctx.result`；之後即可對其進行轉換：

```typescript
const stamp: MiddlewareFunction = async (ctx, next) => {
  await next();
  if (typeof ctx.result === 'object' && ctx.result !== null) {
    ctx.result = { ...ctx.result, _serverTimeMs: Date.now() };
  }
};
```

這對於包裝回應信封（response envelope）、加上版本標記或遮罩敏感資料相當有用。

## 錯誤攔截 {#error-interception}

分派期間發生的錯誤會由 `next()` 擲出（同時也會設定在 `ctx.error` 上）。常見模式如下：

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

請避免吞掉錯誤。被中介軟體壓下的錯誤會變成無聲的失敗；用戶端會收到看似成功卻沒有實際結果的回應。

## 反模式 {#anti-patterns}

- **多次呼叫 `next()`。** 行為未定義。鏈中的部分中介軟體會執行兩次；用戶端可能會收到兩個回應或格式錯誤的回應。
- **依條件略過 `next()`。** 若繞過原本的方法執行，您必須自行產生回傳值。繞過執行對於快取中介軟體是正確的模式（回傳快取值）；若是權限守衛（guard），則應改為擲出錯誤。
- **長時間執行的非同步工作。** 每個中介軟體都會延長呼叫的總耗時。請讓中介軟體保持快速，或是在 `next()` 回傳後以非同步方式執行（例如非同步日誌記錄）。
- **透過全域變數在多個中介軟體之間共用狀態。** 請使用 `ctx.metadata`——它是針對每次呼叫建立且彼此隔離的。
