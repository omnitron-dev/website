---
sidebar_position: 3
id: "zh-tw/omnitron/cli"
slug: "/zh-tw/docs/omnitron/cli"
title: "CLI 參考"
description: "依任務查詢命令、檢視審查所授權的內容，並尋找對應的操作人員指南。"
locale: "zh-tw"
canonicalId: "omnitron/cli"
canonicalSha256: "34a13716b7d844b9"
---

# CLI 參考 {#cli-reference}

`omnitron <command>` 是單一執行檔。管理命令透過 `~/.omnitron/daemon.sock` 使用 Netron RPC。本機建置、設定與遷移命令會在 CLI 程序中執行；應用程式遷移可在沒有執行中常駐程式的情況下執行。

請使用 `omnitron <group> <command> --help` 檢查您安裝環境中的選項。本頁面遵循 [API 索引中的原始碼修訂版本](../reference/api-index.mdx)。部分命令需要比已發佈套件更新的控制器版本。

## 檢查執行中的節點 {#check-a-running-node}

先從唯讀檢查開始。將 `edge` 替換為清單中的名稱。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 您想知道的資訊 | 查看位置 |
| --- | --- |
| 哪份程式碼發出了請求？ | CLI 版本屬於執行該命令的機器，即使是遠端請求亦然。 |
| 整個節點是否都已更新？ | 比較每個後端、擁有者與守護者列中的套件與 Git 提交。後端交接可能會讓其他角色停留在較早的建置版本。 |
| 觀測資料是否為最新？ | 在解讀程序狀態之前，請先檢查 **Owner RPC**、觀測資料的經過時間以及擁有者世代（owner epoch）。 |
| 為什麼執行中的應用程式沒有 PID？ | 一個群組可以包含多個程序。展開您的終端機並閱讀縮排的程序列，以查看其名稱、狀態與 PID。破折號表示該列未提供 PID。 |
| 應用程式是否已準備好處理請求？ | 使用 `omnitron stack status <project> <stack>` 確認健康狀態與發佈版本。處於線上狀態的程序仍可能在等待相依項目。 |

較舊的對等節點可能會省略版本或子程序。請將 `not reported` 視為缺少佐證資料。若要進行自動化，請請求 `omnitron --json remote status edge` 並檢視傳回的角色與應用程式世代。

## 檢查單一堆疊 {#inspect-one-stack}

選擇一個問題，並輸入來自 `omnitron stack list` 的名稱。此建構工具僅會格式化唯讀命令。名稱會保留在您的瀏覽器中。請自行對目標控制器執行產生的命令。

<StackInspection hydrate="visible" locale="zh-tw" />

例如，先從快照開始，然後等待相同程序的兩次健康觀測結果。將 `reports` 與 `dev` 變更為您的專案與堆疊名稱。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**為什麼要等待兩次？** 在兩次觀測之間，替代執行個體可能會上線。CLI 會檢查每個程序的世代、PID 與重新啟動次數，以及發佈版本、啟動與基礎設施佐證資料。識別資訊的變更會觸發新一對的觀測。逾時則會維持堆疊原狀。

