---
sidebar_position: 3
id: "zh-tw/omnitron/cli"
slug: "/zh-tw/docs/omnitron/cli"
title: "CLI 參考手冊"
description: "依任務查詢命令、檢視審查所授權的內容，並尋找對應的操作人員指南。"
locale: "zh-tw"
canonicalId: "omnitron/cli"
canonicalSha256: "d7475a74676f2bf3"
---

# CLI 參考手冊 {#cli-reference}

`omnitron <command>` 是單一二進位執行檔。管理命令會透過 `~/.omnitron/daemon.sock` 使用 Netron RPC。本機建置、設定與遷移命令會在 CLI 程序中執行；應用程式遷移無需執行中的守護程序即可運作。

使用 `omnitron <group> <command> --help` 來檢查您安裝環境中的選項。本頁面遵循[API 索引中的原始碼修訂版](../reference/api-index.mdx)。部分命令需要比已發佈套件更新的控制器版本。

## 檢查執行中的節點 {#check-a-running-node}

從唯讀檢查開始。請將 `edge` 替換為清單中的名稱。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 您想知道什麼 | 該查看哪裡 |
| --- | --- |
| 是哪份程式碼發出了請求？ | CLI 版本屬於執行該命令的機器，即使是遠端請求亦同。 |
| 整個節點是否都已更新？ | 比對每個 backend、owner 與 guardian 列中的套件與 Git commit。後端交接可能會使其他角色仍停留在較早的建置版本。 |
| 觀測資料是否為最新？ | 在判讀程序狀態之前，請先檢查 **Owner RPC**、觀測資料的存留時間與擁有者時期（owner epoch）。 |
| 為什麼執行中的應用程式沒有 PID？ | 一個群組可能包含多個程序。展開您的終端機，閱讀縮排的程序列以查看其名稱、狀態與 PID。破折號表示該列未提供 PID。 |
| 應用程式是否已準備好提供請求服務？ | 使用 `omnitron stack status <project> <stack>` 來確認健康狀態與發佈版本。處於線上狀態的程序仍可能正在等待相依項目。 |

較舊的對等節點可能會省略版本或子程序資訊。請將 `not reported` 視為缺少證據。若需自動化處理，請請求 `omnitron --json remote status edge`，並檢視回傳的角色與應用程式世代。

## 檢查單一堆疊 {#inspect-one-stack}

選擇一個問題，並輸入來自 `omnitron stack list` 的名稱。此建構器僅會格式化唯讀命令。名稱只會保留在您的瀏覽器中。請自行針對目標控制器執行產生的命令。

<StackInspection hydrate="visible" locale="zh-tw" />

例如，先從快照開始，接著等待同一組程序出現兩次健康的觀測結果。請將 `reports` 與 `dev` 變更為您的專案與堆疊名稱。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**為什麼要等待兩次？** 在兩次觀測之間，替代程序可能會上線。CLI 會檢查每個程序的世代、PID 與重新啟動次數，以及發佈、啟動與基礎設施的證據。若身分發生變更，將會重新開始一對新的觀測。逾時會讓堆疊維持原狀不變。

