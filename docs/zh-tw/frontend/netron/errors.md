---
sidebar_position: 9
id: "zh-tw/frontend/netron/errors"
slug: "/zh-tw/docs/frontend/netron/errors"
title: "錯誤處理"
description: "跨網路傳輸的具型別錯誤、重試分類與復原模式。"
locale: "zh-tw"
canonicalId: "frontend/netron/errors"
canonicalSha256: "ebaf3bbaf26bf607"
---

# 錯誤處理 {#error-handling}

遠端失敗會使用 `TitanError` 以及穩定的數值 `code`。二進位 RPC 可以還原已註冊的建構函式；HTTP 用戶端則不保證保留原始的伺服器端衍生類別。請依據 `code` 進行分支判斷，而非建構函式名稱或錯誤訊息。

## TitanError {#titanerror}

`TitanError` 與 `ErrorCode` 來自 `/errors` 子路徑，而非套件根目錄。根目錄匯出的是傳輸層錯誤（`NetronError`、`ConnectionError`、`TimeoutError` 等）——也就是由用戶端自身拋出的錯誤；而 `/errors` 則包含伺服器傳回的內容，包括 `ErrorCode`、`Errors` 工廠與 `toTitanError`。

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

## HTTP 錯誤契約 {#http-error-contract}

Node 與瀏覽器 HTTP 用戶端共用 `netron-protocol` 中的解碼器。對等端（peer）、連線與個別請求提示路徑會保留數值代碼、十進位代碼字串以及共用符號代碼（例如 `FORBIDDEN`）。應用程式專屬的符號則留在 `details.errorCode` 中，其數值類別來自 HTTP 狀態碼。格式錯誤的代碼會退回至失敗類別，絕不會產生 `NaN` 或成功狀態。`X-Request-Id`、`X-Correlation-Id`、`X-Trace-Id` 與 `X-Span-Id` 仍可在錯誤物件上取得以供診斷，包含驗證失敗與速率限制失敗的情況。

權限拒絕仍維持 403；授權服務中斷仍維持 503。此區別同時控制顯示給維運人員的訊息，以及代理程式所能做出的決策。切勿重複執行遭拒絕的變更操作，也不要將逾時解讀為已取消的證明。請求期限包含讀取主體（body），而不僅限於接收標頭（headers）；單一過期請求不會取消同一連線上的其他請求。

## 傳輸層錯誤 {#transport-level-errors}

並非來自伺服器 `TitanError` 系統的錯誤：

| 類別 | 發生時機 | 是否可復原？ |
| ----- | ---- | :----------: |
| `NetworkError` | DNS 失敗、連線遭拒、瀏覽器離線 | ✓（通常可） |
| `TimeoutError` | 請求超過 `timeout` 限制 | ⚠（視情況） |
| `ConnectionError` | WebSocket 升級失敗；HTTP 憑證無效 | ✗ |
| `TransportError` | 一般傳輸層失敗 | ⚠ |

這些錯誤會與其他 Netron 錯誤類別（`NetronError`、`ProtocolError`、`ServiceError`、`MethodNotFoundError`、`InvalidArgumentsError`、`SerializationError`）一同從套件根目錄匯出。

> 系統中**沒有** `CircuitOpenError` 類別。當流暢（fluent）HTTP 介面的斷路器開啟時，它會拋出帶有 `code: ErrorCode.SERVICE_UNAVAILABLE`（訊息為 `"Circuit breaker is open"`）的 `TitanError`——請檢查錯誤代碼，而非類別名稱。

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

錯誤會落在 `error` 屬性上：

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

針對 mutation：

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

當伺服器的 `@Validate({ input: schema })` 拒絕請求時，錯誤物件會包含欄位層級的詳細資訊：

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

將這些資訊對應至表單欄位：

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

錯誤會顯示在對應的 `<Field>` 下方，表現與用戶端錯誤完全一致——無需額外的特殊 UI 路徑。

## 重試分類 {#retry-classification}

流暢 HTTP 介面的重試機制（`RetryOptions`，透過 `.retry({ ... })` 設定）內建預設的 `shouldRetry`，會依據請求是否「可證明從未抵達伺服器」或屬於「可能已被處理的*模糊*失敗」來分類錯誤。只有**當你將呼叫標記為 `idempotent: true` 時**，模糊失敗才會進行重試，藉此確保變更操作絕不會在無聲無息中重複執行：

| 失敗類型 | 預設是否重試？ | 原因 |
| ------- | :-----------------: | --- |
| 連線遭拒 / DNS / 無法連線 | ✓ | 可證明請求從未抵達伺服器 |
| `429 TOO_MANY_REQUESTS` | ✓ | 伺服器未經處理即拒絕；遵循 `Retry-After` |
| 連線重設 / 逾時 | 僅限 `idempotent` | 狀態模糊——可能已被處理 |
| `5xx`（伺服器）/ `408` | 僅限 `idempotent` | 狀態模糊 |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | 僅限 `idempotent` | 狀態模糊 |
| 其他 `4xx`（`400`/`403`/`404`/`409`/`422`） | ✗ | 確定性的用戶端錯誤——重試不會改變結果 |
| `TypeError` / `ReferenceError` | ✗ | 程式設計錯誤 |
| `401 UNAUTHORIZED` | 特殊處理 | 驗證錯誤中介軟體會重新整理權杖（token）並重新呼叫一次（與重試機制分離） |

