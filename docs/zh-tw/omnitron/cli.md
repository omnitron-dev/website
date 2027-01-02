---
sidebar_position: 3
id: "zh-tw/omnitron/cli"
slug: "/zh-tw/docs/omnitron/cli"
title: "CLI 參考手冊"
description: "依任務查詢指令、檢視審查所授權的內容，並找出對應的操作者指南。"
locale: "zh-tw"
canonicalId: "omnitron/cli"
canonicalSha256: "2dc8f639fefc6903"
---

# CLI 參考手冊 {#cli-reference}

`omnitron <command>` 是單一執行檔。管理指令會透過 `~/.omnitron/daemon.sock` 使用 Netron RPC。本機建置、組態與遷移指令會在 CLI 行程中執行；應用程式遷移可在沒有執行中守護行程的情況下執行。

請使用 `omnitron <group> <command> --help` 檢查您安裝環境中的選項。本頁面遵循 [API 索引中的原始碼修訂版本](../reference/api-index.mdx)。部分指令需要比已發佈套件更新的控制端版本。

## 檢查執行中的節點 {#check-a-running-node}

請從唯讀檢查開始。將 `edge` 替換為清單中的名稱。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 您想了解的事項 | 查看位置 |
| --- | --- |
| 是哪份程式碼發出請求？ | 即使是遠端請求，CLI 版本仍屬於執行該指令的機器。 |
| 整個節點是否皆已更新？ | 比較每個 backend、owner 與 guardian 列中的套件與 Git commit。後端交接可能會讓其他角色停留在較早的建置版本。 |
| 觀測資料是否為最新？ | 在解讀行程狀態前，請先檢查 **Owner RPC**、觀測時間間隔以及擁有者紀元（owner epoch）。 |
| 為何執行中的應用程式沒有 PID？ | 一個群組可以有多個行程。展開您的終端機並閱讀縮排的行程列，以查看其名稱、狀態與 PID。破折號表示該列未提供 PID。 |
| 應用程式是否已準備好提供請求服務？ | 使用 `omnitron stack status <project> <stack>` 進行健康狀態與版本確認。已上線的行程仍可能正在等待相依項目。 |

較舊的對等節點可能會省略版本或子行程。請將 `not reported` 視為缺少佐證。若需自動化處理，請請求 `omnitron --json remote status edge`，並檢視回傳的角色與應用程式世代（generation）。

## 檢視單一堆疊 {#inspect-one-stack}

選擇一個問題並輸入來自 `omnitron stack list` 的名稱。此建構工具僅會格式化唯讀指令。名稱只會保留在您的瀏覽器中。請自行針對目標控制端執行產生的指令。

<StackInspection hydrate="visible" locale="zh-tw" />

例如，先取得快照，然後等待相同行程的兩次健康觀測。請將 `reports` 與 `dev` 改為您的專案與堆疊名稱。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**為何要等待兩次？** 在兩次觀測之間，替代行程可能會上線。CLI 會檢查每個行程的世代（generation）、PID 與重新啟動次數，以及版本發佈、啟動與基礎設施佐證。只要身分有所變更，就會重新開始一對新的觀測。若發生逾時，堆疊將保持原狀不受影響。