如果缺少先決條件，請在決定啟動前先[檢查計畫中的變更](#stack-management)。若為遠端傳輸，請將該操作與[部署紀錄](#trace-a-deployment)進行比對。您也可以在 [Console 中檢查相同範圍](./console.md#workspace-and-stack-scope)。

## 全域選項 {#global-options}

| 選項 / 環境變數 | 效果 |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json` | 機器可讀的 JSON；停用旋轉指示器與樣式 |
| `--version` | 印出 CLI 版本 |
| `--help` | 顯示個別命令的說明 |

支援 `--json` 的命令會在 stdout 上回傳單一 `{ "ok": true, "data": ... }` 結果；錯誤則會在 stderr 上使用 `{ "ok": false, "error": ... }`。機器輸出是一項明確的動作契約。不支援的命令會在**載入或執行其動作之前**拒絕該旗標，並以結束代碼 `2`、錯誤碼 `JSON_OUTPUT_UNSUPPORTED` 與 `outcome: "not-started"` 回應；它們不會先執行操作再對輸出格式報錯。這同樣適用於 `OMNITRON_OUTPUT=json`、巢狀命令與別名。

已宣告支援 JSON 的命令若未回傳結果即結束，會回報 `JSON_OUTPUT_CONTRACT_VIOLATION` 與 `outcome: "unknown"`。其操作可能已完成：請在重試前先檢查狀態。有限命令會在結束前驗證其輸出並清空 stdout 與 stderr，因此當大型日誌匯出透過管線導向另一個程序時仍能保持完整。請同時檢查 JSON 結果與結束狀態碼。

## 命令索引 {#command-index}

| 群組 | 命令 |
| ----- | -------- |
| **守護程序生命週期** | `up`, `down`, `ping`, `kill` |
| **後端安裝與替換** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **本機執行時期更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **作業系統監管** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition` |
| **控制器建置與發佈** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **發佈准許** | `stack check-release <project> <stack> <id>` |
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
| **機群** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [Linux 系統交付](./cluster.md#linux-system-delivery), [閘道預備](./releases.md#prepare-gateway) |
| **叢集** | `cluster status`, `cluster step-down` |
| **密鑰** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **部署** | `deploy [project]`, `deploy build` |
| **基礎設施與入口** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **管線** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **備份** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **節點** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **存取與檔案** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH 與 Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web 應用程式** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知識庫** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓撲工作區 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 會在不啟動應用程式的情況下，明確擷取私有 SQLite 中的啟動相依性宣告。此命令需要管理員權限，會使用受限的獨立讀取程序，並在保留上一次成功的中繼資料同時，回傳個別應用程式的失敗訊息。檢視者仍可讀取圖形資料。請在重建應用程式或相依項目後重新整理；並使用 `project topology` 或 `topology show` 檢查原始碼／擷取時間與涵蓋率警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 來讀取獨立擁有之本機堆疊已備妥候選版本的宣告。管理員可以在先前的發佈版本仍在執行時進行擷取。請參閱[本機發佈準備](./releases.md#pin-a-local-stack)。

`omnitron topology capacity <project> <stack> [--draft]` 會將堆疊宣告的 `capacity` 原則與已設定、就緒及計畫中的複本進行比對，並可選擇性地將符合資格的新增項目暫存到拓撲草稿中。

`omnitron topology show <project> <stack>` 會讀取已設定、預期與觀測到的配置。`export` 會寫入可攜式 JSON；`draft <project> <stack> <file>` 會儲存受修訂版本保護的草稿；`plan` 會驗證該草稿；`apply <project> <stack> <plan-id>` 會接受該目標狀態。接受變更不會修改可執行設定，也不會執行遷移。請參閱[拓撲審查、權限與限制](./topology.md)。

## 資料庫遷移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 預設使用 `omnitron.migrations.ts`。`--config` 可選擇設定檔；`--daemon` 則明確選擇守護程序資料庫。`up --dry-run` 可預覽遷移、`up --to NAME` 可選擇前綴範圍，而 `down --steps N` 則可回滾後綴步驟。當完整性未知或不相符時，`verify` 會以結束代碼 2 結束。直接執行 `up` 與 `down` 需要獨立安裝環境。若為叢集化控制器的結構描述變更，請使用經審查的後端結構描述工作流程。請參閱[遷移設定與復原](./migrations.md)。

## 後端替換 {#backend-replacement}

`backend status --json` 會回報執行中的背景服務（daemon）是否支援常駐執行。`backend upgrade <sealed-dist> --check` 會驗證候選版本與回滾產物（artifact）。若未加上 `--check`，它僅會替換常駐模式（resident-mode）的後端。`backend abort <checkpoint>` 會在淘汰舊版前取消準備作業；`backend recover <checkpoint>` 會拒絕搶佔無關的執行中後端；當啟動選擇發佈（startup-selection publication）中斷時，它可以協調並接續已驗證的後繼版本。當公開後端 API 無法使用時，可傳入 `--check`（`omnitron --json backend recover <checkpoint> --check`）以對中斷的啟用作業進行唯讀檢查；`--check` 絕不會授予控制權、寫入收據或啟動後端。對於受管的 macOS 使用者安裝，若其還原後的已準備來源發佈了就緒憑證，接著在 `unconfirmed` 暫止狀態下結束，請執行 `omnitron --json backend recover --certified-source --check` 檢查已認證紀錄，並執行 `omnitron --json backend recover --certified-source --review <sha256>` 授權同一發行版本的延續執行，且不可將其與檢查點引數或其他復原旗標合併使用。同時傳入 `--review` 與位置檢查點引數將會被拒絕，以避免檢查作業意外執行復原程序。

`omnitron backend install <sealed-runtime>` 會將已驗證的發行版本複製到永久儲存空間而不立即啟用。`omnitron backend installation --json` 會回報其啟動選擇與未完成的啟用作業。`omnitron backend select <sha256>` 僅在後端與執行擁有者（execution owner）均已停止時，才會選取已安裝的發行版本。執行中的安裝請使用 `backend upgrade`；它會在就緒後提交該選擇並保留回滾版本。穩定的啟動器路徑為 `$OMNITRON_HOME/runtime/bin/omnitron`。

啟動器會跟隨所選的 CLI，同時保留用於復原的獨立管理引導程式（bootstrap）。若先前的更新使啟動器停留在較舊的發行版本，請使用目前的 CLI 執行 `omnitron backend launcher --json`。此命令會驗證所選的已安裝執行時期，並在安裝鎖定（installation lock）下以原子方式重新整理啟動器。它不會選取不同的後端，也不會重新啟動服務或應用程式，且會拒絕未完成的啟用作業。日常的說明與版本查詢呼叫只會讀取私有選擇紀錄，而不會重複執行完整的後端產物准入檢查；但後端啟動與切換轉換仍會驗證完整的密封執行時期（sealed runtime）。

在排程執行擁有者重新啟動之前，請先安裝候選版本，然後針對該執行個體執行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check
```

結果會標示目前與擬議的發行版本以及遷移範圍；當支援直接冷替換（A→C）時，其 JSON 也會回報 `directPairRestartProtocol: 1`，並針對在使用者服務控制器管理下、且在執行擁有者切換前需要重新派送或檢查收據的應用程式，回報 `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）。您可以在應用程式處於線上狀態時執行此檢查。進行版本選擇時，會在後端與執行擁有者停止後，於安裝鎖定下重複執行這些檢查。已停用叢集協調的獨立受監管背景工作節點（worker）會比對兩個發行版本中完整的 SQLite 遷移登錄檔。控制器、已註冊的工作節點以及未經證實受管角色的安裝，則會比對兩者的登錄檔。若工作節點的遷移有所變更，則需要另外進行資料轉換。冷選擇檢查成功並不代表線上執行擁有者相容。請使用 `backend upgrade --check` 來進行該項判斷。

熱後端審查（warm backend review）需要控制器與守護程式（guardian）同時支援 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 會回報受審查的控制器、組態摘要以及確切的備份嘗試紀錄。套用作業僅能透過日誌修訂版（journal revisions）取消那些由其擁有的嘗試。候選版本在淘汰舊版前仍會驗證凍結的檢查點；審查本身不會發佈復原憑證。未知的結果與新的備份嘗試將會阻擋此次轉換。獨立執行的升級會在該命令中進行全新的准入檢查；單獨執行的 `--check` 僅為檢查用途，並非持久性的核准。Fleet 與 local-sync 計畫則會在跨呼叫之間保留其經審查的授權。

對於受支援的獨立服務，`omnitron backend guardian prepare <sealed-runtime>` 會記錄一份私有的轉換計畫。`omnitron backend guardian apply <plan>` 會在保留執行擁有者與應用程式程序的情況下套用或繼續執行該計畫。現有的後端發行版本會在已更新的守護程式下還原執行。

`omnitron backend schema prepare <sealed-runtime>` 會讀取主資料庫，並針對明確審查過的相容新增項目儲存計畫。`omnitron backend schema apply <plan>` 會在共用遷移鎖定下套用或繼續執行該計畫。在回滾之後，`prepare <sealed-runtime> --from-plan <applied-plan>` 會將同一個已套用的擴充項目繫結到修正後的候選版本，同時檢查原始執行時期與確切的資料庫歷史紀錄。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 在其兩個密封發行版本之間進行升級或回滾時，必須指定該份確切已套用的計畫。舊版橋接、已變更的定義、外部資料庫以及本機節點結構描述轉換均會遭到拒絕。

**自 Omnitron 0.4.13 起：** `backend select <installed-sha256> --schema-plan <applied-plan>` 允許在已套用主資料庫擴充項目後進行冷選擇。它會檢查私有發佈的收據、原始密封發行版本、實際資料庫以及完整的遷移歷史紀錄。後續的候選版本必須具備與該計畫目標完全相同的主資料庫與節點遷移樹。此命令僅會檢查資料庫；它既不會套用遷移，也不會核准新的擴充項目。實際進行版本選擇仍需要後端與執行擁有者處於停止狀態。`--check` 也會執行常規的基礎設施審查，若仍有其他未解決的操作則可能拒絕執行。

請使用候選版本的 CLI 執行 `backend upgrade --check`。它會在進行排空（draining）或委派前檢查執行擁有者宣告的生命週期合約；不相容的執行擁有者需要經過規劃的執行擁有者轉換。當後端回報相關資訊時，`backend status --json` 會包含 `execution.ownerCapabilities`。

### 在執行擁有者當機後復原 {#recover-after-an-execution-owner-crash}

執行擁有者異常結束可能會留下仍在執行的應用程式程序。新的執行擁有者無法接管其原生程序控制代碼（process handles），且常規啟動程序會拒絕同一開機週期內的異常結束收據。在停止存活的應用程式之前，請先保留當機證據，並準備節點專用的排空與回滾作業。

在使用 launchd 的 macOS 或使用 systemd 系統服務的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 會密封一份私有復原計畫。請將所有已記錄的當機前應用程式、工作節點與衍生子程序 PID 以逗號分隔列表提供，包含非 Node 程序。該計畫會繫結程序生命週期、主機開機紀錄、已設定的服務、控制器日誌以及異常執行擁有者收據。Linux 還會記錄已設定的 cgroup；macOS 則會記錄 launchd 網域、原生開機工作階段、觀測到的衍生子程序及其保留的程序群組。此命令僅會寫入私有計畫／密封紀錄；它不會開啟 SQLite、停止服務或向應用程式發送訊號。已變更或舊版未密封的計畫需要重新進行準備。

在經個別核准的排空作業之後，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 要求舊的執行擁有者身分已終止、兩個已設定的服務均已停止、觀測到的所有權群組為空、每個已記錄的生命週期均已結束，且核心中已不存在執行 socket。若出現未知或不完整的觀測結果，或組態、日誌、開機工作階段或計畫有所變更，復原作業將遭到拒絕。僅有經證實為過時殘留的執行擁有者 socket 才可被移除。原始的異常結束收據會被封存；絕不會修改它以偽稱為正常關機。

在 macOS 上，這項證明涵蓋所提供的身分、觀測到的衍生子程序以及保留的程序群組。一般的 launchd 使用者環境沒有相當於 cgroup 的隔離容器機制：若某個已分離並重新指定父程序（reparented）的程序從未被記錄在該群組中，則無法可靠地偵測到它。請納入獨立記錄的衍生子程序並稽核排空過程；切勿將空的程序名稱搜尋結果當作證據。原生的 `ps`、`launchctl`、`sysctl` 與 `lsof` 觀測檢查必須全部成功。

macOS 的開機柵欄（boot fence）使用 `kern.bootsessionuuid`，並與程序生命週期檢查共用。同一個核心持續執行期間，歷史的 `kern.boottime` 文字可能會發生漂移；時間戳記變更絕不能證明系統已重新開機。即使文字內容不同，異常的舊版收據仍需要明確的協調作業。新的計畫會繫結目前的 UUID，同時保留完整的原始收據及其雜湊值。基於開機時間文字的舊計畫必須重新準備。真正正常關機的舊版收據仍符合常規啟動資格。當其 PID 仍存活時，舊版或格式錯誤的日誌寫入器身分會保持未確認狀態；診斷資訊會說明此不確定性，且僅在確認其原生程序已終止後才會繼續復原。

相容的替代執行擁有者會在啟動應用程式之前，於核心鎖定下消耗該確認（acknowledgment）一次。Linux 使用 `flock`；macOS 使用原生的 `lockf`。輔助程序結束後，Node 會保留已鎖定的檔案描述子；程序終止時會釋放該鎖定，而無需刪除鎖定檔案或信任過時的 PID。持久性的消耗紀錄也能在最終確認發佈失敗時防止重放（replay）。這些私有紀錄可防止意外的競爭條件（race）與中斷的復原作業；它們並非針對具備相同檔案系統 UID 之其他程序的安全性證明（attestation）。

啟動失敗需要重新產生計畫並收集全新的原生證據。不具備此復原合約的較舊執行時期，僅能在替代版本完成真正乾淨的關機後才能還原。在發生另一次執行擁有者當機後，切勿承諾可無條件回滾至舊版二進位檔。系統尚未實作孤兒程序的自動接管機制。

請參閱[需求、首次轉換與復原](./backend-handoff.md)。

## 本地執行時期更新 {#local-runtime-updates}

`omnitron runtime` 負責原生構件的驗證。`omnitron runtime update` 負責本地監督服務、Console 與已記錄堆疊的經審查切換。

| 指令 | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不執行候選版本的情況下，驗證封存檔案、連結、可執行位元與主機相容性 |
| `omnitron runtime update prepare <runtime>` | 安裝已驗證的候選版本，並記錄目前的安裝、堆疊選擇、基礎設施與復原計畫 |
| `omnitron runtime update apply <digest>` | 重新檢查並單次套用該確切的 SHA-256 計畫 |
| `omnitron runtime update status [digest]` | 離線讀取持久化的回執。提供摘要時也會檢查已安裝的候選版本。 |
| `omnitron runtime update reconcile <digest>` | 接受已完整觀測到的服務中候選版本，而不停止、啟動或重播任何操作 |
| `omnitron runtime update recover <digest>` | 在關閉前釋放中斷的准入鎖定，或在處理程序切換後還原並檢查先前的安裝 |
| `omnitron runtime update reserve <directory>` | 在建置前於本地清理鎖定下註冊暫存建置工作區 |
| `omnitron runtime update discard <directory>` | 不再需要時釋放並移除已註冊的暫存建置工作區 |

設定 `OMNITRON_UPDATE_PROGRESS=1`，即可在執行 `omnitron --json runtime update` 期間於 stderr 輸出以換行分隔的進度事件。對於乾淨 Omnitron 簽出目錄中未變更的開發範圍，`pnpm exec xec update local-auto --status` 會檢查目前的回執，而 `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` 會透過 `local-sync` 預覽或套用下一個符合資格的提交。

若要查看本地更新期間的進度，請執行 `omnitron runtime update status`。代理程式可使用 `omnitron --json runtime update status --journal`，即使常駐程式已停止或候選版本無法使用，仍可讀取回執。`receipt.phaseEnteredAt` 會記錄更新程式首次進入各個階段的時間。若需要已驗證的可執行檔路徑，請執行 `omnitron --json runtime update status <digest>`。

從乾淨的 Omnitron 簽出目錄執行 Xec 以準備更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在套用之前，請先檢視傳回的範圍、就緒條件與復原限制。`pnpm exec xec update local-sync --review <digest>` 會執行切換，並可能重新啟動列出的應用程式。若遇到中斷的回應，請檢查 `pnpm exec xec update local-sync --status`；切勿重複執行不確定的操作。如果候選版本已經在提供經審查的狀態，請使用 `pnpm exec xec update local-sync --review <digest> --reconcile`。還原則使用 `pnpm exec xec update local-sync --review <digest> --rollback`。快取目錄必須為目前使用者私人擁有。對於相同的提交與原生 Node 建置器，Xec 會重複使用已驗證的執行時期；若簽出目錄有所變更，則需要重新準備。在開發簽出目錄中，它也會探索符合該確切提交、平台、架構與 Node 版本的已完成本地發行建置。位元組會在使用前於本地端進行驗證，無需重新建置、複製封存檔或向 CI 發出請求。無效的選定構件會直接驗證失敗，而不會靜默退回至其他建置版本。準備階段不會啟用該執行時期。

**自 Omnitron 0.4.13 起：**主機準備階段會保留其已驗證目標的處理程序本地檔案系統證明。重複使用時會檢查每個項目的識別碼、權限、擁有權與變更時間，而無需重新讀取相同內容。任何檔案、連結或資訊清單的變更都會使該證明失效；還原舊位元組也無法使其恢復有效。新的處理程序或獨立複本會各自進行驗證。僅憑序列化的路徑與 SHA-256 絕不構成跳過驗證的授權。

封裝時會同時複製最多四個獨立套件。安裝時會同時將最多 16 個一般檔案排清寫入磁碟，隨後在子系完成後再排清目錄。每個階段都會等待其已准入的 I/O 完成後才傳回失敗，且安裝僅在驗證與持久化皆成功後才會發佈。這些上限可在不改變備份、即時狀態或回滾准入條件的前提下減少循序作業。

在包含 `1ffcb13c` 的 Omnitron 儲存庫建置中，`local-stage` 會在封存的執行時期安裝完成後立即傳回安裝回執。`local-sync` 會傳回已準備好的計畫以供審查。另有獨立處理程序負責回收暫存建置目錄。檢查清理狀態時，請保持使用相同的 `OMNITRON_DEV_CACHE`。

執行 `pnpm exec xec update local-cleanup --status` 可檢視每個已註冊的工作區、其最後一次移除嘗試與任何錯誤；或執行 `pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>` 來檢查並淘汰 `$OMNITRON_HOME/runtime/releases/` 下未被參照的已安裝執行時期（會保護最新的 5 個版本、近期存取過的目錄樹，以及作用中／回滾／Docker 所參照的版本）。中斷後可執行 `pnpm exec xec update local-cleanup` 繼續清理。乾淨的本地提交會在 `.runtime-build.lock` 下重複使用已驗證的凍結 `node_modules` 目錄樹，且建置空間檢查會自動偵測 macOS 磁碟映像檔後端磁碟區（可使用 `OMNITRON_DEV_CACHE_RESERVE_MIB` 提高 1/64 容量下限，限制範圍為 1–8 GiB）。支援的 Xec 更新子指令也包括 `xec update revalidate`、`xec update reattest`、`xec update deploy` 與 `xec update host-auto`。工作程序在移除前會先檢查目錄識別碼與建置鎖定。在整個清理過程中，已安裝的執行時期與更新回執皆保持可用。

就執行中的作業而言，準備階段屬於唯讀操作。其計畫會明確列出套用更新時可能取消的本地擁有之備份嘗試。還原作業、結果未知的操作以及未經確認為本地擁有的操作仍會阻擋准入；它們絕不會被視為成功取消。

已準備之應用程式的健康狀態在最終驗證期間仍作為驗收下限。執行 `apply` 時，若健康狀態惡化，將在准入或任何處理程序變更之前遭到拒絕；經審查的計畫不會被較弱的基準取代。僅有健康狀態改善時仍會保留原摘要。其他變更（包含應用程式世代、組態、角色與基礎設施）仍需通過現有檢查。冷啟動基礎設施預覽會驗證保留的專案簽出閘道世代，並以具型別的 `issue` 代碼標記拒絕原因（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`peer-unverified`、`peer-unhealthy`），藉此將狀況不良或未經驗證的對等服務與閘道本身明確區分回報。這不會使工作程序輪替與先前的計畫相容。請參閱[實作與啟用邊界](./backend-handoff.md#choose-the-update-mechanism)。

私有重新啟動快照會保留其完整的完整性摘要。比較其重新啟動意圖時僅會排除專案的 `loadedAt` 時間戳記，因此重新載入相同的定義不會使計畫失效。組態、啟動順序、環境、發行版本選擇以及擁有者／清冊識別碼仍保持繫結。

最終驗收會在單一 15 分鐘期限內觀測角色、應用程式、健康狀態、原始碼監看、保留的啟動定義、Console 與原生容器。明確處於待定狀態的啟動或就緒觀測可在該時間預算內完成。意圖變更或外部擁有權會立即遭到拒絕。讀取遺失或觀測逾時會記錄 `recovery-required`，而不會自動淘汰可能健康的候選版本。請檢查回執並協調完整的服務狀態，或請求復原；這兩種操作都不會重複執行不確定的啟動。

以 `af43c7e3` 建置的 CLI 會在 `details.timeoutMs` 中回報逾時的時間預算。當子系統提供待定觀測時，`details.lastObservation` 會指出其階段、原因以及任何回報的 PID。當您離線檢查更新時，相同的原因也會出現在 `receipt.error` 中。`console` 觀測可指出待定的 Console 發佈作業；`applications` 觀測則可指明正在等待新處理程序世代的應用程式。

套用經審查的摘要時，首先會記錄 `draining`。在包含 `d52ccdde` 的建置中，含有 `consolePublication` 的計畫會在目前的 Console 與應用程式仍在提供服務時，先配置新的 nginx 容器。其原生 ID、連接埠、組態與掛載的建置必須與計畫相符。回執會在 `consoleAllocation.target` 中記錄配置的開始與完成時間。一旦舊的 Console 釋放其位址，控制器便會啟動該同一容器並透過 HTTP 讀取其建置戳記。遺失的 Docker 回應會依據已記錄的 ID 進行協調。

在執行 `d52ccdde` 的 macOS 執行個體上，launchd 可能在原始 nginx 容器仍佔用 Console 名稱與連接埠時就已結束停止服務的程序。在該情況下，更新程式會回報 `The canonical Console belongs to another allocation` 並暫緩應用程式啟動。相同的錯誤在此建置上也可能阻擋復原程序。在安排由操作人員協助的復原之前，請先檢查 `plan.consolePublication.containerId` 中的原始 ID、配置回執以及透過 HTTP 提供的建置版本。在確認服務中的識別身分之前，請保留現有容器及其組態。

以 `d1068168` 建置的協調器會在受監督的關閉程序後，驗證目前由哪個容器持有公開名稱。在啟動選定的控制器之前，它會依據完整的 Docker ID 釋放經審查的前代容器。若 Docker 回應遺失，復原程序會使用同一份淘汰回執來觀測該 ID。若公開名稱被不同的容器佔用，則會阻擋該操作。重新檢查已就緒的配置時，會保留其首次進入就緒狀態的時間。

在准入階段，控制器會暫停新的備份作業，並可取消計畫中列出的未完成嘗試。已經完成的嘗試只會進行觀測而不會重播。接著，控制器在停止任何處理程序之前，會要求取得新的復原憑證以及未變更的重新啟動意圖。新的備份嘗試或變更過的作用中修訂版都需要重新進行審查。服務中的控制器會針對此准入合約宣告 `runtimeRestartAdmissionProtocol: 1`。

此暫停狀態可在後端替換期間持續保留：新控制器在還原排程與准入備份效果之前，會先讀取同一份原生更新回執。即使 CLI 回應遺失，只要 `accepted`、`rolled-back` 或 `aborted` 寫入持久化儲存後，已儲存的排程便會恢復執行。在暫停維持期間，單一作用域內的觀測器會在一秒後重新檢查回執。它絕不會清除未知的備份宣告或覆寫操作人員的排程。`omnitron backup schedules` 會回報此暫停狀態；其 JSON 的 `admission` 欄位會包含更新摘要／階段，或在證據遺失或無效時顯示 `unconfirmed` 原因。

若准入在關閉前失敗，更新程式會釋放自身的暫停狀態並記錄 `aborted`；應用程式會繼續執行，不會進行回滾重新啟動。若釋放確認遺失，回執中會保留 `draining` 狀態。復原該階段僅會釋放同一計畫的准入鎖定，而不會停止或還原應用程式。`omnitron backend status` 會持續回報所有活動與復原阻礙項目。

除非每個堆疊都已具備完全相符的已儲存基礎設施保留審查，否則回滾後端也必須支援經審查的堆疊啟動。安裝新的候選版本並不會為先前的執行時期新增此能力。對於較舊的安裝，請先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 檢查僅限後端的切換。在該切換經審查並啟用後，再重新準備 `local-sync`。僅限後端的步驟會保留擁有者與應用程式；後續的本地計畫則涵蓋它們的重新啟動，並保留已升級的後端以供擁有者回滾使用。其範圍與復原合約請參閱[後端交接](./backend-handoff.md)。

程式化驗證器會從 `@omnitron-dev/omnitron/runtime-artifact` 匯入 `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest` 或 `runtimeDigestRecord`。`inspectRuntimeArtifact` 會針對已驗證的檔案系統快照（`RuntimeArtifact`）傳回 `assertUnchanged()` 檢查函式。快照變更會使該證明失效；它並非可持久授權執行或啟用的憑據。

## 追蹤部署 {#trace-a-deployment}

開啟 **Projects → Deployments** 並選取目標堆疊（stack）。將發行版本 ID 與接收者對應至您正在追蹤的操作。完成的傳輸僅代表確認送達；在關閉視窗前，請檢查每個世代（generation）的啟動狀態與健康度。

| 階段 | 指令與證據 |
| --- | --- |
| 建置 | `omnitron release plan-build <project> <stack>` 會針對所選發行者以及釘選的專案與框架提交（commit）寫入 Pipeline 定義。請先檢視其輸出檔案再儲存。 |
| 檢查 | `omnitron pipeline show <id>` 會讀取已儲存的定義，包含環境變數值。請妥善保密輸出內容。若要查看執行狀態，請使用 `omnitron pipeline status <runId>`。 |
| 驗證復原複本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 會驗證已註冊節點上已停止的 PostgreSQL 與 MinIO 複本。 |
| 演練遷移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 會使用實體驗證執行結果。接著，`omnitron stack rehearse-migrations <project> <stack> <release>` 會在該私人複本上執行經過審查的應用程式登錄（app registry）。 |
| 測試寫入後的回退 | `omnitron stack plan-recovery <project> <stack> <release>` 會產生繫結至回退發行版本、探測提交與 QA 節點的定義。其 QA 步驟會使用釘選的驗證器與輸入執行 `omnitron pipeline qualify-recovery`。 |
| 檢查准入條件 | `omnitron stack check-release <project> <stack> <release>` 會回報目標是否接受此發行版本。在停止任何項目之前，請先檢視其阻擋條件。 |

### 復原遺失的回覆 {#recover-a-lost-reply}

首先使用 `omnitron pipeline reconcile <runId>` 檢查原始執行。協調（reconciliation）程序會讀取回執（receipt）；僅憑遺失的回覆無法判斷接收者是否已經採取行動。

- 針對選定的發行版本，使用 `omnitron stack confirm-start <project> <stack>` **確認執行中的世代**。請提供原始的 `--release`、`--manifest` 摘要（digest）與 `--node-id`。這會檢查執行中的應用程式，而不會啟動另一個複本。
- 若為完全停止，請使用 `omnitron stack confirm-stop <project> <stack>` **確認原始操作**。將 `--operation`、`--source-node` 與 `--source-host` 對應至已審查的停止操作。
- 若為中斷的本機更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 會預覽在前置條件失敗後遭到跳過的應用程式。在提供 `--review` 之前，請先驗證建議清單。

### 檢查中斷的安裝 {#inspect-an-interrupted-installation}

針對中斷的被動階段，請透過合格的檢查器使用 `omnitron fleet rollout inspect-stage-fence <node>`。對應的 Linux 管理員指令為 `omnitron service inspect-stage-fence`。請保留觀察結果並驗證主機與重新開機證據，再使用 `omnitron fleet rollout recover-stage-fence` 或其本機對應指令 `omnitron service recover-stage-fence`。

`omnitron service recover-installation` 會審查已終止的安裝程式及其租約（lease）。僅汰除已納管執行個體上經過審查的租約。內部的 `omnitron fleet retain-bundles` 步驟屬於受管工作流程，請將其回執與執行紀錄一併保留。

## 守護程式生命週期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在背景啟動守護程式。會自動偵測目前工作目錄或任何上層目錄中的 `omnitron.config.ts`。

| 選項 | 效果 |
| --- | --- |
| `-c, --config <path>` | 明確指定 `omnitron.config.ts` 的路徑 |
| `-p, --project <name>` | 初始專案名稱（預設：從目前工作目錄 CWD 自動偵測） |
| `-f, --foreground` | 將守護程式附加至終端機或監督程式（supervisor）於前景執行 |
| `--no-infra` | 略過 Docker 基礎設施佈建 |
| `--no-watch` | 全域停用守護程式的檔案監看功能 |
| `--master` | 初次執行：設定為叢集中的主節點（master） |
| `--slave [host:port]` | 初次執行：設定為從屬節點（slave）；可選填主節點位址 |
| `--webapp` / `--no-webapp` | 切換是否自動啟動主控台（Console）UI |

前景啟動會將控制權交給守護程式生命週期，而非 CLI 結束處理常式。程序在初始化後會繼續提供 RPC 服務；其關閉作業由 Titan 負責處理。若守護程式已在執行中，再次執行 `up --foreground` 會回報該狀態並直接返回，不會啟動第二個控制器。

### `omnitron down` {#omnitron-down}

停止守護程式 — 正常停止此獨立安裝所擁有的每個受管專案、堆疊與基礎設施容器。支援全域 `--json` 選項；若關閉失敗或無法連線至守護程式，則會以非零結束碼結束。

### `omnitron release preflight` {#omnitron-release-preflight}

檢查建置工具的可用性、已設定的建置器容量、進行中與佇列中的工作，以及共享儲存發布（shared-store publication）的支援狀況。支援 `--json` 以便用於 CI 或管線閘門（pipeline gate）。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器建置工作，可選擇限制為單一已註冊的 `[project]`。支援 `--json` 以便代理程式或 CI 用戶端使用。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

依據 ID 讀取單一建置工作，包含其閘門、進度與最後一次錯誤。傳入 `--follow` 可持續觀察階段轉換直到工作完成；支援 `--json`。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

依據 ID 取消單一佇列中或執行中的建置工作，而不影響其他專案持有的插槽（slot）。支援 `--json`。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用與 Console 部署對話方塊相同的唯讀方法，讀取本機或遠端堆疊的部署准入決定。支援 `--json`，且在遭到拒絕時以非零結束碼結束。

| 選項 | 效果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：審查在相同擁有者與保留的容器上重新啟動應用程式 |
| `--add-application <name>` | 搭配 `--infrastructure preserve`，審查在支援 `stoppedStackReconciliation` 的接收者上新增單一獨立應用程式（無啟動相依性或遷移） |
| `--return-expansion <digest>` | 搭配 `--infrastructure preserve` 與 `--deployment-review`，審查從單一應用程式擴展進行回退的操作 |
| `--prepared <digest>` | 重新檢查確切的已備妥替換來源（prepared replacement source） |
| `--recovery-release <id>` | 審查經資格驗證可用於已遷移結構描述（schema）寫入的回退發行版本 |
| `--recovery-run <uuid>` | 復原發行版本的原生資格驗證執行 ID |
| `--recovery-probe <commit>` | 合格應用程式復原探測的完整 Git 提交（commit） |
| `--first-write` | 檢查受監督的應用程式以及增量遷移（additive migration）的首次寫入准入條件 |
| `--verify-run <uuid>` | 在首次寫入檢查期間重新讀取原生的已關閉實體複本 |

### `omnitron ping` {#omnitron-ping}

探測守護程式是否在其 socket 上回應。結束碼 `0` 表示可連線；非零結束碼表示守護程式已停止或無法連線。支援 `--json`。

### `omnitron kill` {#omnitron-kill}

當 `omnitron down` 無回應時強制終止本機守護程式。不會執行正常的應用程式排空（draining）；事後請檢查執行中的程序與擁有者回執。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向作業系統註冊平台的程序。在常駐模式（resident mode）下，擁有者（owner）會讓應用程式保持執行，同時由獨立的監護程式（guardian）監督後端。在耦合模式（coupled mode）下，守護程式也會擁有應用程式程序，因此其故障可能會中斷這些應用程式。作業系統監督與應用程式監督各有獨立的職責。

| 指令 | 效果 |
| --- | --- |
| `omnitron service install` | 註冊作業系統監督；常駐模式要求後端與擁有者皆已停止 |
| `omnitron service install --prepare` | 在不停止程序的情況下準備獨立的擁有者／後端服務定義 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 將已安裝的擁有者版本與所選的監護程式／後端分開準備 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 專用的 Linux 服務帳戶發布其經過檢查的監督紀錄並保留前一個版本。 |
| `omnitron service system-pair <action>` | 主機管理員審查、安裝或啟動專用的 systemd 配對（systemd pair）。安裝與啟動均需要完全相符的審查結果。 |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 在專用的 Linux 服務身分下讀取兩個保留的執行時期預覽。 |
| `omnitron service system-transition <operation>` | 監督經過審查的 systemd 配對轉換（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`）；在替換不相容且遭到拒絕的直接操作者（direct operator）時，`--recovery-review` 亦接受前一個 `prepared.json` 的 SHA-256。 |
| `omnitron service uninstall` | 停止受監督的守護程式並移除服務 |
| `omnitron service status` | 顯示作業系統是否正在進行監督以及其回報的狀態 |

準備作業預設會將兩個角色都設為所選的密封執行時期（sealed runtime）。`--owner-runtime` 可透過完整的 SHA-256 選取另一個已安裝且經過驗證的擁有者。其原生執行檔與宣告的功能必須滿足所選後端的要求。在完成審查的關機程序後，請使用相同的擁有者雜湊值、所選後端雜湊值與服務範圍（service scope）進行安裝。在停止狀態下重複執行 `service install --prepare` 即可審查不同的已安裝角色。已儲存的計畫仍必須屬於相同的執行個體、執行目錄、範圍與原生服務；其經過驗證的私人環境會被完整保留，包含目前 shell 中不存在的機密資訊（secret）。無效的已儲存紀錄會拒絕準備作業。安裝程序會在執行時期操作鎖定下維持嚴格的角色比對，並要求程序已停止且原生服務處於靜止狀態；僅憑找不到 PID 並不足夠。它不會自動停止服務、選擇備援方案，或自動升級舊版擁有者的功能。僅更新後端的操作會使用 `backend upgrade` 並保留目前的擁有者。

| 平台 | 範圍（`--scope user\|system`） | 寫入的檔案 |
| --- | --- | --- |
| macOS | `user`（主節點預設） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（在常駐模式下另加 `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（在常駐模式下另加 `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（在常駐模式下另加 `omnitron-owner.service`） |
| Linux | `system`（從屬節點預設） | `/etc/systemd/system/omnitron-daemon.service`（在常駐模式下另加 `omnitron-owner.service`） |

**重新啟動僅限當機情況**，因此 `up` 與 `down` 仍保有其原本的語意。正常的 `omnitron down` 會以結束碼 0 結束並保持停止狀態；發生當機或收到 `SIGKILL` 時會異常結束並被重新啟動（launchd 上為 `KeepAlive={SuccessfulExit:false}`，systemd 上為 `Restart=on-failure`）。安裝此服務並不會剝奪您使用 `down` 的控制權。

在耦合模式下，監督程式會執行與 `omnitron up` 所分叉（fork）相同的 `daemon-entry.js` —— 單一守護程式程式碼路徑搭配兩種啟動器 —— 且該進入點持有單一執行個體 PID 防護機制（pid guard），因此兩者絕不可能同時繫結。

## 開發 SDK {#development-sdk}

自 Omnitron 0.4.9 起，啟動或重新啟動原始碼應用程式會在啟動前重新整理其現有的 esbuild context。即使應用程式原始碼檔案未曾變更，已修復的套件安裝也會重新解析。CLI 與 RPC 僅對已確認上線的應用程式回報成功；在重試前，請先檢查失敗或進行中的啟動。

| 指令 | 結果 |
| --- | --- |
| `omnitron sdk init` | 準備取用端工作區的 pnpm hook 與發佈 lockfile |
| `omnitron sdk dev [checkout]` | 選取本機 SDK 並進行監看；`--stack <name>` 可啟用受監看本機應用程式的重新整理；`--reuse-only <digest>` 會重複使用已驗證的建置而不重新建置 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 建置 SDK、在已審查的基礎設施上啟動已停止的本機工作樹並持續監看。加上 `--no-watch` 可僅執行單次。 |
| `omnitron sdk status [--stack <name>] [--explain]` | 驗證匯入並顯示作用中的來源。針對 stack，將其 SDK 輸出及目前的擁有者世代與已記錄的重新整理回執進行比較。`--explain` 會在不聯繫擁有者的情況下（`admission: "not-checked"`），針對本機 registry 中繼資料、checkout 修訂版本／樹狀結構、lockfile／輸入項目、已解析的 SDK 版本以及 `previous.identity`（`device-changed-without-uuid`；新版 macOS 回執會繫結 APFS 卷宗 UUID 與 inode）執行離線診斷。支援全域 `--json`。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 在未變更的已接受 registry SDK 上，確認一次全新的 `preserve` 啟動（或僅限於已宣告 `staticCheckoutFiles` 的變更），而不影響其他 stack。接受符合存放庫物件格式的完整小寫 SHA-1（40 個十六進位字元）或 SHA-256（64 個十六進位字元）取用端 commit ID。 |
| `omnitron sdk prepare [checkout] --check` | 查詢下一次開發選取是否需要復原快照。省略 `--check` 可在取用端提供服務期間保留該快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 對照擁有者檢查已記錄的 SDK 啟動。省略 `--check` 可確認已認可的啟動。 |
| `omnitron sdk adopt --stack <name> --check` | 在取用端停止的狀態下審查目前的檔案。`--review <digest>` 會接受已審查的狀態，並將先前不確定的嘗試保留在歷史記錄中。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 使用明確的回滾成品還原或準備已審查的凍結 registry SDK 轉換（驗證完整的 SHA-1/SHA-256 取用端物件 ID；在沒有先前 SDK 回執的首次轉換中，可在 `plan.before.rollbackPatch` 下保留一個確切已提交的 `@omnitron-dev/prism` 修補程式以供回滾；當檢查固定不同 pnpm 版本的對等本機專案時，請將 `OMNITRON_SDK_INSPECTION_PNPM` 設為 pnpm 執行檔的絕對路徑） |
| `omnitron sdk vendored` | 還原已提交的 SDK 封存檔，並驗證其 lockfile 完整性、已安裝檔案及傳遞相依套件 |
| `omnitron sdk recover [--stack <name>]` | 在不重新建置或安裝的情況下，還原保留的 SDK 位元組與相依性繫結 |

每個指令皆接受 `--project-dir <path>`。開發者選取項目僅作用於本機。監看程式會在 `sdk dev` 的前景執行；儲存選取項目並不會建立背景監看程式。請保持該指令執行，或在結束後重新啟動它。

`recover` 需要具備已驗證檔案擁有權的保留轉換，以及已停止的原始碼應用程式。搭配 `--stack` 時，也會檢查指定的本機 stack。若中斷的建置或安裝前未記錄輸出檔案的擁有權，它會拒絕覆寫不相關的編輯或輸出。復原僅會還原位元組與繫結，不會重新啟動應用程式或認證其就緒狀態。在恢復工作前，請先檢查 `sdk status` 與已審查的 stack 狀態。

自 Omnitron 0.4.9 起，`sdk status` 也會驗證目前的 Turbo 建置輸入、原生 Node 產生器及輸出摘要。唯有當它們與已儲存的建置檢查點相符時，才會回報為最新建置。若原始碼或相依性已變更、建置未完成或檢查點過舊，則需要透過 `sdk dev` 重新建置；檢查作業永遠不會安裝、建置或重新啟動應用程式。

對於正在執行已確認 registry SDK 安裝的 stack，`sdk status --stack` 也會驗證由一連串已接受的 `local-sync` 執行時期更新所產生的新應用程式世代（當已連結的 `registeredPath` 解析至其實體 `root`，且服務世代、擁有者 ID、保留的停止 ID 及清冊在 prepare、admit、restore 與 accept 之間相符時，使用由 `runtime update prepare` 附加的唯讀 `registrySdk` 基準）。`registrySdk` 僅作為 `sdk status --stack` 的基準佐證——它永遠不會變更安裝回執或授權 SDK 選取、復原、協調或遷移，也無法由已中止的計畫、回滾、單純的停止／啟動、`preservationRenewal` 或已變更的 checkout 發出。在 SDK 保留期間，進度列最多每 2 秒回報一次已完成的一般檔案、符號連結及邏輯 MiB 數量（並在 `verify` 時回報一次）。

SDK 監看使用 Xec Loader 進行檔案系統觀測。自 Omnitron 0.4.9 起，受監看的目錄與共用檔案會遵循 Turbo 任務圖；由 Turbo 輸入項目決定某項變更是否需要建置。請在 Turbo 中宣告建置輸入，包含產生器與共用設定。不支援或無邊界的監看根目錄會產生明確的錯誤。系統會偵測原子儲存（atomic save）、合併變更，並在建置完成後處理建置期間進行的編輯。產生的輸出與已安裝的相依性不會觸發重建迴圈。取消操作會關閉監看程式，並等待使用中的建置完成。
請參閱[本機 SDK 開發與 registry 部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 專案管理 {#project-management}

*專案*是指包含多個具名 stack 的單一存放庫。只需註冊該存放庫一次；子目錄設定會將 stack 貢獻給該擁有者。關於組合與安全整併方式，請參閱[專案與 stack](./projects.md)。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 註冊存放庫一次 |
| `omnitron project configuration list <project>` | 列出擁有的設定來源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 匯入所有來源 stack；選用的 `--registration` 可保留較舊的命名空間 |
| `omnitron project configuration detach <project> <name>` | 在不重新啟動應用程式的情況下，將已匯入的來源還原為獨立註冊 |
| `omnitron project topology`（選填專案、`--stack <name>`） | 已設定的相依性與涵蓋範圍警告；支援全域 `--json` |
| `omnitron project list`（別名 `proj list`） | 列出已註冊的專案 |
| `omnitron project remove <name>` | 取消註冊（不會刪除檔案） |
| `omnitron project scan` | 掃描應用程式啟動程序並回報其基礎設施需求 |

別名：`omnitron proj` 的功能與 `omnitron project` 相同。

## 堆疊管理 {#stack-management}

*堆疊*（stack）是專案內的具名環境（常見值：`dev`、`staging`、`prod`）。堆疊會將部署與基礎設施的範圍限定於專案應用程式的子集。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（別名 `stacks list`） | 列出所有專案中的全部堆疊（可使用 `-p, --project` 篩選） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 建立新的堆疊（`-t, --type local\|remote\|cluster`，預設為 `local`；`-a, --apps` 以逗號分隔的名稱或 `all`，預設為 `all`） |
| `omnitron stack delete <project> <stack>` | 移除堆疊 |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | 顯示堆疊內各應用程式的狀態（以及選用的遠端部署確認等待） |
| `omnitron stack progress <project> [stack]` | 顯示每個堆疊、節點與應用程式的最新遠端傳輸觀測記錄，包含其操作 ID 與任何版本 ID |
| `omnitron stack diagnose <project> <stack>` | 在啟動前執行唯讀的先決條件檢查與規劃變更檢查 |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | 讓管理員預覽或確認[保留的容器觀測記錄](#revalidate-local)（`--checkout-restart` 用於銜接早於簽出閘道重啟復原機制的舊版地端後端）。維持應用程式原本的停止或執行狀態。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 讓管理員在保留容器的執行中地端工作樹堆疊上預覽或確認[地端閘道 Lua 重新載入](#reload-local-gateway)（`--revalidate` 會在 Docker 重啟後進行檢查）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [在冷啟動後不啟動應用程式的情況下檢閱地端閘道變更。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 從設定的存放區擷取遺失的版本、檢查目標准入條件，並在地端或遠端堆疊上暫存封存檔 |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | 啟動堆疊。明確指定的版本會成為持久的地端選取項目，後續啟動會重複使用該版本。搭配 `--infrastructure preserve` 時，`--add-application` / `--return-expansion` 會套用或復原單一應用程式的擴充。 |
| `omnitron stack start <project> <stack> --working-tree` | 從已註冊的原始碼啟動已停止的地端堆疊，並清除其版本選取。僅限版本的堆疊會拒絕此選項。 |
| `omnitron stack resume <project> <stack>` | 在已確認的叢集停止後，於節點上繼續執行保留的版本。部分成功或未確認的結果會以非零結束碼結束。請在 `--json` 輸出中檢查各節點狀態。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 檢查每個目標。預設會停止應用程式與容器，並保留磁碟區。加上 `--keep-infrastructure` 可在停止應用程式的同時保留容器與擁有權。執行時請使用相同的模式與摘要。 |
| `omnitron stack runtime <project> <stack>` | 顯示執行時期詳細資訊（容器、連接埠） |

僅停止應用程式的維護性停止也會停用自動繼續執行應用程式的功能，並保留所選的版本。後端或擁有者重新啟動時不會再次將其啟動；請明確使用 `stack start`。兩種停止模式共用相同的權限、檢閱、執行圍欄與逐節點回執。無法確認保留狀態的舊版遠端節點會阻擋準備作業，而不會套用破壞性的備援機制。請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

### 在地端 Docker 重啟後 {#revalidate-local}

如果相同的容器再次恢復健康狀態，但其觀測到的世代已變更，管理員可以在執行中的後端上檢閱相關證據。這需要一個擁有其基礎設施的已註冊地端堆疊、一項保留的配置，以及現有的保留啟動核准。

```bash
omnitron --json stack revalidate sample dev
```

比對預覽中的專案、堆疊、容器 ID 與變更項目。決定是否確認前，請先檢查 `data.launch`。

| 變更項目 | `data.launch` | 確認後的效果 |
| --- | --- | --- |
| 核准仍然相符 | `unchanged` | 已儲存的啟動核准維持最新狀態。 |
| 僅原生觀測結果不同 | `renew` | Omnitron 會使用該觀測結果更新核准。 |
| 無法從新證據重現先前的啟動 | `separate-review-required` | 監控系統會接收新的觀測結果。已儲存的啟動保持不變。 |

若啟動需要獨立檢閱，請使用
`omnitron stack start sample dev --infrastructure preserve --dry-run` 進行檢查。

若要確認，請將確切的 `data.digest` 傳遞給
`omnitron stack revalidate sample dev --review <digest>`。這會再次檢查容器。替換容器或變更擁有者、組態或連入繫結都會阻擋確認。這兩個步驟皆不會啟動應用程式、佈建容器、選取版本或執行遷移。

### 重新載入地端閘道 Lua 模組 {#reload-local-gateway}

在具備保留閘道容器、執行中且獨立擁有的地端工作樹堆疊上，管理員可以檢閱並重新載入兩個不同的 40 字元 Git 提交之間變更的單一現有 `lua/*.lua` 檔案（權限模式 `0644`），而無需停止應用程式或替換容器。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

預覽會從地端 Git 物件讀取這兩個提交，驗證 HEAD、Git 索引與即時掛載的檔案是否符合 `--to`，驗證四個唯讀閘道掛載（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），並傳回 `operation: "reload"`（或當先前已確認的重新載入僅等待監控系統協調時傳回 `"adopt"`）以及一個 64 字元的 SHA-256 `digest`。請使用 `--review <digest>` 進行確認：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重新載入會測試 OpenResty 組態、在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下記錄私人意圖回執、傳送一次 `HUP` 訊號、等待同一主程序下的替換工作程序就緒，並僅在 `launch` 為 `renew` 時更新已儲存的啟動核准。如果在確認期間遺失 RPC 確認通知，CLI 會以非零結束碼結束並回報 `outcome: "unknown"`，且不會自動重試；採取下一步行動前，請先檢查堆疊並重新預覽。

對於已停用的地端堆疊，請將 `--retained-stop <uuid>` 搭配目前已完成之 `--keep-infrastructure` 停止作業使用（在沒有執行中基礎設施監控程式的情況下進行冷閘道停止時，會在 `stack stop --keep-infrastructure --dry-run` 中設定 `coldGateway: true`，並需要獨立的清冊確認與明確的 `--review <digest>`，同時記錄 `retainedGatewaySha256`）。`--revalidate` 與 `--retained-stop` 互斥，且 `--retained-stop` 必須是小寫的 v4 UUID。請檢查每個保留的容器 ID、啟動時間與 Lua 雜湊值。加入 `--review <digest>` 時請維持相同的提交與停止 UUID。預覽與確認皆會回報 `savedStart: null` 與 `launch: "separate-review-required"`。應用程式會保持停止狀態。閘道回執不會授權 SDK、備份或資料庫遷移。

### 在保留基礎設施的情況下重新啟動 {#restart-with-preserved-infrastructure}

對於保留的版本，請在執行前檢查保留啟動作業：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在經過檢閱的停止作業後，請使用傳回的摘要來執行該確切的啟動作業：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留啟動會重新檢查版本准入條件與原生基礎設施證據，並略過佈建、設定、遷移、靜態檔案上傳與環境佈建；若有任何不相符，便會拒絕啟動。執行時期或安裝路徑的變更可能會使先前的摘要失效，而需要重新進行檢閱。

`stack stop --keep-infrastructure` 會持久選取保留原則。一般的啟動或自動啟動無法在未經察覺的情況下以協調作業取代它。明確的 `--infrastructure reconcile` 是一項需另行檢閱的佈建、設定與遷移作業。有關責任邊界，請參閱[基礎設施擁有權](./infrastructure.md#infrastructure-ownership)。

在首次啟動前或變更環境後：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

相同的報告也會顯示於 Console 的 **Stacks → Diagnose** 下。JSON 包含 `checkedAt`、`durationMs`、`status`、結構化的 `checks` 與明確的 `deferred` 涵蓋範圍。結束碼 `0` 表示先決條件檢查已通過（可能包含規劃中的建立或下載項目）；`1` 表示發現阻礙項目；`2` 表示證據不完整或請求失敗。先決條件檢查通過並不保證資料庫遷移或應用程式啟動一定成功。此指令不會執行任何佈建或遷移。

地端 Docker 檢查項目包含已宣告的容器擁有權、規格變更、健康狀態、映像檔與具名磁碟區可用性、繫結掛載以及主機連接埠衝突。遠端目標主機的檢查仍明確標示為不完整；`infra inspect` 與 `node check` 可提供互補的證據。專案組態為常駐程式已載入的組態；編輯專案組態檔案後請重新載入。

### 將已停止的堆疊移至已檢閱的節點 {#move-a-stopped-stack}

| 指令 | 建立或確認的項目 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在符合資格的建置機器上擷取可攜式部署宣告。 |
| `omnitron stack review-host-bindings <project> <stack>` | 讀取該版本與接收端的公開主機組態及單元摘要。 |
| `omnitron host-config attest <profile>` 與 `omnitron host-config receive <ticket>` | 證明已安裝的私人組態，並授權在 Linux 接收端上進行短期被動安裝。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收端的票證安裝已檢閱的主機組態。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用從標準輸入讀取的加鹽指紋，針對錢包檢查核發的 Monero 主網子地址。 |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 檢閱已停止堆疊的版本與接收端。將傳回的摘要傳遞給 `--review` 會記錄該配置（確認啟動請搭配 `stack confirm-start --journal-run <ids...>`）。 |

配置決策會識別目的地。啟動後請驗證執行時期健康狀態與應用程式資料。[版本生命週期](./releases.md)

## 應用程式生命週期 {#app-lifecycle}

`omnitron watch` 用於控制單一應用程式的原始碼監看。使用 `omnitron watch status <app>` 檢視其註冊狀態（若存在則會印出 `Source build <state> · attempt <N> · accepted <N|none>`），使用 `omnitron watch suspend <app>` 在程序執行期間暫停監看，以及使用 `omnitron watch resume <app> <receipt>` 恢復該註冊狀態以繼續偵測後續變更。

這些指令接受 `[app]` 引數。若未指定應用程式，則會對**所有**受管理的應用程式執行操作。

`start`、`stop` 與 `restart` 僅會輸出純文字，並在開始執行動作前拒絕 `--json` 與 `OMNITRON_OUTPUT=json`。若需要結構化觀察結果中的應用程式狀態，請使用 `omnitron list --json`。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron start [app]` | 透過執行中的常駐程式啟動具名應用程式。全機群啟動也可以啟動已停止的常駐程式。 |
| `omnitron stop [app] [-f]` | 停止選取的應用程式。傳入 `--force` 可要求強制停止。 |
| `omnitron restart [app]` | 停止 + 啟動 |
| `omnitron reload [app]` | 依序重新載入具名 bootstrap 應用程式的受監管子程序，並在第一個子程序失敗、身分變更或 30 秒健康檢查逾時時停止。傳統應用程式會進行重新啟動。目前的批次指令會觸發完整重新啟動。 |

使用完整的應用程式名稱（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`）可將請求限制在單一程序群組。現有應用程式會使用其已註冊的啟動定義，即使在專案重新載入後亦同。若兩個堆疊共用相同的簡短名稱，操作人員必須選擇完整名稱。當缺少已註冊的控制代碼（handle）時，`start` 與 `restart` 會接受來自其相符專案與堆疊的宣告。若具名啟動無法連線至常駐程式，指令會以錯誤結束。使用 `omnitron up` 啟動常駐程式時，也可以一併啟動其設定的堆疊。使用 `omnitron stop all` 可指定所有受管理的應用程式。這些操作需要常駐程式處於可回應狀態。在收到常駐程式無法使用訊息或連線中斷後，請務必使用 `omnitron list --json` 確認觀察到的應用程式狀態，切勿盲目重試。若要明確關閉常駐程式，請使用 `omnitron down`。

具名 `stop` 僅控制目前的程序群組；它**不會**在已啟用的堆疊中永久保留應用程式排除設定。後續的堆疊啟動或開機復原仍可能再次啟動該應用程式。請勿將成功的停止回執視為連接埠或工作負載身分會持續保留給替代程序使用的保證。`stack stop` 會為**整個堆疊**記錄持久性意圖；在同層應用程式仍處於作用中狀態時，它不能用來替代排除單一應用程式的操作。[限定範圍的擁有者合約](./backend-handoff.md#owner-compatibility)提供了底層的隔離防護，但公開的單一應用程式生命週期目前尚未公開該保證。

## 資訊 {#information}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron list`（別名 `ls`） | 每個應用程式佔一列，接著每個拓撲程序佔一列 |
| `omnitron status` | 全常駐程式概覽（應用程式、執行時間、領導者、基礎設施） |
| `omnitron config [--json]` | 印出解析後的生態系統設定 |
| `omnitron init [--force]` | 在目前目錄寫入入門範本。覆寫現有設定需要確認或明確加上 `--force`。 |
| `omnitron init --existing --check` | 預覽現有套件或工作區的框架宣告與設定。 |
| `omnitron init --existing` | 寫入空白的應用程式與堆疊設定以供註冊。 |

使用 Ctrl+C 取消覆寫提示會保留現有設定，並以狀態碼 `130` 結束。非互動式取代則需要 `--force`。自 Omnitron 0.4.15 起，`--automation`、`--database` 與 `--service` 可為新的[專案入門範本](./projects.md#choose-a-project)選擇獨立功能。對於現有的工作區，請參閱[註冊逐步指南](./projects.md#bring-an-existing-project)。

**解讀 `omnitron list` 的子列。** 每個縮排的資料列代表應用程式程序拓撲中的一個項目，其中有兩個欄位傳達了單一數字無法表達的資訊。

集區項目（宣告 `instances > 1` 的項目）會執行多個程序，且該列會印出其中一個程序的 pid，因此也會同時印出其即時工作程序數量：`transform (worker) ×2`。當該數量與拓撲宣告的數量發生偏離時，會以黃色顯示為 `×1/2`；`doctor` 也會將相同的偏離回報為診斷發現。

當沒有項目負責統計該列的重新啟動次數時，`RST` 會顯示 `-`，而非 `0`。監管程式會為每個子程序保留重新啟動次數，而集區並非監管程式的子程序，因此對於集區列而言，如實的呈現方式為「未追蹤」。若顯示 `0`，會讓「從未重新啟動」與「未計數」看起來毫無差別。

`UPTIME` 是該列所印出 pid 對應程序的執行時間，而非整個應用程式的執行時間。若應用程式已執行一週，但底下某個子程序於一小時前重新啟動，該子程序的欄位便會顯示一小時。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

此指令使用與 Console **System** 相同的有界限收集器。具名節點會透過經認證的網狀網路進行查詢。JSON 輸出包含目標、收集時間、完整性以及完整快照。請檢查 `snapshot.unanswered` 以確認個別收集器的失敗情況。結束代碼 1 表示讀數無法取得、過期、不完整，或主機時鐘超前過多。即便如此，JSON 仍會包含所有成功的測量結果。

堆疊啟動也會在 JSON 中公開其結果。`outcome: "confirmed"` 要求堆疊處於執行中、所有回報的應用程式皆已上線，且沒有缺少基礎設施或節點。部分回應會包含受影響的資源並設定結束代碼 1。傳輸逾時會使結果處於未確認狀態。在重複請求之前，請先檢查堆疊與部署歷史記錄。

## 監控 {#monitoring}

常駐模式使用獨立的擁有者與後端守護服務。關於前置準備、當機復原、系統範圍與擁有者失敗邊界，請參閱[後端替換](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

即時追蹤日誌。省略 `[app]` 可讀取常駐程式自身的日誌。

| 選項 | 效果 |
| ------ | ------ |
| `-f, --follow` | 串流顯示新項目 |
| `-n, --lines <N>` | 顯示最後 N 筆項目（預設 `50`） |
| `-l, --level <lvl>` | 設定 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 的最低嚴重層級。使用 `unknown` 或應用程式自訂的層級進行精確比對。 |
| `-g, --grep <pattern>` | 依訊息正規表示式過濾 |
| `--file` | 從日誌檔案讀取（當常駐程式離線時自動退回此模式） |
| `--node <name-or-id>` | 從單一已註冊的遠端節點讀取複寫的記錄；絕不會退回使用本機檔案 |

在正式環境診斷時，請使用完整的應用程式控制代碼：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 會透過登錄庫解析節點名稱或唯一 ID 前綴，並使用與 Console 相同的 `OmnitronLogs.streamLogs` 合約。`--node` 與 `--file` 互斥。針對本機電腦請省略 `--node`。JSON 輸出會記錄來源與節點；空的查詢結果並不代表沒有發生任何請求。

### `omnitron monit` {#omnitron-monit}

互動式終端機儀表板，顯示即時的個別程序狀態、CPU、RSS 記憶體與重新啟動次數。按 `q` 離開；拒絕 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

來自 `titan-health` 指標的常駐程式與應用程式複合健康報告。省略 `[app]` 可取得完整的常駐程式摘要；支援 `--json`，並在整體狀態為降級或不健康時以非零代碼結束。

### `omnitron metrics [app]` {#omnitron-metrics-app}

目前 CPU、記憶體、延遲、RPC 計數器以及指標儲存確認（`storage.status`）的快照。支援 `--json`。

| 選項 | 效果 |
| --- | --- |
| `--local-postgres-waits` | 使用本機控制平面 PostgreSQL 設定檔檢查彙總等待時間、資料表計數器、整體資料庫 `databaseBytes`、關聯表大小（`metrics_samples`、`logs`、`sync_ingested`）以及 `metrics_samples` 索引大小／掃描次數 |

### `omnitron telemetry reset` {#telemetry-reset}

管理員可在 CLI 或 Console 中分別重設指標與營運日誌。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理員可以使用 `--dry-run`（預設值）預覽所選歷史記錄的大小。`--scope` 接受 `metrics`、`logs` 或 `both`。`--review` 與 `--receipt` 需要小寫 v4 UUID，且彼此之間或與 `--dry-run` 皆不可併用；重複的 `--scope`、`--review` 或 `--receipt` 旗標以及多餘的位置引數會遭到拒絕。重設作業會永久刪除控制器 PostgreSQL 資料庫（`public.metrics_samples` 及／或 `public.logs`）中所有應用程式的該項歷史記錄，包含已同步的複本。稽核記錄、同步回執、日誌檔案、備份與遠端資料庫則會維持完整。重設後仍可能出現已排隊或新產生的項目。

在同一個工作階段與範圍內，請於兩分鐘內使用 `--review <uuid>` 確認一次。啟動前驗證失敗會回報 `outcome: "not-started"`。若遺失確認回應，CLI 會以狀態碼 `1` 結束並回傳 `{ scope, outcome: "unknown", receiptCommand }`；請使用相同範圍搭配 `--receipt <uuid>` 進行檢查，切勿重複執行重設。

### `omnitron health-check [app]` {#omnitron-health-check-app}

檢查應用程式回報的健康狀態、宣告的就緒狀態以及 HTTP/TCP 可用性。執行中的程序或 HTTP 200 無法覆寫失敗的應用程式檢查。未指定應用程式名稱時，會包含每一個本機應用程式與已宣告的堆疊基礎設施。

使用 `omnitron --json health-check [app]` 可取得相同的結構化報告。當任何檢查處於降級或不健康狀態時，人類可讀模式與 JSON 模式皆會以狀態碼 1 結束；JSON 輸出會保留個別檢查項目及其原因。

### `omnitron discover` {#omnitron-discover}

透過 `OmnitronDiscovery.scanAll` 掃描本機 Docker 容器與已註冊的 SSH 主機，以找出尚未納入登錄庫追蹤的 Omnitron 受管理程序與容器。在納管現有機群時非常實用。

## 擴展 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

調整執行中的 bootstrap 應用程式內單一已宣告程序集區的大小。必須指定程序名稱；傳統應用程式與單例程序無法調整大小。數量必須是正的安全整數。固定集區接受 1 至其設定的 `maxInstances`（未設定最大值時則為宣告的大小）。自動集區會保留其宣告的初始大小作為最小值，並使用其設定的最大值，若未設定則為初始大小的四倍。

這會變更執行時期的成員數量，直到重新啟動為止。此操作不會改寫應用程式設定；重新啟動會恢復宣告的大小，且自動擴展仍會保持作用。結果會回報所選集區觀察到的數量。對於代理程式，`omnitron --json scale <app> <count> --process <name>` 會回傳請求、觀察結果與 `lifetime: "until-restart"`。若分派的請求逾時或其結果不明，請在重試前先檢查該集區。

擁有者必須公告 `processPoolResize@1`。較舊的擁有者會拒絕該請求，且不會變更應用程式。僅更新後端並不會為執行中的擁有者新增此功能。

## 診斷 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

對整個安裝環境執行一次全面檢查，並回報問題、識別問題的證據以及修復指令。

它會直接讀取資料庫而非透過常駐程式，因為即使資料庫結構描述（schema）遺失，常駐程式仍能正常回應 RPC 請求。

**檢查範圍。** 每項發現的 `id` 均以所屬區域作為開頭，因此下表與輸出所採用的清單完全一致：

| 區域 | 檢查內容 |
| ---- | ---------------- |
| `daemon` | 是否回應、回應速度、近期是否重啟過、是否正在彙總指標 |
| `app` | 受管應用程式及其子程序，以及它們宣稱使用的連接埠與實際回應的連接埠 |
| `disk` | 執行個體檔案系統的可用空間，以及 Linux RAID 或 NVMe 的健康狀態。[檢查儲存空間警報](./diagnostics.md#host-storage-health)。 |
| `infra` | 基礎設施容器、其原生探測新鮮度（`infra.health-probe`）、儲存空間／MinIO 容量餘裕（`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity`、`infra.volume-comparison`）、已發佈的連接埠，以及已從堆疊分離的容器 |
| `db` | 連線可達性、常駐程式所需的資料表、待執行的遷移，以及 `public.logs` 與 `public.metrics_samples` 的資料表大小／膨脹情況（包含最舊資料列存在時間，以及透過 `omnitron telemetry reset --scope <metrics\|logs> --dry-run` 進行預覽的指引） |
| `build` | 比建置輸出更新的原始碼、從未建置過的原始碼，以及比目前執行中建置版本更舊的常駐程式 |
| `webapp` | 主控台是否正常提供服務，以及其 Proxy 是否能連線至常駐程式 |
| `logs` | 當日錯誤是否由單一訊息主導；在無單一訊息主導時是否由重複訊息主導；訊息列是否重複儲存兩次；操作是否無限制地重複嘗試 |
| `alerts` | 已啟用但運算式永遠無法觸發的警報規則 |
| `metrics` | 是否有收到任何 CPU 或記憶體讀數 |
| `project` | 每個已註冊專案的設定，直接從檔案讀取而非向常駐程式查詢 |
| `auth` | 哪些 RPC 方法無須憑證即可回應，以及常駐程式是否可從此主機外部連線 |
| `doctor` | 因自身問題而執行失敗的檢查項目，確保任何檢查缺口都不會無聲被略過 |

| 選項 | 作用 |
| ------ | ------ |
| `--json` | 機器可讀的輸出格式（見下文） |
| `--volumes-only` | 依需求檢查已掛載的磁碟區（依 socket 指紋、裝置與檔案系統 ID 分組，並偵測 `capacityVaries`） |
| `--compare-volumes <file>` | 將目前觀察到的已掛載磁碟區狀態與已儲存的 `--volumes-only` JSON 快照進行比較 |

當任何發現的嚴重程度為 `error` 時，結束代碼為 `1`，因此可作為 CI 閘道使用。

**「找不到問題（no problems found）」的含義。** 無法執行的檢查會與「已執行且未發現問題」的檢查分開回報：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

無法連線的資料庫會連帶使五項檢查無法執行，而未回應的常駐程式則會導致七項檢查無法執行。若沒有該區段，無聲略過的檢查缺口與完全乾淨的檢查結果將會顯示為相同內容，進而把維運人員引導至完全相反的判斷方向。

在 `--json` 輸出中，此區分透過兩個欄位表示：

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

`ok` 代表「未發現任何問題」；`complete` 則代表「所有項目皆已檢查完畢」。只讀取 `ok` 欄位的閘道無法區分「健康的安裝環境」與「未經檢查的環境」。

每項發現都帶有穩定的 `id`——例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 項目會列出該檢查原本會回報的 ID；若單一檢查涵蓋多項結果，則以 `prefix.*` 表示。

建議事先瞭解 `project.config-unloadable` 的意義：當設定無法載入時，常駐程式會拒絕啟動，而不會以空無應用程式的狀態啟動，因此這項發現的提示就等同於在該專案目錄中執行 `omnitron up` 失敗時所顯示的錯誤訊息。此檢查會直接讀取設定檔而非詢問常駐程式，因為數小時前已載入舊設定的常駐程式並無法得知檔案在載入後是否已被編輯。

### `omnitron storage roots` {#omnitron-storage-roots}

預覽或儲存執行個體本機檔案系統識別資訊（`device` + `inode`），用於選用的控制器儲存批次保留空間（可透過 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 與 `OMNITRON_STORAGE_SCRATCH_ROOT` 植入初始設定）：

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

加上 `--native` 可直接指定原生本機主機。在已設定虛擬根目錄的受管主控常駐程式上，這些根目錄也會啟用[控制器指標保留空間保護](./observability.md#virtual-host-reserve-protection)。請參閱[儲存根目錄與批次保留空間](./infrastructure.md#storage-roots-and-batch-reservations)。

### `omnitron inspect <app>` {#omnitron-inspect-app}

對應用程式進行深入診斷——包含公開的服務、記憶體明細以及待處理的請求。

| 選項 | 作用 |
| ------ | ------ |
| `--graph` | 呈現即時 DI 相依性圖表，而非記憶體／服務資訊 |
| `--format <mermaid|dot|json>` | 圖表格式（預設為 `mermaid`） |
| `--focus <token>` | 將圖表限制在單一權杖（token）及其閉包（closure）範圍內 |
| `--direction <ancestors|descendants|both>` | 閉包方向（預設為 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在受管應用程式上呼叫 RPC 方法：

```bash
omnitron exec api users findById u_42
```

若引數外觀符合 JSON 格式，會解析為 JSON；否則視為字串處理。

### `omnitron env <app>` {#omnitron-env-app}

顯示應用程式解析後的環境變數（合併專案、堆疊與個別應用程式覆寫設定後的結果），預設會遮罩密鑰值。支援 `--json`。

| 選項 | 作用 |
| --- | --- |
| `--reveal` | 以明文顯示密鑰值（僅限 `admin`；會呼叫 `OmnitronDaemon.revealEnv` 並於稽核軌跡中寫入一筆紀錄） |

## 遠端常駐程式 {#remote-daemons}

本機與遠端節點皆可使用相同的[角色與程序檢查](#check-a-running-node)。

| 指令 | 作用 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 註冊遠端節點（預設連接埠為 `9700`） |
| `omnitron remote remove <alias>` | 取消註冊 |
| `omnitron remote list` | 列出已註冊的遠端節點 |
| `omnitron remote status <alias\|uuid> [--health]` | 依別名或確切的已註冊節點 UUID 檢查執行中的角色、擁有者觀測狀態與應用程式程序（傳入 `--health` 可一併取得目前的常駐程式／應用程式健康狀態及受限的失敗代碼） |

## 機群操作 {#fleet-operations}

跨所有遠端節點（以及本機常駐程式）進行彙總操作。

| 指令 | 作用 |
| ------- | ------ |
| `omnitron fleet status` | 整個機群的狀態 |
| `omnitron fleet health` | 整個機群的健康狀態 |
| `omnitron fleet metrics` | 整個機群的彙總指標 |
| `omnitron fleet list` | 列出機群成員，以及心跳新鮮度和作用中的配置保留（placement-hold）修訂版本 |
| `omnitron fleet drain <member-id> [--apply]` | 預覽（預設）或對確切端點套用配置保留；執行中的程序會保持運作 |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | 當成員具備新鮮的心跳（`<= 30s`）且修訂版本相符時，預覽或清除配置保留 |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | 預覽或清除離線成員上的配置保留，並將其標記為離線（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | 依據鎖定的請求與收據位元組，驗證先前發佈的本機靜態資源集區 |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | 在不停止工作負載的情況下，觀測直接的 Linux 系統轉換 |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | 驅動或檢查 Linux 系統轉換（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`status`） |

針對已註冊的 Linux 系統，請遵循[傳遞與轉換](./cluster.md#linux-system-delivery)。
針對應用程式資源，請參閱[閘道暫存與發佈](./releases.md#prepare-gateway)。

## 叢集（領導者選舉） {#cluster-leader-election}

| 指令 | 作用 |
| ------- | ------ |
| `omnitron cluster status` | 已確認的授權、原因、租約新鮮度、紀元（epoch）以及受接收者隔離（recipient-fenced）的操作。支援 `--json` |
| `omnitron cluster step-down` | 以管理員身分釋放目前的租約 |

叢集操作需要在常駐程式設定中將 `cluster.enabled: true` 設為啟用。

## 密鑰（靜態加密） {#secrets-encrypted-at-rest}

| 指令 | 作用 |
| ------- | ------ |
| `omnitron secret set <key>` | 使用隱藏的終端機輸入或標準輸入（stdin）儲存密鑰 |
| `omnitron secret set <key> --stdin` | 供自動化流程使用的明確標準輸入（stdin）方式 |
| `omnitron secret get <key>` | 讀取已解密的密鑰 |
| `omnitron secret list` | 列出所有鍵（隱藏密鑰值） |
| `omnitron secret delete <key>` | 刪除密鑰 |
| `omnitron secret sync-probe-netrc <name> --key <key>` | 從單一保存庫 JSON 密鑰 `{ "user", "password" }` 不可分割地具體化或輪替 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（`0700` 目錄中的 `0600` 檔案），供[受限的 JSON-RPC 健康檢查](./infrastructure.md#bounded-jsonrpc-probes)使用 |

`secret sync-probe-netrc` 會連線至所選取的作用中本機控制器、執行一次保存庫讀取、驗證 `<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）與可列印的 ASCII 憑證權杖（拒絕 `"`、`#`、`\`，以及 `user` 中的 `:`）、透過權限為 `0700` 的 `.{name}.pending` 暫存目錄序列化並行寫入者、對檔案與父目錄執行 `fsync`，並以不可分割的方式重新命名將 `health.netrc` 就位。它會拒絕符號連結、硬連結、未受管檔案、錯誤的權限模式／UID 或大於 4096 位元組的檔案；若寫入過程遭到中斷，遺留的 `.{name}.pending` 會阻擋新的同步作業，直到維運人員確認程序已結束並清除暫存目錄為止。請將父目錄以唯讀方式掛載至容器中，而非直接繫結（bind）該檔案。

常駐程式會將加密信封（encrypted envelope）儲存在其 SQLite 狀態儲存區中；先前的 `~/.omnitron/secrets.enc` 為舊版遷移來源。保存庫的寫入權歸執行中的常駐程式所有；遭到拒絕的 RPC 寫入絕不會退回修改其檔案。

省略密鑰值即可在終端機中以無回顯（without echo）方式輸入，或透過安全的來源從標準輸入（stdin）傳入。輸入上限為 64 KiB；結尾的一個 LF 或 CRLF 會被移除。系統會拒絕空白輸入以及彼此衝突的位置引數與 `--stdin` 來源。位置引數值仍保持相容，但會發出警告，因為 Shell 歷史紀錄與程序引數可能會洩漏該值。`secret get` 會刻意印出密鑰值；請僅在確實需要該輸出時使用。

請在專案設定中保留參照，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。透過參照可限制哪個應用程式能接收到該密鑰值。請勿將憑證放入原始碼檔案、前端套件或指令引數中。即使採取靜態加密，仍須妥善保護保存庫密碼片語、狀態備份以及主機帳號。

遠端部署會透過 Xec 的 SSH stdin 通道傳送解析後的設定與遷移環境，而非將憑證嵌入指令引數中。既有的部署租約仍會隔離並保護這些操作。節點設定會具體化為私有檔案（0600），使應用程式得以獨立於控制器之外進行重啟；該主機的管理員可讀取此檔案。遷移輸出會使用共用的診斷遮罩器，但應用程式本身仍必須避免印出密鑰值。失敗或中斷的遷移不會自動重試：請先檢查其帳本（ledger），再決定是否重新執行。

## 部署 {#deployment}

### 專案部署 — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` 會執行已註冊的單步驟部署管線（依據
`OMNITRON_DEPLOYMENT_TARGET` 進行檢查 — 請參閱[驗證部署回條](./releases.md#deployment-target)），
或執行原生的已審核不可變版本替換：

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

您也可以直接透過 `omnitron stack start <project> <stack> --release <id>` 來部署
或回滾已建置的版本。退回至先前版本時，會使用先前的 ID 執行相同的已審核工作流程。
若為本機堆疊，請參閱[釘選本機堆疊](./releases.md#pin-a-local-stack)。

`omnitron deploy app` 與 `omnitron rollback` 屬於保留的拒絕指令：它們會以非零
狀態碼結束且不變更任何應用程式，因為先前的逐應用程式路徑既無法安裝指定的版本，
也無法還原較早的產物。對應的 RPC 變更操作同樣會在變更資料庫或程序之前予以拒絕。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

建置應用程式產物，但不進行發佈或啟動。若要建置包含原始碼提交、資訊清單與閘門的
版本，請使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

顯示此機器上每個 Tor 容器的 Tor 隱藏服務 onion 位址，或縮小範圍至單一
`[project]` 與 `[stack]`。支援全域 `--json` 選項。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## 基礎設施 {#infrastructure}

管理依據各應用程式的 `omnitronConfig.infrastructure` 所佈建的基礎設施容器
（Postgres / Redis / MinIO / 自訂）。

| 指令 | 作用 |
| ------- | ------ |
| `omnitron infra up` | 佈建並啟動所有基礎設施服務 |
| `omnitron infra down` | 移除由目前獨立組態所擁有的容器並保留其磁碟區。舊版 `--volumes` 選項會被拒絕。 |
| `omnitron infra status [--stack <project>/<stack>]`（別名 `infra ps`） | 檢查此主機，或解析已註冊的堆疊並顯示其本機容器或遠端逐節點觀測資訊。[讀取清冊](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 檢視單一或所有基礎設施服務的日誌 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 開啟本機堆疊的 PostgreSQL Shell 或執行單次 SQL。此指令會回傳用戶端的結束狀態碼。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 開啟本機堆疊的 Redis Shell，或在所選資料庫中執行 Redis 指令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 搭配 `--stack` 時，可透過已註冊的堆疊擁有者（`OmnitronProject`）進行遷移的審核（`--dry-run`）、執行（使用 `--keep-infrastructure` 停止應用程式後搭配 `--review` + `--request-id`）或檢查（`--status`）；加上 `--release <id> --ledger <file>` 可搭配逐程式帳本執行已準備的本機版本遷移。若在獨立生態系統中未指定 `--stack`，則依相依順序執行工作區 `pnpm run migrate` 指令碼。請參閱[資料庫遷移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用現有的磁碟區重新建立擁有的容器。 |

直接變更基礎設施需要獨立安裝環境。對於宣告具名堆疊的專案，請使用專案與堆疊生命週期來佈建或移除容器。已納管的節點則需透過叢集生命週期協定取得准入。直接的容器操作會在移除前驗證擁有權並使用觀測到的 Docker ID。

## 管線（Xec 自動化） {#pipelines-xec-automation}

| 指令 | 作用 |
| ------- | ------ |
| `omnitron pipeline check <file>` | 離線驗證 JSON 定義及其相依圖 |
| `omnitron pipeline list` | 列出所有管線 |
| `omnitron pipeline show <id>` | 檢查單一定義及其目前修訂版 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 建立 JSON 定義，或在不覆寫並行編輯的情況下替換其已審核修訂版 |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | 持久化穩定的已審核請求而不執行它 |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 認領並單次啟動已準備的請求 |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 從已審核的檢查點繼續執行，而不重播已完成的工作 |
| `omnitron pipeline reconcile <runId>` | 檢查遠端啟動回條而不分派新工作 |
| `omnitron pipeline run <id> [--params-file <file>]` | 讀取目前修訂版並提交執行 |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | 檢查步驟、嘗試次數、狀態、保留輸出與選用的 Shell 回條驗證 |
| `omnitron pipeline cancel <runId>` | 請求取消並等待擁有的執行完成 |

所有管線 RPC 方法皆需要 `admin` 權限。參數屬於資料而非原始碼替換。失敗、已取消與中斷的執行都會產生非零的狀態指令結束碼。關於定義、限制與復原行為，請參閱 [Xec 自動化](./automation.md)。

## 備份 {#backups}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron backup create [database]` | 備份單一資料庫；若未指定引數，則備份此本機上所有已佈建堆疊的資料庫 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 擷取單一儲存貯體目前的物件內容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 擷取單一堆疊的 onion 身分識別 |
| `omnitron backup full` | 走訪此主機上的堆疊資料庫、已宣告的 MinIO 儲存貯體、Tor 金鑰與常駐程式狀態 |
| `omnitron backup list` | 列出備份及其 ID、堆疊、目標與儲存貯體 |
| `omnitron backup restore <id>` | 還原至所記錄的來源位置 |
| `omnitron backup schedule <target> <cron>` | 排程單一資料庫、`all` 資料庫或執行 `full` 備份回合 |
| `omnitron backup schedules` | 顯示已設定的排程、其最新執行結果與下次執行時間 |
| `omnitron backup unschedule <target>` | 移除排程 |

若要從定期執行的 `all` 或 `full` 備份回合中省略單一本機資料庫，請在擁有該排程的常駐程式上設定
[排程資料庫排除項目](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 會標示僅供手動備份的資料庫。其 JSON 輸出包含已載入的
`scheduledDatabaseExclusions` 以及每次回合的 `excludedDatabases`。手動執行
`omnitron backup create catalog/dev/cache` 仍會擷取所選的資料庫。

進行資源備份時請明確指定專案與堆疊。當應用程式寫入端停止時所保留的基礎架構仍可定址存取。常駐程式會驗證容器擁有權並使用其不可變 ID。封存索引會記錄專案、堆疊與儲存貯體；若原始位置無法使用，還原操作將會拒絕執行，而不會改選其他堆疊。缺少來源中繼資料的舊版封存檔需要剛好只有一個符合條件的本機目標。舊版物件封存檔會參照 `storage` 儲存貯體。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

建立與還原備份需要管理員權限。CLI 與 Console 用戶端共用 `OmnitronBackups` Netron 合約；`createArtifactBackup` 接受
`{ project, stack, kind: 'storage-objects', bucket }` 或
`{ project, stack, kind: 'tor-keys' }`。

`full` 回合會獨立回報每個目標，包含未宣告的儲存貯體清冊與失敗狀況。其範圍涵蓋接收請求之常駐程式上已佈建的資源；它不會自動聯繫遠端常駐程式。MinIO 儲存貯體清冊來自堆疊所宣告的 `buckets`。明確的構件擷取可指定該同一已佈建服務上的另一個儲存貯體。

物件內容會以受限的並行度透過共用備份管線進行串流傳輸。每個操作都擁有獨立的私密憑證目錄；憑證不會出現在主機指令引數中。只有在傳輸與封存驗證完成後，快照才會發佈。在複製期間清冊發生變更、不支援的物件名稱，以及在可攜式檔案系統上發生衝突的名稱，皆會導致明確失敗。

這些物件封存檔僅保留目前的位元組內容，不包含 S3 版本歷史、原則、物件中繼資料或標籤。`full` 回合並非跨服務的不可分割快照。當需要應用程式一致性時，請先靜止寫入端。還原會覆寫已封存的鍵值、保留其他鍵值不動，且需要目標儲存貯體已存在。若還原過程中斷，請在恢復寫入端之前先協調目的地狀態。

資料庫傾印（dump）會使用私密暫存檔案，並對本機程序、壓縮、檔案寫入與發佈作業套用單一期限。預設的資料庫傳輸時間預算為每次傾印或還原 30 分鐘。請在各常駐程式上進行設定，詳見
[資料庫備份原則](./configuration.md#database-backup-policy)。目的地檔案會以獨佔方式建立；絕不會覆寫既有的檔案。在確認發佈成功之前，系統會先同步檔案內容及其所在的目錄。若無法確認發佈或建立索引，系統會保留完整的目的地檔案，並在錯誤訊息中指出該檔案名稱與不確定狀態。請先檢查該路徑與備份索引，再重複執行操作。

歷史 `.meta.json` 記錄只會在 SQLite 索引持久確認相同的身分識別與中繼資料後才會被移除。若發生資料庫錯誤、記錄衝突或檔案移除失敗，系統會保留來源檔案以供稍後重試。此機制旨在保護索引，但不會驗證封存檔是否能成功還原其應用程式資料。

失敗的請求、部分擷取以及空的擷取回合都會傳回非零的 CLI 結束狀態碼。還原與排程變更操作需要明確的確認回應。讀取指令會區分缺少診斷資料與空索引的情況，並且在沒有任何備份或排程存在時仍顯示未涵蓋的堆疊。先前失敗的排程回合，在其他方面皆成功的狀態查詢中仍會以警告呈現。

`omnitron backup schedules` 會在排程及其上次執行結果旁，同時回報生效的資料庫傳輸時間預算與
`databaseFreshness`（`source: 'postgres-index'`，將清點到的本機 PostgreSQL 資料庫劃分為 `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed`，外加 `unreachableStacks` 與 `inventoryIncomplete`，這些欄位亦包含於 `omnitron backup list` 中）；加上 `--json` 則會傳回相同的診斷資料。超過時間預算的操作屬於失敗的操作，絕不會被視為成功的部分備份。PostgreSQL 還原會忽略個人 `psql` 啟動檔案，並在遇到第一個 SQL 錯誤時停止。無論是 SQL 錯誤或逾時，都不會回復已經套用至目標的陳述式：還原並非單一交易。請保持寫入端停止，並先檢查目的地狀態，再決定要重新還原或改用其他復原方式。

本機 Docker 用戶端結束並不能證明其容器內執行的指令已經停止。管線會回報未解決的清理作業，而不會宣稱程序已終止。資料庫時間預算適用於此常駐程式上的每次 PostgreSQL 傾印或還原；S3 傳輸與 Tor 封存則有各自獨立的限制。目前尚未實作個別資料庫的覆寫設定，以及經確認的容器內 exec 終止機制。

### 檢查並協調單一操作 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起提供。** 這些指令公開了既有的 `OmnitronBackups` 操作合約。它們使用與控制器相同的收據；不存在獨立的 CLI 工作登錄表。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 會列出尚未完成的備份與還原嘗試。若提供完整的 UUID，則會讀取該次嘗試的詳細資訊，包含其終止歷史記錄。檢查操作為唯讀。取消與協調操作需要管理員權限，並需傳入當時檢查到的確切修訂版本（revision）。若修訂版本已過時，指令會直接失敗，而不會擷取較新的版本並重複該動作。

`reconcile` 會觀察同一筆執行作業；它絕不會重複執行傾印或還原。`cancel` 會要求擁有者停止該次嘗試並等待其限時確認。成功的協調作業可能會傳回**失敗**的備份：這代表已確認該執行作業停止，並不表示已建立封存檔。未完成或未知的結果會傳回非零結束碼與 `BACKUP_OUTCOME_UNCONFIRMED`，並在 JSON 錯誤中包含完整收據。未經審核的嘗試會保留其資源鎖定宣告。兩個指令皆不會將不完整的封存檔升格為有效備份，也不會在建立容器未獲確認時捏造容器 ID。

在包含 `982499fb` 的後端建置版本中，超過期限的資料庫傳輸會帶有 `BACKUP_DEADLINE_EXCEEDED` 代碼。採取行動前請先讀取其 `state`。`failed` 收據確認執行已結束。`unknown` 收據表示期限已到，且該執行作業仍需要協調。操作 UUID 會將收據連結至包含傳輸階段與封存位元組數的常駐程式診斷資訊。在較早的建置版本中，若收據僅回報 `BACKUP_FAILED`，請查詢對應的排程回合或常駐程式錯誤。

### 審核狀態未知的備份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起提供。** 當執行器協調作業無法確定資料庫備份的結果時，管理員可以使用 `omnitron backup acknowledge` 來允許執行新的備份，同時無須宣稱舊的備份已成功、失敗或停止：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

該指令會在原始收據中記錄經過驗證的操作者、原因、時間戳記與已審核的修訂版本。其狀態仍保持為 `unknown`；沒有任何完成證據或經認證的封存檔。既有的封存檔與尚未解決的暫存檔案會保持原樣。舊的操作 ID 無法再次執行。**新的**備份 ID 可以宣告並取得該資料庫的鎖定，但針對該資源的還原與其他變更操作仍會受到阻擋，直到原生協調機制確認舊的執行作業已停止或不存在為止。當控制器仍擁有該次嘗試或正在準備執行時期交接時，會拒絕此審核操作。`backup operations` 仍會繼續顯示已審核但狀態未知的嘗試。

結束狀態碼為零僅代表審核決策已提交成功。若回應過程中斷，請檢查原始收據，切勿改用較新的修訂版本重複提交相同的決策。取消與協調操作仍保留各自獨立的結果檢查機制。

對於早於此 RPC 版本的控制器，`--offline` 會使用相同的操作日誌。它要求所有受管理服務皆須透過正常生命週期停止、具備所記錄擁有者的正常關機與原生程序證據，且選定的執行時期必須支援備份審核。此指令本身**不會**停止服務。採用此途徑前請先準備好維護時段與回復方案；在支援此功能的控制器上，正常的線上指令無需關機即可執行。

一旦記錄了審核結果，執行時期選擇、後端替換與復原操作便會拒絕無法保留其歷史記錄與還原限制的控制器。即使應用程式發行版本或執行擁有者退回先前的版本，回復仍必須保留相容的後端。這是一項准入決策，而非對遺失執行收據的修復。

排程會在常駐程式重啟後繼續保留；在常駐程式停止期間不會執行。進行中的擷取、還原與排程保留作業會阻擋後端交接。準備交接階段會暫停排程准入，而若交接中止，系統會重新啟用已持久化的排程。

Omnitron 0.4.9 亦對明確的 `OmnitronBackups.deleteBackup` 操作加上隔離防護。封存檔移除是非同步進行的，因此刪除大型檔案時不會阻斷 RPC 或心跳檢測。單一封存檔的還原與刪除作業會序列化依序執行；彼此獨立的封存檔則互不影響。只有在檔案與索引項目皆已移除後，刪除操作才會回傳確認。若發生失敗，請先檢查回報的 ID 再行重試：檔案可能已經不存在，但索引仍保留著尚未完成的清理狀態。列出清單絕不會隱含完成該刪除作業。

## Kubernetes {#kubernetes}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 調整 Deployment 的副本數量 |

## 節點（基礎設施機器） {#nodes-infrastructure-machines}

註冊實體／虛擬機器，以用於機群維運與遠端部署。與 `remote daemons` 不同的是，節點是 SSH 目標，不一定會執行守護行程。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron node list`（別名 `ls`） | 已註冊的節點與最後觀測到的連線狀態。`--json` 會在 `data.nodes` 中傳回完整 ID。 |
| `omnitron node add ...` | 註冊節點（請參閱下方旗標） |
| `omnitron node update <id> ...` | 更新節點 |
| `omnitron node remove <id>`（別名 `rm`） | 移除節點 |
| `omnitron node check [id]` | 連線能力檢查（若省略則檢查所有節點） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 金鑰 |
| `omnitron node reconcile <node>` | 檢查歷史未驗證指標；僅限管理員使用 |
| `omnitron node alert-drill <node> [--reconnect]` | 從一個已納管的工作節點將[標記的測試事件](./observability.md#alert-drill)排入佇列並驗證。需要管理員權限。 |

使用 `omnitron --json node list` 進行機群自動化。每個節點都包含其完整 ID、端點、執行時期、標籤與最新狀態。若狀態為 null，表示控制器尚未取得任何觀測結果。相同指令也適用於較舊版本的控制器。

解析原始節點檢查結果的瀏覽器與 CLI 工具可從 `@omnitron-dev/omnitron/node-check` 匯入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck` / `OmnitronFinding` 型別。它會將每筆觀測結果分類為 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，使 SSH 逾時或格式錯誤的輸出絕不會被誤判為 `not-installed` 或 `not-running`。

對於 SSH 金鑰驗證，節點登錄檔會保留檔案參照或已加密的私鑰。讀取或編輯節點時，內嵌金鑰會顯示為 **保留已儲存金鑰（Keep stored key）**。變更節點的主機、連接埠或 SSH 帳號需要明確選擇憑證。現有的內嵌金鑰會在啟動期間移至保險庫。若保險庫無法使用，系統會保留原始憑證以供復原，並由控制器回報待處理的遷移作業。

除非提供 `--restore`，否則 `node reconcile` 為唯讀操作。它會使用原始時間戳記、數值與正規化標籤，將保留的來源取樣與 PostgreSQL 進行比對。相符的取樣會重複使用；遺漏的取樣則會透過 Titan 的持久性儲存交易進行還原。來源端只有在該提交完成後才會接受證明。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 預設為 `1`，接受 `1..2000`；每頁最多包含 256 筆項目與 2 MiB。JSON 輸出包含計數、未解析的來源資料列與一個 `continuation` 物件。可使用 `--after`、`--through` 與 `--epoch` 接續其 `after`、`through` 與 `epoch`。在確認失敗後，請重試相同的游標。重複執行已完成的修復不會產生新的取樣。

來源端必須支援對帳協定。沒有未驗證項目的較舊節點會以無操作（no-op）回應。對於存在缺口的較舊節點，請準備相容的更新或經審查的維護工作程式；此指令不會私下執行 SSH 程式碼。請參閱[歷史對帳](./cluster.md#reconcile-historical-metric-receipts)。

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

使用 `--ssh-secret-stdin` 時，互動式終端機會顯示遮罩提示：**Enter** 送出密碼或金鑰密語，**Ctrl+C** 則取消而不變更節點。透過管線輸入時會讀取至 EOF；結尾的單一 LF/CRLF 會被移除，而空白字元則會保留。輸入上限為 64 KiB。密鑰絕不會作為命令列引數傳遞。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

執行 `node update` 時，除非 `--ssh-auth` 明確變更驗證方式，否則密鑰會套用至節點已註冊的驗證方式。因此，既有的金鑰驗證節點不需重複指定 `--ssh-auth key` 即可接收金鑰密語。

## Webapp（Console UI） {#webapp-console-ui}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron webapp build` | 建置 React + Vite 套件組合 |
| `omnitron webapp start [-f]` | 啟動 Console 並啟用自動啟動；`-f, --force` 會明確取代此執行個體所擁有的容器 |
| `omnitron webapp stop` | 停止此執行個體的 Console 並停用自動啟動 |
| `omnitron webapp status` | 讀取容器狀態與發佈位址 |
| `omnitron webapp open` | 開啟 Console，必要時會暫時啟動它而不變更自動啟動設定 |

Omnitron 0.4.13 為 CLI 與守護行程提供統一的 Console 生命週期。Start 會使用運作中守護行程的本機管理員 Socket、其設定的連接埠以及發佈原則。Status 與 stop 會獨立檢查 Docker，因此即使後端發生故障也不會妨礙停止其 Console。進行中且經審查的執行時期更新會保留 Console 的變更權限，直到其收據達到終止狀態為止。這些本機生命週期操作使用原生的 macOS/Linux 鎖定機制。

這五個指令皆支援全域 `--json`。Build 輸出包含 `distPath` 與 `durationMs`；建置器的子程序輸出也會被擷取。Start 會回報觀測到的 `running`、`healthy`、`port`、`url` 與 `autoStart`；stop 則會回報 `stopped` 與 `autoStart`。若 `autoStart` 為 null，表示不存在可供更新的已儲存守護行程設定。Open 會等待系統瀏覽器啟動程式，並回報 `browserOpened` 以及是否先啟動了 Console。

生命週期錯誤會區分 `outcome: "not-started"`（例如守護行程不存在）、`"unknown"`（容器操作失敗且可能已造成部分變更），以及 `"applied"`（Console 動作已完成，但後續步驟例如開啟系統瀏覽器失敗）。`applied` 結果並非復原（rollback）。重試前請先檢查 `omnitron --json webapp status`。


## 知識庫（MCP） {#knowledge-base-mcp}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron kb mcp` | 為 AI 助理啟動 MCP stdio 伺服器 |
| `omnitron kb index [--full] [--watch]` | 重新為知識庫建立索引 |
| `omnitron kb status` | 知識庫索引健全度與統計資訊 |
| `omnitron kb query <question>` | 測試向知識庫進行查詢 |

## 結束代碼 {#exit-codes}

| 代碼 | 意義 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般失敗（RPC 錯誤、設定錯誤、閘門失敗或阻礙項目） |
| `2`  | 守護行程無法連線、`JSON_OUTPUT_UNSUPPORTED`、`migrate verify` 總和檢查碼不符，或 `stack diagnose` / `release status` 證據不完整 |
| `3`  | 授權失敗 |
| `130` | 被 `Ctrl+C`（`SIGINT`）中斷 |

搭配 `--json` 輸出使用時，這已足以驅動任何 CI 或代理程式管線。

## 實用技巧 {#tips}

- **`omnitron --json status | jq ...`** — 透過管線導向 jq，以進行任何可編寫腳本的檢查。
- **`omnitron logs my-app -f --grep error`** — 針對熱門模式縮小即時追蹤範圍。
- **`omnitron exec my-app users findById '"u_42"'`** — 請注意引數需使用加上引號的 JSON 字串。
- **在執行 `up` 之前先執行 `omnitron status`** — 檢查目前已在執行的項目，可避免意外重複啟動。
- 在代理程式工作流程中使用 **`omnitron --json`** — 切勿剖析帶有樣式的輸出；其格式並不穩定。

## 版本發佈 {#releases}

`omnitron release` 會從專案與執行時期的提交建置並驗證構件。有關建置、證明（attestation）、構件存放區傳輸與保留指令，請參閱[版本發佈與驗證](./releases.md)。

使用 `omnitron release status <project>` 可檢視目前堆疊狀態、節點可連線性與應用程式數量，以及其最後記錄的部署資訊。`--json` 也會攜帶相同的證據。結束代碼 `2` 代表不完整的回應，包含未回報的目前版本發佈識別資訊；不應將其視為「尚未部署任何項目」。`release list` 與 `show` 描述的是控制器構件與稽核歷史記錄，並非宣稱這些構件目前正在執行中。

`omnitron release status <project> --inspect-installed` 會對每個堆疊保留的封存檔、啟動引導（bootstrap）與回報的框架建置進行明確的唯讀檢查。它不會重新啟動應用程式或變更其啟動證據。封存檔的 SHA-256 與位元組數會識別每個相符的目錄版本發佈；任何修改、模糊比對與無法使用的節點後端都會維持可見。JSON 會將這些結果保留在 `installed` 中，與已驗證的啟動收據及稽核歷史記錄分開。相符的啟動引導僅屬於部分檢查，無法證明所有已安裝或載入的程式碼。此操作開放給檢視者（viewer）使用，並受到節點、封存檔與時間上限的限制。

## 其他維運指令 {#additional-operational-commands}

| 指令 | 行為與重要選項 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在遠端堆疊上執行專案的帳號工具。`--username` 會建立帳號並將其產生的密碼儲存至保存庫（vault）；`--show` 與 `--census` 用於檢視帳號。`--remove` 需要提供帳號 ID。角色模型與工具實作由專案自行提供。 |
| `omnitron stack maintenance <project> <stack> [action]` | 預設讀取閘道維護鎖定狀態。`on --minutes 15` 可設定有時限的鎖定；`off` 則解除鎖定。 |
| `omnitron remote restart <alias> <app>` | 重新啟動已註冊遠端常駐程式上的指定應用程式。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器帳號下納入已封裝（sealed）的 Linux 建置產物。相同的匯入會重複使用不可變的目錄項目。 |
| `omnitron fleet rollout builds` | 列出目錄中的提交（commit）、架構、Node 版本與摘要（digest）。支援 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 儲存批次並開始資格驗證。`--stage` 會分發相符的目錄建置產物。`--apply` 會在所有節點通過資格驗證後提交計畫。`--wait` 會持續追蹤資格驗證或啟用進度。使用 `--request-id <uuid>` 可進行冪等提交。 |
| `omnitron fleet rollout apply <id>` | 依計畫順序啟動已審核的受管後端更新。 |
| `omnitron fleet rollout status [id]` | 讀取已儲存的計畫與每台伺服器的結果。使用 `--wait` 可持續追蹤進度。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 比對目前節點證據以核對不確定的結果（針對較新的已封裝提交進行協調時，請使用 `--superseded-by`）。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | 在遠端節點或本機（`--local`）跨版本保留不可變的靜態資產集區。請參閱[不可變靜態資產集區](./releases.md#immutable-static-asset-pools)。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | 用於舊版基礎設施繫結雙向 Ed25519 + X25519 核准的本機 Unix Socket 託管工作流程。請參閱[保留的基礎設施繫結](./infrastructure.md#retained-infrastructure-bindings)。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | 檢查本機安裝的 Agent Studio 提供者 CLI 與配接器就緒狀態。 |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | 將本機訂閱配接器連線至專案工作區或規劃室。請參閱 [Agent Studio](./studio.md)。 |
| `omnitron fleet upgrade [nodes...]` | 在已註冊的節點上建置並安裝 Omnitron。建議先使用 `--dry-run`；`--keep` 用於控制保留的版本數量。若工作樹有未提交的變更，則需要加上 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 產生保存庫（vault）密鑰而不印出其值。`--bytes` 接受 16–1024，預設為 32；`--encoding` 接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在保存庫鍵之間複製值而不印出其內容。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 產生成對的 RPC 密碼與 bitcoind 驗證值。需要 `--user-key` 與 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 在不更動的情況下檢視遠端主機服務。選用的可重複選取器：`--unit`、`--path`、`--snap`、`--config`。憑證組態鍵會被拒絕存取。 |
| `omnitron audit` | 依時間由新到舊列出控制平面的變更。可使用 `--action`、`--resource`、`--actor` 與 `--before` 進行篩選。使用 `--before-id <entry-id>` 繼續分頁；請勿同時混用兩個游標選項。`--limit` 接受 1–500，預設為 50。 |

帳號清理模式屬於專案工具的範疇：`--leftovers` 會執行清查，`--leftovers rehearse` 會在已回滾的交易中預覽移除結果，而 `--leftovers apply` 則會請求執行並提交移除操作。套用清理前，請先檢視清查結果與專案原則。

機群計畫收據會公開每個目標的 `backupOperations`。CLI 與 Console 會在套用計畫前顯示其 ID、修訂版本與資源。已完成的封存檔會持續保留可用。已結束的嘗試無需取消；變更或新啟動中的嘗試則需要重新審核。自動回滾不具備取消在規劃後才啟動之備份的權限。

## 機群復原與主機 Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 會要求選定的節點根據其收據復原套件組（bundle）啟用狀態。請使用相關操作所產生的收據；復原並非全新發布，也不是用於部署任意檔案的指令。

`omnitron infra ingress` 獨立於應用程式堆疊之外管理主機擁有的 Ingress。由資訊清單（manifest）驅動的操作會使用 `expectedGeneration` 進行比較並交換（compare-and-swap）檢查，因此過時的計畫無法覆寫較新的擁有者狀態：

- `omnitron --json infra ingress configure <host.json>` — 一次性不可變主機代理設定
- `omnitron --json infra ingress status` — 讀取已設定與觀測到的世代（generation）、`ownerRevisions` 與 `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — 唯讀准入檢查（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不可變暫存加上實際 `nginx -t` 驗證（`nativeConfigValidated: true`，回傳 `ownerRevision`）
- `omnitron --json infra ingress apply <manifest.json>` — 不可分割符號連結發布加上迴圈（loopback）確認（支援 `preparedOwnerRevision` 與初始舊版 `takeover`）
- `omnitron --json infra ingress remove <manifest.json>` — 移除單一 `(project, stack, app)` 擁有者
- `omnitron --json infra ingress restore <manifest.json>` — 使用 `fromGeneration`、`expectedGeneration` 與 `expectedOwnerRevision` 回滾單一擁有者
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 在其他租戶加入前，回滾初始序號 1 的舊版來源交接（takeover）
- `omnitron --json infra ingress recover` — 協調中斷的發布或交接日誌

有關資訊清單結構描述（schema）與交接前置條件，請參閱[主機擁有的公開 Ingress](./infrastructure.md#host-owned-public-ingress)。

若要進行受控維護時段，請保留擁有者的網域、TLS 與保留連接埠，並為每個路由的 location 使用 `[{ "path": "/", "deny": 503 }]`。請在變更其服務或靜態掛載前先進行驗證與套用。HTTPS 會回傳 `503`、`Retry-After: 60` 與 `Cache-Control: no-store`；其他擁有者則維持其原有路由。請保留先前的世代與維護擁有者修訂版本，以供 `infra ingress restore` 使用。僅在私有就緒檢查通過後才重新開放流量。還原 Ingress 只會變更路由，不會影響應用程式行程或資料。維護狀態會在常駐程式重啟後持續保留，直到明確執行發布或還原為止。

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

有關密碼輸入、帳號分頁與不可分割的角色變更，請參閱 [Console 存取](./access.md)。有關獨立驗證的主機指紋釘選（host pin）、工作階段所有權與 `Ctrl+]` 中斷連線，請參閱 [SSH 工作區](./terminal.md)。

| 指令 | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在離線啟用主機上簽署已審核的註冊資料。請提供 `--key-file` 與 `--output` 以寫入公開的已簽署註冊資料。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 來自執行中常駐程式的有效 RPC 權限 |
| `omnitron access users` | 安全的帳號目錄，包含接續游標（continuation cursor） |
| `omnitron access create` | 建立帳號，並從隱藏提示字元或標準輸入（stdin）讀取密碼 |
| `omnitron access role` | 比較並交換（compare-and-swap）角色變更與工作階段撤銷 |
| `omnitron access revoke` | 撤銷帳號的工作階段 |
| `omnitron node ssh-key` | 檢視或明確信任主機指紋 |
| `omnitron node ssh` | 透過 Xec 啟動互動式 Shell |
| `omnitron terminal list` | 列出此呼叫端擁有的工作階段 |
| `omnitron terminal close` | 關閉擁有的終端機 |

## 檔案工作區 {#file-workspace}

`omnitron files` 共用受稽核的 Console 檔案服務。指令包含 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 與 `upload-abort`。所有指令皆支援 `--json`；受檢查的變更操作會使用觀測到的 `--version`。針對單一目錄，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 可明確選擇封存檔或還原後的資料夾；`archive-formats --node <source> --to-node <destination>` 則會探測該對節點。有關旗標、範例、所有權、限制與復原，請參閱[檔案工作區](./files.md)。

堆疊停止／狀態的 JSON 包含一個持久化的 `stopOperation`，其中附有每個節點的確認狀態。遺失的回覆視為未確認，且在每個必要節點皆確認停止之前，CLI 會以失敗狀態結束。有關重試、現有配置繫結與升級前置條件，請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

## 另請參閱 {#see-also}

- [架構](./architecture.md) — 各元件的功能說明
- [常駐程式](./daemon.md) — `up` / `down` 的實際運作方式
- [服務參考](./services-reference.md) — 每個 CLI 指令所對應的 RPC 介面
- [Console](./console.md) — 對應的圖形化使用者介面（GUI）