自訂的 `shouldRetry` 會完全覆寫此閘道機制——由你全權決定（函式簽章為 `(error, attempt) => boolean | Promise<boolean>`）：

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

斷路器**並非**中介軟體——它位於透過 `CircuitBreakerOptions` 設定的 `RetryManager`（流暢 HTTP 介面）上：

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

斷路器會在**每次嘗試前**進行檢查：當斷路器處於開啟狀態時，呼叫會快速失敗（fail fast）——`RetryManager` 會直接拋出帶有 `code: ErrorCode.SERVICE_UNAVAILABLE`（訊息為 `"Circuit breaker is open"`）的 `TitanError`，而不會嘗試發送請求。經過 `cooldownTime` 後會執行一次探測請求；若成功則關閉斷路器。系統沒有 `CircuitOpenError` 類別——請依據錯誤代碼進行比對。

## 錯誤 UI 模式 {#error-ui-patterns}

### 行內表單錯誤（mutation） {#inline-form-errors-mutations}

`FormAlert` 接收錯誤訊息的方式是透過 **children**——它並沒有 `error` prop。這個差異比表面看起來更重要：該元件在沒有訊息時會渲染空的 children 而非卸載（因此條件式插槽不會造成版面位移），並透過 `role="alert"`、`aria-live="assertive"` 與 `aria-atomic="true"` 進行無障礙宣告。因此，若將錯誤物件傳遞給一個不存在的 prop，螢幕閱讀器將會把該警告宣告為空內容——本該提示失敗之處卻一片沉默。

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

Toast 提示用於**背景事件**（自動儲存失敗、webhook 發生錯誤）；頁面層級卡片用於主要內容；行內警告則用於表單送出。

## 錯誤邊界 {#error-boundaries}

針對同步渲染錯誤（若資料擷取實作得當則較少發生）：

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

錯誤邊界僅會捕捉**渲染時期**的錯誤——非同步失敗仍會走標準的 `useQuery` `error` 流程。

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

請節制使用——大多數錯誤應該在擁有更豐富上下文的呼叫端進行處理。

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

過濾雜訊——不要回報 `NOT_FOUND` 或 `UNAUTHORIZED`，它們並非程式錯誤（bug）。

## 反模式 {#anti-patterns}

- **泛用捕捉 `Error`。** 這會遺失具型別的身份資訊；請一律檢查 `instanceof TitanError`。
- **將所有錯誤都對應為「發生錯誤（Something went wrong）」。** 使用者將無法獲得可採取行動的資訊；請檢查 `code` 並做出對應處理。
- **對 `4xx` 進行重試。** 這毫無幫助，只會耗盡使用者的耐心。
- **在用戶端記錄完整的 `TitanError` 詳細資訊。** 伺服器詳細資訊可能包含敏感資料；請僅記錄 `code` 與 `message`。
- **拋出未註冊的自訂錯誤類別。** 線路傳輸格式僅能保留接收端已知的類別；對於應用程式專屬錯誤，請繼承 `TitanError` 並確保雙方匯入相同的定義。
- **未替 `useQuery` 提供錯誤 UI。** 當後端失敗時，使用者只會看到無止境的載入圖示；請務必處理 `isError`。

## 最佳實務 {#best-practices}

- **針對 `code` 而非 `message` 進行條件分支。** 訊息是供人類閱讀的；代碼才是穩定的。
- **將欄位層級錯誤顯示在欄位旁**；表單層級錯誤顯示在表單上方；暫時性／背景錯誤則顯示於 toast 中。
- **僅註冊一次 `sentryMiddleware`** 以進行全域回報；讓各呼叫端自行處理 UI。
- **將重試與斷路器搭配使用。** 為 `RetryManager` 設定 `circuitBreaker`，避免重試在後端異常時放大失敗負載。
- **將冪等（idempotent）呼叫標記為 `idempotent: true`。** 預設的流暢重試僅會針對冪等呼叫重試模糊失敗（5xx / 連線重設 / 逾時）——確保變更操作維持安全。
- **在遇到 `TOO_MANY_REQUESTS` 時遵循 `Retry-After`** —— 流暢的 `RetryManager` 會自動讀取該標頭；若你自行撰寫重試迴圈，請手動實作此行為。

## 延伸閱讀 {#see-also}

- [Titan / 錯誤目錄](../../titan/modules/errors-catalog.mdx) —— 完整的伺服器端錯誤參考
- [瀏覽器用戶端 / 流暢 HTTP 介面](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) —— 流暢重試與斷路機制
- [中介軟體 / 非中介軟體項目](./middleware.md#not-middleware) —— 為何重試、快取與斷路機制不屬於中介軟體
- [驗證 / 401 處理](./auth.md#auto-refresh-flow)
