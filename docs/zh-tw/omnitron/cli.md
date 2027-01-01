---
sidebar_position: 3
id: "zh-tw/omnitron/cli"
slug: "/zh-tw/docs/omnitron/cli"
title: "CLI 參考"
description: "依任務查詢命令、檢視審查所授權的內容，並找出對應的操作員指南。"
locale: "zh-tw"
canonicalId: "omnitron/cli"
canonicalSha256: "b20025e1f6757a5e"
---

# CLI 參考 {#cli-reference}

`omnitron <command>` 是單一執行檔。管理命令會透過 `~/.omnitron/daemon.sock` 使用 Netron RPC。本機建置、組態與遷移命令會在 CLI 程序中執行；應用程式遷移可在沒有執行中守護程序的情況下執行。

請使用 `omnitron <group> <command> --help` 檢查您安裝環境中的選項。本頁面遵循 [API 索引中的來源修訂版](../reference/api-index.mdx)。部分命令需要比已發佈套件中更新的控制器。

## 檢查執行中的節點 {#check-a-running-node}

從唯讀檢查開始。將 `edge` 替換為清單中的名稱。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 您想了解的資訊 | 查看位置 |
| --- | --- |
| 是哪份程式碼發出請求？ | 即使是遠端請求，CLI 版本仍屬於執行該命令的機器。 |
| 整個節點都更新了嗎？ | 比較每個後端（backend）、擁有者（owner）與守護者（guardian）資料列中的套件與 Git 提交。後端交接可能會讓其他角色停留在較早的建置版本。 |
| 觀測結果是最新的嗎？ | 在解讀程序狀態之前，請先檢查 **Owner RPC**、觀測存留時間以及擁有者世代（owner epoch）。 |
| 為什麼執行中的應用程式沒有 PID？ | 一個群組可以有多個程序。請展開您的終端機，閱讀縮排的程序資料列以查看其名稱、狀態與 PID。破折號表示該列未提供 PID。 |
| 應用程式已準備好處理請求了嗎？ | 使用 `omnitron stack status <project> <stack>` 確認健康狀態與發佈版本。處於線上狀態的程序仍可能正在等待相依項目。 |

較舊的對等節點（peer）可能會省略版本或子程序。請將 `not reported` 視為缺乏證據。針對自動化作業，請請求 `omnitron --json remote status edge`，並檢視回傳的角色與應用程式世代（generation）。

## 檢查單一堆疊 {#inspect-one-stack}

選擇一個問題並輸入來自 `omnitron stack list` 的名稱。此建構工具僅會格式化唯讀命令。名稱只會保留在您的瀏覽器中。請自行對目標控制器執行產生的命令。

<StackInspection hydrate="visible" locale="zh-tw" />

例如，先取得快照，然後等待相同程序的兩次健康觀測結果。請將 `reports` 與 `dev` 改為您的專案與堆疊。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**為什麼要等待兩次？** 在兩次觀測之間，替代程序可能會上線。CLI 會檢查每個程序的世代、PID 與重新啟動次數，以及發佈、啟動與基礎設施證據。身分變更會重新開始一對新的觀測。逾時則不會對堆疊做任何變動。

