---
sidebar_position: 9
id: "zh-tw/frontend/netron/errors"
slug: "/zh-tw/docs/frontend/netron/errors"
title: "錯誤處理"
description: "跨傳輸層的具型別錯誤、重試分類與復原模式。"
locale: "zh-tw"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7906363a7db07ca6"
---

# 錯誤處理 {#error-handling}

預設瀏覽器 `HttpClient` 與二進位／對等（peer）傳輸層之間的遠端錯誤結構有所不同：

- **預設 `HttpClient`**（`createClient({ transport: 'http' })`、`NetronReactClient({ transport: 'http' })`、HTTP `MultiBackendClient`）在伺服器拒絕請求時，會拋出符合 `HttpRefusalError` 介面（`{ status?, code?, details?, retryAfterMs? }`，僅作為**型別**匯出，而非執行時期類別）的純 `Error` 物件，並附帶字串型別的 `code`（例如 `'404'` 等 HTTP 狀態字串，或業務邏輯的 `details.errorCode`）。逾時與 fetch 失敗則會拋出帶有 `code: 'TIMEOUT'` 或 `code: 'NETWORK_ERROR'` 的純 `Error`。
- **二進位 `WebSocketClient`** 以及較底層的 **`HttpRemotePeer` / `HttpConnection`** 會重建 `TitanError` 實例（帶有數值型別的 `ErrorCode`），並引發 `NetworkError` / `TimeoutError`。

在 HTTP 用戶端上，請透過 HTTP 狀態碼（來自 `@omnitron-dev/netron-browser/middleware` 的 `errorStatus(e)`）或檢查 `code` 來進行分支判斷，而不要假設錯誤一定是 `instanceof TitanError`。

## TitanError 與 `errorStatus` {#titanerror}

`TitanError` 與 `ErrorCode` 來自 `/errors` 子路徑，而非套件根路徑。套件根路徑匯出的是供 `WebSocketClient` 與 `HttpRemotePeer` 使用的傳輸層級錯誤（`NetronError`、`ConnectionError`、`TimeoutError` 等），而 `/errors` 則包含 `TitanError`、`ErrorCode`、`Errors` 工廠函式以及 `toTitanError`。

使用 `errorStatus(e)` 在 `HttpClient`（`HttpRefusalError`）與 `WebSocketClient` / `HttpRemotePeer`（`TitanError`）之間皆能以一致的方式運作：

```typescript
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';
import type { HttpRefusalError } from '@omnitron-dev/netron-browser/client';

try {
  await users.findById('missing');
} catch (e) {
  const details = (e as HttpRefusalError)?.details as { errors?: unknown[] } | undefined;

  switch (errorStatus(e)) {
    case ErrorCode.NOT_FOUND:           return null;
    case ErrorCode.UNAUTHORIZED:        return reauth();
    case ErrorCode.FORBIDDEN:           return showAccessDenied();
    case ErrorCode.TOO_MANY_REQUESTS:   return scheduleRetry(e);
    case ErrorCode.VALIDATION_ERROR:    return showFieldErrors(details?.errors);
    case ErrorCode.SERVICE_UNAVAILABLE: return showOutage();
    case ErrorCode.REQUEST_TIMEOUT:     return showTimeout();
    default:                            throw e;
  }
}
```

完整的 `ErrorCode` 列舉對應於 HTTP 狀態碼——完整參考請參閱
[Titan / 錯誤目錄](../../titan/modules/errors-catalog.mdx)。

## HTTP 錯誤契約 {#http-error-contract}

