---
sidebar_position: 14
id: "zh-tw/omnitron/auth-rbac"
slug: "/zh-tw/docs/omnitron/auth-rbac"
title: "驗證與 RBAC"
description: "驗證、工作階段、JWT、RBAC 角色與 RLS 上下文傳播。"
locale: "zh-tw"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "9f4e583474f9634e"
---

# 驗證與 RBAC {#auth-rbac}

:::info
本頁涵蓋**面向操作者**的驗證介面（CLI、Web 應用程式、MCP、服務間通訊）。若需了解與框架無關的授權基礎元件（權限語法、單一使用者覆寫、ABAC 條件、RLS 橋接、稽核軌跡），請先參閱 [驗證與授權](../auth/index.md)。
:::

Omnitron 會在控制平面上驗證人類操作者與機器身分。[Console 存取](./access.md)記錄了 Web 應用程式與 CLI 共用的已實作帳號管理流程。下方關於終端使用者身分的範例屬於應用程式整合模式，並非額外的 Console 登入方式。

## 三種身分介面 {#three-identity-surfaces}

| 介面 | 信任來源 | 驗證流程 |
| ---- | -------- | -------- |
| 本機 CLI | 作業系統層級檔案權限（Unix socket `0o600`） | 隱含管理員身分 —— 不需要 JWT |
| Web 應用程式 / 遠端 CLI | 由 `OmnitronAuth.signIn` 核發的 JWT | 以權杖為基礎的對等端；每次呼叫都會檢查目前權限 |
| 服務間通訊（叢集、機群、同步） | 透過已註冊的 SSH 連線取得的節點專用簽章密鑰 | 已驗證對等端上的短效 `service_role` JWT |

您生態系統中的應用程式會新增**第四種**介面 —— 針對您其中一個應用程式進行驗證的終端使用者。建議的模式（正式環境參考實作所採用）為：

| 您的介面 | 信任來源 | 驗證流程 |
| -------- | -------- | -------- |
| 終端使用者 HTTP / WS 呼叫 | 由*您的*身分識別應用程式核發的 JWT | 扇出架構中每個應用程式都會驗證相同的 JWT |

## 三種 RBAC 角色 {#three-rbac-roles}

| 角色 | 繼承 | 可執行操作 |
| ---- | ---- | ---------- |
| `viewer` | — | 唯讀：list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer + 生命週期：start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | Operator + 任意執行、SSH、自動化、shutdown / reloadConfig / secrets / setMetricsEnabled |

複寫擷取（Replication ingestion）與 outbox 確認需要管理員或服務權限。操作員（Operator）可以檢查診斷資訊，但無法偽造持久性證據或釋出佇列中的記錄。

方法會透過 `VIEWER_ROLES`、`OPERATOR_ROLES` 與 `ADMIN_ROLES` 宣告明確的角色清單。`@omnitron-dev/access/roles` 中的共用階層也支援在帳號與終端邊界進行即時主體檢查。未知的角色不會獲得任何隱含授權。

