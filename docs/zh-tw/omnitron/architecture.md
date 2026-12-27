---
sidebar_position: 2
id: "zh-tw/omnitron/architecture"
slug: "/zh-tw/docs/omnitron/architecture"
title: "架構"
description: "Omnitron 節點、其 Owner 與 Guardian、私有節點群管理、資料流向與更新邊界的圖解指南。"
locale: "zh-tw"
canonicalId: "omnitron/architecture"
canonicalSha256: "ec1dffaf3c549fa7"
---

# 在單一節點內。跨越您的節點群。 {#inside-a-node-across-your-fleet}

**節點 (node)** 是指執行 Omnitron 執行個體的機器；**堆疊 (stack)** 則是為特定專案所選取的一組應用程式與基礎設施。您的工作站可以管理本機堆疊與遠端節點；專用的管理伺服器也能執行相同操作，而不必依賴保持開啟的筆記型電腦。

控制平面完全歸屬於您的安裝環境。您與這些機器之間不需要任何由 Omnitron 營運的雲端服務。請參閱[隱私與擁有權](../foundations/privacy.md)以了解維運資料的去向，並參閱[全端架構總覽](../foundations/architecture.md)以了解 Titan、Netron、Prism 與 Lumen 如何圍繞監督程式協作。

## 單一節點，三項明確職責 {#component-map}

在**常駐模式 (resident mode)** 下，Backend 負責接收管理請求，Owner 負責監督應用程式，而 Guardian 則負責監督 Backend。將這三項職責分離後，相容的 Backend 更新就能在不中斷運作的情況下保留執行中的應用程式程序。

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

狀態圓柱體代表多個儲存區的集合，而非單一共享交易。每個元件各自擁有自己的持久紀錄；Docker、PostgreSQL 與應用程式資料也各自擁有獨立的生命週期。

| 元件 | 白話職責說明 | 並不代表 |
| --- | --- | --- |
| **Backend** | 接收指令、檢查權限、管理專案、發布版本與診斷資訊 | 必須作為所有應用程式父程序的行程 |
| **Owner** | 持有應用程式程序、背景工作者、資源池與開發模式檔案監看 | 管理員帳號或專案擁有者 |
| **Guardian** | 持續監督所選取的 Backend 世代，並協調其替換作業 | 第二台機器或高可用性叢集 |
| **作業系統服務管理程式** | 在主機上獨立監督 Owner 與 Guardian | 能夠防範主機或其磁碟損毀的保護機制 |
| **Console** | 顯示 Backend 觀測結果並發送經過授權的請求 | 應用程式狀態的獨立權威來源 |

預設的**耦合模式 (coupled mode)** 將執行作業保留在 Backend 程序內，不具備常駐模式那種可保留應用程式的 Backend 替換能力。首次啟用常駐模式時必須重新啟動應用程式。目前受管理的常駐監督功能主要支援 macOS 與 Linux。選擇更新路徑前，請先閱讀[交接合約](./backend-handoff.md)。

## 探索故障邊界 {#failure-boundaries}

<RuntimeArchitecture hydrate="visible" locale="zh-tw" />

以上為說明用情境，並非與您機器建立的即時連線。控制連線中斷代表狀態**未知**，而非已停止。替換 Owner 與僅替換 Backend 屬於不同的操作，且需要排定應用程式維護時窗。

## 判讀 Console 中的執行狀態卡 {#console-execution-card}

以 `Owner PID 12871 · epoch 134 · active` 這類卡片為例：

| 欄位 | 意義 | 使用方式 |
| --- | --- | --- |
| **Owner PID** | 該機器上 Owner 程序的 ID | 用於診斷該程序；單憑 PID 本身並非持久識別 |
| **Epoch** | 本機 Owner／Controller 授權核發的世代編號 | 用於區分舊授權與目前受認可的授權；這不是套件版本或應用程式重啟計數器 |
| **Active** | 該執行控制授權的階段 | 這並不能證明所有應用程式都處於健康狀態 |
| **Independent OS supervision** | Owner 與 Guardian 擁有各自獨立的主機服務監督 | Backend 重新啟動時不需要一併終止應用程式程序樹 |
| **Guardian PID** | 負責監督 Backend 世代的本機程序 | 將 Backend 監督與應用程式監督分開診斷 |
| **Last owner observation** | Backend 上一次取得 Owner 觀測結果的時間 | 用於判斷資料新鮮度；觀測資料過期並不代表程序已經停止 |

應用程式與堆疊名稱皆由所屬專案自行決定，在此圖表中並非額外角色。應用程式健康度、發布確認與 Controller 連線狀態屬於各自獨立的觀測項目。

