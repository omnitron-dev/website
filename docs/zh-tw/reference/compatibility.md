---
id: "zh-tw/reference/compatibility"
slug: "/zh-tw/docs/reference/compatibility"
title: "相容性與狀態"
description: "執行時期需求、套件邊界、版本控制，以及已實作 API 與設計提案之間的區別。"
locale: "zh-tw"
canonicalId: "reference/compatibility"
canonicalSha256: "5618657cde939645"
---

# 相容性與狀態 {#compatibility-and-status}

[API 索引](./api-index.mdx)記錄了公開匯出的 Git 快照。請將該處顯示的提交紀錄與您使用的組建版本進行比對。若是透過登錄檔安裝，請查閱隨附的型別宣告以及與您套件版本完全相符的標籤。[版本發布說明](../community/changelog.md)提供了已發布功能及其指南的連結。

| 介面 | 需求或邊界 |
| --- | --- |
| Titan | Node.js 22 或更新版本（可選 Bun `>=1.2.0`），ESM |
| Lumen、`titan-lumen`、`netron-react` 與 `testing` | Node.js 22.12 或更新版本（`>=22.12.0`） |
| Omnitron CLI 與守護行程 | 22.x 需 Node.js 22.14+、23.x 需 23.6+，或 24+（[安裝需求](../getting-started/installation.md#prerequisites)） |
| 儲存工作日誌（`openStorageJournal`） | POSIX 主機與支援 `enableDefensive` 及 `StatementSync.prototype.iterate` 的 Node.js `node:sqlite`（測試基準：Node.js 24.13.0） |
| 原始碼工作區 | pnpm 12.31.0；請使用根目錄 `packageManager` 欄位中的版本 |
| TypeScript 應用程式 | 舊版裝飾器與裝飾器中繼資料；請參閱[快速入門](../getting-started/quickstart.md) |
| 瀏覽器 RPC | `netron-browser`；HTTP 與 WebSocket，獨立於 UI 框架 |
| React 整合 | `netron-react` 與 Prism；請查閱其 `peerDependencies` 以了解 React 與 UI 相依套件 |
| 其他執行時期 | [跨執行時期測試](../testing/cross-runtime.md)涵蓋特定套件；但並未驗證 Bun 或 Deno 上的守護行程支援 |
| 守護行程 IPC | Unix sockets；在採用守護行程前，請先驗證您的作業系統與部署目標 |
| 基礎設施佈建 | 容器化基礎設施使用 Docker；[裸機部署](../deployment/bare-metal.md)另有個別需求 |
| 文件網站 | 具備專屬清單與 TypeScript 版本的獨立 Lumen 使用端；針對未發布的原始碼請使用標準 SDK 橋接，針對已發布的套件則使用登錄檔鎖定檔 |

## 已實作 API 與設計 {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) 與[事件流程](../omnitron/flows.md)包含自 0.4.15 起提供的工作流程（目前版本：`0.4.48`）。標註為 **設計提案** 或 **設計 RFC** 的頁面描述了額外的保證或應用程式層級行為。[授權章節](../auth/index.md)包含此類設計；它並非用來安裝完整權限系統的開關。

守護行程定義了 `admin`、`operator` 與 `viewer` 操作者角色。系統會依據每個方法的明確角色清單檢查存取權限。控制平面憑證使用獨立的服務身分。關於邊界說明請參閱[驗證與 RBAC](../omnitron/auth-rbac.md)；應用程式則自行定義其終端使用者角色。

## 版本控制 {#versioning}

Omnitron 仍處於 1.0 之前的開發階段，次要版本更新可能會變更公開合約。升級前請執行以下步驟：

1. 閱讀[變更日誌](../community/changelog.md)與相關的遷移指南。
2. 提交套件鎖定檔，並根據該確切相依性圖表進行組建。
3. 針對目標合約同時編譯伺服器端與用戶端。
4. 執行實際的 RPC 呼叫、驗證流程以及復原程序測試。
5. 保留先前的應用程式產物與資料庫復原計畫。

共用型別能在編譯期間攔截不相容的程式碼，但無法阻止已部署的舊版用戶端呼叫新版伺服器。請為此情況規劃向後相容性或協調一致的發布計畫。

## 回報相容性問題 {#reporting-a-compatibility-problem}

請在 [issue](https://github.com/omnitron-dev/omni/issues) 中附上套件版本、Node.js 版本、作業系統、傳輸層、編譯器設定以及一個精簡的重現範例。
