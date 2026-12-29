---
sidebar_position: 1
id: "zh-tw/titan/errors/overview"
slug: "/zh-tw/docs/titan/errors/overview"
title: "錯誤處理"
description: "建構於 TitanError、HTTP 狀態碼與 ErrorCode 驅動工廠函式之上的強型別錯誤系統。"
locale: "zh-tw"
canonicalId: "titan/errors/overview"
canonicalSha256: "4232f2fd219eb592"
---

# 錯誤處理 {#errors}

Titan 中的錯誤是**值（values）**——也就是 `TitanError`（或其窄化子類別之一）的實例，攜帶著錯誤碼、HTTP 風格的狀態碼、訊息與結構化的 `details` 物件。它們在透過 Netron 序列化傳遞時會保留自身的身分識別。

本頁為進入點，詳細內容請參閱：

- [階層結構](./hierarchy.md) — 所有的錯誤類別。
- [工廠函式](./factories.md) — `Errors`、`NetronErrors`、`HttpErrors`、`AuthErrors` 命名空間。
- [分類](./classification.md) — 針對遙測與韌性對錯誤進行劃分。

## 基礎類別 — `TitanError` {#the-base-class--titanerror}

```typescript
class TitanError extends Error {
  readonly code:        ErrorCode | number;
  readonly category:    ErrorCategory;
  readonly httpStatus:  number;
  readonly details:     Record<string, any>;
  readonly context:     ErrorContext;
  readonly timestamp:   number;
  readonly requestId?:     string;
  readonly correlationId?: string;
  readonly spanId?:     string;
  readonly traceId?:    string;
  // …plus isRetryable() / getRetryStrategy() / withContext() /
  //    withDetails() / toJSON() helpers
}
```

它繼承自原生 `Error` 的三個原因：

- `instanceof Error` 能讓第三方工具正常運作。
- 保留 `stack` 屬性。
- 現代 Node 中的非同步堆疊追蹤（async stack traces）能自然地附加上去。

當沒有合適的工廠函式時可直接建構：

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — 通用的錯誤詞彙表 {#errorcode--the-universal-vocabulary}

`ErrorCode` 是框架用來分類錯誤的列舉（enum）。每個錯誤碼都會對應至：

- 一個 HTTP 狀態碼（400、401、404、422、429、500、503、…）。
- 一個 `ErrorCategory`（用戶端錯誤、伺服器端錯誤或暫時性錯誤）。
- 一段預設訊息。
- 一項重試策略提示。

```typescript
import { ErrorCode } from '@omnitron-dev/titan/errors';

ErrorCode.BAD_REQUEST          // 400
ErrorCode.UNAUTHORIZED         // 401
ErrorCode.FORBIDDEN            // 403
ErrorCode.NOT_FOUND            // 404
ErrorCode.CONFLICT             // 409
ErrorCode.VALIDATION_ERROR     // 422
ErrorCode.RATE_LIMITED         // 429
ErrorCode.INTERNAL_ERROR       // 500
ErrorCode.SERVICE_UNAVAILABLE  // 503
// …more
```

## 擲出正確的錯誤 {#throwing-the-right-error}

慣用的擲出方式是透過 `Errors` 命名空間——使用簡短的工廠方法來產生具備正確型別的 `TitanError`：

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

@Public()
async findById(id: string) {
  const user = await this.repo.findById(id);
  if (!user) throw Errors.notFound('user', id);
  return user;
}

@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}
```

`Errors` 命名空間針對每種常見情境都提供了對應方法：

| 工廠方法                             | 狀態碼 | 錯誤碼                |
| ------------------------------------ | ------ | --------------------- |
| `Errors.badRequest(msg, …)`          | 400    | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`           | 401    | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`              | 403    | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`     | 404    | `NOT_FOUND`           |
| `Errors.conflict(msg, …)`            | 409    | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)`| 409    | `CONFLICT`            |
| `Errors.validation(fields, opts?)`   | 422    | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)`| 429    | `TOO_MANY_REQUESTS`   |
| `Errors.internal(msg, ...)`          | 500    | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`            | 503    | `SERVICE_UNAVAILABLE` |

其他命名空間：

- **`NetronErrors`** — 傳輸層專用（`serviceNotFound`、`methodNotFound`、`connectionFailed`、`rpcTimeout`、…）。
- **`HttpErrors`** — 當您明確需要 `HttpError` 子類別時使用。
- **`AuthErrors`** — 用於 `AuthError` 與 `PermissionError` 子類別（若需 `RateLimitError` 請使用 `Errors.tooManyRequests` / `HttpErrors.tooManyRequests`）。

完整介面請參閱[工廠函式](./factories.md)。

## HTTP 狀態碼是共通的標準 {#the-http-status-code-is-universal}

狀態碼是連結所有傳輸協定與框架的橋樑。即使您是透過 WebSocket 提供服務，您的錯誤依然會攜帶 HTTP 風格的狀態碼，讓用戶端（或任何中介軟體）能據此進行路由處理。

## 在用戶端上 {#on-the-client}

Netron 在透過網路傳輸時會保留錯誤碼、狀態碼與詳細資訊。用戶端會收到帶有相同酬載（payload）的 `TitanError`（或對應的子類別）：

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    // e.details.resource === 'user', e.details.id === 'missing'
  }
}
```

