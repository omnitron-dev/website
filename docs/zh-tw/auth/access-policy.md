---
id: "zh-tw/auth/access-policy"
slug: "/zh-tw/docs/auth/access-policy"
title: "共用存取原則"
description: "由簽發者、伺服器與介面共用的輕量可攜角色與權限核心。"
locale: "zh-tw"
canonicalId: "auth/access-policy"
canonicalSha256: "b823d8583659c913"
---

# 共用存取原則 {#shared-access-policy}

`@omnitron-dev/access` 是已實作且無外部相依性的原則核心，可在瀏覽器、伺服器與 Worker 中執行。您可以使用自訂的角色詞彙與權限目錄，或匯入選用的平台預設組。身分驗證、資料持久化、資源所有權與基礎架構仍維持為獨立的選擇。

請從 [Omnitron 套件登錄庫](../getting-started/package-registry.md)安裝：

```bash
pnpm add @omnitron-dev/access
```

## 精準選擇所需模組 {#choose-exactly-what-you-need}

| 進入點 | 包含內容 |
| --- | --- |
| `@omnitron-dev/access` | 角色工廠與權限基礎原語 |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`、`RoleDefinition`、`RoleHierarchy` |
| `@omnitron-dev/access/permissions` | 比對、已編譯檢查、目錄輔助函式與型別 |
| `@omnitron-dev/access/platform` | 選用的 `user` → `superadmin` 預設組 |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`、`SessionPolicy`、`SessionFacts`、`SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | 核心與平台預設組的相容性外觀（facade） |

此套件隨附 ESM 格式與型別宣告，並標記為 `sideEffects: false`。它不會匯入任何 Node 內建模組、JWT 函式庫、Titan 容器、React 或網路用戶端。無論是精簡子路徑匯入或從根目錄進行具名匯入，皆支援 tree shaking。匯入權限輔助函式不會建構平台階層結構。

## 定義角色原則 {#define-a-role-policy}

```ts
import { createRoleHierarchy } from '@omnitron-dev/access/roles';

export const rolePolicy = createRoleHierarchy({
  reader: { level: 0 },
  author: { level: 10, inherits: ['reader'] },
  reviewer: { level: 20, inherits: ['reader'] },
  editor: { level: 30, inherits: ['author', 'reviewer'] },
  owner: { level: 40, inherits: ['editor'], assignable: false },
});

rolePolicy.expandRoles('reviewer'); // ['reader', 'reviewer']
rolePolicy.canSeeRole(['editor'], 'editor'); // true: visible peers
rolePolicy.canModerateRole(['editor'], 'editor'); // false: strictly higher rank required
rolePolicy.assignableRolesFor(['owner'], ['reader', 'editor', 'owner']);
// ['reader', 'editor']; nonassignable roles stay out of selection lists
```

等級（rank）與繼承（inheritance）處理的是不同的問題。`level` 用於排序可見性、審核管理與指派權限；`inherits` 則明確新增能力。審閱者（reviewer）的等級高於作者（author），但不會繼承作者身分。同等階級的研究人員與客戶角色也能保持彼此獨立。繼承關係必須為無環圖（acyclic）；未知的父角色、無效等級與空定義會在建構階段失敗。

定義會在建構時複製，且展開結果會預先計算完成。回傳的陣列無法變更原則內容。彼此獨立的應用程式可以重複使用相同的角色名稱，無須全域組態或共用狀態。

| 操作 | 契約說明 |
| --- | --- |
| `rolePriority(role)` | 已知等級；若為未知角色、null 或 undefined 則回傳 `-1` |
| `effectiveLevel(roles)` | 最高的已識別等級；若皆不存在則回傳 `-1` |
| `canSeeRole(actorRoles, targetRole)` | 已知目標角色，且其等級低於或等於操作者等級 |
| `canModerateRole(actorRoles, targetRole)` | 已知目標角色，且其等級嚴格低於操作者等級 |
| `visibleRolesFor(actorRoles, candidates)` | 依據可見性過濾候選角色 |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | 等級範圍內已知且可指派的候選角色；排除傳入的目前角色 |
| `expandRoles(role)` / `expandRoleSet(roles)` | 穩定且去重複的繼承展開結果 |
| `priorities` | 已凍結且無原型的查詢表，適用於 SQL 產生等配接器 |

未知角色絕不會成為可見性、審核管理或指派的目標。展開函式會保留未知的聲明（claim），以供具有獨立角色的應用程式使用；保留字串本身並不代表確立其權限。在呼叫原則前，請先驗證主體（principal）身分，並依據您的目錄驗證已持久化的授權。

## 共用權限目錄 {#share-a-permission-catalog}

```ts
import {
  definePermission, isValidPermissionKey, createPermissionChecker, resolvePermissions,
} from '@omnitron-dev/access/permissions';

