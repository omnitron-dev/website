---
sidebar_position: 6
id: "zh-tw/auth/mental-model"
slug: "/zh-tw/docs/auth/mental-model"
title: "心智模型"
description: "從已驗證的執行者追蹤至權限與資源，解析應用程式存取決策的流程。"
locale: "zh-tw"
canonicalId: "auth/mental-model"
canonicalSha256: "50b7a311ca757997"
---

# 心智模型 {#mental-model}

:::caution{title="設計 RFC"}
本頁說明目標授權模型。Omnitron 目前僅提供基礎驗證介面；下方呈現的角色／權限／條件／RLS 分層架構僅作為設計參考。
:::

```mermaid
flowchart TB
  Token["Verified JWT: sub, roles, permissions, pv, sid, cnf.fp"]
  Counter[("Permission version in Redis")]
  Invocation["Netron invocation wrapper"]
  Context["Admitted AuthContext"]
  Token --> Invocation
  Counter -->|Check permission version| Invocation
  Invocation -->|Admit request| Context
  Context --> Gate["Authorization gate"]
  Context --> RLS["Kysera row-level policies"]
  Context --> Policy["Organization policy"]
  Context --> Service["Service permission checks"]
  Gate --> Audit["Privileged-action audit"]
  RLS --> Audit
  Policy --> Audit
  Service --> Audit
```

共分為四個層級。它們共用**同一個**身分識別（由 JWT 解析出的 `AuthContext`）、**同一個**權限比對器（位於 `netron/auth/utils.ts` 的 `permissionMatches` / `hasPermission`）、**同一個**計數器（`perm-v:{userId}`），以及**同一個**稽核接收端（`audit_logs`）。

## 第 1 層 — 角色 {#layer-1--roles}

每位使用者擁有一個或多個角色，每個角色對應一組預設權限集合。角色的粒度較粗——全平台少於十個，每個組織僅有少數幾個。階層述詞（`canModerateUserWithRole`）位於 `@yourorg/auth-utils/role-hierarchy`，且是唯一會使用角色優先順序編號的消費者；需要檢查特定能力的關卡會檢查**權限**，而非角色。

## 第 2 層 — 權限 {#layer-2--permissions}

標準登錄表中的字串，由 `permissionMatches` 進行比對，並在簽發時寫入 JWT。`.*` 萬用字元會展開為該前綴底下的所有鍵值集合（不含星號的單純前綴*並非*階層式授權——它只會比對完全相符的鍵值）。該比對器是判斷「這組已授予的權限集合是否授權此項所需權限？」的**唯一真實來源**——在平台與組織範圍、伺服器端的 `@Auth` 裝飾器、@kysera/rls 策略 ctx，以及前端的 `<PermissionGuard>` / `usePermission()` 上皆維持完全一致的使用方式。

## 第 3 層 — ABAC 條件 {#layer-3--abac-conditions}

當「角色＋權限」仍不足夠時，可透過 `PolicyDefinition` 附加屬性測試：時間區間、近期的進階驗證 MFA、請求 IP、功能旗標、速率限制。內建工廠函式已涵蓋常見型態；自訂策略則是註冊於 `PolicyEngine` 上的純粹物件，並透過 `{and|or|not}` 進行組合。

## 第 4 層 — RLS {#layer-4--rls}

@kysera/rls 策略會在每次資料庫查詢時觸發，並取用與應用程式端關卡相同的 `AuthContext`。STRICT 層級（`audit_logs`、`platform_roles`、`users`、`user_sessions`、`organization_roles`）在缺少驗證脈絡時會採失效關閉機制——沒有脈絡的原始 SQL 無法繞過外洩。其他資料表則對匿名讀取採取寬鬆模式。

## 即時傳播 {#live-propagation}

每次異動使用者的有效權限集合時，都會遞增 `perm-v:{userId}`。呼叫包裝器會在每次呼叫時，將 JWT 中的 `pv` 快照與即時計數器進行比對；若不一致 ⇒ 觸發重新整理權杖流程 ⇒ 核發包含最新集合的新 JWT。傳播延遲上限僅為一次 RPC 往返時間——無需重新登入。

## 為何採用單一心智模型？ {#why-one-mental-model}

在統一之前：

- 平台範圍比對器（`shared/permissions.ts`）僅接受 `.*` 萬用字元。
- 組織範圍比對器（`dynamic-policy.service.ts`）會走訪區段萬用字元，同時支援階層式前綴授權。
- 兩份登錄表（`shared/permissions.ts` 與 org-roles JSON）可能彼此不一致。
- 前端有三份 `ADMIN_ROLES = ['admin','superadmin']` 副本各自產生偏移。
- `audit_logs` 採用了直通式的 RLS 策略。
- `/admin` 路由以手寫的角色集合進行把關，卻在無意間排除了版主與安全性層級。

上述每一項都曾是實際發生的錯誤。上述架構透過讓各層級共用底層基礎來杜絕這些問題——當某項操作出現預期外的授權（或未授權）結果時，只有唯一一個地方需要檢查。

## 延伸閱讀 {#see-also}

- [權限](./permissions.md) — 語法、比對器與登錄表。
- [個別使用者覆寫](./overrides.md) — 疊加式授權與即時傳播。
- [ABAC 條件](./abac-conditions.md) — 非權限類型的關卡。
- [RLS 橋接](./rls-bridge.md) — 資料庫層級強制執行與 permVer 接線。
- [稽核軌跡](./audit-trail.md) — 責任歸屬層。
