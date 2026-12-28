---
sidebar_position: 4
id: "zh-tw/titan/netron/authentication"
slug: "/zh-tw/docs/titan/netron/authentication"
title: "身分驗證"
description: "AuthenticationManager、AuthorizationManager、BuiltInPolicies 與 AuthConfig 參考說明。"
locale: "zh-tw"
canonicalId: "titan/netron/authentication"
canonicalSha256: "afb248ee5b81d2e0"
---

# 身分驗證 {#authentication}

:::info
本頁是 Netron 層針對 `AuthConfig`、PolicyEngine 與 `BuiltInPolicies` 程式庫的參考文件。若要了解端對端的授權介面（權限語法、個別使用者覆寫、RLS 橋接、稽核），請從[身分驗證與授權](../../auth/index.md)開始。若要了解會編譯為下方 `@Auth({policies})` 形式的高階外觀裝飾器（façade decorators），請參閱[權限 → 範圍](../../auth/permissions.md#scopes)。
:::

Netron 將**身分驗證**（呼叫者是誰？）與**授權**（此呼叫者是否獲准執行此操作？）分離。兩個管理器、一個共用的原則引擎、可組合的原則。

匯入路徑：

```typescript
import {
  AuthenticationManager,
  AuthorizationManager,
  PolicyEngine,
  BuiltInPolicies,
} from '@omnitron-dev/titan/netron/auth';
```

## 兩個管理器 {#the-two-managers}

| 管理器                   | 職責                                                        |
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager`  | 驗證憑證，產生驗證上下文                                    |
| `AuthorizationManager`   | 依據驗證上下文評估原則                                      |

```mermaid
flowchart LR
  Req[Incoming RPC call]
  Req --> Authn[AuthenticationManager<br/>validate JWT / token]
  Authn -->|valid| Ctx[AuthContext<br/>userId, roles, scopes]
  Authn -->|invalid| F1[TitanError<br/>UNAUTHORIZED / 401]
  Ctx --> Authz[AuthorizationManager<br/>evaluate policies]
  Authz -->|allowed| Method[Method body]
  Authz -->|denied| F2[TitanError<br/>FORBIDDEN / 403]
```

在應用程式啟動時，將身分驗證與授權管理器傳遞給 `netron.configureAuth`。[工作階段教學](../../tutorial/03-auth.md#wire-the-module)會將共用工作階段預設組態（preset）連接至 PostgreSQL，並在 HTTP 監聽器啟動前掛載這兩個管理器。

## 跨傳輸層的統一呼叫決策 {#one-invocation-decision-across-transports}

HTTP 與持續性 Netron 傳輸層使用相同的授權決策流程：先檢查已註冊的服務 ACL，再檢查宣告的方法需求，最後檢查可選的 `authDefaultDeny`。缺少身分驗證或授權管理器絕不會停用已明確受保護的方法。請設定所需的身分與原則提供者；權限不足的請求會在方法執行前遭到拒絕。

當 `authDefaultDeny: true` 時，已發布的方法必須具備 ACL 或明確的授權宣告。單純的 `@Public()` 只是對外公開，而非授與權限。請明確宣告刻意的匿名存取。若服務執行個體無法使用或缺少授權中繼資料，系統會產生服務無法使用的錯誤，而非繞過檢查。HTTP 管線在設定期間需要 peer logger，以確保失敗的檢查能走正常的診斷路徑。

服務選擇會在授權之前進行。系統會使用確切的已發布服務身分進行 ACL 與原則評估，包含批次 HTTP 呼叫也是如此。選擇某個版本時，絕不會去評估另一個版本的權限。

## 透過閘道轉發 {#forwarding-through-a-gateway}

在另一個 Netron 端點發布遠端 `Interface` 會建立一個委派邊界。請在該閘道上為轉發的服務或方法註冊 `AuthorizationManager` ACL。Netron 會在轉發前根據該 ACL 檢查實際的傳入呼叫者；閘道的上游憑證不會將存取權授與其用戶端。缺少 ACL 會拒絕該請求，包括匿名請求與 HTTP 身分驗證豁免項目。ACL 撤銷會套用至現有連線上的後續呼叫與屬性操作。

上游服務仍會套用其自身的防護機制。定義（Definitions）僅帶有傳輸限制，而非可執行的授權原則，因此閘道必須宣告其自身的委派原則。透過介面進行的可信任本機呼叫會保留其同處理程序（in-process）合約。建議優先使用狹義的方法授權與明確的服務版本。

## 驗證上下文 {#auth-context}

每次通過身分驗證的呼叫都會攜帶一個驗證上下文，其中包含：

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

這正是 `AuthConfig` 原則進行比對的對象。（`userId`、`roles` 與 `permissions` 為必填；`scopes` 為選填。）

## `@Auth(config)` — 設定方法 {#authconfig--configuring-a-method}

`AuthConfig`（來自 `@omnitron-dev/titan/decorators`）：

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // inherit class-level policies
  override?:     boolean;      // override class-level policies
}
```

使用方式：

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })          // explicit anonymous
  async ping() { /* … */ }

  @Public()
  @Auth({ policies: { any: ['policy:admin', 'policy:resource-owner'] } })
  async modifyResource(id: string) { /* … */ }
}
```

相同的設定也可以透過 `@Public` 內嵌傳入：

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

每個專案請擇一風格使用。

## `BuiltInPolicies` — 可重用的原則定義 {#builtinpolicies--reusable-policy-definitions}

`BuiltInPolicies` 命名空間會產生可註冊至原則引擎的原則定義：

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // …~18 helpers in the source: requireAnyPermission, requireScope,
  // requireResourceOwner, requireIP, requireRateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

在 `AuthConfig` 中依名稱參照：

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

原則名稱遵循輔助函式所示的慣例（`role:admin`、`role:any:admin,support` 等）——註冊時會依據該輔助函式的邏輯設定名稱。

## 自訂原則 {#custom-policies}

原則是一個 `PolicyDefinition`：

```typescript
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

