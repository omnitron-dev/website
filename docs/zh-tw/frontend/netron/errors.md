---
sidebar_position: 9
id: "zh-tw/frontend/netron/errors"
slug: "/zh-tw/docs/frontend/netron/errors"
title: "錯誤處理"
description: "透過網路傳輸的具型別錯誤、重試分類與復原模式。"
locale: "zh-tw"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7a62a57e6b259680"
---

# 錯誤處理 {#error-handling}

遠端失敗會使用 `TitanError` 與穩定的數值 `code`。二進位 RPC 可以還原已註冊的建構函式；HTTP 用戶端則不保證會保留原始的伺服器端衍生類別。請根據 `code` 進行分支判斷，而非建構函式名稱或錯誤訊息。

## TitanError {#titanerror}

`TitanError` 與 `ErrorCode` 來自 `/errors` 子路徑，而非套件根目錄。根目錄匯出的是傳輸層錯誤（`NetronError`、`ConnectionError`、`TimeoutError` 等）——即用戶端自身引發的錯誤——而 `/errors` 則承載伺服器傳回的內容，包含 `ErrorCode`、`Errors` 工廠函式與 `toTitanError`。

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

完整的 `ErrorCode` 列舉對應 HTTP 狀態碼——請參閱 [Titan / 錯誤目錄](../../titan/modules/errors-catalog.mdx) 以取得完整參考。

## HTTP 錯誤契約 {#http-error-contract}

Node 與瀏覽器 HTTP 用戶端共用 `netron-protocol` 中的解碼器（`decodeHttpError`、`parseRetryAfterMs`、`retryDelayFloorMs`）。對等節點（peer）、連線及個別請求提示路徑會保留數值代碼、十進位代碼字串以及如 `FORBIDDEN` 等共用符號代碼。應用程式專屬符號則保留在 `details.errorCode` 中，其數值分類取自 HTTP 狀態碼。`TitanError.responseStatus` 會獨立於對應後的 `httpStatus` 記錄實際的 HTTP 傳輸狀態（該欄位不會包含在 RPC 網路封包中，以免 HTTP 503 酬載內的速率限制代碼偽裝成執行前的 429 拒絕回應）。在 HTTP `429` 與 `503` 回應中，`decodeHttpError` 會透過 `parseRetryAfterMs` 解析 `Retry-After`，並將較長的時間視窗合併至 `details.retryAfter`；`retryDelayFloorMs(error)` 會計算合併後的毫秒下限（遇到格式錯誤或負值時回傳 `Infinity`，使重試呼叫端永遠不會排程立即觸發的計時器），且 `TitanError.getRetryStrategy()` 會拒絕超過 `2_147_483_647` ms 的延遲。`HttpClient` 亦匯出 `HttpRefusalError`（來自 `@omnitron-dev/netron-browser` 與 `/client`），可接收未關聯的 HTTP `429`/`503` 閘道拒絕回應（不帶 `id`/`data`/`result` 的 `{ success: false, error }`）及選用的 `retryAfterMs`，同時嚴格以 `InvalidResponseError` 拒絕混合的 RPC 封包。格式錯誤的代碼會退回至失敗分類，絕對不會產生 `NaN` 或成功狀態。`X-Request-Id`、`X-Correlation-Id`、`X-Trace-Id` 與 `X-Span-Id` 仍會保留在錯誤物件上供診斷使用，包含驗證失敗與速率限制失敗的情況。

權限拒絕仍維持為 403；授權機構中斷則維持為 503。此區分同時決定了顯示給維運人員的訊息，以及代理（agent）所能做出的決策。切勿重試遭到拒絕的變更操作（mutation），也不要將逾時解讀為已取消的證明。請求期限包含讀取回應主體的時間，而不僅限於接收標頭；同一連線上某個逾期請求不會取消其他請求。

## 傳輸層錯誤 {#transport-level-errors}

並非來自伺服器 `TitanError` 系統的錯誤：

