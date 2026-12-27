---
sidebar_position: 3
id: "zh-tw/omnitron/cli"
slug: "/zh-tw/docs/omnitron/cli"
title: "CLI 參考"
description: "依任務查詢指令、檢視審查所授權的項目，並尋找對應的操作人員指南。"
locale: "zh-tw"
canonicalId: "omnitron/cli"
canonicalSha256: "3c996c27c565c637"
---

# CLI 參考 {#cli-reference}

`omnitron <command>` 是單一執行檔。管理指令會透過 `~/.omnitron/daemon.sock` 使用 Netron RPC。本機建置、設定與遷移指令會在 CLI 處理程序中執行；應用程式遷移可在沒有執行中背景服務（daemon）的情況下執行。

請使用 `omnitron <group> <command> --help` 確認您安裝環境中的可用選項。本頁內容對應 [API 索引中的原始碼修訂版本](../reference/api-index.mdx)。部分指令需要比已發佈套件中所含版本更新的控制器。

## 檢查執行中的節點 {#check-a-running-node}

請從唯讀檢查開始。將 `edge` 替換為清單中的名稱。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 您想知道的資訊 | 查看位置 |
| --- | --- |
| 是哪段程式碼發出請求？ | 即使是遠端請求，CLI 版本也屬於執行該指令的機器。 |
| 整個節點是否都已更新？ | 比較每個 backend、owner 與 guardian 列中的套件和 Git commit。後端交接（handoff）可能會讓其他角色停留在較早的建置版本。 |
| 觀測結果是否為最新？ | 在解讀處理程序狀態前，請先檢查 **Owner RPC**、觀測經過時間以及 owner epoch。 |
| 為什麼執行中的應用程式沒有 PID？ | 一個群組可以包含多個處理程序。展開您的終端機並閱讀縮排的處理程序列，以查看其名稱、狀態與 PID。破折號表示該列未提供 PID。 |
| 應用程式是否已準備好處理請求？ | 使用 `omnitron stack status <project> <stack>` 來確認健康狀態與發行版本。處於 online 狀態的處理程序仍可能正在等待相依項目。 |

較舊的節點（peer）可能會省略版本或子處理程序。請將 `not reported` 視為缺少佐證資訊。若用於自動化作業，請請求 `omnitron --json remote status edge` 並檢視回傳的角色與應用程式世代（generation）。

## 檢視單一堆疊 {#inspect-one-stack}

選擇一個問題並輸入來自 `omnitron stack list` 的名稱。此建構工具僅會格式化唯讀指令。名稱僅保留在您的瀏覽器中。請自行對目標控制器執行產生的指令。

<StackInspection hydrate="visible" locale="zh-tw" />

例如，先取得狀態快照，再等待相同處理程序的兩次健康狀態觀測。請將 `reports` 與 `dev` 改為您的專案與堆疊。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**為什麼要等待兩次？** 在兩次觀測之間，取代的處理程序可能會上線。CLI 會檢查每個處理程序的世代、PID 與重新啟動次數，以及發行版本、啟動與基礎設施佐證資訊。只要識別資訊發生變更，就會重新開始一組兩次觀測。逾時會保持堆疊不變。

