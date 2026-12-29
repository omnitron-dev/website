---
sidebar_position: 9
id: "zh-tw/frontend/netron/errors"
slug: "/zh-tw/docs/frontend/netron/errors"
title: "錯誤處理"
description: "透過網路傳輸的型別化錯誤、重試分類與復原模式。"
locale: "zh-tw"
canonicalId: "frontend/netron/errors"
canonicalSha256: "29a9f9e65955be99"
---

# 錯誤處理 {#error-handling}

遠端失敗會使用 `TitanError` 與穩定的數字 `code`。二進位 RPC 可以還原已註冊的建構函式；HTTP 用戶端則不保證保留原本的伺服器端子類別。請依據 `code` 進行分支判斷，而非依據建構函式名稱或錯誤訊息。

## TitanError {#titanerror}

`TitanError` 與 `ErrorCode` 來自 `/errors` 子路徑，而非套件根目錄。根目錄匯出的是傳輸層錯誤（`NetronError`、`ConnectionError`、`TimeoutError` 等）——即用戶端自身拋出的錯誤；而 `/errors` 則包含伺服器回傳的內容，包括 `ErrorCode`、`Errors` 工廠函式以及 `toTitanError`。

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (!(e instanceof TitanError)) throw e;

  switch (e.code) {
    case ErrorCode.NOT_FOUND:         return null;
    case ErrorCode.UNAUTHORIZED:      return reauth();
    case ErrorCode.FORBIDDEN:         return showAccessDenied();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    case ErrorCode.VALIDATION_ERROR:  return showFieldErrors(e.details?.errors);
    case ErrorCode.SERVICE_UNAVAILABLE: return showOutage();
    case ErrorCode.REQUEST_TIMEOUT:   return showTimeout();
    default:                          throw e;
  }
}
```

完整的 `ErrorCode` 列舉對應 HTTP 狀態碼——完整參考請參閱 [Titan / 錯誤目錄](../../titan/modules/errors-catalog.mdx)。

## HTTP 錯誤合約 {#http-error-contract}

Node 與瀏覽器 HTTP 用戶端共用 `netron-protocol` 中的解碼器（`decodeHttpError`、`parseRetryAfterMs`、`retryDelayFloorMs`）。對等端（peer）、連線與逐請求提示（per-request-hint）路徑會保留數字代碼、十進位代碼字串以及共用符號代碼（例如 `FORBIDDEN`）。應用程式專屬的符號會保留在 `details.errorCode` 中，其數字分類則取自 HTTP 狀態碼。`TitanError.responseStatus` 會與對應的 `httpStatus` 分開記錄實際的 HTTP 傳輸狀態碼（它會從 RPC 網路封包中省略，以避免 HTTP 503 酬載內的速率限制代碼偽裝成執行前的 429 拒絕回應）。在 HTTP `429` 與 `503` 回應中，`decodeHttpError` 會透過 `parseRetryAfterMs` 解析 `Retry-After`，並將較長的時間區間合併至 `details.retryAfter`；`retryDelayFloorMs(error)` 會計算合併後的毫秒下限（若遇到格式錯誤或負值則回傳 `Infinity`，使重試呼叫端絕不會排程立即觸發的計時器），而 `TitanError.getRetryStrategy()` 會拒絕超過 `2_147_483_647` 毫秒的延遲。格式錯誤的代碼會退回至失敗分類，絕不會成為 `NaN` 或成功狀態碼。`X-Request-Id`、`X-Correlation-Id`、`X-Trace-Id` 與 `X-Span-Id` 仍可在錯誤物件上取得以供診斷之用，包括驗證失敗與速率限制失敗的情況。

權限拒絕仍為 403；授權服務中斷仍為 503。這項區分同時決定了呈現給維運人員的訊息，以及代理程式可做出的決策。切勿重複執行已被拒絕的異動操作，也不要將逾時解讀為請求已被取消的證明。請求期限包含讀取回應主體，而不僅是接收標頭；同一個連線上某個已逾時的請求不會取消其他請求。

## 傳輸層錯誤 {#transport-level-errors}

並非來自伺服器 `TitanError` 系統的錯誤：

| 類別 | 發生時機 | 是否可復原？ |
| ----- | ---- | :----------: |
| `NetworkError` | DNS 失敗、連線遭拒、瀏覽器離線 | ✓（通常） |
| `TimeoutError` | 請求超過 `timeout` | ⚠（有時） |
| `ConnectionError` | WS 升級失敗；HTTP 憑證無效 | ✗ |
| `TransportError` | 一般傳輸層失敗 | ⚠ |

這些類別與其他 Netron 錯誤類別（`NetronError`、`ProtocolError`、`ServiceError`、`MethodNotFoundError`、`InvalidArgumentsError`、`SerializationError`）一同從套件根目錄匯出。

> 並**沒有** `CircuitOpenError` 類別。當流暢（fluent）HTTP 介面的斷路器開啟時，它會拋出帶有 `code: ErrorCode.SERVICE_UNAVAILABLE`（訊息為 `"Circuit breaker is open"`）的 `TitanError` ——請檢查 `code`，而非檢查類別。

```typescript
import { NetworkError, TimeoutError, ConnectionError }
  from '@omnitron-dev/netron-browser';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById(id);
} catch (e) {
  if (e instanceof NetworkError) {
    return showOfflineBanner();
  }
  if (e instanceof TimeoutError) {
    return showSlowNetworkWarning();
  }
  // Circuit breaker open (fluent HTTP interface):
  if (e instanceof TitanError && e.code === ErrorCode.SERVICE_UNAVAILABLE) {
    return showServiceUnavailable();
  }
  throw e;
}
```

## `useQuery` / `useMutation` 中的錯誤 {#errors-in-usequery--usemutation}

錯誤會落在 `error` 上：

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

對於異動（mutation）操作：

```tsx
const invite = users.invite.useMutation({
  onError: (error) => {
    if (error instanceof TitanError && error.code === ErrorCode.VALIDATION_ERROR) {
      for (const fieldErr of error.details?.errors ?? []) {
        form.setError(fieldErr.path, { type: 'server', message: fieldErr.message });
      }
    } else {
      toast.error('Could not send invite');
    }
  },
});
```

## 伺服器端驗證錯誤 {#server-side-validation-errors}

當伺服器的 `@Validate({ input: schema })` 拒絕請求時，錯誤會附帶欄位層級的詳細資訊：

```typescript
{
  code: ErrorCode.VALIDATION_ERROR,
  message: 'Validation failed',
  details: {
    errors: [
      { path: 'email',    message: 'Invalid email format',  expected: 'email', received: 'foo' },
      { path: 'password', message: 'Must be ≥ 8 characters' },
    ],
  },
}
```

將這些錯誤對應至表單欄位：

```tsx
catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.VALIDATION_ERROR) {
    for (const err of e.details?.errors ?? []) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

錯誤會顯示在對應的 `<Field>` 下方，與用戶端錯誤完全一致——無須額外的 UI 處理路徑。

## 重試分類 {#retry-classification}

流暢（fluent）HTTP 介面的重試功能（`RetryOptions`，透過 `.retry({ ... })` 設定）內建預設的 `shouldRetry`，能區分「可確定請求未曾抵達伺服器」的失敗與「請求可能已被處理」的*狀態不明確（ambiguous）*失敗。狀態不明確的失敗**僅在您將呼叫標記為 `idempotent: true` 時才會重試**，確保異動操作絕不會在無聲無息中重複執行：

| 失敗類型 | 預設是否重試？ | 原因 |
| ------- | :-----------------: | --- |
| 連線遭拒 / DNS / 無法連線 | ✓ | 可確定請求未曾抵達伺服器 |
| `429 TOO_MANY_REQUESTS` | 僅在設定 `idempotent` 時 | 處理函式或呼叫後攔截器（post-invocation hook）可能在寫入已提交後才回傳 `429`；會遵循 `Retry-After`（`retryDelayFloorMs`） |
| 連線重設 / 逾時 | 僅在設定 `idempotent` 時 | 狀態不明確——請求可能已被處理 |
| `5xx`（伺服器）/ `408` | 僅在設定 `idempotent` 時 | 狀態不明確 |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | 僅在設定 `idempotent` 時 | 狀態不明確 |
| 其他 `4xx`（`400`/`403`/`404`/`409`/`422`） | ✗ | 確定性的用戶端錯誤——重試也不會改變結果 |
| `TypeError` / `ReferenceError` | ✗ | 程式設計錯誤 |
| `401 UNAUTHORIZED` | 特殊處理 | 驗證錯誤中介軟體會重新整理權杖並重新呼叫一次（獨立於重試機制之外） |

傳輸層 `responseStatus`（若存在）在進行重試分類時優先於解碼後的錯誤代碼；任何超過 `maxDelay` 或 `2_147_483_647` 毫秒的 `Retry-After` 延遲都會立即拒絕，而不會無限期等待。

自訂的 `shouldRetry` 會完全覆寫此判斷關卡——由您自行掌控決策（簽章為 `(error, attempt) => boolean | Promise<boolean>`）：

```typescript
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

await users
  .retry({
    attempts: 3,
    shouldRetry: (error, attempt) => {
      // Cap retries on timeout (it may have succeeded server-side):
      if (error instanceof TimeoutError && attempt >= 2) return false;
      // Retry network failures and 5xx:
      return error instanceof NetworkError ||
             (error instanceof TitanError && error.code >= 500);
    },
  })
  .api.findById(id);
```

## 斷路器整合 {#circuit-breaker-integration}

斷路器**不是**中介軟體——它位於配置了 `CircuitBreakerOptions` 的 `RetryManager`（即流暢 HTTP 介面）上：

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,         // open after 5 failures…
    windowTime:   10_000,    // …within a 10s window
    cooldownTime: 30_000,    // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');
await users.retry({ attempts: 3 }).api.findById(id);
```

斷路器會在**每次嘗試之前**進行檢查：當斷路器處於開啟狀態時，呼叫會快速失敗（fail fast）——`RetryManager` 會直接拋出帶有 `code: ErrorCode.SERVICE_UNAVAILABLE`（訊息為 `"Circuit breaker is open"`）的 `TitanError`，而不會實際發起請求。經過 `cooldownTime` 後會執行一次探測請求；若成功則關閉斷路器。並不存在 `CircuitOpenError` 類別——請依據 `code` 進行比對。

## 錯誤 UI 模式 {#error-ui-patterns}

### 行內表單錯誤（異動） {#inline-form-errors-mutations}

`FormAlert` 是透過 **children** 接收訊息——並沒有 `error` prop。這項差異比表面上看起來更為重要：該元件在 children 為空時仍會保持渲染而不會卸載（unmount）（因此條件式插槽不會造成版面偏移），且它會以 `role="alert"`、`aria-live="assertive"` 與 `aria-atomic="true"` 宣告自身狀態。若將錯誤物件傳遞給一個不存在的 prop，將會產生一個讓螢幕閱讀器讀起來空無一物的警示——在應該顯示失敗訊息的地方一片靜默。

```tsx
<form>
  {form.formState.errors.root && (
    <FormAlert title="Couldn't sign in">
      {form.formState.errors.root.message}
    </FormAlert>
  )}
  <Field name="email" />
  <Field name="password" />
</form>
```

### 頁面層級錯誤（查詢失敗） {#page-level-error-query-failure}

```tsx
if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
  return <EmptyContent
    illustration="error-404"
    title="Not found"
    description="The thing you're looking for doesn't exist."
    action={<Button onClick={() => navigate('/')}>Home</Button>}
  />;
}