| 類別 | 發生時機 | 是否可復原？ |
| ----- | ---- | :----------: |
| `NetworkError` | DNS 解析失敗、連線遭拒、瀏覽器離線 | ✓（通常可） |
| `TimeoutError` | 請求超過 `timeout` 時間 | ⚠（有時可） |
| `ConnectionError` | WS 升級失敗；HTTP 憑證無效 | ✗ |
| `TransportError` | 一般傳輸層失敗 | ⚠ |

這些錯誤與其他 Netron 錯誤類別（`NetronError`、`ProtocolError`、`ServiceError`、`MethodNotFoundError`、`InvalidArgumentsError`、`SerializationError`）一同從套件根目錄匯出。

> 系統中**沒有** `CircuitOpenError` 類別。當流暢（fluent）HTTP 介面的斷路器開啟時，它會擲出帶有 `code: ErrorCode.SERVICE_UNAVAILABLE`（訊息為 `"Circuit breaker is open"`）的 `TitanError`——請檢查錯誤代碼，而非類別名稱。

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

對於變更操作（mutations）：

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

當伺服器的 `@Validate({ input: schema })` 拒絕請求時，錯誤會夾帶欄位層級的詳細資訊：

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

該錯誤會顯示在對應的 `<Field>` 下方，與用戶端驗證錯誤完全一致——無需額外的 UI 處理路徑。

## 重試分類 {#retry-classification}

流暢（fluent）HTTP 介面的重試機制（`RetryOptions`，透過 `.retry({ ... })` 設定）內建預設的 `shouldRetry` 函式，會依據「請求可證明從未到達伺服器」與「伺服器可能已處理該請求的*模糊（ambiguous）*失敗」進行分類。模糊失敗**僅在您將呼叫標記為 `idempotent: true` 時才會重試**，確保變更操作絕不會在無意間被重複執行：

| 失敗類型 | 預設是否重試？ | 原因 |
| ------- | :-----------------: | --- |
| 連線遭拒 / DNS 失敗 / 無法連線 | ✓ | 請求可證明從未到達伺服器 |
| `429 TOO_MANY_REQUESTS` | 僅當 `idempotent` 為真時 | 處理函式或呼叫後掛鉤（post-invocation hook）可能在寫入已提交後才回傳 `429`；會遵守 `Retry-After`（`retryDelayFloorMs`） |
| 連線重設 / 逾時 | 僅當 `idempotent` 為真時 | 屬於模糊失敗——可能已被處理 |
| `5xx`（伺服器錯誤）/ `408` | 僅當 `idempotent` 為真時 | 屬於模糊失敗 |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | 僅當 `idempotent` 為真時 | 屬於模糊失敗 |
| 其他 `4xx`（`400`/`403`/`404`/`409`/`422`） | ✗ | 確定性的用戶端錯誤——重試結果不會改變 |
| `TypeError` / `ReferenceError` | ✗ | 程式設計錯誤（bug） |
| `401 UNAUTHORIZED` | 特殊處理 | 驗證錯誤中介軟體（auth-error middleware）會重新整理權杖（token）並重新呼叫一次（與重試機制分開） |

在分類重試條件時，傳輸層的 `responseStatus`（若有）優先權高於解碼後的錯誤代碼；此外，任何超過 `maxDelay` 或 `2_147_483_647` ms 的 `Retry-After` 延遲會立即拒絕，而不會無限期等待。

自訂的 `shouldRetry` 會完全覆寫此判斷機制——由您全權決定是否重試（簽章為 `(error, attempt) => boolean | Promise<boolean>`）：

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

斷路器**並非**中介軟體——它位於配置了 `CircuitBreakerOptions` 的 `RetryManager`（流暢 HTTP 介面）上：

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

**每次嘗試前**都會檢查斷路器：當斷路器處於開啟狀態時，呼叫會快速失敗（fail fast）——`RetryManager` 會直接擲出 `code: ErrorCode.SERVICE_UNAVAILABLE`（訊息為 `"Circuit breaker is open"`）的 `TitanError`，而不會實際發送請求。經過 `cooldownTime` 後會執行一次探測請求；若成功則關閉斷路器。系統中沒有 `CircuitOpenError` 類別——請比對錯誤代碼。