如果缺少先決條件，請在決定啟動前先[檢視已規劃的變更](#stack-management)。若為遠端傳輸，請將該操作與[部署記錄](#trace-a-deployment)進行比對。您也可以[在 Console 中檢查相同範圍](./console.md#workspace-and-stack-scope)。

## 全域選項 {#global-options}

| 選項 / 環境變數 | 效果 |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json` | 機器可讀的 JSON；停用進度旋轉符號與樣式 |
| `--version` | 印出 CLI 版本 |
| `--help` | 顯示各指令說明 |

支援 `--json` 的指令會在 stdout 回傳一筆 `{ "ok": true, "data": ... }` 結果；錯誤則會在 stderr 使用 `{ "ok": false, "error": ... }`。機器輸出是一項明確的操作契約。不支援的指令會在**載入或執行其動作之前**拒絕該旗標，並以結束碼 `2`、代碼 `JSON_OUTPUT_UNSUPPORTED` 及 `outcome: "not-started"` 結束；它們不會先執行操作再對其輸出提出錯誤。此規則同樣適用於 `OMNITRON_OUTPUT=json`、巢狀指令與別名。

已宣告為 JSON 指令但未回傳結果即結束時，會回報 `JSON_OUTPUT_CONTRACT_VIOLATION` 與 `outcome: "unknown"`。其操作可能已經完成：重試前請先檢視狀態。有限時間指令會在結束前驗證其輸出並清空 stdout 與 stderr，因此將大型日誌匯出導管（pipe）至另一個行程時仍能保持完整。請同時檢查 JSON 結果與結束狀態。

## 指令索引 {#command-index}

| 群組 | 指令 |
| ----- | -------- |
| **守護行程生命週期** | `up`, `down`, `ping`, `kill` |
| **後端安裝與替換** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **本機執行時期更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **作業系統監管** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **控制端建置與發佈** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **發佈准入** | `stack check-release <project> <stack> <id>` |
| **開發 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **專案** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **拓撲** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **堆疊** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **應用程式生命週期與監看** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **資訊與系統** | `list`（別名 `ls`）, `status`, `config`, `init`, `system`, `audit` |
| **監控** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **擴展** | `scale` |
| **診斷與儲存** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **資料庫結構描述** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **遠端** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **機群** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [Linux 系統交付](./cluster.md#linux-system-delivery), [閘道器暫存](./releases.md#prepare-gateway) |
| **叢集** | `cluster status`, `cluster step-down` |
| **機密** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **部署** | `deploy [project]`, `deploy build` |
| **基礎設施與入口** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **管線** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **備份** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **節點** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **存取權限與檔案** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH 與 Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web 應用程式** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知識庫** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓撲工作區 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 會在不啟動應用程式的情況下，於私人 SQLite 中明確擷取啟動引導相依性宣告。此指令需要管理員權限，會使用受限的獨立讀取器行程，並在保留最後一次成功中繼資料的同時回傳個別應用程式的失敗資訊。檢視者（viewer）仍可讀取圖表。請在重新建置應用程式或相依項目後重新整理；並使用 `project topology` 或 `topology show` 檢視來源/擷取時間與涵蓋範圍警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 可讀取獨立擁有之本機堆疊已備妥候選版本的宣告。管理員可在前一版本執行期間擷取這些宣告。請參閱[本機發佈準備](./releases.md#pin-a-local-stack)。

`omnitron topology capacity <project> <stack> [--draft]` 會將堆疊宣告的 `capacity` 原則與已組態、就緒及已規劃的複本（replica）進行比較，並可選擇性地將符合條件的新增項目暫存至拓撲草稿中。

`omnitron topology show <project> <stack>` 會讀取已組態、預期與實際觀測到的配置（placement）。`export` 會寫出可攜式 JSON；`draft <project> <stack> <file>` 會儲存受修訂版本保護的草稿；`plan` 會驗證該草稿；`apply <project> <stack> <plan-id>` 則會接受該目標。接受目標並不會變更可執行組態或執行遷移。請參閱[拓撲審查、權限與限制](./topology.md)。

## 資料庫遷移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 預設使用 `omnitron.migrations.ts`。`--config` 用於選擇組態；`--daemon` 則明確選擇守護行程資料庫。`up --dry-run` 可預覽遷移、`up --to NAME` 可選擇前置範圍，而 `down --steps N` 則可復原後置步驟。當完整性未知或不相符時，`verify` 會以結束碼 2 結束。直接執行 `up` 與 `down` 需要獨立安裝（standalone installation）。若要變更叢集控制端的資料庫結構描述，請使用經審查的後端結構描述工作流程。請參閱[遷移組態與復原](./migrations.md)。

## 後端替換 {#backend-replacement}

`backend status --json` 會回報執行中的常駐程式是否支援常駐執行。`backend upgrade <sealed-dist> [--from-check <file>] --check` 會驗證候選版本與回復（rollback）成品。若未加上 `--check`，該指令僅會替換常駐模式（resident-mode）的後端。`backend abort <checkpoint>` 會在汰除前取消準備作業；`backend recover <checkpoint>` 會拒絕搶佔無關的存活後端，並可在啟動選擇（startup-selection）發佈中斷時協調已驗證的接續版本。當公開後端 API 無法使用時，傳入 `--check`（`omnitron --json backend recover <checkpoint> --check`）可對中斷的啟用進行唯讀檢查；`--check` 絕不會授予控制權、寫入收據或啟動後端。執行經過檢閱的復原（`--review <sha256>`）需要明確指定模式：`--certified-source`（不帶檢查點；適用於受管理的 macOS 使用者安裝，其已還原的準備來源在發佈就緒憑證後於 `unconfirmed` 保留狀態下結束）、`--current-state`（不帶檢查點），或 `--certified-candidate`（需要同時提供位置參數 `<checkpoint>`，以及 `--check` 或 `--review <sha256>` 其中之一）。在未搭配 `--certified-candidate` 的情況下同時傳入 `--review` 與單純的位置參數 `<checkpoint>` 會遭到拒絕，以避免檢查操作誤觸執行復原。

`omnitron backend install <sealed-runtime>` 會將已驗證的發行版本複製到永久儲存空間但不進行啟用（針對系統管理接收端安裝會輸出 `receiverRetentionProtocol: 1`，而當複製前預留檢查在複製前拒絕時，會輸出包含 `kind: 'runtime-copy-refused'` 的 `RuntimeCopyRefused` JSON）。`omnitron backend installation [--recovery] --json` 會回報其啟動選擇、未完成的啟用作業，以及（搭配 `--recovery` 時）復原記錄。`omnitron backend select <sha256>` 僅可在後端與執行擁有者（execution owner）皆已停止時選取已安裝的發行版本。執行中的安裝應使用 `backend upgrade`；它會在就緒後提交選擇並保留回復版本。穩定的啟動器路徑為 `$OMNITRON_HOME/runtime/bin/omnitron`。

啟動器會跟隨所選取的 CLI，同時保留獨立的管理啟動程式（management bootstrap）以供復原使用。如果先前的更新導致啟動器停留在較舊的發行版本，請使用目前的 CLI 執行 `omnitron backend launcher --json`。此指令會驗證已選取的已安裝執行時期，並在安裝鎖定（installation lock）下以原子方式重新整理啟動器。它不會選取不同的後端，也不會重新啟動服務或應用程式，且會拒絕處於未完成啟用狀態的操作。例行的說明（help）與版本（version）呼叫會讀取私有選擇而不會重複執行完整的後端成品准入驗證；後端啟動與轉換仍會驗證完整的封裝執行時期（sealed runtime）。

在排程擁有者重新啟動之前，請先安裝候選版本，然後針對該執行個體執行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

該結果會識別目前與擬議的發行版本以及遷移範圍；傳入 `--check-return <selected-sha256>`（與 `--schema-plan` 不相容）可在單一唯讀檢查（`returnCheck`）中同時驗證部署與回退執行時期、雙向遷移以及即時冷啟動基礎設施預覽。當支援直接冷替換 A→C 時，其 JSON 也會回報 `directPairRestartProtocol: 1`，並針對在擁有者切換前需要重新傳遞或檢查收據的使用者服務控制器受管應用程式回報 `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）。您可以在應用程式處於線上狀態時執行此檢查。選取操作會在後端與擁有者停止後，於安裝鎖定下重複這些檢查。已停用叢集協調的獨立受監管背景工作程序（worker）會比較兩個發行版本中完整的 SQLite 遷移登錄檔。控制器、已納管的背景工作程序以及未經證實受管角色的安裝會同時比較兩者的登錄檔。變更的背景工作程序遷移需要個別進行資料轉換。冷選取檢查成功並不代表具備線上擁有者相容性；請使用 `backend upgrade --check` 進行該項判斷。

暖後端檢閱（warm backend review）要求控制器與守護程序（guardian）皆支援 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 會回報經檢閱的控制器、設定摘要（digest）以及確切的備份嘗試記錄。套用作業僅能透過其日誌修訂版（journal revisions）取消這些受管轄的嘗試。候選版本在汰除前仍會驗證凍結的檢查點；檢閱作業不會發佈復原憑證。未知的結果與新的備份嘗試會阻擋轉換。獨立升級會在該指令中進行全新的准入驗證；單獨的 `--check` 僅為檢查，並非持久性核准。Fleet 與 local-sync 計畫則會在多次呼叫之間保留其經檢閱的授權。

針對支援的獨立服務，`omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` 會記錄一份私有轉換計畫。`omnitron backend guardian apply <plan> [--check]` 會在保留執行擁有者與應用程式程序的同時，驗證或套用／接續該計畫。現有的後端發行版本會在更新後的守護程序下還原。

`omnitron backend schema prepare <sealed-runtime>` 會讀取主資料庫，並為明確檢閱過的相容新增項目儲存計畫。`omnitron backend schema apply <plan>` 會在共用遷移鎖定下套用或接續執行該計畫。在回復之後，`prepare <sealed-runtime> --from-plan <applied-plan>` 會將同一項已套用的擴充綁定至修正後的候選版本，並檢查原始執行時期與確切的資料庫歷史記錄。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 在兩個封裝發行版本之間進行升級或回復時，必須使用該確切的已套用計畫。舊版橋接、已變更的定義、外部資料庫與本機節點結構描述轉換皆會遭到拒絕。

**自 Omnitron 0.4.13 起：** `backend select <installed-sha256> --schema-plan <applied-plan>` 允許在已套用主資料庫擴充後進行冷選取。它會檢查已發佈的私有收據、原始封裝發行版本、實際資料庫以及完整的遷移歷史記錄。後續的候選版本必須具備與計畫目標完全相同的主資料庫與節點遷移樹。該指令僅檢查資料庫；既不會套用遷移，也不會核准新的擴充。實際選取仍要求後端與擁有者處於停止狀態。`--check` 同時會執行一般的基礎設施檢閱，且在仍有其他操作未解決時可能會予以拒絕。

請使用候選版本的 CLI 執行 `backend upgrade --check`。它會在排空（draining）或委派（delegating）之前檢查擁有者宣告的生命週期合約；不相容的擁有者需要進行經規劃的擁有者轉換。當後端回報相關資訊時，`backend status --json` 會包含 `execution.ownerCapabilities`。

### 在執行擁有者當機後進行復原 {#recover-after-an-execution-owner-crash}

擁有者異常結束可能會使應用程式程序繼續存活。新的擁有者無法接管其原生程序控制代碼（handle），且一般啟動程序會拒絕同一開機週期內的異常結束收據。在停止存活的應用程式之前，請先保留當機證據，並為該節點準備專屬的排空與回復計畫。

在使用 launchd 的 macOS 或使用 systemd 系統服務的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 會封裝一份私有復原計畫。請以逗號分隔清單提供所有記錄到的當機前應用程式、背景工作程序與子系 PID，包含非 Node 程序。該計畫會綁定程序生命週期、主機開機狀態、已設定的服務、控制器日誌以及異常擁有者收據。Linux 亦會記錄已設定的 cgroup；macOS 則會記錄 launchd 網域、原生開機工作階段、觀測到的子系及其保留的程序群組（process groups）。該指令僅會寫入私有的計畫／封裝記錄；不會開啟 SQLite、停止服務或向應用程式傳送訊號。已變更或舊版未封裝的計畫皆需要重新準備。

在完成另行核准的排空作業後，執行 `omnitron backend owner-reconcile acknowledge <absolute-plan>` 時，必須滿足以下條件：舊擁有者身分已終止、兩個已設定的服務皆已停止、觀測到的擁有權群組為空、每個記錄的生命週期皆已結束，且核心中已不存在執行通訊端（execution sockets）。未知或不完整的觀測結果，或是設定、日誌、開機工作階段或計畫發生變更，皆會拒絕復原。只有經證實已過時的擁有者通訊端才可移除。原始的異常結束收據會遭到封存，絕不會被修改為宣稱正常關機。

在 macOS 上，此項證明涵蓋提供的身分、觀測到的子系以及保留的程序群組。一般的 launchd 使用者沒有相當於 cgroup 的隔離機制：先前已分離並重新指定父程序（reparented）、且從未記錄在該群組中的程序無法被可靠地探索到。請納入獨立記錄的子系並稽核排空過程；切勿將空的程序名稱搜尋結果視為證據。原生的 `ps`、`launchctl`、`sysctl` 與 `lsof` 觀測必須全數成功。

macOS 的開機圍籬（boot fence）使用 `kern.bootsessionuuid`，並與程序生命週期檢查共用。在同一個核心持續運作期間，舊有的 `kern.boottime` 文字可能會發生偏移；時間戳記的變更絕不能證明系統已重新開機。即使文字有所不同，髒（dirty）舊版收據仍需要明確的協調作業。全新的計畫會綁定目前的 UUID，同時保留完整的原始收據及其雜湊值。依據開機時間文字建立的舊計畫必須重新準備。真正正常關機的舊版收據仍符合一般啟動資格。當舊版或格式錯誤的日誌寫入器身分之 PID 仍存活時，其狀態會維持未確認（unconfirmed）；診斷訊息會說明此不確定性，且僅在確定原生程序已終止後才會繼續復原。

相容的替換擁有者會在啟動應用程式之前，於核心鎖定下消耗（consume）該確認一次。Linux 使用 `flock`；macOS 使用其原生的 `lockf`。在輔助程式結束後，Node 會保留該已鎖定的檔案描述子（file descriptor）；程序終止時會自動釋放鎖定，而無需刪除鎖定檔案或信任過時的 PID。具持久性的消耗記錄亦可在最終確認發佈失敗時防止重放。這些私有記錄旨在防範意外的競爭條件與中斷的復原作業；它們並非用來防禦具有相同檔案系統 UID 的其他程序之認證憑證。

啟動失敗需要建立全新的計畫並取得全新的原生證據。不具備此復原合約的較舊執行時期，僅能在替換版本完成真正正常的關機後方可還原。請勿在發生另一次擁有者當機後承諾無條件的舊版二進位檔回復。孤兒程序的自動接管尚未實作。

請參閱[需求、首次轉換與復原](./backend-handoff.md)。

## 本機執行時期更新 {#local-runtime-updates}

`omnitron runtime` 負責原生構件驗證。`omnitron runtime update`
負責本機監管、Console 與已記錄堆疊的經審查轉換。

| 指令 | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不執行候選版本的情況下，驗證密封檔案、連結、可執行位元與主機相容性 |
| `omnitron runtime update prepare <runtime>` | 安裝已驗證的候選版本，並記錄目前的安裝、堆疊選擇、基礎設施與復原計畫 |
| `omnitron runtime update apply <digest>` | 重新檢查並一次性套用該確切的 SHA-256 計畫 |
| `omnitron runtime update status [digest]` | 離線讀取持久性回執。若提供摘要，也會一併檢查已安裝的候選版本。 |
| `omnitron runtime update reconcile <digest>` | 在不停止、啟動或重播操作的情況下，接受已完整觀測到正在提供服務的候選版本 |
| `omnitron runtime update recover <digest>` | 在關閉前釋放中斷的准入，或在程序轉換後還原並檢視先前的安裝 |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | 依據已記錄的計畫摘要，預覽或恢復在執行時期更新後延後的應用程式 |
| `omnitron runtime update reserve <directory>` | 在不停止執行中服務的情況下，預先配置候選 Console 容器 |
| `omnitron runtime update discard <directory>` | 釋放由此執行個體記錄、尚未使用的 Console 容器保留 |

設定 `OMNITRON_UPDATE_PROGRESS=1` 可在執行 `omnitron --json runtime update` 期間，於
stderr 上輸出以換行符號分隔的進度事件。在乾淨的 Omnitron 簽出中針對未變更的開發範圍，
`pnpm exec xec update local-auto --status` 會檢視目前的回執，而
`pnpm exec xec update local-auto --commit <SHA> [--dry-run]` 則會透過 `local-sync`
預覽或套用下一個符合資格的提交（當沒有任何變更時，會重複使用先前的 `--dry-run`
所產生之已驗證安裝執行時期與相符的已準備計畫）。設定 `OMNITRON_DEV_BUILD_ENV`
可在可重複使用的本機建置中將額外的編譯器環境變數加入允許清單。

若要在本機更新期間查看進度，請執行 `omnitron runtime update status`。
代理程式即使在守護程序停止運作或候選版本無法使用時，仍可使用
`omnitron --json runtime update status --journal` 來讀取回執。
`receipt.phaseEnteredAt` 會記錄更新器首次進入各個階段的時間。
若要取得已驗證的可執行檔路徑，請執行 `omnitron --json runtime update status <digest>`。

從乾淨的 Omnitron 簽出執行 Xec 以準備更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在套用之前，請先檢視傳回的範圍、就緒條件與復原限制。
`pnpm exec xec update local-sync --review <digest>` 會執行轉換，並可能重新啟動列出的應用程式。
若回應中斷，請先檢視 `pnpm exec xec update local-sync --status`；切勿重複執行不確定的操作。
如果候選版本已在提供經審查的狀態，請使用 `pnpm exec xec update local-sync --review <digest> --reconcile`。
還原則使用 `pnpm exec xec update local-sync --review <digest> --rollback`。
快取目錄必須僅限目前使用者私有存取。對於相同的提交與原生 Node 產出者，Xec 會重複使用已驗證的執行時期；
若有變更的簽出則需要重新準備。在開發簽出中，它也會探索符合該確切提交、平台、架構與 Node 版本的已完成本機發行建置。
位元組在使用前會於本機進行驗證，無須再次建置、複製封存檔或發出 CI 請求。
無效的選定構件會使驗證失敗，而不會靜默退回至其他建置。準備階段不會啟用該執行時期。

**自 Omnitron 0.4.13 起：** 主機準備會保留其已驗證目標的程序本機檔案系統證明。
重複使用時會檢查每個項目的識別身分、權限、擁有權與變更時間，而無須重讀相同的內容。
任何檔案、連結或資訊清單的變更都會使該證明失效；即使還原舊的位元組也無法使其恢復有效。
新程序或獨立複本會獨立進行驗證。序列化的路徑與 SHA-256 絕不會授權略過驗證。

封裝作業最多會同時複製四個獨立套件。安裝作業最多會同時將 16 個一般檔案排清至磁碟，
隨後在其子系之後排清目錄。每個階段在傳回失敗前都會等待其已准入的 I/O 完成，且安裝只會在驗證與持久性均成功後才發佈。
這些上限能在不改變備份、即時狀態或復原准入的情況下減少序列作業。

在包含 `1ffcb13c` 的 Omnitron 儲存庫建置中，`local-stage` 會在密封執行時期安裝完成後立即傳回安裝回執。
`local-sync` 會傳回已準備的計畫以供審查。另有獨立程序負責回收暫存建置目錄。
檢視清理狀態時請維持相同的 `OMNITRON_DEV_CACHE`。

執行 `pnpm exec xec update local-cleanup --status` 可查看每個已註冊的工作區、其上次移除嘗試、任何錯誤，
以及來自 `$OMNITRON_HOME/runtime/accepted-cleanup.json` 的 `automatic` 接受後清理背景工作程序狀態
（`queued | started | deferred | complete`，亦會在 `xec update local-sync --status` 與
`xec update local-auto --status` 中以 `cleanup` 顯示；自動淘汰僅會跨越一條未中斷的已接受擁有者交接鏈，
釋放 `runtime/local-updates/` 中過時的角色參照），或執行
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
以檢視並淘汰 `$OMNITRON_HOME/runtime/releases/` 下未受參照的已安裝執行時期
（會保護最新的 5 個版本、近期存取過的樹狀目錄，以及使用中／復原／Docker 參照）。
中斷後，請執行 `pnpm exec xec update local-cleanup` 以恢復作業。
乾淨的本機提交會在 `.runtime-build.lock` 下重複使用已驗證的凍結 `node_modules` 樹狀目錄
（可跨獨立的 `pnpm exec` 簽出運作、在嚴格巢狀 `verifyDepsBeforeRun=error` 下針對單一新增的子路徑匯出重複使用密封工作區連結、
在遺失連結或外部硬連結時於讀取酬載前快速失敗，並在 macOS 上依存放區寫入順序讀取 APFS 複本），
且建置空間檢查會自動偵測 macOS 磁碟映像檔支援磁碟區（可使用 `OMNITRON_DEV_CACHE_RESERVE_MIB` 提高 1/64 容量下限，限制於 1–8 GiB 之間）。
支援的 Xec 更新子指令亦包含 `xec update revalidate`、
`xec update reattest`、`xec update deploy`（同時支援 Linux systemd 與使用者管理員 `kind: 'user'` 原則）、`xec update host-auto`、
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
（透過獨立的已驗證操作員密封未確認的直接準備）、
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
（在已接受的直接安裝或已驗證的歷史遷移之後，淘汰過時的 `pending: 'prepare'` 日誌項目；絕不適用於不確定的套用）、
`xec update fetch <commit> ... --baseline-catalog <file>`
（將封存檔下載與讀取器鎖定分離）、
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
（產生唯讀 Pipeline 以量測已配置的 Linux 磁碟使用量）、
`xec host-operator <commit> ... --user-pair`
（在 `$OMNITRON_HOME/user-pair-operators/<review>` 下註冊已驗證的使用者管理員封存檔），
以及 `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
（透過有限範圍下載恢復中斷的 GitHub 發行準備）。
該背景工作程序在移除前會檢查目錄的識別身分與建置鎖定。在整個清理過程中，已安裝的執行時期與更新回執皆維持可用狀態。

準備階段對執行中的工作而言是唯讀的。其計畫會明確列出套用更新時可能會取消的本機擁有之備份嘗試。
還原、未知結果以及未確認本機擁有權的操作仍會阻擋准入；它們絕不會被視為成功取消。

在最終驗證期間，已準備應用程式的健康狀況仍維持為接受底線。在執行 `apply` 時，
較差的健康狀況會在准入或程序變更前遭到拒絕；經審查的計畫不會被較弱的基準線取代。
僅有健康狀況改善時才會保留原有摘要。其他變更（包括應用程式世代、組態、角色與基礎設施）仍需要進行現有檢查。
冷啟動基礎設施預覽會驗證保留的專案簽出閘道世代，並以具型別的 `issue` 代碼標記拒絕原因
（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、
`probe-unverified`、`probe-pending`、`peer-unverified`、`peer-unhealthy`），
因此狀況不良或未經驗證的對等服務會與閘道本身區分回報（且未變更之運作中配置上的 `probe-pending`
可在啟動後觀測期限內穩定）。
這並不會使背景工作程序輪替與先前的計畫相容。請參閱
[實作與啟用邊界](./backend-handoff.md#choose-the-update-mechanism)。

私有重新啟動快照會保留其完整的完整性摘要。比較其重新啟動意圖時僅會排除專案的 `loadedAt` 時間戳記，
因此重新載入相同的定義不會使計畫失效。組態、啟動順序、環境、發行選擇以及擁有者／清冊識別身分仍維持繫結。

最終接受會在單一 15 分鐘期限內觀測角色、應用程式、健康狀況、來源監看、保留的啟動定義、Console 與原生容器。
明確處於擱置中的啟動或就緒觀測可在該時間預算內穩定。已變更的意圖或外部擁有權會立即拒絕。
讀取遺失或觀測逾期會記錄 `recovery-required`，而不會自動淘汰可能健康的候選版本。
請檢視回執並協調完整的服務狀態，或請求復原；這兩項操作都不會重複執行不確定的啟動。

以 `af43c7e3` 建置的 CLI 會在 `details.timeoutMs` 中回報已逾時的預算時間。當某個子系統提供了待處理觀測結果時，`details.lastObservation` 會標明其階段、原因以及任何回報的 PID。當你離線檢視該次更新時，相同的原因也會出現在 `receipt.error` 中。`console` 觀測結果可識別待處理的 Console 發佈作業；`applications` 觀測結果則可指出正在等待新處理程序世代的應用程式名稱。

套用已審查的摘要時，首先會記錄 `draining`。在包含 `d52ccdde` 的建置版本中，帶有 `consolePublication` 的計畫會在目前的 Console 與應用程式持續提供服務期間配置新的 nginx 容器。其原生 ID、連接埠、設定與掛載的建置內容必須與計畫相符。收據會在 `consoleAllocation.target` 中記錄配置開始與完成的時間。一旦舊的 Console 釋放其位址，控制器便會啟動同一個容器，並透過 HTTP 讀取其建置戳記。遺失的 Docker 回應會依據所記錄的 ID 進行協調比對。

在執行 `d52ccdde` 的 macOS 執行個體上，launchd 可能已結束停止服務，而其原本的 nginx 容器仍保有 Console 名稱與連接埠。在此情況下，更新程序會回報 `The canonical Console belongs to another allocation` 並暫緩啟動應用程式。相同的錯誤也可能阻斷此建置版本上的復原作業。在排定由維運人員協助的復原之前，請先檢視 `plan.consolePublication.containerId` 中的原始 ID、配置收據，以及透過 HTTP 提供的建置版本。在確認提供服務的身分之前，請保留現有容器及其設定。

以 `d1068168` 建置的協調器會在受監督關閉後驗證是哪一個容器持有公開名稱。在啟動選定的控制器之前，它會依據完整的 Docker ID 釋放已審查的前代容器。若 Docker 遺失回應，復原程序會使用同一份退役收據來觀測該 ID。若公開名稱上存在不同的容器，則會阻斷該操作。重新檢查已就緒的配置時，會保留其首次就緒的時間。

在准入階段，控制器會暫停新的備份，並可取消計畫中所列出的未完成嘗試。已經完成的嘗試只會被觀測記錄而不會重播。接著，控制器在停止任何處理程序之前，會要求一份新的復原憑證以及未變更的重啟意圖。若有新的備份嘗試或作用中修訂版本發生變更，則需要重新審查。提供服務的控制器會針對此准入合約宣告 `runtimeRestartAdmissionProtocol: 1`。

這項暫停狀態會在後端替換期間持續保留：新的控制器會在還原排程與允許備份效果之前，先讀取同一份原生更新收據。一旦 `accepted`、`rolled-back` 或 `aborted` 完成持久化寫入，即使 CLI 回應遺失，已儲存的排程仍會恢復執行。在維持暫停期間，單一限定範圍的觀測器會於一秒後重新檢查該收據。它絕不會清除未知的備份宣告，也不會改寫維運人員的排程。`omnitron backup schedules` 會回報此暫停狀態；其 JSON 的 `admission` 欄位包含更新摘要／階段，或在證據遺失或無效時顯示 `unconfirmed` 原因。

若准入在關閉之前失敗，更新程序會自行解除暫停並記錄 `aborted`；應用程式會繼續運作，不會進行回滾重啟。若遺失解除確認訊息，收據中會保留 `draining` 狀態。復原該階段只會解除同一份計畫的准入鎖定，不會停止或還原應用程式。`omnitron backend status` 會持續回報所有活動與復原阻礙項目。

回滾後端也必須支援已審查的堆疊啟動，除非每個堆疊都已具備完全相符且已儲存的基礎架構保留審查。安裝新的候選版本並不會為先前的執行時期新增此能力。針對較舊的安裝環境，請先透過 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 檢查僅限後端的轉換。在該轉換經過審查並啟用後，再重新準備 `local-sync`。僅限後端的步驟會保留擁有者與應用程式；後續的本機計畫則涵蓋其重啟作業，並保留已升級的後端以供擁有者回滾使用。請參閱[後端交接](./backend-handoff.md)以了解其範圍與復原合約。

程式化驗證器會從 `@omnitron-dev/omnitron/runtime-artifact` 匯入 `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest` 或 `runtimeDigestRecord`。`inspectRuntimeArtifact` 會針對已驗證的檔案系統快照（`RuntimeArtifact`）傳回 `assertUnchanged()` 檢查，並接受一個選用的 `readDetails` 回呼函式，該回呼會在摘要驗證與最終單次新鮮度檢查之間執行。快照一旦變更即會使證明失效；它並非可持久授權執行或啟用的憑據。

## 追蹤部署 {#trace-a-deployment}

開啟 **Projects → Deployments** 並選取目標堆疊。將版本 ID 與接收者對應至你正在追蹤的操作。完成的傳輸僅代表已確認送達。在關閉視窗前，請先檢查啟動狀態以及各個世代的健康狀態。

| 階段 | 指令與證據 |
| --- | --- |
| 建置 | `omnitron release plan-build <project> <stack>` 會為選定的發行者以及鎖定的專案與框架提交記錄寫入 Pipeline 定義。請在儲存前檢閱其輸出檔案。 |
| 檢視 | `omnitron pipeline show <id>` 會讀取已儲存的定義，包含環境變數值。請妥善保密該輸出內容。若要檢視執行狀態，請使用 `omnitron pipeline status <runId>`。 |
| 驗證復原複本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 會驗證已註冊節點上處於停止狀態的 PostgreSQL 與 MinIO 複本。 |
| 預演遷移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 會使用該實體驗證執行記錄。接著，`omnitron stack rehearse-migrations <project> <stack> <release>` 會在該私有複本上執行已審查的應用程式登錄檔。 |
| 測試寫入後回返 | `omnitron stack plan-recovery <project> <stack> <release>` 會產生綁定至回返版本、探測提交記錄與 QA 節點的定義。其 QA 步驟會以鎖定的驗證器與輸入執行 `omnitron pipeline qualify-recovery`。 |
| 檢查准入 | `omnitron stack check-release <project> <stack> <release>` 會回報目標環境是否接受此版本。請在停止任何服務前先檢閱其阻礙項目。 |

### 復原遺失的回應 {#recover-a-lost-reply}

請先使用 `omnitron pipeline reconcile <runId>` 檢視原始執行記錄。協調程序會讀取收據；僅憑遺失的回應並無法判斷接收端是否已執行動作。

- 針對選定的版本，請使用 `omnitron stack confirm-start <project> <stack>` **確認執行中的世代**。請提供原始的 `--release`、`--manifest` 摘要與 `--node-id`。這會檢查執行中的應用程式，而不會另外啟動複本。
- 針對完整停止作業，請使用 `omnitron stack confirm-stop <project> <stack>` **確認原始操作**。請將 `--operation`、`--source-node` 與 `--source-host` 對應至已審查的停止作業。
- 針對中斷的本機更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 會預覽因先決條件失敗而略過的應用程式。在提供 `--review` 之前，請先驗證建議的清單。

### 檢視中斷的安裝作業 {#inspect-an-interrupted-installation}

針對中斷的被動階段，請搭配合格的檢視器使用 `omnitron fleet rollout inspect-stage-fence <node>`。對應的 Linux 系統管理員指令為 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本機對應指令 `omnitron service recover-stage-fence` 之前，請保留該觀測結果並驗證主機與重新開機的證據。

`omnitron service recover-installation` 會審查已失效的安裝程式及其租約。僅在已納管的執行個體上退役經過審查的租約。內部的 `omnitron fleet retain-bundles` 步驟屬於受管工作流程的一部分，請將其收據與該次執行記錄一併保存。

## 守護程序生命週期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在背景啟動守護程序。會自動偵測目前工作目錄或任何上層目錄中的 `omnitron.config.ts`。

| 選項                       | 效果                                                |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | 明確指定 `omnitron.config.ts` 的路徑                 |
| `-p, --project <name>`       | 初始專案名稱（預設：從 CWD 自動偵測）  |
| `-f, --foreground`           | 將守護程序附加至終端機或監控程式於前景執行 |
| `--no-infra`                 | 略過 Docker 基礎設施佈建               |
| `--no-watch`                 | 在整個守護程序範圍內停用檔案監看                     |
| `--master`                   | 首次執行：設定為叢集中的主節點（master）          |
| `--slave [host:port]`        | 首次執行：設定為從節點（slave）；可選填主節點位址 |
| `--webapp` / `--no-webapp`   | 切換是否自動啟動 Console UI                     |

前景啟動會將控制權交給守護程序生命週期，而非 CLI 結束處理常式。程序在初始化後會繼續提供 RPC 服務；其關閉則由 Titan 處理。若守護程序已在執行中，再次執行 `up --foreground` 會回報該狀態並直接返回，不會啟動第二個控制器。

### `omnitron down` {#omnitron-down}

停止守護程序——正常停止由此獨立安裝所擁有的每個受管專案、堆疊與基礎設施容器。僅輸出純文字（啟動前會以結束碼 `2` 拒絕 `--json` 與 `OMNITRON_OUTPUT=json`），且若關閉失敗或無法連線至守護程序，則以非零結束碼結束。

### `omnitron release preflight` {#omnitron-release-preflight}

檢查建置工具可用性、已設定的建置器容量、進行中與佇列中的工作，以及共享存放區發佈支援。支援 `--json` 以供 CI 或管線關卡使用。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器建置工作，可選擇限制為單一已註冊的 `[project]`。支援 `--json` 以供代理程式或 CI 用戶端使用。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

依 ID 讀取單一建置工作，包含其關卡、進度與最後一次錯誤。傳入 `--follow` 可持續觀察階段轉換直到工作底定；支援 `--json`。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

依 ID 取消一個佇列中或執行中的建置工作，同時不影響其他專案所佔用的槽位。支援 `--json`。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用與 Console 部署對話框相同的唯讀方法，讀取本機或遠端堆疊的部署准入決定。支援 `--json`，並在遭拒時以非零結束碼結束。

| 選項 | 效果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：審查在相同擁有者與保留的容器上重新啟動應用程式 |
| `--add-application <name>` | 搭配 `--infrastructure preserve`，審查在支援 `stoppedStackReconciliation` 的接收端上新增一個獨立應用程式（無啟動相依性或資料庫遷移） |
| `--return-expansion <digest>` | 搭配 `--infrastructure preserve`，審查從單一應用程式擴展返回（請將產生的審查結果傳入 `stack start --deployment-review <digest>`） |
| `--prepared <digest>` | 重新檢查確切的已備妥替換來源 |
| `--recovery-release <id>` | 審查已取得資格可在已遷移結構描述上進行寫入的返回版本 |
| `--recovery-run <uuid>` | 復原版本的原生驗證執行 ID |
| `--recovery-probe <commit>` | 已驗證應用程式復原探針的完整 Git 提交雜湊 |
| `--first-write` | 檢查受監管的應用程式以及附加遷移的首次寫入准入條件 |
| `--verify-run <uuid>` | 在首次寫入檢查期間重新讀取原生的已關閉實體複本 |

### `omnitron ping` {#omnitron-ping}

探測守護程序是否在其 Socket 上回應。結束碼 `0` 表示可連線；非零表示守護程序已停止或無法連線。僅輸出純文字（會以結束碼 `2` 拒絕 `--json` 與 `OMNITRON_OUTPUT=json`；若需結構化的存活性檢查，請使用 `omnitron --json status` 或 `omnitron --json health`）。

### `omnitron kill` {#omnitron-kill}

當 `omnitron down` 沒有回應時，強制終止本機守護程序處理程序。此操作不會執行正常的應用程式排空（draining）；事後請檢查執行中的處理程序與擁有者回執（owner receipts）。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向作業系統註冊平台的處理程序。在常駐模式（resident mode）下，擁有者（owner）會保持應用程式運作，而獨立的守護監控器（guardian）則負責監管後端。在耦合模式（coupled mode）下，守護程序同時擁有應用程式處理程序，因此守護程序故障可能會中斷這些應用程式。作業系統監管與應用程式監管各自承擔獨立的職責。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron service install` | 註冊作業系統監管；常駐模式要求後端與擁有者皆已停止 |
| `omnitron service install --prepare` | 備妥獨立的擁有者／後端服務定義，而不停止處理程序 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 與選定的守護監控器／後端分開備妥一個已安裝的擁有者版本 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 專用的 Linux 服務帳戶發佈其已檢查的監管記錄，並保留前一個版本。 |
| `omnitron service system-pair <action>` | 主機管理員審查、安裝或啟動專用的 systemd 配對。安裝與啟動皆須具備確切的審查結果。 |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 在專用的 Linux 服務身分下讀取兩個保留的執行時期預覽。 |
| `omnitron service system-transition <operation>` | 監管經過審查的 systemd 配對轉換（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`）；在替換不相容且遭拒的直接操作者時，`--recovery-review` 亦接受先前 `prepared.json` 的 SHA-256（隱藏命令 `omnitron service system-seal` 會封存未確認的直接備妥結果）。 |
| `omnitron service receiver-completion --request <base64url>` | 透過獨立檢查器從保留的已驗證來源完成未解決的被動接收端安裝，而無須重播上傳。 |
| `omnitron service receiver-retention --request <base64url>` | 在一般後繼安裝完成後，僅汰除先前被動接收端暫存區中已驗證的重複 `source/` 與 `runtime.tgz`。 |
| `omnitron service user-enrollment --request <input>` | 唯讀的 Linux 使用者管理員（user-manager）註冊檢查（必須搭配 `--json`；不會發出租約挑戰或變更）。 |
| `omnitron service user-operator <operation> --review <digest>` | 在作用中的 Fleet 租約下，接收或檢查已驗證但未啟用的 Linux 使用者管理員操作者（`inbox`、`place`、`inspect`）。 |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | 在作用中的 Fleet 租約下備妥 Linux 使用者管理員提案，而不執行任何變更。 |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | 在已註冊的主機上繫結已驗證的操作者與 Fleet 使用者計畫（或檢查保留的核准記錄）。 |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | 在作用中的 Fleet 租約下，單次執行（`execute`）或觀察（`observe`）確切已核准的使用者管理員命令（隱藏的 `omnitron service user-pair-maintenance --selector <hex>` 背景工作者會處理經過審查的閘道保留項目）。 |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | 在 Linux 系統交付轉換期間檢查或復原舊版被動暫存圍欄（staging fence） |
| `omnitron service recover-installation` | 檢查或復原中斷的作業系統服務安裝 |
| `omnitron service uninstall` | 停止受監管的守護程序並移除該服務 |
| `omnitron service status` | 顯示作業系統是否正在監管及其回報的狀態 |

備妥作業預設會將兩個角色都指定為所選的已封存執行時期。`--owner-runtime` 則可透過完整的 SHA-256 雜湊值選取另一個已安裝且經過驗證的擁有者。其原生執行檔與宣告的功能必須符合所選的後端。在完成審查的關閉作業後，請使用相同的擁有者雜湊、所選的後端雜湊與服務範圍進行安裝。在停止狀態下重複執行 `service install --prepare`，即可審查不同的已安裝角色。已儲存的計畫必須仍屬於相同的執行個體、執行目錄、範圍與原生服務；其經過驗證的私有環境會原封不動地保留下來，包含目前 Shell 中不存在的密鑰。無效的已儲存記錄將會拒絕備妥作業。安裝作業會在執行時期操作鎖定下維持嚴格的角色比對，並要求處理程序已停止且原生服務處於靜止狀態；僅憑缺少 PID 並不足以作為判斷依據。安裝作業不會自動停止服務、選擇備援版本或升級舊版擁有者的功能。僅更新後端時請使用 `backend upgrade`，這會保留目前的擁有者。

| 平台 | 範圍（`--scope user\|system`） | 寫入的檔案 |
| -------- | ------------------------------ | --------------- |
| macOS | `user`（master 的預設值） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（常駐模式下另含 `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（常駐模式下另含 `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（常駐模式下另含 `omnitron-owner.service`） |
| Linux | `system`（slave 的預設值） | `/etc/systemd/system/omnitron-daemon.service`（常駐模式下另含 `omnitron-owner.service`） |

**重新啟動僅限於當機情況**，因此 `up` 與 `down` 仍維持原本的語意。正常的 `omnitron down` 會以 0 結束並保持停止狀態；發生當機或收到 `SIGKILL` 則會異常結束並被重新拉起（在 launchd 上為 `KeepAlive={SuccessfulExit:false}`，在 systemd 上為 `Restart=on-failure`）。安裝服務並不會讓您失去使用 `down` 的能力。

在耦合模式下，監控程式會執行與 `omnitron up` 所分支（fork）出來的相同 `daemon-entry.js`——同一條守護程序程式碼路徑搭配兩個啟動器——且該進入點持有單一執行個體 PID 防護機制，因此兩者永遠不會同時繫結。

## 開發 SDK {#development-sdk}

從 Omnitron 0.4.9 起，啟動或重新啟動原始碼應用程式會在啟動前重新整理其現有的 esbuild context。即使應用程式原始碼檔案未變更，系統也會重新解析已修復的套件安裝。CLI 與 RPC 僅在確認應用程式已上線時才會回報成功；若啟動失敗或仍在進行中，請先檢查狀態再重試。

| 指令 | 結果 |
| --- | --- |
| `omnitron sdk init` | 準備取用端工作區的 pnpm hook 與發佈鎖定檔案 |
| `omnitron sdk dev [checkout]` | 選取本機 SDK 並進行監看；`--stack <name>` 可啟用對受監看本機應用程式的重新整理；`--reuse-only <digest>` 可直接重複使用已驗證的建置而不重新建置 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 建置 SDK、在已審查的基礎設施上啟動已停止的本機工作樹並持續監看。若只需單次執行，請加上 `--no-watch`。 |
| `omnitron sdk status [--stack <name>] [--explain]` | 驗證匯入並顯示目前的來源。針對特定堆疊，會將其 SDK 輸出與目前的擁有者世代和已記錄的重新整理回執進行比對。`--explain` 會針對本機登錄檔中繼資料、檢出修訂版本/樹狀結構、鎖定檔案/輸入、已解析的 SDK 版本與 `previous.identity`（`device-changed-without-uuid`；新的 macOS 回執會綁定 APFS 卷宗 UUID 與 inode）執行離線診斷，而不會聯繫擁有者（`admission: "not-checked"`）。支援全域 `--json`。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 在不異動其他堆疊的情況下，於未變更且已接受的登錄檔 SDK 上確認一次全新的 `preserve` 啟動（或僅限於已宣告 `staticCheckoutFiles` 的變更）。支援符合儲存庫物件格式的完整小寫 SHA-1（40 個十六進位字元）或 SHA-256（64 個十六進位字元）取用端 commit ID。 |
| `omnitron sdk prepare [checkout] --check` | 檢查下一次的開發選取是否需要復原快照。省略 `--check` 可在取用端提供服務時保留該快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 向擁有者檢查已記錄的 SDK 啟動狀態。省略 `--check` 可確認已認可的啟動。 |
| `omnitron sdk adopt --stack <name> --check` | 在取用端已停止的情況下審查目前的檔案。`--review <digest>` 會接受已審查的狀態，並將先前不確定的嘗試保留在歷史記錄中。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 使用明確的回復構件還原或準備已審查的凍結登錄檔 SDK 轉換（會驗證完整的 SHA-1/SHA-256 取用端物件 ID；在沒有先前 SDK 回執的首次轉換中，可於 `plan.before.rollbackPatch` 下保留一個確切已提交的 `@omnitron-dev/prism` 修補程式以供回復；檢查鎖定不同 pnpm 版本的同層本機專案時，請將 `OMNITRON_SDK_INSPECTION_PNPM` 設為 pnpm 執行檔的絕對路徑） |
| `omnitron sdk vendored` | 還原已提交的 SDK 封存檔，並驗證其鎖定檔案完整性、已安裝檔案與遞移套件 |
| `omnitron sdk recover [--stack <name>]` | 在不重新建置或重新安裝的情況下，還原保留的 SDK 位元組與相依性繫結 |

每個指令皆接受 `--project-dir <path>`。開發者選取僅限於本機機器。
監看器會在 `sdk dev` 的前景執行；儲存選取項目不會建立背景監看器。
請保持該指令持續執行，或在結束後重新啟動它。

`recover` 需要具備已驗證檔案擁有權的保留轉換，以及已停止的原始碼應用程式。
搭配 `--stack` 時，也會一併檢查指定的本機堆疊。它會拒絕覆寫無關的編輯內容，
或在中斷的建置或安裝之前未記錄擁有權的輸出。復原僅會還原位元組與繫結，
不會重新啟動應用程式或驗證其就緒狀態。在恢復工作前，請先檢查 `sdk status`
與已審查的堆疊狀態。

從 Omnitron 0.4.9 起，`sdk status` 也會驗證目前的 Turbo 建置輸入、
原生 Node 產生器以及輸出摘要。只有在這些項目與已儲存的建置檢查點相符時，
才會回報為最新建置。若原始碼或相依套件已變更、建置未完成或檢查點過舊，
則須使用 `sdk dev` 重新建置；檢查指令絕不會執行安裝、建置或重新啟動應用程式。

對於執行已確認登錄檔 SDK 安裝的堆疊，`sdk status --stack` 也會驗證由一連串已接受的
`local-sync` 執行時期更新所產生的新應用程式世代（當連結的 `registeredPath` 解析至其實體
`root`，且服務中的世代、擁有者 ID、保留的停止 ID 與清查項目在 prepare、admit、restore
與 accept 階段皆相符時，會使用由 `runtime update prepare` 附加的唯讀 `registrySdk` 基準線）。
`registrySdk` 僅作為 `sdk status --stack` 的基準線證據——它絕不會變更安裝回執，也不會授權
SDK 選取、復原、協調或遷移，且無法由已中止的計畫、回復、單純的停止/啟動、
`preservationRenewal` 或已變更的檢出產生。在 SDK 保留期間，進度列最多每 2 秒（以及在
`verify` 階段一次）回報已完成的一般檔案、符號連結與邏輯 MiB 數量。

SDK 監看使用 Xec Loader 來觀測檔案系統。從 Omnitron 0.4.9 起，受監看的目錄與共用檔案會遵循 Turbo 工作圖；由 Turbo 輸入決定變更是否需要重新建置。請在 Turbo 中宣告建置輸入，包含產生器與共用設定。不支援或無邊界的監看根目錄會產生明確錯誤。系統會偵測不可分割的儲存（atomic save）、合併變更，並在建置完成後處理建置期間進行的編輯。產生的輸出與已安裝的相依套件不會觸發重複建置迴圈。取消操作會關閉監看器並等待作用中的建置完成。
請參閱[本機 SDK 開發與登錄檔部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 專案管理 {#project-management}

*專案*是指包含多個具名堆疊的單一儲存庫。只需註冊儲存庫一次；子目錄設定會將堆疊歸屬至該擁有者。有關組合與安全整合的說明，請參閱[專案與堆疊](./projects.md)。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 註冊儲存庫一次 |
| `omnitron project configuration list <project>` | 列出擁有的設定來源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 匯入所有來源堆疊；選用的 `--registration` 可保留舊版命名空間 |
| `omnitron project configuration detach <project> <name>` | 在不重新啟動應用程式的情況下，將已匯入的來源還原為獨立註冊 |
| `omnitron project topology`（選填專案、`--stack <name>`） | 已設定的相依性與涵蓋範圍警告；支援全域 `--json` |
| `omnitron project list`（別名 `proj list`） | 列出已註冊的專案 |
| `omnitron project remove <name>` | 取消註冊（不會刪除檔案） |
| `omnitron project scan` | 掃描應用程式啟動程序並回報其基礎設施需求 |

別名：`omnitron proj` 的作用與 `omnitron project` 相同。

## 堆疊管理 {#stack-management}

*堆疊*（stack）是專案內的具名環境（常見值：`dev`、`staging`、`prod`）。堆疊會將部署與基礎設施的範圍限定於專案應用程式的子集。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（別名 `stacks list`） | 所有專案的所有堆疊（可使用 `-p, --project` 篩選） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 建立新的堆疊（`-t, --type local\|remote\|cluster`，預設為 `local`；`-a, --apps` 為逗號分隔的名稱或 `all`，預設為 `all`） |
| `omnitron stack delete <project> <stack>` | 移除堆疊 |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | 堆疊內每個應用程式的狀態（以及選用的遠端部署確認等待） |
| `omnitron stack progress <project> [stack]` | 每個堆疊、節點與應用程式的最新遠端傳輸觀測結果，包含其操作 ID 與任何發行版本 ID |
| `omnitron stack diagnose <project> <stack>` | 啟動前的唯讀先決條件檢查與預計變更 |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | 管理員對[保留的容器觀測結果](#revalidate-local)進行預覽或確認（`--checkout-restart` 用於橋接早於簽出閘道重啟復原機制的先前本機後端）。應用程式會維持原本的停止或執行中狀態。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 管理員在保有保留容器且執行中的本機工作樹堆疊上，預覽或確認[本機閘道 Lua 重新載入](#reload-local-gateway)（`--revalidate` 會在 Docker 重啟後進行檢查）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [在冷啟動後檢閱本機閘道變更，而不啟動應用程式。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 從設定的儲存區擷取缺少的發行版本、檢查目標准入資格，並在本機或遠端堆疊上暫存封存檔 |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | 啟動堆疊。明確指定的發行版本會成為持久化的本機選擇，後續啟動將重複使用它。搭配 `--infrastructure preserve` 時，`--add-application` / `--return-expansion` 會套用或回復單一應用程式擴充。 |
| `omnitron stack start <project> <stack> --working-tree` | 從已註冊的原始碼啟動已停止的本機堆疊，並清除其發行版本選擇。僅限發行版本的堆疊會拒絕此選項。 |
| `omnitron stack resume <project> <stack>` | 在已確認的叢集停止後，於節點上繼續執行保留的發行版本。部分完成或未確認的結果將以非零結束碼退出。請在 `--json` 輸出中檢查每個節點。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 檢查每個目標。預設行為會停止應用程式與容器，並保留磁碟區。加上 `--keep-infrastructure` 可在停止應用程式的同時保留容器與擁有權。執行時請使用相同的模式與摘要。 |
| `omnitron stack runtime <project> <stack>` | 顯示執行時期詳細資訊（容器、連接埠） |

僅停止應用程式的維護停止也會停用自動應用程式恢復，並保留所選的發行版本。後端或擁有者重新啟動時不會再次啟動它；請明確使用 `stack start`。兩種停止模式共用相同的權限、檢閱機制、執行圍欄（execution fence）與逐節點收據。無法確認保留狀態的舊版遠端節點會阻擋準備流程，而不會收到具破壞性的備援處理。請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

### 本機 Docker 重新啟動後 {#revalidate-local}

如果相同的容器已恢復健康狀態，但其觀測到的世代（generation）有所變更，管理員可以在執行中的後端上檢閱相關證據。這需要一個擁有自身基礎設施的已註冊本機堆疊、保留的配置（retained allocation），以及既有的保留啟動核准（preserve startup approval）。

```bash
omnitron --json stack revalidate sample dev
```

比較預覽中的專案、堆疊、容器 ID 與變更內容。決定是否確認之前，請先檢查 `data.launch`。

| 變更項目 | `data.launch` | 確認後的效果 |
| --- | --- | --- |
| 核准內容仍然相符 | `unchanged` | 已儲存的啟動核准保持為最新狀態。 |
| 僅原生觀測結果不同 | `renew` | Omnitron 會使用該觀測結果更新核准。 |
| 無法從新證據重現先前的啟動 | `separate-review-required` | 監控系統會收到新的觀測結果。已儲存的啟動保持不變。 |

如果啟動流程需要獨立檢閱，請使用
`omnitron stack start sample dev --infrastructure preserve --dry-run` 進行檢查。

若要確認，請將確切的 `data.digest` 傳遞給
`omnitron stack revalidate sample dev --review <digest>`。這會再次檢查容器。若出現替代容器，或擁有者、設定或連入繫結（ingress binding）發生變更，將會阻擋確認。這兩個步驟都不會啟動應用程式、佈建容器、選擇發行版本或執行遷移。

### 重新載入本機閘道 Lua 模組 {#reload-local-gateway}

在擁有獨立擁有權、保有保留閘道容器且執行中的本機工作樹堆疊上，管理員可以檢閱並重新載入兩個不同的 40 字元 Git 提交之間變更的單一現有 `lua/*.lua` 檔案（權限模式 `0644`），而無需停止應用程式或替換容器。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

預覽會從本機 Git 物件讀取這兩個提交，驗證 HEAD、Git 索引與即時掛載的檔案是否與 `--to` 相符，檢查四個唯讀閘道掛載（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），並回傳 `operation: "reload"`（或當先前已確認的重新載入僅在等待監控協調時為 `"adopt"`）以及 64 字元的 SHA-256 `digest`。請使用 `--review <digest>` 進行確認：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重新載入會測試 OpenResty 設定、在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下記錄私密意圖收據、發送一次 `HUP` 訊號、等待同一主程序下的替代工作程序就緒，並僅在 `launch` 為 `renew` 時更新已儲存的啟動核准。如果在確認期間遺失 RPC 確認回應，CLI 會以非零結束碼及 `outcome: "unknown"` 退出，且不會自動重試；在採取其他行動前，請先檢查堆疊並再次預覽。

對於已停用的本機堆疊，請搭配目前已完成之 `--keep-infrastructure` 停止作業使用 `--retained-stop <uuid>`（在沒有執行中基礎設施監控器的情況下進行冷閘道停止，會在 `stack stop --keep-infrastructure --dry-run` 中設定 `coldGateway: true`，且需要獨立的清單確認與明確的 `--review <digest>`，並記錄 `retainedGatewaySha256`）。`--revalidate` 與 `--retained-stop` 互斥，且 `--retained-stop` 必須是小寫 v4 UUID。請檢查每個保留的容器 ID、啟動時間與 Lua 雜湊值。加入 `--review <digest>` 時，請維持相同的提交與停止 UUID。預覽與確認皆會回報 `savedStart: null` 與 `launch: "separate-review-required"`。應用程式會保持停止狀態。閘道收據不會授權 SDK、備份或資料庫遷移作業。

### 使用保留的基礎設施重新啟動 {#restart-with-preserved-infrastructure}

對於保留的發行版本，請在執行前檢查保留啟動：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在完成檢閱的停止作業後，請針對該次確切的啟動使用回傳的摘要：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留啟動會重新檢查發行版本准入資格與原生基礎設施證據。它會略過佈建、安裝設定、遷移、靜態檔案上傳與環境佈建；若發生不相符的情況，將會拒絕啟動。執行時期或安裝路徑的變更可能會使先前的摘要失效，進而需要重新檢閱。

`stack stop --keep-infrastructure` 會持久性地選擇保留策略。一般的啟動或自動啟動無法在未經察覺的情況下以協調（reconciliation）取而代之。明確指定 `--infrastructure reconcile` 是一項需另行檢閱的佈建、安裝設定與遷移操作。關於責任邊界，請參閱[基礎設施擁有權](./infrastructure.md#infrastructure-ownership)。

在首次啟動前或變更環境後：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Console 中的 **Stacks → Diagnose** 也會顯示相同的報告。JSON 輸出包含 `checkedAt`、`durationMs`、`status`、結構化的 `checks` 以及明確的 `deferred` 涵蓋範圍。結束碼 `0` 代表先決條件檢查通過，可能伴隨預計的建立或下載作業；`1` 代表發現阻擋項目；`2` 代表證據不完整或請求失敗。先決條件檢查成功並不保證資料庫遷移或應用程式啟動一定會成功。此指令不會執行任何佈建或遷移。

本機 Docker 檢查包含宣告的容器擁有權、規格變更、健康狀態、映像檔與具名磁碟區可用性、繫結掛載以及主機連接埠衝突。遠端目標主機檢查則明確標示為不完整；`infra inspect` 與 `node check` 可提供互補的證據。專案設定是指常駐程式已載入的設定；編輯專案設定檔後請重新載入。

### 將已停止的堆疊移至已檢閱的節點 {#move-a-stopped-stack}

| 指令 | 建立項目 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在符合資格的建置機器上擷取可攜式部署宣告。 |
| `omnitron stack review-host-bindings <project> <stack>` | 讀取發行版本與接收端主機的公開主機設定及單元摘要。 |
| `omnitron host-config attest <profile>` 與 `omnitron host-config receive <ticket>` | 證明已安裝的私密設定，並授權在 Linux 接收端主機上進行短期被動安裝。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收端的票證安裝已檢閱的主機設定。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用從標準輸入讀取的加鹽指紋，比對錢包檢查已發行的 Monero 主網子位址。 |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 檢閱已停止堆疊的發行版本與接收端主機。將回傳的摘要傳遞給 `--review` 會記錄該配置（確認啟動請使用 `stack confirm-start --journal-run <ids...>`）。 |

配置決策會確定目標位置。啟動後請驗證執行時期健康狀態與應用程式資料。[發行生命週期](./releases.md)

## 應用程式生命週期 {#app-lifecycle}

`omnitron watch` 用於控制單一應用程式的原始碼監看。使用 `omnitron watch status <app>` 可檢視其註冊狀態（存在時會印出 `Source build <state> · attempt <N> · accepted <N|none>`），使用 `omnitron watch suspend <app>` 可在行程執行期間暫停監看，而 `omnitron watch resume <app> <receipt>` 則可恢復該註冊以監看後續變更。

這些指令接受一個 `[app]` 引數。若未指定應用程式，則會對**所有**受管理的應用程式執行操作。

`start`、`stop` 與 `restart` 僅會輸出純文字，且在開始執行動作前就會拒絕 `--json` 與 `OMNITRON_OUTPUT=json`。若要以結構化格式觀察執行後的應用程式狀態，請使用 `omnitron list --json`。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron start [app]` | 透過執行中的守護程序啟動指定名稱的應用程式。全體啟動（fleet-wide start）亦可同時啟動已停止的守護程序。 |
| `omnitron stop [app] [-f]` | 停止選取的應用程式。傳入 `--force` 可要求強制停止。 |
| `omnitron restart [app]` | 停止後重新啟動 |
| `omnitron reload [app]` | 針對指定名稱的 bootstrap 應用程式依序重新載入受監管的子行程，並在首次發生子行程失敗、身分變更或 30 秒健康檢查逾時時停止。傳統（classic）應用程式則會重新啟動。目前的批次指令會觸發完整重新啟動。 |

使用完整的應用程式名稱（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`）可將請求限制於單一行程群組。既有的應用程式會使用其已註冊的啟動定義，包含專案重新載入後亦同。若兩個堆疊共用相同的簡稱，操作人員必須選擇完整名稱。當遺失已註冊的識別代號（handle）時，`start` 與 `restart` 會接受來自相符專案與堆疊的宣告。若指定名稱的啟動無法連線至守護程序，指令會以錯誤結束。使用 `omnitron up` 啟動守護程序時，亦可同時啟動其已設定的堆疊。使用 `omnitron stop all` 可指定所有受管理的應用程式。這些操作皆需要回應正常的守護程序。收到守護程序無法使用（unavailable-daemon）的訊息或連線中斷後，請務必使用 `omnitron list --json` 確認觀測到的應用程式狀態，切勿盲目重試。若要明確關閉守護程序，請使用 `omnitron down`。

指定名稱的 `stop` 僅控制目前的行程群組；它**不會**在已啟用的堆疊中持久化排除該應用程式。後續的堆疊啟動或開機復原仍可能再次啟動該應用程式。請勿將成功的停止回執視為連接埠或工作負載身分將持續保留給替代程式使用的保證。`stack stop` 會為**整個堆疊**記錄持久化意圖；它不能替代在同級應用程式保持運作時排除單一應用程式的機制。[限定範圍的擁有者合約（scoped owner contract）](./backend-handoff.md#owner-compatibility)提供了底層的防護圍欄（fence），但公開的單一應用程式生命週期介面尚未開放此保證。

## 資訊查詢 {#information}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron list`（別名 `ls`） | 每個應用程式佔一列，其後每個拓撲行程各佔一列 |
| `omnitron status` | 守護程序整體概覽（應用程式、執行時間、Leader、基礎設施） |
| `omnitron config [--json]` | 印出解析後的生態系設定 |
| `omnitron init [--force]` | 在目前目錄寫入起始範本。覆寫既有設定需要確認或明確指定 `--force`。 |
| `omnitron init --existing --check` | 預覽既有套件或工作區的框架宣告與設定。 |
| `omnitron init --existing` | 寫入空白的應用程式與堆疊設定以供註冊。 |

使用 Ctrl+C 取消覆寫提示會保留既有設定並以狀態碼 `130` 結束。非互動式覆寫需要加上 `--force`。自 Omnitron 0.4.15 起，`--automation`、`--database` 與 `--service` 可為新的[專案起始範本](./projects.md#choose-a-project)選擇獨立功能。對於既有的工作區，請參閱[註冊逐步指南](./projects.md#bring-an-existing-project)。

**判讀 `omnitron list` 的子項目列。** 每個縮排的資料列代表應用程式行程拓撲中的一個項目，而其中有兩個欄位傳達了單一數字無法表達的資訊。

集區（pool）項目（即宣告 `instances > 1` 的項目）會執行多個行程，且資料列會印出其中一個 PID，因此同時也會印出其即時工作行程（worker）數量：`transform (worker) ×2`。當該數量與拓撲宣告的值發生偏移時，會以黃色顯示為 `×1/2`；`doctor` 也會將相同的偏移回報為一項檢查發現。

當沒有機制統計該列的重啟次數時，`RST` 會顯示 `-` 而非 `0`。監管器（supervisor）只會為每個子行程記錄重啟次數，而集區並非監管器的子行程，因此對於集區列而言，如實的呈現就是未追蹤。若顯示 `0` 會使「從未重啟」與「未計算」看起來完全相同。

`UPTIME` 是該列所印出 PID 對應行程的執行時間——而非整個應用程式的執行時間。在一個已執行一週的應用程式底下，於一小時前重啟的子行程會顯示為一小時。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

此指令使用與 Console **System** 相同的有界收集器（bounded collectors）。指定名稱的節點會透過已驗證的網狀網路（mesh）進行查詢。JSON 輸出包含目標、收集計時、完整性以及完整快照。可檢視 `snapshot.unanswered` 以確認個別收集器的失敗情況。結束代碼 `1` 表示無法取得、過期或部分的讀數，或是主機時鐘超前過多。JSON 中仍會包含所有成功量測的數值。

堆疊啟動也會在 JSON 中公開其結果。`outcome: "confirmed"` 要求堆疊處於執行中、所有回報的應用程式皆在線上，且沒有缺失的基礎設施或節點。部分回應會包含受影響的資源並將結束代碼設為 `1`。傳輸逾時會使結果維持未確認狀態。請先檢視堆疊與部署歷史紀錄，再重新發送請求。

## 監控 {#monitoring}

常駐模式使用獨立的擁有者（owner）與後端守護（backend guardian）服務。關於前置準備、當機復原、系統範圍與擁有者失效邊界，請參閱[後端替換](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

即時追蹤日誌。省略 `[app]` 可讀取守護程序本身的日誌。

| 選項 | 效果 |
| ------ | ------ |
| `-f, --follow` | 串流輸出新產生的日誌項目 |
| `-n, --lines <N>` | 顯示最後 N 筆項目（預設 `50`） |
| `-l, --level <lvl>` | 指定 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 的最低嚴重程度。使用 `unknown` 或應用程式自訂的層級則會進行精確比對。 |
| `-g, --grep <pattern>` | 依訊息正規表示式篩選 |
| `--file` | 從日誌檔案讀取（守護程序離線時自動退回使用） |
| `--status` | 顯示本機擷取、持久化佇列與資料庫提交狀態 |
| `--node <name-or-id>` | 從單一已註冊的遠端節點讀取複寫紀錄；絕不會退回讀取本機檔案 |

進行正式環境診斷時，請使用完整的應用程式識別代號：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 會透過註冊表解析節點名稱或唯一 ID 前綴，並使用與 Console 相同的 `OmnitronLogs.streamLogs` 合約。`--node` 與 `--file` 互斥。若要查詢本機，請省略 `--node`。JSON 輸出會記錄來源與節點；空的結果並不代表沒有發生過請求。

### `omnitron monit` {#omnitron-monit}

互動式終端機儀表板，顯示各行程的即時狀態、CPU、RSS 記憶體與重啟次數。按 `q` 即可離開；此指令不支援 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

來自 `titan-health` 指標的守護程序與應用程式綜合健康報告。省略 `[app]` 可取得完整的守護程序摘要；支援 `--json`，且當整體狀態為降級（degraded）或不健康（unhealthy）時會以非零狀態碼結束。

### `omnitron metrics [app]` {#omnitron-metrics-app}

目前 CPU、記憶體、延遲、RPC 計數器以及指標儲存確認（`storage.status`）的快照。支援 `--json`。

| 選項 | 效果 |
| --- | --- |
| `--local-postgres-waits` | 使用本機控制平面（control-plane）PostgreSQL 設定檔，檢視彙總等待時間、資料表計數器、整個資料庫的 `databaseBytes`、關聯表大小（`metrics_samples`、`logs`、`sync_ingested`）以及 `metrics_samples` 索引大小與掃描次數 |

### `omnitron telemetry reset` {#telemetry-reset}

管理員可在 CLI 或 Console 中分別重設指標與營運日誌。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理員可使用 `--dry-run`（預設行為）預覽所選歷史紀錄的大小。`--scope` 接受 `metrics`、`logs` 或 `both`。`--review` 與 `--receipt` 需要小寫的 v4 UUID，且彼此之間或與 `--dry-run` 均不可同時使用；重複的 `--scope`、`--review` 或 `--receipt` 旗標及多餘的位置引數都會被拒絕。重設操作會永久刪除控制器 PostgreSQL 資料庫（`public.metrics_samples` 及／或 `public.logs`）中所有應用程式的該項歷史紀錄，包含已同步的複本。稽核紀錄、同步回執、日誌檔案、備份與遠端資料庫則會保持完整。重設完成後，佇列中的項目或新產生的項目仍可能出現。

請在兩分鐘內於相同工作階段與範圍下，使用 `--review <uuid>` 進行一次確認。啟動前驗證失敗會回報 `outcome: "not-started"`。若確認回應遺失，CLI 會以狀態碼 `1` 結束並回傳 `{ scope, outcome: "unknown", receiptCommand }`；此時請使用相同範圍搭配 `--receipt <uuid>` 進行查詢，而非重複執行重設。

### `omnitron health-check [app]` {#omnitron-health-check-app}

檢查應用程式回報的健康狀態、宣告的就緒狀態（readiness）以及 HTTP/TCP 可用性。存活的行程或 HTTP 200 回應無法覆蓋失敗的應用程式檢查。若未指定應用程式名稱，則會包含所有本機應用程式與已宣告的堆疊基礎設施。

使用 `omnitron --json health-check [app]` 可取得相同的結構化報告。當任何檢查結果為降級或不健康時，人類可讀模式與 JSON 模式皆會以狀態碼 `1` 結束；JSON 輸出會保留個別檢查項目及其原因。

### `omnitron discover` {#omnitron-discover}

透過 `OmnitronDiscovery.scanAll` 掃描本機 Docker 容器與已註冊的 SSH 主機，以找出尚未被註冊表追蹤的 Omnitron 受管行程與容器。在納管既有的服務叢集時相當實用。

## 擴展 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

調整執行中 bootstrap 應用程式內單一已宣告行程集區的大小。必須指定行程名稱；傳統（classic）應用程式與單例（singleton）行程無法調整大小。數量必須為正的安全整數（safe integer）。固定大小集區接受 `1` 至其已設定的 `maxInstances`（若未設定最大值，則為宣告的大小）。自動集區會保留其宣告的初始大小作為最小值，並使用其設定的最大值；若未設定最大值，則為初始大小的四倍。

這會變更執行時期的成員數量，直到重啟為止。此操作不會改寫應用程式設定；重啟後將恢復為宣告的大小，且自動擴展機制仍保持啟用。結果會回報所選集區的觀測數量。針對代理程式（agent），`omnitron --json scale <app> <count> --process <name>` 會回傳請求內容、觀測結果與 `lifetime: "until-restart"`。若已派送的請求逾時或結果未知，請先檢視該集區再重試。

擁有者必須宣告支援 `processPoolResize@1`。較舊版本的擁有者會拒絕此請求且不變更應用程式。僅更新後端並不會為執行中的擁有者新增此功能。

## 診斷 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

對整個安裝環境執行一次全面掃描，回報發現的問題、用以識別問題的證據，以及對應的修復指令。

此指令會直接讀取資料庫，而非透過常駐程式（daemon），因為即使資料庫結構定義（schema）遺失，常駐程式仍然能夠正常回應 RPC 請求。

**檢查範圍。** 每項檢查結果的 `id` 都會以其所屬領域作為前綴，因此下表即為輸出中所使用的領域清單：

| 領域 | 檢查內容 |
| ---- | ---------------- |
| `daemon` | 是否回應、回應速度、近期是否重啟，以及是否正在彙總指標 |
| `app` | 受管理的應用程式及其子程序，以及它們宣告的連接埠與實際回應的連接埠是否一致 |
| `disk` | 執行個體檔案系統的可用空間，以及 Linux RAID 或 NVMe 的健康狀態。[檢查儲存警示](./diagnostics.md#host-storage-health)。 |
| `infra` | 基礎設施容器、其原生探針（probe）的新鮮度（`infra.health-probe`）、儲存／MinIO 容量餘裕與工作原則涵蓋率（`infra.minio-capacity`、`infra.storage-reserve`、`infra.storage-job`、`infra.volume-capacity`、`infra.volume-comparison`）、已發佈的連接埠，以及已與堆疊分離的容器 |
| `db` | 連線可達性、常駐程式所需的資料表、待執行的遷移（migration），以及 `public.logs` 與 `public.metrics_samples` 的資料表大小與膨脹程度（包含最舊資料列時間，以及使用 `omnitron telemetry reset --scope <metrics\|logs> --dry-run` 進行預覽的指引） |
| `build` | 比其建置輸出更新的原始碼、從未建置過的原始碼，以及比其正在執行的建置版本更舊的常駐程式 |
| `webapp` | 控制台（console）是否正在提供服務，以及其代理伺服器（proxy）是否能連通至常駐程式 |
| `logs` | 是否有單一訊息主導當日的錯誤；當沒有單一訊息主導時，是否出現大量重複訊息；是否有日誌行被重複儲存兩次；是否有操作正在進行無限制的重試 |
| `alerts` | 運算式永遠無法觸發的已啟用警示規則 |
| `metrics` | 是否有任何 CPU 或記憶體讀數傳入 |
| `project` | 每個已註冊專案的設定，直接從檔案讀取而非向常駐程式查詢 |
| `auth` | 哪些 RPC 方法不需憑證即可回應，以及常駐程式是否可從此主機外部連入 |
| `doctor` | 本身執行失敗的檢查項目，確保檢查缺口永遠不會被靜默略過 |

| 選項 | 效果 |
| ------ | ------ |
| `--json` | 以機器可讀格式輸出（見下文） |
| `--volumes-only` | 依需求檢查已掛載的磁碟區（依 socket 指紋、裝置與檔案系統 ID 分組，偵測 `capacityVaries`） |
| `--compare-volumes <file>` | 將目前觀察到的已掛載磁碟區狀態與已儲存的 `--volumes-only` JSON 快照進行比較 |
| `--storage-job <file>` | 針對 `OmnitronInfra.observeStorage()` 檢查本機的 `StorageJobPolicy` JSON（`<= 128 KiB`、由呼叫端擁有、無連結／群組／全域寫入權限；與 `--compare-volumes` 互斥），且不保留空間或驗證寫入（涵蓋率不完整時會回報 `data.jobCoverage`、`writeVerified: false` 與 `infra.storage-job` 發現項目） |

當任何檢查結果的嚴重程度為 `error` 時，結束代碼（exit code）為 `1`，因此可直接作為 CI 閘道（CI gate）使用。

**「未發現問題」的真正含義。** 無法執行的檢查項目會與「已執行且未發現問題」的項目分開回報：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

無法連線的資料庫會連帶導致五項檢查無法進行，而無回應的常駐程式則會導致七項檢查失敗。若沒有該區段，靜默略過的檢查缺口與完全健康的檢查結果會印出完全相同的輸出，進而將維運人員引導至截然相反的方向。

在 `--json` 輸出中，這個區別由兩個欄位表示：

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

`ok` 代表「未發現任何問題」；`complete` 代表「已檢查所有項目」。若 CI 閘道只讀取 `ok`，將無法區分健康的安裝環境與未完成檢查的安裝環境。

檢查結果帶有穩定的 `id` — 例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 項目會列出該檢查原本應回報的 `id`，或在單一檢查對應多個結果時標示為 `prefix.*`。

`project.config-unloadable` 特別值得事先了解：常駐程式在遇到無法載入的設定時會拒絕啟動，而不是在沒有任何應用程式的狀態下啟動，因此這項結果所提示的，正是您若在該專案目錄中執行 `omnitron up` 時將會遇到的失敗原因。該檢查會直接讀取檔案而非向常駐程式詢問，因為常駐程式所保存的是數小時前載入的設定，無法得知該檔案之後是否已被修改。

### `omnitron storage roots` {#omnitron-storage-roots}

預覽或儲存執行個體本機的檔案系統識別資訊（`device` + `inode`），用於選用的控制器儲存批次保留（可透過 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 與 `OMNITRON_STORAGE_SCRATCH_ROOT` 設定初始值）：

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

加上 `--native` 可直接針對原生本機主機進行操作。在已設定虛擬根目錄的受管主常駐程式（managed master daemon）上，這些根目錄也會啟用[控制器指標保留空間保護](./observability.md#virtual-host-reserve-protection)。另請參閱[儲存根目錄與批次保留](./infrastructure.md#storage-roots-and-batch-reservations)。

### `omnitron inspect <app>` {#omnitron-inspect-app}

針對單一應用程式進行深度診斷 — 包含公開的服務、記憶體分佈明細與待處理請求。

| 選項 | 效果 |
| ------ | ------ |
| `--graph` | 改為呈現即時的 DI 相依性圖表，而非記憶體與服務資訊 |
| `--format <mermaid|dot|json>` | 圖表格式（預設為 `mermaid`） |
| `--focus <token>` | 將圖表限制為單一 token 及其閉包（closure） |
| `--direction <ancestors|descendants|both>` | 閉包方向（預設為 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在受管理的應用程式上呼叫 RPC 方法：

```bash
omnitron exec api users findById u_42
```

參數若看起來像 JSON 則會被解析為 JSON，否則視為字串。

### `omnitron env <app>` {#omnitron-env-app}

顯示應用程式經解析後的環境變數（合併專案、堆疊與個別應用程式的覆寫設定後），預設會遮蔽機密值（secret values）。支援 `--json`。

| 選項 | 效果 |
| --- | --- |
| `--reveal` | 以明文顯示機密值（僅限 `admin`；會呼叫 `OmnitronDaemon.revealEnv` 並於稽核軌跡中寫入一筆紀錄） |

## 遠端常駐程式 {#remote-daemons}

對本機與遠端節點使用相同的[角色與程序檢查](#check-a-running-node)。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 註冊一個遠端節點（預設連接埠為 `9700`） |
| `omnitron remote remove <alias>` | 取消註冊 |
| `omnitron remote list` | 列出已註冊的遠端節點 |
| `omnitron remote status <alias\|uuid> [--health]` | 依別名或精確的已註冊節點 UUID 檢查執行中的角色、擁有者觀測結果與應用程式程序（傳入 `--health` 可一併取得目前的常駐程式／應用程式健康狀態及受限的失敗代碼） |

## 機群操作 {#fleet-operations}

跨所有遠端節點（以及本機常駐程式）進行彙總操作。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron fleet status` | 整個機群的狀態 |
| `omnitron fleet health` | 整個機群的健康狀態 |
| `omnitron fleet metrics` | 整個機群的彙總指標 |
| `omnitron fleet list` | 列出機群成員，包含心跳（heartbeat）新鮮度與啟用中的配置保留（placement-hold）修訂版本 |
| `omnitron fleet drain <member-id> [--apply]` | 預覽（預設）或為精確端點設定配置保留；執行中的程序會維持運作 |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | 當成員具有新鮮心跳（`<= 30s`）且修訂版本相符時，預覽或清除配置保留 |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | 預覽或清除離線成員上的配置保留，並將其標記為離線（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | 依據固定的請求與收據位元組，驗證先前發佈的本機靜態資產集區 |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | 在不停止工作負載的情況下，觀測直接 Linux 系統轉換與已儲存的回滾開機預覽 |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | 驅動或檢查 Linux 系統轉換（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`observe-external`、`status`）；`observe-external` 需要來自主機已接受之 `runtime update status --journal` 收據摘要的 `--review <sha256>`，以便在尚未嘗試的 schema-5 計畫上協調獨立完成的直接安裝 |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | 在不啟動替換的情況下，透過經獨立驗證的操作員封存未確認的直接 Linux 準備作業 |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | 使用已安裝的獨立檢查員完成或檢查未解決的被動接收端安裝 |
| `omnitron fleet rollout user-enrollment <file>` | 在建構 `userDeploymentPolicy` 之前，以唯讀方式檢查已登錄的 Linux 使用者管理員 |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | 放置或檢查已審查的 Linux 使用者管理員操作員封存檔，但不予以啟用 |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | 觀測已註冊的 Linux 使用者管理員並傳回計畫以供獨立核准 |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | 將已審查的使用者管理員計畫傳遞給其已註冊的接收端，但不予以套用 |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | 執行一次（`execute`）或觀測（`observe`）已核准的精確使用者管理員指令 |

針對已註冊的 Linux 系統，請遵循[傳遞與轉換](./cluster.md#linux-system-delivery)。
關於應用程式資產，請參閱[閘道器暫存與發佈](./releases.md#prepare-gateway)。

## 叢集（領導者選舉） {#cluster-leader-election}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron cluster status` | 已確認的授權狀態、原因、租約（lease）新鮮度、時期（epoch）與受接收端隔離的操作。支援 `--json` |
| `omnitron cluster step-down` | 以管理員身分釋放目前的租約 |

叢集操作需要在常駐程式設定中啟用 `cluster.enabled: true`。

## 密鑰（靜態加密） {#secrets-encrypted-at-rest}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron secret set <key>` | 透過隱藏的終端機輸入或 stdin 儲存密鑰 |
| `omnitron secret set <key> --stdin` | 用於自動化的明確 stdin 輸入 |
| `omnitron secret get <key>` | 讀取已解密的密鑰 |
| `omnitron secret list` | 列出所有金鑰（隱藏值） |
| `omnitron secret delete <key>` | 刪除密鑰 |
| `omnitron secret sync-probe-netrc <name> --key <key>` | 從單一保存庫 JSON 密鑰 `{ "user", "password" }` 原子化具體化或輪替 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（`0700` 目錄內的 `0600` 檔案），用於[受限的 JSON-RPC 健康檢查](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` 會連線至已選取的啟用中本機控制器、執行一次保存庫讀取、驗證 `<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）與可列印的 ASCII 憑證權杖（拒絕 `user` 中的 `"`、`#`、`\` 與 `:`）、透過權限為 `0700` 的 `.{name}.pending` 暫存目錄序列化並行寫入者、對檔案與父目錄執行 `fsync`，並以原子化方式將 `health.netrc` 重新命名至目標位置。它會拒絕符號連結、硬連結、未受管理的檔案、錯誤的權限模式／UID 或大小超過 4096 位元組的檔案；中斷的寫入者會留下 `.{name}.pending` 並封鎖新的同步，直到維運人員確認程序已結束並清除暫存目錄為止。請將父目錄以唯讀方式掛載到容器中，而非直接繫結該檔案。

常駐程式會將加密信封儲存在其 SQLite 狀態儲存區中；先前的 `~/.omnitron/secrets.enc` 為舊版移轉來源。執行中的常駐程式擁有保存庫的寫入權。被拒絕的 RPC 寫入絕不會回退改動其檔案。

省略值即可在終端機中以無回顯方式輸入，或透過 stdin 從安全來源提供。輸入上限為 64 KiB；結尾的一個 LF 或 CRLF 會被移除。空輸入以及位置參數與 `--stdin` 來源衝突的情況會被拒絕。位置值仍維持相容，但會發出警告，因為 Shell 歷史紀錄與處理程序引數可能會暴露這些值。`secret get` 會刻意印出該值；請僅在確實需要該輸出時使用。

請將參照保留在專案組態中，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。參照會限制哪個應用程式可接收該值。請勿將憑證放入原始碼檔案、前端套件或指令引數中。靜態加密並不能免除保護保存庫密碼片語、狀態備份與主機帳號的需求。

遠端部署會透過 Xec 的 SSH stdin 通道傳送已解析的組態與移轉環境，而非將憑證內嵌於指令引數中。既有的部署租約仍會對這些操作進行隔離保護。節點組態會具體化為私人檔案（0600），使應用程式能獨立於控制器重啟；該主機的管理員可以讀取這些檔案。移轉輸出會使用通用的診斷遮罩器，但應用程式本身仍須避免印出密鑰值。失敗或中斷的移轉不會自動重試：請先檢查其帳本，再決定是否重新執行。

## 部署 {#deployment}

### 專案部署 — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` 會執行已註冊的單一步驟部署管線（依據 `OMNITRON_DEPLOYMENT_TARGET` 進行檢查 — 請參閱[驗證部署收據](./releases.md#deployment-target)），或原生的已審核不可變發行版本替換：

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

您也可以直接透過 `omnitron stack start <project> <stack> --release <id>` 部署或復原已建置的發行版本。回復至先前版本會使用相同的已審核工作流程並搭配先前的 ID。針對本機堆疊，請參閱[釘選本機堆疊](./releases.md#pin-a-local-stack)。

`omnitron deploy app` 與 `omnitron rollback` 為保留的拒絕指令：它們會在不更動應用程式的情況下以非零狀態結束，因為其先前的單一應用程式路徑既無法安裝指定版本，也無法還原較早的產物。對應的 RPC 變更同樣會在任何資料庫或處理程序變更之前予以拒絕。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

建置應用程式產物，但不進行配送或啟動。若要建置包含原始碼提交、資訊清單與閘門的發行版本，請使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

顯示這台機器上每個 Tor 容器的 Tor 隱藏服務 onion 位址，或縮小範圍至單一 `[project]` 與 `[stack]`。支援全域 `--json` 選項。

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
| `omnitron infra down` | 移除目前獨立組態所擁有的容器並保留其磁碟區。舊版 `--volumes` 選項會被拒絕。 |
| `omnitron infra status [--stack <project>/<stack>]`（別名 `infra ps`） | 檢查此主機，或解析已註冊的堆疊並顯示其本機容器或遠端各節點觀測狀態。[讀取清冊](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 檢視單一或所有基礎架構服務的日誌 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 開啟本機堆疊的 PostgreSQL Shell 或執行單次 SQL。此指令會傳回用戶端的結束狀態碼。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 開啟本機堆疊的 Redis Shell 或在所選資料庫中執行 Redis 指令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 搭配 `--stack` 時，透過已註冊的堆疊擁有者（`OmnitronProject`）審核（`--dry-run`）、執行（在使用 `--keep-infrastructure` 停止應用程式後搭配 `--review` + `--request-id`）或檢查（`--status`）移轉；加上 `--release <id> --ledger <file>` 可用於搭配各程式帳本的已準備本機發行版本移轉。在獨立生態系統中未指定 `--stack` 時，會依相依性順序執行工作區的 `pnpm run migrate` 腳本。請參閱[資料庫移轉](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用現有磁碟區重新建立所擁有的容器。 |

直接變更基礎架構需要獨立安裝環境。對於宣告具名堆疊的專案，請使用專案與堆疊生命週期來佈建或移除容器。已加入的節點需要透過叢集生命週期通訊協定進行准入。直接容器操作會在移除前驗證擁有權並使用觀測到的 Docker ID。

## 管線（Xec 自動化） {#pipelines-xec-automation}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | 離線驗證 JSON 定義及其相依性圖表 |
| `omnitron pipeline list` | 列出所有管線 |
| `omnitron pipeline show <id>` | 檢查單一定義及其目前修訂版 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 建立 JSON 定義，或在不覆寫並行編輯的情況下替換其已審核修訂版 |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 持久化穩定的已審核請求而不執行它 |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 認領並啟動一次已準備的請求 |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 從已審核的檢查點繼續執行，而不重播已完成的工作 |
| `omnitron pipeline reconcile <runId>` | 檢查遠端啟動收據而不派送新工作 |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 讀取目前修訂版並提交執行 |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | 檢查步驟、嘗試次數、狀態、保留的輸出以及選用的 Shell 收據驗證 |
| `omnitron pipeline cancel <runId>` | 請求取消並等待所擁有的執行作業結束 |

所有管線 RPC 方法均需要 `admin` 權限。參數僅作為資料處理，而非原始碼替換。失敗、已取消與中斷的執行會產生非零的狀態指令結束代碼。有關定義、限制與復原行為，請參閱 [Xec 自動化](./automation.md)。

## 備份 {#backups}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron backup create [database]` | 備份單一資料庫；若未傳入引數，則備份此本機上所有已佈建堆疊的資料庫 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 擷取單一儲存貯體目前的物件內容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 擷取單一堆疊的洋蔥身分（onion identity） |
| `omnitron backup full` | 走訪此主機上的堆疊資料庫、已宣告的 MinIO 儲存貯體、Tor 金鑰與守護行程狀態 |
| `omnitron backup list` | 列出備份及其 ID、堆疊、目標與儲存貯體 |
| `omnitron backup restore <id>` | 還原至記錄的原始位置 |
| `omnitron backup schedule <target> <cron>` | 排程單一資料庫、`all` 資料庫或執行一次 `full` 輪次 |
| `omnitron backup schedules` | 顯示已設定的排程、最新執行結果與下次執行時間 |
| `omnitron backup unschedule <target>` | 移除排程 |

若要從定期的 `all` 或 `full` 輪次中省略單一本機資料庫，請在擁有該排程的守護行程上設定[排程資料庫排除項目](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 會標示僅供手動備份的資料庫。其 JSON 輸出包含已載入的 `scheduledDatabaseExclusions` 以及每個輪次的 `excludedDatabases`。手動執行 `omnitron backup create catalog/dev/cache` 仍會擷取所選資料庫。

進行資源備份時，請明確指定專案與堆疊。當應用程式寫入端停止時所保留的基礎設施仍可定址。守護行程會驗證容器擁有權並使用其不可變的 ID。封存索引會記錄專案、堆疊與儲存貯體；若原始位置無法使用，還原作業會直接拒絕，而不會改選其他堆疊。不含原始中繼資料的舊版封存檔則需要本機剛好只有一個符合條件的目標。舊版物件封存檔會參照 `storage` 儲存貯體。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

建立與還原操作需要管理員權限。CLI 與 Console 用戶端共用 `OmnitronBackups` Netron 合約；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 輪次會獨立回報每個目標，包含未宣告的儲存貯體清冊與失敗項目。其涵蓋範圍為接收請求的守護行程上已佈建的資源；它不會自動聯繫遠端守護行程。MinIO 儲存貯體清冊來自堆疊所宣告的 `buckets`。明確的產物擷取（artifact capture）可指定同一已佈建服務上的其他儲存貯體。

物件內容會透過共用的備份管線以受限並行數進行串流傳輸。每次作業都擁有私密的憑證目錄；憑證不會出現在主機指令引數中。只有在傳輸與封存驗證完成後，才會發佈快照。複製期間若清冊發生變更、出現不支援的物件名稱，或在可攜式檔案系統上發生命名衝突，都會導致明確失敗。

這些物件封存檔僅保留目前的位元組內容，不包含 S3 版本歷史記錄、原則、物件中繼資料或標籤。完整掃描並非跨服務的不可分割快照。當需要應用程式層級的一致性時，請先靜止寫入端。還原作業會覆寫已封存的鍵，保留其他鍵不變，且目標儲存貯體必須已存在。若還原過程中斷，請在恢復寫入端之前先協調目的地狀態。

資料庫傾印使用私密暫存檔案，並為本機處理程序、壓縮、檔案寫入與發佈套用單一截止期限。每次傾印或還原的預設資料庫傳輸時間預算為 30 分鐘。請依[資料庫備份原則](./configuration.md#database-backup-policy)所述，在各守護行程上進行設定。目的地檔案會以獨佔方式建立；絕不會覆寫既有檔案。在確認發佈成功之前，會先將檔案內容與其所在目錄同步寫入磁碟。若無法確認發佈或建立索引是否成功，系統會保留完整的目的地檔案，並在錯誤訊息中指出該檔案及不確定狀態。請先檢視該路徑與備份索引，再重複執行操作。

歷史 `.meta.json` 記錄僅會在 SQLite 索引持久確認相同的身分與中繼資料後才會被移除。若發生資料庫錯誤、記錄衝突或檔案移除失敗，系統會保留來源檔案以供日後重試。這能保護索引完整性，但不會驗證封存檔是否能成功還原其應用程式資料。

失敗的請求、部分擷取以及空的擷取輪次都會傳回非零的 CLI 結束狀態。還原與排程變更操作需要明確的正面確認。讀取指令會區分「缺少診斷資料」與「空索引」，且在沒有任何備份或排程時仍會顯示未涵蓋的堆疊。先前失敗的排程輪次在原本成功的狀態查詢中仍會保留為警告。

`omnitron backup schedules` 會在排程與其最後執行結果旁，一併回報實際生效的資料庫傳輸時間預算與 `databaseFreshness`（`source: 'postgres-index'`，將清冊中的本機 PostgreSQL 資料庫劃分為 `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed`，外加 `unreachableStacks` 與 `inventoryIncomplete`，這些欄位亦包含於 `omnitron backup list` 中）；`--json` 會傳回相同的診斷資料。時間預算逾期一律視為失敗的作業，絕不會視為成功的部分備份。PostgreSQL 還原會忽略個人的 `psql` 啟動檔案，並在遇到第一個 SQL 錯誤時停止。無論是 SQL 錯誤或逾時，都不會回復已套用至目標的陳述式：還原並非單一交易。請保持寫入端停止並檢視目的地，再決定是否重新還原或改用其他復原方式。

本機 Docker 用戶端結束並不能證明其容器內指令已停止。管線會回報未解決的清理狀態，而不會直接宣稱已終止。資料庫時間預算適用於此守護行程上的每次 PostgreSQL 傾印或還原；S3 傳輸與 Tor 封存各有獨立限制。目前尚未實作個別資料庫覆寫與經過驗證的容器內 exec 終止機制。

### 檢視並協調單一作業 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起提供。** 這些指令公開了既有的 `OmnitronBackups` 作業合約。它們使用與控制器相同的收據；不存在獨立的 CLI 工作登錄表。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 會列出尚未完成的備份與還原嘗試。若提供完整 UUID，則會讀取該次嘗試，包含其終端狀態歷史記錄。檢視作業為唯讀。取消與協調需要管理員權限以及先前檢視時取得的確切修訂版本。若修訂版本已過期，操作會直接失敗，而不會擷取較新版本並重複該動作。

`reconcile` 會觀察同一個執行流程；它絕不會重複傾印或還原。`cancel` 會要求擁有者停止該次嘗試，並等待其受限時間內的確認結果。成功的協調仍可能傳回**失敗**的備份：這表示已確認其執行已停止，而非表示已建立封存檔。未完成或未知的結果會傳回非零結束代碼與 `BACKUP_OUTCOME_UNCONFIRMED`，並在 JSON 錯誤中包含完整收據。未經審核的嘗試會保留其資源鎖定。當容器建立未獲確認時，兩個指令都不會升格不完整的封存檔，也不會虛構容器 ID。

在以 `982499fb` 建置的後端中，逾時的資料庫傳輸會帶有 `BACKUP_DEADLINE_EXCEEDED` 代碼。採取行動前請先讀取其 `state`。`failed` 收據確認執行已結束。`unknown` 收據表示已超過截止期限，且該次執行仍需協調。作業 UUID 會將收據連結至包含傳輸階段與封存位元組數的守護行程診斷資訊。在較早的建置版本上，當收據僅回報 `BACKUP_FAILED` 時，請查詢對應的排程輪次或守護行程錯誤記錄。

### 審核未知的備份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起提供。** 當執行器協調無法確定資料庫備份的結果時，管理員可使用 `omnitron backup acknowledge` 來允許執行新的備份，而不必斷言舊的備份已成功、失敗或停止：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

該指令會在原始收據中記錄經過驗證的執行者、原因、時間戳記與已審核的修訂版本。其狀態仍維持 `unknown`；沒有任何完成證據或經過認證的封存檔。現有的封存檔與未解決的暫存檔案會保持原狀。舊的作業 ID 無法再次執行。**新的**備份 ID 可以取得該資料庫的鎖定，而在原生協調確認舊的執行已停止或不存在之前，對該資源的還原及其他影響性操作仍會被封鎖。當控制器仍擁有該次嘗試或正在準備執行時期交接時，會拒絕審核請求。`backup operations` 仍會持續顯示已審核的未知嘗試。

結束狀態為零僅確認審核結果已提交。若回應過程中斷，請檢視原始收據，而不要使用較新的修訂版本重複提交決定。取消與協調仍保有各自的結果檢查機制。

對於早於此 RPC 版本的控制器，`--offline` 會使用相同的作業日誌。它要求所有受管理服務皆已透過正常生命週期停止、所記錄擁有者的正常關機與原生處理程序證據，以及支援備份審核的選定執行時期。該指令本身**不會**停止服務。採用此路徑前，請先準備好維護時段與回復方案；在支援此功能的控制器上，正常的線上指令並不需要停機。

一旦記錄了審核，執行時期選擇、後端替換與復原作業便會拒絕無法保留其歷史記錄與還原限制的控制器。即使應用程式發行版本或執行擁有者退回先前版本，回復仍必須保留相容的後端。這是一項准入決定，而非對遺失執行收據的修復。

排程會在守護行程重新啟動後持續保留；在守護行程停機期間不會執行。進行中的擷取、還原與排程保留作業會阻擋後端交接。交接準備作業會暫停排程准入，而若交接中止，則會重新啟用已持久化的排程。

Omnitron 0.4.9 亦對明確的 `OmnitronBackups.deleteBackup` 作業加上隔離防護。封存檔移除為非同步作業，因此刪除大型檔案不會中斷 RPC 或活動訊號。單一封存檔的還原與刪除會循序執行；彼此獨立的封存檔仍維持獨立。只有在檔案與索引項目皆移除後，刪除作業才會獲得確認。若發生失敗，請先檢視回報的 ID 再行重試：檔案可能已不存在，而索引仍保留未完成的清理狀態。列表指令絕不會隱含完成該次刪除。

## Kubernetes {#kubernetes}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 調整部署的副本數量 |

## 節點（基礎設施機器） {#nodes-infrastructure-machines}

註冊用於叢集（fleet）維運與遠端部署的實體／虛擬機器。與 `remote daemons` 不同——節點是 SSH 目標，不一定會執行常駐程式。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron node list`（別名 `ls`） | 已註冊的節點及最後觀察到的連線狀態。`--json` 會在 `data.nodes` 中回傳完整 ID。 |
| `omnitron node add ...` | 註冊節點（請參閱下方旗標） |
| `omnitron node update <id> ...` | 更新節點 |
| `omnitron node remove <id>`（別名 `rm`） | 移除節點 |
| `omnitron node check [id]` | 連線檢查（若省略則檢查所有節點） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 金鑰 |
| `omnitron node reconcile <node>` | 檢查歷史未驗證指標；僅限管理員 |
| `omnitron node alert-drill <node> [--reconnect]` | 從一個已納管的工作節點排入佇列並驗證[標記的測試事件](./observability.md#alert-drill)。需要管理員權限。 |

使用 `omnitron --json node list` 進行叢集自動化。每個節點皆包含其完整 ID、端點、執行時期、標籤以及最近一次的狀態。狀態為 null 表示控制器尚未取得任何觀測結果。相同的指令也適用於較舊版本的控制器。

解讀原始節點檢查結果的瀏覽器與 CLI 工具，可以從 `@omnitron-dev/omnitron/node-check` 匯入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck`／`OmnitronFinding` 型別。它會將每項觀測結果分類為 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，因此 SSH 逾時或格式錯誤的輸出絕不會被誤判為 `not-installed` 或 `not-running`。

針對 SSH 金鑰驗證，節點登錄庫會保存檔案參照或加密的私鑰。讀取或編輯節點時，內嵌金鑰會顯示 **Keep stored key**。變更節點的主機、連接埠或 SSH 帳號時，必須明確選擇憑證。現有的內嵌金鑰會在啟動期間移至保存庫（vault）。若保存庫無法使用，系統會保留原始憑證以便復原，且控制器會回報待處理的遷移作業。

除非提供 `--restore`，否則 `node reconcile` 為唯讀操作。它會使用原始時間戳記、數值與正規化標籤，將保留的來源樣本與 PostgreSQL 進行比對。符合的樣本會被重複使用；遺漏的樣本則會透過 Titan 的永續性儲存交易進行還原。來源端僅在該筆提交完成後才會接受證明。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 預設為 `1`，可接受 `1..2000`；每一頁最多包含 256 筆項目及 2 MiB 資料。JSON 輸出包含計數、未解析的來源列以及一個 `continuation` 物件。可使用 `--after`、`--through` 與 `--epoch` 接續其 `after`、`through` 與 `epoch`。若確認（acknowledgement）失敗，請使用相同的游標重試。重複執行已完成的修復作業不會產生新的樣本。

來源端必須支援對帳通訊協定。沒有未驗證項目的舊版節點會以無操作（no-op）回應。對於有缺漏的舊版節點，請準備相容的更新或經過審查的維護工作程序；該指令不會暗中執行 SSH 程式碼。請參閱[歷史對帳](./cluster.md#reconcile-historical-metric-receipts)。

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

使用 `--ssh-secret-stdin` 時，互動式終端機會顯示遮罩提示：按 **Enter** 送出密碼或金鑰密碼片語，按 **Ctrl+C** 則取消且不變更節點。管線會讀取直到 EOF；會移除最後一個 LF/CRLF，同時保留空白字元。輸入限制為 64 KiB。密鑰絕不會作為命令列引數傳遞。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

執行 `node update` 時，除非 `--ssh-auth` 明確變更驗證方式，否則該密鑰會套用於節點已註冊的驗證方式。因此，既有的金鑰驗證節點只需接收金鑰密碼片語，無需重複指定 `--ssh-auth key`。

## Web 應用程式（Console UI） {#webapp-console-ui}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron webapp build` | 建置 React + Vite 套件 |
| `omnitron webapp start [-f]` | 啟動 Console 並啟用自動啟動；`-f, --force` 會明確取代此執行個體所擁有的容器 |
| `omnitron webapp stop` | 停止此執行個體的 Console 並停用自動啟動 |
| `omnitron webapp status` | 讀取容器的狀態與發佈位址 |
| `omnitron webapp open` | 開啟 Console，必要時會暫時啟動它而不變更自動啟動設定 |

Omnitron 0.4.13 為 CLI 與常駐程式提供單一的 Console 生命週期。啟動時會使用運作中常駐程式的本機管理員 socket 及其設定的連接埠與發佈原則。狀態查詢與停止作業會獨立檢查 Docker，因此後端失敗並不會妨礙停止其 Console。進行中的已審查執行時期更新會保留 Console 變更，直到其收據進入終止狀態為止。這些本機生命週期操作會使用原生的 macOS／Linux 鎖定機制。

這五個指令皆支援全域 `--json`。建置輸出包含 `distPath` 與 `durationMs`；建置器子程序的輸出也會一併擷取。啟動會回報觀察到的 `running`、`healthy`、`port`、`url` 與 `autoStart`；停止則會回報 `stopped` 與 `autoStart`。`autoStart` 為 null 表示沒有可更新的已儲存常駐程式設定。開啟操作會等待系統瀏覽器啟動程式，並回報 `browserOpened` 以及是否先啟動了 Console。

生命週期錯誤會區分 `outcome: "not-started"`（例如找不到常駐程式）、`"unknown"`（容器操作失敗且可能已造成部分變更），以及 `"applied"`（Console 操作已完成，但後續步驟——例如開啟系統瀏覽器——失敗）。`"applied"` 的結果並非復原（rollback）。重試前請先檢查 `omnitron --json webapp status`。


## 知識庫（MCP） {#knowledge-base-mcp}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron kb mcp` | 為 AI 助理啟動 MCP stdio 伺服器 |
| `omnitron kb index [--full]` | 重建知識庫索引（在 `v0.4.48` 中剖析器接受 `--watch`，但只會執行一次性的索引重建後即結束） |
| `omnitron kb status` | 知識庫（KB）索引健康狀態與統計資訊 |
| `omnitron kb query <question>` | 針對知識庫（KB）測試查詢 |

## 結束代碼 {#exit-codes}

| 代碼 | 意義 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般失敗（無法連線至常駐程式、授權／RPC 錯誤、設定錯誤、閘門檢查失敗或阻斷項目） |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`、`migrate verify` 總和檢查碼不符、`cluster status` 上找不到 `OmnitronCluster`，或 `stack diagnose`／`release status` 證據不完整 |
| `130` | 遭 `Ctrl+C`（`SIGINT`）中斷 |

搭配 `--json` 輸出，這已足以驅動任何 CI 或代理程式（agent）管線。

## 使用技巧 {#tips}

- **`omnitron --json status | jq ...`** — 透過管線傳給 jq，即可進行任何可腳本化的檢查。
- **`omnitron logs my-app -f --grep error`** — 針對高頻率出現的模式縮小追蹤範圍。
- **`omnitron exec my-app users findById '"u_42"'`** — 請注意引數使用了帶引號的 JSON 字串。
- **在執行 `up` 前先執行 `omnitron status`** — 檢查目前已在執行的項目，可避免不小心重複啟動。
- **`omnitron --json`** 用於代理程式工作流程 — 切勿剖析樣式化輸出；該格式並不穩定。

## 發佈版本 {#releases}

`omnitron release` 會從專案與執行時期提交（commit）建置並驗證產物（artifact）。有關建置、認證（attestation）、產物儲存庫傳輸與保留指令，請參閱[發佈與驗證](./releases.md)。

使用 `omnitron release status <project>` 可在各堆疊上次記錄的部署旁邊，檢視目前的堆疊狀態、節點可達性與應用程式數量。`--json` 帶有相同的證據。結束代碼 `2` 表示回應不完整，包含未回報目前發佈版本識別碼的情況；切勿將其視為「尚未部署任何項目」。`release list` 與 `show` 描述的是控制器產物與稽核歷史記錄，而非宣稱這些產物目前正在執行中。

`omnitron release status <project> --inspect-installed` 會新增一項明確的唯讀檢查，檢視每個堆疊保留的封存檔、啟動程式（bootstrap）與回報的框架建置版本。此操作不會重新啟動應用程式，也不會變更其啟動證據。封存檔的 SHA-256 與位元組數會識別每個符合的目錄發佈版本；任何修改、模糊的比對結果與無法使用的節點後端皆會保持可見。JSON 會將這些結果保留在 `installed` 中，與已驗證的啟動收據及稽核歷史記錄分開存放。相符的啟動程式僅為部分檢查，並非所有已安裝或已載入程式碼的證明。此操作開放檢視者（viewer）使用，並受限於節點、封存檔與時間限制。

## 其他維運指令 {#additional-operational-commands}

| 指令 | 行為與重要選項 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在遠端堆疊上執行專案的帳號工具。`--username` 會建立帳號並將產生的密碼儲存在保險庫中；`--show` 與 `--census` 用於檢視帳號。`--remove` 需要指定帳號 ID。由專案提供其角色模型與工具實作。 |
| `omnitron stack maintenance <project> <stack> [action]` | 預設直接查詢閘道維護鎖定（不讀取容器環境變數，並區分傳輸、資料通道、指令與 JSON 錯誤）。`on --minutes 15` 設定有時間限制的鎖定，而 `off` 則予以解除（區分已停止的閘道與失敗的容器檢查）。傳入 `--user-hold <hex>` 搭配 `--json`（禁止使用 `--minutes`，且嚴格釘選至該堆疊所選的遠端版本及已註冊的接收端），以執行經審查的使用者配對維護動作 `review`、`hold`、`verify` 與 `release`。 |
| `omnitron remote restart <alias> <app>` | 在已註冊的遠端常駐程式上重新啟動指定的應用程式。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器帳號下納入已封裝（sealed）的 Linux 建置產物。相同的匯入會重複使用不可變的目錄項目。 |
| `omnitron fleet rollout builds` | 列出目錄的 commit、架構、Node 版本與摘要。支援 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 儲存批次並開始資格驗證（qualification）。`--stage` 會分發相符的目錄建置產物。`--apply` 會在所有節點通過資格驗證後提交計畫。`--wait` 會追蹤資格驗證或啟用進度。使用 `--request-id <uuid>` 以進行冪等（idempotent）提交。 |
| `omnitron fleet rollout apply <id>` | 依照計畫順序啟動經審查的受管後端更新。 |
| `omnitron fleet rollout status [id]` | 讀取已儲存的計畫（包含 `Selection revision at preflight <N>` / `preflightSelectionRevision`）以及每台伺服器的結果。使用 `--wait` 以持續追蹤狀態。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 依據目前的節點證據檢查不確定的結果（針對較新的已封裝 commit 進行協調時，請使用 `--superseded-by`）。 |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|inspect-stage-fence\|recover-stage-fence` | 已註冊的 Linux 系統交付、接收端納入／完成、準備封裝以及被動 stage-fence 復原指令。請參閱[Linux 系統交付](./cluster.md#linux-system-delivery)。 |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Linux 使用者管理器的唯讀註冊、配對交付、計畫繫結與單次使用的常駐交接指令。請參閱[Linux 系統交付](./cluster.md#linux-system-delivery)。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | 在遠端節點或本機（`--local`）跨版本保留不可變的靜態資產池。請參閱[不可變靜態資產池](./releases.md#immutable-static-asset-pools)。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | 用於舊版基礎設施繫結之雙邊 Ed25519 + X25519 核准的本機 Unix Socket 託管工作流程。請參閱[保留的基礎設施繫結](./infrastructure.md#retained-infrastructure-bindings)。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | 檢查本機已安裝的 Agent Studio 提供者 CLI 與配接器就緒狀態。 |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | 將本機訂閱配接器連線至專案工作區或規劃室。請參閱[Agent Studio](./studio.md)。 |
| `omnitron fleet upgrade [nodes...]` | 在已註冊的節點上建置並安裝 Omnitron。請先使用 `--dry-run`；`--keep` 控制保留的版本數量。若工作樹有未提交變更，則須加上 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 產生保險庫密鑰而不印出其值。`--bytes` 接受 16–1024，預設為 32；`--encoding` 接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在保險庫金鑰之間複製值而不印出內容。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 產生配對的 RPC 密碼與 bitcoind 驗證值。需要 `--user-key` 與 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 在不更動遠端主機服務的情況下進行檢查。可選的可重複選擇器：`--unit`、`--path`、`--snap`、`--config`。系統會拒絕存取憑證組態金鑰。 |
| `omnitron audit` | 列出控制平面的變更記錄，由新到舊排序。可使用 `--action`、`--resource`、`--actor` 與 `--before` 進行篩選。使用 `--before-id <entry-id>` 繼續讀取下一頁；請勿同時混用這兩個游標選項。`--limit` 接受 1–500，預設為 50。 |

帳號清理模式由專案工具負責：`--leftovers` 執行清查（census），`--leftovers rehearse` 在會回復（roll back）的交易中預覽移除結果，而 `--leftovers apply` 則請求提交移除。套用清理前，請先檢查清查結果與專案政策。

機群計畫收據（fleet plan receipt）會公開每個目標的 `backupOperations`。CLI 與 Console 會在套用計畫前顯示其 ID、修訂版本與資源。已完成的封存檔仍維持可用。已結束的嘗試不需要取消；變更或新啟動的作用中嘗試則需要重新審查。自動回復並不具備取消規劃後才啟動之備份的權限。

## 機群復原與主機 Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 會要求所選節點根據收據復原套件組合（bundle）啟用狀態。請使用相關操作所產生的收據；復原並非建立全新釋出版本，也不是用來部署任意檔案的指令。

`omnitron infra ingress` 獨立於應用程式堆疊之外，負責管理主機擁有的 Ingress。由資訊清單（manifest）驅動的操作會使用 `expectedGeneration` 進行比較並交換（compare-and-swap）檢查，使過時的計畫無法覆寫較新的擁有者狀態：

- `omnitron --json infra ingress configure <host.json>` — 一次性不可變的主機代理設定
- `omnitron --json infra ingress status` — 讀取已設定與觀測到的世代（generation）、`ownerRevisions` 與 `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — 唯讀准入檢查（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不可變暫存搭配實際的 `nginx -t` 驗證（`nativeConfigValidated: true`，並回傳 `ownerRevision`）
- `omnitron --json infra ingress apply <manifest.json>` — 原子性符號連結發布與迴環（loopback）確認（支援 `preparedOwnerRevision` 與初始舊版 `takeover`）
- `omnitron --json infra ingress remove <manifest.json>` — 移除單一 `(project, stack, app)` 擁有者
- `omnitron --json infra ingress restore <manifest.json>` — 使用 `fromGeneration`、`expectedGeneration` 與 `expectedOwnerRevision` 回復單一擁有者
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 在其他租戶加入前，回復初始 sequence-1 的舊版來源接管（origin handoff）
- `omnitron --json infra ingress recover` — 協調中斷的發布或接管日誌

有關資訊清單結構定義與接管前置條件，請參閱[主機擁有的公開 Ingress](./infrastructure.md#host-owned-public-ingress)。

若要進行受控的維護時段，請保留擁有者的網域、TLS 與保留連接埠，並為每個路由的位置（location）設定 `[{ "path": "/", "deny": 503 }]`。在變更其服務或靜態掛載之前，請先執行驗證與套用。HTTPS 會回傳 `503`、`Retry-After: 60` 與 `Cache-Control: no-store`；其他擁有者則會保留各自的路由。請保留先前的世代與維護擁有者修訂版本，以供 `infra ingress restore` 使用。僅在私有就緒檢查（readiness check）通過後才重新開放流量。還原 Ingress 只會變更路由，不會影響應用程式處理程序或資料。維護狀態會在常駐程式重新啟動後持續存在，直到明確執行發布或還原為止。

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

有關密碼輸入、帳號分頁與原子性角色變更，請參閱[Console 存取](./access.md)。有關獨立驗證的主機釘選（host pin）、工作階段擁有權與 `Ctrl+]` 斷線方式，請參閱[SSH 工作區](./terminal.md)。

| 指令 | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在離線啟用主機上簽署已審查的註冊項目。提供 `--key-file` 與 `--output` 以寫入公開的已簽署註冊項目。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 來自執行中常駐程式的有效 RPC 權限 |
| `omnitron access users` | 安全的帳號目錄，附帶接續游標（continuation cursor） |
| `omnitron access create` | 建立帳號，並從隱藏提示字元或 stdin 讀取密碼 |
| `omnitron access role` | 比較並交換（compare-and-swap）角色變更與工作階段撤銷 |
| `omnitron access revoke` | 撤銷帳號的工作階段 |
| `omnitron node ssh-key` | 檢查或明確信任主機指紋 |
| `omnitron node ssh` | 透過 Xec 進入互動式 Shell |
| `omnitron terminal list` | 列出由此呼叫端擁有的工作階段 |
| `omnitron terminal close` | 關閉所擁有的終端機 |

## 檔案工作區 {#file-workspace}

`omnitron files` 共用經稽核的 Console 檔案服務。指令包含 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 與 `upload-abort`。所有指令皆支援 `--json`；受檢查的變更操作會使用觀測到的 `--version`。針對單一目錄，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 可明確選擇封存檔或還原資料夾；`archive-formats --node <source> --to-node <destination>` 會探測節點配對。有關旗標、範例、擁有權、限制與復原方式，請參閱[檔案工作區](./files.md)。

堆疊停止／狀態 JSON 包含帶有各節點確認資訊的持久性 `stopOperation`。遺失的回覆視為未確認，且在每個必要節點確認停止前，CLI 都會以失敗狀態結束。有關重試、現有配置繫結（allocation binding）與升級前置條件，請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md) — 各元件的職責說明
- [常駐程式](./daemon.md) — `up` / `down` 實際執行的操作
- [服務參考](./services-reference.md) — 每個 CLI 指令所對應的 RPC 介面
- [Console](./console.md) — 對應的圖形化使用者介面
