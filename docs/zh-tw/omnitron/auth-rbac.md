---
sidebar_position: 14
id: "zh-tw/omnitron/auth-rbac"
slug: "/zh-tw/docs/omnitron/auth-rbac"
title: "身分驗證與 RBAC"
description: "身分驗證、工作階段、JWT、RBAC 角色與 RLS 上下文傳播。"
locale: "zh-tw"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "bddece20149e2ca4"
---

# 身分驗證與 RBAC {#auth-rbac}

:::info
本頁涵蓋**操作員導向**的驗證介面（CLI、Web 應用程式、MCP、服務對服務）。若需與框架無關的授權基礎元件（權限語法、個別使用者覆寫、ABAC 條件、RLS 橋接、稽核軌跡），請參閱[身分驗證與授權](../auth/index.md)。
:::

Omnitron 會在控制平面上驗證人類操作員與機器身分的資訊。[Console 存取](./access.md)說明了 Web 應用程式與 CLI 共用的已實作帳號管理流程。以下關於終端使用者身分的範例屬於應用程式整合模式，並非額外的 Console 登入方式。

## 三種身分介面 {#three-identity-surfaces}

| 介面 | 信任來源 | 驗證流程 |
| ---- | -------- | -------- |
| 本機 CLI | 作業系統層級檔案權限（Unix socket `0o600`） | 隱含管理員權限 — 不需要 JWT |
| Web 應用程式 / 遠端 CLI | 由 `OmnitronAuth.signIn` 核發的 JWT | 權杖型對等端；每次呼叫都會檢查目前的權限 |
| 服務對服務（叢集、機群、同步） | 透過已註冊的 SSH 連線存取的節點專用簽章密鑰 | 已驗證對等端上的短效 `service_role` JWT |

您生態系統中的應用程式會新增**第四種**介面 — 終端使用者向您的其中一個應用程式進行身分驗證。建議的模式（生產環境參考實作所採用）如下：

| 您的介面 | 信任來源 | 驗證流程 |
| -------- | -------- | -------- |
| 終端使用者 HTTP / WS 呼叫 | 由*您的*身分應用程式核發的 JWT | 扇出中的每個應用程式都會驗證同一個 JWT |

## 三種 RBAC 角色 {#three-rbac-roles}

| 角色 | 繼承 | 可執行的操作 |
| ---- | ---- | ------------ |
| `viewer` | — | 唯讀：list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer + 生命週期：start / stop / restart / reload / scale |
| `admin` | `operator`、`viewer` | Operator + 任意執行、SSH、自動化、shutdown / reloadConfig / secrets / setMetricsEnabled |

複寫擷取與發件匣（outbox）確認需要管理員或服務權限。操作員可以檢視診斷資訊，但無法偽造持久化證明或釋出已排入佇列的記錄。

方法會透過 `VIEWER_ROLES`、`OPERATOR_ROLES` 與 `ADMIN_ROLES` 宣告明確的角色清單。`@omnitron-dev/access/roles` 中的共用階層也支援在帳號與終端邊界進行即時主體（principal）檢查。未知角色不會獲得任何隱含授權。

Master 上的使用者權杖驗證會從 PostgreSQL 讀取目前的帳號角色。舊的 JWT 角色宣告無法保留已被降級的角色。`OmnitronAccess.describe()` 會從執行中服務的裝飾器與 Titan 授權規則推導出 UI 目錄。請參閱[撤銷行為](./access.md#change-roles-and-revoke-sessions)。

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: VIEWER_ROLES } })   // ['admin','operator','viewer']
async list(): Promise<ProcessInfoDto[]> { /* ... */ }

@Public({ auth: { roles: OPERATOR_ROLES } }) // ['admin','operator']
async startApp(...) { /* ... */ }

@Public({ auth: { roles: ADMIN_ROLES } })    // ['admin']
async shutdown(...) { /* ... */ }

