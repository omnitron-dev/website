---
sidebar_position: 1
id: "zh-tw/titan/errors/overview"
slug: "/zh-tw/docs/titan/errors/overview"
title: "錯誤"
description: "建構於 TitanError、HTTP 狀態碼與 ErrorCode 驅動工廠之上的型別化錯誤系統。"
locale: "zh-tw"
canonicalId: "titan/errors/overview"
canonicalSha256: "879aeec551b16d33"
---

# 錯誤 {#errors}

Titan 中的錯誤是**值** — 也就是 `TitanError`（或其中一個狹義子類別）的實例，帶有錯誤碼、HTTP 風格的狀態碼、訊息，以及結構化的 `details` 物件。它們在透過 Netron 序列化傳遞時會保留其身分識別。

本頁面為入口概覽。詳細說明請參閱：

- [階層結構](./hierarchy.md) — 所有錯誤類別。
- [工廠函式](./factories.md) — `Errors`、`NetronErrors`、`HttpErrors`、`AuthErrors` 命名空間。
- [錯誤分類](./classification.md) — 用於遙測與韌性的錯誤劃分。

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
- `stack` 屬性得以保留。
- 現代 Node 中的非同步堆疊追蹤能自然附加。

當沒有適合的工廠函式時可直接建構：

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — 通用詞彙表 {#errorcode--the-universal-vocabulary}

`ErrorCode` 是框架用來分類錯誤的列舉。每個錯誤碼都會對應至：

- 一個 HTTP 狀態碼（400、401、404、422、429、500、503、…）。
- 一個 `ErrorCategory`（用戶端錯誤 vs 伺服器錯誤 vs 暫時性錯誤）。
- 一則預設訊息。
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

## 拋出正確的錯誤 {#throwing-the-right-error}

慣用的拋出方式是透過 `Errors` 命名空間 — 這是一組能產生型別正確之 `TitanError` 的簡短工廠方法：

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

`Errors` 命名空間為每種常見情境都提供了對應方法：

| 工廠方法 | 狀態碼 | 錯誤碼 |
| ---------------------------- | ------ | --------------------- |
| `Errors.badRequest(msg, …)` | 400 | `BAD_REQUEST` |
| `Errors.unauthorized(...)` | 401 | `UNAUTHORIZED` |
| `Errors.forbidden(...)` | 403 | `FORBIDDEN` |
| `Errors.notFound(resource, id?)` | 404 | `NOT_FOUND` |
| `Errors.conflict(msg, …)` | 409 | `CONFLICT` |
| `Errors.alreadyExists(resource, id?)` | 409 | `CONFLICT` |
| `Errors.validation(fields, opts?)` | 422 | `VALIDATION_ERROR` |
| `Errors.tooManyRequests(retryAfter?)` | 429 | `TOO_MANY_REQUESTS` |
| `Errors.internal(msg, ...)` | 500 | `INTERNAL_ERROR` |
| `Errors.unavailable(...)` | 503 | `SERVICE_UNAVAILABLE` |

其他命名空間：

- **`NetronErrors`** — 傳輸層專用（`serviceNotFound`、`methodNotFound`、`connectionFailed`、`rpcTimeout`、…）。
- **`HttpErrors`** — 當您特別需要 `HttpError` 子類別時使用。
- **`AuthErrors`** — 用於 `AuthError` 與 `PermissionError` 子類別（若需要 `RateLimitError`，請使用 `Errors.tooManyRequests` / `HttpErrors.tooManyRequests`）。

完整介面請參閱[工廠函式](./factories.md)。

## HTTP 狀態碼是通用的 {#the-http-status-code-is-universal}

狀態碼是連結所有傳輸層與所有框架之間的橋樑。即使您是透過 WebSocket 提供服務，您的錯誤仍會帶有 HTTP 風格的狀態碼，讓用戶端（或任何中介軟體）能夠據此進行路由處理。

## 在用戶端上 {#on-the-client}

Netron 會在網路傳輸過程中保留錯誤的 `code`、`httpStatus`、`message` 與 `details`。遠端用戶端會收到保留該酬載的 `TitanError`（在二進位傳輸與 `@omnitron-dev/netron-browser` 中，經由網路反序列化的錯誤皆會以 `TitanError` 抵達；只有 Node HTTP 的 `parseHttpError` 會額外針對 `401` 重建 `AuthError` 以及針對 `429` 重建 `RateLimitError` — `PermissionError`、`DomainError` 與 `AggregateError` 在遠端用戶端上絕對不會重建為子類別）：

```typescript
import { TitanError, ErrorCode, getDomainCode } from '@omnitron-dev/titan/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    // e.details.resource === 'user', e.details.id === 'missing'
  }
}
```

在遠端用戶端上，請務必同時以 `e instanceof TitanError` 搭配 `e.code`（或針對領域特定錯誤碼使用 `getDomainCode(e)`）來進行區分。較狹義的子類別 `instanceof` 檢查（`AuthError`、`PermissionError`、`RateLimitError`、`AggregateError`、`DomainError`）請留給同行程內的捕捉處理（或 Node HTTP 的 `401` / `429`）— 請參閱[階層結構](./hierarchy.md)。

## 內部錯誤 vs 領域錯誤 {#internal-vs-domain-errors}

框架會區分以下兩種類別：

- **領域錯誤** — 從您的商業邏輯拋出的 `TitanError`（或其子類別）實例。對用戶端可見。用戶端會收到帶有完整錯誤碼、狀態碼與詳細資訊的型別化錯誤。
- **原生 / 第三方錯誤** — 透過 `toTitanError(error)` 轉換：
  - Zod 驗證錯誤會轉換為帶有結構化 `issues` 的 `400 BAD_REQUEST`。
  - PostgreSQL `SQLSTATE` `22xxx` 會轉換為 `400`，而 `23xxx` 會轉換為 `409`（並附帶經遮罩處理的用戶端安全訊息）。
  - 帶有 `.status` / `.statusCode` 的錯誤會保留其 HTTP 狀態碼與訊息。
  - 程式設計瑕疵（`TypeError`、`RangeError`、`ReferenceError`、`SyntaxError`）、系統錯誤（`errno` / `syscall` / `ERR_*`）以及其他資料庫瑕疵，皆會被遮罩為通用的 `500 INTERNAL_ERROR` 回應，以確保內部實作與堆疊追蹤絕不會外洩。
  - 不具備上述標記的純 `new Error('...')` 會轉換為 `500 INTERNAL_ERROR` 並保留其訊息（因此切勿將機密資訊或內部路徑插值至純 `Error` 訊息中）。

**對於用戶端可見的失敗，請務必（透過工廠）拋出 `TitanError`。** 純粹的 `throw new Error('user not found')` 對呼叫端而言只會變成 500 錯誤，且沒有任何可供後續處理的結構化資訊。

## 生命週期勾點中的錯誤 {#errors-in-lifecycle-hooks}

失敗處理方式取決於所處階段：

- **Eager 提供者的 `onInit()` / `@PostConstruct`** — 會在 `eagerlyInitialize()` 期間拒絕 `Application.create()`（在 `start()` 結尾由 `container.initialize()` 掃描到的其餘勾點則會記錄錯誤，而不會中止啟動）。
- **模組或應用程式 `onStart`** — 會記錄發生失敗的模組或勾點、依反向順序回滾已啟動的模組、處置容器，並從 `Application.start()` 重新拋出錯誤。
- **應用程式 `onStop`** — 除非傳入 `app.stop({ force: true })`，否則會重新拋出錯誤。
- **模組 `onStop` 與提供者 `onDestroy`** — 在優雅關閉期間會被記錄並隔離，讓其餘清理勾點仍能繼續執行（未帶 `force: true` 呼叫 `app.stop({ graceful: false })` 時，將會重新拋出模組 `onStop` 的錯誤）。

針對模組 `onStart`（或 `app.onStart`）中的可重試狀況，請搭配您自己的重試迴圈使用 `@omnitron-dev/titan/utils` 中的 `computeBackoff` 輔助函式。切勿讓暫時性失敗導致整個啟動程序崩潰。

## 輔助函式 {#helper-functions}

- `createError(options)` — 從 `{ code, message, details, ... }` 建立 `TitanError`。
- `isErrorCode(error, code)` — 回傳一個單純的 `boolean`，用以檢查 `error` 是否帶有指定的 `code`（它不會將 `error` 限縮為 TypeScript 型別防護）。
- `ensureError(value)` — 將任何拋出的值強制轉換為 `TitanError`。適用於會捕捉未知值的轉接器。
- `toTitanError(error)` — 將原生的 `Error`（或其他錯誤類別）轉換為 `TitanError`。
- `assert(condition, errorOrMessage)` — 若條件為 falsy，則拋出 `TitanError`。會對該值進行型別限縮。

針對 RPC 回應之外的結構化、已遮蔽憑證之維運錯誤回報，`@omnitron-dev/titan/diagnostics` 匯出了 `describeError`、`redactDiagnosticText` 與 `sanitizeDiagnostic`，以及 `DiagnosticEvent` / `DiagnosticSink` 合約。請參閱[維運診斷](../../omnitron/diagnostics.md#one-transport-independent-contract)。
