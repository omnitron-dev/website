---
id: "zh-tw/reference/compatibility"
slug: "/zh-tw/docs/reference/compatibility"
title: "相容性與狀態"
description: "執行時期需求、套件邊界、版本控管，以及已實作 API 與設計提案之間的區別。"
locale: "zh-tw"
canonicalId: "reference/compatibility"
canonicalSha256: "0fc9b649dfeaef01"
---

# 相容性與狀態 {#compatibility-and-status}

[API 索引](./api-index.mdx)記錄了公開匯出的 Git 快照。請核對該處顯示的提交紀錄與您使用的建置版本。若是從登錄檔安裝，請查閱隨附的型別宣告與確切套件版本的標籤。[發行說明](../community/changelog.md)提供了已發行功能及其指南的連結。

| 適用項目 | 需求或邊界 |
| --- | --- |
| Titan | Node.js 22 或更新版本（可選用 Bun `>=1.2.0`）、ESM |
| Lumen、`titan-lumen`、`netron-react` 與 `testing` | Node.js 22.12 或更新版本（`>=22.12.0`） |
| Omnitron CLI 與守護行程 | 22.x 為 Node.js 22.14+、23.x 為 23.6+，或 24+（[安裝需求](../getting-started/installation.md#prerequisites)） |
| 原始碼工作區 | pnpm 12.16.1；請使用根目錄 `packageManager` 欄位中指定的版本 |
| TypeScript 應用程式 | 舊版裝飾器與裝飾器中繼資料；請參閱[快速入門](../getting-started/quickstart.md) |
| 瀏覽器 RPC | `netron-browser`；透過 HTTP 與 WebSocket 運作，不相依於特定 UI 框架 |
| React 整合 | `netron-react` 與 Prism；請查閱其 `peerDependencies` 以確認 React 與 UI 相依套件 |
| 其他執行時期 | [跨執行時期測試](../testing/cross-runtime.md)涵蓋部分精選套件；這並不代表守護行程支援 Bun 或 Deno |
| 守護行程 IPC | Unix sockets；在採用守護行程之前，請先驗證您的作業系統與部署目標環境 |
| 基礎設施佈建 | 容器化基礎設施需使用 Docker；[裸機部署](../deployment/bare-metal.md)另有獨立需求 |
| 文件網站 | 獨立的 Lumen 使用端，擁有各自的資訊清單與 TypeScript 版本；未發佈的原始碼請使用標準 SDK 橋接，已發佈的套件則請使用登錄檔鎖定 |

## 已實作 API 與設計提案比較 {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) 與[事件流程](../omnitron/flows.md)包含自 0.4.15 起即已提供的工作流程（目前發行版本：`0.4.43`）。標記為 **Design proposal** 或 **Design RFC** 的頁面描述的是額外保證或應用程式層級的行為。[授權章節](../auth/index.md)即包含此類設計；它並非能一鍵安裝完整權限系統的開關。

守護行程定義了 `admin`、`operator` 與 `viewer` 三種操作員角色。存取權限會根據每個方法明確列出的角色清單進行檢查。控制平面憑證使用獨立的服務身分。關於邊界劃分請參閱 [Auth & RBAC](../omnitron/auth-rbac.md)；應用程式則自行定義終端使用者角色。

## 版本控管 {#versioning}

Omnitron 目前處於 1.0 之前的開發階段，次要版本更新仍可能變更公開合約。升級前請：

1. 閱讀[變更日誌](../community/changelog.md)與相關的遷移指南。
2. 提交套件鎖定檔，並依據該確切的相依圖進行建置。
3. 針對預期合約同時編譯伺服器與用戶端。
4. 實際執行一次真實的 RPC 呼叫、驗證流程與復原程序。
5. 保留先前的應用程式成品以及資料庫復原計畫。

共用型別能在編譯期間攔截不相容的程式碼，但無法阻止已部署的舊版用戶端呼叫新版伺服器。針對這種情況，請規劃向後相容性或協調一致的漸進式部署。

## 回報相容性問題 {#reporting-a-compatibility-problem}

請在 [issue](https://github.com/omnitron-dev/omni/issues) 中附上套件版本、Node.js 版本、作業系統、傳輸協定、編譯器組態以及精簡的重現步驟。
