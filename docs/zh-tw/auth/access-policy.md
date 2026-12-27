---
id: "zh-tw/auth/access-policy"
slug: "/zh-tw/docs/auth/access-policy"
title: "共用存取原則"
description: "由簽發端、伺服器與介面共同使用的輕量、可攜式角色與權限原則。"
locale: "zh-tw"
canonicalId: "auth/access-policy"
canonicalSha256: "0fe572dc00beb837"
---

# 共用存取原則 {#shared-access-policy}

`@omnitron-dev/access` 是已實作且零相依性的原則核心，可於瀏覽器、伺服器與 Worker 中執行。您可以使用自訂的角色詞彙與權限目錄，或匯入選用的平台預設集。身分驗證、持久化、資源擁有權與基礎設施仍保留為獨立的選擇。

本指南以目前的原始碼工作區為準。若從套件登錄檔安裝已包含該套件的發行版本，請依一般方式安裝：

```bash
pnpm add @omnitron-dev/access
```

在該版本尚未釋出前，請從框架工作區建置並封裝，再將產生的封裝檔加入您的應用程式並提交其鎖定檔案：

```bash
pnpm --filter @omnitron-dev/access build
pnpm --filter @omnitron-dev/access pack --pack-destination /tmp/access-package
# In the consuming application:
mkdir -p vendor
cp /tmp/access-package/omnitron-dev-access-0.3.1.tgz vendor/
pnpm add ./vendor/omnitron-dev-access-0.3.1.tgz
```

若需可重現的簽出（checkout），請將封裝檔複製到應用程式的 `vendor/` 目錄，並使用相對路徑的 `file:vendor/...tgz` 相依性。框架工作區與登錄檔中安裝的版本可能會有所不同；採用新的進入點前，請先確認已安裝套件的 `exports`。

## 精確選擇所需項目 {#choose-exactly-what-you-need}

