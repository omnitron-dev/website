---
sidebar_position: 2
id: "zh-tw/omnitron/architecture"
slug: "/zh-tw/docs/omnitron/architecture"
title: "架構"
description: "圖解 Omnitron 節點、其擁有者（owner）與守護者（guardian）、私有機群管理、資料流向與更新邊界的指南。"
locale: "zh-tw"
canonicalId: "omnitron/architecture"
canonicalSha256: "66d8a820409a23ab"
---

# 深入單一節點，橫跨整體機群 {#inside-a-node-across-your-fleet}

**節點（node）**是一台執行 Omnitron 執行個體的機器。**堆疊（stack）**則是專案中選定的一組應用程式與基礎架構。您的工作站可以管理本機堆疊與遠端節點；專用的管理伺服器也能完成相同的作業，而不必依賴保持開啟的筆記型電腦。

控制平面完全屬於您自己的安裝環境，您與這些機器之間不需要任何由 Omnitron 營運的雲端服務。請參閱[隱私與所有權](../foundations/privacy.md)以了解維運資料的流向，並參閱[全端架構圖](../foundations/architecture.md)以了解 Titan、Netron、Prism 與 Lumen 如何圍繞監管程序協同運作。

## 單一節點，三項獨立職責 {#component-map}

在**常駐模式（resident mode）**下，後端（backend）負責接收管理請求，擁有者（owner）負責監管應用程式，而守護者（guardian）負責監管後端。將這些職責分離，可在進行相容的後端更新時保留正在執行的應用程式程序。

```mermaid
flowchart TB
  Human["CLI / Console / agent"]
  subgraph Node["One machine under your control"]
    OS["OS service manager"]
    Guardian["Guardian"]
    Backend["Management backend"]
    Owner["Execution owner"]
    Apps["Services and workers"]
    State[("Control state and journals")]
    Infra[("Databases and storage")]
    OS -->|Independent service| Guardian
    OS -->|Independent service| Owner
    Guardian -->|Start and recover| Backend
    Backend -->|Fenced Netron RPC| Owner
    Owner -->|Start, observe and stop| Apps
    Backend --> State
    Owner --> State
    Backend -.->|Provision| Infra
    Apps -->|Application data| Infra
  end
  Human -->|Management API| Backend
```

圖中的狀態圓柱體代表多個儲存庫的集合，而非單一共享交易；每個元件皆擁有各自獨立的持久性紀錄。Docker、PostgreSQL 與應用程式資料也各自擁有獨立的生命週期。

| 元件 | 白話職責說明 | 並不代表 |
| --- | --- | --- |
| **後端（Backend）** | 接收指令、檢查權限、管理專案、發行版本與診斷資訊 | 必須作為每個應用程式父程序的程序 |
| **擁有者（Owner）** | 持有應用程式程序、背景工作者（worker）、執行池與開發監看程序 | 系統管理員帳號或專案擁有者 |
| **守護者（Guardian）** | 持續監管選定的後端世代並協調其替換作業 | 第二台機器或高可用性叢集 |
| **OS 服務管理員** | 在主機上獨立監管擁有者與守護者 | 防止主機或其磁碟遺失的保護機制 |
| **Console** | 顯示後端觀測結果並傳送已授權的請求 | 應用程式狀態的獨立資料來源 |

預設的**耦合模式（coupled mode）**將執行作業保留在後端程序內，因此不具備常駐模式在替換後端時保留應用程式的能力。首次啟用常駐模式需要重新啟動應用程式。受管的常駐監管目前支援 macOS 與 Linux。在選擇更新路徑前，請先閱讀[交接契約](./backend-handoff.md)。

## 探索故障邊界 {#failure-boundaries}

<RuntimeArchitecture hydrate="visible" locale="zh-tw" />

以上為說明性質的情境模擬，並非與您機器的即時連線。失去控制連線代表狀態為**未知（unknown）**，並不代表已停止。替換擁有者與僅替換後端屬於不同的作業，且需要安排應用程式維護時段。

