---
sidebar_position: 3
id: "zh-tw/omnitron/cli"
slug: "/zh-tw/docs/omnitron/cli"
title: "CLI 參考手冊"
description: "依工作項目查詢命令、檢視審查所授權的內容，並找出對應的操作人員指南。"
locale: "zh-tw"
canonicalId: "omnitron/cli"
canonicalSha256: "fcd251b3df3a9498"
---

# CLI 參考手冊 {#cli-reference}

`omnitron <command>` 是單一執行檔。管理命令會透過 `~/.omnitron/daemon.sock` 使用 Netron RPC。本機建置、組態與遷移命令會在 CLI 處理程序中執行；應用程式遷移可在沒有執行中常駐程式的情況下執行。

使用 `omnitron <group> <command> --help` 檢視您安裝環境中的選項。本頁面遵循 [API 索引中的原始碼修訂版](../reference/api-index.mdx)。部分命令需要比已發佈套件中所含版本更新的控制器。

## 檢查執行中的節點 {#check-a-running-node}

請先從唯讀檢查開始。將 `edge` 替換為清單中的名稱。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 您想了解的項目 | 查看位置 |
| --- | --- |
| 是哪份程式碼發出請求？ | 即使是遠端請求，CLI 版本仍屬於執行該命令的機器。 |
| 整個節點是否都已更新？ | 比對每個 backend、owner 與 guardian 列中的套件與 Git commit。後端交接可能會讓其他角色仍停留在較早的建置版本。 |
| 觀測結果是否為最新？ | 在判讀處理程序狀態之前，請先檢查 **Owner RPC**、觀測存留時間以及擁有者 epoch。 |
| 為什麼執行中的應用程式沒有 PID？ | 一個群組可能包含多個處理程序。請展開終端機並閱讀縮排的處理程序列，查看其名稱、狀態與 PID。破折號表示該列未提供 PID。 |
| 應用程式是否已準備好提供請求服務？ | 使用 `omnitron stack status <project> <stack>` 確認健康狀態與發佈版本。已上線的處理程序仍可能在等待相依項目。 |

較舊的對等節點可能會省略版本或子處理程序。請將 `not reported` 視為缺少證據。若用於自動化，請請求 `omnitron --json remote status edge`，並檢查傳回的角色與應用程式世代。

## 檢查單一堆疊 {#inspect-one-stack}

選擇一個問題並輸入來自 `omnitron stack list` 的名稱。此建構器僅會格式化唯讀命令。名稱會保留在您的瀏覽器中。請自行對目標控制器執行產生的命令。

<StackInspection hydrate="visible" locale="zh-tw" />

例如，先取得快照，然後等待同一組處理程序出現兩次健康觀測。將 `reports` 與 `dev` 變更為您的專案與堆疊名稱。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**為何要等待兩次？** 替代處理程序可能會在兩次觀測之間上線。CLI 會檢查每個處理程序的世代、PID 與重新啟動次數，以及發佈、啟動與基礎設施證據。若識別資訊變更，便會重新開始一對新的觀測。逾時則不會對堆疊進行任何變更。

