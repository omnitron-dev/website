---
sidebar_position: 1
id: "zh-tw/titan/errors/overview"
slug: "/zh-tw/docs/titan/errors/overview"
title: "錯誤"
description: "建構於 TitanError、HTTP 狀態碼與 ErrorCode 驅動工廠函式之上的具型別錯誤系統。"
locale: "zh-tw"
canonicalId: "titan/errors/overview"
canonicalSha256: "419fef0b16e1975e"
---

# 錯誤 {#errors}

在 Titan 中，錯誤是**數值**——即 `TitanError`（或其窄化子類別之一）的實例，攜帶著錯誤碼、HTTP 風格的狀態碼、訊息，以及結構化的 `details` 物件。它們在透過 Netron 序列化時仍會保留其身分識別。

本頁為概覽入口。詳細內容請參閱：

- [階層結構](./hierarchy.md) — 所有的錯誤類別。
- [工廠函式](./factories.md) — `Errors`、`NetronErrors`、`HttpErrors`、`AuthErrors` 命名空間。
- [分類機制](./classification.md) — 針對遙測與韌性進行錯誤分區。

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

它繼承自原生 `Error` 有三個原因：

- `instanceof Error` 能讓第三方工具正常運作。
- 保留 `stack` 屬性。
- 現代 Node 中的非同步堆疊追蹤能夠自然地附加。

當沒有適合的工廠函式時，可直接建構：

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

- 一個 HTTP 狀態碼（400、401、404、422、429、500、503……）。
- 一個 `ErrorCategory`（用戶端錯誤、伺服器端錯誤或暫時性錯誤）。
- 一則預設訊息。
- 一項重試原則提示。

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

慣用的拋出錯誤方式是透過 `Errors` 命名空間——這些簡潔的工廠方法會產生具備正確型別的 `TitanError`：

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

| 工廠函式 | 狀態碼 | 錯誤碼 |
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

- **`NetronErrors`** — 傳輸層專用（`serviceNotFound`、`methodNotFound`、`connectionFailed`、`rpcTimeout`……）。
- **`HttpErrors`** — 當您明確需要 `HttpError` 子類別時使用。
- **`AuthErrors`** — 用於 `AuthError` / `PermissionError` / `RateLimitError` 子類別。

完整介面請參閱[工廠函式](./factories.md)。

## 跨協定通用的 HTTP 狀態碼 {#the-http-status-code-is-universal}

狀態碼是連結各種傳輸協定與框架之間的橋樑。即使您是透過 WebSocket 提供服務，錯誤依然會攜帶 HTTP 風格的狀態碼，以便用戶端（或任何中介軟體）能夠據此進行路由處理。

## 在用戶端上 {#on-the-client}

Netron 會在網路傳輸過程中保留錯誤碼、狀態碼與詳細資訊。用戶端會收到包含相同酬載的 `TitanError`（或相符的子類別）：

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

若要依據類別進行區別判斷，請針對更具體的錯誤類別（`HttpError`、`AuthError`、`PermissionError`、`RateLimitError`、`AggregateError`、`DomainError`）進行檢查——詳見[階層結構](./hierarchy.md)。

## 內部錯誤與網域錯誤 {#internal-vs-domain-errors}

框架區分以下兩種類別：

- **網域錯誤（Domain errors）** — 從您的商業邏輯中拋出的 `TitanError`（或其子類別）實例。對用戶端可見。用戶端會收到帶有完整錯誤碼、狀態碼與詳細資訊的具型別錯誤。
- **內部錯誤（Internal errors）** — 從您的服務程式碼中冒泡逸出的原生 `Error` 實例。框架會將其包裝為 `INTERNAL_ERROR`（狀態碼 500），連同完整堆疊追蹤記錄原始錯誤，並向用戶端傳送一般性訊息。用戶端永遠不會看到您的堆疊追蹤或內部類別名稱。

**對於應讓用戶端知悉的失敗情況，請務必透過工廠函式拋出 `TitanError`。** 單純的 `throw new Error('user not found')` 對呼叫端而言會變成 500 錯誤，且不具備任何可供後續處理的結構化資訊。

## 生命週期掛勾中的錯誤 {#errors-in-lifecycle-hooks}

拋出錯誤的生命週期掛勾會中止對應的階段。該錯誤會連同失敗的提供者名稱一起被記錄，並從 `Application.start()` 重新拋出（針對 `onInit` / `onStart`），或是被記錄並隔離處理（針對 `onStop` / `onDestroy`）。

對於 `onStart` 中可重試的狀況，請將 `@omnitron-dev/titan/utils` 中的 `computeBackoff` 輔助函式搭配您自己的重試迴圈使用，避免讓暫時性的失敗導致整個啟動程序中斷。

## 輔助函式 {#helper-functions}

- `createError(options)` — 根據 `{ code, message, details, ... }` 建立 `TitanError`。
- `isErrorCode(error, code)` — 針對特定錯誤碼進行型別窄化檢查。
- `ensureError(value)` — 將任何拋出的值強制轉換為 `TitanError`。對於需要擷取未知值的配接器非常實用。
- `toTitanError(error)` — 將原生 `Error`（或其他錯誤類別）轉換為 `TitanError`。
- `assert(condition, errorOrMessage)` — 若條件為假值，則拋出 `TitanError`，並對該值進行型別窄化。

若需要在 RPC 回應之外進行結構化且已遮蔽憑證的維運錯誤回報，`@omnitron-dev/titan/diagnostics` 除了提供 `DiagnosticEvent` / `DiagnosticSink` 合約外，也匯出了 `describeError`、`redactDiagnosticText` 與 `sanitizeDiagnostic`。請參閱[維運診斷](../../omnitron/diagnostics.md#one-transport-independent-contract)。