若缺少先決條件，請在決定啟動前先[檢視計畫中的變更](#stack-management)。若為遠端傳輸，請將該操作與[部署紀錄](#trace-a-deployment)進行比對。您也可以[在 Console 中檢查相同範圍](./console.md#workspace-and-stack-scope)。

## 全域選項 {#global-options}

| 選項 / 環境變數 | 作用 |
| --- | --- |
| `--json` / `OMNITRON_OUTPUT=json` | 機器可讀的 JSON；停用旋轉動畫與樣式 |
| `--version` | 輸出 CLI 版本 |
| `--help` | 各指令的說明 |

支援 `--json` 的指令會在 stdout 回傳一筆 `{ "ok": true, "data": ... }` 結果；錯誤則會透過 stderr 使用 `{ "ok": false, "error": ... }`。機器輸出是一項明確的操作契約。不支援的指令會**在載入或執行其操作之前**拒絕該旗標，並以結束碼 `2`、代碼 `JSON_OUTPUT_UNSUPPORTED` 及 `outcome: "not-started"` 結束；它們不會在執行完操作後才對輸出格式報錯。這同樣適用於 `OMNITRON_OUTPUT=json`、巢狀指令與別名。

若宣告支援 JSON 的指令在未回傳結果的情況下結束，則會回報 `JSON_OUTPUT_CONTRACT_VIOLATION` 與 `outcome: "unknown"`。其操作可能已完成：請在重試前先檢查狀態。有限輸出指令會在結束前驗證其輸出並清空 stdout 與 stderr 緩衝區，因此大型日誌匯出在透過管線（pipe）傳遞給其他處理程序時仍能保持完整。請同時檢查 JSON 結果與結束狀態碼。

## 指令索引 {#command-index}

| 群組 | 指令 |
| --- | --- |
| **背景服務生命週期** | `up`, `down`, `ping`, `kill` |
| **後端安裝與替換** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **控制器建置** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **發行版本准許（Admission）** | `stack check-release <project> <stack> <id>` |
| **開發 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **專案** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **拓撲** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **堆疊** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **應用程式生命週期** | `start`, `stop`, `restart`, `reload` |
| **資訊** | `list` (別名 `ls`), `status`, `config`, `init` |
| **監控** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **擴展** | `scale` |
| **診斷** | `doctor`, `inspect`, `exec`, `env` |
| **資料庫結構** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **遠端** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **叢集艦隊（Fleet）** | `fleet status`, `fleet health`, `fleet metrics`, [Linux 系統傳遞](./cluster.md#linux-system-delivery), [閘道器預備](./releases.md#prepare-gateway) |
| **叢集** | `cluster status`, `cluster step-down` |
| **機密（Secrets）** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **部署** | `deploy app`, `deploy build`, `rollback` |
| **基礎設施** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **管線（Pipelines）** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **備份** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **節點** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **存取控制** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Web 應用程式** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知識庫** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓撲工作區 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 會在不啟動應用程式的情況下，明確將啟動相依性宣告擷取至私人 SQLite。此指令需要管理員權限，會使用受限的獨立讀取處理程序，並回傳個別應用程式的失敗訊息，同時保留上次成功的中繼資料。檢視者仍可讀取圖表資料。請在重新建置應用程式或相依項目後執行重新整理；並使用 `project topology` 或 `topology show` 檢視來源與擷取時間及涵蓋率警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 可讀取獨立擁有之本機堆疊中已準備候選版本的宣告。管理員可在前一個發行版本仍在執行時進行擷取。請參閱[本機發行版本準備](./releases.md#pin-a-local-stack)。

`omnitron topology show <project> <stack>` 會讀取已設定、預期與實際觀測到的配置。`export` 會寫出可攜式 JSON；`draft <project> <stack> <file>` 會儲存受修訂保護的草稿；`plan` 會驗證該草稿；`apply <project> <stack> <plan-id>` 則會接受該目標配置。接受計畫不會變更可執行設定或執行遷移。請參閱[拓撲審查、權限與限制](./topology.md)。

## 資料庫遷移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 預設使用 `omnitron.migrations.ts`。`--config` 用於選擇設定檔；`--daemon` 則明確選擇背景服務資料庫。`up --dry-run` 可預覽結果，`up --to NAME` 可選擇前綴範圍，而 `down --steps N` 則可回滾後綴步驟。當完整性未知或不符時，`verify` 會以結束碼 2 結束。直接執行 `up` 與 `down` 需要獨立安裝（standalone installation）。若要對叢集控制器進行資料庫結構變更，請使用經過審查的後端結構工作流程。請參閱[遷移設定與復原](./migrations.md)。

## 後端替換 {#backend-replacement}

`backend status --json` 會回報執行中的背景程式是否支援常駐執行。`backend upgrade <sealed-dist> --check` 會驗證候選版本與回滾成品。未指定 `--check` 時，該指令只會替換處於常駐模式的後端。`backend abort <checkpoint>` 會在汰換前取消準備作業；`backend recover <checkpoint>` 會拒絕搶佔無關的執行中後端，但當啟動選擇發佈遭到中斷時，它可以協調並接續已驗證的後繼版本。

`omnitron backend install <sealed-runtime>` 會將已驗證的釋出版本複製到永久儲存空間，但不會立即啟用。`omnitron backend installation --json` 會回報目前的啟動選擇與尚未完成的啟用狀態。`omnitron backend select <sha256>` 僅能在後端與執行擁有者都已停止時，選擇已安裝的釋出版本。執行中的安裝環境則需使用 `backend upgrade`；它會在就緒後提交選擇並保留回滾版本。穩定的啟動器路徑為 `$OMNITRON_HOME/runtime/bin/omnitron`。

啟動器會跟隨所選的 CLI，同時保留獨立的管理啟動引導（bootstrap）以供復原使用。如果先前的更新使啟動器仍停留在較舊的釋出版本，請使用目前的 CLI 執行 `omnitron backend launcher --json`。此指令會驗證已選取且已安裝的執行時期，並在安裝鎖的保護下以原子方式更新啟動器。它不會選取不同的後端，也不會重新啟動服務或應用程式，且若存在未完成的啟用作業將會拒絕執行。一般的說明（help）與版本查詢呼叫只會讀取私有的選擇紀錄，而不會重複執行完整的後端成品准入檢查；但後端啟動與轉換仍會驗證完整的密封執行時期。

在排程重新啟動擁有者之前，請先安裝候選版本，然後針對該執行個體執行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check
```

執行結果會識別目前與擬議的釋出版本以及遷移範圍。您可以在應用程式保持上線時執行這項檢查。實際選取時，會在後端與擁有者停止後，於安裝鎖的保護下重複執行這些檢查。停用叢集協調的獨立受監管工作節點，會比較兩個釋出版本中完整的 SQLite 遷移登錄檔。控制器、已納管的工作節點，以及沒有明確受管角色的安裝環境，則會同時比較兩個登錄檔。工作節點遷移若有變更，則需要另行執行資料轉換。冷選擇檢查通過並不代表與執行中的擁有者相容；請使用 `backend upgrade --check` 來進行該項判斷。

熱後端審查要求控制器與守護程式具備 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 會回報經審查的控制器、設定摘要以及確切的備份嘗試。套用時僅能透過其日誌修訂版本來取消這些由其擁有的嘗試。候選版本在汰換前仍會驗證凍結的檢查點；審查本身不會發佈復原憑證。未知的結果與新的備份嘗試會阻擋轉換。獨立執行的升級會在該指令中取得全新的准入許可；單獨執行的 `--check` 僅為檢查，並非永久性的核准。Fleet 與 local-sync 計畫則會在多次呼叫之間保留其經審查的授權。

針對支援的獨立服務，`omnitron backend guardian prepare <sealed-runtime>` 會記錄一份私有的轉換計畫。`omnitron backend guardian apply <plan>` 會套用或恢復該計畫，同時保留執行擁有者與應用程式程序。現有的後端釋出版本會在已更新的守護程式下還原運行。

`omnitron backend schema prepare <sealed-runtime>` 會讀取主資料庫，並為經明確審查的相容新增項目儲存計畫。`omnitron backend schema apply <plan>` 會在共享遷移鎖的保護下套用或恢復該計畫。在回滾之後，`prepare <sealed-runtime> --from-plan <applied-plan>` 會將同一份已套用的擴充綁定至修正後的候選版本，並檢查原始執行時期與確切的資料庫歷史紀錄。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 在這兩個密封釋出版本之間進行升級或回滾時，必須使用該確切的已套用計畫。舊版橋接、已變更的定義、外部資料庫以及本機節點結構描述轉換皆會遭到拒絕。

**自 Omnitron 0.4.13 起：**`backend select <installed-sha256> --schema-plan <applied-plan>` 允許在已套用主資料庫擴充之後進行冷選擇。它會檢查私有的已發佈回執、原始密封釋出版本、實際資料庫與完整的遷移歷史紀錄。較新的候選版本必須具備與計畫目標完全相同的主資料庫及節點遷移樹。此指令僅檢查資料庫；它既不會套用遷移，也不會核准新的擴充。實際選取仍需要後端與擁有者處於停止狀態。`--check` 同時會執行一般的基礎設施審查，且若仍有其他尚未解決的操作，可能會拒絕執行。

請使用候選版本的 CLI 來執行 `backend upgrade --check`。它會在排空或委派之前檢查擁有者所宣告的生命週期合約；不相容的擁有者需要進行有計畫的擁有者轉換。當後端回報相關資訊時，`backend status --json` 會包含 `execution.ownerCapabilities`。

### 在執行擁有者崩潰後復原 {#recover-after-an-execution-owner-crash}

異常的擁有者結束可能會使應用程式程序繼續存活。新的擁有者無法接管它們的原生程序控制代碼，而且一般啟動流程會拒絕同一次開機中的異常結束回執。請在停止尚存的應用程式之前，保留崩潰證據並準備節點專屬的排空與回滾計畫。

在配備 launchd 的 macOS 或配備 systemd 系統服務的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 會密封一份私有的復原計畫。請以逗號分隔的清單提供每一個已記錄的崩潰前應用程式、工作節點與子孫程序 PID，包含非 Node 程序。該計畫會綁定程序生命週期、主機開機狀態、已設定的服務、控制器日誌以及異常擁有者回執。Linux 還會記錄已設定的 cgroups；macOS 則會記錄 launchd 網域、原生開機工作階段、觀測到的子孫程序及其保留的程序群組。此指令只會寫入私有的計畫與密封紀錄；它不會開啟 SQLite、停止服務或向應用程式發送訊號。已變更或未經密封的舊版計畫需要重新準備。

在完成另行核准的排空作業後，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 會要求舊的擁有者身分皆已終止、兩項已設定的服務均已停止、觀測到的擁有權群組為空、所有已記錄的生命週期皆已消失，且核心中不存在執行 socket。若觀測結果未知或不完整，或設定、日誌、開機工作階段或計畫有所變更，則會拒絕復原。唯有經證實為陳舊過期的擁有者 socket 才可移除。原始的異常結束回執會被封存；絕不會將其修改為宣稱正常關機。

在 macOS 上，此項證明涵蓋所提供的身分、觀測到的子孫程序以及保留的程序群組。一般的 launchd 使用者沒有相當於 cgroup 的隔離機制：若是先前從未在該群組中被記錄且已脫離並變更父程序的程序，便無法被可靠地探索到。請將獨立記錄的子孫程序納入其中並稽核排空過程；切勿將空的程序名稱搜尋結果視為證據。原生的 `ps`、`launchctl`、`sysctl` 與 `lsof` 觀測必須全數成功。

macOS 開機圍欄使用 `kern.bootsessionuuid`，並與程序生命週期檢查共用該識別碼。歷史的 `kern.boottime` 文字在同一個核心持續執行期間可能會發生漂移；時間戳記的變化絕不足以證明發生過重新開機。即使文字不同，未正常結束的舊版回執仍需進行明確的協調處理。新的計畫會綁定目前的 UUID，同時保留完整的原始回執及其雜湊值。基於開機時間文字的舊計畫必須重新準備。真正正常結束的舊版回執仍符合正常啟動的資格。當舊版或格式錯誤的日誌寫入者身分的 PID 仍存活時，其狀態將維持未確認；診斷資訊會說明此不確定性，且只有在確立其原生程序已終止後，復原程序才會繼續進行。

相容的替換擁有者在啟動應用程式之前，會在核心鎖的保護下消耗該確認紀錄一次。Linux 使用 `flock`；macOS 則使用其原生的 `lockf`。輔助程式結束後，Node 會保留該已鎖定的檔案描述子；程序終止時會釋放該鎖，而無需刪除鎖定檔案或信任陳舊的 PID。當最終確認發佈失敗時，持久化的消耗紀錄也能防止重播。這些私有紀錄可防止意外的競爭條件與中斷的復原；它們並非用來防範具有相同檔案系統 UID 的其他程序之驗證憑證。

失敗的啟動需要一份新的計畫以及新的原生證據。若舊版執行時期未具備此復原合約，則只有在替換版本完成真正正常的關機之後，才能還原至該舊版。切勿在再次發生擁有者崩潰後承諾無條件回滾至舊版二進位檔。系統尚未實作自動接管孤兒程序的功能。

請參閱[需求、首次轉換與復原](./backend-handoff.md)。

## 本機執行時期更新 {#local-runtime-updates}

`omnitron runtime` 負責原生產物驗證。`omnitron runtime update`
則負責本機監督服務、Console 以及已記錄堆疊之經過審閱的轉換作業。

| 指令 | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不執行候選版本的情況下，驗證已封裝的檔案、連結、可執行位元與主機相容性 |
| `omnitron runtime update prepare <runtime>` | 安裝已驗證的候選版本，並記錄目前的安裝、堆疊選擇、基礎設施與復原計畫 |
| `omnitron runtime update apply <digest>` | 重新檢查並套用該確切的 SHA-256 計畫一次 |
| `omnitron runtime update status [digest]` | 離線讀取持久收據。提供摘要值時亦會檢查已安裝的候選版本。 |
| `omnitron runtime update reconcile <digest>` | 在不停止、啟動或重播作業的情況下，接受已完整觀測到正在提供服務的候選版本 |
| `omnitron runtime update recover <digest>` | 在關閉前釋放中斷的准入，或在處理程序轉換後還原並檢視先前的安裝 |

若要在本機更新期間查看進度，請執行 `omnitron runtime update status`。
代理程式可使用 `omnitron --json runtime update status --journal`
即使在常駐程式已停止或候選版本無法使用時，也能讀取收據。
`receipt.phaseEnteredAt` 會記錄更新程式首次進入每個階段的時間。
若要取得已驗證的可執行檔路徑，請請求 `omnitron --json runtime update status <digest>`。

從乾淨的 Omnitron 簽出目錄執行 Xec 以準備更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在套用前，請檢視傳回的範圍、就緒條件與復原限制。
`pnpm exec xec update local-sync --review <digest>` 會執行轉換，
並可能重新啟動列出的應用程式。收到中斷的回應後，請檢視
`pnpm exec xec update local-sync --status`；切勿重複執行不確定的作業。
若候選版本已提供經過審閱的狀態服務，請使用
`pnpm exec xec update local-sync --review <digest> --reconcile`。
還原請使用 `pnpm exec xec update local-sync --review <digest> --rollback`。
快取目錄必須僅限目前使用者私人存取。Xec 會重複使用相同提交與
原生 Node 建置來源的已驗證執行時期；變更過的簽出目錄則需要重新準備。
在開發簽出目錄中，它也會探索符合該確切提交、平台、架構與 Node 版本的
已完成本機發行建置。位元組會在使用前於本機進行驗證，無需另行建置、
複製封存檔或發出 CI 請求。無效的所選產物會導致驗證失敗，而不會靜默退回
其他建置。準備作業不會啟用執行時期。

**自 Omnitron 0.4.13 起：**主機準備作業會保留其已驗證目標之處理程序區域的
檔案系統證明。重複使用時會檢查每個項目的識別資訊、權限、擁有權與變更時間，
而不會重新讀取相同的內容。已變更的檔案、連結或清單會使該證明失效；還原舊的
位元組也無法使其恢復有效。新的處理程序或不同的複本會獨立進行驗證。序列化的
路徑與 SHA-256 絕不構成跳過驗證的授權。

封裝作業最多可同時複製四個獨立套件。安裝作業最多可同時排清 16 個一般檔案，
接著在子項目完成後排清目錄。每個階段都會等待其已准入的 I/O 完成後才傳回失敗，
且安裝作業僅在驗證與持久性皆成功後才會發布。這些上限可減少循序作業量，同時不
改變備份、即時狀態或回滾准入機制。

在包含 `1ffcb13c` 的 Omnitron 儲存庫建置中，`local-stage` 會在封裝的執行時期
安裝完成後立即傳回安裝收據。`local-sync` 則會傳回已準備好的計畫以供審閱。
另有獨立的處理程序負責回收暫存建置目錄。檢視清理狀態時請維持使用相同的
`OMNITRON_DEV_CACHE`。

執行 `pnpm exec xec update local-cleanup --status` 可查看每個已註冊的工作區、
其上次移除嘗試及任何錯誤。中斷後，請執行 `pnpm exec xec update local-cleanup`
以繼續。背景工作會在移除前檢查目錄的識別資訊與建置鎖定。在整個清理過程中，
已安裝的執行時期與更新收據仍可正常使用。

就執行中的工作而言，準備作業屬於唯讀操作。其計畫會明確列出套用更新時可取消之
由本機擁有的確切備份嘗試。還原作業、未知結果以及未確認由本機擁有的作業仍會
阻擋准入；它們絕不會被視為成功取消。

在最終驗證完成前，已準備應用程式的健康狀態會持續作為驗收下限。執行 `apply`
時，若健康狀態惡化，系統會在准入或處理程序變更前予以拒絕；經過審閱的計畫不會
被較弱的基準線取代。僅有健康狀態改善時才會保留摘要值。其他變更（包含應用程式
世代、設定、角色與基礎設施）仍須通過現有檢查。這並不代表工作程式輪替會與較早
的計畫相容。請參閱[實作與啟用邊界](./backend-handoff.md#choose-the-update-mechanism)。

私密重新啟動快照會保留其完整的完整性摘要。比較其重新啟動意圖時，僅會排除專案
的 `loadedAt` 時間戳記，因此重新載入相同的定義不會使計畫失效。設定、啟動順序、
環境、發行版本選擇以及擁有者/清冊識別資訊仍會維持繫結。

最終驗收會在單一 15 分鐘的期限內觀測角色、應用程式、健康狀態、原始碼監看、
保留的啟動定義、Console 與原生容器。明確處於擱置中的啟動或就緒觀測可在該
時間預算內完成穩定。變更的意圖或外部擁有權會立即遭到拒絕。讀取遺失或觀測逾時
會記錄 `recovery-required`，而不會自動淘汰可能健康的候選版本。請檢視收據並
協調完整的服務狀態，或請求復原；這兩種操作都不會重複執行不確定的啟動。

使用 `af43c7e3` 建置的 CLI 會在 `details.timeoutMs` 中回報已逾時的時間預算。
當子系統提供擱置中的觀測結果時，`details.lastObservation` 會識別其階段、原因
及任何回報的 PID。離線檢視更新時，相同的原因也會出現在 `receipt.error` 中。
`console` 觀測可識別擱置中的 Console 發布。`applications` 觀測則可指出
正在等待新處理程序世代的應用程式。

套用經過審閱的摘要值時，首先會記錄 `draining`。在包含 `d52ccdde` 的建置中，
具有 `consolePublication` 的計畫會在目前的 Console 與應用程式仍提供服務時
配置新的 nginx 容器。其原生 ID、連接埠、設定與掛載的建置必須符合計畫。收據會
在 `consoleAllocation.target` 中記錄配置開始與完成的時間。一旦舊的 Console
釋放其位址，控制器便會啟動該同一容器，並透過 HTTP 讀取其建置戳記。遺失的
Docker 回覆會依據已記錄的 ID 進行協調。

在執行 `d52ccdde` 的 macOS 執行個體上，launchd 可能已結束停止服務，而其原本的
nginx 容器仍佔用 Console 名稱與連接埠。在這種情況下，更新會回報
`The canonical Console belongs to another allocation` 並暫緩啟動應用程式。
此建置上相同的錯誤亦可能阻擋復原。在排程由操作人員協助的復原前，請先檢視
`plan.consolePublication.containerId` 中的原始 ID、配置收據以及透過 HTTP
提供服務的建置版本。在確立服務識別身分前，請保留現有容器及其設定。

使用 `d1068168` 建置的協調器會在受監督的關閉後，驗證哪個容器持有公開名稱。
它會在啟動所選控制器前，依據完整 Docker ID 釋放經過審閱的前代容器。若 Docker
遺失回覆，復原作業會使用相同的淘汰收據觀測該 ID。若公開名稱被不同的容器佔用，
則會阻擋該作業。重新檢查就緒的配置時，會保留其首次就緒的時間。

准入時，控制器會暫停新的備份，並可取消計畫中列出的未完成嘗試。已經完成的嘗試
只會進行觀測，而不會重播。接著，控制器在停止任何處理程序前，需要一份全新的
復原憑證與未變更的重新啟動意圖。新的備份嘗試或變更的活躍修訂版需要重新審閱。
提供服務的控制器會為此准入合約宣告 `runtimeRestartAdmissionProtocol: 1`。

此暫停狀態在後端替換期間仍然有效：新的控制器在還原排程與准入備份效果前，會讀取
同一份原生更新收據。在持久化 `accepted`、`rolled-back` 或 `aborted` 後，
即使 CLI 回應遺失，已儲存的排程仍會恢復執行。在維持暫停期間，單一作用域的
觀測程式會在一秒後重新檢查收據。它絕不會清除未知的備份宣告，也不會改寫操作人員
的排程。`omnitron backup schedules` 會回報該暫停狀態；若證據遺失或無效，其
JSON `admission` 欄位會包含更新摘要/階段或 `unconfirmed` 原因。

若准入在關閉前失敗，更新會釋放自身的暫停狀態並記錄 `aborted`；應用程式會繼續
執行，而不會進行回滾重新啟動。若釋放確認遺失，收據中會保留 `draining`。復原
該階段僅會釋放同一計畫的准入，而不會停止或還原應用程式。
`omnitron backend status` 會持續回報所有活動與復原阻擋因素。

回滾後端也必須支援經過審閱的堆疊啟動，除非每個堆疊都已具備完全相符且已儲存的
基礎設施保留審閱。安裝新的候選版本並不會將此能力新增至先前的執行時期。對於
較舊的安裝，請先使用
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`
檢查僅限後端的轉換。在該轉換經過審閱並啟用後，再次準備 `local-sync`。
僅限後端的步驟會保留擁有者與應用程式；後續的本機計畫則會涵蓋它們的重新啟動，
並保留升級後的後端以供擁有者回滾使用。其範圍與復原合約請參閱[後端交接](./backend-handoff.md)。

程式化驗證器會從 `@omnitron-dev/omnitron/runtime-artifact` 匯入
`verifyRuntimeArtifact` 或 `inspectRuntimeArtifact`。後者會為已驗證的
檔案系統快照傳回 `assertUnchanged()` 檢查。已變更的快照會使證明失效；
它並非執行或啟用的持久性授權。

## 追蹤部署 {#trace-a-deployment}

開啟 **專案 → 部署（Projects → Deployments）** 並選取目標堆疊。將發行版 ID 與接收端與你正在追蹤的操作進行比對。傳輸完成僅代表已送達。在關閉視窗前，請檢查每個世代（generation）的啟動狀態與健康狀況。

| 階段 | 命令與佐證 |
| --- | --- |
| 建置 | `omnitron release plan-build <project> <stack>` 會為選定的發行者以及固定的專案與框架 commit 寫入 Pipeline 定義。請在儲存前檢視其輸出檔案。 |
| 檢查 | `omnitron pipeline show <id>` 會讀取已儲存的定義，包括環境變數值。請妥善保管輸出內容勿外洩。若要檢視執行狀態，請使用 `omnitron pipeline status <runId>`。 |
| 驗證復原複本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 會驗證已註冊節點上處於停止狀態的 PostgreSQL 與 MinIO 複本。 |
| 演練遷移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 會使用該實體還原驗證執行。接著，`omnitron stack rehearse-migrations <project> <stack> <release>` 會在該私有複本上執行經過審查的應用程式登錄（app registry）。 |
| 測試寫入後的回退復原 | `omnitron stack plan-recovery <project> <stack> <release>` 會產生一個繫結至回退發行版、探測 commit 與 QA 節點的定義。其 QA 步驟會以固定的驗證程式與輸入執行 `omnitron pipeline qualify-recovery`。 |
| 檢查准入資格 | `omnitron stack check-release <project> <stack> <release>` 會回報目標環境是否接受此發行版。請在停止任何服務前先檢視其中的阻礙項目。 |

### 復原遺失的回覆 {#recover-a-lost-reply}

首先請使用 `omnitron pipeline reconcile <runId>` 檢查原始執行記錄。對帳程序會讀取收據。僅憑遺失回覆本身，無法判斷接收端是否已經執行操作。

- 針對選定的發行版，請使用 `omnitron stack confirm-start <project> <stack>` **確認執行中的世代**。請提供原始的 `--release`、`--manifest` 摘要與 `--node-id`。這會檢查執行中的應用程式，而不會啟動另一個複本。
- 針對完全停止操作，請使用 `omnitron stack confirm-stop <project> <stack>` **確認原始操作**。請將 `--operation`、`--source-node` 與 `--source-host` 與已審查的停止操作進行比對。
- 針對中斷的本機更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 會預覽因前置條件失敗而被跳過的應用程式。請在提供 `--review` 之前先驗證建議的清單。

### 檢查中斷的安裝 {#inspect-an-interrupted-installation}

針對中斷的被動階段，請搭配具備資格的檢查者使用 `omnitron fleet rollout inspect-stage-fence <node>`。對應的 Linux 管理員命令為 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本機對應命令 `omnitron service recover-stage-fence` 之前，請保留觀察記錄並驗證主機與重新開機佐證。

`omnitron service recover-installation` 會檢視已停止運作的安裝程式及其租約。僅在已登錄的執行個體上淘汰經過審查的租約。內部的 `omnitron fleet retain-bundles` 步驟屬於受管理的工作流程。請將其收據與該次執行記錄一併保存。

## 常駐程式生命週期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在背景啟動常駐程式。會自動偵測目前工作目錄或任何上層目錄中的 `omnitron.config.ts`。

| 選項 | 效果 |
| --- | --- |
| `-c, --config <path>` | 明確指定 `omnitron.config.ts` 的路徑 |
| `-p, --project <name>` | 初始專案名稱（預設：從目前工作目錄自動偵測） |
| `-f, --foreground` | 將常駐程式附掛至終端機或監管程式執行 |
| `--no-infra` | 略過 Docker 基礎設施佈建 |
| `--no-watch` | 在整個常駐程式範圍內停用檔案監看 |
| `--master` | 首次執行：設定為叢集中的主節點 |
| `--slave [host:port]` | 首次執行：設定為從屬節點；可選填主節點位址 |
| `--webapp` / `--no-webapp` | 切換是否自動啟動 Console UI |

前景啟動會將控制權交給常駐程式生命週期，而非 CLI 結束處理常式。該處理程序在初始化後會繼續提供 RPC 服務；其關閉作業由 Titan 負責處理。若常駐程式已在執行中，再次執行 `up --foreground` 會回報該狀態並直接返回，不會啟動第二個控制器。

### `omnitron down` {#omnitron-down}

停止常駐程式——優雅地停止所有專案、堆疊與基礎設施容器。

### `omnitron release preflight` {#omnitron-release-preflight}

檢查工具可用性、已設定的建置器容量、執行中與佇列中的工作，以及共享存放區發布的支援狀況。在 pipeline 中請使用 `--json`。

### `omnitron release builds` {#omnitron-release-builds}

列出控制器工作，可選擇性地限定為單一專案。在代理程式或 CI 用戶端中請使用 `--json`。

### `omnitron release job` {#omnitron-release-job}

依 ID 讀取單一工作。使用 `--follow` 可持續觀察各階段直到工作穩定完成。

### `omnitron release stop-build` {#omnitron-release-stop-build}

取消指定的佇列中或執行中工作。其他專案仍會保留其執行槽位。

### `omnitron stack check-release` {#omnitron-stack-check-release}

檢查指定專案、堆疊與發行版 ID 的准入資格。此命令使用與 Console 部署對話框相同的唯讀方法。若遭到拒絕，結束狀態碼將為非零值。

### `omnitron ping` {#omnitron-ping}

探測常駐程式是否仍在運作。結束代碼 `0` 表示正常運作中，非零值表示已停止。

### `omnitron kill` {#omnitron-kill}

強制終止常駐程式處理程序。僅在 `down` 無回應時使用。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向作業系統註冊平台的處理程序。在常駐模式下，擁有者會維持應用程式執行，而獨立的守護者會監管後端。在耦合模式下，常駐程式同時擁有應用程式處理程序，因此其故障可能會中斷應用程式。作業系統監管與應用程式監管各自承擔獨立的職責。

| 命令 | 效果 |
| --- | --- |
| `omnitron service install` | 註冊作業系統監管；常駐模式要求後端與擁有者皆處於停止狀態 |
| `omnitron service install --prepare` | 在不停止處理程序的情況下，準備獨立的擁有者/後端服務定義 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 獨立於所選守護者/後端之外，另行準備一個已安裝的擁有者版本 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 專用的 Linux 服務帳戶會發布其經過檢查的監管記錄，並保留前一筆記錄。 |
| `omnitron service system-pair <action>` | 主機管理員檢視、安裝或啟動專用的 systemd 配對服務。安裝與啟動皆需要完全相符的審查結果。 |
| `omnitron service uninstall` | 停止受監管的常駐程式並移除該服務 |
| `omnitron service status` | 作業系統是否正在進行監管，以及其回報的狀態 |

準備步驟預設會將兩個角色都指向所選的封裝執行時期。`--owner-runtime` 則會透過完整的 SHA-256 雜湊值，選取另一個已安裝且經過驗證的擁有者。其原生執行檔與宣告的功能必須滿足所選後端的要求。在完成經過審查的關閉程序後，請使用相同的擁有者雜湊值、所選後端雜湊值與服務範圍進行安裝。在停止狀態下可重複執行 `service install --prepare` 以檢視不同的已安裝角色。已儲存的計畫必須仍屬於相同的執行個體、執行目錄、範圍與原生服務；其經過驗證的私有環境會被精確保留，包括目前 shell 中不存在的密鑰。無效的已儲存記錄將會拒絕準備作業。安裝程序會在執行時期操作鎖定下維持嚴格的角色比對，並要求處理程序已停止且原生服務處於靜止狀態；僅憑缺少 PID 並不足以認定已停止。安裝程序不會自動停止服務、選擇備援版本或升級舊擁有者的功能。僅更新後端時請使用 `backend upgrade` 並保留目前的擁有者。

| 平台 | 寫入內容 |
| --- | --- |
| macOS | 位於 `~/Library/LaunchAgents/dev.omnitron.daemon.plist` 的 LaunchAgent |
| Linux | 位於 `~/.config/systemd/user/omnitron-daemon.service` 的 systemd 使用者單元 |

**僅在當機時重新啟動**，因此 `up` 與 `down` 仍維持其原本的語意。優雅執行的 `omnitron down` 會以狀態碼 0 結束並保持停止狀態；若是發生當機或收到 `SIGKILL` 而異常結束，則會被重新啟動（在 launchd 上為 `KeepAlive={SuccessfulExit:false}`，在 systemd 上為 `Restart=on-failure`）。安裝服務並不會讓 `down` 失去作用。

在耦合模式下，監管程式執行的與 `omnitron up` 所分岔（fork）的為同一個 `daemon-entry.js`——單一常駐程式程式碼路徑搭配兩種啟動器——且該進入點持有單一執行個體 PID 防護機制，因此兩者絕不可能同時繫結。

## 開發 SDK {#development-sdk}

從 Omnitron 0.4.9 開始，啟動或重新啟動原始碼應用程式時，會在啟動前重新整理其現有的 esbuild context。即使應用程式原始碼檔案未曾變更，修復後的套件安裝也會重新解析。CLI 與 RPC 只會對已確認上線的應用程式回報成功；在重試之前，請先檢查失敗或進行中的啟動。

| 指令 | 結果 |
| --- | --- |
| `omnitron sdk init` | 準備取用端工作區 pnpm hook 與發佈鎖定檔 |
| `omnitron sdk dev [checkout]` | 選取本機 SDK 並進行監看；`--stack <name>` 可啟用受監看本機應用程式的重新整理 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 建置 SDK、在經過檢視的基礎架構上啟動已停止的本機工作樹並持續監看。加上 `--no-watch` 可只執行單次。 |
| `omnitron sdk status [--stack <name>]` | 驗證匯入並顯示使用中的來源。針對堆疊，將其 SDK 輸出與目前的擁有者世代與已記錄的重新整理收據進行比對。支援全域 `--json`。 |
| `omnitron sdk prepare [checkout] --check` | 確認下一次開發選取是否需要復原快照。省略 `--check` 可在取用端提供服務期間保留該快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 依據擁有者檢查已記錄的 SDK 啟動。省略 `--check` 可確認已認可的啟動。 |
| `omnitron sdk adopt --stack <name> --check` | 在取用端停止的情況下，檢視目前的檔案。`--review <digest>` 會接受經過檢視的狀態，並將先前不確定的嘗試保留在歷史記錄中。 |
| `omnitron sdk registry` | 還原凍結的登錄檔安裝 |
| `omnitron sdk vendored` | 還原已提交的 SDK 封存檔，並驗證其鎖定檔完整性、已安裝檔案與遞移套件 |
| `omnitron sdk recover [--stack <name>]` | 在不重新建置或安裝的情況下，還原保留的 SDK 位元組與相依性繫結 |

每個指令皆接受 `--project-dir <path>`。開發者選取為本機機器專屬。
監看程式會在 `sdk dev` 的前景執行；儲存選取不會建立背景監看程式。請保持該指令執行，或在結束後重新啟動它。

`recover` 需要具備已驗證檔案擁有權且原始碼應用程式已停止的保留轉換狀態。搭配 `--stack` 時，也會檢查指定的本機堆疊。它會拒絕覆寫無關的編輯，或在中斷的建置或安裝之前未記錄擁有權的輸出。復原僅會還原位元組與繫結；不會重新啟動應用程式或驗證其就緒狀態。在恢復作業前，請先檢查 `sdk status` 與經過檢視的堆疊狀態。

從 Omnitron 0.4.9 開始，`sdk status` 也會驗證目前的 Turbo 建置輸入、原生 Node 產生器與輸出摘要。只有在它們與已儲存的建置檢查點相符時，才會回報為最新建置。變更過的原始碼或相依性、未完成的建置或較舊的檢查點，都需要透過 `sdk dev` 重新建置；檢查作業絕不會安裝、建置或重新啟動應用程式。

SDK 監看使用 Xec Loader 進行檔案系統觀察。從 Omnitron 0.4.9 開始，受監看的目錄與共用檔案會遵循 Turbo 任務圖；由 Turbo 輸入決定變更是否需要建置。請在 Turbo 中宣告建置輸入，包含產生器與共用組態。不支援或無邊界的監看根目錄會產生明確錯誤。系統會偵測原子性儲存、合併變更，並在建置完成後處理建置期間所做的編輯。產生的輸出與已安裝的相依性不會觸發重新建置迴圈。取消作業會關閉監看程式，並等待進行中的建置完成穩定。
請參閱[本機 SDK 開發與登錄檔部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 專案管理 {#project-management}

*專案*是一個包含多個具名堆疊的儲存庫。只需註冊該儲存庫一次；子目錄組態會將堆疊歸屬於該擁有者。有關組合方式與安全整併，請參閱[專案與堆疊](./projects.md)。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 註冊儲存庫一次 |
| `omnitron project configuration list <project>` | 列出擁有的組態來源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 匯入所有來源堆疊；選用的 `--registration` 可保留較舊的命名空間 |
| `omnitron project configuration detach <project> <name>` | 在不重新啟動應用程式的情況下，將已匯入的來源還原為獨立註冊 |
| `omnitron project topology`（選填專案，`--stack <name>`） | 已設定的相依性與涵蓋範圍警告；支援全域 `--json` |
| `omnitron project list`（別名 `proj list`） | 列出已註冊的專案 |
| `omnitron project remove <name>` | 取消註冊（不會刪除檔案） |
| `omnitron project scan` | 掃描應用程式啟動程序並回報其基礎架構需求 |

別名：`omnitron proj` 的作用與 `omnitron project` 相同。

## 堆疊管理 {#stack-management}

*堆疊*是專案中的具名環境（常見值為：`dev`、`staging`、`prod`）。堆疊會將部署與基礎架構的範圍限定於專案中一部分的應用程式。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（別名 `stacks list`） | 所有專案中的所有堆疊（可使用 `-p, --project` 篩選） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 建立新堆疊（`-t, --type local\|remote\|cluster`，預設為 `local`；`-a, --apps` 為以逗號分隔的名稱或 `all`，預設為 `all`） |
| `omnitron stack delete <project> <stack>` | 移除堆疊 |
| `omnitron stack status <project> <stack>` | 堆疊內各個應用程式的狀態 |
| `omnitron stack progress <project> [stack]` | 每個堆疊、節點與應用程式的最新遠端傳輸觀察結果，包含其操作 ID 與任何發行版本 ID |
| `omnitron stack diagnose <project> <stack>` | 啟動前的唯讀先決條件檢查與規劃變更 |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | 管理員預覽或確認[已保留的容器觀察結果](#revalidate-local)。使應用程式維持原有的停止或執行狀態。 |
| `omnitron stack prepare-release <project> <stack> <release>` | 從已設定的儲存區擷取缺少的發行版本、檢查目標准入資格，並在本機堆疊上暫存封存檔 |
| `omnitron stack start <project> <stack> [--release <id>]` | 啟動堆疊。明確指定的發行版本會成為持久的本機選取，後續啟動將會重複使用它。 |
| `omnitron stack start <project> <stack> --working-tree` | 從已註冊的原始碼啟動已停止的本機堆疊，並清除其發行版本選取。僅限發行版本的堆疊會拒絕此選項。 |
| `omnitron stack resume <project> <stack>` | 在已確認的叢集停止狀態中，於節點上恢復保留的發行版本。部分或未確認的結果會以非零結束碼結束。請在 `--json` 輸出中檢查每個節點。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 檢查每個目標。預設行為會停止應用程式與容器，並保留磁碟區。加上 `--keep-infrastructure` 可在停止應用程式的同時保留容器與擁有權。執行時請使用相同的模式與摘要。 |
| `omnitron stack runtime <project> <stack>` | 顯示執行時期詳細資訊（容器、連接埠） |

僅限應用程式的維護停止也會停用自動應用程式恢復，並保留已選取的發行版本。後端或擁有者重新啟動時不會再次啟動它；請使用明確的 `stack start`。兩種停止模式共用相同的權限、檢視機制、執行圍欄與個別節點收據。無法確認保留狀態的舊版遠端節點會阻擋準備作業，而不會收到破壞性的後備處理。請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

### 在本機 Docker 重新啟動後 {#revalidate-local}

如果相同的容器再次恢復健康，但其觀察到的世代已變更，管理員可以在執行中的後端上檢視相關證據。這需要一個擁有自身基礎架構的已註冊本機堆疊、保留的配置以及既有的保留啟動核准。

```bash
omnitron --json stack revalidate sample dev
```

比對預覽中的專案、堆疊、容器 ID 與變更。在決定是否確認之前，請先檢查 `data.launch`。

| 變更項目 | `data.launch` | 確認後的效果 |
| --- | --- | --- |
| 核准項目仍然相符 | `unchanged` | 已儲存的啟動核准維持有效。 |
| 僅原生觀察結果不同 | `renew` | Omnitron 會使用該觀察結果續期核准。 |
| 無法根據新證據重現先前的啟動 | `separate-review-required` | 監控系統會收到新的觀察結果。已儲存的啟動保持不變。 |

如果啟動本身需要獨立檢視，請使用 `omnitron stack start sample dev --infrastructure preserve --dry-run` 進行檢查。

若要確認，請將確切的 `data.digest` 傳遞給 `omnitron stack revalidate sample dev --review <digest>`。這會再次檢查容器。替換容器，或是擁有者、組態或連入繫結有所變更，都會阻擋確認。這兩個步驟皆不會啟動應用程式、佈建容器、選取發行版本或執行遷移。

### 以保留的基礎架構重新啟動 {#restart-with-preserved-infrastructure}

對於保留的發行版本，請在執行前檢查保留啟動：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在經過檢視的停止之後，請針對該確切啟動使用回傳的摘要：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留啟動會重新檢查發行版本准入資格與原生基礎架構證據。它會跳過佈建、設定、遷移、靜態檔案上傳與環境佈建；若有不相符的情況則會拒絕啟動。執行時期或已安裝路徑的變更可能會使先前的摘要失效，進而需要重新檢視。

`stack stop --keep-infrastructure` 會持久選取保留原則。普通的啟動或自動啟動無法在未經確認的情況下以協調取代它。明確的 `--infrastructure reconcile` 是一項需單獨檢視的佈建、設定與遷移操作。有關責任邊界，請參閱[基礎架構擁有權](./infrastructure.md#infrastructure-ownership)。

在首次啟動前或變更環境後：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

相同的報告也會顯示於 Console 中的 **Stacks → Diagnose**。JSON 包含 `checkedAt`、`durationMs`、`status`、結構化的 `checks` 以及明確的 `deferred` 涵蓋範圍。結束碼 `0` 表示先決條件檢查通過，可能伴隨規劃的建立或下載作業；`1` 表示發現阻礙項目；`2` 表示證據不完整或請求失敗。先決條件檢查成功並不代表資料庫遷移或應用程式啟動獲得保證。此檢查不會執行任何佈建或遷移。

本機 Docker 檢查包含已宣告的容器擁有權、規格變更、健康狀態、映像檔與具名磁碟區可用性、繫結掛載以及主機連接埠衝突。遠端目標主機檢查仍會明確標示為不完整；`infra inspect` 與 `node check` 可提供互補證據。專案組態是指背景服務已載入的組態；編輯專案組態檔後請重新載入。

### 將已停止的堆疊移至經過檢視的節點 {#move-a-stopped-stack}

| 指令 | 確立內容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在符合資格的建置機器上擷取可攜式部署宣告。 |
| `omnitron stack review-host-bindings <project> <stack>` | 讀取發行版本與接收端的公開主機組態及單元摘要。 |
| `omnitron host-config attest <profile>` 與 `omnitron host-config receive <ticket>` | 證明已安裝的私人組態，並授權在 Linux 接收端上進行短期被動安裝。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收端的票證安裝經過檢視的主機組態。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用從標準輸入讀取的加鹽指紋，比對錢包檢查已發出的 Monero 主網子地址。 |
| `omnitron stack select-placement <project> <stack>` | 檢視已停止堆疊的發行版本與接收端。將回傳的摘要傳遞給 `--review` 即可記錄該配置位置。 |

配置位置決策會識別目標位置。啟動後請驗證執行時期健康狀態與應用程式資料。[發行版本生命週期](./releases.md)

## 應用程式生命週期 {#app-lifecycle}

`omnitron watch` 用於控制單一應用程式的原始碼監看。使用 `omnitron watch status <app>` 檢視其註冊狀態，使用 `omnitron watch suspend <app>` 在處理程序執行期間暫停監看，並使用 `omnitron watch resume <app> <receipt>` 還原該註冊狀態以監聽後續變更。

這些指令接受一個 `[app]` 引數。若未指定應用程式，則會對**所有**受管理的應用程式執行操作。

在 0.4.9 版本中，`start`、`stop` 與 `restart` 使用純文字輸出。它們會在開始執行動作前拒絕 `--json` 與 `OMNITRON_OUTPUT=json`。若要取得操作後應用程式狀態的結構化觀測結果，請使用 `omnitron list --json`。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron start [app]` | 透過執行中的常駐程式啟動指定名稱的應用程式。全域啟動也可同時啟動已停止的常駐程式。 |
| `omnitron stop [app] [-f]` | 停止所選的應用程式。傳入 `--force` 可要求強制停止。 |
| `omnitron restart [app]` | 停止並重新啟動 |
| `omnitron reload [app]` | 逐一重新載入受監督的指定應用程式子處理程序。傳統應用程式會進行重新啟動。目前的批次指令會觸發完整重新啟動。 |

請使用完整的應用程式名稱（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`）將請求限制在單一處理程序群組。既有的應用程式會使用其已註冊的啟動定義，在專案重新載入後亦同。若兩個堆疊共用了同一個簡稱，操作人員必須選用完整名稱。當缺少已註冊的控制代碼時，`start` 與 `restart` 會接受來自其對應專案與堆疊的宣告。若指定名稱的啟動指令無法連線至常駐程式，則會回傳錯誤並結束。使用 `omnitron up` 啟動常駐程式時，也可同時啟動其設定的堆疊。使用 `omnitron stop all` 可針對所有受管理的應用程式執行停止。這些操作皆需要常駐程式處於可回應狀態。`start` 與 `stop` 在連線失敗時會以非零結束碼回報。在 0.4.9 版本中，`restart` 在回報常駐程式無法使用後仍可能回傳結束碼 0；請確認實際觀測到的應用程式狀態，而非僅依賴該結束碼。若在傳送請求後連線中斷，請先執行 `omnitron list` 檢視狀態再重試。若要明確關閉常駐程式，請使用 `omnitron down`。

指定名稱的 `stop` 僅控制目前的處理程序群組；它**不會**在已啟用的堆疊中永久排除該應用程式。後續的堆疊啟動或開機復原仍可能再次啟動該應用程式。請勿將成功的停止回條視為連接埠或工作負載身分會持續保留給替代服務的保證。`stack stop` 會為**整個堆疊**記錄持久性意圖；它無法作為在同層級應用程式保持運作時單獨排除某個應用程式的替代方案。[作用域擁有者合約](./backend-handoff.md#owner-compatibility)提供了底層的隔離機制，但公開的單一應用程式生命週期介面尚未開放該項保證。

## 資訊查詢 {#information}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron list`（別名 `ls`） | 每個應用程式顯示一列，接著每個拓撲處理程序各顯示一列 |
| `omnitron status` | 常駐程式全域概覽（應用程式、執行時間、Leader、基礎設施） |
| `omnitron config [--json]` | 印出解析後的生態系統設定 |
| `omnitron init [--force]` | 在目前目錄寫入起始範本。覆寫現有設定需要確認或明確指定 `--force`。 |
| `omnitron init --existing --check` | 預覽現有套件或工作區的框架宣告與設定。 |
| `omnitron init --existing` | 寫入用於註冊的空白應用程式與堆疊設定。 |

使用 Ctrl+C 取消覆寫提示會保留現有設定，並以狀態碼 `130` 結束。非互動式覆寫則必須使用 `--force`。自 Omnitron 0.4.15 起，`--automation`、`--database` 與 `--service` 可為新的[專案起始範本](./projects.md#choose-a-project)選取獨立的功能。若為既有的工作區，請參閱[註冊操作指南](./projects.md#bring-an-existing-project)。

**判讀 `omnitron list` 的子列。** 每個縮排的資料列代表該應用程式處理程序拓撲中的一個項目，其中有兩個欄位傳達了單一數字無法表達的資訊。

集區項目（宣告 `instances > 1` 的項目）會執行多個處理程序，而該列僅會印出其中一個 PID，因此它同時會印出即時的 Worker 數量：`transform (worker) ×2`。當該數量偏離拓撲所宣告的數量時，會以黃色顯示為 `×1/2`；`doctor` 也會將相同的偏移回報為診斷結果。

當該列沒有計算重新啟動次數時，`RST` 會顯示 `-` 而非 `0`。監督器會為每個子處理程序保留重新啟動次數，而集區並非監督器的子處理程序，因此對集區列而言，如實呈現即是「未追蹤」。若顯示 `0`，會讓「從未重新啟動」與「未納入計算」看起來毫無差別。

`UPTIME` 是該列所印出 PID 對應處理程序的執行時間，而非整個應用程式的執行時間。在一個已執行一週的應用程式底下，於一小時前重新啟動的子處理程序會顯示為一小時。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

此指令使用與 Console **System** 相同的有界收集器。指定名稱的節點會透過已驗證的網狀網路進行查詢。JSON 輸出包含目標、收集耗時、完整性以及完整快照。若要查看個別收集器的失敗狀況，請檢視 `snapshot.unanswered`。結束碼 1 表示讀數無法取得、已過期、不完整，或主機時鐘超前過多。JSON 中仍會包含所有成功的量測數據。

堆疊啟動也會在 JSON 中揭露其執行結果。`outcome: "confirmed"` 要求堆疊處於執行中狀態、所有回報的應用程式皆已上線，且沒有缺少任何基礎設施或節點。部分回覆會包含受影響的資源並設定結束碼 1。傳輸逾時會使結果處於未確認狀態。在重試請求前，請先檢視堆疊與部署歷史紀錄。

## 監控 {#monitoring}

常駐模式使用獨立的擁有者與後端守護服務。關於事前準備、當機復原、系統範圍與擁有者失效邊界，請參閱[後端替換](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

追蹤即時日誌。省略 `[app]` 可讀取常駐程式自身的日誌。

| 選項 | 效果 |
| ------ | ------ |
| `-f, --follow` | 串流顯示新增的日誌項目 |
| `-n, --lines <N>` | 顯示最後 N 筆項目（預設 `50`） |
| `-l, --level <lvl>` | 設定 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 的最低嚴重性等級。使用 `unknown` 或應用程式自訂等級可進行精確比對。 |
| `-g, --grep <pattern>` | 依據訊息正規表示式篩選 |
| `--file` | 從日誌檔案讀取（常駐程式離線時會自動退回使用此模式） |
| `--node <name-or-id>` | 從單一已註冊的遠端節點讀取複寫紀錄；絕不會退回讀取本機檔案 |

進行正式環境診斷時，請使用完整的應用程式控制代碼：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 會透過註冊表解析節點名稱或唯一 ID 前綴，並使用與 Console 相同的 `OmnitronLogs.streamLogs` 合約。`--node` 與 `--file` 互斥。若要針對本機查詢，請省略 `--node`。JSON 輸出會記錄來源與節點；空的結果並不代表沒有發生過任何請求。

### `omnitron monit` {#omnitron-monit}

即時 TUI 儀表板 — 即時顯示各處理程序 CPU / RSS / 重新啟動次數的終端機應用程式。按 `q` 即可離開。

### `omnitron health [app]` {#omnitron-health-app}

來自 `titan-health` 指標的綜合健康狀態報告。

### `omnitron metrics [app]` {#omnitron-metrics-app}

目前 CPU / 記憶體 / 延遲 / RPC 計數器的快照。

### `omnitron health-check [app]` {#omnitron-health-check-app}

檢查應用程式回報的健康狀態、宣告的就緒狀態（readiness）以及 HTTP/TCP 可用性。存活中的處理程序或 HTTP 200 無法覆蓋失敗的應用程式檢查結果。若未指定應用程式名稱，則會涵蓋所有本機應用程式與已宣告的堆疊基礎設施。

使用 `omnitron --json health-check [app]` 可取得相同的結構化報告。當任何檢查結果為降級或不健康時，人類可讀模式與 JSON 模式皆會以狀態碼 1 結束；JSON 輸出會保留各項個別檢查及其原因。

### `omnitron discover` {#omnitron-discover}

掃描已知主機上的 Docker 與 SSH，尋找尚未納入註冊表的 Omnitron 受管理處理程序。在將現有主機群組遷移納入管理時相當實用。

## 擴展縮放 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

調整執行中 bootstrap 應用程式內單一已宣告處理程序集區的大小。必須指定處理程序名稱；傳統應用程式與單例處理程序無法調整大小。數量必須為正的安全整數（safe integer）。固定集區接受 1 至其設定的 `maxInstances`（若未設定上限，則為宣告的大小）。自動集區會保留其宣告的初始大小作為下限，並使用設定的上限（若省略則為初始大小的四倍）。

此操作會變更執行時期的成員數量，直到下次重新啟動為止。它不會改寫應用程式設定；重新啟動後會還原為宣告的大小，且自動擴展縮放仍維持啟用。執行結果會回報所選集區觀測到的數量。對於代理程式（agent），`omnitron --json scale <app> <count> --process <name>` 會回傳請求內容、觀測結果與 `lifetime: "until-restart"`。若已派送的請求逾時或結果不明，請在重試前先檢視該集區的狀態。

擁有者必須宣告支援 `processPoolResize@1`。較舊版本的擁有者會拒絕此請求，且不會變更應用程式。僅更新後端並不會為執行中的擁有者新增此功能。

## 診斷 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

單次掃描整個安裝環境，回報問題及其識別證據，並提供修復用的指令。

它會直接讀取資料庫而非透過常駐程式，因為即使常駐程式的結構描述遺失，它仍然能正常回應 RPC。

**檢查範圍。**每項檢查結果的 `id` 都會以所屬區域開頭，因此下表與輸出所使用的清單一致：

| 區域 | 檢查項目 |
| ---- | ---------------- |
| `daemon` | 是否回應、回應速度、近期是否重新啟動、是否正在彙總指標 |
| `app` | 受管理的應用程式及其子程序，以及它們宣告的連接埠與實際回應的連接埠是否一致 |
| `disk` | 執行個體檔案系統的可用空間，以及 Linux RAID 或 NVMe 健康狀態。[檢查儲存警示](./diagnostics.md#host-storage-health)。 |
| `infra` | 基礎設施容器、容器健康狀態、發布的連接埠，以及與堆疊分離的容器 |
| `db` | 可連線性、常駐程式所需的資料表、待執行的遷移，以及膨脹而非單純大型的資料表 |
| `build` | 原始碼比建置輸出更新、從未建置過的原始碼，以及比目前執行中建置更舊的常駐程式 |
| `webapp` | 主控台是否正常提供服務，以及其代理伺服器是否可連線至常駐程式 |
| `logs` | 單一訊息主導當日錯誤；重複項目佔主導但無單一主導訊息；同一行被儲存兩次；某項操作被無限制重試 |
| `alerts` | 已啟用但運算式永遠無法觸發的警示規則 |
| `metrics` | 是否有任何 CPU 或記憶體讀數傳入 |
| `project` | 每個已註冊專案的設定，直接從檔案讀取而非向常駐程式查詢 |
| `auth` | 哪些 RPC 方法無須憑證即可回應，以及常駐程式是否可從此主機外部連線 |
| `doctor` | 自身執行失敗的檢查項目，確保不會發生靜默遺漏 |

| 選項 | 效果 |
| ------ | ------ |
| `--json` | 機器可讀的輸出格式（見下文） |

當任何結果的嚴重程度為 `error` 時，結束代碼為 `1`，因此可作為 CI 關卡使用。

**「未發現問題」的意義。**無法執行的檢查會與已執行且未發現問題的檢查分開回報：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

無法連線的資料庫會導致五項檢查連帶無法執行，而未回應的常駐程式則會導致七項無法執行。若沒有該區段，靜默遺漏與完全健康的結果在輸出上會完全相同，進而誤導維運人員採取相反的操作方向。

在 `--json` 輸出中，這項區別以兩個欄位呈現：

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

`ok` 代表「未發現問題」；`complete` 代表「所有項目皆已檢查」。只讀取 `ok` 的檢查關卡無法區分健康的安裝環境與未受檢查的安裝環境。

檢查結果帶有穩定的 `id` —— 例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 項目會列出該檢查原本回報所使用的 id，若該檢查回報多項結果，則以 `prefix.*` 表示。

`project.config-unloadable` 值得在真正遇到之前先了解：常駐程式在遇到無法載入的設定時會拒絕啟動，而不是在沒有任何應用程式的情況下啟動，因此這項結果就相當於在該專案目錄中執行 `omnitron up` 失敗時會告訴您的訊息。該檢查會直接讀取檔案而非詢問常駐程式，因為持有數小時前已載入設定的常駐程式，無法得知檔案之後是否曾被編輯過。

### `omnitron inspect <app>` {#omnitron-inspect-app}

針對應用程式進行深度診斷 —— 包含公開的服務、記憶體分佈以及待處理的請求。

| 選項 | 效果 |
| ------ | ------ |
| `--graph` | 繪製即時 DI 相依圖，而非顯示記憶體／服務資訊 |
| `--format <mermaid|dot|json>` | 圖表格式（預設為 `mermaid`） |
| `--focus <token>` | 將圖表限制為單一 Token 及其閉包 |
| `--direction <ancestors|descendants|both>` | 閉包方向（預設為 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在受管理的應用程式上呼叫 RPC 方法：

```bash
omnitron exec api users findById u_42
```

參數若外觀符合 JSON 語法會以 JSON 解析，否則視為字串。

### `omnitron env <app>` {#omnitron-env-app}

顯示應用程式解析後的環境變數（套用專案／堆疊／個別應用程式覆寫合併後的結果）。

## 遠端常駐程式 {#remote-daemons}

對本機與遠端節點使用相同的[角色與程序檢查](#check-a-running-node)。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 註冊遠端節點（預設連接埠 `9700`） |
| `omnitron remote remove <alias>` | 取消註冊 |
| `omnitron remote list` | 列出已註冊的遠端節點 |
| `omnitron remote status <alias>` | 檢查執行中的角色、擁有者觀測狀態與應用程式程序 |

## 機群操作 {#fleet-operations}

彙總所有遠端節點（以及本機常駐程式）的資訊。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron fleet status` | 整個機群的狀態 |
| `omnitron fleet health` | 整個機群的健康狀態 |
| `omnitron fleet metrics` | 整個機群的彙總指標 |

針對已註冊的 Linux 系統，請依循[傳遞與轉移](./cluster.md#linux-system-delivery)。
關於應用程式資產，請參閱[閘道暫存與發布](./releases.md#prepare-gateway)。

## 叢集（主節點選舉） {#cluster-leader-election}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron cluster status` | 已確認的授權狀態、原因、租約新鮮度、紀元以及受接收端隔離保護的操作。支援 `--json` |
| `omnitron cluster step-down` | 以管理員身分釋放目前的租約 |

叢集操作需要在常駐程式設定中啟用 `cluster.enabled: true`。

## 機密資訊（靜態加密） {#secrets-encrypted-at-rest}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron secret set <key>` | 使用隱藏終端機輸入或 stdin 儲存機密資訊 |
| `omnitron secret set <key> --stdin` | 供自動化使用的明確 stdin 輸入 |
| `omnitron secret get <key>` | 讀取已解密的機密資訊 |
| `omnitron secret list` | 列出所有機碼（值會隱藏） |
| `omnitron secret delete <key>` | 刪除機密資訊 |

常駐程式會在 SQLite 狀態儲存區中存放加密信封；先前的 `~/.omnitron/secrets.enc` 為舊版遷移來源。執行中的常駐程式擁有保險庫的寫入權。被拒絕的 RPC 寫入絕不會退回改寫其檔案。

省略值即可在終端機中無回顯輸入，或透過 stdin 從安全來源輸入。輸入大小上限為 64 KiB；結尾的一個 LF 或 CRLF 會被移除。空輸入以及同時提供位置參數與 `--stdin` 的衝突來源都會被拒絕。位置參數值仍保留相容性，但由於殼層歷史記錄與程序參數可能會暴露機密，因此會發出警告。`secret get` 會刻意印出值；請僅在確實需要該輸出時使用。

請將參照保留在專案設定中，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。參照可限制哪個應用程式會收到該值。切勿將憑證放在原始碼檔案、前端打包產物或指令參數中。靜態加密並不能免除保護保險庫密碼片語、狀態備份以及主機帳號的必要性。

遠端部署會透過 Xec 的 SSH stdin 通道傳送解析後的設定與遷移環境，而非將憑證嵌入指令參數。現有的部署租約仍會對這些操作進行隔離保護。節點設定會具象化為私人檔案（0600），讓應用程式能獨立於控制器重新啟動；該主機的管理員可讀取該檔案。遷移輸出會使用共用的診斷遮罩器，但應用程式本身仍應避免直接印出機密值。失敗或中斷的遷移不會自動重試：在決定是否重新執行前，請先檢查其帳本記錄。

## 部署 {#deployment}

### 堆疊部署與回溯 {#stack-deployment-and-rollback}

使用 `omnitron stack start <project> <stack> --release <id>` 部署已建置的發行版本。要切回先前的發行版本時，請使用相同的工作流程並指定經審查的先前 ID。准入檢查、適用的傳輸檢查與就緒狀態檢查仍然適用。針對本機堆疊，請參閱[固定本機堆疊](./releases.md#pin-a-local-stack)以了解準備作業、受控切換與回溯方式。

`omnitron deploy app` 與 `omnitron rollback` 保留為拒絕指令：它們會回傳非零結束代碼且不會變更任何應用程式。它們先前的單一應用程式路徑雖然能重新啟動現有程式碼，卻無法安裝指定版本或還原早期產物。對應的 RPC 變更操作也會在任何資料庫或程序變更之前拒絕執行。歷史記錄中接受策略標籤並不代表支援滾動、藍綠或金絲雀部署。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

建置應用程式產物，但不進行配送或啟動。若要建置包含原始碼提交記錄、資訊清單與關卡的發行版本，請使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

顯示執行中堆疊的 Tor 隱藏服務 onion 位址。此為頂層指令；無任何旗標。

## 基礎設施 {#infrastructure}

管理依據每個應用程式的 `omnitronConfig.infrastructure` 所佈建的基礎設施容器（Postgres／Redis／MinIO／自訂服務）。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 佈建並啟動所有基礎設施服務 |
| `omnitron infra down` | 移除目前獨立設定所擁有的容器並保留其磁碟區。舊版 `--volumes` 選項會被拒絕。 |
| `omnitron infra status [--stack <project>/<stack>]`（別名 `infra ps`） | 檢查此主機，或解析已註冊的堆疊並顯示其本機容器或遠端各節點的觀測狀態。[讀取清冊](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 檢視單一或所有基礎設施服務的日誌 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 開啟本機堆疊的 PostgreSQL 互動介面或執行單次 SQL。此指令會回傳用戶端的結束狀態碼。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 開啟本機堆疊的 Redis 互動介面或在選定的資料庫中執行 Redis 指令。 |
| `omnitron infra migrate [app] [--dry-run]` | 在獨立生態系統中，將選取的應用程式解析為套件遷移指令碼，並依相依順序對每個套件執行一次。使用 `--dry-run` 可預覽套件。失敗的指令碼會停止執行順序並指出所屬應用程式。 |
| `omnitron infra reset --yes` | 使用現有磁碟區重新建立擁有的容器。 |

直接變更基礎設施需要獨立安裝環境。對於宣告具名堆疊的專案，請使用專案與堆疊生命週期來佈建或移除容器。已納入管理的節點需要透過叢集生命週期協定取得准入。直接的容器操作會在移除前驗證擁有權並使用觀測到的 Docker ID。

## 管線（Xec 自動化） {#pipelines-xec-automation}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | 離線驗證 JSON 定義檔及其相依圖。 |
| `omnitron pipeline list` | 列出所有管線 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 建立 JSON 定義檔，或在不覆寫並行編輯的情況下取代已審查的修訂版本 |
| `omnitron pipeline run <id> [--params-file <file>]` | 讀取目前的修訂版本並送出執行 |
| `omnitron pipeline status <runId> [--json] [--output]` | 檢查步驟、嘗試次數、狀態，以及選擇性保留的輸出 |
| `omnitron pipeline cancel <runId>` | 請求取消並等待所擁有的執行結束 |

所有管線 RPC 方法皆需要 `admin` 權限。參數僅為資料，並非原始碼替換。失敗、已取消與中斷的執行會在狀態指令中產生非零結束代碼。有關定義、限制與復原行為，請參閱[Xec 自動化](./automation.md)。

## 備份 {#backups}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron backup create [database]` | 備份單一資料庫，或在未指定引數時備份每個本機佈建的堆疊資料庫 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 擷取單一儲存貯體目前的物件內容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 擷取單一堆疊的洋蔥（onion）身分識別 |
| `omnitron backup full` | 走訪此主機上的堆疊資料庫、已宣告的 MinIO 儲存貯體、Tor 金鑰與常駐程式狀態 |
| `omnitron backup list` | 列出備份及其 ID、堆疊、目標與儲存貯體 |
| `omnitron backup restore <id>` | 還原至所記錄的來源 |
| `omnitron backup schedule <target> <cron>` | 排程單一資料庫、`all` 資料庫，或執行一次 `full` 掃描 |
| `omnitron backup schedules` | 顯示已設定的排程、其最新結果與下次執行時間 |
| `omnitron backup unschedule <target>` | 移除排程 |

若要從定期執行的 `all` 或 `full` 掃描中略過某個本機資料庫，請在擁有該排程的常駐程式上設定[排程資料庫排除項目](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 會標記僅供手動備份的資料庫。其 JSON 輸出包含已載入的 `scheduledDatabaseExclusions` 以及每次掃描的 `excludedDatabases`。手動執行 `omnitron backup create catalog/dev/cache` 仍會擷取所選的資料庫。

進行資源備份時請明確指定專案與堆疊。當應用程式寫入端停止時，保留下來的基礎設施仍然可以被定址。常駐程式會驗證容器擁有權並使用其不可變 ID。封存索引會記錄專案、堆疊與儲存貯體；若來源不可用，還原作業會直接拒絕而非改選其他堆疊。缺少來源中繼資料的舊版封存檔則需要本機剛好只有一個符合條件的目標。舊版物件封存檔對應的是 `storage` 儲存貯體。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

建立與還原備份皆需要管理員權限。CLI 與 Console 用戶端共用 `OmnitronBackups` Netron 合約；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 掃描會獨立回報每個目標，包括未宣告的儲存貯體清冊與失敗項目。其範圍涵蓋接收端常駐程式上已佈建的資源，不會自動聯繫遠端常駐程式。MinIO 儲存貯體清冊來自堆疊所宣告的 `buckets`。明確指定成品擷取時，可命名同一已佈建服務上的其他儲存貯體。

物件內容會以受限的並行度透過共用備份管線進行串流傳輸。每個作業都擁有私密憑證目錄；憑證不會出現在主機指令引數中。只有在傳輸與封存驗證完成後，系統才會發佈快照。複製期間的清冊變更、不支援的物件名稱，以及在可攜式檔案系統上發生衝突的名稱，皆會導致明確失敗。

這些物件封存檔僅保留目前的位元組內容，不包含 S3 版本歷史記錄、原則、物件中繼資料或標籤。完整掃描並非跨服務的不可分割快照（atomic snapshot）。若需要應用程式一致性，請先靜止寫入端。還原作業會覆寫已封存的鍵（key），保留其他鍵不變，且要求目標儲存貯體必須已存在。若還原過程中斷，請在恢復寫入端之前先對目的地進行協調（reconcile）。

資料庫傾印會使用私密暫存檔案，並為本機處理程序、壓縮、檔案寫入與發佈設定單一截止期限。每次傾印或還原的預設資料庫傳輸時間預算為 30 分鐘。請依據[資料庫備份原則](./configuration.md#database-backup-policy)在每個常駐程式上進行設定。目的地檔案會以獨佔方式建立，絕不覆寫既有檔案。在確認發佈成功前，系統會先同步檔案內容與其所在的目錄。若無法確認發佈或建立索引，系統會保留完整的目的地檔案，並在錯誤訊息中指出該檔案名稱及不確定狀態。重新執行該作業前，請先檢查該路徑與備份索引。

只有在 SQLite 索引持久確認了相同的身分識別與中繼資料後，歷史 `.meta.json` 記錄才會被移除。若發生資料庫錯誤、記錄衝突或檔案移除失敗，系統會保留來源檔案以供後續重試。此機制用於保護索引，並不會驗證封存檔是否能成功還原其應用程式資料。

請求失敗、部分擷取以及空擷取掃描皆會傳回非零的 CLI 結束狀態。還原與排程變更作業皆需要明確確認。讀取指令會區分遺失診斷資料與空索引，且在沒有任何備份或排程時仍會顯示未受涵蓋的堆疊。先前失敗的排程掃描在原本成功的狀態查詢中仍會保留為警告訊息。

`omnitron backup schedules` 會在排程及其上次結果旁回報實際生效的資料庫傳輸時間預算；`--json` 則傳回相同的診斷資料。時間預算逾時屬於作業失敗，絕不會視為成功的部分備份。PostgreSQL 還原會忽略個人 `psql` 啟動檔案，並在遇到第一個 SQL 錯誤時停止。SQL 錯誤或逾時皆不會回復（roll back）已套用至目標的陳述式：還原並非單一交易（transaction）。請保持寫入端停止，並檢查目的地後再決定是要重新還原還是以其他方式復原。

本機 Docker 用戶端結束並不代表容器內的指令已經停止。管線會回報未解決的清理狀態，而不會聲稱已經終止。資料庫時間預算適用於此常駐程式上的每次 PostgreSQL 傾印或還原；S3 傳輸與 Tor 封存則有各自獨立的限制。目前尚未實作個別資料庫的覆寫設定與已驗證的容器內 exec 終止機制。

### 檢查並協調單一作業 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起提供。**這些指令公開了既有的 `OmnitronBackups` 作業合約。它們使用與控制器相同的收據，沒有獨立的 CLI 工作登錄檔。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 會列出未完成的備份與還原嘗試。若指定完整 UUID，則會讀取該次嘗試的資訊，包括其終端歷史記錄。檢查作業為唯讀。取消與協調（reconciliation）需要管理員權限，且必須提供所檢查到的確切修訂版本（revision）。若修訂版本已過期，指令會直接失敗，而不會擷取較新版本並重複該動作。

`reconcile` 會觀察同一次執行，絕不會重複執行傾印或還原。`cancel` 會要求擁有者停止該次嘗試並等待有限時間內的確認。成功的協調可能會傳回**失敗**（failed）的備份：這表示已確認該執行已停止，而非已建立封存檔。未完成或未知的結果會傳回非零結束碼與 `BACKUP_OUTCOME_UNCONFIRMED`，並在 JSON 錯誤中附帶完整收據。未經審查的嘗試會保留其資源佔用權（resource claim）。當容器建立未獲得確認時，這兩個指令都不會升格不完整的封存檔，也不會虛構容器 ID。

在使用 `982499fb` 建置的後端中，逾時的資料庫傳輸會帶有 `BACKUP_DEADLINE_EXCEEDED` 代碼。採取行動前請先讀取其 `state`。`failed` 收據確認執行已結束。`unknown` 收據則表示截止期限已過且執行仍需要進行協調。作業 UUID 會將收據連結至常駐程式診斷資訊，其中包含傳輸階段與封存位元組數。在較早的建置版本中，若收據僅回報 `BACKUP_FAILED`，請查詢對應的排程掃描或常駐程式錯誤。

### 審查未知狀態的備份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起提供。**當執行器協調無法確定資料庫備份的結果時，管理員可使用 `omnitron backup acknowledge` 在不宣稱舊備份已成功、失敗或停止的情況下，允許執行新的備份：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

此指令會在原始收據中記錄已驗證的執行者、原因、時間戳記與審查的修訂版本。其狀態仍維持 `unknown`；沒有任何完成證據或經認證的封存檔。既有的封存檔與未解決的暫存檔案會保持原樣。舊的作業 ID 無法再次執行。**新的**備份 ID 可以取得該資料庫的佔用權，但在原生協調確認舊執行已停止或不存在之前，該資源上的還原及其他影響性作業仍會遭到封鎖。當控制器仍擁有該次嘗試或正在準備執行時期交接時，控制器會拒絕審查。`backup operations` 會繼續顯示已審查的未知狀態嘗試。

結束狀態為零僅代表審查已提交。若回應遭到中斷，請檢查原始收據，而非使用較新的修訂版本重複該決定。取消與協調仍保有各自的結果檢查機制。

對於早於此 RPC 版本的控制器，`--offline` 會使用相同的作業日誌。這要求所有受管理服務皆已透過正常生命週期停止、具備所記錄擁有者的正常關機與原生處理程序證據，且選定的執行時期支援備份審查。此指令本身**不會**停止服務。使用此路徑前請先準備好維護時段與回復方案；在支援此功能的控制器上，正常的線上指令無須關機。

一旦記錄了審查結果，執行時期選擇、後端替換與復原作業皆會拒絕無法保留其歷史記錄與還原限制的控制器。即使應用程式發行版本或執行擁有者退回先前版本，回復（rollback）仍必須保留相容的後端。這是一項准許決定，而非對遺失的執行收據進行修復。

排程會在常駐程式重新啟動後持續保留；當常駐程式停止運作時不會執行。進行中的擷取、還原與排程保留作業會阻擋後端交接。準備階段會暫停排程准許，而中止的交接會重新啟用已保留的排程。

Omnitron 0.4.9 亦會對明確的 `OmnitronBackups.deleteBackup` 作業進行隔離保護（fencing）。封存檔移除為非同步執行，因此刪除大型檔案不會中斷 RPC 或心跳訊號（heartbeat）。單一封存檔的還原與刪除作業會序列化執行；各自獨立的封存檔則維持互不影響。只有在檔案與索引項目都移除後，系統才會確認刪除完成。若發生失敗，請在重試前檢查回報的 ID：檔案可能已經不存在，而索引中仍保留尚未完成的清理狀態。列表查詢永遠不會隱含完成該刪除作業。

## Kubernetes {#kubernetes}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 縮放 Deployment |

## 節點（基礎架構機器） {#nodes-infrastructure-machines}

註冊實體或虛擬機器，以用於機群操作與遠端部署。與 `remote daemons` 不同的是，節點是 SSH 目標，可能執行也可能未執行常駐程式。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron node list`（別名 `ls`） | 已註冊的節點與最後觀測到的連線狀態。`--json` 會在 `data.nodes` 中回傳完整 ID。 |
| `omnitron node add ...` | 註冊節點（請參閱下方旗標） |
| `omnitron node update <id> ...` | 更新節點 |
| `omnitron node remove <id>`（別名 `rm`） | 移除節點 |
| `omnitron node check [id]` | 連線檢查（若省略則檢查所有節點） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 金鑰 |
| `omnitron node reconcile <node>` | 檢查歷史未驗證的指標；僅限管理員 |
| `omnitron node alert-drill <node> [--reconnect]` | 從一個已納管的工作節點將[標記的測試事件](./observability.md#alert-drill)排入佇列並驗證。需要管理員權限。 |

使用 `omnitron --json node list` 進行機群自動化。每個節點都包含其完整 ID、端點、執行時期、標籤與最新狀態。若狀態為 null，表示控制器尚未取得任何觀測結果。同一指令也適用於較舊版本的控制器。

對於 SSH 金鑰驗證，節點登錄庫會保存檔案參照或加密的私鑰。讀取或編輯節點時，內嵌金鑰會顯示 **Keep stored key**。變更節點的主機、連接埠或 SSH 帳號時，必須明確選擇憑證。既有的內嵌金鑰會在啟動期間移至保存庫。若保存庫無法使用，系統會保留原始憑證以供復原，並由控制器回報待遷移狀態。

除非提供 `--restore`，否則 `node reconcile` 為唯讀操作。它會使用原始時間戳記、數值與正規化標籤，將保留的來源樣本與 PostgreSQL 進行比對。相符的樣本會直接重複使用；遺漏的樣本則會透過 Titan 的持久性儲存交易進行還原。來源端僅會在該交易提交後才接受證明。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 預設為 `1`，可接受 `1..2000`；每一頁最多包含 256 筆項目與 2 MiB。JSON 輸出包含計數、未解決的來源資料列與 `continuation` 物件。可使用 `--after`、`--through` 與 `--epoch` 接續其中的 `after`、`through` 與 `epoch`。確認失敗後，請使用相同的游標重試。重複執行已完成的修復不會產生新的樣本。

來源端必須支援對帳協定。沒有未驗證項目的較舊節點會以無操作（no-op）回應。對於存在缺漏的較舊節點，請準備相容的更新或經審核的維護工作節點；此指令不會在背景靜默執行 SSH 程式碼。請參閱[歷史指標對帳](./cluster.md#reconcile-historical-metric-receipts)。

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

使用 `--ssh-secret-stdin` 時，互動式終端機將會顯示遮罩提示：按下 **Enter** 會提交密碼或金鑰密語，按下 **Ctrl+C** 則會取消且不變更節點。透過管線輸入時會讀取至 EOF；結尾的單一 LF/CRLF 會被移除，而空白字元則會保留。輸入上限為 64 KiB。密鑰絕不會作為命令列引數傳遞。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

在執行 `node update` 時，除非 `--ssh-auth` 明確變更驗證方式，否則該密鑰會對應至節點已註冊的驗證方式。因此，既有的金鑰驗證節點可直接接收金鑰密語，而無需重複指定 `--ssh-auth key`。

## Webapp（Console UI） {#webapp-console-ui}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron webapp build` | 建置 React + Vite 套件組合 |
| `omnitron webapp start [-f]` | 啟動 Console 並啟用自動啟動；`-f, --force` 會明確取代此執行個體所擁有的容器 |
| `omnitron webapp stop` | 停止此執行個體的 Console 並停用自動啟動 |
| `omnitron webapp status` | 讀取容器狀態與發佈位址 |
| `omnitron webapp open` | 開啟 Console，必要時會暫時啟動它而不變更自動啟動設定 |

Omnitron 0.4.13 為 CLI 與常駐程式提供單一的 Console 生命週期管理。啟動（Start）會使用提供服務的常駐程式之本機管理員 Socket，以及其設定的連接埠與發佈原則。狀態檢查（Status）與停止（stop）會獨立檢查 Docker，因此即使後端發生故障，也不會妨礙停止其 Console。進行中且經審核的執行時期更新會保留 Console 變更，直到其收據進入終止狀態為止。這些本機生命週期操作採用原生的 macOS/Linux 鎖定機制。

這五個指令皆支援全域 `--json`。建置輸出包含 `distPath` 與 `durationMs`，且會擷取建置器子程序的輸出。Start 會回報觀測到的 `running`、`healthy`、`port`、`url` 與 `autoStart`；stop 則回報 `stopped` 與 `autoStart`。若 `autoStart` 為 null，表示沒有可供更新的已儲存常駐程式組態。Open 會等待系統瀏覽器啟動程式，並回報 `browserOpened` 以及是否先啟動了 Console。

生命週期錯誤會區分 `outcome: "not-started"`（例如常駐程式不存在）、`"unknown"`（容器操作失敗且可能已造成部分變更）與 `"applied"`（Console 操作已完成，但後續步驟例如開啟系統瀏覽器失敗）。applied 結果並非復原。重試前請先使用 `omnitron --json webapp status` 檢查狀態。


## 知識庫（MCP） {#knowledge-base-mcp}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron kb mcp` | 啟動供 AI 助理使用的 MCP stdio 伺服器 |
| `omnitron kb index [--full] [--watch]` | 重新為知識庫建立索引 |
| `omnitron kb status` | 知識庫索引健康狀態與統計資訊 |
| `omnitron kb query <question>` | 針對知識庫測試查詢 |

## 結束代碼 {#exit-codes}

| 代碼 | 意義 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般性失敗（RPC 錯誤、組態錯誤等） |
| `2`  | 無法連線至常駐程式 |
| `3`  | 授權失敗 |

結合 `--json` 輸出後，這已足以驅動任何 CI 或代理程式管線。

## 實用技巧 {#tips}

- **`omnitron --json status | jq ...`** — 透過管線傳送至 jq，以進行任何可編寫腳本的檢查。
- **`omnitron logs my-app -f --grep error`** — 在即時追蹤時針對特定熱點模式縮小過濾範圍。
- **`omnitron exec my-app users findById '"u_42"'`** — 注意引數所使用的帶引號 JSON 字串。
- **在執行 `up` 前先執行 `omnitron status`** — 檢查已在執行中的項目，可避免意外重複啟動。
- **在代理程式工作流程中使用 `omnitron --json`** — 切勿解析樣式化輸出；該輸出格式並不穩定。

## 版本釋出（Releases） {#releases}

`omnitron release` 會依據專案與執行時期提交建置並驗證產物。有關建置、證明、產物存放區傳輸與保留指令，請參閱[版本釋出與驗證](./releases.md)。

使用 `omnitron release status <project>` 可查看目前的堆疊狀態、節點可達性與應用程式數量，並與其最後記錄的部署並列顯示。`--json` 會包含相同的佐證資訊。結束代碼 `2` 表示回應不完整，包含尚未回報的目前版本識別資訊；切勿將其解讀為「未部署任何內容」。`release list` 與 `show` 描述的是控制器產物與稽核歷史記錄，並不代表這些產物目前正在執行中。

`omnitron release status <project> --inspect-installed` 會新增一項明確的唯讀檢查，檢視每個堆疊所保留的封存檔、啟動引導程式以及回報的框架建置版本。此操作不會重新啟動應用程式或變更其啟動佐證。封存檔的 SHA-256 與位元組數會識別每一個相符的目錄版本；任何修改、模糊比對與無法使用的節點後端都會保持可見。JSON 會將這些結果保留在 `installed` 欄位中，與已驗證的啟動收據及稽核歷史記錄分開存放。啟動引導程式相符僅屬於部分檢查，無法證明所有已安裝或已載入的程式碼皆一致。此操作可供檢視者使用，並受到節點、封存檔與時間限制的約束。

## 其他維運指令 {#additional-operational-commands}

| 指令 | 行為與重要選項 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在遠端堆疊上執行專案的帳號工具。`--username` 會建立帳號並將產生的密碼存入保存庫；`--show` 與 `--census` 用於檢視與普查帳號。`--remove` 需要指定帳號 ID。該專案會自行提供其角色模型與工具實作。 |
| `omnitron stack maintenance <project> <stack> [action]` | 預設讀取閘道維護鎖定狀態。`on --minutes 15` 可設定有時限的鎖定；`off` 則解除鎖定。 |
| `omnitron remote restart <alias> <app>` | 重新啟動已註冊遠端常駐程式上的指定應用程式。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器帳號下匯入並納管經過封裝的 Linux 建置產物。相同的匯入作業會重複使用不可變的目錄項目。 |
| `omnitron fleet rollout builds` | 列出目錄中的提交、架構、Node 版本與摘要。支援 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 儲存批次並開始資格驗證。`--stage` 會分派相符的目錄建置產物。`--apply` 會在每個節點通過資格驗證後提交計畫。`--wait` 會追蹤資格驗證或啟用進度。使用 `--request-id <uuid>` 可進行冪等提交。 |
| `omnitron fleet rollout apply <id>` | 依規劃順序啟動經審核的受管後端更新。 |
| `omnitron fleet rollout status [id]` | 讀取已儲存的計畫與各伺服器的結果。使用 `--wait` 持續追蹤進度。 |
| `omnitron fleet rollout reconcile <id>` | 依據目前的節點佐證檢查不確定的結果。 |
| `omnitron fleet upgrade [nodes...]` | 建置並在已註冊節點上安裝 Omnitron。請先使用 `--dry-run`；`--keep` 可控制保留的版本數量。若工作樹有未提交變更，則需要 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 產生保存庫密鑰而不列印其值。`--bytes` 接受 16–1024，預設為 32；`--encoding` 接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在保存庫金鑰之間複製數值而不列印其內容。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 產生配對的 RPC 密碼與 bitcoind 驗證值。需要 `--user-key` 與 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 檢查遠端主機服務而不進行任何變更。可選的可重複選擇器：`--unit`、`--path`、`--snap`、`--config`。系統會拒絕存取憑證組態鍵。 |
| `omnitron audit` | 列出控制平面變更，依最新時間排序。可使用 `--action`、`--resource`、`--actor` 與 `--before` 篩選。可使用 `--before-id <entry-id>` 接續分頁；切勿同時混用兩個游標選項。`--limit` 接受 1–500，預設為 50。 |

帳號清理模式屬於專案工具的範疇：`--leftovers` 會執行普查，`--leftovers rehearse` 會在已回滾的交易中預覽移除結果，而 `--leftovers apply` 則會請求實際提交移除。套用清理前，請先檢視普查結果與專案原則。

機群計畫收據會公開每個目標的 `backupOperations`。CLI 與 Console 在套用計畫前會顯示其 ID、修訂版本與資源。已完成的備份封存檔會保持可用。已結束的嘗試不需要取消；已變更或新增的進行中嘗試則需要重新審核。自動復原不具備取消規劃之後才啟動之備份的權限。

## 機群復原與主機 Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 會要求選定的節點從其收據復原套件（bundle）的啟用狀態。請使用由相關操作產生的收據；復原並非全新發行，也不是用來部署任意檔案的指令。

`omnitron infra ingress` 可獨立於應用程式堆疊之外，管理主機擁有的 Ingress。`status` 會讀取已設定與觀測到的世代（generation）；`recover` 會復原中斷的發佈。由資訊清單（manifest）驅動的操作會使用預期的世代進行比較並交換（compare-and-swap）檢查，因此過時的計畫無法覆寫較新的擁有者狀態。請查閱 `omnitron infra ingress --help` 以瞭解可用的操作，並提供屬於目標主機與擁有者的 JSON 資訊清單。

在受控的維護時段期間，請保留擁有者的網域、TLS 與保留連接埠，並為每個路由的位置使用 `[{ "path": "/", "deny": 503 }]`。在變更其服務或靜態掛載之前，請先驗證並套用。HTTPS 會回傳 `503`、`Retry-After: 60` 與 `Cache-Control: no-store`；其他擁有者則會保留其路由。請保留先前的世代與維護擁有者修訂版本，以供 `infra ingress restore` 使用。僅在私有就緒檢查通過後才開放流量。還原 Ingress 只會變更路由，不會變更應用程式處理程序或資料。維護狀態在守護行程重啟後仍會持續存在，直到執行明確的發佈或還原為止。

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

有關密碼輸入、帳號分頁與不可分割（atomic）的角色變更，請參閱 [Console 存取](./access.md)。有關獨立驗證的主機指紋釘選（host pins）、工作階段擁有權與 `Ctrl+]` 中斷連線，請參閱 [SSH 工作區](./terminal.md)。

| 指令 | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在離線試運轉主機上簽署已審查的註冊資訊。提供 `--key-file` 與 `--output` 以寫入公開的已簽署註冊檔。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 來自執行中守護行程的有效 RPC 權限 |
| `omnitron access users` | 安全的帳號目錄，附帶接續游標（continuation cursor） |
| `omnitron access create` | 建立帳號，並從隱藏提示或 stdin 讀取密碼 |
| `omnitron access role` | 比較並交換（compare-and-swap）角色變更與工作階段撤銷 |
| `omnitron access revoke` | 撤銷帳號的工作階段 |
| `omnitron node ssh-key` | 檢查或明確信任主機指紋 |
| `omnitron node ssh` | 透過 Xec 開啟互動式 Shell |
| `omnitron terminal list` | 列出由此呼叫端擁有的工作階段 |
| `omnitron terminal close` | 關閉所擁有的終端機 |

## 檔案工作區 {#file-workspace}

`omnitron files` 共用經稽核的 Console 檔案服務。指令包含 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 與 `upload-abort`。所有指令皆支援 `--json`；經檢查的變更操作會使用觀測到的 `--version`。針對單一目錄，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 會明確選擇封存檔案或還原後的資料夾；`archive-formats --node <source> --to-node <destination>` 則會探測該組節點對。有關旗標、範例、擁有權、限制與復原機制，請參閱 [檔案工作區](./files.md)。

堆疊停止／狀態的 JSON 包含一個具持久性的 `stopOperation`，並帶有各節點的確認資訊。遺失的回覆會視為未確認，且在每個必要節點皆確認停止之前，CLI 將以失敗狀態結束。有關重試、現有配置繫結與升級先決條件，請參閱 [已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md) — 各元件的功能說明
- [守護行程](./daemon.md) — `up` / `down` 實際執行的動作
- [服務參考](./services-reference.md) — 每個 CLI 指令所對應的 RPC 介面
- [Console](./console.md) — 圖形使用者介面對應項目
