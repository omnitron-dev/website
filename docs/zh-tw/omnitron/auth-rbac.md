---
sidebar_position: 14
id: "zh-tw/omnitron/auth-rbac"
slug: "/zh-tw/docs/omnitron/auth-rbac"
title: "身分驗證與 RBAC"
description: "身分驗證、工作階段、JWT、RBAC 角色與 RLS 上下文傳播。"
locale: "zh-tw"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "9dd26c1a9e7b96ec"
---

# 身分驗證與 RBAC {#auth-rbac}

:::info
本頁涵蓋**操作員導向**的驗證介面
（CLI、Webapp、MCP、服務對服務）。若需了解與框架無關的
授權原語（權限語法、個別使用者覆寫、ABAC 條件、RLS 橋接、稽核軌跡），
請參閱[身分驗證與授權](../auth/index.md)。
:::

Omnitron 會在控制平面上驗證人類操作員與機器身分的憑證。[Console 存取](./access.md)說明了 Webapp 與 CLI 共用的已實作帳號管理流程。以下關於終端使用者身分的範例屬於應用程式整合模式，並非額外的 Console 登入方式。

## 三種身分介面 {#three-identity-surfaces}

| 介面 | 信任來源 | 驗證流程 |
| ------- | ------------ | --------- |
| 本機 CLI | 作業系統層級檔案權限（Unix socket `0o600`） | 隱含管理員身分 — 不需要 JWT |
| Webapp / 遠端 CLI | 由 `OmnitronAuth.signIn` 核發的 JWT | 權杖支援的對等端；每次呼叫皆會檢查目前權限 |
| 服務對服務（叢集、機群、同步） | 透過已註冊 SSH 連線取得的節點專屬簽章密鑰 | 已驗證對等端上的短效期 `service_role` JWT |

您生態系中的應用程式會新增**第四種**介面 — 終端使用者向您的其中一個應用程式進行身分驗證。建議的模式（正式環境參考實作所採用）如下：

| 您的介面 | 信任來源 | 驗證流程 |
| ------------ | ------------ | --------- |
| 終端使用者 HTTP / WS 呼叫 | 由*您的*身分應用程式核發的 JWT | 扇出架構中的每個應用程式皆驗證同一份 JWT |

## 三種 RBAC 角色 {#three-rbac-roles}

| 角色 | 繼承自 | 可執行操作 |
| ---- | -------- | ---------------- |
| `viewer` | — | 唯讀：list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer 權限加上生命週期操作：start / stop / restart / reload / scale |
| `admin` | `operator`、`viewer` | Operator 權限加上任意執行、SSH、自動化、shutdown / reloadConfig / secrets / setMetricsEnabled |

複寫擷取與發件匣確認需要管理員或服務權限。操作員可檢視診斷資訊，但無法偽造持久化證據或釋出佇列中的紀錄。

方法會透過 `VIEWER_ROLES`、`OPERATOR_ROLES` 與 `ADMIN_ROLES` 宣告明確的角色清單。`@omnitron-dev/access/roles` 中的共用階層架構也支援在帳號與終端邊界進行即時主體檢查。未知角色不會獲得任何隱含授權。

Master 上的人類權杖驗證會從 PostgreSQL 讀取目前帳號的角色。舊的 JWT 角色聲明無法保留已被降級的角色。`OmnitronAccess.describe()` 會從執行中服務的裝飾器與 Titan 授權規則推導出 UI 目錄。請參閱[撤銷行為](./access.md#change-roles-and-revoke-sessions)。

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: CONTROL_PLANE_READ_ROLES } }) // ['admin','operator','viewer','service_role']
async list(): Promise<ProcessInfoDto[]> { /* ... */ }

@Public({ auth: { roles: OPERATOR_ROLES } }) // ['admin','operator']
async startApp(...) { /* ... */ }

@Public({ auth: { roles: ADMIN_ROLES } })    // ['admin']
async shutdown(...) { /* ... */ }

