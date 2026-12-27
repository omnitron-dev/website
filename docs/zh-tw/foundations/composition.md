---
id: "zh-tw/foundations/composition"
slug: "/zh-tw/docs/foundations/composition"
title: "組合與建置邊界"
description: "先選用精簡的原語，再有意識地加入傳輸層、使用者介面與基礎設施。"
locale: "zh-tw"
canonicalId: "foundations/composition"
canonicalSha256: "d544ffbebc48c110"
---

# 組合與建置邊界 {#composition-and-build-boundaries}

請依據職責選擇套件。共享的網域政策應該不需要伺服器容器就能執行；瀏覽器元件則不應匯入資料庫或 JWT 程式碼。請將應用程式目錄、業務不變量與資料所有權保留在應用程式中，並只在需要的邊界處加入框架配接器。

| 需求 | 最小相關介面 | 需要時再加入 |
| --- | --- | --- |
| 角色與權限決策 | `@omnitron-dev/access` | 平台預設集、工作階段驗證器、資源配接器 |
| 瀏覽器 RPC | `@omnitron-dev/netron-browser/client` | React 繫結與開發者工具 |
| React 介面原語 | `@omnitron-dev/prism/ui` | 地圖、編輯器、知識圖譜及其 CSS 進入點 |
| 服務程序與 DI | `@omnitron-dev/titan/application` | 身份驗證、資料庫、快取與其他模組 |
| 物件位元組 | `@omnitron-dev/titan-storage` | 應用程式中繼資料、配額、所有權與共享 |
| 程序監管 | `@omnitron-dev/omnitron` | 部署、遙測與維運工作流程 |

## 保持政策的可攜性 {#keep-policy-portable}

將角色定義與權限目錄放在共享的應用程式套件中。伺服器用它來強制執行控制；UI 則用它來提供操作提示。權杖核發器與驗證器也會使用相同的展開邏輯。請將階級與繼承分離，以免各自獨立的能力變成單一的線性階梯。[存取政策指南](../auth/access-policy.md)中收錄了可執行的原語。

配接器負責將已驗證的上下文與網域狀態轉換為該政策。它們掌管租戶隔離、交易邊界、快取失效以及失敗行為。查詢失敗絕不能意外產生無限制的權限集合。切勿將應用程式服務名稱或結構描述設為框架預設值。

## 將高成本功能留在匯入邊界後方 {#keep-expensive-features-behind-an-import-boundary}

請從 `/ui` 匯入 Prism UI 原語。地圖、研究編輯器或知識圖譜應僅在實際使用該功能的地方，從各自的公開進入點載入，並明確匯入其樣式表。[Prism 指南](../frontend/prism/index.md)與[API 索引](../reference/api-index.mdx)列出了支援的路徑。

請對共享合約使用 `import type`。避免使用同時重新匯出瀏覽器政策與 Node 配接器的共享桶檔（barrel）：對該桶檔求值可能會將伺服器程式碼拉入瀏覽器建置中。套件資訊清單中的 `exports` 才是受支援的邊界；原始碼目錄並不會自動成為公開的匯入路徑。

## 驗證建置產物 {#verify-the-artifact}

型別檢查只能證明型別相容性。您還必須建置實際的瀏覽器與伺服器進入點、檢查其包含的模組，並在取用端測試打包後的套件。請分別量測獨立測試案例與整個應用程式區塊的大小。為小型原語維持回歸預算，並實際確認搖樹最佳化（tree shaking）的效果，而非假設 `sideEffects: false` 就能保證每個取用端的打包結果。

在進行框架開發時，請使用工作區相依性。對於尚未發布至登錄庫的取用端，將附帶內容摘要與鎖定檔案的套件封存檔納入版控，可在不同機器間保持可攜性。本機絕對符號連結只是開發時的權宜做法，而非可重現的發行相依性。