@Public({ auth: { allowAnonymous: true } })  // no token required
async ping() { /* ... */ }
```

→ 完整的方法對應角色表請參閱 [Daemon / RPC 介面](./daemon.md#rpc-surface--omnitrondaemon-service)。

## 跨扇出應用程式的共用 JWT {#shared-jwt-across-fan-out-apps}

由單一身分擁有者核發使用者權杖；每個後端會驗證權杖簽章，並向該擁有者查詢目前的工作階段與授權。僅有有效的簽章並不足以證明當前的權限。請將使用者憑證與服務憑證置於明確的核發者控制之下，並依信任邊界隔離簽章憑證。

```mermaid
sequenceDiagram
  participant U as User
  participant App as Application backend
  participant Auth as Session authority
  participant DB as Canonical database
  U->>App: Request with access token
  App->>App: Verify signature, issuer and expiry
  App->>Auth: Authenticated session and subject lookup
  Auth->>DB: One consistent session, account and grants snapshot
  DB-->>Auth: Current authority
  Auth-->>App: Live session and permissions
  App->>App: Enforce role, permission and resource policy
  App-->>U: Response
```

## 共用驗證工廠模式 {#shared-auth-factory-pattern}

使用隨附的 [shared-session 預設組態](../titan/modules/shared-session.md)，並提供由應用程式擁有的 `sessionAuthority(sessionId, userId)` 配接器。擁有者會直接讀取其資料庫；其他後端則呼叫受保護的 `SessionAuthority` 服務。請在單一工作區套件中共用啟動接線，同時將原則定義保留在瀏覽器安全的 Access 層中。

登錄相容模式支援 `sessionRedis` 與 `sessionLookup`，但絕不會自動還原快取項目。快取還原與撤銷必須共用相同的序列化協定。Redis 快取命中並不代表資料庫中較新的撤銷或權限變更已完成傳播。

## 不重複建置原則引擎的應用程式權限控管 {#application-authority-without-duplicate-policy-engines}

請將三項職責分開：

- **Access** 負責評估權限鍵、系統角色階層與工作階段原則。
- **Titan / Titan Auth** 負責驗證憑證、解析目前權限、隔離呼叫上下文，並強制執行傳輸／方法准入控制。
- **應用程式**擁有其帳號、指派與資源記錄。其標準配接器會讀取一致的資料庫快照並使用共用述詞；CLI 與瀏覽器控制項會取用此權限資訊。

可重複使用的應用程式權限角色應參照定義，而非將其授權複製到每個帳號中。請將系統等級與此類定義分開：重新命名自訂角色不得建立服務身分或管理員層級。請對適用的授權取聯集，但必須要求符合**所有**適用的工作階段原則。若缺少已指派的定義，必須拒絕存取，而非靜默移除限制。

請將敏感的指派變更與目前的操作者、目標及角色定義進行序列化處理。驗證委派上限，並在同一個 [Titan 資料庫交易](../titan/modules/database.mdx) 中提交稽核記錄。表單應附帶所編輯的版本或指派內容，使並行變更回傳衝突錯誤，而非覆寫另一位管理員的變更。

重新整理權杖輪替、工作階段延長與存取權杖核發也應放在同一個交易中。簽章或權限存放區發生失敗時，必須保留所提供的重新整理憑證。儲存庫會加入 Titan 的交易上下文，並由其將交易／儲存點行為委派給 Kysera；儲存庫不得在該操作內部啟動獨立的交易。請在提交後更新相容性快取，並避免讓快取參與授權決策。

以上為應用程式整合需求。shared-session 預設組態不會建立應用程式的角色指派結構、重新整理權杖存放區或編輯器。

## 啟用授權更新 {#activate-an-authorization-update}

請將控制器、常駐執行擁有者與應用程式執行時期視為獨立的產出物。成功的後端交接只會更新控制器，不會替換擁有者或應用程式已載入的程式碼。在宣告安全性部署完成前，請檢查每一個產出物。重新啟動擁有者需要應用程式維護時段；切勿因為 `handoffSupported` 就推斷擁有者可以無停頓升級。

針對共用工作階段權限，請先套用相容的新增結構變更，再更新權限服務、其取用者與帳號管理 UI。請明確設定權限端點。為同時連線的 Netron 用戶端提供唯一的路由身分；共用的診斷標籤並非身分識別。在啟動產出物之前，請確認其啟動配接器與應用程式解析到同一個 Titan 執行時期。

請比對 `omnitron access show --json` 與 Console **Access**，但須留意兩者的身分差異：僅限擁有者的本機 socket 會授予本機管理員權限，而瀏覽器則具備已登入帳號的角色。請透過真實的權杖傳輸路徑驗證 viewer 與 operator，包括直接呼叫遭拒絕的方法。單純隱藏導覽項目並不是權限檢查。在連線狀態下變更測試帳號的角色並驗證工作階段撤銷；檢查完成後，請移除該暫時帳號及其工作階段。

進行程式碼回滾時，請保留新增的欄位。一旦開始使用新的權限指派或工作階段限制，即使舊版產出物能讀取該結構，只要它會忽略這些設定，就不是安全的回滾目標。還原前請務必同時檢查資料相容性與授權語意。

## 權杖快取 {#token-cache}

shared-session 預設組態與 Omnitron daemon 會停用驗證結果快取。簽章驗證可以獨立快取。Netron 會在每次呼叫前重新驗證持續連線的權杖型對等端，因此即時的角色變更無須重新連線即可生效於方法閘道。當其他應用程式明確啟用快取時，過期時間也會限制快取結果的有效期限。

權限存放區失敗時仍會回傳 503，而不會允許使用過期的授權資訊。進行中的操作會保留其准入時所帶的上下文；關鍵的資料異動操作必須額外在交易層級進行所有權與權限檢查。

## 透過 `cnf.fp` 進行權杖繫結 {#token-binding-via-cnffp}

標準 JWT 驗證有一個弱點：被竊取的短效權杖在過期前依然有效。**`cnf.fp` 會將 JWT 繫結至重新整理鏈** — 若該鏈發生輪替或被撤銷，即使尚未過期，JWT 也會立即失效。

運作方式如下：

1. 身分應用程式核發重新整理權杖，並記錄其 ID `rtid`。
2. 鑄造存取 JWT 時，將 `cnf.fp = HMAC(secret, rtid)` 寫入 JWT 宣告中。
3. 每個後端在驗證簽章與工作階段後，還會執行以下步驟：
   a. 從標準權限快照中查詢該工作階段**目前啟用中**的重新整理權杖 ID。
   b. 計算 `HMAC(secret, currentRtid)`。
   c. 若 `cnf.fp` 不相符 → 回傳 401 拒絕存取。

結果：若重新整理鏈發生輪替（使用者在其他地方登入）或被撤銷（使用者變更了密碼），該 JWT 會立即失效，無須等待 `exp` 到期。

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

HMAC 密鑰依慣例與 JWT 簽章金鑰相同 — 這是單一的輪替介面，並由 `kid` 機制統一處理。

## 重新整理權杖輪替 {#refresh-token-rotation}

```mermaid
sequenceDiagram
  participant Client
  participant Auth as identity app

  Client->>Auth: POST /sign-in
  Auth-->>Client: { access: JWT(short), refresh: rtid_1 }
  Note over Client: rtid_1 stored in HttpOnly cookie

  loop access expires
    Client->>Auth: POST /refresh (rtid_1)
    Auth->>Auth: mark rtid_1 used<br/>create rtid_2
    Auth-->>Client: { access: JWT(cnf.fp = HMAC(rtid_2)), refresh: rtid_2 }
    Note over Client: rtid_1 now used<br/>only rtid_2 is presentable
  end

  Note over Client: token stolen and used after refresh
  Note over Auth: stolen JWT carries cnf.fp(rtid_1)<br/>session's<br/>currently-active is rtid_2 → mismatch → 401
