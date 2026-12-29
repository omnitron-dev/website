---
sidebar_position: 4
id: "zh-tw/titan/netron/authentication"
slug: "/zh-tw/docs/titan/netron/authentication"
title: "驗證"
description: "AuthenticationManager、AuthorizationManager、BuiltInPolicies 與 AuthConfig 參考指南。"
locale: "zh-tw"
canonicalId: "titan/netron/authentication"
canonicalSha256: "3b6208d830934c84"
---

# 驗證 {#authentication}

:::info
本頁為 `AuthConfig`、PolicyEngine 與 `BuiltInPolicies` 函式庫的 Netron 層參考文件。若需端對端授權機制（權限語法、個別使用者覆寫、RLS 橋接、稽核），請先參閱[驗證與授權](../../auth/index.md)。若需編譯為下方 `@Auth({policies})` 形式的高階外觀裝飾器，請參閱[權限 → 範圍](../../auth/permissions.md#scopes)。
:::

Netron 將**驗證**（呼叫者是誰？）與**授權**（此呼叫者是否被允許執行此操作？）分離。兩個管理器、一個共用原則引擎，以及可組合的原則。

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
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager` | 驗證憑證並產生驗證上下文 |
| `AuthorizationManager` | 依據驗證上下文評估原則 |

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

在應用程式啟動時，將驗證與授權管理器傳入 `netron.configureAuth`。[工作階段教學](../../tutorial/03-auth.md#wire-the-module)會將共用工作階段預設組態連接至 PostgreSQL，並在 HTTP 監聽器啟動前附加這兩個管理器。

## 跨傳輸層的單一呼叫決策 {#one-invocation-decision-across-transports}

HTTP 與持續性 Netron 傳輸層使用相同的授權決策：先檢查已註冊的服務 ACL，再檢查宣告的方法需求，最後檢查選用的 `authDefaultDeny`。缺少驗證或授權管理器絕對不會停用明確受保護的方法。請設定所需的身分與原則提供者；沒有足夠權限的請求會在方法執行前被拒絕。

當 `authDefaultDeny: true` 時，已發布的方法必須具有 ACL 或明確的授權宣告。單純的 `@Public()` 僅代表公開暴露，而非授權許可。請明確宣告有意的匿名存取。無法使用的服務執行個體或缺少的授權中繼資料會產生服務無法使用（service-unavailable）錯誤，而非略過檢查。HTTP 管線在設定期間需要對等端記錄器（peer logger），以便失敗的檢查能走正常的診斷路徑。

服務選擇會在授權之前進行。系統會使用確切的已發布服務身分進行 ACL 與原則評估，包含批次 HTTP 呼叫。選擇特定版本時絕對不會評估其他版本的權限。

## 透過閘道轉發 {#forwarding-through-a-gateway}

在另一個 Netron 端點上發布遠端 `Interface` 會建立一個委派邊界（delegation boundary）。請在該閘道上為轉發的服務或方法註冊 `AuthorizationManager` ACL。Netron 會在轉發前依據該 ACL 檢查實際的傳入呼叫者；閘道的上游憑證不會授予其用戶端存取權限。缺少 ACL 會拒絕請求，包括匿名請求與 HTTP 驗證豁免。ACL 撤銷適用於現有連線上的後續呼叫與屬性操作。

上游服務仍會套用自身的防護機制。定義僅攜帶傳輸限制，而非可執行的授權原則，因此閘道必須宣告自身的委派原則。透過介面進行的受信任本機呼叫會保留其處理程序內（in-process）合約。建議優先使用精細的方法授權與明確的服務版本。

## 驗證上下文 {#auth-context}

每次經過驗證的呼叫都會攜帶包含以下欄位的驗證上下文：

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

這是 `AuthConfig` 原則比對的目標。（`userId`、`roles` 與 `permissions` 為必填；`scopes`、`claims`、`token` 與 `metadata` 為選填。）

## `@Auth(config)` — 設定方法 {#authconfig--configuring-a-method}

`AuthConfig`（來自 `@omnitron-dev/titan/decorators`）：

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.43
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.43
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

相同的設定也可以透過 `@Public` 內嵌接受：

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

請在每個專案中選擇一種風格。

## `BuiltInPolicies` — 可重複使用的原則定義 {#builtinpolicies--reusable-policy-definitions}

`BuiltInPolicies` 命名空間會產生可註冊到原則引擎的原則定義：

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.43: requireAuth, requireAnyPermission,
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

原則名稱遵循輔助函式中顯示的慣例（`role:admin`、`role:any:admin,support` 等）——註冊時會根據輔助函式的邏輯設定名稱。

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

傳入 `evaluate` 的上下文為 `ExecutionContext`（`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`）。請注意上下文中**沒有** `context.args`（請使用 `context.method?.args`），且上下文上**沒有** DI 掛鉤——請透過閉包捕獲原則所需的相依性。在任何 `@Public()` 服務方法內部，可透過 `@omnitron-dev/titan/netron` 的 `getCurrentInvocationContext()` 讀取目前呼叫已驗證的身分與請求中繼資料。

## 稽核記錄、工作階段、來源檢查與 WebSocket 驗證 {#audit-sessions-origin-and-ws-auth}

除了原則引擎之外，`@omnitron-dev/titan/netron/auth` 與 `@omnitron-dev/titan/netron/transport/websocket` 還匯出了配套的安全性建構區塊：

| 匯出項目 | 進入點 | 角色 |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | 具檔案或記憶體輸出接收器（sink）的結構化驗證/RPC 稽核記錄 |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | 伺服器端工作階段追蹤與撤銷檢查 |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | 針對以 Cookie 驗證的瀏覽器請求進行精確的 `Origin` 驗證 |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | 接受 HTTP-only Cookie 或 `Authorization: Bearer` 權杖 |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | 驗證升級交握並針對每次呼叫重新驗證 WS 憑證 |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | 將固定的環境 `AuthContext` 繫結至受信任的本機傳輸層（例如 `0600` Unix Socket） |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | RLS 防護裝飾器與驗證至 RLS 上下文對應器 |

## 服務層級 ACL 與方法層級 `@Auth` {#class-level-vs-method-level}

:::warning{title="`@Auth` 在 `v0.4.43` 中僅限方法層級使用"}
請**勿**將 `@Auth(...)` 放置於 `@Service` 類別宣告上：`@Auth` 的型別定義為方法裝飾器，且 Netron 的授權器僅會檢查方法層級的 `METHOD_AUTH` 中繼資料（絕不會讀取類別層級的 `@Auth` 或 `AuthConfig.inherit` / `override`）。
:::

若要在服務的每個方法上強制執行預設原則，同時允許覆寫個別方法，請在 `AuthorizationManager` 上註冊服務 ACL（在方法 ACL 上使用 `__override: true` 以取代服務預設值），並在 `netron.configureAuth(...)` 中啟用 `authDefaultDeny: true`：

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

## 在監聽前安裝 HTTP 權限控管 {#install-http-authority-before-listening}

請在啟動 HTTP 傳輸層之前設定原生驗證與 Cookie 安全性。請勿從 `afterStart` 掛鉤存取傳輸層的私有中介軟體管線：此時 Socket 可能已經開始接受請求。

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

HTTP 伺服器會在對等端繫結期間、於 `listen` 之前，為單一呼叫與批次呼叫安裝這些閘門。在傳輸層啟動後才設定 HTTP 安全性會遭到拒絕。將初始登入豁免於雙重提交 CSRF 檢查，並不會使其豁免於 Origin 閘門。

`httpSecurity.authenticateEndpoint` 控制內建的 `/netron/authenticate` 端點。為相容現有用戶端，其預設值為 `'enabled'`。擁有自有原生登入服務的應用程式應將其設為 `'disabled'`：屆時內建路由將回傳 404，而不會執行憑證提供者或回傳驗證上下文。當啟用時，即使未傳送 Cookie，也會強制執行已設定的 Origin 原則。RPC CSRF 豁免清單不會使此端點豁免於 Origin 驗證。

Node HTTP 傳輸層會在呼叫服務前，以 HTTP 413 拒絕宣告或串流大小超過 `maxRequestSize` 的請求主體。拒絕操作不得逸出 Node 請求回呼或導致伺服器終止。用戶端中斷連線也會取消擱置中的回應串流，包含在連線關閉後回應才就緒的情況。

憑證驗證器可以對照資料庫解析不透明工作階段（opaque session）；並不強制要求使用 JWT。若角色或工作階段的撤銷必須在緊接著的下一次請求立即生效，且沒有明確的快取失效協定，請停用驗證權杖快取。敏感的狀態轉換應在變更憑證的同一個交易內重新檢查工作階段擁有權。

`issueTokens` 與 `clearTokens` 會透過原生請求範圍發布 Cookie。絕對不要接受來自用戶端的權杖簽發中繼資料或 `authContext`。HTTP 傳輸層會從已驗證的憑證重建權限。使用 `withAuthRLSContext` 的服務可以透過 `getCurrentRLSAuthContext()` 讀取目前的伺服器範圍；匿名呼叫必須接收各自獨立的空範圍，而非繼承外層的執行主體。

## 驗證失敗與服務故障的區別 {#verification-failure-versus-service-failure}

遭到拒絕的憑證與無法使用的憑證驗證器具有不同的意義。對於驗證器成功檢查並拒絕的權杖，請回傳一般的無效憑證結果。對於資料庫、身分提供者或同等的驗證基礎設施故障，請擲出 `AuthenticationUnavailableError`。原生驗證逾時也會使用相同的無法使用結果。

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

無法使用的驗證器會回傳帶有穩定錯誤代碼 `authentication_unavailable` 的 HTTP 503；它不會執行匿名處理常式或清除 Cookie。此區別在單一請求以及循序和平行批次請求中皆會保留。這讓編輯器能在服務中斷期間保留其草稿，而不會依據快取的瀏覽器身分授予權限。公開回應會省略底層的資料庫或提供者錯誤資訊。

## 失敗語意 {#failure-semantics}

Netron 強制執行路徑會擲出一個帶有錯誤**代碼**（`code`）的一般 `TitanError`（而非 `AuthError`/`PermissionError` 子類別）：

| 失敗情境 | 擲出類別 | 代碼 / 狀態碼 |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| 無憑證 | `TitanError` | `UNAUTHORIZED` / 401 |
| 無效權杖 | `TitanError` | `UNAUTHORIZED` / 401 |
| 已驗證但原則拒絕 | `TitanError` | `FORBIDDEN` / 403 |

請依據**代碼**而非類別來區分——例如 `err.code === ErrorCode.UNAUTHORIZED` 與 `ErrorCode.FORBIDDEN`（或 401/403 HTTP 狀態碼）。`AuthError` / `PermissionError` 類別確實存在於錯誤模組中（兩者皆繼承自 `HttpError`，而 `HttpError` 繼承自 `TitanError`），但驗證層不會執行個體化它們，因此 `instanceof AuthError` 不會符合所擲出的驗證錯誤。

## 反模式 {#anti-patterns}

- **在方法主體中進行驗證檢查。** 這會破壞原則框架。請使用 `@Auth(...)`。內嵌檢查會重複原則邏輯，並與程式碼庫的其餘部分產生落差。
- **單一超級範圍（`'admin'`）。** 扁平的範圍模型在系統擴展時會崩潰。建議優先使用階層式範圍（`orders:*`、`orders:read`、`orders:write`），以便授予最小權限。
- **將驗證作為唯一的檢查。** 驗證僅說明*誰*可以呼叫。它不代表*輸入是否有效*或*資源是否處於正確狀態*。請與 `@Validate` 及領域檢查搭配使用。