## 錯誤 UI 模式 {#error-ui-patterns}

### 行內表單錯誤（mutations） {#inline-form-errors-mutations}

`FormAlert` 是以 **children** 接收訊息——它沒有 `error` prop。這個差異比看起來更重要：該元件會在沒有內容時渲染空的 children 而非卸載（unmount），因此條件式插槽不會造成版面位移（layout shift），並且它會以 `role="alert"`、`aria-live="assertive"` 與 `aria-atomic="true"` 主動宣告錯誤。若將錯誤物件傳給不存在的 prop，將會產生一個螢幕閱讀器讀起來為空的警告——在應該播報失敗的地方變成無聲。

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

### Toast 通知（背景失敗） {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

**背景事件**（自動儲存失敗、Webhook 錯誤）請使用 Toast；主要內容請使用頁面層級卡片；表單送出請使用行內警告。

## 錯誤邊界 {#error-boundaries}

用於處理同步渲染錯誤（在妥善的資料擷取實作下很少發生）：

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

錯誤邊界僅會攔截**渲染時期（render-time）**的錯誤——非同步失敗則會走標準的 `useQuery` `error` 流程。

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

請節制使用——大多數錯誤應在擁有更豐富上下文的呼叫端處理。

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

過濾雜訊——不要回報 `NOT_FOUND` 或 `UNAUTHORIZED`，這些並不是程式缺陷。

## 反模式 {#anti-patterns}

- **泛用攔截 `Error`。** 這會失去具型別的錯誤身分；務必檢查 `instanceof TitanError`。
- **將所有錯誤對應為「發生錯誤（Something went wrong）」。** 使用者無法獲得可採取行動的資訊；請檢查 `code` 並據此分派處理。
- **對 `4xx` 進行重試。** 這毫無幫助，只會耗盡使用者的耐心。
- **在用戶端記錄完整的 `TitanError` 詳細資訊。** 伺服器端詳細資訊可能包含敏感內容；僅記錄 `code` 與 `message` 即可。
- **在未註冊的情況下擲出自訂錯誤類別。** 網路傳輸格式僅會保留接收端已知的類別；若為應用程式專屬錯誤，請繼承 `TitanError` 並確保兩端都匯入相同的定義。
- **未為 `useQuery` 提供錯誤 UI。** 當後端失敗時，使用者會看到無限轉動的載入圖示；請務必處理 `isError`。

## 最佳實踐 {#best-practices}

- **針對 `code` 進行 switch 判斷，而非 `message`。** 訊息是供人類閱讀的；代碼才是穩定的。
- **在欄位旁顯示欄位層級錯誤**；在表單上方顯示表單層級錯誤；在 Toast 中顯示暫時性或背景錯誤。
- **僅在全域設定一次 `sentryMiddleware`** 進行集中回報；讓各個呼叫端自行處理 UI 呈現。
- **將重試與斷路器搭配使用。** 為 `RetryManager` 設定 `circuitBreaker`，避免重試在故障的後端上放大失敗負載。
- **為具冪等性的呼叫標記 `idempotent: true`。** 預設的流暢重試只會對標記為冪等性的呼叫重試模糊失敗（`429`、`5xx`、`408`、連線重設、逾時）——以確保變更操作的安全。
- **在遇到 `TOO_MANY_REQUESTS` 時遵守 `Retry-After`**——流暢介面的 `RetryManager` 會自動讀取該值；若您自行撰寫重試迴圈，請務必手動處理。

## 延伸閱讀 {#see-also}

- [Titan / 錯誤目錄](../../titan/modules/errors-catalog.mdx) — 完整的伺服器端錯誤參考
- [瀏覽器用戶端 / 流暢 HTTP 介面](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — 流暢介面的重試與斷路機制
- [中介軟體 / 非中介軟體功能](./middleware.md#not-middleware) — 為何重試、快取與斷路器不屬於中介軟體
- [驗證 / 401 處理](./auth.md#auto-refresh-flow)