## 從工作站到私有節點群 {#cluster-subsystem}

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

這些屬於部署位置選項，而非指示您建立兩個彼此競爭的 Controller。請選擇單一 Controller 拓撲與授權原則。位於 DMZ 中的 Controller 需要連往其納管節點的明確防火牆路由；單純將主機放入 DMZ 本身並不會構成安全邊界。

**節點群 (Fleet)** 提供資產清冊與遠端操作能力。**叢集協調 (Cluster coordination)** 則可選擇性提供由 PostgreSQL 支援的授權租約。兩者皆不會自動搬移資料庫、將執行中程序遷移至另一台主機，或在網路分割情況下讓所有操作自動安全無虞。每項操作仍須經過接收端的授權檢查並取得可觀測的結果。[叢集指南](./cluster.md)詳細說明了目前已實作的合約。

關閉瀏覽器或工作站連線中斷本身並不會停止遠端節點上的常駐應用程式；即時管理與觀測則需要待連線恢復後才能繼續。此外，應用程式仍受限於自身相依的資料與網路連線。

## 追蹤啟動請求 {#orchestrator-subsystem}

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

協調器 (orchestrator) 會解析所選取的應用程式依賴圖並啟動其程序。開發模式可以建置原始碼並監看變更；選定的發布版本則會執行其保留的建置成品。成功 fork、通過健康檢查探針與確認發布完成是三件不同的事。請依據產生的觀測結果來判斷，而非將已送出指令直接視為成功。

## 連線至節點 {#the-three-planes}

Netron 提供 RPC 合約。傳輸層與呼叫端身分決定了用戶端如何存取這些合約；應用程式 RPC 服務與管理 API 各自擁有獨立的授權邊界。

### 本機管理 Socket {#1-management-plane--unixomnitrondaemonsock}

本機管理路徑通常為 `~/.omnitron/daemon.sock`。其檔案系統權限會限制僅限該執行個體帳號存取。本機 Socket 存取屬於高權限通道，切勿僅因為某個不受信任的程序位於本機就將該 Socket 共用給它。

### 遠端 RPC {#2-public-tcp-plane--tcp00009700}

設定好的 TCP 接聽程式會為經過驗證的遠端用戶端提供服務。預設主機設定為 `127.0.0.1`；若要提供可用的遠端部署，必須明確設定接聽位址與網路原則。RPC 驗證不等同於傳輸加密：請為您的部署環境設定合適的安全網路或安全傳輸層。

### 瀏覽器 RPC {#3-http--ws-plane--http00009800}

在標準的託管 Console 架構中，nginx 會提供網頁套件資源並將 Netron HTTP 與 WebSocket 請求反向代理至 Backend。當設定 `httpPort: 9800` 時，公開的 Console 位於 `9800` 埠，而 Backend 橋接埠則為 `9801` 與 `9802`。請參閱[設定指南](./configuration.md)以設定選定的主機與連接埠；這些預設連接埠號並非要求將服務直接暴露於公開網際網路。

### 驗證與角色 {#auth-model--three-roles}

守護程序 (daemon) 的 `viewer`、`operator` 與 `admin` 角色會控管各項管理方法。驗證端點則擁有獨立的原則。無論請求是從 CLI、Console 或代理轉接器發起，都會套用相同的 Backend 檢查。請參閱[驗證與 RBAC](./auth-rbac.md)。

## 啟動、替換與復原 {#daemon-lifecycle}

常駐模式啟動時會建立 Owner、Guardian 與選定的 Backend，協調持久專案意圖並開始觀測應用程式。相容的 Backend 交接流程會檢查候選版本、寫入檢查點、移交控制權並驗證復原情況，而整個過程中 Owner 會持續保持運作。

**Owner 更新**則會停止並重建應用程式執行主機。其計畫書必須明確列出要重新啟動的堆疊、維持停止的堆疊、應保留的基礎設施，以及復原所需的前一版建置成品。Backend 回滾無法復原應用程式的資料庫遷移。完整的主機故障則需要還原主機與其持久資料，而不僅僅是重新連線 Console。

### 程序識別 {#pid-manager}

PID 檔案與私有執行時期紀錄用於識別本機程序。相關操作同時也會繫結至 Owner 身分、授權世代與執行時期證據。絕不可將重複使用的 PID 視為前一個程序仍然存活的證明。

### 持久狀態 {#state-store--statejson}

