---
sidebar_position: 14
id: "zh-tw/omnitron/auth-rbac"
slug: "/zh-tw/docs/omnitron/auth-rbac"
title: "驗證與 RBAC"
description: "身份驗證、工作階段、JWT、RBAC 角色與 RLS 上下文傳遞。"
locale: "zh-tw"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "55869078d3b0793c"
---

# 驗證與 RBAC {#auth-rbac}

:::info
本頁涵蓋**操作人員導向**的驗證介面（CLI、Web 應用程式、MCP、服務對服務）。若需了解與框架無關的授權基礎元件（權限語法、個別使用者覆寫、ABAC 條件、RLS 橋接、稽核軌跡），請從[驗證與授權](../auth/index.md)開始閱讀。
:::

Omnitron 會在控制平面上驗證人類操作人員與機器身份。[Console 存取](./access.md)文件說明了 Web 應用程式與 CLI 共用的已實作帳號管理流程。下方關於終端使用者身份的範例屬於應用程式整合模式，並非額外的 Console 登入方式。

## 三種身份介面 {#three-identity-surfaces}

| 介面 | 信任來源 | 驗證流程 |
| ---- | -------- | -------- |
| 本機 CLI | 作業系統層級檔案權限（Unix socket `0o600`） | 隱含管理員 — 不需要 JWT |
| Web 應用程式 / 遠端 CLI | 由 `OmnitronAuth.signIn` 核發的 JWT | 由權杖支持的對等端；每次呼叫時都會檢查目前權限 |
| 服務對服務（叢集、機群、同步） | 透過已註冊的 SSH 連線取得的節點專屬簽章密鑰 | 已驗證對等端上的短效 `service_role` JWT |

你生態系統中的應用程式會新增**第四種**介面 — 終端使用者向你的其中一個應用程式進行驗證。建議的模式（生產環境參考架構所採用）為：

| 你的介面 | 信任來源 | 驗證流程 |
| -------- | -------- | -------- |
| 終端使用者 HTTP / WS 呼叫 | 由*你的*身份應用程式核發的 JWT | 扇出中的每個應用程式都驗證同一份 JWT |

## 三種 RBAC 角色 {#three-rbac-roles}

| 角色 | 繼承 | 可執行的操作 |
| ---- | ---- | ------------ |
| `viewer` | — | 唯讀：列出 / 檢視 / 狀態 / 指標 / 健康狀態 / 日誌 |
| `operator` | `viewer` | 檢視者 + 生命週期：啟動 / 停止 / 重新啟動 / 重新載入 / 擴縮 |
| `admin` | `operator`, `viewer` | 操作人員 + 任意執行、SSH、自動化、關閉 / reloadConfig / 密鑰 / setMetricsEnabled |

複寫擷取與寄件匣（outbox）確認需要管理員或服務權限。操作人員可以檢視診斷資訊，但無法偽造持久化證明或釋放佇列中的紀錄。

方法透過 `VIEWER_ROLES`、`OPERATOR_ROLES` 與 `ADMIN_ROLES` 宣告明確的角色清單。`@omnitron-dev/access/roles` 中的共用階層也支援在帳號與終端機邊界進行即時主體（principal）檢查。未知的角色不會獲得任何隱含授權。

