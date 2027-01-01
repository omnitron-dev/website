---
sidebar_position: 9
id: "zh-tw/frontend/netron/errors"
slug: "/zh-tw/docs/frontend/netron/errors"
title: "錯誤處理"
description: "跨網路傳輸的具型別錯誤、重試分類與復原模式。"
locale: "zh-tw"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7b51dcb9d11dec28"
---

# 錯誤處理 {#error-handling}

預設瀏覽器 `HttpClient` 與二進位／對等端傳輸（peer transport）之間的遠端錯誤結構有所不同：

- **預設 `HttpClient`**（`createClient({ transport: 'http' })`、`NetronReactClient({ transport: 'http' })`、HTTP `MultiBackendClient`）在伺服器拒絕請求時，會拋出符合 `HttpRefusalError` 介面（`{ status?, code?, details?, retryAfterMs? }`，僅作為**型別**匯出，而非執行時期類別）的一般 `Error`，其中包含字串形式的 `code`（例如 `'404'` 等 HTTP 狀態字串，或業務邏輯的 `details.errorCode`）。逾時與擷取失敗則會拋出帶有 `code: 'TIMEOUT'` 或 `code: 'NETWORK_ERROR'` 的一般 `Error`。
- **二進位 `WebSocketClient`** 與較底層的 **`HttpRemotePeer` / `HttpConnection`** 會重建 `TitanError` 執行個體（帶有數值型的 `ErrorCode`），並引發 `NetworkError` / `TimeoutError`。

在 HTTP 用戶端上，請依 HTTP 狀態（來自 `@omnitron-dev/netron-browser/middleware` 的 `errorStatus(e)`）進行分支判斷或檢查 `code`，而不要假設它屬於 `instanceof TitanError`。

## TitanError 與 `errorStatus` {#titanerror}

`TitanError` 與 `ErrorCode` 來自 `/errors` 子路徑，而非套件根路徑。根路徑匯出的是供 `WebSocketClient` 與 `HttpRemotePeer` 使用的傳輸層錯誤（`NetronError`、`ConnectionError`、`TimeoutError` 等），而 `/errors` 則提供 `TitanError`、`ErrorCode`、`Errors` 工廠函式以及 `toTitanError`。

使用 `errorStatus(e)` 可在 `HttpClient`（`HttpRefusalError`）與 `WebSocketClient` / `HttpRemotePeer`（`TitanError`）之間以完全一致的方式運作：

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

完整的 `ErrorCode` 列舉對應至 HTTP 狀態碼——請參閱 [Titan / 錯誤目錄](../../titan/modules/errors-catalog.mdx) 以取得完整參考。

## HTTP 錯誤合約 {#http-error-contract}

Node 與瀏覽器 HTTP 用戶端共用 `netron-protocol` 中的解碼器（`decodeHttpError`、`parseRetryAfterMs`、`retryDelayFloorMs`）。對等端、連線及單次請求提示（per-request-hint）路徑會保留數值代碼、十進位代碼字串以及如 `FORBIDDEN` 等共用符號代碼。應用程式專屬符號會保留在 `details.errorCode` 中，其數值類別則來自 HTTP 狀態碼。`TitanError.responseStatus` 會獨立於映射後的 `httpStatus` 記錄實際的 HTTP 傳輸狀態（它會從 RPC 網路封包中省略，以避免 HTTP 503 酬載內的速率限制代碼偽裝成執行前的 429 拒絕回應）。在 HTTP `429` 與 `503` 回應中，`decodeHttpError` 會透過 `parseRetryAfterMs` 解析 `Retry-After`，並將較長的時間視窗合併至 `details.retryAfter`；`retryDelayFloorMs(error)` 會計算合併後的毫秒下限（遇到格式錯誤或負值時回傳 `Infinity`，使重試呼叫端絕不會排程立即執行的計時器），且 `TitanError.getRetryStrategy()` 會拒絕超過 `2_147_483_647` 毫秒的延遲。`HttpClient` 亦匯出了 `HttpRefusalError` TypeScript 介面（來自 `@omnitron-dev/netron-browser` 與 `/client`），代表一般的 `Error` 拒絕回應，包括無關聯的 HTTP `429`/`503` 閘道器拒絕（無 `id`/`data`/`result` 的 `{ success: false, error }`）並帶有選用的 `retryAfterMs`，同時嚴格以 `InvalidResponseError` 拒絕混合式的 RPC 封包。
格式錯誤的代碼會退回至失敗類別，絕不會產生 `NaN` 或成功狀態。`X-Request-Id`、`X-Correlation-Id`、`X-Trace-Id` 與 `X-Span-Id` 仍會保留在錯誤物件上以供診斷，包含驗證與速率限制失敗。

