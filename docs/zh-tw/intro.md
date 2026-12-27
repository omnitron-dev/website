---
sidebar_position: 1
id: "zh-tw/intro"
slug: "/zh-tw/docs/intro"
title: "簡介"
description: "選擇教學課程、檢查執行中的節點、追蹤部署狀態或查詢公開 API。"
locale: "zh-tw"
canonicalId: "intro"
canonicalSha256: "d2e2f69bd6d8d16b"
---

# 開始使用 Omnitron {#get-started-with-omnitron}

建置 TypeScript 服務、連線用戶端，或在您自己的機器上執行服務。從[快速入門](./getting-started/quickstart.md)開始，查看用戶端如何透過 HTTP 呼叫 `signals.read()`。使用 Node.js 與 npm 即可在您的本機機器上執行此範例，無需帳號、資料庫、Docker 或常駐程式。

## 選擇起點 {#choose-a-starting-point}

| 我想… | 從這裡開始 | 檢查結果 |
| --- | --- | --- |
| 安裝套件 | [套件登錄檔](./getting-started/package-registry.md) | 無需登入即可讀取特定版本的 Titan |
| 透過實作學習 | [應用程式教學](./tutorial/index.md) | 從 React 用戶端呼叫服務 |
| 檢查執行中的節點 | [CLI 狀態](./omnitron/cli.md#check-a-running-node) | 比對擁有者、建置版本與子處理程序 |
| 調查單一堆疊 | [建置唯讀指令](./omnitron/cli.md#inspect-one-stack) | 比較應用程式健康狀況與基礎設施就緒狀態 |
| 追蹤發行版本 | [部署檢查](./omnitron/cli.md#trace-a-deployment) | 驗證選定的發行版本與每個執行中的世代 |
| 尋找套件或符號 | [API 索引](./reference/api-index.mdx) | 比對匯入路徑與原始碼以及您的建置版本 |
| 決定系統執行位置 | [隱私權與所有權](./foundations/privacy.md) | 識別每個資料存放區與外部連線 |

## 技術堆疊 {#the-stack}

[Titan](./titan/overview.md) 負責執行您的服務。[Netron](./titan/netron.md) 透過 HTTP 或 WebSocket 將其連線至瀏覽器用戶端。[Prism](./frontend/prism/index.md) 提供 React 元件。[Lumen](./lumen/overview.md) 負責發布文件。

[Omnitron 監督程式](./omnitron/overview.md)為選用元件，可透過 CLI 與 Console 管理處理程序及基礎設施。請參閱[探索節點](./omnitron/architecture.md)，追蹤指令如何流經後端、擁有者與守護程式。

## 跨網路連線的合約 {#contracts-across-the-wire}

當通訊雙方針對同一份合約進行編譯時，共用 TypeScript 型別即可在編譯階段攔截錯誤。在執行時期，請針對獨立部署的服務進行[驗證輸入](./titan/validation/overview.md)、[驗證呼叫端身分](./titan/netron/authentication.md)與[版本控管服務](./titan/netron/services.md)。

## 有規劃地擴充功能 {#add-capabilities-deliberately}

從[開發者地圖](./getting-started/developer-map.md)挑選下一項任務，其中為每份指南都搭配了具體的檢查項目。如需個別套件的生命週期需求與組態設定，請使用 [Titan 模組地圖](./titan/modules/module-map.mdx)。

## 採用設計前請先確認實作狀態 {#read-implementation-status-before-adopting-a-design}

**Design RFC** 代表一份設計提案。例如，[授權設計](./auth/index.md)涵蓋的範圍比監督程式的[操作員角色](./omnitron/auth-rbac.md)更廣。請針對您目前執行的版本查看[相容性](./reference/compatibility.md)與[版本發行說明](./community/changelog.md)。

## 從原始碼進行開發 {#work-from-source}

[平台](https://github.com/omnitron-dev/omni)與[文件](https://github.com/omnitron-dev/website)各自擁有獨立的儲存庫。[貢獻指南](./community/contributing.md)說明了如何驗證這兩者。