## 解讀 Console 中的執行狀態卡 {#console-execution-card}

以顯示 `Owner PID 12871 · epoch 134 · active` 的狀態卡為例：

| 欄位 | 含義 | 使用方式 |
| --- | --- | --- |
| **Owner PID** | 該機器上擁有者程序的 PID | 用於診斷該程序；單憑 PID 本身並不足以作為持久身分識別 |
| **Epoch** | 本機擁有者／控制器授權授予的世代編號 | 用於區分舊有授權與目前接受的授權；這並非套件版本或應用程式重啟次數計數器 |
| **Active** | 該執行控制授權的階段狀態 | 並不能證明所有應用程式皆處於健康狀態 |
| **Independent OS supervision** | 擁有者與守護者擁有各自獨立的主機服務監管機制 | 後端重啟時不必然會終止應用程式程序樹 |
| **Guardian PID** | 在本機負責監管後端世代的程序 | 將後端監管與應用程式監管分開診斷 |
| **Last owner observation** | 後端上次取得擁有者觀測結果的時間 | 用於判斷資料新鮮度；過時的觀測結果並不能作為程序已停止的證據 |

應用程式與堆疊名稱皆由所屬專案自行命名，並非此架構圖中的額外角色。應用程式健康狀態、發行版本確認與控制器連線狀態各自為獨立的觀測項目。

## 從工作站擴展至私有機群 {#cluster-subsystem}

```mermaid
flowchart TB
  Engineer["Engineer: browser, CLI or mobile browser"]
  subgraph Control["Choose where management runs"]
    Workstation["Workstation controller"]
    Server["Always-on controller in management network"]
  end
  subgraph Fleet["Your enrolled nodes"]
    A["Node A: backend, owner, applications"]
    B["Node B: backend, owner, applications"]
    C["Node C: backend, owner, applications"]
  end
  Engineer -->|Option A| Workstation
  Engineer -->|Option B| Server
  Workstation -->|Configured authenticated connections| A
  Server -->|Configured authenticated connections| B
  Server -->|Configured authenticated connections| C
  A -.->|Configured operational data path| Storage
  B -.->|Configured operational data path| Storage
  C -.->|Configured operational data path| Storage
  Storage[("Your controller database and release storage")]
```

這些只是部署位置的選項，而非指示您建立兩個彼此競爭的控制器。請選擇單一控制器拓撲與授權原則。部署於 DMZ 的控制器需要明確設定連往已註冊節點的防火牆路由；單純將主機放入 DMZ 並不會自動建立安全邊界。

**機群（Fleet）**提供清單盤點與遠端操作功能；**叢集協調（Cluster coordination）**則可選擇性地提供以 PostgreSQL 為基礎的授權租約。兩者皆不會自動搬移資料庫、將執行中的程序遷移至其他主機，或確保所有操作在網路分區下皆能安全執行。每項操作都需要接收端進行授權檢查，並產生可觀測的結果。已實作的契約細節請參閱[叢集指南](./cluster.md)。

關閉瀏覽器或工作站斷線本身並不會停止遠端節點上的常駐應用程式，但即時管理與觀測功能需要連線恢復後才能運作。此外，應用程式仍會受限於其自身的資料與網路相依性。

## 追蹤啟動請求的流程 {#orchestrator-subsystem}

```mermaid
sequenceDiagram
  participant User as CLI / Console / agent
  participant Backend as Backend
  participant Owner as Resident owner
  participant App as Application
  User->>Backend: Start the selected project and stack
  Backend->>Backend: Check authority, configuration and release selection
  Backend->>Owner: Scoped launch request with current authority
  Owner->>Owner: Validate intent and launch generation
  Owner->>App: Start the selected runtime
  App-->>Owner: Process and declared readiness observations
  Owner-->>Backend: Observed execution result
  Backend-->>User: Result and release evidence
```

協調器（orchestrator）會解析選定的應用程式相依圖並啟動其程序。開發模式可以建置原始碼並監看變更；選定的發行版本則會執行其保留的建置產物（artifact）。程序分支（fork）成功、健康檢查探測通過以及發行版本確認，分別代表不同的事實陳述。請依據產生的觀測結果進行判斷，切勿將已送出的指令直接視為執行成功。

