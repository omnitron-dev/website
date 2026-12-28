---
sidebar_position: 3
id: "zh-tw/omnitron/cli"
slug: "/zh-tw/docs/omnitron/cli"
title: "CLI 參考"
description: "依任務查詢命令、檢視審查所授權的內容，並找到對應的操作員指南。"
locale: "zh-tw"
canonicalId: "omnitron/cli"
canonicalSha256: "01331071f3733e12"
---

# CLI 參考 {#cli-reference}

`omnitron <command>` 是單一執行檔。管理命令會透過 `~/.omnitron/daemon.sock` 使用 Netron RPC。本機建置、設定與遷移命令會在 CLI 行程中執行；應用程式遷移可在沒有執行中守護行程的情況下執行。

使用 `omnitron <group> <command> --help` 檢查您安裝環境中的選項。本頁遵循 [API 索引中的原始碼修訂版](../reference/api-index.mdx)。部分命令需要比已發布套件更新的控制器。

## 檢查執行中的節點 {#check-a-running-node}

先從唯讀檢查開始。請將 `edge` 替換為清單中的名稱。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 您想知道什麼 | 該看哪裡 |
| --- | --- |
| 哪份程式碼發出了請求？ | 即使是遠端請求，CLI 版本仍屬於執行該命令的機器。 |
| 整個節點是否都已更新？ | 比較每個 backend、owner 與 guardian 列中的套件與 Git 提交紀錄。後端交接可能會讓其他角色留在較早的建置版本。 |
| 觀測結果是否為最新狀態？ | 在解讀行程狀態前，請先檢查 **Owner RPC**、觀測經過時間與 owner epoch。 |
| 為什麼執行中的應用程式沒有 PID？ | 一個群組可能包含多個行程。請展開終端機並閱讀縮排的行程列，查看其名稱、狀態與 PID。破折號表示該列未提供 PID。 |
| 應用程式是否已準備好處理請求？ | 使用 `omnitron stack status <project> <stack>` 確認健康狀況與版本發布狀態。處於上線狀態的行程仍可能在等待相依項目。 |

較舊的對等節點可能會省略版本或子行程。請將 `not reported` 視為缺乏證據。若要進行自動化處理，請請求 `omnitron --json remote status edge` 並檢查回傳的角色與應用程式世代。

## 檢查單一堆疊 {#inspect-one-stack}

選擇一個問題並輸入來自 `omnitron stack list` 的名稱。此建置器僅會格式化唯讀命令。名稱只會保留在您的瀏覽器中。請自行對目標控制器執行產生的命令。

<StackInspection hydrate="visible" locale="zh-tw" />

例如，先取得快照，然後等待同一批行程出現兩次健康的觀測結果。請將 `reports` 與 `dev` 改為您的專案與堆疊。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**為什麼要等待兩次？** 在兩次觀測之間，替代行程可能會上線。CLI 會檢查每個行程的世代、PID 與重新啟動次數，以及版本發布、啟動與基礎設施證據。若識別資訊發生變更，就會重新開始一對新的觀測。逾時則不會對堆疊做任何變動。

