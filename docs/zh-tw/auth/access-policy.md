---
id: "zh-tw/auth/access-policy"
slug: "/zh-tw/docs/auth/access-policy"
title: "共用存取原則"
description: "由簽發者、伺服器與介面共用的精簡、可攜式角色與權限。"
locale: "zh-tw"
canonicalId: "auth/access-policy"
canonicalSha256: "d0a2dde153e8d4b2"
---

# 共用存取原則 {#shared-access-policy}

`@omnitron-dev/access` 是已實作完成、無相依性的原則核心，可執行於瀏覽器、伺服器與 Worker 環境。您可以使用自訂的角色詞彙與權限目錄，或匯入選用的平台預設組。身分驗證、資料持久化、資源擁有權與基礎架構仍維持為獨立的選擇。

請從 [Omnitron 套件登錄處](../getting-started/package-registry.md) 安裝：

```bash
pnpm add @omnitron-dev/access
```

## 精確選擇所需項目 {#choose-exactly-what-you-need}

| 進入點 | 包含內容 |
| --- | --- |
| `@omnitron-dev/access` | 角色工廠與權限基礎原語 |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`、`RoleDefinition`、`RoleHierarchy` |
| `@omnitron-dev/access/permissions` | 比對、編譯式檢查、目錄輔助函式與型別 |
| `@omnitron-dev/access/platform` | 選用的 `user` → `superadmin` 預設組 |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`、`SessionPolicy`、`SessionFacts`、`SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | 用於核心與平台預設組的相容性外觀層 |

此套件隨附 ESM 與型別宣告檔案，並宣告了 `sideEffects: false`。它不會匯入任何 Node 內建模組、JWT 函式庫、Titan 容器、React 或網路用戶端。精確的子路徑匯入與從根目錄進行具名匯入皆支援 Tree Shaking。匯入權限輔助函式並不會建構平台階層結構。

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

等級（rank）與繼承（inheritance）解決的是不同的問題。`level` 用於排序可見度、管理權限與指派資格；`inherits` 則明確疊加能力。審核者（reviewer）的等級高於作者（author），但不會繼承作者權限；相同等級的研究人員與客戶角色也能保持彼此獨立。繼承關係必須是非循環的（acyclic）；未知的父角色、無效的等級與空白定義皆會在建構期間失敗。

定義會被複製，且展開結果會預先計算完成。回傳的陣列無法變更原則內容。彼此獨立的應用程式可以重複使用角色名稱，無需全域設定或共用狀態。

| 操作 | 合約 |
| --- | --- |
| `rolePriority(role)` | 已知等級；若為未知、null 或 undefined 則為 `-1` |
| `effectiveLevel(roles)` | 最高已辨識等級；若無任何有效等級則為 `-1` |
| `canSeeRole(actorRoles, targetRole)` | 等級低於或等於操作者等級的已知目標角色 |
| `canModerateRole(actorRoles, targetRole)` | 等級嚴格低於操作者等級的已知目標角色 |
| `visibleRolesFor(actorRoles, candidates)` | 依據可見度過濾候選角色 |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | 等級範圍內且可指派的已知候選角色；排除傳入的目前角色 |
| `expandRoles(role)` / `expandRoleSet(roles)` | 穩定且去重複的繼承展開結果 |
| `priorities` | 供 SQL 產生器等配接器使用的凍結且無原型鏈查詢表 |

未知角色永遠不會成為可見度、管理或指派的目標。展開操作會為使用獨立角色的應用程式保留未知的宣告（claim）；保留字串本身並不代表賦予該權限。在呼叫原則之前，請先驗證主體（principal）身分，並依據您的目錄驗證已持久化的授權。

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

`PermissionDefinition<Scope>` 會保留應用程式的範疇（scope）詞彙。`domain`、`category`、`label`、`description` 與 `risk` 用於支援管理介面，不會影響比對結果。在驗證新授權之前，請先將目錄限制在相關範疇內。驗證器會接受 `*`，因此請另外強制控管誰可以委派該萬用權限。

## 明確選擇比對語意 {#select-matching-semantics-explicitly}

| 授權 → 所需權限 | `explicit` | `hierarchical`（預設） |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true，傳輸層相容性 | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → 任意鍵值 | true | true |

點號（`.`）用來定義階層；冒號則視為字面字元。系統不支援通用的 glob 或正規表示式語法，僅有完整的 `*` 與結尾 `.*` 具備萬用字元意義。在應用程式的目錄中，建議優先使用已驗證且非空的具體鍵值。

`permissionGrants` 用於比對單一授權；`hasPermission` 會掃描清單以檢查單一所需鍵值；`createPermissionChecker` 則會建立一次授權快照，使用精確的 Set 查詢，並沿著所需鍵值的點號邊界進行探測，因此重複檢查時不需要掃描每一筆授權。變更主體或授權後請重建檢查器；切勿跨請求保留全域檢查器。

`hasAllPermissions` 與 `hasAnyPermission` 每次呼叫時會編譯一次。空白的需求清單會滿足「全部符合（all-of）」，但會使「任一符合（any-of）」失敗。`resolvePermissions` 會依目錄順序回傳已辨識的有效鍵值。`expandWildcards` 是一個相容性輔助函式：它會展開萬用字元，但原封不動保留具體授權（包含未註冊的授權）。

## 組合身分驗證與權限強制執行 {#compose-authentication-and-enforcement}

- 使用不透明工作階段（opaque session）時，請從工作階段配接器載入帳號與授權，再評估純函式原則，無需使用 JWT 與 Titan Auth。
- 使用 [shared-session 預設組](../titan/modules/shared-session.md) 時，請傳入 `roleExpander: rolePolicy.expandRoleSet`。權杖簽發與驗證期間應使用相同的定義，並將簽發者、工作階段命名空間與撤銷原則保留在身分驗證配接器中。
- 搭配 Netron 的 `@Auth` 閘道時，權限比對會維持為 **explicit** 模式。其現有的輔助函式現在會委派給此核心處理，同時不會改變該傳輸層合約。
- 在 UI 中，請使用相同的目錄與比對器來決定要顯示哪些操作。所有變更操作仍必須由伺服器端依據目前的權限進行最終裁決。

在指派角色之前，請先檢查操作者是否具備管理目標目前角色的權限、依據允許的選項驗證所請求的角色，並強制執行自我編輯與租戶規則。單靠下拉式選單的選項本身並不足以作為存取控制閘道。進行 SQL 過濾時，請在比較等級前先拒絕未知的目標等級：單純判斷 `-1 <= 3` 會錯誤地暴露未知角色。當原則查詢失敗時，請拒絕存取；空的排除清單形同無限制的授權。

服務身分與人類角色的等級各自獨立。名為 `service_role` 的宣告本身並不會驗證機器身分或繞過資源原則；唯有受信任的身分驗證邊界才能確立該身分。

## 評估工作階段原則限制 {#evaluate-session-policy}

使用 `@omnitron-dev/access/session-policy` 可對已完成身分驗證的工作階段強制執行獨立於傳輸層與儲存層的限制條件：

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

`evaluateSessionPolicy` 在遇到未知鍵值、無效持續時間、格式錯誤的時間視窗（最多 64 個視窗，須為有效的 IANA 時區名稱）或未來的 `createdAt` 時間戳記時，會採取預設拒絕（fail-closed）策略。跨夜時間視窗（`startHour > endHour`）會依照該視窗所屬時區，從每個列出的日期的 `startHour` 橫跨至隔天的 `endHour`。明確傳入 `null` 則會在無額外限制的情況下允許該工作階段。

## 選用的平台預設組與遷移指南 {#optional-platform-preset-and-migration}

此預設組會匯出 `PLATFORM_ROLES`、`PlatformRole`、`ROLE_PRIORITY`、`rolePriority`、`effectiveLevel`、`canSeeUserWithRole`、`canModerateUserWithRole`、`visibleRolesFor`、`assignableRolesFor`、`expandRoles` 與 `expandRoleSet`。

其等級依序為 `user: 0`、`moderator: 1`、`security: 2`、`admin: 3`、`superadmin: 4`。security 僅繼承 user；admin 則結合了管理與安全權限。已退役的 `boss` 宣告為了相容性會展開為 `user`，但不具備獨立等級或可指派性。未知的宣告在展開時會直接通過，但不會成為可指派的平台角色。

現有的 `titan-auth/access` 匯入方式仍受支援。新的共用 UI／伺服器原則建議直接匯入 `access/permissions`，並搭配 `access/roles` 或 `access/platform`。本次最實質的收緊措施在於會拒絕未知的目標角色；現有的有效平台角色與權限模式則維持原有行為。進行遷移時，請留意區分 Netron 的明確（explicit）模式與應用程式的階層（hierarchical）模式。

## 驗證與建置預算 {#verification-and-build-budget}

請在原始碼工作區中執行 `pnpm --filter @omnitron-dev/access test` 與 `pnpm --filter @omnitron-dev/access check:bundle`。套件體積檢查（bundle check）會編譯瀏覽器 ESM、拒絕外部執行時期模組與非預期的角色預設組，並針對每個測試進入點強制執行 8 KiB 的壓縮後上限。在 esbuild 0.28.2 下，權限檢查器（permission-checker）測試夾具壓縮後為 328 bytes（gzip 後 242 bytes）；角色工廠（role-factory）測試夾具為 1,651 / 797 bytes。這些僅為隔離的測試夾具數據，並非實際應用程式的套件大小或延遲量測結果。

回歸測試套件涵蓋了獨立階層結構、循環參照、原型鏈形狀的名稱、未知角色、不可變快照，以及在兩種模式下編譯式比對與單一授權比對之間詳盡的一致性驗證。使用端測試亦必須涵蓋租戶擁有權、權杖／工作階段撤銷與資料庫層級的強制執行。
