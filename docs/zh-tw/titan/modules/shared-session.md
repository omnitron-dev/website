---
id: "zh-tw/titan/modules/shared-session"
slug: "/zh-tw/docs/titan/modules/shared-session"
title: "共享工作階段驗證"
description: "跨後端的即時工作階段授權、撤銷與一致的權限授予。"
locale: "zh-tw"
canonicalId: "titan/modules/shared-session"
canonicalSha256: "6b51b71515d38799"
---

# 共享工作階段驗證 {#shared-session-authentication}

`createSharedSessionAuthManager` 會透過 `IJWTService` 驗證 JWT，並將人類使用者憑證繫結至即時工作階段。應用程式負責登入、持久層儲存、角色詞彙與工作階段建立；Titan 負責宣告驗證與傳輸強制執行；[Access](../../auth/access-policy.md) 則提供純粹的原則規則。

## 標準授權來源 {#canonical-authority}

當下一個請求必須反映工作階段、帳號或角色權限的已認可變更時，請使用此模式。請從單一且一致的快照回傳工作階段與權限授予；請勿從快取的 JWT 權限陣列重建授權狀態。

```ts
import { createSharedSessionAuthManager, type SessionAuthorityLookup }
  from '@omnitron-dev/titan-auth/preset/shared-session';

// Application adapter: one database snapshot, including account status,
// current role grants and any session-specific conditions.
declare const lookup: SessionAuthorityLookup;

const auth = createSharedSessionAuthManager({
  logger,
  jwtService,
  expectedIssuer: 'my-platform',
  sessionAuthority: lookup,
  roleExpander: applicationRoles.expandRoleSet,
});
app.netron.configureAuth(auth);
```

`sessionAuthority(sessionId, userId)` 會在主體不存在或已被撤銷時回傳 `undefined`，或回傳包含 `userId`、`expiresAt`、`isRevoked`、`roles` 與 `permissions` 的記錄，並可選擇包含 `activeRefreshTokenId`。帳號停權、MFA 證明與角色條件皆屬於此應用程式擁有的查詢邏輯。預設設定會驗證回應並拒絕主體與擁有者不相符的情況。目前的角色與權限會取代對應的 JWT 宣告。

資料庫或 RPC 失敗會回傳 503；這絕不會被視為已驗證的請求，也不會誤判為使用者已登出。遺失、過期或已撤銷的工作階段會以 401 拒絕。請勿將權杖與簽章材料記錄到日誌中。

## 協作後端 {#cooperating-backends}

來自 `@omnitron-dev/titan-auth/preset/session-authority` 的 `SessionAuthorityService` 可將該查詢配接至 Netron：

```ts
await app.netron.peer.exposeService(new SessionAuthorityService(lookup));
```

`SessionAuthority.resolve({ sessionId, userId })` 需要**同時**具備 `service_role` 與 `sessions.resolve`。它會回傳最小授權快照，且不包含 bearer 憑證。取用端會提供一個 `sessionAuthority` 回呼，透過其已驗證的 Netron 用戶端呼叫此服務。請設定有界限的期限（deadline），並隨應用程式生命週期處置（dispose）該用戶端。當擁有者端無法使用時，切勿退回使用過時的權限授予。

請在部署取用端之前先部署擁有者端點。為確保高可用性，請提供備援的擁有者執行個體與適當的資料庫容錯移轉原則。此查詢為唯讀操作；重試次數必須有所限制。此合約可避免在每個後端都維護第二份帳號結構描述或權限引擎。

## 登錄庫相容模式 {#registry-compatibility-mode}

或者也可提供具備 `get(key)` 的 `sessionRedis`，以及在登錄庫未命中或中斷時使用的選用 `sessionLookup(sessionId)`。該查詢會回傳 `userId`、`expiresAt`、`isRevoked` 以及選用的 `activeRefreshTokenId`。若登錄庫正常且命中，則不會呼叫備援查詢。

此預設設定**絕不會寫入 Redis**。在查詢後無條件寫入快取可能會讓同時被撤銷的工作階段死灰復燃。請僅透過與撤銷操作序列化的配接器來還原項目。登錄庫模式的即時性僅取決於該更新協定；若需立即強制執行已認可的狀態，請使用標準模式。

## 憑證與到期時間 {#credentials-and-expiry}

人類使用者的權杖必須包含長度受限的字串宣告 `sub` 與 `sid`，以及有限且未過期的整數 `exp`。宣稱具有 `service_role` 的人類工作階段會遭到拒絕。服務權杖會省略 `sid`，且必須透過獨立控管的服務憑證流程核發。角色繼承無法將人類使用者提升至該層級。

Netron 會在呼叫、屬性存取與核心工作執行前，重新驗證由權杖支援的持續性對等端（persistent peer）。檢查後的內容會繫結至該次呼叫，包括屬性的 getter 與 setter。權杖的到期時間會限制驗證快取項目的存留範圍。已獲准進入的呼叫會保留其快照；敏感的寫入操作也應在其交易鎖定下強制檢查擁有權與目前授權。

| 選項 | 說明 |
| --- | --- |
| `expectedIssuer` | 預設為 `omnitron`；設為 `null` 則明確停用核發者檢查 |
| `sessionAuthority` | 每次驗證皆查詢即時工作階段與權限授予；會略過登錄庫模式 |
| `sessionKeyPrefix` | 登錄庫命名空間；預設為 `omni:session:` |
| `cacheTtl` | 已淘汰；此預設設定絕不會快取驗證結果 |
| `cnfHmacSecret` | 比對存取權杖的確認資訊與作用中的重新整理權杖 ID |
| `roleExpander` | 選用的應用程式角色階層 |

簽章驗證可由 `IJWTService` 快取；即時授權則是獨立的決策。在已設定密鑰的標準模式下，若存在 `cnf.fp` 但缺少或變更了作用中的重新整理權杖 ID，該憑證將會被拒絕。不含重新整理權杖 ID 的舊版登錄庫值無法提供此項保證。核發者與驗證者必須就繫結密鑰與輪替協定達成一致。

## 工作階段條件 {#session-conditions}

來自 `@omnitron-dev/access/session-policy` 的 `evaluateSessionPolicy` 為 `requireMfa`、以分鐘為單位的絕對上限 `maxSessionDuration`，以及搭配 IANA 時區的 `timeWindows` 提供純粹的評估函式。請提供原始的工作階段建立時間以及已完成 MFA 的持久化證明；僅完成註冊並不足夠。請在每個受保護的請求與更新時進行評估；更新權杖絕不能重設工作階段存留時間。未知或格式錯誤的條件一律採取失效關閉（fail closed）。

關於周圍的完整生命週期，請參閱 [JWT 設定](./auth.mdx)、[RPC 驗證](../netron/authentication.md) 與[權杖核發](../../auth/token-issuance.md)。