Node 與瀏覽器 HTTP 用戶端共用 `netron-protocol` 中的解碼器（`decodeHttpError`、`parseRetryAfterMs`、`retryDelayFloorMs`）。對等節點（peer）、連線以及單次請求提示（per-request-hint）路徑會保留數值代碼、十進位代碼字串，以及如 `FORBIDDEN` 等共用符號代碼。應用程式專屬的符號代碼會保留在 `details.errorCode` 中；其數值分類則來自 HTTP 狀態碼。`TitanError.responseStatus` 會將實際的 HTTP 傳輸狀態與對映後的 `httpStatus` 分開記錄（它不會出現在 RPC 傳輸封包中，因此 HTTP 503 酬載內的速率限制代碼無法偽裝成執行前的 429 拒絕）。針對 HTTP `429` 與 `503` 回應，`decodeHttpError` 會透過 `parseRetryAfterMs` 解析 `Retry-After`，並將較長的等待視窗合併至 `details.retryAfter`；`retryDelayFloorMs(error)` 會計算合併後的毫秒下限（遇到格式錯誤或負值時會回傳 `Infinity`，確保重試呼叫端絕不會排程立即執行的計時器），且 `TitanError.getRetryStrategy()` 會拒絕超過 `2_147_483_647` 毫秒的延遲。`HttpClient` 亦匯出了 `HttpRefusalError` TypeScript 介面（來自 `@omnitron-dev/netron-browser` 與 `/client`），代表純 `Error` 拒絕，包含不帶關聯識別的 HTTP `429`/`503` 閘道拒絕（不含 `id`/`data`/`result` 的 `{ success: false, error }`）與選用的 `retryAfterMs`，同時對混合式 RPC 封包嚴格拋出 `InvalidResponseError` 加以拒絕。
格式錯誤的代碼會退回至失敗分類，絕不會產生 `NaN` 或成功狀態。
`X-Request-Id`、`X-Correlation-Id`、`X-Trace-Id` 與 `X-Span-Id` 仍會保留於錯誤物件上供診斷使用，包含驗證失敗與速率限制失敗的情況。

權限拒絕仍維持為 403；授權服務中斷則維持為 503。這項區分同時決定了呈現給操作人員的訊息，以及代理程式（agent）能做出的決策。
切勿重複執行遭到拒絕的變更操作，也不要將逾時解讀為操作已取消的證明。
請求的截止時間包含讀取回應主體，而不僅是接收標頭；單一請求逾時不會取消同一條連線上的其他請求。

## 傳輸層錯誤 {#transport-level-errors}

非源自伺服器端 `TitanError` 系統的錯誤：

| 類別 | 時機 | 可復原？ |
| ----- | ---- | :----------: |
| `NetworkError` | DNS 失敗、連線遭拒、瀏覽器離線 | ✓（通常） |
| `TimeoutError` | 請求超過 `timeout` | ⚠（有時） |
| `ConnectionError` | WS 升級失敗；HTTP 憑證無效 | ✗ |
| `TransportError` | 一般傳輸層失敗 | ⚠ |

這些類別與其他 Netron 錯誤類別（`NetronError`、`ProtocolError`、`ServiceError`、`MethodNotFoundError`、`InvalidArgumentsError`、`SerializationError`）一同從套件根路徑匯出。

> **不存在** `CircuitOpenError` 類別。當流暢式（fluent）HTTP 介面的斷路器開啟時，它會拋出帶有 `code: ErrorCode.SERVICE_UNAVAILABLE`（訊息為 `"Circuit breaker is open"`）的 `TitanError`——請檢查錯誤代碼，而非類別。

