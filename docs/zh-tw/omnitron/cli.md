---
sidebar_position: 3
id: "zh-tw/omnitron/cli"
slug: "/zh-tw/docs/omnitron/cli"
title: "CLI 參考"
description: "依任務查詢指令、檢視審查所授權的項目，並尋找對應的操作人員指南。"
locale: "zh-tw"
canonicalId: "omnitron/cli"
canonicalSha256: "56c1cffdd8b6b771"
---

# CLI 參考 {#cli-reference}

`omnitron <command>` 是單一執行檔。管理指令會透過 `~/.omnitron/daemon.sock` 使用 Netron RPC。本機建置、組態與移轉指令會在 CLI 程序中執行；應用程式移轉可在沒有執行中常駐程式的情況下執行。

使用 `omnitron <group> <command> --help` 檢查您安裝環境中的選項。本頁面遵循 [API 索引中的原始碼修訂版](../reference/api-index.mdx)。部分指令需要比已發佈套件更新的控制器。

## 檢查執行中的節點 {#check-a-running-node}

從唯讀檢查開始。將 `edge` 替換為清單中的名稱。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 您想知道的資訊 | 查看位置 |
| --- | --- |
| 是哪份程式碼發出請求？ | 即使是遠端請求，CLI 版本仍屬於執行該指令的機器。 |
| 整個節點是否都已更新？ | 比較每個後端（backend）、擁有者（owner）與守護者（guardian）資料列中的套件與 Git commit。後端交接可能會讓其他角色仍停留在較早的建置版本。 |
| 觀測結果是否為最新？ | 在解讀程序狀態前，請先檢查 **Owner RPC**、觀測經過時間與擁有者世代（owner epoch）。 |
| 為什麼執行中的應用程式沒有 PID？ | 一個群組可能有多個程序。展開您的終端機並閱讀縮排的程序資料列，以查看其名稱、狀態與 PID。破折號表示該資料列未提供 PID。 |
| 應用程式是否已準備好提供請求服務？ | 使用 `omnitron stack status <project> <stack>` 確認健康狀態與發行版本。處於線上狀態的程序仍可能在等待相依項目。 |

較舊的對等節點可能會省略版本或子程序。請將 `not reported` 視為缺少證據。若用於自動化，請請求 `omnitron --json remote status edge` 並檢視傳回的角色與應用程式世代（generation）。

## 檢視單一堆疊 {#inspect-one-stack}

選擇一個問題並輸入來自 `omnitron stack list` 的名稱。此建構器僅會格式化唯讀指令。名稱會保留在您的瀏覽器中。請自行對目標控制器執行產生的指令。

<StackInspection hydrate="visible" locale="zh-tw" />

例如，先取得快照，然後等待同一批程序出現兩次健康觀測結果。請將 `reports` 與 `dev` 變更為您的專案與堆疊。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**為什麼要等待兩次？** 在兩次觀測之間可能有替換程序上線。CLI 會檢查每個程序的世代（generation）、PID 與重新啟動次數，以及發行版本、啟動與基礎設施證據。身分變更會重新開始一對新的觀測。逾時會保持堆疊原封不動。