權限拒絕仍為 403；授權中心中斷仍為 503。此項區分同時決定了顯示給操作人員的訊息，以及代理程式能採取的決策。請勿重複執行遭到拒絕的變更操作，也不要將逾時解讀為已取消的證明。請求期限包含讀取回應主體，而不僅止於接收標頭；單一逾時請求不會取消同一連線上的其他請求。

## 傳輸層錯誤 {#transport-level-errors}

並非來自伺服器 `TitanError` 系統的錯誤：

| 類別 | 發生時機 | 是否可復原？ |
| ----- | ---- | :----------: |
| `NetworkError` | DNS 失敗、連線遭拒、瀏覽器離線 | ✓（通常可） |
| `TimeoutError` | 請求超過 `timeout` 期限 | ⚠（有時可） |
| `ConnectionError` | WS 升級失敗；HTTP 憑證無效 | ✗ |
| `TransportError` | 一般傳輸層失敗 | ⚠ |

這些錯誤與其他 Netron 錯誤類別（`NetronError`、`ProtocolError`、`ServiceError`、`MethodNotFoundError`、`InvalidArgumentsError`、`SerializationError`）一同從套件根路徑匯出。

> 並**沒有** `CircuitOpenError` 類別。當流暢（fluent）HTTP 介面的斷路器開啟時，它會拋出帶有 `code: ErrorCode.SERVICE_UNAVAILABLE`（訊息為 `"Circuit breaker is open"`）的 `TitanError`——請檢查代碼，而非檢查類別。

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

對於變更操作（mutation）：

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

當經由 `ValidationMiddleware` 包裝的服務以 `ValidationError`（`422`）拒絕請求時，錯誤會在 `details.errors` 下攜帶欄位層級的詳細資訊（請注意，未搭配 `ValidationMiddleware` 的內建 Netron `@Contract` 輸入驗證會回傳帶有精簡訊息的 `400 INVALID_ARGUMENT`——請參閱 [Titan / 驗證](../../titan/validation/overview.md)）：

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

將這些錯誤對應到表單欄位上：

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

錯誤會顯示在對應的 `<Field>` 下方，與用戶端錯誤完全一致——無需特別的 UI 處理路徑。

## 重試分類 {#retry-classification}

流暢 HTTP 介面的重試機制（透過 `.retry({ ... })` 設定的 `RetryOptions`）內建了預設的 `shouldRetry`，會依據「請求可確定從未抵達伺服器」與「可能已被處理的*模糊*失敗」來分類錯誤。**僅當您將呼叫標記為 `idempotent: true` 時**才會重試模糊失敗，以確保變更操作絕不會在無聲中被重複執行：

| 失敗情況 | 預設是否重試？ | 原因 |
| ------- | :-----------------: | --- |
| 連線遭拒 / DNS 失敗 / 無法連線 | ✓ | 請求可確定從未抵達伺服器 |
| `429 TOO_MANY_REQUESTS` | 僅在 `idempotent` 時 | 處理函式或呼叫後掛鉤（post-invocation hook）可能在提交寫入後才回傳 `429`；會遵守 `Retry-After`（`retryDelayFloorMs`） |
| 連線重設 / 逾時 | 僅在 `idempotent` 時 | 結果模糊——請求可能已被處理 |
| `5xx`（伺服器）/ `408` | 僅在 `idempotent` 時 | 結果模糊 |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | 僅在 `idempotent` 時 | 結果模糊 |
| 其他 `4xx`（`400`/`403`/`404`/`409`/`422`） | ✗ | 確定性的用戶端錯誤——重試也不會改變結果 |
| `TypeError` / `ReferenceError` | ✗ | 程式設計錯誤 |
| `401 UNAUTHORIZED` | 特殊處理 | 驗證錯誤中介軟體會重新整理權杖並重新呼叫一次（獨立於重試機制之外） |

在分類重試時，傳輸層的 `responseStatus`（若有提供）優先順序高於解碼後的錯誤代碼；任何超過 `maxDelay` 或 `2_147_483_647` 毫秒的 `Retry-After` 延遲都會立即拒絕，而非無限期等待。

自訂的 `shouldRetry` 會完全覆寫此判斷閘門——由您全權決定（簽章為 `(error, attempt) => boolean | Promise<boolean>`）：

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

斷路器**並非**中介軟體——它位於設定了 `CircuitBreakerOptions` 的 `RetryManager`（流暢 HTTP 介面）上：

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

斷路器會在**每次嘗試前**進行檢查：當斷路器處於開啟（open）狀態時，呼叫會快速失敗（fail fast）——`RetryManager` 會直接拋出帶有 `code: ErrorCode.SERVICE_UNAVAILABLE`（訊息為 `"Circuit breaker is open"`）的 `TitanError`，而不實際發送請求。經過 `cooldownTime` 後會執行一次探測；成功即關閉斷路器。並不存在 `CircuitOpenError` 類別——請比對錯誤代碼。