主節點上的人類權杖驗證會從 PostgreSQL 讀取目前的帳號角色。舊的 JWT 角色聲明無法保留已被降級的角色。`OmnitronAccess.describe()` 會從執行中服務的裝飾器與 Titan 授權規則推導出 UI 目錄。請參閱[撤銷行為](./access.md#change-roles-and-revoke-sessions)。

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

→ 完整的方法對照角色清單請參閱[背景服務 / RPC 介面](./daemon.md#rpc-surface--omnitrondaemon-service)。

## 跨扇出應用程式的共用 JWT {#shared-jwt-across-fan-out-apps}

由單一身份擁有者核發使用者權杖；各個後端會驗證其簽章，並向擁有者查詢目前的工作階段與授權。僅有簽章有效並不足以確立目前的權限。請將人類與服務憑證置於明確的核發者控制之下，並依信任邊界隔離簽章憑證。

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

請使用內建的[共用工作階段預設組態](../titan/modules/shared-session.md)，並提供由應用程式擁有的 `sessionAuthority(sessionId, userId)` 配接器。擁有者會直接讀取其資料庫；其他後端則呼叫受保護的 `SessionAuthority` 服務。請在單一工作區套件中共用啟動接線（bootstrap wiring），同時將原則定義保留在瀏覽器安全的 Access 層中。

登錄檔相容模式支援 `sessionRedis` 與 `sessionLookup`，但絕不會自動還原快取項目。快取還原與撤銷必須共用一套序列化協定。Redis 快取命中並不能證明較新的資料庫撤銷或權限編輯已完成傳播。

## 不需重複原則引擎的應用程式授權 {#application-authority-without-duplicate-policy-engines}

請將三項職責分開：

- **Access** 負責評估權限鍵、系統角色階層與工作階段原則。
- **Titan / Titan Auth** 負責驗證憑證、解析目前權限、隔離呼叫上下文，並強制執行傳輸層／方法準入控制。
- **應用程式**擁有其帳號、指派與資源紀錄。其標準配接器會讀取一致的資料庫快照並使用共用述詞（predicates）；CLI 與瀏覽器控制項會使用此權限資訊。

可重複使用的應用程式權限角色應該參照定義，而不是將其授權複製到每個帳號中。請將系統位階與這類定義分開：重新命名自訂角色絕不能建立出服務身份或管理員層級。對適用的授權取聯集，但必須要求滿足**所有**適用的工作階段原則。若缺少已指派的定義，必須拒絕存取，而不能默默移除限制。

將敏感的指派變更與目前的執行者（actor）、目標及角色定義進行序列化。在同一個 [Titan 資料庫交易](../titan/modules/database.mdx)中驗證委派上限並提交稽核紀錄。表單應該攜帶其編輯的版本或指派內容，使並行變更回傳衝突，而不是覆蓋另一位管理員的工作。

重新整理權杖（refresh-token）輪替、工作階段延長與存取權杖（access-token）核發也應放在同一個交易中。簽章或權限存放區失敗時，必須保留所提供的重新整理憑證。儲存庫（Repositories）會加入 Titan 的交易上下文，並由 Titan 將交易／儲存點（savepoint）行為委派給 Kysera；儲存庫絕不能在操作內部啟動獨立交易。請在提交後更新相容性快取，並避免讓快取參與授權決策。

這些是應用程式整合需求。共用工作階段預設組態不會建立應用程式的角色指派結構描述（schema）、重新整理權杖存放區或編輯器。

## 啟用授權更新 {#activate-an-authorization-update}

請將控制器、常駐執行擁有者與應用程式執行時期視為獨立的產物（artifacts）。成功的後端交接會更新控制器，但不會替換擁有者或應用程式已載入的程式碼。在宣告安全性部署完成前，請先檢查每一個產物。重新啟動擁有者需要應用程式維護時段；切勿因為 `handoffSupported` 就推論擁有者可以無暫停升級。

對於共用工作階段授權服務，請先套用相容的新增結構描述變更，再更新授權服務、其取用端與帳號管理 UI。請明確設定授權服務端點。為同時連線的 Netron 用戶端指定唯一的路由身份；共用的診斷標籤並非身份。啟動產物之前，請先驗證其啟動配接器與應用程式解析到的是同一個 Titan 執行時期。

將 `omnitron access show --json` 與 Console **Access** 進行比對，但須留意兩者的身份差異：僅限擁有者的本機 socket 會授予本機管理員權限，而瀏覽器則具備已登入帳號的角色。請透過真實的權杖傳輸層驗證 viewer 與 operator，包括直接呼叫遭拒絕的方法。單純隱藏導覽項目並非權限檢查。在連線狀態下變更測試帳號的角色並驗證工作階段撤銷；檢查完成後請移除該暫時帳號及其工作階段。

在程式碼復原期間保留新增的欄位。一旦使用了新的權限指派或工作階段限制，即使較舊的產物能夠讀取該結構描述，會忽略這些設定的舊產物也不是安全的復原目標。還原前請同時檢查資料相容性與授權語意。

## 權杖快取 {#token-cache}

共用工作階段預設組態與 Omnitron 背景服務會停用驗證結果快取。簽章驗證可以獨立快取。Netron 會在每次呼叫前重新驗證持續性的權杖支持對等端，因此即時的角色變更無需重新連線即可觸及方法閘道。當其他應用程式明確啟用快取時，逾期時間也會限制快取結果的有效範圍。

權限存放區失敗時仍會維持回傳 503，而不會允許使用過期的授權。進行中的操作會保留其獲准進入時的上下文；關鍵的異動操作還必須額外使用交易層級的擁有權與權限檢查。

## 透過 `cnf.fp` 進行權杖繫結 {#token-binding-via-cnffp}

標準的 JWT 驗證有一個弱點：遭竊的短效權杖在到期前都仍然有效。**`cnf.fp` 會將 JWT 繫結到重新整理鏈（refresh chain）** — 若該鏈發生輪替或撤銷，即使尚未到期，JWT 也會立即失效。

運作方式如下：

1. 身份應用程式核發重新整理權杖，並記錄其 ID `rtid`。
2. 鑄造存取 JWT 時，將 `cnf.fp = HMAC(secret, rtid)` 寫入 JWT 聲明中。
3. 每個後端在驗證簽章與工作階段後，還會執行以下步驟：
   a. 從標準權限快照中查詢該工作階段**目前啟用中**的重新整理權杖 ID。
   b. 計算 `HMAC(secret, currentRtid)`。
   c. 若 `cnf.fp` 不相符 → 回傳 401 拒絕存取。

結果：只要重新整理鏈發生輪替（使用者在其他地方登入）或遭到撤銷（使用者變更密碼），JWT 就會立即失效，無需等待 `exp` 到期。

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

HMAC 密鑰依慣例與 JWT 簽章金鑰相同 — 由 `kid` 機制統一處理單一輪替介面。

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

重新整理權杖為**單次使用** — 使用 `rtid_N` 會使其失效並產生 `rtid_N+1`。重複使用舊的重新整理權杖是權杖遭竊的強烈訊號。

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

核發時，在 JWT 標頭中設定 `kid: 'k2025-04'`。驗證端會依 `kid` 挑選相符的金鑰。輪替步驟如下：

1. 在新的 `kid` 下新增金鑰。
2. 開始使用新的 `kid` 進行簽章（全面協調部署）。
3. 等待所有舊金鑰權杖到期（`exp`）。
4. 從 `verificationKeys` 中移除舊金鑰。

零停機時間，也不會強制登出使用者。

## RLS 上下文傳遞 {#rls-context-propagation}

Netron 驗證管理員會在呼叫中繼資料（metadata）中填入 `authContext`；**呼叫包裝函式**會將其對應到 kysera 的 RLS 範圍中，使 Postgres 原則能看見正確的工作階段變數。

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

已驗證的呼叫會在呼叫期間安裝其 RLS 上下文。設定了 Kysera RLS 外掛的儲存庫會讀取該上下文。此包裝函式會將沒有驗證上下文的呼叫直接傳遞至應用程式的公開方法與資料庫原則。

:::note{title="單一包裝函式，兩處套用位置"}
`transport/http/server.ts` 會依每個請求套用該包裝函式。每種 socket 傳輸層 — WebSocket、TCP、Unix — 都會透過 `remote-peer.ts` 進行分派，並在 `CALL` 分支上依每次呼叫套用該包裝函式，同時建構相同形狀的中繼資料對應表，因此針對 HTTP 撰寫的包裝函式無需修改即可運作。

直到最近原本都只有 HTTP 這一半的實作，導致透過 WebSocket 送達的呼叫在執行時**沒有 RLS 上下文**。這類失敗採行的是失敗關閉（fail-closed）而非失敗開放 — kysera 會給 `SELECT` 一個不可能成立的述詞，並讓 `UPDATE` / `DELETE` 無法影響任何資料列 — 因此在介面上表現為單純空白的即時頁面，這也是問題持續了一段時間的原因：錯誤的結果看起來像是沒有資料，而不是發生錯誤。
:::

## 終端使用者 RBAC 的角色階層模式 {#role-hierarchy-patterns-for-end-user-rbac}

針對你應用程式自身的角色系統（與上述操作人員角色分開），請宣告階層並交由程式庫函式處理優先順序：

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

集中式階層 = 不再需要針對個別功能進行臨時檢查。分層可見性（搜尋結果、個人檔案檢視）與分層審查（誰可以停權誰）皆可由這些基礎元件組合而成。

## 匿名與服務對服務端點 {#anonymous-and-service-to-service-endpoints}

每個方法有三種驗證形式：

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

master 對節點的路徑實作於 `cluster/mesh-link.ts` 與 `cluster/slave-connector.ts`。它會透過節點已註冊的 SSH 連線取得該節點的簽章密鑰，簽發帶有簽發者 `omnitron` 與角色 `service_role` 的 HS256 JWT（預設有效期限為 5 分鐘），然後驗證持續連線的對等端（persistent peer）。每個 RPC 都必須明確允許該身分。`CONTROL_PLANE_ROLES` 與 `CONTROL_PLANE_READ_ROLES` 讓這項區分可重複使用。

機器身分位於人類角色階層之外，不會授與帳號管理權限或互動式 SSH。切勿建立具有 `service_role` 的人類帳號、將 Console 工作階段重複用於機器憑證，或從角色等級推斷機器存取權限。

## API 金鑰模式（適用於無頭整合） {#api-key-pattern-for-headless-integrations}

適用於不應透過互動式登入的 CI 代理程式、合作夥伴整合或腳本化用戶端：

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

接著在你的驗證管理員中，同時接受 JWT 或 API 金鑰：

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

API 金鑰會攜帶各自的權限範圍（scope）清單——比 JWT 角色更窄——因此即使金鑰外洩，也只會開啟你明確授與它的權限。

## TOTP / WebAuthn 第二驗證因素 {#totp--webauthn-second-factor}

針對人類使用者（特別是管理員），在登入時要求第二驗證因素：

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

WebAuthn / 通行金鑰（passkey）的安全性更強；流程結構相同。

Console 目前沒有 MFA 註冊或驗證流程。所儲存的 `totpEnabled` / `pgpEnabled` 欄位並未實作該流程。`requiresMfa` 也不是受強制執行的 Titan RPC 選項。未來的第二驗證因素關卡必須在伺服器端驗證證明、將其繫結至目前的工作階段，並在共用的授權路徑中強制執行，之後 UI 才能對外提供此功能。

## 以安裝擁有者身分復原已配對的帳號 {#installation-owner-recovery}

*通訊協定 v1（Omnitron 0.4.17+）。* 預先註冊的安裝擁有者在失去應用程式存取權限後，可以更換參與應用程式中已配對帳號的密碼。與一般密碼變更不同，僅憑背景服務（daemon）角色或本機 Unix socket 無法建立此身分。

### 啟用安裝環境配置 {#commissioning-owner-recovery}

1. **建立擁有者通行金鑰：** 在 Console 的 HTTPS 來源開啟 `/auth/owner-recovery/enroll`，建立可驗證使用者的 ES256 通行金鑰，並匯出 `id`、`publicKey`（SPKI PEM）與 `userHandle`。將離線 Ed25519 啟用簽署金鑰（commissioning key）保留在佈建主機上。
2. **離線簽署資訊清單：** 設定不可變的安裝／擁有者／主體 ID、正整數世代編號、精確的 HTTPS 來源、控制器與接收端公鑰、匯出的通行金鑰描述元，以及 `enrollmentTokenHash`（私下交給擁有者的隨機 32 位元組 base64url 註冊權杖之小寫 SHA-256 雜湊）：

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **佈建獨立的雙重儲存體：** 在各自獨立、具備獨立備份／還原原則的 `0700` 目錄中，建立兩個由背景服務擁有的空 `0600` 一般檔案（`databasePath` 與 `continuityPath`）。SQLite 會跨這兩個檔案使用回滾超級日誌（rollback super-journal）來偵測單一儲存體的快照回滾。
4. **設定控制器：** 寫入一個由背景服務擁有的 `0600` 授權 JSON 檔案，內容包含 `commissioningPublicKey`、`signingPrivateKey`（PKCS#8 PEM）、`databasePath`、`continuityPath` 與 `commission`（已簽署的資訊清單），並在 master 的 `~/.omnitron/config.json` 中設定 `ownerRecovery.authorityFile`。Slave 節點永遠不會公開此授權服務。
5. **在仍處於登入狀態時進行配對：** 擁有者從目前作用中的應用程式工作階段發起配對，於 Console 提交註冊權杖並驗證通行金鑰。`OmnitronOwnerRecovery.enroll` 會一次性傳回 **8 組單次使用的 128 位元離線復原碼**——請將其與驗證器分開保管。授權機構會將待審查項目上限限制為 `64` 筆，並限制每 5 分鐘最多嘗試 `8` 次離線復原碼。

### 五步驟執行時期復原通訊協定 {#owner-recovery-runtime-protocol}

1. **開始（Begin）：** 應用程式後端透過已驗證的 Netron 呼叫 `OmnitronOwnerRecovery@1.0.0.begin`，將意圖摘要與 5 分鐘期限繫結至一個會過期的私密瀏覽器工作階段。
2. **核准（Approve）：** 在控制器已註冊的 HTTPS 來源（`/auth/owner-recovery`）上，擁有者驗證 WebAuthn 斷言並向 `approve` 提交一組離線復原碼，以不可分割（atomic）的方式消耗該組復原碼並取得主體鎖定。
3. **返回（Return）：** 控制器僅向通過驗證的瀏覽器核發一個短效、單次使用的接續憑證（continuation），由該瀏覽器攜帶同瀏覽器工作階段檢查回傳至應用程式已註冊的 HTTPS 回呼端點。
4. **領取並套用（Claim & apply）：** 擁有者在應用程式來源輸入新密碼；應用程式呼叫 `claim` 取得網域隔離（domain-separated）的授權憑證，並執行 `ApplicationOwnerRecovery@1.replaceOwnPassword`，在單一交易內完成密碼驗證器更新、工作階段撤銷紀元（revocation epoch）推進以及已簽署收據的寫入。
5. **確認／協調（Acknowledge / reconcile）：** 應用程式將已簽署的收據傳送至 `acknowledge`。若在 `claim` 之後回應遺失，各複本會透過 `status`、`receipt` 與 `fence` 進行狀態協調（`cancel` 僅會關閉尚未領取的操作；僅憑操作 ID 重試無法重新核發授權）。

[應用程式整合](../titan/modules/auth.mdx#owner-recovery-protocol) · [啟用配置與復原通訊協定](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## WebSockets 中的驗證 {#auth-in-websockets}

WS 驗證僅會在**升級請求（upgrade request）**時執行驗證：

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

升級完成後，Netron 會私密保留憑證，並在每次呼叫前重新驗證其授權狀態。變更後的角色會生效於方法閘道；已撤銷或已過期的憑證會遭到拒絕。驗證憑證永遠不會暴露在序列化後的上下文中。

在 Socket 開啟期間進行權杖輪替時：用戶端會收到 `token.expiring-soon` 推播通知、透過 HTTP 重新整理權杖，然後重新連線 WS。應用程式也可以使用明確啟用的驗證任務；僅使用 HTTP Cookie 的應用程式則應保留既有的權杖更新流程。

## 私密執行時期儲存體 {#private-runtime-storage}

在 POSIX 系統上，執行時期目錄會封存為 `0700` 權限，而狀態、備份與日誌檔案則封存為 `0600` 權限。封存程序會在不跟隨末端符號連結的情況下開啟目標、檢查其類型與擁有者、變更該已開啟檔案的權限並驗證結果。共用的硬連結檔案與不相容的擁有者會遭到拒絕。權限變更失敗會視為操作失敗，而非產生一個不安全的成功備份。

主要檔案必須存在。允許缺少選用的 SQLite `-wal`／`-shm` 伴隨檔案；其他存取錯誤則會向上傳遞。切勿使用符號連結替代私密執行時期檔案。這些檢查專屬於 POSIX 系統；Windows 部署需要同等的「僅限擁有者」ACL 原則。這些檢查並不會將可寫入的父目錄變成能夠抵禦本機特權程序的沙箱。

## 稽核日誌 {#audit-logging}

背景服務透過 `AuditService` 儲存控制平面事件。目前的傳輸欄位為 `action`、`resourceType`、`resourceId` 與 `details`；操作者身分來自請求上下文。可透過 Console 的 **Audit** 頁面或 `omnitron audit` 檢視事件。

帳號建立、角色變更與工作階段撤銷會在與資料異動相同的 PostgreSQL 交易中寫入稽核記錄；若稽核寫入失敗，整個交易將會回滾。互動式 SSH 在變更主機信任狀態或開啟工作階段之前，必須先成功寫入稽核記錄；生命週期結束時的記錄則採盡力而為（best-effort）模式。許多較舊的操作路徑仍採用盡力而為的稽核方式以維持可用性。這些保證各不相同，不應被描述為全面採用的故障關閉（fail-closed）稽核原則。

新版的帳號／終端機稽核詳細資料已排除權杖、密碼、SSH 金鑰、指令與終端機完整紀錄。資料庫稽核軌跡並非具備防竄改能力的外部封存；需要此特性的部署環境應另行配置受獨立控制的稽核接收端（audit sink）。

## 反模式 {#anti-patterns}

- **自訂 HTTP 路由的驗證檢查弱於 RPC 介面。** 請務必從兩條路徑呼叫相同的存取述詞（`assertAccess`、`requireRole`）。
- **將權杖放在 URL 中。** 權杖會出現在代理伺服器日誌、瀏覽器歷史紀錄與 referer 標頭中。請一律使用 `Authorization: Bearer`。
- **高價值操作缺少 `cnf.fp`。** 15 分鐘有效期的 JWT 適合讀取型 API；但對於破壞性操作，建議優先使用權杖繫結（token-binding），使輪替後舊權杖立即失效。
- **對「內部」服務跳過 RLS。** 內部呼叫端會攜帶各自的 AuthContext；即使是身分識別應用程式自身的查詢，也能透過 RLS 獲得縱深防禦的保障。
- **沒有權限範圍的 API 金鑰。** 缺乏權限範圍（scope）的 API 金鑰等同於變相的全權憑證。請務必強制要求權限範圍清單。
- **所有用途共用一把金鑰。** 應為每個整合各自獨立建立金鑰，以便能以細粒度進行輪替或撤銷。
- **在日誌中記錄權杖。** 即使在除錯（debug）層級，出現在日誌中的 JWT 也會讓任何具備日誌存取權限的人員冒充使用者。失敗時請只記錄 `kid` 與 `code`，切勿記錄完整權杖。
- **在會變更狀態的端點使用 `allowAnonymous: true`。** 請明確區分；唯讀的自動探索端點可以匿名，但任何會寫入狀態的操作都應要求驗證。

## 延伸閱讀 {#see-also}

- [Daemon／驗證流程](./daemon.md#auth-flow) — 背景服務自身的驗證機制
- [Console 存取管理](./access.md) — 帳號管理與有效權限
- [SSH 工作區](./terminal.md) — 釘選的終端機與擁有權
- [服務參考](./services-reference.md) — `OmnitronAuth`、`OmnitronAccess` 與終端機方法
- [最佳實踐／跨應用程式共用驗證](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — JWT 模組參考
- [`titan-database`](../titan/modules/database.mdx) — RLS 外掛程式