```

重新整理權杖為**一次性使用** — 使用 `rtid_N` 後會使其失效並產生 `rtid_N+1`。重複使用舊的重新整理權杖是權杖遭竊的強烈警訊。

## 多金鑰 JWT 驗證（零停機輪替） {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
JwtModule.forRoot({
  algorithm: 'HS256',
  jwtSecret: 'current-key',                  // legacy / fallback
  verificationKeys: {
    'k2025-01': 'older-key-still-valid',
    'k2025-04': 'current-key',
    'k2025-07': 'next-key',
  },
});
```

核發時，在 JWT 標頭中設定 `kid: 'k2025-04'`。驗證器會依據 `kid` 挑選對應的金鑰。輪替步驟如下：

1. 在新的 `kid` 下新增金鑰。
2. 開始全面使用新的 `kid` 進行簽章（協調部署）。
3. 等待所有舊金鑰的權杖過期（`exp`）。
4. 從 `verificationKeys` 中移除舊金鑰。

零停機時間，零強制登出。

## RLS 上下文傳播 {#rls-context-propagation}

Netron 驗證管理員會在呼叫中繼資料中填入 `authContext`；**呼叫包裝器**會將其對應至 kysera RLS 範圍，讓 Postgres 原則能夠讀取到正確的工作階段變數。