@Public({ auth: { allowAnonymous: true } })  // no token required
async ping() { /* ... */ }
```

→ 完整的方法對照角色表請參閱 [Daemon / RPC 介面](./daemon.md#rpc-surface--omnitrondaemon-service)。

## 跨扇出應用程式的共用 JWT {#shared-jwt-across-fan-out-apps}

由單一身分擁有者核發使用者權杖；每個後端會驗證其簽章，並向該擁有者查詢目前的工作階段與授權。單靠簽章有效並不足以確立目前權限。請將人類與服務憑證置於明確的簽發者控制之下，並依信任邊界隔離簽章憑證。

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

請使用隨附的 [shared-session 預設集](../titan/modules/shared-session.md)，並提供由應用程式擁有的 `sessionAuthority(sessionId, userId)` 配接器。擁有者會直接讀取其資料庫；其他後端則會呼叫受保護的 `SessionAuthority` 服務。請在單一工作區套件中共用啟動連線設定，同時將原則定義保留在瀏覽器安全的 Access 層。

登錄檔相容模式支援 `sessionRedis` 與 `sessionLookup`，但絕不會自動還原快取項目。快取還原與撤銷必須共用相同的序列化協定。Redis 命中並不能證明較新的資料庫撤銷或權限編輯已完成傳播。

## 無重複原則引擎的應用程式權限管理 {#application-authority-without-duplicate-policy-engines}

請將三項職責保持分離：

- **Access** 負責評估權限鍵、系統角色階層與工作階段原則。
- **Titan / Titan Auth** 負責驗證憑證、解析目前權限、隔離呼叫上下文，並強制執行傳輸／方法准入。
- **應用程式**擁有其帳號、指派與資源紀錄。其標準配接器會讀取一致的資料庫快照並使用共用述詞；CLI 與瀏覽器控制項皆取用此權限來源。

可重複使用的應用程式權限角色應參照定義，而非將其授權複製到每個帳號中。請將系統等級與這類定義分開：重新命名自訂角色絕不應建立出服務身分或管理階層。聯集所有適用的授權，但必須符合**所有**適用的工作階段原則。若缺少已指派的定義，必須拒絕存取，而非靜默移除限制。

請將敏感的指派變更與目前的操作者、目標及角色定義進行序列化。驗證委派上限，並在同一個 [Titan 資料庫交易](../titan/modules/database.mdx)中提交稽核紀錄。表單應攜帶其所編輯的版本或指派狀態，使並行變更回傳衝突，而非覆寫另一位管理員的作業。

重新整理權杖輪替、工作階段延長與存取權杖核發同樣屬於單一交易的一部分。簽章或權限存放區失敗時，必須保留所呈現的重新整理憑證。Repository 會加入 Titan 的交易上下文，由 Titan 將交易／儲存點行為委派給 Kysera；它們絕不可在操作內部啟動獨立交易。請在提交後更新相容性快取，並使其完全不參與授權決策。

以上皆為應用程式整合需求。shared-session 預設集不會建立應用程式的角色指派結構描述、重新整理權杖存放區或編輯器。

## 啟用授權更新 {#activate-an-authorization-update}

請將控制器、常駐執行擁有者與應用程式執行時期視為獨立的產物。成功的後端交接只會更新控制器，並不會取代執行擁有者或應用程式已載入的程式碼。在宣告安全性推出完成前，請逐一檢查各項產物。重新啟動執行擁有者需要應用程式維護時段；切勿從 `handoffSupported` 推斷執行擁有者可無中斷升級。

針對共用的工作階段權限來源，請先套用相容的累加式結構描述變更，接著再更新權限來源、其取用端以及帳號管理 UI。請明確設定權限來源端點。為同時連線的 Netron 用戶端指定唯一的路由身分；共用的診斷標籤並非身分識別。啟動任何產物前，請確認其啟動配接器與應用程式解析的是同一個 Titan 執行時期。

請將 `omnitron access show --json` 的輸出與 Console 的 **Access** 進行比對，但須考量兩者的身分差異：僅限執行擁有者的本機 socket 會授予本機管理員權限，而瀏覽器則具有已登入帳號的角色。請透過真實的權杖傳輸路徑驗證 viewer 與 operator，包含直接呼叫遭拒絕的方法。僅隱藏導覽項目並非權限檢查。請在連線狀態下變更測試帳號的角色並驗證工作階段撤銷；檢查完成後請移除該暫時帳號及其工作階段。

在程式碼回滾期間請保留累加式欄位。一旦使用了新的權限指派或工作階段限制，即使舊版產物能夠讀取該結構描述，忽略這些設定的舊版產物仍不是安全的回滾目標。還原前請同時檢查資料相容性與授權語意。

## 權杖快取 {#token-cache}

shared-session 預設集與 Omnitron daemon 會停用驗證結果快取。簽章驗證可獨立進行快取。Netron 會在每次呼叫前重新驗證持續連線的權杖支援對等端，因此即時的角色變更無需重新連線即可觸及方法閘道。當其他應用程式明確啟用快取時，過期時間亦會限制快取結果的有效範圍。

權限存放區失敗時一律維持回傳 503，不允許使用過期的授權資料。進行中的操作會保留其准入當時的上下文；關鍵的異動操作必須額外在交易層級進行擁有權與權限檢查。

## 透過 `cnf.fp` 進行權杖繫結 {#token-binding-via-cnffp}

標準 JWT 驗證有一個弱點：遭竊的短效期權杖在過期前依然有效。**`cnf.fp` 會將 JWT 繫結至重新整理鏈** — 一旦該鏈輪替或撤銷，即使尚未過期，JWT 也會立即失效。

運作方式如下：

1. 身分應用程式核發重新整理權杖，並記錄其 ID `rtid`。
2. 鑄造存取 JWT 時，將 `cnf.fp = HMAC(secret, rtid)` 寫入 JWT 聲明中。
3. 每個後端在驗證簽章與工作階段後，還會執行以下步驟：
   a. 從標準權限快照中查詢該工作階段**目前作用中**的重新整理權杖 ID。
   b. 計算 `HMAC(secret, currentRtid)`。
   c. 若 `cnf.fp` 不相符 → 回傳 401 拒絕存取。

結果：若重新整理鏈發生輪替（使用者於他處登入）或遭撤銷（使用者變更密碼），JWT 會立即停止運作，無需等待 `exp`。

```typescript
import { createSharedSessionAuthManager } from '@omnitron-dev/titan-auth/preset/shared-session';

