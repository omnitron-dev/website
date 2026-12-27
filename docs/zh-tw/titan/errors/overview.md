---
sidebar_position: 1
id: "zh-tw/titan/errors/overview"
slug: "/zh-tw/docs/titan/errors/overview"
title: "錯誤"
description: "基於 TitanError、HTTP 狀態碼與 ErrorCode 驅動工廠所建構的型別化錯誤系統。"
locale: "zh-tw"
canonicalId: "titan/errors/overview"
canonicalSha256: "2eb8ab0a1d2d954c"
---

# 錯誤 {#errors}

在 Titan 中，錯誤是**數值（values）**——即 `TitanError`（或其精確子類別）的實例，攜帶著錯誤碼、HTTP 風格的狀態碼、訊息以及結構化的 `details` 物件。它們在透過 Netron 序列化傳遞時會保留其身分識別。

本頁為入門指南，詳細內容請參閱：

- [類別階層](./hierarchy.md) — 所有錯誤類別的完整說明。
- [工廠函式](./factories.md) — `Errors`、`NetronErrors`、`HttpErrors`、`AuthErrors` 命名空間。
- [錯誤分類](./classification.md) — 為了遙測與系統韌性而劃分的錯誤類別。

## 基底類別 — `TitanError` {#the-base-class--titanerror}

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

- 讓 `instanceof Error` 檢查能與第三方工具相容。
- 保留 `stack` 屬性。
- 現代 Node 環境中的非同步堆疊追蹤能夠自然附加。

當沒有合適的工廠函式時，可以直接建構：

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — 通用詞彙表 {#errorcode--the-universal-vocabulary}

`ErrorCode` 是框架用來分類錯誤的列舉（enum）。每個錯誤碼都會對應至：

- 一個 HTTP 狀態碼（400、401、404、422、429、500、503 等）。
- 一個 `ErrorCategory`（客戶端錯誤、伺服器錯誤或暫時性錯誤）。
- 一個預設訊息。
- 一個重試策略提示。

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

拋出錯誤的慣用方式是透過 `Errors` 命名空間——這些簡潔的工廠方法會產生具備正確型別的 `TitanError`：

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

`Errors` 命名空間涵蓋了所有常見情境的方法：

| 工廠函式 | 狀態碼 | 錯誤碼 |
| ---------------------------- | ------ | --------------------- |
| `Errors.badRequest(msg, …)`  | 400    | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`   | 401    | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`      | 403    | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)` | 404 | `NOT_FOUND`          |
| `Errors.conflict(msg, …)`    | 409    | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)` | 409 | `CONFLICT`       |
| `Errors.validation(fields, opts?)` | 422 | `VALIDATION_ERROR`  |
| `Errors.tooManyRequests(retryAfter?)` | 429 | `TOO_MANY_REQUESTS` |
| `Errors.internal(msg, ...)`  | 500    | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`    | 503    | `SERVICE_UNAVAILABLE` |

其他命名空間：

- **`NetronErrors`** — 傳輸層專用（`serviceNotFound`、`methodNotFound`、`connectionFailed`、`rpcTimeout` 等）。
- **`HttpErrors`** — 當你需要特定 `HttpError` 子類別時使用。
- **`AuthErrors`** — 用於 `AuthError` / `PermissionError` / `RateLimitError` 子類別。

完整介面請參閱[工廠函式](./factories.md)。

## 通用的 HTTP 狀態碼 {#the-http-status-code-is-universal}

狀態碼是所有傳輸層與框架之間的橋樑。即使你透過 WebSocket 提供服務，你的錯誤仍會攜帶 HTTP 風格的狀態碼，讓客戶端（或任何中介軟體）能依據狀態碼進行路由處理。

## 在客戶端 {#on-the-client}

Netron 會在網路傳輸過程中保留錯誤碼、狀態碼與詳細資訊。客戶端會收到帶有相同酬載的 `TitanError`（或對應的子類別）：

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

若要依據類別進行區分，請檢查更精確的錯誤類別（`HttpError`、`AuthError`、`PermissionError`、`RateLimitError`、`AggregateError`、`DomainError`）——請參閱[類別階層](./hierarchy.md)。

## 內部錯誤與領域錯誤 {#internal-vs-domain-errors}

框架區分了兩種類別：

- **領域錯誤（Domain errors）** — 從業務邏輯拋出的 `TitanError`（或其子類別）實例。對客戶端可見，客戶端會收到包含完整錯誤碼、狀態碼與詳細資訊的型別化錯誤。
- **內部錯誤（Internal errors）** — 從服務程式碼往上冒出的原生 `Error` 實例。框架會將其包裝為 `INTERNAL_ERROR`（狀態碼 500），連同完整堆疊追蹤記錄原始錯誤，並只向客戶端傳送通用訊息。客戶端永遠不會看到你的堆疊追蹤或內部類別名稱。

**對於客戶端可見的失敗，請務必（透過工廠函式）拋出 `TitanError`。** 直接使用 `throw new Error('user not found')` 會讓呼叫端收到 500 錯誤，且沒有任何可供程式判斷處理的結構化資訊。

## 生命週期鉤子中的錯誤 {#errors-in-lifecycle-hooks}

生命週期鉤子若拋出錯誤，將會中止對應的執行階段。框架會連同失敗的提供者名稱一起記錄該錯誤，並在 `Application.start()` 中重新拋出（針對 `onInit` / `onStart`），或僅記錄並予以隔離（針對 `onStop` / `onDestroy`）。

對於 `onStart` 中可重試的狀況，請搭配使用 `@omnitron-dev/titan/utils/backoff` 中的 `computeBackoff` 輔助函式與自訂的重試迴圈。切勿讓暫時性失敗導致整個啟動程序崩潰。

## 輔助函式 {#helper-functions}

- `createError(options)` — 從 `{ code, message, details, ... }` 建立 `TitanError`。
- `isErrorCode(error, code)` — 針對特定錯誤碼進行型別縮窄檢查。
- `ensureError(value)` — 將任何拋出的值強制轉換為 `TitanError`。適合用於擷取未知值的配接器。
- `toTitanError(error)` — 將原生 `Error`（或其他錯誤類別）轉換為 `TitanError`。
- `assert(condition, errorOrMessage)` — 若條件為 falsy 則拋出 `TitanError`，並對該值進行型別縮窄。
