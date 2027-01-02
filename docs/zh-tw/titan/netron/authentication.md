---
sidebar_position: 4
id: "zh-tw/titan/netron/authentication"
slug: "/zh-tw/docs/titan/netron/authentication"
title: "身分驗證"
description: "AuthenticationManager、AuthorizationManager、BuiltInPolicies 與 AuthConfig。"
locale: "zh-tw"
canonicalId: "titan/netron/authentication"
canonicalSha256: "43135a27f71c842e"
---

# 身分驗證 {#authentication}

:::info
本頁為 Netron 層中關於 `AuthConfig`、PolicyEngine 以及 `BuiltInPolicies` 函式庫的參考文件。若需了解端對端的授權介面（權限語法、個別使用者覆寫、RLS 橋接、稽核），請參閱[身分驗證與授權](../../auth/index.md)。若需了解編譯為下方 `@Auth({policies})` 形式的高階外觀（façade）裝飾器，請參閱[權限 → 範圍](../../auth/permissions.md#scopes)。
:::

Netron 將**身分驗證（authentication）**（呼叫者是誰？）與**授權（authorisation）**（此呼叫者是否獲准執行此操作？）分離。兩個管理器、一個共用的原則引擎，以及可組合的原則。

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

| 管理器 | 職責 |
| --- | --- |
| `AuthenticationManager` | 驗證憑證並產生驗證上下文 |
| `AuthorizationManager` | 根據驗證上下文評估原則 |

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

在應用程式啟動時，將身分驗證與授權管理器傳遞給 `netron.configureAuth`。在[工作階段教學](../../tutorial/03-auth.md#wire-the-module)中，會將共用工作階段預設組態連接至 PostgreSQL，並在 HTTP 監聽器啟動前掛載這兩個管理器。

## 跨傳輸層的單一呼叫決策 {#one-invocation-decision-across-transports}

HTTP 與持續性 Netron 傳輸層使用相同的授權決策流程：先檢查已註冊的服務 ACL，接著檢查宣告的方法需求，最後檢查可選的 `authDefaultDeny`。缺少身分驗證或授權管理器絕不會停用明確受保護的方法。請設定所需的身分識別與原則提供者；權限不足的請求會在方法執行前遭到拒絕。

啟用 `authDefaultDeny: true` 時，已發布的方法必須具備 ACL 或明確的授權宣告。單純的 `@Public()` 僅表示公開暴露，而非授予權限。請明確宣告刻意的匿名存取。若服務執行個體不可用或缺少授權中繼資料，系統會回傳服務不可用錯誤，而非繞過檢查。HTTP 管線在設定期間需要對等（peer）記錄器，以便失敗的檢查能走正常的診斷路徑。

服務選擇會在授權之前進行。系統會使用確切的已發布服務身分進行 ACL 與原則評估，包括批次 HTTP 呼叫。選擇特定版本時，絕不會評估其他版本的權限。

## 透過閘道器轉送 {#forwarding-through-a-gateway}

在另一個 Netron 端點發布遠端 `Interface` 會建立一個委派邊界。請在該閘道器上為轉送的服務或方法註冊 `AuthorizationManager` ACL。Netron 會在轉送前針對該 ACL 檢查實際的傳入呼叫者；閘道器自身的上游憑證不會授予其用戶端存取權限。缺少 ACL 會導致請求被拒絕，包括匿名請求與 HTTP 身分驗證豁免。ACL 撤銷會套用至現有連線上後續的呼叫與屬性操作。

上游服務仍會套用其自身的防護機制。定義檔僅攜帶傳輸限制，而非可執行的授權原則，因此閘道器必須宣告自己的委派原則。透過介面進行的受信任本機呼叫會保留其處理程序內（in-process）合約。建議優先使用精細的方法授權與明確的服務版本。

## 驗證上下文 {#auth-context}

每個已通過身分驗證的呼叫都會攜帶一個包含以下內容的驗證上下文：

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

這正是 `AuthConfig` 原則進行比對的依據。（`userId`、`roles` 與 `permissions` 為必填項目；`scopes`、`claims`、`token` 與 `metadata` 為選填項目。）

## `@Auth(config)` — 設定方法 {#authconfig--configuring-a-method}

`AuthConfig`（來自 `@omnitron-dev/titan/decorators`）：

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.48
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.48
}
```

用法：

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

相同的設定也可以透過 `@Public` 以內嵌方式傳入：

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

每個專案請統一選擇一種寫法。

## `BuiltInPolicies` — 可重複使用的原則定義 {#builtinpolicies--reusable-policy-definitions}

`BuiltInPolicies` 命名空間會產生可向原則引擎註冊的原則定義：

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.48: requireAuth, requireAnyPermission,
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

原則名稱遵循輔助函式所示的慣例（`role:admin`、`role:any:admin,support` 等）— 註冊時會依據該輔助函式的邏輯來設定名稱。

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

傳遞給 `evaluate` 的上下文為 `ExecutionContext`（`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`）。請注意，上下文中**沒有** `context.args`（請改用 `context.method?.args`），也**沒有** DI 掛鉤 — 請透過閉包（closure）擷取您的原則所需的相依項目。在任何 `@Public()` 服務方法內部，可透過 `@omnitron-dev/titan/netron` 的 `getCurrentInvocationContext()` 讀取目前呼叫中經過驗證的身分驗證與請求中繼資料。

## 稽核記錄、工作階段、來源檢查與 WebSocket 驗證 {#audit-sessions-origin-and-ws-auth}

除了原則引擎之外，`@omnitron-dev/titan/netron/auth` 與 `@omnitron-dev/titan/netron/transport/websocket` 還匯出了配套的安全性建構區塊：

| 匯出項目 | 進入點 | 角色 |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | 支援檔案或記憶體接收器（sink）的結構化驗證/RPC 稽核記錄 |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | 伺服器端工作階段追蹤與撤銷檢查 |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | 針對使用 Cookie 驗證之瀏覽器請求的精確 `Origin` 驗證 |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | 同時接受 HTTP-only Cookie 或 `Authorization: Bearer` 權杖 |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | 驗證升級交握（handshake）並針對每次 WS 呼叫重新驗證憑證 |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | 將固定的環境 `AuthContext` 繫結至受信任的本機傳輸層（例如權限為 `0600` 的 Unix socket） |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | RLS 防護裝飾器與驗證至 RLS 上下文對應器 |

## 服務層級 ACL 與方法層級 `@Auth` 的比較 {#class-level-vs-method-level}

:::warning{title="`@Auth` 在 `v0.4.48` 中僅適用於方法層級"}
請**勿**將 `@Auth(...)` 放置於 `@Service` 類別宣告上：`@Auth` 的型別定義為方法裝飾器，且 Netron 的授權器僅會檢查方法層級的 `METHOD_AUTH` 中繼資料（它絕不會讀取類別層級的 `@Auth` 或 `AuthConfig.inherit` / `override`）。
:::

若要在服務的每個方法上強制套用預設原則並針對個別方法進行覆寫，請在 `AuthorizationManager` 上註冊服務 ACL（在方法 ACL 上使用 `__override: true` 以取代服務預設值），並在 `NetronOptions` 中啟用 `authDefaultDeny: true` — 透過 `new Netron(logger, { authDefaultDeny: true })` 或 `Application.create({ config: { netron: { authDefaultDeny: true } } })` 設定（請注意：`netron.configureAuth(...)` 僅接受 `{ tokenTransport?, allowedOrigins?, httpSecurity? }`，並不接受 `authDefaultDeny`）。若要在 `Netron` 之外進行獨立的 ACL 檢查，請直接將 `{ authDefaultDeny: true }` 傳遞給 `new AuthorizationManager(logger, { authDefaultDeny: true })`（在超級管理員繞過之前需要有相符的 ACL；獨立的 `AuthorizationManager` 不會檢查方法裝飾器）：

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

## 在監聽之前安裝 HTTP 權限驗證 {#install-http-authority-before-listening}

在啟動 HTTP 傳輸層之前，請先設定原生身分驗證與 Cookie 安全性。切勿從 `afterStart` 掛鉤存取傳輸層的私有中介軟體管線：此時 Socket 可能已經可以接收請求。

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

HTTP 伺服器會在對等端（peer）繫結期間、早於 `listen` 之前，為單一呼叫與批次呼叫安裝這些防護閘門。在傳輸層啟動後才設定 HTTP 安全性將會被拒絕。將初始登入豁免於雙重提交 CSRF 檢查，並不會使其豁免於 Origin 閘門檢查。

`httpSecurity.authenticateEndpoint` 控制內建的 `/netron/authenticate` 端點。為了配合現有用戶端，預設值為 `'enabled'`。擁有自有原生登入服務的應用程式應將其設為 `'disabled'`：此時內建路由會直接回傳 404，不會執行憑證提供者或回傳驗證上下文。啟用時，即使未傳送任何 Cookie，它仍會強制執行所設定的 Origin 原則。RPC CSRF 豁免清單不會豁免此端點的 Origin 驗證。

Node HTTP 傳輸層會在呼叫服務之前，以 HTTP 413 拒絕宣告或串流傳輸大小超過 `maxRequestSize` 的請求主體。拒絕處理絕不能逸出 Node 請求回呼或導致伺服器終止。用戶端斷線也會取消擱置中的回應串流，包括在連線關閉後回應才就緒的情況。

憑證驗證器可以針對資料庫解析不透明工作階段（opaque session），並不強制需要 JWT。`AuthenticationManager` 預設會快取已驗證的權杖（TTL 為 `60_000` 毫秒，上限 `10_000` 筆項目），在每次准許存取（`bindToken`）時淺複製 `AuthContext`，使共用同一主體的兩個權杖或裝置在 `contextTokens` 中保持獨立；此外它會以原始權杖字串呼叫 `validateToken(token)`，並在快取失效與進行中的檢查發生競爭條件（race）時回傳 `AuthenticationUnavailableError`（HTTP `503`）。在來源端撤銷工作階段後，請務必在**每一個**提供服務的執行個體上使本機快取失效（呼叫 `netron.revokeToken` / `netron.revokeUserSessions`，且須先提交來源變更再執行失效）— 或者若撤銷必須在無需跨執行個體失效的情況下於下一個 HTTP 或即時 WebSocket 呼叫立即生效，請停用身分驗證權杖快取。敏感的狀態轉換應在變更憑證的同一個交易（transaction）中重新檢查工作階段擁有權。

`issueTokens` 與 `clearTokens` 會透過原生請求範圍發布 Cookie。絕不要接受來自用戶端的權杖核發中繼資料或 `authContext`。HTTP 傳輸層會從已驗證的憑證重建權限。使用 `withAuthRLSContext` 的服務可透過 `getCurrentRLSAuthContext()` 讀取目前的伺服器範圍；匿名呼叫必須收到其專屬的空範圍，而非繼承外層執行者（actor）。

## 驗證失敗與服務失敗的差異 {#verification-failure-versus-service-failure}

遭到拒絕的憑證與無法使用的憑證驗證器具有不同的語意。對於驗證器成功檢查並予以拒絕的權杖，請回傳一般的無效憑證結果。對於資料庫、身分提供者（identity provider）或同等的驗證基礎設施故障，則請擲出 `AuthenticationUnavailableError`。原生身分驗證逾時也會使用相同的不可用結果。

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

不可用的驗證器會回傳 HTTP 503 並帶有穩定的錯誤碼 `authentication_unavailable`；它不會執行匿名處理常式或清除 Cookie。此區分在單一請求以及循序與平行批次請求中皆會保留。這讓編輯器能在發生服務中斷期間保留其草稿，同時不會憑藉快取的瀏覽器身分授予權限。公開回應中會省略底層的資料庫/提供者錯誤細節。

## 失敗語意 {#failure-semantics}

Netron 強制執行路徑會拋出一個帶有錯誤**代碼（code）**的一般 `TitanError`（而非 `AuthError`/`PermissionError` 子類別）：

| 失敗原因 | 拋出類型 | 代碼 / 狀態碼 |
| --- | --- | --- |
| 無憑證 | `TitanError` | `UNAUTHORIZED` / 401 |
| 無效權杖 | `TitanError` | `UNAUTHORIZED` / 401 |
| 已驗證但原則拒絕 | `TitanError` | `FORBIDDEN` / 403 |

請依據**代碼**而非類別進行區分——例如 `err.code === ErrorCode.UNAUTHORIZED` 與 `ErrorCode.FORBIDDEN`（或 401/403 HTTP 狀態碼）。錯誤模組中確實存在 `AuthError` / `PermissionError` 類別（兩者皆繼承自繼承 `TitanError` 的 `HttpError`），但驗證層不會將其實例化，因此 `instanceof AuthError` 無法比對到拋出的驗證錯誤。

## 反模式 {#anti-patterns}

- **在方法主體中進行驗證檢查。** 這會破壞原則框架的設計初衷。請使用 `@Auth(...)`。內嵌檢查會造成原則重複，並與程式碼庫其餘部分產生落差。
- **單一超級權限範圍（`'admin'`）。** 扁平的權限範圍模型在系統擴展時會難以維持。建議採用階層式權限範圍（`orders:*`、`orders:read`、`orders:write`），以便授予最小權限。
- **將驗證作為唯一的檢查。** 驗證僅決定「*誰*」可以呼叫，並不代表「*輸入是否有效*」或「*資源是否處於正確狀態*」。請結合 `@Validate` 與領域檢查。
