---
sidebar_position: 4
id: "zh-tw/titan/netron/authentication"
slug: "/zh-tw/docs/titan/netron/authentication"
title: "身分驗證"
description: "AuthenticationManager、AuthorizationManager、BuiltInPolicies 與 AuthConfig 參考。"
locale: "zh-tw"
canonicalId: "titan/netron/authentication"
canonicalSha256: "85a28f3d0fd66101"
---

# 身分驗證 {#authentication}

:::info
此頁面為 `AuthConfig`、PolicyEngine 與 `BuiltInPolicies` 程式庫的 Netron 層參考文件。若需端對端授權介面（權限語法、個別使用者覆寫、RLS 橋接、稽核），請從[身分驗證與授權](../../auth/index.md)開始閱讀。若需編譯為下方 `@Auth({policies})` 形式的高階外觀裝飾器，請參閱[權限 → 範圍](../../auth/permissions.md#scopes)。
:::

Netron 將**身分驗證**（呼叫者是誰？）與**授權**（此呼叫者是否允許執行此操作？）分離。兩個管理器、一個共用原則引擎，以及可組合的原則。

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
| `AuthenticationManager`  | 驗證憑證，產生驗證上下文（auth context）                    |
| `AuthorizationManager`   | 針對驗證上下文評估原則                                      |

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

在應用程式啟動時，將身分驗證與授權管理器傳遞給 `netron.configureAuth`。在[工作階段教學](../../tutorial/03-auth.md#wire-the-module)中，會將共用工作階段預設集連接至 PostgreSQL，並在 HTTP 接聽程式啟動前附加這兩個管理器。

## 跨傳輸層的一致呼叫決策 {#one-invocation-decision-across-transports}

HTTP 與持久性 Netron 傳輸層使用相同的授權決策流程：先檢查已註冊的服務 ACL，再檢查已宣告的方法需求，最後檢查選用的 `authDefaultDeny`。缺少身分驗證或授權管理器絕不會停用明確受保護的方法。請設定所需的身分與原則提供者；權限不足的請求會在方法執行前遭到拒絕。

當設定 `authDefaultDeny: true` 時，已發布的方法必須具有 ACL 或明確的授權宣告。僅加上 `@Public()` 代表公開暴露，而非授予權限；請明確宣告有意的匿名存取。不可用的服務執行個體或缺少授權中繼資料時，會產生服務不可用錯誤，而非略過檢查。HTTP 管線在設定期間需要對等記錄器，以便失敗的檢查能走正常的診斷路徑。

服務選取會在授權之前進行。ACL 與原則評估會使用確切的已發布服務身分，包括批次 HTTP 呼叫亦然。選取某個版本絕不會去評估另一個版本的權限。

## 透過閘道轉發 {#forwarding-through-a-gateway}

在另一個 Netron 端點發布遠端 `Interface` 會建立一個委派邊界。請在該閘道上為轉發的服務或方法註冊 `AuthorizationManager` ACL。Netron 會在轉發前根據該 ACL 檢查實際的傳入呼叫者；閘道自身的上游憑證不會授予其用戶端存取權。缺少 ACL 時將會拒絕該請求，包括匿名請求與 HTTP 身分驗證豁免。ACL 撤銷會套用至現有連線上的後續呼叫與屬性操作。

上游服務仍會套用其自身的防護機制。介面定義僅攜帶傳輸限制，而非可執行的授權原則，因此閘道必須宣告自己的委派原則。透過介面進行的受信任本機呼叫會保留其處理程序內合約。建議優先使用窄範圍的方法授權與明確的服務版本。

## 驗證上下文 {#auth-context}

每個通過驗證的呼叫都會攜帶包含以下欄位的驗證上下文：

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

這就是 `AuthConfig` 原則進行比對的目標。（`userId`、`roles` 與 `permissions` 為必填；`scopes`、`claims`、`token` 與 `metadata` 為選填。）

## `@Auth(config)` — 設定方法 {#authconfig--configuring-a-method}

`AuthConfig`（來自 `@omnitron-dev/titan/decorators`）：

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.45
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.45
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

每個專案請選擇其中一種風格。

## `BuiltInPolicies` — 可重複使用的原則定義 {#builtinpolicies--reusable-policy-definitions}

`BuiltInPolicies` 命名空間會產生可向原則引擎註冊的原則定義：

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.45: requireAuth, requireAnyPermission,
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

原則名稱遵循輔助函式中顯示的慣例（`role:admin`、`role:any:admin,support` 等）——註冊過程會依據輔助函式的邏輯設定名稱。

## 自訂原則 {#custom-policies}

原則即為一個 `PolicyDefinition`：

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

傳遞給 `evaluate` 的上下文為 `ExecutionContext`（`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`）。請注意其中**沒有** `context.args`（請使用 `context.method?.args`），也**沒有**上下文上的 DI 掛勾——請透過閉包捕獲原則所需的相依項目。在任何 `@Public()` 服務方法內部，可透過 `@omnitron-dev/titan/netron` 的 `getCurrentInvocationContext()` 讀取目前呼叫已驗證的身分驗證與請求中繼資料。

## 稽核記錄、工作階段、來源檢查與 WebSocket 驗證 {#audit-sessions-origin-and-ws-auth}

除了原則引擎之外，`@omnitron-dev/titan/netron/auth` 與 `@omnitron-dev/titan/netron/transport/websocket` 還匯出了配套的安全性建構區塊：

| 匯出項目 | 進入點 | 角色 |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | 具檔案或記憶體內接收器的結構化驗證／RPC 稽核記錄 |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | 伺服器端工作階段追蹤與撤銷檢查 |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | 針對以 Cookie 驗證的瀏覽器請求進行精確 `Origin` 驗證 |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | 同時接受僅限 HTTP 的 Cookie 或 `Authorization: Bearer` 權杖 |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | 驗證升級交握並重新驗證每次呼叫的 WS 憑證 |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | 將固定的環境 `AuthContext` 繫結至受信任的本機傳輸層（例如 `0600` Unix socket） |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | RLS 防護裝飾器與驗證至 RLS 上下文對應器 |

## 服務層級 ACL 與方法層級 `@Auth` {#class-level-vs-method-level}

:::warning{title="在 `v0.4.45` 中，`@Auth` 僅限用於方法層級"}
切**勿**將 `@Auth(...)` 放置於 `@Service` 類別宣告上：`@Auth` 的型別為方法裝飾器，且 Netron 的授權器只會檢查方法層級的 `METHOD_AUTH` 中繼資料（絕不會讀取類別層級的 `@Auth` 或 `AuthConfig.inherit` / `override`）。
:::

若要在服務的每個方法上強制套用預設原則並同時覆寫個別方法，請在 `AuthorizationManager` 上註冊服務 ACL（在方法 ACL 上使用 `__override: true` 以取代服務預設值），並在 `netron.configureAuth(...)` 上啟用 `authDefaultDeny: true`——或者針對獨立的 ACL 檢查，直接將 `{ authDefaultDeny: true }` 傳遞給 `new AuthorizationManager(logger, { authDefaultDeny: true })`（在超級管理員略過檢查之前需要有相符的 ACL；獨立的 `AuthorizationManager` 不會檢查方法裝飾器）：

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

## 在開始接聽前安裝 HTTP 權限驗證機制 {#install-http-authority-before-listening}

請在啟動 HTTP 傳輸層之前設定原生身分驗證與 Cookie 安全性。切勿從 `afterStart` 掛勾去存取傳輸層的私人中介軟體管線：此時 Socket 已可接受請求。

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

HTTP 伺服器會在對等繫結期間、也就是 `listen` 之前，為單一呼叫與批次呼叫安裝這些閘門。在傳輸層啟動後才設定 HTTP 安全性將會被拒絕。將初始登入豁免於雙重提交 CSRF 檢查，並不會使其豁免於 Origin 閘門檢查。

`httpSecurity.authenticateEndpoint` 控制內建的 `/netron/authenticate` 端點。為了相容現有用戶端，其預設為 `'enabled'`。擁有自有原生登入服務的應用程式應將其設為 `'disabled'`：此時內建路由會直接傳回 404，而不會執行憑證提供者或傳回驗證上下文。當啟用時，即使未傳送 Cookie，也會強制執行已設定的 Origin 原則。RPC CSRF 豁免清單不會將此端點豁免於 Origin 驗證。

Node HTTP 傳輸層會在呼叫服務之前，以 HTTP 413 拒絕宣告或串流大小超過 `maxRequestSize` 的請求主體。拒絕處理絕不能逸出 Node 請求回呼或導致伺服器終止。用戶端斷線也會取消擱置中的回應串流，包括在連線已經關閉後回應才就緒的情況。

憑證驗證器可針對資料庫解析不透明工作階段；並不要求必須使用 JWT。`AuthenticationManager` 預設會快取已驗證的權杖（`60_000` 毫秒 TTL、`10_000` 筆項目），在每次準入（`bindToken`）時淺層複製 `AuthContext`，使共用同一個主體的兩個權杖或裝置在 `contextTokens` 中維持獨立，針對方法範圍的服務權杖將伺服器解析的 `{ transport, serviceName, methodName }` 傳遞給 `validateToken(token, target)`，並在快取失效與進行中的檢查發生競爭時傳回 `AuthenticationUnavailableError`（HTTP `503`）。在來源端撤銷工作階段後，請在**每一個**提供服務的執行個體上使本機快取失效（`netron.revokeToken` / `netron.revokeUserSessions`，且在使快取失效前先提交來源端的變更）——或者，若撤銷必須在無跨執行個體失效通知的情況下立即於下一個 HTTP 或即時 WebSocket 呼叫生效，請停用身分驗證權杖快取。敏感的狀態轉換應在變更憑證的同一個交易內重新檢查工作階段擁有權。

`issueTokens` 與 `clearTokens` 會透過原生請求範圍發布 Cookie。切勿從用戶端接受權杖核發中繼資料或 `authContext`。HTTP 傳輸層會從已驗證的憑證重建權限。使用 `withAuthRLSContext` 的服務可透過 `getCurrentRLSAuthContext()` 讀取目前的伺服器範圍；匿名呼叫必須接收其自身的空範圍，而非繼承外層執行者。

## 驗證失敗與服務故障的區別 {#verification-failure-versus-service-failure}

遭到拒絕的憑證與不可用的憑證驗證器具有不同的意義。對於驗證器已成功檢查並拒絕的權杖，請傳回一般的無效憑證結果。對於資料庫、身分提供者或同等的驗證基礎設施故障，請擲出 `AuthenticationUnavailableError`。原生身分驗證逾時也會使用相同的不可用結果。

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

不可用的驗證器會傳回 HTTP 503 並帶有穩定的錯誤碼 `authentication_unavailable`；它不會執行匿名處理常式或清除 Cookie。這項區別在單一請求以及循序與平行批次請求中皆會保留。這讓編輯器能在發生服務中斷時保留草稿，而無須從快取的瀏覽器身分授予權限。公開回應會省略底層的資料庫／提供者錯誤細節。

## 失敗語意 {#failure-semantics}

Netron 強制執行路徑會拋出帶有錯誤**代碼**的純 `TitanError`（而非 `AuthError`/`PermissionError` 子類別）：

| 失敗情況                           | 拋出類型                                     | 代碼 / 狀態碼                |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| 沒有憑證                           | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| 無效的權杖                         | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| 已驗證但遭原則拒絕                 | `TitanError`                                 | `FORBIDDEN` / 403            |

請依據**代碼**而非類別來區分——例如 `err.code === ErrorCode.UNAUTHORIZED` 與 `ErrorCode.FORBIDDEN`（或是 401/403 HTTP 狀態碼）。錯誤模組中確實存在 `AuthError` / `PermissionError` 類別（兩者皆繼承自 `HttpError`，而 `HttpError` 繼承自 `TitanError`），但驗證層不會將其實例化，因此 `instanceof AuthError` 無法匹配拋出的驗證錯誤。

## 反模式 {#anti-patterns}

- **在方法主體中進行驗證檢查。** 這會使原則架構形同虛設。請使用 `@Auth(...)`。內嵌檢查會重複定義原則，並與程式碼庫的其他部分產生分歧。
- **單一超級權限範圍（`'admin'`）。** 扁平的權限範圍模型在系統成長時會不堪負荷。請優先採用階層式權限範圍（`orders:*`、`orders:read`、`orders:write`），以便授予最小權限。
- **將驗證作為唯一的檢查。** 驗證只決定了*誰*可以呼叫，並沒有說明*輸入是否有效*或*資源是否處於正確狀態*。請搭配 `@Validate` 與領域檢查一同使用。