如果缺少先決條件，請在決定啟動前先[檢視計畫中的變更](#stack-management)。若為遠端傳輸，請將該操作與[部署紀錄](#trace-a-deployment)進行比較。您也可以[在 Console 中檢查相同範圍](./console.md#workspace-and-stack-scope)。

## 全域選項 {#global-options}

| 選項 / 環境變數                           | 效果                                                   |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | 機器可讀的 JSON；停用旋轉指示器與樣式                  |
| `--version`                               | 印出 CLI 版本                                          |
| `--help`                                  | 個別指令說明                                           |

支援 `--json` 的指令會在 stdout 傳回單一 `{ "ok": true, "data": ... }` 結果；錯誤則會透過 stderr 傳回 `{ "ok": false, "error": ... }`。機器輸出是一項明確的動作合約。不支援的指令會在**載入或執行其動作之前**拒絕該旗標，以結束代碼 `2`、代碼 `JSON_OUTPUT_UNSUPPORTED` 與 `outcome: "not-started"` 結束；它們不會先執行操作再抱怨輸出格式。這同樣適用於 `OMNITRON_OUTPUT=json`、巢狀指令與別名。

已宣告為 JSON 的指令若未傳回結果便結束，會回報 `JSON_OUTPUT_CONTRACT_VIOLATION` 與 `outcome: "unknown"`。其操作可能已完成：請在重試前檢視狀態。有限指令（finite commands）會在結束前驗證其輸出並排空 stdout 與 stderr，因此大型日誌匯出在透過管線（pipe）傳入另一個程序時仍會保持完整。請同時檢查 JSON 結果與結束狀態。

## 指令索引 {#command-index}

| 群組 | 指令 |
| ----- | -------- |
| **常駐程式生命週期** | `up`, `down`, `ping`, `kill` |
| **後端安裝與替換** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **本機執行時期更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **作業系統監管** | `service install`, `service uninstall`, `service status`, `service initialize-system-slave`, `service publish-initial-system-plan`, `service system-pair-initial`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service system-revalidate`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service user-pair-retention`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **控制器建置與發行版本** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **發行版本准入** | `stack check-release <project> <stack> <id>` |
| **開發 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **專案** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **拓撲** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **堆疊** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **應用程式生命週期與監視** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **資訊與系統** | `list`（別名 `ls`）, `status`, `config`, `init`, `system`, `audit` |
| **監控** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **擴縮** | `scale` |
| **診斷與儲存** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **資料庫結構描述** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **遠端** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **機群** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout system-revalidate`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [Linux 系統交付](./cluster.md#linux-system-delivery), [閘道暫存](./releases.md#prepare-gateway) |
| **叢集** | `cluster status`, `cluster step-down` |
| **密鑰** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **部署** | `deploy [project]`, `deploy build` |
| **基礎設施與連入（Ingress）** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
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

`omnitron topology refresh <project> [stack]` 會在不啟動應用程式的情況下，明確將啟動（bootstrap）相依性宣告擷取至私人 SQLite。此指令需要管理員（admin）權限，會使用受限的獨立讀取器程序，並在保留上一次成功中繼資料的同時傳回每個應用程式的失敗資訊。圖表讀取仍對檢視者（viewer）開放。請在應用程式或相依性重新建置後執行重新整理；使用 `project topology` 或 `topology show` 檢視原始碼／擷取時間與涵蓋率警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 來讀取獨立擁有之本機堆疊已備妥候選版本的宣告。管理員可在上一個發行版本執行期間擷取這些宣告。請參閱[本機發行版本準備](./releases.md#pin-a-local-stack)。

`omnitron topology capacity <project> <stack> [--draft]` 會將堆疊所宣告的 `capacity` 原則與已組態、就緒及計畫中的複本（replica）進行比較，並可選擇將符合條件的新增項目暫存至拓撲草稿中。

`omnitron topology show <project> <stack>` 會讀取已組態、預期與觀測到的配置（placement）。`export` 會寫出可攜式 JSON；`draft <project> <stack> <file>` 會儲存受修訂版本保護的草稿；`plan` 會驗證該草稿；`apply <project> <stack> <plan-id>` 會接受該目標。接受並不會變更可執行組態或執行移轉。請參閱[拓撲審查、權限與限制](./topology.md)。

## 資料庫移轉 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 預設使用 `omnitron.migrations.ts`。`--config` 用於選擇組態；`--daemon` 明確選擇常駐程式資料庫。`up --dry-run` 用於預覽，`up --to NAME` 選擇前綴（prefix），而 `down --steps N` 則會回滾後綴（suffix）。當完整性未知或不符時，`verify` 會以 2 結束。直接執行 `up` 與 `down` 需要獨立安裝環境。若要進行叢集化控制器的結構描述變更，請使用經過審查的後端結構描述工作流程。請參閱[移轉組態與復原](./migrations.md)。

## 後端替換 {#backend-replacement}

`backend status --json` 會回報正在執行的守護行程是否支援常駐執行。`backend upgrade <sealed-dist> [--from-check <file>] --check` 會驗證候選構件與復原構件；若未加上 `--check`，則僅會替換常駐模式的後端。`backend abort <checkpoint>` 會在舊版退役前取消準備作業；`backend recover <checkpoint>` 會拒絕搶佔無關的存活後端，並可在啟動選擇發布遭中斷時，協助協調已驗證的後繼版本。當公開的後端 API 無法使用時，可傳入 `--check`（`omnitron --json backend recover <checkpoint> --check`）對中斷的啟用程序執行唯讀檢查；`--check` 絕不會授予控制權、寫入收據或啟動後端。執行經過審查的復原（`--review <sha256>`）需要明確指定模式：`--certified-source`（無檢查點；適用於受管 macOS 使用者安裝環境中，已還原的準備來源發布了就緒憑證，隨後卻在 `unconfirmed` 保留狀態下結束的情況）、`--current-state`（無檢查點），或 `--certified-candidate`（必須同時提供位置參數 `<checkpoint>`，以及 `--check` 或 `--review <sha256>` 兩者之一）。若僅傳入 `--review` 搭配裸位置參數 `<checkpoint>` 而未指定 `--certified-candidate`，系統將會拒絕，以免檢查操作意外執行復原。

`omnitron backend install <sealed-runtime>` 會將已驗證的發行版本複製到永久儲存空間但不進行啟用（在管理型接收端安裝時會發出 `receiverRetentionProtocol: 1`，若複製前的保留空間檢查拒絕複製，則會發出包含 `kind: 'runtime-copy-refused'` 的 `RuntimeCopyRefused` JSON）。`omnitron backend installation [--recovery] --json` 會回報其啟動選擇、未完成的啟用程序，以及（加上 `--recovery` 時）復原紀錄。`omnitron backend select <sha256>` 僅能在後端與執行擁有者皆已停止時選擇已安裝的發行版本。執行中的安裝環境應使用 `backend upgrade`；它會在就緒後提交選擇並保留復原版本。穩定的啟動器路徑為 `$OMNITRON_HOME/runtime/bin/omnitron`。

啟動器會跟隨所選定的 CLI，同時保留獨立的管理引導程序以供復原使用。若先前的更新使啟動器停留在較舊的發行版本，請使用目前的 CLI 執行 `omnitron backend launcher --json`。此命令會在安裝鎖定下驗證所選定的已安裝執行時期，並以原子方式重新整理啟動器。它不會選擇不同的後端，也不會重新啟動服務或應用程式，且在存在未完成的啟用程序時會拒絕執行。日常的說明與版本查詢呼叫只會讀取私有選擇紀錄，而不會重複完整的後端構件准入檢查；後端啟動與轉換仍會驗證完整的密封執行時期。

在排程執行擁有者重新啟動之前，請先安裝候選版本，再針對該執行個體執行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

結果會標明目前的發行版本、擬議的發行版本以及遷移範圍；傳入 `--check-return <selected-sha256>`（與 `--schema-plan` 不相容）可在單一唯讀檢查（`returnCheck`）中驗證部署與退回雙方的執行時期、雙向遷移以及即時冷啟動基礎設施預覽。當支援直接冷替換 A→C 時，其 JSON 也會回報 `directPairRestartProtocol: 1`，並為在擁有者切換前需要重新派送或檢查收據的使用者服務控制器受管應用程式回報 `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）。您可以在應用程式線上運作時執行此檢查。在後端與擁有者停止後，選擇步驟會在安裝鎖定下重複這些檢查。已停用叢集協調的獨立受監督工作節點，會比對兩個發行版本中完整的 SQLite 遷移登錄檔。控制器、已註冊的工作節點以及尚未驗證受管角色的安裝環境則會同時比對兩份登錄檔。若有變更的工作節點遷移，則需要另行執行資料轉換。冷選擇檢查成功並不代表具備即時擁有者的相容性；該項判定請使用 `backend upgrade --check`。

熱後端審查要求控制器與守護程序皆具備 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 會回報經審查的控制器、組態摘要以及確切的備份嘗試紀錄。套用時僅能透過其日誌修訂版本取消那些歸屬該控制器的嘗試。候選版本在舊版退役前仍會驗證凍結的檢查點；審查不會發布復原憑證。未知結果與新的備份嘗試會阻擋該次轉換。獨立升級會於該命令中取得全新的准入許可；單獨執行的 `--check` 僅為檢查，並非持久性的核准。Fleet 與 local-sync 計畫則會在多次呼叫之間保留其已審查的授權。

對於支援的獨立服務，`omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` 會記錄一份私有的轉換計畫。`omnitron backend guardian apply <plan> [--check]` 會在保留執行擁有者與應用程式行程的同時，驗證、套用或接續該計畫。現有的後端發行版本會在更新後的守護程序下還原運作。

`omnitron backend schema prepare <sealed-runtime>` 會讀取主資料庫，並為經明確審查的相容新增項目儲存計畫。`omnitron backend schema apply <plan>` 會在共用遷移鎖定下套用或接續該計畫。在復原之後，`prepare <sealed-runtime> --from-plan <applied-plan>` 會將同一項已套用的擴充綁定至修正後的候選版本，同時檢查原始執行時期與確切的資料庫歷程。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 在這兩個密封發行版本之間進行升級或復原時，必須使用該份確切的已套用計畫。舊式橋接、變更的定義、外部資料庫以及本機節點結構描述轉換皆會遭到拒絕。

**自 Omnitron 0.4.13 起：** `backend select <installed-sha256> --schema-plan <applied-plan>` 允許在已套用主資料庫擴充之後進行冷選擇准入檢查。它會檢查私有的已發布收據、原始密封發行版本、實際資料庫以及完整的遷移歷程。後續的候選版本必須具有與計畫目標完全相同的主資料庫與節點遷移樹。此命令僅會檢查資料庫；既不會套用遷移，也不會核准新的擴充。實際執行選擇仍需確保後端與擁有者已停止。`--check` 同時會執行一般的基礎設施審查，且若仍有其他操作未解決，可能會拒絕執行。

請使用候選版本的 CLI 執行 `backend upgrade --check`。它會在排空或委派之前檢查擁有者所宣告的生命週期合約；若擁有者不相容，則需要執行規劃的擁有者轉換。當後端回報時，`backend status --json` 會包含 `execution.ownerCapabilities`。

### 在執行擁有者崩潰後復原 {#recover-after-an-execution-owner-crash}

擁有者非正常結束可能會留下仍在執行的應用程式行程。新的擁有者無法接管這些行程的原生行程控制代碼，而一般啟動程序也會拒絕同一開機週期內的非正常收據。請先保存崩潰證據，並準備特定於節點的排空與復原作業，再停止存活的應用程式。

在使用 launchd 的 macOS 或使用 systemd 系統服務的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 會密封一份私有的復原計畫。請以逗號分隔清單提供所有已記錄的崩潰前應用程式、工作節點與子代行程 PID，包含非 Node 行程。該計畫會綁定行程生命週期、主機開機紀錄、已組態的服務、控制器日誌以及非正常擁有者收據。Linux 還會記錄已組態的 cgroups；macOS 則會記錄 launchd 網域、原生開機工作階段、觀察到的子代行程及其保留的行程群組。此命令只會寫入私有的計畫／密封紀錄；不會開啟 SQLite、停止服務或向應用程式發送訊號。已變更或舊版未密封的計畫需要重新準備。

在完成另行核准的排空作業後，執行 `omnitron backend owner-reconcile acknowledge <absolute-plan>` 時，必須滿足以下條件：舊的擁有者識別已終止、兩個已組態的服務皆已停止、觀察到的擁有權群組為空、所有已記錄的生命週期皆已消失，且核心中不存在執行 socket。若觀察結果未知或不完整，或組態、日誌、開機工作階段或計畫有所變更，則會拒絕復原。僅有經證實已過時的擁有者 socket 可以移除。原始的非正常收據會遭到封存，絕不會被修改以宣稱是正常關機。

在 macOS 上，此證明涵蓋所提供的識別、觀察到的子代行程以及保留的行程群組。一般 launchd 使用者沒有與 cgroup 同等的隔離限制機制：若某個行程早已脫離並變更父行程，且從未記錄在該群組中，便無法可靠地被發現。請納入獨立記錄的子代行程並稽核排空過程；切勿將空的行程名稱搜尋結果視為證據。原生的 `ps`、`launchctl`、`sysctl` 與 `lsof` 觀察檢查皆必須成功。

macOS 開機柵欄使用 `kern.bootsessionuuid`，並與行程生命週期檢查共用。舊式的 `kern.boottime` 文字可能會在同一個核心持續運行期間產生飄移；時間戳記變更絕不能證明系統已重新開機。即使其文字不同，未正常結束的舊版收據仍需要明確的協調處理。新的計畫會綁定目前的 UUID，同時保留完整的原始收據及其雜湊值。基於開機時間文字的舊計畫必須重新準備。真正正常的舊版收據仍符合一般啟動資格。只要其 PID 仍然存活，舊版或格式錯誤的日誌寫入器識別就會維持未確認狀態；診斷資訊會說明此不確定性，且僅在確定原生行程終止後才會繼續復原。

相容的替代擁有者會在啟動應用程式之前，於核心鎖定下一次性取用該確認紀錄。Linux 使用 `flock`；macOS 則使用其原生的 `lockf`。在輔助程式結束後，Node 會保留該已鎖定的檔案描述子；行程終止時會釋放它，而無須刪除鎖定檔或信任過時的 PID。持久性的取用紀錄也能在最終確認發布失敗時防止重放。這些私有紀錄可防範意外的競爭條件與中斷的復原流程；它們並非針對具有相同檔案系統 UID 之其他行程的安全證明。

啟動失敗時需要重新準備新的計畫與新的原生證據。沒有此復原合約的較舊執行時期，只有在替代版本完成真正正常的關機之後才能還原。在再次發生擁有者崩潰後，切勿承諾無條件復原至舊版二進位檔。系統尚未實作自動接管孤立行程的功能。

請參閱[需求、首次轉換與復原](./backend-handoff.md)。

## 本機執行時期更新 {#local-runtime-updates}

`omnitron runtime` 負責原生構件驗證。`omnitron runtime update` 負責本機監管、Console 與已記錄堆疊的經審查轉換。

| 指令 | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不執行候選版本的情況下，驗證密封檔案、連結、可執行位元與主機相容性 |
| `omnitron runtime update prepare <runtime>` | 安裝已驗證的候選版本，並記錄目前的安裝、堆疊選擇、基礎設施與復原計畫 |
| `omnitron runtime update apply <digest>` | 重新檢查並單次套用該確切的 SHA-256 計畫 |
| `omnitron runtime update status [digest]` | 離線讀取持久回執。提供摘要（digest）時也會檢查已安裝的候選版本。 |
| `omnitron runtime update reconcile <digest>` | 接受已完整觀測到的服務中候選版本，而不停止、啟動或重播操作 |
| `omnitron runtime update recover <digest>` | 在關機前釋放中斷的準入（admission），或在程序轉換後還原並檢查先前的安裝 |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | 根據已記錄的計畫摘要，預覽或恢復在執行時期更新後延後處理的應用程式 |
| `omnitron runtime update reserve <directory>` | 在不停止執行中服務的情況下預先配置候選 Console 容器 |
| `omnitron runtime update discard <directory>` | 釋放由此執行個體記錄之未使用的 Console 容器保留項目 |

設定 `OMNITRON_UPDATE_PROGRESS=1` 可在執行 `omnitron --json runtime update` 期間，於 stderr 輸出以換行符號分隔的進度事件。對於乾淨的 Omnitron 簽出（checkout）中未變更的開發範圍，`pnpm exec xec update local-auto --status` 會檢查目前的回執，而 `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` 則透過 `local-sync` 預覽或套用下一個符合資格的提交（在準備釘選的本機啟動之前等待已註冊的 dirty 消費者工作樹恢復乾淨；當沒有任何變更時，重複使用先前 `--dry-run` 中已驗證的安裝執行時期與相符的已準備計畫；並且當已接受的 `scopedReview` 堆疊推進至新的乾淨提交時，在準備前與啟用前再次透過 `omnitron --json sdk status --project-dir <root> --stack <stack>` 驗證該確切提交之獨立接受的 `stack-reattest` 交接及全新的保留停止／啟動，同時仍阻擋未提交的變更或未經核准的重啟）。設定 `OMNITRON_DEV_BUILD_ENV` 可在可重複使用的本機建置中將額外的編譯器環境變數加入允許清單。

若要查看本機更新期間的進度，請執行 `omnitron runtime update status`。代理程式可以使用 `omnitron --json runtime update status --journal`，即使常駐程式已停止或候選版本無法使用時仍可讀取回執。`receipt.phaseEnteredAt` 會記錄更新程式首次進入每個階段的時間。若要取得已驗證的可執行檔案路徑，請請求 `omnitron --json runtime update status <digest>`。

從乾淨的 Omnitron 簽出執行 Xec 以準備更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在套用之前，請檢閱傳回的範圍、就緒條件與復原限制。`pnpm exec xec update local-sync --review <digest>` 會執行轉換並可能重啟列出的應用程式。若遇到中斷的回應，請檢查 `pnpm exec xec update local-sync --status`；切勿重複執行不確定的操作。如果候選版本已經在提供經審查的狀態，請使用 `pnpm exec xec update local-sync --review <digest> --reconcile`。還原則使用 `pnpm exec xec update local-sync --review <digest> --rollback`。快取目錄必須為目前使用者私有。Xec 會針對相同的提交與原生 Node 產生器重複使用已驗證的執行時期；若簽出有所變更，則需要重新準備。在開發簽出中，它也會探索符合該確切提交、平台、架構與 Node 版本的已完成本機發行建置。在使用前會於本機驗證位元組，無需再次建置、複製封存檔或發出 CI 請求。所選構件若無效將會驗證失敗，而不會靜默退回使用其他建置。準備作業不會啟用執行時期。

**自 Omnitron 0.4.13 起：**主機準備會保留其已驗證目標之程序本機檔案系統證明（process-local filesystem proof）。重複使用時會檢查每個項目的識別身分、權限、擁有權與變更時間，而無需重新讀取相同的內容。變更的檔案、連結或資訊清單會使該證明失效；還原舊的位元組也無法使其恢復有效。新程序或獨立副本會分別進行驗證。序列化的路徑與 SHA-256 絕不會授權跳過驗證。

封裝作業會同時複製最多四個獨立套件。安裝作業會同時將最多 16 個一般檔案排清寫入（flush），接著在其子項目完成後再處理目錄。每個階段都會在等待其已準入的 I/O 完成後才傳回失敗，且安裝僅在驗證與持久性皆成功後才會發佈。這些上限能減少循序工作，同時不改變備份、即時狀態或回復（rollback）準入機制。

在包含 `1ffcb13c` 的 Omnitron 存放庫建置中，`local-stage` 會在密封執行時期安裝完成後立即傳回安裝回執。`local-sync` 會傳回已準備的計畫供審查。另由獨立程序回收暫存建置目錄。檢查清理狀態時，請保持相同的 `OMNITRON_DEV_CACHE`。

執行 `pnpm exec xec update local-cleanup --status` 可查看每個已註冊的工作區、其最後一次移除嘗試、任何錯誤，以及來自 `$OMNITRON_HOME/runtime/accepted-cleanup.json` 的 `automatic` 驗收後清理背景工作程序狀態（`queued | started | deferred | complete`，亦於 `xec update local-sync --status` 與 `xec update local-auto --status` 中顯示為 `cleanup`；自動汰除只會在連續未中斷之已接受擁有者交接鏈上釋放 `runtime/local-updates/` 中過時的角色參照），或執行 `pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>` 來檢查並汰除 `$OMNITRON_HOME/runtime/releases/` 下未被參照的已安裝執行時期（保護最新的 5 個版本、近期存取過的目錄樹，以及作用中／回復／Docker 參照，並在 `policy` / `reasons` 下回報結構化的保留原因，於驗證後汰除已被取代的 Console 參照）。發生中斷後，執行 `pnpm exec xec update local-cleanup` 即可繼續。乾淨的本機提交會在 `.runtime-build.lock` 下重複使用已驗證的凍結 `node_modules` 目錄樹（可跨獨立的 `pnpm exec` 簽出運作、在已驗證的工作區相依套件上重新整理修補程式版本而無需完整重新安裝、與驗證分開回報安裝經過時間與已變更的快取輸入群組、在嚴格巢狀 `verifyDepsBeforeRun=error` 下為單一附加子路徑匯出重複使用密封的工作區連結、在缺少連結或外部硬連結時於讀取酬載前快速失敗，以及在 macOS 上依儲存區寫入順序讀取 APFS 複製），且建置空間檢查會自動偵測 macOS 磁碟映像支援磁碟區（使用 `OMNITRON_DEV_CACHE_RESERVE_MIB` 提高 1/64 容量下限，限制範圍為 1–8 GiB）。支援的 Xec 更新子指令亦包括 `xec update revalidate`、`xec update reattest`、`xec update deploy`（同時支援 Linux systemd 與使用者管理員 `kind: 'user'` 原則）、`xec update host-auto`、`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`（透過獨立的已驗證操作員密封未確認的直接準備）、`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run] [--review <digest>] [--observe]`（透過獨立的續約操作員單次續約已密封之保留堆疊啟動選擇）、`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`（在已接受的直接安裝或已驗證的歷史重新定位後，汰除過時的 `pending: 'prepare'` 日誌項目；絕不套用於不確定的套用操作）、`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`（將封存檔下載與讀取器鎖定分離，並在傳輸失敗後重複使用私有的已驗證 GitHub Actions ZIP）、`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`（產生唯讀 Pipeline 以測量已配置的 Linux 磁碟使用量；`capacity` 會發出 `/` 與 `/home` 的唯讀 `df` 容量與 inode 報告而不掃描檔案樹）、`xec host-operator <commit> ... [--user-pair] [--native-archive <file>]`（在 `$OMNITRON_HOME/user-pair-operators/<review>` 下註冊已驗證的使用者管理員封存檔並可選用本機 ZIP 重複使用；將下載進度寫入 `stderr` 並將 JSON 結果寫入 `stdout`）、`xec publish-initial-runtime <commit> (--previous <commit> --work <dir> | --source <dir> --artifact <sha256>) --reader-artifact <sha256> --linux-fs <tgz>`（驗證／繼續或匯入搭配釘選 `@xec-sh/linux-fs` `0.13.10` 的已驗證 Linux x64 `v24.10.0` 初始安裝發行版至 `$OMNITRON_HOME/initial-node-catalog/<artifact>`，供 Console **Install Omnitron** 使用），以及 `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`（以有界範圍下載繼續已中斷的 GitHub 發行準備）。該背景工作程序會在移除前檢查目錄的識別身分與建置鎖定。已安裝的執行時期與更新回執在整個清理過程中均保持可用。

對於正在執行的工作而言，準備作業為唯讀操作。其計畫會明確列出套用更新時可能會取消的本機擁有之備份嘗試。還原作業、未知結果以及未確認本機擁有權的操作仍會阻擋準入；它們絕不會被視為成功取消。

已備妥應用程式的健康狀態會持續作為最終驗證的驗收底線。在執行 `apply` 時，若健康狀態惡化，會在準入或程序變更之前遭到拒絕；已審查的計畫不會被較弱的基準取代。僅健康狀態改善時會保留摘要值。其他變更（包括應用程式世代、組態、角色與基礎設施）仍須通過現有檢查。冷啟動基礎設施預覽會驗證保留的專案簽出閘道器世代，並以具型別的 `issue` 代碼標記拒絕項目（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`probe-unverified`、`probe-pending`、`peer-unverified`、`peer-unhealthy`），以便將不健康或未驗證的對等服務與閘道器本身區分回報（且未變更的即時配置上的 `probe-pending` 可在啟動後觀察期限內穩定完成）。這並不會讓 worker 輪替與先前的計畫相容。請參閱[實作與啟用邊界](./backend-handoff.md#choose-the-update-mechanism)。

私有重新啟動快照會保留其完整的完整性摘要。比較其重新啟動意圖時，僅排除專案的 `loadedAt` 時間戳記，因此重新載入相同的定義不會使計畫失效。組態、啟動順序、環境、發行版本選擇以及擁有者／清單身分仍維持繫結。

最終驗收會在單一 15 分鐘期限內觀察角色、應用程式、健康狀態、原始碼監看、保留的啟動定義、Console 與原生容器。明確處於待定狀態的啟動或就緒觀察可在此時間預算內穩定完成。意圖變更或外部擁有權會立即遭到拒絕。遺失的讀取或逾時的觀察會記錄為 `recovery-required`，而不會自動汰除可能健康的候選項目。請檢查收據並協調完整的服務狀態，或請求復原；這兩種操作都不會重複執行不確定的啟動。

使用 `af43c7e3` 建置的 CLI 會在 `details.timeoutMs` 中回報逾時的時間預算。當子系統提供待定觀察時，`details.lastObservation` 會識別其階段、原因及任何回報的 PID。當您離線檢查更新時，相同的原因也會出現在 `receipt.error` 中。`console` 觀察可識別待定的 Console 發佈；`applications` 觀察則可指出正在等待新程序世代的應用程式名稱。

套用已審查的摘要時，會先記錄 `draining`。在包含 `d52ccdde` 的建置中，帶有 `consolePublication` 的計畫會在目前的 Console 與應用程式仍在提供服務時，配置新的 nginx 容器。其原生 ID、連接埠、組態與掛載的建置必須與計畫相符。收據會在 `consoleAllocation.target` 中記錄配置開始與完成的時間。一旦舊的 Console 釋放其位址，控制器便會啟動該同一容器並透過 HTTP 讀取其建置戳記。遺失的 Docker 回應會依據已記錄的 ID 進行協調。

在執行 `d52ccdde` 的 macOS 執行個體上，launchd 可能會在原始 nginx 容器仍擁有 Console 名稱與連接埠時就完成停止服務。在此情況下，更新會回報 `The canonical Console belongs to another allocation` 並暫停應用程式啟動。在這個建置上，相同的錯誤也可能會阻擋復原。在排程由操作人員協助的復原之前，請先檢查 `plan.consolePublication.containerId` 中的原始 ID、配置收據以及透過 HTTP 提供服務的建置。在確立服務身分之前，請保留現有容器及其組態。

使用 `d1068168` 建置的協調器會在受監督的關機後，驗證哪個容器持有公開名稱。它會在啟動選定的控制器之前，依據完整的 Docker ID 釋放已審查的前代容器。如果 Docker 遺失回應，復原會使用相同的汰除收據來觀察該 ID。公開名稱若對應到不同的容器，則會阻擋該操作。重新檢查已就緒的配置會保留它首次變為就緒的時間。

在準入時，控制器會暫停新的備份，並可取消計畫中列出的未完成嘗試。已經完成的嘗試只會被觀察而不會重播。接著，控制器在停止任何程序之前，會要求一份新的復原憑證以及未變更的重新啟動意圖。新的備份嘗試或變更的作用中修訂版都需要重新審查。提供服務的控制器會為此準入合約宣告 `runtimeRestartAdmissionProtocol: 1`。

此暫停狀態可在後端替換後繼續維持：新控制器會在還原排程與允許備份生效之前，先讀取相同的原生更新收據。已儲存的排程會在 `accepted`、`rolled-back` 或 `aborted` 寫入保存後恢復執行，即使 CLI 回應遺失亦然。在暫停期間，單一受限作用域的觀察者會在一秒後重新檢查收據，且絕不會清除未知的備份宣告或改寫操作人員的排程。`omnitron backup schedules` 會回報此暫停狀態；其 JSON `admission` 欄位包含更新摘要／階段，或在證據遺失或無效時包含 `unconfirmed` 原因。

如果準入在關機前失敗，更新會釋放自身的暫停狀態並記錄 `aborted`；應用程式會繼續執行，而不會進行復原重新啟動。遺失的釋放確認會在收據中留下 `draining`。復原該階段只會釋放同一計畫的準入，而不會停止或還原應用程式。`omnitron backend status` 會持續回報所有活動與復原阻擋項目。

復原後端也必須支援已審查的堆疊開機，除非每個堆疊都已經具有完全相符且已儲存的基礎設施保留審查。安裝新的候選版本不會將此能力新增至先前的執行時期。針對較舊的安裝，請先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 檢查僅限後端的轉換。審查並啟用該轉換後，再次準備 `local-sync`。僅限後端的步驟會保留擁有者與應用程式；後續的本機計畫會涵蓋它們的重新啟動，並保留已升級的後端以供擁有者復原使用。請參閱[後端交接](./backend-handoff.md)以了解其範圍與復原合約。

程式化驗證器會從 `@omnitron-dev/omnitron/runtime-artifact` 匯入 `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest` 或 `runtimeDigestRecord`。`inspectRuntimeArtifact` 會針對已驗證的檔案系統快照（`RuntimeArtifact`）傳回一個 `assertUnchanged()` 檢查函式，並接受選用的 `readDetails` 回呼，該回呼會在摘要驗證與最終單次新鮮度檢查之間執行。變更的快照會使證明失效；它並非用於執行或啟用的持久授權。

## 追蹤部署 {#trace-a-deployment}

開啟 **Projects → Deployments** 並選取目標堆疊。將發行版本 ID 與接收者比對至您正在追蹤的操作。完成的傳輸僅代表確認送達。請在關閉視窗前檢查每個世代的啟動情況與健康狀態。

| 階段 | 命令與證據 |
| --- | --- |
| 建置 | `omnitron release plan-build <project> <stack>` 會為選定的發行者以及鎖定的專案與框架提交寫入 Pipeline 定義。請在儲存前審查其輸出檔案。 |
| 檢查 | `omnitron pipeline show <id>` 會讀取已儲存的定義，包含環境變數值。請妥善保密該輸出。若要查詢執行情況，請使用 `omnitron pipeline status <runId>`。 |
| 驗證復原複本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 會驗證已註冊節點上已停止的 PostgreSQL 與 MinIO 複本。 |
| 演練移轉 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 會使用實體驗證執行。接著 `omnitron stack rehearse-migrations <project> <stack> <release>` 會在該私有複本上執行已審查的應用程式登錄。 |
| 測試寫入後回退 | `omnitron stack plan-recovery <project> <stack> <release>` 會產生繫結至回退發行版本、探測提交與 QA 節點的定義。其 QA 步驟會搭配鎖定的驗證器與輸入執行 `omnitron pipeline qualify-recovery`。 |
| 檢查準入 | `omnitron stack check-release <project> <stack> <release>` 會回報目標是否接受此發行版本。請在停止任何項目之前先審查其阻擋項目。 |

### 復原遺失的回應 {#recover-a-lost-reply}

請先使用 `omnitron pipeline reconcile <runId>` 檢查原始執行。協調會讀取收據；僅憑遺失的回應無法判斷接收者是否已經採取行動。

- 針對選定的發行版本，使用 `omnitron stack confirm-start <project> <stack>` **確認執行中的世代**。請提供原始的 `--release`、`--manifest` 摘要與 `--node-id`。這會檢查執行中的應用程式，而不會另外啟動複本。
- 針對完全停止，使用 `omnitron stack confirm-stop <project> <stack>` **確認原始操作**。請將 `--operation`、`--source-node` 與 `--source-host` 比對至已審查的停止操作。
- 針對中斷的本機更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 會預覽因必要條件失敗而跳過的應用程式。請在提供 `--review` 之前先驗證建議清單。

### 檢查中斷的安裝 {#inspect-an-interrupted-installation}

針對中斷的被動階段，請搭配合格的檢查者使用 `omnitron fleet rollout inspect-stage-fence <node>`。對應的 Linux 管理員命令為 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本機對應命令 `omnitron service recover-stage-fence` 之前，請保留觀察結果並驗證主機與重新開機證據。

`omnitron service recover-installation` 會審查已終止的安裝程式及其租約。僅在已登錄的執行個體上汰除已審查的租約。內部的 `omnitron fleet retain-bundles` 步驟屬於受管理的工作流程；請將其收據與該次執行一併保存。

## 常駐程式生命週期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在背景啟動常駐程式。會自動偵測目前工作目錄或任何上層目錄中的 `omnitron.config.ts`。

| 選項 | 效果 |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>` | 明確指定 `omnitron.config.ts` 的路徑 |
| `-p, --project <name>` | 初始專案名稱（預設：從 CWD 自動偵測） |
| `-f, --foreground` | 將常駐程式附掛至終端機或監管程式於前景執行 |
| `--no-infra` | 略過 Docker 基礎設施佈建 |
| `--no-watch` | 在整個常駐程式範圍內停用檔案監看 |
| `--master` | 首次執行：設定為叢集中的主節點（master） |
| `--slave [host:port]` | 首次執行：設定為從屬節點（slave）；可選擇性指定主節點位址 |
| `--webapp` / `--no-webapp` | 切換是否自動啟動主控台 UI |

前景啟動會將控制權交給常駐程式生命週期，而非 CLI 結束處理常式。初始化完成後，該程序會繼續提供 RPC 服務；其關閉流程由 Titan 處理。若常駐程式已在執行中，再次執行 `up --foreground` 會回報該狀態並直接返回，不會啟動第二個控制器。

### `omnitron down` {#omnitron-down}

停止常駐程式——優雅地停止此獨立安裝環境所擁有的每個受管專案、堆疊與基礎設施容器。僅輸出純文字（執行前若偵測到 `--json` 或 `OMNITRON_OUTPUT=json`，會直接拒絕並以結束代碼 `2` 退出）；若關閉失敗或無法連線至常駐程式，則以非零結束代碼退出。

### `omnitron release preflight` {#omnitron-release-preflight}

檢查建置工具可用性、已設定的建置器容量、執行中與排隊中的工作，以及共用儲存區發佈支援狀態。支援 `--json`，適用於 CI 或管線閘道。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器建置工作，可選擇性地限制為單一已註冊的 `[project]`。支援 `--json`，適用於代理程式或 CI 用戶端。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

依 ID 讀取單一建置工作，包含其閘道、進度與最後一次錯誤。傳入 `--follow` 可持續觀察階段轉換直到工作完成；支援 `--json`。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

依 ID 取消一個排隊中或執行中的建置工作，且不影響其他專案佔用的插槽。支援 `--json`。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用與主控台部署對話方塊相同的唯讀方法，讀取本機或遠端堆疊的部署准許決策。支援 `--json`，並在拒絕部署時以非零結束代碼退出。

| 選項 | 效果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：檢視在相同擁有者與保留容器上的應用程式重新啟動 |
| `--add-application <name>` | 搭配 `--infrastructure preserve` 使用，檢視在支援 `stoppedStackReconciliation` 的接收端上新增一個獨立應用程式（無啟動相依性或資料庫遷移） |
| `--return-expansion <digest>` | 搭配 `--infrastructure preserve` 使用，檢視從單一應用程式擴展返回的作業（請將產生的檢視摘要傳遞給 `stack start --deployment-review <digest>`） |
| `--prepared <digest>` | 重新檢查確切已備妥的取代來源 |
| `--recovery-release <id>` | 檢視已取得資格在遷移後結構描述（schema）上寫入的返回發佈版本 |
| `--recovery-run <uuid>` | 復原發佈版本的原生資格驗證執行 ID |
| `--recovery-probe <commit>` | 已通過資格驗證之應用程式復原探測的完整 Git 提交雜湊 |
| `--first-write` | 檢查受監管的應用程式以及增量式遷移（additive migration）的首次寫入准許狀態 |
| `--verify-run <uuid>` | 在首次寫入檢查期間重新讀取原生的已關閉實體複本 |

### `omnitron ping` {#omnitron-ping}

探測常駐程式是否在其 Socket 上回應。結束代碼 `0` 表示可連線；非零表示常駐程式已停止或無法連線。僅輸出純文字（拒絕 `--json` 與 `OMNITRON_OUTPUT=json`，並以結束代碼 `2` 退出；若需結構化的存活檢查，請改用 `omnitron --json status` 或 `omnitron --json health`）。

### `omnitron kill` {#omnitron-kill}

當 `omnitron down` 無回應時，強制終止本機常駐程式程序。不會執行優雅的應用程式排空（draining）；執行後請檢查仍在運作中的程序與擁有者簽收紀錄（owner receipts）。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向作業系統註冊平台的程序。在常駐模式（resident mode）下，擁有者（owner）會保持應用程式持續運作，而獨立的守護程序（guardian）則負責監管後端。在耦合模式（coupled mode）下，常駐程式同時擁有應用程式程序，因此常駐程式故障可能會中斷這些應用程式。作業系統監管與應用程式監管各自承擔獨立的職責。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron service install` | 註冊作業系統監管；常駐模式要求後端與擁有者皆處於停止狀態 |
| `omnitron service install --prepare` | 不停止程序即預先備妥獨立的擁有者／後端服務定義 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 將已安裝的擁有者版本與所選的守護程序／後端分開備妥 |
| `omnitron service initialize-system-slave [review] [--check]` | 當系統層級與使用者層級的 systemd 管理員均回報兩個角色皆不存在時，在空的 Linux 安裝環境中檢查（`--check`）或僅初始化常駐從屬節點原則（包含 `executionHost.enabled: true` 的 `config.json`） |
| `omnitron service publish-initial-system-plan [review] [--check]` | 在執行 `service install --scope system --prepare` 後，於空的 Linux 安裝環境中檢查（`--check`）或發佈首份私密常駐監管紀錄（`supervision.json` 與 `execution/`） |
| `omnitron service system-pair-initial <review\|install\|observe> --publication <base64url> [--review <digest>]` | Root 操作員指令（須在不含 `OMNITRON_HOME`、`NODE_OPTIONS` 或 `NODE_PATH` 的乾淨環境中執行），用於檢視、安裝或觀察首組已停止的 `/etc/systemd/system` 單元配對；若狀態為 `partial` 則以 `1` 退出 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 由專用 Linux 服務帳號發佈已檢查的監管紀錄，並保留前一版紀錄。 |
| `omnitron service system-pair <action>` | 主機管理員檢視、安裝或啟動專用 systemd 配對。安裝與啟動皆需要提供確切的檢視摘要。 |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 以專用 Linux 服務身分讀取兩個保留的執行時期預覽。 |
| `omnitron service system-transition <operation>` | 監管經過檢視的 systemd 配對轉換（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`、`retire`）；在取代不相容而被拒絕的直接操作元時，`--recovery-review` 可接受前一個 `prepared.json` 的 SHA-256；`--retention <hex>` 則可驅動 `retire` 在確認冷更新（cold update）完成後移除被取代的執行時期（隱藏指令 `omnitron service system-seal` 用於封存未確認的直接備妥狀態；隱藏指令 `omnitron service system-revalidate` 則用於一次性更新或觀察已封存之保留堆疊啟動選擇）。 |
| `omnitron service receiver-completion --request <base64url>` | 透過獨立檢查器從保留的已驗證來源完成未解決的被動接收端安裝，無需重播上傳作業。 |
| `omnitron service receiver-retention --request <base64url>` | 在一般後續安裝完成後，僅汰除先前被動接收端暫存區中已驗證的重複 `source/` 與 `runtime.tgz`。 |
| `omnitron service user-enrollment --request <input>` | 唯讀的 Linux 使用者管理員註冊檢查（必須搭配 `--json`；不會發出租約挑戰或任何變更操作）。 |
| `omnitron service user-operator <operation> --review <digest>` | 在作用中的 Fleet 租約下，接收或檢查合格且處於非作用中狀態的 Linux 使用者管理員操作元（`inbox`、`place`、`inspect`）。 |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | 在作用中的 Fleet 租約下備妥 Linux 使用者管理員提案，且不發出任何變更操作。 |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | 在已註冊的主機上繫結已驗證的操作元與 Fleet 使用者計畫（或檢查保留的核准紀錄）。 |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | 在作用中的 Fleet 租約下，執行一次（`execute`）或觀察（`observe`）確切核准的使用者管理員指令（隱藏指令 `omnitron service user-pair-maintenance --selector <hex>` 用於處理經檢視的閘道暫停；隱藏指令 `omnitron service user-pair-retention --request <hex>` 用於在確認冷更新完成後汰除被取代的 Linux 使用者範圍執行時期）。 |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | 在 Linux 系統傳遞轉換期間檢查或復原舊版被動暫存隔離柵（staging fence） |
| `omnitron service recover-installation` | 檢查或復原中斷的作業系統服務安裝 |
| `omnitron service uninstall` | 停止受監管的常駐程式並移除服務 |
| `omnitron service status` | 回報作業系統是否正在進行監管，以及其回報的狀態 |

備妥作業預設會將兩個角色皆指向所選的已封存執行時期。`--owner-runtime` 可透過完整的 SHA-256 雜湊值選擇另一個已安裝且通過驗證的擁有者；其原生執行檔與宣告的功能（capabilities）必須滿足所選後端的需求。在經過檢視並停止服務後，請使用相同的擁有者雜湊值、所選後端雜湊值與服務範圍進行安裝。可在停止狀態下重複執行 `service install --prepare`，以檢視不同的已安裝角色。已儲存的計畫必須仍屬於相同的執行個體、執行目錄、服務範圍與原生服務；其通過驗證的私密環境變數會被完整保留，包含目前 Shell 中不存在的機密資訊。無效的已儲存紀錄將拒絕備妥。安裝作業在執行時期操作鎖定（runtime operation lock）下仍會維持嚴格的角色比對，並要求程序已停止且原生服務處於靜止狀態；僅憑缺少 PID 並不足以認定已停止。安裝程序不會自動停止服務、選擇備援版本或升級舊版擁有者的功能。僅更新後端時請使用 `backend upgrade`，該指令會保留目前的擁有者。

| 平台 | 範圍（`--scope user\|system`） | 寫入內容 |
| -------- | ------------------------------ | --------------- |
| macOS | `user`（主節點預設） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（常駐模式下另含 `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（常駐模式下另含 `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（常駐模式下另含 `omnitron-owner.service`） |
| Linux | `system`（從屬節點預設） | `/etc/systemd/system/omnitron-daemon.service`（常駐模式下另含 `omnitron-owner.service`） |

**重新啟動僅限當機情況（crash-only）**，因此 `up` 與 `down` 仍維持其原本的語意。優雅執行的 `omnitron down` 會以 0 退出並保持停止狀態；發生當機或收到 `SIGKILL` 時則會異常退出並由系統重新喚起（在 launchd 上為 `KeepAlive={SuccessfulExit:false}`，在 systemd 上為 `Restart=on-failure`）。安裝系統服務並不會剝奪 `down` 指令的控制權。

在耦合模式下，監管程式會執行與 `omnitron up` 所分岔（fork）相同的 `daemon-entry.js`——即單一常駐程式程式碼路徑搭配兩個啟動器——且該進入點持有單一執行個體的 PID 防護鎖，因此兩者永遠不會同時繫結。

## 開發 SDK {#development-sdk}

自 Omnitron 0.4.9 起，啟動或重新啟動原始碼應用程式前，會先重新整理其現有的 esbuild context。即使應用程式原始碼檔案未曾變更，修復後的套件安裝也會重新解析。CLI 與 RPC 僅對已確認上線的應用程式回報成功；在重試之前，請先檢查失敗或進行中的啟動作業。

| 指令 | 結果 |
| --- | --- |
| `omnitron sdk init` | 準備消費端工作區的 pnpm hook 與散佈鎖定檔 |
| `omnitron sdk dev [checkout]` | 選擇本機 SDK 並持續監看；`--stack <name>` 會啟用對受監看本機應用程式的重新整理；`--reuse-only <digest>` 會重複使用已驗證的建置結果而不重新建置 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 建置 SDK、在已審查的基礎設施上啟動已停止的本機工作樹並持續監看。加上 `--no-watch` 可執行單次執行。 |
| `omnitron sdk status [--stack <name>] [--explain]` | 驗證匯入並顯示作用中的來源。針對指定 stack，將其 SDK 輸出與目前的擁有者世代與已記錄的重新整理回執進行比對。`--explain` 會在不聯絡擁有者的情況下（`admission: "not-checked"`），對本機登錄檔中繼資料、checkout 修訂版／樹狀結構、鎖定檔／輸入、已解析的 SDK 版本與 `previous.identity`（`device-changed-without-uuid`；新的 macOS 回執會繫結 APFS 磁碟區 UUID 與 inode）執行離線診斷。支援全域 `--json`。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 在不更動其他 stack 的情況下，針對未變更且已接受的登錄檔 SDK，確認一次全新的 `preserve` 啟動（或僅限於已宣告 `staticCheckoutFiles` 的變更）。接受符合儲存庫物件格式的完整小寫 SHA-1（40 個十六進位字元）或 SHA-256（64 個十六進位字元）消費端提交 ID。 |
| `omnitron sdk prepare [checkout] --check` | 檢查下一次開發選擇是否需要復原快照。省略 `--check` 可在消費端提供服務期間保留該快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 針對擁有者檢查已記錄的 SDK 啟動狀態。省略 `--check` 可確認已獲回應的啟動。 |
| `omnitron sdk adopt --stack <name> --check` | 在消費端停止的情況下審查目前的檔案。`--review <digest>` 會接受已審查的狀態，並將先前不確定的嘗試保留在歷史記錄中。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 使用明確的回復構件還原或準備已審查的凍結登錄檔 SDK 轉換（驗證完整的 SHA-1／SHA-256 消費端物件 ID；在沒有先前 SDK 回執的首次轉換中，可在 `plan.before.rollbackPatch` 下保留一個確切已提交的 `@omnitron-dev/prism` 修補檔以供回復；檢查固定使用不同 pnpm 版本的同儕本機專案時，請將 `OMNITRON_SDK_INSPECTION_PNPM` 設為 pnpm 執行檔的絕對路徑） |
| `omnitron sdk vendored` | 還原已提交的 SDK 封存檔，並驗證其鎖定檔完整性、已安裝的檔案與遞移套件 |
| `omnitron sdk recover [--stack <name>]` | 在不重新建置或重新安裝的情況下，還原保留的 SDK 位元組與相依性繫結 |

每個指令皆接受 `--project-dir <path>`。開發者的選擇僅限於本機機器。
監看程式會在 `sdk dev` 的前景執行；儲存選擇並不會建立背景監看程式。請保持該指令持續執行，或在結束後重新恢復執行。

`recover` 需要具備已驗證檔案擁有權的保留轉換，且原始碼應用程式必須處於停止狀態。搭配 `--stack` 使用時，它也會檢查指定的本機 stack。若在建置或安裝中斷前未記錄檔案擁有權，它會拒絕覆寫無關的編輯內容或輸出。復原作業僅會還原位元組與繫結；它不會重新啟動應用程式，也不會驗證其就緒狀態。在恢復工作前，請先檢查 `sdk status` 與已審查的 stack 狀態。

自 Omnitron 0.4.9 起，`sdk status` 也會驗證目前的 Turbo 建置輸入、原生 Node 產生器與輸出摘要。唯有當它們與已儲存的建置檢查點相符時，才會回報為目前的建置。若原始碼或相依性有所變更、建置未完成或檢查點過舊，都需要透過 `sdk dev` 重新建置；檢查作業絕不會安裝、建置或重新啟動應用程式。

對於執行已確認登錄檔 SDK 安裝的 stack，`sdk status --stack` 也會驗證由一連串已接受的 `local-sync` 執行時期更新所產生的新應用程式世代（當連結的 `registeredPath` 解析至其實體 `root`，且服務中的世代、擁有者 ID、保留的停止 ID 與清冊在 prepare、admit、restore 與 accept 階段皆相符時，使用由 `runtime update prepare` 所附加的唯讀 `registrySdk` 基準）。`registrySdk` 僅作為 `sdk status --stack` 的基準證據 — 它絕不會變動安裝回執，也不會授權 SDK 選擇、復原、核對或遷移，且無法由已中止的計畫、回復、單純的停止／啟動、`preservationRenewal` 或已變更的 checkout 核發。在保留 SDK 期間，進度行最多每 2 秒回報一次已完成的常規檔案、符號連結與邏輯 MiB（並在 `verify` 階段回報一次）。啟動審查失敗會發出結構化的 `[<code>]` 診斷訊息（`native-probe-failed`、`infrastructure.preservation-blocked`、`infrastructure-review-changed`、`infrastructure-review-unavailable`、`infrastructure-review-invalid`、`infrastructure-review-required`），而 checkout 驗證會指出受影響的 `<project>/<stack>`，同時區分 `SDK consumer` 與 `SDK rollback checkout (--previous)`，以及未提交的變更與不相符的 `scopedReview` 提交。

SDK 監看使用 Xec Loader 進行檔案系統觀察。自 Omnitron 0.4.9 起，受監看的目錄與共用檔案會遵循 Turbo 工作圖；由 Turbo 輸入決定變更是否需要建置。請在 Turbo 中宣告建置輸入，包括產生器與共用設定。不支援或無邊界的監看根目錄會產生明確的錯誤。系統會偵測不可分割儲存、合併連續變更，並在建置結束後處理建置期間所做的編輯。產生的輸出與已安裝的相依性不會觸發重建迴圈。取消作業會關閉監看程式，並等待進行中的建置完成。
請參閱[本機 SDK 開發與登錄檔部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 專案管理 {#project-management}

*專案*是指包含多個具名 stack 的單一儲存庫。只需註冊該儲存庫一次，子目錄設定就會將 stack 貢獻給該擁有者。關於組合方式與安全整合，請參閱[專案與 stack](./projects.md)。

| 指令 | 效果 |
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

「*堆疊*」（stack）是專案中的具名環境（常見值：`dev`、`staging`、`prod`）。堆疊會將部署與基礎設施的範圍限定在專案應用程式的特定子集。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（別名 `stacks list`） | 列出所有專案中的所有堆疊（可使用 `-p, --project` 篩選） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 建立新的堆疊（`-t, --type local\|remote\|cluster`，預設為 `local`；`-a, --apps` 為以逗號分隔的名稱或 `all`，預設為 `all`） |
| `omnitron stack delete <project> <stack>` | 刪除堆疊 |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | 顯示堆疊內各應用程式的狀態（以及可選的遠端部署確認等待） |
| `omnitron stack progress <project> [stack]` | 依堆疊、節點與應用程式顯示最新的遠端傳輸觀測結果，包含其操作 ID 與任何發行版本 ID |
| `omnitron stack diagnose <project> <stack>` | 在啟動前執行唯讀的先決條件檢查並檢視計畫的變更 |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | 讓管理員預覽或確認[保留的容器觀測結果](#revalidate-local)（`--checkout-restart` 用於橋接早於 checkout 閘道器重啟復原機制的先前本機後端）。會依現況維持應用程式停止或執行中的狀態。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 讓管理員在具有保留容器且執行中的本機工作樹堆疊上預覽或確認[本機閘道器 Lua 重新載入](#reload-local-gateway)（`--revalidate` 會在 Docker 重新啟動後進行檢查）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [在冷啟動後審查本機閘道器變更而不啟動應用程式。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 從已設定的存放區擷取遺失的發行版本、檢查目標准入條件，並在本機或遠端堆疊上暫存封存檔 |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | 啟動堆疊。明確指定的發行版本會成為持久的本機選擇，後續啟動將重複使用該版本。搭配 `--infrastructure preserve` 時，`--add-application` / `--return-expansion` 會套用或復原單一應用程式的擴展。 |
| `omnitron stack start <project> <stack> --working-tree [--infrastructure preserve --review <digest> --wait-healthy <1-3600>]` | 從已註冊的原始碼啟動已停止的本機堆疊，並清除其發行版本選擇。僅限發行版本的堆疊會拒絕此選項。在經過確認的 `--keep-infrastructure` 停止之後，傳入 `--infrastructure preserve --review <digest> --wait-healthy <seconds>` 會等待針對同一組已確認處理程序世代的兩次獨立健康觀測結果（在 `--json` 輸出中對應 `stopOperationId` 與 `infrastructureReview`；與 `--dry-run`、`--release`、`--prepared`、`--reinstall`、`--allow-dirty` 及 `--deployment-review` 不相容）。若發生回應遺失或逾時，請先檢查 `omnitron stack status <project> <stack> --json` 再進行後續操作。 |
| `omnitron stack resume <project> <stack>` | 在已確認的叢集停止中，於各節點上恢復保留的發行版本。部分完成或未確認的結果將以非零結束碼結束。請在 `--json` 輸出中檢查每個節點的狀態。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 檢查每個目標。預設行為會停止應用程式與容器並保留磁碟區。加上 `--keep-infrastructure` 則僅停止應用程式，同時保留容器與擁有權。執行時請使用相同的模式與摘要。 |
| `omnitron stack runtime <project> <stack>` | 顯示執行時期詳細資訊（容器、連接埠） |

僅停止應用程式的維護性停止也會停用自動應用程式恢復功能，並保留所選的發行版本。後端或擁有者重新啟動時不會再次自動啟動它；請明確使用 `stack start`。兩種停止模式共用相同的權限、審查、執行圍籬（execution fence）與逐節點收據。無法確認保留狀態的舊版遠端節點會阻擋準備流程，而不會收到具破壞性的退回處置。請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

### 在本機 Docker 重新啟動之後 {#revalidate-local}

如果相同的容器恢復健康狀態，但觀測到的世代（generation）有所變更，管理員可以在執行中的後端上審查相關證據。這需要一個擁有其基礎設施的已註冊本機堆疊、一個保留的配置（retained allocation），以及現有的保留啟動核准（preserve startup approval）。

```bash
omnitron --json stack revalidate sample dev
```

請比對預覽中的專案、堆疊、容器 ID 與變更內容。在決定是否確認前，請先檢查 `data.launch`。

| 變更了什麼？ | `data.launch` | 確認後的效果 |
| --- | --- | --- |
| 原有核准仍相符 | `unchanged` | 已儲存的啟動核准保持有效。 |
| 僅原生觀測結果不同 | `renew` | Omnitron 會使用該觀測結果續訂核准。 |
| 無法從新證據重現先前的啟動狀態 | `separate-review-required` | 監控系統會收到新的觀測結果。已儲存的啟動狀態維持不變。 |

如果啟動本身需要獨立審查，請使用 `omnitron stack start sample dev --infrastructure preserve --dry-run` 進行檢查。

若要確認，請將確切的 `data.digest` 傳遞給 `omnitron stack revalidate sample dev --review <digest>`。這會再次檢查容器。若容器已被替換，或擁有者、設定或 ingress 繫結有所變更，將會阻擋確認。這兩個步驟都不會啟動應用程式、佈建容器、選擇發行版本或執行遷移（migration）。

### 重新載入本機閘道器 Lua 模組 {#reload-local-gateway}

在具有保留閘道器容器、執行中且獨立擁有的本機工作樹堆疊上，管理員可以審查並重新載入兩個不同的 40 字元 Git 提交之間所變更的單一現有 `lua/*.lua` 檔案（權限模式 `0644`），而無需停止應用程式或替換容器。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

預覽會從本機 Git 物件讀取這兩個提交，驗證 HEAD、Git 索引與即時掛載的檔案是否符合 `--to`，驗證四個唯讀閘道器掛載（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），並回傳 `operation: "reload"`（若先前已確認的重新載入僅等待監控器協調，則為 `"adopt"`）以及 64 字元的 SHA-256 `digest`。請使用 `--review <digest>` 進行確認：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重新載入會測試 OpenResty 設定，在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下寫入私密意圖收據（intent receipt），發送一次 `HUP` 訊號，等待同一主處理程序（master）下的替代工作處理程序就緒，並僅在 `launch` 為 `renew` 時續訂已儲存的啟動核准。如果在確認期間 RPC 回應遺失，CLI 會以非零結束碼結束並回報 `outcome: "unknown"`，且不會自動重試；請先重新檢查堆疊並再次預覽，再採取其他動作。

對於已停用的本機堆疊，請搭配目前已完成之 `--keep-infrastructure` 停止的 UUID 使用 `--retained-stop <uuid>`（在沒有執行中基礎設施監控器的情況下進行冷閘道器停止，會在 `stack stop --keep-infrastructure --dry-run` 中設定 `coldGateway: true`，並需要獨立的清冊確認與明確的 `--review <digest>`，同時記錄 `retainedGatewaySha256`）。`--revalidate` 與 `--retained-stop` 互斥，且 `--retained-stop` 必須是小寫的 v4 UUID。請檢查每個保留的容器 ID、啟動時間與 Lua 雜湊值。在加入 `--review <digest>` 時，請維持相同的提交與停止 UUID。預覽與確認皆會回報 `savedStart: null` 與 `launch: "separate-review-required"`。應用程式將維持停止狀態。閘道器收據並不授權執行 SDK、備份或資料庫遷移。

### 以保留的基礎設施重新啟動 {#restart-with-preserved-infrastructure}

針對已保留的發行版本，請在執行前檢查保留啟動：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在經過審查的停止之後，請使用回傳的摘要來執行該次確切的啟動：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留啟動會重新檢查發行版本准入條件與原生基礎設施證據。它會跳過佈建、設定、遷移、靜態資源上傳與環境佈建；若有任何不相符，則會拒絕啟動。執行時期或安裝路徑的變更可能會使先前的摘要失效，進而需要重新審查。

`stack stop --keep-infrastructure` 會持久地選擇保留策略。一般的啟動或自動啟動無法暗中將其替換為協調（reconciliation）。明確的 `--infrastructure reconcile` 屬於須另行審查的佈建、設定與遷移操作。有關責任邊界，請參閱[基礎設施擁有權](./infrastructure.md#infrastructure-ownership)。

在首次啟動前或變更環境之後：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

相同的報告也會顯示在 Console 中的 **Stacks → Diagnose** 底下。JSON 輸出包含 `checkedAt`、`durationMs`、`status`、結構化的 `checks` 以及明確的 `deferred` 涵蓋範圍。結束碼 `0` 表示先決條件檢查通過（可能包含計畫中的建立/下載）；`1` 表示發現阻擋項目；`2` 表示證據不完整或請求失敗。先決條件檢查成功並不代表保證資料庫遷移或應用程式啟動會成功。此操作不會執行任何佈建或遷移。

本機 Docker 檢查包含已宣告的容器擁有權、規格變更、健康狀態、映像檔與具名磁碟區可用性、繫結掛載（bind mount）以及主機連接埠衝突。遠端目標主機的檢查仍明確處於未完整狀態；`infra inspect` 與 `node check` 可提供互補的證據。專案設定是指常駐程式（daemon）已載入的設定；編輯專案設定檔後請重新載入。

### 將已停止的堆疊移至已審查的節點 {#move-a-stopped-stack}

| 指令 | 所確立的項目 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在符合資格的建置機器上擷取可攜式部署宣告。 |
| `omnitron stack review-host-bindings <project> <stack>` | 讀取發行版本與接收端的公開主機設定及單元摘要。 |
| `omnitron host-config attest <profile>` 與 `omnitron host-config receive <ticket>` | 證明已安裝的私密設定，並授權在 Linux 接收端上進行短效期的被動安裝。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收端的票證安裝已審查的主機設定。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用從標準輸入讀取的加鹽指紋（salted fingerprint），對照錢包檢查已發出的 Monero 主網子位址。 |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 審查已停止堆疊的發行版本與接收端。將回傳的摘要傳遞給 `--review` 即可記錄該配置（確認啟動時請使用 `stack confirm-start --journal-run <ids...>`）。 |

配置決策會識別目的地。啟動後請驗證執行時期健康狀態與應用程式資料。[發行生命週期](./releases.md)

## 應用程式生命週期 {#app-lifecycle}

`omnitron watch` 用於控制單一應用程式的原始碼監看。使用 `omnitron watch status <app>` 來檢視其註冊狀態（存在時會印出 `Source build <state> · attempt <N> · accepted <N|none>`），使用 `omnitron watch suspend <app>` 在處理程序執行期間暫停監看，並使用 `omnitron watch resume <app> <receipt>` 恢復該註冊以供後續變更使用。

這些指令皆接受一個 `[app]` 引數。若未指定應用程式，則會對**所有**受管理的應用程式執行操作。

`start`、`stop` 和 `restart` 僅輸出文字，且會在開始執行動作前拒絕 `--json` 與 `OMNITRON_OUTPUT=json`。若要取得操作後應用程式狀態的結構化觀察結果，請使用 `omnitron list --json`。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron start [app]` | 透過執行中的常駐程式啟動指定的應用程式。全域範圍的啟動也能啟動已停止的常駐程式。 |
| `omnitron stop [app] [-f]` | 停止選取的應用程式。傳入 `--force` 可要求強制停止。 |
| `omnitron restart [app]` | 停止並重新啟動 |
| `omnitron reload [app]` | 針對指定的 bootstrap 應用程式依序重新載入受監督的子處理程序，若遇到第一個子處理程序失敗、身分變更或 30 秒健康檢查逾時便會停止。傳統應用程式則會重新啟動。目前的批次指令會觸發完整重新啟動。 |

使用完整的應用程式名稱（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`），即可將請求限制在單一處理程序群組內。既有的應用程式會使用其已註冊的啟動定義，即使在專案重新載入後亦然。若兩個堆疊共用相同的簡短名稱，操作人員必須選擇完整名稱。當找不到已註冊的代號（handle）時，`start` 與 `restart` 會接受來自其相符專案和堆疊的宣告。若指定名稱的啟動無法連線至常駐程式，指令將以錯誤結束。使用 `omnitron up` 啟動常駐程式時，亦可一併啟動其已設定的堆疊。使用 `omnitron stop all` 可針對所有受管理的應用程式進行操作。這些操作都需要正常回應的常駐程式。在收到常駐程式無法使用或連線中斷的訊息後，請務必使用 `omnitron list --json` 確認實際觀察到的應用程式狀態，切勿盲目重試。若要明確關閉常駐程式，請使用 `omnitron down`。

指定名稱的 `stop` 僅控制目前的處理程序群組；它**不會**在已啟用的堆疊中永久保留應用程式排除設定。之後的堆疊啟動或開機復原仍可能再次啟動該應用程式。請勿將成功的停止回執視為通訊埠或工作負載身分會持續保留給替代服務的保證。`stack stop` 會為**整個堆疊**記錄持久性意圖；當同層級的其他應用程式仍保持運作時，它不能用來替代排除單一應用程式的操作。[限定範圍的擁有者契約](./backend-handoff.md#owner-compatibility)提供了較底層的隔離機制，但公開的單一應用程式生命週期目前尚未開放該保證。

## 資訊 {#information}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron list`（別名 `ls`） | 每個應用程式佔一列，接著每個拓撲處理程序各佔一列 |
| `omnitron status` | 整個常駐程式的總覽（應用程式、執行時間、領導者、基礎設施） |
| `omnitron config [--json]` | 印出解析後的生態系統設定 |
| `omnitron init [--force]` | 在目前目錄寫入入門範本。覆寫現有設定需要經過確認，或明確指定 `--force`。 |
| `omnitron init --existing --check` | 預覽現有套件或工作區的框架宣告與設定。 |
| `omnitron init --existing` | 寫入空的應用程式與堆疊設定以供註冊。 |

使用 Ctrl+C 取消覆寫提示會保留現有設定並以狀態碼 `130` 結束。非互動式的取代操作需要加上 `--force`。從 Omnitron 0.4.15 開始，`--automation`、`--database` 與 `--service` 可為新的[專案入門範本](./projects.md#choose-a-project)選擇獨立的功能。針對現有的工作區，請參閱[註冊逐步指南](./projects.md#bring-an-existing-project)。

**解讀 `omnitron list` 的子列。** 每個縮排的資料列都代表應用程式處理程序拓撲中的一個項目，其中有兩個欄位能傳達單一數字無法表達的資訊。

處理程序集區項目（宣告 `instances > 1` 的項目）會執行多個處理程序，而該列只會印出其中一個 PID，因此它也會印出其作用中的工作者數量：`transform (worker) ×2`。當該數量偏離拓撲所宣告的設定時，會以黃色顯示為 `×1/2`；`doctor` 也會將相同的偏離情況回報為一項診斷結果。

當沒有任何機制計算該列的重新啟動次數時，`RST` 會顯示為 `-`，而非 `0`。監督器（supervisor）只會為每個子項目保留重新啟動計數，而集區並非監督器的子項目，因此對於集區列而言，如實的呈現方式就是「未追蹤」。顯示 `0` 會讓「從未重新啟動」與「未計數」看起來毫無差別。

`UPTIME` 是該列所印出之 PID 對應處理程序的執行時間，而非整個應用程式的執行時間。若整個應用程式已運作一週，而某個子處理程序在一小時前重新啟動，該列會顯示一小時。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

此指令使用與 Console **System** 相同的受限收集器（bounded collectors）。指定的節點會透過已驗證的網格（mesh）進行查詢。JSON 輸出包含目標、收集時間、完整性以及完整快照。可檢視 `snapshot.unanswered` 以了解個別收集器的失敗原因。結束代碼 1 表示讀數無法取得、已過時、不完整，或主機時鐘超前過多。即便如此，JSON 中仍會包含所有成功取得的測量資料。

堆疊啟動也會在 JSON 中揭露其執行結果。`outcome: "confirmed"` 要求堆疊正在執行、所有回報的應用程式皆處於上線狀態，且沒有遺漏的基礎設施或節點。部分回覆會包含受影響的資源，並將結束代碼設為 1。傳輸逾時會使結果處於未確認狀態。在重複發送請求前，請先檢查堆疊與部署歷史紀錄。

## 監控 {#monitoring}

常駐模式（resident mode）使用獨立的擁有者（owner）與後端守護者（backend guardian）服務。關於前置準備、當機復原、系統範圍與擁有者失敗邊界，請參閱[後端替換](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

即時追蹤日誌。省略 `[app]` 可讀取常駐程式自身的日誌。

| 選項 | 效果 |
| ------ | ------ |
| `-f, --follow` | 串流顯示新產生的日誌項目 |
| `-n, --lines <N>` | 顯示最後 N 筆項目（預設 `50`） |
| `-l, --level <lvl>` | 設定 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 的最低嚴重性層級。若要精確比對，請使用 `unknown` 或應用程式自訂的層級。 |
| `-g, --grep <pattern>` | 依據訊息正規表示式進行篩選 |
| `--file` | 從日誌檔案讀取（常駐程式離線時會自動備援切換） |
| `--status` | 顯示本機擷取、持久性佇列與資料庫認可狀態 |
| `--node <name-or-id>` | 從單一已註冊的遠端節點讀取複寫紀錄；絕不會備援切換回本機檔案 |

在正式環境進行診斷時，請使用完整的應用程式代號：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 會透過註冊表解析節點名稱或唯一 ID 前綴，並使用與 Console 相同的 `OmnitronLogs.streamLogs` 契約。`--node` 與 `--file` 互斥。省略 `--node` 即代表本機機器。JSON 輸出會記錄來源與節點；空的結果並不代表未曾發生過請求。

### `omnitron monit` {#omnitron-monit}

互動式終端機儀表板，可即時顯示各處理程序的狀態、CPU、RSS 記憶體以及重新啟動次數。按 `q` 即可離開；此指令拒絕 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

來自 `titan-health` 指標的常駐程式與應用程式綜合健康報告。省略 `[app]` 可取得完整的常駐程式摘要；支援 `--json`，且當整體狀態為降級（degraded）或不健康（unhealthy）時，會以非零結束代碼結束。

### `omnitron metrics [app]` {#omnitron-metrics-app}

目前 CPU、記憶體、延遲、RPC 計數器以及指標儲存確認（`storage.status`）的快照。支援 `--json`。

| 選項 | 效果 |
| --- | --- |
| `--local-postgres-waits` | 使用本機控制平面（control-plane）PostgreSQL 設定檔，檢視彙總等待時間、資料表計數器、整體資料庫大小 `databaseBytes`、關聯表大小（`metrics_samples`、`logs`、`sync_ingested`）以及 `metrics_samples` 的索引大小／掃描次數 |

### `omnitron telemetry reset` {#telemetry-reset}

管理員可在 CLI 或 Console 中分別重設指標與營運日誌。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理員可以使用 `--dry-run`（預設值）預覽所選歷史紀錄的大小。`--scope` 接受 `metrics`、`logs` 或 `both`。`--review` 與 `--receipt` 需要小寫的 v4 UUID，且兩者不可同時使用，亦不可與 `--dry-run` 併用；重複的 `--scope`、`--review` 或 `--receipt` 旗標以及多餘的位置引數都會被拒絕。重設將會永久刪除控制器 PostgreSQL 資料庫（`public.metrics_samples` 及／或 `public.logs`）中所有應用程式的該項歷史紀錄，包括已同步的複本。稽核紀錄、同步回執、日誌檔案、備份與遠端資料庫則會保持完整無損。重設後，佇列中或新產生的項目仍可能會繼續出現。

請在兩分鐘內於相同的工作階段與範圍中使用 `--review <uuid>` 確認一次。啟動前驗證失敗會回報 `outcome: "not-started"`。若確認回應遺失，CLI 會以狀態碼 `1` 結束並回傳 `{ scope, outcome: "unknown", receiptCommand }`；此時請使用相同範圍搭配 `--receipt <uuid>` 進行檢查，切勿重複執行重設。

### `omnitron health-check [app]` {#omnitron-health-check-app}

檢查應用程式回報的健康狀態、宣告的就緒狀態（readiness）以及 HTTP/TCP 可用性。即使處理程序存活或回傳 HTTP 200，也無法覆蓋失敗的應用程式檢查。若未指定應用程式名稱，則會涵蓋所有本機應用程式與已宣告的堆疊基礎設施。

使用 `omnitron --json health-check [app]` 可取得相同的結構化報告。當任何一項檢查處於降級或不健康狀態時，人類可讀模式與 JSON 模式皆會以狀態碼 1 結束；JSON 輸出會保留個別的檢查項目及其原因。

### `omnitron discover` {#omnitron-discover}

透過 `OmnitronDiscovery.scanAll` 掃描本機 Docker 容器與已註冊的 SSH 主機，以找出尚未納入註冊表追蹤的 Omnitron 受管處理程序與容器。在納管現有叢集時相當實用。

## 擴縮 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

調整執行中 bootstrap 應用程式內單一已宣告處理程序集區的大小。必須指定處理程序名稱；傳統應用程式與單例（singleton）處理程序無法調整大小。數量必須為正的安全整數（positive safe integer）。固定大小的集區接受 1 到其設定的 `maxInstances`（若未設定上限則為宣告的大小）。自動擴縮集區會保留其宣告的初始大小作為下限，並使用其設定的上限；若未設定上限，則為其初始大小的四倍。

此操作僅會變更執行時期的成員數量，直到重新啟動為止。它不會改寫應用程式設定；重新啟動後會恢復為宣告的大小，且自動擴縮功能仍會維持啟用。執行結果會回報所選集區實際觀察到的數量。對於代理程式（agents）而言，`omnitron --json scale <app> <count> --process <name>` 會回傳請求內容、觀察結果以及 `lifetime: "until-restart"`。若已派送的請求逾時或結果未知，請在重試前先檢查該集區的狀態。

擁有者（owner）必須宣告支援 `processPoolResize@1`。較舊版本的擁有者會拒絕該請求且不會變更應用程式。僅更新後端並不會為執行中的擁有者新增此項功能。

## 診斷 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

對整個安裝環境進行一次掃描，回報問題及識別問題的佐證資訊，並附上修正問題的指令。

它會直接讀取資料庫而非透過常駐程式，因為即使資料庫結構描述（schema）遺失，常駐程式仍能正常回應 RPC。

**檢查範圍。** 每項發現的 `id` 皆以其所屬區域開頭，因此下表即為輸出所使用的同一份清單：

| 區域 | 檢查內容 |
| ---- | -------- |
| `daemon` | 是否回應、回應速度、近期是否重啟，以及是否正在彙整指標 |
| `app` | 受管理的應用程式及其子程序，以及它們宣告的連接埠與實際回應的連接埠是否相符 |
| `disk` | 執行個體檔案系統上的可用空間，以及 Linux RAID 或 NVMe 健康狀態。[檢查儲存空間警示](./diagnostics.md#host-storage-health)。 |
| `infra` | 基礎設施容器、其原生探針新鮮度（`infra.health-probe`）、儲存空間／MinIO 容量餘裕與工作政策涵蓋率（`infra.minio-capacity`、`infra.storage-reserve`、`infra.storage-job`、`infra.volume-capacity`、`infra.volume-comparison`）、已發佈的連接埠，以及脫離堆疊的容器 |
| `db` | 可連線性、常駐程式所需的資料表、待執行的遷移，以及 `public.logs` 和 `public.metrics_samples` 的資料表大小與膨脹程度（包含最舊資料列存在時間，以及使用 `omnitron telemetry reset --scope <metrics\|logs> --dry-run` 預覽的指引） |
| `build` | 比建置輸出還新的原始碼、從未建置過的原始碼，以及比目前執行中之建置還舊的常駐程式 |
| `webapp` | 主控台是否正在提供服務，以及其代理伺服器是否能連上常駐程式 |
| `logs` | 單一訊息是否主導當日錯誤；在無單一訊息主導的情況下是否出現大量重複；同一行是否被重複儲存兩次；是否有作業正無限制地重試 |
| `alerts` | 運算式永遠不會觸發的已啟用警示規則 |
| `metrics` | 是否完全沒有任何 CPU 或記憶體讀數傳入 |
| `project` | 每個已註冊專案的設定，直接從檔案讀取而非向常駐程式查詢 |
| `auth` | 哪些 RPC 方法無需憑證即可回應，以及常駐程式是否可從本機以外的主機存取 |
| `doctor` | 因自身原因而失敗的檢查項目，確保任何檢查缺口都不會被靜默略過 |

| 選項 | 效果 |
| ---- | ---- |
| `--json` | 機器可讀的輸出（見下文） |
| `--volumes-only` | 隨選檢查已掛載的磁碟區（依 socket 指紋、裝置與檔案系統 ID 分組，並偵測 `capacityVaries`） |
| `--compare-volumes <file>` | 將目前觀察到的已掛載磁碟區狀態與已儲存的 `--volumes-only` JSON 快照進行比對 |
| `--storage-job <file>` | 針對 `OmnitronInfra.observeStorage()` 檢查本機 `StorageJobPolicy` JSON（`<= 128 KiB`、由呼叫端擁有、無連結／群組／全域寫入權限；與 `--compare-volumes` 互斥），且不預留空間或驗證寫入（`data.jobCoverage`、`writeVerified: false`，涵蓋不完整時回報 `infra.storage-job`） |

當任何發現的嚴重程度為 `error` 時，結束代碼為 `1`，因此可作為 CI 閘道使用。

**「未發現問題」的意義。** 無法執行的檢查項目會與已執行且未發現異常的項目分開回報：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

無法連線的資料庫會連帶使五項檢查無法執行，而無回應的常駐程式則會使七項檢查無法執行。若沒有該區段，靜默略過的檢查缺口與完全健康的結果在輸出上會完全相同，這會將維運人員導向截然相反的判斷方向。

在 `--json` 中，這項區別以兩個欄位表示：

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

`ok` 代表「未發現任何問題」；`complete` 代表「所有項目均已檢查」。只讀取 `ok` 的閘道無法區分健康的安裝環境與未經檢查的安裝環境。

每項發現都帶有穩定的 `id` — 例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 項目會列出該檢查原本會回報的 ID，若單一檢查會回報多個項目，則以 `prefix.*` 表示。

`project.config-unloadable` 值得在您真正遇到前先了解：當常駐程式遇到無法載入的設定時會拒絕啟動，而不是在沒有任何應用程式的狀態下啟動，因此這項發現所呈現的正是您於該專案目錄執行 `omnitron up` 失敗時會看到的訊息。此檢查會直接讀取檔案而非詢問常駐程式，因為數小時前載入設定的常駐程式並無法得知該檔案之後是否已被編輯過。

### `omnitron storage roots` {#omnitron-storage-roots}

預覽或儲存執行個體本機的檔案系統識別資訊（`device` + `inode`），用於選用的控制器儲存批次預留（可透過 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 與 `OMNITRON_STORAGE_SCRATCH_ROOT` 初始化）：

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

加上 `--native` 可直接指定原生本機主機。在已設定虛擬根目錄的受管主控常駐程式上，這些根目錄也會啟用[控制器指標保留保護](./observability.md#virtual-host-reserve-protection)。請參閱[儲存根目錄與批次預留](./infrastructure.md#storage-roots-and-batch-reservations)。

### `omnitron inspect <app>` {#omnitron-inspect-app}

針對應用程式進行深度診斷 — 包含公開的服務、記憶體明細以及待處理的請求。

| 選項 | 效果 |
| ---- | ---- |
| `--graph` | 改為繪製即時 DI 相依性圖表，而非顯示記憶體與服務資訊 |
| `--format <mermaid|dot|json>` | 圖表格式（預設為 `mermaid`） |
| `--focus <token>` | 將圖表限制在單一權杖及其閉包（closure）範圍內 |
| `--direction <ancestors|descendants|both>` | 閉包展開方向（預設為 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在受管理的應用程式上呼叫 RPC 方法：

```bash
omnitron exec api users findById u_42
```

引數若外觀符合 JSON 格式則會剖析為 JSON，否則視為字串處理。

### `omnitron env <app>` {#omnitron-env-app}

顯示應用程式經解析後的環境變數（合併專案、堆疊與個別應用程式覆寫設定之後），預設會遮罩密鑰值。支援 `--json`。

| 選項 | 效果 |
| --- | --- |
| `--reveal` | 以明文顯示密鑰值（僅限 `admin`；會呼叫 `OmnitronDaemon.revealEnv` 並於稽核軌跡中寫入一筆紀錄） |

## 遠端常駐程式 {#remote-daemons}

本機與遠端節點皆可使用相同的[角色與程序檢查](#check-a-running-node)。

| 指令 | 效果 |
| ---- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 註冊遠端節點（預設連接埠為 `9700`） |
| `omnitron remote remove <alias>` | 取消註冊 |
| `omnitron remote list` | 列出已註冊的遠端節點 |
| `omnitron remote status <alias\|uuid> [--health]` | 依別名或精確的已註冊節點 UUID 檢查執行中的角色、擁有者觀測狀態與應用程式程序（加上 `--health` 可包含目前的常駐程式／應用程式健康狀態及有限失敗代碼） |

## 機群作業 {#fleet-operations}

跨所有遠端節點（以及本機常駐程式）進行彙整操作。

| 指令 | 效果 |
| ---- | ---- |
| `omnitron fleet status` | 檢視整個機群的狀態 |
| `omnitron fleet health` | 檢視整個機群的健康狀況 |
| `omnitron fleet metrics` | 檢視跨機群彙整的指標 |
| `omnitron fleet list` | 列出機群成員，包含心跳新鮮度與啟用中的配置保留修訂版 |
| `omnitron fleet drain <member-id> [--apply]` | 預覽（預設）或套用精確端點的配置保留；執行中的程序會維持運作 |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | 當成員具有新鮮心跳（`<= 30s`）且修訂版相符時，預覽或清除配置保留 |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | 預覽或清除離線成員上的配置保留並將其標記為離線（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | 依據釘選的請求與收據位元組，驗證先前發佈的本機靜態資產池 |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | 在不停止工作負載的情況下，觀察直接 Linux 系統轉換與已儲存的回滾開機預覽 |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | 驅動或檢查 Linux 系統轉換（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`observe-external`、`status`）；`observe-external` 需要來自該主機已接受之 `runtime update status --journal` 收據摘要的 `--review <sha256>`，以便在未曾嘗試的 schema-5 計畫上協調已獨立完成的直接安裝 |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | 在不啟動替換作業的情況下，透過獨立且經驗證的運算子封存未確認的直接 Linux 準備作業 |
| `omnitron fleet rollout system-revalidate <review\|apply\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> --seal-review <sha256> --renewal-inbox <uuid> --renewal-manifest <sha256> --renewal-recipient <sha256> [--revalidation-review <sha256>]` | 透過獨立的續期運算子，審查、套用一次或觀察已封存之保留堆疊啟動選取項目的單次續期 |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | 使用獨立的已安裝檢查器，完成或檢查未解決的被動接收端安裝 |
| `omnitron fleet rollout user-enrollment <file>` | 在建構 `userDeploymentPolicy` 之前，以唯讀方式檢查已登錄的 Linux 使用者管理員 |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | 在不啟用的情況下，放置或檢查經審查的 Linux 使用者管理員運算子封存檔 |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | 觀察已註冊的 Linux 使用者管理員並傳回計畫以供獨立核准 |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | 將經審查的使用者管理員計畫遞送至其已註冊的接收端，但不套用它 |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | 單次執行（`execute`）或觀察（`observe`）精確核准的使用者管理員指令 |

針對已註冊的 Linux 系統，請遵循[遞送與轉換](./cluster.md#linux-system-delivery)。
關於應用程式資產，請參閱[閘道暫存與發佈](./releases.md#prepare-gateway)。

## 叢集（主節點選舉） {#cluster-leader-election}

| 指令 | 效果 |
| ---- | ---- |
| `omnitron cluster status` | 已確認的授權狀態、原因、租約新鮮度、紀元（epoch）以及受接收端隔離的操作。支援 `--json` |
| `omnitron cluster step-down` | 以管理員身分釋放目前的租約 |

叢集操作需要在常駐程式設定中啟用 `cluster.enabled: true`。

## 機密資訊（靜態加密） {#secrets-encrypted-at-rest}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron secret set <key>` | 使用隱藏的終端機輸入或 stdin 儲存機密資訊 |
| `omnitron secret set <key> --stdin` | 供自動化使用的明確 stdin 輸入 |
| `omnitron secret get <key>` | 讀取已解密的機密資訊 |
| `omnitron secret list` | 列出所有鍵值（隱藏機密值） |
| `omnitron secret delete <key>` | 刪除機密資訊 |
| `omnitron secret sync-probe-netrc <name> --key <key>` | 從單一保存庫 JSON 機密資訊 `{ "user", "password" }` 不可分割地具體化或輪換 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（在 `0700` 目錄內設為 `0600`），用於[受限 JSON-RPC 健康檢查](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` 會連線到所選的作用中本機控制器、執行一次保存庫讀取、驗證 `<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）與可列印的 ASCII 認證權杖（拒絕在 `user` 中出現 `"`、`#`、`\` 與 `:`）、透過 `0700` 的 `.{name}.pending` 暫存目錄序列化並行寫入者、對檔案與父目錄執行 `fsync`，並以不可分割的方式將 `health.netrc` 重新命名至目標位置。它會拒絕符號連結、硬連結、未受管理的檔案、錯誤的權限模式或 UID，以及大小超過 4096 位元組的檔案；中斷的寫入者會留下 `.{name}.pending`，在維運人員確認程序已結束並清除暫存區之前阻擋新的同步。請將父目錄以唯讀方式掛載至容器中，而非直接繫結該檔案。

背景服務會在其 SQLite 狀態儲存區中存放加密信封；先前的 `~/.omnitron/secrets.enc` 僅作為舊版遷移來源。執行中的背景服務擁有保存庫的寫入權。遭拒絕的 RPC 寫入絕不會退回為直接修改其檔案。

省略值即可在終端機中以不回顯的方式輸入，或從安全的來源透過 stdin 傳入。輸入上限為 64 KiB；會移除結尾的單一 LF 或 CRLF。系統會拒絕空輸入以及同時提供位置參數與 `--stdin` 的衝突來源。位置值仍可相容使用，但會發出警告，因為 shell 歷史記錄與程序引數可能會暴露這些值。`secret get` 會刻意印出機密值；請僅在確實需要該輸出時使用。

請在專案組態中保留參照，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。參照可限制哪些應用程式能接收該值。請勿將憑證放入原始碼檔案、前端套件或指令引數中。靜態加密並不能免除保護保存庫密碼片語、狀態備份與主機帳號的需求。

遠端部署會透過 Xec 的 SSH stdin 通道傳送已解析的組態與遷移環境，而非將憑證嵌入指令引數中。現有的部署租約仍會對這些作業進行隔離防護。節點組態會具體化於私有檔案（0600）中，以便應用程式能獨立於控制器進行重啟；該主機的管理員可以讀取此檔案。遷移輸出會使用通用的診斷遮罩器，但應用程式仍須避免自行印出機密值。失敗或中斷的遷移不會自動重試：請在決定是否重新執行前先檢查其帳本。

## 部署 {#deployment}

### 專案部署 — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` 會執行已註冊的單步驟部署管線（依據 `OMNITRON_DEPLOYMENT_TARGET` 進行檢查——請參閱[驗證部署收據](./releases.md#deployment-target)），或執行原生的已審核不可變版本替換：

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

您也可以直接透過 `omnitron stack start <project> <stack> --release <id>` 部署或回滾已建置的發行版本。回復至先前的發行版本時，請使用相同的已審核工作流程並搭配先前的 ID。針對本機堆疊，請參閱[釘選本機堆疊](./releases.md#pin-a-local-stack)。

`omnitron deploy app` 與 `omnitron rollback` 保留為拒絕指令：它們會以非零狀態結束而不變更應用程式，因為其先前的單一應用程式路徑既無法安裝指定的版本，也無法還原較早的產物。對應的 RPC 變更也會在修改資料庫或程序前先行拒絕。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

建置應用程式產物，但不進行發佈或啟動。若要建置包含原始碼提交、資訊清單與閘門的發行版本，請使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

顯示此機器上每個 Tor 容器的 Tor 隱藏服務 onion 位址，或限縮至單一 `[project]` 與 `[stack]`。支援全域 `--json`。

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
| `omnitron infra down` | 移除目前獨立組態所擁有的容器並保留其磁碟區。系統會拒絕舊版 `--volumes` 選項。 |
| `omnitron infra status [--stack <project>/<stack>]`（別名 `infra ps`） | 檢查此主機，或解析已註冊的堆疊並顯示其本機容器或遠端各節點的觀測結果。[讀取清冊](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 檢視單一或所有基礎設施服務的日誌 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 開啟本機堆疊的 PostgreSQL shell 或執行一次 SQL。該指令會傳回用戶端的結束狀態。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 開啟本機堆疊的 Redis shell 或在所選資料庫中執行 Redis 指令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 搭配 `--stack` 時，透過已註冊的堆疊擁有者（`OmnitronProject`）進行遷移審核（`--dry-run`）、執行（使用 `--keep-infrastructure` 停止應用程式後搭配 `--review` + `--request-id`）或檢查（`--status`）；針對已備妥並帶有個別程式帳本的本機發行版本遷移，請加上 `--release <id> --ledger <file>`。在未搭配 `--stack` 的獨立生態系統上，則依相依順序執行工作區的 `pnpm run migrate` 指令碼。請參閱[資料庫遷移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用現有磁碟區重新建立所擁有的容器。 |

直接進行基礎設施變更需要獨立安裝環境。對於宣告具名堆疊的專案，請使用專案與堆疊生命週期來佈建或移除容器。已納管的節點則需透過叢集生命週期協定取得准入。直接的容器作業會在移除前驗證擁有權並使用觀測到的 Docker ID。

## 管線（Xec 自動化） {#pipelines-xec-automation}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | 離線驗證 JSON 定義及其相依性圖譜 |
| `omnitron pipeline list` | 列出所有管線 |
| `omnitron pipeline show <id>` | 檢查單一定義及其目前修訂版 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 建立 JSON 定義，或在不覆寫並行編輯的情況下替換其已審核的修訂版 |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 持久化穩定的已審核請求而不執行它 |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 認領並單次啟動已備妥的請求 |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 從已審核的檢查點繼續執行，且不重播已完成的工作 |
| `omnitron pipeline reconcile <runId>` | 檢查遠端啟動收據而不派發新工作 |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 讀取目前修訂版並提交執行 |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | 檢查步驟、嘗試次數、狀態、各步驟的 `· remote command <unconfirmed\|completed>` 結果、`cancelling`/`cancelled`/`interrupted` 執行時的遠端工作警告、保留的輸出以及選用的 shell 收據驗證 |
| `omnitron pipeline cancel <runId>` | 請求取消並等待所擁有的執行結束（警告在重試前須先驗證遠端工作；印出 `status` 並針對 `unconfirmed` 步驟發出警告；若 RPC 回應遺失或失敗，則讀取 `getRunStatus` 並輸出 `{ runId, outcome: 'unconfirmed', observedStatus }` 且結束代碼為 `1`） |

所有管線 RPC 方法皆需要 `admin` 權限。參數屬於資料而非原始碼替換。失敗、已取消與中斷的執行會產生非零的狀態指令結束代碼。有關定義、限制與復原行為，請參閱[Xec 自動化](./automation.md)。

## 備份 {#backups}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron backup create [database]` | 備份單一資料庫；若不帶引數，則備份所有在本機佈建的堆疊資料庫 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 擷取單一貯體目前的物件內容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 擷取單一堆疊的洋蔥（onion）身分識別 |
| `omnitron backup full` | 走訪此主機上的堆疊資料庫、已宣告的 MinIO 貯體、Tor 金鑰與常駐程式狀態 |
| `omnitron backup list` | 列出備份及其 ID、堆疊、目標與貯體 |
| `omnitron backup restore <id>` | 還原至記錄的原始來源 |
| `omnitron backup schedule <target> <cron>` | 排程單一資料庫、`all` 資料庫或一次 `full` 完整備份 |
| `omnitron backup schedules` | 顯示已設定的排程、其最新執行結果與下次執行時間 |
| `omnitron backup unschedule <target>` | 移除排程 |

若要從定期執行的 `all` 或 `full` 備份回合中省略單一本機資料庫，請在擁有該排程的常駐程式上設定[排程資料庫排除項目](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 會識別僅供手動備份的資料庫。其 JSON 輸出包含已載入的 `scheduledDatabaseExclusions` 與每個回合的 `excludedDatabases`。手動執行 `omnitron backup create catalog/dev/cache` 仍會擷取所選的資料庫。

進行資源備份時，請明確指定專案與堆疊。當應用程式寫入端停止時所保留的基礎設施仍可定址。常駐程式會驗證容器擁有權並使用其不可變 ID。封存檔索引會記錄專案、堆疊與貯體；若原始來源無法使用，還原作業會直接拒絕，而不會改選其他堆疊。不含來源中繼資料的舊版封存檔需要恰好有一個符合條件的本機目標。舊版物件封存檔則參照 `storage` 貯體。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

建立與還原皆需要管理員權限。CLI 與 Console 用戶端共用 `OmnitronBackups` Netron 合約；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 完整備份回合會獨立回報每個目標，包括未宣告的貯體清單與失敗項目。其範圍涵蓋接收請求之常駐程式上已佈建的資源，不會自動聯繫遠端常駐程式。MinIO 貯體清單來自堆疊宣告的 `buckets`。明確的成品（artifact）擷取可以指定同一已佈建服務上的另一個貯體。

物件內容會透過受限併發度的共用備份管線進行串流傳輸。每個作業都擁有私有的憑證目錄；憑證不會出現在主機指令引數中。只有在傳輸與封存檔驗證完成後，快照才會發佈。複製期間若清單發生變更、遇到不支援的物件名稱，或在可攜式檔案系統上發生命名衝突，都會導致明確失敗。

這些物件封存檔僅保留目前的位元組內容，不包含 S3 版本歷程、原則、物件中繼資料或標籤。完整備份回合並非跨服務的不可分割快照（atomic snapshot）。若需要應用程式一致性，請先暫停（quiesce）寫入端。還原作業會覆寫已封存的鍵值、保留其他鍵值不動，且需要目標貯體已存在。如果還原中斷，請在恢復寫入端之前先對目標端進行協調（reconcile）。

資料庫傾印（dump）會使用私有的暫存檔案，並對本機程序、壓縮、檔案寫入與發佈套用單一期限。預設的資料庫傳輸預算為每次傾印或還原 30 分鐘。您可在每個常駐程式上進行設定，詳見[資料庫備份原則](./configuration.md#database-backup-policy)。目的地檔案採用獨佔式建立，絕不會覆寫既有檔案。在確認發佈成功之前，檔案內容與其所在的目錄都會進行同步。若無法確認發佈或建立索引，系統會保留完整的目的地檔案，並在錯誤訊息中指出該檔案及不確定狀態。重新執行作業前，請先檢查該路徑與備份索引。

只有在 SQLite 索引持久地確認了相同的身分識別與中繼資料後，歷史 `.meta.json` 記錄才會被移除。若發生資料庫錯誤、記錄衝突或檔案移除失敗，系統會保留來源檔案以供稍後重試。此機制可保護索引，但不會驗證封存檔是否能成功還原其應用程式資料。

失敗的請求、部分擷取以及空白擷取回合都會傳回非零的 CLI 結束狀態碼。還原與排程變更操作需要明確的確認回應。讀取指令會區分「缺少診斷資料」與「空索引」，且在沒有任何備份或排程時仍會顯示未被涵蓋的堆疊。先前失敗的排程回合會在其他部分正常的狀態查詢中持續以警告形式顯示。

`omnitron backup schedules` 會在排程與其上次執行結果旁，一併回報實際生效的資料庫傳輸預算與 `databaseFreshness`（`source: 'postgres-index'`，將盤點到的本機 PostgreSQL 資料庫劃分為 `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed`，外加 `unreachableStacks` 與 `inventoryIncomplete`，這些欄位亦包含於 `omnitron backup list` 中）；`--json` 會傳回相同的診斷資料。傳輸預算逾時會視為作業失敗，絕不會視為成功的部分備份。PostgreSQL 還原作業會忽略個人的 `psql` 啟動檔案，並在遇到第一個 SQL 錯誤時停止。無論是 SQL 錯誤還是逾時，都不會復原（roll back）已套用至目標的陳述式：還原作業並非單一交易（transaction）。請保持寫入端停止並檢查目標端，再決定是否再次還原或以其他方式復原。

本機 Docker 用戶端結束並不代表容器內的指令已經停止。管線會回報未解決的清理狀態，而不會斷言其已終止。資料庫傳輸預算套用於此常駐程式上的每次 PostgreSQL 傾印或還原；S3 傳輸與 Tor 封存檔則各有獨立的限制。目前尚未實作針對單一資料庫的覆寫設定與已驗證的容器內 exec 終止機制。

### 檢查並協調單一作業 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起提供。** 這些指令公開了既有的 `OmnitronBackups` 作業合約。它們使用與控制器相同的收據（receipt）；CLI 沒有獨立的工作登錄表（job registry）。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 會列出未完成的備份與還原嘗試。若提供完整的 UUID，則會讀取該次嘗試的詳細資訊，包含其終止歷程。檢查操作為唯讀。取消與協調作業皆需要管理員權限，以及所檢查到的確切修訂版本（revision）。若修訂版本已過期，作業會直接失敗，而不會擷取較新的版本並重試該動作。

`reconcile` 會觀察同一次執行；它絕不會重複傾印或還原。`cancel` 會要求擁有者停止該次嘗試並等待其有時限的確認。成功的協調可能會傳回一筆**失敗**的備份：這表示已確認該執行已停止，而非已建立封存檔。未完成或未知的結果會傳回非零結束碼與 `BACKUP_OUTCOME_UNCONFIRMED`，並在 JSON 錯誤中包含完整收據。未經審查的嘗試會保留其資源宣告（resource claim）。當容器建立未獲得確認時，這兩個指令都不會升格不完整的封存檔或捏造容器 ID。

在以 `982499fb` 建置的後端中，逾時的資料庫傳輸會帶有 `BACKUP_DEADLINE_EXCEEDED` 代碼。採取行動前請先讀取其 `state`。`failed` 收據確認執行已結束。`unknown` 收據則表示期限已過，且執行仍需要協調。作業 UUID 會將收據連結至包含傳輸階段與封存檔位元組數的常駐程式診斷資訊。在較早的建置版本中，當收據僅回報 `BACKUP_FAILED` 時，請查詢對應的排程回合或常駐程式錯誤。

### 審查未知狀態的備份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起提供。** 當執行器協調無法確定資料庫備份的結果時，管理員可以使用 `omnitron backup acknowledge` 來允許執行新的備份，同時不宣告舊備份是否成功、失敗或已停止：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

此指令會在原始收據中記錄已驗證的操作者、原因、時間戳記與已審查的修訂版本。其狀態仍維持為 `unknown`；沒有完成證據或經認證的封存檔。既有的封存檔與未解決的暫存檔案皆會保持原樣。舊的作業 ID 無法再次執行。**新的**備份 ID 可以宣告（claim）該資料庫，但對該資源的還原及其他操作仍會受阻，直到原生協調確認舊的執行已停止或不存在為止。當控制器仍擁有該次嘗試或正在準備執行時期交接時，會拒絕此審查。`backup operations` 仍會繼續顯示已審查的未知狀態嘗試。

結束狀態碼為零僅確認該審查已提交。若回應中斷，請檢查原始收據，而非使用較新的修訂版本重複提交相同的決定。取消與協調仍保留各自的結果檢查機制。

對於早於此 RPC 版本的控制器，`--offline` 會使用相同的作業日誌。它要求所有受管理的服務皆須透過正常生命週期停止、記錄中的擁有者已乾淨關閉並具備原生程序證據，以及所選的執行時期支援備份審查。此指令本身**不會**停止服務。採用此途徑前請先準備好維護時段與回復方案；在支援此功能的控制器上，正常的線上指令不需要停止服務。

一旦記錄了審查結果，執行時期選取、後端替換與復原作業都會拒絕無法保留其歷程記錄與還原限制的控制器。即使應用程式發行版本或執行擁有者退回至先前版本，回復（rollback）仍必須保留相容的後端。這是一項准許（admission）決策，而非對遺失執行收據的修復。

排程會在常駐程式重新啟動後保留；常駐程式停止期間不會執行排程。進行中的擷取、還原與排程保留作業會阻擋後端交接。準備作業會暫停排程准許，而中止交接則會重新啟用已持久化的排程。

Omnitron 0.4.9 亦對明確的 `OmnitronBackups.deleteBackup` 作業進行隔離保護（fence）。封存檔移除為非同步作業，因此刪除大型檔案不會阻斷 RPC 或心跳訊號（heartbeat）。單一封存檔的還原與刪除會依序排隊執行（serialized）；彼此獨立的封存檔則維持獨立。只有在檔案與索引項目皆已移除後，刪除作業才會獲得確認。若發生失敗，請先檢查回報的 ID 再重試：檔案可能已經不存在，而索引中仍保留尚未完成的清理狀態。列表查詢絕不會隱式完成該刪除作業。

## Kubernetes {#kubernetes}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 調整 Deployment 的複本數量 |

## 節點（基礎架構機器） {#nodes-infrastructure-machines}

註冊實體／虛擬機器以進行機群操作與遠端部署。與 `remote daemons` 不同——節點是 SSH 目標，不一定會執行守護程序。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron node list`（別名 `ls`） | 已註冊的節點與最後觀測到的連線能力。`--json` 會在 `data.nodes` 中回傳完整 ID。 |
| `omnitron node add ...` | 註冊節點（請見下方旗標） |
| `omnitron node update <id> ...` | 更新節點 |
| `omnitron node remove <id>`（別名 `rm`） | 移除節點 |
| `omnitron node check [id]` | 連線能力檢查（若省略則檢查所有節點） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 金鑰 |
| `omnitron node reconcile <node>` | 檢查歷史未驗證的指標；僅限管理員 |
| `omnitron node alert-drill <node> [--reconnect]` | 從單一已註冊的 worker 排程並驗證[標記測試事件](./observability.md#alert-drill)。需要管理員權限。 |

使用 `omnitron --json node list` 來進行機群自動化。每個節點都包含其完整 ID、端點、執行時期、標籤與最新狀態。若狀態為 null，表示控制器尚未有任何觀測結果。此指令同樣適用於較舊版本的控制器。

解讀原始節點檢查結果的瀏覽器與 CLI 工具，可以從 `@omnitron-dev/omnitron/node-check` 匯入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck` / `OmnitronFinding` 型別。它會將每項觀測結果分類為 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，因此 SSH 逾時或格式錯誤的輸出絕不會被誤判為 `not-installed` 或 `not-running`。

對於 SSH 金鑰驗證，節點登錄檔會保留檔案參照或已加密的私鑰。讀取或編輯節點時，內嵌金鑰會顯示 **Keep stored key**。變更節點的主機、連接埠或 SSH 帳號時，需要明確選擇憑證。現有的內嵌金鑰會在啟動期間移至保存庫（vault）。若保存庫無法使用，系統會保留原始憑證以供復原，且控制器會回報待處理的遷移作業。

除非提供 `--restore`，否則 `node reconcile` 為唯讀操作。它會使用原始時間戳記、數值與正規化標籤，將保留的來源樣本與 PostgreSQL 進行比對。相符的樣本會被重複使用；遺失的樣本則會透過 Titan 的持久性儲存交易進行還原。來源僅在該交易提交後才會接受證明。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 預設為 `1`，可接受 `1..2000`；每頁最多包含 256 筆項目與 2 MiB。JSON 輸出包含計數、未解決的來源資料列以及 `continuation` 物件。請使用 `--after`、`--through` 與 `--epoch` 來接續其 `after`、`through` 與 `epoch`。在確認失敗後，請重試相同的游標。重複執行已完成的修復作業不會產生新的樣本。

來源端必須支援對帳協定。沒有未驗證項目的舊節點會以無操作（no-op）回應。對於存在缺口的舊節點，請準備相容的更新或經過審查的維護 worker；此指令不會在背景靜默執行 SSH 程式碼。請參閱[歷史對帳](./cluster.md#reconcile-historical-metric-receipts)。

### `omnitron node add` 旗標 {#omnitron-node-add-flags}

| 旗標 | 必填 | 預設值 |
| ---- | -------- | ------- |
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

搭配 `--ssh-secret-stdin` 時，互動式終端機會顯示遮罩提示：按下 **Enter** 可送出密碼或金鑰密語，按下 **Ctrl+C** 則會取消而不變更節點。透過管線輸入時會讀取至 EOF；結尾的單一 LF/CRLF 會被移除，但空白字元會保留。輸入上限為 64 KiB。密鑰絕不會作為命令列引數傳遞。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

在 `node update` 中，除非以 `--ssh-auth` 明確變更，否則密鑰將套用至該節點已註冊的驗證方式。因此，現有的金鑰驗證節點可直接接收金鑰密語，而無需重複指定 `--ssh-auth key`。

## Webapp（主控台 UI） {#webapp-console-ui}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron webapp build` | 建置 React + Vite 套件組合 |
| `omnitron webapp start [-f]` | 啟動 Console 並啟用自動啟動；`-f, --force` 會明確取代此執行個體所擁有的容器 |
| `omnitron webapp stop` | 停止此執行個體的 Console 並停用自動啟動 |
| `omnitron webapp status` | 讀取容器的狀態與發布位址 |
| `omnitron webapp open` | 開啟 Console，必要時會暫時啟動它而不變更自動啟動設定 |

Omnitron 0.4.13 為 CLI 與守護程序提供單一的 Console 生命週期管理。Start 會使用提供服務之守護程序的本機管理員 socket，以及其設定的連接埠與發布原則。Status 與 stop 會獨立檢查 Docker，因此失敗的後端不會妨礙停止其 Console。進行中且已審查的執行時期更新會保留 Console 變更，直到其回執達到終止狀態為止。這些本機生命週期操作皆使用原生 macOS/Linux 鎖定機制。

這五個指令皆支援全域 `--json`。Build 輸出包含 `distPath` 與 `durationMs`；建置器的子程序輸出也會被擷取。Start 會回報觀測到的 `running`、`healthy`、`port`、`url` 與 `autoStart`；stop 會回報 `stopped` 與 `autoStart`。若 `autoStart` 為 null，表示不存在可更新的已儲存守護程序設定。Open 會等待系統瀏覽器啟動器，並回報 `browserOpened` 以及是否先啟動了 Console。

生命週期錯誤會區分 `outcome: "not-started"`（例如守護程序不存在）、`"unknown"`（容器操作失敗且可能已造成部分變更），以及 `"applied"`（Console 動作已完成，但後續步驟例如開啟系統瀏覽器失敗）。`applied` 結果並非復原。重試前請先檢查 `omnitron --json webapp status`。


## 知識庫（MCP） {#knowledge-base-mcp}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron kb mcp` | 為 AI 助理啟動 MCP stdio 伺服器 |
| `omnitron kb index [--full]` | 重新建立知識庫索引（在 `v0.4.51` 中剖析器會接受 `--watch`，但僅會執行單次重建索引後即結束） |
| `omnitron kb status` | 知識庫索引健康狀態與統計資訊 |
| `omnitron kb query <question>` | 針對知識庫測試查詢 |

## 結束代碼 {#exit-codes}

| 代碼 | 意義 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般失敗（無法連線至守護程序、授權／RPC 錯誤、組態錯誤、閘門或阻礙檢查失敗） |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`、`migrate verify` 總和檢查碼不符、`cluster status` 上的 `OmnitronCluster` 無法使用，或 `stack diagnose` / `release status` 證據不完整 |
| `130` | 由 `Ctrl+C`（`SIGINT`）中斷 |

結合 `--json` 輸出，這已足以驅動任何 CI 或代理程式管線。

## 使用秘訣 {#tips}

- **`omnitron --json status | jq ...`** — 透過管線傳送至 jq，以進行任何可腳本化的檢查。
- **`omnitron logs my-app -f --grep error`** — 針對熱門模式縮小追蹤範圍。
- **`omnitron exec my-app users findById '"u_42"'`** — 請注意引數需使用加上引號的 JSON 字串。
- **執行 `up` 前先執行 `omnitron status`** — 檢查已經在執行的項目，可避免意外重複啟動。
- **`omnitron --json`** 用於代理程式工作流程 — 絕不要剖析樣式化輸出；該輸出格式並不穩定。

## 版本發布 {#releases}

`omnitron release` 會從專案與執行時期提交建置並驗證構件。呼叫 `omnitron release build <project> --issuer <node> --run-id <id>` 時，系統會在解析測試基準前先驗證 `--run-id`（無效或空白的 ID 會立即失敗，回傳 `outcome: 'not-started'` 與結束代碼 `1`）。有關建置、證明、構件存放區傳輸與保留指令，請參閱[版本發布與驗證](./releases.md)。

使用 `omnitron release status <project>` 可檢視目前堆疊狀態、節點可達性與應用程式數量，以及其最後記錄的部署資訊。`--json` 也會攜帶相同的證據。結束代碼 `2` 表示回應不完整（包含未回報目前的版本身分），絕不可將其視為「尚未部署任何項目」。`release list` 與 `show` 描述的是控制器構件與稽核歷史記錄，而非宣稱這些構件目前正在執行中。

`omnitron release status <project> --inspect-installed` 會對每個堆疊所保留的封存檔、啟動引導程式及回報的框架建置版本進行明確的唯讀檢查。它不會重新啟動應用程式，也不會變更其啟動證據。封存檔的 SHA-256 與位元組數會識別每個相符的目錄版本；任何修改、模糊比對與無法使用的節點後端都會保持可見。JSON 會將這些結果保留在 `installed` 中，與已驗證的啟動回執及稽核歷史記錄分開存放。相符的啟動引導程式僅為部分檢查，無法證明所有已安裝或已載入的程式碼皆相符。此操作開放給檢視者使用，並受限於節點、封存檔與時間限制。

## 其他維運指令 {#additional-operational-commands}

| 指令 | 行為與重要選項 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在遠端堆疊上執行專案的帳號工具。`--username` 會建立帳號並將產生的密碼儲存至保存庫；`--show` 與 `--census` 用於檢視。`--remove` 需要提供帳號 ID。專案會提供其角色模型與工具實作。 |
| `omnitron stack maintenance <project> <stack> [action]` | 預設直接查詢閘道維護鎖定（在不讀取容器環境變數的情況下，區分傳輸、資料通道、指令與 JSON 錯誤）。`on --minutes 15` 會設定有時間上限的鎖定，而 `off` 則會解除鎖定（將已停止的閘道與失敗的容器檢查區分開來）。將 `--user-hold <hex>` 與 `--json` 搭配傳入（禁止使用 `--minutes`，且嚴格鎖定至堆疊所選取的遠端版本與已註冊接收者），即可執行經審核的使用者配對維護動作 `review`、`hold`、`verify` 與 `release`。 |
| `omnitron remote restart <alias> <app>` | 重新啟動已註冊遠端常駐程式上的指定應用程式。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器帳號下納入已封裝的 Linux 建置產物。相同的匯入會重複使用不可變的目錄項目。 |
| `omnitron fleet rollout builds` | 列出目錄中的提交（commit）、架構、Node 版本與摘要。支援 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 儲存批次並開始資格驗證。`--stage` 會分發相符的目錄建置產物。`--apply` 會在每個節點都通過資格驗證後提交計畫。`--wait` 會持續追蹤資格驗證或啟用進度。請使用 `--request-id <uuid>` 進行冪等提交。 |
| `omnitron fleet rollout apply <id>` | 依計畫順序啟動經審核的受管後端更新。 |
| `omnitron fleet rollout status [id]` | 讀取已儲存的計畫（包含 `Selection revision at preflight <N>` / `preflightSelectionRevision`）以及每部伺服器的結果。可使用 `--wait` 持續追蹤。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 依據目前的節點證據檢查不確定的結果（針對較新的已封裝提交進行對帳時，請使用 `--superseded-by`）。 |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|system-revalidate\|inspect-stage-fence\|recover-stage-fence` | 已註冊的 Linux 系統傳遞、接收端納入／完成、準備封裝、單次啟動選取重新驗證與被動暫存圍欄（stage-fence）復原指令。請參閱 [Linux 系統傳遞](./cluster.md#linux-system-delivery)。 |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Linux 使用者管理員的唯讀註冊、配對傳遞、計畫繫結與單次常駐交接指令。請參閱 [Linux 系統傳遞](./cluster.md#linux-system-delivery)。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | 在遠端節點或本機（`--local`）跨版本保留不可變的靜態資產池。請參閱[不可變靜態資產池](./releases.md#immutable-static-asset-pools)。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | 用於對舊版基礎設施繫結進行雙向 Ed25519 + X25519 核准的本機 Unix Socket 託管人工作流程。請參閱[保留的基礎設施繫結](./infrastructure.md#retained-infrastructure-bindings)。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | 檢查本機已安裝的 Agent Studio 提供者 CLI 與配接器就緒狀態。 |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | 將本機訂閱配接器連線至專案工作區或規劃室。請參閱 [Agent Studio](./studio.md)。 |
| `omnitron fleet upgrade [nodes...]` | 在已註冊的節點上建置並安裝 Omnitron。請先從 `--dry-run` 開始；`--keep` 用於控制保留的版本數。若工作目錄有未提交的變更，則需要 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 產生保存庫密鑰而不印出其值。`--bytes` 接受 16–1024，預設為 32；`--encoding` 接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在保存庫金鑰之間複製值而不將其印出。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 產生配對的 RPC 密碼與 bitcoind 驗證值。需要 `--user-key` 與 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 在不變更遠端主機服務的情況下進行檢查。可選且可重複使用的選取器包括：`--unit`、`--path`、`--snap`、`--config`。憑證組態金鑰會遭到拒絕。 |
| `omnitron audit` | 依最新優先順序列出控制平面變更。可使用 `--action`、`--resource`、`--actor` 與 `--before` 進行篩選。使用 `--before-id <entry-id>` 繼續分頁；請勿同時使用這兩個游標選項。`--limit` 接受 1–500，預設為 50。 |

帳號清理模式屬於專案工具的範疇：`--leftovers` 會執行盤點，`--leftovers rehearse` 會在已回滾的交易中預覽移除結果，而 `--leftovers apply` 則會請求已提交的移除操作。套用清理前，請先檢視盤點結果與專案政策。

機群計畫收據會公開每個目標的 `backupOperations`。CLI 與 Console 會在套用計畫前顯示其 ID、修訂版本與資源。已完成的封存檔仍會保持可用。已結束的嘗試不需要取消；有所變更或新增的進行中嘗試則需要重新審核。自動回滾不具備取消在規劃後才啟動之備份的權限。

## 機群復原與主機入口 {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 會要求所選節點從其收據復原套件組的啟用狀態。請使用相關操作所產生的收據；復原並非全新發佈，也不是用來部署任意檔案的指令。

`omnitron infra ingress` 會獨立於應用程式堆疊之外管理主機擁有的入口（ingress）。由資訊清單驅動的操作會使用 `expectedGeneration` 進行比較並交換檢查，因此過時的計畫無法覆寫較新的擁有者狀態：

- `omnitron --json infra ingress configure <host.json>` — 一次性不可變的主機代理程式設定
- `omnitron --json infra ingress status` — 讀取已組態與觀察到的世代、`ownerRevisions` 與 `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — 唯讀納入檢查（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不可變暫存加上真實的 `nginx -t`（`nativeConfigValidated: true`，並傳回 `ownerRevision`）
- `omnitron --json infra ingress apply <manifest.json>` — 不可分割的符號連結發佈加上迴路確認（支援 `preparedOwnerRevision` 與初始舊版 `takeover`）
- `omnitron --json infra ingress remove <manifest.json>` — 移除一個 `(project, stack, app)` 擁有者
- `omnitron --json infra ingress restore <manifest.json>` — 使用 `fromGeneration`、`expectedGeneration` 與 `expectedOwnerRevision` 回滾單一擁有者
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 在其他租戶加入前，回滾序列 1 的初始舊版來源交接
- `omnitron --json infra ingress recover` — 對帳中斷的發佈或接管日誌

有關資訊清單結構描述與接管先決條件，請參閱[主機擁有的公開入口](./infrastructure.md#host-owned-public-ingress)。

若要進行受控維護時段，請保留擁有者的網域、TLS 與保留連接埠，並在每個路由的 locations 中使用 `[{ "path": "/", "deny": 503 }]`。請先驗證並套用，再變更其服務或靜態掛載。HTTPS 會傳回 `503`、`Retry-After: 60` 與 `Cache-Control: no-store`；其他擁有者則會保留其路由。請保留先前的世代與維護擁有者修訂版本以供 `infra ingress restore` 使用。僅在私有就緒檢查通過後才開放流量。還原入口只會變更路由，不會變更應用程式處理程序或資料。維護狀態會在常駐程式重新啟動後持續存在，直到明確執行發佈或還原為止。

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

有關密碼輸入、帳號分頁與不可分割的角色變更，請參閱 [Console 存取](./access.md)。有關獨立驗證的主機憑證指紋釘選、工作階段擁有權與 `Ctrl+]` 中斷連線，請參閱 [SSH 工作區](./terminal.md)。

| 指令 | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在離線佈建主機上簽署經審核的註冊。提供 `--key-file` 與 `--output` 以寫入公開簽署的註冊檔案。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 來自執行中常駐程式的有效 RPC 權限 |
| `omnitron access users` | 安全的帳號目錄，附帶接續游標 |
| `omnitron access create` | 建立帳號，並從隱藏提示字元或 stdin 讀取密碼 |
| `omnitron access role` | 比較並交換角色變更與工作階段撤銷 |
| `omnitron access revoke` | 撤銷帳號的工作階段 |
| `omnitron node ssh-key` | 檢查或明確信任主機指紋 |
| `omnitron node ssh` | 透過 Xec 開啟互動式 shell |
| `omnitron terminal list` | 列出此呼叫端擁有的工作階段 |
| `omnitron terminal close` | 關閉擁有的終端機 |

## 檔案工作區 {#file-workspace}

`omnitron files` 共用經過稽核的 Console 檔案服務。指令包含 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 與 `upload-abort`。所有指令皆支援 `--json`；受檢查的變更操作會使用觀察到的 `--version`。針對單一目錄，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 可明確選擇封存檔案或還原後的資料夾；`archive-formats --node <source> --to-node <destination>` 則會探測該節點配對。有關旗標、範例、擁有權、限制與復原方式，請參閱[檔案工作區](./files.md)。

堆疊停止／狀態的 JSON 包含具備逐節點確認機制的持久性 `stopOperation`。遺失的回覆屬於未確認狀態，且在每個必要節點皆確認停止前，CLI 會以失敗狀態結束。有關重試、現有配置繫結與升級先決條件，請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md) — 各元件的功能說明
- [常駐程式](./daemon.md) — `up` 與 `down` 實際執行的操作
- [服務參考](./services-reference.md) — 每個 CLI 指令所對應的 RPC 介面
- [Console](./console.md) — 對應的圖形化使用者介面