| 進入點 | 包含內容 |
| --- | --- |
| `@omnitron-dev/access` | 角色工廠函式與權限基本元件 |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`、`RoleDefinition`、`RoleHierarchy` |
| `@omnitron-dev/access/permissions` | 比對、編譯式檢查、目錄輔助函式與型別 |
| `@omnitron-dev/access/platform` | 選用的 `user` → `superadmin` 預設集 |
| `@omnitron-dev/titan-auth/access` | 核心與平台預設集的相容性外觀（facade） |

此套件隨附 ESM 與型別宣告檔，並標記為 `sideEffects: false`。它不會匯入任何 Node 內建模組、JWT 函式庫、Titan 容器、React 或網路用戶端。窄範圍匯入與從根路徑進行具名匯入皆支援 tree shaking；僅匯入權限輔助函式不會建構平台階層結構。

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

階層等級（rank）與繼承（inheritance）處理的是不同的問題。`level` 決定可見度、管理權限（moderation）與指派順序；`inherits` 則明確疊加能力。審查者（reviewer）的等級高於作者（author），但並不繼承撰寫權限；同等階級的研究（research）與客戶（customer）角色也能保持彼此獨立。繼承關係必須為無環圖；未知的父角色、無效的等級與空白定義都會在建構階段失敗。

定義內容會被複製，展開結果也會預先計算，因此回傳的陣列無法變動原原則。獨立的應用程式可重複使用相同的角色名稱，無須全域設定或共用狀態。

| 操作 | 契約規範 |
| --- | --- |
| `rolePriority(role)` | 已知等級；未知、null 或 undefined 時回傳 `-1` |
| `effectiveLevel(roles)` | 最高可辨識等級；無任何可辨識等級時回傳 `-1` |
| `canSeeRole(actorRoles, targetRole)` | 目標角色為已知，且等級低於或等於執行者等級 |
| `canModerateRole(actorRoles, targetRole)` | 目標角色為已知，且等級嚴格低於執行者等級 |
| `visibleRolesFor(actorRoles, candidates)` | 依據可見度篩選候選角色 |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | 位於等級範圍內的已知可指派候選角色；排除傳入的目前角色 |
| `expandRoles(role)` / `expandRoleSet(roles)` | 穩定且去重複的繼承展開結果 |
| `priorities` | 凍結且無原型鏈（prototype-free）的查找表，適用於 SQL 產生等配接器 |

未知角色絕不會成為可見度、管理或指派的目標。展開函式會為使用獨立角色的應用程式保留未知宣告（claim）；僅保留字串本身並不代表賦予其授權。請在呼叫原則前先驗證主體身分，並根據您的目錄驗證已持久化的授權。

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

`PermissionDefinition<Scope>` 會保留應用程式的範圍詞彙。`domain`、`category`、`label`、`description` 與 `risk` 用於支援管理介面，不會影響比對行為。在驗證新授權前，請先將目錄限制在相關範圍內。驗證器接受 `*`，因此誰可以委派該萬用字元必須另行強制管制。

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

句點（`.`）用來定義階層；冒號（`:`）僅為字面字元。此系統不提供通用的 glob 或正規表示式語法。僅完整 `*` 與後綴 `.*` 具備萬用字元語意。建議在應用程式目錄中優先使用經過驗證的非空具體鍵值。

`permissionGrants` 用於比對單一授權；`hasPermission` 會掃描清單以尋找單一所需鍵值；`createPermissionChecker` 則會一次性快照所有授權，使用精確的 Set 查找並探測所需鍵值的句點邊界，因此重複檢查時無須逐一掃描每筆授權。變更主體或授權後請重新建置檢查器；切勿跨請求保留全域檢查器。

`hasAllPermissions` 與 `hasAnyPermission` 每次呼叫都會編譯一次。空白的需求清單會通過「全部符合（all-of）」檢查，並未通過「任一符合（any-of）」檢查。`resolvePermissions` 會依目錄順序回傳可辨識的有效鍵值。`expandWildcards` 為相容性輔助函式：它會展開萬用字元，但會原封不動保留具體授權，包括未註冊的項目。

## 組合身分驗證與強制管控 {#compose-authentication-and-enforcement}

- 使用不透明工作階段（opaque session）時，請先從您的工作階段配接器載入帳號與授權，再評估純原則函式。此時不需要 JWT 與 Titan Auth。
- 使用[共用工作階段預設集](../titan/modules/shared-session.md)時，請傳入 `roleExpander: rolePolicy.expandRoleSet`。在簽發權杖與驗證權杖時務必使用相同的定義，並將簽發者、工作階段命名空間與撤銷原則保留在身分驗證配接器中。
- 使用 Netron 的 `@Auth` 閘門時，權限比對會維持 **explicit** 模式。其現有的輔助函式現在會委派至此核心處理，但不會改變該傳輸層契約。
- 在 UI 中，請使用相同的目錄與比對器來決定要顯示哪些操作；然而每一項變更作業仍須由伺服器依據目前的授權做出最終裁決。

指派角色前，請檢查執行者是否有權管理目標對象目前的角色、依據允許的選項驗證請求的角色，並強制執行自我編輯與租戶規則。單靠下拉選單的選項並不足以作為存取閘門。進行 SQL 篩選時，請在比較等級之前先排除未知的目標等級：單獨比較 `-1 <= 3` 會錯誤地揭露未知角色。當原則查詢失敗時請拒絕存取；空的排除清單形同無限制授權。

服務身分（service identity）與人類角色等級彼此獨立。名為 `service_role` 的宣告本身並不足以驗證機器身分或繞過資源原則；唯有受信任的身分驗證邊界才能確立該身分。

## 選用平台預設集與遷移 {#optional-platform-preset-and-migration}

此預設集匯出 `PLATFORM_ROLES`、`PlatformRole`、`ROLE_PRIORITY`、`rolePriority`、`effectiveLevel`、`canSeeUserWithRole`、`canModerateUserWithRole`、`visibleRolesFor`、`assignableRolesFor`、`expandRoles` 與 `expandRoleSet`。

其階層等級為 `user: 0`、`moderator: 1`、`security: 2`、`admin: 3`、`superadmin: 4`。`security` 僅繼承 `user`；`admin` 則結合 `moderation` 與 `security`。已淘汰的 `boss` 宣告會基於相容性展開為 `user`，但不再具備獨立等級或可指派性。未知宣告在展開時會原樣通過，但不會成為可指派的平台角色。

現有的 `titan-auth/access` 匯入仍受支援。新的共用 UI／伺服器原則應直接匯入 `access/permissions` 以及 `access/roles` 或 `access/platform`。此次最實質的收緊變更在於拒絕未知的目標角色；現有的有效平台角色與權限模式則維持原有行為。遷移時，請明確區分並保留 Netron 的 `explicit` 模式與應用程式的 `hierarchical` 模式。

## 驗證與建置預算 {#verification-and-build-budget}

在原始碼工作區執行 `pnpm --filter @omnitron-dev/access test` 與 `pnpm --filter @omnitron-dev/access check:bundle`。套件體積檢查（bundle check）會編譯瀏覽器 ESM、拒絕外部執行時期模組與非預期的角色預設集，並對每個測試進入點強制執行 8 KiB（壓縮後，minified）的預算上限。在 esbuild 0.28.2 下，權限檢查器測試夾具（fixture）為 328 bytes（壓縮後）／242 bytes（gzip）；角色工廠測試夾具為 1,651 ／ 797 bytes。這些僅為隔離的測試夾具數據，並非應用程式的實際打包大小或延遲量測值。

迴歸測試套件涵蓋獨立階層、循環偵測、原型鏈形狀的名稱、未知角色、不可變快照，以及兩種模式下編譯式比對與單筆授權比對的完整一致性。使用端測試亦必須涵蓋租戶擁有權、權杖／工作階段撤銷與資料庫層強制管控。