export const catalog = [
  definePermission('workspace.documents.read', 'workspace', 'documents', 'content',
    'Read documents', 'Read documents in the current workspace'),
  definePermission('workspace.documents.edit', 'workspace', 'documents', 'content',
    'Edit documents', 'Change documents in the current workspace', 'high'),
];

isValidPermissionKey('workspace.documents.*', catalog); // true
const allows = createPermissionChecker(['workspace.documents.*'], 'explicit');
allows('workspace.documents.edit'); // true
resolvePermissions(['workspace.documents.*'], catalog, 'explicit');
// ['workspace.documents.read', 'workspace.documents.edit']
```

`PermissionDefinition<Scope>` 會保留應用程式的作用域（scope）詞彙。`domain`、`category`、`label`、`description` 與 `risk` 用於支援管理介面，不會影響比對結果。在驗證新授權前，請先將目錄限制在相關的作用域範圍內。驗證器接受 `*`，因此請另外強制控管誰可以委派該權限。

## 明確選擇比對語意 {#select-matching-semantics-explicitly}

| 授權 → 需求 | `explicit` | `hierarchical`（預設） |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true，傳輸層相容性 | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → 任意鍵值 | true | true |

句點（`.`）用來定義階層；冒號（`:`）則是字面字元。這裡沒有通用的 glob 或正規表示式語法，僅有完整的 `*` 與後綴 `.*` 具備萬用字元意義。在應用程式目錄中，建議優先使用經過驗證的非空具體鍵值。

`permissionGrants` 用於比對單一授權。`hasPermission` 會掃描清單以尋找單一必要鍵值。`createPermissionChecker` 則會對授權建立一次快照、使用精確的 Set 查詢，並探測必要鍵值的句點邊界。因此，重複檢查時不會每次都掃描所有授權。變更主體或授權後請重新建構檢查器；請勿跨請求保留全域檢查器。

`hasAllPermissions` 與 `hasAnyPermission` 每次呼叫只會編譯一次。空的需求集合會滿足「全部符合」（all-of）並使「任一符合」（any-of）失敗。`resolvePermissions` 會依目錄順序回傳已識別的有效鍵值。`expandWildcards` 是相容性輔助函式：它會展開萬用字元，但會原封不動保留具體授權，包括未註冊的鍵值。

## 組合身分驗證與強制執行 {#compose-authentication-and-enforcement}

- 使用不透明工作階段（opaque session）時，請從您的工作階段配接器載入帳號與授權，再評估純粹的原則邏輯。此時不需要 JWT 與 Titan Auth。
- 使用 [shared-session 預設組](../titan/modules/shared-session.md)時，請傳入 `roleExpander: rolePolicy.expandRoleSet`。在權杖簽發與驗證期間使用相同的定義，並將簽發者、工作階段命名空間與撤銷原則保留在身分驗證配接器中。
- 使用 Netron 的 `@Auth` 閘道時，權限比對仍維持為 **explicit** 模式。其現有的輔助函式現在會委派給此核心處理，而不會變更該傳輸契約。
- 在 UI 中，請使用相同的目錄與比對器來決定要顯示哪些操作。每次資料異動仍必須由伺服器端依據目前的權限進行決策。

在指派角色前，請檢查操作者是否可審核目標目前的身分角色、依據允許的選項驗證所請求的角色，並強制執行自我編輯與租戶規則。僅靠下拉式選單的選項並不能作為存取控制閘道。進行 SQL 過濾時，請在比較等級前先拒絕未知的目標等級：單純使用 `-1 <= 3` 會錯誤地暴露未知角色。當原則查詢失敗時，請拒絕存取；空的排除清單代表無限制的授權。

服務身分與人類角色等級是分開的。名為 `service_role` 的聲明本身並不能驗證機器身分或繞過資源原則。只有受信任的身分驗證邊界才能確立該身分。

## 評估工作階段原則限制 {#evaluate-session-policy}

使用 `@omnitron-dev/access/session-policy` 可針對已通過身分驗證的工作階段，強制執行與傳輸層及儲存層無關的限制：

```typescript
import {
  evaluateSessionPolicy,
  type SessionPolicy,
  type SessionFacts,
} from '@omnitron-dev/access/session-policy';