## 與節點建立連線 {#the-three-planes}

Netron 提供 RPC 契約。傳輸層與呼叫端身分決定了用戶端如何存取這些契約；應用程式 RPC 服務與管理 API 擁有各自獨立的授權邊界。

### 本機管理 Socket {#1-management-plane--unixomnitrondaemonsock}

本機管理路徑通常為 `~/.omnitron/daemon.sock`，其檔案系統權限會將存取限制在執行個體所屬的帳號。本機 Socket 存取屬於高權限操作；切勿僅因某個程序位於本機，就將該 Socket 共用給不受信任的程序。

### 遠端 RPC {#2-public-tcp-plane--tcp00009700}

設定完成的 TCP 接聽器（listener）會為已通過驗證的遠端用戶端提供服務。當省略 `host` 時，`effectiveBindHost()` 針對 `master`（預設角色）會預設為 `127.0.0.1`，針對 `slave` 則預設為 `0.0.0.0`；一個可用的遠端部署需要明確規劃接聽器與網路原則。RPC 驗證並不等於傳輸加密：請依據部署環境設定適當的安全網路或加密傳輸方式。

### 瀏覽器 RPC {#3-http--ws-plane--http00009800}

在標準的託管 Console 設定中，nginx 會提供網頁打包檔案（web bundle），並將 Netron HTTP 與 WebSocket 請求代理轉發至後端。當設定 `httpPort: 9800` 時，對外 Console 會位於 `9800`，而後端橋接通訊埠則為 `9801` 與 `9802`。請參閱[組態指南](./configuration.md)以設定選定的主機與通訊埠；這些連接埠編號並不代表必須暴露於公開網際網路。

### 驗證與角色 {#auth-model--three-roles}

守護程序（daemon）的 `viewer`、`operator` 與 `admin` 角色用於控制管理方法的存取權限，驗證端點則擁有各自的原則。無論請求來自 CLI、Console 還是代理程式轉接器（agent adapter），皆會套用相同的後端檢查機制。詳見[驗證與 RBAC](./auth-rbac.md)。

## 啟動、替換與復原 {#daemon-lifecycle}

常駐模式的啟動流程會建立擁有者、守護者與選定的後端，協調持久性的專案預期狀態（intent）並觀測應用程式。相容的後端交接會在擁有者維持存活的同時，檢查候選後端、記錄檢查點、移交控制權並驗證復原狀態。

**擁有者更新（owner update）**會停止並重建應用程式執行主機。其更新計畫必須明確列出要重新啟動的堆疊、維持停止的堆疊、保留的基礎架構，以及復原所需的先前建置產物。後端復原（rollback）無法撤銷應用程式的資料庫遷移（migration）。若發生整台主機故障，必須還原主機及其持久性資料，而不僅僅是重新連線 Console。

### 程序身分識別 {#pid-manager}

PID 檔案與私有執行時期紀錄用於識別本機程序，各項操作亦會繫結至擁有者身分、授權世代與執行時期佐證。切勿將被重複使用的 PID 視為先前程序仍存活的證明。

### 持久性狀態 {#state-store--statejson}

控制狀態以 SQLite 作為儲存後端。後端的 `data/daemon-state.db` 儲存登錄資訊與預期狀態；常駐執行則有獨立的 `execution/state.db`；執行時期選擇器另有獨立的 `runtime/state.db`；日誌傳遞則使用獨立的日誌檔（journal）。舊有的 `state.json` 設定僅作為舊版狀態的匯入路徑，而非目前的權威儲存模型。

持久化預期狀態說明了「應該執行什麼」，而程序觀測結果則說明「實際觀察到什麼」。已儲存的觀測結果無法證明程序目前仍然存活。切勿透過清除控制狀態來解決未知的執行結果。

### 排程工作 {#daemon-scheduler}