若缺少先決條件，請在決定啟動前先[檢查規劃的變更](#stack-management)。若是遠端傳輸，請將該操作與[部署紀錄](#trace-a-deployment)進行比對。您也可以在[主控台中檢查相同範圍](./console.md#workspace-and-stack-scope)。

## 全域選項 {#global-options}

| 選項 / 環境變數 | 效果 |
| --- | --- |
| `--json` / `OMNITRON_OUTPUT=json` | 機器可讀的 JSON；停用旋轉指示器與樣式 |
| `--version` | 印出 CLI 版本 |
| `--help` | 個別命令的說明 |

支援 `--json` 的命令會在 stdout 上回傳單一 `{ "ok": true, "data": ... }` 結果；錯誤則會透過 stderr 使用 `{ "ok": false, "error": ... }`。機器輸出是一項明確的動作契約。不支援的命令會**在載入或執行其動作之前**拒絕該旗標，以結束代碼 `2`、代碼 `JSON_OUTPUT_UNSUPPORTED` 與 `outcome: "not-started"` 結束；它們不會先執行操作才回報輸出問題。這也適用於 `OMNITRON_OUTPUT=json`、巢狀命令與別名。

已宣告支援 JSON 的命令若未回傳結果便結束，會回報 `JSON_OUTPUT_CONTRACT_VIOLATION` 與 `outcome: "unknown"`。其操作可能已完成：請在重試前檢查狀態。有限命令會在結束前驗證其輸出並排空 stdout 與 stderr，因此在透過管線傳送至另一個行程時，大型日誌匯出仍能保持完整。請同時檢查 JSON 結果與結束狀態。

## 命令索引 {#command-index}

| 群組 | 命令 |
| ----- | -------- |
| **守護行程生命週期** | `up`, `down`, `ping`, `kill` |
| **後端安裝與替換** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **本機執行時期更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **作業系統監管** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **控制器建置與版本發布** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **版本發布准入** | `stack check-release <project> <stack> <id>` |
| **開發 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **專案** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **拓撲** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **堆疊** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **應用程式生命週期與監看** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **資訊與系統** | `list`（別名 `ls`）, `status`, `config`, `init`, `system`, `audit` |
| **監控** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **擴展** | `scale` |
| **診斷** | `doctor`, `inspect`, `exec`, `env` |
| **資料庫結構描述** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **遠端** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **機群** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [Linux 系統交付](./cluster.md#linux-system-delivery), [閘道預備](./releases.md#prepare-gateway) |
| **叢集** | `cluster status`, `cluster step-down` |
| **密鑰** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth` |
| **部署** | `deploy [project]`, `deploy build` |
| **基礎設施與入口** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **管線** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **備份** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **節點** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **存取與檔案** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH 與 Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知識庫** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓撲工作區 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 會在不啟動應用程式的情況下，明確地於私密 SQLite 中擷取啟動相依性宣告。它需要管理員權限，會使用受限的獨立讀取行程，並在保留最後一次成功中繼資料的同時回傳個別應用程式的失敗訊息。檢視者仍可讀取圖表。在重建應用程式或相依項目後請重新整理；並使用 `project topology` 或 `topology show` 檢查來源/擷取時間與涵蓋範圍警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 來讀取獨立擁有之本機堆疊已準備候選版本的宣告。管理員可以在前一版本仍執行時進行擷取。請參閱[本機版本發布準備](./releases.md#pin-a-local-stack)。

`omnitron topology show <project> <stack>` 會讀取已設定、預期與觀測到的配置。`export` 會寫出可攜式 JSON；`draft <project> <stack> <file>` 會儲存受修訂版本保護的草稿；`plan` 會驗證它；`apply <project> <stack> <plan-id>` 則會接受該目標。接受不會變更可執行設定，也不會執行遷移。請參閱[拓撲審查、權限與限制](./topology.md)。

## 資料庫遷移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 預設使用 `omnitron.migrations.ts`。`--config` 用於選擇設定；`--daemon` 會明確選擇守護行程資料庫。`up --dry-run` 會進行預覽，`up --to NAME` 會選擇前綴，而 `down --steps N` 會復原後綴。當完整性未知或不符時，`verify` 會以結束代碼 2 結束。直接執行 `up` 與 `down` 需要獨立安裝環境。若為叢集化控制器的結構描述變更，請使用經過審查的後端結構描述工作流程。請參閱[遷移設定與復原](./migrations.md)。

## 後端替換 {#backend-replacement}

`backend status --json` 會回報執行中的背景程式（daemon）是否支援常駐執行模式。`backend upgrade <sealed-dist> --check` 會驗證候選版本與回滾構件；若未加上 `--check`，則僅會替換處於常駐模式的後端。`backend abort <checkpoint>` 會在除役前取消準備作業；`backend recover <checkpoint>` 會拒絕搶佔無關的線上後端，但當啟動選擇的發佈作業中斷時，它可以協調並切換至已驗證的繼任版本。當公開後端 API 無法使用時，可傳入 `--check`（`omnitron --json backend recover <checkpoint> --check`）以對中斷的啟用作業進行唯讀檢查；`--check` 絕不會授予控制權、寫入收據或啟動後端。對於受管的 macOS 使用者安裝環境，若其還原的已準備來源曾發佈就緒憑證（ready certificate），隨後卻在 `unconfirmed` 保留狀態下結束，請執行 `omnitron --json backend recover --certified-source --check` 檢查該認證紀錄，並執行 `omnitron --json backend recover --certified-source --review <sha256>` 來授權同版本繼續執行，且不可將其與檢查點引數或其他復原旗標混用。同時傳入 `--review` 與位置檢查點引數會遭到拒絕，以防止檢查作業意外觸發復原程序。

`omnitron backend install <sealed-runtime>` 會將已驗證的發行版本複製到永久儲存空間而不立即啟用。`omnitron backend installation --json` 會回報其啟動選擇與未完成的啟用作業。`omnitron backend select <sha256>` 僅能在後端與執行擁有者（execution owner）皆已停止時選擇已安裝的發行版本。執行中的安裝環境請使用 `backend upgrade`；它會在確認就緒後提交選擇，並保留回滾版本。穩定的啟動器路徑為 `$OMNITRON_HOME/runtime/bin/omnitron`。

啟動器會跟隨所選的 CLI，同時保留獨立的管理啟動引導程式（management bootstrap）以供復原使用。若先前的更新使啟動器停留在較舊的發行版本，請使用目前的 CLI 執行 `omnitron backend launcher --json`。此指令會在安裝鎖定下驗證所選的已安裝執行時期，並以原子方式重新整理啟動器。它不會選擇不同的後端，也不會重新啟動服務或應用程式，且若存在未完成的啟用作業將會拒絕執行。一般的說明（help）與版本查詢呼叫只會讀取私有選擇設定，而不會重複進行完整的後端構件准入檢查；但後端啟動與轉換仍會驗證完整的密封執行時期（sealed runtime）。

在排程擁有者重新啟動之前，請先安裝候選版本，再針對該執行個體執行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check
```

執行結果會標明目前版本、擬議發行版本以及遷移範圍。您可以在應用程式保持線上狀態時執行此檢查。實際執行選擇時，會在後端與擁有者停止後，於安裝鎖定下再次重複這些檢查。停用叢集協調機制的獨立受監管工作節點（worker）會比對兩個發行版本中完整的 SQLite 遷移登錄檔。控制器、已註冊的工作節點，以及未證明具備受管角色的安裝環境，則會比對兩份登錄檔。工作節點遷移若有變更，便需要另行進行資料轉換。成功的冷選擇（cold-selection）檢查並不足以證明與線上擁有者相容；請使用 `backend upgrade --check` 來進行該項判斷。

熱後端審查（Warm backend review）要求控制器與守護程式（guardian）上皆具備 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 會回報經審查的控制器、組態摘要（configuration digest）與確切的備份嘗試紀錄。套用時僅能透過其日誌修訂版（journal revisions）取消這些受擁有的嘗試紀錄。候選版本在除役前仍會驗證凍結的檢查點；審查本身不會發佈復原憑證。未知結果與新的備份嘗試將會阻擋此次轉換。獨立的升級指令會在該次執行中取得全新的准入許可；單獨執行 `--check` 僅為檢查，並非持久性的核准。Fleet 與 local-sync 計畫則會在多次呼叫之間保留其經審查的授權。

對於支援的獨立服務，`omnitron backend guardian prepare <sealed-runtime>` 會記錄一份私有的轉換計畫。`omnitron backend guardian apply <plan>` 會在保留執行擁有者與應用程式行程的情況下套用或繼續執行該計畫，並在更新後的守護程式下還原既有的後端發行版本。

`omnitron backend schema prepare <sealed-runtime>` 會讀取主資料庫，並為經過明確審查的相容新增項目儲存計畫。`omnitron backend schema apply <plan>` 會在共用遷移鎖定下套用或繼續執行該計畫。回滾之後，`prepare <sealed-runtime> --from-plan <applied-plan>` 會透過檢查原始執行時期與確切的資料庫歷史紀錄，將同一份已套用的擴充綁定至修正後的候選版本。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 在其兩個密封發行版本之間進行升級或回滾時，必須使用該份確切的已套用計畫。舊版橋接器（legacy bridges）、已變更的定義、外部資料庫以及本機節點結構（schema）轉換都會遭到拒絕。

**自 Omnitron 0.4.13 起：** 在已完成主資料庫擴充套用後，`backend select <installed-sha256> --schema-plan <applied-plan>` 可准許冷選擇作業。它會檢查私有發佈收據、原始密封發行版本、實際資料庫以及完整的遷移歷史紀錄。後續的候選版本必須與該計畫目標具備完全相同的 master 與 node 遷移樹。此指令僅會檢查資料庫；既不會套用遷移，也不會核准新的擴充。實際執行選擇時仍需要後端與擁有者處於停止狀態。`--check` 亦會執行一般的基礎設施審查，且若仍有其他操作未解決，可能會拒絕執行。

請使用候選版本的 CLI 執行 `backend upgrade --check`。它會在進行排空（draining）或委派前檢查擁有者所宣告的生命週期合約；若擁有者不相容，則需要進行計畫性的擁有者轉換。當後端回報相關資訊時，`backend status --json` 會包含 `execution.ownerCapabilities`。

### 在執行擁有者當機後復原 {#recover-after-an-execution-owner-crash}

擁有者非正常結束可能會留下仍在執行的應用程式行程。新的擁有者無法接管其原生行程控制代碼（process handles），而一般啟動流程也會拒絕同一開機週期內的非正常結束收據。在停止存活的應用程式之前，請先保留當機證據，並準備特定節點的排空與回滾計畫。

在使用 launchd 的 macOS 或使用 systemd 系統服務的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 會密封一份私有復原計畫。請將所有記錄到的當機前應用程式、工作節點與後代行程 PID（包含非 Node 行程）以逗號分隔清單傳入。該計畫會綁定行程生命週期、主機開機階段、已設定的服務、控制器日誌以及非正常結束的擁有者收據。Linux 亦會記錄已設定的 cgroup；macOS 則會記錄 launchd 網域、原生開機工作階段（boot session）、觀測到的後代行程及其保留的行程群組。此指令僅會寫入私有的計畫與密封紀錄；不會開啟 SQLite、停止服務或向應用程式發送訊號。已變更或舊版未密封的計畫都需要重新準備。

在完成另行核准的排空作業後，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 會要求舊的擁有者身分皆已終止、兩項已設定的服務均已停止、觀測到的擁有權群組為空、所有記錄的生命週期皆已結束，且核心（kernel）中已不存在執行 socket。若出現未知或不完整的觀測結果，或組態、日誌、開機工作階段與計畫有所變更，皆會拒絕復原。僅可移除已證實為過時（stale）的擁有者 socket。原始的非正常結束收據會被封存，絕不會被修改為宣稱正常關機。

在 macOS 上，此項驗證涵蓋傳入的身分、觀測到的後代行程以及保留的行程群組。一般 launchd 使用者環境沒有等同於 cgroup 的隔離機制：若某個行程早已脫離並重新指派父行程（reparented），且從未在該群組中被記錄，便無法可靠地被發現。請納入獨立記錄的後代行程並稽核排空過程；切勿將行程名稱搜尋結果為空視為有效證據。原生的 `ps`、`launchctl`、`sysctl` 與 `lsof` 觀測作業皆必須成功完成。

macOS 開機圍欄（boot fence）使用 `kern.bootsessionuuid`，並與行程生命週期檢查共用。舊式的 `kern.boottime` 文字在同一個核心持續運行期間可能會發生飄移；時間戳記變更絕不能證明系統已重新開機。即使舊版髒收據（dirty legacy receipt）的文字有所不同，仍需要進行明確的協調復原。新的計畫會綁定目前的 UUID，同時保留完整的原始收據及其雜湊值。基於開機時間文字的舊計畫必須重新準備。真正正常關機的舊版收據仍符合一般啟動資格。只要其 PID 仍在執行中，舊版或格式錯誤的日誌寫入器身分便會維持在未確認狀態；診斷訊息會說明此不確定性，且僅在確定原生行程已終止後才會繼續進行復原。

在啟動應用程式之前，相容的替換擁有者會在核心鎖定下消耗該確認紀錄一次。Linux 使用 `flock`；macOS 則使用其原生的 `lockf`。在輔助程式結束後，Node 仍會保留該已鎖定的檔案描述子；行程終止時會釋放鎖定，而無須刪除鎖定檔案或依賴過時的 PID。持久性的消耗紀錄亦可在最終確認發佈失敗時防止重播（replay）。這些私有紀錄可防範意外的競爭條件（races）與中斷的復原作業；但並非針對具備相同檔案系統 UID 之其他行程的安全證明。

若啟動失敗，必須重新準備計畫並取得新的原生證據。若想還原至不具備此復原合約的舊版執行時期，則必須先由替換版本完成一次真正乾淨的關機後才可進行。請勿在發生另一次擁有者當機後承諾可無條件回滾至舊版二進位檔。目前尚未實作孤兒行程的自動接管機制。

請參閱[需求、首次轉換與復原](./backend-handoff.md)。

## 本機執行時期更新 {#local-runtime-updates}

`omnitron runtime` 負責原生構件驗證。`omnitron runtime update` 則負責本機監管、Console 與已記錄堆疊的受審查轉換。

| 指令 | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不執行候選版本的情況下，驗證封裝的檔案、連結、可執行位元與主機相容性 |
| `omnitron runtime update prepare <runtime>` | 安裝已驗證的候選版本，並記錄目前的安裝項目、堆疊選擇、基礎設施與復原計畫 |
| `omnitron runtime update apply <digest>` | 重新檢查並套用該確切的 SHA-256 計畫一次 |
| `omnitron runtime update status [digest]` | 離線讀取持久化的回執。若提供摘要，也會一併檢查已安裝的候選版本。 |
| `omnitron runtime update reconcile <digest>` | 在不停止、啟動或重播操作的情況下，接受已完整觀測到正在提供服務的候選版本 |
| `omnitron runtime update recover <digest>` | 在關機前釋放中斷的准入控制，或在程序轉換後還原並檢查先前的安裝 |
| `omnitron runtime update reserve <directory>` | 在建置前將暫存建置工作區註冊到本機清理鎖定下 |
| `omnitron runtime update discard <directory>` | 在不再需要時釋放並移除已註冊的暫存建置工作區 |

設定 `OMNITRON_UPDATE_PROGRESS=1`，即可在執行 `omnitron --json runtime update` 期間，於 stderr 輸出以換行分隔的進度事件。對於乾淨的 Omnitron 簽出目錄中未變更的開發範圍，可使用 `pnpm exec xec update local-auto --status` 檢查目前的回執，並使用 `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` 透過 `local-sync` 預覽或套用下一個合格的提交（commit）。

若要查看本機更新期間的進度，請執行 `omnitron runtime update status`。
代理程式可使用 `omnitron --json runtime update status --journal`，即使在守護行程停止或候選版本無法使用時也能讀取回執。
`receipt.phaseEnteredAt` 會記錄更新程式首次進入各個階段的時間。
若要取得已驗證的可執行檔路徑，請執行 `omnitron --json runtime update status <digest>`。

從乾淨的 Omnitron 簽出目錄執行 Xec 以準備更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在套用前，請先檢視傳回的範圍、就緒條件與復原限制。`pnpm exec xec update local-sync --review <digest>` 會執行轉換，且可能會重新啟動列出的應用程式。若遇到回應中斷，請檢查 `pnpm exec xec update local-sync --status`；切勿重複執行狀態不明的操作。若候選版本已經在提供經審查的狀態服務，請使用 `pnpm exec xec update local-sync --review <digest> --reconcile`。還原請使用 `pnpm exec xec update local-sync --review <digest> --rollback`。快取目錄必須為目前使用者私人擁有。對於相同的提交與原生 Node 產生器，Xec 會重複使用已驗證的執行時期；若簽出內容有變更，則需要重新準備。在開發簽出目錄中，它也會探索符合該確切提交、平台、架構與 Node 版本的已完成本機發行建置。位元組會在使用前於本機驗證，無需再次建置、複製封存檔或向 CI 提出請求。若選取的構件無效，驗證將會失敗，而不會靜默退回使用其他建置。準備作業不會啟用該執行時期。

**自 Omnitron 0.4.13 起：**主機準備作業會保留其已驗證目標的程序本機檔案系統證明。重複使用時會檢查每個項目的識別身分、權限、擁有權與變更時間，而無需重新讀取相同內容。任何變更的檔案、連結或資訊清單（manifest）都會使該證明失效；還原舊的位元組也無法使其恢復有效。新的程序或不同的複本會獨立進行驗證。序列化的路徑與 SHA-256 絕不會構成跳過驗證的授權。

封裝作業最多會同時複製四個獨立套件。安裝作業最多會同時將 16 個一般檔案排清寫入（flush），並在子系項目之後再排清目錄。每個階段都會等待其已准入的 I/O 完成後才傳回失敗，且安裝只會在驗證與持久性皆成功後才會發佈。這些上限可在不改變備份、即時狀態或回復准入控制的前提下減少循序作業。

在包含 `1ffcb13c` 的 Omnitron 儲存庫建置中，`local-stage` 會在封裝的執行時期安裝完成後立即傳回安裝回執。`local-sync` 會傳回已準備的計畫以供審查。暫存建置目錄會由獨立的程序回收。檢查清理狀態時，請維持相同的 `OMNITRON_DEV_CACHE`。

執行 `pnpm exec xec update local-cleanup --status` 可查看每個已註冊的工作區、其上次移除嘗試與任何錯誤。中斷之後，請執行 `pnpm exec xec update local-cleanup` 以恢復作業。工作程式會在移除前檢查目錄識別身分與建置鎖定。在整個清理過程中，已安裝的執行時期與更新回執皆會維持可用。

準備作業對執行中的工作而言是唯讀的。其計畫會明確列出套用更新時可能會取消的本機擁有之備份嘗試。還原作業、結果不明的操作以及未確認本機擁有權的操作仍會阻擋准入；這些項目絕不會被視為成功取消。

在最終驗證期間，已準備應用程式的健康狀態會持續作為驗收下限。執行 `apply` 時，若健康狀態惡化，系統會在准入或程序變更前予以拒絕；經審查的計畫不會被替換為較弱的基準。單純的健康狀態改善仍會保留原有的摘要。其他變更（包括應用程式世代、組態、角色與基礎設施）仍須通過既有的檢查。這並不代表工作程式輪替會與先前的計畫相容。請參閱[實作與啟用邊界](./backend-handoff.md#choose-the-update-mechanism)。

私人重新啟動快照會保留其完整的完整性摘要。比較其重新啟動意圖時僅排除專案的 `loadedAt` 時間戳記，因此重新載入相同的定義不會使計畫失效。組態、啟動順序、環境、發行版本選擇以及擁有者／清單（inventory）識別身分仍會維持繫結。

最終驗收會在單一 15 分鐘的期限內，觀測角色、應用程式、健康狀態、來源監看（source watches）、保留的啟動定義、Console 與原生容器。明確處於擱置中的啟動或就緒觀測可在該時間預算內完成。若意圖已變更或屬於外部擁有權，系統會立即拒絕。讀取遺失或觀測逾時會記錄 `recovery-required`，而不會自動汰除可能健康的候選版本。請檢查回執並協調完整的服務狀態，或請求復原；這兩項操作皆不會重複執行狀態不明的啟動。

使用 `af43c7e3` 建置的 CLI 會在 `details.timeoutMs` 中回報逾時的時間預算。當子系統提供擱置中的觀測時，`details.lastObservation` 會標明其階段、原因與任何回報的 PID。當您離線檢查更新時，相同的原因也會出現在 `receipt.error` 中。`console` 觀測可識別擱置中的 Console 發佈；`applications` 觀測則可指出正在等待新程序世代的應用程式名稱。

套用經審查的摘要時，首先會記錄 `draining`。在包含 `d52ccdde` 的建置中，帶有 `consolePublication` 的計畫會在目前的 Console 與應用程式仍在提供服務時，先行配置新的 nginx 容器。其原生 ID、連接埠、組態與掛載的建置必須與計畫相符。回執會在 `consoleAllocation.target` 中記錄配置開始與完成的時間。一旦舊的 Console 釋放其位址，控制器便會啟動該同一個容器，並透過 HTTP 讀取其建置戳記。遺失的 Docker 回應會依據已記錄的 ID 進行協調。

在執行 `d52ccdde` 的 macOS 執行個體上，launchd 可能會在原始 nginx 容器仍佔有 Console 名稱與連接埠時就完成停止服務。在此情況下，更新會回報 `The canonical Console belongs to another allocation` 並暫停應用程式啟動。在此建置上，相同的錯誤也可能阻擋復原。在排程由操作人員協助的復原前，請先檢查 `plan.consolePublication.containerId` 中的原始 ID、配置回執以及透過 HTTP 提供服務的建置。在確立提供服務的識別身分前，請保留現有容器及其組態。

使用 `d1068168` 建置的協調器會在受監管關機後，驗證哪個容器持有公開名稱。它會在啟動選定的控制器前，依其完整的 Docker ID 釋放經審查的前代容器。若 Docker 遺失回應，復原作業會使用相同的汰除回執觀測該 ID。若公開名稱上存在不同的容器，則會阻擋該操作。重新檢查已就緒的配置時，會保留其最初就緒的時間。

准入時，控制器會暫停新的備份，並可取消計畫中所列尚未完成的嘗試。已完成的嘗試僅會被觀測而不會重播。接著控制器在停止任何程序前，會要求新的復原憑證以及未變更的重新啟動意圖。新的備份嘗試或已變更的作用中修訂版本都需要重新審查。提供服務的控制器會宣告 `runtimeRestartAdmissionProtocol: 1` 作為此准入合約。

此暫停狀態可在後端替換後繼續維持：新的控制器會在還原排程與准入備份效果前，先讀取相同的原生更新回執。在 `accepted`、`rolled-back` 或 `aborted` 寫入持久化後，即使 CLI 回應遺失，已儲存的排程仍會恢復執行。在維持暫停期間，單一限定範圍的觀測器會在一秒後重新檢查回執。它絕不會清除未知的備份宣告，也不會改寫操作人員的排程。`omnitron backup schedules` 會回報此暫停狀態；其 JSON 的 `admission` 欄位包含更新摘要／階段，或在證據遺失或無效時包含 `unconfirmed` 原因。

若准入在關機前失敗，更新會釋放其自身的暫停並記錄 `aborted`；應用程式會繼續執行而不會進行回復重新啟動。遺失釋放確認會使回執維持在 `draining`。復原該階段只會釋放同一計畫的准入，而不會停止或還原應用程式。`omnitron backend status` 會持續回報所有活動與復原阻擋項目。

除非每個堆疊都已具備確切且已儲存的基礎設施保留審查，否則回復後端也必須支援經審查的堆疊啟動。安裝新的候選版本並不會為先前的執行時期新增此能力。對於較舊的安裝，請先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 檢查僅限後端的轉換。在審查並啟用該轉換後，再次準備 `local-sync`。僅限後端的步驟會保留擁有者與應用程式；後續的本機計畫則涵蓋其重新啟動，並保留已升級的後端以供擁有者回復使用。有關其範圍與復原合約，請參閱[後端交接](./backend-handoff.md)。

程式化驗證器會從 `@omnitron-dev/omnitron/runtime-artifact` 匯入 `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest` 或 `runtimeDigestRecord`。`inspectRuntimeArtifact` 會為已驗證的檔案系統快照（`RuntimeArtifact`）傳回 `assertUnchanged()` 檢查。已變更的快照會使該證明失效；它並非執行或啟用的持久授權。

## 追蹤部署 {#trace-a-deployment}

開啟 **Projects → Deployments** 並選取目標堆疊。將發行版本 ID 與接收端對應至您正在追蹤的操作。完成的傳輸僅確認已送達。在關閉視窗前，請檢查啟動狀態與每個世代的健康狀況。

| 階段 | 命令與證據 |
| --- | --- |
| 建置 | `omnitron release plan-build <project> <stack>` 會為選定的簽發者以及釘選的專案與框架提交寫入 Pipeline 定義。在儲存前請先檢視其輸出檔案。 |
| 檢查 | `omnitron pipeline show <id>` 會讀取已儲存的定義，包含環境變數值。請妥善保密該輸出內容。使用 `omnitron pipeline status <runId>` 查看執行狀態。 |
| 驗證復原複本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 會在已註冊的節點上驗證已停止的 PostgreSQL 與 MinIO 複本。 |
| 預演遷移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 會使用該實體驗證執行。接著 `omnitron stack rehearse-migrations <project> <stack> <release>` 會在該私有複本上執行經過審核的應用程式登錄表。 |
| 測試寫入後回退 | `omnitron stack plan-recovery <project> <stack> <release>` 會產生繫結至回退發行版本、探針提交與 QA 節點的定義。其 QA 步驟會使用釘選的驗證器與輸入執行 `omnitron pipeline qualify-recovery`。 |
| 檢查准入 | `omnitron stack check-release <project> <stack> <release>` 會回報目標是否接受此發行版本。在停止任何項目之前，請先檢視其阻礙項目。 |

### 復原遺失的回覆 {#recover-a-lost-reply}

請先使用 `omnitron pipeline reconcile <runId>` 檢查原始執行。核對程序會讀取回執。單憑遺失的回覆無法判斷接收端是否已經執行動作。

- 對於選定的發行版本，使用 `omnitron stack confirm-start <project> <stack>` **確認執行中的世代**。請提供原始的 `--release`、`--manifest` 摘要與 `--node-id`。這會檢查執行中的應用程式，而不會啟動另一個複本。
- 對於完整停止操作，使用 `omnitron stack confirm-stop <project> <stack>` **確認原始操作**。將 `--operation`、`--source-node` 與 `--source-host` 對應至已審核的停止操作。
- 對於中斷的本機更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 會預覽因先決條件失敗而跳過的應用程式。在提供 `--review` 之前，請先驗證建議清單。

### 檢查中斷的安裝 {#inspect-an-interrupted-installation}

針對中斷的被動階段，請搭配合格的檢查工具使用 `omnitron fleet rollout inspect-stage-fence <node>`。對應的 Linux 管理員命令為 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本機對應命令 `omnitron service recover-stage-fence` 之前，請保留觀測紀錄並驗證主機與重新開機證據。

`omnitron service recover-installation` 會檢視已失效的安裝程式及其租約。僅在已納管的執行個體上退役經過審核的租約。內部的 `omnitron fleet retain-bundles` 步驟屬於受管工作流程的一部分。請將其回執與該次執行一併保存。

## 常駐程式生命週期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在背景啟動常駐程式。會自動偵測目前工作目錄或任何上層目錄中的 `omnitron.config.ts`。

| 選項 | 效果 |
| --- | --- |
| `-c, --config <path>` | 明確指定 `omnitron.config.ts` 的路徑 |
| `-p, --project <name>` | 初始專案名稱（預設：從目前工作目錄自動偵測） |
| `-f, --foreground` | 在附加至終端機或監管程式的情況下於前景執行常駐程式 |
| `--no-infra` | 跳過 Docker 基礎設施佈建 |
| `--no-watch` | 在整個常駐程式範圍內停用檔案監看 |
| `--master` | 初次執行：設定為叢集中的 master |
| `--slave [host:port]` | 初次執行：設定為 slave；可選擇性指定 master 位址 |
| `--webapp` / `--no-webapp` | 切換自動啟動 Console UI |

前景啟動會將控制權交還給常駐程式生命週期，而非 CLI 結束處理常式。初始化完成後，該程序會持續提供 RPC 服務；由 Titan 負責其關閉流程。如果常駐程式已在執行中，另一個 `up --foreground` 會回報該狀態並直接返回，不會啟動第二個控制器。

### `omnitron down` {#omnitron-down}

停止常駐程式——優雅地停止此獨立安裝所擁有的每個受管專案、堆疊與基礎設施容器。支援全域 `--json` 選項，若關閉失敗或無法連線至常駐程式，則會以非零結束碼退出。

### `omnitron release preflight` {#omnitron-release-preflight}

檢查建置工具可用性、已設定的建置器容量、執行中與排隊中的工作，以及對共用存放區發佈的支援狀況。支援 `--json` 以供 CI 或管線閘門使用。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器的建置工作，可選擇性限制為單一已註冊的 `[project]`。支援 `--json` 以供代理程式或 CI 用戶端使用。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

依 ID 讀取單一建置工作，包含其閘門、進度與最後一次錯誤。傳入 `--follow` 可持續觀察階段轉換直到工作完成；支援 `--json`。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

依 ID 取消一個排隊中或執行中的建置工作，且不影響其他專案佔用的插槽。支援 `--json`。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用與 Console 部署對話方塊相同的唯讀方法，讀取本機或遠端堆疊的部署准入決定。支援 `--json`，若遭拒絕則會以非零結束碼退出。

| 選項 | 效果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：在相同的擁有者與保留的容器上檢視應用程式重新啟動 |
| `--prepared <digest>` | 重新檢查確切的已準備替換來源 |
| `--recovery-release <id>` | 檢視已取得在遷移後結構描述上進行寫入資格的回退發行版本 |
| `--recovery-run <uuid>` | 回退發行版本的原生資格驗證執行 ID |
| `--recovery-probe <commit>` | 已通過資格驗證的應用程式回退探針之完整 Git 提交 |
| `--first-write` | 針對增量遷移檢查受監督的應用程式與首次寫入准入 |
| `--verify-run <uuid>` | 在首次寫入檢查期間重新讀取原生的已關閉實體複本 |

### `omnitron ping` {#omnitron-ping}

探測常駐程式是否在其 Socket 上回應。結束碼 `0` 表示可連線；非零則表示常駐程式已停止或無法連線。支援 `--json`。

### `omnitron kill` {#omnitron-kill}

當 `omnitron down` 無回應時，強制終止本機常駐程式。此操作不會執行優雅的應用程式排空；請在事後檢查執行中的程序與擁有者回執。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向作業系統註冊平台的程序。在常駐模式下，owner 會維持應用程式執行，同時由獨立的 guardian 監督 backend。在耦合模式下，常駐程式也會擁有應用程式程序，因此其故障可能會中斷這些應用程式。作業系統監督與應用程式監督各有不同的職責。

| 命令 | 效果 |
| --- | --- |
| `omnitron service install` | 註冊作業系統監督；常駐模式需要已停止的 backend 與 owner |
| `omnitron service install --prepare` | 在不停止程序的情況下準備獨立的 owner/backend 服務定義 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 與選定的 guardian/backend 分開準備已安裝的 owner 版本 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 專用的 Linux 服務帳戶會發佈其已檢查的監督紀錄並保留前一筆紀錄。 |
| `omnitron service system-pair <action>` | 主機管理員會審核、安裝或啟動專用的 systemd 配對。安裝與啟動都需要完全相符的審核。 |
| `omnitron service uninstall` | 停止受監督的常駐程式並移除服務 |
| `omnitron service status` | 作業系統是否正在進行監督，以及其回報的狀態 |

準備作業預設會將兩個角色都設為選定的封裝執行時期。`--owner-runtime` 會透過完整的 SHA-256 雜湊值選取另一個已安裝且經過驗證的 owner。其原生可執行檔與宣告的能力必須滿足選定的 backend 要求。在完成經審核的關閉後，請使用相同的 owner 雜湊值、選定的 backend 雜湊值與服務範圍進行安裝。在停止狀態下重複執行 `service install --prepare` 可檢視不同的已安裝角色。已儲存的計畫仍必須屬於相同的執行個體、執行目錄、範圍與原生服務；其經過驗證的私有環境會完整保留，包含目前 Shell 中不存在的機密資訊。無效的已儲存紀錄會拒絕準備作業。安裝程序會在執行時期操作鎖定下維持嚴格的角色比對，並要求程序已停止且原生服務處於靜止狀態；僅憑缺少 PID 並不足夠。它不會自動停止服務、選擇備援方案或升級舊版 owner 的能力。僅限 backend 的更新會使用 `backend upgrade` 並保留目前的 owner。

| 平台 | 範圍 (`--scope user\|system`) | 寫入的檔案 |
| --- | --- | --- |
| macOS | `user`（master 預設） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（常駐模式下另含 `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（常駐模式下另含 `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（常駐模式下另含 `omnitron-owner.service`） |
| Linux | `system`（slave 預設） | `/etc/systemd/system/omnitron-daemon.service`（常駐模式下另含 `omnitron-owner.service`） |

**重新啟動僅限當機觸發**，因此 `up` 與 `down` 仍保有原本的含義。正常執行 `omnitron down` 會以 0 結束並保持停止狀態；發生當機或收到 `SIGKILL` 則會異常結束並被重新啟動（launchd 上為 `KeepAlive={SuccessfulExit:false}`，systemd 上為 `Restart=on-failure`）。安裝服務並不會讓您失去 `down` 的控制權。

在耦合模式下，監管程式會執行與 `omnitron up` 所分岔的相同 `daemon-entry.js`——單一常駐程式程式碼路徑搭配兩個啟動器——且該進入點持有單一執行個體 PID 防護機制，因此兩者永遠不會同時繫結。

## 開發 SDK {#development-sdk}

從 Omnitron 0.4.9 起，啟動或重新啟動原始碼應用程式會在啟動前重新整理其現有的 esbuild context。即使應用程式原始碼檔案未變更，已修復的套件安裝仍會重新解析。CLI 與 RPC 僅在確認應用程式已上線時回報成功；在重試前，請先檢查失敗或進行中的啟動。

| 指令 | 結果 |
| --- | --- |
| `omnitron sdk init` | 準備取用端工作區的 pnpm hook 與發行鎖定檔案 |
| `omnitron sdk dev [checkout]` | 選取本機 SDK 並進行監看；`--stack <name>` 會啟用已監看本機應用程式的重新整理；`--reuse-only <digest>` 會重複使用已驗證的建置而不重新建置 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 建置 SDK、在已審查的基礎設施上啟動已停止的本機工作樹，並繼續監看。加上 `--no-watch` 可僅執行單次。 |
| `omnitron sdk status [--stack <name>]` | 驗證匯入並顯示作用中的來源。對於 stack，會比較其 SDK 輸出與目前擁有者世代和已記錄的重新整理回條。支援全域 `--json`。 |
| `omnitron sdk prepare [checkout] --check` | 確認下一個開發選取項目是否需要復原快照。省略 `--check` 可在取用端提供服務期間保留該快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 針對擁有者檢查已記錄的 SDK 啟動。省略 `--check` 可確認已認可的啟動。 |
| `omnitron sdk adopt --stack <name> --check` | 在取用端已停止時審查目前的檔案。`--review <digest>` 會接受已審查的狀態，並將先前的未確定嘗試保留在歷史記錄中。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 還原或準備已審查的凍結登錄檔 SDK 轉換，並搭配明確的回滾成品 |
| `omnitron sdk vendored` | 還原已提交的 SDK 封存檔，並驗證其鎖定檔案完整性、已安裝的檔案與遞移套件 |
| `omnitron sdk recover [--stack <name>]` | 還原保留的 SDK 位元組與相依性繫結，而不進行重新建置或安裝 |

每個指令皆可接受 `--project-dir <path>`。開發人員的選取項目僅限於本機機器。
監看程式會在 `sdk dev` 的前景中執行；儲存選取項目不會建立背景監看程式。請保持該指令執行，或在結束後重新啟動。

`recover` 需要具有已驗證檔案擁有權的保留轉換，且原始碼應用程式必須處於停止狀態。搭配 `--stack` 時，它也會檢查指定的本機 stack。若在中斷的建置或安裝之前未記錄輸出檔案的擁有權，或是遇到不相關的編輯內容，它會拒絕覆寫。復原僅會還原位元組與繫結；它不會重新啟動應用程式或驗證其就緒狀態。在恢復工作前，請先檢查 `sdk status` 與已審查的 stack 狀態。

從 Omnitron 0.4.9 起，`sdk status` 也會驗證目前的 Turbo 建置輸入、原生 Node 產生器以及輸出摘要。僅當這些項目與已儲存的建置檢查點相符時，才會回報為目前建置。若原始碼或相依性已變更、建置未完成或檢查點過舊，則需要執行 `sdk dev` 重新建置；檢查動作絕不會安裝、建置或重新啟動應用程式。

SDK 監看使用 Xec Loader 進行檔案系統觀察。從 Omnitron 0.4.9 起，受監看的目錄與共用檔案會遵循 Turbo 工作圖；由 Turbo 輸入決定變更是否需要建置。請在 Turbo 中宣告建置輸入，包含產生器與共用組態。不受支援或無邊界的監看根目錄會產生明確的錯誤。系統會偵測不可分割的儲存動作、合併變更，並在建置完成後處理建置期間所做的編輯。產生的輸出與已安裝的相依性不會觸發重新建置迴圈。取消操作會關閉監看程式並等待作用中的建置完成處理。
請參閱 [本機 SDK 開發與登錄檔部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 專案管理 {#project-management}

*專案*（project）是指包含多個具名 stack 的單一存放庫。只需註冊該存放庫一次，子目錄組態便會將 stack 貢獻給該擁有者。關於組合與安全整合，請參閱 [專案與 stack](./projects.md)。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 註冊存放庫一次 |
| `omnitron project configuration list <project>` | 列出擁有的組態來源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 匯入每個來源 stack；選用的 `--registration` 可保留較舊的命名空間 |
| `omnitron project configuration detach <project> <name>` | 將已匯入的來源還原為獨立註冊項目，而不重新啟動應用程式 |
| `omnitron project topology`（選填專案、`--stack <name>`） | 已設定的相依性與涵蓋範圍警告；支援全域 `--json` |
| `omnitron project list`（別名 `proj list`） | 列出已註冊的專案 |
| `omnitron project remove <name>` | 取消註冊（不會刪除檔案） |
| `omnitron project scan` | 掃描應用程式啟動程式並回報其基礎設施需求 |

別名：`omnitron proj` 的運作方式與 `omnitron project` 相同。

## 堆疊管理 {#stack-management}

「堆疊」（*stack*）是指專案內的具名環境（常見的值為 `dev`、`staging`、`prod`）。堆疊會將部署與基礎設施的範圍限定於專案中的一部分應用程式。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（別名 `stacks list`） | 列出所有專案中的所有堆疊（可使用 `-p, --project` 篩選） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 建立新的堆疊（`-t, --type local\|remote\|cluster`，預設為 `local`；`-a, --apps` 以逗號分隔名稱或使用 `all`，預設為 `all`） |
| `omnitron stack delete <project> <stack>` | 移除堆疊 |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | 顯示堆疊內每個應用程式的狀態（並可選擇等待遠端部署確認） |
| `omnitron stack progress <project> [stack]` | 依堆疊、節點與應用程式顯示最新的遠端傳輸觀測結果，包含其操作 ID 與任何版本 ID |
| `omnitron stack diagnose <project> <stack>` | 啟動前的唯讀先決條件檢查與規劃變更 |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | 由管理員預覽或確認[保留容器觀測結果](#revalidate-local)。維持應用程式原本的停止或執行狀態。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 由管理員在具備保留容器且執行中的本地工作樹堆疊上，預覽或確認[本地閘道 Lua 重新載入](#reload-local-gateway)（`--revalidate` 會在 Docker 重新啟動後進行檢查）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [在冷啟動後檢視本地閘道變更，而不啟動應用程式。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 從已設定的儲存庫擷取遺失的版本、檢查目標准入資格，並在本地或遠端堆疊上暫存封存檔 |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | 啟動堆疊。明確指定的版本會成為持久化的本地選擇，後續啟動將重複使用該版本。 |
| `omnitron stack start <project> <stack> --working-tree` | 從已註冊的來源啟動已停止的本地堆疊並清除其版本選擇。僅限版本的堆疊會拒絕此選項。 |
| `omnitron stack resume <project> <stack>` | 在已確認的叢集停止後，於節點上恢復保留的版本。部分完成與未確認的結果會以非零結束代碼離開。請在 `--json` 輸出中檢查每個節點。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 檢查每個目標。預設會停止應用程式與容器並保留磁碟區。加入 `--keep-infrastructure` 可在停止應用程式的同時保留容器與擁有權。執行時請使用相同的模式與摘要。 |
| `omnitron stack runtime <project> <stack>` | 顯示執行時期詳細資訊（容器、連接埠） |

僅限應用程式的維護性停止同時也會停用應用程式自動恢復功能，並保留已選擇的版本。後端或擁有者重新啟動時不會再次自動啟動該應用程式；請明確執行 `stack start`。兩種停止模式共用相同的權限、檢視、執行隔離柵欄與逐節點回執。無法確認保留狀態的舊版遠端節點將會阻擋準備作業，而不會收到具破壞性的後備處理。請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

### 在本地 Docker 重新啟動之後 {#revalidate-local}

如果相同的容器已恢復健康狀態，但其觀測到的世代（generation）有所變更，管理員可以在執行中的後端上檢視相關證據。這需要一個擁有其基礎設施的已註冊本地堆疊、一項保留的配置，以及既有的保留啟動核准。

```bash
omnitron --json stack revalidate sample dev
```

比較預覽中的專案、堆疊、容器 ID 與變更內容。在決定是否確認之前，請先檢查 `data.launch`。

| 變更項目為何？ | `data.launch` | 確認後的效果 |
| --- | --- | --- |
| 核准項目仍然相符 | `unchanged` | 已儲存的啟動核准保持為最新狀態。 |
| 僅原生觀測結果不同 | `renew` | Omnitron 會使用該觀測結果續期核准。 |
| 無法從新證據重現先前的啟動狀態 | `separate-review-required` | 監控系統會接收新的觀測結果。已儲存的啟動狀態保持不變。 |

如果啟動需要獨立檢視，請使用 `omnitron stack start sample dev --infrastructure preserve --dry-run` 進行檢查。

若要確認，請將確切的 `data.digest` 傳遞給 `omnitron stack revalidate sample dev --review <digest>`。這會再次檢查容器。更換過的容器或已變更的擁有者、組態或連入（ingress）繫結皆會阻擋確認。這兩個步驟都不會啟動應用程式、佈建容器、選擇版本或執行資料庫遷移。

### 重新載入本地閘道 Lua 模組 {#reload-local-gateway}

在具備保留閘道容器且獨立擁有的執行中本地工作樹堆疊上，管理員可以在不停止應用程式或更換容器的情況下，檢視並重新載入於兩個不同 40 字元 Git 提交之間變更的單一既有 `lua/*.lua` 檔案（權限模式 `0644`）。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

預覽作業會從本地 Git 物件讀取這兩個提交、驗證 HEAD、Git 索引與即時掛載的檔案是否與 `--to` 相符、驗證四個唯讀閘道掛載（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），並傳回 `operation: "reload"`（或當先前確認的重新載入僅等待監控協調時傳回 `"adopt"`）以及一個 64 字元的 SHA-256 `digest`。請使用 `--review <digest>` 進行確認：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重新載入會測試 OpenResty 組態、在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下寫入私密意圖回執、發送一次 `HUP` 訊號、等待同一主程序下的替換工作程序就緒，並僅在 `launch` 為 `renew` 時續期已儲存的啟動核准。如果在確認期間遺失 RPC 確認回應，CLI 會以 `outcome: "unknown"` 與非零結束代碼離開，且不會自動重試；在採取其他動作前，請再次檢查堆疊並重新預覽。

對於已停用的本地堆疊，請將 `--retained-stop <uuid>` 搭配目前已完成之 `--keep-infrastructure` 停止作業一起使用（在沒有執行中基礎設施監控程式的情況下進行冷閘道停止時，`stack stop --keep-infrastructure --dry-run` 會設定 `coldGateway: true`，且需要獨立的清單確認與明確的 `--review <digest>`，並記錄 `retainedGatewaySha256`）。`--revalidate` 與 `--retained-stop` 互斥，且 `--retained-stop` 必須為小寫 v4 UUID。請檢查每個保留的容器 ID、啟動時間與 Lua 雜湊值。加入 `--review <digest>` 時，請維持相同的提交與停止 UUID。預覽與確認皆會回報 `savedStart: null` 與 `launch: "separate-review-required"`。應用程式將維持停止狀態。閘道回執並不會授權 SDK、備份或資料庫遷移。

### 以保留的基礎設施重新啟動 {#restart-with-preserved-infrastructure}

對於保留的版本，請在執行前先檢查保留啟動：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在經檢視的停止作業後，請使用傳回的摘要來執行該次確切啟動：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留啟動會重新檢查版本准入資格與原生基礎設施證據。它會略過佈建、設定、遷移、靜態檔案上傳與環境佈建；若發生不符情形則會拒絕啟動。執行時期或安裝路徑的變更可能會使先前的摘要失效，進而需要重新檢視。

`stack stop --keep-infrastructure` 會持久化選擇保留原則。一般的啟動或自動啟動無法在未經告知的情況下將其替換為協調（reconciliation）模式。明確指定 `--infrastructure reconcile` 屬於須另行檢視的佈建、設定與遷移操作。關於權責邊界，請參閱[基礎設施擁有權](./infrastructure.md#infrastructure-ownership)。

在首次啟動前或變更環境之後：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

相同的報告也會顯示在 Console 的 **Stacks → Diagnose** 下方。JSON 輸出包含 `checkedAt`、`durationMs`、`status`、結構化的 `checks` 以及明確的 `deferred` 涵蓋範圍。結束代碼 `0` 表示先決條件檢查已通過（可能包含規劃中的建立或下載項目）；`1` 表示發現阻擋因素；`2` 表示證據不完整或請求失敗。先決條件檢查成功並不代表保證資料庫遷移或應用程式啟動成功，且此操作不會執行任何佈建或遷移。

本地 Docker 檢查包含已宣告的容器擁有權、規格變更、健康狀態、映像檔與具名磁碟區可用性、繫結掛載（bind mounts）以及主機連接埠衝突。遠端目標主機的檢查仍明確標示為不完整；`infra inspect` 與 `node check` 可提供互補的證據。專案組態為常駐程式已載入的組態；編輯專案組態檔後請重新載入。

### 將已停止的堆疊移至已檢視的節點 {#move-a-stopped-stack}

| 指令 | 建立或確認的項目 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在合格的建置機器上擷取可攜式部署宣告。 |
| `omnitron stack review-host-bindings <project> <stack>` | 讀取該版本與接收端的公開主機組態及單元摘要。 |
| `omnitron host-config attest <profile>` 與 `omnitron host-config receive <ticket>` | 證明已安裝的私密組態，並授權在 Linux 接收端上進行短期被動安裝。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收端的票證安裝已檢視的主機組態。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用從標準輸入讀取的加鹽指紋，比對錢包檢查已簽發的 Monero 主網子地址。 |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 檢視已停止堆疊的版本與接收端。將傳回的摘要傳遞給 `--review` 即可記錄該配置（確認啟動請使用 `stack confirm-start --journal-run <ids...>`）。 |

配置（placement）決定會指定目標位置。啟動後請驗證執行時期健康狀態與應用程式資料。[版本生命週期](./releases.md)

## 應用程式生命週期 {#app-lifecycle}

`omnitron watch` 用於控制單一應用程式的原始碼監看。使用 `omnitron watch status <app>` 檢視其註冊狀態、使用 `omnitron watch suspend <app>` 在程序執行期間暫停監看，並使用 `omnitron watch resume <app> <receipt>` 恢復該註冊以監看後續變更。

這些命令接受一個 `[app]` 引數。若未指定應用程式，則會對**所有**受管理的應用程式執行操作。

`start`、`stop` 與 `restart` 僅會發出文字輸出，且會在開始執行動作前拒絕 `--json` 與 `OMNITRON_OUTPUT=json`。若要以結構化格式觀察執行後的應用程式狀態，請使用 `omnitron list --json`。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron start [app]` | 透過執行中的守護程式啟動指定的應用程式。全域啟動也可同時啟動已停止的守護程式。 |
| `omnitron stop [app] [-f]` | 停止選定的應用程式。傳入 `--force` 可請求強制停止。 |
| `omnitron restart [app]` | 停止後再啟動 |
| `omnitron reload [app]` | 逐一重新載入受監督的指定應用程式的子程序。傳統應用程式會進行重新啟動。目前的批次命令會觸發完整重新啟動。 |

請使用完整的應用程式名稱（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`），將請求限制於單一程序群組。現有應用程式會使用其已註冊的啟動定義（包含專案重新載入後的情況）。若兩個堆疊共用同一個簡稱，操作人員必須選取完整名稱。當遺失已註冊的控制代碼時，`start` 與 `restart` 會接受來自其對應專案與堆疊的宣告。若具名啟動無法連線至守護程式，則會以錯誤結束。使用 `omnitron up` 啟動守護程式時，也可一併啟動其設定的堆疊。使用 `omnitron stop all` 可指定所有受管理的應用程式。這些操作都需要有回應的守護程式。若遇到守護程式無法使用的訊息或連線中斷，請務必透過 `omnitron list --json` 確認觀測到的應用程式狀態，切勿盲目重試。若要明確關閉守護程式，請使用 `omnitron down`。

具名的 `stop` 僅控制目前的程序群組；它**不會**在已啟用的堆疊中保存應用程式排除設定。後續的堆疊啟動或開機復原仍可能再次啟動該應用程式。請勿將成功的停止回執視為連接埠或工作負載身分會持續保留給替代項目的保證。`stack stop` 會針對**整個堆疊**記錄持久化意圖；它不能替代在同級應用程式保持運作時排除單一應用程式的機制。[限定範圍的擁有者合約](./backend-handoff.md#owner-compatibility)提供了較底層的隔離防護，但公開的個別應用程式生命週期介面尚未開放該項保證。

## 資訊查詢 {#information}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron list` (別名 `ls`) | 每個應用程式佔一列，接著每個拓撲程序各佔一列 |
| `omnitron status` | 整個守護程式的概覽（應用程式、運行時間、Leader、基礎架構） |
| `omnitron config [--json]` | 印出解析後的生態系統組態 |
| `omnitron init [--force]` | 在目前目錄寫入入門範本。覆寫現有組態需要確認或明確加上 `--force`。 |
| `omnitron init --existing --check` | 預覽現有套件或工作區的框架宣告與組態。 |
| `omnitron init --existing` | 寫入空的應用程式與堆疊組態以供註冊。 |

使用 Ctrl+C 取消覆寫提示會保留現有組態並以狀態碼 `130` 結束。非互動式替換需要 `--force`。從 Omnitron 0.4.15 起，`--automation`、`--database` 與 `--service` 可為新的[專案入門範本](./projects.md#choose-a-project)選取獨立的功能。若為現有工作區，請參閱[註冊逐步指南](./projects.md#bring-an-existing-project)。

**解讀 `omnitron list` 的子列。** 每個縮排的列代表應用程式程序拓撲中的一個項目，其中有兩個欄位傳達了單一數字無法表達的資訊。

集區項目（即宣告 `instances > 1` 的項目）會執行多個程序，且該列僅會印出其中一個 PID，因此同時也會印出其即時工作程序數量：`transform (worker) ×2`。當該數量偏離拓撲所宣告的數量時，會以黃色顯示為 `×1/2`；`doctor` 也會將相同的偏移回報為一項診斷結果。

當沒有針對該列計算重新啟動次數時，`RST` 會顯示 `-` 而非 `0`。監督器會為每個子程序保留重新啟動計數，而集區並非監督器的子程序，因此對於集區列而言，如實呈現即代表未進行追蹤。若顯示 `0`，會讓「從未重新啟動」與「未計數」看起來完全相同。

`UPTIME` 指的是該列所印出 PID 對應程序的運行時間，而非整個應用程式的運行時間。在已運行一週的應用程式底下，若某個子程序在一小時前重新啟動，該欄位就會顯示為一小時。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

此命令使用與 Console **System** 相同的邊界收集器。指定節點會透過已驗證的網格進行查詢。JSON 輸出包含目標、收集時間、完整性以及完整快照。可檢視 `snapshot.unanswered` 以確認個別收集器的失敗情況。結束代碼 `1` 表示讀數無法取得、已過期或僅為部分結果，或是主機時鐘超前過多。JSON 中仍會包含所有成功量測的項目。

堆疊啟動也會透過 JSON 公開其結果。`outcome: "confirmed"` 需要堆疊處於執行中、所有回報的應用程式皆已上線，且沒有遺漏的基礎架構或節點。部分回覆會包含受影響的資源並設定結束代碼 `1`。傳輸逾時會使結果處於未確認狀態。在重複請求之前，請先檢查堆疊與部署歷史紀錄。

## 監控 {#monitoring}

常駐模式使用獨立的擁有者與後端守護服務。關於前置準備、當機復原、系統範圍與擁有者故障邊界，請參閱[後端替換](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

即時追蹤日誌。省略 `[app]` 即可讀取守護程式本身的日誌。

| 選項 | 效果 |
| ------ | ------ |
| `-f, --follow` | 串流顯示新項目 |
| `-n, --lines <N>` | 顯示最後 N 筆項目（預設 `50`） |
| `-l, --level <lvl>` | 設定 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 的最低嚴重性等級。若要精確比對，請使用 `unknown` 或應用程式自訂的等級。 |
| `-g, --grep <pattern>` | 依訊息正規表示式進行篩選 |
| `--file` | 從日誌檔案讀取（當守護程式離線時自動備援） |
| `--node <name-or-id>` | 從單一已註冊的遠端節點讀取複寫紀錄；絕對不會備援至本機檔案 |

進行正式環境診斷時，請使用完整的應用程式控制代碼：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 會透過註冊表解析節點名稱或唯一 ID 前綴，並使用與 Console 相同的 `OmnitronLogs.streamLogs` 合約。`--node` 與 `--file` 互斥。若為本機，請省略 `--node`。JSON 輸出會記錄來源與節點；空白結果並不代表沒有發生過任何請求。

### `omnitron monit` {#omnitron-monit}

互動式終端機儀表板，顯示即時的個別程序狀態、CPU、RSS 記憶體以及重新啟動次數。按下 `q` 即可離開；不接受 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

來自 `titan-health` 指標的守護程式與應用程式綜合健康狀況報告。省略 `[app]` 可取得完整的守護程式摘要；支援 `--json`，且當整體狀態為降級或不健康時會以非零狀態碼結束。

### `omnitron metrics [app]` {#omnitron-metrics-app}

目前 CPU、記憶體、延遲、RPC 計數器以及指標儲存確認（`storage.status`）的快照。支援 `--json`。

| 選項 | 效果 |
| --- | --- |
| `--local-postgres-waits` | 使用本機控制平面 PostgreSQL 設定檔檢視彙總等待時間與資料表計數器 |

### `omnitron telemetry reset` {#telemetry-reset}

管理員可以在 CLI 或 Console 中分別重設指標與操作日誌。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理員可使用 `--dry-run`（預設值）預覽所選歷史紀錄的大小。`--scope` 接受 `metrics`、`logs` 或 `both`。`--review` 與 `--receipt` 需要小寫 v4 UUID，且彼此之間或與 `--dry-run` 皆不可同時使用；重複的 `--scope`、`--review` 或 `--receipt` 旗標及多餘的位置引數都會遭到拒絕。重設作業會永久刪除控制器 PostgreSQL 資料庫中所有應用程式的該歷史紀錄（`public.metrics_samples` 及／或 `public.logs`），包含已同步的複本。稽核紀錄、同步回執、日誌檔案、備份與遠端資料庫則會維持不變。重設後，佇列中的項目或新產生的項目仍可能會出現。

請在兩分鐘內於相同工作階段與範圍中，使用 `--review <uuid>` 進行一次確認。啟動前驗證失敗會回報 `outcome: "not-started"`。若確認回應遺失，CLI 會以狀態碼 `1` 結束並傳回 `{ scope, outcome: "unknown", receiptCommand }`；此時請在相同範圍中使用 `--receipt <uuid>` 進行檢視，切勿重複執行重設。

### `omnitron health-check [app]` {#omnitron-health-check-app}

檢查應用程式回報的健康狀態、宣告的就緒狀態與 HTTP/TCP 可用性。即使程序仍在執行或回傳 HTTP 200，也無法覆寫失敗的應用程式檢查。若未指定應用程式名稱，則會涵蓋所有本機應用程式與已宣告的堆疊基礎架構。

使用 `omnitron --json health-check [app]` 可取得相同的結構化報告。當有任何檢查呈現降級或不健康狀態時，人類可讀模式與 JSON 模式皆會以狀態碼 `1` 結束；JSON 輸出會保留個別檢查項目及其原因。

### `omnitron discover` {#omnitron-discover}

透過 `OmnitronDiscovery.scanAll` 掃描本機 Docker 容器與已註冊的 SSH 主機，以找出尚未於註冊表中追蹤、但由 Omnitron 管理的程序與容器。在納管現有叢集時相當實用。

## 擴展 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

調整執行中的引導式應用程式內某個已宣告程序集區的大小。必須指定程序名稱；傳統應用程式與單例程序無法調整大小。數量必須為正的安全整數。固定集區接受從 `1` 到其設定的 `maxInstances`（若未設定上限則為宣告的大小）。自動集區會保留其宣告的初始大小作為下限，並採用其設定的上限（若省略則為初始大小的四倍）。

此操作會變更執行時期成員數直到重新啟動為止。它不會改寫應用程式組態；重新啟動後會恢復為宣告的大小，且自動擴展仍會保持啟用。結果會回報所選集區的觀測數量。針對代理程式，`omnitron --json scale <app> <count> --process <name>` 會傳回請求、觀測結果以及 `lifetime: "until-restart"`。若已分派的請求逾時或結果未知，請在重試前先檢視該集區。

擁有者必須宣告支援 `processPoolResize@1`。較舊版本的擁有者會拒絕該請求，且不會變更應用程式。僅更新後端並不會為執行中的擁有者新增此項功能。

## 診斷 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

對整個安裝執行單次全面檢查，回報問題、識別問題的證據以及修復問題的指令。

它會直接讀取資料庫而非透過常駐程式，因為即使結構描述（schema）遺失，常駐程式仍能正常回應 RPC。

**檢查項目。** 每筆診斷結果的 `id` 都會以其所屬領域開頭，因此下表與輸出所使用的清單一致：

| 領域 | 檢查內容 |
| ---- | ---------------- |
| `daemon` | 是否回應、回應速度、近期是否重啟、是否正在彙整指標 |
| `app` | 受管應用程式及其子程序，以及其宣告的連接埠與實際回應連接埠之比對 |
| `disk` | 執行個體檔案系統的可用空間與 Linux RAID 或 NVMe 健康狀況。[檢查儲存空間警示](./diagnostics.md#host-storage-health)。 |
| `infra` | 基礎設施容器、其健康狀況、發佈的連接埠，以及脫離堆疊的容器 |
| `db` | 可連線性、常駐程式所需的資料表、待處理的遷移，以及 `public.logs` 與 `public.metrics_samples` 的資料表大小/膨脹狀況（包含最舊資料列的年齡，以及預覽 `omnitron telemetry reset --scope <metrics\|logs> --dry-run` 的指引） |
| `build` | 比建置輸出更新的原始碼、從未建置過的原始碼，以及版本舊於其正在執行之建置版本的常駐程式 |
| `webapp` | Console 是否正常提供服務，以及其代理伺服器是否能連線至常駐程式 |
| `logs` | 當日錯誤中是否由單一訊息佔據主導；在沒有單一訊息主導時是否出現大量重複；資料列是否重複儲存；某項操作是否正無限制地重試 |
| `alerts` | 已啟用但其運算式永遠無法觸發的警示規則 |
| `metrics` | 是否完全沒有收到任何 CPU 或記憶體讀數 |
| `project` | 每個已註冊專案的設定，直接從檔案而非透過常駐程式讀取 |
| `auth` | 哪些 RPC 方法無需憑證即可回應，以及常駐程式是否能從此主機外部連線 |
| `doctor` | 因自身原因失敗的檢查，確保檢查缺口永遠不會靜默發生 |

| 選項 | 效果 |
| ------ | ------ |
| `--json` | 機器可讀的輸出（見下文） |

當任何診斷結果的嚴重程度為 `error` 時，結束代碼為 `1`，因此可作為 CI 閘道使用。

**「未發現問題」的意義。** 無法執行的檢查會與已執行且未發現問題的檢查分開回報：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

無法連線的資料庫會連帶使五項檢查無法執行，而沒有回應的常駐程式則會影響七項檢查。若沒有該區段，靜默的檢查缺口與完全正常的結果將會印出相同的內容，進而將維運人員引導至截然相反的排除方向。

在 `--json` 輸出中，相同的區分以兩個欄位表示：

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

`ok` 代表「未發現問題」；`complete` 代表「已完成所有檢查」。僅讀取 `ok` 的閘道無法區分健康的安裝與未經檢查的安裝。

診斷結果帶有穩定的 `id` — 例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 項目會列出該檢查原本會回報的 ID，若單一檢查會回報多項結果，則以 `prefix.*` 表示。

`project.config-unloadable` 值得在實際遇到前先了解：常駐程式在遇到無法載入的設定時會拒絕啟動，而不是在沒有任何應用程式的情況下啟動，因此這項診斷結果正是您在該專案目錄執行 `omnitron up` 失敗時會看到的訊息。此檢查會直接讀取檔案而非詢問常駐程式，因為持有數小時前所載入設定的常駐程式，無法得知該檔案之後是否遭到編輯。

### `omnitron inspect <app>` {#omnitron-inspect-app}

應用程式的深度診斷 — 公開的服務、記憶體分佈明細、待處理的請求。

| 選項 | 效果 |
| ------ | ------ |
| `--graph` | 繪製即時 DI 相依性圖表，而非記憶體/服務資訊 |
| `--format <mermaid|dot|json>` | 圖表格式（預設為 `mermaid`） |
| `--focus <token>` | 將圖表限制為單一權杖（token）及其閉包（closure） |
| `--direction <ancestors|descendants|both>` | 閉包方向（預設為 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在受管應用程式上呼叫 RPC 方法：

```bash
omnitron exec api users findById u_42
```

引數若外觀符合 JSON 格式則會剖析為 JSON，否則視為字串。

### `omnitron env <app>` {#omnitron-env-app}

顯示應用程式解析後的環境變數（合併專案、堆疊與個別應用程式覆寫後的結果），預設會將機密值遮罩。支援 `--json`。

| 選項 | 效果 |
| --- | --- |
| `--reveal` | 以明文顯示機密值（僅限 `admin`；會呼叫 `OmnitronDaemon.revealEnv` 並在稽核軌跡中留下一筆紀錄） |

## 遠端常駐程式 {#remote-daemons}

對本機與遠端節點使用相同的[角色與程序檢查](#check-a-running-node)。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 註冊遠端節點（預設連接埠 `9700`） |
| `omnitron remote remove <alias>` | 取消註冊 |
| `omnitron remote list` | 列出已註冊的遠端節點 |
| `omnitron remote status <alias>` | 檢查執行中的角色、擁有者觀測結果與應用程式程序 |

## 節點群操作 {#fleet-operations}

彙整所有遠端節點（以及本機常駐程式）的資訊。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron fleet status` | 整個節點群的狀態 |
| `omnitron fleet health` | 整個節點群的健康狀況 |
| `omnitron fleet metrics` | 彙整整個節點群的指標 |

針對已註冊的 Linux 系統，請遵循[傳遞與轉換](./cluster.md#linux-system-delivery)。
針對應用程式資產，請參閱[閘道暫存與發佈](./releases.md#prepare-gateway)。

## 叢集（領導者選舉） {#cluster-leader-election}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron cluster status` | 已確認的授權、原因、租約新鮮度、紀元（epoch）以及受接收者隔離保護的操作。支援 `--json` |
| `omnitron cluster step-down` | 以管理員身分釋放目前的租約 |

叢集操作需要在常駐程式設定中將 `cluster.enabled: true` 設為啟用。

## 機密資訊（靜態加密） {#secrets-encrypted-at-rest}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron secret set <key>` | 使用隱藏終端機輸入或 stdin 儲存機密資訊 |
| `omnitron secret set <key> --stdin` | 供自動化使用的明確 stdin 輸入 |
| `omnitron secret get <key>` | 讀取已解密的機密資訊 |
| `omnitron secret list` | 列出所有金鑰（隱藏值） |
| `omnitron secret delete <key>` | 刪除機密資訊 |

常駐程式會在其 SQLite 狀態存放區中儲存加密封套；先前的 `~/.omnitron/secrets.enc` 為舊版遷移來源。執行中的常駐程式擁有保存庫的寫入權。遭到拒絕的 RPC 寫入絕不會退回改寫其檔案。

省略值即可在終端機中以無回顯（echo）方式輸入，或從安全來源透過 stdin 傳入。輸入上限為 64 KiB；結尾的一個 LF 或 CRLF 會被移除。空輸入及位置引數與 `--stdin` 來源衝突的情況均會被拒絕。位置引數值仍保持相容，但會發出警告，因為 Shell 歷史紀錄與程序引數可能會暴露這些值。`secret get` 會刻意印出該值；請僅在確實需要該輸出時使用。

請在專案設定中保留參照，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。參照可限制哪些應用程式能接收該值。請勿將憑證放入原始碼檔案、前端套件（bundle）或指令引數中。靜態加密並不能取代對保存庫密碼片語、狀態備份與主機帳號的保護需求。

遠端部署會透過 Xec 的 SSH stdin 通道傳送解析後的設定與遷移環境，而非將憑證嵌入指令引數中。現有的部署租約仍會對這些操作進行隔離保護。節點設定會具體化儲存於私有檔案（0600）中，使應用程式能獨立於控制器進行重啟；該主機的管理員可以讀取這些檔案。遷移輸出會使用通用的診斷遮罩器（redactor），但應用程式本身仍必須避免印出機密值。失敗或中斷的遷移不會自動重試：請先檢查其總帳（ledger），再決定是否重新執行。

## 部署 {#deployment}

### 專案部署 — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` 會執行已註冊的單步驟部署管線（依據 `OMNITRON_DEPLOYMENT_TARGET` 進行檢查 — 請參閱[驗證部署收據](./releases.md#deployment-target)），或執行原生經審查的不可變版本替換：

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

您也可以直接透過 `omnitron stack start <project> <stack> --release <id>` 部署或回滾已建置的版本。退回至先前版本會使用相同的審查工作流程並帶入先前的 ID。如需本機堆疊的相關說明，請參閱[釘選本機堆疊](./releases.md#pin-a-local-stack)。

`omnitron deploy app` 與 `omnitron rollback` 為保留的拒絕指令：它們會以非零狀態結束且不變更任何應用程式，因為其先前的單一應用程式路徑既無法安裝指定版本，也無法還原較早的產出物（artifact）。對應的 RPC 變更操作同樣會在更動資料庫或程序前予以拒絕。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

建置應用程式產出物而不進行發佈或啟動。若要建置包含原始碼提交、資訊清單（manifest）與閘道的版本，請使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

顯示此機器上每個 Tor 容器的 Tor 隱藏服務 onion 位址，或縮小範圍至單一 `[project]` 與 `[stack]`。支援全域 `--json` 選項。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## 基礎設施 {#infrastructure}

管理依據各應用程式 `omnitronConfig.infrastructure` 所佈建的基礎設施容器（Postgres / Redis / MinIO / 自訂）。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 佈建並啟動所有基礎設施服務 |
| `omnitron infra down` | 移除目前獨立設定所擁有的容器並保留其磁碟區。舊版的 `--volumes` 選項會遭到拒絕。 |
| `omnitron infra status [--stack <project>/<stack>]` (別名 `infra ps`) | 檢查此主機，或解析已註冊的堆疊並顯示其本機容器或遠端個別節點的觀測結果。[讀取清冊](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 檢視單一或所有基礎設施服務的日誌 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 開啟本機堆疊的 PostgreSQL Shell 或執行單次 SQL。此指令會傳回用戶端的結束狀態。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 開啟本機堆疊的 Redis Shell 或在選定的資料庫中執行 Redis 指令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 搭配 `--stack` 時，透過已註冊的堆疊擁有者（`OmnitronProject`）來審查（`--dry-run`）、執行（在使用 `--keep-infrastructure` 停止應用程式後搭配 `--review` + `--request-id`）或檢查（`--status`）遷移。在獨立生態系統中未搭配 `--stack` 時，則依相依性順序執行工作區的 `pnpm run migrate` 指令碼。請參閱[資料庫遷移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用現有磁碟區重新建立所擁有的容器。 |

直接變更基礎設施需要獨立安裝模式。對於宣告具名堆疊的專案，請使用專案與堆疊生命週期來佈建或移除容器。已納入的節點需要透過叢集生命週期通訊協定取得准許（admission）。直接容器操作會在移除前驗證擁有權並使用觀測到的 Docker ID。

## 管線（Xec 自動化） {#pipelines-xec-automation}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | 離線驗證 JSON 定義與其相依圖 |
| `omnitron pipeline list` | 列出所有管線 |
| `omnitron pipeline show <id>` | 檢查單一定義與其目前修訂版本 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 建立 JSON 定義，或在不覆寫並行編輯的情況下取代其已審查的修訂版本 |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | 持久化穩定的已審查請求而不執行它 |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 認領並執行一次已準備的請求 |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 繼續執行已審查的檢查點，而不重播已完成的工作 |
| `omnitron pipeline reconcile <runId>` | 檢查遠端啟動收據而不派發新工作 |
| `omnitron pipeline run <id> [--params-file <file>]` | 讀取目前修訂版本並送出執行 |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | 檢查步驟、嘗試次數、狀態、保留的輸出以及選用的 shell 收據驗證 |
| `omnitron pipeline cancel <runId>` | 請求取消並等待所屬執行完成 |

所有管線 RPC 方法皆需要 `admin` 權限。參數為資料，而非原始碼替換。失敗、已取消及中斷的執行會產生非零的狀態指令結束代碼。關於定義、限制與復原行為，請參閱 [Xec 自動化](./automation.md)。

## 備份 {#backups}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron backup create [database]` | 備份單一資料庫，或不帶參數時備份所有本機佈建的堆疊資料庫 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 擷取單一儲存桶目前的物件內容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 擷取單一堆疊的 onion 身分金鑰 |
| `omnitron backup full` | 走訪此主機上的堆疊資料庫、已宣告的 MinIO 儲存桶、Tor 金鑰與守護行程狀態 |
| `omnitron backup list` | 列出備份及其 ID、堆疊、目標與儲存桶 |
| `omnitron backup restore <id>` | 還原至記錄的原始位置 |
| `omnitron backup schedule <target> <cron>` | 為單一資料庫、`all` 資料庫或 `full` 完整作業設定排程 |
| `omnitron backup schedules` | 顯示已設定的排程、其最新結果與下次執行時間 |
| `omnitron backup unschedule <target>` | 移除排程 |

若要從定期的 `all` 或 `full` 作業中省略單一本機資料庫，請在擁有該排程的守護行程上設定[排程資料庫排除項目](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 會標示僅供手動備份使用的資料庫。其 JSON 輸出包含已載入的 `scheduledDatabaseExclusions` 以及每次作業的 `excludedDatabases`。手動執行 `omnitron backup create catalog/dev/cache` 仍會擷取所選取的資料庫。

資源備份請使用明確的專案與堆疊名稱。應用程式寫入端停止時所保留的基礎設施仍可定址。守護行程會驗證容器擁有權並使用其不可變 ID。封存索引會記錄專案、堆疊與儲存桶；還原作業會拒絕無法使用的原始位置，而非改選其他堆疊。沒有原始位置中繼資料的舊版封存檔則需要剛好一個符合條件的本機目標。舊版物件封存檔對應至 `storage` 儲存桶。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

建立與還原作業皆需要管理員權限。CLI 與 Console 用戶端共用 `OmnitronBackups` Netron 合約；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 完整作業會獨立回報每個目標，包括未宣告的儲存桶清冊與失敗狀況。它涵蓋接收端守護行程上已佈建的資源；不會自動聯繫遠端守護行程。MinIO 儲存桶清冊來自堆疊已宣告的 `buckets`。明確的構件擷取可指定同一已佈建服務上的其他儲存桶。

物件內容會透過共用的備份管線以受限的並行度串流傳輸。每個操作皆擁有私有的憑證目錄；憑證不會出現在主機指令參數中。快照僅在傳輸與封存驗證完成後才會發布。複製過程中清冊發生變更、不支援的物件名稱，以及在可攜式檔案系統上發生衝突的名稱，皆會導致明確失敗。

這些物件封存檔會保留目前的位元組內容，而非 S3 版本歷史記錄、原則、物件中繼資料或標籤。完整作業並非跨服務的不可分割快照。若需要應用程式一致性，請先暫停寫入端。還原作業會覆寫已封存的金鑰、保留其他金鑰不變，並要求目標儲存桶必須存在。若還原作業中斷，請先協調目標位置，再恢復寫入端。

資料庫傾印使用私有的暫存檔案，並為本機處理程序、壓縮、檔案寫入與發布共用單一期限。預設的資料庫傳輸預算為每次傾印或還原 30 分鐘。請在每個守護行程上設定此值，如[資料庫備份原則](./configuration.md#database-backup-policy)所述。目標檔案會以獨佔方式建立；絕不會覆寫現有檔案。在確認發布成功前，檔案內容與所在目錄皆會同步至磁碟。若無法確認發布或索引建立成功，系統會保留完整的目標檔案，並在錯誤訊息中指出該檔案與不確定狀態。請在重複執行該操作前，先檢查該路徑與備份索引。

只有在 SQLite 索引耐久確認相同的身分與中繼資料後，才會移除歷史 `.meta.json` 記錄。資料庫錯誤、記錄衝突或檔案移除失敗時，會保留來源檔案以供後續重試。這能保護索引完整性，但並不驗證封存檔是否能成功還原其應用程式資料。

請求失敗、部分擷取以及空擷取作業皆會傳回非零的 CLI 結束狀態。還原與排程變更作業需要正向確認。讀取指令會區分遺失的診斷資料與空索引，且在沒有任何備份或排程時仍會顯示未涵蓋的堆疊。先前失敗的排程作業在原本成功的狀態查詢中仍會保留為警告。

`omnitron backup schedules` 會在排程與其上次結果旁回報實際生效的資料庫傳輸預算；`--json` 會傳回相同的診斷資料。超過預算即視為失敗的操作，絕非成功的部分備份。PostgreSQL 還原作業會忽略個人的 `psql` 啟動檔案，並在遇到第一個 SQL 錯誤時停止。無論是 SQL 錯誤或逾時，都不會復原已套用至目標的陳述式：還原作業並非單一交易。請保持寫入端停止並檢查目標狀態，再決定要重新還原或透過其他方式復原。

本機 Docker 用戶端結束並不代表其容器內指令已停止。管線會回報未解決的清理狀態，而非宣稱已經終止。資料庫預算套用於此守護行程上的每次 PostgreSQL 傾印或還原；S3 傳輸與 Tor 封存檔另有獨立的限制。尚未實作依資料庫覆寫設定及經驗證的容器內 exec 終止機制。

### 檢查並協調單一操作 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起提供。** 這些指令揭露現有的 `OmnitronBackups` 操作合約。它們使用與控制器相同的收據；CLI 並沒有獨立的工作登錄表。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 會列出未完成的備份與還原嘗試。傳入完整的 UUID 時，會讀取該次嘗試，包括其終止歷史記錄。檢查操作為唯讀。取消與協調作業需要管理員權限，以及所檢查的精確修訂版本。過時的修訂版本會直接失敗，而不會擷取較新版本並重複執行動作。

`reconcile` 會觀察相同的執行；它絕不會重複傾印或還原。`cancel` 會要求擁有者停止該次嘗試並等待其受限的確認結果。成功的協調作業可能會傳回**失敗**的備份：這表示已確認其執行停止，而非已建立封存檔。未完成或未知的結果會傳回非零結束代碼與 `BACKUP_OUTCOME_UNCONFIRMED`，並在 JSON 錯誤中包含完整的收據。未經審查的嘗試會保留其資源認領。這兩個指令皆不會提升未完成的封存檔，也不會在尚未確認建立時捏造容器 ID。

在使用 `982499fb` 建置的後端中，逾時的資料庫傳輸會帶有代碼 `BACKUP_DEADLINE_EXCEEDED`。採取行動前請先讀取其 `state`。`failed` 收據確認執行已結束。`unknown` 收據則表示期限已過，且執行仍需進行協調。操作 UUID 會將該收據連結至包含傳輸階段與封存檔位元組數的守護行程診斷資訊。在較早的建置版本上，當收據僅回報 `BACKUP_FAILED` 時，請查詢相符的排程作業或守護行程錯誤。

### 審查未知狀態的備份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起提供。** 當執行器協調無法確定資料庫備份的結果時，管理員可以使用 `omnitron backup acknowledge` 允許執行新的備份，同時不宣稱舊的備份已成功、失敗或停止：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

此指令會在原始收據中記錄經驗證的操作者、原因、時間戳記與已審查的修訂版本。其狀態仍維持 `unknown`；沒有任何完成證據或經認證的封存檔。現有的封存檔與未解決的暫存檔案皆會保持原樣。舊的操作 ID 無法再次執行。**新的**備份 ID 可以認領該資料庫，但在原生協調確認舊的執行已停止或不存在之前，該資源上的還原與其他效應仍會遭到封鎖。當控制器仍擁有該次嘗試或正在準備執行時期交接時，會拒絕審查請求。`backup operations` 會持續顯示已審查的未知嘗試。

結束狀態為零僅確認該審查已提交。在回應中斷後，請檢查原始收據，而非使用較新的修訂版本重複提交決定。取消與協調作業仍保留各自的結果檢查。

對於早於此 RPC 版本的控制器，`--offline` 會使用相同的操作日誌。它要求所有受管服務必須透過正常生命週期停止、記錄的擁有者必須乾淨關閉並具有原生處理程序證據，且所選取的執行時期必須支援備份審查。此指令本身**不會**停止服務。採用此路徑前請先準備維護時段與回復方案；在具備此能力的控制器上，正常的線上指令無須停機。

一旦記錄審查結果，執行時期選取、後端取代與復原作業便會拒絕無法保留其歷史記錄與還原限制的控制器。即使應用程式發行版本或執行擁有者退回至先前版本，回復仍必須保留相容的後端。這是一項准入決定，而非對遺失執行收據的修補。

排程會在守護行程重新啟動後持續存在；守護行程停止期間不會執行排程。進行中的擷取、還原與排程保留會封鎖後端交接。準備階段會暫停排程准入，而中止的交接會重新啟用持久化的排程。

Omnitron 0.4.9 亦會對明確的 `OmnitronBackups.deleteBackup` 操作進行圍欄保護。封存檔移除是非同步的，因此大型檔案刪除不會中斷 RPC 或心跳訊號。單一封存檔的還原與刪除會序列化執行；獨立的封存檔則維持彼此獨立。只有在檔案與索引項目皆移除後，才會確認刪除完成。發生失敗時，請在重試前檢查回報的 ID：檔案可能已經不存在，而索引則保留了未完成的清理狀態。列出清單絕不會隱含完成該次刪除。

## Kubernetes {#kubernetes}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 擴縮部署 |

## 節點（基礎設施機器） {#nodes-infrastructure-machines}

註冊實體／虛擬機器，以進行叢集維運與遠端部署。與 `remote daemons` 不同——節點是可以執行或不執行 daemon 的 SSH 目標。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron node list`（別名 `ls`） | 已註冊的節點與最後觀測到的連線狀態。`--json` 會在 `data.nodes` 中回傳完整 ID。 |
| `omnitron node add ...` | 註冊節點（請參閱下方旗標） |
| `omnitron node update <id> ...` | 更新節點 |
| `omnitron node remove <id>`（別名 `rm`） | 移除節點 |
| `omnitron node check [id]` | 連線檢查（若省略則檢查所有節點） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 金鑰 |
| `omnitron node reconcile <node>` | 檢查歷史未驗證指標；僅限管理員 |
| `omnitron node alert-drill <node> [--reconnect]` | 從單一已納管的工作節點將一個[標記的測試事件](./observability.md#alert-drill)排入佇列並進行驗證。需要管理員權限。 |

使用 `omnitron --json node list` 進行叢集自動化。每個節點均包含其完整 ID、端點、執行時期、標籤及最新狀態。若狀態為 null，表示控制器尚未觀測到該節點。相同指令也適用於舊版控制器。

解讀原始節點檢查結果的瀏覽器與 CLI 工具，可從 `@omnitron-dev/omnitron/node-check` 匯入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck` / `OmnitronFinding` 型別。它會將每筆觀測結果分類為 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，確保 SSH 逾時或格式錯誤的輸出絕不會被誤判為 `not-installed` 或 `not-running`。

對於 SSH 金鑰驗證，節點登錄庫會保存檔案參照或經加密的私鑰。讀取或編輯節點時，內嵌金鑰會顯示為 **Keep stored key**。變更節點的主機、連接埠或 SSH 帳號時，必須明確選擇憑證。既有的內嵌金鑰會在啟動時移轉至保險庫（vault）。若保險庫無法使用，系統會保留原始憑證以便復原，且控制器會回報待處理的移轉。

除非提供 `--restore`，否則 `node reconcile` 為唯讀操作。它會使用原始時間戳記、數值與正規化標籤，將保留的來源取樣與 PostgreSQL 進行比對。相符的取樣會被重複使用；遺漏的取樣則會透過 Titan 的持久儲存交易進行還原。來源僅在該次提交完成後才會接受證明。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 預設為 `1`，接受 `1..2000`；單一分頁最多包含 256 筆項目與 2 MiB 資料。JSON 輸出包含計數、未解決的來源資料列及 `continuation` 物件。可使用 `--after`、`--through` 與 `--epoch` 接續其 `after`、`through` 與 `epoch`。若確認回應失敗，請使用相同的游標重試。重複執行已完成的修復不會產生新的取樣。

來源端必須支援對帳協定。沒有未驗證項目的舊版節點會以無操作（no-op）回應。對於存在缺口的舊版節點，請準備相容的更新或經過審查的維護工作程式；此指令不會靜默執行 SSH 程式碼。請參閱[歷史對帳](./cluster.md#reconcile-historical-metric-receipts)。

### `omnitron node add` 旗標 {#omnitron-node-add-flags}

| 旗標 | 必填 | 預設值 |
| ---- | -------- | ------- |
| `--name <name>` | 是 | — |
| `--host <host>` | 是 | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key`（或 `password`） |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | 隱藏終端機提示，或從管線（pipe）讀取 |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

使用 `--ssh-secret-stdin` 時，互動式終端機會顯示遮罩提示：按 **Enter** 送出密碼或金鑰密碼片語，按 **Ctrl+C** 則取消且不變更節點。管線會讀取至 EOF 為止；最後一個 LF/CRLF 會被移除，但空格會保留。輸入上限為 64 KiB。密鑰絕不會作為命令列引數傳遞。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

執行 `node update` 時，除非透過 `--ssh-auth` 明確變更，否則該密鑰會套用於節點已註冊的驗證方式。因此，既有的金鑰驗證節點不需重複指定 `--ssh-auth key`，即可接收金鑰密碼片語。

## Webapp（主控台 UI） {#webapp-console-ui}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron webapp build` | 建置 React + Vite 套件組合（bundle） |
| `omnitron webapp start [-f]` | 啟動 Console 並啟用自動啟動；`-f, --force` 會明確替換由此執行個體擁有的容器 |
| `omnitron webapp stop` | 停止此執行個體的 Console 並停用自動啟動 |
| `omnitron webapp status` | 讀取容器的狀態與已發佈位址 |
| `omnitron webapp open` | 開啟 Console，必要時會暫時啟動它，但不會變更自動啟動設定 |

Omnitron 0.4.13 為 CLI 與 daemon 提供單一的 Console 生命週期。啟動時會使用提供服務的 daemon 之本機管理員 socket 及其設定的連接埠與發佈原則。狀態查詢與停止操作會獨立檢查 Docker，因此失敗的後端不會妨礙停止其 Console。進行中且已審查的執行時期更新會保留 Console 的變更權，直到其回執達到終止狀態為止。這些本機生命週期操作皆採用原生的 macOS/Linux 鎖定機制。

這五個指令均支援全域 `--json`。建置輸出包含 `distPath` 與 `durationMs`；建置器子程序的輸出也會被擷取。啟動指令會回報觀測到的 `running`、`healthy`、`port`、`url` 與 `autoStart`；停止指令則回報 `stopped` 與 `autoStart`。若 `autoStart` 為 null，表示不存在可更新的已儲存 daemon 設定。開啟指令會等待系統瀏覽器啟動器，並回報 `browserOpened` 以及是否先行啟動了 Console。

生命週期錯誤會區分 `outcome: "not-started"`（例如 daemon 不存在）、`"unknown"`（容器操作失敗且可能已造成部分變更），以及 `"applied"`（Console 動作已完成，但後續步驟——例如開啟系統瀏覽器——失敗）。`"applied"` 結果並不是復原（rollback）。重試前請先檢查 `omnitron --json webapp status`。


## 知識庫（MCP） {#knowledge-base-mcp}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron kb mcp` | 為 AI 助理啟動 MCP stdio 伺服器 |
| `omnitron kb index [--full] [--watch]` | 重新為知識庫建立索引 |
| `omnitron kb status` | 知識庫索引健康狀態與統計資訊 |
| `omnitron kb query <question>` | 針對知識庫測試查詢 |

## 結束代碼 {#exit-codes}

| 代碼 | 含義 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般失敗（RPC 錯誤、設定錯誤、閘門驗證失敗或阻斷項目） |
| `2`  | 無法連線至 Daemon、`JSON_OUTPUT_UNSUPPORTED`、`migrate verify` 總和檢查碼不符，或 `stack diagnose` / `release status` 證據不完整 |
| `3`  | 授權失敗 |
| `130` | 由 `Ctrl+C`（`SIGINT`）中斷 |

搭配 `--json` 輸出使用，已足以驅動任何 CI 或代理程式管線。

## 實用技巧 {#tips}

- **`omnitron --json status | jq ...`** —— 透過管線傳送給 jq，以便進行任何可腳本化的檢查。
- **`omnitron logs my-app -f --grep error`** —— 針對熱門模式縮小即時追蹤範圍。
- **`omnitron exec my-app users findById '"u_42"'`** —— 請注意引數須使用帶引號的 JSON 字串。
- **在 `up` 之前先執行 `omnitron status`** —— 檢查已經在執行的項目，可避免意外重複啟動。
- **在代理程式工作流程中使用 `omnitron --json`** —— 切勿剖析帶有樣式的輸出；其格式並不穩定。

## 版本發佈 {#releases}

`omnitron release` 會從專案與執行時期的提交（commit）建置並驗證產物（artifact）。有關建置、證明（attestation）、產物存放區傳輸及保留指令，請參閱[版本發佈與驗證](./releases.md)。

使用 `omnitron release status <project>` 可查看目前的堆疊狀態、節點可達性與應用程式數量，並與其最後記錄的部署一併呈現。`--json` 會攜帶相同的證據。結束代碼 `2` 代表回答不完整，包括未回報目前的版本發佈識別碼；絕不應將其視為「未部署任何項目」。`release list` 與 `show` 描述的是控制器產物與稽核歷史記錄，而非宣稱這些產物目前正在執行中。

`omnitron release status <project> --inspect-installed` 會新增一項明確的唯讀檢查，檢視每個堆疊保留的封存檔、引導程式（bootstrap）以及回報的框架建置版本。此操作不會重新啟動應用程式，也不會變更其啟動證據。封存檔的 SHA-256 與位元組數會識別每個相符的目錄版本；任何修改、模糊比對以及無法使用的節點後端皆會保持可見。JSON 會將這些結果保存在 `installed` 中，與已驗證的啟動回執及稽核歷史記錄分開存放。相符的引導程式僅為部分檢查，不足以證明所有已安裝或已載入的程式碼。此操作開放檢視者（viewer）使用，並受節點、封存檔與時間限制約束。

## 其他維運指令 {#additional-operational-commands}

| 指令 | 行為與重要選項 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在遠端 stack 上執行專案的帳號工具。`--username` 會建立帳號並將產生的密碼儲存至 vault；`--show` 與 `--census` 用於檢視。`--remove` 需要帳號 id。專案會提供其角色模型與工具實作。 |
| `omnitron stack maintenance <project> <stack> [action]` | 預設讀取閘道維護鎖定狀態。`on --minutes 15` 會設定有時限的鎖定；`off` 則解除鎖定。 |
| `omnitron remote restart <alias> <app>` | 在已註冊的遠端 daemon 上重新啟動指定的應用程式。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器帳號下納入已封裝（sealed）的 Linux 建置版本。相同的匯入會重複使用不可變的目錄項目。 |
| `omnitron fleet rollout builds` | 列出目錄中的 commit、架構、Node 版本與摘要（digest）。支援 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 儲存批次並開始資格驗證（qualification）。`--stage` 會分發符合的目錄建置版本。`--apply` 會在所有節點通過資格驗證後提交計畫。`--wait` 會追蹤資格驗證或啟用進度。使用 `--request-id <uuid>` 可進行冪等提交。 |
| `omnitron fleet rollout apply <id>` | 依計畫順序啟動已審核的受管後端更新。 |
| `omnitron fleet rollout status [id]` | 讀取已儲存的計畫與每台伺服器的結果。使用 `--wait` 追蹤進度。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 依據目前的節點證據檢查不確定的結果（若要依據較新的已封裝 commit 進行協調，請使用 `--superseded-by`）。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | 在遠端節點或本機（`--local`）跨發布版本保留不可變的靜態資源池。請參閱[不可變靜態資源池](./releases.md#immutable-static-asset-pools)。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | 用於舊版基礎設施繫結雙邊 Ed25519 + X25519 核准的本機 Unix-socket 託管工作流程。請參閱[保留的基礎設施繫結](./infrastructure.md#retained-infrastructure-bindings)。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | 檢查本機安裝的 Agent Studio 供應商 CLI 與配接器就緒狀態。 |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | 將本機訂閱配接器連線至專案工作區或規劃室。請參閱 [Agent Studio](./studio.md)。 |
| `omnitron fleet upgrade [nodes...]` | 在已註冊的節點上建置並安裝 Omnitron。請先使用 `--dry-run`；`--keep` 用於控制保留的版本數。若工作目錄有未提交的變更，則需要 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 產生 vault 機密且不印出其值。`--bytes` 接受 16–1024，預設為 32；`--encoding` 接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在 vault 金鑰之間複製值且不印出其內容。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 產生成對的 RPC 密碼與 bitcoind 驗證值。需要 `--user-key` 與 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 在不變更遠端主機服務的情況下進行檢查。可選的可重複選取器：`--unit`、`--path`、`--snap`、`--config`。會拒絕讀取憑證設定金鑰。 |
| `omnitron audit` | 依最新優先順序列出控制平面變更。可使用 `--action`、`--resource`、`--actor` 與 `--before` 篩選。使用 `--before-id <entry-id>` 繼續翻頁；請勿同時合併使用這兩個游標選項。`--limit` 接受 1–500，預設為 50。 |

帳號清理模式屬於專案的工具範疇：`--leftovers` 會執行盤點（census），`--leftovers rehearse` 會在回滾的交易中預覽移除結果，而 `--leftovers apply` 則會請求提交實際移除。在套用清理之前，請先檢查盤點結果與專案原則。

Fleet 計畫回執會公開每個目標的 `backupOperations`。CLI 與 Console 會在套用計畫前顯示其 ID、修訂版本與資源。已完成的封存檔仍可使用。已結束的嘗試不需要取消；若有變更或新增的進行中嘗試，則需要重新審核。自動回滾不具備取消在規劃後才啟動之備份的權限。

## Fleet 復原與主機 ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 會要求選定的節點從其回執復原套件啟用狀態。請使用相關操作所產生的回執；復原並非全新的發布，也不是用來部署任意檔案的指令。

`omnitron infra ingress` 會獨立於應用程式 stack 管理主機擁有的 ingress。由資訊清單（manifest）驅動的操作會使用 `expectedGeneration` 進行比較並交換（compare-and-swap）檢查，以確保過時的計畫不會覆寫較新的擁有者狀態：

- `omnitron --json infra ingress configure <host.json>` — 一次性的不可變主機代理設定
- `omnitron --json infra ingress status` — 讀取已設定與觀察到的世代、`ownerRevisions` 與 `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — 唯讀准入檢查（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不可變暫存 + 實際執行 `nginx -t`（`nativeConfigValidated: true`，回傳 `ownerRevision`）
- `omnitron --json infra ingress apply <manifest.json>` — 原子性符號連結發布 + 迴環（loopback）確認（支援 `preparedOwnerRevision` 與初始舊版 `takeover`）
- `omnitron --json infra ingress remove <manifest.json>` — 移除單一 `(project, stack, app)` 擁有者
- `omnitron --json infra ingress restore <manifest.json>` — 使用 `fromGeneration`、`expectedGeneration` 與 `expectedOwnerRevision` 回滾單一擁有者
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 在其他租戶加入前，回滾初始 sequence-1 的舊版來源接管
- `omnitron --json infra ingress recover` — 協調中斷的發布或接管日誌

有關資訊清單結構描述（schema）與接管前置條件，請參閱[主機擁有的公開 ingress](./infrastructure.md#host-owned-public-ingress)。

在受控的維護時段中，請保留擁有者的網域、TLS 與保留連接埠，並為每個路由的 location 使用 `[{ "path": "/", "deny": 503 }]`。在變更其服務或靜態掛載前，請先執行驗證並套用。HTTPS 會回傳 `503`、`Retry-After: 60` 與 `Cache-Control: no-store`；其他擁有者則會保留其路由。請保留先前的世代與維護擁有者修訂版本，以供 `infra ingress restore` 使用。僅在私有就緒檢查通過後再開放流量。還原 ingress 僅會變更路由，不會影響應用程式行程或資料。維護狀態會在 daemon 重新啟動後持續存在，直到明確執行發布或還原為止。

## Console 存取與互動式 SSH {#console-access-and-interactive-ssh}

`omnitron access` 與 `omnitron terminal` 使用與 Console 相同的服務與原則。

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

有關密碼輸入、帳號分頁與原子性角色變更，請參閱 [Console 存取](./access.md)。有關獨立驗證的主機指紋固定（host pins）、工作階段擁有權與 `Ctrl+]` 斷線，請參閱 [SSH 工作區](./terminal.md)。

| 指令 | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在離線啟用主機（commissioning host）上簽署已審核的註冊資料。提供 `--key-file` 與 `--output` 以寫入公開簽署的註冊資料。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 來自執行中 daemon 的有效 RPC 權限 |
| `omnitron access users` | 安全的帳號目錄，附帶接續游標 |
| `omnitron access create` | 建立帳號，並從隱藏提示或 stdin 讀取密碼 |
| `omnitron access role` | 比較並交換（compare-and-swap）角色變更與工作階段撤銷 |
| `omnitron access revoke` | 撤銷帳號的工作階段 |
| `omnitron node ssh-key` | 檢查或明確信任主機指紋 |
| `omnitron node ssh` | 透過 Xec 啟動互動式 shell |
| `omnitron terminal list` | 列出此呼叫端擁有的工作階段 |
| `omnitron terminal close` | 關閉擁有的終端機 |

## 檔案工作區 {#file-workspace}

`omnitron files` 共用經過稽核的 Console 檔案服務。指令包含 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 與 `upload-abort`。所有指令皆支援 `--json`；受檢查的變更操作會使用觀察到的 `--version`。針對單一目錄，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 可明確選擇封存檔或還原後的資料夾；`archive-formats --node <source> --to-node <destination>` 則會探測該對節點支援的格式。有關旗標、範例、擁有權、限制與復原，請參閱[檔案工作區](./files.md)。

Stack 停止/狀態 JSON 包含具備逐節點確認機制的持久性 `stopOperation`。遺失的回覆會視為未確認，在每個必要節點確認停止前，CLI 都會以失敗狀態結束。有關重試、現有配置繫結與升級前置條件，請參閱[已確認的 stack 停止](./projects.md#confirmed-stack-stops)。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md) — 各元件的功能說明
- [Daemon](./daemon.md) — `up` / `down` 實際執行的動作
- [服務參考](./services-reference.md) — 每個 CLI 指令所對應的 RPC 介面
- [Console](./console.md) — 對應的圖形化使用者介面（GUI）