```typescript
// Shared wrapper:
import { mapAuthToRLSContext } from '@omnitron-dev/titan/netron/auth';
import { rlsContext }          from '@omnitron-dev/titan-database/rls';

export function createRlsInvocationWrapper() {
  return async (metadata: Map<string, unknown>, fn: () => Promise<unknown>) => {
    const authCtx = metadata.get('authContext') as AuthContext | undefined;
    if (authCtx) {
      const rlsCtx = mapAuthToRLSContext(authCtx);
      return rlsContext.runAsync(rlsCtx, fn);
    }
    return fn();
  };
}

// Supply this object as the auth option in the application's Netron configuration.
const auth = {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
};
```

已驗證的呼叫會在該次呼叫期間安裝其 RLS 上下文。設定了 Kysera RLS 外掛程式的儲存庫會讀取該上下文。對於不帶驗證上下文的呼叫，此包裝器會將其直接放行至應用程式的公開方法與資料庫原則處理。

:::note{title="一個包裝器，兩處套用"}
`transport/http/server.ts` 會在每個請求上套用它。每種 socket 傳輸（WebSocket、TCP、Unix）都會透過 `remote-peer.ts` 派送，並在 `CALL` 分支上於每次呼叫時套用它，同時建立相同結構的中繼資料映射表，因此針對 HTTP 撰寫的包裝器無須修改即可運作。

直到最近才補齊兩端，過去僅存在 HTTP 半邊的實作，導致透過 WebSocket 傳入的呼叫在執行時**沒有任何 RLS 上下文**。這種情況會以預設拒絕（fail closed）而非預設放行（fail open）的方式失敗 — kysera 會為 `SELECT` 加上不可能成立的述詞，並讓 `UPDATE`／`DELETE` 不會影響任何資料列 — 因此表面上看起來只是即時頁面變成一片空白，這也是它能存在這麼久的原因：錯誤的結果看起來像是沒有資料，而不是報錯。
:::

## 終端使用者 RBAC 的角色階層模式 {#role-hierarchy-patterns-for-end-user-rbac}

針對您應用程式自身的角色系統（與上述的操作員角色分開），請宣告階層並交由函式庫函式處理優先順序：

```typescript
// packages/auth-utils/src/role-hierarchy.ts
export const ROLE_PRIORITY = {
  guest:     0,
  user:      10,
  contributor: 20,
  moderator: 50,
  admin:     100,
} as const;

export type RoleName = keyof typeof ROLE_PRIORITY;

export function effectiveLevel(roles: readonly RoleName[]): number {
  return Math.max(0, ...roles.map(r => ROLE_PRIORITY[r] ?? 0));
}

export function canModerateUserWithRole(
  actor: readonly RoleName[],
  target: readonly RoleName[],
): boolean {
  return effectiveLevel(actor) > effectiveLevel(target);
}

export function visibleRolesFor(viewerRoles: readonly RoleName[]): RoleName[] {
  const cap = effectiveLevel(viewerRoles);
  return (Object.keys(ROLE_PRIORITY) as RoleName[]).filter(r => ROLE_PRIORITY[r] <= cap);
}
```

集中式階層 = 無須為每個功能撰寫臨時檢查。分層可見度（搜尋結果、個人檔案檢視）與分層管理權限（誰可以封鎖誰）皆可由這些基礎元件組合而成。

## 匿名與服務對服務端點 {#anonymous-and-service-to-service-endpoints}

每個方法共有三種驗證形式：

```typescript
// 1. Public — anyone with socket access
@Public({ auth: { allowAnonymous: true } })
async ping() { /* ... */ }

// 2. Authenticated user — any logged-in user
@Public({ auth: { roles: ['user', 'admin'] } })
async getProfile() { /* ... */ }

// 3. Recipient protocol — authenticated machine only
@Public({ auth: { roles: ['service_role'] } })
async prepareNodeStackStop(data: NodeStackStopRequest) { /* ... */ }
```

主節點至節點（master-to-node）的路徑實作於 `cluster/mesh-link.ts` 與 `cluster/slave-connector.ts`。它會使用節點已註冊的 SSH 連線來取得該節點的簽章密鑰，簽發一個以 `omnitron` 為簽發者（issuer）、角色為 `service_role` 的 HS256 JWT（預設有效期限為五分鐘），接著驗證該持續性對等端（persistent peer）。每個 RPC 都必須明確允許該身分。`CONTROL_PLANE_ROLES` 與 `CONTROL_PLANE_READ_ROLES` 讓這項區分得以重複使用。