排程執行的診斷、備份與狀態協調作業各自具有執行與資源成本。更新准入檢查（update admission）會在汰換控制器前先檢查尚未完成的作業。長時間執行的工作需要有明確的執行時間邊界與紀錄結果；單靠週期性計時器並不構成持久性排程。

## 基礎架構維持獨立的生命週期 {#infrastructure-subsystem}

後端會解析宣告的資源並呼叫對應的基礎架構提供者（provider）。Docker 負責管理容器與磁碟區（volume）；資料庫負責管理自身的持久性紀錄；而應用程式擁有者則負責管理應用程式的執行。

經過審核的應用程式重啟可以保留現有的容器與資料；而基礎架構宣告的變更則可能需要獨立進行容器更新。請在計畫中檢查原生資源識別碼、磁碟區保留策略與備份還原方案，切勿假設所有重啟都具有相同效果。請參閱[基礎架構](./infrastructure.md)與[發行就緒檢查](./release-readiness.md)。

## 操作員服務與 Console {#built-in-rpc-services}

專案、發行版本、備份、檔案、終端機與監控服務公開了具備權限範圍的後端操作。[服務參考](./services-reference.md)列出了這些服務的方法契約；實際可用性取決於守護程序角色與組態設定。

### Console 託管 {#webapp-host}

Console 是一個 Prism/React 用戶端。其前端可以獨立於應用程式發行版本之外進行替換，但前後端契約必須保持相容。Console 中的表格與健康狀態卡會顯示後端的觀測結果，並包含這些觀測資料是否為最新狀態的資訊。

## 追蹤維運資料流向 {#data-flow--log-shipping}

```mermaid
flowchart LR
  App["Application output"] --> Journal[("Local delivery journal")]
  Journal --> Files["Rotated log files"]
  Journal --> Backend["Backend collector"]
  Backend --> Store[("Configured log storage")]
  Store -.->|Optional fleet replication| Controller[("Your controller database")]
```

傳遞消費者（consumer）會自行確認其讀取進度。紀錄必須保留至必要的消費者確認接收完成為止。因此，斷線的收集器可能會造成待處理積壓（backlog）並消耗磁碟空間。這些屬於受您儲存原則管控的維運資料，而非強制回傳給供應商的分析資料流。

### 指標 {#data-flow--metrics-aggregation}

程序觀測結果會寫入本機歷史紀錄與複寫寄件匣（replication outbox）。控制器會拉取待處理紀錄並持久化產生的歷史資料。圖表應能區分「遺失取樣」與「正常的零值」。有關收集、保留與儲存診斷的詳細說明，請參閱[可觀測性指南](./observability.md)。

### 叢集授權 {#data-flow--leader-election-cluster-mode}

啟用後，PostgreSQL 會序列化控制器租約的取得與續約作業。其 epoch 屬於叢集授權，與 Console 中顯示的本機擁有者 epoch 不同。受支援的接收端會在執行受保護的副作用（effect）前驗證授權。這並非獨立的共識法定人數（consensus quorum）機制，也不能作為自動容錯移轉（failover）的一般性保證。請參閱[授權與效應隔離（effect fencing）](./cluster.md#authority-and-effect-fencing)。

### 控制儲存與應用程式儲存 {#database-and-diagnostics-boundaries}

控制平面資料庫儲存操作紀錄與觀測結果；應用程式資料庫則儲存該應用程式的業務紀錄。在診斷資料庫時請務必選擇對應的專案與堆疊；控制器資料庫顯示綠燈，並不能證明專案資料庫可連線、處於健康狀態或已完成備份。

## 整合各個環節 {#putting-it-together}

請先從[組態](./configuration.md)與[專案／堆疊模型](./projects.md)開始了解，接著選擇適合的[發行工作流程](./releases.md)。進行控制器更新時請使用[後端替換](./backend-handoff.md)，而當必須變更執行主機時，請使用其中獨立的擁有者移轉程序。[彈性控制平面設計](./resilient-control-plane.md)明確標示了各項提案與能力缺口，並非代表所有安裝環境皆已提供這些保證。
