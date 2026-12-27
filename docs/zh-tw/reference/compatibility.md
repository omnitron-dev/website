---
id: "zh-tw/reference/compatibility"
slug: "/zh-tw/docs/reference/compatibility"
title: "相容性與狀態"
description: "執行時期需求、套件邊界、版本控管，以及已實作 API 與設計提案之間的區別。"
locale: "zh-tw"
canonicalId: "reference/compatibility"
canonicalSha256: "21a21fd8dce5147d"
---

# 相容性與狀態 {#compatibility-and-status}

[API 索引](./api-index.mdx)記錄了公開匯出項目的 Git 快照。請將該處顯示的提交紀錄與您使用的建置版本進行比對。若是透過登錄檔安裝，請參閱隨附的型別宣告檔案以及您確切套件版本對應的標籤。[版本發行說明](../community/changelog.md)提供了已發布功能及其指南的連結。

| 介面層面 | 需求或邊界 |
| --- | --- |
| Titan | Node.js 22 或更新版本、ESM |
| Omnitron CLI 與常駐程式 | Node.js 22.x 需 22.14+、23.x 需 23.6+，或 24+（[安裝需求](../getting-started/installation.md#prerequisites)） |
| 原始碼工作區 | pnpm 12.16.1；請使用根目錄 `packageManager` 欄位指定的版本 |
| TypeScript 應用程式 | 舊版裝飾器（legacy decorators）與裝飾器中繼資料；請參閱[快速入門](../getting-started/quickstart.md) |
| 瀏覽器 RPC | `netron-browser`；支援 HTTP 與 WebSocket，獨立於 UI 框架之外 |
| React 整合 | `netron-react` 與 Prism；請參閱其 `peerDependencies` 以了解 React 與 UI 相依套件需求 |
| 其他執行時期 | [跨執行時期測試](../testing/cross-runtime.md)涵蓋特定套件；並不代表在 Bun 或 Deno 上支援常駐程式 |
| 常駐程式 IPC | Unix sockets；採用常駐程式前，請先驗證您的作業系統與部署目標 |
| 基礎設施佈建 | 容器化基礎設施需使用 Docker；[裸機部署](../deployment/bare-metal.md)另有獨立需求 |
| 文件網站 | 獨立的 Lumen 使用端，擁有各自的資訊清單與 TypeScript 版本；未發布的原始碼請使用標準 SDK 橋接，已發布套件請使用登錄檔鎖定 |

## 已實作的 API 與設計提案 {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) 與 [Event flows](../omnitron/flows.md) 包含可在 0.4.15 中使用的工作流程。標記為 **Design proposal** 或 **Design RFC** 的頁面描述了額外的保證或應用程式層級行為。[授權章節](../auth/index.md)即包含這類設計提案；它並非能一鍵安裝完整權限系統的開關。

常駐程式定義了 `admin`、`operator` 與 `viewer` 等操作員角色。系統會依據每個方法明確列出的角色清單檢查存取權限。控制平面憑證則使用獨立的服務身分。請參閱 [Auth & RBAC](../omnitron/auth-rbac.md) 了解相關邊界；應用程式需自行定義終端使用者角色。

## 版本控管 {#versioning}

Omnitron 目前仍處於 1.0 之前的版本階段，次要版本更新亦可能變更公開合約。升級前請先執行以下步驟：

1. 閱讀[變更日誌](../community/changelog.md)與相關遷移指南。
2. 提交套件鎖定檔，並完全依據該相依性圖表進行建置。
3. 針對目標合約同時編譯伺服器與用戶端。
4. 實際測試一次真實的 RPC 呼叫、驗證流程以及您的復原程序。
5. 保留先前的應用程式產物以及資料庫復原計畫。

共用型別能在編譯期間攔截不相容的程式碼，但無法阻止已部署的舊版用戶端呼叫新版伺服器。針對此情況，請規劃向後相容性或協調一致的發布計畫。

## 回報相容性問題 {#reporting-a-compatibility-problem}

請在 [issue](https://github.com/omnitron-dev/omni/issues) 中附上套件版本、Node.js 版本、作業系統、傳輸方式、編譯器組態以及精簡的重現範例。