機器身分位於人類角色階層之外，不會授與帳號管理或互動式 SSH 權限。切勿建立具有 `service_role` 的人類帳號、將 Console 工作階段重複用於機器憑證，或依據角色位階推斷機器存取權限。

## API 金鑰模式（適用於無介面整合） {#api-key-pattern-for-headless-integrations}

針對不應經過互動式登入的 CI 代理程式、合作夥伴整合或腳本化用戶端：

```typescript
// In your identity app:
async createApiKey(userId: string, scopes: string[], expiresAt?: Date) {
  const apiKey = `pk_${crypto.randomBytes(32).toString('base64url')}`;
  const hash   = await argon2.hash(apiKey);
  await db.insertInto('api_keys').values({ userId, hash, scopes, expiresAt }).execute();
  return apiKey;     // returned ONCE; not stored in plaintext anywhere
}

async verifyApiKey(presented: string): Promise<AuthContext | null> {
  // Look up by prefix (first 8 chars) for fast filter
  const candidates = await db.selectFrom('api_keys')
    .where('hashPrefix', '=', presented.slice(3, 11))
    .selectAll().execute();
  for (const row of candidates) {
    if (await argon2.verify(row.hash, presented)) {
      return buildAuthContext(row.userId, row.scopes);
    }
  }
  return null;
}
```

接著在您的驗證管理員中，同時接受 JWT 或 API 金鑰：

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

API 金鑰各自攜帶自己的權限範圍（scope）清單——其範圍比 JWT 角色更窄——因此即使金鑰外洩，也只會開放您所授與的存取權限。

## TOTP / WebAuthn 第二驗證因素 {#totp--webauthn-second-factor}

針對人類使用者（尤其是管理員），在登入時要求第二驗證因素：

```typescript
async signIn({ email, password, totpCode }) {
  const user = await this.users.verifyPassword(email, password);
  if (!user) throw Errors.unauthorized('invalid credentials');

  if (user.totpEnabled) {
    if (!totpCode) return { requires2fa: true };
    const ok = await verifyTotp(user.totpSecret, totpCode, /* window */ 1);
    if (!ok) throw Errors.unauthorized('invalid 2FA code');
  }

  return this.createSession(user);
}
```

WebAuthn / 通行金鑰（passkey）具備更高的安全性，且採用相同的流程結構。

Console 目前尚未提供 MFA 註冊或驗證流程。已儲存的 `totpEnabled` / `pgpEnabled` 欄位並未實作該流程，`requiresMfa` 也不是強制執行的 Titan RPC 選項。未來的第二驗證因素關卡必須在伺服器端驗證證明、將其繫結至目前的工作階段，並在共用的授權路徑中強制執行後，UI 才能對外顯示此功能。

## 以安裝擁有者身分復原已配對的帳號 {#installation-owner-recovery}

在失去存取權之前，請先啟用安裝（commission）、配對應用程式帳號，並在 Console 中註冊擁有者。請將離線復原碼與通行金鑰分開保存。復原功能僅適用於該特定安裝與已配對的帳號。