```typescript
import { NetworkError, TimeoutError } from '@omnitron-dev/netron-browser';
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

try {
  await users.findById(id);
} catch (e) {
  const code = (e as { code?: unknown })?.code;
  if (e instanceof NetworkError || code === 'NETWORK_ERROR') {
    return showOfflineBanner();
  }
  if (e instanceof TimeoutError || code === 'TIMEOUT') {
    return showSlowNetworkWarning();
  }
  // Circuit breaker open (fluent HTTP interface) or 503 outage:
  if (errorStatus(e) === ErrorCode.SERVICE_UNAVAILABLE) {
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
  if (errorStatus(error) === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

對於 mutation：

```tsx
const invite = users.invite.useMutation({
  onError: (error) => {
    const fieldErrors = (error as HttpRefusalError)?.details?.errors as
      | Array<{ path: string; message: string }>
      | undefined;
    if (errorStatus(error) === ErrorCode.VALIDATION_ERROR && fieldErrors) {
      for (const fieldErr of fieldErrors) {
        form.setError(fieldErr.path, { type: 'server', message: fieldErr.message });
      }
    } else {
      toast.error('Could not send invite');
    }
  },
});
```

## 伺服器端驗證錯誤 {#server-side-validation-errors}

當受 `ValidationMiddleware` 包裝的服務以 `ValidationError`（`422`）拒絕請求時，錯誤會在 `details.errors` 下攜帶欄位層級的詳細資訊（請注意，未使用 `ValidationMiddleware` 時，內建的 Netron `@Contract` 輸入驗證會回傳帶有精簡訊息的 `400 INVALID_ARGUMENT`——請參閱 [Titan / 驗證](../../titan/validation/overview.md)）：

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
  const fieldErrors = (e as HttpRefusalError)?.details?.errors as
    | Array<{ path: string; message: string }>
    | undefined;
  if (errorStatus(e) === ErrorCode.VALIDATION_ERROR && fieldErrors) {
    for (const err of fieldErrors) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

該錯誤會像用戶端錯誤一樣顯示在對應的 `<Field>` 下方——無需特殊的 UI 處理路徑。

## 重試分類 {#retry-classification}

流暢式 HTTP 介面的重試功能（`RetryOptions`，透過 `.retry({ ... })` 設定）內建了預設的 `shouldRetry`，會依據請求「確定從未送達伺服器」或屬於「可能已被處理的*模糊*失敗」來對失敗進行分類。模糊失敗**僅會在您將呼叫標記為 `idempotent: true` 時**進行重試，藉此確保變更操作絕不會在無意間被重複執行：

| 失敗類型 | 預設是否重試？ | 原因 |
| ------- | :-----------------: | --- |
| 連線遭拒 / DNS / 無法連線 | ✓ | 請求確定從未送達伺服器 |
| `429 TOO_MANY_REQUESTS` | 僅在 `idempotent` 時 | 處理函式或呼叫後掛鉤（post-invocation hook）可能在寫入提交後才回傳 `429`；會遵守 `Retry-After`（`retryDelayFloorMs`） |
| 連線重設 / 逾時 | 僅在 `idempotent` 時 | 模糊——可能已被處理 |
| `5xx`（伺服器）/ `408` | 僅在 `idempotent` 時 | 模糊 |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | 僅在 `idempotent` 時 | 模糊 |
| 其他 `4xx`（`400`/`403`/`404`/`409`/`422`） | ✗ | 確定性的用戶端錯誤——重試結果不會改變 |
| `TypeError` / `ReferenceError` | ✗ | 程式設計錯誤 |
| `401 UNAUTHORIZED` | 特殊處理 | 驗證錯誤中介軟體會重新整理權杖並重新呼叫一次（與重試機制分開） |

在分類重試時，傳輸層的 `responseStatus`（若存在）優先於解碼後的錯誤代碼，且任何超過 `maxDelay` 或 `2_147_483_647` 毫秒的 `Retry-After` 延遲都會立即拒絕，而不會無限期等待。

自訂的 `shouldRetry` 會完全覆寫此判斷機制——由您自行掌控決策（簽章為 `(error, attempt) => boolean | Promise<boolean>`）：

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
  .findById(id);
```

## 斷路器整合 {#circuit-breaker-integration}

斷路器**並非**中介軟體——它位於配置了 `CircuitBreakerOptions` 的 `RetryManager`（流暢式 HTTP 介面）上：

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
await users.retry({ attempts: 3 }).findById(id);
```

斷路器會在 **`execute()` 開始前**進行檢查（執行中的重試會檢查 `circuitRevision`，以偵測是否有其他呼叫觸發了斷路器）：當斷路器處於開啟狀態時，呼叫會快速失敗——`RetryManager` 會直接拋出帶有 `code: ErrorCode.SERVICE_UNAVAILABLE`（訊息為 `"Circuit breaker is open"`）的 `TitanError`，而不嘗試發送請求。經過 `cooldownTime` 後，斷路器會進入 `half-open` 狀態，並在連續 `successThreshold` 次（預設為 `3`）探測成功後關閉。系統中沒有 `CircuitOpenError` 類別——請依錯誤代碼進行比對。

## 錯誤 UI 模式 {#error-ui-patterns}

### 行內表單錯誤（mutations） {#inline-form-errors-mutations}

`FormAlert` 是將訊息作為 **children** 傳入——並不存在 `error` 屬性（prop）。這個區別比表面上看起來更重要：該元件在沒有內容時會以空的 children 進行渲染，而非卸載（unmount），因此條件式插槽不會造成版面位移（layout shift），並且它會以 `role="alert"`、`aria-live="assertive"` 與 `aria-atomic="true"` 進行宣告。將錯誤物件傳遞給一個不存在的屬性，會導致螢幕報讀器將該警示播報為空內容——本該提示失敗的地方反而一片寂靜。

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
if (errorStatus(error) === ErrorCode.NOT_FOUND) {
  return <EmptyContent
    title="Not found"
    description="The thing you're looking for doesn't exist."
    action={<Button onClick={() => navigate('/')}>Home</Button>}
  />;
}

if (error) {
  return <EmptyContent
    title="Something broke"
    description={error.message}
    action={<Button onClick={() => refetch()}>Try again</Button>}
  />;
}
```