如果缺少先決條件，請先[檢視規劃中的變更](#stack-management)，再決定是否啟動。對於遠端傳輸，請將該操作與[部署記錄](#trace-a-deployment)進行比較。您也可以[在 Console 中檢查相同的範圍](./console.md#workspace-and-stack-scope)。

## 全域選項 {#global-options}

| 選項 / 環境變數 | 效果 |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json` | 機器可讀的 JSON；停用旋轉載入動畫與樣式 |
| `--version` | 印出 CLI 版本 |
| `--help` | 各命令的說明 |

支援 `--json` 的命令會在 stdout 傳回單一 `{ "ok": true, "data": ... }` 結果；錯誤則會透過 stderr 使用 `{ "ok": false, "error": ... }`。機器輸出是一項明確的動作合約。不支援的命令會在**載入或執行其動作之前**拒絕該旗標，並以結束代碼 `2`、代碼 `JSON_OUTPUT_UNSUPPORTED` 與 `outcome: "not-started"` 結束；它們不會先執行操作才回報輸出錯誤。此規則同樣適用於 `OMNITRON_OUTPUT=json`、巢狀命令與別名。

若已宣告支援 JSON 的命令傳回時沒有結果，則會回報 `JSON_OUTPUT_CONTRACT_VIOLATION` 與 `outcome: "unknown"`。其操作可能已完成：請在重試前先檢查狀態。有限命令會在結束前驗證其輸出並排空 stdout 與 stderr，因此將大型記錄匯出導向至另一個程序時仍能保持完整。請同時檢查 JSON 結果與結束狀態。

## 命令索引 {#command-index}

| 群組 | 命令 |
| ----- | -------- |
| **常駐程式生命週期** | `up`, `down`, `ping`, `kill` |
| **後端安裝與替換** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **本機執行時期更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **作業系統監管** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **控制器建置與發佈版本** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **發佈准入** | `stack check-release <project> <stack> <id>` |
| **開發 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **專案** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **拓撲** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **堆疊** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **應用程式生命週期與監看** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **資訊與系統** | `list`（別名 `ls`）, `status`, `config`, `init`, `system`, `audit` |
| **監控** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **擴縮** | `scale` |
| **診斷** | `doctor`, `inspect`, `exec`, `env` |
| **資料庫結構描述** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **遠端** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **機群** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [Linux 系統傳遞](./cluster.md#linux-system-delivery), [閘道預備](./releases.md#prepare-gateway) |
| **叢集** | `cluster status`, `cluster step-down` |
| **密鑰** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth` |
| **部署** | `deploy [project]`, `deploy build` |
| **基礎設施與入口** | `infra up`, `infra down`, `infra status`（`ps`）, `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **管線** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **備份** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **節點** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **存取權與檔案** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH 與 Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web 應用程式** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知識庫** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓撲工作區 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 會在不啟動應用程式的情況下，明確將啟動相依性宣告擷取至私人 SQLite。此命令需要管理員權限，會使用受限的獨立讀取器程序，並在保留上一次成功中繼資料的同時傳回各應用程式的失敗資訊。檢視者仍可讀取拓撲圖。在應用程式或相依項目重新建置後請重新整理；並使用 `project topology` 或 `topology show` 檢查原始碼／擷取時間與涵蓋範圍警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 可讀取獨立擁有本機堆疊之已備妥候選版本的宣告。管理員可在先前的發佈版本仍在執行時擷取這些宣告。請參閱[本機發佈版本準備](./releases.md#pin-a-local-stack)。

`omnitron topology show <project> <stack>` 會讀取已設定、預期與觀測到的配置。`export` 會寫入可攜式 JSON；`draft <project> <stack> <file>` 會儲存受修訂版本保護的草稿；`plan` 會加以驗證；`apply <project> <stack> <plan-id>` 則會接受該目標。接受該目標不會變更可執行的設定，也不會執行遷移。請參閱[拓撲審查、權限與限制](./topology.md)。

## 資料庫遷移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 預設使用 `omnitron.migrations.ts`。`--config` 用於選擇設定檔；`--daemon` 明確選擇常駐程式資料庫。`up --dry-run` 用於預覽，`up --to NAME` 選擇前綴遷移，而 `down --steps N` 則會回滾後綴遷移。當完整性未知或不相符時，`verify` 會以結束代碼 2 結束。直接執行 `up` 與 `down` 需要獨立安裝環境。對於叢集化的控制器結構描述變更，請使用經過審查的後端結構描述工作流程。請參閱[遷移設定與復原](./migrations.md)。

## 後端替換 {#backend-replacement}

`backend status --json` 會回報執行中的常駐程式是否支援常駐執行（resident execution）。`backend upgrade <sealed-dist> --check` 會驗證候選版本與回滾構件；若未加上 `--check`，則僅會替換常駐模式的後端。`backend abort <checkpoint>` 會在汰除前取消準備作業；`backend recover <checkpoint>` 會拒絕搶佔無關的執行中後端，但當啟動選擇發佈中斷時，它可以協調已驗證的後繼版本。當公開後端 API 無法使用時，傳入 `--check`（`omnitron --json backend recover <checkpoint> --check`）可對中斷的啟用進行唯讀檢查；`--check` 絕不會授予控制權、寫入收據或啟動後端。對於受管理的 macOS 使用者安裝，若其還原的已準備來源發佈了就緒憑證（ready certificate），隨後卻在 `unconfirmed` 保留狀態下結束，請執行 `omnitron --json backend recover --certified-source --check` 以檢查憑證記錄，並執行 `omnitron --json backend recover --certified-source --review <sha256>` 以授權同一發行版本的延續執行，且不可將其與檢查點引數或其他復原旗標併用。同時傳入 `--review` 與位置檢查點參數將會遭到拒絕，以防止檢查作業意外執行復原。

`omnitron backend install <sealed-runtime>` 會將已驗證的發行版本複製到永久儲存空間而不進行啟用。`omnitron backend installation --json` 會回報其啟動選擇與未完成的啟用。`omnitron backend select <sha256>` 僅能在後端與執行擁有者皆已停止時選擇已安裝的發行版本。執行中的安裝應使用 `backend upgrade`；它會在就緒後提交選擇並保留回滾版本。穩定的啟動器位於 `$OMNITRON_HOME/runtime/bin/omnitron`。

啟動器會跟隨所選的 CLI，同時保留用於復原的獨立管理啟動引導程式（bootstrap）。若先前的更新使啟動器停留在較舊的發行版本，請使用目前的 CLI 執行 `omnitron backend launcher --json`。此命令會驗證已選取的已安裝執行時期，並在安裝鎖定下以不可分割（atomic）的方式重新整理啟動器。它不會選擇不同的後端，也不會重新啟動服務或應用程式，且會拒絕未完成的啟用。例行的說明與版本呼叫只會讀取私密選擇項目，而不會重複進行完整的後端構件准入驗證；後端啟動與轉換仍會驗證完整的密封執行時期。

在排程擁有者重新啟動之前，請先安裝候選版本，然後針對該執行個體執行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check
```

結果會識別目前與擬議的發行版本以及遷移範圍。您可以在應用程式線上運作時執行此檢查。在後端與擁有者停止後，選擇作業會在安裝鎖定下重複這些檢查。已停用叢集協調的獨立受監督背景工作程式（worker），會比較兩個發行版本中完整的 SQLite 遷移登錄檔。控制器、已納管的背景工作程式以及沒有明確受管角色的安裝，則會同時比較兩者的登錄檔。變更後的背景工作程式遷移需要另行進行資料轉換。冷選擇檢查成功並不代表與即時執行中的擁有者相容；請使用 `backend upgrade --check` 來進行該項判斷。

溫後端（warm backend）審查要求控制器與守護程式（guardian）皆具備 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 會回報經審查的控制器、組態摘要（digest）以及確切的備份嘗試記錄。套用作業僅能透過日誌修訂版次（journal revisions）取消這些受管理的嘗試。候選版本在汰除舊版前仍會驗證凍結的檢查點；審查本身不會發佈復原憑證。未知的結果與新的備份嘗試會阻擋轉換。獨立升級會在該命令中進行全新的准入驗證；單獨執行的 `--check` 僅供檢查，並非持久性的核准。Fleet 與 local-sync 計畫則會在多次呼叫之間保留其經審查的授權。

對於支援的獨立服務，`omnitron backend guardian prepare <sealed-runtime>` 會記錄一份私密轉換計畫。`omnitron backend guardian apply <plan>` 會在保留執行擁有者與應用程式處理程序的同時套用或繼續該計畫。現有的後端發行版本會在已更新的守護程式下還原。

`omnitron backend schema prepare <sealed-runtime>` 會讀取主資料庫，並為明確審查過的相容新增項目儲存一份計畫。`omnitron backend schema apply <plan>` 會在共用遷移鎖定下套用或繼續該計畫。在回滾之後，`prepare <sealed-runtime> --from-plan <applied-plan>` 會將相同的已套用擴充綁定至修正後的候選版本，同時檢查原始執行時期與確切的資料庫歷史記錄。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 要求必須使用該確切的已套用計畫，才能在其兩個密封發行版本之間進行升級或回滾。舊版橋接、已變更的定義、外部資料庫以及本機節點結構（schema）轉換均會遭到拒絕。

**自 Omnitron 0.4.13 起：** `backend select <installed-sha256> --schema-plan <applied-plan>` 允許在已套用主資料庫擴充後進行冷選擇。它會檢查私密發佈收據、原始密封發行版本、實際資料庫以及完整的遷移歷史記錄。後續的候選版本必須具備與該計畫目標完全相同的主節點與一般節點遷移樹。此命令僅檢查資料庫；它既不會套用遷移，也不會核准新的擴充。實際的選擇作業仍需要停止後端與擁有者。`--check` 亦會執行常規的基礎設施審查，並在其他作業尚未解決時予以拒絕。

請使用候選版本的 CLI 執行 `backend upgrade --check`。它會在清空負載（draining）或委派之前，檢查擁有者所宣告的生命週期合約；不相容的擁有者需要經過規劃的擁有者轉換。當後端有回報時，`backend status --json` 會包含 `execution.ownerCapabilities`。

### 在執行擁有者當機後復原 {#recover-after-an-execution-owner-crash}

擁有者非正常結束可能會使應用程式處理程序繼續存活。新的擁有者無法接管其原生處理程序控制代碼（handle），且一般啟動程序會拒絕同一開機週期的非正常結束收據。在停止存活的應用程式之前，請先保留當機證據，並準備節點專屬的清空與回滾計畫。

在搭配 launchd 的 macOS 或搭配 systemd 系統服務的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 會密封一份私密復原計畫。請以逗號分隔清單的形式，提供所有記錄到的當機前應用程式、背景工作程式及衍生子處理程序 PID（包括非 Node 處理程序）。該計畫會綁定處理程序生命週期、主機開機階段、已組態的服務、控制器日誌以及非正常結束的擁有者收據。Linux 亦會記錄已組態的 cgroups；macOS 則會記錄 launchd 網域、原生開機工作階段（boot session）、觀測到的衍生子處理程序及其保留的處理程序群組。此命令僅會寫入私密計畫／密封記錄；它不會開啟 SQLite、停止服務或向應用程式發送訊號。已變更或舊版未密封的計畫需要重新進行準備。

在完成另行核准的清空作業後，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 會要求舊擁有者身分已終止、兩個已組態的服務皆已停止、觀測到的擁有權群組為空、所有記錄的生命週期均已結束，且執行通訊端（socket）已從核心中移除。未知或不完整的觀測結果，或是已變更的組態、日誌、開機工作階段或計畫，都會導致復原遭到拒絕。只有經證實為過時（stale）的擁有者通訊端才可移除。原始的非正常結束收據會被封存；絕不會將其修改為聲稱正常關機。

在 macOS 上，此證明涵蓋所提供的身分、觀測到的衍生子處理程序及保留的處理程序群組。一般的 launchd 使用者環境沒有與 cgroup 同等的隔離機制：若一個已經分離並重新指定父處理程序（reparented）的處理程序從未記錄在該群組中，則無法可靠地被發現。請納入獨立記錄的衍生子處理程序並稽核清空作業；切勿將空的處理程序名稱搜尋結果當作證據。原生的 `ps`、`launchctl`、`sysctl` 與 `lsof` 觀測作業必須全部成功。

macOS 開機圍籬（boot fence）使用與處理程序生命週期檢查共用的 `kern.bootsessionuuid`。歷史上的 `kern.boottime` 文字在同一個核心持續運作期間可能會發生偏移；時間戳記的變更絕不能用來證明系統曾重新開機。即使舊版髒收據（dirty legacy receipt）的文字有所不同，仍需要明確進行協調。新的計畫會綁定目前的 UUID，同時保留完整的原始收據及其雜湊值。基於開機時間文字的舊計畫必須重新準備。真正乾淨的舊版收據仍符合一般啟動的資格。當舊版或格式錯誤的日誌寫入器身分所對應的 PID 仍存活時，該身分會維持未確認狀態；診斷資訊會說明此不確定性，且僅在確定原生處理程序已終止後才會繼續進行復原。

相容的替換擁有者在啟動應用程式之前，會在核心鎖定下消耗該確認記錄一次。Linux 使用 `flock`；macOS 使用原生的 `lockf`。Node 會在輔助程式結束後保留已鎖定的檔案描述子；處理程序終止時會釋放該鎖定，而無須刪除鎖定檔案或信任過時的 PID。持久性的消耗記錄亦可在最終確認發佈失敗時防止重放（replay）。這些私密記錄旨在防範意外的競爭條件（race）與中斷的復原；它們並非針對具有相同檔案系統 UID 之其他處理程序的安全證明（attestation）。

啟動失敗需要重新準備一份計畫與全新的原生證據。不具備此復原合約的較舊執行時期，只能在替換版本完成真正正常的關機之後才能還原。在再次發生擁有者當機後，切勿承諾無條件回滾至舊版二進位檔。系統尚未實作自動接管孤兒處理程序的功能。

請參閱[需求、首次轉換與復原](./backend-handoff.md)。

## 本機執行時期更新 {#local-runtime-updates}

`omnitron runtime` 負責原生構件（artifact）的驗證。`omnitron runtime update` 則負責本機監管程序、Console 以及已記錄堆疊的經審查轉換。

| 指令 | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不執行候選版本的情況下，驗證已封裝的檔案、連結、可執行位元與主機相容性 |
| `omnitron runtime update prepare <runtime>` | 安裝已驗證的候選版本，並記錄目前的安裝、堆疊選擇、基礎設施與復原計畫 |
| `omnitron runtime update apply <digest>` | 重新檢查並套用該確切的 SHA-256 計畫一次 |
| `omnitron runtime update status [digest]` | 離線讀取持久化的收據（receipt）。提供摘要（digest）時亦會檢查已安裝的候選版本。 |
| `omnitron runtime update reconcile <digest>` | 接受已完整觀測到的服務中候選版本，不停止、啟動或重播任何操作 |
| `omnitron runtime update recover <digest>` | 在關閉前釋放中斷的准入控制，或在程序轉換後還原並檢查先前的安裝 |
| `omnitron runtime update reserve <directory>` | 在建置前於本機清理鎖定下註冊暫存建置工作區 |
| `omnitron runtime update discard <directory>` | 在不再需要時釋放並移除已註冊的暫存建置工作區 |

設定 `OMNITRON_UPDATE_PROGRESS=1`，即可在執行 `omnitron --json runtime update` 期間於 stderr 輸出以換行分隔的進度事件。若是在乾淨的 Omnitron 檢出（checkout）中且開發範圍未變更，可使用 `pnpm exec xec update local-auto --status` 檢查目前的收據，並使用 `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` 透過 `local-sync` 預覽或套用下一個符合資格的提交（commit）。

若要查看本機更新期間的進度，請執行 `omnitron runtime update status`。即使守護程序（daemon）已停止或候選版本無法使用，代理程式（agent）仍可使用 `omnitron --json runtime update status --journal` 來讀取收據。`receipt.phaseEnteredAt` 會記錄更新程式首次進入各個階段的時間。若需要已驗證的可執行檔案路徑，請執行 `omnitron --json runtime update status <digest>`。

從乾淨的 Omnitron 檢出執行 Xec 以準備更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在套用之前，請先檢視回傳的範圍、就緒條件與復原限制。`pnpm exec xec update local-sync --review <digest>` 會執行轉換，並可能重新啟動列出的應用程式。若遇到中斷的回應，請檢查 `pnpm exec xec update local-sync --status`；切勿重複執行不確定的操作。如果候選版本已在提供經審查的狀態服務，請使用 `pnpm exec xec update local-sync --review <digest> --reconcile`。還原則使用 `pnpm exec xec update local-sync --review <digest> --rollback`。快取目錄必須為目前使用者私有。Xec 會針對相同的提交與原生 Node 建置器（producer）重複使用已驗證的執行時期；若檢出有所變更，則需要重新準備。在開發檢出中，它也會探索符合該確切提交、平台、架構與 Node 版本的已完成本機發行建置。位元組會在使用前於本機驗證，無需再次建置、複製封存檔或發出 CI 請求。無效的選定構件會導致驗證失敗，而不會靜默退回使用其他建置。準備作業不會啟用該執行時期。

**自 Omnitron 0.4.13 起：**主機準備作業會保留其已驗證目標的程序內檔案系統證明。重複使用時會檢查每個項目的識別身分、權限、擁有權與變更時間，而無需重新讀取相同的內容。任何檔案、連結或清單（manifest）的變更都會使該證明失效；還原舊的位元組亦無法使其恢復有效。新的程序或獨立複本會各自獨立進行驗證。序列化的路徑與 SHA-256 絕不足以作為跳過驗證的授權。

封裝作業最多會同時複製四個獨立套件。安裝作業最多會同時排清（flush）16 個一般檔案，接著在子項目完成後排清目錄。每個階段都會等待其已准入的 I/O 完成後才回傳失敗，且安裝僅在驗證與持久性均成功後才會發布。這些上限能減少循序作業，同時不改變備份、即時狀態或復原（rollback）的准入規則。

在包含 `1ffcb13c` 的 Omnitron 儲存庫建置中，`local-stage` 會在已封裝執行時期安裝完成後立即回傳安裝收據。`local-sync` 則會回傳已準備的計畫以供審查。暫存建置目錄會由另一個獨立程序回收。檢查清理狀態時，請保持相同的 `OMNITRON_DEV_CACHE`。

執行 `pnpm exec xec update local-cleanup --status` 可查看每個已註冊的工作區、其上次嘗試移除的狀態以及任何錯誤。發生中斷後，請執行 `pnpm exec xec update local-cleanup` 以繼續作業。工作程序會在移除前檢查目錄的識別身分與建置鎖定。在整個清理過程中，已安裝的執行時期與更新收據仍可繼續使用。

準備階段對執行中的工作而言是唯讀的。其計畫會明確列出套用更新時可能取消的本機擁有之備份嘗試。還原作業、結果未知的作業，以及未經確認為本機擁有的操作仍會阻擋准入；這些項目絕不會被視為已成功取消。

已準備應用程式的健康狀態在最終驗證期間仍作為驗收底線。在執行 `apply` 時，若健康狀態惡化，將會在准入或程序變更前遭到拒絕；經審查的計畫不會被替換為較弱的基準。僅健康狀態改善本身會保留原摘要。其他變更（包含應用程式世代、組態、角色與基礎設施）仍需要通過現有檢查。這並不代表工作程序輪替（worker rotation）可與先前的計畫相容。請參閱[實作與啟用邊界](./backend-handoff.md#choose-the-update-mechanism)。

私有重啟快照（snapshot）保留其完整的完整性摘要。比較其重啟意圖時僅排除專案的 `loadedAt` 時間戳記，因此重新載入相同的定義不會使計畫失效。組態、啟動順序、環境、發行選擇以及擁有者/清冊（inventory）識別身分仍保持繫結。

最終驗收會在單一 15 分鐘期限內觀測角色、應用程式、健康狀態、來源監看、保留的啟動定義、Console 以及原生容器。明確處於待決狀態的啟動或就緒觀測可在該時間預算內完成。意圖變更或外部擁有權會立即遭到拒絕。讀取遺失或觀測逾時會記錄 `recovery-required`，而不會自動汰除可能仍健康的候選版本。請檢查收據並調和完整的服務狀態，或請求復原；這兩種操作都不會重複執行不確定的啟動。

使用 `af43c7e3` 建置的 CLI 會在 `details.timeoutMs` 中回報逾時的時間預算。當子系統提供了待決觀測時，`details.lastObservation` 會標明其階段、原因與任何回報的 PID。當您離線檢查更新時，相同的原因也會出現在 `receipt.error` 中。`console` 觀測可識別待決的 Console 發布作業。`applications` 觀測則可指明正在等待新程序世代的應用程式。

套用經審查的摘要時，首先會記錄 `draining`。在包含 `d52ccdde` 的建置中，帶有 `consolePublication` 的計畫會在目前的 Console 與應用程式仍在提供服務時，先行配置新的 nginx 容器。其原生 ID、連接埠、組態與掛載的建置必須符合計畫。收據會在 `consoleAllocation.target` 中記錄配置開始與完成的時間。一旦舊的 Console 釋放其位址，控制器便會啟動該同一容器並透過 HTTP 讀取其建置戳記。遺失的 Docker 回應會依據已記錄的 ID 進行調和。

在執行 `d52ccdde` 的 macOS 執行個體上，launchd 可能在原本的 nginx 容器仍保有 Console 名稱與連接埠時就已完成停止服務。在此情況下，更新會回報 `The canonical Console belongs to another allocation` 並暫緩應用程式啟動。相同的錯誤在此建置上也可能阻擋復原。在排程由操作人員協助的復原之前，請先檢查 `plan.consolePublication.containerId` 中的原始 ID、配置收據以及透過 HTTP 提供服務的建置。在確認服務識別身分之前，請保留現有容器及其組態。

使用 `d1068168` 建置的協調器（coordinator）會在受監管的關閉完成後，驗證哪個容器保有公開名稱。它會在啟動選定的控制器前，依完整 Docker ID 釋放經審查的前代容器。如果 Docker 回應遺失，復原程序會使用相同的汰除收據觀測該 ID。若有其他容器佔用公開名稱，則會阻擋該操作。重新檢查已就緒的配置時，會保留其首次就緒的時間。

進入准入階段時，控制器會暫停新的備份，並可取消計畫中所列的未完成嘗試。已完成的嘗試僅會被觀測而不會重播。接著，控制器在停止任何程序之前，會要求取得新的復原憑證以及未變更的重啟意圖。新的備份嘗試或變更的啟用修訂版本（revision）都需要重新審查。服務中的控制器會宣告 `runtimeRestartAdmissionProtocol: 1` 以表示支援此准入合約。

此暫停狀態會在後端替換後繼續保留：新的控制器在還原排程與准許備份效果前，會讀取相同的原生更新收據。即使 CLI 回應遺失，在持久化 `accepted`、`rolled-back` 或 `aborted` 之後，已儲存的排程便會恢復執行。在暫停保持期間，單一作用域內的觀測器會在 1 秒後重新檢查收據。它絕不會清除未知的備份宣告或改寫操作人員的排程。`omnitron backup schedules` 會回報此暫停狀態；若證據遺失或無效，其 JSON `admission` 欄位會包含更新摘要/階段或 `unconfirmed` 原因。

若准入在關閉前失敗，更新程序會自行釋放暫停並記錄 `aborted`；應用程式會繼續執行而不會進行復原重啟。若釋放確認（acknowledgement）遺失，收據中會保留 `draining`。復原該階段僅會釋放同一計畫的准入，不會停止或還原應用程式。`omnitron backend status` 會持續回報所有活動與復原阻礙項目。

除非每個堆疊都已具備確切且已儲存的基礎設施保留審查，否則用於復原的後端也必須支援經審查的堆疊啟動。安裝新的候選版本並不會為先前的執行時期新增此能力。對於較舊的安裝，請先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 檢查僅限後端的轉換。在該轉換經過審查並啟用後，再次準備 `local-sync`。僅限後端的步驟會保留擁有者與應用程式；後續的本機計畫則涵蓋其重啟，並保留已升級的後端以供擁有者復原之用。其範圍與復原合約請參閱[後端交接](./backend-handoff.md)。

程式化驗證器會從 `@omnitron-dev/omnitron/runtime-artifact` 匯入 `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest` 或 `runtimeDigestRecord`。`inspectRuntimeArtifact` 會為已驗證的檔案系統快照（`RuntimeArtifact`）回傳一個 `assertUnchanged()` 檢查函式。快照變更會使該證明失效；它並非可持久授權執行或啟用的憑據。

## 追蹤部署 {#trace-a-deployment}

開啟 **Projects → Deployments** 並選取目標堆疊。將發布版本 ID 與接收端對應至您正在追蹤的操作。傳輸完成僅代表確認送達；在關閉視窗前，請先檢查每個世代的啟動與健康狀態。

| 階段 | 指令與佐證 |
| --- | --- |
| 建置 | `omnitron release plan-build <project> <stack>` 會針對選定的簽發者以及釘選的專案與框架提交記錄寫入 Pipeline 定義。儲存前請先檢視其輸出檔案。 |
| 檢查 | `omnitron pipeline show <id>` 會讀取已儲存的定義，包含環境變數值。請妥善保密輸出內容。若要查看執行狀態，請使用 `omnitron pipeline status <runId>`。 |
| 驗證復原複本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 會驗證已註冊節點上處於停止狀態的 PostgreSQL 與 MinIO 複本。 |
| 演練遷移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 會使用實體驗證執行作業；接著 `omnitron stack rehearse-migrations <project> <stack> <release>` 會在該私有複本上執行經過審查的應用程式登錄檔。 |
| 測試寫入後回退 | `omnitron stack plan-recovery <project> <stack> <release>` 會產生綁定至回退發布版本、探測提交記錄與 QA 節點的定義。其 QA 步驟會搭配釘選的驗證器與輸入執行 `omnitron pipeline qualify-recovery`。 |
| 檢查准入 | `omnitron stack check-release <project> <stack> <release>` 會回報目標是否接受此發布版本。在停止任何服務前，請先檢視其阻礙項目。 |

### 復原遺失的回覆 {#recover-a-lost-reply}

請先使用 `omnitron pipeline reconcile <runId>` 檢查原始執行作業。協調作業會讀取收據；僅憑缺少回覆並無法判斷接收端是否已執行動作。

- 針對選定的發布版本，請使用 `omnitron stack confirm-start <project> <stack>` **確認執行中的世代**。提供原始的 `--release`、`--manifest` 摘要與 `--node-id`。這會檢查執行中的應用程式，而不會另外啟動複本。
- 針對完整停止操作，請使用 `omnitron stack confirm-stop <project> <stack>` **確認原始操作**。將 `--operation`、`--source-node` 與 `--source-host` 對應至經審查的停止作業。
- 針對中斷的本機更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 會預覽因先決條件失敗而跳過的應用程式。在提供 `--review` 之前，請先驗證建議清單。

### 檢查中斷的安裝作業 {#inspect-an-interrupted-installation}

針對中斷的被動階段，請搭配合格的檢查者使用 `omnitron fleet rollout inspect-stage-fence <node>`。對應的 Linux 管理員指令為 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本機對應指令 `omnitron service recover-stage-fence` 之前，請保留觀測結果並驗證主機與重新開機佐證。

`omnitron service recover-installation` 會檢視已停止的安裝程式及其租約。僅撤銷已納管執行個體上經過審查的租約。內部的 `omnitron fleet retain-bundles` 步驟屬於受管工作流程，請將其收據與該次執行作業一併保留。

## Daemon 生命週期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在背景啟動 daemon。會自動偵測目前工作目錄或任何上層目錄中的 `omnitron.config.ts`。

| 選項 | 效果 |
| --- | --- |
| `-c, --config <path>` | 明確指定 `omnitron.config.ts` 的路徑 |
| `-p, --project <name>` | 初始專案名稱（預設：從目前工作目錄自動偵測） |
| `-f, --foreground` | 讓 daemon 附加至終端機或監管程式於前景執行 |
| `--no-infra` | 略過 Docker 基礎設施佈建 |
| `--no-watch` | 在整個 daemon 範圍內停用檔案監看 |
| `--master` | 首次執行：設定為叢集中的主節點（master） |
| `--slave [host:port]` | 首次執行：設定為從屬節點（slave）；可選填主節點位址 |
| `--webapp` / `--no-webapp` | 切換是否自動啟動主控台 UI |

前景啟動會將控制權交給 daemon 生命週期，而非 CLI 結束處理常式。該處理程序在初始化後會持續提供 RPC 服務，並由 Titan 處理其關機程序。若 daemon 已在執行中，再次執行 `up --foreground` 會回報該狀態並直接返回，不會啟動第二個控制器。

### `omnitron down` {#omnitron-down}

停止 daemon — 優雅地停止此獨立安裝環境所擁有的每個受管專案、堆疊與基礎設施容器。支援全域 `--json`，若關機失敗或無法連線至 daemon，則會以非零結束碼結束。

### `omnitron release preflight` {#omnitron-release-preflight}

檢查建置工具可用性、已設定的建置器容量、執行中與排隊中的作業，以及是否支援共用存放區發布。支援 `--json` 以供 CI 或管線閘門使用。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器建置作業，可選擇僅限於單一已註冊的 `[project]`。支援 `--json` 以供代理程式或 CI 用戶端使用。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

依據 ID 讀取單一建置作業，包含其閘門、進度與最後一次錯誤。傳入 `--follow` 可觀察階段轉換直到作業完成；支援 `--json`。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

依據 ID 取消單一排隊中或執行中的建置作業，且不影響其他專案持有的槽位。支援 `--json`。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用與主控台部署對話方塊相同的唯讀方法，讀取本機或遠端堆疊的部署准入決策。支援 `--json`，若遭拒絕則以非零結束碼結束。

| 選項 | 效果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：檢視在相同擁有者與保留容器上的應用程式重新啟動 |
| `--prepared <digest>` | 重新檢查確切的已備妥替換來源 |
| `--recovery-release <id>` | 檢視已通過資格驗證、可在遷移後結構描述上寫入的回退發布版本 |
| `--recovery-run <uuid>` | 回退發布版本的原生資格驗證執行 ID |
| `--recovery-probe <commit>` | 已通過資格驗證之應用程式復原探測的完整 Git 提交雜湊 |
| `--first-write` | 檢查受監管的應用程式以及增量遷移的首次寫入准入條件 |
| `--verify-run <uuid>` | 在首次寫入檢查期間重新讀取原生已關閉的實體複本 |

### `omnitron ping` {#omnitron-ping}

探測 daemon 是否在其通訊端（socket）上回應。結束碼 `0` 代表可連線；非零代表 daemon 已停止或無法連線。支援 `--json`。

### `omnitron kill` {#omnitron-kill}

當 `omnitron down` 無回應時，強制終止本機 daemon 處理程序。此操作不會執行優雅的應用程式排空程序；事後請檢查執行中的處理程序與擁有者收據。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向作業系統註冊平台的處理程序。在常駐模式（resident mode）下，擁有者（owner）會保持應用程式運作，而獨立的守護程序（guardian）會監管後端。在耦合模式（coupled mode）下，daemon 同時擁有應用程式處理程序，因此其故障可能會中斷這些應用程式。作業系統監管與應用程式監管各自承擔不同的職責。

| 指令 | 效果 |
| --- | --- |
| `omnitron service install` | 註冊作業系統監管；常駐模式要求後端與擁有者皆處於停止狀態 |
| `omnitron service install --prepare` | 在不停止處理程序的情況下備妥獨立的擁有者／後端服務定義 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 與選定的守護程序／後端分開備妥已安裝的擁有者版本 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 專用的 Linux 服務帳戶會發布其經過檢查的監管記錄並保留前代記錄。 |
| `omnitron service system-pair <action>` | 主機管理員檢視、安裝或啟動專用的 systemd 配對服務。安裝與啟動皆須符合確切的檢視結果。 |
| `omnitron service uninstall` | 停止受監管的 daemon 並移除該服務 |
| `omnitron service status` | 顯示作業系統是否正在進行監管及其回報狀態 |

備妥作業預設會將兩個角色皆指向所選的封裝執行時期。`--owner-runtime` 可依據完整 SHA-256 雜湊值選取另一個已安裝且經過驗證的擁有者。其原生執行檔與宣告的功能必須符合所選的後端。在經過審查的關機程序後，請使用相同的擁有者雜湊、選定的後端雜湊與服務範圍進行安裝。在停止狀態下可重複執行 `service install --prepare` 以檢視不同的已安裝角色。已儲存的計畫必須仍屬於相同的執行個體、執行目錄、範圍與原生服務；其經過驗證的私有環境變數（包含目前 Shell 中缺少的密鑰）會完全照原樣保留。無效的已儲存記錄將會拒絕備妥作業。安裝作業會在執行時期操作鎖定下維持嚴格的角色比對，並要求處理程序已停止且原生服務處於靜止狀態；僅憑缺少 PID 並不足以認定。它不會自動停止服務、選擇備援方案或升級舊版擁有者的功能。僅更新後端時請使用 `backend upgrade` 並保留目前的擁有者。

| 平台 | 範圍 (`--scope user\|system`) | 寫入的檔案 |
| --- | --- | --- |
| macOS | `user`（主節點預設） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（常駐模式下另含 `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（常駐模式下另含 `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（常駐模式下另含 `omnitron-owner.service`） |
| Linux | `system`（從屬節點預設） | `/etc/systemd/system/omnitron-daemon.service`（常駐模式下另含 `omnitron-owner.service`） |

**重新啟動僅限於當機時觸發**，因此 `up` 與 `down` 仍保有原本的語意。優雅的 `omnitron down` 會以 0 結束並保持停止狀態；發生當機或收到 `SIGKILL` 時則會異常結束並被重新啟動（在 launchd 上為 `KeepAlive={SuccessfulExit:false}`，在 systemd 上為 `Restart=on-failure`）。安裝服務並不會讓您失去 `down` 的控制權。

在耦合模式下，監管程式會執行與 `omnitron up` 所衍生（fork）相同的 `daemon-entry.js` — 單一 daemon 程式碼路徑搭配兩種啟動器 — 且該進入點持有單一執行個體 PID 防護機制，因此兩者永遠不會同時繫結。

## 開發 SDK {#development-sdk}

從 Omnitron 0.4.9 開始，啟動或重新啟動原始碼應用程式會在啟動前重新整理其現有的 esbuild context。即使應用程式原始碼檔案未變更，已修復的套件安裝也會重新解析。CLI 與 RPC 僅對已確認上線的應用程式回報成功；在重試前，請先檢查失敗或進行中的啟動作業。

| 命令 | 結果 |
| --- | --- |
| `omnitron sdk init` | 準備取用端工作區的 pnpm hook 與散發鎖定檔案 |
| `omnitron sdk dev [checkout]` | 選取本機 SDK 並進行監看；`--stack <name>` 啟用對受監看本機應用程式的重新整理；`--reuse-only <digest>` 直接重複使用已驗證的建置而不重新建置 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 建置 SDK、在已審查的基礎設施上啟動已停止的本機工作樹，並持續監看。加上 `--no-watch` 則僅執行單次。 |
| `omnitron sdk status [--stack <name>]` | 驗證匯入並顯示作用中的來源。對於 stack，會將其 SDK 輸出與目前的擁有者世代（generation）與已記錄的重新整理回執進行比對。支援全域 `--json`。 |
| `omnitron sdk prepare [checkout] --check` | 檢查下一個開發選項是否需要復原快照。省略 `--check` 可在取用端仍提供服務時保留該快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 比對擁有者檢查已記錄的 SDK 啟動狀態。省略 `--check` 以確認已認可的啟動。 |
| `omnitron sdk adopt --stack <name> --check` | 在取用端停止的狀態下審查目前的檔案。`--review <digest>` 會接受已審查的狀態，並將先前不確定的嘗試保留在歷史記錄中。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 使用明確的復原產物（rollback artifacts）還原或準備已審查的凍結登錄檔 SDK 轉換 |
| `omnitron sdk vendored` | 還原已提交的 SDK 封存檔，並驗證其鎖定檔案完整性、已安裝檔案與遞移套件 |
| `omnitron sdk recover [--stack <name>]` | 在不重新建置或安裝的情況下，還原保留的 SDK 位元組與相依性繫結 |

每個命令皆接受 `--project-dir <path>`。開發者選項僅限本機。監看器會在 `sdk dev` 的前景執行；儲存選項並不會建立背景監看器。請保持該命令持續執行，或在結束後重新啟動它。

`recover` 需要具備已驗證檔案擁有權的保留轉換，且原始碼應用程式必須已停止。搭配 `--stack` 時，它也會檢查指定的本機 stack。若在建置或安裝中斷前未記錄檔案擁有權，它會拒絕覆寫無關的編輯或輸出。復原僅會還原位元組與繫結，不會重新啟動應用程式或驗證其就緒狀態。在恢復工作前，請先檢查 `sdk status` 與已審查的 stack 狀態。

從 Omnitron 0.4.9 開始，`sdk status` 也會驗證目前的 Turbo 建置輸入、原生 Node 產生器與輸出摘要（digest）。只有在它們與已儲存的建置檢查點相符時，才會回報為最新建置。若原始碼或相依性已變更、建置未完成或檢查點過舊，則需要執行 `sdk dev` 重新建置；檢查操作絕不會安裝、建置或重新啟動應用程式。

SDK 監看使用 Xec Loader 進行檔案系統觀測。從 Omnitron 0.4.9 開始，受監看的目錄與共用檔案會遵循 Turbo 任務圖（task graph）；由 Turbo 輸入決定變更是否需要重新建置。請在 Turbo 中宣告建置輸入，包括產生器與共用設定。不支援或無邊界的監看根目錄會產生明確的錯誤。系統會偵測不可分割的儲存（atomic save）、合併變更，並在建置完成後處理建置期間所做的編輯。產生的輸出與已安裝的相依性不會觸發重複建置迴圈。取消操作會關閉監看器，並等待進行中的建置完成。
請參閱[本機 SDK 開發與登錄檔部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 專案管理 {#project-management}

「專案」（*project*）是一個包含多個具名 stack 的儲存庫。只需註冊該儲存庫一次；子目錄設定會將 stack 貢獻給該擁有者。有關組合方式與安全整合，請參閱[專案與 stack](./projects.md)。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 註冊儲存庫一次 |
| `omnitron project configuration list <project>` | 列出擁有的設定來源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 匯入每個來源 stack；選用的 `--registration` 可保留較舊的命名空間 |
| `omnitron project configuration detach <project> <name>` | 在不重新啟動應用程式的情況下，將已匯入的來源還原為獨立註冊 |
| `omnitron project topology`（選填專案，`--stack <name>`） | 已設定的相依性與涵蓋範圍警告；支援全域 `--json` |
| `omnitron project list`（別名 `proj list`） | 列出已註冊的專案 |
| `omnitron project remove <name>` | 取消註冊（不會刪除檔案） |
| `omnitron project scan` | 掃描應用程式啟動程序並回報其基礎設施需求 |

別名：`omnitron proj` 的作用與 `omnitron project` 相同。

## 堆疊管理 {#stack-management}

*堆疊*（stack）是專案內的具名環境（常見值為 `dev`、`staging`、`prod`）。堆疊會將部署與基礎設施的範圍限定在專案應用程式的子集中。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（別名 `stacks list`） | 所有專案中的所有堆疊（使用 `-p, --project` 篩選） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 建立新堆疊（`-t, --type local\|remote\|cluster`，預設為 `local`；`-a, --apps` 以逗號分隔的名稱或 `all`，預設為 `all`） |
| `omnitron stack delete <project> <stack>` | 刪除堆疊 |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | 堆疊內各應用程式的狀態（以及選用的遠端部署確認等待） |
| `omnitron stack progress <project> [stack]` | 每個堆疊、節點與應用程式的最新遠端傳輸觀測結果，包含其操作 ID 與任何版本 ID |
| `omnitron stack diagnose <project> <stack>` | 啟動前的唯讀先決條件檢查與規劃變更 |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | 管理員預覽或確認[保留的容器觀測結果](#revalidate-local)。會依現況維持應用程式停止或執行。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 管理員在具有保留容器的執行中本機工作樹（working-tree）堆疊上，預覽或確認[本機閘道器 Lua 重新載入](#reload-local-gateway)（`--revalidate` 會在 Docker 重新啟動後進行檢查）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [冷啟動後，無須啟動應用程式即可檢查本機閘道器的變更。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 從已設定的存放區擷取遺失的版本、檢查目標准入（admission），並在本機或遠端堆疊上暫存封存檔 |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | 啟動堆疊。明確指定的版本會成為持久化的本機選擇，後續啟動會重複使用該版本。 |
| `omnitron stack start <project> <stack> --working-tree` | 從已註冊的原始碼啟動已停止的本機堆疊並清除其版本選擇。僅限版本的堆疊會拒絕此選項。 |
| `omnitron stack resume <project> <stack>` | 在已確認的叢集停止後，於節點上恢復保留的版本。部分或未確認的結果會以非零狀態結束。請在 `--json` 輸出中檢查每個節點。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 檢查每個目標。預設會停止應用程式與容器，並保留磁碟區。加上 `--keep-infrastructure` 可僅停止應用程式並保留容器與擁有權。執行時請使用相同的模式與摘要（digest）。 |
| `omnitron stack runtime <project> <stack>` | 顯示執行時期詳細資訊（容器、連接埠） |

僅停止應用程式的維護性停止也會停用自動恢復應用程式，並保留已選取的版本。後端或擁有者重新啟動時不會再次啟動它；請使用明確的 `stack start`。兩種停止模式共用相同的權限、審核、執行圍欄（execution fence）與每節點收據。無法確認保留狀態的舊版遠端節點會阻斷準備作業，而不會收到具破壞性的備援處理。請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

### 本機 Docker 重新啟動後 {#revalidate-local}

如果相同的容器再次恢復健康狀態，但其觀測到的世代（generation）已變更，管理員可以在執行中的後端上檢視相關證據。這需要一個擁有其基礎設施的已註冊本機堆疊、一個保留的配置，以及現有的保留啟動核准。

```bash
omnitron --json stack revalidate sample dev
```

請在預覽中比對專案、堆疊、容器 ID 與變更內容。在決定是否確認之前，請先檢查 `data.launch`。

| 變更內容 | `data.launch` | 確認後的效果 |
| --- | --- | --- |
| 核准仍然相符 | `unchanged` | 已儲存的啟動核准保持為最新狀態。 |
| 僅原生觀測結果不同 | `renew` | Omnitron 會使用該觀測結果續期該核准。 |
| 無法從新證據重現先前的啟動 | `separate-review-required` | 監控系統會收到新的觀測結果。已儲存的啟動保持不變。 |

如果啟動需要個別審核，請使用 `omnitron stack start sample dev --infrastructure preserve --dry-run` 進行檢查。

若要確認，請將確切的 `data.digest` 傳遞給 `omnitron stack revalidate sample dev --review <digest>`。這會再次檢查容器。替換容器或變更擁有者、組態或連入（ingress）繫結都會阻斷確認。這兩個步驟都不會啟動應用程式、佈建容器、選取版本或執行遷移（migration）。

### 重新載入本機閘道器 Lua 模組 {#reload-local-gateway}

在具有保留閘道器容器且為獨立擁有的執行中本機工作樹堆疊上，管理員可以在兩個不同的 40 字元 Git 提交之間，審核並重新載入單一現有的 `lua/*.lua` 檔案（權限模式 `0644`）變更，而無需停止應用程式或替換容器。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

預覽會從本機 Git 物件讀取這兩個提交，驗證 HEAD、Git 索引與即時掛載的檔案是否符合 `--to`，驗證四個唯讀閘道器掛載（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），並傳回 `operation: "reload"`（或當先前已確認的重新載入僅等待監控協調時傳回 `"adopt"`）以及 64 字元的 SHA-256 `digest`。請使用 `--review <digest>` 進行確認：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重新載入會測試 OpenResty 組態、在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下記錄私密意圖收據、傳送一次 `HUP` 訊號、等待同一 master 下的替換背景工作程序（worker），並僅在 `launch` 為 `renew` 時續期已儲存的啟動核准。如果確認期間遺失 RPC 確認回應，CLI 會以非零狀態結束並回傳 `outcome: "unknown"`，且不會自動重試；在採取其他動作前，請先檢查堆疊並再次預覽。

若本機堆疊已停用，請在 `--retained-stop <uuid>` 指定透過 `--keep-infrastructure` 完成且仍有效的停止作業 UUID。請勿同時使用 `--revalidate`。核對所有保留容器的 ID 和啟動時間，以及 Lua 雜湊值。確認時保留相同的提交和停止作業 UUID，並加上 `--review <digest>`。應用程式仍維持停止狀態。閘道器回執不授予移轉 SDK 或資料庫的權限。

### 使用保留的基礎設施重新啟動 {#restart-with-preserved-infrastructure}

對於保留的版本，請在執行前檢查保留啟動：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在經過審核的停止後，請將傳回的摘要用於該次確切的啟動：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留啟動會重新檢查版本准入與原生基礎設施證據。它會略過佈建、設定、遷移、靜態上傳與環境佈建；若有任何不相符之處，將會拒絕啟動。執行時期或安裝路徑的變更可能會使先前的摘要失效，進而需要重新審核。

`stack stop --keep-infrastructure` 會持久化地選取保留原則。普通的啟動或自動啟動無法在未經明確指定的情況下以協調（reconciliation）取代它。明確指定的 `--infrastructure reconcile` 是一項需單獨審核的佈建、設定與遷移作業。有關責任邊界，請參閱[基礎設施擁有權](./infrastructure.md#infrastructure-ownership)。

在首次啟動前或變更環境後：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Console 中的 **Stacks → Diagnose** 下會顯示相同的報告。JSON 包含 `checkedAt`、`durationMs`、`status`、結構化的 `checks` 以及明確的 `deferred` 涵蓋範圍。結束代碼 `0` 表示先決條件檢查通過（可能包含計畫中的建立/下載項目）；`1` 表示發現阻斷項目；`2` 表示證據不完整或請求失敗。先決條件檢查成功並不代表保證資料庫遷移或應用程式啟動成功，且不會執行任何佈建或遷移。

本機 Docker 檢查包含已宣告的容器擁有權、規格變更、健康狀態、映像檔與具名磁碟區可用性、繫結掛載（bind mount）以及主機連接埠衝突。遠端目標主機檢查仍會明確標示為不完整；`infra inspect` 與 `node check` 可提供互補的證據。專案組態為常駐程式（daemon）已載入的組態；編輯專案組態檔後請重新載入。

### 將已停止的堆疊移至已審核的節點 {#move-a-stopped-stack}

| 命令 | 確立的項目 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在合格的建置機器上擷取可攜式部署宣告。 |
| `omnitron stack review-host-bindings <project> <stack>` | 讀取該版本與接收端的公開主機組態及單元摘要。 |
| `omnitron host-config attest <profile>` 與 `omnitron host-config receive <ticket>` | 證明（attest）已安裝的私密組態，並授權在 Linux 接收端上進行短期被動安裝。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收端的票證（ticket）安裝已審核的主機組態。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用從標準輸入讀取的加鹽（salted）指紋，針對錢包檢查已核發的 Monero 主網子地址。 |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 審核已停止堆疊的版本與接收端。將傳回的摘要傳遞給 `--review` 即可記錄該配置（使用 `stack confirm-start --journal-run <ids...>` 確認啟動）。 |

配置決策會識別目的地。請在啟動後驗證執行時期健康狀態與應用程式資料。[版本生命週期](./releases.md)

## 應用程式生命週期 {#app-lifecycle}

`omnitron watch` 控制單一應用程式的原始碼觀測。使用 `omnitron watch status <app>` 可檢查其註冊狀態，使用 `omnitron watch suspend <app>` 可在處理程序執行期間暫停觀測，並使用 `omnitron watch resume <app> <receipt>` 還原該註冊以利後續變更。

這些命令接受 `[app]` 引數。若未指定應用程式，則會對**所有**受管理的應用程式執行操作。

`start`、`stop` 與 `restart` 僅輸出文字，且在開始動作前會拒絕 `--json` 與 `OMNITRON_OUTPUT=json`。請使用 `omnitron list --json` 以取得結果應用程式狀態的結構化觀測資料。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron start [app]` | 透過執行中的常駐程式啟動具名應用程式。全機群（fleet-wide）啟動也可以啟動已停止的常駐程式。 |
| `omnitron stop [app] [-f]` | 停止選取的應用程式。傳入 `--force` 可請求強制停止。 |
| `omnitron restart [app]` | 停止 + 啟動 |
| `omnitron reload [app]` | 一次重新載入一個子程序來重新載入具名的受監管應用程式。傳統應用程式會重新啟動。目前的批次命令會叫用完整重新啟動。 |

使用完整應用程式名稱（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`），可將請求限制在單一處理程序群組。現有的應用程式會使用其已註冊的啟動定義，在專案重新載入後亦然。當兩個堆疊共用同一個簡稱時，操作員必須選取完整名稱。當遺失已註冊的控制代碼（handle）時，start 與 restart 會接受來自其相符專案與堆疊的宣告。如果具名啟動無法連線到常駐程式，將會以錯誤結束。使用 `omnitron up` 啟動常駐程式時，也可以啟動其已設定的堆疊。使用 `omnitron stop all` 可針對每個受管理的應用程式執行停止。這些操作需要有回應的常駐程式。在出現常駐程式無法使用訊息或連線中斷後，請務必使用 `omnitron list --json` 確認觀測到的應用程式狀態，切勿盲目重試。若要明確關閉常駐程式，請使用 `omnitron down`。

具名的 `stop` 控制的是目前的處理程序群組；它**不會**在已啟用的堆疊中持久化儲存應用程式排除設定。後續的堆疊啟動或開機復原可能會再次啟動該應用程式。請勿將成功的停止收據視為連接埠或工作負載身分會持續保留給替換項目的保證。`stack stop` 會為**整個堆疊**記錄持久化意圖；它不能替代在同層應用程式保持作用中時排除單一應用程式的做法。[限定範圍擁有者合約](./backend-handoff.md#owner-compatibility)提供了較底層的圍欄，但公開的每應用程式生命週期尚未公開該保證。

## 資訊 {#information}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron list`（別名 `ls`） | 每個應用程式一列，接著每個拓撲程序一列 |
| `omnitron status` | 整個背景服務的概覽（應用程式、執行時間、Leader、基礎設施） |
| `omnitron config [--json]` | 印出解析後的生態系設定 |
| `omnitron init [--force]` | 在目前目錄中寫入入門範本。覆寫現有設定需要確認或明確加上 `--force`。 |
| `omnitron init --existing --check` | 預覽現有套件或工作區的框架宣告與設定。 |
| `omnitron init --existing` | 寫入空的應用程式與堆疊設定以供註冊。 |

使用 Ctrl+C 取消覆寫提示會保留現有設定，並以狀態碼 `130` 結束。非互動式取代需要加上 `--force`。從 Omnitron 0.4.15 開始，`--automation`、`--database` 與 `--service` 可為新的[專案入門範本](./projects.md#choose-a-project)選擇獨立的功能。針對現有工作區，請參閱[註冊步驟指南](./projects.md#bring-an-existing-project)。

**解讀 `omnitron list` 的子列。** 每個縮排的列都是應用程式程序拓撲中的一個項目，而其中兩個欄位所傳達的資訊是單一數字無法表達的。

集區項目（宣告 `instances > 1` 的項目）會執行多個程序，該列會印出其中一個程序的 PID，因此也會同時印出即時的 worker 數量：`transform (worker) ×2`。當該數量與拓撲所宣告的數量產生偏移時，會以黃色顯示為 `×1/2`；`doctor` 也會將相同的偏移回報為一項診斷結果。

當沒有任何機制計算該列的重啟次數時，`RST` 會顯示 `-` 而非 `0`。監管程序（supervisor）會為每個子程序保留重啟次數，而集區並非監管程序的子程序，因此對於集區列而言，如實的答案就是未進行追蹤。若顯示 `0`，會讓「從未重啟」與「未計算」看起來毫無差別。

`UPTIME` 是該列所印出 PID 對應程序的執行時間，而非整個應用程式的執行時間。在一個已執行一週的應用程式底下，若某個子程序在一小時前重啟，該欄位會顯示為一小時。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

此指令使用與 Console **System** 相同的有界收集器。具名節點會透過已驗證的網格進行查詢。JSON 輸出包含目標、收集計時、完整性以及完整快照。可檢查 `snapshot.unanswered` 以了解各個收集器的失敗情況。結束代碼 1 表示讀數無法取得、已過時、不完整，或主機時鐘超前過多。即便如此，JSON 仍會包含所有成功的測量數據。

堆疊啟動也會在 JSON 中揭露其結果。`outcome: "confirmed"` 要求堆疊處於執行中、所有回報的應用程式皆在線上，且沒有缺少的基礎設施或節點。部分回應會包含受影響的資源，並將結束代碼設為 1。傳輸逾時會使結果處於未確認狀態。在重試請求之前，請先檢查堆疊與部署歷史紀錄。

## 監控 {#monitoring}

常駐模式會使用獨立的擁有者與後端守護服務。關於事前準備、當機復原、系統範圍以及擁有者失敗邊界，請參閱[後端替換](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

即時追蹤日誌。省略 `[app]` 可讀取背景服務本身的日誌。

| 選項 | 效果 |
| ------ | ------ |
| `-f, --follow` | 串流顯示新日誌項目 |
| `-n, --lines <N>` | 顯示最後 N 筆項目（預設 `50`） |
| `-l, --level <lvl>` | `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 的最低嚴重等級。使用 `unknown` 或應用程式自訂等級時則進行精確比對。 |
| `-g, --grep <pattern>` | 依訊息正規表示式篩選 |
| `--file` | 從日誌檔案讀取（背景服務離線時自動退回此模式） |
| `--node <name-or-id>` | 從已註冊的遠端節點讀取複寫紀錄；絕不會退回本機檔案 |

進行正式環境診斷時，請使用完整的應用程式控點（handle）：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 會透過登錄檔解析節點名稱或唯一 ID 前綴，並使用與 Console 相同的 `OmnitronLogs.streamLogs` 合約。`--node` 與 `--file` 互斥。若要查詢本機，請省略 `--node`。JSON 輸出會記錄來源與節點；空的結果並不代表沒有任何請求發生。

### `omnitron monit` {#omnitron-monit}

互動式終端機儀表板，顯示每個程序的即時狀態、CPU、RSS 記憶體以及重啟次數。按 `q` 即可離開；不支援 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

來自 `titan-health` 指標的綜合背景服務與應用程式健康狀態報告。省略 `[app]` 可取得完整的背景服務摘要；支援 `--json`，且當整體狀態為降級（degraded）或不健康（unhealthy）時，會以非零狀態碼結束。

### `omnitron metrics [app]` {#omnitron-metrics-app}

目前 CPU、記憶體、延遲、RPC 計數器以及指標儲存確認（`storage.status`）的快照。支援 `--json`。

| 選項 | 效果 |
| --- | --- |
| `--local-postgres-waits` | 使用本機控制平面 PostgreSQL 設定檔檢查彙總等待時間與資料表計數器 |

### `omnitron telemetry reset` {#telemetry-reset}

管理員可透過 CLI 或 Console 分別清除指標和作業記錄。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理員可使用預設選項 `--dry-run` 查看所選歷程記錄的大小。`--scope` 可設為 `metrics`、`logs` 或 `both`。重設會永久刪除控制器 PostgreSQL 資料庫中所有應用程式的所選歷程記錄，包含同步副本。稽核記錄、檔案與遠端資料庫均會保留。重設後仍可能出現佇列中的記錄和新記錄。

請在兩分鐘內使用相同的工作階段與範圍，透過 `--review <uuid>` 確認一次。若未收到回應，請使用相同範圍與 `--receipt <uuid>` 查詢回執。請勿重新執行重設。

### `omnitron health-check [app]` {#omnitron-health-check-app}

檢查應用程式回報的健康狀態、宣告的就緒狀態以及 HTTP/TCP 可用性。即使程序仍在執行或回傳 HTTP 200，也無法覆寫失敗的應用程式檢查。若未指定應用程式名稱，則會涵蓋所有本機應用程式與已宣告的堆疊基礎設施。

使用 `omnitron --json health-check [app]` 可取得相同的結構化報告。當有任何檢查呈現降級或不健康狀態時，人類可讀模式與 JSON 模式皆會以狀態碼 1 結束；JSON 輸出會保留個別檢查項目及其原因。

### `omnitron discover` {#omnitron-discover}

透過 `OmnitronDiscovery.scanAll` 掃描本機 Docker 容器與已註冊的 SSH 主機，以找出尚未納入登錄檔追蹤的 Omnitron 受管程序與容器。在納管現有叢集時非常實用。

## 擴展 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

調整執行中 bootstrap 應用程式內單一已宣告程序集區的大小。必須指定程序名稱；傳統應用程式與單例程序無法調整大小。數量必須為正的安全整數。固定集區可接受 1 到其設定的 `maxInstances` 之間的數值（若未設定最大值，則為宣告的大小）。自動集區會保留其宣告的初始大小作為最小值，並使用其設定的最大值，若未設定則為初始大小的四倍。

此操作會變更執行時期的成員數量，直到下次重啟為止。它不會改寫應用程式設定；重啟後會恢復為宣告的大小，且自動擴展仍會保持啟用。結果會回報所選集區的實際觀測數量。針對代理程式（agent），`omnitron --json scale <app> <count> --process <name>` 會回傳請求、觀測結果以及 `lifetime: "until-restart"`。若已分派的請求逾時或結果未知，請在重試前先檢查該集區狀態。

擁有者必須宣告支援 `processPoolResize@1`。較舊版本的擁有者會拒絕此請求，且不會變更應用程式。僅更新後端並不會為執行中的擁有者新增此功能。

## 診斷 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

對整個安裝環境進行一次全面檢查，並連同識別問題的證據與修復問題的指令一併回報。

它會直接讀取資料庫而非透過背景服務，因為即使背景服務的結構描述（schema）已遺失，它依然能正常回應 RPC 請求。

**檢查項目。** 每項診斷結果的 `id` 都會以其所屬領域開頭，因此下表即為輸出中所使用的相同清單：

| 領域 | 檢查內容 |
| ---- | ---------------- |
| `daemon` | 是否回應、回應速度、近期是否重啟，以及是否正在彙總指標 |
| `app` | 受管應用程式及其子程序，以及它們宣告的連接埠與實際回應的連接埠是否一致 |
| `disk` | 執行個體檔案系統的可用空間，以及 Linux RAID 或 NVMe 健康狀態。[檢查儲存空間警示](./diagnostics.md#host-storage-health)。 |
| `infra` | 基礎設施容器、其健康狀態、發佈的連接埠，以及已從堆疊分離的容器 |
| `db` | 可連線性、背景服務所需的資料表、待執行的遷移（migration），以及異常膨脹而非單純龐大的資料表 |
| `build` | 比建置輸出更新的原始碼、從未建置過的原始碼，以及比目前執行建置版本更舊的背景服務 |
| `webapp` | Console 是否正常提供服務，以及其代理伺服器是否能連線至背景服務 |
| `logs` | 當日錯誤中是否由單一訊息佔據主導；是否雖無單一訊息主導但重複出現的情況佔主導；日誌行是否重複儲存兩次；是否有某項操作正無止盡地重試 |
| `alerts` | 已啟用但運算式永遠不會觸發的警示規則 |
| `metrics` | 是否有任何 CPU 或記憶體讀數傳入 |
| `project` | 所有已註冊專案的設定，直接從檔案讀取而非從背景服務取得 |
| `auth` | 哪些 RPC 方法無須憑證即可回應，以及背景服務是否可從此主機外部連線 |
| `doctor` | 因自身原因而失敗的檢查，確保任何缺漏都不會默默發生 |

| 選項 | 效果 |
| ------ | ------ |
| `--json` | 機器可讀的輸出（見下文） |

當任何診斷結果的嚴重等級為 `error` 時，結束代碼為 `1`，因此適合作為 CI 閘道（gate）。

**「未發現問題」的含義。** 無法執行的檢查會與已執行且未發現問題的檢查分開回報：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

無法連線的資料庫會導致五項檢查無法執行，而無回應的背景服務則會導致七項檢查無法執行。若沒有該區段，靜默的檢查缺漏與完全健康的結果在輸出上會看起來一模一樣，進而將維運人員引導至完全相反的判斷方向。

在 `--json` 中，相同的區分則體現在兩個欄位上：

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

`ok` 代表「未發現任何問題」；`complete` 代表「所有項目皆已檢查」。只讀取 `ok` 的閘道無法區分健康的安裝環境與未經檢查的安裝環境。

診斷結果會帶有穩定的 `id`——例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 項目會列出該檢查原本會回報的 ID，若該檢查會回報多個項目，則以 `prefix.*` 表示。

`project.config-unloadable` 值得在實際遇到前先行了解：面對無法載入的設定時，背景服務會拒絕啟動，而不是在沒有任何應用程式的情況下啟動，因此這項診斷結果正是您在該專案目錄執行 `omnitron up` 失敗時會看到的訊息。此檢查會直接讀取檔案而非詢問背景服務，因為持有數小時前所載入設定的背景服務，無法告訴您該檔案在之後是否已被編輯過。

### `omnitron inspect <app>` {#omnitron-inspect-app}

針對單一應用程式的深度診斷——包含公開的服務、記憶體分佈以及待處理請求。

| 選項 | 效果 |
| ------ | ------ |
| `--graph` | 呈現即時 DI 相依性圖表，而非記憶體／服務資訊 |
| `--format <mermaid|dot|json>` | 圖表格式（預設 `mermaid`） |
| `--focus <token>` | 將圖表限制在單一權杖（token）及其閉包（closure）範圍內 |
| `--direction <ancestors|descendants|both>` | 閉包方向（預設 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在受管應用程式上呼叫 RPC 方法：

```bash
omnitron exec api users findById u_42
```

當引數看起來像 JSON 時會以 JSON 格式解析，否則視為字串。

### `omnitron env <app>` {#omnitron-env-app}

顯示應用程式經過解析後的環境變數（合併專案、堆疊與個別應用程式的覆寫設定後），預設會遮罩密鑰值。支援 `--json`。

| 選項 | 效果 |
| --- | --- |
| `--reveal` | 以明文顯示密鑰值（僅限 `admin`；會呼叫 `OmnitronDaemon.revealEnv` 並在稽核軌跡中寫入一筆紀錄） |

## 遠端背景服務 {#remote-daemons}

本機與遠端節點皆可使用相同的[角色與程序檢查](#check-a-running-node)。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 註冊遠端節點（預設連接埠 `9700`） |
| `omnitron remote remove <alias>` | 取消註冊 |
| `omnitron remote list` | 列出已註冊的遠端節點 |
| `omnitron remote status <alias>` | 檢查執行中的角色、擁有者觀測結果與應用程式程序 |

## 機群操作 {#fleet-operations}

彙整所有遠端主機（以及本機常駐程式）的資訊。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron fleet status` | 顯示整個機群的狀態 |
| `omnitron fleet health` | 顯示整個機群的健康狀況 |
| `omnitron fleet metrics` | 顯示整個機群的彙整指標 |

針對已註冊的 Linux 系統，請參閱[交付與轉換](./cluster.md#linux-system-delivery)。
針對應用程式資產，請參閱[閘道暫存與發佈](./releases.md#prepare-gateway)。

## 叢集（主節點選舉） {#cluster-leader-election}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron cluster status` | 顯示已確認的授權狀態、原因、租約時效、紀元（epoch）以及受接收者隔離（recipient-fenced）的操作。支援 `--json` |
| `omnitron cluster step-down` | 以管理員身分釋放目前的租約 |

叢集操作需要在常駐程式設定中啟用 `cluster.enabled: true`。

## 機密資訊（靜態加密） {#secrets-encrypted-at-rest}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron secret set <key>` | 使用隱藏的終端機輸入或標準輸入（stdin）儲存機密資訊 |
| `omnitron secret set <key> --stdin` | 明確使用標準輸入（stdin），適用於自動化流程 |
| `omnitron secret get <key>` | 讀取已解密的機密資訊 |
| `omnitron secret list` | 列出所有金鑰（隱藏值內容） |
| `omnitron secret delete <key>` | 刪除機密資訊 |

常駐程式會將加密封套儲存在其 SQLite 狀態存放區中；先前的
`~/.omnitron/secrets.enc` 則是舊版的遷移來源。執行中的常駐程式擁有保存庫（vault）的
寫入權限。遭拒絕的 RPC 寫入絕不會退回改動其檔案。

省略值參數即可在終端機中以不回顯的方式輸入，或是透過 stdin 從安全來源傳入。
輸入大小上限為 64 KiB；結尾的一個 LF 或 CRLF 會被移除。空白輸入以及同時提供
位置參數與 `--stdin` 的衝突來源會遭到拒絕。位置參數值仍維持相容，但會發出警告，
因為 Shell 歷史紀錄與處理程序引數可能會將其暴露。`secret get` 會刻意印出機密值；
請僅在確實需要該輸出時使用。

請將參照保留在專案設定中，例如
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。參照會限制哪個應用程式能取得該值。
請勿將憑證放入原始碼檔案、前端套件（bundle）或指令引數中。靜態加密並不能免除
保護保存庫密碼片語、狀態備份與主機帳號的責任。

遠端部署會透過 Xec 的 SSH stdin 通道傳送解析後的設定與遷移環境變數，而非將憑證嵌入指令引數中。
現有的部署租約仍會對這些操作進行隔離保護。節點設定會具體寫入私有檔案（權限 0600），
讓應用程式能夠獨立於控制器重新啟動；該主機的管理員可以讀取這些檔案。遷移輸出
會使用共用的診斷遮罩器（redactor），但應用程式本身仍必須避免直接印出機密值。
失敗或中斷的遷移不會自動重試：請先檢查其帳本（ledger），再決定是否重新執行。

## 部署 {#deployment}

### 專案部署 — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` 會執行已註冊的單步驟部署管線（會依據
`OMNITRON_DEPLOYMENT_TARGET` 進行檢查——請參閱
[驗證部署回條](./releases.md#deployment-target)），或執行原生且經審查的
不可變發行版本替換：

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

您也可以透過 `omnitron stack start <project> <stack> --release <id>` 直接部署或復原（roll back）
已建置的發行版本。回復至先前的發行版本時，會使用相同的審查工作流程並指定先前的 ID。
針對本機堆疊，請參閱[釘選本機堆疊](./releases.md#pin-a-local-stack)。

`omnitron deploy app` 與 `omnitron rollback` 屬於保留的拒絕操作：它們會以非零狀態碼結束
且不會變更應用程式，因為過去依個別應用程式執行的路徑既無法安裝指定的版本，也無法還原
較早的產物（artifact）。對應的 RPC 變更操作同樣會在更動資料庫或處理程序之前予以拒絕。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

建置應用程式產物而不進行發送或啟動。若要建置包含原始碼提交、資訊清單（manifest）
與閘門（gate）的發行版本，請使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

顯示此機器上每個 Tor 容器的 Tor 隱藏服務 onion 位址，
或縮小範圍至單一 `[project]` 與 `[stack]`。支援全域 `--json` 選項。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## 基礎設施 {#infrastructure}

管理依據每個應用程式的 `omnitronConfig.infrastructure` 所佈建的基礎設施容器
（Postgres / Redis / MinIO / 自訂）。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 佈建並啟動所有基礎設施服務 |
| `omnitron infra down` | 移除目前獨立設定所擁有的容器並保留其磁碟區（volume）。舊版的 `--volumes` 選項會遭到拒絕。 |
| `omnitron infra status [--stack <project>/<stack>]`（別名 `infra ps`） | 檢查此主機，或解析已註冊的堆疊並顯示其本機容器或遠端各節點的觀測結果。[讀取清冊](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 檢視單一或所有基礎設施服務的日誌 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 開啟本機堆疊的 PostgreSQL Shell 或執行單次 SQL 指令。此指令會傳回用戶端的結束狀態碼。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 開啟本機堆疊的 Redis Shell 或在選定的資料庫中執行 Redis 指令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 指定 `--stack` 時，會透過已註冊的堆疊擁有者（`OmnitronProject`）進行遷移審查（`--dry-run`）、執行（以 `--keep-infrastructure` 停止應用程式後使用 `--review` + `--request-id`）或檢查狀態（`--status`）。在獨立生態系統中未指定 `--stack` 時，則會依相依性順序執行工作區中的 `pnpm run migrate` 指令碼。請參閱[資料庫遷移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用現有的磁碟區重新建立擁有的容器。 |

直接變更基礎設施需要獨立安裝環境。對於宣告具名堆疊的專案，請使用專案與堆疊生命週期來佈建或移除容器。已加入的節點必須透過叢集生命週期協定獲得准入（admission）。直接的容器操作會在移除前驗證擁有權並使用觀測到的 Docker ID。

## 管線（Xec 自動化） {#pipelines-xec-automation}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | 離線驗證 JSON 定義及其相依性圖譜 |
| `omnitron pipeline list` | 列出所有管線 |
| `omnitron pipeline show <id>` | 檢查單一定義及其目前修訂版本 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 建立 JSON 定義，或在不覆寫並行編輯的情況下替換其經審查的修訂版本 |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | 持久化穩定的已審查請求而不執行它 |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 認領並執行一次已準備好的請求 |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 從已審查的檢查點繼續執行，而不重播已完成的工作 |
| `omnitron pipeline reconcile <runId>` | 檢查遠端啟動回條而不分派新工作 |
| `omnitron pipeline run <id> [--params-file <file>]` | 讀取目前的修訂版本並提交執行 |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | 檢查步驟、嘗試次數、狀態、保留的輸出以及選用的 Shell 回條驗證 |
| `omnitron pipeline cancel <runId>` | 請求取消並等待其擁有的執行結束 |

所有管線 RPC 方法皆需要 `admin` 權限。參數僅作為資料處理，而非原始碼替換。失敗、已取消與中斷的執行會使狀態指令傳回非零結束碼。有關定義、限制與復原行為，請參閱[Xec 自動化](./automation.md)。

## 備份 {#backups}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron backup create [database]` | 備份單一資料庫，或在不帶引數時備份本機佈建的所有堆疊資料庫 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 擷取單一儲存桶目前的物件內容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 擷取單一堆疊的 onion 身分識別 |
| `omnitron backup full` | 走訪此主機上的堆疊資料庫、宣告的 MinIO 儲存桶、Tor 金鑰與常駐程式狀態 |
| `omnitron backup list` | 列出備份及其 ID、堆疊、目標與儲存桶 |
| `omnitron backup restore <id>` | 還原至已記錄的來源 |
| `omnitron backup schedule <target> <cron>` | 排程單一資料庫、`all` 資料庫或 `full` 完整備份週期 |
| `omnitron backup schedules` | 顯示已設定的排程、最新執行結果與下次執行時間 |
| `omnitron backup unschedule <target>` | 移除排程 |

若要從定期的 `all` 或 `full` 備份週期中略過某個本機資料庫，請在擁有該排程的常駐程式上設定[排程資料庫排除項目](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 會識別僅供手動備份使用的資料庫。其 JSON 輸出包含已載入的 `scheduledDatabaseExclusions` 以及每個備份週期的 `excludedDatabases`。手動執行 `omnitron backup create catalog/dev/cache` 仍會擷取所選取的資料庫。

進行資源備份時請明確指定專案與堆疊。當應用程式寫入端停止時，所保留的基礎架構仍可定址。常駐程式會驗證容器擁有權並使用其不可變 ID。封存索引會記錄專案、堆疊與儲存桶；還原作業若遇到無法使用的來源會直接拒絕，而不會改選其他堆疊。沒有來源中繼資料的舊版封存檔需要剛好存在一個符合條件的本機目標。舊版物件封存檔則參照 `storage` 儲存桶。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

建立與還原作業皆需要管理員權限。CLI 與 Console 用戶端共用 `OmnitronBackups` Netron 合約；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 完整備份週期會獨立回報每個目標，包括未宣告的儲存桶清單與失敗項目。其涵蓋範圍為接收端常駐程式上已佈建的資源，不會自動聯繫遠端常駐程式。MinIO 儲存桶清單來自堆疊宣告的 `buckets`。明確的產出物擷取則可指定同一已佈建服務上的其他儲存桶。

物件內容會以受限平行度串流通過共用的備份管線。每次作業皆擁有私有的憑證目錄；憑證不會出現在主機指令引數中。快照僅在傳輸與封存檔驗證完成後才會發佈。複製期間清單變更、不支援的物件名稱，以及在可攜式檔案系統上發生衝突的名稱，都會導致明確的失敗。

這些物件封存檔保留的是目前的位元組內容，而非 S3 版本歷史記錄、政策、物件中繼資料或標籤。完整備份週期並非跨服務的不可分割快照。若應用程式需要一致性，請先靜止寫入端。還原會覆寫已封存的鍵值、保持其他鍵值不變，且需要已存在的儲存桶。若還原作業中斷，請先協調目標端再恢復寫入端運作。

資料庫傾印會使用私有暫存檔案，並為本機程序、壓縮、檔案寫入與發佈設定單一期限。預設的資料庫傳輸時間預算為每次傾印或還原 30 分鐘。請在各常駐程式上進行設定，詳情請參閱[資料庫備份原則](./configuration.md#database-backup-policy)。目的地檔案會以獨佔方式建立，絕不會覆寫既有檔案。在確認發佈成功之前，檔案內容與其所在的目錄都會進行同步。若無法確認發佈或建立索引，系統會保留完整的目的地檔案，並在錯誤訊息中指出該檔案名稱與不確定狀態。請在重試作業前先檢查該路徑與備份索引。

歷史的 `.meta.json` 記錄僅在 SQLite 索引持久確認相同的身分識別與中繼資料後才會被移除。若發生資料庫錯誤、記錄衝突或檔案移除失敗，系統會保留來源以便日後重試。此機制旨在保護索引，並不會驗證封存檔是否能成功還原其應用程式資料。

失敗的請求、部分擷取以及空的擷取週期都會回傳非零的 CLI 結束狀態碼。還原與排程變更需要明確的確認回應。讀取指令會區分遺失的診斷資料與空索引，且在沒有任何備份或排程時仍會顯示未受涵蓋的堆疊。先前失敗的排程週期在其他方面皆成功的狀態查詢中，仍會以警告形式呈現。

`omnitron backup schedules` 會在排程與其最近執行結果旁回報有效的資料庫傳輸時間預算；`--json` 會回傳相同的診斷資料。時間預算到期屬於作業失敗，絕不會視為成功的部分備份。PostgreSQL 還原會忽略個人的 `psql` 啟動檔案，並在遇到第一個 SQL 錯誤時立即停止。無論是 SQL 錯誤還是逾時，都不會復原已套用至目標的陳述式：還原作業並非單一交易。請維持寫入端停止狀態並檢查目標端，再決定是要重新還原或採用其他復原方式。

本機 Docker 用戶端結束並不代表其容器內的指令已經停止。管線會回報未解決的清理狀態，而不會宣稱其已終止。資料庫時間預算適用於此常駐程式上的每次 PostgreSQL 傾印或還原；S3 傳輸與 Tor 封存則有各自獨立的限制。目前尚未實作個別資料庫覆寫與經過驗證的容器內 exec 終止功能。

### 檢查並協調單一作業 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起提供。** 這些指令公開了現有的 `OmnitronBackups` 作業合約。它們使用與控制器相同的回執，並沒有獨立的 CLI 工作登錄表。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 會列出未完成的備份與還原嘗試。若傳入完整 UUID，則會讀取該次嘗試的資料，包括其終端歷史記錄。檢查作業為唯讀。取消與協調作業需要管理員權限以及所檢查到的確切修訂版本。過時的修訂版本會直接失敗，而不會擷取較新的版本並重複該動作。

`reconcile` 會觀察同一執行程序；它絕不會重複傾印或還原。`cancel` 會要求擁有者停止該次嘗試並等待其限時確認。成功的協調作業可能會回傳**失敗**的備份：這表示已確認其執行已停止，而非已建立封存檔。未完成或未知的結果會回傳非零結束代碼與 `BACKUP_OUTCOME_UNCONFIRMED`，並在 JSON 錯誤中包含完整回執。未經審查的嘗試會保留其資源佔用。當未確認建立時，兩個指令都不會升格未完成的封存檔，也不會虛構容器 ID。

在以 `982499fb` 建置的後端中，逾期的資料庫傳輸會帶有代碼 `BACKUP_DEADLINE_EXCEEDED`。採取行動前請先讀取其 `state`。`failed` 回執確認執行已結束。`unknown` 回執表示已超過期限且執行仍需要協調。作業 UUID 會將回執連結至包含傳輸階段與封存檔位元組計數的常駐程式診斷資訊。在較早的建置版本中，若回執僅回報 `BACKUP_FAILED`，請查詢對應的排程週期或常駐程式錯誤。

### 審查未知狀態的備份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起提供。** 當執行器協調無法確定資料庫備份的結果時，管理員可使用 `omnitron backup acknowledge` 來允許新的備份，同時不對舊備份是否成功、失敗或停止做出宣告：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

此指令會在原始回執中記錄已驗證的操作者、原因、時間戳記與受審查的修訂版本。其狀態仍維持為 `unknown`；沒有完成證據或經認證的封存檔。現有的封存檔與未解決的暫存檔案會保持原樣。舊的作業 ID 無法再次執行。**新的**備份 ID 可以佔用該資料庫，而在原生協調確認舊的執行已停止或不存在之前，該資源上的還原與其他影響性作業仍會遭到封鎖。當控制器仍擁有該次嘗試或正在準備執行時期交接時，會拒絕審查。`backup operations` 會繼續顯示已審查的未知嘗試。

結束狀態碼為零僅確認該審查已提交。在回應中斷後，請檢查原始回執，而非使用較新的修訂版本重複該決定。取消與協調作業仍保有各自的結果檢查機制。

對於早於此 RPC 版本的控制器，`--offline` 會使用相同的作業日誌。它要求透過正常生命週期停止所有受管服務、具備已記錄擁有者的正常關機與原生程序證據，以及所選取的執行時期支援備份審查。此指令本身**不會**停止服務。採用此路徑前請先準備好維護時段與回復方案；在支援該功能的控制器上，正常的線上指令並不需要關機。

一旦記錄了審查，執行時期選取、後端替換與復原作業都會拒絕無法保留其歷史記錄與還原限制的控制器。即使應用程式發行版本或執行擁有者退回先前的版本，回復仍必須保留相容的後端。這是一項准入決定，而非對遺失執行回執的修復。

排程會在常駐程式重新啟動後持續保留；當常駐程式停止運作時不會執行排程。進行中的擷取、還原與排程保留作業會阻擋後端交接。準備階段會暫停排程准入，而中止的交接會重新啟用持久化的排程。

Omnitron 0.4.9 亦會對明確的 `OmnitronBackups.deleteBackup` 作業進行隔離保護。封存檔移除是非同步的，因此大型檔案刪除不會中斷 RPC 或心跳訊號。單一封存檔的還原與刪除會循序執行；彼此獨立的封存檔則維持獨立。刪除作業僅在其檔案與索引項目皆移除後才會獲得確認。若發生失敗，請在重試前先檢查回報的 ID：檔案可能已被移除，而索引仍保留未完成的清理狀態。列表查詢絕不會隱式完成該刪除作業。

## Kubernetes {#kubernetes}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 調整 Deployment 的複本數規模 |

## 節點（基礎設施機器） {#nodes-infrastructure-machines}

註冊實體／虛擬機器以進行叢集批量維運與遠端部署。與 `remote daemons` 不同的是，節點是指可能正在執行或未執行背景服務（daemon）的 SSH 目標主機。

| 命令 | 效果 |
| ---- | ---- |
| `omnitron node list`（別名 `ls`） | 列出已註冊的節點與最後觀測到的連線狀態。`--json` 會在 `data.nodes` 中回傳完整 ID。 |
| `omnitron node add ...` | 註冊節點（請參閱下方旗標） |
| `omnitron node update <id> ...` | 更新節點設定 |
| `omnitron node remove <id>`（別名 `rm`） | 移除節點 |
| `omnitron node check [id]` | 連線能力檢查（若省略則檢查所有節點） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 金鑰 |
| `omnitron node reconcile <node>` | 檢查歷史未驗證的指標；僅限管理員使用 |
| `omnitron node alert-drill <node> [--reconnect]` | 從一個已納管的 worker 排程並驗證[標記的測試事件](./observability.md#alert-drill)。需要管理員權限。 |

使用 `omnitron --json node list` 進行叢集自動化操作。每個節點皆包含其完整 ID、端點、執行時期、標籤及最新狀態。若狀態為 null，表示控制器尚未取得任何觀測結果。此命令亦相容於較舊版本的控制器。

負責解讀原始節點檢查結果的瀏覽器與 CLI 工具，可以從 `@omnitron-dev/omnitron/node-check` 匯入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck`／`OmnitronFinding` 型別。它會將每項觀測結果分類為 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，確保 SSH 逾時或格式錯誤的輸出絕不會被誤判為 `not-installed` 或 `not-running`。

針對 SSH 金鑰驗證，節點登錄庫會保存檔案參照或經加密的私鑰。讀取或編輯節點時，內嵌金鑰會顯示為 **Keep stored key**。變更節點的主機、連接埠或 SSH 帳號時，必須明確選擇憑證。既有的內嵌金鑰會在啟動時移轉至保存庫（vault）。若保存庫無法使用，系統會保留原始憑證以便復原，且控制器會回報待處理的移轉狀態。

除非提供 `--restore`，否則 `node reconcile` 為唯讀操作。它會使用原始時間戳記、數值與正規化標籤，將保留的來源取樣與 PostgreSQL 進行比對。相符的取樣會重複使用；遺失的取樣則會透過 Titan 的持久性儲存交易進行還原。來源僅在該交易提交後才會接受證明。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 預設為 `1`，可接受 `1..2000`；每一頁最多包含 256 筆項目且不超過 2 MiB。JSON 輸出包含計數、未解決的來源資料列及一個 `continuation` 物件。請使用 `--after`、`--through` 與 `--epoch` 接續其 `after`、`through` 與 `epoch`。若確認回條失敗，請使用相同的游標重試。重複執行已完成的修復不會產生新的取樣。

來源必須支援對帳通訊協定。沒有未驗證項目的舊版節點會以無操作（no-op）回應。對於存在缺漏的舊版節點，請準備相容的更新或經過審查的維護 worker；此命令不會在背景靜默執行 SSH 程式碼。請參閱[歷史對帳](./cluster.md#reconcile-historical-metric-receipts)。

### `omnitron node add` 旗標 {#omnitron-node-add-flags}

| 旗標 | 必填 | 預設值 |
| ---- | ---- | ------ |
| `--name <name>` | 是 | — |
| `--host <host>` | 是 | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key`（或 `password`） |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | 隱藏式終端機提示，或從管線讀取 |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

搭配 `--ssh-secret-stdin` 時，互動式終端機會顯示遮罩提示：按下 **Enter** 會送出密碼或金鑰通行碼，按下 **Ctrl+C** 則會取消而不變更節點。透過管線（pipe）輸入時會讀取至 EOF；結尾的單一 LF/CRLF 會被移除，空白字元則會保留。輸入上限為 64 KiB。機密資訊絕不會作為命令列引數傳遞。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

執行 `node update` 時，除非透過 `--ssh-auth` 明確變更，否則機密資訊會套用至節點已註冊的驗證方式。因此，現有採用金鑰驗證的節點可直接接收金鑰通行碼，無需重複指定 `--ssh-auth key`。

## Webapp（主控台 UI） {#webapp-console-ui}

| 命令 | 效果 |
| ---- | ---- |
| `omnitron webapp build` | 建置 React + Vite 套件組合 |
| `omnitron webapp start [-f]` | 啟動 Console 並啟用自動啟動；`-f, --force` 會明確取代此執行個體所擁有的容器 |
| `omnitron webapp stop` | 停止此執行個體的 Console 並停用自動啟動 |
| `omnitron webapp status` | 讀取容器的狀態與發布位址 |
| `omnitron webapp open` | 開啟 Console，必要時會暫時啟動它而不變更自動啟動設定 |

Omnitron 0.4.13 為 CLI 與背景服務提供單一 Console 生命週期。啟動操作會使用服務中背景服務的本機管理員 socket，以及其設定的連接埠與發布原則。狀態查詢與停止操作會獨立檢查 Docker，因此即使後端失敗，也不會妨礙停止其 Console。若目前有正在進行的已審查執行時期更新，系統會保留 Console 變更，直到該更新回執達到終止狀態為止。這些本機生命週期操作皆使用原生 macOS/Linux 鎖定機制。

這五個命令皆支援全域 `--json`。建置輸出包含 `distPath` 與 `durationMs`；建置器的子程序輸出會被擷取。啟動操作會回報觀測到的 `running`、`healthy`、`port`、`url` 與 `autoStart`；停止操作會回報 `stopped` 與 `autoStart`。若 `autoStart` 為 null，表示不存在可更新的已儲存背景服務組態。開啟操作會等待系統瀏覽器啟動器，並回報 `browserOpened` 以及是否先啟動了 Console。

生命週期錯誤會區分 `outcome: "not-started"`（例如背景服務不存在）、`"unknown"`（容器操作失敗且可能已產生部分變更）與 `"applied"`（Console 動作已完成，但後續步驟如開啟系統瀏覽器失敗）。`"applied"` 結果並非復原（rollback）。重試前請先檢查 `omnitron --json webapp status`。


## 知識庫（MCP） {#knowledge-base-mcp}

| 命令 | 效果 |
| ---- | ---- |
| `omnitron kb mcp` | 為 AI 助理啟動 MCP stdio 伺服器 |
| `omnitron kb index [--full] [--watch]` | 重新建立知識庫索引 |
| `omnitron kb status` | 知識庫索引健康狀態與統計資訊 |
| `omnitron kb query <question>` | 測試對知識庫的查詢 |

## 結束代碼 {#exit-codes}

| 代碼 | 意義 |
| ---- | ---- |
| `0`  | 成功 |
| `1`  | 一般失敗（RPC 錯誤、組態錯誤、閘道檢查失敗或阻斷項目） |
| `2`  | 背景服務無法連線、`JSON_OUTPUT_UNSUPPORTED`、`migrate verify` 總和檢查碼不符，或 `stack diagnose`／`release status` 證據不完整 |
| `3`  | 授權失敗 |
| `130` | 由 `Ctrl+C`（`SIGINT`）中斷 |

搭配 `--json` 輸出使用，已足以驅動任何 CI 或代理程式（agent）管線。

## 實用提示 {#tips}

- **`omnitron --json status | jq ...`** — 透過管線傳送至 jq，以執行任何可腳本化的檢查。
- **`omnitron logs my-app -f --grep error`** — 針對特定關鍵字模式進行即時追蹤篩選。
- **`omnitron exec my-app users findById '"u_42"'`** — 請注意引數需使用加上引號的 JSON 字串。
- **在執行 `up` 之前先執行 `omnitron status`** — 檢查已在執行的項目，可避免意外重複啟動。
- **在代理程式工作流程中使用 `omnitron --json`** — 切勿剖析帶有樣式的輸出內容；該格式並不穩定。

## 發行版本 {#releases}

`omnitron release` 會從專案與執行時期的提交紀錄（commit）建置並驗證構件（artifact）。請參閱[發行與驗證](./releases.md)，以了解建置、證明（attestation）、構件存放區傳輸與保留命令。

使用 `omnitron release status <project>` 可查看目前的堆疊狀態、節點可連線性與應用程式數量，以及其最後記錄的部署資訊。`--json` 會包含相同的證據。結束代碼 `2` 代表結果不完整，包含未回報的目前發行版本識別碼；切勿將其視為「尚未部署任何內容」。`release list` 與 `show` 描述的是控制器構件與稽核歷史紀錄，而非保證這些構件目前正在執行中。

`omnitron release status <project> --inspect-installed` 會針對每個堆疊所保留的封存檔、引導程式（bootstrap）以及回報的架構建置版本，執行明確的唯讀檢查。它不會重新啟動應用程式，也不會變更其啟動證據。系統會透過封存檔 SHA-256 與位元組數來識別每個相符的目錄發行版本；若存在修改、模糊比對或無法連線的節點後端，皆會清楚呈現。JSON 會將這些結果保存在 `installed` 中，與已驗證的啟動回執及稽核歷史紀錄分開存放。相符的引導程式僅為部分檢查，不足以證明所有已安裝或已載入的程式碼皆一致。此操作開放檢視者（viewer）執行，並受節點、封存檔與時間限制約束。

## 其他維運指令 {#additional-operational-commands}

| 指令 | 行為與重要選項 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在遠端堆疊上執行專案的帳號工具。`--username` 會建立帳號並將其產生的密碼儲存至 vault；`--show` 與 `--census` 用於檢視。`--remove` 需要指定帳號 ID。角色模型與工具實作由專案自行提供。 |
| `omnitron stack maintenance <project> <stack> [action]` | 預設讀取閘道維護鎖定。`on --minutes 15` 會設定有時限的鎖定；`off` 則解除鎖定。 |
| `omnitron remote restart <alias> <app>` | 在已註冊的遠端常駐程式上重新啟動指定的應用程式。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器帳號下納入已封裝的 Linux 建置產物。相同的匯入會重複使用不可變的目錄項目。 |
| `omnitron fleet rollout builds` | 列出目錄提交、架構、Node 版本與摘要。支援 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 儲存批次並開始資格驗證。`--stage` 會分發相符的目錄建置產物。`--apply` 會在所有節點通過驗證後提交計畫。`--wait` 會追蹤驗證或啟用進度。使用 `--request-id <uuid>` 可進行冪等提交。 |
| `omnitron fleet rollout apply <id>` | 依規劃順序啟動已審查的受管後端更新。 |
| `omnitron fleet rollout status [id]` | 讀取已儲存的計畫與各伺服器的結果。使用 `--wait` 以持續追蹤。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 依據目前節點的證據核對不確定的結果（與較新的已封裝提交進行核對時，請使用 `--superseded-by`）。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | 在遠端節點或本機（`--local`）跨版本保留不可變的靜態資產集區。請參閱[不可變靜態資產集區](./releases.md#immutable-static-asset-pools)。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | 用於雙邊 Ed25519 + X25519 核准舊版基礎設施繫結的本機 Unix socket 託管流程。請參閱[保留的基礎設施繫結](./infrastructure.md#retained-infrastructure-bindings)。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | 檢視本機已安裝的 Agent Studio 提供者 CLI 與轉接器就緒狀態。 |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | 將本機訂閱轉接器連線至專案工作區或規劃室。請參閱 [Agent Studio](./studio.md)。 |
| `omnitron fleet upgrade [nodes...]` | 在已註冊的節點上建置並安裝 Omnitron。請先使用 `--dry-run`；`--keep` 控制保留的版本數量。若工作樹有未提交的變更，須加上 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 產生 vault 密鑰而不印出其值。`--bytes` 接受 16–1024，預設為 32；`--encoding` 接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在 vault 金鑰之間複製值而不印出其內容。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 產生成對的 RPC 密碼與 bitcoind 驗證值。需要 `--user-key` 與 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 檢視遠端主機服務而不進行變更。可選的可重複選擇器：`--unit`、`--path`、`--snap`、`--config`。系統會拒絕存取憑證設定金鑰。 |
| `omnitron audit` | 依最新順序列出控制平面變更。可使用 `--action`、`--resource`、`--actor` 與 `--before` 進行篩選。使用 `--before-id <entry-id>` 繼續分頁；請勿同時混用兩個游標選項。`--limit` 接受 1–500，預設為 50。 |

帳號清理模式屬於專案工具的範疇：`--leftovers` 執行清查（census），`--leftovers rehearse` 在會回復的交易中預覽移除作業，而 `--leftovers apply` 則請求提交移除。在套用清理前，請先檢視清查結果與專案政策。

艦隊計畫回執會公開每個目標的 `backupOperations`。CLI 與 Console 會在套用計畫前顯示其 ID、修訂版本與資源。已完成的封存仍可存取。已結束的嘗試不需要取消；有變更或新增的作用中嘗試則需要重新審查。自動回復不具備取消規劃後才啟動之備份的權限。

## 艦隊復原與主機 Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 會要求所選節點從其回執復原套件啟用狀態。請使用相關操作所產生的回執；復原並非全新發布，也不是用來部署任意檔案的指令。

`omnitron infra ingress` 獨立於應用程式堆疊之外，管理主機擁有的 ingress。由資訊清單驅動的操作會使用 `expectedGeneration` 進行 compare-and-swap 檢查，因此過時的計畫無法覆寫較新的擁有者狀態：

- `omnitron --json infra ingress configure <host.json>` — 一次性不可變主機代理設定
- `omnitron --json infra ingress status` — 讀取已設定與觀察到的世代、`ownerRevisions` 與 `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — 唯讀准入檢查（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不可變暫存區加上實際的 `nginx -t`（`nativeConfigValidated: true`，並回傳 `ownerRevision`）
- `omnitron --json infra ingress apply <manifest.json>` — 原子性符號連結發布加上 loopback 確認（支援 `preparedOwnerRevision` 與初始舊版 `takeover`）
- `omnitron --json infra ingress remove <manifest.json>` — 移除一個 `(project, stack, app)` 擁有者
- `omnitron --json infra ingress restore <manifest.json>` — 使用 `fromGeneration`、`expectedGeneration` 與 `expectedOwnerRevision` 回復一個擁有者
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 在其他租戶加入前，回復初始 sequence-1 舊版來源交接
- `omnitron --json infra ingress recover` — 核對中斷的發布或接管日誌

有關資訊清單結構描述與接管先決條件，請參閱[主機擁有的公開 Ingress](./infrastructure.md#host-owned-public-ingress)。

針對受控的維護時段，請保留擁有者的網域、TLS 與保留連接埠，並為每個路由的 locations 使用 `[{ "path": "/", "deny": 503 }]`。在變更其服務或靜態掛載之前，請先驗證並套用。HTTPS 會回傳 `503`、`Retry-After: 60` 與 `Cache-Control: no-store`；其他擁有者則會保留其路由。請保留先前的世代與維護擁有者修訂版本，以供 `infra ingress restore` 使用。僅在私有就緒檢查通過後才重新開放流量。還原 ingress 只會變更路由，不會變更應用程式處理程序或資料。維護狀態在常駐程式重新啟動後仍會持續存在，直到明確執行發布或還原為止。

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

有關密碼輸入、帳號分頁與原子性角色變更，請參閱 [Console 存取](./access.md)。有關獨立驗證的主機金鑰釘選、工作階段擁有權與 `Ctrl+]` 中斷連線，請參閱 [SSH 工作區](./terminal.md)。

| 指令 | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在離線啟用主機上簽署已審查的註冊。提供 `--key-file` 與 `--output` 以寫入公開的已簽署註冊。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 來自執行中常駐程式的有效 RPC 權限 |
| `omnitron access users` | 安全的帳號目錄，附帶接續游標 |
| `omnitron access create` | 建立帳號，並從隱藏提示或 stdin 讀取密碼 |
| `omnitron access role` | 具 compare-and-swap 的角色變更與工作階段撤銷 |
| `omnitron access revoke` | 撤銷帳號的工作階段 |
| `omnitron node ssh-key` | 檢視或明確信任主機指紋 |
| `omnitron node ssh` | 透過 Xec 的互動式 Shell |
| `omnitron terminal list` | 列出由此呼叫端擁有的工作階段 |
| `omnitron terminal close` | 關閉所擁有的終端機 |

## 檔案工作區 {#file-workspace}

`omnitron files` 共用經過稽核的 Console 檔案服務。指令包含 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 與 `upload-abort`。所有指令皆支援 `--json`；受檢查的變更操作會使用觀察到的 `--version`。針對單一目錄，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 可明確選擇產生封存檔案或還原後的資料夾；`archive-formats --node <source> --to-node <destination>` 會探測節點對。有關旗標、範例、擁有權、限制與復原，請參閱[檔案工作區](./files.md)。

堆疊停止/狀態的 JSON 包含具備各節點確認資訊的持久性 `stopOperation`。遺失的回覆視為未確認，且 CLI 會以失敗狀態結束，直到每個必要節點皆確認停止為止。有關重試、現有配置繫結與升級先決條件，請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md) — 每個元件的職責
- [常駐程式](./daemon.md) — `up` / `down` 實際執行的操作
- [服務參考](./services-reference.md) — 每個 CLI 指令所對應的 RPC 介面
- [Console](./console.md) — 圖形化介面（GUI）對等項目