## 錯誤 UI 模式 {#error-ui-patterns}

### 表單內嵌錯誤（變更操作） {#inline-form-errors-mutations}

`FormAlert` 透過 **children** 接收訊息——它沒有 `error` prop。這項區別比表面上看起來更重要：該元件在沒有訊息時會以空的 children 算繪而非卸載（因此條件式插槽不會造成版面位移），並以 `role="alert"`、`aria-live="assertive"` 與 `aria-atomic="true"` 宣告自身。若將錯誤物件傳給不存在的 prop，將會產生一個讓螢幕閱讀器讀起來是空的警告——在應該顯示失敗訊息的地方一片寂靜。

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

### Toast 提示（背景失敗） {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof Error ? error.message : 'unknown'}`);
  },
});
```

**背景事件**（自動儲存失敗、Webhook 發生錯誤）使用 Toast 提示；主要內容使用頁面層級卡片；表單提交則使用內嵌警告。

## 錯誤邊界 {#error-boundaries}

用於同步算繪錯誤（在正確進行資料擷取的情況下很少發生）：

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

錯誤邊界僅會攔截**算繪時期（render-time）**的錯誤——非同步失敗會走標準的 `useQuery` `error` 流程。

## 全域錯誤處理 {#global-error-handling}

`NetronClient` 與 `HttpClient` 不會公開 `.on('error', ...)` 監聽器（且 `WebSocketClient` / `NetronReactClient` 僅針對沒有 RPC 上下文的 Socket 連線錯誤發出 `'error'` 事件）。若要在所有呼叫之間全域觀察 RPC 失敗，請註冊 `MiddlewareStage.ERROR` 處理函式（或使用 `createAuthErrorMiddleware` 來處理 401/403/429）：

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

請謹慎使用——大多數錯誤應在擁有更豐富上下文的呼叫端位置進行處理。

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

過濾雜訊——不要回報 `NOT_FOUND` 或 `UNAUTHORIZED`，它們並非程式臭蟲。

## 反模式 {#anti-patterns}

- **籠統地攔截 `Error` 而不檢查狀態碼／錯誤代碼。** 請使用 `errorStatus(e)`（或在二進位／對等端傳輸上檢查 `e instanceof TitanError`，在 `HttpClient` 上檢查 `(e as HttpRefusalError).status`），以便準確導向 401/403/404/422/503 的處理流程。
- **將所有錯誤都對應為「發生錯誤（Something went wrong）」。** 這會讓使用者無法獲得可執行的資訊；請檢查 `code` 並依此導向對應處理。
- **對 `4xx` 進行重試。** 這毫無幫助，只會耗盡使用者的耐心。
- **在用戶端記錄完整的 `TitanError` 詳細資訊。** 伺服器詳細資訊可能包含敏感內容；請只記錄 `code` + `message`。
- **拋出未經註冊的自訂錯誤類別。** 網路傳輸格式僅會保留接收端已知的類別；若要使用應用程式專屬錯誤，請繼承 `TitanError` 並確保雙方匯入相同的定義。
- **未替 `useQuery` 提供錯誤 UI。** 當後端發生失敗時，使用者會看到無限旋轉的載入指示器；請務必處理 `isError`。

## 最佳實務 {#best-practices}

- **依據 `code` 而非 `message` 進行分支判斷。** 訊息是給人閱讀的；代碼才是穩定的介面。
- **在欄位旁顯示欄位層級錯誤**；表單層級錯誤顯示於表單上方；暫時性／背景錯誤則顯示於 Toast 提示中。
- **僅需連結一次 `sentryMiddleware`** 以進行全域回報；讓各呼叫端負責 UI 呈現。
- **將重試與斷路器配對使用。** 為 `RetryManager` 設定 `circuitBreaker`，避免重試在後端異常時放大失敗負載。
- **將冪等呼叫標記為 `idempotent: true`。** 預設的流暢重試僅會對冪等呼叫重試模糊失敗（`429`、`5xx`、`408`、連線重設、逾時）——以確保變更操作的安全。
- **遵守 `TOO_MANY_REQUESTS` 上的 `Retry-After`**——流暢的 `RetryManager` 會自動讀取該標頭；若您自行撰寫重試迴圈，請務必手動實作。

## 另請參閱 {#see-also}

- [Titan / 錯誤目錄](../../titan/modules/errors-catalog.mdx) — 完整的伺服器端錯誤參考
- [瀏覽器用戶端 / 流暢 HTTP 介面](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 流暢重試與斷路器
- [中介軟體 / 非中介軟體](./middleware.md#not-middleware) — 為何重試、快取與斷路器不是中介軟體
- [驗證 / 401 處理](./auth.md#auto-refresh-flow)