如果缺少必要條件，請在決定啟動前先[檢查計畫的變更](#stack-management)。若為遠端傳輸，請將該操作與[部署紀錄](#trace-a-deployment)進行比對。您也可以[在 Console 中檢查相同範圍](./console.md#workspace-and-stack-scope)。

## 全域選項 {#global-options}

| 選項 / 環境變數                           | 作用                                                 |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | 機器可讀的 JSON；停用載入旋轉動畫與樣式 |
| `--version`                               | 列印 CLI 版本                                      |
| `--help`                                  | 個別命令的說明                                       |

支援 `--json` 的命令會在 stdout 傳回單一 `{ "ok": true, "data": ... }` 結果；錯誤則會在 stderr 使用 `{ "ok": false, "error": ... }`。機器輸出是一項明確的動作合約。不支援的命令會在**載入或執行其動作之前**拒絕該旗標，並以結束碼 `2`、代碼 `JSON_OUTPUT_UNSUPPORTED` 與 `outcome: "not-started"` 結束；它們不會先執行操作才回報輸出格式錯誤。這同樣適用於 `OMNITRON_OUTPUT=json`、巢狀命令與別名。

若已宣告支援 JSON 的命令在傳回時未產生結果，會回報 `JSON_OUTPUT_CONTRACT_VIOLATION` 與 `outcome: "unknown"`。其操作可能已經完成：重試前請先檢查狀態。有限命令會在結束前驗證其輸出並清空 stdout 與 stderr，因此大型日誌匯出在透過管線傳遞給另一個處理程序時仍能保持完整。請同時檢查 JSON 結果與結束狀態。

## 命令索引 {#command-index}

| 群組 | 命令 |
| ----- | -------- |
| **常駐程式生命週期** | `up`, `down`, `ping`, `kill` |
| **後端安裝與替換** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **本機執行時期更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **作業系統監管** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **控制器建置與發佈** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **發佈核准** | `stack check-release <project> <stack> <id>` |
| **開發 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **專案** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **拓樸** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **堆疊** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **應用程式生命週期與監看** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **資訊與系統** | `list` (別名 `ls`), `status`, `config`, `init`, `system`, `audit` |
| **監控** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **擴展** | `scale` |
| **診斷與儲存空間** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **資料庫結構描述** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **遠端** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **機群** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [Linux 系統交付](./cluster.md#linux-system-delivery), [閘道暫存](./releases.md#prepare-gateway) |
| **叢集** | `cluster status`, `cluster step-down` |
| **密鑰** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **部署** | `deploy [project]`, `deploy build` |
| **基礎設施與入口** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **管線** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **備份** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **節點** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **存取與檔案** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH 與 Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web 應用程式** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知識庫** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓樸工作區 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 會在不啟動應用程式的情況下，將啟動引導相依性宣告明確擷取至私有 SQLite 中。此命令需要管理員權限，會使用受限的獨立讀取處理程序，並在保留上一次成功中繼資料的同時傳回個別應用程式的失敗資訊。檢視者仍可讀取拓樸圖表。請在應用程式或相依項目重新建置後執行重新整理；並使用 `project topology` 或 `topology show` 檢查來源/擷取時間與涵蓋範圍警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 讀取獨立擁有之本機堆疊已備妥候選版本的宣告。管理員可在前一發佈版本執行期間擷取這些宣告。請參閱[本機發佈版本準備](./releases.md#pin-a-local-stack)。

`omnitron topology capacity <project> <stack> [--draft]` 會將該堆疊所宣告的 `capacity` 原則與已組態、就緒及計畫中的副本進行比較，並可選擇性地將符合資格的新增項目暫存至拓樸草稿中。

`omnitron topology show <project> <stack>` 會讀取已組態、預期及觀測到的配置。`export` 會寫入可攜式 JSON；`draft <project> <stack> <file>` 會儲存受修訂版保護的草稿；`plan` 會驗證草稿；`apply <project> <stack> <plan-id>` 則會接受該目標。接受目標並不會變更可執行組態或執行遷移。請參閱[拓樸審查、權限與限制](./topology.md)。

## 資料庫遷移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 預設會使用 `omnitron.migrations.ts`。`--config` 用於選取組態；`--daemon` 則明確選取常駐程式資料庫。`up --dry-run` 會進行預覽，`up --to NAME` 會選取前綴，而 `down --steps N` 會復原後綴。當完整性未知或不相符時，`verify` 會以結束碼 2 結束。直接執行 `up` 與 `down` 需要獨立安裝環境。若要進行叢集控制器結構描述變更，請使用經過審查的後端結構描述工作流程。請參閱[遷移組態與復原](./migrations.md)。

## 後端替換 {#backend-replacement}

`backend status --json` 會回報執行中的守護進程（daemon）是否支援常駐執行（resident execution）。`backend upgrade <sealed-dist> [--from-check <file>] --check` 會驗證候選成品與回滾成品；若不加 `--check`，則只會替換常駐模式的後端。`backend abort <checkpoint>` 會在汰換前取消準備工作；`backend recover <checkpoint>` 會拒絕搶佔無關的運行中後端，但當啟動選擇發佈遭到中斷時，它能協調並確認已驗證的接任者。當公開後端 API 無法使用時，可傳入 `--check`（`omnitron --json backend recover <checkpoint> --check`）對中斷的啟用作業進行唯讀檢查；`--check` 絕不會授予控制權、寫入收據或啟動後端。執行經審查的復原（`--review <sha256>`）需要明確指定模式：`--certified-source`（不附帶檢查點；適用於受管 macOS 使用者安裝，當其還原的已準備來源發佈了就緒憑證，隨後卻在 `unconfirmed` 暫留狀態下結束時）、`--current-state`（不附帶檢查點），或 `--certified-candidate`（需要同時提供位置引數 `<checkpoint>`，以及 `--check` 或 `--review <sha256>`）。若未搭配 `--certified-candidate` 而將 `--review` 與單獨的位置引數 `<checkpoint>` 一起傳入，將會遭到拒絕，以防止檢查作業意外執行復原。

`omnitron backend install <sealed-runtime>` 會將已驗證的發行版本複製到永久儲存空間而不予啟用（對於管理接收端安裝會發出 `receiverRetentionProtocol: 1`，而當複製前預留檢查在複製前拒絕時，則會發出帶有 `kind: 'runtime-copy-refused'` 的 `RuntimeCopyRefused` JSON）。`omnitron backend installation [--recovery] --json` 會回報其啟動選擇、未完成的啟用作業，以及（搭配 `--recovery` 時）復原紀錄。`omnitron backend select <sha256>` 僅能在後端與執行擁有者（execution owner）皆已停止時選擇已安裝的發行版本。執行中的安裝應使用 `backend upgrade`；它會在就緒後提交選擇並保留回滾版本。穩定的啟動器位於 `$OMNITRON_HOME/runtime/bin/omnitron`。

啟動器會跟隨所選的 CLI，同時保留用於復原的獨立管理引導程式（bootstrap）。如果先前的更新讓啟動器停留在較舊的發行版本，請使用目前的 CLI 執行 `omnitron backend launcher --json`。此指令會驗證所選的已安裝執行時期，並在安裝鎖定下以不可分割（atomic）的方式重新整理啟動器。它不會選擇不同的後端，也不會重新啟動服務或應用程式，並且會拒絕未完成的啟用作業。例行的說明與版本呼叫會直接讀取私密選擇項目，而無需重複完整的後端成品准入驗證；但後端啟動與轉換仍會驗證完整的密封執行時期（sealed runtime）。

在排程擁有者重新啟動前，請先安裝候選版本，然後針對該實例執行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

該結果會指出目前與擬議的發行版本以及遷移範圍；傳入 `--check-return <selected-sha256>`（與 `--schema-plan` 不相容）可在單次唯讀檢查（`returnCheck`）中驗證部署與返回執行時期、雙向遷移以及即時冷啟動基礎設施預覽。當支援直接冷 A→C 替換時，其 JSON 也會回報 `directPairRestartProtocol: 1`，並為在擁有者切換前需要重新傳遞或檢查收據的使用者服務控制器受管應用程式回報 `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）。您可以在應用程式上線期間執行此檢查。在後端與擁有者停止後，選擇作業會在安裝鎖定下重複這些檢查。已停用叢集協調的獨立受監督工作節點（worker）會比對兩個發行版本中完整的 SQLite 遷移登錄檔。控制器、已納管的工作節點以及沒有明確受管角色的安裝則會比對兩者的登錄檔。變更過的工作節點遷移需要另外的資料轉換。冷選擇檢查成功並不代表與執行中擁有者相容；請使用 `backend upgrade --check` 來做該項判斷。

暖後端審查需要在控制器與守護者（guardian）上具備 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 會回報受審查的控制器、組態摘要以及確切的備份嘗試次數。套用作業只能透過日誌修訂版（journal revisions）取消那些屬於自己的嘗試。候選版本在汰換前仍會驗證已凍結的檢查點；審查不會發佈復原憑證。未知的結果與新的備份嘗試會阻擋轉換。獨立的升級作業會在該指令中取得新的准入許可；單獨執行 `--check` 僅為檢查，而非持久核准。Fleet 與 local-sync 計畫則會在多次呼叫之間保留其經審查的授權。

對於受支援的獨立服務，`omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` 會記錄一份私密轉換計畫。`omnitron backend guardian apply <plan> [--check]` 會在保留執行擁有者與應用程式行程的同時，驗證或套用／繼續執行該計畫。既有的後端發行版本會在已更新的守護者下恢復執行。

`omnitron backend schema prepare <sealed-runtime>` 會讀取主資料庫，並為明確審查過的相容新增項目儲存計畫。`omnitron backend schema apply <plan>` 會在共用的遷移鎖定下套用或繼續執行該計畫。回滾之後，`prepare <sealed-runtime> --from-plan <applied-plan>` 會將相同的已套用擴充綁定至修正後的候選版本，同時檢查原始執行時期與確切的資料庫歷史紀錄。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 在其兩個密封發行版本之間進行升級或回滾時，必須使用該確切的已套用計畫。舊版橋接、變更的定義、外部資料庫以及本機節點結構描述轉換都會遭到拒絕。

**自 Omnitron 0.4.13 起：** `backend select <installed-sha256> --schema-plan <applied-plan>` 允許在已套用主資料庫擴充後進行冷選擇。它會檢查私密發佈的收據、原始密封發行版本、實際資料庫以及完整的遷移歷史紀錄。後續的候選版本必須擁有與計畫目標完全相同的主資料庫與節點遷移樹。此指令只會檢查資料庫；它既不會套用遷移，也不會核准新的擴充。實際進行選擇仍需要停止後端與擁有者。`--check` 也會執行一般的基礎設施審查，並且在仍有其他未解決的操作時可能會予以拒絕。

請使用候選版本的 CLI 執行 `backend upgrade --check`。它會在清空（draining）或委派前檢查擁有者宣告的生命週期合約；不相容的擁有者需要經過規劃的擁有者轉換。當後端回報時，`backend status --json` 會包含 `execution.ownerCapabilities`。

### 在執行擁有者當機後復原 {#recover-after-an-execution-owner-crash}

擁有者的非正常結束可能會留下仍在執行的應用程式行程。新的擁有者無法接管這些行程的原生行程控制代碼，而一般啟動程序會拒絕同一開機週期內的非正常結束收據。在停止存活的應用程式之前，請先保存當機證據，並準備節點專屬的清空與回滾方案。

在使用 launchd 的 macOS 或使用 systemd 系統服務的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 會封裝一份私密復原計畫。請以逗號分隔清單提供所有記錄到的當機前應用程式、工作節點與衍生行程 PID，包含非 Node 行程。該計畫會綁定行程生命週期、主機開機狀態、已組態的服務、控制器日誌以及非正常結束的擁有者收據。Linux 還會記錄已組態的 cgroup；macOS 則會記錄 launchd 網域、原生開機工作階段、觀察到的衍生行程及其保留的行程群組。此指令只會寫入私密計畫／封裝紀錄；它不會開啟 SQLite、停止服務或向應用程式發送訊號。已變更或舊版未封裝的計畫則需要重新準備。

在另行核准的清空作業完成後，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 要求舊擁有者身分必須已終止、兩個已組態的服務均已停止、觀察到的所有權群組為空、所有記錄的生命週期皆已消失，且核心（kernel）中已無執行通訊端（socket）。未知或不完整的觀察結果，以及變更過的組態、日誌、開機工作階段或計畫，皆會拒絕復原。只有經證實為陳舊的擁有者通訊端才可予以移除。原始的非正常結束收據會被封存；絕不會將其修改為宣稱正常關機。

在 macOS 上，這項證明涵蓋所提供的身分、觀察到的衍生行程與保留的行程群組。一般 launchd 使用者沒有相當於 cgroup 的隔離機制：若某個行程已經分離並重新指派父行程，且從未記錄在該群體中，就無法可靠地被發現。請納入獨立記錄的衍生行程並稽核清空過程；切勿將空的行程名稱搜尋結果視為證據。原生的 `ps`、`launchctl`、`sysctl` 與 `lsof` 觀察必須全部成功。

macOS 開機圍籬（boot fence）使用與行程生命週期檢查共用的 `kern.bootsessionuuid`。舊版的 `kern.boottime` 文字在同一個核心持續執行期間可能會發生偏移；時間戳記的變更絕不能證明系統已重新開機。即使文字不同，髒（dirty）舊版收據仍需要明確的協調作業。新的計畫會綁定目前的 UUID，同時保留完整的原始收據及其雜湊值。基於開機時間文字的舊計畫必須重新準備。真正正常的舊版收據仍可進行正常啟動。在日誌寫入程式的 PID 仍存活期間，舊版或格式錯誤的日誌寫入程式身分會維持未確認狀態；診斷資訊會說明此不確定性，且只有在確認原生行程已終止後才會繼續進行復原。

相容的替換擁有者會在啟動應用程式前，於核心鎖定下消耗該確認一次。Linux 使用 `flock`；macOS 使用其原生的 `lockf`。在輔助程式結束後，Node 會保留已鎖定的檔案描述子；當行程終止時會自動釋放該鎖定，無需刪除鎖定檔案或信任陳舊的 PID。持久性的消耗紀錄也能在最終確認發佈失敗時防止重放（replay）。這些私密紀錄旨在防範意外的競爭條件與中斷的復原；它們並非針對具有相同檔案系統 UID 之其他行程的證明。

啟動失敗需要新的計畫與新的原生證據。不包含此復原合約的較舊執行時期，只能在替換版本完成真正正常的關機後才能還原。請勿在發生另一次擁有者當機後，承諾無條件的舊版二進位檔回滾。目前並未實作孤兒行程的自動接管。

請參閱[需求、首次轉換與復原](./backend-handoff.md)。

## 本機執行時期更新 {#local-runtime-updates}

`omnitron runtime` 負責原生構件驗證。`omnitron runtime update` 則負責本機監管、Console 與已記錄堆疊的受審查轉換。

| 指令 | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 驗證封裝檔案、連結、可執行位元與主機相容性，但不執行候選版本 |
| `omnitron runtime update prepare <runtime>` | 安裝已驗證的候選版本，並記錄目前的安裝、堆疊選擇、基礎架構與復原計畫 |
| `omnitron runtime update apply <digest>` | 重新檢查並一次性套用該確切的 SHA-256 計畫 |
| `omnitron runtime update status [digest]` | 離線讀取持久性回執。若提供摘要，也會檢查已安裝的候選版本。 |
| `omnitron runtime update reconcile <digest>` | 接受已完整觀測到正在提供服務的候選版本，而不停止、啟動或重播任何操作 |
| `omnitron runtime update recover <digest>` | 在關機前釋放中斷的准入，或在程序轉換後還原並檢查先前的安裝 |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | 依據其已記錄的計畫摘要，預覽或恢復在執行時期更新後延後的應用程式 |
| `omnitron runtime update reserve` | 預先配置候選 Console 容器，而不停止執行中的服務 |
| `omnitron runtime update discard` | 釋放此執行個體所記錄、未使用的 Console 容器保留 |

設定 `OMNITRON_UPDATE_PROGRESS=1`，即可在執行 `omnitron --json runtime update` 期間於 stderr 輸出以換行分隔的進度事件。對於乾淨 Omnitron 簽出中未變更的開發範圍，`pnpm exec xec update local-auto --status` 可檢查目前的回執，而 `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` 則會透過 `local-sync` 預覽或套用下一個符合資格的提交（在沒有變更時，會重複使用先前 `--dry-run` 所驗證的已安裝執行時期及相符的已準備計畫）。設定 `OMNITRON_DEV_BUILD_ENV` 可將額外的編譯器環境變數加入可重複使用本機建置的允許清單中。

若要查看本機更新期間的進度，請執行 `omnitron runtime update status`。即使在守護程序停止或候選版本無法使用時，代理程式仍可使用 `omnitron --json runtime update status --journal` 來讀取回執。`receipt.phaseEnteredAt` 會記錄更新程式首次進入各個階段的時間。若需要已驗證的可執行檔路徑，請執行 `omnitron --json runtime update status <digest>`。

從乾淨的 Omnitron 簽出執行 Xec 以準備更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在套用之前，請先審查回傳的範圍、就緒條件與復原限制。`pnpm exec xec update local-sync --review <digest>` 會執行轉換，並可能重新啟動所列出的應用程式。若遇到回應中斷，請檢查 `pnpm exec xec update local-sync --status`；切勿重複執行不確定的操作。若候選版本已提供經過審查的狀態服務，請使用 `pnpm exec xec update local-sync --review <digest> --reconcile`。還原請使用 `pnpm exec xec update local-sync --review <digest> --rollback`。快取目錄必須為目前使用者私人擁有。對於相同的提交與原生 Node 產生器，Xec 會重複使用已驗證的執行時期；若簽出內容有變更，則需要重新準備。在開發簽出中，它也會探索符合該確切提交、平台、架構與 Node 版本的已完成本機發行建置。位元組在使用前會於本機完成驗證，無須再次建置、複製封存檔或發出 CI 請求。若選取的構件無效，驗證將會失敗，而不會靜默退回使用其他建置。準備階段不會啟用該執行時期。

**自 Omnitron 0.4.13 起：**主機準備會保留其已驗證目標的程序本機檔案系統證明。重複使用時會檢查每個項目的識別身分、權限、擁有權與變更時間，而無須重新讀取相同內容。任何變更的檔案、連結或資訊清單都會使該證明失效；即使還原舊的位元組也無法使其恢復有效。新的程序或不同的複本皆會獨立進行驗證。序列化路徑與 SHA-256 絕不構成跳過驗證的授權。

封裝作業最多可同時複製四個獨立套件。安裝作業最多可同時將 16 個一般檔案寫入磁碟，接著在其子系之後處理目錄。每個階段都會等待其已准許的 I/O 完成後才回傳失敗，且安裝僅在驗證與持久性皆成功後才會發佈。這些上限可在不改變備份、即時狀態或回復准入的前提下減少序列工作。

在包含 `1ffcb13c` 的 Omnitron 儲存庫建置中，`local-stage` 會在封裝執行時期安裝完成後立即回傳安裝回執。`local-sync` 則會回傳已準備的計畫以供審查。另有獨立程序負責回收暫存建置目錄。檢查清理狀態時，請維持使用相同的 `OMNITRON_DEV_CACHE`。

執行 `pnpm exec xec update local-cleanup --status` 可檢視每個已註冊的工作區、其最近一次移除嘗試、任何錯誤，以及來自 `$OMNITRON_HOME/runtime/accepted-cleanup.json` 的 `automatic` 驗收後清理工作程序狀態（`queued | started | deferred | complete`，亦會在 `xec update local-sync --status` 與 `xec update local-auto --status` 中顯示為 `cleanup`；自動汰除僅在連續不斷的已驗收擁有者交接鏈中釋放 `runtime/local-updates/` 內的過時角色參照），或者執行 `pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>` 來檢查並汰除 `$OMNITRON_HOME/runtime/releases/` 下未被參照的已安裝執行時期（會保護最新的 5 個版本、近期存取過的樹狀目錄，以及作用中／回復／Docker 參照）。若發生中斷，請執行 `pnpm exec xec update local-cleanup` 以恢復作業。乾淨的本機提交會在 `.runtime-build.lock` 下重複使用已驗證的凍結 `node_modules` 樹狀目錄（可跨獨立的 `pnpm exec` 簽出運作、在嚴格巢狀的 `verifyDepsBeforeRun=error` 下針對單一新增子路徑匯出重複使用封裝的工作區連結、在遇到缺失連結或外部硬連結時於讀取酬載前快速失敗，並在 macOS 上依存放區寫入順序讀取 APFS 複本），而建置空間檢查會自動偵測 macOS 磁碟映像檔底層磁碟區（可使用 `OMNITRON_DEV_CACHE_RESERVE_MIB` 提高 1/64 容量下限，範圍限制為 1–8 GiB）。支援的 Xec 更新子指令亦包括 `xec update revalidate`、`xec update reattest`、`xec update deploy`（同時支援 Linux systemd 與使用者管理員 `kind: 'user'` 原則）、`xec update host-auto`、`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`（透過獨立的已驗證操作員封存未確認的直接準備）、`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`（在已驗收的直接安裝或已驗證的歷史重新定位後汰除過時的 `pending: 'prepare'` 日誌項目；絕不用於不確定的套用）、`xec update fetch <commit> ... --baseline-catalog <file>`（將封存檔下載與讀取器鎖定分離）、`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`（產生唯讀 Pipeline 以測量已配置的 Linux 磁碟使用量）、`xec host-operator <commit> ... --user-pair`（在 `$OMNITRON_HOME/user-pair-operators/<review>` 下註冊已驗證的使用者管理員封存檔），以及 `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`（以有限範圍下載恢復中斷的 GitHub 發行準備）。工作程序在移除前會檢查目錄的識別身分與建置鎖定。在整個清理過程中，已安裝的執行時期與更新回執仍維持可用狀態。

相對於正在執行的工作，準備階段屬於唯讀操作。其計畫會明確列出套用更新時可能會取消的本機擁有之備份嘗試。還原作業、未知結果以及未確認本機擁有權的操作仍會阻擋准入；它們絕不會被視為已成功取消。

在最終驗證期間，已準備應用程式的健康狀態始終作為驗收基準線。執行 `apply` 時，若健康狀態惡化，系統會在准入或程序變更前予以拒絕；審查過的計畫不會被替換為較弱的基準線。僅有健康狀態改善時才會保留原摘要。其他變更（包括應用程式世代、組態、角色與基礎架構）仍需通過現有檢查。冷啟動基礎架構預覽會驗證保留的專案簽出閘道世代，並以具型別的 `issue` 代碼標記拒絕原因（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`probe-unverified`、`probe-pending`、`peer-unverified`、`peer-unhealthy`），藉此將不健康或未驗證的對等服務與閘道本身區分回報（且未變更的即時配置上的 `probe-pending` 可於啟動後觀測期限內穩定就緒）。這並不會使工作程序輪替與先前的計畫相容。請參閱[實作與啟用邊界](./backend-handoff.md#choose-the-update-mechanism)。

私有重新啟動快照會保留其完整的完整性摘要。比較其重新啟動意圖時僅排除專案的 `loadedAt` 時間戳記，因此重新載入相同的定義不會使計畫失效。組態、啟動順序、環境、發行版本選擇以及擁有者／清冊識別身分仍維持繫結。

最終驗收會在單一 15 分鐘期限內觀測角色、應用程式、健康狀態、來源監看、保留的啟動定義、Console 與原生容器。明確處於待定狀態的啟動或就緒觀測可於該時限內穩定就緒。若意圖變更或存在外部擁有權，系統會立即拒絕。讀取遺失或觀測逾時會記錄 `recovery-required`，而不會自動汰除可能健康的候選版本。請檢查回執並協調完整的服務狀態，或請求復原；這兩項操作都不會重複執行不確定的啟動。

以 `af43c7e3` 建置的 CLI 會在 `details.timeoutMs` 中回報逾時的預算時間。當子系統提供待處理觀察資訊時，`details.lastObservation` 會指出其階段、原因以及任何回報的 PID。當你離線檢視更新時，相同的理由也會出現在 `receipt.error` 中。`console` 觀察資訊可以識別待處理的 Console 發佈，而 `applications` 觀察資訊則可以指出正在等待新程序世代的應用程式名稱。

套用經過檢視的摘要時，會先記錄 `draining`。在包含 `d52ccdde` 的建置版本中，帶有 `consolePublication` 的計畫會在目前的 Console 與應用程式持續提供服務的同時，配置新的 nginx 容器。其原生 ID、連接埠、組態以及掛載的建置內容必須與計畫相符。收據會在 `consoleAllocation.target` 中記錄配置開始與完成的時間。一旦舊的 Console 釋放其位址，控制器便會啟動該同一個容器，並透過 HTTP 讀取其建置戳記。遺失的 Docker 回應會依據已記錄的 ID 進行協調比對。

在執行 `d52ccdde` 的 macOS 執行個體上，launchd 可能已完成停止服務，但原本的 nginx 容器仍然佔用著 Console 名稱與連接埠。在這種情況下，更新會回報 `The canonical Console belongs to another allocation`，並暫停啟動應用程式。相同的錯誤也可能會在此建置版本上阻擋復原。在排程由操作人員協助的復原作業之前，請先檢視 `plan.consolePublication.containerId` 中的原始 ID、配置收據以及透過 HTTP 提供服務的建置版本。在確認服務身分之前，請保留現有容器及其組態。

以 `d1068168` 建置的協調器會在受監管的關機之後，驗證是哪一個容器持有公開名稱。在啟動選定的控制器之前，它會依據完整的 Docker ID 釋放經過檢視的前一代容器。如果 Docker 遺失回應，復原程序會使用相同的汰除收據來觀察該 ID。若公開名稱對應到不同的容器，則會阻擋此操作。重新檢查已就緒的配置時，會保留它首次變為就緒的時間。

在准入階段，控制器會暫停新的備份，並可取消計畫中所列的未完成嘗試。已經完成的嘗試只會進行觀察而不會重播。接著，控制器在停止任何程序之前，會要求一份新的復原憑證以及未變更的重啟意圖。若有新的備份嘗試或作用中的修訂版本變更，則需要重新檢視。提供服務的控制器會宣告 `runtimeRestartAdmissionProtocol: 1` 作為此准入合約。

此暫停狀態在後端替換期間依然有效：新控制器在恢復排程與允許備份效果之前，會先讀取同一份原生更新收據。即使 CLI 回應遺失，已儲存的排程仍會在 `accepted`、`rolled-back` 或 `aborted` 寫入保存後恢復執行。在暫停維持期間，單一限定範圍的觀察器會在一秒後重新檢查收據。它絕不會清除未知的備份宣告，也不會改寫操作人員的排程。`omnitron backup schedules` 會回報此暫停狀態；若證據遺失或無效，其 JSON `admission` 欄位會包含更新摘要／階段，或一個 `unconfirmed` 原因。

如果准入在關機前失敗，更新會釋放自身的暫停狀態並記錄 `aborted`；應用程式會繼續執行，而不會進行回滾重啟。遺失釋放確認訊息會在收據中留下 `draining`。復原該階段只會釋放同一計畫的准入狀態，不會停止或還原應用程式。`omnitron backend status` 會持續回報所有活動與復原阻礙項目。

除非每個堆疊都已經有完全符合的已儲存基礎設施保留檢視，否則回滾後端也必須支援經過檢視的堆疊啟動。安裝新的候選版本並不會為先前的執行時期新增此能力。對於較舊的安裝環境，請先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 檢查僅限後端的轉換。在檢視並啟用該轉換後，再次準備 `local-sync`。僅限後端的步驟會保留擁有者與應用程式；後續的本機計畫則涵蓋它們的重啟作業，並保留已升級的後端以供擁有者回滾。請參閱[後端交接](./backend-handoff.md)以了解其範圍與復原合約。

程式化驗證器會從 `@omnitron-dev/omnitron/runtime-artifact` 匯入 `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest` 或 `runtimeDigestRecord`。`inspectRuntimeArtifact` 會為已驗證的檔案系統快照（`RuntimeArtifact`）傳回一個 `assertUnchanged()` 檢查函式，並接受一個選用的 `readDetails` 回呼函式，該回呼會在摘要驗證與最終的單次最新狀態檢查之間執行。快照若有變更就會使該證明失效；它並非可持久保存的執行或啟用授權。

## 追蹤部署 {#trace-a-deployment}

開啟 **專案 → 部署** 並選擇目標堆疊。將發行 ID 與接收端對應至你正在追蹤的操作。完成的傳輸僅能確認已送達。在關閉視窗之前，請檢查啟動狀態以及每個世代的健康狀態。

| 階段 | 命令與證據 |
| --- | --- |
| 建置 | `omnitron release plan-build <project> <stack>` 會針對選定的發行者以及鎖定的專案與框架提交寫入 Pipeline 定義。請在儲存前檢視其輸出檔案。 |
| 檢視 | `omnitron pipeline show <id>` 會讀取已儲存的定義，包括環境變數值。請妥善保密輸出內容。若要查看執行狀態，請使用 `omnitron pipeline status <runId>`。 |
| 驗證復原複本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 會在已註冊的節點上驗證已停止的 PostgreSQL 與 MinIO 複本。 |
| 演練遷移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 會使用實體驗證執行記錄。接著 `omnitron stack rehearse-migrations <project> <stack> <release>` 會在該私有複本上執行經過檢視的應用程式登錄。 |
| 在寫入後測試退回 | `omnitron stack plan-recovery <project> <stack> <release>` 會產生一個繫結至退回發行版本、探測提交與 QA 節點的定義。其 QA 步驟會使用鎖定的驗證器與輸入執行 `omnitron pipeline qualify-recovery`。 |
| 檢查准入 | `omnitron stack check-release <project> <stack> <release>` 會回報目標是否接受此發行版本。請在停止任何服務前檢視其阻礙項目。 |

### 復原遺失的回應 {#recover-a-lost-reply}

請先使用 `omnitron pipeline reconcile <runId>` 檢視原始執行記錄。協調比對會讀取收據。僅憑遺失的回應並無法判斷接收端是否已經採取行動。

- 針對選定的發行版本，使用 `omnitron stack confirm-start <project> <stack>` **確認執行中的世代**。請提供原始的 `--release`、`--manifest` 摘要與 `--node-id`。這會檢查執行中的應用程式，而不會啟動另一個複本。
- 針對完全停止作業，使用 `omnitron stack confirm-stop <project> <stack>` **確認原始操作**。請將 `--operation`、`--source-node` 與 `--source-host` 對應至經過檢視的停止作業。
- 針對中斷的本機更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 會預覽在先決條件失敗後被略過的應用程式。在提供 `--review` 之前，請先驗證建議的清單。

### 檢視中斷的安裝 {#inspect-an-interrupted-installation}

針對中斷的被動階段，請搭配合格的檢視器使用 `omnitron fleet rollout inspect-stage-fence <node>`。對應的 Linux 管理員命令為 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本機對應命令 `omnitron service recover-stage-fence` 之前，請先保留觀察結果並驗證主機與重新開機的證據。

`omnitron service recover-installation` 會檢視已終止的安裝程式及其租約。在已註冊的執行個體上，僅汰除經過檢視的租約。內部的 `omnitron fleet retain-bundles` 步驟屬於受管工作流程的一部分。請將其收據與執行記錄一同保存。

## Daemon 生命週期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在背景啟動 daemon。系統會自動偵測目前工作目錄或任何上層目錄中的 `omnitron.config.ts`。

| 選項                         | 效果                                                  |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | 明確指定 `omnitron.config.ts` 的路徑                  |
| `-p, --project <name>`       | 初始專案名稱（預設：從 CWD 自動偵測）                 |
| `-f, --foreground`           | 讓 daemon 附掛於終端機或監管程式上執行                |
| `--no-infra`                 | 略過 Docker 基礎設施佈建                              |
| `--no-watch`                 | 在整個 daemon 範圍內停用檔案監看                      |
| `--master`                   | 初次執行：設定為叢集中的 master                       |
| `--slave [host:port]`        | 初次執行：設定為 slave；可選填 master 位址            |
| `--webapp` / `--no-webapp`   | 切換自動啟動 Console UI                               |

前景啟動會將控制權交還給 daemon 生命週期，而非 CLI 結束處理常式。該處理程序在初始化後會繼續提供 RPC 服務；其關閉作業由 Titan 負責處理。如果 daemon 已在執行中，再次執行 `up --foreground` 時會回報該狀態並直接返回，不會啟動第二個控制器。

### `omnitron down` {#omnitron-down}

停止 daemon——正常停止此獨立安裝執行個體所擁有的每一個受管專案、堆疊與基礎設施容器。支援全域 `--json` 選項，若關閉失敗或無法連線至 daemon，則會以非零結束碼結束。

### `omnitron release preflight` {#omnitron-release-preflight}

檢查建置工具的可用性、已設定的建置器容量、執行中與佇列中的工作，以及共享存放區發佈的支援狀態。支援 `--json` 以用於 CI 或管線關卡。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器建置工作，可選擇限制為單一已註冊的 `[project]`。支援 `--json` 以供代理程式或 CI 用戶端使用。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

依據 ID 讀取單一建置工作，包含其關卡、進度與最後一次錯誤。傳入 `--follow` 可持續觀察階段轉換直到工作完成；支援 `--json`。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

依據 ID 取消一個排隊中或執行中的建置工作，且不會干擾其他專案所佔用的插槽。支援 `--json`。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用與 Console 部署對話框相同的唯讀方法，讀取本機或遠端堆疊的部署准入決定。支援 `--json`，若遭拒絕則會以非零結束碼結束。

| 選項 | 效果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：審查在相同擁有者與保留的容器上重新啟動應用程式的變更 |
| `--add-application <name>` | 搭配 `--infrastructure preserve`，在支援 `stoppedStackReconciliation` 的接收端上審查新增單一獨立應用程式（無啟動相依性或移轉） |
| `--return-expansion <digest>` | 搭配 `--infrastructure preserve`，審查從單一應用程式擴展返回的變更（將產生的審查摘要傳遞給 `stack start --deployment-review <digest>`） |
| `--prepared <digest>` | 重新檢查精確的已備妥替換來源 |
| `--recovery-release <id>` | 審查已驗證可在已移轉結構描述上執行寫入的返回版本 |
| `--recovery-run <uuid>` | 復原版本的原生驗證執行 ID |
| `--recovery-probe <commit>` | 已驗證之應用程式復原探針的完整 Git 提交雜湊 |
| `--first-write` | 檢查受監管的應用程式與累加式移轉的首次寫入准入資格 |
| `--verify-run <uuid>` | 在首次寫入檢查期間重新讀取原生的已關閉實體複本 |

### `omnitron ping` {#omnitron-ping}

探測 daemon 是否在其通訊端（socket）上回應。結束碼 `0` 代表可連線；非零代表 daemon 已停止或無法連線。支援 `--json`。

### `omnitron kill` {#omnitron-kill}

當 `omnitron down` 沒有回應時，強制終止本機 daemon 處理程序。此操作不會執行正常的應用程式排空；事後請檢查執行中的處理程序與擁有者收據。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向作業系統註冊平台的處理程序。在常駐（resident）模式下，擁有者會維持應用程式執行，而獨立的守護程序（guardian）會監管後端。在耦合（coupled）模式下，daemon 同時也擁有應用程式處理程序，因此其故障可能會中斷這些應用程式。作業系統監管與應用程式監管各自承擔不同的職責。

| 指令 | 效果 |
| ---- | ---- |
| `omnitron service install` | 註冊作業系統監管；常駐模式要求後端與擁有者皆已停止 |
| `omnitron service install --prepare` | 在不停止處理程序的情況下準備獨立的擁有者／後端服務定義 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 將已安裝的擁有者版本與所選的守護程序／後端分開準備 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 專屬的 Linux 服務帳號發佈其經過檢查的監管記錄，並保留前一筆記錄。 |
| `omnitron service system-pair <action>` | 主機管理員審查、安裝或啟動專屬的 systemd 配對。安裝與啟動皆需要完全相符的審查結果。 |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 在專屬的 Linux 服務身分下讀取兩者保留的執行時期預覽。 |
| `omnitron service system-transition <operation>` | 監管經過審查的 systemd 配對轉換（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`）；在替換不相容而遭拒絕的直接操作員時，`--recovery-review` 也接受前一個 `prepared.json` 的 SHA-256 雜湊值（隱藏命令 `omnitron service system-seal` 會封存未確認的直接準備作業）。 |
| `omnitron service receiver-completion --request <base64url>` | 透過獨立檢查器，從保留且經過驗證的來源完成尚未解決的被動接收端安裝，而無需重新執行上傳。 |
| `omnitron service receiver-retention --request <base64url>` | 在一般後續安裝完成後，僅淘汰先前被動接收端階段中經過驗證的重複 `source/` 與 `runtime.tgz`。 |
| `omnitron service user-enrollment --request <input>` | 唯讀的 Linux 使用者管理員註冊檢查（必須搭配 `--json`；不會發出租約質詢或任何變更）。 |
| `omnitron service user-operator <operation> --review <digest>` | 在作用中的 Fleet 租約下接收或檢查已驗證但尚未啟用的 Linux 使用者管理員操作員（`inbox`、`place`、`inspect`）。 |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | 在作用中的 Fleet 租約下準備 Linux 使用者管理員提案，且不發出任何變更。 |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | 在已註冊的主機上繫結經過驗證的操作員與 Fleet 使用者計畫（或檢查保留的核准記錄）。 |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | 在作用中的 Fleet 租約下執行一次（`execute`）或觀察（`observe`）完全相符且已核准的使用者管理員指令（隱藏的 `omnitron service user-pair-maintenance --selector <hex>` 背景工作者會處理經審查的閘道保留）。 |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | 在 Linux 系統傳遞轉換期間檢查或復原舊有的被動暫存柵欄（staging fence） |
| `omnitron service recover-installation` | 檢查或復原中斷的作業系統服務安裝 |
| `omnitron service uninstall` | 停止受監管的 daemon 並移除該服務 |
| `omnitron service status` | 顯示作業系統是否正在進行監管及其回報狀態 |

準備作業預設會將兩個角色都設為所選的已封存執行時期。`--owner-runtime` 則會依其完整的 SHA-256 雜湊值選擇另一個已安裝且經過驗證的擁有者。其原生可執行檔與宣告的功能必須滿足所選後端的要求。在完成經審查的關閉程序後，請使用相同的擁有者雜湊值、所選後端雜湊值與服務範圍進行安裝。在服務停止期間可重複執行 `service install --prepare` 來檢視不同的已安裝角色。已儲存的計畫必須仍屬於相同的執行個體、執行目錄、範圍與原生服務；其經過驗證的私有環境（包括目前 Shell 中缺少的密鑰）會完全保留。無效的已儲存記錄將會拒絕準備作業。安裝程序會在執行時期操作鎖定下維持嚴格的角色比對，並要求所有處理程序已停止且原生服務處於靜止狀態；僅憑缺少 PID 並不足以認定為已停止。此程序不會自動停止服務、選擇備援方案或自動升級舊擁有者的功能。僅限後端的更新請使用 `backend upgrade`，並保留目前的擁有者。

| 平台 | 範圍 (`--scope user\|system`) | 寫入的檔案 |
| ---- | ----------------------------- | ---------- |
| macOS | `user`（master 的預設值） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（在常駐模式下另加 `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（在常駐模式下另加 `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（在常駐模式下另加 `omnitron-owner.service`） |
| Linux | `system`（slave 的預設值） | `/etc/systemd/system/omnitron-daemon.service`（在常駐模式下另加 `omnitron-owner.service`） |

**重新啟動僅限當機情況**，因此 `up` 與 `down` 仍保有原本的語意。正常執行 `omnitron down` 會以狀態碼 0 結束並維持停止狀態；若發生當機或收到 `SIGKILL` 而異常結束，系統便會將其重新啟動（在 launchd 上為 `KeepAlive={SuccessfulExit:false}`，在 systemd 上為 `Restart=on-failure`）。安裝此服務並不會剝奪您使用 `down` 指令的能力。

在耦合模式下，監管程式執行的與 `omnitron up` 分岔執行的是同一個 `daemon-entry.js`——也就是兩個啟動器共用同一條 daemon 程式碼路徑——而該進入點具備單一執行個體 PID 防護機制，因此兩者永遠不會同時繫結。

## 開發 SDK {#development-sdk}

自 Omnitron 0.4.9 起，啟動或重新啟動原始碼應用程式時，會在啟動前重新整理其現有的 esbuild 內容（context）。即使應用程式原始碼檔案未變更，已修復的套件安裝仍會重新解析。CLI 與 RPC 僅會針對已確認上線的應用程式回報成功；在重試之前，請先檢查失敗或進行中的啟動作業。

| 指令 | 結果 |
| --- | --- |
| `omnitron sdk init` | 準備取用端工作區的 pnpm hook 與發佈鎖定檔 |
| `omnitron sdk dev [checkout]` | 選取本機 SDK 並進行監看；`--stack <name>` 可啟用受監看本機應用程式的重新整理；`--reuse-only <digest>` 可重複使用已驗證的建置而無需重新建置 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 建置 SDK、在已檢閱的基礎設施上啟動已停止的本機工作樹並持續監看。加上 `--no-watch` 可執行單次作業。 |
| `omnitron sdk status [--stack <name>] [--explain]` | 驗證匯入並顯示使用中的來源。針對堆疊，會將其 SDK 輸出與目前的擁有者世代以及記錄的重新整理收據進行比對。`--explain` 會對本機登錄檔中繼資料、簽出修訂版本／樹、鎖定檔／輸入、已解析的 SDK 版本及 `previous.identity`（`device-changed-without-uuid`；新的 macOS 收據會繫結 APFS 磁碟區 UUID 與 inode）執行離線診斷，且不聯繫擁有者（`admission: "not-checked"`）。支援全域 `--json`。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 在未變更的已接受登錄檔 SDK 上，確認一次全新的 `preserve` 啟動（或僅限於已宣告 `staticCheckoutFiles` 的變更），而不影響其他堆疊。接受符合儲存庫物件格式的完整小寫 SHA-1（40 個十六進位字元）或 SHA-256（64 個十六進位字元）取用端提交 ID。 |
| `omnitron sdk prepare [checkout] --check` | 判斷下一次開發選取是否需要復原快照。省略 `--check` 可在取用端提供服務期間保留該快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 對照擁有者檢查已記錄的 SDK 啟動狀態。省略 `--check` 可確認已獲認可的啟動作業。 |
| `omnitron sdk adopt --stack <name> --check` | 在取用端停止的情況下檢閱目前的檔案。`--review <digest>` 會接受已檢閱的狀態，並將先前未確定的嘗試保留在歷史記錄中。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 還原或準備已檢閱的凍結登錄檔 SDK 移轉，並附帶明確的回滾產物（驗證完整的 SHA-1/SHA-256 取用端物件 ID；在沒有先前 SDK 收據的首次移轉中，可在 `plan.before.rollbackPatch` 下保留一個確切已提交的 `@omnitron-dev/prism` 修補檔以供回滾；當檢查釘選不同 pnpm 版本的對等本機專案時，請將 `OMNITRON_SDK_INSPECTION_PNPM` 設為絕對 pnpm 執行檔路徑） |
| `omnitron sdk vendored` | 還原已提交的 SDK 封存檔，並驗證其鎖定檔完整性、已安裝檔案及遞移套件 |
| `omnitron sdk recover [--stack <name>]` | 在不重新建置或安裝的情況下，還原已保留的 SDK 位元組與相依性繫結 |

每個指令皆接受 `--project-dir <path>`。開發人員的選取僅限於本機。監看器會在 `sdk dev` 的前景執行；儲存選取設定並不會建立背景監看器。請保持該指令執行，或在結束後重新恢復執行。

`recover` 需要具備已驗證檔案所有權的保留移轉記錄，且原始碼應用程式必須處於停止狀態。搭配 `--stack` 時，它也會檢查指定的本機堆疊。它會拒絕覆寫在建置或安裝中斷前尚未記錄所有權的無關編輯內容或輸出檔案。復原作業僅會還原位元組與繫結，不會重新啟動應用程式或證明其就緒狀態。在恢復工作前，請先檢查 `sdk status` 與已檢閱的堆疊狀態。

自 Omnitron 0.4.9 起，`sdk status` 也會驗證目前的 Turbo 建置輸入、原生 Node 產生器與輸出摘要。唯有當它們與已儲存的建置檢查點相符時，才會回報為目前的建置。若原始碼或相依性已變更、建置未完成或檢查點較舊，則需使用 `sdk dev` 重新建置；檢查作業絕不會安裝、建置或重新啟動應用程式。

針對執行已確認登錄檔 SDK 安裝的堆疊，`sdk status --stack` 也會驗證由一連串已接受的 `local-sync` 執行時期更新所產生的新應用程式世代（當已連結的 `registeredPath` 解析為其實體 `root`，且提供服務的世代、擁有者 ID、保留的停止 ID 與清單在 prepare、admit、restore 與 accept 各階段皆相符時，會使用由 `runtime update prepare` 所附加的唯讀 `registrySdk` 基準）。`registrySdk` 僅作為 `sdk status --stack` 的基準證據——它絕不會變更安裝收據，也不會授權 SDK 選取、復原、對帳或遷移，且無法由已中止的計畫、回滾、單純的停止／啟動、`preservationRenewal` 或已變更的簽出產生。在 SDK 保留期間，進度列最多每 2 秒（以及在 `verify` 時一次）回報一次已完成的一般檔案數、符號連結數與邏輯 MiB。

SDK 監看功能使用 Xec Loader 進行檔案系統觀察。自 Omnitron 0.4.9 起，受監看的目錄與共用檔案會遵循 Turbo 任務圖；由 Turbo 輸入決定變更是否需要進行建置。請在 Turbo 中宣告建置輸入，包括產生器與共用設定。不受支援或無邊界的監看根目錄會產生明確的錯誤。系統會偵測原子性儲存、合併變更，並在建置完成後處理建置期間所做的編輯。產生的輸出與已安裝的相依性不會觸發重複建置的迴圈。取消作業會關閉監看器並等待使用中的建置穩定結束。
請參閱[本機 SDK 開發與登錄檔部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 專案管理 {#project-management}

*專案*是指包含多個具名堆疊的單一儲存庫。只需註冊儲存庫一次；子目錄設定會將堆疊貢獻給該擁有者。有關組合與安全整併的說明，請參閱[專案與堆疊](./projects.md)。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 註冊儲存庫一次 |
| `omnitron project configuration list <project>` | 列出擁有的設定來源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 匯入每個來源堆疊；選用的 `--registration` 可保留較舊的命名空間 |
| `omnitron project configuration detach <project> <name>` | 在不重新啟動應用程式的情況下，將已匯入的來源還原為獨立註冊項目 |
| `omnitron project topology`（可選專案，`--stack <name>`） | 已設定的相依性與涵蓋範圍警告；支援全域 `--json` |
| `omnitron project list`（別名 `proj list`） | 列出已註冊的專案 |
| `omnitron project remove <name>` | 取消註冊（不會刪除檔案） |
| `omnitron project scan` | 掃描應用程式啟動引導並回報其基礎設施需求 |

別名：`omnitron proj` 的功能與 `omnitron project` 相同。

## 堆疊管理 {#stack-management}

*堆疊*（stack）是專案中的具名環境（常見值為 `dev`、`staging`、`prod`）。堆疊會將部署與基礎設施的範圍限定在專案中一部分的應用程式。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（別名 `stacks list`） | 列出所有專案中的所有堆疊（可用 `-p, --project` 篩選） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 建立新的堆疊（`-t, --type local\|remote\|cluster`，預設為 `local`；`-a, --apps` 為逗號分隔的名稱或 `all`，預設為 `all`） |
| `omnitron stack delete <project> <stack>` | 刪除堆疊 |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | 堆疊內各應用程式的狀態（以及選用的遠端部署確認等待） |
| `omnitron stack progress <project> [stack]` | 依堆疊、節點與應用程式顯示最新的遠端傳輸觀測結果，包含其操作 ID 與任何版本 ID |
| `omnitron stack diagnose <project> <stack>` | 啟動前的唯讀先決條件檢查與預計變更 |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | 管理員預覽或確認[保留容器觀測結果](#revalidate-local)（`--checkout-restart` 用於銜接早於簽出閘道重啟復原機制的舊版地端後端）。會維持應用程式原本的停止或執行狀態。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 管理員在具保留容器的執行中地端工作樹堆疊上，預覽或確認[地端閘道 Lua 重新載入](#reload-local-gateway)（`--revalidate` 用於在 Docker 重啟後進行檢查）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [在冷啟動後檢視地端閘道變更，而不啟動應用程式。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 從已設定的儲存區擷取缺少的版本、檢查目標准入狀態，並在地端或遠端堆疊上暫存封存檔 |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | 啟動堆疊。明確指定的版本會成為持久的地端選擇，後續啟動會重複使用該版本。搭配 `--infrastructure preserve` 時，`--add-application` / `--return-expansion` 可套用或復原單一應用程式擴充。 |
| `omnitron stack start <project> <stack> --working-tree` | 從已註冊的原始碼啟動已停止的地端堆疊，並清除其版本選擇。僅限版本的堆疊會拒絕此選項。 |
| `omnitron stack resume <project> <stack>` | 在已確認的叢集停止後，於節點上恢復保留的版本。部分成功或未確認的結果會以非零狀態碼結束。請在 `--json` 輸出中檢查每個節點。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 檢查每個目標。預設行為會停止應用程式與容器並保留磁碟區。加上 `--keep-infrastructure` 則只停止應用程式，同時保留容器與擁有權。執行時請使用相同的模式與摘要。 |
| `omnitron stack runtime <project> <stack>` | 顯示執行時期詳細資訊（容器、連接埠） |

僅停止應用程式的維護性停止作業也會停用自動恢復應用程式，並保留已選取的版本。後端或擁有者重啟時不會再度啟動它；請明確執行 `stack start`。兩種停止模式共用相同的權限、審核、執行圍欄與各節點回執。無法確認保留狀態的舊版遠端節點會阻擋準備流程，而不會改採破壞性的後備方案。請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

### 地端 Docker 重啟之後 {#revalidate-local}

如果相同的容器已恢復健康狀態，但其觀測到的世代（generation）有所變更，管理員可以在執行中的後端上檢視證據。這需要一個擁有自身基礎設施的已註冊地端堆疊、一項保留的配置，以及既有的保留啟動核准。

```bash
omnitron --json stack revalidate sample dev
```

在預覽中比對專案、堆疊、容器 ID 與變更內容。在決定是否確認之前，請先檢查 `data.launch`。

| 變更內容 | `data.launch` | 確認後的效果 |
| --- | --- | --- |
| 核准狀態仍然相符 | `unchanged` | 已儲存的啟動核准保持為最新狀態。 |
| 僅原生觀測結果不同 | `renew` | Omnitron 會使用該觀測結果更新核准。 |
| 無法根據新證據重現先前的啟動狀態 | `separate-review-required` | 監控系統會接收新的觀測結果，已儲存的啟動狀態維持不變。 |

如果啟動需要單獨審核，請使用 `omnitron stack start sample dev --infrastructure preserve --dry-run` 進行檢查。

若要確認，請將完全相符的 `data.digest` 傳遞給 `omnitron stack revalidate sample dev --review <digest>`。這會再次檢查容器。若出現替換容器，或擁有者、設定或連入繫結有所變更，將會阻擋確認。這兩個步驟都不會啟動應用程式、佈建容器、選取版本或執行遷移。

### 重新載入地端閘道 Lua 模組 {#reload-local-gateway}

在一個執行中、獨立擁有且具有保留閘道容器的地端工作樹堆疊上，管理員可以檢視並重新載入於兩個不同 40 字元 Git 提交之間變更的單一既有 `lua/*.lua` 檔案（權限模式 `0644`），而無須停止應用程式或替換容器。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

預覽會從地端 Git 物件讀取這兩個提交，驗證 HEAD、Git 索引與實際掛載的檔案皆符合 `--to`，驗證四個唯讀閘道掛載（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），並傳回 `operation: "reload"`（或當先前已確認的重新載入僅等待監控協調時傳回 `"adopt"`）以及 64 字元的 SHA-256 `digest`。請使用 `--review <digest>` 確認：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重新載入會測試 OpenResty 設定、在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下記錄私密意圖回執、傳送一次 `HUP` 訊號、等待同一主程序下的替換工作程序就緒，並僅在 `launch` 為 `renew` 時更新已儲存的啟動核准。如果在確認期間遺失 RPC 確認訊息，CLI 會以非零狀態碼結束並回報 `outcome: "unknown"`，且不會自動重試；請先檢查堆疊並再次預覽，再採取其他動作。

對於已停用的地端堆疊，請搭配目前已完成之 `--keep-infrastructure` 停止作業使用 `--retained-stop <uuid>`（在沒有執行中基礎設施監控程序的冷閘道停止情況下，`stack stop --keep-infrastructure --dry-run` 會設定 `coldGateway: true`，並需要獨立的資產清冊確認與明確的 `--review <digest>`，同時記錄 `retainedGatewaySha256`）。`--revalidate` 與 `--retained-stop` 互斥，且 `--retained-stop` 必須為小寫 v4 UUID。請檢查每個保留容器的 ID、啟動時間與 Lua 雜湊值。加入 `--review <digest>` 時請維持相同的提交與停止 UUID。預覽與確認都會回報 `savedStart: null` 與 `launch: "separate-review-required"`。應用程式會維持停止狀態。此閘道回執並不授權執行 SDK、備份或資料庫遷移。

### 使用保留的基礎設施重新啟動 {#restart-with-preserved-infrastructure}

對於保留的版本，執行前請先檢查保留啟動狀態：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在經過審核的停止作業後，使用傳回的摘要來執行該確切的啟動：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留啟動會重新檢查版本准入狀態與原生基礎設施證據。它會略過佈建、設定、遷移、靜態資源上傳與環境佈建；若有任何不符，將會拒絕啟動。執行時期或安裝路徑的變更可能會使先前的摘要失效，進而需要重新審核。

`stack stop --keep-infrastructure` 會持久選取保留原則。普通的啟動或自動啟動無法在未告知的情況下將其替換為協調模式。明確指定的 `--infrastructure reconcile` 是一項須單獨審核的佈建、設定與遷移操作。關於職責邊界，請參閱[基礎設施擁有權](./infrastructure.md#infrastructure-ownership)。

在首次啟動前或變更環境後：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

相同的報告也會顯示在 Console 的 **Stacks → Diagnose** 下。JSON 包含 `checkedAt`、`durationMs`、`status`、結構化的 `checks` 以及明確的 `deferred` 涵蓋範圍。結束代碼 `0` 表示先決條件檢查通過，可能伴隨預計建立或下載的項目；`1` 表示發現阻礙項目；`2` 表示證據不完整或請求失敗。先決條件檢查通過並不代表資料庫遷移或應用程式啟動已獲保證，且此步驟不會執行任何佈建或遷移。

地端 Docker 檢查涵蓋宣告的容器擁有權、規格變更、健康狀態、映像檔與具名磁碟區可用性、繫結掛載以及主機連接埠衝突。遠端目標主機的檢查仍明確標示為不完整；`infra inspect` 與 `node check` 可提供補充證據。專案設定指的是守護程序所載入的設定；編輯專案設定檔後請重新載入。

### 將已停止的堆疊移至已審核的節點 {#move-a-stopped-stack}

| 命令 | 建立或確認的項目 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在合格的建置機器上擷取可攜式部署宣告。 |
| `omnitron stack review-host-bindings <project> <stack>` | 讀取該版本與接收端的公開主機設定與單元摘要。 |
| `omnitron host-config attest <profile>` 與 `omnitron host-config receive <ticket>` | 證明已安裝的私密設定，並授權在 Linux 接收端上進行短期被動安裝。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收端的票證安裝已審核的主機設定。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用從標準輸入讀取的加鹽指紋，針對錢包檢查已發行的 Monero 主網子地址。 |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 審核已停止堆疊的版本與接收端。將傳回的摘要傳遞給 `--review` 會記錄該配置位置（請使用 `stack confirm-start --journal-run <ids...>` 確認啟動）。 |

配置位置決策會指定目的地。啟動後請驗證執行時期健康狀態與應用程式資料。[版本生命週期](./releases.md)

## 應用程式生命週期 {#app-lifecycle}

`omnitron watch` 用於控制單一應用程式的原始碼監看。使用 `omnitron watch status <app>` 檢視其註冊狀態（若存在則會印出 `Source build <state> · attempt <N> · accepted <N|none>`），使用 `omnitron watch suspend <app>` 在程序執行期間暫停監看，並使用 `omnitron watch resume <app> <receipt>` 恢復該註冊狀態以因應後續變更。

這些命令接受一個 `[app]` 引數。若未指定應用程式，則會對**所有**受管理的應用程式執行操作。

`start`、`stop` 與 `restart` 僅輸出純文字，且會在開始執行動作前拒絕 `--json` 與 `OMNITRON_OUTPUT=json`。若要以結構化格式觀察執行後的應用程式狀態，請使用 `omnitron list --json`。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron start [app]` | 透過執行中的常駐程式啟動指定的應用程式。全叢集層級的啟動也能啟動已停止的常駐程式。 |
| `omnitron stop [app] [-f]` | 停止所選的應用程式。傳入 `--force` 可請求強制停止。 |
| `omnitron restart [app]` | 停止後重新啟動 |
| `omnitron reload [app]` | 針對指定的 bootstrap 應用程式依序重新載入受監督的子程序，並在首次發生子程序失敗、身分變更或 30 秒健康檢查逾時時停止。傳統（classic）應用程式將會重新啟動。目前的批次命令會觸發完整重新啟動。 |

請使用完整的應用程式名稱（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`），將請求限定在單一程序群組。現有的應用程式會使用其已註冊的啟動定義，包含在專案重新載入之後亦同。若兩個堆疊共用了相同的簡稱，操作人員必須選擇完整名稱。當找不到已註冊的控制代碼時，start 與 restart 會接受來自對應專案與堆疊的宣告。若指定名稱的啟動無法連線至常駐程式，將會回傳錯誤並結束。使用 `omnitron up` 啟動常駐程式時，亦可同時啟動其已設定的堆疊。使用 `omnitron stop all` 可指定所有受管理的應用程式。這些操作都需要可回應的常駐程式。在收到常駐程式無法使用的訊息或連線中斷後，請務必使用 `omnitron list --json` 確認觀測到的應用程式狀態，切勿盲目重試。若要明確關閉常駐程式，請使用 `omnitron down`。

指定名稱的 `stop` 僅控制目前的程序群組；它**不會**在已啟用的堆疊中持久化儲存應用程式排除設定。後續的堆疊啟動或開機復原仍可能再次啟動該應用程式。切勿將成功的停止回執視為連接埠或工作負載身分會持續保留給替代項的保證。`stack stop` 會為**整個堆疊**記錄持久性意圖；在同級應用程式仍保持運作時，它不能用來替代排除單一應用程式的操作。[作用域擁有者合約](./backend-handoff.md#owner-compatibility)提供了底層的隔離機制，但公開的單一應用程式生命週期介面尚未開放該項保證。

## 資訊查詢 {#information}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron list`（別名 `ls`） | 每個應用程式佔一列，接著為每個拓樸程序各佔一列 |
| `omnitron status` | 常駐程式全域概覽（應用程式、運行時間、Leader、基礎設施） |
| `omnitron config [--json]` | 印出解析後的生態系統設定 |
| `omnitron init [--force]` | 在目前目錄寫入入門範本。覆寫現有設定需要確認或明確加上 `--force`。 |
| `omnitron init --existing --check` | 預覽現有套件或工作區的框架宣告與設定。 |
| `omnitron init --existing` | 寫入用於註冊的空白應用程式與堆疊設定。 |

使用 Ctrl+C 取消覆寫提示會保留現有設定並以狀態碼 `130` 結束。非互動式的取代則需要加上 `--force`。自 Omnitron 0.4.15 起，`--automation`、`--database` 與 `--service` 可為新的[專案入門範本](./projects.md#choose-a-project)選擇各自獨立的功能。對於現有的工作區，請參閱[註冊逐步指南](./projects.md#bring-an-existing-project)。

**判讀 `omnitron list` 的子列。** 每個縮排的資料列都代表應用程式程序拓樸中的一個項目，其中有兩個欄位傳達了單一數字無法表達的資訊。

集區項目（即宣告 `instances > 1` 的項目）會執行多個程序，而該列只會印出其中一個 PID，因此它也會一併印出即時的背景工作程序數量：`transform (worker) ×2`。當該數量偏離拓樸宣告的數量時，會以黃色顯示為 `×1/2`；`doctor` 也會將同樣的偏離回報為一項診斷結果。

當沒有任何機制統計該列的重新啟動次數時，`RST` 會顯示 `-` 而非 `0`。監督器（supervisor）會為每個子程序保留重新啟動計數，而集區本身並非監督器的子程序，因此對於集區列而言，如實呈現的結果就是「未追蹤」。若顯示 `0`，會讓「從未重新啟動」與「未進行計數」看起來毫無差別。

`UPTIME` 是該列所印出 PID 對應程序的運行時間，而非整個應用程式的運行時間。在一個已運行一週的應用程式底下，若某個子程序在一小時前剛重新啟動，則該欄位會顯示一小時。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

此命令使用與 Console **System** 相同的有界收集器（bounded collectors）。指定名稱的節點會透過已驗證的網狀網路（mesh）進行查詢。JSON 輸出包含目標、收集計時、完整性以及完整快照。可檢查 `snapshot.unanswered` 以了解個別收集器的失敗情況。結束代碼 1 表示讀數無法取得、已過時、不完整，或是主機時鐘領先過多。JSON 中仍會包含所有成功取得的量測資料。

堆疊啟動也會以 JSON 形式揭露其結果。`outcome: "confirmed"` 要求堆疊處於執行中、所有回報的應用程式皆已上線，且沒有遺漏的基礎設施或節點。部分回應會包含受影響的資源並設定結束代碼 1。傳輸逾時會使結果維持未確認狀態。在重複發送請求前，請先檢查堆疊與部署歷史紀錄。

## 監控 {#monitoring}

常駐模式使用獨立的擁有者與後端守護（guardian）服務。關於前置準備、當機復原、系統範圍與擁有者失敗邊界，請參閱[後端替換](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

即時追蹤日誌。省略 `[app]` 可讀取常駐程式自身的日誌。

| 選項 | 作用 |
| ------ | ------ |
| `-f, --follow` | 串流輸出新增的日誌項目 |
| `-n, --lines <N>` | 顯示最後 N 筆項目（預設 `50`） |
| `-l, --level <lvl>` | `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 的最低嚴重程度。使用 `unknown` 或應用程式定義的層級可進行精確比對。 |
| `-g, --grep <pattern>` | 依訊息正規表示式篩選 |
| `--file` | 從日誌檔案讀取（常駐程式離線時會自動備援切換） |
| `--status` | 顯示本機擷取、持久佇列與資料庫提交狀態 |
| `--node <name-or-id>` | 從單一已註冊的遠端節點讀取複寫紀錄；絕不會備援回退至本機檔案 |

進行正式環境診斷時，請使用完整的應用程式控制代碼：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 會透過註冊表解析節點名稱或唯一 ID 前綴，並使用與 Console 相同的 `OmnitronLogs.streamLogs` 合約。`--node` 與 `--file` 互斥。若要查詢本機，請省略 `--node`。JSON 輸出會記錄來源與節點；空的結果並不代表未曾發生請求。

### `omnitron monit` {#omnitron-monit}

互動式終端機儀表板，即時顯示每個程序的狀態、CPU、RSS 記憶體與重新啟動次數。按 `q` 即可離開；不接受 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

彙整來自 `titan-health` 指標的常駐程式與應用程式健康報告。省略 `[app]` 可取得完整的常駐程式摘要；支援 `--json`，且當整體狀態為降級（degraded）或不健康（unhealthy）時會以非零狀態碼結束。

### `omnitron metrics [app]` {#omnitron-metrics-app}

目前 CPU、記憶體、延遲、RPC 計數器與指標儲存確認（`storage.status`）的快照。支援 `--json`。

| 選項 | 作用 |
| --- | --- |
| `--local-postgres-waits` | 使用本機控制平面 PostgreSQL 設定檔檢查彙總等待時間、資料表計數器、整體資料庫 `databaseBytes`、關聯表大小（`metrics_samples`、`logs`、`sync_ingested`）以及 `metrics_samples` 索引大小與掃描次數 |

### `omnitron telemetry reset` {#telemetry-reset}

管理員可以在 CLI 或 Console 中分別重設指標與操作日誌。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理員可以使用 `--dry-run`（預設行為）預覽所選歷史紀錄的大小。`--scope` 接受 `metrics`、`logs` 或 `both`。`--review` 與 `--receipt` 需要小寫的 v4 UUID，且彼此之間或與 `--dry-run` 皆不可併用；重複的 `--scope`、`--review` 或 `--receipt` 旗標以及多餘的位置引數都會被拒絕。重設會永久刪除控制器 PostgreSQL 資料庫（`public.metrics_samples` 與/或 `public.logs`）中所有應用程式的該項歷史紀錄，包含已同步的複本。稽核紀錄、同步回執、日誌檔案、備份與遠端資料庫則會維持原樣。重設後，佇列中或新產生的項目仍可能會出現。

請在兩分鐘內於相同工作階段與範圍中使用 `--review <uuid>` 確認一次。啟動前驗證失敗會回報 `outcome: "not-started"`。若確認回應遺失，CLI 會以狀態碼 `1` 結束並回傳 `{ scope, outcome: "unknown", receiptCommand }`；此時請使用相同範圍檢視 `--receipt <uuid>`，切勿重複執行重設。

### `omnitron health-check [app]` {#omnitron-health-check-app}

檢查應用程式回報的健康狀態、宣告的就緒狀態（readiness）以及 HTTP/TCP 可用性。即使程序仍在執行或回傳 HTTP 200，也無法覆寫失敗的應用程式檢查。若未指定應用程式名稱，則會涵蓋所有本機應用程式與已宣告的堆疊基礎設施。

使用 `omnitron --json health-check [app]` 可取得相同的結構化報告。當任何檢查結果為降級或不健康時，人類可讀模式與 JSON 模式皆會以狀態碼 1 結束；JSON 輸出會保留個別檢查項目及其原因。

### `omnitron discover` {#omnitron-discover}

透過 `OmnitronDiscovery.scanAll` 掃描本機 Docker 容器與已註冊的 SSH 主機，以找出尚未被註冊表追蹤的 Omnitron 受管理程序與容器。在納管現有叢集時相當實用。

## 擴展 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

調整執行中 bootstrap 應用程式內單一已宣告程序集區的大小。必須指定程序名稱；傳統（classic）應用程式與單例程序無法調整大小。數量必須為正的安全整數。固定集區接受從 1 到其設定之 `maxInstances`（若未設定上限則為宣告的大小）之間的數值。自動集區會保留其宣告的初始大小作為下限，並使用其設定的上限，若未設定則為初始大小的四倍。

此操作僅會變更執行時期的成員數量，直到重新啟動為止。它不會改寫應用程式設定；重新啟動後會恢復為宣告的大小，且自動擴展機制仍保持啟用。執行結果會回報所選集區的觀測數量。對於代理程式，`omnitron --json scale <app> <count> --process <name>` 會回傳請求內容、觀測結果與 `lifetime: "until-restart"`。若已派送的請求逾時或結果不明，請先檢查該集區狀態再重試。

擁有者必須宣告支援 `processPoolResize@1`。較舊版本的擁有者會拒絕此請求且不會變更應用程式。僅更新後端並不會為執行中的擁有者新增此功能。

## 診斷 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

單次掃描整個安裝環境，回報問題並附上可識別問題的證據與修復該問題的指令。

它會直接讀取資料庫而非透過常駐程式，因為即使資料庫結構描述（schema）遺失，常駐程式仍能正常回應 RPC 請求。

**檢查項目。** 每項發現結果的 `id` 都以其來源區域作為開頭，因此這份表格與輸出所使用的清單完全一致：

| 區域 | 檢查內容 |
| ---- | -------- |
| `daemon` | 是否回應、回應速度、近期是否重啟，以及是否正在彙整指標 |
| `app` | 受管應用程式及其子程序，以及它們所宣稱的連接埠與實際回應的連接埠是否相符 |
| `disk` | 執行個體檔案系統的可用空間與 Linux RAID 或 NVMe 健康狀態。[檢查儲存空間警示](./diagnostics.md#host-storage-health)。 |
| `infra` | 基礎架構容器、其原生探測新鮮度（`infra.health-probe`）、儲存空間／MinIO 容量餘裕與工作原則涵蓋率（`infra.minio-capacity`、`infra.storage-reserve`、`infra.storage-job`、`infra.volume-capacity`、`infra.volume-comparison`）、已發布的連接埠，以及脫離堆疊的容器 |
| `db` | 可連線性、常駐程式所需的資料表、待執行的遷移，以及 `public.logs` 與 `public.metrics_samples` 的資料表大小／膨脹情況（包含最舊資料列的存留時間，以及使用 `omnitron telemetry reset --scope <metrics\|logs> --dry-run` 進行預覽的指引） |
| `build` | 原始碼比建置輸出更新、從未建置過的原始碼，以及常駐程式版本舊於其正在執行的建置產物 |
| `webapp` | Console 是否正常提供服務，以及其代理伺服器是否能連線至常駐程式 |
| `logs` | 當日錯誤主要由單一訊息構成；無單一主要訊息但重複訊息佔多數；資料列被重複儲存兩次；某個操作正無限制重試 |
| `alerts` | 已啟用但運算式永遠不會觸發的警示規則 |
| `metrics` | 是否有任何 CPU 或記憶體讀數傳入 |
| `project` | 每個已註冊專案的設定，直接從檔案讀取而非向常駐程式查詢 |
| `auth` | 哪些 RPC 方法無需憑證即可回應，以及常駐程式是否能從此主機外部連線 |
| `doctor` | 因自身原因失敗的檢查項目，確保檢查缺口不會靜默發生 |

| 選項 | 效果 |
| ------ | ------ |
| `--json` | 機器可讀輸出（見下文） |
| `--volumes-only` | 依需求檢查已掛載的磁碟區（依 socket 指紋、裝置與檔案系統 ID 分組，並偵測 `capacityVaries`） |
| `--compare-volumes <file>` | 將目前掛載磁碟區的觀測結果與已儲存的 `--volumes-only` JSON 快照進行比較 |
| `--storage-job <file>` | 根據 `OmnitronInfra.observeStorage()` 檢查本機 `StorageJobPolicy` JSON（`<= 128 KiB`、由呼叫端擁有、無連結／群組／全域寫入權限；與 `--compare-volumes` 互斥），且不保留空間或驗證寫入（`data.jobCoverage`、`writeVerified: false`，涵蓋不完整時會回報 `infra.storage-job`） |

當任何發現結果的嚴重性為 `error` 時，結束代碼為 `1`，因此可作為 CI 閘道使用。

**「未發現問題」的意義。** 無法執行的檢查項目會與已執行且未發現問題的項目分開回報：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

無法連線的資料庫會導致五項檢查連帶無法執行，而沒有回應的常駐程式則會導致七項檢查無法執行。若沒有該區段，靜默的檢查缺口與乾淨的結果將會顯示相同的輸出，進而誤導維運人員做出完全相反的判斷。

在 `--json` 中，相同的區別會以兩個欄位呈現：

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

`ok` 代表「未發現任何問題」；`complete` 代表「所有項目均已檢查」。只讀取 `ok` 的閘道無法區分健康的安裝環境與未經檢查的環境。

發現結果帶有穩定的 `id` — 例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 項目會列出該檢查原本會回報的 id，若該檢查會回報多個項目，則以 `prefix.*` 表示。

`project.config-unloadable` 值得在您實際遇到前先行了解：常駐程式在遇到無法載入的設定時會拒絕啟動，而不是在沒有任何應用程式的情況下啟動，因此這項發現結果正是在該專案目錄中執行 `omnitron up` 失敗時會顯示的訊息。這項檢查會直接讀取檔案而非詢問常駐程式，因為持有數小時前載入之設定的常駐程式，無法得知該檔案之後是否已被編輯過。

### `omnitron storage roots` {#omnitron-storage-roots}

預覽或儲存執行個體本機檔案系統識別資訊（`device` + `inode`），用於選用的控制器儲存空間批次保留（可透過 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 與 `OMNITRON_STORAGE_SCRATCH_ROOT` 設定初始值）：

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

加上 `--native` 可直接針對原生本機主機進行操作。在已設定虛擬根目錄的受管主常駐程式上，這些根目錄也會啟用[控制器指標保留保護](./observability.md#virtual-host-reserve-protection)。請參閱[儲存空間根目錄與批次保留](./infrastructure.md#storage-roots-and-batch-reservations)。

### `omnitron inspect <app>` {#omnitron-inspect-app}

對應用程式進行深入診斷 — 包含公開的服務、記憶體分佈明細與待處理請求。

| 選項 | 效果 |
| ------ | ------ |
| `--graph` | 繪製即時 DI 相依性圖表，而非顯示記憶體／服務資訊 |
| `--format <mermaid|dot|json>` | 圖表格式（預設為 `mermaid`） |
| `--focus <token>` | 將圖表限制在單一 token 及其閉包範圍內 |
| `--direction <ancestors|descendants|both>` | 閉包方向（預設為 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在受管應用程式上呼叫 RPC 方法：

```bash
omnitron exec api users findById u_42
```

當引數看起來像 JSON 時會剖析為 JSON，否則視為字串。

### `omnitron env <app>` {#omnitron-env-app}

顯示應用程式已解析的環境變數（合併專案、堆疊與個別應用程式覆寫值後），預設會將機密值遮罩。支援 `--json`。

| 選項 | 效果 |
| --- | --- |
| `--reveal` | 以明文顯示機密值（僅限 `admin`；會呼叫 `OmnitronDaemon.revealEnv` 並在稽核軌跡中寫入一筆紀錄） |

## 遠端常駐程式 {#remote-daemons}

針對本機與遠端節點使用相同的[角色與程序檢查](#check-a-running-node)。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 註冊遠端節點（預設連接埠 `9700`） |
| `omnitron remote remove <alias>` | 取消註冊 |
| `omnitron remote list` | 列出已註冊的遠端節點 |
| `omnitron remote status <alias\|uuid> [--health]` | 依別名或確切的已註冊節點 UUID 檢查執行中的角色、擁有者觀測結果與應用程式程序（傳入 `--health` 可包含目前的常駐程式／應用程式健康狀態及受限失敗代碼） |

## 機群操作 {#fleet-operations}

跨所有遠端節點（及本機常駐程式）進行彙整操作。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron fleet status` | 全機群狀態 |
| `omnitron fleet health` | 全機群健康狀態 |
| `omnitron fleet metrics` | 全機群彙整指標 |
| `omnitron fleet list` | 列出機群成員及其活動訊號新鮮度與使用中的配置保留修訂版本 |
| `omnitron fleet drain <member-id> [--apply]` | 預覽（預設）或設定精確端點的配置保留；執行中的程序會保持運作 |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | 當成員具有新鮮的活動訊號（`<= 30s`）與相符的修訂版本時，預覽或清除配置保留 |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | 預覽或清除離線成員上的配置保留，並將其標記為離線（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | 依據固定的請求與收據位元組，驗證先前發布的本機靜態資產集區 |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | 在不停止工作負載的情況下，觀測直接 Linux 系統轉換與已儲存的回復開機預覽 |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | 驅動或檢查 Linux 系統轉換（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`observe-external`、`status`）；`observe-external` 需要來自主機已接受之 `runtime update status --journal` 收據摘要的 `--review <sha256>`，以便在尚未嘗試的 schema-5 計畫上協調獨立完成的直接安裝 |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | 在不啟動替換程序的情況下，透過獨立且經驗證的操作端封存未確認的直接 Linux 準備作業 |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | 使用獨立的已安裝檢查器來完成或檢查未解決的被動接收端安裝 |
| `omnitron fleet rollout user-enrollment <file>` | 在建構 `userDeploymentPolicy` 之前，以唯讀方式檢查已註冊的 Linux 使用者管理員 |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | 放置或檢查經檢視的 Linux 使用者管理員操作端封存檔，但不予以啟用 |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | 觀測已註冊的 Linux 使用者管理員，並傳回計畫以供獨立核准 |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | 將經檢視的使用者管理員計畫傳送至其已註冊的接收端，但不予以套用 |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | 單次執行（`execute`）或觀測（`observe`）完全相符的已核准使用者管理員指令 |

針對已註冊的 Linux 系統，請參閱[傳遞與轉換](./cluster.md#linux-system-delivery)。
針對應用程式資產，請參閱[閘道暫存與發布](./releases.md#prepare-gateway)。

## 叢集（領導者選舉） {#cluster-leader-election}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron cluster status` | 已確認的授權、原因、租約新鮮度、epoch 與受接收端圍籬保護的操作。支援 `--json` |
| `omnitron cluster step-down` | 以管理員身分釋放目前的租約 |

叢集操作需要在常駐程式設定中啟用 `cluster.enabled: true`。

## 密鑰（靜態加密） {#secrets-encrypted-at-rest}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron secret set <key>` | 使用隱藏的終端機輸入或 stdin 儲存密鑰 |
| `omnitron secret set <key> --stdin` | 用於自動化的明確 stdin 輸入 |
| `omnitron secret get <key>` | 讀取解密後的密鑰 |
| `omnitron secret list` | 列出所有金鑰（隱藏數值） |
| `omnitron secret delete <key>` | 刪除密鑰 |
| `omnitron secret sync-probe-netrc <name> --key <key>` | 從保險庫中的單一 JSON 密鑰 `{ "user", "password" }` 以原子操作產生或輪替 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（位於 `0700` 目錄內的 `0600` 檔案），供[有界 JSON-RPC 健康檢查](./infrastructure.md#bounded-jsonrpc-probes)使用 |

`secret sync-probe-netrc` 會連線至已選取的啟用中本機控制器、執行一次保險庫讀取、驗證 `<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）以及可列印的 ASCII 憑證權杖（拒絕 `user` 中的 `"`、`#`、`\` 與 `:`）、透過 `0700` 權限的 `.{name}.pending` 暫存目錄序列化並行寫入器、對檔案與父目錄執行 `fsync`，並以原子操作將 `health.netrc` 重新命名至目標位置。它會拒絕符號連結、硬連結、未受管理的檔案、錯誤的模式／UID 或大小 > 4096 位元組的檔案；中斷的寫入器會留下 `.{name}.pending` 以阻擋新的同步作業，直到維運人員確認程序已結束並清除暫存區為止。請將父目錄以唯讀方式掛載進容器，而非直接綁定該檔案。

常駐程式會在其 SQLite 狀態存放區中儲存加密封包；先前的 `~/.omnitron/secrets.enc` 為舊版遷移來源。執行中的常駐程式擁有保險庫的寫入權限。遭拒絕的 RPC 寫入絕不會退回為直接修改其檔案。

省略數值即可在終端機中進行無回顯輸入，或透過 stdin 從安全來源輸入。輸入大小上限為 64 KiB；結尾的一個 LF 或 CRLF 會被移除。空輸入以及位置參數／`--stdin` 來源衝突的情況均會被拒絕。位置參數數值仍保持相容，但會發出警告，因為 Shell 歷史記錄與程序引數可能會洩漏這些數值。`secret get` 會刻意印出數值；僅在確實需要該輸出時使用。

請在專案組態中保留參照，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。參照可限制哪個應用程式能取得該數值。請勿將憑證放入原始碼檔案、前端套件或指令引數中。靜態加密並不能免除保護保險庫密碼片語、狀態備份與主機帳號的責任。

遠端部署會透過 Xec 的 SSH stdin 通道傳送已解析的組態與遷移環境，而非將憑證嵌入指令引數中。現有的部署租約仍會對這些操作進行隔離保護。節點組態會具體化為私有檔案（0600），讓應用程式能獨立於控制器重新啟動；該主機的管理員可讀取該檔案。遷移輸出會使用通用的診斷遮罩器，但應用程式本身仍必須避免直接印出密鑰數值。失敗或中斷的遷移不會自動重試：決定是否重新執行前，請先檢查其帳本。

## 部署 {#deployment}

### 專案部署 — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` 會執行已註冊的單步驟部署管線（依據 `OMNITRON_DEPLOYMENT_TARGET` 進行檢查——請參閱[驗證部署收據](./releases.md#deployment-target)），或執行原生經審閱的不可變發行版本替換：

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

您也可以透過 `omnitron stack start <project> <stack> --release <id>` 直接部署或回復已建置的發行版本。回復至先前的發行版本會使用帶有先前 ID 的相同審閱工作流程。若為本機堆疊，請參閱[釘選本機堆疊](./releases.md#pin-a-local-stack)。

`omnitron deploy app` 與 `omnitron rollback` 保留為拒絕執行的指令：它們會以非零狀態結束且不變更應用程式，因為它們先前的單一應用程式路徑既無法安裝指定的版本，也無法還原較早的產物。對應的 RPC 變更操作同樣會在資料庫或程序變更之前予以拒絕。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

建置應用程式產物，但不進行配送或啟動。若要建置包含原始碼提交、資訊清單與閘門的發行版本，請使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

顯示此機器上每個 Tor 容器的 Tor 隱藏服務洋蔥位址，或縮小範圍至單一 `[project]` 與 `[stack]`。支援全域 `--json`。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## 基礎設施 {#infrastructure}

管理依據每個應用程式的 `omnitronConfig.infrastructure` 所佈建的基礎設施容器（Postgres / Redis / MinIO / 自訂）。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 佈建並啟動所有基礎設施服務 |
| `omnitron infra down` | 移除目前獨立組態所擁有的容器並保留其磁碟區。舊版的 `--volumes` 選項會被拒絕。 |
| `omnitron infra status [--stack <project>/<stack>]`（別名 `infra ps`） | 檢查此主機，或解析已註冊的堆疊並顯示其本機容器或遠端逐節點觀測結果。[讀取清冊](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 檢視單一或所有基礎設施服務的日誌 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 開啟本機堆疊的 PostgreSQL Shell 或執行一次 SQL。此指令會傳回用戶端的結束狀態。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 開啟本機堆疊的 Redis Shell 或在選定的資料庫中執行 Redis 指令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 搭配 `--stack` 時，透過已註冊的堆疊擁有者（`OmnitronProject`）進行遷移審閱（`--dry-run`）、執行（以 `--keep-infrastructure` 停止應用程式後搭配 `--review` + `--request-id`）或檢查（`--status`）；針對已備妥的本機發行版本遷移，請加上 `--release <id> --ledger <file>` 以使用逐程式帳本。在獨立生態系統上不搭配 `--stack` 時，會依相依順序執行工作區的 `pnpm run migrate` 腳本。請參閱[資料庫遷移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用現有磁碟區重新建立擁有的容器。 |

直接的基礎設施變更操作需要獨立安裝環境。對於宣告具名堆疊的專案，請使用專案與堆疊生命週期來佈建或移除容器。已註冊的節點需要透過叢集生命週期協定進行准入。直接容器操作會在移除前驗證所有權並使用觀測到的 Docker ID。

## 管線（Xec 自動化） {#pipelines-xec-automation}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | 離線驗證 JSON 定義及其相依性圖表 |
| `omnitron pipeline list` | 列出所有管線 |
| `omnitron pipeline show <id>` | 檢查單一定義及其目前修訂版 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 建立 JSON 定義，或在不覆寫並行編輯的情況下替換其已審閱的修訂版 |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 保存穩定的已審閱請求但不立即執行 |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 認領並啟動一次已備妥的請求 |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 從已審閱的檢查點繼續執行，不重播已完成的工作 |
| `omnitron pipeline reconcile <runId>` | 檢查遠端啟動收據而不派送新工作 |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 讀取目前修訂版並提交執行 |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | 檢查步驟、嘗試次數、狀態、保留的輸出以及選用的 Shell 收據驗證 |
| `omnitron pipeline cancel <runId>` | 請求取消並等待擁有的執行作業完成 |

所有管線 RPC 方法均需要 `admin` 權限。參數屬於資料，而非原始碼替換。失敗、取消與中斷的執行作業會產生非零的狀態指令結束代碼。關於定義、限制與復原行為，請參閱[Xec 自動化](./automation.md)。

## 備份 {#backups}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron backup create [database]` | 備份單一資料庫，或不帶參數以備份所有本機佈建的 stack 資料庫 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 擷取單一儲存貯體目前的物件內容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 擷取單一 stack 的 onion 身分識別 |
| `omnitron backup full` | 走訪此主機上的 stack 資料庫、宣告的 MinIO 儲存貯體、Tor 金鑰與守護行程狀態 |
| `omnitron backup list` | 列出備份及其 ID、stack、目標與儲存貯體 |
| `omnitron backup restore <id>` | 還原至記錄的原始來源 |
| `omnitron backup schedule <target> <cron>` | 排程單一資料庫、`all` 資料庫或 `full` 完整巡檢 |
| `omnitron backup schedules` | 顯示已設定的排程、其最新執行結果與下次執行時間 |
| `omnitron backup unschedule <target>` | 移除排程 |

若要從定期執行的 `all` 或 `full` 巡檢中省略單一本機資料庫，請在擁有該排程的守護行程上設定[排程資料庫排除項目](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 會標記僅供手動備份使用的資料庫。其 JSON 輸出包含已載入的 `scheduledDatabaseExclusions` 以及每次巡檢的 `excludedDatabases`。手動執行 `omnitron backup create catalog/dev/cache` 仍會擷取所選的資料庫。

資源備份請明確指定專案與 stack。當應用程式寫入端停止時，保留下來的基礎設施仍可被定址。守護行程會驗證容器所有權並使用其不可變 ID。封存檔索引會記錄專案、stack 與儲存貯體；若原始來源無法使用，還原操作會拒絕執行，而不會改選另一個 stack。沒有來源中繼資料的舊版封存檔需要剛好只有一個符合條件的本機目標。舊版物件封存檔則參照 `storage` 儲存貯體。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

建立與還原備份皆需要管理員權限。CLI 與 Console 用戶端共用 `OmnitronBackups` Netron 合約；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 巡檢會獨立回報每個目標，包含未宣告的儲存貯體清冊與失敗狀況。它涵蓋接收端守護行程上已佈建的資源；不會自動聯絡遠端守護行程。MinIO 儲存貯體清冊來自該 stack 所宣告的 `buckets`。明確的構件擷取（artifact capture）可指定同一已佈建服務上的另一個儲存貯體。

物件內容會以受限的並行度透過共用備份管線進行串流傳輸。每個操作都擁有私密的憑證目錄；憑證不會出現在主機指令引數中。只有在傳輸與封存檔驗證完成後，才會發佈快照。複製期間清冊發生變更、不支援的物件名稱，以及在可攜式檔案系統上發生衝突的名稱，都會導致明確的失敗。

這些物件封存檔只保留目前的位元組內容，不會保留 S3 版本歷史記錄、原則、物件中繼資料或標籤。`full` 巡檢並非跨服務的原子快照（atomic snapshot）。若需要應用程式層級的一致性，請先靜止寫入端（quiesce writers）。還原操作會覆寫已封存的鍵（key），保留其他鍵不變，且要求目標儲存貯體必須已存在。若還原遭到中斷，請先協調目標端的狀態，再恢復寫入端運作。

資料庫傾印會使用私密暫存檔案，並對本機程序、壓縮、檔案寫入與發佈套用單一期限。預設的資料庫傳輸時間預算為每次傾印或還原 30 分鐘。請依[資料庫備份原則](./configuration.md#database-backup-policy)所述在每個守護行程上設定此值。目標檔案會以獨佔方式建立；絕不會覆寫既有的檔案。在確認發佈成功之前，檔案內容與其所在的目錄都會進行同步寫入。若無法確認發佈或建立索引，系統會保留完整的目標檔案，並在錯誤訊息中指出該檔案名稱與不確定狀態。重複執行該操作前，請先檢查該路徑與備份索引。

歷史的 `.meta.json` 記錄只會在 SQLite 索引耐久確認相同的身分識別與中繼資料後才會被移除。若發生資料庫錯誤、記錄衝突或檔案移除失敗，系統會保留來源檔案以供後續重試。這能保護索引完整性，但並不會驗證該封存檔是否能成功還原其應用程式的資料。

請求失敗、部分擷取以及空的擷取巡檢都會回傳非零的 CLI 結束狀態碼。還原與排程變更操作需要明確的成功確認。讀取指令會區分「缺少診斷資料」與「空索引」，且即使沒有任何備份或排程存在，仍會顯示未被涵蓋的 stack。先前的排程巡檢若曾失敗，在原本成功的狀態查詢中仍會保留為警告訊息。

`omnitron backup schedules` 除了排程與其最近一次結果外，還會回報實際生效的資料庫傳輸時間預算與 `databaseFreshness`（`source: 'postgres-index'`，將清冊中的本機 PostgreSQL 資料庫劃分為 `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed`，外加 `unreachableStacks` 與 `inventoryIncomplete`，這些欄位亦包含於 `omnitron backup list` 中）；`--json` 會回傳相同的診斷資料。時間預算逾期即視為操作失敗，絕不會視為成功的部分備份。PostgreSQL 還原操作會忽略個人的 `psql` 啟動檔案，並在遇到第一個 SQL 錯誤時停止。無論是 SQL 錯誤或逾時，都不會回滾已套用至目標的陳述式：還原並非單一交易。請保持寫入端停止並檢查目標資料庫，再決定要重新還原或以其他方式復原。

本機 Docker 用戶端結束執行，並不代表其容器內的指令已經停止。管線會回報未解決的清理狀態，而不會假稱程序已終止。資料庫時間預算套用於此守護行程上的每次 PostgreSQL 傾印或還原；S3 傳輸與 Tor 封存檔另有獨立的限制。目前尚未實作針對單一資料庫的覆寫設定，以及經驗證的容器內 exec 終止機制。

### 檢查並協調單一操作 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起提供。** 這些指令公開了既有的 `OmnitronBackups` 操作合約。它們使用與控制器相同的收據；CLI 並沒有獨立的工作登錄表。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 會列出未完成的備份與還原嘗試。若提供完整的 UUID，則會讀取該次嘗試的資訊，包含其終止狀態歷史記錄。檢查操作為唯讀。取消與協調操作需要管理員權限，並需提供所檢查到的確切修訂版本（revision）。若修訂版本已過時，操作將會失敗，而不會自動擷取較新的版本並重複該動作。

`reconcile` 會觀察同一次執行；它絕不會重複傾印或還原。`cancel` 會要求擁有者停止該次嘗試，並等待受限時間內的確認。成功的協調結果可能會回傳一個 **failed** 的備份：這表示已確認其執行停止，並不代表已建立封存檔。未完成或未知的結果會回傳非零結束碼與 `BACKUP_OUTCOME_UNCONFIRMED`，並在 JSON 錯誤中附上完整收據。未經審查的嘗試會保留其資源宣告（resource claim）。當容器建立未獲確認時，這兩個指令都不會將不完整的封存檔提升為正式封存，也不會憑空捏造容器 ID。

在以 `982499fb` 建置的後端中，逾時的資料庫傳輸會帶有 `BACKUP_DEADLINE_EXCEEDED` 代碼。採取行動前請先讀取其 `state`。`failed` 收據確認執行已經結束；`unknown` 收據表示期限已過，但執行狀態仍需進行協調。操作 UUID 會將收據連結至包含傳輸階段與封存檔位元組數的守護行程診斷資訊。在較早的建置版本中，當收據僅回報 `BACKUP_FAILED` 時，請查詢對應的排程巡檢或守護行程錯誤。

### 審查未知狀態的備份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起提供。** 當執行器協調無法確定資料庫備份的結果時，管理員可以使用 `omnitron backup acknowledge` 來允許執行新的備份，而不必宣稱舊備份已成功、失敗或停止：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

此指令會在原始收據中記錄經過驗證的操作者、原因、時間戳記與已審查的修訂版本。其狀態仍維持為 `unknown`；沒有完成證據，也沒有經過認證的封存檔。既有的封存檔與未解決的暫存檔案會保持原樣。舊的操作 ID 無法再次執行。**新的**備份 ID 可以宣告佔用該資料庫，但對該資源的還原及其他影響性操作仍會遭到封鎖，直到原生協調確認舊的執行已停止或不存在為止。當控制器仍擁有該次嘗試或正在準備執行時期交接時，控制器會拒絕審查。`backup operations` 仍會繼續顯示已審查的未知狀態嘗試。

結束狀態碼為零僅確認審查決定已提交。若回應遭到中斷，請檢查原始收據，而非使用較新的修訂版本重複該決定。取消與協調仍各自保留其結果檢查。

對於早於此 RPC 版本的控制器，`--offline` 會使用相同的操作日誌。它要求所有受管服務必須透過正常生命週期停止、記錄的擁有者已完成正常關機並具備原生程序證據，且所選的執行時期支援備份審查。此指令本身**不會**停止服務。採用此路徑前，請先準備維護時段與回滾計畫；在具備相容能力的控制器上，正常的線上指令並不需要停機。

一旦記錄了審查結果，執行時期選擇、後端替換與復原都會拒絕無法保留其歷史記錄與還原限制的控制器。即使應用程式發行版本或執行擁有者退回先前版本，回滾仍必須保留相容的後端。這是一項准入決定（admission decision），而非對遺失執行收據的修復。

排程會在守護行程重新啟動後繼續保留；在守護行程停機期間不會執行。進行中的擷取、還原與排程保留作業會阻擋後端交接。準備階段會暫停排程准入，若交接中止，則會重新啟用已保存的排程。

Omnitron 0.4.9 亦為明確的 `OmnitronBackups.deleteBackup` 操作加上了隔離防護。封存檔移除是非同步進行的，因此刪除大型檔案不會阻斷 RPC 或心跳訊號（heartbeat）。單一封存檔的還原與刪除會序列執行；彼此獨立的封存檔則維持互不影響。只有在檔案與索引項目皆已移除後，刪除才會獲得確認。若發生失敗，請先檢查回報的 ID 再重試：檔案可能已不存在，而索引中仍保留著未完成的清理狀態。列出備份清單絕不會隱含地完成該刪除作業。

## Kubernetes {#kubernetes}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 擴縮 Deployment |

## 節點（基礎架構機器） {#nodes-infrastructure-machines}

註冊實體或虛擬機器以進行機群維運與遠端部署。與 `remote daemons` 不同的是，節點是指可能執行也可能未執行常駐程式的 SSH 目標主機。

| 指令 | 效果 |
| ---- | ---- |
| `omnitron node list`（別名 `ls`） | 已註冊的節點與最後觀測到的連線狀態。`--json` 會在 `data.nodes` 中回傳完整 ID。 |
| `omnitron node add ...` | 註冊節點（請參閱下方旗標說明） |
| `omnitron node update <id> ...` | 更新節點 |
| `omnitron node remove <id>`（別名 `rm`） | 移除節點 |
| `omnitron node check [id]` | 連線能力檢查（若省略則檢查所有節點） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 金鑰 |
| `omnitron node reconcile <node>` | 檢查歷史未驗證指標；僅限管理員使用 |
| `omnitron node alert-drill <node> [--reconnect]` | 從已納管的工作節點將[標記的測試事件](./observability.md#alert-drill)排入佇列並進行驗證。需要管理員權限。 |

使用 `omnitron --json node list` 進行機群自動化作業。每個節點都包含其完整 ID、端點、執行時期、標籤與最新狀態。若狀態為 null，表示控制器尚未有觀測紀錄。相同指令也適用於較舊版本的控制器。

解讀原始節點檢查結果的瀏覽器與 CLI 工具，可以從 `@omnitron-dev/omnitron/node-check` 匯入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck` / `OmnitronFinding` 型別。它會將每筆觀測結果分類為 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，確保 SSH 逾時或格式錯誤的輸出絕不會被誤判為 `not-installed` 或 `not-running`。

在 SSH 金鑰驗證方面，節點登錄檔會保存檔案參照或加密後的私鑰。讀取或編輯節點時，內嵌金鑰會顯示為 **Keep stored key**。變更節點的主機、連接埠或 SSH 帳號時，必須明確選擇認證憑證。現有的內嵌金鑰會在啟動期間移至保存庫（vault）。若保存庫無法使用，系統會保留原始憑證以供復原，並由控制器回報待處理的遷移作業。

除非提供 `--restore`，否則 `node reconcile` 為唯讀操作。它會使用原始時間戳記、數值與正規化標籤，將保留的來源取樣與 PostgreSQL 進行比對。相符的取樣會重複使用；遺漏的取樣則會透過 Titan 的持久性儲存交易進行還原。來源端只有在該筆交易提交後才會接受證明。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 預設為 `1`，可接受 `1..2000`；單頁最多包含 256 筆項目與 2 MiB。JSON 輸出會包含計數、未解決的來源資料列以及一個 `continuation` 物件。請使用 `--after`、`--through` 與 `--epoch` 接續其中的 `after`、`through` 與 `epoch`。若確認（acknowledgement）失敗，請使用相同的游標重試。重複執行已完成的修復不會產生新的取樣。

來源端必須支援對帳協定。沒有未驗證項目的舊版節點會以無操作（no-op）回應。對於存在資料缺口的舊版節點，請準備相容的更新或經過審核的維護工作節點；此指令不會在背景靜默執行 SSH 程式碼。請參閱[歷史對帳](./cluster.md#reconcile-historical-metric-receipts)。

### `omnitron node add` 旗標 {#omnitron-node-add-flags}

| 旗標 | 必填 | 預設值 |
| ---- | ---- | ------ |
| `--name <name>` | 是 | — |
| `--host <host>` | 是 | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key`（或 `password`） |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | 隱藏的終端機提示，或從管線（pipe）讀取 |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

搭配 `--ssh-secret-stdin` 時，互動式終端機會顯示遮罩提示：按下 **Enter** 會送出密碼或金鑰密碼片語，按下 **Ctrl+C** 則會取消且不變更節點。透過管線傳入時會讀取至 EOF；結尾的單一 LF/CRLF 會被移除，空白字元則會保留。輸入大小上限為 64 KiB。密鑰絕不會作為命令列引數傳遞。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

執行 `node update` 時，除非透過 `--ssh-auth` 明確變更，否則該密鑰會套用至節點已註冊的驗證方式。因此，既有的金鑰驗證節點可直接接收金鑰密碼片語，無需重複指定 `--ssh-auth key`。

## Webapp（Console UI） {#webapp-console-ui}

| 指令 | 效果 |
| ---- | ---- |
| `omnitron webapp build` | 建置 React + Vite 打包產物 |
| `omnitron webapp start [-f]` | 啟動 Console 並啟用自動啟動；`-f, --force` 會明確取代此執行個體所擁有的容器 |
| `omnitron webapp stop` | 停止此執行個體的 Console 並停用自動啟動 |
| `omnitron webapp status` | 讀取容器狀態與公開位址 |
| `omnitron webapp open` | 開啟 Console，必要時會暫時啟動它，且不變更自動啟動設定 |

Omnitron 0.4.13 為 CLI 與常駐程式提供單一的 Console 生命週期管理。啟動操作會使用提供服務的常駐程式其本機管理員 Socket、設定的連接埠與發佈原則。狀態查詢與停止操作會獨立檢查 Docker，因此即使後端發生故障，也不會妨礙停止其 Console。進行中的已審核執行時期更新會保留 Console 變更，直到其回執進入終止狀態為止。這些本機生命週期操作皆採用原生的 macOS/Linux 鎖定機制。

這五個指令皆支援全域 `--json`。建置輸出包含 `distPath` 與 `durationMs`，且會擷取建置器的子程序輸出。啟動會回報觀測到的 `running`、`healthy`、`port`、`url` 與 `autoStart`；停止則會回報 `stopped` 與 `autoStart`。若 `autoStart` 為 null，表示沒有可供更新的已儲存常駐程式設定。開啟操作會等待系統瀏覽器啟動器，並回報 `browserOpened` 以及是否先啟動了 Console。

生命週期錯誤會區分 `outcome: "not-started"`（例如常駐程式不存在）、`"unknown"`（容器操作失敗且可能已造成部分變更），以及 `"applied"`（Console 動作已完成，但後續步驟例如開啟系統瀏覽器失敗）。結果為 applied 並不會進行回滾（rollback）。重試前請先透過 `omnitron --json webapp status` 檢查狀態。


## 知識庫（MCP） {#knowledge-base-mcp}

| 指令 | 效果 |
| ---- | ---- |
| `omnitron kb mcp` | 啟動供 AI 助理使用的 MCP stdio 伺服器 |
| `omnitron kb index [--full] [--watch]` | 重新建立知識庫索引 |
| `omnitron kb status` | 知識庫索引健康狀態與統計資訊 |
| `omnitron kb query <question>` | 針對知識庫測試查詢 |

## 結束代碼 {#exit-codes}

| 代碼 | 意義 |
| ---- | ---- |
| `0`  | 成功 |
| `1`  | 一般性失敗（無法連線至常駐程式、授權/RPC 錯誤、設定錯誤、閘道檢查未通過或遭遇阻礙項目） |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`、`migrate verify` 總和檢查碼不符、`cluster status` 上的 `OmnitronCluster` 無法使用，或 `stack diagnose` / `release status` 證據不完整 |
| `130` | 遭到 `Ctrl+C`（`SIGINT`）中斷 |

搭配 `--json` 輸出使用，已足以驅動任何 CI 或代理程式管線。

## 實用技巧 {#tips}

- **`omnitron --json status | jq ...`** — 透過管線導向 jq，進行任何可腳本化的檢查。
- **`omnitron logs my-app -f --grep error`** — 針對高頻出現的樣式進行精確的即時追蹤。
- **`omnitron exec my-app users findById '"u_42"'`** — 請注意作為引數傳入的帶引號 JSON 字串。
- **在執行 `up` 之前先執行 `omnitron status`** — 檢查目前已執行的項目，可避免意外重複啟動。
- **在代理程式工作流程中使用 `omnitron --json`** — 切勿剖析帶有樣式的終端機輸出；該格式並不穩定。

## 版本發佈 {#releases}

`omnitron release` 會依據專案與執行時期的提交紀錄建置並驗證構件（artifact）。如需建置、證明（attestation）、構件儲存庫傳輸與保留期限等相關指令，請參閱[版本發佈與驗證](./releases.md)。

使用 `omnitron release status <project>` 可檢視目前的堆疊狀態、節點連線可達性、應用程式數量，以及其最後紀錄的部署資訊。`--json` 會包含相同的證據資料。結束代碼 `2` 代表回應不完整，包含未回報目前的版本發佈識別碼；絕不應將其視為「未部署任何內容」。`release list` 與 `show` 描述的是控制器構件與稽核歷史紀錄，並不代表這些構件目前正在執行中。

`omnitron release status <project> --inspect-installed` 會對每個堆疊保留的封存檔、啟動引導程式（bootstrap）及回報的框架建置版本進行明確的唯讀檢查。此操作不會重新啟動應用程式，也不會變更其啟動證據。封存檔的 SHA-256 與位元組數會識別每一個相符的目錄版本發佈；任何修改、模糊比對與無法使用的節點後端都會維持可見狀態。JSON 會將這些結果保存在 `installed` 欄位中，與已驗證的啟動回執及稽核歷史紀錄分開存放。相符的啟動引導程式僅為部分檢查，並非所有已安裝或已載入程式碼的完整證明。此操作可供檢視者（viewer）執行，並受節點、封存檔與時間上限的限制。

## 其他操作命令 {#additional-operational-commands}

| 命令 | 行為與重要選項 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在遠端堆疊上執行專案的帳號工具。`--username` 會建立帳號並將其產生的密碼儲存至 vault；`--show` 與 `--census` 用於檢查該帳號。`--remove` 需要提供帳號 ID。專案會提供其角色模型與工具實作。 |
| `omnitron stack maintenance <project> <stack> [action]` | 預設直接查詢閘道維護鎖定（在不讀取容器環境變數的情況下區分傳輸、資料通道、命令與 JSON 錯誤）。`on --minutes 15` 會設定有時限的鎖定，而 `off` 則會解除鎖定（將已停止的閘道與失敗的容器檢查分開處理）。搭配 `--json` 傳入 `--user-hold <hex>`（禁止使用 `--minutes`，且嚴格固定至堆疊所選的遠端版本與已註冊的接收端），以執行經審核的使用者配對維護動作 `review`、`hold`、`verify` 與 `release`。 |
| `omnitron remote restart <alias> <app>` | 在已註冊的遠端 daemon 上重新啟動指定的應用程式。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器帳號下納入已封裝的 Linux 建置產物。相同的匯入會重複使用不可變的目錄項目。 |
| `omnitron fleet rollout builds` | 列出目錄中的 commit、架構、Node 版本與摘要。支援 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 儲存批次並開始資格驗證。`--stage` 會分發相符的目錄建置產物。`--apply` 會在每個節點通過資格驗證後提交計畫。`--wait` 會持續追蹤資格驗證或啟用狀態。使用 `--request-id <uuid>` 進行冪等提交。 |
| `omnitron fleet rollout apply <id>` | 依計畫順序啟動經審核的受管後端更新。 |
| `omnitron fleet rollout status [id]` | 讀取已儲存的計畫（包含 `Selection revision at preflight <N>` / `preflightSelectionRevision`）以及各伺服器的結果。使用 `--wait` 持續追蹤狀態。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 依據目前的節點證據核對不確定的結果（若針對較新的已封裝 commit 進行核對，請使用 `--superseded-by`）。 |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|inspect-stage-fence\|recover-stage-fence` | 已註冊的 Linux 系統遞送、接收端納入／完成、準備封裝與被動 stage-fence 復原命令。請參閱 [Linux 系統遞送](./cluster.md#linux-system-delivery)。 |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Linux 使用者管理員唯讀註冊、配對遞送、計畫繫結與單次常駐交接命令。請參閱 [Linux 系統遞送](./cluster.md#linux-system-delivery)。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | 在遠端節點或本機（`--local`）跨版本保留不可變的靜態資產集區。請參閱 [不可變靜態資產集區](./releases.md#immutable-static-asset-pools)。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | 用於舊版基礎設施繫結雙邊 Ed25519 + X25519 核准的本機 Unix-socket 託管工作流程。請參閱 [保留的基礎設施繫結](./infrastructure.md#retained-infrastructure-bindings)。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | 檢查本機安裝的 Agent Studio 提供者 CLI 與介面卡就緒狀態。 |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | 將本機訂閱介面卡連線至專案工作區或規劃室。請參閱 [Agent Studio](./studio.md)。 |
| `omnitron fleet upgrade [nodes...]` | 在已註冊的節點上建置並安裝 Omnitron。建議先從 `--dry-run` 開始；`--keep` 控制保留的版本數量。有未提交變更的工作樹需要 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 產生 vault 機密資料而不印出其值。`--bytes` 接受 16–1024，預設為 32；`--encoding` 接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在 vault 金鑰之間複製值而不印出其內容。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 產生配對的 RPC 密碼與 bitcoind 驗證值。需要 `--user-key` 與 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 檢查遠端主機服務而不進行變更。可選的可重複選取器：`--unit`、`--path`、`--snap`、`--config`。憑證設定金鑰會被拒絕。 |
| `omnitron audit` | 列出控制平面變更，依最新優先排序。可使用 `--action`、`--resource`、`--actor` 與 `--before` 進行篩選。使用 `--before-id <entry-id>` 繼續分頁；請勿同時結合兩個游標選項。`--limit` 接受 1–500，預設為 50。 |

帳號清理模式屬於專案工具的範疇：`--leftovers` 會執行清查，`--leftovers rehearse` 會在已回復的交易中預覽移除結果，而 `--leftovers apply` 則會請求已提交的移除作業。套用清理前，請先檢查清查結果與專案政策。

叢集計畫收據會公開每個目標的 `backupOperations`。CLI 與 Console 會在套用計畫前顯示其 ID、修訂版本與資源。已完成的封存檔仍可使用。已結束的嘗試無需取消；變更後或新的進行中嘗試則需要重新審核。自動回復不具備取消在規劃後啟動之備份的權限。

## 叢集復原與主機 Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 會要求所選節點依據其收據復原套件組合的啟用狀態。請使用對應操作所產生的收據；復原並非全新發行，也不是用來部署任意檔案的命令。

`omnitron infra ingress` 會獨立於應用程式堆疊之外管理主機擁有的 Ingress。由資訊清單驅動的操作會使用 `expectedGeneration` 進行比較並交換檢查，因此過時的計畫無法覆寫較新的擁有者狀態：

- `omnitron --json infra ingress configure <host.json>` — 一次性不可變的主機 Proxy 設定
- `omnitron --json infra ingress status` — 讀取已設定與觀察到的世代、`ownerRevisions` 與 `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — 唯讀納入檢查（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不可變的暫存區驗證 + 實際執行 `nginx -t`（`nativeConfigValidated: true`，回傳 `ownerRevision`）
- `omnitron --json infra ingress apply <manifest.json>` — 不可分割的符號連結發布 + 迴路確認（支援 `preparedOwnerRevision` 與初始舊版 `takeover`）
- `omnitron --json infra ingress remove <manifest.json>` — 移除一個 `(project, stack, app)` 擁有者
- `omnitron --json infra ingress restore <manifest.json>` — 使用 `fromGeneration`、`expectedGeneration` 與 `expectedOwnerRevision` 回復一個擁有者
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 在其他租戶加入前，回復初始 sequence-1 舊版來源交接
- `omnitron --json infra ingress recover` — 核對中斷的發布或接管日誌

請參閱 [主機擁有的公開 Ingress](./infrastructure.md#host-owned-public-ingress)，以瞭解資訊清單結構定義與接管先決條件。

若要進行受控的維護時段，請保留擁有者的網域、TLS 與保留連接埠，並為每個路由的 location 使用 `[{ "path": "/", "deny": 503 }]`。在變更其服務或靜態掛載前，請先執行驗證與套用。HTTPS 會回傳 `503`、`Retry-After: 60` 與 `Cache-Control: no-store`；其他擁有者則會保留其路由。請保留先前的世代與維護擁有者修訂版本，以供 `infra ingress restore` 使用。僅在私有就緒檢查通過後才開放流量。復原 Ingress 只會變更路由，不會變更應用程式處理程序或資料。維護狀態會在 daemon 重新啟動後持續保留，直到明確執行發布或復原為止。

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

請參閱 [Console 存取](./access.md) 以瞭解密碼輸入、帳號分頁與不可分割的角色變更。請參閱 [SSH 工作區](./terminal.md) 以瞭解獨立驗證的主機指紋固定、工作階段所有權與 `Ctrl+]` 中斷連線。

| 命令 | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在離線啟用主機上簽署已審核的註冊。提供 `--key-file` 與 `--output` 以寫入公開的已簽署註冊。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 來自執行中 daemon 的有效 RPC 權限 |
| `omnitron access users` | 安全的帳號目錄，包含接續游標 |
| `omnitron access create` | 建立帳號，並從隱藏提示或標準輸入讀取密碼 |
| `omnitron access role` | 比較並交換角色變更與工作階段撤銷 |
| `omnitron access revoke` | 撤銷帳號的工作階段 |
| `omnitron node ssh-key` | 檢查或明確信任主機指紋 |
| `omnitron node ssh` | 透過 Xec 啟動互動式 Shell |
| `omnitron terminal list` | 列出由此呼叫端擁有的工作階段 |
| `omnitron terminal close` | 關閉擁有的終端機 |

## 檔案工作區 {#file-workspace}

`omnitron files` 共用經過稽核的 Console 檔案服務。命令包含 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 與 `upload-abort`。所有命令皆支援 `--json`；受檢查的變更操作會使用觀察到的 `--version`。針對單一目錄，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 可明確選擇封存檔案或還原的資料夾；`archive-formats --node <source> --to-node <destination>` 會探測節點配對。請參閱 [檔案工作區](./files.md) 以瞭解旗標、範例、所有權、限制與復原機制。

堆疊停止／狀態 JSON 包含一個具有逐節點確認的持久 `stopOperation`。遺失的回覆視為未確認，在每個必要節點皆確認停止之前，CLI 會以失敗狀態結束。請參閱 [已確認的堆疊停止](./projects.md#confirmed-stack-stops)，以瞭解重試、現有配置繫結與升級先決條件。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md) — 各元件的職責說明
- [Daemon](./daemon.md) — `up` / `down` 實際執行的作業
- [服務參考](./services-reference.md) — 每個 CLI 命令所指向的 RPC 介面
- [Console](./console.md) — 對應的圖形化介面