控制狀態以 SQLite 儲存。Backend 的 `data/daemon-state.db` 儲存登錄資訊與意圖；常駐執行擁有獨立的 `execution/state.db`；執行時期選擇器則有獨立的 `runtime/state.db`；日誌傳送亦使用獨立的日誌檔 (journals)。舊有的 `state.json` 設定僅作為舊版狀態的匯入路徑，而非目前的權威儲存模型。

持久化的「意圖」說明應該執行什麼；程序「觀測」說明實際看到了什麼。已儲存的觀測紀錄無法證明程序此刻仍然存活。切勿為了消除未知結果而直接清除控制狀態。

### 排程工作 {#daemon-scheduler}

排程執行的診斷、備份與狀態協調各自具有執行與資源成本。更新準入檢查會在停用現有 Controller 前確認是否有未完成的操作。長時間執行的工作需要有界限的執行範圍並記錄執行結果；單靠週期性計時器本身並不構成可靠的持久排程。

## 基礎設施維持獨立生命週期 {#infrastructure-subsystem}

Backend 會解析宣告的資源並呼叫對應的基礎設施提供者。Docker 管理容器與磁碟區；資料庫管理其自身的持久紀錄；應用程式 Owner 則管理應用程式的執行。

經過審查的應用程式重新啟動可以保留現有容器與資料；但基礎設施宣告變更則可能需要進行獨立的容器更新。請在計畫書中確認原生資源識別、磁碟區保留策略與備份復原機制，而非假設所有重啟都會產生相同效果。請參閱[基礎設施](./infrastructure.md)與[發布就緒度](./release-readiness.md)。

## 維運人員服務與 Console {#built-in-rpc-services}

專案、發布、備份、檔案、終端機與監控服務皆會公開具備權限範疇的 Backend 操作。[服務參考](./services-reference.md)列出了這些服務的方法合約；實際可用性取決於守護程序角色與組態設定。

### Console 託管 {#webapp-host}

Console 是一個 Prism/React 用戶端。其前端可以獨立於應用程式發布之外進行替換，但前後端合約必須維持相容。其表格與健康狀態卡片顯示的是 Backend 觀測結果，包含這些觀測資料是否仍為最新。

## 追蹤維運資料 {#data-flow--log-shipping}

```mermaid
flowchart LR
  App["Application output"] --> Journal[("Local delivery journal")]
  Journal --> Files["Rotated log files"]
  Journal --> Backend["Backend collector"]
  Backend --> Store[("Configured log storage")]
  Store -.->|Optional fleet replication| Controller[("Your controller database")]
```

傳送接收端 (delivery consumers) 會各自確認其處理進度。紀錄必須持續保留，直到必要接收端確認已送達為止。因此，斷線的收集器可能會留下積壓資料並消耗磁碟空間。這屬於受您儲存原則管控的維運資料，而非強制性的供應商分析資料流。

### 指標 {#data-flow--metrics-aggregation}

程序觀測結果會寫入本機歷史紀錄與複製外寄匣 (replication outbox)。Controller 會拉取待處理紀錄並將產生的歷史資料持久化。圖表應能區分「遺漏取樣」與「健康的零值」。[可觀測性指南](./observability.md)涵蓋了收集、保留與儲存診斷等細節。

### 叢集授權 {#data-flow--leader-election-cluster-mode}

啟用時，PostgreSQL 會序列化 Controller 租約的取得與續約操作。其 epoch 屬於叢集授權，與 Console 中顯示的本機 Owner epoch 不同。受支援的接收端會在執行受保護的副作用前驗證授權。這並非獨立的共識法定人數 (consensus quorum)，也不是自動容錯移轉的全面保證。請參閱[授權與效果隔離 (effect fencing)](./cluster.md#authority-and-effect-fencing)。

### 控制儲存與應用程式儲存 {#database-and-diagnostics-boundaries}

控制平面資料庫儲存操作與觀測紀錄；應用程式資料庫則儲存該應用程式的業務資料。診斷資料庫問題時，請明確選取對應的專案與堆疊；Controller 資料庫顯示綠燈並不代表專案資料庫可連線、健康或已完成備份。

## 整合應用 {#putting-it-together}

請從[設定](./configuration.md)與[專案／堆疊模型](./projects.md)開始著手，接著選擇合適的[發布工作流程](./releases.md)。進行 Controller 更新時請使用[後端替換](./backend-handoff.md)，當必須變更執行主機時則遵循其獨立的 Owner 轉換程序。[具備韌性的控制平面設計](./resilient-control-plane.md)明確標示了設計提案與能力落差；該文件並非承諾所有安裝環境都已具備的保證清單。
