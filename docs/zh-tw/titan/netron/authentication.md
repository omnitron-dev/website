---
sidebar_position: 4
id: "zh-tw/titan/netron/authentication"
slug: "/zh-tw/docs/titan/netron/authentication"
title: "身分驗證"
description: "AuthenticationManager、AuthorizationManager、BuiltInPolicies 與 AuthConfig 的參考說明。"
locale: "zh-tw"
canonicalId: "titan/netron/authentication"
canonicalSha256: "c2b89a9f809f6372"
---

# 身分驗證 {#authentication}

:::info
本頁面為 `AuthConfig`、PolicyEngine 與 `BuiltInPolicies` 函式庫的 Netron 層參考文件。若需端對端授權架構的說明（權限語法、個別使用者覆寫、RLS 橋接與稽核），請先閱讀[驗證與授權](../../auth/index.md)。若需了解會編譯為下方 `@Auth({policies})` 形式的高階外觀（façade）裝飾器，請參閱[權限 → 範圍](../../auth/permissions.md#scopes)。
:::

Netron 將**身分驗證**（呼叫者是誰？）與**授權**（此呼叫者是否獲准執行此操作？）分離。兩個管理員、一個共用策略引擎，以及可組合的策略。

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

| 管理員 | 職責 |
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager` | 驗證憑證，產生驗證上下文 |
| `AuthorizationManager` | 針對驗證上下文評估策略 |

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

在應用程式啟動時，將身分驗證與授權管理員傳遞給 `netron.configureAuth`。[Session 教學](../../tutorial/03-auth.md#wire-the-module)會將共用 Session 預設組態連接至 PostgreSQL，並在 HTTP 監聽器啟動前附加這兩個管理員。

## 跨傳輸層的單一呼叫決策 {#one-invocation-decision-across-transports}

HTTP 與持久性的 Netron 傳輸層使用相同的授權決策流程：先檢查已註冊的服務 ACL，再檢查宣告的方法需求，最後套用選用的 `authDefaultDeny`。缺少身分驗證或授權管理員絕不會停用受明確保護的方法。請設定所需的身分與策略提供者；權限不足的請求會在方法執行前遭到拒絕。

當 `authDefaultDeny: true` 時，已發佈的方法必須具備 ACL 或明確的授權宣告。單純的 `@Public()` 僅代表公開暴露，而非授權許可。請明確宣告刻意的匿名存取。無法使用的服務執行個體或缺少的授權中繼資料會產生服務無法使用錯誤，而非略過檢查。HTTP 管線在設定期間需要 peer logger，以便失敗的檢查能遵循正常的診斷路徑。

服務選取會在授權之前進行。系統會使用確切的已發佈服務識別來進行 ACL 與策略評估，包括批次 HTTP 呼叫。選取某個版本絕不會評估另一個版本的權限。

## 透過閘道轉發 {#forwarding-through-a-gateway}

在另一個 Netron 端點發佈遠端 `Interface` 會建立一個委派邊界。請在該閘道上為轉發的服務或方法註冊 `AuthorizationManager` ACL。Netron 會在轉發前根據該 ACL 檢查實際的傳入呼叫者；閘道自身的上游憑證不會授予其用戶端存取權。缺少 ACL 會拒絕請求，包括匿名請求與 HTTP 身分驗證豁免。ACL 撤銷會套用至現有連線上的後續呼叫與屬性操作。

上游服務仍會套用其自身的防護機制。定義僅包含傳輸層限制，而非可執行的授權策略，因此閘道必須宣告其自身的委派策略。透過介面進行的受信任本地呼叫會保留其處理程序內契約。建議優先使用細粒度的方法授權與明確的服務版本。

## 驗證上下文 {#auth-context}

每個經過驗證的呼叫都會攜帶一個驗證上下文，其中包含：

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

這正是 `AuthConfig` 策略所比對的目標。（`userId`、`roles` 與 `permissions` 為必填；`scopes` 為選填。）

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

相同的設定也可透過 `@Public` 以內嵌方式傳入：

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

每個專案請擇一風格使用。

## `BuiltInPolicies` — 可重複使用的策略定義 {#builtinpolicies--reusable-policy-definitions}

`BuiltInPolicies` 命名空間會產生可註冊至策略引擎的策略定義：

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

在 `AuthConfig` 中以名稱參照：

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

策略名稱遵循輔助函式所示的慣例（`role:admin`、`role:any:admin,support` 等）——註冊時會依據輔助函式的邏輯設定名稱。

## 自訂策略 {#custom-policies}

策略是一個 `PolicyDefinition`：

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

傳遞給 `evaluate` 的上下文為 `ExecutionContext`（`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`）。請注意其中**沒有** `context.args`（請改用 `context.method?.args`），上下文上也**沒有** DI 掛鉤——請使用閉包擷取策略所需的相依項目。確切的型別結構定義於 `netron/auth/policy-engine.ts` 與 `netron/auth/types.ts`。

## 類別層級與方法層級 {#class-level-vs-method-level}

兩者皆可使用；針對特定方法，方法層級會覆寫類別層級：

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

在 `AuthConfig` 中使用 `inherit` / `override` 旗標，可針對細粒度情境控制組合語意。

## 在開始監聽前安裝 HTTP 權限機制 {#install-http-authority-before-listening}

請在啟動 HTTP 傳輸層之前設定原生身分驗證與 Cookie 安全性。切勿從 `afterStart` 掛鉤存取傳輸層的私有中介軟體管線：此時 Socket 可能已經開始接收請求。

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

HTTP 伺服器會在 peer 繫結期間、`listen` 之前安裝這些閘門，同時適用於單一與批次呼叫。在傳輸層啟動後設定 HTTP 安全性會遭到拒絕。將初始登入豁免於雙重提交 CSRF 檢查，並不會使其豁免於 Origin 閘門。

`httpSecurity.authenticateEndpoint` 控制內建的 `/netron/authenticate` 端點。為了相容現有用戶端，其預設值為 `'enabled'`。擁有自有原生登入服務的應用程式應將其設為 `'disabled'`：此時內建路由會直接回傳 404，不會執行憑證提供者或回傳驗證上下文。當啟用時，即使未傳送任何 Cookie，它仍會強制執行所設定的 Origin 策略。RPC CSRF 豁免清單不會使此端點豁免於 Origin 驗證。

Node HTTP 傳輸層會在呼叫服務之前，以 HTTP 413 拒絕宣告大小或串流大小超過 `maxRequestSize` 的請求主體。拒絕請求不得逸出 Node 請求回呼或導致伺服器終止。用戶端中斷連線時也會取消待處理的回應串流，包括在連線已經關閉後回應才準備就緒的情況。

憑證驗證器可以針對資料庫解析不透明 Session；並不強制要求使用 JWT。若角色或 Session 撤銷必須立即影響下一個請求，且沒有明確的快取失效協定，請停用身分驗證 Token 快取。敏感的狀態轉換應在變更憑證的同一個交易內重新檢查 Session 所有權。

`issueTokens` 與 `clearTokens` 會透過原生請求作用域發佈 Cookie。絕不應從用戶端接收 Token 核發中繼資料或 `authContext`。HTTP 傳輸層會從已驗證的憑證重建權限。使用 `withAuthRLSContext` 的服務可透過 `getCurrentRLSAuthContext()` 讀取目前的伺服器作用域；匿名呼叫必須收到各自獨立的空作用域，而非繼承外層的執行者（actor）。

## 驗證失敗與服務失敗 {#verification-failure-versus-service-failure}

遭拒絕的憑證與無法使用的憑證驗證器具有不同的語意。對於驗證器成功檢查並拒絕的 Token，請回傳一般的無效憑證結果。對於資料庫、身分提供者或同等的驗證基礎設施失敗，請擲出 `AuthenticationUnavailableError`。原生身分驗證逾時也會使用相同的無法使用結果。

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

無法使用的驗證器會回傳 HTTP 503 與穩定的錯誤代碼 `authentication_unavailable`；它不會執行匿名處理常式或清除 Cookie。此區分在單一請求以及循序與平行批次請求中皆會保留。這讓編輯器在服務中斷期間能保留其草稿，同時不會從快取的瀏覽器身分授予權限。公開回應會省略底層的資料庫或提供者錯誤訊息。

## 失敗語意 {#failure-semantics}

Netron 強制執行路徑會擲出一個帶有錯誤**代碼**的一般 `TitanError`（而非 `AuthError`/`PermissionError` 子類別）：

| 失敗情形 | 擲出類型 | 代碼 / 狀態 |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| 無憑證 | `TitanError` | `UNAUTHORIZED` / 401 |
| 無效 Token | `TitanError` | `UNAUTHORIZED` / 401 |
| 已驗證但策略拒絕 | `TitanError` | `FORBIDDEN` / 403 |

請依據**代碼**進行區分，而非依據類別——例如 `err.code === ErrorCode.UNAUTHORIZED` 與 `ErrorCode.FORBIDDEN`（或 401/403 HTTP 狀態碼）。`AuthError` / `PermissionError` 類別確實存在於錯誤模組中（兩者皆繼承自 `HttpError`，後者再繼承自 `TitanError`），但驗證層不會將其實例化，因此 `instanceof AuthError` 無法比對到擲出的驗證錯誤。

## 反模式 {#anti-patterns}

- **在方法主體中進行驗證檢查。**這會破壞策略框架。請改用 `@Auth(...)`。內嵌檢查會重複策略邏輯，並與程式碼庫的其他部分產生偏差。
- **單一超級範圍（`'admin'`）。**扁平的範圍模型會在系統擴展時崩潰。建議採用階層式範圍（`orders:*`、`orders:read`、`orders:write`），以便授予最小權限。
- **將驗證視為唯一的檢查。**驗證僅決定*誰*能呼叫，並不決定*輸入是否有效*或*資源是否處於正確狀態*。請搭配 `@Validate` 與領域檢查一併使用。