const authManager = createSharedSessionAuthManager({
  logger,
  jwtService,
  sessionAuthority,
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

按照慣例，HMAC 密鑰與 JWT 簽章金鑰相同 — 屬於由 `kid` 機制處理的單一輪替介面。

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

## 多金鑰 JWT 驗證（無停機輪替） {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';

TitanAuthModule.forRoot({
  algorithm: 'HS256',
  jwtSecret: 'current-key',                  // legacy / fallback
  verificationKeys: {
    'k2025-01': 'older-key-still-valid',
    'k2025-04': 'current-key',
    'k2025-07': 'next-key',
  },
});
```

核發時，在 JWT 標頭中設定 `kid: 'k2025-04'`。驗證器會依據 `kid` 挑選相符的金鑰。輪替步驟如下：

1. 以新的 `kid` 新增金鑰。
2. 開始使用新的 `kid` 進行簽章（全系統同步部署）。
3. 等待所有舊金鑰核發的權杖過期（`exp`）。
4. 從 `verificationKeys` 移除舊金鑰。

零停機時間，零強制登出。

## RLS 上下文傳播 {#rls-context-propagation}

Netron 驗證管理員會在呼叫中繼資料中填入 `authContext`；**呼叫包裝器**會將其對應為 kysera RLS 範圍，讓 Postgres 原則能夠看到正確的工作階段變數。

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

經過驗證的呼叫會在呼叫期間內安裝其 RLS 上下文。設定了 Kysera RLS 外掛程式的 Repository 會讀取該上下文。此包裝器會將沒有驗證上下文的呼叫直接放行至應用程式的公開方法與資料庫原則。

:::note{title="一個包裝器，兩處套用"}
`transport/http/server.ts` 會針對每個請求套用該包裝器。所有 socket 傳輸 — WebSocket、TCP、Unix — 皆透過 `remote-peer.ts` 分派，該檔案會在 `CALL` 分支上針對每次呼叫套用包裝器，並建置相同形狀的中繼資料對應表，因此針對 HTTP 撰寫的包裝器無需修改即可運作。

直到最近，系統還只有 HTTP 這一半的實作，導致透過 WebSocket 傳入的呼叫在執行時**沒有 RLS 上下文**。該情況會以預設關閉而非預設開放的方式處理 — kysera 會為 `SELECT` 提供一個永不成立的述詞，並讓 `UPDATE` / `DELETE` 不影響任何資料列 — 因此在表象上只是一個單純空白的即時頁面，這也是它一直未被發現的原因：錯誤的結果看起來像是沒有資料，而非發生錯誤。
:::

## 終端使用者 RBAC 的角色階層模式 {#role-hierarchy-patterns-for-end-user-rbac}

針對您應用程式自身的權限角色系統（與上述操作員角色分開），請宣告階層架構並交由程式庫函式處理優先順序：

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

集中式階層 = 不再需要針對個別功能撰寫臨時檢查邏輯。分層可見度（搜尋結果、個人檔案檢視）與分層管理權限（誰能停權誰）皆可透過這些原語組合而成。

## 匿名與服務對服務端點 {#anonymous-and-service-to-service-endpoints}

每個方法有三種驗證形態：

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

Master 對節點的路徑實作於 `cluster/mesh-link.ts` 與 `cluster/slave-connector.ts`。它會透過節點已註冊的 SSH 連線取得該節點的簽章密鑰，簽發一個發行者為 `omnitron`、角色為 `service_role`（預設有效期限為 5 分鐘）的 HS256 JWT，然後驗證該持久對等端（persistent peer）。每個 RPC 都必須明確允許該身分。`CONTROL_PLANE_ROLES` 與 `CONTROL_PLANE_READ_ROLES` 讓這種區分得以重複使用。

機器身分位於人類角色階層之外，不會授予帳號管理或互動式 SSH 權限。請勿使用 `service_role` 建立人類帳號、將 Console 工作階段重複用作機器憑證，或從角色位階推斷機器存取權。

## API 金鑰模式（適用於無頭整合） {#api-key-pattern-for-headless-integrations}

對於不應經過互動式登入的 CI 代理程式、合作夥伴整合或腳本化用戶端：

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

API 金鑰帶有自己的權限範圍清單——比 JWT 角色更窄——因此即使金鑰外洩，也只會開啟你所授予的存取權限。

## TOTP / WebAuthn 第二因素驗證 {#totp--webauthn-second-factor}

對於人類使用者（尤其是管理員），在登入時要求第二因素驗證：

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

WebAuthn / 密碼金鑰（passkeys）的安全性更強；流程形態相同。

Console 目前沒有 MFA 註冊或驗證流程。已儲存的 `totpEnabled` / `pgpEnabled` 欄位並未實作該流程。`requiresMfa` 也並非強制執行的 Titan RPC 選項。未來的第二因素閘道必須在伺服器端驗證證明、將其繫結至目前的工作階段，並在共用的授權路徑中強制執行後，UI 才能對外顯示此功能。

## 以安裝擁有者身分復原已配對帳號 {#installation-owner-recovery}

*通訊協定 v1（Omnitron 0.4.17 以上版本）。* 預先註冊的安裝擁有者在遺失應用程式存取權後，可以替換參與應用程式中已配對帳號的密碼。與一般密碼變更不同，僅憑 daemon 角色或本機 Unix socket 無法建立此身分。

### 啟用安裝配置 {#commissioning-owner-recovery}

1. **建立擁有者密碼金鑰（passkey）：** 在 Console 的 HTTPS 來源開啟 `/auth/owner-recovery/enroll`，建立一個需使用者驗證的 ES256 密碼金鑰，並匯出 `id`、`publicKey`（SPKI PEM）與 `userHandle`。將離線的 Ed25519 交付金鑰保留在佈建主機上。
2. **離線簽署資訊清單：** 設定不可變的安裝／擁有者／主體 ID、正整數世代編號、精確的 HTTPS 來源、控制器與接收者公鑰、匯出的密碼金鑰描述子，以及 `enrollmentTokenHash`（私下交給擁有者的隨機 32 位元組 base64url 註冊權杖之小寫 SHA-256 雜湊值）：

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **佈建獨立的雙重儲存體：** 在各自擁有獨立備份／還原原則的不同 `0700` 目錄中，建立兩個由 daemon 擁有的空白 `0600` 一般檔案（`databasePath` 與 `continuityPath`）。SQLite 會跨這兩個檔案使用回滾超級日誌，以偵測單一儲存體的快照回滾。
4. **設定控制器：** 撰寫一個由 daemon 擁有的 `0600` 授權 JSON 檔案，其中包含 `commissioningPublicKey`、`signingPrivateKey`（PKCS#8 PEM）、`databasePath`、`continuityPath` 與 `commission`（已簽署的資訊清單），並在 master 的 `~/.omnitron/config.json` 中設定 `ownerRecovery.authorityFile`。Slave 節點絕不公開授權服務。
5. **在仍處於登入狀態時進行配對：** 擁有者從其作用中的應用程式工作階段發起配對、在 Console 上提交註冊權杖並驗證密碼金鑰。`OmnitronOwnerRecovery.enroll` 會一次性傳回 **8 組單次使用的 128 位元離線復原碼**——請將其與驗證器分開存放。授權服務會將待審核項目上限限制為 `64`，並將離線復原碼的嘗試次數限制為每 5 分鐘 `8` 次。

### 五步驟執行時期復原通訊協定 {#owner-recovery-runtime-protocol}

1. **開始：** 應用程式後端透過已驗證的 Netron 呼叫 `OmnitronOwnerRecovery@1.0.0.begin`，將意圖摘要與 5 分鐘截止時間繫結至一個會過期的私人瀏覽器工作階段。
2. **核准：** 在控制器已註冊的 HTTPS 來源（`/auth/owner-recovery`）上，擁有者驗證 WebAuthn 斷言並提交一組離線復原碼給 `approve`，以不可分割的方式消耗該復原碼並取得主體鎖定。
3. **返回：** 控制器僅向通過證明的瀏覽器發放一個短效期、單次使用的接續憑證，該瀏覽器隨後會帶著同瀏覽器工作階段檢查回傳至應用程式已註冊的 HTTPS 回呼。
4. **領取並套用：** 擁有者在應用程式來源輸入新密碼；應用程式呼叫 `claim` 以取得網域隔離的授權，並執行 `ApplicationOwnerRecovery@1.replaceOwnPassword`，在單一交易中更新密碼驗證器、推進工作階段撤銷紀元並寫入已簽署的收據。
5. **確認／核對：** 應用程式將已簽署的收據傳送至 `OmnitronOwnerRecovery.acknowledge`。如果在 `claim` 之後回覆遺失，`OmnitronOwnerRecovery.status` 與 `cancel` 會傳回已簽署的 `receipt-query` / `fence` 授權，讓應用程式對自己的 `ApplicationOwnerRecovery@1` 服務執行（`cancel` 只會關閉尚未領取的操作；重試無法僅憑操作 ID 重新核發授權）。

[應用程式整合](../titan/modules/auth.mdx#owner-recovery-protocol) · [啟用與復原通訊協定](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## WebSocket 中的驗證 {#auth-in-websockets}

WS 驗證僅在**升級請求**時進行驗證：

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

升級完成後，Netron 會私下保留憑證，並在每次呼叫前重新驗證其授權。變更後的角色會套用至方法閘道；已撤銷或過期的憑證會遭到拒絕。驗證憑證絕不會暴露在序列化的上下文中。

當 Socket 開啟期間需要輪替權杖時：用戶端會收到 `token.expiring-soon` 推播通知，透過 HTTP 重新整理權杖，然後重新連線 WS。應用程式也可以使用明確啟用的驗證任務；僅使用 HTTP Cookie 的應用程式應保留其既有的重新整理流程。

## 私人執行時期儲存空間 {#private-runtime-storage}

在 POSIX 系統上，執行時期目錄會密封為 `0700`，而狀態、備份與日誌檔案則密封為 `0600`。密封作業會在不跟隨末端符號連結的情況下開啟目標、檢查其類型與擁有者、變更該已開啟檔案的權限並驗證結果。系統會拒絕共用的硬連結檔案以及不相容的擁有者。權限變更失敗屬於操作失敗，而非視為成功但卻不安全的備份。

主檔案必須存在。允許缺少選用的 SQLite `-wal`/`-shm` 附屬檔案；其他存取錯誤則會向上傳遞。請勿使用符號連結來替代私人執行時期檔案。這些檢查是 POSIX 專屬的；Windows 部署需要同等的僅限擁有者存取之 ACL 原則。它們並不能將可寫入的父目錄轉變為能夠防禦本機高權限程序的沙箱。

## 稽核日誌 {#audit-logging}

Daemon 會透過 `AuditService` 儲存控制平面事件。目前的傳輸欄位為 `action`、`resourceType`、`resourceId` 與 `details`；操作者身分則來自請求上下文。你可以透過 Console 的 **Audit** 頁面或 `omnitron audit` 讀取事件。

帳號建立、角色變更與工作階段撤銷會在與資料異動相同的 PostgreSQL 交易中寫入其稽核資料列；若稽核寫入失敗，整個交易將會回滾。互動式 SSH 在變更主機信任或開啟工作階段前，必須先成功寫入稽核紀錄；生命週期完成階段則採盡力而為模式。許多較舊的操作路徑仍採用盡力而為的稽核方式以維持可用性。這些保證各不相同，不應將其描述為通用的失效關閉（fail-closed）稽核原則。

新的帳號／終端機稽核詳細資料已排除權杖、密碼、SSH 金鑰、指令與終端機文字紀錄。資料庫稽核軌跡並非防竄改的外部封存；需要此特性的部署環境必須另外配置獨立受控的稽核接收端。

## 反模式 {#anti-patterns}

- **自訂 HTTP 路由中的驗證檢查弱於 RPC 介面。** 請務必在兩條路徑中呼叫相同的存取述詞（`assertAccess`、`requireRole`）。
- **將權杖放在 URL 中。** 這會出現在代理伺服器日誌、瀏覽器歷史紀錄與 referer 標頭中。請務必使用 `Authorization: Bearer`。
- **高價值操作缺少 `cnf.fp`。** 15 分鐘效期的 JWT 適用於讀取類 API；但對於破壞性操作，建議優先採用權杖繫結（token-binding），以便在輪替時立即使其失效。
- **針對「內部」服務略過 RLS。** 內部呼叫端會攜帶自己的 AuthContext；即便是身分驗證應用程式自身的查詢，也能透過 RLS 獲得縱深防禦的好處。
- **沒有權限範圍的 API 金鑰。** 沒有權限範圍的 API 金鑰等同於變相的全權憑證。請務必強制要求設定權限範圍清單。
- **所有用途共用一把金鑰。** 請為每個整合各自建立獨立的金鑰，以便進行細粒度的輪替與撤銷。
- **將權杖寫入日誌。** 即使是在偵錯層級，日誌中的 JWT 也會讓任何有權讀取日誌的人冒充使用者。失敗時請僅記錄 `kid` + `code`，切勿記錄完整權杖。
- **在異動狀態的端點上設定 `allowAnonymous: true`。** 請明確區分；唯讀的自動探索允許匿名沒問題，但任何會寫入狀態的操作都應要求驗證。

## 延伸閱讀 {#see-also}

- [Daemon / 驗證流程](./daemon.md#auth-flow) — Daemon 自身的驗證機制
- [Console 存取控制](./access.md) — 帳號管理與有效權限
- [SSH 工作區](./terminal.md) — 釘選的終端機與擁有權
- [服務參考](./services-reference.md) — `OmnitronAuth`、`OmnitronAccess` 與終端機方法
- [最佳實務 / 跨應用程式共用驗證](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — JWT 模組參考
- [`titan-database`](../titan/modules/database.mdx) — RLS 外掛套件
