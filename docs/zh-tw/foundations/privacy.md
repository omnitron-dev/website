---
id: "zh-tw/foundations/privacy"
slug: "/zh-tw/docs/foundations/privacy"
title: "隱私與所有權"
description: "自架全端平台：您的程式碼、營運資料、憑證與控制平面位於何處，以及您可以選擇哪些連線。"
locale: "zh-tw"
canonicalId: "foundations/privacy"
canonicalSha256: "6e225549c3965cca"
---

# 您的系統。您的邊界。 {#your-system-your-boundary}

Omnitron 專為希望建置並營運完整系統，同時不必將控制平面或營運資料交給軟體供應商的使用者而打造。由您決定使用的機器、儲存空間、網路與可進行管理的人員。控制平面執行於您自己的基礎設施上。安裝 SDK 時，您的套件管理員會向 [Omnitron 套件登錄庫](../getting-started/package-registry.md) 發送套件請求。下載為公開進行。請將發佈憑證與安裝及執行時期環境分開保存。

這正是打造全端架構的原因。**Titan** 執行應用程式邏輯，**Netron** 負責連線通訊，**Prism** 建構使用者介面，**Lumen** 發佈技術文件與知識，而 **Omnitron supervisor** 則維運其行程與基礎設施。同一套系統可執行於開發機器、私有伺服器或由您管理的雲端主機上。託管方式完全由您自主選擇。

## 隱私是一種架構邊界 {#privacy-is-an-architectural-boundary}

```mermaid
flowchart TB
  Engineer["Engineer or authorised agent"]
  Visitor["Application user"]
  subgraph Boundary["Infrastructure and access policies you control"]
    Control["Omnitron CLI, Console and backend"]
    Runtime["Titan applications and Netron services"]
    Data[("Application data")]
    Operations[("Operational logs, metrics and history")]
    Artifacts[("Releases and backups")]
    Docs["Lumen documentation and local search"]
    Control -->|Manage| Runtime
    Runtime -->|Read and write| Data
    Runtime -->|Operational signals| Operations
    Control --> Artifacts
  end
  Engineer -->|Authenticated management| Control
  Visitor -->|Your application interface| Runtime
  Visitor -->|Read and search| Docs
```

內建的營運遙測資料專為**您的維運人員**所設計：包含應用程式日誌、行程量測數據與部署歷史紀錄。本機中繼會將資料寫入已設定的 Omnitron 日誌收集器。機群複寫則會將紀錄傳送至您設定的控制端（controller）。這些路徑皆不需要產品分析帳戶或由 Omnitron 維運的收集端點。

自架部署讓這道邊界清晰可檢視，但不會自動讓每個應用程式都保持私密。其餘的資料流向仍取決於您的應用程式程式碼、外部整合、託管供應商與網路原則。

## 掌握各類資料的流向 {#know-where-each-kind-of-data-goes}

| 資料 | 擁有者與目的地 | 您能決定的事項 |
| --- | --- | --- |
| 應用程式紀錄與媒體檔案 | 您應用程式的資料庫與物件儲存 | 存取權限、保留期限、加密與備份 |
| 應用程式 stdout、stderr 與生命週期事件 | 本機傳送日誌（journal）、已設定的日誌儲存與選用的機群複寫 | 應用程式輸出的內容、誰可讀取以及保存時間 |
| 行程指標與控制歷史紀錄 | 節點儲存空間與已設定的控制端資料庫 | 機群成員資格、存取權限與保留期限 |
| 原始碼與發行成品 | 工作目錄樹、已安裝的執行時期目錄與已設定的發行儲存 | 套件登錄庫、建置機器、成品存取權限與發行版本選擇 |
| 備份 | 您在備份設定中選定的目的地 | 排程、保留期限、復原存取權限與刪除機制 |
| 憑證 | 已設定的密鑰提供者與授權行程所需的憑證 | 提供者、金鑰、輪替策略與行程存取權限 |
| 文件搜尋 | 讀者瀏覽器中的靜態搜尋索引 | 發佈哪些內容；私密內容必須在發佈前排除 |

營運紀錄可能包含敏感資料。目的地為私有並不代表將密碼寫入日誌就是安全的。請在源頭限制擷取範圍，並謹慎授予診斷存取權限。請參閱[可觀測性](../omnitron/observability.md)、[密鑰管理](../omnitron/cli.md#secrets-encrypted-at-rest)與[備份](../omnitron/cli.md#backups)。

## 連線是架構設計的一環 {#connections-are-part-of-the-design}

執行控制平面並不需要連線至任何 Omnitron 雲端服務。其他連線各自有明確用途：

- **安裝與佈建（provisioning）**可能會從已設定的登錄庫與上游發佈服務下載套件、Node.js、原始碼或容器映像。自架執行時期不等同於離線安裝程式。
- **遠端管理**會連線至您註冊的節點。SSH 主機身分驗證與 RPC 權限驗證是彼此獨立的檢查機制。僅憑成功的 SSH 登入，並不會自動授權 Console 中的所有操作。
- **機群可觀測性**會將節點連線至您設定的控制端與儲存空間。控制端可以是工作站或管理網路中的伺服器；其所在位置不由軟體供應商規定。
- **選用整合**在啟用設定後，可能會連線至外部郵件、儲存、監控或應用程式服務。請在您的部署規劃中一併審查這些目標端點。

本手冊會隨網站一同提供字型與搜尋索引，搜尋功能於本機執行。點擊外部原始碼連結將會離開本站，而開啟地圖範例則可能會連線至該範例所選用的圖磚供應商。靜態網站託管服務亦可能有其自身的存取日誌政策。

## 控制權必須保持可稽核與可歸責 {#control-must-remain-accountable}

隱私、安全性與可靠性分別解決不同層面的問題：

| 問題 | 機制 |
| --- | --- |
| 誰會收到資料？ | 由您掌控且明確指定的儲存與網路目的地 |
| 誰可以變更系統？ | 經過驗證的 RPC、維運人員角色、私有本機 socket 與受信任的節點身分 |
| 某項操作實際變更了什麼？ | 限定範圍的計畫、已記錄的修訂版本、發行識別碼與操作收據 |
| 控制平面中斷時什麼能持續運作？ | 在常駐模式下，具備獨立的應用程式所有權、持久性日誌（journal）與受監管的後端復原機制 |
| 更新失敗後如何復原？ | 保留的成品、經審查的回滾流程與可觀測的就緒狀態；應用程式資料遷移則需另行規劃復原方案 |

CLI、Console 與代理程式（agent）整合皆使用同一套後端服務。代理程式僅應獲得符合其任務需求的權限。連線代理程式或使用具型別的 RPC，並不代表其指令必然可信或動作絕對不會出錯。[存取模型](../omnitron/auth-rbac.md)與[操作範圍](../omnitron/projects.md)定義了具體的權限邊界。

## 完整堆疊，但不強制採用每一層 {#full-stack-without-mandatory-adoption-of-every-layer}

當您需要從應用程式程式碼到維運作業的單一貫穿路徑時，可使用完整平台。若只需解決特定範圍的問題，亦可單獨使用個別套件：Titan 服務可直接於 Node.js 下執行，而 Lumen 手冊也可作為靜態檔案提供服務。在這些使用情境下，supervisor 為選用項目。

本平台使用開放原始碼相依套件與系統設施；它並不宣稱能消除軟體供應鏈風險或免除強化主機安全的需求。其責任在於讓自身的邊界保持明確且可審查。[全端架構圖](./architecture.md)說明了各套件如何協同運作；[節點內部構造](../omnitron/architecture.md)則展示了控制與執行層的位置。