const policy: SessionPolicy = {
  requireMfa: true,
  maxSessionDuration: 480, // absolute age in minutes; token refresh does not reset it
  timeWindows: [
    { days: [1, 2, 3, 4, 5], startHour: 8, endHour: 20, timezone: 'UTC' },
  ],
};

const facts: SessionFacts = {
  hasMfa: true,
  createdAt: Date.now() - 60_000,
};

const decision = evaluateSessionPolicy(policy, facts);
// { allowed: true } or { allowed: false, reason: 'invalid_policy' | 'mfa_required' | 'session_expired' | 'outside_time_window' }
```

當遇到未知鍵值、無效的持續時間、格式錯誤的時間視窗（最多 64 個視窗，且須為有效的 IANA 時區名稱），或未來的 `createdAt` 時間戳記（只要設定了 `maxSessionDuration` 就會檢查）時，`evaluateSessionPolicy` 會採取預設拒絕（fail-closed）策略。跨夜時間視窗（`startHour > endHour`）的範圍，會從每個列出日期的 `startHour` 延續至該視窗時區隔天的 `endHour`。明確傳入 `null` 則會允許該工作階段而不施加額外限制。

## 選用的平台預設組與遷移 {#optional-platform-preset-and-migration}

此預設組會匯出 `PLATFORM_ROLES`、`PlatformRole`、`ROLE_PRIORITY`、`rolePriority`、`effectiveLevel`、`canSeeUserWithRole`、`canModerateUserWithRole`、`visibleRolesFor`、`assignableRolesFor`、`expandRoles` 與 `expandRoleSet`。

其等級分別為 `user: 0`、`moderator: 1`、`security: 2`、`admin: 3`、`superadmin: 4`。`security` 僅繼承 `user`；`admin` 則結合了審核管理（moderation）與安全性（security）。已淘汰的 `boss` 聲明基於相容性考量會展開為 `user`，但不具獨立等級或可指派性。未知的聲明會在展開過程中原樣通過，但不會成為可指派的平台角色。

現有的 `titan-auth/access` 匯入仍受支援。新的共用 UI／伺服器原則應直接匯入 `access/permissions` 以及 `access/roles` 或 `access/platform`。較關鍵的收緊變更在於未知的目標角色會遭到拒絕；現有有效的平台角色與權限模式則維持原有行為。遷移時請明確區分並維持 Netron 的顯式模式（explicit）與應用程式的階層模式（hierarchical）。

## 驗證與建置預算 {#verification-and-build-budget}

請在原始碼工作區中執行 `pnpm --filter @omnitron-dev/access test` 與 `pnpm --filter @omnitron-dev/access check:bundle`。套件打包檢查會編譯瀏覽器 ESM、拒絕外部執行時期模組與非預期的角色預設組，並針對每個測試進入點強制執行 8 KiB（壓縮後）的預算上限。在 esbuild 0.28.2 下，權限檢查器測試案例為壓縮後 328 位元組／gzip 後 242 位元組；角色工廠測試案例為 1,651／797 位元組。這些均為隔離的測試案例數據，而非應用程式的打包大小或延遲量測結果。

迴歸測試套件涵蓋獨立階層、循環依賴、原型形狀的名稱、未知角色、不可變快照，以及在兩種模式下已編譯檢查與單一授權比對之間的窮舉一致性。使用端測試也必須涵蓋租戶所有權、權杖／工作階段撤銷與資料庫層級的強制執行。