const IsResourceOwner: PolicyDefinition = {
  name:        'resource:owner',
  description: 'Caller must own the resource referenced by the first argument',
  evaluate: async (context) => {
    const resourceId = context.method?.args?.[0];      // method args live here
    const userId = context.auth?.userId;
    if (!userId || typeof resourceId !== 'string') return { allowed: false, reason: 'Missing identity or resource' };
    const resource = await ordersRepo.findById(resourceId);
    const allowed = resource?.userId === userId;
    return {
      allowed,
      reason: allowed ? 'Owner' : 'Not owner',
    };
  },
};

policyEngine.registerPolicies([IsResourceOwner]);

class Orders {
  @Public()
  @Auth({ policies: ['resource:owner'] })
  async getOrder(orderId: string) { return ordersRepo.findById(orderId); }
}
```

傳遞給 `evaluate` 的上下文為 `ExecutionContext`（`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`）。請注意其中**沒有** `context.args`（請改用 `context.method?.args`），上下文上也**沒有** DI 掛勾——請透過閉包（closure）擷取原則所需的相依項目。在任何 `@Public()` 服務方法內部，都可透過 `@omnitron-dev/titan/netron` 的 `getCurrentInvocationContext()` 讀取當前呼叫已驗證的身分資訊與請求中繼資料。

## 稽核記錄、工作階段、來源檢查與 WebSocket 身分驗證 {#audit-sessions-origin-and-ws-auth}

除了原則引擎之外，`@omnitron-dev/titan/netron/auth` 與 `@omnitron-dev/titan/netron/transport/websocket` 還匯出了配套的安全性建構模組：

| 匯出項目 | 進入點 | 角色 |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | 支援檔案或記憶體接收端的結構化身分驗證 / RPC 稽核記錄 |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | 伺服器端工作階段追蹤與撤銷檢查 |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | 針對以 Cookie 驗證的瀏覽器請求進行精確的 `Origin` 驗證 |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | 同時接受 HTTP-only Cookie 或 `Authorization: Bearer` 權杖 |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | 驗證升級交握，並針對每次呼叫重新驗證 WS 憑證 |

## 類別層級與方法層級 {#class-level-vs-method-level}

兩者皆可運作；在該方法上，方法層級會覆寫類別層級的設定：

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                     // class-level default
class OrdersService {
  @Public()                                          // inherits class-level
  async list() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })                    // override
  async listPublic() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })                        // override
  async deleteAll() { /* … */ }
}
```

若需更精細的組合語意控制，請使用 `AuthConfig` 中的 `inherit` / `override` 旗標。

## 在開始監聽前安裝 HTTP 權限驗證機制 {#install-http-authority-before-listening}

請在啟動 HTTP 傳輸層之前設定原生身分驗證與 Cookie 安全性。切勿從 `afterStart` 掛勾去存取傳輸層的私有中介軟體管線：此時 Socket 可能已經可以接收請求。

```typescript
import { CookieTokenTransport, CsrfManager } from '@omnitron-dev/titan/netron/auth';

const csrf = new CsrfManager({
  headerName: 'X-CSRF-Token',
  cookie: { name: 'app_csrf', path: '/', secure: true, sameSite: 'Lax' },
});
netron.configureAuth(authenticationManager, authorizationManager, {
  tokenTransport: new CookieTokenTransport({
    accessCookie: { name: 'app_session', path: '/', httpOnly: true, secure: true, sameSite: 'Lax' },
    csrf,
  }),
  httpSecurity: {
    authenticateEndpoint: 'disabled', // Auth.login owns the application's sign-in flow
    origin: { allowedOrigins: ['https://app.example'], alwaysEnforce: true },
    csrf: { csrf, accessCookieName: 'app_session', exempt: ['Auth.login'] },
  },
});
```