如果缺少前置條件，請在決定啟動前先[檢查計畫中的變更](#stack-management)。若為遠端傳輸，請將該操作與[部署紀錄](#trace-a-deployment)進行比較。您也可以[在 Console 中檢查相同範圍](./console.md#workspace-and-stack-scope)。

## 全域選項 {#global-options}

| 選項 / 環境變數                           | 效果                                                   |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | 機器可讀的 JSON；停用旋轉指示器與樣式                  |
| `--version`                               | 列印 CLI 版本                                          |
| `--help`                                  | 各命令的說明                                           |

支援 `--json` 的命令會在 stdout 上回傳單一 `{ "ok": true, "data": ... }` 結果；錯誤則會透過 stderr 回傳 `{ "ok": false, "error": ... }`。機器輸出是一項明確的動作合約。不支援的命令會在**載入或執行其動作之前**就拒絕此旗標，並以結束代碼 `2`、錯誤碼 `JSON_OUTPUT_UNSUPPORTED` 與 `outcome: "not-started"` 結束；它們不會先執行操作再抱怨其輸出格式。這同樣適用於 `OMNITRON_OUTPUT=json`、巢狀命令與別名。

已宣告支援 JSON 的命令若在沒有結果的情況下回傳，則會回報 `JSON_OUTPUT_CONTRACT_VIOLATION` 與 `outcome: "unknown"`。其操作可能已經完成：重試前請先檢查狀態。有限命令（finite command）會在結束前驗證其輸出並排空 stdout 與 stderr，因此將大型日誌匯出透過管線傳送至其他程序時仍能保持完整。請同時檢查 JSON 結果與結束狀態碼。

## 命令索引 {#command-index}

| 群組 | 命令 |
| ----- | -------- |
| **守護程序生命週期** | `up`, `down`, `ping`, `kill` |
| **後端安裝與替換** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **本機執行時期更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **作業系統監管** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **控制器建置與發佈** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **發佈准入** | `stack check-release <project> <stack> <id>` |
| **開發 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **專案** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **拓撲** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **堆疊** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **應用程式生命週期與監看** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **資訊與系統** | `list`（別名 `ls`）, `status`, `config`, `init`, `system`, `audit` |
| **監控** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **擴縮** | `scale` |
| **診斷與儲存** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **資料庫結構描述** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **遠端** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **機群（Fleet）** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [Linux 系統交付](./cluster.md#linux-system-delivery), [閘道預備](./releases.md#prepare-gateway) |
| **叢集** | `cluster status`, `cluster step-down` |
| **密鑰** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **部署** | `deploy [project]`, `deploy build` |
| **基礎設施與入口（Ingress）** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **管線（Pipelines）** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **備份** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **節點** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **存取與檔案** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH 與 Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知識庫** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓撲工作區 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 會在不啟動應用程式的情況下，於私有 SQLite 中明確擷取啟動相依性宣告。此操作需要管理員（admin）權限，會使用有上限的獨立讀取程序，並在保留上一次成功的中繼資料的同時回傳個別應用程式的失敗資訊。檢視者（viewer）仍可讀取圖表。請在應用程式或相依項目重新建置後重新整理；並使用 `project topology` 或 `topology show` 檢查來源／擷取時間與涵蓋範圍警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 來讀取獨立擁有之本機堆疊的已備妥候選版本的宣告。管理員可以在前一個發佈版本仍在執行時進行擷取。請參閱[本機發佈準備](./releases.md#pin-a-local-stack)。

`omnitron topology capacity <project> <stack> [--draft]` 會將堆疊宣告的 `capacity` 原則與已組態、就緒及計畫中的複本（replica）進行比較，並可選擇將符合條件的新增項目暫存至拓撲草稿中。

`omnitron topology show <project> <stack>` 會讀取已組態、預期（desired）與觀測到（observed）的配置。`export` 會寫出可攜式 JSON；`draft <project> <stack> <file>` 會儲存受修訂版保護的草稿；`plan` 會驗證該草稿；`apply <project> <stack> <plan-id>` 會接受該目標。接受目標並不會變更可執行的組態或執行遷移。請參閱[拓撲審查、權限與限制](./topology.md)。

## 資料庫遷移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 預設使用 `omnitron.migrations.ts`。`--config` 用於選擇組態；`--daemon` 則明確選擇守護程序資料庫。`up --dry-run` 用於預覽，`up --to NAME` 用於選擇前綴，而 `down --steps N` 用於回滾後綴。當完整性未知或不符時，`verify` 會以 2 結束。直接執行 `up` 與 `down` 需要獨立安裝。對於叢集控制器的結構描述變更，請使用經過審查的後端結構描述工作流程。請參閱[遷移組態與復原](./migrations.md)。

## 後端替換 {#backend-replacement}

`backend status --json` 會回報執行中的常駐程式是否支援常駐執行。`backend upgrade <sealed-dist> [--from-check <file>] --check` 會驗證候選版本與回滾成品。若未加上 `--check`，則只會替換常駐模式的後端。`backend abort <checkpoint>` 會在舊版退役前取消準備作業；`backend recover <checkpoint>` 會拒絕搶佔無關的線上後端；當啟動選擇發佈作業中斷時，它能協調已驗證的接替版本。傳入 `--check`（`omnitron --json backend recover <checkpoint> --check`）可在公開後端 API 無法使用時，對中斷的啟用作業進行唯讀檢查；`--check` 絕不會授予控制權、寫入回執或啟動後端。執行已檢閱的復原作業（`--review <sha256>`）需要指定明確的模式：`--certified-source`（不帶檢查點；適用於受管理的 macOS 使用者安裝，其還原的已準備來源已發佈就緒憑證，隨後在 `unconfirmed` 保留狀態下結束）、`--current-state`（不帶檢查點），或 `--certified-candidate`（需要同時提供位置參數 `<checkpoint>` 與 `--check` 或 `--review <sha256>` 之一）。在未指定 `--certified-candidate` 的情況下，將 `--review` 與單純的位置參數 `<checkpoint>` 一起傳入會遭到拒絕，以避免檢查作業意外執行復原。

`omnitron backend install <sealed-runtime>` 會將已驗證的發行版本複製到永久儲存空間中，但不進行啟用。`omnitron backend installation [--recovery] --json` 會回報其啟動選擇、未完成的啟用作業，以及（搭配 `--recovery` 時）復原記錄。`omnitron backend select <sha256>` 僅能在後端與執行擁有者皆已停止時選擇已安裝的發行版本。執行中的安裝應使用 `backend upgrade`；它會在就緒後提交選擇並保留回滾版本。穩定的啟動器位於 `$OMNITRON_HOME/runtime/bin/omnitron`。

啟動器會跟隨所選的 CLI，同時保留用於復原的獨立管理啟動引導程式。如果先前的更新使啟動器停留在較舊的發行版本，請使用目前的 CLI 執行 `omnitron backend launcher --json`。這會驗證所選的已安裝執行時期，並在安裝鎖定下以原子方式重新整理啟動器。它不會選擇不同的後端，也不會重新啟動服務或應用程式，且會拒絕處理未完成的啟用作業。日常的說明與版本呼叫會讀取私有選擇狀態，而不會重複進行完整的後端成品准入驗證；後端啟動與轉換作業仍會驗證完整的封裝執行時期。

在排程執行擁有者重新啟動之前，請先安裝候選版本，然後針對該執行個體執行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check
```

結果會識別目前與擬議的發行版本以及遷移範圍；當支援直接冷替換 A→C 時，其 JSON 也會回報 `directPairRestartProtocol: 1`，並為使用者服務控制器管理的應用程式回報 `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`），以便在切換擁有者前進行新的傳遞或回執檢查。您可以在應用程式線上的同時執行此檢查。在後端與擁有者停止後，選擇作業會在安裝鎖定下重複執行這些檢查。已停用叢集協調的獨立受監督工作節點，會比較兩個發行版本中完整的 SQLite 遷移登錄表。控制器、已註冊的工作節點以及未經證實受管理角色的安裝，則會同時比較兩組登錄表。工作節點遷移若有變更，需要額外進行資料轉換。冷選擇檢查通過並不代表具備即時擁有者的相容性。請使用 `backend upgrade --check` 來做出該項判斷。

熱後端檢閱要求控制器與守護程式具備 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 會回報已檢閱的控制器、組態摘要以及確切的備份嘗試記錄。套用作業只能透過其日誌修訂版本來取消這些自有嘗試。候選版本在退役前仍會驗證凍結的檢查點；檢閱不會發佈復原憑證。未知的結果與新的備份嘗試會阻擋轉換。獨立升級會在該指令中取得新的准入驗證；單獨的 `--check` 僅供檢查，並非持久性核准。Fleet 與 local-sync 計畫則會在多次呼叫之間保留其已檢閱的授權。

對於受支援的獨立服務，`omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` 會記錄一份私有的轉換計畫。`omnitron backend guardian apply <plan> [--check]` 會在保留執行擁有者與應用程式處理程序的同時，驗證或套用／恢復該計畫。現有的後端發行版本會在更新後的守護程式下還原。

`omnitron backend schema prepare <sealed-runtime>` 會讀取主資料庫，並為明確檢閱過的相容新增項目儲存計畫。`omnitron backend schema apply <plan>` 會在共用的遷移鎖定下套用或恢復該計畫。在回滾之後，`prepare <sealed-runtime> --from-plan <applied-plan>` 會將同一項已套用的擴充綁定至修正後的候選版本，並檢查原始執行時期與確切的資料庫歷史記錄。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 要求在兩個封裝發行版本之間進行升級或回滾時，必須使用該份確切的已套用計畫。舊版橋接、已變更的定義、外部資料庫以及本機節點結構描述轉換皆會遭到拒絕。

**自 Omnitron 0.4.13 起：** `backend select <installed-sha256> --schema-plan <applied-plan>` 允許在已套用主資料庫擴充後進行冷選擇。它會檢查已發佈的私有回執、原始封裝發行版本、實際資料庫以及完整的遷移歷史記錄。後續的候選版本必須具備與計畫目標完全相同的主資料庫與節點遷移樹。此指令僅檢查資料庫；它既不會套用遷移，也不會核准新的擴充。實際的選擇仍要求後端與擁有者處於停止狀態。`--check` 也會執行一般的基礎設施檢閱，且在另一項操作仍未解決時可能會予以拒絕。

請使用候選版本的 CLI 執行 `backend upgrade --check`。它會在清空或委派之前檢查擁有者宣告的生命週期合約；不相容的擁有者則需要進行計畫性的擁有者轉換。當後端回報時，`backend status --json` 會包含 `execution.ownerCapabilities`。

### 在執行擁有者當機後復原 {#recover-after-an-execution-owner-crash}

擁有者非正常結束可能會留下仍在執行的應用程式處理程序。新的擁有者無法接管其原生處理程序控制代碼，且一般啟動作業會拒絕接受同一次開機的非正常結束回執。在停止存活的應用程式之前，請先保留當機證據並準備特定於節點的清空與回滾計畫。

在搭配 launchd 的 macOS 或搭配 systemd 系統服務的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 會封存一份私有的復原計畫。請以逗號分隔清單提供每一個記錄在案的當機前應用程式、工作節點與子代 PID，包含非 Node 處理程序。該計畫會綁定處理程序生命週期、主機開機狀態、已設定的服務、控制器日誌以及非正常擁有者回執。Linux 還會記錄已設定的 cgroup；macOS 則會記錄 launchd 網域、原生開機工作階段、觀察到的子代處理程序及其保留的處理程序群組。此指令僅寫入私有的計畫／封存記錄；它不會開啟 SQLite、停止服務或向應用程式發送訊號。已變更或舊版的未封存計畫需要重新準備。

在經過單獨核准的清空作業之後，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 要求舊的擁有者身分皆已終止、兩個已設定的服務皆已停止、觀察到的擁有權群組為空、每一個記錄在案的生命週期皆已結束，且核心中已不存在執行通訊端。未知或不完整的觀察結果、已變更的組態、日誌、開機工作階段或計畫皆會拒絕復原。僅可移除經證實為陳舊的擁有者通訊端。原始的非正常結束回執會被封存；絕不會將其修改為宣稱正常關閉。

在 macOS 上，此項證明涵蓋所提供的身分、觀察到的子代處理程序以及保留的處理程序群組。一般 launchd 使用者沒有相當於 cgroup 的隔離機制：從未在該群組中記錄、且已脫離並重新指定父處理程序的處理程序無法被可靠地發現。請包含獨立記錄的子代處理程序並稽核清空作業；切勿將空的處理程序名稱搜尋結果視為證據。原生的 `ps`、`launchctl`、`sysctl` 與 `lsof` 觀察作業必須全部成功。

macOS 的開機柵欄使用 `kern.bootsessionuuid`，並與處理程序生命週期檢查共用。在同一個核心持續執行的期間，歷史的 `kern.boottime` 文字可能會發生偏移；時間戳記變更絕不能證明系統曾重新開機。即使髒舊版回執的文字有所不同，仍需要進行明確的協調。新的計畫會綁定目前的 UUID，同時保留完整的原始回執及其雜湊值。基於開機時間文字的舊計畫必須重新準備。真正正常的舊版回執仍具備正常啟動的資格。當其 PID 仍存活時，舊版或格式錯誤的記錄寫入器身分會維持未確認狀態；診斷訊息會說明此不確定性，且只有在確立其原生程序已終止後才會繼續進行復原。

相容的替換擁有者在啟動應用程式之前，會在核心鎖定下消耗該確認記錄一次。Linux 使用 `flock`；macOS 則使用其原生的 `lockf`。在輔助程式結束後，Node 會保留已鎖定的檔案描述子；處理程序終止時會自動釋放它，無須刪除鎖定檔案或信任陳舊的 PID。持久性的消耗記錄也能防止在最終確認發佈失敗時發生重放。這些私有記錄可防範意外的競爭條件與中斷的復原；它們並非針對具有相同檔案系統 UID 之其他處理程序的證明。

失敗的啟動需要一份新計畫與新的原生證據。不具備此復原合約的較舊執行時期，只有在替換版本完成真正正常的關閉後才能還原。切勿在發生另一次擁有者當機後承諾無條件的舊二進位檔回滾。系統並未實作孤兒處理程序的自動接管機制。

請參閱[需求、首次轉換與復原](./backend-handoff.md)。

## 本機執行時期更新 {#local-runtime-updates}

`omnitron runtime` 負責原生成品驗證。`omnitron runtime update` 則負責經過審核的本機監管、Console 與已記錄堆疊的轉換作業。

| 命令 | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不執行候選版本的情況下，驗證已封裝的檔案、連結、可執行位元與主機相容性 |
| `omnitron runtime update prepare <runtime>` | 安裝已驗證的候選版本，並記錄目前的安裝、堆疊選擇、基礎設施與復原計畫 |
| `omnitron runtime update apply <digest>` | 重新檢查並僅套用一次該確切的 SHA-256 計畫 |
| `omnitron runtime update status [digest]` | 離線讀取持久性回條。提供摘要時也會檢查已安裝的候選版本。 |
| `omnitron runtime update reconcile <digest>` | 在不停止、啟動或重播作業的情況下，接受已完整觀測到正在提供服務的候選版本 |
| `omnitron runtime update recover <digest>` | 在關閉前釋放中斷的准入狀態，或在處理程序轉換後還原並檢查先前的安裝 |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | 依據已記錄的計畫摘要，預覽或恢復在執行時期更新後延後啟動的應用程式 |
| `omnitron runtime update reserve` | 在不停止執行中服務的情況下，預先配置候選 Console 容器 |
| `omnitron runtime update discard` | 釋放此執行個體所記錄、尚未使用之 Console 容器保留 |

設定 `OMNITRON_UPDATE_PROGRESS=1` 可在執行 `omnitron --json runtime update` 期間於 stderr 輸出以換行符號分隔的進度事件。針對乾淨 Omnitron 簽出目錄中未變更的開發範圍，可使用 `pnpm exec xec update local-auto --status` 檢查目前的回條，並使用 `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` 透過 `local-sync` 預覽或套用下一個符合資格的提交。

若要查看本機更新期間的進度，請執行 `omnitron runtime update status`。即使背景常駐程式已停止或候選版本無法使用，代理程式仍可使用 `omnitron --json runtime update status --journal` 讀取回條。`receipt.phaseEnteredAt` 會記錄更新程式首次進入各個階段的時間。若要取得經過驗證的可執行檔路徑，請執行 `omnitron --json runtime update status <digest>`。

從乾淨的 Omnitron 簽出目錄執行 Xec 以準備更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在套用之前，請先審核傳回的範圍、就緒條件與復原限制。`pnpm exec xec update local-sync --review <digest>` 會執行轉換，且可能會重新啟動列出的應用程式。若遇到回應中斷的情況，請執行 `pnpm exec xec update local-sync --status` 進行檢查；切勿重複執行結果不確定的作業。若候選版本已提供經審核的狀態服務，請使用 `pnpm exec xec update local-sync --review <digest> --reconcile`。還原作業則使用 `pnpm exec xec update local-sync --review <digest> --rollback`。快取目錄必須僅限目前使用者私有存取。Xec 會針對相同的提交與原生 Node 產生器重複使用已驗證的執行時期；若簽出內容有所變更，則需要重新準備。在開發簽出目錄中，它也會探索符合該確切提交、平台、架構與 Node 版本的已完成本機發行建置。位元組在使用前會於本機進行驗證，無須再次建置、複製封存檔或發出 CI 請求。所選的成品若無效，驗證將會失敗，而不會靜默退回至其他建置版本。準備階段不會啟用該執行時期。

**自 Omnitron 0.4.13 起：**主機準備作業會保留已驗證目標的處理程序內檔案系統證明。重複使用時會檢查每個項目的識別身分、權限、所有權與變更時間，而無須重新讀取相同內容。任何檔案、連結或資訊清單的變更都會使該證明失效；即使還原舊的位元組也無法使其恢復有效。新的處理程序或獨立複本會各自獨立進行驗證。序列化的路徑與 SHA-256 絕不能作為跳過驗證的授權依據。

封裝作業最多會同時複製四個獨立套件。安裝作業最多會同時排清 16 個一般檔案，並在子項目完成後再排清目錄。每個階段都會等待其已准入的 I/O 完成後才傳回失敗，且安裝作業僅在驗證與持久性均成功後才會發布。這些上限可減少循序作業負荷，同時不改變備份、即時狀態或回復准入機制。

在包含 `1ffcb13c` 的 Omnitron 儲存庫建置中，`local-stage` 會在封裝後的執行時期安裝完成後立即傳回安裝回條。`local-sync` 則會傳回準備好的計畫以供審核。系統會由獨立的處理程序回收暫存建置目錄。檢查清理狀態時，請保持使用相同的 `OMNITRON_DEV_CACHE`。

執行 `pnpm exec xec update local-cleanup --status` 可查看每個已註冊的工作區、其上次移除嘗試及任何錯誤；或執行 `pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>` 來檢查並淘汰 `$OMNITRON_HOME/runtime/releases/` 下未被參照的已安裝執行時期（會保護最新的 5 個版本、近期存取過的目錄樹，以及作用中／回復／Docker 參照的版本）。中斷後，可執行 `pnpm exec xec update local-cleanup` 恢復清理。乾淨的本機提交會重複使用 `.runtime-build.lock` 下已驗證的凍結 `node_modules` 目錄樹，而建置空間檢查會自動偵測 macOS 磁碟映像檔底層磁碟區（可使用 `OMNITRON_DEV_CACHE_RESERVE_MIB` 提高限制在 1–8 GiB 之間的 1/64 容量下限）。支援的 Xec 更新子命令還包括 `xec update revalidate`、`xec update reattest`、`xec update deploy` 與 `xec update host-auto`。背景工作程序會在移除前檢查目錄的識別身分與建置鎖定。在整個清理過程中，已安裝的執行時期與更新回條仍可正常使用。

準備階段對執行中的工作而言是唯讀的。其計畫會明確列出套用更新時可能會取消的本機擁有之備份嘗試。還原作業、結果未知的作業以及未確認具備本機所有權的作業仍會阻擋准入；它們絕不會被視為已成功取消。

在整個最終驗證過程中，已準備之應用程式的健康狀態始終作為驗收的最低標準。執行 `apply` 時，若健康狀態惡化，系統會在准入或變更處理程序之前拒絕套用；經審核的計畫不會被替換為較弱的基準線。僅有健康狀態改善時才會保留原有摘要。其他變更（包括應用程式世代、組態、角色與基礎設施）仍須通過現有檢查。冷啟動基礎設施預覽會驗證保留的專案簽出閘道世代，並以具型別的 `issue` 代碼（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`peer-unverified`、`peer-unhealthy`）標示拒絕原因，以便將狀態不健康或未經驗證的對等服務與閘道本身區分回報。這並不代表背景工作程序輪替與先前計畫相容。請參閱[實作與啟用邊界](./backend-handoff.md#choose-the-update-mechanism)。

私有重新啟動快照會保留其完整的完整性摘要。比較其重新啟動意圖時僅會排除專案的 `loadedAt` 時間戳記，因此重新載入相同的定義不會使計畫失效。組態、啟動順序、環境、發行選擇以及擁有者／清冊識別身分仍保持繫結。

最終驗收會在單一 15 分鐘期限內觀測角色、應用程式、健康狀態、原始碼監看、保留的啟動定義、Console 與原生容器。明確處於擱置中的啟動或就緒觀測可在該時間預算內完成安定。意圖變更或外部所有權會立即遭到拒絕。讀取遺失或觀測逾時會記錄為 `recovery-required`，而不會自動淘汰可能處於健康狀態的候選版本。請檢查回條並協調完整的服務狀態，或請求復原；這兩項操作都不會重複執行結果不確定的啟動。

使用 `af43c7e3` 建置的 CLI 會在 `details.timeoutMs` 中回報已逾時的時間預算。當子系統提供擱置中的觀測結果時，`details.lastObservation` 會識別其階段、原因及任何回報的 PID。當您離線檢查更新時，相同的原因也會出現在 `receipt.error` 中。`console` 觀測可識別擱置中的 Console 發布作業。`applications` 觀測則可指明正在等待新處理程序世代的應用程式。

套用經審核的摘要時會先記錄 `draining`。在包含 `d52ccdde` 的建置中，含有 `consolePublication` 的計畫會在目前的 Console 與應用程式仍在提供服務時配置新的 nginx 容器。其原生 ID、連接埠、組態與掛載的建置必須符合計畫。回條會在 `consoleAllocation.target` 中記錄配置開始與完成的時間。一旦舊的 Console 釋放其位址，控制器便會啟動該同一容器並透過 HTTP 讀取其建置戳記。遺失的 Docker 回應會依據已記錄的 ID 進行協調。

在執行 `d52ccdde` 的 macOS 執行個體上，launchd 可能在原本的 nginx 容器仍佔用 Console 名稱與連接埠時就完成停止服務。在此情況下，更新會回報 `The canonical Console belongs to another allocation` 並暫停啟動應用程式。相同的錯誤也可能阻擋此建置版本的復原作業。在排程由操作人員協助的復原前，請先檢查 `plan.consolePublication.containerId` 中的原始 ID、配置回條以及透過 HTTP 提供的建置版本。在確認服務識別身分之前，請保留現有容器及其組態。

使用 `d1068168` 建置的協調器會在受監管關閉後驗證哪個容器佔用公開名稱。它會在啟動選定的控制器前，依據完整 Docker ID 釋放經審核的前一代容器。若 Docker 遺失回應，復原作業會使用相同的淘汰回條來觀測該 ID。若公開名稱下出現不同的容器，則會阻擋該作業。重新檢查已就緒的配置時，會保留其最初就緒的時間。

准入時，控制器會暫停新的備份，並可取消計畫中列出的未完成嘗試。已經完成的嘗試只會被觀測而不會重播。接著，控制器在停止任何處理程序前，需要全新的復原憑證與未變更的重新啟動意圖。新的備份嘗試或變更的作用中修訂版都需要重新審核。提供服務的控制器會宣告 `runtimeRestartAdmissionProtocol: 1` 以支援此准入合約。

此暫停狀態會在後端替換後繼續維持：新的控制器在恢復排程與准入備份效果前，會先讀取相同的原生更新回條。即使 CLI 回應遺失，已儲存的排程仍會在 `accepted`、`rolled-back` 或 `aborted` 寫入持久儲存後恢復。在保持暫停期間，單一作用域的觀測器會在一秒後重新檢查回條。它絕不會清除未知的備份宣告或改寫操作人員的排程。`omnitron backup schedules` 會回報此暫停狀態；其 JSON `admission` 欄位包含更新摘要／階段，或在證據遺失或無效時包含 `unconfirmed` 原因。

若准入在關閉前失敗，更新會釋放自身的暫停狀態並記錄 `aborted`；應用程式將繼續運作，不會進行回復重啟。遺失的釋放確認會使回條維持在 `draining`。復原該階段僅會釋放同一計畫的准入狀態，而不會停止或還原應用程式。`omnitron backend status` 會持續回報所有活動與復原阻擋項目。

除非每個堆疊都已具備完全相符且已儲存的基礎設施保留審核，否則回復後端也必須支援經審核的堆疊開機。安裝新的候選版本並不會為先前的執行時期新增此能力。針對較舊的安裝，請先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 檢查僅限後端的轉換。在該轉換經過審核並啟用後，再重新準備 `local-sync`。僅限後端的步驟會保留擁有者與應用程式；後續的本機計畫則涵蓋其重新啟動，並保留已升級的後端以供擁有者回復使用。有關其範圍與復原合約，請參閱[後端交接](./backend-handoff.md)。

程式化驗證器會從 `@omnitron-dev/omnitron/runtime-artifact` 匯入 `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest` 或 `runtimeDigestRecord`。`inspectRuntimeArtifact` 會為已驗證的檔案系統快照（`RuntimeArtifact`）傳回 `assertUnchanged()` 檢查函式。快照變更會使證明失效；它並非可長期執行或啟用的永久授權。

## 追蹤部署 {#trace-a-deployment}

開啟 **專案 → 部署（Projects → Deployments）** 並選取目標堆疊。將版本 ID 與接收端對應至您正在追蹤的操作。傳輸完成僅確認已送達；在關閉視窗前，請先檢查各世代的啟動情況與健康狀態。

| 階段 | 指令與佐證 |
| --- | --- |
| 建置 | `omnitron release plan-build <project> <stack>` 會為選定的簽發者以及鎖定的專案與框架提交記錄寫入 Pipeline 定義。儲存前請先檢視其輸出檔案。 |
| 檢查 | `omnitron pipeline show <id>` 會讀取已儲存的定義，包含環境變數值。請妥善保密其輸出內容。若要查看執行狀態，請使用 `omnitron pipeline status <runId>`。 |
| 驗證復原複本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 會驗證已註冊節點上已停止的 PostgreSQL 與 MinIO 複本。 |
| 演練遷移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 會使用該實體驗證執行記錄。接著，`omnitron stack rehearse-migrations <project> <stack> <release>` 會在該私有複本上執行經過審查的應用程式登錄檔。 |
| 測試寫入後的回退 | `omnitron stack plan-recovery <project> <stack> <release>` 會產生綁定至回退版本、探測提交記錄與 QA 節點的定義。其 QA 步驟會使用鎖定的驗證器與輸入執行 `omnitron pipeline qualify-recovery`。 |
| 檢查准入 | `omnitron stack check-release <project> <stack> <release>` 會回報目標是否接受此版本。在停止任何服務前，請先檢視其中的阻礙項目。 |

### 復原遺失的回覆 {#recover-a-lost-reply}

請先使用 `omnitron pipeline reconcile <runId>` 檢查原始執行記錄。對帳程序會讀取回執；單憑遺失回覆本身，無法判斷接收端是否已經採取行動。

- 針對選定的版本，請使用 `omnitron stack confirm-start <project> <stack>` **確認執行中的世代**。請提供原始的 `--release`、`--manifest` 摘要與 `--node-id`。這會檢查執行中的應用程式，而不會額外啟動另一個複本。
- 針對完全停止操作，請使用 `omnitron stack confirm-stop <project> <stack>` **確認原始操作**。將 `--operation`、`--source-node` 與 `--source-host` 對應至已審查的停止記錄。
- 針對中斷的本機更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 會預覽因前置條件失敗而跳過的應用程式。在提供 `--review` 之前，請先驗證建議清單。

### 檢查中斷的安裝 {#inspect-an-interrupted-installation}

針對中斷的被動階段，請搭配合格的檢查者使用 `omnitron fleet rollout inspect-stage-fence <node>`。對應的 Linux 管理員指令為 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本機對應指令 `omnitron service recover-stage-fence` 之前，請保留觀察結果並驗證主機與重新開機佐證。

`omnitron service recover-installation` 會檢視已終止的安裝程式及其租約。僅在已納管的執行個體上淘汰經過審查的租約。內部的 `omnitron fleet retain-bundles` 步驟屬於受管工作流程的一部分，請將其回執與該次執行記錄一併保留。

## 常駐程式生命週期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在背景啟動常駐程式。會自動偵測目前工作目錄或任何上層目錄中的 `omnitron.config.ts`。

| 選項 | 效果 |
| --- | --- |
| `-c, --config <path>` | 指定 `omnitron.config.ts` 的明確路徑 |
| `-p, --project <name>` | 初始專案名稱（預設：從 CWD 自動偵測） |
| `-f, --foreground` | 附加至終端機或監管程式執行常駐程式 |
| `--no-infra` | 略過 Docker 基礎設施佈建 |
| `--no-watch` | 在整個常駐程式範圍內停用檔案監看 |
| `--master` | 初次執行：設定為叢集中的 master 節點 |
| `--slave [host:port]` | 初次執行：設定為 slave 節點；可選填 master 位址 |
| `--webapp` / `--no-webapp` | 切換是否自動啟動主控台 UI |

前景啟動會將控制權交還給常駐程式生命週期，而非 CLI 結束處理常式。該處理程序在初始化後會持續提供 RPC 服務；其關閉作業由 Titan 負責處理。如果常駐程式已在執行中，再次執行 `up --foreground` 會回報該狀態並直接返回，而不會啟動第二個控制器。

### `omnitron down` {#omnitron-down}

停止常駐程式 — 正常停止此獨立安裝所擁有的每個受管專案、堆疊與基礎設施容器。支援全域 `--json` 選項，若關閉失敗或無法連線至常駐程式，則會以非零結束碼離開。

### `omnitron release preflight` {#omnitron-release-preflight}

檢查建置工具可用性、已設定的建置器容量、執行中與佇列中的工作，以及共享存放區發佈的支援狀態。支援 `--json`，適用於 CI 或管線閘道。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器的建置工作，可選擇限制為單一已註冊的 `[project]`。支援 `--json`，適用於代理程式或 CI 用戶端。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

依據 ID 讀取單一建置工作，包含其閘道、進度與最後一次錯誤。傳入 `--follow` 可持續觀察階段轉換直到工作完成或底定；支援 `--json`。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

依據 ID 取消單一佇列中或執行中的建置工作，且不影響其他專案持有的名額插槽。支援 `--json`。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用與主控台部署對話方塊相同的唯讀方法，讀取本機或遠端堆疊的部署准入決定。支援 `--json`，且若遭拒絕則會以非零結束碼離開。

| 選項 | 效果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：檢視在相同擁有者與保留容器上的應用程式重新啟動 |
| `--add-application <name>` | 搭配 `--infrastructure preserve`，檢視在支援 `stoppedStackReconciliation` 的接收端上新增單一獨立應用程式（無啟動相依性或遷移） |
| `--return-expansion <digest>` | 搭配 `--infrastructure preserve`，檢視從單一應用程式擴充回退的操作（請將產生的審查結果傳遞給 `stack start --deployment-review <digest>`） |
| `--prepared <digest>` | 重新檢查確切的已備妥替換來源 |
| `--recovery-release <id>` | 檢視已通過已遷移結構描述寫入資格驗證的回退版本 |
| `--recovery-run <uuid>` | 復原版本的原生資格驗證執行 ID |
| `--recovery-probe <commit>` | 已通過資格驗證的應用程式復原探測之完整 Git 提交雜湊 |
| `--first-write` | 檢查受監管的應用程式以及附加式遷移的首次寫入准入資格 |
| `--verify-run <uuid>` | 在首次寫入檢查期間重新讀取原生的已關閉實體複本 |

### `omnitron ping` {#omnitron-ping}

探測常駐程式是否在其 Socket 上回應。結束碼 `0` 代表可連線；非零代表常駐程式已停止或無法連線。支援 `--json`。

### `omnitron kill` {#omnitron-kill}

當 `omnitron down` 沒有回應時，強制終止本機常駐程式處理程序。此操作不會執行正常應用程式排空；事後請檢查執行中的處理程序與擁有者回執。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向作業系統註冊平台的處理程序。在駐留（resident）模式下，擁有者會維持應用程式執行，同時由獨立的監護程式（guardian）監管後端。在耦合（coupled）模式下，常駐程式同時擁有應用程式處理程序，因此其故障可能會中斷這些應用程式。作業系統監管與應用程式監管各自承擔不同的職責。

| 指令 | 效果 |
| --- | --- |
| `omnitron service install` | 註冊作業系統監管；駐留模式要求後端與擁有者皆已停止 |
| `omnitron service install --prepare` | 在不停止處理程序的情況下準備獨立的擁有者／後端服務定義 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 獨立於所選的監護程式／後端之外，另外準備一個已安裝的擁有者版本 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 專用的 Linux 服務帳號會發佈其經過檢查的監管記錄並保留前代記錄。 |
| `omnitron service system-pair <action>` | 主機管理員會審查、安裝或啟動專用的 systemd 配對。安裝與啟動皆需要確切的審查記錄。 |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 在專用 Linux 服務身分下讀取兩份保留的執行時期預覽。 |
| `omnitron service system-transition <operation>` | 監管已審查的 systemd 配對轉換（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`）；在替換不相容且遭拒絕的直接操作者時，`--recovery-review` 也接受先前 `prepared.json` 的 SHA-256 雜湊值。 |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | 在 Linux 系統交付轉換期間檢查或復原舊版被動暫存柵欄 |
| `omnitron service recover-installation` | 檢查或復原中斷的作業系統服務安裝 |
| `omnitron service uninstall` | 停止受監管的常駐程式並移除該服務 |
| `omnitron service status` | 顯示作業系統是否正在監管以及其回報內容 |

準備階段預設會將兩個角色都指定為所選的密封執行時期（sealed runtime）。`--owner-runtime` 會透過完整的 SHA-256 雜湊值選取另一個已安裝且經過驗證的擁有者。其原生可執行檔與宣告的功能必須滿足所選的後端需求。在經過審查的關閉程序完成後，請使用相同的擁有者雜湊值、所選後端雜湊值與服務範圍進行安裝。在停止狀態下重複執行 `service install --prepare` 可檢視不同的已安裝角色。已儲存的計畫仍必須屬於相同的執行個體、執行目錄、範圍與原生服務；其經過驗證的私有環境會被原封不動地保留，包括目前 Shell 中缺少的密鑰。無效的已儲存記錄將會拒絕進行準備。安裝程序在執行時期操作鎖定下會維持嚴格的角色比對，並要求處理程序已停止且原生服務處於靜止狀態；僅憑缺少 PID 並不足以滿足條件。它不會自動停止服務、選擇備援方案或升級舊擁有者的功能。僅限後端的更新請使用 `backend upgrade`，並會保留目前的擁有者。

| 平台 | 範圍（`--scope user\|system`） | 寫入的檔案內容 |
| --- | --- | --- |
| macOS | `user`（master 的預設值） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（在駐留模式下外加 `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（在駐留模式下外加 `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（在駐留模式下外加 `omnitron-owner.service`） |
| Linux | `system`（slave 的預設值） | `/etc/systemd/system/omnitron-daemon.service`（在駐留模式下外加 `omnitron-owner.service`） |

**僅在當機時才會重新啟動**，因此 `up` 與 `down` 仍保有原本的語意。正常執行的 `omnitron down` 會以結束碼 0 離開並維持停止狀態；當機或收到 `SIGKILL` 則會異常結束並被重新啟動（在 launchd 上為 `KeepAlive={SuccessfulExit:false}`，在 systemd 上為 `Restart=on-failure`）。安裝服務並不會讓您失去使用 `down` 的控制權。

在耦合模式下，監管程式執行的 `daemon-entry.js` 與 `omnitron up` 所分岔（fork）的是同一個檔案——單一常駐程式程式碼路徑搭配兩種啟動器——且該進入點持有單一執行個體 PID 防護機制，因此兩者絕不可能同時繫結。

## 開發 SDK {#development-sdk}

從 Omnitron 0.4.9 起，啟動或重新啟動原始碼應用程式時，會在啟動前重新整理其現有的 esbuild context。即使應用程式原始碼檔案未曾變更，已修復的套件安裝也會重新解析。CLI 與 RPC 僅針對已確認上線的應用程式回報成功；在重試之前，請先檢查失敗或進行中的啟動作業。

| 命令 | 結果 |
| --- | --- |
| `omnitron sdk init` | 準備使用端工作區的 pnpm hook 與發佈 lockfile |
| `omnitron sdk dev [checkout]` | 選取本機 SDK 並進行監看；`--stack <name>` 可啟用受監看本機應用程式的重新整理；`--reuse-only <digest>` 可直接重複使用已驗證的建置而無需重新建置 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 建置 SDK、在已檢閱的基礎設施上啟動已停止的本機工作樹，並繼續進行監看。加上 `--no-watch` 可僅執行單次。 |
| `omnitron sdk status [--stack <name>] [--explain]` | 驗證匯入並顯示目前啟用的來源。針對堆疊，會將其 SDK 輸出與目前的擁有者世代（generation）及已記錄的重新整理回執進行比對。`--explain` 會執行離線診斷，檢查本機登錄檔中繼資料、checkout 修訂版本／樹狀結構、lockfile／輸入項目、已解析的 SDK 版本及 `previous.identity`（`device-changed-without-uuid`；新版 macOS 回執會繫結 APFS 磁碟區 UUID 與 inode），過程中不會聯繫擁有者（`admission: "not-checked"`）。支援全域 `--json` 旗標。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 在未變更且已接受的登錄檔 SDK 上，確認一次全新的 `preserve` 啟動（或僅限於已宣告 `staticCheckoutFiles` 的變更），而不影響其他堆疊。接受符合儲存庫物件格式的完整小寫 SHA-1（40 位十六進位字元）或 SHA-256（64 位十六進位字元）使用端提交 ID。 |
| `omnitron sdk prepare [checkout] --check` | 確認下一個開發選取項目是否需要復原快照。省略 `--check` 即可在使用端提供服務期間保留該快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 向擁有者檢查已記錄的 SDK 啟動狀態。省略 `--check` 可確認已獲回應的啟動。 |
| `omnitron sdk adopt --stack <name> --check` | 在使用端已停止的情況下檢閱目前檔案。`--review <digest>` 會接受已檢閱的狀態，並將先前不確定的嘗試保留在歷史記錄中。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 還原或準備已檢閱的凍結登錄檔 SDK 轉換，並附帶明確的回滾構件（會驗證完整的 SHA-1/SHA-256 使用端物件 ID；在沒有先前 SDK 回執的首次轉換中，可在 `plan.before.rollbackPatch` 下保留一個已提交的精確 `@omnitron-dev/prism` 修補程式供回滾使用；若要檢查鎖定不同 pnpm 版本的同儕本機專案，請將 `OMNITRON_SDK_INSPECTION_PNPM` 設為 pnpm 執行檔的絕對路徑） |
| `omnitron sdk vendored` | 還原已提交的 SDK 封存檔，並驗證其 lockfile 完整性、已安裝檔案及傳遞相依套件 |
| `omnitron sdk recover [--stack <name>]` | 還原保留的 SDK 位元組與相依性繫結，而無需重新建置或安裝 |

每個命令皆接受 `--project-dir <path>`。開發者的選取項目僅儲存於本機。監看程式會在 `sdk dev` 的前景執行；儲存選取項目並不會建立背景監看程式。請保持該命令執行，或在結束後重新啟動。

`recover` 需要具備已驗證檔案擁有權的保留轉換，且原始碼應用程式必須處於停止狀態。搭配 `--stack` 使用時，也會檢查指定的本機堆疊。它會拒絕覆寫無關的編輯內容，或是在建置／安裝中斷前未記錄擁有權的輸出。復原僅會還原位元組與繫結，不會重新啟動應用程式，也不會認證其就緒狀態。繼續工作前，請先檢查 `sdk status` 與已檢閱的堆疊狀態。

從 Omnitron 0.4.9 起，`sdk status` 也會驗證目前的 Turbo 建置輸入、原生 Node 產生器（producer）與輸出摘要。唯有這些項目皆符合已儲存的建置檢查點時，才會回報為最新建置。若原始碼或相依性已變更、建置未完成，或檢查點過舊，則需要執行 `sdk dev` 重新建置；檢查作業絕不會進行安裝、建置或重新啟動應用程式。

針對執行已確認登錄檔 SDK 安裝的堆疊，`sdk status --stack` 也會驗證由一連串已接受的 `local-sync` 執行時期更新所產生的新應用程式世代（當連結的 `registeredPath` 解析為其實體 `root`，且提供服務中的世代、擁有者 ID、保留的停止 ID 與清查清單在 prepare、admit、restore 與 accept 階段皆相符時，會使用 `runtime update prepare` 所附加的唯讀 `registrySdk` 基線）。`registrySdk` 僅作為 `sdk status --stack` 的基線佐證，絕不會變更安裝回執，也不會授權 SDK 選取、復原、協調或移轉，且無法由已中止的計畫、回滾、單純的停止／啟動、`preservationRenewal` 或已變更的 checkout 核發。在 SDK 保留期間，進度列最多每 2 秒（以及在 `verify` 時一次）回報已完成的一般檔案數、符號連結數與邏輯 MiB 數量。

SDK 監看使用 Xec Loader 進行檔案系統觀察。從 Omnitron 0.4.9 起，受監看的目錄與共用檔案會遵循 Turbo 工作圖；由 Turbo 輸入項目決定變更是否需要重新建置。請在 Turbo 中宣告建置輸入，包括產生器與共用設定。不支援或無邊界的監看根目錄會產生明確錯誤。系統會偵測原子儲存（atomic save）、合併變更，並在建置完成後處理建置期間所做的編輯。產生的輸出與已安裝的相依性不會觸發重新建置迴圈。取消作業會關閉監看程式，並等待進行中的建置穩定結束。
請參閱[本機 SDK 開發與登錄檔部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 專案管理 {#project-management}

「*專案*」是指包含多個具名堆疊的單一儲存庫。只需註冊該儲存庫一次；子目錄設定會將堆疊貢獻給該擁有者。有關組合與安全整併的說明，請參閱[專案與堆疊](./projects.md)。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 註冊儲存庫一次 |
| `omnitron project configuration list <project>` | 列出擁有的設定來源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 匯入所有來源堆疊；選用的 `--registration` 可保留較舊的命名空間 |
| `omnitron project configuration detach <project> <name>` | 在不重新啟動應用程式的情況下，將已匯入的來源還原為獨立註冊 |
| `omnitron project topology`（可選填專案與 `--stack <name>`） | 已設定的相依性與涵蓋範圍警告；支援全域 `--json` 旗標 |
| `omnitron project list`（別名 `proj list`） | 列出已註冊的專案 |
| `omnitron project remove <name>` | 取消註冊（不會刪除檔案） |
| `omnitron project scan` | 掃描應用程式啟動程序（bootstrap）並回報其基礎設施需求 |

別名：`omnitron proj` 的運作方式與 `omnitron project` 相同。

## 堆疊管理 {#stack-management}

「*堆疊*」（stack）是專案中的具名環境（常見值為：`dev`、`staging`、`prod`）。堆疊會將部署與基礎設施的範圍限定至專案應用程式的子集。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（別名 `stacks list`） | 列出所有專案中的所有堆疊（可使用 `-p, --project` 篩選） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 建立新的堆疊（`-t, --type local\|remote\|cluster`，預設為 `local`；`-a, --apps` 以逗號分隔的名稱或 `all`，預設為 `all`） |
| `omnitron stack delete <project> <stack>` | 移除堆疊 |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | 顯示堆疊中各應用程式的狀態（以及選用的遠端部署確認等待） |
| `omnitron stack progress <project> [stack]` | 顯示每個堆疊、節點與應用程式的最新遠端傳輸觀察記錄，包含其操作 ID 與任何發行版本 ID |
| `omnitron stack diagnose <project> <stack>` | 啟動前的唯讀先決條件檢查與規劃變更 |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | 管理員預覽或確認[保留的容器觀察記錄](#revalidate-local)（`--checkout-restart` 用於銜接早於 checkout 閘道重新啟動復原功能的舊版在本機後端）。會依原先狀態保持應用程式停止或執行中。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 管理員預覽或確認在具有保留容器的執行中本機工作樹堆疊上進行[本機閘道 Lua 重新載入](#reload-local-gateway)（`--revalidate` 用於在 Docker 重新啟動後進行檢查）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [在冷啟動後審查本機閘道變更，而不啟動應用程式。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 從設定的存放區擷取遺失的發行版本、檢查目標准入資格，並在本機或遠端堆疊上暫存封存檔 |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | 啟動堆疊。明確指定的發行版本會成為持久化的本機選擇，後續啟動將重複使用。搭配 `--infrastructure preserve` 時，`--add-application` / `--return-expansion` 會套用或還原單一應用程式的擴展。 |
| `omnitron stack start <project> <stack> --working-tree` | 從已註冊的原始碼啟動已停止的本機堆疊，並清除其發行版本選擇。僅限發行版本的堆疊會拒絕此選項。 |
| `omnitron stack resume <project> <stack>` | 在已確認的叢集停止後，於各節點上恢復保留的發行版本。部分或未確認的結果將以非零結束代碼結束。請在 `--json` 輸出中檢查每個節點。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 檢查每個目標。預設行為會停止應用程式與容器，並保留磁碟區。加上 `--keep-infrastructure` 可僅停止應用程式，同時保留容器與擁有權。執行時請使用相同的模式與摘要。 |
| `omnitron stack runtime <project> <stack>` | 顯示執行時期詳細資訊（容器、連接埠） |

僅停止應用程式的維護性停止同時會停用自動恢復應用程式，並保留所選的發行版本。後端或擁有者重新啟動時不會再次啟動它；請使用明確的 `stack start`。兩種停止模式共用相同的權限、審查、執行隔離機制（execution fence）與逐節點回執。無法確認保留狀態的舊版遠端節點會阻擋準備作業，而非套用破壞性的備援機制。請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

### 在本機 Docker 重新啟動之後 {#revalidate-local}

若相同的容器重新恢復健康狀態，但其觀察到的世代（generation）已變更，管理員可以在執行中的後端上審查證據。這需要一個擁有自身基礎設施的已註冊本機堆疊、一個保留的資源配置，以及現有的保留啟動核准。

```bash
omnitron --json stack revalidate sample dev
```

請比較預覽中的專案、堆疊、容器 ID 與變更內容。在決定是否確認之前，請先檢查 `data.launch`。

| 變更項目 | `data.launch` | 確認後的效果 |
| --- | --- | --- |
| 核准內容仍然相符 | `unchanged` | 已儲存的啟動核准保持為最新狀態。 |
| 僅原生觀察記錄不同 | `renew` | Omnitron 會使用該觀察記錄更新核准。 |
| 無法從新證據重現先前的啟動狀態 | `separate-review-required` | 監控系統會接收新的觀察記錄。已儲存的啟動狀態保持不變。 |

若啟動需要獨立審查，請使用
`omnitron stack start sample dev --infrastructure preserve --dry-run` 進行檢查。

若要確認，請將確切的 `data.digest` 傳遞給
`omnitron stack revalidate sample dev --review <digest>`。這會再次檢查容器。更換容器或變更擁有者、設定或連入（ingress）繫結都會阻擋確認。這兩個步驟都不會啟動應用程式、佈建容器、選擇發行版本或執行遷移。

### 重新載入本機閘道 Lua 模組 {#reload-local-gateway}

在具有保留閘道容器、正在執行且獨立擁有的本機工作樹堆疊上，管理員可以在不停止應用程式或不更換容器的情況下，審查並重新載入於兩個不同 40 字元 Git 提交之間變更的單一現有 `lua/*.lua` 檔案（權限模式 `0644`）。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

預覽會從本機 Git 物件讀取這兩個提交，驗證 HEAD、Git 索引與即時掛載的檔案皆與 `--to` 相符，驗證四個唯讀閘道掛載（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），並回傳 `operation: "reload"`（或當先前已確認的重新載入僅在等待監控系統協調時回傳 `"adopt"`）以及一個 64 字元的 SHA-256 `digest`。請使用 `--review <digest>` 進行確認：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重新載入會測試 OpenResty 設定、在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 記錄私有執行意圖回執（intent receipt）、發送一個 `HUP` 訊號、等待同一主程序下的替換工作程序就緒，並僅在 `launch` 為 `renew` 時更新已儲存的啟動核准。如果在確認期間遺失 RPC 確認回應（acknowledgement），CLI 會以非零代碼結束並回報 `outcome: "unknown"`，且不會自動重試；在採取其他動作之前，請先檢查堆疊並再次預覽。

對於已停用的本機堆疊，請搭配目前已完成且帶有 `--keep-infrastructure` 的停止操作使用 `--retained-stop <uuid>`（在沒有執行中基礎設施監控程式的冷閘道停止情況下，於 `stack stop --keep-infrastructure --dry-run` 中會設定 `coldGateway: true`，並需要獨立的清冊確認與明確的 `--review <digest>`，同時記錄 `retainedGatewaySha256`）。`--revalidate` 與 `--retained-stop` 互斥，且 `--retained-stop` 必須是小寫 v4 UUID。請檢查每個保留的容器 ID、啟動時間與 Lua 雜湊值。加入 `--review <digest>` 時，請維持相同的提交與停止 UUID。預覽與確認都會回報 `savedStart: null` 與 `launch: "separate-review-required"`。應用程式會保持停止狀態。閘道回執不會授權執行 SDK、備份或資料庫遷移。

### 在保留基礎設施的情況下重新啟動 {#restart-with-preserved-infrastructure}

對於保留的發行版本，請在執行前檢查保留啟動狀態：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在經過審查的停止操作之後，請針對該次確切啟動使用回傳的摘要：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留啟動會重新檢查發行版本准入資格與原生基礎設施證據。它會略過佈建、初始化設定、遷移、靜態資源上傳與環境佈建；若有任何不符則會拒絕啟動。執行時期或安裝路徑的變更可能會使先前的摘要失效，進而需要重新審查。

`stack stop --keep-infrastructure` 會持久化地選擇保留原則。單純的 start 或 autostart 無法暗中將其替換為協調（reconciliation）。明確指定的 `--infrastructure reconcile` 是一項需要單獨審查的佈建、初始化設定與遷移操作。有關權責邊界，請參閱[基礎設施擁有權](./infrastructure.md#infrastructure-ownership)。

在首次啟動前或變更環境之後：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

相同的報告會顯示在 Console 的 **Stacks → Diagnose** 下。JSON 輸出包含 `checkedAt`、`durationMs`、`status`、結構化的 `checks` 與明確的 `deferred` 涵蓋範圍。結束代碼 `0` 表示先決條件檢查通過，可能包含規劃中的建立或下載項目；`1` 表示發現阻礙項目；`2` 表示證據不完整或請求失敗。先決條件檢查通過並不保證資料庫遷移或應用程式啟動一定會成功。此操作不會執行任何佈建或遷移。

本機 Docker 檢查包含宣告的容器擁有權、規格變更、健康狀態、映像檔與具名磁碟區可用性、繫結掛載（bind mounts）以及主機連接埠衝突。遠端目標主機檢查仍明確標示為不完整；`infra inspect` 與 `node check` 可提供互補證據。專案設定是指守護程序（daemon）目前載入的設定；編輯專案設定檔後請重新載入。

### 將已停止的堆疊移至已審查的節點 {#move-a-stopped-stack}

| 指令 | 用途說明 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在符合資格的建置機器上擷取可攜式部署宣告。 |
| `omnitron stack review-host-bindings <project> <stack>` | 讀取發行版本與接收端的公開主機設定及單元摘要。 |
| `omnitron host-config attest <profile>` 與 `omnitron host-config receive <ticket>` | 證明已安裝的私有設定，並在 Linux 接收端上授權短期的被動安裝。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收端的票證（ticket）安裝已審查的主機設定。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用從標準輸入讀取的加鹽指紋，針對錢包檢查已發出的 Monero 主網子地址。 |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 審查已停止堆疊的發行版本與接收端。將回傳的摘要傳遞給 `--review` 會記錄該放置位置（使用 `stack confirm-start --journal-run <ids...>` 確認啟動）。 |

放置決策會識別目標位置。啟動後請驗證執行時期健康狀態與應用程式資料。[發行版本生命週期](./releases.md)

## 應用程式生命週期 {#app-lifecycle}

`omnitron watch` 用於控制單一應用程式的原始碼監看。使用 `omnitron watch status <app>` 檢視其註冊狀態（若存在則會印出 `Source build <state> · attempt <N> · accepted <N|none>`），使用 `omnitron watch suspend <app>` 在程序執行期間暫停監看，並使用 `omnitron watch resume <app> <receipt>` 恢復該註冊以監看後續變更。

這些命令接受一個 `[app]` 引數。若未指定應用程式，則會對**所有**受管理的應用程式執行操作。

`start`、`stop` 與 `restart` 僅會輸出純文字，並在開始執行動作前拒絕 `--json` 與 `OMNITRON_OUTPUT=json`。若要取得操作後應用程式狀態的結構化觀測結果，請使用 `omnitron list --json`。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron start [app]` | 透過執行中的常駐程式啟動指定應用程式。全體啟動（fleet-wide start）亦可同時啟動已停止的常駐程式。 |
| `omnitron stop [app] [-f]` | 停止選取的應用程式。傳入 `--force` 可要求強制停止。 |
| `omnitron restart [app]` | 停止後再啟動 |
| `omnitron reload [app]` | 針對指定的 bootstrap 應用程式依序重新載入受監督的子程序，若遇到第一個子程序失敗、身分變更或 30 秒健康檢查逾時即會中止。傳統應用程式則會重新啟動。目前的批次命令會觸發完整重新啟動。 |

使用完整的應用程式名稱（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`）可將請求限制在單一程序群組。現有應用程式會使用其已註冊的啟動定義，在專案重新載入後亦然。若兩個堆疊共用同一個簡稱，維運人員必須指定完整名稱。當缺少已註冊的控制代碼時，start 與 restart 會接受來自相符專案與堆疊的宣告。若指定名稱的啟動命令無法連線至常駐程式，將會以錯誤結束。使用 `omnitron up` 啟動常駐程式時，也可一併啟動其設定的堆疊。使用 `omnitron stop all` 可指定所有受管理的應用程式。這些操作需要常駐程式處於可回應狀態。在收到常駐程式無法使用訊息或連線中斷後，請務必使用 `omnitron list --json` 確認觀測到的應用程式狀態，切勿盲目重試。若要明確關閉常駐程式，請使用 `omnitron down`。

指定名稱的 `stop` 僅控制目前的程序群組；它**不會**在已啟用的堆疊中持久化排除該應用程式。後續的堆疊啟動或開機復原仍可能再次啟動該應用程式。請勿將成功的停止回條視為連接埠或工作負載身分會持續保留給替代程序的保證。`stack stop` 會為**整個堆疊**記錄持久化意圖；它無法替代在同級應用程式保持運作時單獨排除某個應用程式的作用。[作用域擁有者合約](./backend-handoff.md#owner-compatibility) 提供了較低層級的隔離屏障（fence），但公開的單一應用程式生命週期尚未開放此項保證。

## 資訊查詢 {#information}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron list`（別名 `ls`） | 每個應用程式一列，其後為每個拓撲程序各一列 |
| `omnitron status` | 常駐程式整體概覽（應用程式、執行時間、領導者、基礎設施） |
| `omnitron config [--json]` | 印出解析後的生態系統設定 |
| `omnitron init [--force]` | 在目前目錄寫入入門範本。覆寫現有設定需要確認或明確指定 `--force`。 |
| `omnitron init --existing --check` | 預覽現有套件或工作區的框架宣告與設定。 |
| `omnitron init --existing` | 寫入空的應用程式與堆疊設定以供註冊。 |

使用 Ctrl+C 取消覆寫提示會保留現有設定，並以狀態碼 `130` 結束。非互動式覆寫則需要 `--force`。自 Omnitron 0.4.15 起，`--automation`、`--database` 與 `--service` 可為新的[專案入門範本](./projects.md#choose-a-project)選擇獨立的能力。針對現有工作區，請依照[註冊逐步指南](./projects.md#bring-an-existing-project)進行操作。

**判讀 `omnitron list` 的子列。** 每個縮排的資料列代表應用程式程序拓撲中的一個項目，其中有兩個欄位傳達了單一數字無法表達的資訊。

程序池（pool）項目——即宣告 `instances > 1` 的項目——會執行多個程序，而該列只會印出其中一個 PID，因此同時也會印出其即時工作程序數量：`transform (worker) ×2`。當該數量與拓撲宣告不一致時，會以黃色顯示為 `×1/2`；`doctor` 也會將同樣的數量偏移回報為一項檢測結果。

當沒有任何機制統計該列的重新啟動次數時，`RST` 會顯示 `-` 而非 `0`。監督器（supervisor）會為每個子程序記錄重新啟動次數，而程序池並非監督器子程序，因此對於程序池資料列而言，如實呈現就是尚未追蹤。若顯示 `0`，會讓「從未重新啟動」與「未納入統計」看起來毫無差別。

`UPTIME` 是該列所印出 PID 對應程序的運作時間，而非整個應用程式的運作時間。若應用程式已執行一週，而其中某個子程序在一小時前重新啟動，該欄位就會顯示為一小時。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

此命令使用與 Console **System** 相同的有界收集器（bounded collectors）。系統會透過已驗證的網狀網路查詢指定節點。JSON 輸出包含目標、收集時間、完整性以及完整快照。可檢查 `snapshot.unanswered` 以了解個別收集器的失敗原因。結束代碼 1 表示讀數無法取得、已過時或僅取得部分資料，或是主機時鐘超前過多。即便如此，JSON 仍會包含所有成功量測的數值。

堆疊啟動也會在 JSON 中揭露其結果。`outcome: "confirmed"` 要求堆疊正在執行、所有回報的應用程式皆已上線，且沒有缺少的基礎設施或節點。部分回應會包含受影響的資源並設定結束代碼 1。傳輸逾時會使結果處於未確認狀態。請先檢查堆疊與部署歷史紀錄，再重新送出請求。

## 監控 {#monitoring}

常駐模式（resident mode）使用獨立的擁有者（owner）與後端守護（backend guardian）服務。有關前置準備、當機復原、系統範圍與擁有者失效邊界，請參閱[後端替換](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

追蹤日誌。省略 `[app]` 可讀取常駐程式自身的日誌。

| 選項 | 效果 |
| ------ | ------ |
| `-f, --follow` | 串流輸出新日誌項目 |
| `-n, --lines <N>` | 顯示最後 N 筆項目（預設 `50`） |
| `-l, --level <lvl>` | 針對 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 設定最低嚴重等級。若要精確比對，請使用 `unknown` 或應用程式自訂等級。 |
| `-g, --grep <pattern>` | 依據訊息正規表示式篩選 |
| `--file` | 從日誌檔案讀取（常駐程式離線時自動退回此模式） |
| `--status` | 顯示本機擷取、持久化佇列與資料庫提交狀態 |
| `--node <name-or-id>` | 從單一已註冊的遠端節點讀取複寫紀錄；絕不會退回讀取本機檔案 |

在正式環境診斷時，請使用完整的應用程式控制代碼：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 會透過註冊表解析節點名稱或唯一 ID 前綴，並使用與 Console 相同的 `OmnitronLogs.streamLogs` 合約。`--node` 與 `--file` 互斥。若要查詢本機，請省略 `--node`。JSON 輸出會記錄來源與節點；空的結果並不代表未曾發生請求。

### `omnitron monit` {#omnitron-monit}

互動式終端機儀表板，顯示即時的個別程序狀態、CPU、RSS 記憶體與重新啟動次數。按 `q` 離開；不支援 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

來自 `titan-health` 指標的常駐程式與應用程式綜合健康報告。省略 `[app]` 可取得完整的常駐程式摘要；支援 `--json`，且當整體狀態為降級或不健康時會以非零狀態碼結束。

### `omnitron metrics [app]` {#omnitron-metrics-app}

目前 CPU、記憶體、延遲、RPC 計數器與指標儲存確認（`storage.status`）的快照。支援 `--json`。

| 選項 | 效果 |
| --- | --- |
| `--local-postgres-waits` | 使用本機控制平面 PostgreSQL 設定檔，檢視彙總等待時間、資料表計數器、整體資料庫 `databaseBytes`、關聯表大小（`metrics_samples`、`logs`、`sync_ingested`）以及 `metrics_samples` 索引大小與掃描次數 |

### `omnitron telemetry reset` {#telemetry-reset}

管理員可以在 CLI 或 Console 中分別重設指標與操作日誌。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理員可以使用 `--dry-run`（預設行為）預覽所選歷史紀錄的大小。`--scope` 接受 `metrics`、`logs` 或 `both`。`--review` 與 `--receipt` 需要小寫 v4 UUID，且彼此之間或與 `--dry-run` 皆不可同時使用；重複的 `--scope`、`--review` 或 `--receipt` 旗標以及多餘的位置引數會遭到拒絕。重設作業會永久刪除控制器 PostgreSQL 資料庫（`public.metrics_samples` 與／或 `public.logs`）中所有應用程式的該項歷史紀錄，包含已同步的複本。稽核紀錄、同步回條、日誌檔案、備份與遠端資料庫則會保持原狀。重設後仍可能出現佇列中或新產生的項目。

請在兩分鐘內於同一工作階段與範圍中使用 `--review <uuid>` 進行一次確認。啟動前驗證失敗會回報 `outcome: "not-started"`。若確認回應遺失，CLI 會以狀態碼 `1` 結束並回傳 `{ scope, outcome: "unknown", receiptCommand }`；此時請使用相同範圍查詢 `--receipt <uuid>`，切勿重複執行重設。

### `omnitron health-check [app]` {#omnitron-health-check-app}

檢查應用程式回報的健康狀態、宣告的就緒狀態以及 HTTP/TCP 可用性。即使程序仍在執行或回傳 HTTP 200，也無法覆寫失敗的應用程式檢查結果。若未指定應用程式名稱，則會涵蓋所有本機應用程式與已宣告的堆疊基礎設施。

使用 `omnitron --json health-check [app]` 可取得相同的結構化報告。當任何檢查結果為降級或不健康時，人類可讀模式與 JSON 模式皆會以狀態碼 1 結束；JSON 輸出會保留個別檢查項目及其原因。

### `omnitron discover` {#omnitron-discover}

透過 `OmnitronDiscovery.scanAll` 掃描本機 Docker 容器與已註冊的 SSH 主機，以找出尚未納入註冊表追蹤的 Omnitron 受管程序與容器。在納管現有叢集環境時特別實用。

## 擴展 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

調整執行中 bootstrap 應用程式內某個已宣告程序池的大小。必須指定程序名稱；傳統應用程式與單例（singleton）程序無法調整大小。數量必須為正的安全整數。固定大小程序池接受 1 至其設定的 `maxInstances`（若未設定上限，則為宣告的大小）。自動擴展程序池會保留其宣告的初始大小作為下限，並採用其設定的上限；若省略上限設定，則為初始大小的四倍。

這項變更會修改執行時期的成員數量，直到重新啟動為止。它不會改寫應用程式設定；重新啟動後會恢復為宣告的大小，且自動擴展機制仍保持啟用。結果會回報所選程序池的觀測數量。針對代理程式（agents），`omnitron --json scale <app> <count> --process <name>` 會回傳請求、觀測結果以及 `lifetime: "until-restart"`。若已派送的請求逾時或結果不明，請先檢查該程序池再重試。

擁有者必須通告 `processPoolResize@1`。較舊版本的擁有者會拒絕此請求，且不會變更應用程式。僅更新後端並不會為執行中的擁有者新增此能力。

## 診斷 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

對整個安裝環境執行一次全面檢查，回報問題及其識別依據與修正指令。

它會直接讀取資料庫而非透過守護行程，因為即使守護行程的結構描述（schema）已遺失，它仍能正常回應 RPC 請求。

**檢查範圍。** 每項發現的 `id` 都會以其所屬區域開頭，因此下表即為輸出所使用的完整清單：

| 區域 | 檢查內容 |
| ---- | -------- |
| `daemon` | 是否回應、回應速度、近期是否重啟，以及是否正在彙整指標 |
| `app` | 受管理的應用程式及其子程序，以及它們所宣稱的連接埠與實際回應連接埠之比對 |
| `disk` | 執行個體檔案系統的可用空間，以及 Linux RAID 或 NVMe 健康狀態。[檢視儲存空間警示](./diagnostics.md#host-storage-health)。 |
| `infra` | 基礎設施容器、其原生探測新鮮度（`infra.health-probe`）、儲存空間／MinIO 容量餘裕（`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity`、`infra.volume-comparison`）、其發佈的連接埠，以及與堆疊分離的容器 |
| `db` | 連線可達性、守護行程所需的資料表、待執行的遷移，以及 `public.logs` 與 `public.metrics_samples` 的資料表大小／膨脹情況（包含最舊資料列存活時間，以及預覽 `omnitron telemetry reset --scope <metrics\|logs> --dry-run` 的指引） |
| `build` | 原始碼是否比其建置輸出還新、從未建置過的原始碼，以及執行中的守護行程比其執行的建置更舊的情況 |
| `webapp` | Console 是否正常提供服務，以及其代理伺服器能否連上守護行程 |
| `logs` | 單一訊息是否佔據當天錯誤的大多數；沒有單一訊息主導但重複訊息佔多數；記錄列被重複寫入兩次；以及某個操作遭到無限制重試 |
| `alerts` | 已啟用但其運算式永遠無法觸發的警示規則 |
| `metrics` | 是否有收到任何 CPU 或記憶體讀數 |
| `project` | 所有已註冊專案的設定，直接從檔案讀取而非向守護行程查詢 |
| `auth` | 哪些 RPC 方法無需憑證即可回應，以及守護行程是否可從此主機外部連線 |
| `doctor` | 因自身問題而執行失敗的檢查項目，確保不會有靜默遺漏的盲點 |

| 選項 | 效果 |
| ------ | ------ |
| `--json` | 機器可讀的輸出（見下文） |
| `--volumes-only` | 依需求檢視已掛載的磁碟區（依 socket 指紋、裝置與檔案系統 ID 分組，並偵測 `capacityVaries`） |
| `--compare-volumes <file>` | 將目前觀察到的已掛載磁碟區狀態，與已儲存的 `--volumes-only` JSON 快照進行比對 |

當任何發現項目的嚴重性為 `error` 時，結束代碼為 `1`，因此適合作為 CI 閘道檢查。

**「未發現問題」的含義。** 無法執行的檢查會與已執行且未發現問題的檢查分開回報：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

無法連線的資料庫會連帶使五項檢查無法執行，而無回應的守護行程則會影響七項檢查。若沒有該區段，靜默遺漏與完全正常的結果將會印出相同的內容，進而把維運人員引導至截然相反的判斷方向。

在 `--json` 模式中，這項區別由兩個欄位表示：

```json
{
  "ok": false,
  "complete": false,
  "worst": "error",
  "findings": [ { "id": "db.unreachable", "severity": "error", "title": "…",
                  "evidence": ["…"], "remedy": "…" } ],
  "skipped":  [ { "id": "logs.*", "reason": "not checked: … — the database stopped answering" } ]
}
```

`ok` 代表「未發現任何問題」；`complete` 則代表「已檢查所有項目」。只讀取 `ok` 的閘道檢查，無法區分健康的安裝環境與未經檢查的環境。

每項發現都帶有穩定的 `id`，例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 項目會列出該檢查原本會回報的 ID，若某項檢查會回報多種問題，則以 `prefix.*` 表示。

`project.config-unloadable` 值得在遇到問題前先了解：當設定無法載入時，守護行程會拒絕啟動，而不會以沒有任何應用程式的狀態啟動，因此這項發現的意義等同於在該專案目錄中執行 `omnitron up` 失敗時所顯示的錯誤。此檢查會直接讀取檔案而非向守護行程查詢，因為守護行程保留的是數小時前載入的設定，無法得知檔案在這段期間是否已被編輯過。

### `omnitron storage roots` {#omnitron-storage-roots}

預覽或儲存執行個體本機的檔案系統識別資訊（`device` + `inode`），用於選用的控制器儲存空間批次預留（可透過 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 與 `OMNITRON_STORAGE_SCRATCH_ROOT` 設定初始值）：

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

加上 `--native` 可直接鎖定原生本機主機。在已設定虛擬根路徑的受管主守護行程上，這些根路徑也會啟用[控制器指標預留保護](./observability.md#virtual-host-reserve-protection)。請參閱[儲存根路徑與批次預留](./infrastructure.md#storage-roots-and-batch-reservations)。

### `omnitron inspect <app>` {#omnitron-inspect-app}

對應用程式進行深入診斷，包含公開的服務、記憶體配置明細與待處理的請求。

| 選項 | 效果 |
| ------ | ------ |
| `--graph` | 繪製即時 DI 相依性圖譜，而非顯示記憶體與服務資訊 |
| `--format <mermaid|dot|json>` | 圖譜格式（預設為 `mermaid`） |
| `--focus <token>` | 將圖譜限制為單一 token 及其閉包（closure） |
| `--direction <ancestors|descendants|both>` | 閉包方向（預設為 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在受管理的應用程式上呼叫 RPC 方法：

```bash
omnitron exec api users findById u_42
```

當引數看起來像 JSON 時會以 JSON 格式解析，否則視為字串。

### `omnitron env <app>` {#omnitron-env-app}

顯示應用程式解析後的環境變數（已合併專案、堆疊及個別應用程式的覆寫設定），預設會遮蔽密鑰值。支援 `--json`。

| 選項 | 效果 |
| --- | --- |
| `--reveal` | 以明文顯示密鑰值（僅限 `admin`；會呼叫 `OmnitronDaemon.revealEnv` 並於稽核軌跡中留下記錄） |

## 遠端守護行程 {#remote-daemons}

本機與遠端節點皆使用相同的[角色與程序檢查](#check-a-running-node)。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 註冊遠端節點（預設連接埠為 `9700`） |
| `omnitron remote remove <alias>` | 取消註冊 |
| `omnitron remote list` | 列出已註冊的遠端節點 |
| `omnitron remote status <alias\|uuid> [--health]` | 依別名或精確的已註冊節點 UUID 檢視執行中的角色、擁有者觀察結果與應用程式程序（加上 `--health` 可一併包含目前守護行程／應用程式的健康狀態與有限失敗代碼） |

## 機群操作 {#fleet-operations}

跨所有遠端節點（以及本機守護行程）進行彙整。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron fleet status` | 檢視整個機群的狀態 |
| `omnitron fleet health` | 檢視整個機群的健康狀態 |
| `omnitron fleet metrics` | 彙整整個機群的指標 |
| `omnitron fleet list` | 列出機群成員及其心跳新鮮度與作用中的配置保留（placement-hold）修訂版本 |
| `omnitron fleet drain <member-id> [--apply]` | 預覽（預設）或對精確端點設定配置保留；執行中的程序會保持運作 |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | 當成員具備新鮮心跳（`<= 30s`）且修訂版本相符時，預覽或清除配置保留 |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | 預覽或清除離線成員上的配置保留，並將其標記為離線（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | 依據鎖定的請求與收據位元組，驗證先前發佈的本機靜態資產池 |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | 在不停止工作負載的情況下，觀察直接的 Linux 系統轉換 |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | 驅動或檢視 Linux 系統轉換（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`status`） |

針對已註冊的 Linux 系統，請遵循[交付與轉換](./cluster.md#linux-system-delivery)。針對應用程式資產，請參閱[閘道暫存與發佈](./releases.md#prepare-gateway)。

## 叢集（領導者選舉） {#cluster-leader-election}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron cluster status` | 已確認的授權、原因、租約新鮮度、世代（epoch）以及受接收者隔離（recipient-fenced）的操作。支援 `--json` |
| `omnitron cluster step-down` | 以管理員身分釋放目前的租約 |

叢集操作需要在守護行程設定中啟用 `cluster.enabled: true`。

## 密鑰（靜態加密） {#secrets-encrypted-at-rest}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron secret set <key>` | 透過隱藏輸入的終端機或標準輸入儲存密鑰 |
| `omnitron secret set <key> --stdin` | 明確透過標準輸入讀取，供自動化流程使用 |
| `omnitron secret get <key>` | 讀取已解密的密鑰 |
| `omnitron secret list` | 列出所有金鑰（隱藏密鑰值） |
| `omnitron secret delete <key>` | 刪除密鑰 |
| `omnitron secret sync-probe-netrc <name> --key <key>` | 從單一保存庫 JSON 密鑰 `{ "user", "password" }` 原子化具現化或輪替 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（權限為 `0600`，位於 `0700` 目錄內），用於[有限 JSON-RPC 健康檢查](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` 會連線至所選的作用中本機控制器，執行一次保存庫讀取，驗證 `<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）與可列印的 ASCII 憑證權杖（拒絕 `"`、`#`、`\`，以及 `user` 中的 `:`），透過權限為 `0700` 的 `.{name}.pending` 暫存目錄序列化並行寫入者，對檔案及上層目錄執行 `fsync`，最後將 `health.netrc` 原子化重新命名就位。它會拒絕符號連結、硬連結、未受管理的檔案、錯誤的權限模式／UID，或大於 4096 位元組的檔案；若寫入過程遭中斷，殘留的 `.{name}.pending` 會阻擋新的同步作業，直到維運人員確認程序已結束並清除暫存目錄為止。請將上層目錄以唯讀方式掛載進容器，而非直接繫結該檔案。

守護行程會在 SQLite 狀態存放區中儲存加密信封（encrypted envelope）；先前的 `~/.omnitron/secrets.enc` 僅作為舊版遷移來源。執行中的守護行程擁有對保存庫的寫入權限。遭拒絕的 RPC 寫入絕不會退回改為修改其檔案。

省略密鑰值即可在終端機中以不回顯的方式輸入，或從安全的來源透過標準輸入提供。輸入上限為 64 KiB；結尾的一個 LF 或 CRLF 會被移除。空輸入以及同時使用位置引數與 `--stdin` 的衝突來源都會遭到拒絕。雖然仍相容位置引數傳值，但會發出警告，因為殼層歷史記錄與程序引數可能會洩漏這些值。`secret get` 會刻意印出密鑰值；請僅在確實需要該輸出時使用。

請在專案設定中保留參照，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。參照可限制只有特定應用程式能取得該值。請勿將憑證放在原始碼檔案、前端套件（bundle）或指令引數中。靜態加密並無法免除保護保存庫密碼片語、狀態備份與主機帳號的責任。

遠端部署會透過 Xec 的 SSH 標準輸入通道傳送解析後的設定與遷移環境，而非將憑證嵌入指令引數中。既有的部署租約仍會對這些操作進行隔離防護（fence）。節點設定會具現化為私密檔案（權限 0600），讓應用程式能獨立於控制器重啟；該主機的管理員可以讀取這些檔案。遷移輸出會使用通用的診斷遮蔽器，但應用程式本身仍須避免直接印出密鑰值。失敗或中斷的遷移不會自動重試：請先檢視其帳本記錄，再決定是否重新執行。

## 部署 {#deployment}

### 專案部署 — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` 會執行已註冊的單步驟部署管線（依據
`OMNITRON_DEPLOYMENT_TARGET` 檢查——請參閱[驗證部署回條](./releases.md#deployment-target)），
或執行原生的經審查不可變發行版本替換：

```bash
# Preview or run a registered project deployment workflow
omnitron deploy sample --stack prod --dry-run
omnitron deploy sample --stack prod --prepare --run-id <uuid>
omnitron deploy sample --stack prod --review <digest> --logs

# Prepare an issuer-built release for remote staging
omnitron deploy sample --stack prod --prepare \
  --build-run <id> --source <path> --release-root <path> [--file-transfer <id>]

# Native reviewed immutable release replacement (with optional additive-migration recovery pins)
omnitron deploy sample --stack prod --release <id> --dry-run
omnitron deploy sample --stack prod --release <id> --review <digest> \
  --wait-healthy 120 \
  [--recovery-release <id> --recovery-run <run-id> --recovery-probe <sha>]
```

您也可以透過 `omnitron stack start <project> <stack> --release <id>` 直接部署或回滾已建置的發行版本。
回復至先前的發行版本會使用相同的經審查工作流程並帶入先前的 ID。關於本機堆疊，請參閱[釘選本機堆疊](./releases.md#pin-a-local-stack)。

`omnitron deploy app` 與 `omnitron rollback` 屬於保留的拒絕指令：它們會以非零結束碼終止且不變更應用程式，
因為先前的單一應用程式路徑既無法安裝指定版本，也無法還原較早的產物。
對應的 RPC 變更也會在資料庫或處理程序異動前即予以拒絕。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

建置應用程式產物，但不進行發佈或啟動。若要建置包含原始碼提交、資訊清單與閘門的發行版本，請使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

顯示此機器上每個 Tor 容器的 Tor 隱藏服務 onion 位址，
或限縮至單一 `[project]` 與 `[stack]`。支援全域 `--json` 選項。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## 基礎架構 {#infrastructure}

管理依據各應用程式 `omnitronConfig.infrastructure` 所佈建的基礎架構容器（Postgres / Redis / MinIO / 自訂）。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 佈建並啟動所有基礎架構服務 |
| `omnitron infra down` | 移除目前獨立組態所擁有的容器並保留其磁碟區。已棄用的 `--volumes` 選項會被拒絕。 |
| `omnitron infra status [--stack <project>/<stack>]`（別名 `infra ps`） | 檢查此主機，或解析已註冊的堆疊並顯示其本機容器或遠端各節點的觀測結果。[讀取清冊](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 檢視單一或全部基礎架構服務的日誌 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 開啟本機堆疊的 PostgreSQL Shell 或執行單次 SQL。此指令會回傳用戶端的結束狀態碼。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 開啟本機堆疊的 Redis Shell 或在指定資料庫中執行 Redis 指令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 搭配 `--stack` 時，透過已註冊的堆疊擁有者（`OmnitronProject`）審查（`--dry-run`）、執行（以 `--keep-infrastructure` 停止應用程式後搭配 `--review` + `--request-id`）或檢查（`--status`）遷移；若為已備妥且具備個別程式帳本的本機發行版本遷移，請加上 `--release <id> --ledger <file>`。若在獨立生態系統中未搭配 `--stack`，則會依相依順序執行工作區的 `pnpm run migrate` 指令碼。請參閱[資料庫遷移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用現有磁碟區重新建立所擁有的容器。 |

直接的基礎架構變更需要獨立安裝環境。對於宣告具名堆疊的專案，請使用專案與堆疊生命週期來佈建或移除容器。已納入的節點必須透過叢集生命週期協定取得准入許可。直接容器操作在移除前會先驗證所有權並使用觀測到的 Docker ID。

## 管線（Xec 自動化） {#pipelines-xec-automation}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | 離線驗證 JSON 定義及其相依性圖表 |
| `omnitron pipeline list` | 列出所有管線 |
| `omnitron pipeline show <id>` | 檢查單一定義及其目前修訂版本 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 建立 JSON 定義，或在不覆寫並行編輯的情況下替換其經審查的修訂版本 |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 持久化穩定的經審查請求但不執行 |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 認領並單次啟動已備妥的請求 |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 從經審查的檢查點繼續執行而不重播已完成的工作 |
| `omnitron pipeline reconcile <runId>` | 檢查遠端啟動回條而不分派新工作 |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 讀取目前修訂版本並送出執行 |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | 檢查步驟、嘗試次數、狀態、保留的輸出與選用的 Shell 回條驗證 |
| `omnitron pipeline cancel <runId>` | 請求取消並等待所擁有的執行完成 |

所有管線 RPC 方法皆需要 `admin` 權限。參數僅作為資料處理，而非原始碼替換。失敗、已取消與中斷的執行會使狀態指令產生非零結束碼。關於定義、限制與復原行為，請參閱 [Xec 自動化](./automation.md)。

## 備份 {#backups}

| 指令 | 效果 |
| ---- | ---- |
| `omnitron backup create [database]` | 備份單一資料庫；若不帶引數，則備份所有在本機佈建的 stack 資料庫 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 擷取單一 bucket 目前的物件內容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 擷取單一 stack 的 onion 身分識別 |
| `omnitron backup full` | 走訪此主機上的 stack 資料庫、宣告的 MinIO bucket、Tor 金鑰與 daemon 狀態 |
| `omnitron backup list` | 列出備份及其 ID、stack、目標與 bucket |
| `omnitron backup restore <id>` | 還原至記錄的來源 |
| `omnitron backup schedule <target> <cron>` | 排程單一資料庫、`all` 資料庫或一次 `full` 掃描 |
| `omnitron backup schedules` | 顯示已設定的排程、其最近一次結果與下次執行時間 |
| `omnitron backup unschedule <target>` | 移除排程 |

若要將某個本機資料庫從定期的 `all` 或 `full` 掃描中略過，請在擁有該排程的 daemon 上設定
[排程資料庫排除項目](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 會標示僅供手動備份的資料庫。其 JSON 輸出包含已載入的
`scheduledDatabaseExclusions` 以及每次掃描的 `excludedDatabases`。手動執行
`omnitron backup create catalog/dev/cache` 仍會擷取所選取的資料庫。

進行資源備份時請明確指定專案與 stack。當應用程式寫入端停止時所保留的基礎設施仍可定址。daemon 會驗證容器擁有權並使用其不可變 ID。封存索引會記錄專案、stack 與 bucket；若來源無法使用，還原作業會拒絕執行，而不會改選其他 stack。缺乏來源中繼資料的舊版封存檔需要恰好一個符合條件的本機目標。舊版物件封存檔對應至 `storage` bucket。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

建立與還原皆需要管理員權限。CLI 與 Console 用戶端共用 `OmnitronBackups` Netron 合約；`createArtifactBackup` 接受
`{ project, stack, kind: 'storage-objects', bucket }` 或
`{ project, stack, kind: 'tor-keys' }`。

`full` 掃描會獨立回報每個目標，包含未宣告的 bucket 清單與失敗項目。其涵蓋接收該請求的 daemon 上已佈建之資源；不會自動聯絡遠端 daemon。MinIO bucket 清單來自 stack 宣告的 `buckets`。明確指定構件擷取時，可指定同一已佈建服務上的其他 bucket。

物件內容會以受限的並行度透過共用備份管線進行串流傳輸。每個作業皆擁有私有的憑證目錄；憑證不會出現在主機指令引數中。只有在傳輸與封存檔驗證完成後，才會發佈快照。複製期間的清單變動、不支援的物件名稱，以及在可攜式檔案系統上發生衝突的名稱，皆會導致明確失敗。

這些物件封存檔保留的是當下的位元組內容，而非 S3 版本歷史記錄、原則、物件中繼資料或標籤。完整掃描並非跨服務的不可分割快照（atomic snapshot）。若需要應用程式一致性，請先靜止寫入端。還原會覆寫已封存的鍵值、保留其他鍵值不動，且需要目標 bucket 已存在。若還原作業遭到中斷，請先協調目的地狀態，再恢復寫入端。

資料庫傾印（dump）會使用私有的暫存檔案，並為本機處理程序、壓縮、檔案寫入與發佈套用單一期限。預設的資料庫傳輸時間預算為每次傾印或還原 30 分鐘。請依據
[資料庫備份原則](./configuration.md#database-backup-policy) 的說明在每個 daemon 上進行設定。目的地檔案採獨佔方式建立，絕不會覆寫既有的檔案。在確認發佈成功前，系統會同步檔案內容與所在目錄。若無法確認發佈或建立索引，系統會保留完整的目的地檔案，並在錯誤訊息中指出該檔案與不確定之處。請先檢查該路徑與備份索引，再重複執行操作。

歷史 `.meta.json` 記錄只會在 SQLite 索引持久確認相同的身分識別與中繼資料後才會移除。資料庫錯誤、記錄衝突或檔案移除失敗時，會保留來源檔案以供稍後重試。此機制用於保護索引，但不會驗證封存檔是否能實際還原其應用程式的資料。

請求失敗、部分擷取與空的擷取掃描皆會傳回非零的 CLI 結束狀態碼。還原與排程變更需要明確的確認回應。讀取指令會區分遺失診斷資料與空索引，且即使在沒有任何備份或排程存在時，仍會顯示未被涵蓋的 stack。先前失敗的排程掃描在原本成功的狀態查詢中仍會保留為警告訊息。

`omnitron backup schedules` 會在排程與其最後結果旁一併回報有效的資料庫傳輸時間預算以及 `databaseFreshness`（`source: 'postgres-index'`，將盤點到的本機 PostgreSQL 資料庫劃分為 `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed`，外加 `unreachableStacks` 與 `inventoryIncomplete`，這些欄位亦包含於 `omnitron backup list`）；`--json` 則會傳回相同的診斷資料。時間預算逾期即視為失敗的操作，絕不會是成功的部分備份。PostgreSQL 還原會忽略個人 `psql` 啟動檔案，並在遇到第一個 SQL 錯誤時停止。無論是 SQL 錯誤或逾時，都不會復原已套用至目標的陳述式：還原作業並非單一交易。請保持寫入端停止，並檢查目的地狀態，再決定要重新還原或採取其他復原方式。

本機 Docker 用戶端結束並不代表其容器內的指令已經停止。管線會回報未解決的清理作業，而不會宣稱其已終止。資料庫時間預算適用於此 daemon 上的每次 PostgreSQL 傾印或還原；S3 傳輸與 Tor 封存檔則各有獨立的限制。目前尚未實作個別資料庫覆寫設定與已驗證的容器內 exec 終止機制。

### 檢查與協調單一作業 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起提供。** 這些指令公開既有的 `OmnitronBackups` 作業合約。它們使用與控制器相同的回執；並不存在獨立的 CLI 工作登錄檔。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 會列出未完成的備份與還原嘗試。若提供完整的 UUID，則會讀取該次嘗試，包含其終端歷史記錄。檢查作業為唯讀。取消與協調需要管理員權限，並須提供檢查時取得的確切修訂版本（revision）。使用過期的修訂版本將會失敗，系統不會自動擷取較新版本並重試該操作。

`reconcile` 會觀察同一筆執行；它絕不會重複執行傾印或還原。`cancel` 會要求擁有者停止該次嘗試，並等待其有限時間內的確認。成功的協調作業可能會傳回 **failed** 備份：這表示已確認其執行停止，而非已建立封存檔。未完成或未知的結果會傳回非零結束碼與 `BACKUP_OUTCOME_UNCONFIRMED`，並在 JSON 錯誤中包含完整回執。未經審查的嘗試會保留其資源宣告（resource claim）。當容器建立未獲確認時，這兩個指令都不會升級未完成的封存檔，也不會虛構容器 ID。

在以 `982499fb` 建置的後端中，逾時的資料庫傳輸會帶有錯誤碼 `BACKUP_DEADLINE_EXCEEDED`。採取行動前請先讀取其 `state`。`failed` 回執確認執行已結束。`unknown` 回執表示已超過期限，且執行仍需進行協調。作業 UUID 會將該回執連結至包含傳輸階段與封存檔位元組數的 daemon 診斷資訊。在較早的建置版本中，若回執僅回報 `BACKUP_FAILED`，請查詢對應的排程掃描或 daemon 錯誤記錄。

### 審查未知狀態的備份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起提供。** 當執行器協調無法確定資料庫備份的結果時，管理員可以使用 `omnitron backup acknowledge` 來允許新的備份，同時無須宣稱舊備份已成功、失敗或停止：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

該指令會在原始回執中記錄經過驗證的操作者、原因、時間戳記與已審查的修訂版本。其狀態仍維持為 `unknown`；沒有任何完成證據或經過驗證的封存檔。既有的封存檔與未解決的暫存檔案皆會保持原樣。舊的作業 ID 無法再次執行。**新的** 備份 ID 可以宣告該資料庫，但該資源上的還原與其他影響操作仍會保持封鎖，直到原生協調確認舊的執行已停止或不存在為止。當控制器仍擁有該次嘗試或正在準備執行時期交接時，將會拒絕審查。`backup operations` 會繼續顯示已審查的未知嘗試。

結束狀態碼為零僅確認該審查已提交。在回應中斷後，請檢查原始回執，而不要使用較新的修訂版本重複提交相同的決定。取消與協調作業仍保有各自的結果檢查機制。

對於早於此 RPC 版本的控制器，`--offline` 會使用相同的作業日誌。它要求所有受管服務必須透過正常生命週期停止、具備所記錄擁有者的乾淨關機與原生處理程序證據，以及已選取支援備份審查的執行時期。該指令本身 **不會** 停止服務。執行此路徑前請先準備維護時段與回溯方案；在支援該功能的控制器上，正常的線上指令無需關機。

一旦記錄了審查結果，執行時期選取、後端替換與復原作業便會拒絕無法保留其歷史記錄與還原限制的控制器。即使應用程式發行版本或執行擁有者退回至先前版本，回溯仍必須保留相容的後端。這是一項准許（admission）決定，而非修復遺失的執行回執。

排程會在 daemon 重啟後保留；但不會在 daemon 停機期間執行。進行中的擷取、還原與排程保留作業會阻擋後端交接。準備階段會暫停排程准許，而中止交接則會重新啟用已保留的排程。

Omnitron 0.4.9 亦對明確的 `OmnitronBackups.deleteBackup` 操作加上隔離保護（fencing）。封存檔移除為非同步進行，因此刪除大型檔案不會阻斷 RPC 或心跳訊號（heartbeat）。單一封存檔的還原與刪除作業會序列化執行；彼此獨立的封存檔則維持獨立。只有在檔案與索引項目皆已移除後，刪除操作才會獲得確認。若發生失敗，請先檢查回報的 ID 再行重試：檔案可能已經不存在，而索引中仍保留尚未完成的清理狀態。列出清單絕不會隱含地完成該刪除作業。

## Kubernetes {#kubernetes}

| 指令 | 效果 |
| ---- | ---- |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 縮放 Deployment |

## 節點（基礎設施主機） {#nodes-infrastructure-machines}

註冊實體／虛擬機器以進行機群維運與遠端部署。與 `remote daemons` 不同的是，節點是作為 SSH 目標的主機，上面可能運行也可能未運行背景服務（daemon）。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron node list`（別名 `ls`） | 已註冊的節點與最後觀測到的連線狀態。`--json` 會在 `data.nodes` 中回傳完整 ID。 |
| `omnitron node add ...` | 註冊節點（請見下方旗標說明） |
| `omnitron node update <id> ...` | 更新節點 |
| `omnitron node remove <id>`（別名 `rm`） | 移除節點 |
| `omnitron node check [id]` | 連線檢查（若省略則檢查所有節點） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 金鑰 |
| `omnitron node reconcile <node>` | 檢查未經驗證的歷史指標；僅限管理員 |
| `omnitron node alert-drill <node> [--reconnect]` | 從一個已納管的工作節點排入佇列並驗證[標記的測試事件](./observability.md#alert-drill)。需要管理員權限。 |

使用 `omnitron --json node list` 進行機群自動化作業。每個節點都會包含完整 ID、端點、執行時期、標籤與最新狀態。若狀態為 null，代表控制器尚未有任何觀測結果。此指令同樣適用於較舊版本的控制器。

解讀原始節點檢查結果的瀏覽器與 CLI 工具，可從 `@omnitron-dev/omnitron/node-check` 匯入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck` / `OmnitronFinding` 型別。它會將每筆觀測結果分類為 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，確保 SSH 逾時或格式錯誤的輸出不會被誤判為 `not-installed` 或 `not-running`。

在 SSH 金鑰驗證方面，節點登錄庫會保存檔案參照或加密的私鑰。讀取或編輯節點時，內嵌金鑰會顯示 **Keep stored key**。變更節點的主機、連接埠或 SSH 帳號時，必須明確選擇憑證。既有的內嵌金鑰會在啟動期間移至保存庫（vault）。若保存庫無法使用，系統會保留原始憑證以供復原，並由控制器回報待處理的遷移作業。

除非提供 `--restore`，否則 `node reconcile` 為唯讀操作。它會使用原始時間戳記、數值與正規化標籤，將保留的來源取樣與 PostgreSQL 進行比對。相符的取樣會重複使用；遺失的取樣則會透過 Titan 的永續性儲存交易進行還原。來源端僅會在該交易提交完成後才接受證明。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 預設為 `1`，接受 `1..2000`；每一頁最多包含 256 筆項目與 2 MiB。JSON 輸出包含計數、未解決的來源資料列與一個 `continuation` 物件。可使用 `--after`、`--through` 與 `--epoch` 接續其中的 `after`、`through` 與 `epoch`。確認失敗後，請使用相同的游標重試。重複執行已完成的修復不會產生新的取樣。

來源端必須支援核對（reconciliation）協定。若較舊節點沒有未驗證項目，將以無操作（no-op）回應。針對存在缺漏的較舊節點，請準備相容的更新或經審核的維護工作節點；此指令不會暗中執行 SSH 程式碼。請參閱[歷史核對](./cluster.md#reconcile-historical-metric-receipts)。

### `omnitron node add` 旗標 {#omnitron-node-add-flags}

| 旗標 | 必填 | 預設值 |
| ---- | -------- | ------- |
| `--name <name>` | 是 | — |
| `--host <host>` | 是 | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key`（或 `password`） |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | 隱藏終端機提示，或從管線讀取 |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

使用 `--ssh-secret-stdin` 時，互動式終端機將會顯示遮罩提示：按 **Enter** 送出密碼或金鑰密碼片語，按 **Ctrl+C** 則取消且不變更節點。透過管線輸入時會持續讀取至 EOF；結尾的單一 LF/CRLF 會被移除，而空白字元則會保留。輸入上限為 64 KiB。密鑰絕不會作為命令列參數傳遞。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

在 `node update` 中，除非透過 `--ssh-auth` 明確變更，否則該密鑰預設屬於節點已註冊的驗證方式。因此，既有的金鑰驗證節點可直接接收金鑰密碼片語，而無須重複指定 `--ssh-auth key`。

## Webapp（Console UI） {#webapp-console-ui}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron webapp build` | 建置 React + Vite 套件組合 |
| `omnitron webapp start [-f]` | 啟動 Console 並啟用自動啟動；`-f, --force` 會明確取代屬於此執行個體的容器 |
| `omnitron webapp stop` | 停止此執行個體的 Console 並停用自動啟動 |
| `omnitron webapp status` | 讀取容器的狀態與發佈位址 |
| `omnitron webapp open` | 開啟 Console，必要時會暫時啟動它而不變更自動啟動設定 |

Omnitron 0.4.13 為 CLI 與背景服務提供統一的 Console 生命週期。啟動時會使用提供服務中背景服務的本機管理員 socket，以及其設定的連接埠與發佈原則。狀態查詢與停止操作會獨立檢查 Docker，因此後端故障並不會阻礙停止對應的 Console。若有進行中且經審核的執行時期更新，系統會保留 Console 變更權，直到其回執進入終止狀態為止。這些本機生命週期操作皆採用原生 macOS/Linux 鎖定機制。

這五個指令皆支援全域 `--json`。建置輸出包含 `distPath` 與 `durationMs`；建置器的子程序輸出也會被擷取。啟動操作會回報觀測到的 `running`、`healthy`、`port`、`url` 與 `autoStart`；停止操作則會回報 `stopped` 與 `autoStart`。若 `autoStart` 為 null，代表沒有可更新的已儲存背景服務組態。開啟操作會等待系統瀏覽器啟動器，並回報 `browserOpened` 以及是否先行啟動了 Console。

生命週期錯誤會區分 `outcome: "not-started"`（例如背景服務不存在）、`"unknown"`（容器操作失敗且可能已造成部分變更）以及 `"applied"`（Console 動作已完成，但後續步驟——例如開啟系統瀏覽器——失敗）。已套用的結果不會進行復原（rollback）。重試前請先使用 `omnitron --json webapp status` 檢查狀態。


## 知識庫（MCP） {#knowledge-base-mcp}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron kb mcp` | 啟動供 AI 助理使用的 MCP stdio 伺服器 |
| `omnitron kb index [--full] [--watch]` | 重新為知識庫建立索引 |
| `omnitron kb status` | 知識庫索引健康狀態與統計資訊 |
| `omnitron kb query <question>` | 測試對知識庫發送查詢 |

## 結束代碼 {#exit-codes}

| 代碼 | 意義 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般性失敗（無法連線至背景服務、授權／RPC 錯誤、組態錯誤、關卡失敗或阻斷項目） |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`、`migrate verify` 總和檢查碼不符、`cluster status` 時無法取得 `OmnitronCluster`，或 `stack diagnose` / `release status` 證據不完整 |
| `130` | 遭 `Ctrl+C`（`SIGINT`）中斷 |

搭配 `--json` 輸出，這已足夠驅動任何 CI 或代理程式管線。

## 實用技巧 {#tips}

- **`omnitron --json status | jq ...`** — 透過管線傳送至 jq，進行任何可編寫腳本的檢查。
- **`omnitron logs my-app -f --grep error`** — 針對熱門模式縮小即時追蹤範圍。
- **`omnitron exec my-app users findById '"u_42"'`** — 請注意引數需使用加上引號的 JSON 字串。
- **在 `up` 之前先執行 `omnitron status`** — 先檢查目前已在執行的項目可避免意外重複啟動。
- **在代理程式工作流程中使用 `omnitron --json`** — 切勿剖析帶有樣式的輸出；該格式並不穩定。

## 發佈版本 {#releases}

`omnitron release` 會依據專案與執行時期提交建置並驗證構件（artifact）。有關建置、證明（attestation）、構件儲存庫傳輸與保留等指令，請參閱[發佈與驗證](./releases.md)。

使用 `omnitron release status <project>` 可檢視目前的堆疊狀態、節點可連線性與應用程式數量，並於旁並列顯示最後記錄的部署資訊。`--json` 會包含相同的證據。結束代碼 `2` 表示回應不完整，包含未回報的目前發佈版本識別；切勿將其視為「尚未部署任何內容」。`release list` 與 `show` 描述的是控制器構件與稽核歷程記錄，並不代表這些構件目前正在運行中。

`omnitron release status <project> --inspect-installed` 會對每個堆疊所保留的封存檔、引導程式（bootstrap）及回報的框架建置版本進行明確的唯讀檢查。此操作不會重新啟動應用程式，也不會變更其啟動證據。封存檔的 SHA-256 與位元組數會識別每個相符的目錄發佈版本；任何修改、模糊比對與無法使用的節點後端都會清楚呈現。JSON 會將這些結果保存在 `installed` 中，與已驗證的啟動回執及稽核歷程記錄分開存放。相符的引導程式僅為部分檢查，無法證明所有已安裝或已載入的程式碼皆一致。此操作開放檢視者（viewer）執行，並受節點、封存檔與時間上限約束。

## 其他維運指令 {#additional-operational-commands}

| 指令 | 行為與重要選項 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在遠端 stack 上執行專案的帳號工具。`--username` 會建立帳號並將產生的密碼儲存在保管庫中；`--show` 與 `--census` 用於檢視。`--remove` 需要指定帳號 ID。專案會提供其角色模型與工具實作。 |
| `omnitron stack maintenance <project> <stack> [action]` | 預設讀取閘道維護鎖定狀態。`on --minutes 15` 會設定有時限的鎖定；`off` 則釋放鎖定。 |
| `omnitron remote restart <alias> <app>` | 在已註冊的遠端常駐程式上重新啟動指定名稱的應用程式。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器帳號下核准已封裝的 Linux 建置產物。相同的匯入會重複使用不可變的目錄項目。 |
| `omnitron fleet rollout builds` | 列出目錄中的 commit、架構、Node 版本與摘要（digest）。支援 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 儲存批次並開始資格驗證。`--stage` 會分發符合的目錄建置產物。`--apply` 會在所有節點通過資格驗證後送出計畫。`--wait` 會持續追蹤資格驗證或啟用進度。使用 `--request-id <uuid>` 進行冪等送出。 |
| `omnitron fleet rollout apply <id>` | 依照規劃順序啟動已審查的受管後端更新。 |
| `omnitron fleet rollout status [id]` | 讀取已儲存的計畫與每台伺服器的結果。使用 `--wait` 持續追蹤進度。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 依據目前的節點證據核對不確定的結果（針對較新的已封裝 commit 進行協調對帳時，請使用 `--superseded-by`）。 |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|delivery-import\|delivery\|delivery-recipient\|inspect-stage-fence\|recover-stage-fence` | 已納管 Linux 系統傳遞、接收端核准與被動式 stage-fence 復原指令。請參閱 [Linux 系統傳遞](./cluster.md#linux-system-delivery)。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | 在遠端節點或本機（`--local`）跨版本保留不可變的靜態資源池。請參閱 [不可變靜態資源池](./releases.md#immutable-static-asset-pools)。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | 透過本機 Unix socket 進行的託管人工作流程，用於舊版基礎設施繫結的雙向 Ed25519 + X25519 核准。請參閱 [保留的基礎設施繫結](./infrastructure.md#retained-infrastructure-bindings)。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | 檢查本機已安裝的 Agent Studio 提供者 CLI 與配接器就緒狀態。 |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | 將本機訂閱配接器連線至專案工作區或規劃室。請參閱 [Agent Studio](./studio.md)。 |
| `omnitron fleet upgrade [nodes...]` | 在已註冊的節點上建置並安裝 Omnitron。請先使用 `--dry-run`；`--keep` 控制保留的版本數量。若工作樹有未提交變更，則須加上 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 產生保管庫密鑰且不印出其值。`--bytes` 接受 16–1024，預設為 32；`--encoding` 接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在保管庫金鑰之間複製值且不印出其內容。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 產生配對的 RPC 密碼與 bitcoind 驗證值。需要指定 `--user-key` 與 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 在不變更遠端主機服務的情況下進行檢查。可選且可重複的選取器：`--unit`、`--path`、`--snap`、`--config`。憑證設定金鑰將會被拒絕。 |
| `omnitron audit` | 由新到舊列出控制平面變更。可使用 `--action`、`--resource`、`--actor` 與 `--before` 進行篩選。使用 `--before-id <entry-id>` 繼續分頁；請勿同時使用這兩個游標選項。`--limit` 接受 1–500，預設為 50。 |

帳號清理模式屬於專案工具的範疇：`--leftovers` 會執行清查，`--leftovers rehearse` 會在已回滾的交易中預覽移除結果，而 `--leftovers apply` 則會請求提交並執行移除。套用清理前，請先檢視清查結果與專案政策。

機群計畫回執會公開每個目標的 `backupOperations`。CLI 與 Console 會在套用計畫前顯示其 ID、修訂版本與資源。已完成的封存檔仍可繼續使用。已結束的嘗試無需取消；已變更或新的進行中嘗試則需要重新審查。自動回滾不具備取消在規劃之後才啟動之備份的權限。

## 機群復原與主機 Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 會要求選定的節點依據其回執復原套件組合啟用狀態。請使用相關操作所產生的回執；復原並非全新的發布，也不是用來部署任意檔案的指令。

`omnitron infra ingress` 會獨立於應用程式 stack 之外管理主機擁有的 ingress。由資訊清單驅動的操作會使用 `expectedGeneration` 進行比較並交換（compare-and-swap）檢查，因此過時的計畫無法覆寫較新的擁有者狀態：

- `omnitron --json infra ingress configure <host.json>` — 一次性不可變的主機代理設定
- `omnitron --json infra ingress status` — 讀取已設定與觀測到的世代（generation）、`ownerRevisions` 與 `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — 唯讀核准檢查（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不可變暫存與實際的 `nginx -t`（`nativeConfigValidated: true`，回傳 `ownerRevision`）
- `omnitron --json infra ingress apply <manifest.json>` — 不可分割的符號連結發布與 loopback 確認（支援 `preparedOwnerRevision` 與初始舊版 `takeover`）
- `omnitron --json infra ingress remove <manifest.json>` — 移除單一 `(project, stack, app)` 擁有者
- `omnitron --json infra ingress restore <manifest.json>` — 使用 `fromGeneration`、`expectedGeneration` 與 `expectedOwnerRevision` 回滾單一擁有者
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 在其他租戶加入前，回滾初始序號為 1 的舊版來源接管
- `omnitron --json infra ingress recover` — 協調對帳中斷的發布或接管日誌

資訊清單結構定義（schema）與接管前置條件，請參閱 [主機擁有的公開 Ingress](./infrastructure.md#host-owned-public-ingress)。

針對受控維護時段，請保留擁有者的網域、TLS 與保留連接埠，並為每個路由的 location 使用 `[{ "path": "/", "deny": 503 }]`。請在變更其服務或靜態掛載點之前先進行驗證與套用。HTTPS 會回傳 `503`、`Retry-After: 60` 與 `Cache-Control: no-store`；其他擁有者則會保留其路由。請保留先前的世代與維護擁有者修訂版本，以供 `infra ingress restore` 使用。僅在私有就緒檢查通過後才開放流量。還原 ingress 只會變更路由，不會影響應用程式處理程序或資料。維護狀態會在常駐程式重新啟動後持續存在，直到明確執行發布或還原為止。

## Console 存取與互動式 SSH {#console-access-and-interactive-ssh}

`omnitron access` 與 `omnitron terminal` 使用與 Console 相同的服務與政策。

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access role <id> operator --expect viewer
omnitron access revoke <id>
omnitron node ssh-key edge-1
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <id>
```

密碼輸入、帳號分頁與不可分割的角色變更，請參閱 [Console 存取](./access.md)。獨立驗證的主機指紋釘選（host pin）、工作階段擁有權與 `Ctrl+]` 中斷連線，請參閱 [SSH 工作區](./terminal.md)。

| 指令 | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在離線試運轉主機上簽署已審查的納管註冊。提供 `--key-file` 與 `--output` 以寫入公開的已簽署註冊檔。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 來自執行中常駐程式的有效 RPC 權限 |
| `omnitron access users` | 安全帳號目錄，附帶接續游標 |
| `omnitron access create` | 建立帳號，密碼透過隱藏提示或 stdin 讀取 |
| `omnitron access role` | 比較並交換（compare-and-swap）角色變更與工作階段撤銷 |
| `omnitron access revoke` | 撤銷帳號的工作階段 |
| `omnitron node ssh-key` | 檢查或明確信任主機指紋 |
| `omnitron node ssh` | 透過 Xec 啟動互動式 Shell |
| `omnitron terminal list` | 列出由此呼叫端擁有的工作階段 |
| `omnitron terminal close` | 關閉擁有的終端機 |

## 檔案工作區 {#file-workspace}

`omnitron files` 共用經過稽核的 Console 檔案服務。指令包含 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 與 `upload-abort`。所有指令均支援 `--json`；受檢查的變更操作會使用觀測到的 `--version`。針對單一目錄，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 會明確選擇封存檔或還原後的資料夾；`archive-formats --node <source> --to-node <destination>` 會探測節點對。旗標、範例、擁有權、限制與復原相關說明，請參閱 [檔案工作區](./files.md)。

Stack 停止／狀態的 JSON 包含一個持久化的 `stopOperation`，其中附帶逐節點確認資訊。遺失的回覆會視為未確認，且在每個必要節點皆確認停止之前，CLI 會以失敗狀態結束。有關重試、現有配置繫結與升級前置條件，請參閱 [已確認的 stack 停止](./projects.md#confirmed-stack-stops)。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md) — 各元件的職責
- [常駐程式](./daemon.md) — `up` / `down` 實際執行的內容
- [服務參考](./services-reference.md) — 每個 CLI 指令所對應的 RPC 介面
- [Console](./console.md) — 圖形化介面（GUI）對應項目
