---
sidebar_position: 4
id: "zh-tw/titan/netron/authentication"
slug: "/zh-tw/docs/titan/netron/authentication"
title: "身分驗證"
description: "AuthenticationManager、AuthorizationManager、BuiltInPolicies 與 AuthConfig。"
locale: "zh-tw"
canonicalId: "titan/netron/authentication"
canonicalSha256: "f4d49c82155319ec"
---

# 身分驗證 {#authentication}

:::info
本頁為 Netron 層中 `AuthConfig`、PolicyEngine 與 `BuiltInPolicies` 程式庫的參考文件。若需端對端授權介面（權限語法、個別使用者覆寫、RLS 橋接、稽核）的完整說明，請參閱[身分驗證與授權](../../auth/index.md)。若需了解會編譯為下方 `@Auth({policies})` 形式的高階外觀裝飾器，請參閱[權限 → 範圍](../../auth/permissions.md#scopes)。
:::

Netron 將**身分驗證**（呼叫者是誰？）與**授權**（此呼叫者是否允許執行此操作？）分離。由兩個管理員、一個共用政策引擎以及可組合的政策共同運作。

匯入路徑：

```typescript
import {
  AuthenticationManager,
  AuthorizationManager,
  PolicyEngine,
  BuiltInPolicies,
} from '@omnitron-dev/titan/netron/auth';
```

## 兩個管理員 {#the-two-managers}

| 管理員                   | 職責                                                        |
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager`  | 驗證憑證並產生身分驗證內容（auth context）                  |
| `AuthorizationManager`   | 依據身分驗證內容評估政策                                    |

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

在應用程式啟動時，請將身分驗證與授權管理員傳入 `netron.configureAuth`。[工作階段教學](../../tutorial/03-auth.md#wire-the-module)會將共用工作階段預設組態連接至 PostgreSQL，並在 HTTP 接聽程式啟動前掛載這兩個管理員。

## 跨傳輸層的單一呼叫決策 {#one-invocation-decision-across-transports}

HTTP 與持續性 Netron 傳輸層採用相同的授權決策流程：先檢查已註冊的服務 ACL，再檢查宣告的方法需求，最後套用選用的 `authDefaultDeny`。缺少身分驗證或授權管理員絕不會停用明確受保護的方法。請設定所需的身分識別與政策提供者；未具足夠權限的請求會在方法執行前遭到拒絕。

當 `authDefaultDeny: true` 時，已發佈的方法必須具備 ACL 或明確的授權宣告。單純的 `@Public()` 僅代表對外公開，而非授予權限。若刻意允許匿名存取，請明確加以宣告。當服務執行個體無法使用或缺少授權中繼資料時，系統會傳回「服務無法使用」錯誤，而非略過檢查。HTTP 管線在設定期間需要對等記錄器（peer logger），以便失敗的檢查能走正常的診斷路徑。

服務選取會在授權之前進行。系統會使用確切的已發佈服務識別資訊來進行 ACL 與政策評估，包含批次 HTTP 呼叫在內。選取某個版本時，絕不會評估其他版本的權限。

## 透過閘道轉發 {#forwarding-through-a-gateway}

在另一個 Netron 端點發佈遠端 `Interface` 會建立委派邊界。請在該閘道上為轉發的服務或方法註冊 `AuthorizationManager` ACL。Netron 在轉發前會依據該 ACL 檢查實際傳入的呼叫者；閘道的上游憑證不會授予其用戶端存取權。若缺少 ACL，系統會拒絕該請求，包含匿名請求與 HTTP 身分驗證豁免在內。ACL 撤銷會套用至現有連線上的後續呼叫與屬性操作。

上游服務仍會套用自身的防護機制。定義檔僅攜帶傳輸限制，而非可執行的授權政策，因此閘道必須宣告自身的委派政策。透過介面進行的受信任本機呼叫會保留其處理程序內合約（in-process contract）。建議優先採用精確的方法授權與明確的服務版本。

## 身分驗證內容 {#auth-context}

每次通過身分驗證的呼叫都會攜帶包含以下欄位的身分驗證內容（auth context）：

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  claims?:      Record<string, unknown>; // optional token claims
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

`AuthConfig` 政策即依據此內容進行比對。（`userId`、`roles` 與 `permissions` 為必填；`scopes`、`claims`、`token` 與 `metadata` 為選填。）

## `@Auth(config)` — 設定方法 {#authconfig--configuring-a-method}

`AuthConfig`（來自 `@omnitron-dev/titan/decorators`）：

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.46
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.46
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

相同的組態亦可透過 `@Public` 以內嵌方式傳入：

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

每個專案請統一採用其中一種風格。

## `BuiltInPolicies` — 可重複使用的政策定義 {#builtinpolicies--reusable-policy-definitions}

`BuiltInPolicies` 命名空間會產生可註冊至政策引擎的政策定義：

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.46: requireAuth, requireAnyPermission,
  // requirePermissionPattern, requireScope, requireAnyScope,
  // requireResourceOwner, requireTenantIsolation, requireAttribute,
  // requireEnvironment, requireFeatureFlag, requireIP, requireIPRange,
  // blockIP, requireTimeWindow, requireBusinessHours, rateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

在 `AuthConfig` 中依名稱參照：

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

政策名稱遵循協助函式中所呈現的慣例（`role:admin`、`role:any:admin,support` 等）— 註冊時會依據該協助函式的邏輯設定名稱。

## 自訂政策 {#custom-policies}

政策即為一個 `PolicyDefinition`：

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

傳入 `evaluate` 的內容物件為 `ExecutionContext`（`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`）。請注意，此物件中**沒有** `context.args`（請改用 `context.method?.args`），也**沒有** DI 掛鉤 — 請透過閉包（closure）擷取政策所需的相依性。在任何 `@Public()` 服務方法中，可透過來自 `@omnitron-dev/titan/netron` 的 `getCurrentInvocationContext()` 讀取目前呼叫已驗證的身分驗證與請求中繼資料。

## 稽核記錄、工作階段、來源檢查與 WebSocket 身分驗證 {#audit-sessions-origin-and-ws-auth}

除了政策引擎之外，`@omnitron-dev/titan/netron/auth` 與 `@omnitron-dev/titan/netron/transport/websocket` 還匯出了配套的安全性建置區塊：

| 匯出項目 | 進入點 | 角色 |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | 具檔案或記憶體內接收端（sink）的結構化身分驗證／RPC 稽核記錄 |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | 伺服器端工作階段追蹤與撤銷檢查 |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | 針對以 Cookie 進行身分驗證的瀏覽器請求執行精確 `Origin` 驗證 |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | 同時接受僅限 HTTP 的 Cookie 或 `Authorization: Bearer` 權杖 |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | 驗證升級交握（upgrade handshake）並在每次呼叫時重新驗證 WebSocket 憑證 |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | 將固定的環境 `AuthContext` 繫結至受信任的本機傳輸（例如權限為 `0600` 的 Unix socket） |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | RLS 防護裝飾器與 auth-to-RLS 內容對應函式 |

## 服務層級 ACL 與方法層級 `@Auth` {#class-level-vs-method-level}

:::warning{title="`@Auth` 在 `v0.4.46` 中僅支援方法層級"}
請**勿**將 `@Auth(...)` 放置在 `@Service` 類別宣告上：`@Auth` 的型別為方法裝飾器，且 Netron 的授權器僅會檢查方法層級的 `METHOD_AUTH` 中繼資料（完全不會讀取類別層級的 `@Auth` 或 `AuthConfig.inherit`／`override`）。
:::

若要在服務的所有方法上強制套用預設政策，同時覆寫個別方法，請在 `AuthorizationManager` 上註冊服務 ACL（並在方法 ACL 上使用 `__override: true` 來取代服務預設值），並透過 `new Netron(logger, { authDefaultDeny: true })` 或 `Application.create({ config: { netron: { authDefaultDeny: true } } })` 在 `NetronOptions` 中啟用 `authDefaultDeny: true`（注意：`netron.configureAuth(...)` 僅接受 `{ tokenTransport?, allowedOrigins?, httpSecurity? }`，不接受 `authDefaultDeny`）。若要在 `Netron` 之外進行獨立的 ACL 檢查，請直接將 `{ authDefaultDeny: true }` 傳遞給 `new AuthorizationManager(logger, { authDefaultDeny: true })`（這會要求在超級管理員略過之前必須有相符的 ACL；獨立的 `AuthorizationManager` 不會檢查方法裝飾器）：

```typescript
authorizationManager.registerServiceACL('orders@1.0.0', {
  scopes: ['orders:*'],
  methods: {
    listPublic: { allowAnonymous: true, __override: true },
    deleteAll:  { roles: ['admin'],     __override: true },
  },
});

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  async list() { /* covered by service ACL */ }

  @Public()
  @Auth({ allowAnonymous: true })
  async listPublic() { /* explicit anonymous */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* requires admin role */ }
}
```

## 在開始接聽前安裝 HTTP 權限機制 {#install-http-authority-before-listening}

請在啟動 HTTP 傳輸層之前設定原生身分驗證與 Cookie 安全性。切勿從 `afterStart` 掛鉤中存取傳輸層的私有中介軟體管線：此時 Socket 已經可以開始接收請求。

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

HTTP 伺服器會在對等繫結（peer binding）期間、呼叫 `listen` 之前，為單一呼叫與批次呼叫安裝這些閘門（gate）。在傳輸層啟動後才設定 HTTP 安全性會遭到拒絕。將初始登入豁免於雙重提交（double-submit）CSRF 檢查，並不會豁免其 Origin 閘門檢查。

`httpSecurity.authenticateEndpoint` 用於控制內建的 `/netron/authenticate` 端點。為了相容現有用戶端，其預設值為 `'enabled'`。擁有自有原生登入服務的應用程式應將其設為 `'disabled'`：屆時內建路由會直接傳回 404，既不執行憑證提供者，也不傳回身分驗證內容。當啟用時，即使未傳送 Cookie，它仍會強制執行已設定的 Origin 政策。RPC CSRF 豁免清單並不會豁免此端點的 Origin 驗證。

Node HTTP 傳輸層會在呼叫服務之前，以 HTTP 413 拒絕宣告或串流大小超過 `maxRequestSize` 的請求主體。此拒絕行為不得逸出至 Node 請求回呼或導致伺服器終止。當用戶端中斷連線時，也會取消擱置中的回應串流，即使回應是在連線已經關閉後才就緒亦同。

憑證驗證器可針對資料庫解析不透明工作階段（opaque session）；並不強制使用 JWT。`AuthenticationManager` 預設會快取已驗證的權杖（TTL 為 `60_000` 毫秒，上限 `10_000` 筆項目）、在每次准入（`bindToken`）時對 `AuthContext` 進行淺層複製（使共用同一個主體的兩個權杖或裝置在 `contextTokens` 中保持獨立）、將伺服器解析的 `{ transport, serviceName, methodName }` 傳遞給 `validateToken(token, target)` 以供方法範圍的服務權杖使用，並在快取失效與進行中的檢查發生競爭（race）時傳回 `AuthenticationUnavailableError`（HTTP `503`）。在來源端撤銷工作階段後，請在**每個**提供服務的執行個體上使本機快取失效（先提交來源變更，再呼叫 `netron.revokeToken`／`netron.revokeUserSessions`）— 或者，若撤銷必須在無需跨執行個體失效通知的情況下於下一個 HTTP 或即時 WebSocket 呼叫立即生效，請停用身分驗證權杖快取。敏感的狀態轉換應在變更憑證的同一個交易（transaction）內重新檢查工作階段擁有權。

`issueTokens` 與 `clearTokens` 會透過原生請求範圍發佈 Cookie。切勿接受來自用戶端的權杖簽發中繼資料或 `authContext`。HTTP 傳輸層會從已驗證的憑證重建權限。使用 `withAuthRLSContext` 的服務可透過 `getCurrentRLSAuthContext()` 讀取目前的伺服器範圍；匿名呼叫必須取得其各自的空範圍，而非繼承外圍的執行者（enclosing actor）。

## 驗證失敗與服務失敗的區別 {#verification-failure-versus-service-failure}

憑證遭到拒絕與憑證驗證器無法使用具有截然不同的意義。對於驗證器已成功檢查但予以拒絕的權杖，請傳回一般的無效憑證結果。對於資料庫、身分識別提供者或同等的驗證基礎設施失敗，請擲出 `AuthenticationUnavailableError`。原生身分驗證逾時也會採用相同的無法使用結果。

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

無法使用的驗證器會傳回帶有穩定錯誤碼 `authentication_unavailable` 的 HTTP 503；它不會執行匿名處理常式，也不會清除 Cookie。此區別在單一請求以及循序與平行批次呼叫中皆會保留。這讓編輯器能在發生服務中斷期間保留草稿，同時不透過快取的瀏覽器身分授予權限。公開回應會省略底層的資料庫／提供者錯誤細節。

## 失敗語意 {#failure-semantics}

Netron 強制執行路徑會擲出帶有錯誤 **code** 的一般 `TitanError`（而非 `AuthError`/`PermissionError` 子類別）：

| 失敗情況 | 擲出錯誤 | 錯誤碼 / 狀態碼 |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| 未提供憑證 | `TitanError` | `UNAUTHORIZED` / 401 |
| 無效權杖 | `TitanError` | `UNAUTHORIZED` / 401 |
| 已驗證但遭原則拒絕 | `TitanError` | `FORBIDDEN` / 403 |

請根據 **code** 進行區分，而非依據類別——例如 `err.code === ErrorCode.UNAUTHORIZED` 與 `ErrorCode.FORBIDDEN`（或 401/403 HTTP 狀態碼）。`AuthError` / `PermissionError` 類別確實存在於錯誤模組中（兩者皆繼承自 `HttpError`，而 `HttpError` 繼承自 `TitanError`），但驗證層並不會建立它們的實例，因此 `instanceof AuthError` 不會符合擲出的驗證錯誤。

## 反模式 {#anti-patterns}

- **在方法主體中進行驗證檢查。** 這會破壞原則架構的設計。請使用 `@Auth(...)`。內嵌檢查會造成原則邏輯重複，並逐漸與程式碼庫的其餘部分產生落差。
- **單一超級範圍（`'admin'`）。** 扁平的範圍模型在系統成長時會難以維運。建議採用階層式範圍（`orders:*`、`orders:read`、`orders:write`），以便授予最小權限。
- **將驗證作為唯一的檢查。** 驗證只決定 *誰* 可以呼叫，並不代表 *輸入是否有效* 或 *資源是否處於正確狀態*。請搭配 `@Validate` 與領域邏輯檢查一同使用。