主節點上的人類權杖驗證會從 PostgreSQL 讀取目前的帳號角色。舊的 JWT 角色宣告無法保留已被降級的角色。`OmnitronAccess.describe()` 會從執行中服務的裝飾器與 Titan 授權規則推導出 UI 目錄。請參閱[撤銷行為](./access.md#change-roles-and-revoke-sessions)。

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

→ 完整的方法對應角色表請參閱 [Daemon / RPC 介面](./daemon.md#rpc-surface--omnitrondaemon-service)。

## 跨扇出應用程式共用 JWT {#shared-jwt-across-fan-out-apps}

單一身分擁有者核發使用者權杖；每個後端會驗證其簽章，並向擁有者查詢目前的工作階段與授權。單憑簽章有效並不足以確立目前權限。請將人類與服務憑證置於明確的簽發者控制之下，並依信任邊界隔離簽章憑證。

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

使用內建的 [shared-session 預設組態](../titan/modules/shared-session.md)，並提供由應用程式擁有的 `sessionAuthority(sessionId, userId)` 配接器。擁有者會直接讀取其資料庫；其他後端則會呼叫受保護的 `SessionAuthority` 服務。請在單一工作區套件中共用啟動接線，同時將原則定義保留在瀏覽器安全的 Access 層中。

登錄檔相容模式支援 `sessionRedis` 與 `sessionLookup`，但絕不會自動還原快取項目。快取還原與撤銷必須共用相同的序列化協定。Redis 命中並不代表較新的資料庫撤銷或權限編輯已經傳播完成。

## 不重複實作原則引擎的應用程式權限管理 {#application-authority-without-duplicate-policy-engines}

請將三項職責分開：

- **Access** 負責評估權限鍵、系統角色階層與工作階段原則。
- **Titan / Titan Auth** 負責驗證憑證、解析目前權限、隔離呼叫上下文並強制執行傳輸／方法准入控制。
- **應用程式**擁有自己的帳號、指派與資源記錄。其權威配接器會讀取一致的資料庫快照並使用共用述詞；CLI 與瀏覽器控制項會取用此權限。

可重複使用的應用程式權限角色應該參照定義，而不是將其授權複製到每個帳號中。請將系統等級與這類定義分開：重新命名自訂角色絕不能建立出服務身分或管理員層級。合併適用的授權，但必須要求滿足**所有**適用的工作階段原則。遺失已指派的定義時必須拒絕存取，而非靜默移除限制。

請將敏感的指派變更與目前的操作者、目標及角色定義一同序列化。驗證委派上限，並在同一個 [Titan 資料庫交易](../titan/modules/database.mdx) 中提交稽核記錄。表單應攜帶其所編輯的版本或指派內容，使並行變更回傳衝突，而非覆蓋另一位管理員的工作。

重新整理權杖輪替、工作階段延長與存取權杖核發也應置於同一個交易中。簽章或權限存放區失敗時必須保留所提交的重新整理憑證。Repository 會加入 Titan 的交易上下文，並由 Titan 將交易／儲存點行為委派給 Kysera；它們絕不能在該操作內部啟動獨立的交易。請在提交後更新相容性快取，並將其排除在授權決策之外。

這些屬於應用程式整合需求。shared-session 預設組態不會建立應用程式的角色指派結構描述、重新整理權杖存放區或編輯器。

## 啟用授權更新 {#activate-an-authorization-update}

請將控制器、常駐執行擁有者與應用程式執行時期視為獨立的產物（artifact）。成功的後端交接會更新控制器，但不會取代已由擁有者或應用程式載入的程式碼。在宣告安全性推出完成之前，請檢查每一個產物。重新啟動擁有者需要應用程式維護時段；切勿從 `handoffSupported` 推斷擁有者可無暫停升級。

對於共用的工作階段權限中心，請先套用相容的附加式結構描述變更，然後再更新權限中心、其取用者與帳號管理 UI。請明確設定權限中心端點。為同時運作的 Netron 用戶端指定唯一的路由身分；共用的診斷標籤並非身分識別。在啟動產物之前，請確認其啟動配接器與應用程式解析到同一個 Titan 執行時期。

比較 `omnitron access show --json` 與 Console **Access**，但需考量兩者的身分差異：僅限擁有者的本機 socket 會授與本機管理權限，而瀏覽器則具備已登入帳號的角色。請透過真實的權杖傳輸驗證檢視者（viewer）與操作員（operator），包含直接呼叫遭拒絕的方法。僅隱藏導覽項目並非權限檢查。在連線狀態下變更測試帳號的角色並驗證工作階段撤銷；檢查完成後請移除該暫時帳號及其工作階段。

在程式碼回復（rollback）期間保留附加欄位。一旦使用了新的權限指派或工作階段限制，即使較舊的產物能夠讀取結構描述，會忽略這些設定的舊產物也不是安全的回復目標。在還原之前，請同時檢查資料相容性與授權語意。

## 權杖快取 {#token-cache}

shared-session 預設組態與 Omnitron daemon 會停用驗證結果快取。簽章驗證可以獨立快取。Netron 會在每次呼叫前重新驗證持續性的權杖連線對等端，因此即時的角色變更無需重新連線即可傳達至方法閘道。當其他應用程式明確啟用快取時，過期時間也會限制快取結果的有效範圍。

權限存放區失敗時仍會回傳 503，不允許使用過期的授權。執行中的操作會保留其准入時所使用的上下文；關鍵異動必須額外採用交易層級的所有權與權限檢查。

## 透過 `cnf.fp` 進行權杖繫結 {#token-binding-via-cnffp}

標準 JWT 驗證有一個弱點：遭竊的短效權杖在過期前依然有效。**`cnf.fp` 會將 JWT 繫結至重新整理鏈** —— 一旦該鏈輪替或遭撤銷，即使尚未過期，JWT 也會立即失效。

運作方式如下：

1. 身分識別應用程式核發重新整理權杖，並記錄其 ID `rtid`。
2. 鑄造存取 JWT 時，將 `cnf.fp = HMAC(secret, rtid)` 寫入 JWT 宣告中。
3. 每個後端在驗證簽章與工作階段後，還會執行以下步驟：
   a. 從權威的權限中心快照查詢工作階段**目前啟用中**的重新整理權杖 ID。
   b. 計算 `HMAC(secret, currentRtid)`。
   c. 若 `cnf.fp` 不符 → 以 401 拒絕。

結果：如果重新整理鏈輪替（使用者在其他地方登入）或遭撤銷（使用者變更密碼），JWT 會立即停止運作，無需等待 `exp`。

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

HMAC 密鑰依慣例與 JWT 簽章金鑰相同 —— 由 `kid` 機制處理的單一輪替介面。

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

重新整理權杖為**單次使用** —— 使用 `rtid_N` 會使其失效並產生 `rtid_N+1`。重複使用舊的重新整理權杖是權杖遭竊的強烈訊號。

## 多金鑰 JWT 驗證（無停機時間輪替） {#multi-key-jwt-verification-rotation-without-downtime}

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

核發時，請在 JWT 標頭中設定 `kid: 'k2025-04'`。驗證器會依據 `kid` 挑選相符的金鑰。輪替步驟如下：

1. 在新的 `kid` 下新增新金鑰。
2. 開始使用新的 `kid` 進行簽章（全面部署 —— 協調式部署）。
3. 等待所有舊金鑰的權杖過期（`exp`）。
4. 從 `verificationKeys` 中移除舊金鑰。

零停機時間，零強制登出。

## RLS 上下文傳播 {#rls-context-propagation}

Netron 驗證管理員會在呼叫中繼資料中填入 `authContext`；**呼叫包裝函式（invocation wrapper）**會將其對應至 kysera RLS 範圍，讓 Postgres 原則看到正確的工作階段變數。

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

已驗證的呼叫會在該次呼叫期間安裝其 RLS 上下文。已設定 Kysera RLS 外掛程式的 Repository 會讀取該上下文。此包裝函式會將沒有驗證上下文的呼叫直接傳遞給應用程式的公開方法與資料庫原則。

:::note{title="單一包裝函式，套用於兩個位置"}
`transport/http/server.ts` 會在每個請求套用它。每種 socket 傳輸 —— WebSocket、TCP、Unix —— 都會透過 `remote-peer.ts` 分派，並在 `CALL` 分支上於每次呼叫套用它，且建立相同形狀的中繼資料對應表，因此針對 HTTP 撰寫的包裝函式無需修改即可運作。

直到最近之前，都只有 HTTP 那一半存在，而透過 WebSocket 傳入的呼叫在執行時**沒有任何 RLS 上下文**。該情況會採 fail-closed 而非 fail-open —— kysera 會給 `SELECT` 一個不可能成立的述詞，並讓 `UPDATE` / `DELETE` 不更動任何資料列 —— 因此它表面上看起來只是個完全空白的即時頁面，這也是該問題存在許久的原因：錯誤的結果看起來像是沒有資料，而不是發生錯誤。
:::

## 終端使用者 RBAC 的角色階層模式 {#role-hierarchy-patterns-for-end-user-rbac}

針對您應用程式自己的角色系統（與上述的操作者角色分開），請宣告階層並讓程式庫函式處理優先順序：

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

集中式階層 = 不再需要針對個別功能進行臨時檢查。分層可見性（搜尋結果、個人檔案檢視）與分層管理（誰能封鎖誰）皆可由這些基礎元件組合而成。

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

主節點對節點的路徑實作於 `cluster/mesh-link.ts` 與 `cluster/slave-connector.ts`。它會使用節點已註冊的 SSH 連線來取得該節點的簽章密鑰，簽發帶有發行者 `omnitron` 與角色 `service_role` 的 HS256 JWT（預設效期為 5 分鐘），然後驗證持續連線的對等節點。每個 RPC 都必須明確允許該身分。`CONTROL_PLANE_ROLES` 與 `CONTROL_PLANE_READ_ROLES` 讓這項區分可重複使用。

機器身分位於人員角色階層之外。它不會授予帳號管理權限或互動式 SSH。請勿建立帶有 `service_role` 的人員帳號、將 Console 工作階段重複作為機器憑證使用，或根據角色等級推斷機器存取權限。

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

接著在你的驗證管理員中，接受 JWT 或 API 金鑰：

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

API 金鑰帶有各自的作用域（scope）清單——比 JWT 角色更為限縮——因此即使金鑰外洩，也只會開啟你所授予的權限範圍。

## TOTP / WebAuthn 第二驗證因素 {#totp--webauthn-second-factor}

對於人員使用者（特別是管理員），要求在登入時提供第二驗證因素：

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

WebAuthn / 通行密鑰（passkey）更為安全；流程結構相同。

Console 目前沒有 MFA 註冊或驗證流程。儲存的 `totpEnabled` / `pgpEnabled` 欄位並未實作該功能。`requiresMfa` 也不是強制執行的 Titan RPC 選項。未來的第二因素閘道必須在伺服器端驗證憑證、將其繫結至目前的工作階段，並在共用的授權路徑中強制執行後，UI 才能宣告支援此功能。

## 以安裝擁有者身分復原已配對的帳號 {#installation-owner-recovery}

*協定 v1（Omnitron 0.4.17+）。* 單一預先註冊的安裝擁有者在失去應用程式存取權限後，可以取代參與應用程式中已配對帳號的密碼。與一般密碼變更不同，僅靠背景服務角色或本機 Unix socket 無法建立此身分。

### 啟用安裝復原機制 {#commissioning-owner-recovery}

1. **建立擁有者通行密鑰：** 在 Console HTTPS 來源開啟 `/auth/owner-recovery/enroll`，以建立具備使用者驗證（user-verifying）的 ES256 通行密鑰並匯出 `id`、`publicKey`（SPKI PEM）與 `userHandle`。將離線 Ed25519 啟用金鑰保留在佈建主機上。
2. **離線簽署資訊清單（manifest）：** 設定不可變的 installation/owner/subject ID、正數世代（generation）、精確的 HTTPS 來源、控制器與接收方公鑰、匯出的通行密鑰描述元，以及 `enrollmentTokenHash`（私下交給擁有者之隨機 32 位元組 base64url 註冊權杖的小寫 SHA-256）：

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **佈建獨立的雙重儲存區：** 在具備獨立備份／還原原則的不同 `0700` 目錄中，建立兩個由背景服務擁有的空 `0600` 一般檔案（`databasePath` 與 `continuityPath`）。SQLite 會跨這兩個檔案使用復原超級日誌（rollback super-journal），以偵測單一儲存區的快照復原。
4. **設定控制器：** 寫入由背景服務擁有的 `0600` 授權 JSON 檔案，內容包含 `commissioningPublicKey`、`signingPrivateKey`（PKCS#8 PEM）、`databasePath`、`continuityPath` 與 `commission`（已簽署的資訊清單），並在主節點的 `~/.omnitron/config.json` 中設定 `ownerRecovery.authorityFile`。從屬節點（slave）絕不會公開此授權服務。
5. **在仍處於登入狀態時進行配對：** 擁有者從其作用中的應用程式工作階段啟動配對，在 Console 提交註冊權杖並驗證通行密鑰。`OmnitronOwnerRecovery.enroll` 會一次性傳回 **8 組單次使用的 128 位元離線復原碼**——請將其與驗證器分開存放。授權端會將待審核數量上限設為 `64`，並限制每 5 分鐘最多嘗試 `8` 次離線復原碼。

### 五步驟執行時期復原協定 {#owner-recovery-runtime-protocol}

1. **開始（Begin）：** 應用程式後端透過已驗證的 Netron 呼叫 `OmnitronOwnerRecovery@1.0.0.begin`，將意圖摘要與 5 分鐘期限繫結至一個會過期的私密瀏覽器工作階段。
2. **核准（Approve）：** 在控制器已註冊的 HTTPS 來源（`/auth/owner-recovery`）上，擁有者驗證 WebAuthn 斷言並向 `approve` 提交一組離線復原碼，以不可分割（atomic）的方式消耗該復原碼並取得主體鎖定（subject lock）。
3. **返回（Return）：** 控制器僅向通過證明的瀏覽器釋出短效、單次使用的接續憑證（continuation），該瀏覽器隨後會附帶同瀏覽器工作階段檢查向應用程式已註冊的 HTTPS 回呼端點發送 POST 請求。
4. **領取並套用（Claim & apply）：** 擁有者在應用程式來源輸入新密碼；應用程式呼叫 `claim` 以取得網域隔離的授權（domain-separated grant），並執行 `ApplicationOwnerRecovery@1.replaceOwnPassword`，在單一交易中更新密碼驗證器、推進工作階段撤銷世代（revocation epoch）並寫入已簽署的收據。
5. **確認／核對（Acknowledge / reconcile）：** 應用程式將已簽署的收據傳送至 `OmnitronOwnerRecovery.acknowledge`。如果在 `claim` 之後遺失回覆，`OmnitronOwnerRecovery.status` 與 `cancel` 會傳回已簽署的 `receipt-query` / `fence` 授權，應用程式會針對自身的 `ApplicationOwnerRecovery@1` 服務執行這些授權（`cancel` 僅會關閉尚未領取的操作；重試無法僅憑操作 ID 重新簽發授權）。

[應用程式整合](../titan/modules/auth.mdx#owner-recovery-protocol) · [啟用與復原協定](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## WebSocket 中的驗證 {#auth-in-websockets}

WS 驗證僅在**升級請求（upgrade request）**時檢查：

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

升級完成後，Netron 會私密保留憑證，並在每次呼叫前重新驗證其授權。變更後的角色會套用至方法閘道；已撤銷或過期的憑證會遭到拒絕。驗證憑證絕不會暴露在序列化內容中。

當 socket 開啟期間進行權杖輪換時：用戶端會收到 `token.expiring-soon` 推播，透過 HTTP 重新整理權杖，並重新連線 WS。應用程式也可使用明確啟用的驗證任務；僅依賴 HTTP cookie 的應用程式則應保留其既有的重新整理流程。

## 私密執行時期儲存區 {#private-runtime-storage}

在 POSIX 系統上，執行時期目錄會密封為 `0700`，而狀態、備份與日誌檔案則密封為 `0600`。密封機制會在不跟隨末端符號連結（leaf symlink）的情況下開啟目標、檢查其類型與擁有者、變更該已開啟檔案的權限並驗證結果。共用的硬連結（hard-linked）檔案與不相容的擁有者會遭到拒絕。權限變更失敗會視為操作失敗，而非成功的不安全備份。

主檔案必須存在。允許缺少選用的 SQLite `-wal`/`-shm` 伴隨檔案；其他存取錯誤則會向上傳遞。請勿使用符號連結替代私密執行時期檔案。這些檢查專屬於 POSIX；Windows 部署需要同等的僅限擁有者存取之 ACL 原則。這些檢查不會將可寫入的父目錄變成防範本機高權限程序的沙盒。

## 稽核記錄 {#audit-logging}

背景服務透過 `AuditService` 儲存控制平面事件。目前的傳輸欄位為 `action`、`resourceType`、`resourceId` 與 `details`；操作者身分來自請求內容。可透過 Console 的 **Audit** 頁面或 `omnitron audit` 讀取事件。

帳號建立、角色變更與工作階段撤銷會將稽核資料列寫入與變更操作相同的 PostgreSQL 交易中。若稽核寫入失敗，交易將會回復（roll back）。互動式 SSH 在變更主機信任或開啟工作階段之前，必須先成功寫入稽核記錄；生命週期結束時的記錄則採盡力而為（best effort）。許多較舊的操作路徑仍採用盡力而為的稽核以維持可用性。這些保證層級各不相同，不應將其描述為通用的失敗即關閉（fail-closed）稽核原則。

新的帳號／終端機稽核詳細資料會排除權杖、密碼、SSH 金鑰、指令與終端機文字記錄。資料庫稽核軌跡並非防竄改的外部封存；需要此特性的部署環境必須另外配置獨立控制的稽核接收端（audit sink）。

## 反模式 {#anti-patterns}

- **自訂 HTTP 路由中的驗證檢查比 RPC 介面更弱。** 務必從這兩條路徑呼叫相同的存取述詞（`assertAccess`、`requireRole`）。
- **在 URL 中夾帶權杖。** 這會出現在 Proxy 記錄、瀏覽器歷史紀錄與 referer 標頭中。務必使用 `Authorization: Bearer`。
- **高價值操作缺少 `cnf.fp`。** 15 分鐘效期的 JWT 適用於讀取 API；但對於破壞性操作，建議優先使用權杖繫結（token-binding），使輪換後立即失效。
- **對「內部」服務略過 RLS。** 內部呼叫端會攜帶各自的 AuthContext；就連身分識別應用程式自身的查詢，也能受惠於 RLS 所提供的縱深防禦。
- **沒有作用域的 API 金鑰。** 缺乏作用域的 API 金鑰實質上就是全權限憑證。務必強制要求設定作用域清單。
- **一組金鑰通用所有情境。** 請為每個整合各自建立獨立金鑰，以實現細粒度的輪換與撤銷。
- **記錄權杖。** 即使是在偵錯層級，記錄中的 JWT 也會讓任何能存取記錄的人冒充使用者。失敗時應記錄 `kid` + `code`，切勿記錄完整權杖。
- **在會變更狀態的端點上設定 `allowAnonymous: true`。** 請保持明確規範；唯讀的自動探索沒問題，但任何會寫入狀態的操作都應要求驗證。

## 延伸閱讀 {#see-also}

- [背景服務 / 驗證流程](./daemon.md#auth-flow) — 背景服務自身的驗證機制
- [Console 存取權限](./access.md) — 帳號管理與有效權限
- [SSH 工作區](./terminal.md) — 釘選終端機與擁有權
- [服務參考](./services-reference.md) — `OmnitronAuth`、`OmnitronAccess` 與終端機方法
- [最佳實務 / 跨應用程式共用驗證](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — JWT 模組參考
- [`titan-database`](../titan/modules/database.mdx) — RLS 外掛程式