若需進行基於類別的區分，請檢查更窄化的錯誤類別（`HttpError`、`AuthError`、`PermissionError`、`RateLimitError`、`AggregateError`、`DomainError`）——請參閱[階層結構](./hierarchy.md)。

## 內部錯誤 vs 網域錯誤 {#internal-vs-domain-errors}

框架區分了兩種類別：

- **網域錯誤（Domain errors）** — 從您的商業邏輯中擲出的 `TitanError`（或其子類別）實例。對用戶端可見。用戶端會收到帶有完整錯誤碼、狀態碼與詳細資訊的強型別錯誤。
- **原生 / 第三方錯誤** — 透過 `toTitanError(error)` 進行轉換：
  - Zod 驗證錯誤會轉換為帶有結構化 `issues` 的 `400 BAD_REQUEST`。
  - PostgreSQL 的 `SQLSTATE` `22xxx` 會轉換為 `400`，而 `23xxx` 會轉換為 `409`（並附帶經過遮罩、對用戶端安全的訊息）。
  - 帶有 `.status` / `.statusCode` 的錯誤會保留其 HTTP 狀態碼與訊息。
  - 程式設計缺陷（`TypeError`、`RangeError`、`ReferenceError`、`SyntaxError`）、系統錯誤（`errno` / `syscall` / `ERR_*`）以及其他資料庫錯誤都會被遮罩為通用的 `500 INTERNAL_ERROR` 回應，以確保內部實作與堆疊追蹤絕不會外洩。
  - 不含上述標記的純 `new Error('...')` 會轉換為 `500 INTERNAL_ERROR` 並保留其訊息（因此絕不可將機密資訊或內部路徑安插至純 `Error` 訊息中）。

**對於用戶端可見的失敗，請務必（透過工廠函式）擲出 `TitanError`。** 純粹的 `throw new Error('user not found')` 對呼叫端而言只會變成 500 錯誤，且沒有任何可供程式處理的結構化資訊。

## 生命週期掛鉤中的錯誤 {#errors-in-lifecycle-hooks}

生命週期掛鉤（lifecycle hook）若擲出錯誤，將會中止對應的階段。該錯誤會連同失敗的提供者或模組名稱一起被記錄下來，並從 `Application.start()` 重新擲出（針對提供者的 `onInit` 或模組／應用程式的 `onStart`），或是被記錄並隔離（針對模組／應用程式的 `onStop` 或提供者的 `onDestroy`）。

對於模組 `onStart`（或 `app.onStart`）中可重試的狀況，請搭配您自己的重試迴圈使用 `@omnitron-dev/titan/utils` 中的 `computeBackoff` 輔助函式。切勿讓暫時性的失敗導致整個啟動過程崩潰。

## 輔助函式 {#helper-functions}

- `createError(options)` — 從 `{ code, message, details, ... }` 建立一個 `TitanError`。
- `isErrorCode(error, code)` — 回傳一個單純的 `boolean`，檢查 `error` 是否帶有 `code`（它不會作為 TypeScript 型別防護（type guard）來窄化 `error`）。
- `ensureError(value)` — 將任何擲出的值強制轉換為 `TitanError`。適用於捕捉未知值的轉接器（adapter）。
- `toTitanError(error)` — 將原生 `Error`（或其他錯誤類別）轉換為 `TitanError`。
- `assert(condition, errorOrMessage)` — 若條件為假值（falsy）則擲出 `TitanError`。會對該值進行型別窄化。

若需在 RPC 回應之外進行結構化且已遮罩憑證的維運錯誤回報，`@omnitron-dev/titan/diagnostics` 匯出了 `describeError`、`redactDiagnosticText` 與 `sanitizeDiagnostic`，以及 `DiagnosticEvent` / `DiagnosticSink` 合約。請參閱[維運診斷](../../omnitron/diagnostics.md#one-transport-independent-contract)。