### Toast 通知（背景失敗） {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof Error ? error.message : 'unknown'}`);
  },
});
```

**背景事件**（自動儲存失敗、webhook 錯誤）使用 Toast；主要內容使用頁面層級卡片；表單提交則使用行內警示。

## 錯誤邊界 {#error-boundaries}

用於同步渲染錯誤（在妥善實作資料擷取的情況下很少見）：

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

錯誤邊界僅會擷取**渲染時期**的錯誤——非同步失敗會透過標準的 `useQuery` `error` 流程處理。

## 全域錯誤處理 {#global-error-handling}

`NetronClient` 與 `HttpClient` 不會公開 `.on('error', ...)` 監聽器（且 `WebSocketClient` / `NetronReactClient` 僅針對不含 RPC 上下文的 socket 連線錯誤發出 `'error'`）。若要在所有呼叫中全域觀察 RPC 失敗，請註冊 `MiddlewareStage.ERROR` 處理函式（或使用 `createAuthErrorMiddleware` 來處理 401/403/429）：

```typescript
import { MiddlewareStage, type MiddlewareFunction } from '@omnitron-dev/netron-browser';
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

const globalErrorObserver: MiddlewareFunction = async (ctx, next) => {
  if (errorStatus(ctx.error) === ErrorCode.UNAUTHORIZED) {
    auth.clearAuth();
    navigate('/sign-in');
  } else if (ctx.error) {
    reportToSentry(ctx.error, { service: ctx.service, method: ctx.method });
  }
  await next();
};

client.use(globalErrorObserver, { name: 'global-errors', priority: 150 }, MiddlewareStage.ERROR);
```

請謹慎使用——大多數錯誤應該在擁有更豐富上下文的呼叫端進行處理。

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

- **未檢查狀態碼／代碼便籠統捕捉 `Error`。** 請使用 `errorStatus(e)`（或在二進位／對等傳輸層檢查 `e instanceof TitanError`，在 `HttpClient` 上檢查 `(e as HttpRefusalError).status`），讓 401/403/404/422/503 能被精準分派處理。
- **將所有錯誤都對映為「發生錯誤（Something went wrong）」。** 使用者無法獲得任何可採取行動的資訊；請檢查 `code` 並據此分派。
- **對 `4xx` 進行重試。** 這毫無幫助，只會耗盡使用者的耐心。
- **在用戶端記錄完整的 `TitanError` 詳細資訊。** 伺服器詳細資訊可能包含敏感資料；請僅記錄 `code` 與 `message`。
- **未經註冊便拋出自訂錯誤類別。** 傳輸格式（wire-format）僅會保留接收端已知的類別；針對應用程式專屬的錯誤，請繼承 `TitanError` 並確保雙方都匯入了相同的定義。
- **未為 `useQuery` 提供錯誤 UI。** 當後端失敗時使用者會看見無限旋轉的載入圖示；請務必處理 `isError`。

## 最佳實務 {#best-practices}

- **依據 `code` 而非 `message` 進行分支判斷。** 訊息是給人閱讀的；代碼才是穩定的。
- **在欄位旁顯示欄位層級錯誤**；表單層級錯誤顯示於表單上方；暫時性／背景錯誤則顯示於 Toast 中。
- **僅連接一次 `sentryMiddleware`** 以進行全域回報；讓各呼叫端負責處理 UI。
- **將重試與斷路器搭配使用。** 為 `RetryManager` 配置 `circuitBreaker`，避免重試對異常的後端造成額外的失敗負載。
- **將冪等呼叫標記為 `idempotent: true`。** 預設的流暢式重試僅會針對冪等呼叫重試模糊失敗（`429`、`5xx`、`408`、連線重設、逾時）——讓變更操作保持安全。
- **在發生 `TOO_MANY_REQUESTS` 時遵守 `Retry-After`**——流暢式 `RetryManager` 會自動讀取該標頭；若您自行撰寫重試迴圈，請務必手動實作此行為。

## 延伸閱讀 {#see-also}

- [Titan / 錯誤目錄](../../titan/modules/errors-catalog.mdx) — 完整的伺服器端錯誤參考
- [瀏覽器用戶端 / 流暢式 HTTP 介面](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 流暢式重試與斷路機制
- [中介軟體 / 非中介軟體功能](./middleware.md#not-middleware) — 為何重試／快取／斷路器不屬於中介軟體
- [驗證 / 401 處理](./auth.md#auto-refresh-flow)