if (error) {
  return <EmptyContent
    illustration="error-500"
    title="Something broke"
    description={error.message}
    action={<Button onClick={() => refetch()}>Try again</Button>}
  />;
}
```

### Toast 提示（背景失敗） {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

Toast 適用於**背景事件**（自動儲存失敗、webhook 發生錯誤）；頁面層級卡片適用於主要內容；行內警示則適用於表單送出。

## 錯誤邊界 {#error-boundaries}

用於處理同步算繪（render）錯誤（在正確的資料擷取實作下相當罕見）：

```tsx
import Button from '@mui/material/Button';
import { EmptyContent, ErrorBoundary } from '@omnitron-dev/prism';

<ErrorBoundary
  fallback={({ error, resetErrorBoundary }) => (
    <EmptyContent
      title="Something broke"
      description={error.message}
      action={<Button onClick={resetErrorBoundary}>Reload section</Button>}
    />
  )}
  onError={(error, info) => recordRenderFailure(error, info)}
>
  <SuspectComponent />
</ErrorBoundary>
```

錯誤邊界僅能捕捉**算繪時期（render-time）**的錯誤——非同步失敗則會走標準的 `useQuery` `error` 流程。

## 全域錯誤處理 {#global-error-handling}

```typescript
client.on('error', (error, ctx) => {
  if (error instanceof TitanError && error.code === ErrorCode.UNAUTHORIZED) {
    auth.clearAuth();
    navigate('/sign-in');
    return;
  }
  reportToSentry(error, { service: ctx.service, method: ctx.method });
});
```

請節制使用——大多數錯誤都應該在上下文資訊更豐富的呼叫端現場處理。

## 回報至 Sentry {#reporting-to-sentry}

```typescript
import {
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  Sentry.withScope((scope) => {
    scope.setTag('rpc.service', ctx.service);
    scope.setTag('rpc.method',  ctx.method);
    scope.setContext('rpc',     { args: ctx.args });
    Sentry.captureException(ctx.error);   // populated in the error stage
  });
  await next();        // re-throw
};