在復原期間，擁有者會在 Console 中檢視帳號與操作，並使用通行金鑰與一組未使用的復原碼進行確認。應用程式會接收替換密碼、撤銷該帳號現有的工作階段，並在同一個交易中記錄結果。若回覆遺失，應用程式副本可讀取原始操作的已簽章收據。取消操作時必須考量應用程式可能已提交的變更。[應用程式整合](../titan/modules/auth.mdx#owner-recovery-protocol) · [啟用與復原通訊協定](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## WebSocket 中的驗證 {#auth-in-websockets}

WebSocket（WS）驗證僅會在**升級請求（upgrade request）**時進行檢查：

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

升級之後，Netron 會私下保留該憑證，並在每次呼叫前重新驗證其授權。變更後的角色會傳遞至方法關卡；已撤銷或過期的憑證則會遭到拒絕。驗證憑證絕不會暴露在序列化的上下文（context）中。

若要在 Socket 開啟期間輪換權杖：用戶端會收到 `token.expiring-soon` 推播通知，透過 HTTP 重新整理權杖，然後重新連線 WS。應用程式也可使用明確啟用的驗證任務；僅使用 HTTP Cookie 的應用程式則應保留既有的重新整理流程。

## 私密執行時期儲存空間 {#private-runtime-storage}

在 POSIX 系統上，執行時期目錄會封存（seal）為 `0700`，而狀態、備份與日誌（journal）檔案則封存為 `0600`。封存作業會在不跟隨葉節點符號連結（leaf symlink）的情況下開啟目標、檢查其類型與擁有者、變更該已開啟檔案的權限並驗證結果。共用的硬連結（hard-linked）檔案與不相容的擁有者會遭到拒絕。權限變更失敗即代表操作失敗，而非成功建立不安全的備份。

主檔案必須存在。系統允許缺少選用的 SQLite `-wal`/`-shm` 附屬檔案；其他存取錯誤則會向上傳遞。切勿使用符號連結來替代私密執行時期檔案。這些檢查僅適用於 POSIX；Windows 部署則需要同等的僅限擁有者存取之 ACL 原則。這些措施並無法將可寫入的父目錄變成足以防範本機特權程序的沙箱。

## 稽核日誌 {#audit-logging}

背景常駐程式透過 `AuditService` 儲存控制平面事件。目前的傳輸欄位為 `action`、`resourceType`、`resourceId` 與 `details`；操作者身分則來自請求上下文。可透過 Console 的 **Audit** 頁面或 `omnitron audit` 讀取事件。

帳號建立、角色變更與工作階段撤銷會與變更操作在同一個 PostgreSQL 交易中寫入稽核資料列；若稽核寫入失敗，這些變更將會復原（roll back）。互動式 SSH 要求在變更主機信任設定或開啟工作階段前必須先成功寫入稽核紀錄；生命週期完成的紀錄則採盡力而為（best effort）方式。許多較舊的操作路徑仍使用盡力而為的稽核機制以維持可用性。這些保證各不相同，不可將其描述為通用的失敗即阻斷（fail-closed）稽核原則。

權杖、密碼、SSH 金鑰、指令與終端機文字紀錄皆會從新版帳號／終端機稽核詳細資訊中排除。資料庫軌跡並非防竄改的外部封存庫；若部署環境需要此特性，必須另行建置獨立控管的稽核接收端（audit sink）。

## 反模式 {#anti-patterns}

- **自訂 HTTP 路由中的驗證檢查比 RPC 介面更薄弱。** 請務必從這兩條路徑呼叫相同的存取述詞（`assertAccess`、`requireRole`）。
- **將權杖放在 URL 中。** 這會出現在 Proxy 日誌、瀏覽器歷史紀錄與 Referer 標頭中。請一律使用 `Authorization: Bearer`。
- **高價值操作未使用 `cnf.fp`。** 15 分鐘的 JWT 適用於讀取類 API；針對破壞性操作，請優先採用權杖繫結（token-binding），使權杖輪換時能立即失效。
- **為「內部」服務略過 RLS。** 內部呼叫端皆帶有自身的 AuthContext；即便是身分驗證應用程式本身的查詢，也能透過 RLS 獲得縱深防禦的保障。
- **沒有權限範圍的 API 金鑰。** 缺乏權限範圍的 API 金鑰等同於變相的全權憑證。請務必強制設定權限範圍清單。
- **一把金鑰通用於所有整合。** 請為每個整合專案分別配發金鑰，以便進行細粒度的輪換與撤銷。
- **將權杖寫入日誌。** 即便是在除錯層級，日誌中的 JWT 仍會讓任何具備日誌存取權的人冒充使用者。發生失敗時請僅記錄 `kid` + `code`，切勿記錄完整權杖。
- **在變更狀態的端點上設定 `allowAnonymous: true`。** 請明確區分；唯讀的自動探索端點可以允許匿名，但任何會寫入狀態的操作都應要求驗證。

## 延伸閱讀 {#see-also}

- [背景常駐程式 / 驗證流程](./daemon.md#auth-flow) — 背景常駐程式自身的驗證機制
- [Console 存取權限](./access.md) — 帳號管理與有效權限
- [SSH 工作區](./terminal.md) — 釘選終端機與擁有權
- [服務參考](./services-reference.md) — `OmnitronAuth`、`OmnitronAccess` 與終端機方法
- [最佳實務 / 跨應用程式共用驗證](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — JWT 模組參考文件
- [`titan-database`](../titan/modules/database.mdx) — RLS 外掛套件
