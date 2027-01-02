---
sidebar_position: 3
id: "zh-tw/omnitron/cli"
slug: "/zh-tw/docs/omnitron/cli"
title: "CLI 參考手冊"
description: "依工作類型查詢指令、檢視審查所授權的項目，並找到對應的維運人員指南。"
locale: "zh-tw"
canonicalId: "omnitron/cli"
canonicalSha256: "c270553b3796797a"
---

# CLI 參考手冊 {#cli-reference}

`omnitron <command>` 是單一執行檔。管理指令透過 `~/.omnitron/daemon.sock` 使用 Netron RPC。本機建置、設定與遷移指令會在 CLI 程序中執行；應用程式遷移可在沒有執行中守護程式的情況下執行。

使用 `omnitron <group> <command> --help` 可查看您安裝環境中的可用選項。本頁面遵循 [API 索引中的原始碼修訂版](../reference/api-index.mdx)。部分指令需要比已發佈套件中更新的控制器版本。

## 檢查執行中的節點 {#check-a-running-node}

先從唯讀檢查開始。請將 `edge` 替換為清單中的名稱。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 您想知道什麼 | 該查看哪裡 |
| --- | --- |
| 是哪份程式碼發出了請求？ | CLI 版本屬於執行指令的機器，即使是遠端請求亦然。 |
| 整個節點是否都已更新？ | 比較每個後端（backend）、擁有者（owner）與守護者（guardian）列中的套件與 Git 提交紀錄。後端交接可能會讓其他角色停留在較早的建置版本。 |
| 觀測結果是否為最新？ | 在判讀程序狀態前，請先檢查 **Owner RPC**、觀測結果的經過時間以及擁有者時期（owner epoch）。 |
| 為何執行中的應用程式沒有 PID？ | 一個群組可能包含多個程序。請展開終端機視窗，並讀取縮排的程序列以檢視其名稱、狀態與 PID。破折號表示該列未提供 PID。 |
| 應用程式是否已準備好提供服務請求？ | 請使用 `omnitron stack status <project> <stack>` 確認健康狀態與發佈版本。處於線上狀態的程序仍可能正在等待相依項目。 |

較舊的對等節點可能會省略版本或子程序資訊。請將 `not reported` 視為缺少證據。若用於自動化作業，請執行 `omnitron --json remote status edge` 並檢視回傳的角色與應用程式世代。

## 檢視單一堆疊 {#inspect-one-stack}

選擇一個問題並輸入來自 `omnitron stack list` 的名稱。此建構器僅會格式化唯讀指令。名稱只會保留在您的瀏覽器中。請自行針對目標控制器執行產生的指令。

<StackInspection hydrate="visible" locale="zh-tw" />

例如，先擷取快照，然後等待同一批程序的兩次健康觀測結果。請將 `reports` 與 `dev` 改為您的專案與堆疊名稱。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**為何要等待兩次？** 在兩次觀測之間，替代程序可能會上線。CLI 會檢查每個程序的世代、PID 與重新啟動次數，以及發佈版本、啟動與基礎設施證據。若識別身分發生變更，系統會重新開始一組新的兩次觀測。若發生逾時，堆疊將保持不變。