HTTP 伺服器會在 peer 繫結期間（於 `listen` 之前）為單一與批次呼叫安裝這些閘道。在傳輸層啟動後才設定 HTTP 安全性將會遭到拒絕。將初始登入豁免於雙重送出（double-submit）CSRF 檢查，並不會使其免除 `Origin` 閘道檢查。

`httpSecurity.authenticateEndpoint` 控制內建的 `/netron/authenticate` 端點。為了支援現有用戶端，其預設值為 `'enabled'`。擁有自有原生登入服務的應用程式應將其設為 `'disabled'`：此時內建路由會直接回傳 404，而不會執行憑證提供者或回傳驗證上下文。當啟用時，即使未傳送 Cookie，它仍會強制執行所設定的 `Origin` 原則。RPC CSRF 豁免清單不會將此端點豁免於 `Origin` 驗證。

在呼叫服務之前，Node HTTP 傳輸層會針對宣告大小或串流大小超過 `maxRequestSize` 的請求主體回傳 HTTP 413 加以拒絕。此拒絕不得逸出 Node 請求回呼或導致伺服器終止。用戶端中斷連線也會取消待處理的回應串流，包括回應在連線關閉後才準備就緒的情況。

憑證驗證器可以對資料庫解析不透明（opaque）的工作階段；不一定需要使用 JWT。若角色或工作階段撤銷必須立即影響下一個請求，且沒有明確的快取失效協定，請停用身分驗證權杖快取。敏感的狀態轉換應在變更憑證的同一個交易（transaction）中重新檢查工作階段擁有權。

`issueTokens` 與 `clearTokens` 會透過原生請求範圍（request scope）發布 Cookie。絕不可從用戶端接受權杖核發中繼資料或 `authContext`。HTTP 傳輸層會從已驗證的憑證重建權限。使用 `withAuthRLSContext` 的服務可以透過 `getCurrentRLSAuthContext()` 讀取當前的伺服器範圍；匿名呼叫必須取得其專屬的空範圍，而非繼承外層執行者（enclosing actor）。

## 驗證失敗與服務失敗的差異 {#verification-failure-versus-service-failure}

憑證遭拒與憑證驗證器無法使用具有不同的語意。當驗證器成功檢查權杖並予以拒絕時，請回傳一般的無效憑證結果。當資料庫、身分提供者或同等的驗證基礎設施發生故障時，請擲出 `AuthenticationUnavailableError`。原生身分驗證逾時也會使用相同的無法使用結果。

```typescript
import { AuthenticationUnavailableError } from '@omnitron-dev/titan/netron/auth';

async function validateToken(token: string) {
  let session;
  try { session = await sessions.resolve(token); }
  catch (cause) {
    throw new AuthenticationUnavailableError(cause instanceof Error ? cause : undefined);
  }
  if (!session) throw new Error('invalid_session');
  return session.authContext;
}
```

無法使用的驗證器會回傳 HTTP 503 與穩定的錯誤代碼 `authentication_unavailable`；它不會執行匿名處理常式或清除 Cookie。此區別在單一請求以及循序與並行批次中皆會保留。這讓編輯器能在系統中斷期間保留其草稿，同時不會從快取的瀏覽器身分授與權限。公開回應會省略底層的資料庫或提供者錯誤資訊。

## 失敗語意 {#failure-semantics}

Netron 強制執行路徑會擲出帶有錯誤**代碼**（**code**）的一般 `TitanError`（而非 `AuthError` / `PermissionError` 子類別）：

| 失敗情況                           | 擲出例外                                     | 代碼 / 狀態碼                |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| 缺少憑證                           | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| 無效權杖                           | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| 已驗證但原則拒絕                   | `TitanError`                                 | `FORBIDDEN` / 403            |

請依據**代碼**進行判斷，而非類別——例如 `err.code === ErrorCode.UNAUTHORIZED` 與 `ErrorCode.FORBIDDEN`（或 401/403 HTTP 狀態碼）。雖然錯誤模組中確實存在 `AuthError` / `PermissionError` 類別（兩者皆繼承自 `HttpError`，而 `HttpError` 繼承自 `TitanError`），但身分驗證層不會將它們具現化，因此 `instanceof AuthError` 不會比對到擲出的身分驗證錯誤。

## 反模式 {#anti-patterns}

- **在方法主體中進行身分驗證檢查。** 這會破壞原則框架的運作。請使用 `@Auth(...)`。內嵌檢查會重複原則邏輯，並逐漸與程式碼庫的其餘部分產生落差。
- **單一超級範圍（`'admin'`）。** 扁平的範圍模型在系統擴張時會崩解。請優先使用階層式範圍（`orders:*`、`orders:read`、`orders:write`），以便授與最小權限。
- **將身分驗證作為唯一的檢查。** 身分驗證只決定*誰*能呼叫，並未說明*輸入是否有效*或*資源是否處於正確狀態*。請搭配 `@Validate` 與領域檢查一併使用。