// Register on the error stage:
client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

過濾雜訊——不要回報 `NOT_FOUND` 或 `UNAUTHORIZED`，它們並非程式錯誤。

## 反模式 {#anti-patterns}

- **泛泛地捕捉 `Error`。** 這會遺失型別資訊；請務必檢查 `instanceof TitanError`。
- **將所有錯誤都對應為「發生錯誤（Something went wrong）」。** 使用者將無法獲得可採取行動的資訊；請檢查 `code` 並依此分流處理。
- **對 `4xx` 進行重試。** 這毫無幫助，只會耗盡使用者的耐心。
- **在用戶端記錄完整的 `TitanError` 詳細資訊。** 伺服器詳細資訊可能包含敏感內容；記錄 `code` 與 `message` 即可。
- **在未註冊的情況下拋出公開的自訂錯誤類別。** 網路傳輸格式只會保留接收端認識的類別；針對應用程式專屬錯誤，請繼承 `TitanError` 並確保雙方都匯入相同的定義。
- **未替 `useQuery` 提供錯誤 UI。** 當後端失敗時，使用者會看到無限轉圈的載入畫面；請務必處理 `isError`。

## 最佳實務 {#best-practices}

- **依據 `code` 而非 `message` 進行分支判斷。** 訊息是供人類閱讀的；代碼才是穩定的依據。
- **在欄位旁顯示欄位層級錯誤**；在表單上方顯示表單層級錯誤；在 Toast 中顯示暫時性或背景錯誤。
- **僅需設定一次 `sentryMiddleware`** 以處理全域回報；讓各個呼叫端自行處理 UI。
- **將重試與斷路器搭配使用。** 為 `RetryManager` 設定 `circuitBreaker`，避免重試機制對狀況不佳的後端放大失敗負載。
- **為具冪等性的呼叫標記 `idempotent: true`。** 預設的流暢重試僅會針對冪等呼叫重試狀態不明確的失敗（`429`、`5xx`、`408`、連線重設、逾時）——讓異動操作維持安全。
- **在 `TOO_MANY_REQUESTS` 時遵循 `Retry-After`**——流暢 `RetryManager` 會自動讀取該標頭；若您自行撰寫重試迴圈，請務必手動實作此邏輯。

## 延伸閱讀 {#see-also}

- [Titan / 錯誤目錄](../../titan/modules/errors-catalog.mdx) —— 完整的伺服器端錯誤參考
- [瀏覽器用戶端 / 流暢 HTTP 介面](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) —— 流暢重試與斷路機制
- [中介軟體 / 非中介軟體](./middleware.md#not-middleware) —— 為何重試、快取與斷路機制不屬於中介軟體
- [驗證 / 401 處理](./auth.md#auto-refresh-flow)