若缺少前置條件，請先[檢視計劃變更](#stack-management)，再決定是否啟動。若為遠端傳輸，請將該操作與[部署紀錄](#trace-a-deployment)進行比對。您也可以在 [Console 中檢查相同範圍](./console.md#workspace-and-stack-scope)。

## 全域選項 {#global-options}

| 選項 / 環境變數                           | 效果                                                   |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | 機器可讀的 JSON；停用進度旋轉動畫與樣式                |
| `--version`                               | 輸出 CLI 版本                                          |
| `--help`                                  | 顯示個別指令的說明                                     |

支援 `--json` 的指令會在 stdout 回傳單一 `{ "ok": true, "data": ... }` 結果；錯誤則會透過 stderr 使用 `{ "ok": false, "error": ... }` 回傳。機器輸出是一項明確的操作契約。不支援的指令會在**載入或執行其動作之前**拒絕該旗標，並以結束代碼 `2`、代碼 `JSON_OUTPUT_UNSUPPORTED` 與 `outcome: "not-started"` 結束；它們不會先執行操作後才回報輸出格式錯誤。這同樣適用於 `OMNITRON_OUTPUT=json`、巢狀指令與別名。

已宣告支援 JSON 的指令若在未回傳結果的情況下結束，將回報 `JSON_OUTPUT_CONTRACT_VIOLATION` 與 `outcome: "unknown"`。其操作可能已經完成：請先檢視狀態再重試。有限執行指令會在結束前驗證其輸出並清空 stdout 與 stderr，因此將大型日誌匯出透過管線傳遞給另一個程序時，內容仍會保持完整。請同時檢查 JSON 結果與結束狀態。

## 指令索引 {#command-index}

| 群組 | 指令 |
| ---- | ---- |
| **守護程式生命週期** | `up`, `down`, `ping`, `kill` |
| **後端安裝與替換** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **本機執行時期更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **作業系統監管** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **控制器建置與發佈** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **發佈准入** | `stack check-release <project> <stack> <id>` |
| **開發 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **專案** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **拓撲** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **堆疊** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **應用程式生命週期與監看** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **資訊與系統** | `list`（別名 `ls`）, `status`, `config`, `init`, `system`, `audit` |
| **監控** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **擴展** | `scale` |
| **診斷與儲存空間** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **資料庫結構描述** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **遠端** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **機群** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [Linux 系統交付](./cluster.md#linux-system-delivery), [閘道器暫存](./releases.md#prepare-gateway) |
| **叢集** | `cluster status`, `cluster step-down` |
| **機密資訊** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **部署** | `deploy [project]`, `deploy build` |
| **基礎設施與連入流量** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **管線** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **備份** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **節點** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **存取權限與檔案** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH 與 Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知識庫** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓撲工作區 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 會在不啟動應用程式的情況下，明確將啟動階段（bootstrap）的相依性宣告擷取至私有的 SQLite 資料庫。此指令需要管理員權限，會使用受限的獨立讀取程序，並回傳各個應用程式的失敗資訊，同時保留上次成功擷取的中繼資料。檢視者仍可讀取相依圖表。請在應用程式或相依項目重新建置後執行重新整理；並使用 `project topology` 或 `topology show` 檢視來源與擷取時間以及涵蓋範圍警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 可讀取獨立擁有之本機堆疊的已準備候選發佈版本宣告。管理員可以在上一個發佈版本仍處於執行狀態時進行擷取。請參閱[本機發佈版本準備](./releases.md#pin-a-local-stack)。

`omnitron topology capacity <project> <stack> [--draft]` 會將堆疊所宣告的 `capacity` 原則與已設定、已就緒及計劃中的複本進行比對，並可選擇性地將符合條件的新增項目暫存至拓撲草稿中。

`omnitron topology show <project> <stack>` 會讀取已設定、預期與觀測到的配置。`export` 會寫出可攜式 JSON；`draft <project> <stack> <file>` 會儲存受修訂版本保護的草稿；`plan` 會驗證該草稿；`apply <project> <stack> <plan-id>` 會接受該目標配置。接受目標配置並不會變更可執行設定或執行遷移。請參閱[拓撲審查、權限與限制](./topology.md)。

## 資料庫遷移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 預設使用 `omnitron.migrations.ts`。`--config` 用於選取設定檔；`--daemon` 則明確選取守護程式資料庫。`up --dry-run` 可預覽變更，`up --to NAME` 用於選取前綴項目，而 `down --steps N` 則可回滾後綴項目。當完整性未知或不相符時，`verify` 會以結束代碼 2 結束。直接執行 `up` 與 `down` 需要獨立安裝。針對叢集式控制器的資料庫結構變更，請使用經過審查的後端結構描述工作流程。請參閱[遷移設定與復原](./migrations.md)。

## 後端替換 {#backend-replacement}

`backend status --json` 會回報執行中的背景程式（daemon）是否支援常駐執行。`backend upgrade <sealed-dist> [--from-check <file>] --check` 會驗證候選版本與回溯構件。若不加上 `--check`，該指令僅會替換處於常駐模式的後端。`backend abort <checkpoint>` 會在汰換前取消準備作業；`backend recover <checkpoint>` 會拒絕搶佔無關的執行中後端；當啟動選擇的發佈遭到中斷時，它可以協調並對齊經過驗證的後繼版本。在公開後端 API 無法使用時，可傳入 `--check`（`omnitron --json backend recover <checkpoint> --check`）對中斷的啟用作業進行唯讀檢查；`--check` 絕不會授予控制權、寫入收據或啟動後端。執行經過審查的復原（`--review <sha256>`）需要明確指定模式：`--certified-source`（無須檢查點；適用於受管 macOS 使用者安裝，其還原的預備來源已發佈就緒憑證，但隨後在 `unconfirmed` 保留狀態下結束）、`--current-state`（無須檢查點），或 `--certified-candidate`（必須同時提供位置參數 `<checkpoint>` 以及 `--check` 或 `--review <sha256>`）。若在未指定 `--certified-candidate` 的情況下同時傳入 `--review` 與單純的位置參數 `<checkpoint>`，將會遭到拒絕，以避免檢查操作意外執行復原。

`omnitron backend install <sealed-runtime>` 會將經過驗證的發行版本複製到永久儲存空間而不立即啟用。`omnitron backend installation [--recovery] --json` 會回報其啟動選擇、未完成的啟用作業，以及（搭配 `--recovery` 時）復原記錄。`omnitron backend select <sha256>` 僅可在後端與執行擁有者皆已停止時選擇已安裝的發行版本。執行中的安裝環境請使用 `backend upgrade`；它會在就緒後提交選擇並保留回溯版本。穩定的啟動器為 `$OMNITRON_HOME/runtime/bin/omnitron`。

啟動器會跟隨所選的 CLI，同時保留獨立的管理啟動程序以供復原使用。如果先前的更新導致啟動器仍停留在較舊的發行版本，請使用目前的 CLI 執行 `omnitron backend launcher --json`。此指令會驗證所選的已安裝執行時期，並在安裝鎖定下以不可分割的方式更新啟動器。它不會選擇不同的後端，也不會重新啟動服務或應用程式，且會拒絕處於未完成啟用狀態的環境。例行的說明與版本呼叫會直接讀取私有選擇狀態，而不會重複完整的後端構件准入檢查；但後端啟動與轉換仍會驗證完整的密封執行時期。

在排程執行擁有者重新啟動之前，請先安裝候選版本，然後針對該執行個體執行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check
```

檢查結果會標示目前與擬議的發行版本以及遷移範圍；當支援直接冷替換 A→C 時，其 JSON 也會回報 `directPairRestartProtocol: 1`，並針對在擁有者切換前需要重新傳遞或檢查收據的使用者服務控制器受管應用程式，回報 `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）。您可以在應用程式上線執行期間進行這項檢查。在後端與擁有者停止之後，選擇流程會在安裝鎖定下重複執行這些檢查。停用叢集協調的獨立受管工作節點會比對兩個發行版本中完整的 SQLite 遷移登錄檔。控制器、已納管的工作節點以及未經證實受管角色的安裝環境則會同時比對兩者的登錄檔。工作節點遷移若有變更，需要另行進行資料轉換。冷選擇檢查成功並不代表與執行中的擁有者相容；該項判斷請使用 `backend upgrade --check`。

熱切換後端審查要求控制器與守護程序具備 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 會回報經過審查的控制器、設定摘要以及確切的備份嘗試記錄。套用升級時，僅能透過日誌修訂版號取消這些所屬的嘗試作業。候選版本在汰換前仍會驗證凍結的檢查點；審查本身不會發佈復原憑證。未知的執行結果與新的備份嘗試都會阻斷轉換。獨立升級會在該指令執行時取得新的准入許可；單獨執行的 `--check` 僅為檢查操作，並非持久性的核准。Fleet 與 local-sync 計畫則會在多次呼叫之間保留其經過審查的授權。

針對支援的獨立服務，`omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` 會記錄一份私有的轉換計畫。`omnitron backend guardian apply <plan> [--check]` 會驗證或套用／繼續執行該計畫，同時保留執行擁有者與應用程式處理程序。既有的後端發行版本會在更新後的守護程序下還原。

`omnitron backend schema prepare <sealed-runtime>` 會讀取主資料庫，並為明確經過審查的相容新增項目儲存計畫。`omnitron backend schema apply <plan>` 會在共用的遷移鎖定下套用或繼續執行該計畫。在回溯之後，`prepare <sealed-runtime> --from-plan <applied-plan>` 會將同一項已套用的擴充綁定至修正後的候選版本，並檢查原始執行時期與確切的資料庫歷史記錄。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 在其兩個密封發行版本之間進行升級或回溯時，必須使用該確切的已套用計畫。舊版橋接、已變更的定義、外部資料庫與本地節點結構轉換均會遭到拒絕。

**自 Omnitron 0.4.13 起：** `backend select <installed-sha256> --schema-plan <applied-plan>` 允許在已套用主資料庫擴充後進行冷選擇。它會檢查私有的已發佈收據、原始密封發行版本、實際資料庫以及完整的遷移歷史記錄。後續的候選版本必須與該計畫目標具備完全相同的主節點與工作節點遷移樹。此指令僅檢查資料庫，既不會套用遷移，也不會核准新的擴充。實際進行選擇時仍須確保後端與擁有者皆已停止。`--check` 同時會執行一般的基礎設施審查，且當仍有其他操作尚未解決時可能會予以拒絕。

請使用候選版本的 CLI 執行 `backend upgrade --check`。它會在清空負載或委派之前檢查擁有者所宣告的生命週期合約；不相容的擁有者需要進行有計畫的擁有者轉換。當後端有回報時，`backend status --json` 會包含 `execution.ownerCapabilities`。

### 在執行擁有者當機後復原 {#recover-after-an-execution-owner-crash}

執行擁有者異常結束可能會留下仍在執行的應用程式處理程序。新的擁有者無法接管其原生處理程序控制代碼，且一般啟動流程會拒絕同一開機週期內的異常結束收據。在停止殘留的應用程式之前，請先保留當機證據並準備節點專屬的清空負載與回溯方案。

在使用 launchd 的 macOS 或使用 systemd 系統服務的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 會封存一份私有的復原計畫。請將所有記錄到的當機前應用程式、工作節點與衍生子處理程序 PID（包含非 Node 處理程序）以逗號分隔的清單形式傳入。該計畫會綁定處理程序生命週期、主機開機識別、已設定的服務、控制器日誌以及異常擁有者收據。Linux 亦會記錄已設定的 cgroup；macOS 則會記錄 launchd 網域、原生開機工作階段、觀察到的衍生處理程序及其保留的處理程序群組。此指令僅會寫入私有的計畫／封存記錄；不會開啟 SQLite、停止服務或向應用程式發送訊號。已變更或舊版未封存的計畫皆須重新準備。

在完成另行核准的清空作業後，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 會要求舊擁有者身分已終止、兩個已設定的服務皆已停止、觀察到的擁有權群組為空、所有記錄的生命週期皆已結束，且核心中不再存在執行 socket。任何未知或不完整的觀察結果，或是設定、日誌、開機工作階段或計畫有所變更，都會導致復原遭到拒絕。只有經證實為過時的擁有者 socket 才可被移除。原始的異常結束收據會被封存，絕不會被修改為正常關機狀態。

在 macOS 上，這項證明涵蓋所提供的身分、觀察到的衍生處理程序以及保留的處理程序群組。一般 launchd 使用者環境沒有與 cgroup 等價的隔離機制：已分離並重新指定父處理程序、且從未在該群組中記錄過的處理程序無法被可靠地探索。請納入獨立記錄的衍生處理程序並稽核清空作業；切勿將空的處理程序名稱搜尋結果當作證明。原生的 `ps`、`launchctl`、`sysctl` 與 `lsof` 觀察檢查必須全部成功。

macOS 的開機柵欄使用與處理程序生命週期檢查共用的 `kern.bootsessionuuid`。舊式的 `kern.boottime` 文字在同一個核心持續運作期間可能會發生漂移；時間戳記的變更絕不能證明系統曾重新開機。即使文字有所不同，髒的舊版收據仍需要明確的協調復原。新的計畫會綁定目前的 UUID，同時保留完整的原始收據及其雜湊值。基於開機時間文字的舊計畫必須重新準備。真正正常關機的舊版收據仍符合一般啟動資格。舊版或格式錯誤的日誌寫入器身分在其 PID 仍存活時會保持未確認狀態；診斷資訊會說明此不確定性，且只有在確認其於原生層級終止後才會繼續復原。

相容的替換擁有者在啟動應用程式之前，會在核心鎖定下單次耗用該確認記錄。Linux 使用 `flock`；macOS 則使用其原生的 `lockf`。Node 會在輔助程式結束後保留已鎖定的檔案描述子；處理程序終止時會釋放該鎖定，無須刪除鎖定檔案或信任過時的 PID。持久化的耗用記錄亦能在最終確認發佈失敗時防止重放。這些私有記錄旨在防範意外的競態條件與中斷的復原流程；它們並非針對相同檔案系統 UID 下其他處理程序的安全性證明。

啟動失敗需要建立新的計畫並取得新的原生證據。不具備此復原合約的較舊執行時期，只有在替換版本完成真正正常的關機後才能還原。在再次發生擁有者當機後，切勿承諾無條件回溯至舊版二進位檔案。系統尚未實作孤兒處理程序的自動接管機制。

請參閱[需求、首次轉換與復原](./backend-handoff.md)。

## 本機執行時期更新 {#local-runtime-updates}

`omnitron runtime` 負責原生構件驗證。`omnitron runtime update` 則負責本機監管程序、Console 與已記錄堆疊的經審查轉換作業。

| 指令 | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不執行候選版本的情況下，驗證密封檔案、連結、可執行位元與主機相容性 |
| `omnitron runtime update prepare <runtime>` | 安裝通過驗證的候選版本，並記錄目前的安裝、堆疊選取項目、基礎設施與復原計畫 |
| `omnitron runtime update apply <digest>` | 重新檢查並一次性套用該確切的 SHA-256 計畫 |
| `omnitron runtime update status [digest]` | 離線讀取持久回執。若提供摘要值，亦會檢查已安裝的候選版本。 |
| `omnitron runtime update reconcile <digest>` | 在不停止、啟動或重播操作的情況下，接受已完整觀測到正在提供服務的候選版本 |
| `omnitron runtime update recover <digest>` | 在關閉前釋放中斷的準入狀態，或在程序轉換後還原並檢查先前的安裝 |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | 針對執行時期更新所記錄的計畫摘要，預覽或恢復於更新後延後處理的應用程式 |
| `omnitron runtime update reserve` | 在不停止執行中服務的情況下，預先配置候選 Console 容器 |
| `omnitron runtime update discard` | 釋放此執行個體所記錄但未使用的 Console 容器保留配置 |

設定 `OMNITRON_UPDATE_PROGRESS=1`，即可在執行 `omnitron --json runtime update` 期間於 stderr 輸出以換行符號分隔的進度事件。對於位於乾淨 Omnitron 簽出目錄中且開發範圍未變更的情況，可透過 `pnpm exec xec update local-auto --status` 檢查目前回執，並透過 `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` 經由 `local-sync` 預覽或套用下一個符合資格的提交（在無任何變更時，會重複使用先前的 `--dry-run` 所產生的已驗證安裝執行時期與相符的預備計畫）。設定 `OMNITRON_DEV_BUILD_ENV` 可在可重複使用的本機建置中將額外的編譯器環境變數加入允許清單。

若要查看本機更新期間的進度，請執行 `omnitron runtime update status`。即使常駐程式已停止或候選版本無法使用，代理程式仍可使用 `omnitron --json runtime update status --journal` 讀取回執。`receipt.phaseEnteredAt` 會記錄更新程式首次進入各階段的時間。若需要已驗證的可執行檔路徑，請執行 `omnitron --json runtime update status <digest>`。

請從乾淨的 Omnitron 簽出目錄執行 Xec 以準備更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在套用前，請先檢視傳回的範圍、就緒條件與復原限制。`pnpm exec xec update local-sync --review <digest>` 會執行轉換，且可能會重新啟動清單中的應用程式。若回應中斷，請檢查 `pnpm exec xec update local-sync --status`；切勿重複執行不確定的操作。如果候選版本已在提供經審查的狀態，請使用 `pnpm exec xec update local-sync --review <digest> --reconcile`。還原則使用 `pnpm exec xec update local-sync --review <digest> --rollback`。快取目錄必須僅限目前使用者私有存取。對於相同的提交與原生 Node 建置產出者，Xec 會重複使用已驗證的執行時期；若簽出目錄內容有變更，則需要重新準備。在開發簽出目錄中，它也會探索符合該確切提交、平台、架構與 Node 版本的已完成本機發行建置。位元組在使用前會於本機進行驗證，無需重新建置、複製封存檔或發出 CI 請求。若選取的構件無效，驗證將會失敗，而不會靜默退回使用其他建置。準備作業不會啟用該執行時期。

**自 Omnitron 0.4.13 起：**主機準備作業會保留其已驗證目標的程序內檔案系統證明。重複使用時會檢查每個項目的識別資訊、權限、擁有權與變更時間，而不必重新讀取相同內容。任何檔案、連結或資訊清單的變更都會使該證明失效；即使還原舊的位元組也無法使其恢復有效。新的程序或獨立複本會各自進行驗證。序列化的路徑與 SHA-256 絕不會作為略過驗證的授權依據。

封裝作業最多會同時複製四個獨立套件。安裝作業最多會同時將 16 個一般檔案寫入磁碟，接著在子項目完成後處理目錄。每個階段都會等待已準入的 I/O 完成後才傳回失敗，且安裝僅會在驗證與持久性均成功後才予以發布。這些上限能減少循序作業，同時不改變備份、即時狀態或復原準入機制。

在包含 `1ffcb13c` 的 Omnitron 儲存庫建置中，`local-stage` 會在密封執行時期安裝完成後立即傳回安裝回執。`local-sync` 則會傳回預備計畫供審查。另行執行的程序會回收暫存建置目錄。檢查清理狀態時請維持相同的 `OMNITRON_DEV_CACHE`。

執行 `pnpm exec xec update local-cleanup --status` 可查看每個已註冊的工作區、其上次移除嘗試與任何錯誤，或執行 `pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>` 來檢查並淘汰 `$OMNITRON_HOME/runtime/releases/` 底下未被參考的已安裝執行時期（會保護最新的 5 個版本、近期異動過的目錄樹，以及作用中／復原／Docker 所參考的版本）。若發生中斷，請執行 `pnpm exec xec update local-cleanup` 以繼續作業。乾淨的本機提交會重複使用 `.runtime-build.lock` 底下已驗證且凍結的 `node_modules` 目錄樹，且建置空間檢查會自動偵測 macOS 磁碟映像支援磁碟區（可透過 `OMNITRON_DEV_CACHE_RESERVE_MIB` 調高 1/64 容量的下限，並限制於 1–8 GiB 之間）。輔助性的 Xec 更新子指令亦包含 `xec update revalidate`、`xec update reattest`、`xec update deploy`（同時支援 Linux systemd 與使用者管理員 `kind: 'user'` 原則）、`xec update host-auto`、`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--dry-run] [--review <digest>]`（在已接受的直接安裝後淘汰過時的 `pending: 'prepare'` 日誌項目；絕不會淘汰不確定的套用作業）、`xec update fetch <commit> ... --baseline-catalog <file>`（將封存檔下載與讀取鎖定分離），以及 `xec host-operator <commit> ... --user-pair`（將已驗證的使用者管理員封存檔註冊於 `$OMNITRON_HOME/user-pair-operators/<review>` 底下）。背景工作程序會在移除前檢查目錄的識別資訊與建置鎖定。在整個清理過程中，已安裝的執行時期與更新回執皆保持可用。

對正在執行的工作而言，準備作業為唯讀操作。其計畫會明確列出套用更新時可能會取消的本機擁有備份嘗試。還原作業、結果未知的作業，以及未確認本機擁有權的操作仍會阻擋準入；它們絕不會被視為成功取消。

在整個最終驗證期間，預備應用程式的健康狀態會維持作為驗收下限。在執行 `apply` 時，若健康狀態惡化，會在準入或程序變更前遭到拒絕；經審查的計畫不會被替換為較弱的基準。僅健康狀態改善時會保留原有摘要。其他變更（包含應用程式世代、組態、角色與基礎設施）仍需通過現有的檢查。冷啟動基礎設施預覽會驗證保留的專案簽出閘道世代，並以具類型的 `issue` 代碼（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`peer-unverified`、`peer-unhealthy`）標記拒絕原因，以便將異常或未驗證的對等服務與閘道本身分開回報。這並不會使背景工作程序輪替與較早的計畫相容。請參閱[實作與啟用邊界](./backend-handoff.md#choose-the-update-mechanism)。

私有重新啟動快照會保留其完整的完整性摘要。比較其重新啟動意圖時僅會排除專案的 `loadedAt` 時間戳記，因此重新載入相同的定義不會使計畫失效。組態、啟動順序、環境、發行版本選取項目以及擁有者／清冊識別資訊仍維持繫結。

最終驗收會在單一 15 分鐘的期限內觀測角色、應用程式、健康狀態、原始碼監看器、保留的啟動定義、Console 與原生容器。明確處於待定狀態的啟動或就緒觀測可在該時限內完成收斂。若發生意圖變更或外部擁有權，則會立即拒絕。讀取遺失或觀測逾時會記錄 `recovery-required`，而不會自動淘汰可能健康的候選版本。請檢查回執並對帳完整的服務狀態，或請求復原；這兩項操作皆不會重複執行不確定的啟動作業。

使用 `af43c7e3` 建置的 CLI 會在 `details.timeoutMs` 中回報已逾時的預算時間。當子系統提供了待定觀測資訊時，`details.lastObservation` 會識別其階段、原因及任何已回報的 PID。當您離線檢查更新時，相同的原因也會出現在 `receipt.error` 中。`console` 觀測可識別待定的 Console 發布作業。`applications` 觀測則可指明正在等待新程序世代的應用程式。

套用經審查的摘要時，會先記錄 `draining`。在包含 `d52ccdde` 的建置中，含有 `consolePublication` 的計畫會在目前 Console 與應用程式仍提供服務期間配置新的 nginx 容器。其原生 ID、連接埠、組態與掛載的建置內容必須與計畫相符。回執會在 `consoleAllocation.target` 中記錄配置開始與完成的時間。一旦舊的 Console 釋放其位址，控制器便會啟動該同一個容器並透過 HTTP 讀取其建置戳記。遺失的 Docker 回應會依據已記錄的 ID 進行對帳。

在執行 `d52ccdde` 的 macOS 執行個體上，launchd 可能在原本的 nginx 容器仍佔有 Console 名稱與連接埠時就完成停止服務。在該情況下，更新作業會回報 `The canonical Console belongs to another allocation` 並暫緩啟動應用程式。在此建置上，相同的錯誤也可能阻擋復原作業。在排定由維運人員協助的復原作業之前，請先檢查 `plan.consolePublication.containerId` 中的原始 ID、配置回執，以及透過 HTTP 提供服務的建置內容。在確定提供服務的身分之前，請保留現有容器及其組態。

以 `d1068168` 建置的協調器會在受監督的關機完成後，驗證目前是由哪個容器持有該公開名稱。在啟動選定的控制器之前，它會先依據完整的 Docker ID 釋出經過審查的前代執行個體。若 Docker 遺失回應，復原流程會使用相同的退場收據來觀察該 ID。若公開名稱對應到不同的容器，則會封鎖此操作。重新檢查已就緒的配置時，會保留其最初就緒的時間。

在准入階段，控制器會暫停新的備份作業，並可取消計畫中列出的未完成嘗試。已經完成的嘗試只會被觀察，而不會重新執行。接著，控制器在停止任何程序之前，會要求一份全新的復原憑證與未變更的重啟意圖。若有新的備份嘗試或作用中修訂版本已變更，則需要重新審查。服務中的控制器會宣告 `runtimeRestartAdmissionProtocol: 1` 以支援此准入合約。

此暫停狀態可在後端替換期間保留：新控制器在恢復排程並允許備份生效之前，會先讀取同一份原生更新收據。即使 CLI 回應遺失，已儲存的排程仍會在 `accepted`、`rolled-back` 或 `aborted` 寫入保存後恢復執行。在暫停期間，單一限定範圍的觀察器會在一秒後重新檢查該收據；它絕不會清除未知的備份宣告，也不會改寫操作人員的排程。`omnitron backup schedules` 會回報此暫停狀態；若證據遺失或無效，其 JSON `admission` 欄位會包含更新摘要／階段，或顯示 `unconfirmed` 原因。

若准入在關機前失敗，更新會釋放自身的暫停狀態並記錄 `aborted`；應用程式會繼續執行，而不會進行回滾重啟。若釋放確認遺失，收據中會保留 `draining` 狀態。復原該階段只會釋放同一計畫的准入狀態，而不會停止或還原應用程式。`omnitron backend status` 會持續回報所有活動與復原阻礙項目。

除非每個堆疊都已經有完全符合的已儲存基礎設施保留審查紀錄，否則回滾後端也必須支援經審查的堆疊啟動。安裝新的候選版本並不會為先前的執行時期新增此能力。對於較舊的安裝環境，請先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 檢查僅限後端的轉換。審查並啟用該轉換後，再重新準備 `local-sync`。僅限後端的步驟會保留擁有者與應用程式；後續的本機計畫則涵蓋其重啟作業，並保留已升級的後端以供擁有者回滾之用。請參閱[後端交接](./backend-handoff.md)以了解其範圍與復原合約。

程式化驗證器會從 `@omnitron-dev/omnitron/runtime-artifact` 匯入 `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest` 或 `runtimeDigestRecord`。`inspectRuntimeArtifact` 會為已驗證的檔案系統快照（`RuntimeArtifact`）傳回一個 `assertUnchanged()` 檢查。若快照有所變更，該證明即失效；它並非可持久授權執行或啟用的憑據。

## 追蹤部署 {#trace-a-deployment}

開啟 **Projects → Deployments** 並選取目標堆疊。將版本 ID 與接收者比對至您正在追蹤的操作。傳輸完成僅代表已送達，關閉視窗前請務必檢查每個世代的啟動狀態與健康度。

| 階段 | 指令與證據 |
| --- | --- |
| 建置 | `omnitron release plan-build <project> <stack>` 會為選定的發行者以及鎖定的專案與框架提交寫入 Pipeline 定義。儲存前請先審查其輸出檔案。 |
| 檢查 | `omnitron pipeline show <id>` 會讀取已儲存的定義（包含環境變數值），請妥善保管輸出內容。若要查看執行狀態，請使用 `omnitron pipeline status <runId>`。 |
| 驗證復原複本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 會驗證已註冊節點上已停止的 PostgreSQL 與 MinIO 複本。 |
| 演練移轉 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 會使用實體驗證執行結果。接著 `omnitron stack rehearse-migrations <project> <stack> <release>` 會在該私有複本上執行經過審查的應用程式登錄檔。 |
| 測試寫入後回切 | `omnitron stack plan-recovery <project> <stack> <release>` 會產生繫結至回切版本、探針提交與 QA 節點的定義。其 QA 步驟會使用鎖定的驗證器與輸入執行 `omnitron pipeline qualify-recovery`。 |
| 檢查准入 | `omnitron stack check-release <project> <stack> <release>` 會回報目標是否接受此版本。停止任何服務前請先審查其阻礙項目。 |

### 復原遺失的回應 {#recover-a-lost-reply}

請先使用 `omnitron pipeline reconcile <runId>` 檢查原始執行。對帳程序會讀取收據；僅憑遺失的回應無法判斷接收端是否已執行動作。

- 針對選定的版本，請使用 `omnitron stack confirm-start <project> <stack>` **確認正在執行的世代**。請提供原始的 `--release`、`--manifest` 摘要與 `--node-id`。這會檢查執行中的應用程式，而不會額外啟動另一份複本。
- 針對完整停止，請使用 `omnitron stack confirm-stop <project> <stack>` **確認原始操作**。請將 `--operation`、`--source-node` 與 `--source-host` 比對至經過審查的停止作業。
- 針對中斷的本機更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 會預覽因先決條件失敗而略過的應用程式。在提供 `--review` 之前，請先驗證建議的清單。

### 檢查中斷的安裝作業 {#inspect-an-interrupted-installation}

針對中斷的被動階段，請搭配合格的檢查器使用 `omnitron fleet rollout inspect-stage-fence <node>`。對應的 Linux 管理員指令為 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本機對應指令 `omnitron service recover-stage-fence` 之前，請保留觀察結果並驗證主機與重新開機證據。

`omnitron service recover-installation` 會審查已失效的安裝程式及其租約。請僅在已註冊的執行個體上退場該經過審查的租約。內部的 `omnitron fleet retain-bundles` 步驟屬於受管工作流程，請將其收據與執行紀錄一併保留。

## 常駐程式生命週期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在背景啟動常駐程式。會自動偵測目前工作目錄或任何上層目錄中的 `omnitron.config.ts`。

| 選項 | 效果 |
| --- | --- |
| `-c, --config <path>` | 明確指定 `omnitron.config.ts` 的路徑 |
| `-p, --project <name>` | 初始專案名稱（預設：從 CWD 自動偵測） |
| `-f, --foreground` | 將常駐程式附加至終端機或監督程式並於前景執行 |
| `--no-infra` | 略過 Docker 基礎設施佈建 |
| `--no-watch` | 在整個常駐程式範圍停用檔案監看 |
| `--master` | 首次執行：設定為叢集中的主節點（master） |
| `--slave [host:port]` | 首次執行：設定為從節點（slave）；可選填主節點位址 |
| `--webapp` / `--no-webapp` | 切換是否自動啟動主控台 UI |

前景啟動會將控制權交還給常駐程式生命週期，而非交給 CLI 結束處理常式。處理程序在初始化後會繼續提供 RPC 服務；其關閉流程由 Titan 負責處理。如果常駐程式已在執行中，再次執行 `up --foreground` 會回報該狀態並直接返回，不會啟動第二個控制器。

### `omnitron down` {#omnitron-down}

停止常駐程式——平順停止此獨立安裝所擁有的每一個受管專案、堆疊與基礎設施容器。支援全域 `--json` 旗標，若關閉失敗或無法連線至常駐程式則會以非零結束碼結束。

### `omnitron release preflight` {#omnitron-release-preflight}

檢查建置工具可用性、已設定的建置器容量、進行中與佇列中的工作，以及共享儲存區發佈支援狀態。支援 `--json` 以供 CI 或管線閘門使用。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器建置工作，可選擇性地限制僅顯示單一已註冊的 `[project]`。支援 `--json` 以供代理程式或 CI 用戶端使用。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

依 ID 讀取單一建置工作，包含其閘門、進度與最後發生的錯誤。傳入 `--follow` 可持續觀察階段轉換直到工作底定；支援 `--json`。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

依 ID 取消單一佇列中或執行中的建置工作，同時不干擾其他專案所佔用的插槽。支援 `--json`。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用與主控台（Console）部署對話框相同的唯讀方法，讀取本機或遠端堆疊的部署准許決策。支援 `--json`，若遭拒絕則以非零結束碼結束。

| 選項 | 效果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：在同一個擁有者與保留的容器上審查應用程式重新啟動 |
| `--add-application <name>` | 搭配 `--infrastructure preserve`，在支援 `stoppedStackReconciliation` 的接收端上審查新增單一獨立應用程式（無啟動相依性或資料庫遷移） |
| `--return-expansion <digest>` | 搭配 `--infrastructure preserve`，審查從單一應用程式擴展返回的作業（將產生的審查摘要傳遞給 `stack start --deployment-review <digest>`） |
| `--prepared <digest>` | 重新檢查確切已備妥的替換來源 |
| `--recovery-release <id>` | 審查經資格驗證可在已遷移結構描述上進行寫入的返回版本 |
| `--recovery-run <uuid>` | 復原版本的原生資格驗證執行 ID |
| `--recovery-probe <commit>` | 已通過資格驗證之應用程式復原探針的完整 Git 提交雜湊 |
| `--first-write` | 檢查受監督的應用程式以及增量遷移（additive migration）的首次寫入准許狀態 |
| `--verify-run <uuid>` | 在首次寫入檢查期間重新讀取已關閉的原生實體複本 |

### `omnitron ping` {#omnitron-ping}

探測常駐程式是否在其 Socket 上回應。結束碼 `0` 表示可連線；非零表示常駐程式已停止或無法連線。支援 `--json`。

### `omnitron kill` {#omnitron-kill}

當 `omnitron down` 無回應時強制終止本機常駐程式處理程序。此操作不會執行平順的應用程式排空（draining）；事後請檢查執行中的處理程序與擁有者收據。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向作業系統註冊平台的處理程序。在常駐模式（resident mode）下，擁有者會維持應用程式執行，而獨立的守護程序（guardian）則監督後端。在耦合模式（coupled mode）下，常駐程式同時擁有應用程式處理程序，因此其故障可能會中斷這些應用程式。作業系統監督與應用程式監督各有獨立職責。

| 指令 | 效果 |
| --- | --- |
| `omnitron service install` | 註冊作業系統監督；常駐模式要求後端與擁有者皆已停止 |
| `omnitron service install --prepare` | 在不停止處理程序的情況下，備妥獨立的擁有者／後端服務定義 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 與所選守護程序／後端分開備妥已安裝的擁有者版本 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 專用的 Linux 服務帳號發佈其已檢查的監督記錄並保留前一個版本。 |
| `omnitron service system-pair <action>` | 主機管理員審查、安裝或啟動專用的 systemd 配對。安裝與啟動需要確切的審查記錄。 |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 在專用 Linux 服務身分下讀取兩個保留的執行時期預覽。 |
| `omnitron service system-transition <operation>` | 監督經過審查的 systemd 配對轉換（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`）；替換不相容且遭拒的直接操作元時，`--recovery-review` 也接受先前 `prepared.json` 的 SHA-256。 |
| `omnitron service user-operator <operation> --review <digest>` | 在啟用中的 Fleet 租約下接收或檢查經過資格驗證、未啟用的 Linux user-manager 操作元（`inbox`、`place`、`inspect`）。 |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | 在啟用中的 Fleet 租約下備妥 Linux user-manager 提案，不發出任何變更操作。 |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | 在已註冊的主機上繫結經過驗證的操作元與 Fleet 使用者計畫（或檢查保留的核准記錄）。 |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | 在啟用中的 Fleet 租約下執行一次（`execute`）或觀察（`observe`）確切已核准的 user-manager 指令（隱藏的 `omnitron service user-pair-maintenance --selector <hex>` 工作程序會處理經過審查的閘道保留）。 |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | 在 Linux 系統交付轉換期間檢查或復原舊版被動暫存圍欄（staging fence） |
| `omnitron service recover-installation` | 檢查或復原中斷的作業系統服務安裝 |
| `omnitron service uninstall` | 停止受監督的常駐程式並移除服務 |
| `omnitron service status` | 顯示作業系統是否正在進行監督及其回報的狀態 |

備妥程序預設會將兩個角色都指定為所選的密封執行時期。`--owner-runtime` 會依完整 SHA-256 選擇另一個已安裝且經過驗證的擁有者。其原生執行檔與宣告的能力必須滿足所選後端的要求。在經過審查的關閉程序完成後，請使用相同的擁有者雜湊值、所選後端雜湊值與服務範圍進行安裝。在停止狀態下可重複執行 `service install --prepare` 以檢視不同的已安裝角色。已儲存的計畫仍必須屬於相同的執行個體、執行目錄、範圍與原生服務；其經過驗證的私有環境會被精確保留，包括目前 Shell 中缺少的密鑰。無效的已儲存記錄將會拒絕備妥。安裝作業會在執行時期操作鎖定下維持嚴格的角色比對，並要求處理程序已停止且原生服務處於靜止狀態；僅是缺少 PID 並不足夠。它不會自動停止服務、選擇備援版本，或自動升級舊擁有者的能力。僅限後端的更新請使用 `backend upgrade` 並保留目前的擁有者。

| 平台 | 範圍（`--scope user\|system`） | 寫入內容 |
| --- | --- | --- |
| macOS | `user`（master 預設） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（常駐模式下另加 `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（常駐模式下另加 `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（常駐模式下另加 `omnitron-owner.service`） |
| Linux | `system`（slave 預設） | `/etc/systemd/system/omnitron-daemon.service`（常駐模式下另加 `omnitron-owner.service`） |

**重新啟動僅限當機復原（crash-only）**，因此 `up` 與 `down` 仍保有原本的語意。平順執行 `omnitron down` 會以結束碼 0 結束並維持停止狀態；發生當機或收到 `SIGKILL` 時則會異常結束並重新產生（在 launchd 上為 `KeepAlive={SuccessfulExit:false}`，在 systemd 上為 `Restart=on-failure`）。安裝服務並不會讓您失去使用 `down` 的控制權。

在耦合模式下，監督程式會執行與 `omnitron up` 派生（fork）相同的 `daemon-entry.js`——單一常駐程式程式碼路徑搭配兩種啟動器——且該進入點持有單一執行個體 PID 防護，因此兩者絕不可能同時繫結。

## 開發 SDK {#development-sdk}

從 Omnitron 0.4.9 起，啟動或重新啟動原始碼應用程式會在啟動前重新整理其現有的 esbuild 上下文。即使應用程式原始碼檔案未曾變更，已修復的套件安裝仍會重新解析。CLI 與 RPC 僅針對已確認上線的應用程式回報成功；在重試之前，請先檢查失敗或進行中的啟動作業。

| 指令 | 結果 |
| --- | --- |
| `omnitron sdk init` | 準備取用端工作區 pnpm hook 與散發鎖定檔 |
| `omnitron sdk dev [checkout]` | 選取本機 SDK 並進行監看；`--stack <name>` 可啟用受監看本機應用程式的重新整理；`--reuse-only <digest>` 會重複使用已驗證的建置而不重新建置 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 建置 SDK、在經過審查的基礎設施上啟動已停止的本機工作樹並繼續監看。若要僅執行單次，請加上 `--no-watch`。 |
| `omnitron sdk status [--stack <name>] [--explain]` | 驗證匯入並顯示作用中的來源。針對堆疊，將其 SDK 輸出與目前的擁有者世代和已記錄的重新整理回執進行比對。`--explain` 會在不聯繫擁有者（`admission: "not-checked"`）的情況下，離線診斷本機登錄檔中繼資料、檢出修訂版／樹狀結構、鎖定檔／輸入項目、已解析的 SDK 版本及 `previous.identity`（`device-changed-without-uuid`；新的 macOS 回執會繫結 APFS 卷宗 UUID 與 inode）。支援全域 `--json`。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 在未變更且已接受的登錄檔 SDK 上，確認一次全新的 `preserve` 啟動（或僅限於已宣告之 `staticCheckoutFiles` 的變更），而不影響其他堆疊。接受符合儲存庫物件格式的完整小寫 SHA-1（40 個十六進位字元）或 SHA-256（64 個十六進位字元）取用端提交 ID。 |
| `omnitron sdk prepare [checkout] --check` | 確認下一個開發選取項目是否需要復原快照。省略 `--check` 可在取用端提供服務期間保留該快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 比對擁有者來檢查已記錄的 SDK 啟動作業。省略 `--check` 以確認已核可的啟動作業。 |
| `omnitron sdk adopt --stack <name> --check` | 在取用端停止的狀態下審查目前的檔案。`--review <digest>` 會接受已審查的狀態，並將先前不確定的嘗試保留於歷史記錄中。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 使用明確的復原成品還原或準備經過審查的凍結登錄檔 SDK 轉換（驗證完整的 SHA-1/SHA-256 取用端物件 ID；在沒有先前 SDK 回執的首次轉換中，可在 `plan.before.rollbackPatch` 下保留一個確切已提交的 `@omnitron-dev/prism` 修補程式以供復原；當檢查固定不同 pnpm 版本的對等本機專案時，請將 `OMNITRON_SDK_INSPECTION_PNPM` 設為 pnpm 執行檔的絕對路徑） |
| `omnitron sdk vendored` | 還原已提交的 SDK 封存檔，並驗證其鎖定檔完整性、已安裝檔案及傳遞相依套件 |
| `omnitron sdk recover [--stack <name>]` | 還原保留的 SDK 位元組與相依性繫結，而不重新建置或安裝 |

每個指令皆接受 `--project-dir <path>`。開發人員的選取項目僅限本機有效。監看程式會在 `sdk dev` 的前景執行；儲存選取項目並不會建立背景監看程式。請保持該指令執行，或在結束後重新啟動它。

`recover` 需要具備已驗證檔案擁有權的保留轉換，且原始碼應用程式必須處於停止狀態。搭配 `--stack` 時，它也會檢查指定的本機堆疊。它會拒絕覆寫無關的編輯內容，或在建置或安裝中斷前未記錄擁有權的輸出。復原僅會還原位元組與繫結；它不會重新啟動應用程式，也不會認證其就緒狀態。在恢復作業前，請先檢查 `sdk status` 與已審查的堆疊狀態。

從 Omnitron 0.4.9 起，`sdk status` 也會驗證目前的 Turbo 建置輸入項目、原生 Node 產生器與輸出摘要。僅當這些項目與已儲存的建置檢查點相符時，才會回報為最新建置。若原始碼或相依性已變更、建置未完成或檢查點較舊，則需透過 `sdk dev` 重新建置；檢查作業絕不會安裝、建置或重新啟動應用程式。

針對執行已確認登錄檔 SDK 安裝的堆疊，`sdk status --stack` 也會驗證由一連串已接受之 `local-sync` 執行時期更新所產生的新應用程式世代（當已連結的 `registeredPath` 解析為其實體 `root`，且服務中的世代、擁有者 ID、保留的停止 ID 及清查項目在 prepare、admit、restore 與 accept 階段皆相符時，會使用由 `runtime update prepare` 所附加的唯讀 `registrySdk` 基準）。`registrySdk` 僅作為 `sdk status --stack` 的基準佐證 — 它絕不會變更安裝回執，也不會授權 SDK 選取、復原、對帳或遷移，且無法由已中止的計畫、復原、一般停止／啟動、`preservationRenewal` 或已變更的檢出項目發出。在 SDK 保留期間，進度列最多每 2 秒回報一次已完成的一般檔案、符號連結與邏輯 MiB 數量（並在 `verify` 時回報一次）。

SDK 監看功能使用 Xec Loader 進行檔案系統觀測。從 Omnitron 0.4.9 起，受監看的目錄與共用檔案會遵循 Turbo 任務圖；由 Turbo 輸入項目決定變更是否需要建置。請在 Turbo 中宣告建置輸入項目，包含產生器與共用設定。不支援或無邊界的監看根目錄會產生明確錯誤。系統會偵測不可分割的儲存作業、合併變更，並在建置完成後處理建置期間所做的編輯。產生的輸出與已安裝的相依性不會觸發重建迴圈。取消作業會關閉監看程式，並等待進行中的建置穩定結束。
請參閱[本機 SDK 開發與登錄檔部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 專案管理 {#project-management}

*專案*是指包含多個具名堆疊的單一儲存庫。僅需註冊該儲存庫一次；子目錄設定會將堆疊歸屬至該擁有者。關於組合方式與安全整合，請參閱[專案與堆疊](./projects.md)。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 註冊儲存庫一次 |
| `omnitron project configuration list <project>` | 列出擁有的設定來源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 匯入每個來源堆疊；選用的 `--registration` 可保留較舊的命名空間 |
| `omnitron project configuration detach <project> <name>` | 將已匯入的來源還原為獨立註冊，而不重新啟動應用程式 |
| `omnitron project topology`（選填專案，`--stack <name>`） | 已設定的相依性與涵蓋範圍警告；支援全域 `--json` |
| `omnitron project list`（別名 `proj list`） | 列出已註冊的專案 |
| `omnitron project remove <name>` | 取消註冊（不會刪除檔案） |
| `omnitron project scan` | 掃描應用程式啟動程序並回報其基礎設施需求 |

別名：`omnitron proj` 的運作方式與 `omnitron project` 相同。

## 堆疊管理 {#stack-management}

*堆疊*（stack）是專案中的具名環境（常見值：`dev`、`staging`、`prod`）。堆疊會將部署與基礎架構限定於專案應用程式的子集。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（別名 `stacks list`） | 所有專案中的所有堆疊（使用 `-p, --project` 篩選） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 建立新堆疊（`-t, --type local\|remote\|cluster`，預設為 `local`；`-a, --apps` 以逗號分隔的名稱或 `all`，預設為 `all`） |
| `omnitron stack delete <project> <stack>` | 刪除堆疊 |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | 堆疊內各應用程式的狀態（以及選用的遠端部署確認等待） |
| `omnitron stack progress <project> [stack]` | 每個堆疊、節點與應用程式的最新遠端傳輸觀測記錄，包含其操作 ID 與任何發行版本 ID |
| `omnitron stack diagnose <project> <stack>` | 啟動前的唯讀先決條件檢查與規劃變更 |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | 管理員預覽或確認[保留的容器觀測記錄](#revalidate-local)（`--checkout-restart` 用於銜接早於 checkout 閘道重新啟動復原功能的先前本機後端）。應用程式會維持原本的停止或執行狀態。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 管理員預覽或確認在執行中且具備保留容器的本機工作樹堆疊上進行[本機閘道 Lua 重新載入](#reload-local-gateway)（`--revalidate` 會在 Docker 重新啟動後進行檢查）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [在不啟動應用程式的情況下，於冷啟動後檢視本機閘道變更。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 從設定的存放區擷取遺失的發行版本、檢查目標准許條件並在本機或遠端堆疊上暫存封存檔 |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | 啟動堆疊。明確指定的發行版本會成為持久的本機選擇，後續啟動將會重複使用它。搭配 `--infrastructure preserve` 時，`--add-application` / `--return-expansion` 會套用或回復單一應用程式擴充。 |
| `omnitron stack start <project> <stack> --working-tree` | 從已註冊的來源啟動已停止的本機堆疊，並清除其發行版本選擇。僅限發行版本的堆疊會拒絕此選項。 |
| `omnitron stack resume <project> <stack>` | 在已確認的叢集停止中恢復節點上保留的發行版本。部分完成或未確認的結果會以非零結束代碼結束。請在 `--json` 輸出中檢查每個節點。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 檢查每個目標。預設行為會停止應用程式與容器，同時保留磁碟區。加上 `--keep-infrastructure` 可停止應用程式並保留容器與擁有權。執行時請使用相同的模式與摘要。 |
| `omnitron stack runtime <project> <stack>` | 顯示執行時期詳細資訊（容器、連接埠） |

僅停止應用程式的維護停止也會停用自動應用程式恢復功能，並保留所選的發行版本。後端或擁有者重新啟動時不會再次啟動它；請明確使用 `stack start`。兩種停止模式共用相同的權限、審查、執行圍欄與個別節點回執。無法確認保留狀態的舊版遠端節點會阻擋準備作業，而不會收到具破壞性的備援操作。請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

### 本機 Docker 重新啟動後 {#revalidate-local}

如果相同的容器再次恢復健康狀態，但其觀測到的世代有所變更，管理員可以在執行中的後端上檢視證據。這需要一個擁有自身基礎架構的已註冊本機堆疊、一個保留的配置，以及現有的保留啟動核准。

```bash
omnitron --json stack revalidate sample dev
```

比較預覽中的專案、堆疊、容器 ID 與變更內容。在決定是否確認之前，請先檢查 `data.launch`。

| 變更內容 | `data.launch` | 確認後的效果 |
| --- | --- | --- |
| 核准項目仍然相符 | `unchanged` | 已儲存的啟動核准仍保持為最新狀態。 |
| 僅原生觀測記錄不同 | `renew` | Omnitron 會使用該觀測記錄更新核准。 |
| 無法從新證據重現先前的啟動狀態 | `separate-review-required` | 監控系統會收到新的觀測記錄。已儲存的啟動狀態保持不變。 |

如果啟動本身需要個別審查，請使用 `omnitron stack start sample dev --infrastructure preserve --dry-run` 進行檢查。

若要確認，請將確切的 `data.digest` 傳遞給 `omnitron stack revalidate sample dev --review <digest>`。這會再次檢查容器。若容器已替換，或擁有者、設定或 Ingress 繫結發生變更，將會阻擋確認。這兩個步驟都不會啟動應用程式、佈建容器、選擇發行版本或執行遷移。

### 重新載入本機閘道 Lua 模組 {#reload-local-gateway}

在執行中、獨立擁有且具備保留閘道容器的本機工作樹堆疊上，管理員可以在兩個不同的 40 字元 Git 提交之間，檢視並重新載入單一變更的現有 `lua/*.lua` 檔案（權限模式 `0644`），而無需停止應用程式或替換容器。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

預覽會從本機 Git 物件讀取這兩個提交，驗證 HEAD、Git 索引與即時掛載的檔案是否符合 `--to`，並驗證四個唯讀閘道掛載（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），然後回傳 `operation: "reload"`（若先前已確認的重新載入僅等待監控協調，則為 `"adopt"`）以及 64 字元的 SHA-256 `digest`。請使用 `--review <digest>` 進行確認：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重新載入會測試 OpenResty 設定、在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下寫入私密意圖回執、傳送一次 `HUP` 訊號、在同一個主程序下等待替換的背景工作程序，並僅在 `launch` 為 `renew` 時更新已儲存的啟動核准。如果確認期間遺失 RPC 確認通知，CLI 會以非零結束代碼退出並回傳 `outcome: "unknown"`，且不會自動重試；在採取其他動作之前，請再次檢查堆疊並重新預覽。

對於已停用的本機堆疊，請搭配目前已完成之 `--keep-infrastructure` 停止作業的 `--retained-stop <uuid>`（在沒有執行中基礎架構監控器情況下的冷閘道停止，會在 `stack stop --keep-infrastructure --dry-run` 中設定 `coldGateway: true`，且需要獨立的清冊確認與明確的 `--review <digest>`，並記錄 `retainedGatewaySha256`）。`--revalidate` 與 `--retained-stop` 互斥，且 `--retained-stop` 必須是小寫的 v4 UUID。請檢查每個保留的容器 ID、啟動時間與 Lua 雜湊值。加入 `--review <digest>` 時，請保持相同的提交與停止 UUID。預覽與確認皆會回報 `savedStart: null` 與 `launch: "separate-review-required"`。應用程式會保持停止狀態。閘道回執並未授權進行 SDK、備份或資料庫遷移。

### 使用保留的基礎架構重新啟動 {#restart-with-preserved-infrastructure}

針對保留的發行版本，請在執行前檢查保留啟動：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在經過審查的停止作業後，請使用回傳的摘要來執行該次確切的啟動：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留啟動會重新檢查發行版本准許條件與原生基礎架構證據。它會略過佈建、設定、遷移、靜態上傳與環境佈建；若發生不符，將會拒絕啟動。執行時期或安裝路徑的變更可能會使先前的摘要失效，進而需要重新審查。

`stack stop --keep-infrastructure` 會持久地選擇保留原則。一般的啟動或自動啟動無法在無聲無息中將其替換為協調操作。明確指定 `--infrastructure reconcile` 屬於須個別審查的佈建、設定與遷移操作。有關責任邊界，請參閱[基礎架構擁有權](./infrastructure.md#infrastructure-ownership)。

在首次啟動前或變更環境後：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Console 中的 **Stacks → Diagnose** 底下也會顯示相同的報告。JSON 包含 `checkedAt`、`durationMs`、`status`、結構化的 `checks` 與明確的 `deferred` 涵蓋範圍。結束代碼 `0` 表示先決條件檢查通過（可能包含規劃中的建立或下載項目）；`1` 表示發現阻擋項目；`2` 表示證據不完整或請求失敗。先決條件檢查成功並不代表資料庫遷移或應用程式啟動獲得保證。此檢查不會執行任何佈建或遷移。

本機 Docker 檢查包含已宣告的容器擁有權、規格變更、健康狀態、映像檔與具名磁碟區可用性、繫結掛載以及主機連接埠衝突。遠端目標主機檢查仍明確標示為不完整；`infra inspect` 與 `node check` 可提供互補的證據。專案設定是指背景服務已載入的設定；編輯專案設定檔後請重新載入。

### 將已停止的堆疊移至已審查的節點 {#move-a-stopped-stack}

| 指令 | 用途與確認項目 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在合資格的建置機器上擷取可攜式部署宣告。 |
| `omnitron stack review-host-bindings <project> <stack>` | 讀取發行版本與接收端的公開主機設定及單元摘要。 |
| `omnitron host-config attest <profile>` 與 `omnitron host-config receive <ticket>` | 證明已安裝的私密設定，並授權在 Linux 接收端上進行短效期的被動安裝。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收端的憑證安裝已審查的主機設定。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用從標準輸入讀取的加鹽指紋，比對錢包檢查已發行的 Monero 主網子地址。 |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 審查已停止堆疊的發行版本與接收端。將回傳的摘要傳遞給 `--review` 即可記錄該配置（確認啟動時請使用 `stack confirm-start --journal-run <ids...>`）。 |

配置決策會識別目標位置。啟動後請驗證執行時期健康狀態與應用程式資料。[發行版本生命週期](./releases.md)

## 應用程式生命週期 {#app-lifecycle}

`omnitron watch` 用於控制單一應用程式的原始碼監看。使用 `omnitron watch status <app>` 檢視其註冊狀態（若存在則印出 `Source build <state> · attempt <N> · accepted <N|none>`），使用 `omnitron watch suspend <app>` 在處理程序執行期間暫停監看，並使用 `omnitron watch resume <app> <receipt>` 恢復該註冊以繼續接收後續變更。

這些指令接受一個 `[app]` 引數。若未指定應用程式，則會對**所有**受管理的應用程式執行操作。

`start`、`stop` 與 `restart` 僅輸出純文字結果，並在開始執行動作前拒絕 `--json` 與 `OMNITRON_OUTPUT=json`。若要以結構化格式觀察執行後的應用程式狀態，請使用 `omnitron list --json`。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron start [app]` | 透過執行中的常駐程式啟動指定的應用程式。全域啟動亦可同時啟動已停止的常駐程式。 |
| `omnitron stop [app] [-f]` | 停止選定的應用程式。傳入 `--force` 可要求強制停止。 |
| `omnitron restart [app]` | 停止並重新啟動 |
| `omnitron reload [app]` | 依序重新載入指定引導應用程式（bootstrap application）的受監管子處理程序，並在首次發生子處理程序失敗、身分變更或 30 秒健康檢查逾時時停止。傳統應用程式（classic application）會執行重新啟動。目前的批次指令會觸發完整重新啟動。 |

使用完整的應用程式名稱（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`）可將請求限制於單一處理程序群組。現有的應用程式會使用其已註冊的啟動定義，即使在專案重新載入後亦然。若兩個堆疊共用同一個簡短名稱，操作人員必須選擇完整名稱。當缺少已註冊的控制代碼時，`start` 與 `restart` 會接受來自相符專案與堆疊的宣告。若指定名稱的啟動無法連線至常駐程式，將會以錯誤結束。使用 `omnitron up` 啟動常駐程式時，亦可一併啟動其設定的堆疊。使用 `omnitron stop all` 可指定所有受管理的應用程式。這些操作需要常駐程式處於可回應狀態。在出現常駐程式無法使用訊息或連線中斷後，請務必使用 `omnitron list --json` 確認實際觀察到的應用程式狀態，切勿盲目重試。若要明確關閉常駐程式，請使用 `omnitron down`。

指定名稱的 `stop` 僅控制目前的處理程序群組；它**不會**在已啟用的堆疊中持久化應用程式排除設定。後續的堆疊啟動或開機復原仍可能再次啟動該應用程式。切勿將成功的停止回執視為連接埠或工作負載身分會持續保留給替代服務的保證。`stack stop` 記錄的是**整個堆疊**的持久意圖；當同堆疊的其他應用程式仍處於作用中狀態時，它不能用來替代排除單一應用程式的功能。[作用域擁有者合約](./backend-handoff.md#owner-compatibility)提供了底層的隔離防護（fence），但公開的單一應用程式生命週期介面目前尚未揭露該保證。

## 資訊查詢 {#information}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron list`（別名 `ls`） | 每個應用程式一列，其後每個拓樸處理程序各佔一列 |
| `omnitron status` | 全常駐程式總覽（應用程式、執行時間、Leader、基礎設施） |
| `omnitron config [--json]` | 印出解析後的生態系設定 |
| `omnitron init [--force]` | 在目前目錄寫入起始範本。覆寫現有設定需要確認或明確加上 `--force`。 |
| `omnitron init --existing --check` | 預覽現有套件或工作區的框架宣告與設定。 |
| `omnitron init --existing` | 寫入用於註冊的空白應用程式與堆疊設定。 |

使用 Ctrl+C 取消覆寫提示會保留現有設定並以狀態碼 `130` 結束。非互動式覆寫需要加上 `--force`。自 Omnitron 0.4.15 起，`--automation`、`--database` 與 `--service` 可為新的[專案起始範本](./projects.md#choose-a-project)選擇獨立的功能模組。針對現有的工作區，請參閱[註冊操作指南](./projects.md#bring-an-existing-project)。

**判讀 `omnitron list` 的子列。** 每個縮排的資料列代表應用程式處理程序拓樸中的一個項目，其中兩個欄位所傳達的資訊無法單靠一個數字來表達。

集區項目（pool entry，即宣告 `instances > 1` 的項目）會執行多個處理程序，而該列僅印出其中一個 PID，因此同時會顯示目前的即時工作程序數量：`transform (worker) ×2`。當實際數量偏離拓樸宣告的值時，會以黃色顯示為 `×1/2`；`doctor` 也會將相同的偏移回報為一項診斷發現。

當沒有任何機制統計該列的重新啟動次數時，`RST` 會顯示 `-` 而非 `0`。監管程序（supervisor）會為每個子項目記錄重新啟動次數，而集區並非監管程序的子項目，因此對於集區列而言，如實呈現的結果是「未追蹤」。若顯示 `0`，會使「從未重新啟動」與「未進行統計」看起來毫無差別。

`UPTIME` 是該列所印出之 PID 對應處理程序的執行時間，而非整個應用程式的執行時間。在已執行一週的應用程式底下，一小時前才剛重新啟動的子處理程序會顯示一小時。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

此指令使用與 Console **System** 相同的有界收集器（bounded collectors）。指定名稱的節點會透過已驗證的網狀網路（mesh）進行查詢。JSON 輸出包含目標、收集耗時、完整性以及完整快照。可檢視 `snapshot.unanswered` 以確認個別收集器的失敗情形。結束代碼 `1` 表示讀數無法取得、過期或僅有部分資料，或是主機時鐘超前過多。即便如此，JSON 中仍會包含所有成功的量測結果。

堆疊啟動也會以 JSON 形式揭露其執行結果。`outcome: "confirmed"` 要求堆疊處於執行狀態、所有回報的應用程式均已上線，且沒有遺漏的基礎設施或節點。部分回應會包含受影響的資源並設定結束代碼 `1`。傳輸逾時會使結果處於未確認狀態。在重複送出請求之前，請先檢查堆疊與部署歷史紀錄。

## 監控 {#monitoring}

常駐模式（resident mode）使用獨立的擁有者（owner）與後端守護（backend guardian）服務。關於前置準備、當機復原、系統範圍與擁有者故障邊界，請參閱[後端替換](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

即時追蹤日誌。省略 `[app]` 即可讀取常駐程式自身的日誌。

| 選項 | 效果 |
| ------ | ------ |
| `-f, --follow` | 即時串流新日誌項目 |
| `-n, --lines <N>` | 顯示最後 N 筆項目（預設 `50`） |
| `-l, --level <lvl>` | 設定 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 的最低嚴重層級。使用 `unknown` 或應用程式自訂層級進行精確比對。 |
| `-g, --grep <pattern>` | 依據訊息正規表示式篩選 |
| `--file` | 從日誌檔案讀取（常駐程式離線時自動退回使用） |
| `--status` | 顯示本機擷取、持久佇列與資料庫提交狀態 |
| `--node <name-or-id>` | 從單一已註冊的遠端節點讀取複寫紀錄；絕不會退回讀取本機檔案 |

在正式環境進行診斷時，請使用完整的應用程式控制代碼：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 會透過註冊表解析節點名稱或唯一 ID 前綴，並使用與 Console 相同的 `OmnitronLogs.streamLogs` 合約。`--node` 與 `--file` 互斥。若查詢本機請省略 `--node`。JSON 輸出會記錄資料來源與節點；回傳空結果並不代表未曾發生請求。

### `omnitron monit` {#omnitron-monit}

互動式終端機儀表板，顯示即時的個別處理程序狀態、CPU、RSS 記憶體與重新啟動次數。按下 `q` 即可離開；此指令拒絕 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

彙整自 `titan-health` 指標的常駐程式與應用程式複合健康報告。省略 `[app]` 可取得完整的常駐程式摘要；支援 `--json`，且當整體狀態為降級（degraded）或不健康（unhealthy）時會以非零狀態碼結束。

### `omnitron metrics [app]` {#omnitron-metrics-app}

目前的 CPU、記憶體、延遲、RPC 計數器以及指標儲存確認（`storage.status`）之快照。支援 `--json`。

| 選項 | 效果 |
| --- | --- |
| `--local-postgres-waits` | 使用本機控制平面 PostgreSQL 設定檔檢查彙總等待時間、資料表計數器、整體資料庫 `databaseBytes`、關聯表大小（`metrics_samples`、`logs`、`sync_ingested`）以及 `metrics_samples` 的索引大小與掃描次數 |

### `omnitron telemetry reset` {#telemetry-reset}

管理員可在 CLI 或 Console 中分別重設指標與操作日誌。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理員可使用 `--dry-run`（預設行為）預覽所選歷史紀錄的大小。`--scope` 接受 `metrics`、`logs` 或 `both`。`--review` 與 `--receipt` 需要小寫的 v4 UUID，且彼此之間或與 `--dry-run` 皆不可混用；重複的 `--scope`、`--review` 或 `--receipt` 旗標及多餘的位置引數都會被拒絕。重設會永久刪除控制器 PostgreSQL 資料庫（`public.metrics_samples` 與/或 `public.logs`）中所有應用程式的該項歷史紀錄，包含已同步的複本。稽核紀錄、同步回執、日誌檔案、備份與遠端資料庫則會維持原狀。重設後仍可能出現排隊中或新產生的項目。

請在兩分鐘內於相同工作階段與範圍中使用 `--review <uuid>` 進行一次確認。啟動前驗證失敗會回報 `outcome: "not-started"`。若確認回應遺失，CLI 會以狀態碼 `1` 結束並回傳 `{ scope, outcome: "unknown", receiptCommand }`；此時應使用相同範圍搭配 `--receipt <uuid>` 進行查詢，而非重複執行重設。

### `omnitron health-check [app]` {#omnitron-health-check-app}

檢查應用程式回報的健康狀態、宣告的就緒狀態（readiness）以及 HTTP/TCP 可用性。存活的處理程序或 HTTP 200 回應無法覆寫失敗的應用程式健康檢查。若未指定應用程式名稱，則會涵蓋所有本機應用程式與已宣告的堆疊基礎設施。

使用 `omnitron --json health-check [app]` 可取得相同的結構化報告。當任何檢查結果為降級或不健康時，人類可讀模式與 JSON 模式皆會以狀態碼 `1` 結束；JSON 輸出會保留各項個別檢查及其原因。

### `omnitron discover` {#omnitron-discover}

透過 `OmnitronDiscovery.scanAll` 掃描本機 Docker 容器與已註冊的 SSH 主機，以找出尚未被註冊表追蹤的 Omnitron 受管理處理程序與容器。在納管現有叢集（fleet）時相當實用。

## 擴展 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

調整執行中引導應用程式內單一已宣告處理程序集區的大小。必須提供處理程序名稱；傳統應用程式與單例處理程序（singleton process）無法調整大小。數量必須為正的安全整數（positive safe integer）。固定集區接受從 1 到其設定的 `maxInstances`（若未設定上限則為宣告的大小）。自動集區會保留其宣告的初始大小作為下限，並使用其設定的上限；若未指定上限，則為初始大小的四倍。

此操作會變更執行時期的成員數量，直到重新啟動為止。它不會改寫應用程式設定；重新啟動後會恢復宣告的大小，且自動擴展仍保持啟用狀態。結果會回報所選集區實際觀察到的數量。對於代理程式（agent），`omnitron --json scale <app> <count> --process <name>` 會回傳請求內容、觀察結果以及 `lifetime: "until-restart"`。若已派送的請求逾時或結果未知，請在重試前先檢查該集區的狀態。

擁有者（owner）必須宣告支援 `processPoolResize@1`。較舊版本的擁有者會拒絕該請求且不會變更應用程式。僅更新後端並不會為執行中的擁有者新增此功能。

## 診斷 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

對整個安裝環境執行一次完整掃描，回報發現的問題、用以識別問題的佐證資訊，以及修復該問題的指令。

此指令會直接讀取資料庫，而非透過常駐程式（daemon），因為即使資料庫結構描述遺失，常駐程式仍能正常回應 RPC 請求。

**檢查範圍。** 每項診斷發現的 `id` 都會以其所屬的檢查區域開頭，因此下表即為輸出結果所使用的完整區域清單：

| 區域 | 檢查內容 |
| ---- | ---------------- |
| `daemon` | 是否回應、回應速度、近期是否重啟，以及是否正在彙總指標 |
| `app` | 受管理的應用程式及其子程序，以及它們所宣告的連接埠與實際回應的連接埠是否一致 |
| `disk` | 執行個體檔案系統的可用空間，以及 Linux RAID 或 NVMe 健康狀態。[檢查儲存空間警示](./diagnostics.md#host-storage-health)。 |
| `infra` | 基礎架構容器、其原生探針新鮮度（`infra.health-probe`）、儲存空間／MinIO 容量餘裕（`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity`、`infra.volume-comparison`）、其發佈的連接埠，以及與堆疊分離的容器 |
| `db` | 連線可達性、常駐程式所需的資料表、待處理的資料庫遷移，以及 `public.logs` 與 `public.metrics_samples` 的資料表大小／膨脹情況（包含最舊資料列存在時間，以及預覽 `omnitron telemetry reset --scope <metrics\|logs> --dry-run` 的指引） |
| `build` | 比其建置輸出還新的原始碼、從未建置過的原始碼，以及比目前執行中建置版本更舊的常駐程式 |
| `webapp` | 主控台是否正常提供服務，以及其代理伺服器是否能連上常駐程式 |
| `logs` | 當日錯誤中是否由單一訊息佔絕大多數；在無單一主要訊息的情況下是否以重複訊息佔主導；資料列是否被重複儲存兩次；以及某項操作是否正在無限制地重試 |
| `alerts` | 其運算式永遠無法觸發的已啟用警示規則 |
| `metrics` | 是否完全沒有收到任何 CPU 或記憶體讀數 |
| `project` | 每個已註冊專案的設定，直接從檔案讀取而非向常駐程式查詢 |
| `auth` | 哪些 RPC 方法無須憑證即可回應，以及常駐程式是否可從本機以外存取 |
| `doctor` | 因自身原因而失敗的檢查項目，確保任何檢查缺口都不會被無聲忽略 |

| 選項 | 效果 |
| ------ | ------ |
| `--json` | 機器可讀的輸出格式（見下文） |
| `--volumes-only` | 依需求檢查已掛載的磁碟區（依 socket 指紋、裝置與檔案系統 ID 分組，並偵測 `capacityVaries`） |
| `--compare-volumes <file>` | 將目前觀察到的已掛載磁碟區狀態與先前儲存的 `--volumes-only` JSON 快照進行比較 |

只要有任何診斷發現的嚴重性為 `error`，結束代碼便會是 `1`，因此非常適合作為 CI 閘門使用。

**「未發現問題」的意義。** 無法執行的檢查項目會與已執行且未發現異常的項目分開回報：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

無法連線的資料庫會導致五項檢查連帶無法執行，而沒有回應的常駐程式則會導致七項檢查無法執行。如果沒有這個區段，無聲的檢查缺口與乾淨通過的結果在輸出上會完全相同，進而將維運人員引導至完全相反的判斷方向。

在 `--json` 輸出中，這項區別由兩個欄位表示：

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

`ok` 代表「未發現任何問題」；`complete` 代表「所有項目皆已檢查完畢」。只檢查 `ok` 的閘門無法區分健康的安裝環境與未經完整檢查的環境。

診斷發現會帶有穩定的 `id` —— 例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 項目會列出該檢查原本會回報的 `id`，或在該檢查會回報多個項目時使用 `prefix.*`。

`project.config-unloadable` 特別值得事先了解：常駐程式在面對無法載入的設定檔時會拒絕啟動，而不是在沒有任何應用程式的情況下啟動，因此這項發現等同於在該專案目錄中執行 `omnitron up` 失敗時會告訴您的訊息。這項檢查會直接讀取檔案，而非詢問常駐程式，因為常駐程式持有數小時前載入的設定，無法得知該檔案之後是否已被修改。

### `omnitron storage roots` {#omnitron-storage-roots}

預覽或儲存執行個體本機的檔案系統識別資訊（`device` + `inode`），用於選用的控制器儲存空間批次保留功能（可透過 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 與 `OMNITRON_STORAGE_SCRATCH_ROOT` 植入初始值）：

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

加上 `--native` 可直接指定原生本機主機。在已設定虛擬根目錄的受管主控常駐程式上，這些根目錄也會啟用[控制器指標保留空間保護](./observability.md#virtual-host-reserve-protection)。請參閱[儲存根目錄與批次保留](./infrastructure.md#storage-roots-and-batch-reservations)。

### `omnitron inspect <app>` {#omnitron-inspect-app}

針對應用程式進行深度診斷 —— 包含公開的服務、記憶體分佈與待處理的請求。

| 選項 | 效果 |
| ------ | ------ |
| `--graph` | 繪製即時 DI 相依性圖表，而非記憶體／服務資訊 |
| `--format <mermaid|dot|json>` | 圖表格式（預設為 `mermaid`） |
| `--focus <token>` | 將圖表範圍限制在單一 token 及其閉包（closure） |
| `--direction <ancestors|descendants|both>` | 閉包追蹤方向（預設為 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在受管理的應用程式上呼叫 RPC 方法：

```bash
omnitron exec api users findById u_42
```

若參數看起來像 JSON，便會以 JSON 解析；否則一律視為字串處理。

### `omnitron env <app>` {#omnitron-env-app}

顯示應用程式解析後的環境變數（合併專案、堆疊與個別應用程式覆寫設定後的結果），預設會將密鑰值進行遮罩處理。支援 `--json`。

| 選項 | 效果 |
| --- | --- |
| `--reveal` | 以明文顯示密鑰值（僅限 `admin`；會呼叫 `OmnitronDaemon.revealEnv` 並在稽核軌跡中寫入一筆紀錄） |

## 遠端常駐程式 {#remote-daemons}

對本機與遠端節點使用相同的[角色與程序檢查](#check-a-running-node)。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 註冊遠端節點（預設連接埠 `9700`） |
| `omnitron remote remove <alias>` | 取消註冊 |
| `omnitron remote list` | 列出已註冊的遠端節點 |
| `omnitron remote status <alias\|uuid> [--health]` | 依別名或確切的已註冊節點 UUID 檢查執行中的角色、擁有者觀測狀態與應用程式程序（傳入 `--health` 可一併取得目前的常駐程式／應用程式健康狀態及受限的失敗代碼） |

## 機群操作 {#fleet-operations}

彙總所有遠端節點（以及本機常駐程式）的狀態與操作。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron fleet status` | 檢視整個機群的狀態 |
| `omnitron fleet health` | 檢視整個機群的健康狀況 |
| `omnitron fleet metrics` | 檢視整個機群的彙總指標 |
| `omnitron fleet list` | 列出機群成員，包含心跳新鮮度與作用中的配置保留修訂版本 |
| `omnitron fleet drain <member-id> [--apply]` | 預覽（預設）或對確切端點套用配置保留；執行中的程序會保持運行 |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | 當成員具備新鮮的心跳（`<= 30s`）且修訂版本相符時，預覽或清除配置保留 |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | 預覽或清除離線成員上的配置保留，並將其標記為離線（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | 依據固定的請求與收據位元組，驗證先前發佈的本機靜態資產池 |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | 在不停止工作負載的情況下，觀測直接的 Linux 系統轉換 |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | 驅動或檢查 Linux 系統轉換（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`observe-external`、`status`）；`observe-external` 需要來自該主機已接受之 `runtime update status --journal` 收據摘要的 `--review <sha256>`，以便在尚未嘗試的 schema-5 計畫上核對獨立完成的直接安裝 |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | 放置或檢查經過審核的 Linux 使用者管理員操作者封存檔，而不進行啟用 |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | 觀測已註冊的 Linux 使用者管理員並傳回計畫，供後續獨立核准使用 |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | 將經過審核的使用者管理員計畫傳遞至其已註冊的接收端，但不套用該計畫 |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | 單次執行（`execute`）或觀測（`observe`）該項確切已核准的使用者管理員指令 |

對於已註冊的 Linux 系統，請依循[傳遞與轉換](./cluster.md#linux-system-delivery)。
關於應用程式資產，請參閱[閘道器暫存與發佈](./releases.md#prepare-gateway)。

## 叢集（主節點選舉） {#cluster-leader-election}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron cluster status` | 已確認的權限、原因、租約新鮮度、紀元以及受接收端圍籬保護的操作。支援 `--json` |
| `omnitron cluster step-down` | 以系統管理員身分釋放目前的租約 |

叢集操作需要在常駐程式設定中啟用 `cluster.enabled: true`。

## 密鑰（靜態加密） {#secrets-encrypted-at-rest}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron secret set <key>` | 使用隱藏的終端機輸入或 stdin 儲存密鑰 |
| `omnitron secret set <key> --stdin` | 供自動化使用的明確 stdin 輸入 |
| `omnitron secret get <key>` | 讀取並解密密鑰 |
| `omnitron secret list` | 列出所有鍵名（隱藏密鑰值） |
| `omnitron secret delete <key>` | 刪除密鑰 |
| `omnitron secret sync-probe-netrc <name> --key <key>` | 從單一密鑰庫 JSON 密鑰 `{ "user", "password" }` 以不可分割的方式具現化或輪換 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（位於 `0700` 目錄內的 `0600` 檔案），供[受限的 JSON-RPC 健康檢查](./infrastructure.md#bounded-jsonrpc-probes)使用 |

`secret sync-probe-netrc` 會連線至所選的作用中本機控制器，執行一次密鑰庫讀取，驗證 `<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）與可列印的 ASCII 憑證字符（拒絕 `"`、`#`、`\`，以及 `user` 中的 `:`），透過 `0700` 的 `.{name}.pending` 暫存目錄將並行寫入者序列化，對檔案與父目錄執行 `fsync`，並以不可分割的方式將 `health.netrc` 重新命名至目標位置。它會拒絕符號連結、硬連結、未受管理的檔案、錯誤的權限模式／UID，或大小超過 4096 位元組的檔案；中斷的寫入者會留下 `.{name}.pending` 並阻擋新的同步操作，直到維運人員確認程序已結束並清除暫存目錄為止。請將父目錄以唯讀方式掛載到容器中，而非直接繫結該檔案本身。

常駐程式會在 SQLite 狀態儲存區中儲存加密封裝；先前的 `~/.omnitron/secrets.enc` 僅作為舊版資料遷移來源。執行中的常駐程式擁有密鑰庫的寫入權限。遭拒絕的 RPC 寫入絕不會退回直接修改其檔案。

若省略密鑰值，即可在終端機中不顯示字元地輸入，或從安全的來源透過 stdin 傳入。輸入大小上限為 64 KiB；結尾的單一 LF 或 CRLF 會被移除。不接受空輸入，亦拒絕同時使用位置參數與 `--stdin` 造成來源衝突的輸入。位置參數值雖然仍保持相容，但會發出警告，因為 Shell 歷史紀錄與程序參數可能會洩漏這些值。`secret get` 會刻意印出密鑰值，請僅在確實需要該輸出時使用。

請將參照保留在專案設定中，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。使用參照可限制哪個應用程式能取得該密鑰值。切勿將憑證放入原始碼檔案、前端套件或指令參數中。靜態加密並不能免除保護密鑰庫密碼片語、狀態備份以及主機帳號的責任。

遠端部署會透過 Xec 的 SSH stdin 通道傳送解析後的設定與遷移環境，而非將憑證嵌入指令參數中。現有的部署租約仍會對這些操作進行圍籬保護。節點設定會具現化於私密檔案（`0600`）中，使應用程式能獨立於控制器之外重啟；該主機的系統管理員可以讀取該檔案。遷移輸出會使用通用的診斷遮罩器，但應用程式自身仍必須避免印出密鑰值。失敗或中斷的遷移不會自動重試：在決定是否重新執行前，請先檢查其帳本（ledger）。

## 部署 {#deployment}

### 專案部署 — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` 會執行已註冊的單步驟部署管線（依據 `OMNITRON_DEPLOYMENT_TARGET` 檢查，詳見[驗證部署憑證](./releases.md#deployment-target)），或執行原生經審查的不可變版本替換：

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

您也可以透過 `omnitron stack start <project> <stack> --release <id>` 直接部署或復原已建置的版本。復原至先前的版本時，會使用先前的 ID 執行相同的經審查工作流程。關於本機堆疊，請參閱[釘選本機堆疊](./releases.md#pin-a-local-stack)。

`omnitron deploy app` 與 `omnitron rollback` 保留為拒絕執行指令：它們會在不變更應用程式的情況下以非零結束碼結束，因為其原有的個別應用程式路徑既無法安裝指定的版本，也無法還原較早的產物。對應的 RPC 變更方法同樣會在變更資料庫或程序之前予以拒絕。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

建置應用程式產物，但不進行發佈或啟動。若要建置包含原始碼提交、資訊清單與閘門檢查的版本，請使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

顯示此機器上每個 Tor 容器的 Tor 隱藏服務 onion 位址，或縮小範圍至單一 `[project]` 與 `[stack]`。支援全域 `--json` 選項。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## 基礎設施 {#infrastructure}

管理依據各應用程式 `omnitronConfig.infrastructure` 所佈建的基礎設施容器（Postgres / Redis / MinIO / 自訂服務）。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 佈建並啟動所有基礎設施服務 |
| `omnitron infra down` | 移除目前獨立設定所擁有的容器並保留其磁碟區。舊有的 `--volumes` 選項會被拒絕。 |
| `omnitron infra status [--stack <project>/<stack>]`（別名 `infra ps`） | 檢查此主機，或解析已註冊的堆疊並顯示其本機容器或遠端各節點的觀測結果。[讀取清冊](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 檢視單一或所有基礎設施服務的日誌 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 開啟本機堆疊的 PostgreSQL Shell 或執行單次 SQL。此指令會傳回用戶端的結束狀態碼。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 開啟本機堆疊的 Redis Shell，或在選定的資料庫中執行 Redis 指令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 搭配 `--stack` 時，透過已註冊的堆疊擁有者（`OmnitronProject`）審查（`--dry-run`）、執行（以 `--keep-infrastructure` 停止應用程式後搭配 `--review` + `--request-id`）或檢查（`--status`）遷移；若要搭配個別程式帳本執行已備妥的本機版本遷移，請加上 `--release <id> --ledger <file>`。在獨立生態系統中若未使用 `--stack`，則會依照相依性順序執行工作區 `pnpm run migrate` 指令碼。請參閱[資料庫遷移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用現有磁碟區重新建立所擁有的容器。 |

直接變更基礎設施需要獨立安裝環境。對於宣告具名堆疊的專案，請使用專案與堆疊生命週期來佈建或移除容器。已登記的節點須透過叢集生命週期通訊協定取得准入。直接容器操作會在移除前驗證擁有權並使用觀測到的 Docker ID。

## 管線（Xec 自動化） {#pipelines-xec-automation}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | 離線驗證 JSON 定義及其相依性圖表 |
| `omnitron pipeline list` | 列出所有管線 |
| `omnitron pipeline show <id>` | 檢查單一定義及其目前修訂版本 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 建立 JSON 定義，或在不覆寫並行編輯的情況下替換其經審查的修訂版本 |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 持久化穩定的經審查請求而不執行它 |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 認領並單次啟動已備妥的請求 |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 從經審查的檢查點繼續執行，而不重播已完成的工作 |
| `omnitron pipeline reconcile <runId>` | 檢查遠端啟動憑證而不分派新工作 |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 讀取目前修訂版本並送出執行 |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | 檢查步驟、嘗試次數、狀態、保留的輸出與選用的 Shell 憑證驗證 |
| `omnitron pipeline cancel <runId>` | 請求取消並等待所屬執行完成 |

所有管線 RPC 方法皆需要 `admin` 權限。參數僅作為資料傳遞，而非原始碼替換。失敗、已取消或中斷的執行會使狀態指令產生非零結束碼。關於定義、限制與復原行為，請參閱[Xec 自動化](./automation.md)。

## 備份 {#backups}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron backup create [database]` | 備份單一資料庫，或在不帶參數時備份本機佈建的所有堆疊資料庫 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 擷取單一貯體目前的物件內容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 擷取單一堆疊的洋蔥（onion）身分識別 |
| `omnitron backup full` | 走訪此主機上的堆疊資料庫、已宣告的 MinIO 貯體、Tor 金鑰與常駐程式狀態 |
| `omnitron backup list` | 列出備份及其 ID、堆疊、目標與貯體 |
| `omnitron backup restore <id>` | 還原至記錄的原始來源 |
| `omnitron backup schedule <target> <cron>` | 排程單一資料庫、`all`（所有）資料庫或 `full`（完整）輪次 |
| `omnitron backup schedules` | 顯示已設定的排程、其最新執行結果與下次執行時間 |
| `omnitron backup unschedule <target>` | 移除排程 |

若要從週期性的 `all` 或 `full` 輪次中略過某個本機資料庫，請在擁有其排程的常駐程式上設定[排程資料庫排除項目](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 會識別僅供手動備份的資料庫。其 JSON 輸出包含已載入的 `scheduledDatabaseExclusions` 以及每次輪次的 `excludedDatabases`。手動執行 `omnitron backup create catalog/dev/cache` 仍會擷取所選的資料庫。

資源備份請明確指定專案與堆疊。當應用程式寫入端停止時仍保留的基礎設施依然可定址。常駐程式會驗證容器擁有權並使用其不可變 ID。封存檔索引會記錄專案、堆疊與貯體；還原操作若遇原始來源無法使用，會直接拒絕而不會改選其他堆疊。不含來源中繼資料的舊版封存檔需要恰好有一個符合條件的本機目標。舊版物件封存檔則對應至 `storage` 貯體。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

建立與還原操作需要管理員權限。CLI 與 Console 用戶端共用 `OmnitronBackups` Netron 合約；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 輪次會獨立回報每個目標，包含未宣告的貯體清冊與失敗項目。該輪次涵蓋接收端常駐程式上已佈建的資源，不會自動聯絡遠端常駐程式。MinIO 貯體清冊來自堆疊所宣告的 `buckets`。明確的構件擷取可指定同一已佈建服務上的其他貯體。

物件內容會以受限並行數透過共用的備份管線進行串流傳輸。每項作業都擁有私密憑證目錄；憑證不會出現在主機指令引數中。快照僅會在傳輸與封存檔驗證完成後發布。複製期間發生清冊變更、不支援的物件名稱，以及在可攜式檔案系統上發生衝突的名稱，皆會導致明確失敗。

這些物件封存檔僅保留目前的位元組內容，不包含 S3 版本歷史、原則、物件中繼資料或標籤。完整輪次並非跨服務的不可分割快照。若需確保應用程式一致性，請先暫停寫入端。還原操作會覆寫已封存的鍵值、保留其他鍵值不變，且需要已存在的貯體。若還原過程遭到中斷，請先協調目的地狀態再恢復寫入端運作。

資料庫傾印會使用私密暫存檔案，並對本機行程、壓縮、檔案寫入與發布套用單一期限。每次傾印或還原的預設資料庫傳輸時間預算為 30 分鐘。請依[資料庫備份原則](./configuration.md#database-backup-policy)所述在各常駐程式上進行設定。目的地檔案會以獨佔方式建立；絕不會覆寫既有的檔案。在確認發布成功前，檔案內容與其所在的目錄皆會完成同步。若無法確認發布或索引建置結果，系統會保留完整的目的地檔案，並在錯誤訊息中指出該檔案及不確定狀態。重複執行該作業前，請先檢查該路徑與備份索引。

歷史 `.meta.json` 記錄僅會在 SQLite 索引耐久確認相同身分識別與中繼資料後才會移除。發生資料庫錯誤、記錄衝突或檔案移除失敗時，系統會保留來源檔案以便後續重試。此機制旨在保護索引，並不會驗證封存檔是否能成功還原其應用程式資料。

失敗的請求、部分擷取以及空的擷取輪次皆會傳回非零的 CLI 結束狀態碼。還原與排程異動需要正向確認。讀取指令會區分缺少診斷資料與空索引的情況，且在沒有任何備份或排程時仍會顯示未涵蓋的堆疊。先前失敗的排程輪次在原本成功的狀態查詢中仍會保留為警告。

`omnitron backup schedules` 會在排程及其最後執行結果旁回報有效的資料庫傳輸時間預算與 `databaseFreshness`（`source: 'postgres-index'`，將已清查的本機 PostgreSQL 資料庫劃分為 `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed`，外加同樣包含於 `omnitron backup list` 中的 `unreachableStacks` 與 `inventoryIncomplete`）；`--json` 則會傳回相同的診斷資料。時間預算逾期屬於作業失敗，絕非成功的部分備份。PostgreSQL 還原會忽略個人的 `psql` 啟動檔案，並在遇到第一個 SQL 錯誤時停止。無論是 SQL 錯誤或逾時，都不會復原已套用至目標的陳述式：還原並非單一交易。請維持寫入端停止並檢查目的地狀態，再決定是否重新還原或採用其他復原方式。

本機 Docker 用戶端結束並不代表容器內的指令已經停止。管線會回報未解決的清理狀態，而不會逕自宣稱已終止。資料庫時間預算適用於此常駐程式上的每次 PostgreSQL 傾印或還原；S3 傳輸與 Tor 封存檔則有獨立的限制。目前尚未實作個別資料庫的覆寫設定及經驗證的容器內 exec 終止機制。

### 檢查並協調單一作業 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起提供。** 這些指令公開了既有的 `OmnitronBackups` 作業合約。它們使用與控制器相同的收據，沒有獨立的 CLI 工作登錄檔。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 會列出未完成的備份與還原嘗試。指定完整 UUID 時則會讀取該次嘗試，包含其終止歷史記錄。檢查操作為唯讀。取消與協調操作需要管理員權限，以及所檢查的確切修訂版本。過時的修訂版本會直接失敗，而不會擷取較新版本並重複執行動作。

`reconcile` 會觀察同一次執行；它絕不會重複傾印或還原。`cancel` 會要求擁有者停止該次嘗試並等待其有限時間內的確認。成功的協調可能會傳回**失敗**的備份：這表示已確認其執行停止，而非已建立封存檔。未完成或未知的結果會傳回非零結束碼與 `BACKUP_OUTCOME_UNCONFIRMED`，並在 JSON 錯誤中附上完整收據。未經審核的嘗試會保留其資源鎖定。當容器建立未獲確認時，兩個指令皆不會提升未完成的封存檔，也不會虛構容器 ID。

在建置包含 `982499fb` 的後端中，逾期的資料庫傳輸會附帶代碼 `BACKUP_DEADLINE_EXCEEDED`。採取行動前請先讀取其 `state`。`failed` 收據確認執行已結束。`unknown` 收據表示已超過期限且執行仍需進行協調。作業 UUID 會將收據連結至包含傳輸階段與封存檔位元組數的常駐程式診斷資訊。在較早的建置版本中，若收據僅回報 `BACKUP_FAILED`，請查詢對應的排程輪次或常駐程式錯誤。

### 審核未知狀態的備份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起提供。** 當執行器協調無法確定資料庫備份的結果時，管理員可使用 `omnitron backup acknowledge` 在不宣稱舊備份成功、失敗或已停止的情況下，允許執行新的備份：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

該指令會在原始收據中記錄經過驗證的操作者、原因、時間戳記與審核的修訂版本。其狀態仍維持為 `unknown`，沒有任何完成證據或經認證的封存檔。既有的封存檔與未解決的暫存檔案會維持完整。舊的作業 ID 無法再次執行。**新的**備份 ID 可以鎖定該資料庫，而該資源上的還原與其他影響操作仍會保持封鎖，直到原生協調確認舊的執行已停止或不存在為止。當控制器仍擁有該次嘗試或正在準備執行時期交接時，會拒絕審核。`backup operations` 會繼續顯示已審核的未知狀態嘗試。

零結束狀態碼僅確認該次審核已提交。若回應遭到中斷，請檢查原始收據，而不要使用較新的修訂版本重複執行決策。取消與協調操作仍保留各自原有的結果檢查機制。

針對早於此 RPC 版本的控制器，`--offline` 會使用相同的作業日誌。它要求所有受管理服務皆已透過正常生命週期停止、具備所記錄擁有者的正常關機與原生行程證據，以及選定的執行時期支援備份審核。該指令本身**不會**停止服務。採用此途徑前請先備妥維護時段與回復方案；在支援此功能的控制器上，正常的線上指令並不需要停機。

一旦記錄了審核結果，執行時期選擇、後端替換與復原作業皆會拒絕無法保留其歷史記錄與還原限制的控制器。即使應用程式發行版本或執行擁有者退回至先前的版本，回復作業仍必須保留相容的後端。這是一項准入決策，而非修復遺失的執行收據。

排程會在常駐程式重新啟動後持續保留；當常駐程式關閉時不會執行排程。進行中的擷取、還原與排程保留作業會阻擋後端交接。準備階段會暫停排程准入，而中止的交接則會重新啟用持久化的排程。

Omnitron 0.4.9 也對明確的 `OmnitronBackups.deleteBackup` 作業進行隔離防護。封存檔移除採非同步執行，因此大型檔案的刪除不會中斷 RPC 或心跳訊號。單一封存檔的還原與刪除會依序序列化執行；各自獨立的封存檔之間仍維持獨立。刪除操作僅在其檔案與索引項目皆已移除後才會獲得確認。若發生失敗，請先檢查回報的 ID 再進行重試：檔案可能已經不存在，而索引仍保留未完成的清理狀態。列表查詢絕不會隱含完成該刪除操作。

## Kubernetes {#kubernetes}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 調整 Deployment 的副本規模 |

## 節點（基礎設施機器） {#nodes-infrastructure-machines}

註冊實體機 / 虛擬機以用於機群操作與遠端部署。與 `remote daemons` 不同，節點是指可能執行也可能未執行常駐程式的 SSH 目標。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron node list`（別名 `ls`） | 已註冊的節點與最後觀察到的連線能力。`--json` 會在 `data.nodes` 中傳回完整 ID。 |
| `omnitron node add ...` | 註冊節點（請參閱下方旗標） |
| `omnitron node update <id> ...` | 更新節點 |
| `omnitron node remove <id>`（別名 `rm`） | 移除節點 |
| `omnitron node check [id]` | 連線能力檢查（若省略則檢查所有節點） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 金鑰 |
| `omnitron node reconcile <node>` | 檢查歷史未驗證指標；僅限管理員 |
| `omnitron node alert-drill <node> [--reconnect]` | 從一個已註冊的工作者佇列並驗證[標記測試事件](./observability.md#alert-drill)。需要管理員權限。 |

使用 `omnitron --json node list` 進行機群自動化。每個節點都包含其完整 ID、端點、執行時期、標籤與最新狀態。null 狀態表示控制器尚未有任何觀察結果。相同的指令也適用於較舊的控制器。

剖析原始 node-check 結果的瀏覽器與 CLI 工具，可以從 `@omnitron-dev/omnitron/node-check` 匯入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck` / `OmnitronFinding` 型別。它會將每筆觀察結果分類為 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，因此 SSH 逾時或格式錯誤的輸出絕不會被誤判為 `not-installed` 或 `not-running`。

針對 SSH 金鑰驗證，節點登錄檔會保留檔案參考或加密的私鑰。讀取或編輯節點時，內嵌金鑰會顯示 **Keep stored key**。變更節點的主機、連接埠或 SSH 帳號時，需要明確選擇憑證。現有的內嵌金鑰會在啟動期間移至保存庫。如果保存庫無法使用，會保留原始憑證以供復原，且控制器會回報待處理的遷移。

除非提供 `--restore`，否則 `node reconcile` 為唯讀。它會使用原始時間戳記、數值與正規化標籤，將保留的來源樣本與 PostgreSQL 進行比對。相符的樣本會重複使用；遺失的樣本則會透過 Titan 的持久儲存交易還原。來源僅在該交易認可後才會接受證明。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 預設為 `1`，可接受 `1..2000`；單頁最多包含 256 個項目與 2 MiB。JSON 輸出包含計數、未解決的來源資料列與 `continuation` 物件。請使用 `--after`、`--through` 與 `--epoch` 接續其 `after`、`through` 與 `epoch`。確認失敗後，請重試相同的游標。重複執行已完成的修復不會產生新的樣本。

來源必須支援對帳協定。沒有未驗證項目的較舊節點會以無操作（no-op）回應。對於存在缺口的較舊節點，請準備相容的更新或經審查的維護工作者；此指令不會靜默執行 SSH 程式碼。請參閱[歷史對帳](./cluster.md#reconcile-historical-metric-receipts)。

### `omnitron node add` 旗標 {#omnitron-node-add-flags}

| 旗標 | 必填 | 預設值 |
| ---- | -------- | ------- |
| `--name <name>` | 是 | — |
| `--host <host>` | 是 | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key`（或 `password`） |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | 隱藏的終端機提示，或從管線讀取 |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

使用 `--ssh-secret-stdin` 時，互動式終端機顯示遮罩提示：按下 **Enter** 送出密碼或金鑰密碼片語，按下 **Ctrl+C** 則取消而不變更節點。管線會讀取至 EOF；會移除最後一個 LF/CRLF，並保留空白字元。輸入上限為 64 KiB。密鑰絕不會作為命令列引數傳遞。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

在 `node update` 中，除非 `--ssh-auth` 明確變更驗證方式，否則密鑰屬於該節點已註冊的驗證方式。因此，既有的金鑰驗證節點可接收金鑰密碼片語，而不必重複指定 `--ssh-auth key`。

## Webapp（主控台 UI） {#webapp-console-ui}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron webapp build` | 建置 React + Vite 套件組合 |
| `omnitron webapp start [-f]` | 啟動 Console 並啟用自動啟動；`-f, --force` 會明確取代此執行個體擁有的容器 |
| `omnitron webapp stop` | 停止此執行個體的 Console 並停用自動啟動 |
| `omnitron webapp status` | 讀取容器的狀態與發佈位址 |
| `omnitron webapp open` | 開啟 Console，必要時暫時啟動而不變更自動啟動設定 |

Omnitron 0.4.13 為 CLI 與常駐程式提供單一的 Console 生命週期。啟動會使用提供服務的常駐程式本機管理員 Socket 及其設定的連接埠與發佈原則。狀態檢查與停止會獨立檢查 Docker，因此失敗的後端不會阻止停止其 Console。進行中的已審查執行時期更新會保留 Console 變更，直到其收據達到終止狀態。這些本機生命週期操作使用原生的 macOS/Linux 鎖定機制。

這五個指令皆支援全域 `--json`。建置輸出包含 `distPath` 與 `durationMs`；建置器子程序的輸出會被擷取。啟動會回報觀察到的 `running`、`healthy`、`port`、`url` 與 `autoStart`；停止會回報 `stopped` 與 `autoStart`。`autoStart` 為 null 表示沒有可供更新的已儲存常駐程式設定。開啟會等待系統瀏覽器啟動器，並回報 `browserOpened` 以及是否先啟動了 Console。

生命週期錯誤會區分 `outcome: "not-started"`（例如常駐程式不存在）、`"unknown"`（容器操作失敗且可能已造成部分變更），以及 `"applied"`（Console 動作已完成，但後續步驟（例如開啟系統瀏覽器）失敗）。applied 結果並非回滾。重試前請先檢查 `omnitron --json webapp status`。


## 知識庫（MCP） {#knowledge-base-mcp}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron kb mcp` | 為 AI 助理啟動 MCP stdio 伺服器 |
| `omnitron kb index [--full] [--watch]` | 重新建立知識庫索引 |
| `omnitron kb status` | 知識庫索引健康狀態與統計資訊 |
| `omnitron kb query <question>` | 針對知識庫測試查詢 |

## 結束代碼 {#exit-codes}

| 代碼 | 含義 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般失敗（常駐程式無法連線、授權/RPC 錯誤、設定錯誤、未通過閘門或阻礙項目） |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`、`migrate verify` 檢查碼不符、`cluster status` 上無法使用的 `OmnitronCluster`，或 `stack diagnose` / `release status` 證據不完整 |
| `130` | 由 `Ctrl+C`（`SIGINT`）中斷 |

搭配 `--json` 輸出，這已足以驅動任何 CI 或代理程式管線。

## 實用技巧 {#tips}

- **`omnitron --json status | jq ...`** — 透過管線傳送給 jq 以進行任何可編寫腳本的檢查。
- **`omnitron logs my-app -f --grep error`** — 針對熱門模式縮小追蹤範圍。
- **`omnitron exec my-app users findById '"u_42"'`** — 請注意引數使用了加上引號的 JSON 字串。
- **在 `up` 之前先執行 `omnitron status`** — 檢查已在執行的項目可避免意外重複啟動。
- **在代理程式工作流程中使用 `omnitron --json`** — 絕不要剖析樣式化輸出；該格式並不穩定。

## 發行版本 {#releases}

`omnitron release` 會從專案與執行時期提交建置並驗證產物。請參閱[發行版本與驗證](./releases.md)，以了解建置、證明、產物儲存庫傳輸與保留指令。

使用 `omnitron release status <project>` 查看目前的堆疊狀態、節點可連線性與應用程式數量，以及它們最後記錄的部署。`--json` 會包含相同的證據。結束代碼 `2` 表示不完整的回應，包含未回報的目前發行版本識別；絕不能將其視為「尚未部署任何內容」。`release list` 與 `show` 描述的是控制器產物與稽核歷史記錄，而非宣稱這些產物目前正在執行中。

`omnitron release status <project> --inspect-installed` 會對每個堆疊保留的封存檔、引導程式與回報的框架建置新增明確的唯讀檢查。它不會重新啟動應用程式或變更其啟動證據。封存檔 SHA-256 與位元組數會識別每個相符的目錄發行版本；修改、模糊比對與無法使用的節點後端皆會保持可見。JSON 會將這些結果保留在 `installed` 中，與已驗證的啟動收據及稽核歷史記錄分開。相符的引導程式僅為部分檢查，並非所有已安裝或已載入程式碼的證明。此操作可供檢視者使用，並受節點、封存檔與時間限制約束。

## 其他維運指令 {#additional-operational-commands}

| 指令 | 行為與重要選項 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在遠端堆疊上執行專案的帳號工具。`--username` 會建立帳號並將產生的密碼儲存至保險庫；`--show` 與 `--census` 用於檢視該帳號。`--remove` 需要指定帳號 ID。角色模型與工具實作由專案提供。 |
| `omnitron stack maintenance <project> <stack> [action]` | 預設讀取閘道維護鎖定。`on --minutes 15` 會設定有時限的鎖定；`off` 則解除鎖定。若要執行經審核的使用者配對維護動作 `review`、`hold`、`verify` 與 `release`，請搭配 `--json` 傳入 `--user-hold <hex>`（不可同時使用 `--minutes`）。 |
| `omnitron remote restart <alias> <app>` | 在已註冊的遠端常駐程式上重新啟動指定的應用程式。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器帳號下納入已封裝的 Linux 建置。相同的匯入會重複使用不可變的目錄項目。 |
| `omnitron fleet rollout builds` | 列出目錄的提交、架構、Node 版本與摘要。支援 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 儲存批次並開始資格驗證。`--stage` 會分發相符的目錄建置。`--apply` 會在所有節點通過資格驗證後提交計畫。`--wait` 會追蹤資格驗證或啟用進度。使用 `--request-id <uuid>` 進行冪等提交。 |
| `omnitron fleet rollout apply <id>` | 依照計畫順序啟動經審核的受管後端更新。 |
| `omnitron fleet rollout status [id]` | 讀取已儲存的計畫（包含 `Selection revision at preflight <N>` / `preflightSelectionRevision`）以及每台伺服器的結果。使用 `--wait` 追蹤狀態。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 根據目前的節點證據檢查不確定的結果（針對較新的已封裝提交進行協調時，請使用 `--superseded-by`）。 |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|delivery-import\|delivery\|delivery-recipient\|inspect-stage-fence\|recover-stage-fence` | 已註冊 Linux 系統交付、接收端准入與被動暫存隔離區（stage-fence）復原指令。請參閱 [Linux 系統交付](./cluster.md#linux-system-delivery)。 |
| `omnitron fleet rollout user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Linux 使用者管理員配對交付、計畫繫結與單次使用常駐程式交接指令。請參閱 [Linux 系統交付](./cluster.md#linux-system-delivery)。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | 在遠端節點或本機（`--local`）跨版本保留不可變靜態資產集區。請參閱[不可變靜態資產集區](./releases.md#immutable-static-asset-pools)。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | 用於舊版基礎設施繫結雙邊 Ed25519 + X25519 核准的本機 Unix Socket 託管人工作流程。請參閱[保留的基礎設施繫結](./infrastructure.md#retained-infrastructure-bindings)。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | 檢視本機已安裝的 Agent Studio 提供者 CLI 與配接器就緒狀態。 |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | 將本機訂閱配接器連線至專案工作區或規劃室。請參閱 [Agent Studio](./studio.md)。 |
| `omnitron fleet upgrade [nodes...]` | 在已註冊節點上建置並安裝 Omnitron。請先使用 `--dry-run` 測試；`--keep` 用於控制保留的版本數量。若工作樹有未提交的變更，則需要使用 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 產生保險庫密鑰而不印出其值。`--bytes` 接受 16–1024，預設為 32；`--encoding` 接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在保險庫金鑰之間複製值而不印出內容。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 產生配對的 RPC 密碼與 bitcoind 驗證值。需要 `--user-key` 與 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 檢視遠端主機服務而不做任何變更。可重複使用的選取器選項：`--unit`、`--path`、`--snap`、`--config`。憑證設定金鑰將會被拒絕。 |
| `omnitron audit` | 列出控制平面變更，最新者優先。可使用 `--action`、`--resource`、`--actor` 與 `--before` 篩選。使用 `--before-id <entry-id>` 繼續翻頁；請勿同時使用這兩個游標選項。`--limit` 接受 1–500，預設為 50。 |

帳號清理模式屬於專案工具的範疇：`--leftovers` 會執行清查，`--leftovers rehearse` 會在已復原的交易中預覽移除結果，而 `--leftovers apply` 則會要求提交移除作業。在套用清理之前，請先檢視清查結果與專案政策。

機群計畫收據會公開每個目標的 `backupOperations`。在套用計畫之前，CLI 與 Console 會顯示其 ID、修訂版本與資源。已完成的封存仍可繼續使用。已結束的嘗試無需取消；已變更或新增的使用中嘗試則需要重新審核。自動復原不具備取消規劃之後才啟動的備份之權限。

## 機群復原與主機輸入流量 {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 會要求所選節點從收據復原套件組（bundle）的啟用狀態。請使用相關操作所產生的收據；復原並非全新發行，也不是用來部署任意檔案的指令。

`omnitron infra ingress` 會獨立於應用程式堆疊之外管理主機擁有的輸入流量（ingress）。由資訊清單驅動的操作會使用 `expectedGeneration` 進行比較並交換（compare-and-swap）檢查，因此過時的計畫無法覆寫較新的擁有者狀態：

- `omnitron --json infra ingress configure <host.json>` — 一次性不可變主機 Proxy 設定
- `omnitron --json infra ingress status` — 讀取已設定與觀察到的世代、`ownerRevisions` 與 `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — 唯讀准入檢查（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不可變暫存與實際 `nginx -t` 驗證（`nativeConfigValidated: true`，並回傳 `ownerRevision`）
- `omnitron --json infra ingress apply <manifest.json>` — 不可分割的符號連結發布與回環確認（支援 `preparedOwnerRevision` 與初始舊版 `takeover`）
- `omnitron --json infra ingress remove <manifest.json>` — 移除單一 `(project, stack, app)` 擁有者
- `omnitron --json infra ingress restore <manifest.json>` — 使用 `fromGeneration`、`expectedGeneration` 與 `expectedOwnerRevision` 復原單一擁有者
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 在其他租戶加入之前，復原初始序號為 1 的舊版來源接管
- `omnitron --json infra ingress recover` — 協調中斷的發布或接管日誌

關於資訊清單結構描述與接管前置條件，請參閱[主機擁有的公開輸入流量](./infrastructure.md#host-owned-public-ingress)。

若要設定受控維護時段，請保留擁有者的網域、TLS 與保留連接埠，並為每個路由的 location 使用 `[{ "path": "/", "deny": 503 }]`。請在變更其服務或靜態掛載之前先進行驗證與套用。HTTPS 會回傳 `503`、`Retry-After: 60` 與 `Cache-Control: no-store`；其他擁有者則保留各自的路由。請保留前一個世代與維護擁有者修訂版本以供 `infra ingress restore` 使用。請僅在私有就緒檢查通過後才重新開放流量。復原輸入流量只會變更路由，不會影響應用程式處理程序或資料。維護狀態在常駐程式重新啟動後仍會持續保留，直到明確執行發布或復原為止。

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

關於密碼輸入、帳號分頁與不可分割的角色變更，請參閱 [Console 存取](./access.md)。關於獨立驗證的主機釘選、工作階段擁有權與 `Ctrl+]` 斷線，請參閱 [SSH 工作區](./terminal.md)。

| 指令 | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在離線佈建主機上簽署經審核的註冊資料。提供 `--key-file` 與 `--output` 以寫入公開簽署的註冊資料。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 來自執行中常駐程式的有效 RPC 權限 |
| `omnitron access users` | 附帶接續游標的安全帳號目錄 |
| `omnitron access create` | 建立帳號，並從隱藏提示或 stdin 讀取密碼 |
| `omnitron access role` | 比較並交換（compare-and-swap）角色變更與工作階段撤銷 |
| `omnitron access revoke` | 撤銷帳號的工作階段 |
| `omnitron node ssh-key` | 檢視或明確信任主機指紋 |
| `omnitron node ssh` | 透過 Xec 的互動式 Shell |
| `omnitron terminal list` | 列出此呼叫端擁有的工作階段 |
| `omnitron terminal close` | 關閉擁有的終端機 |

## 檔案工作區 {#file-workspace}

`omnitron files` 共用經過稽核的 Console 檔案服務。指令包含 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 與 `upload-abort`。所有指令皆支援 `--json`；經檢查的變更操作會使用觀察到的 `--version`。針對單一目錄，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 可明確選擇封存檔或還原後的資料夾；`archive-formats --node <source> --to-node <destination>` 會探測節點配對。關於旗標、範例、擁有權、限制與復原，請參閱[檔案工作區](./files.md)。

堆疊停止/狀態 JSON 包含具備每個節點確認狀態的永續性 `stopOperation`。遺失的回覆視為未確認，在每個必要節點皆確認停止之前，CLI 會以失敗狀態結束。關於重試、現有配置繫結與升級前置條件，請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md) — 各元件的功能說明
- [常駐程式](./daemon.md) — `up` / `down` 的實際執行內容
- [服務參考](./services-reference.md) — 每個 CLI 指令所對應的 RPC 介面
- [Console](./console.md) — 對應的圖形化介面
