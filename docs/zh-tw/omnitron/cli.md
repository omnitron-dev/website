---
sidebar_position: 3
id: "zh-tw/omnitron/cli"
slug: "/zh-tw/docs/omnitron/cli"
title: "CLI 參考手冊"
description: "依任務查詢指令、檢視審查所授權的內容，並找到對應的操作人員指南。"
locale: "zh-tw"
canonicalId: "omnitron/cli"
canonicalSha256: "3e88acbe54d411c7"
---

# CLI 參考手冊 {#cli-reference}

`omnitron <command>` 為單一執行檔。管理指令會透過 `~/.omnitron/daemon.sock` 使用 Netron RPC。本機建置、設定與移轉指令會在 CLI 行程中執行；應用程式移轉可在未執行常駐程式的情況下執行。

使用 `omnitron <group> <command> --help` 查看您安裝版本中的選項。本頁面遵循 [API 索引中的原始碼修訂版](../reference/api-index.mdx)。部分指令需要比已發佈套件更新的控制端。

## 檢查執行中的節點 {#check-a-running-node}

從唯讀檢查開始。將 `edge` 替換為清單中的名稱。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 您想了解的事項 | 查看位置 |
| --- | --- |
| 是哪份程式碼發出請求？ | 即使是遠端請求，CLI 版本仍屬於執行指令的機器。 |
| 整個節點都更新了嗎？ | 比較每個 backend、owner 與 guardian 列中的套件與 Git commit。後端交接可能會讓其他角色停留在較早的建置版本。 |
| 觀測資料是否為最新？ | 在解讀行程狀態前，請先檢查 **Owner RPC**、觀測資料的存活時間以及擁有者時期（owner epoch）。 |
| 為何執行中的應用程式沒有 PID？ | 一個群組可能包含多個行程。展開您的終端機並查看縮排的行程列，以取得其名稱、狀態與 PID。破折號表示該列未提供 PID。 |
| 應用程式是否已準備好處理請求？ | 使用 `omnitron stack status <project> <stack>` 確認健康狀態與發佈版本。上線中的行程仍可能正在等待相依項目。 |

較舊的節點對等端可能會省略版本或子行程。請將 `not reported` 視為缺少佐證資料。若要進行自動化，請執行 `omnitron --json remote status edge` 並檢視傳回的角色與應用程式世代。

## 檢查單一堆疊 {#inspect-one-stack}

選擇一個問題並輸入來自 `omnitron stack list` 的名稱。此建構器僅會格式化唯讀指令。名稱只會保留在您的瀏覽器中。請自行對目標控制端執行產生的指令。

<StackInspection hydrate="visible" locale="zh-tw" />

例如，先從快照開始，接著等待同一個行程連續兩次出現健康狀態觀測結果。將 `reports` 與 `dev` 變更為您的專案與堆疊。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**為何要等待兩次？** 在兩次觀測之間，替代行程可能會上線。CLI 會檢查每個行程的世代、PID 與重新啟動次數，以及發佈版本、啟動與基礎設施佐證資料。只要識別身分有所變更，就會重新開始一對新的觀測。逾時則會讓堆疊維持原狀。

如果缺少前置條件，請在決定啟動前先[檢查計畫中的變更](#stack-management)。若是遠端傳輸，請將該操作與[部署紀錄](#trace-a-deployment)進行比對。您也可以[在 Console 中檢查相同範圍](./console.md#workspace-and-stack-scope)。

## 全域選項 {#global-options}

| 選項 / 環境變數 | 效果 |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json` | 機器可讀的 JSON；停用載入旋轉動畫與樣式 |
| `--version` | 印出 CLI 版本 |
| `--help` | 顯示各指令說明 |

支援 `--json` 的指令會在 stdout 上傳回單一 `{ "ok": true, "data": ... }` 結果；錯誤則會透過 stderr 傳回 `{ "ok": false, "error": ... }`。機器輸出是一項明確的動作契約。不支援的指令會在**載入或執行動作之前**拒絕該旗標，並以結束代碼 `2`、錯誤碼 `JSON_OUTPUT_UNSUPPORTED` 及 `outcome: "not-started"` 結束；它們不會先執行操作才回報輸出格式錯誤。這也適用於 `OMNITRON_OUTPUT=json`、巢狀指令與別名。

已宣告支援 JSON 的指令若在傳回時沒有結果，會回報 `JSON_OUTPUT_CONTRACT_VIOLATION` 與 `outcome: "unknown"`。其操作可能已經完成：重試前請先檢查狀態。有限指令會在結束前驗證其輸出並清空 stdout 與 stderr，因此將大型日誌匯出導向至另一個行程時仍能保持完整。請同時檢查 JSON 結果與結束狀態碼。

## 指令索引 {#command-index}

| 群組 | 指令 |
| ----- | -------- |
| **常駐程式生命週期** | `up`, `down`, `ping`, `kill` |
| **後端安裝與替換** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **控制端建置** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **發佈准入** | `stack check-release <project> <stack> <id>` |
| **開發 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **專案** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **拓樸** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **堆疊** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **應用程式生命週期** | `start`, `stop`, `restart`, `reload` |
| **資訊** | `list`（別名 `ls`）, `status`, `config`, `init` |
| **監控** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **擴展** | `scale` |
| **診斷** | `doctor`, `inspect`, `exec`, `env` |
| **資料庫結構描述** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **遠端** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **機群** | `fleet status`, `fleet health`, `fleet metrics`, [Linux 系統傳遞](./cluster.md#linux-system-delivery), [閘道器暫存](./releases.md#prepare-gateway) |
| **叢集** | `cluster status`, `cluster step-down` |
| **機密資訊** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **部署** | `deploy app`, `deploy build`, `rollback` |
| **基礎設施** | `infra up`, `infra down`, `infra status`（`ps`）, `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **管線** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **備份** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **節點** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **存取權限** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Web 應用程式** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知識庫** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓樸工作區 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 會在不啟動應用程式的情況下，明確擷取私有 SQLite 中的啟動相依性宣告。此指令需要管理員權限，會使用受限的獨立讀取行程，並在保留上次成功中繼資料的同時傳回各應用程式的失敗資訊。檢視者仍可讀取關聯圖。在重新建置應用程式或相依套件後請執行重新整理；並使用 `project topology` 或 `topology show` 檢查來源時間／擷取時間與涵蓋範圍警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 來讀取獨立擁有之本機堆疊的已備妥候選版本宣告。管理員可在先前的發佈版本仍在執行時進行擷取。請參閱[本機發佈準備](./releases.md#pin-a-local-stack)。

`omnitron topology show <project> <stack>` 會讀取已設定、預期與觀測到的配置。`export` 會寫入可攜式 JSON；`draft <project> <stack> <file>` 會儲存受修訂版本保護的草稿；`plan` 會驗證該草稿；`apply <project> <stack> <plan-id>` 會接受該目標。接受目標不會變更可執行設定或執行移轉。請參閱[拓樸審查、權限與限制](./topology.md)。

## 資料庫移轉 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 預設會使用 `omnitron.migrations.ts`。`--config` 用於選取設定檔；`--daemon` 則會明確選取常駐程式資料庫。`up --dry-run` 會預覽變更、`up --to NAME` 會選取前綴項目，而 `down --steps N` 則會復原後綴項目。當完整性未知或不符時，`verify` 會以結束代碼 2 結束。直接執行 `up` 與 `down` 需要獨立安裝。若要變更叢集控制端的資料庫結構描述，請使用經過審查的後端結構描述工作流程。請參閱[移轉設定與復原](./migrations.md)。

## 後端替換 {#backend-replacement}

`backend status --json` 會回報正在執行的常駐程式是否支援常駐（resident）執行。`backend upgrade <sealed-dist> --check` 會驗證候選成品與回滾成品；若未加上 `--check`，則僅會替換處於常駐模式的後端。`backend abort <checkpoint>` 會在汰除前取消準備作業；`backend recover <checkpoint>` 會拒絕搶佔無關的運作中後端；當啟動選擇的發佈作業遭到中斷時，它可以協調並接續已驗證的後繼後端。
當公開後端 API 無法使用時，可傳入 `--check`（`omnitron --json backend recover <checkpoint> --check`）對中斷的啟用作業進行唯讀檢查；`--check` 絕對不會授予控制權、寫入收據或啟動後端。針對受管的 macOS 使用者安裝，若其還原的已備妥來源已發佈就緒憑證，隨後在 `unconfirmed` 保留狀態下結束，請執行 `omnitron --json backend recover --certified-source --check` 以檢查已認證記錄，並執行 `omnitron --json backend recover --certified-source --review <sha256>` 以授權同一版本的接續作業，且不要將其與檢查點引數或其他復原旗標混用。同時傳入 `--review` 與位置檢查點引數將會被拒絕，以避免檢查作業意外觸發復原執行。

`omnitron backend install <sealed-runtime>` 會將已驗證的發行版本複製到永久儲存空間，但不會啟用。`omnitron backend installation --json` 會回報其啟動選擇與未完成的啟用作業。`omnitron backend select <sha256>` 僅會在後端與執行擁有者（execution owner）皆已停止時選擇已安裝的發行版本。正在執行的安裝應使用 `backend upgrade`；它會在就緒後提交選擇並保留回滾版本。穩定的啟動器位於 `$OMNITRON_HOME/runtime/bin/omnitron`。

啟動器會跟隨所選的 CLI，同時保留獨立的管理啟動程式（bootstrap）以供復原使用。若先前更新使啟動器停留在較舊版本，請使用目前的 CLI 執行 `omnitron backend launcher --json`。此命令會驗證所選的已安裝執行時期，並在安裝鎖定下不可分割地重新整理啟動器。它不會選擇不同的後端，也不會重新啟動服務或應用程式，且會拒絕存在未完成啟用作業的情況。例行的說明（help）與版本（version）呼叫會讀取私有選擇設定，而不重複執行完整的後端成品准入驗證；但後端啟動與轉換仍會驗證完整的封裝執行時期。

在排程擁有者重新啟動之前，請先安裝候選版本，然後針對該執行個體執行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check
```

結果會辨識目前版本、擬定版本以及遷移範圍。您可以在應用程式線上運作時執行此檢查。在後端與擁有者停止後，選擇作業會在安裝鎖定下重複執行這些檢查。已停用叢集協調的獨立受監管背景工作程式（worker）會比對兩個發行版本中完整的 SQLite 遷移登錄檔。控制器、已加入叢集的背景工作程式，以及沒有明確受管角色的安裝，則會同時比對兩者的登錄檔。變更的背景工作程式遷移需要另行執行資料轉換。冷選擇（cold-selection）檢查成功並不代表與運作中的擁有者相容；請使用 `backend upgrade --check` 進行該項判斷。

暖後端（warm backend）審查要求控制器與守護者（guardian）上具備 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 會回報受審查的控制器、組態摘要以及確切的備份嘗試記錄。套用作業僅能透過其日誌修訂版號取消這些所屬的嘗試。候選版本在汰除前仍會驗證已凍結的檢查點；審查本身不會發佈復原憑證。未知的結果與新的備份嘗試會阻擋轉換。獨立的升級會在該命令中取得新的准入許可；單獨執行 `--check` 僅為檢查，並非永久性的核准。Fleet 與 local-sync 計畫則會在多次呼叫之間保留其已審查的授權。

對於支援的獨立服務，`omnitron backend guardian prepare <sealed-runtime>` 會記錄一份私有轉換計畫。`omnitron backend guardian apply <plan>` 會在保留執行擁有者與應用程式行程的情況下套用或接續該計畫。現有的後端發行版本會在更新後的守護者之下還原。

`omnitron backend schema prepare <sealed-runtime>` 會讀取主資料庫，並為經明確審查的相容新增項目儲存一份計畫。`omnitron backend schema apply <plan>` 會在共用遷移鎖定下套用或接續該計畫。回滾之後，`prepare <sealed-runtime> --from-plan <applied-plan>` 會將同一項已套用的擴充作業繫結至修正後的候選版本，同時檢查原始執行時期與確切的資料庫歷史記錄。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 在其兩個封裝發行版本之間進行升級或回滾時，必須指定該份完全相符的已套用計畫。舊版橋接、已變更的定義、外部資料庫與本機節點結構描述轉換皆會遭到拒絕。

**自 Omnitron 0.4.13 起：** `backend select <installed-sha256> --schema-plan <applied-plan>` 允許在已套用主資料庫擴充後進行冷選擇。它會檢查已發佈的私有收據、原始封裝發行版本、實際資料庫以及完整的遷移歷史記錄。後續的候選版本必須具備與計畫目標完全相同的主資料庫及節點遷移樹。此命令僅會檢查資料庫；既不會套用遷移，也不會核准新的擴充。實際的選擇仍需要後端與擁有者處於停止狀態。`--check` 亦會執行一般基礎設施審查，且在仍有其他未解決操作時可能會予以拒絕。

請使用候選版本的 CLI 執行 `backend upgrade --check`。它會在清空（drain）或委派之前檢查擁有者宣告的生命週期合約；不相容的擁有者需要進行有計畫的擁有者轉換。當後端回報相關資訊時，`backend status --json` 會包含 `execution.ownerCapabilities`。

### 在執行擁有者當機後復原 {#recover-after-an-execution-owner-crash}

擁有者非正常結束可能會留下仍在執行的應用程式行程。新的擁有者無法接管這些行程的原生行程控制代碼，而一般啟動程序會拒絕同一開機週期內的非正常結束收據。在停止存活的應用程式之前，請先保留當機證據，並準備節點專屬的清空與回滾作業。

在使用 launchd 的 macOS 或使用 systemd 系統服務的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 會封存一份私有復原計畫。請以逗號分隔清單提供所有記錄到的當機前應用程式、背景工作程式與後代 PID，包含非 Node 行程。該計畫會繫結行程生命週期、主機開機階段、已設定的服務、控制器日誌以及非正常結束的擁有者收據。Linux 亦會記錄已設定的 cgroups；macOS 則會記錄 launchd 網域、原生開機工作階段、觀察到的後代行程及其保留的行程群組。此命令僅會寫入私有計畫與封存記錄；不會開啟 SQLite、停止服務或向應用程式傳送訊號。已變更或舊版未封存的計畫需要重新準備。

在完成另行核准的清空作業後，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 會要求舊的擁有者身分皆已終止、兩項已設定的服務皆已停止、觀察到的擁有權群組為空、每個已記錄的生命週期均已結束，且核心中已不存在執行通訊端（socket）。若觀察結果未知或不完整，或組態、日誌、開機工作階段或計畫有所變更，復原作業將遭到拒絕。僅有經證實為陳舊的擁有者通訊端才可予以移除。原始的非正常結束收據將會被封存；絕對不會被修改為宣稱正常關機。

在 macOS 上，此項證明涵蓋所提供的身分、觀察到的後代行程以及保留的行程群組。一般 launchd 使用者沒有等同於 cgroup 的隔離機制：若某個行程已脫離並重新指定父行程（reparented），且從未記錄於該群組中，便無法可靠地加以偵測。請納入獨立記錄的後代行程並稽核清空作業；切勿將行程名稱搜尋無結果視為證據。原生的 `ps`、`launchctl`、`sysctl` 與 `lsof` 觀察作業皆必須全部成功。

macOS 開機圍欄（boot fence）使用 `kern.bootsessionuuid`，並與行程生命週期檢查共用。舊式的 `kern.boottime` 文字可能會在同一個核心持續運作期間發生飄移；時間戳記變更絕不能作為重新開機的證明。即使文字有所不同，異常的舊版收據仍需要明確的協調處理。新的計畫會繫結目前的 UUID，同時保留完整的原始收據及其雜湊值。基於開機時間文字的舊計畫必須重新準備。真正正常結束的舊版收據仍符合一般啟動資格。在舊版或格式錯誤的日誌寫入程式身分其 PID 仍存活期間，該身分會維持在未確認狀態；診斷資訊會說明此不確定性，且僅在確認其於原生層級終止後才會繼續進行復原。

相容的替換擁有者在啟動應用程式之前，會在核心鎖定下一次性取用該確認記錄。Linux 使用 `flock`；macOS 使用其原生的 `lockf`。Node 會在輔助程式結束後保留已鎖定的檔案描述子；行程終止時會釋放該鎖定，無須刪除鎖定檔案或信任陳舊的 PID。持久性的取用記錄亦可防止最終確認發佈失敗時發生重放（replay）。這些私有記錄可防範意外競爭與中斷的復原作業；但它們並非針對具有相同檔案系統 UID 之其他行程的驗證證明（attestation）。

啟動失敗需要一份新的計畫以及新的原生證據。沒有此復原合約的較舊執行時期，只能在替換版本完成真正的正常關機後才能進行還原。在另一次擁有者當機後，切勿承諾無條件的舊版二進位檔案回滾。目前尚未實作孤兒行程的自動接管。

請參閱[需求、首次轉換與復原](./backend-handoff.md)。

## 本機執行時期更新 {#local-runtime-updates}

`omnitron runtime` 負責原生構件驗證。`omnitron runtime update`
則負責對本機監管程序、Console 與已記錄的堆疊進行經審查的轉換。

| 命令 | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不執行候選版本的情況下，驗證密封檔案、連結、可執行位元與主機相容性 |
| `omnitron runtime update prepare <runtime>` | 安裝已驗證的候選版本，並記錄目前的安裝、堆疊選擇、基礎架構與復原計畫 |
| `omnitron runtime update apply <digest>` | 重新檢查並一次性套用該確切的 SHA-256 計畫 |
| `omnitron runtime update status [digest]` | 離線讀取持久性回執。若提供摘要，也會檢查已安裝的候選版本。 |
| `omnitron runtime update reconcile <digest>` | 在不停止、啟動或重播操作的情況下，接受已完整觀測到的服務中候選版本 |
| `omnitron runtime update recover <digest>` | 在關機前釋放中斷的準入許可，或在程序轉換後還原並檢查先前的安裝 |

若要在本機更新期間查看進度，請執行 `omnitron runtime update status`。
代理程式即使在常駐程式停止或候選版本無法使用時，仍可使用 `omnitron --json runtime update status --journal`
來讀取回執。
`receipt.phaseEnteredAt` 會記錄更新程式首次進入各個階段的時間。
若要取得已驗證的可執行檔路徑，請請求 `omnitron --json runtime update status <digest>`。

請從乾淨的 Omnitron 簽出目錄執行 Xec 以準備更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在套用之前，請先檢閱傳回的範圍、就緒條件與復原限制。`pnpm exec xec update local-sync --review <digest>` 會執行
轉換，且可能會重新啟動列出的應用程式。收到中斷的回應後，請檢查
`pnpm exec xec update local-sync --status`；切勿
重複執行不確定的操作。若候選版本已提供經審查的狀態，
請使用 `pnpm exec xec update local-sync --review <digest> --reconcile`。
還原則使用 `pnpm exec xec update local-sync --review <digest> --rollback`。
快取目錄必須為目前使用者私人專用。對於相同的 commit 與原生 Node 產生器，Xec 會重複使用已驗證的執行時期；若簽出內容有變更，則需要重新準備。在開發簽出目錄中，它也會探索符合該確切 commit、平台、架構與 Node 版本的已完成本機發行組建。
位元組會在使用前於本機完成驗證，無需再次建置、複製封存檔或發出 CI 請求。若選取的構件無效，驗證將會失敗，而不會靜默退回使用其他組建。準備作業不會啟用該執行時期。

**自 Omnitron 0.4.13 起：**主機準備作業會保留其已驗證目標的程序本機檔案系統證明。重複使用時會檢查每個項目的識別身分、權限、擁有權與變更時間，而不必重新讀取相同內容。任何檔案、連結或資訊清單的變更都會使該證明失效；還原舊的位元組無法使其恢復有效。新的程序或獨立複本會各自進行驗證。序列化的路徑與 SHA-256 絕對不會授權略過驗證。

封裝作業最多會同時複製四個獨立套件。安裝作業最多會同時排清 16 個一般檔案，接著在子系完成後再處理目錄。每個階段都會等待其已準入的 I/O 完成後才傳回失敗，且安裝僅會在驗證與持久性均成功後才予以發布。這些上限可減少循序作業，同時不影響備份、即時狀態或回復準入檢查。

在包含 `1ffcb13c` 的 Omnitron 存放庫組建中，`local-stage` 會在安裝好密封執行時期後立即傳回安裝回執。`local-sync`
則會傳回準備好的計畫以供檢閱。另有獨立程序會回收暫存組建目錄。檢查清理狀態時，請保持使用相同的 `OMNITRON_DEV_CACHE`。

執行 `pnpm exec xec update local-cleanup --status` 可查看每個已註冊的工作區、其上次移除嘗試與任何錯誤。中斷後，請執行
`pnpm exec xec update local-cleanup` 以繼續作業。背景工作程序會在移除前檢查目錄的識別身分與組建鎖定。在整個清理過程中，已安裝的執行時期與更新回執皆會維持可用。

準備作業對於執行中的工作而言是唯讀的。其計畫會明確列出套用更新時可能會取消的本機擁有之備份嘗試。還原作業、結果未知的作業，以及未經確認為本機擁有的操作仍會封鎖準入；它們絕對不會被視為已成功取消。

在整個最終驗證期間，準備好的應用程式健康狀態將作為驗收底線。執行 `apply` 時，若健康狀態變差，系統會在準入或程序變更前予以拒絕；經審查的計畫不會被較弱的基準線取代。僅有狀態改善時會保留原始摘要。其他變更（包含應用程式世代、組態、角色與基礎架構）仍需通過現有的檢查。這並不代表背景工作程序輪替與較早的計畫相容。請參閱[實作與啟用邊界](./backend-handoff.md#choose-the-update-mechanism)。

私有重新啟動快照會保留其完整的完整性摘要。比較其重新啟動意圖時僅會排除專案的 `loadedAt` 時間戳記，因此重新載入相同的定義不會使計畫失效。組態、啟動順序、環境、發行版本選擇以及擁有者／清冊識別身分仍維持綁定。

最終驗收會在單一 15 分鐘的期限內，觀測角色、應用程式、健康狀態、原始碼監看、保留的啟動定義、Console 與原生容器。
明確處於擱置中的啟動或就緒觀測可在該時間預算內完成穩定。若意圖變更或出現外部擁有權，系統會立即拒絕。讀取遺失或觀測逾時會記錄 `recovery-required`，而不會自動汰除可能處於健康狀態的候選版本。請檢查回執並協調完整的服務狀態，或請求復原；這兩項操作皆不會重複執行不確定的啟動。

以 `af43c7e3` 建置的 CLI 會在 `details.timeoutMs` 中回報逾時的時間預算。
當子系統提供擱置中的觀測時，`details.lastObservation`
會識別其階段、原因與任何回報的 PID。當您離線檢查更新時，相同的原因也會出現在
`receipt.error` 中。`console` 觀測可識別擱置中的 Console 發布。`applications` 觀測則可指出正在等待新程序世代的應用程式名稱。

套用經審查的摘要時，首先會記錄 `draining`。在包含
`d52ccdde` 的組建中，帶有 `consolePublication` 的計畫會在目前的 Console 與應用程式仍在提供服務時，配置新的 nginx 容器。其原生 ID、連接埠、組態與掛載的組建必須與計畫相符。回執會在 `consoleAllocation.target` 中記錄配置開始與結束的時間。一旦舊的 Console 釋放其位址，控制器便會啟動該同一個容器，並透過 HTTP 讀取其組建戳記。遺失的 Docker 回應會依據已記錄的 ID 進行核對協調。

在執行 `d52ccdde` 的 macOS 執行個體上，launchd 可能會在原始 nginx 容器仍佔有 Console 名稱與連接埠時完成停止服務。在該情況下，更新會回報 `The canonical Console belongs to another allocation` 並暫緩啟動應用程式。在此組建上，相同的錯誤也可能會封鎖復原作業。在排程由操作人員協助的復原前，請先檢查 `plan.consolePublication.containerId` 中的原始 ID、配置回執以及透過 HTTP 提供的組建。在確立服務身分之前，請保留現有容器及其組態。

以 `d1068168` 建置的協調器會在受監管的關機後，驗證是哪個容器佔有公開名稱。它會在啟動選定的控制器之前，依據完整的 Docker ID 釋放經審查的前代容器。若 Docker 遺失回應，復原程序會使用相同的汰除回執來觀測該 ID。若公開名稱下出現不同的容器，將會封鎖該操作。重新檢查已就緒的配置時，會保留其首次就緒的時間。

在準入時，控制器會暫停新的備份，並可取消計畫中所列未完成的嘗試。已經完成的嘗試只會進行觀測而不會重播。接著，控制器在停止任何程序前，會要求全新的復原憑證與未變更的重新啟動意圖。若出現新的備份嘗試或作用中修訂版本已變更，則需要重新審查。服務中的控制器會針對此準入合約宣告 `runtimeRestartAdmissionProtocol: 1`。

此暫停狀態可在後端替換後持續保留：新的控制器在還原排程與允許備份效果之前，會讀取相同的原生更新回執。即使 CLI 回應遺失，已儲存的排程也會在 `accepted`、`rolled-back` 或 `aborted` 寫入保存後恢復執行。在暫緩期間，單一限定範圍的觀測器會在一秒後重新檢查回執。它絕不會清除未知的備份宣告或重寫操作人員的排程。`omnitron backup schedules` 會回報此暫停狀態；其 JSON `admission` 欄位會包含更新摘要／階段，或在證據遺失或無效時包含 `unconfirmed` 原因。

若準入在關機前失敗，更新會釋放自身的暫停並記錄 `aborted`；應用程式會繼續執行而不會進行回復重新啟動。若釋放確認訊息遺失，回執中會保留 `draining`。復原該階段僅會釋放同一計畫的準入許可，而不會停止或還原應用程式。`omnitron backend status` 會持續回報所有活動與復原封鎖項目。

回復後端也必須支援經審查的堆疊啟動，除非每個堆疊都已具備確切保存的基礎架構保留審查。安裝新的候選版本並不會為先前的執行時期新增此能力。對於較舊的安裝，請先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 檢查僅限後端的轉換。
在審查並啟用該轉換後，再重新準備 `local-sync`。
僅限後端的步驟會保留擁有者與應用程式；後續的本機計畫則會涵蓋其重新啟動，並保留已升級的後端以供擁有者回復使用。
關於其範圍與復原合約，請參閱[後端交接](./backend-handoff.md)。

程式化驗證器會從 `@omnitron-dev/omnitron/runtime-artifact` 匯入 `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、
`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest` 或
`runtimeDigestRecord`。
`inspectRuntimeArtifact` 會為已驗證的檔案系統快照（`RuntimeArtifact`）傳回 `assertUnchanged()` 檢查。變更後的快照會使證明失效；它並非可持久執行或啟用的授權。

## 追蹤部署 {#trace-a-deployment}

開啟 **Projects → Deployments** 並選取目標堆疊。將版本（release）ID 與接收端對應到您正在追蹤的操作。傳輸完成僅代表已送達；請在關閉視窗前，檢查啟動狀況以及各世代（generation）的健康狀態。

| 階段 | 命令與佐證 |
| --- | --- |
| 建置 | `omnitron release plan-build <project> <stack>` 會針對選定的發行者（issuer）以及固定的專案與框架提交（commit），寫入一份 Pipeline 定義。請在儲存前先檢視其輸出檔案。 |
| 檢查 | `omnitron pipeline show <id>` 會讀取已儲存的定義，其中包含環境變數值；請妥善保密該輸出內容。若要查看執行狀態，請使用 `omnitron pipeline status <runId>`。 |
| 驗證復原複本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 會驗證已註冊節點上已停止的 PostgreSQL 與 MinIO 複本。 |
| 演練遷移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 會使用該實體驗證執行紀錄。接著，`omnitron stack rehearse-migrations <project> <stack> <release>` 會在該私人複本上執行經審查的應用程式登錄表。 |
| 測試寫入後的回退 | `omnitron stack plan-recovery <project> <stack> <release>` 會產生一份繫結至回退版本、探針提交（probe commit）與 QA 節點的定義。其 QA 步驟會使用固定的驗證器與輸入來執行 `omnitron pipeline qualify-recovery`。 |
| 檢查准入 | `omnitron stack check-release <project> <stack> <release>` 會回報目標是否接受此版本。請在停止任何服務前，先檢視其阻礙項目。 |

### 復原遺失的回覆 {#recover-a-lost-reply}

請先使用 `omnitron pipeline reconcile <runId>` 檢查原始執行紀錄。協調（reconciliation）會讀取收據（receipt）。單憑遺失回覆本身，無法判斷接收端是否已經執行動作。

- 針對選定的版本，請使用 `omnitron stack confirm-start <project> <stack>` **確認正在執行的世代**。請提供原始的 `--release`、`--manifest` 摘要（digest）與 `--node-id`。這會檢查執行中的應用程式，而不會另外啟動複本。
- 若為完整停止操作，請使用 `omnitron stack confirm-stop <project> <stack>` **確認原始操作**。請將 `--operation`、`--source-node` 與 `--source-host` 對應至經審查的停止操作。
- 若為中斷的本機更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 會預覽在前置條件失敗後遭到略過的應用程式。請先驗證建議清單，再提供 `--review`。

### 檢查中斷的安裝 {#inspect-an-interrupted-installation}

若被動階段（passive stage）發生中斷，請由具資格的檢查人員使用 `omnitron fleet rollout inspect-stage-fence <node>`。對應的 Linux 管理員命令為 `omnitron service inspect-stage-fence`。請保留觀察結果並驗證主機與重新開機佐證後，再使用 `omnitron fleet rollout recover-stage-fence` 或其本機對應命令 `omnitron service recover-stage-fence`。

`omnitron service recover-installation` 會檢視已失效的安裝程式及其租約（lease）。僅應在已登錄的執行個體上淘汰經審查的租約。內部的 `omnitron fleet retain-bundles` 步驟屬於受管理的工作流程；請將其收據與該次執行紀錄一併保留。

## 常駐程式生命週期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在背景啟動常駐程式。會自動偵測目前工作目錄或任何上層目錄中的 `omnitron.config.ts`。

| 選項 | 效果 |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>` | `omnitron.config.ts` 的明確路徑 |
| `-p, --project <name>` | 初始專案名稱（預設：從 CWD 自動偵測） |
| `-f, --foreground` | 將常駐程式附加至終端機或監管程式執行 |
| `--no-infra` | 略過 Docker 基礎設施佈建 |
| `--no-watch` | 停用整個常駐程式的檔案監看功能 |
| `--master` | 首次執行：設定為叢集中的 master |
| `--slave [host:port]` | 首次執行：設定為 slave；可選填 master 位址 |
| `--webapp` / `--no-webapp` | 切換是否自動啟動主控台 UI |

前景啟動會將控制權交還給常駐程式生命週期，而非 CLI 結束處理常式。該程序在初始化後會繼續提供 RPC 服務，並由 Titan 處理其關閉流程。如果常駐程式已在執行中，再次執行 `up --foreground` 會回報該狀態並直接返回，不會啟動第二個控制器。

### `omnitron down` {#omnitron-down}

停止常駐程式 — 優雅地停止此獨立安裝環境所擁有的每個受管理專案、堆疊與基礎設施容器。支援全域 `--json` 旗標，若關閉失敗或無法連線至常駐程式，則會以非零結束碼結束。

### `omnitron release preflight` {#omnitron-release-preflight}

檢查建置工具的可用性、已設定的建置器（builder）容量、進行中與排隊中的工作，以及對共享存放區發佈的支援狀況。支援 `--json` 以便用於 CI 或 Pipeline 閘道（gate）。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器的建置工作，可選擇限制為單一已註冊的 `[project]`。支援 `--json` 以便用於代理程式（agent）或 CI 用戶端。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

依 ID 讀取單一建置工作，包含其閘道、進度與最後一次錯誤。傳入 `--follow` 可持續觀察階段轉換，直到該工作底定；支援 `--json`。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

依 ID 取消一個排隊中或執行中的建置工作，且不會干擾其他專案所持有的運算插槽（slot）。支援 `--json`。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用與 Console 部署對話方塊相同的唯讀方法，讀取本機或遠端堆疊的部署准入決策。支援 `--json`，且在遭到拒絕時會以非零結束碼結束。

| 選項 | 效果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：檢視在相同擁有者與保留的容器上進行的應用程式重新啟動 |
| `--prepared <digest>` | 重新檢查確切的已備妥替換來源 |
| `--recovery-release <id>` | 檢視已取得在遷移後結構描述（schema）上寫入資格的回退版本 |
| `--recovery-run <uuid>` | 復原版本的原生資格驗證執行 ID |
| `--recovery-probe <commit>` | 經資格驗證的應用程式復原探針之完整 Git 提交雜湊 |
| `--first-write` | 檢查受監管的應用程式與累加式遷移（additive migration）的首次寫入准入資格 |
| `--verify-run <uuid>` | 在首次寫入檢查期間重新讀取原生的已關閉實體複本 |

### `omnitron ping` {#omnitron-ping}

探測常駐程式是否在其 socket 上回應。結束碼 `0` 表示可連線；非零表示常駐程式已停止或無法連線。支援 `--json`。

### `omnitron kill` {#omnitron-kill}

當 `omnitron down` 沒有回應時，強制終止本機常駐程式。此操作不會進行優雅的應用程式排空（draining）；執行後請檢查執行中的程序與擁有者收據。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向作業系統註冊平台的程序。在常駐模式（resident mode）下，擁有者（owner）會保持應用程式執行，而獨立的守護程式（guardian）則會監管後端。在耦合模式（coupled mode）下，常駐程式同時也擁有應用程式程序，因此其故障可能會中斷這些應用程式。作業系統監管與應用程式監管各自承擔獨立的職責。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron service install` | 註冊作業系統監管；常駐模式需要後端與擁有者皆已停止 |
| `omnitron service install --prepare` | 在不停止程序的情況下，準備獨立的擁有者/後端服務定義 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 與選定的守護程式/後端分開準備已安裝的擁有者版本 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 專用的 Linux 服務帳號會發佈其已檢查的監管紀錄並保留前一筆紀錄。 |
| `omnitron service system-pair <action>` | 主機管理員會檢視、安裝或啟動專用的 systemd 配對。安裝與啟動皆需要完全相符的審查結果。 |
| `omnitron service uninstall` | 停止受監管的常駐程式並移除服務 |
| `omnitron service status` | 顯示作業系統是否正在監管，以及其回報的狀態 |

準備階段預設會將兩個角色皆設定為選定的封裝執行時期（sealed runtime）。`--owner-runtime` 可依完整的 SHA-256 雜湊值選取另一個已安裝且經過驗證的擁有者。其原生可執行檔與宣告的功能必須滿足選定的後端需求。在經審查的關機之後，請使用相同的擁有者雜湊、選定的後端雜湊與服務範圍（scope）進行安裝。若要檢視不同的已安裝角色，請在停止狀態下重複執行 `service install --prepare`。已儲存的計畫必須仍屬於相同的執行個體、執行目錄、範圍與原生服務；其經過驗證的私人環境會被完整保留，包含目前 shell 中不存在的機密資訊（secret）。無效的已儲存紀錄將拒絕準備。安裝作業會在執行時期操作鎖定（runtime operation lock）下維持嚴格的角色比對，並要求程序已停止且原生服務處於靜止（quiescent）狀態；僅缺乏 PID 並不足夠。安裝作業不會自動停止服務、選擇備援版本，或自動升級舊擁有者的功能。僅針對後端的更新請使用 `backend upgrade` 並保留目前的擁有者。

| 平台 | 寫入的內容 |
| -------- | --------------- |
| macOS | 位於 `~/Library/LaunchAgents/dev.omnitron.daemon.plist` 的 LaunchAgent |
| Linux | 位於 `~/.config/systemd/user/omnitron-daemon.service` 的 systemd 使用者單元（user unit） |

**僅在異常當機時才會重新啟動**，因此 `up` 與 `down` 仍保有其原本的語意。優雅的 `omnitron down` 會以結束碼 0 結束並保持停止；當發生當機或收到 `SIGKILL` 時則會異常結束並由系統重新啟動（在 launchd 上為 `KeepAlive={SuccessfulExit:false}`，在 systemd 上為 `Restart=on-failure`）。安裝服務並不會讓 `down` 失去作用。

在耦合模式下，監管程式執行的就是 `omnitron up` 所分支（fork）執行的同一個 `daemon-entry.js`——即單一常駐程式程式碼路徑搭配兩種啟動器——且該進入點持有單一執行個體 PID 防護（pid guard），因此兩者永遠不可能同時繫結。

## 開發 SDK {#development-sdk}

從 Omnitron 0.4.9 起，啟動或重新啟動原始碼應用程式時，會在啟動前重新整理其現有的 esbuild context。即使應用程式原始碼檔案未變更，系統仍會重新解析已修復的套件安裝。CLI 與 RPC 僅在確認應用程式處於線上狀態時才回報成功；在重試之前，請先檢查失敗或進行中的啟動作業。

| 指令 | 結果 |
| --- | --- |
| `omnitron sdk init` | 準備使用端工作區 pnpm hook 與發佈鎖定檔案（lockfile） |
| `omnitron sdk dev [checkout]` | 選取本機 SDK 並進行監看；`--stack <name>` 可啟用重新整理受監看的本機應用程式 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 建置 SDK、在經過審查的基礎設施上啟動已停止的本機工作樹並持續監看。若僅需單次執行，請加上 `--no-watch`。 |
| `omnitron sdk status [--stack <name>]` | 驗證匯入（import）並顯示作用中的來源。對於堆疊（stack），會將其 SDK 輸出與目前的擁有者世代（owner generation）和已記錄的重新整理收據進行比對。支援全域 `--json`。 |
| `omnitron sdk prepare [checkout] --check` | 檢查下一個開發選取項目是否需要復原快照（recovery snapshot）。省略 `--check` 可在使用端提供服務期間保留該快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 根據擁有者檢查已記錄的 SDK 啟動狀態。省略 `--check` 可確認已認可的啟動作業。 |
| `omnitron sdk adopt --stack <name> --check` | 在使用端已停止的情況下審查目前的檔案。`--review <digest>` 會接受經過審查的狀態，並將先前不確定的嘗試保留在歷史記錄中。 |
| `omnitron sdk registry` | 還原凍結的登錄檔（registry）安裝 |
| `omnitron sdk vendored` | 還原已提交的 SDK 封存檔（archive），並驗證其鎖定檔案完整性、已安裝檔案及傳遞性相依套件 |
| `omnitron sdk recover [--stack <name>]` | 在不重新建置或安裝的情況下，還原保留的 SDK 位元組與相依性繫結 |

每個指令皆接受 `--project-dir <path>`。開發人員的選取項目僅限本機使用。監看器會在 `sdk dev` 的前景執行；儲存選取項目並不會建立背景監看器。請保持該指令執行，或在結束後重新啟動它。

`recover` 需要具備已驗證檔案擁有權的保留轉換（retained transition），且原始碼應用程式必須處於停止狀態。搭配 `--stack` 時，它也會檢查指定的本機堆疊。若在建置或安裝中斷前未記錄檔案擁有權，它會拒絕覆寫無關的編輯內容或輸出。復原作業僅會還原位元組與繫結；不會重新啟動應用程式或認證其就緒狀態。在繼續工作前，請先檢查 `sdk status` 與經過審查的堆疊狀態。

從 Omnitron 0.4.9 起，`sdk status` 也會驗證目前的 Turbo 建置輸入、原生 Node producer 與輸出摘要（digest）。僅當這些項目與儲存的建置檢查點（checkpoint）相符時，才會回報目前建置為最新狀態。若原始碼或相依性已變更、建置未完成或檢查點過舊，則需要執行 `sdk dev` 重新建置；檢查作業永遠不會安裝、建置或重新啟動應用程式。

SDK 監看功能使用 Xec Loader 進行檔案系統觀測。從 Omnitron 0.4.9 起，受監看的目錄與共用檔案會遵循 Turbo 任務圖（task graph）；由 Turbo 輸入決定某項變更是否需要重新建置。請在 Turbo 中宣告建置輸入，包含產生器（generator）與共用組態。不受支援或無界限（unbounded）的監看根目錄將會產生明確的錯誤。系統能偵測原子性儲存（atomic save）、合併變更，並在建置完成後處理建置期間所做的編輯。產生的輸出與已安裝的相依套件不會觸發重新建置迴圈。取消作業時會關閉監看器，並等待作用中的建置完成穩定。
請參閱[本機 SDK 開發與登錄檔部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 專案管理 {#project-management}

*專案*是指包含多個具名堆疊（stack）的單一儲存庫（repository）。只需註冊一次儲存庫；子目錄組態會將堆疊貢獻給該擁有者。關於組合與安全整合的方式，請參閱[專案與堆疊](./projects.md)。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 註冊儲存庫一次 |
| `omnitron project configuration list <project>` | 列出擁有的組態來源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 匯入所有來源堆疊；選用的 `--registration` 可保留較舊的命名空間 |
| `omnitron project configuration detach <project> <name>` | 在不重新啟動應用程式的情況下，將已匯入的來源還原為獨立註冊項目 |
| `omnitron project topology`（選填專案，`--stack <name>`） | 已組態的相依性與覆蓋率警告；支援全域 `--json` |
| `omnitron project list`（別名 `proj list`） | 列出已註冊的專案 |
| `omnitron project remove <name>` | 取消註冊（不會刪除檔案） |
| `omnitron project scan` | 掃描應用程式啟動程序（bootstrap）並回報其基礎設施需求 |

別名：`omnitron proj` 的功能與 `omnitron project` 相同。

## 堆疊管理 {#stack-management}

*堆疊*（stack）是專案中具名的環境（常見值：`dev`、`staging`、`prod`）。堆疊會將部署與基礎設施限定在專案應用程式的子集範圍內。

| 指令 | 效果 |
| ---- | ---- |
| `omnitron stack list [-p project]`（別名 `stacks list`） | 列出所有專案中的全部堆疊（可用 `-p, --project` 篩選） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 建立新堆疊（`-t, --type local\|remote\|cluster`，預設為 `local`；`-a, --apps` 為逗號分隔的名稱或 `all`，預設為 `all`） |
| `omnitron stack delete <project> <stack>` | 刪除堆疊 |
| `omnitron stack status <project> <stack>` | 堆疊內各應用程式的狀態 |
| `omnitron stack progress <project> [stack]` | 每個堆疊、節點與應用程式的最新遠端傳輸觀測結果，包含其操作 ID 與任何發行版本 ID |
| `omnitron stack diagnose <project> <stack>` | 啟動前的唯讀先決條件檢查與規劃變更 |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | 管理員預覽或確認[保留容器的觀測結果](#revalidate-local)。維持應用程式原本的停止或執行狀態。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--review <digest>]` | 管理員針對執行中且保留容器的本機工作樹堆疊，預覽或確認[本機閘道 Lua 重新載入](#reload-local-gateway)。 |
| `omnitron stack prepare-release <project> <stack> <release>` | 從已設定的存放區擷取遺失的發行版本、檢查目標准入資格，並在本機堆疊上暫存封存檔 |
| `omnitron stack start <project> <stack> [--release <id>]` | 啟動堆疊。明確指定的發行版本會成為持久化的本機選擇，後續啟動將重複使用該版本。 |
| `omnitron stack start <project> <stack> --working-tree` | 從已註冊的原始碼啟動已停止的本機堆疊，並清除其發行版本選擇。僅限發行版本的堆疊會拒絕此選項。 |
| `omnitron stack resume <project> <stack>` | 在已確認的叢集停止後，於節點上恢復保留的發行版本。部分完成或未確認的結果會以非零結束碼退出。請在 `--json` 輸出中檢查每個節點。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 檢查每個目標。預設行為會停止應用程式與容器，同時保留磁碟區。加上 `--keep-infrastructure` 可僅停止應用程式，並保留容器與擁有權。執行時請使用相同的模式與摘要（digest）。 |
| `omnitron stack runtime <project> <stack>` | 顯示執行時期詳細資訊（容器、連接埠） |

僅停止應用程式的維護性停止同時會停用自動應用程式恢復，並保留所選的發行版本。後端或擁有者重新啟動時不會再次將其啟動；請明確使用 `stack start`。兩種停止模式共用相同的權限、檢閱、執行圍欄（execution fence）與個別節點回執。無法確認保留狀態的舊版遠端節點會阻擋準備流程，而不會採用破壞性的備援做法。請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

### 本機 Docker 重新啟動後 {#revalidate-local}

如果相同的容器再次恢復健康狀態，但其觀測到的世代（generation）已變更，管理員可以在執行中的後端上檢閱相關證據。這需要一個擁有自身基礎設施的已註冊本機堆疊、保留的配置（allocation），以及現有的保留啟動核准。

```bash
omnitron --json stack revalidate sample dev
```

比對預覽中的專案、堆疊、容器 ID 與變更內容。在決定是否確認之前，請先檢查 `data.launch`。

| 變更項目 | `data.launch` | 確認後的效果 |
| --- | --- | --- |
| 核准項目仍然相符 | `unchanged` | 已儲存的啟動核准保持有效。 |
| 僅原生觀測結果不同 | `renew` | Omnitron 會使用該觀測結果續訂核准。 |
| 無法從新證據重現先前的啟動 | `separate-review-required` | 監控系統會接收新的觀測結果。已儲存的啟動狀態保持不變。 |

如果啟動需要單獨檢閱，請使用 `omnitron stack start sample dev --infrastructure preserve --dry-run` 進行檢查。

若要確認，請將確切的 `data.digest` 傳遞給 `omnitron stack revalidate sample dev --review <digest>`。這會再次檢查容器。若出現替換容器，或擁有者、組態或 ingress 繫結有所變更，將會阻擋確認。這兩個步驟都不會啟動應用程式、佈建容器、選擇發行版本或執行遷移（migration）。

### 重新載入本機閘道 Lua 模組 {#reload-local-gateway}

在執行中、獨立擁有且保留閘道容器的本機工作樹堆疊上，管理員可以在兩個不同的 40 字元 Git 提交之間，檢閱並重新載入單一現有且已變更的 `lua/*.lua` 檔案（權限模式 `0644`），而無需停止應用程式或替換容器。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

預覽會從本機 Git 物件讀取這兩個提交，驗證 HEAD、Git 索引與即時掛載的檔案是否符合 `--to`，驗證四個唯讀閘道掛載（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），並傳回 `operation: "reload"`（或在先前已確認的重新載入僅等待監控協調時傳回 `"adopt"`）以及 64 字元的 SHA-256 `digest`。使用 `--review <digest>` 進行確認：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重新載入會測試 OpenResty 組態、在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下記錄私密意圖回執、傳送一次 `HUP` 訊號、等待同一個主程序下的替換工作程序就緒，並僅在 `launch` 為 `renew` 時續訂已儲存的啟動核准。如果在確認期間遺失 RPC 確認回應，CLI 會以非零結束碼退出並顯示 `outcome: "unknown"`，且不會自動重試；在採取其他動作之前，請先檢查堆疊並再次預覽。

### 使用保留的基礎設施重新啟動 {#restart-with-preserved-infrastructure}

對於保留的發行版本，請在執行前先檢查保留啟動：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在完成檢閱的停止後，請將傳回的摘要用於該次確切的啟動：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留啟動會重新檢查發行版本准入資格與原生基礎設施證據。它會略過佈建、設定、遷移、靜態資源上傳與環境佈建；若有任何不相符，將會拒絕啟動。執行時期或已安裝路徑的變更可能會使先前的摘要失效，進而需要重新檢閱。

`stack stop --keep-infrastructure` 會持久化選擇保留原則。一般的啟動或自動啟動無法在未經告知的情況下以協調（reconciliation）取代它。明確指定的 `--infrastructure reconcile` 是需要單獨檢閱的佈建、設定與遷移操作。關於責任邊界，請參閱[基礎設施擁有權](./infrastructure.md#infrastructure-ownership)。

在首次啟動前或變更環境後：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

相同的報告也會顯示在 Console 的 **Stacks → Diagnose** 下。JSON 格式包含 `checkedAt`、`durationMs`、`status`、結構化的 `checks` 以及明確的 `deferred` 涵蓋範圍。結束碼 `0` 表示先決條件檢查通過（可能包含計畫中的建立或下載）；`1` 表示發現阻擋因素；`2` 表示證據不完整或請求失敗。先決條件檢查通過並不保證資料庫遷移或應用程式啟動一定成功。此指令不會執行任何佈建或遷移。

本機 Docker 檢查包含已宣告的容器擁有權、規格變更、健康狀態、映像檔與具名磁碟區可用性、繫結掛載（bind mount）以及主機連接埠衝突。遠端目標主機的檢查仍明確標示為不完整；`infra inspect` 與 `node check` 可提供互補的證據。專案組態指的是守護行程已載入的組態；編輯專案組態檔後請重新載入。

### 將已停止的堆疊移至已檢閱的節點 {#move-a-stopped-stack}

| 指令 | 建立的狀態／結果 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在合格的建置機器上擷取可攜式部署宣告。 |
| `omnitron stack review-host-bindings <project> <stack>` | 讀取發行版本與接收端點的公開主機組態及單元摘要。 |
| `omnitron host-config attest <profile>` 與 `omnitron host-config receive <ticket>` | 證明已安裝的私密組態，並授權在 Linux 接收端點上進行短期被動安裝。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收端點的憑證（ticket）安裝已檢閱的主機組態。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用從標準輸入讀取的加鹽指紋（salted fingerprint），針對錢包檢查已發行的 Monero 主網子地址。 |
| `omnitron stack select-placement <project> <stack>` | 檢閱已停止堆疊的發行版本與接收端點。將傳回的摘要傳遞給 `--review` 即可記錄該配置位置（placement）。 |

配置位置決定會識別目標位置。啟動後請驗證執行時期健康狀態與應用程式資料。[發行版本生命週期](./releases.md)

## 應用程式生命週期 {#app-lifecycle}

`omnitron watch` 控制單一應用程式的原始碼監看。使用 `omnitron watch status <app>` 檢查其註冊狀態，使用 `omnitron watch suspend <app>` 在處理程序執行期間暫停監看，並使用 `omnitron watch resume <app> <receipt>` 恢復該註冊以偵測後續變更。

這些指令接受一個 `[app]` 引數。若未指定應用程式，則會對**所有**受管理的應用程式執行操作。

`start`、`stop` 與 `restart` 在 0.4.9 版中使用文字輸出。它們在開始執行動作前會拒絕 `--json` 與 `OMNITRON_OUTPUT=json`。請使用 `omnitron list --json` 來取得結果應用程式狀態的結構化觀測。

| 指令 | 效果 |
| ---- | ---- |
| `omnitron start [app]` | 透過執行中的守護行程啟動具名應用程式。全域啟動亦可啟動已停止的守護行程。 |
| `omnitron stop [app] [-f]` | 停止所選的應用程式。傳入 `--force` 可請求強制停止。 |
| `omnitron restart [app]` | 停止後再啟動 |
| `omnitron reload [app]` | 一次一個子處理程序地重新載入具名受監管應用程式。傳統應用程式會直接重新啟動。目前的批次指令會觸發完整重新啟動。 |

請使用完整應用程式名稱（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`），將請求限定於單一處理程序群組。現有應用程式會使用其已註冊的啟動定義，在專案重新載入後亦然。若兩個堆疊共用相同的簡稱，操作人員必須選擇完整名稱。當遺失已註冊的控制代碼（handle）時，start 與 restart 會接受來自對應專案與堆疊的宣告。如果具名啟動無法連線至守護行程，它會以錯誤結束。使用 `omnitron up` 啟動守護行程時，也能同時啟動其已設定的堆疊。使用 `omnitron stop all` 可針對所有受管理的應用程式進行操作。這些操作都需要有正常回應的守護行程。start 與 stop 會在連線失敗時回報非零結束碼。在 0.4.9 版中，restart 在回報守護行程無法使用後仍可能傳回結束碼 0；請確認觀測到的應用程式狀態，而非僅依賴該結束碼。如果在傳送請求後連線中斷，請先使用 `omnitron list` 檢查再重試。若要明確關閉守護行程，請使用 `omnitron down`。

具名 `stop` 僅控制目前的處理程序群組；它**不會**在已啟用的堆疊中持久化排除該應用程式。後續的堆疊啟動或開機復原仍可能再次啟動該應用程式。請勿將成功的停止回執視為連接埠或工作負載身分會持續保留給替換項目的保證。`stack stop` 會為**整個堆疊**記錄持久化意圖；它不能替代在同層應用程式保持作用中時僅排除單一應用程式的做法。[限定範圍的擁有者合約](./backend-handoff.md#owner-compatibility)提供了底層圍欄，但公開的個別應用程式生命週期尚未開放該保證。

## 資訊 {#information}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron list`（別名 `ls`） | 每個應用程式一行，接著每個拓撲程序各一行 |
| `omnitron status` | 全常駐程式概覽（應用程式、運作時間、leader、基礎設施） |
| `omnitron config [--json]` | 印出解析後的生態系設定 |
| `omnitron init [--force]` | 在目前目錄寫入入門範本。覆寫現有設定需要確認或明確指定 `--force`。 |
| `omnitron init --existing --check` | 預覽現有套件或工作區的框架宣告與設定。 |
| `omnitron init --existing` | 寫入空白的應用程式與堆疊設定以供註冊。 |

使用 Ctrl+C 取消覆寫提示會保留現有設定並以狀態碼 `130` 結束。非互動式替換則需要加上 `--force`。從 Omnitron 0.4.15 開始，`--automation`、`--database` 與 `--service` 可為新的[專案入門範本](./projects.md#choose-a-project)選擇獨立功能。對於現有工作區，請遵循[註冊導覽](./projects.md#bring-an-existing-project)。

**判讀 `omnitron list` 的子列。** 每個縮排的資料列都是應用程式程序拓撲中的一個項目，其中有兩個欄位傳達了單一數字無法表達的資訊。

集區項目（宣告 `instances > 1` 的項目）會執行多個程序，該資料列會印出其中一個 PID，因此也會印出即時工作程序數量：`transform (worker) ×2`。當該數量偏離拓撲所宣告的數量時，會以黃色顯示為 `×1/2`；`doctor` 也會將相同的偏移回報為一項診斷結果。

當沒有任何機制統計該列的重啟次數時，`RST` 會顯示 `-` 而非 `0`。監督程序會為每個子程序保留重啟次數計數，而集區並非監督程序的子程序，因此對集區資料列而言，如實的呈現方式即為未追蹤。若顯示 `0`，會讓「從未重啟」與「未進行計數」看起來完全相同。

`UPTIME` 是該列所印出 PID 對應程序的運作時間，而非整個應用程式的運作時間。在已運作一週的應用程式下，若某個子程序於一小時前重啟，其顯示值即為一小時。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

此指令使用與 Console **System** 相同的有界收集器（bounded collectors）。具名節點會透過已驗證的網狀網路進行查詢。JSON 輸出包含目標、收集時間、完整性以及完整快照。可檢查 `snapshot.unanswered` 以了解個別收集器的失敗情況。結束代碼 1 表示讀數無法取得、過期、不完整，或是主機時鐘超前過多。JSON 仍會包含所有成功量測的數值。

堆疊啟動也會在 JSON 中公開其結果。`outcome: "confirmed"` 要求堆疊正在執行、所有回報的應用程式皆已上線，且沒有遺漏任何基礎設施或節點。部分回覆會包含受影響的資源並設定結束代碼 1。傳輸逾時會使結果保持未確認狀態。在重複請求之前，請先檢查堆疊與部署歷史紀錄。

## 監控 {#monitoring}

常駐模式使用獨立的 owner 與 backend guardian 服務。關於準備作業、崩潰復原、系統範圍與 owner 故障邊界，請參閱[後端替換](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

即時追蹤紀錄檔。省略 `[app]` 可讀取常駐程式自身的紀錄檔。

| 選項 | 效果 |
| ------ | ------ |
| `-f, --follow` | 串流新產生的紀錄項目 |
| `-n, --lines <N>` | 顯示最後 N 筆項目（預設 `50`） |
| `-l, --level <lvl>` | 指定 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 的最低嚴重層級。使用 `unknown` 或應用程式定義的層級可進行精確比對。 |
| `-g, --grep <pattern>` | 依訊息正規表示式篩選 |
| `--file` | 從紀錄檔案讀取（當常駐程式離線時自動退回此模式） |
| `--node <name-or-id>` | 從單一已註冊的遠端節點讀取複寫紀錄；絕不會退回讀取本地檔案 |

進行正式環境診斷時，請使用完整的應用程式識別名稱：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 會透過註冊表解析節點名稱或唯一 ID 前綴，並使用與 Console 相同的 `OmnitronLogs.streamLogs` 合約。`--node` 與 `--file` 互斥。省略 `--node` 則代表本地機器。JSON 輸出會記錄來源與節點；空白結果並不代表沒有發生過任何請求。

### `omnitron monit` {#omnitron-monit}

互動式終端機儀表板，顯示即時的個別程序狀態、CPU、RSS 記憶體與重啟次數。按 `q` 離開；不接受 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

來自 `titan-health` 指標的常駐程式與應用程式綜合健康報告。省略 `[app]` 可取得完整的常駐程式摘要；支援 `--json`，且當整體狀態為降級（degraded）或不健康（unhealthy）時會以非零代碼結束。

### `omnitron metrics [app]` {#omnitron-metrics-app}

目前 CPU、記憶體、延遲、RPC 計數器以及指標儲存確認（`storage.status`）的快照。支援 `--json`。

| 選項 | 效果 |
| --- | --- |
| `--local-postgres-waits` | 使用本地控制平面 PostgreSQL 設定檔檢查彙總等待時間與資料表計數器 |

### `omnitron health-check [app]` {#omnitron-health-check-app}

檢查應用程式回報的健康狀態、宣告的就緒狀態（readiness）以及 HTTP/TCP 可用性。即使程序仍在執行或回傳 HTTP 200，也無法覆寫失敗的應用程式檢查。若未指定應用程式名稱，則會涵蓋所有本地應用程式與已宣告的堆疊基礎設施。

使用 `omnitron --json health-check [app]` 可取得相同的結構化報告。當任一檢查處於降級或不健康狀態時，人類可讀模式與 JSON 模式皆會以狀態碼 1 結束；JSON 輸出會保留各項檢查及其原因。

### `omnitron discover` {#omnitron-discover}

透過 `OmnitronDiscovery.scanAll` 掃描本地 Docker 容器與已註冊的 SSH 主機，以找出尚未納入註冊表追蹤的 Omnitron 受管程序與容器。在納管現有機群時非常實用。

## 擴展 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

調整執行中 bootstrap 應用程式內單一已宣告程序集區的大小。必須指定程序名稱；傳統應用程式與單例程序無法調整大小。數量必須為正安全整數。固定集區接受 1 至其設定的 `maxInstances`（若未設定上限則為宣告大小）。自動集區會保留其宣告的初始大小作為下限，並使用其設定的上限，若省略上限則為初始大小的四倍。

這會變更執行時期的成員數量，直到重啟為止。它不會改寫應用程式設定；重啟後會恢復為宣告的大小，且自動擴展仍保持啟用。結果會回報所選集區的觀測數量。針對代理程式（agents），`omnitron --json scale <app> <count> --process <name>` 會回傳請求內容、觀測結果以及 `lifetime: "until-restart"`。若已派送的請求逾時或結果未知，請在重試前先檢查該集區。

owner 必須通告 `processPoolResize@1`。較舊的 owner 會拒絕該請求且不會變更應用程式。僅更新後端並不會為執行中的 owner 新增此能力。

## 診斷 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

對整個安裝環境進行單次全面掃描，回報問題、識別問題的證據以及修復該問題的指令。

它會直接讀取資料庫而非透過常駐程式，因為即使結構描述（schema）遺失，常駐程式依然能正常回應 RPC。

**檢查項目。** 每筆診斷結果的 `id` 皆以其所屬領域開頭，因此下表即對應輸出中所使用的清單：

| 領域 | 檢查內容 |
| ---- | ---------------- |
| `daemon` | 是否回應、回應速度、最近是否曾重啟，以及是否正在彙總指標 |
| `app` | 受管應用程式及其子程序，以及它們宣告的連接埠與實際回應的連接埠是否一致 |
| `disk` | 執行個體檔案系統的可用空間，以及 Linux RAID 或 NVMe 健康狀態。[檢查儲存空間警示](./diagnostics.md#host-storage-health)。 |
| `infra` | 基礎設施容器、其健康狀態、公開的連接埠，以及脫離堆疊的容器 |
| `db` | 可連線性、常駐程式所需的資料表、待執行的遷移，以及過度膨脹而非單純龐大的資料表 |
| `build` | 比建置輸出更新的原始碼、從未建置過的原始碼，以及比目前執行建置更舊的常駐程式 |
| `webapp` | Console 是否正在提供服務，以及其代理伺服器能否連上常駐程式 |
| `logs` | 是否有單一訊息主導當日錯誤；是否出現無單一訊息主導但重複發生的情況；是否重複儲存相同紀錄行；是否有操作無限制重試 |
| `alerts` | 運算式永遠無法觸發的已啟用警示規則 |
| `metrics` | 是否有收到任何 CPU 或記憶體讀數 |
| `project` | 每個已註冊專案的設定，直接從檔案讀取而非向常駐程式查詢 |
| `auth` | 哪些 RPC 方法無需憑證即可回應，以及常駐程式是否可從本機以外的主機連線 |
| `doctor` | 自身執行失敗的檢查項目，確保任何檢查缺口不會被默默忽略 |

| 選項 | 效果 |
| ------ | ------ |
| `--json` | 機器可讀輸出（見下文） |

當任一診斷結果的嚴重程度為 `error` 時，結束代碼為 `1`，因此可作為 CI 關卡使用。

**「未發現問題」的含義。** 無法執行的檢查會與已執行且未發現問題的檢查分開回報：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

無法連線的資料庫會導致五項檢查無法進行，而無回應的常駐程式則會導致七項檢查無法進行。若沒有該區段，檢查被默默略過與完全健康的結果在印出時會看起來一模一樣，進而將維運人員引導至完全相反的方向。

在 `--json` 中，這項區分則以兩個欄位表示：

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

`ok` 代表「未發現任何問題」；`complete` 代表「所有項目皆已檢查」。僅讀取 `ok` 的檢查關卡無法分辨健康的安裝環境與未經檢查的安裝環境。

診斷結果帶有穩定的 `id`，例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 項目會列出該檢查原本會回報的 ID，若單一檢查會回報多種 ID，則以 `prefix.*` 表示。

`project.config-unloadable` 值得在真正遇到之前先了解：當常駐程式無法載入某份設定時，它會拒絕啟動而非在沒有應用程式的情況下啟動，因此這項診斷結果正是您在該專案目錄執行 `omnitron up` 失敗時會看到的訊息。此檢查會直接讀取檔案而非詢問常駐程式，因為持有數小時前所載入設定的常駐程式，無法得知檔案自那之後是否已被編輯過。

### `omnitron inspect <app>` {#omnitron-inspect-app}

針對應用程式進行深度診斷——包含公開的服務、記憶體分佈與待處理請求。

| 選項 | 效果 |
| ------ | ------ |
| `--graph` | 繪製即時 DI 相依性圖表，而非顯示記憶體與服務資訊 |
| `--format <mermaid|dot|json>` | 圖表格式（預設 `mermaid`） |
| `--focus <token>` | 將圖表限制在單一 token 及其閉包（closure） |
| `--direction <ancestors|descendants|both>` | 閉包方向（預設 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在受管應用程式上呼叫 RPC 方法：

```bash
omnitron exec api users findById u_42
```

當參數看起來像 JSON 時會以 JSON 解析，否則視為字串。

### `omnitron env <app>` {#omnitron-env-app}

顯示應用程式解析後的環境變數（合併專案、堆疊與個別應用程式覆寫值之後的結果），預設會遮罩機密值。支援 `--json`。

| 選項 | 效果 |
| --- | --- |
| `--reveal` | 以明文顯示機密值（僅限 `admin`；會呼叫 `OmnitronDaemon.revealEnv` 並於稽核軌跡中寫入一筆紀錄） |

## 遠端常駐程式 {#remote-daemons}

對本地與遠端節點使用相同的[角色與程序檢查](#check-a-running-node)。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 註冊遠端節點（預設連接埠 `9700`） |
| `omnitron remote remove <alias>` | 取消註冊 |
| `omnitron remote list` | 列出已註冊的遠端節點 |
| `omnitron remote status <alias>` | 檢查執行中的角色、owner 觀測結果與應用程式程序 |

## 機群操作 {#fleet-operations}

彙整所有遠端節點（以及本機常駐程式）的資訊。

| 指令 | 效果 |
| ---- | ---- |
| `omnitron fleet status` | 檢視整個機群的狀態 |
| `omnitron fleet health` | 檢視整個機群的健康狀況 |
| `omnitron fleet metrics` | 檢視整個機群的彙整指標 |

若為已註冊的 Linux 系統，請遵循[傳遞與轉換](./cluster.md#linux-system-delivery)。
若為應用程式資產，請參閱[閘道暫存與發佈](./releases.md#prepare-gateway)。

## 叢集（領導者選舉） {#cluster-leader-election}

| 指令 | 效果 |
| ---- | ---- |
| `omnitron cluster status` | 檢視已確認的權限、原因、租約新鮮度、紀元（epoch）及受接收者隔離（recipient-fenced）的操作。支援 `--json` |
| `omnitron cluster step-down` | 以管理員身分釋放目前的租約 |

叢集操作需要在常駐程式設定中將 `cluster.enabled: true` 設為啟用。

## 機密（靜態加密） {#secrets-encrypted-at-rest}

| 指令 | 效果 |
| ---- | ---- |
| `omnitron secret set <key>` | 使用隱藏的終端機輸入或 stdin 儲存機密 |
| `omnitron secret set <key> --stdin` | 用於自動化的明確 stdin 輸入 |
| `omnitron secret get <key>` | 讀取已解密的機密 |
| `omnitron secret list` | 列出所有金鑰（值會隱藏） |
| `omnitron secret delete <key>` | 刪除機密 |

常駐程式會將加密封裝儲存於其 SQLite 狀態存放區中；先前的
`~/.omnitron/secrets.enc` 則作為舊版遷移來源。運作中的常駐程式擁有
保存庫（vault）的寫入權限。遭拒絕的 RPC 寫入絕不會退回改動其檔案。

省略數值即可在終端機中以無回顯（no echo）方式輸入，或從安全的來源透過
stdin 傳入。輸入大小限制為 64 KiB；結尾的一個 LF 或 CRLF 會被移除。
空白輸入以及互相衝突的位置參數／`--stdin` 來源將遭到拒絕。位置參數
傳值仍保持相容，但會發出警告，因為 Shell 歷史紀錄與處理程序引數可能會
暴露這些數值。`secret get` 會刻意印出數值；僅在確實需要該輸出時使用。

請在專案設定中保留參照，例如
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。參照會限制
哪個應用程式能接收該數值。請勿將憑證放入原始碼檔案、前端套件組合
（bundle）或指令引數中。靜態加密並不能免除保護保存庫密碼片語、狀態備份
與主機帳號的必要。

遠端部署會透過 Xec 的 SSH stdin 通道傳送已解析的設定與遷移環境變數，
而非將憑證嵌入指令引數中。現有的部署租約仍會對這些操作進行隔離防護。
節點設定會實體化儲存於私人檔案（0600）中，使應用程式能獨立於控制器
重新啟動；該主機的管理員可讀取此檔案。遷移輸出會使用通用的診斷遮罩器
（diagnostic redactor），但應用程式本身仍必須避免印出機密數值。失敗或
中斷的遷移不會自動重試：請先檢查其總帳（ledger），再決定是否重新執行。

## 部署 {#deployment}

### 堆疊部署與回滾 {#stack-deployment-and-rollback}

使用 `omnitron stack start <project> <stack> --release <id>` 部署已建置的發佈版本（release）。
返回先前的發佈版本時，請搭配經審查的先前 ID 使用相同的工作流程。准入控制（admission）、
適用的傳輸檢查與就緒狀態（readiness）依然適用。針對本機堆疊，請參閱[釘選本機堆疊](./releases.md#pin-a-local-stack)以了解前置準備、受控切換與回滾。

`omnitron deploy app` 與 `omnitron rollback` 為保留的拒絕指令：它們會在
不更動應用程式的情況下以非零狀態碼結束。其先前的單一應用程式路徑雖可
重新啟動目前的程式碼，但無法安裝指定的版本或還原較早的產物（artifact）。
對應的 RPC 變更操作也會在資料庫或處理程序異動前予以拒絕。歷史紀錄中
接受策略標籤（strategy label）並不代表系統支援滾動更新（rolling）、
藍綠部署（blue-green）或金絲雀（canary）發布。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

建置應用程式產物，但不進行運送或啟動。若要建置包含原始碼提交、
資訊清單（manifest）與閘門（gate）的發佈版本，請使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

顯示此機器上每個 Tor 容器的 Tor 隱藏服務 onion 位址，
或縮小範圍至單一 `[project]` 與 `[stack]`。支援全域 `--json` 旗標。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## 基礎設施 {#infrastructure}

管理依據每個應用程式之 `omnitronConfig.infrastructure` 所佈建的基礎設施容器
（Postgres / Redis / MinIO / 自訂項目）。

| 指令 | 效果 |
| ---- | ---- |
| `omnitron infra up` | 佈建並啟動所有基礎設施服務 |
| `omnitron infra down` | 移除目前獨立設定（standalone configuration）所擁有的容器並保留其磁碟區（volume）。舊版 `--volumes` 選項會遭到拒絕。 |
| `omnitron infra status [--stack <project>/<stack>]`（別名 `infra ps`） | 檢查此主機，或解析已註冊的堆疊並顯示其本機容器或遠端個別節點觀測結果。[讀取清冊](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 檢視單一或所有基礎設施服務的日誌 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 開啟本機堆疊的 PostgreSQL Shell 或執行單次 SQL。此指令會回傳用戶端的結束狀態碼。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 開啟本機堆疊的 Redis Shell 或在選定的資料庫中執行 Redis 指令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 搭配 `--stack` 時，透過已註冊的堆疊擁有者（`OmnitronProject`）檢閱（`--dry-run`）、執行（以 `--keep-infrastructure` 停止應用程式後搭配 `--review` + `--request-id`）或檢查（`--status`）遷移。於獨立生態系統中未搭配 `--stack` 時，依相依順序執行工作區的 `pnpm run migrate` 指令碼。請參閱[資料庫遷移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用現有磁碟區重新建立擁有的容器。 |

直接變更基礎設施需要獨立安裝環境（standalone installation）。對於宣告具名堆疊的專案，請使用專案與堆疊生命週期來佈建或移除容器。已納入管理的節點必須透過叢集生命週期協定獲得准入。直接容器操作會在移除前驗證擁有權並使用觀測到的 Docker ID。

## 管線（Xec 自動化） {#pipelines-xec-automation}

| 指令 | 效果 |
| ---- | ---- |
| `omnitron pipeline check <file>` | 離線驗證 JSON 定義及其相依圖（dependency graph）。 |
| `omnitron pipeline list` | 列出所有管線 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 建立 JSON 定義，或在不覆寫並行編輯的情況下取代其經審查的修訂版 |
| `omnitron pipeline run <id> [--params-file <file>]` | 讀取目前的修訂版並提交執行 |
| `omnitron pipeline status <runId> [--json] [--output]` | 檢查步驟、嘗試次數、狀態以及選擇性保留的輸出 |
| `omnitron pipeline cancel <runId>` | 請求取消並等待所屬執行作業完成 |

所有管線 RPC 方法皆需要 `admin` 權限。參數僅為資料，而非原始碼替換。失敗、已取消及中斷的執行會產生非零的狀態指令結束碼。有關定義、限制與復原行為，請參閱[Xec 自動化](./automation.md)。

## 備份 {#backups}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron backup create [database]` | 備份單一資料庫，或在未指定引數時備份所有本機佈建的堆疊資料庫 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 擷取單一儲存貯體目前的物件內容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 擷取單一堆疊的 onion 身分識別 |
| `omnitron backup full` | 走訪此主機上的堆疊資料庫、宣告的 MinIO 儲存貯體、Tor 金鑰與守護行程狀態 |
| `omnitron backup list` | 列出備份及其 ID、堆疊、目標與儲存貯體 |
| `omnitron backup restore <id>` | 還原至記錄的原始位置 |
| `omnitron backup schedule <target> <cron>` | 排程單一資料庫、`all` 資料庫或 `full` 備份作業 |
| `omnitron backup schedules` | 顯示已設定的排程、最新執行結果與下次執行時間 |
| `omnitron backup unschedule <target>` | 移除排程 |

若要將某個本機資料庫從週期性的 `all` 或 `full` 備份作業中省略，請在擁有該排程的守護行程上設定[排程資料庫排除項目](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 會標示僅供手動備份使用的資料庫。其 JSON 輸出包含已載入的 `scheduledDatabaseExclusions` 以及每次作業的 `excludedDatabases`。手動執行 `omnitron backup create catalog/dev/cache` 仍可擷取選定的資料庫。

執行資源備份時請明確指定專案與堆疊。當應用程式寫入端停止時，仍保留的基礎設施依然可被定址。守護行程會驗證容器擁有權並使用其不可變 ID。封存索引會記錄專案、堆疊與儲存貯體；若原始位置不可用，還原作業會拒絕執行，而不會改選其他堆疊。缺少原始位置中繼資料的舊版封存檔需要剛好只有一個符合條件的本機目標。舊版物件封存檔對應至 `storage` 儲存貯體。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

建立與還原備份皆需要管理員權限。CLI 與 Console 用戶端共用 `OmnitronBackups` Netron 合約；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 備份作業會獨立回報每個目標，包括未宣告的儲存貯體清單與失敗項目。其涵蓋範圍為接收端守護行程上已佈建的資源；不會自動聯繫遠端守護行程。MinIO 儲存貯體清單來自堆疊宣告的 `buckets`。明確的成品擷取可指定同一已佈建服務上的其他儲存貯體。

物件內容會以受限的並行度透過共用的備份管線進行串流傳輸。每個作業皆擁有私有的憑證目錄；憑證不會出現在主機指令引數中。只有在傳輸與封存驗證完成後才會發布快照。複製期間的清單變更、不支援的物件名稱，以及在可攜式檔案系統上發生衝突的名稱，皆會導致明確失敗。

這些物件封存檔保留的是目前的位元組內容，而非 S3 版本歷程、原則、物件中繼資料或標籤。完整備份作業並非跨服務的不可分割（atomic）快照。當需要應用程式層級的一致性時，請先靜止寫入端。還原作業會覆寫已封存的索引鍵，保留其他索引鍵不變，且目標儲存貯體必須已存在。若還原過程中斷，請在重新啟用寫入端前先協調目標狀態。

資料庫傾印會使用私有的暫存檔案，並為本機處理程序、壓縮、檔案寫入與發布設定單一期限。每次傾印或還原的預設資料庫傳輸預算時間為 30 分鐘。請依[資料庫備份原則](./configuration.md#database-backup-policy)所述，在各守護行程上進行設定。目標檔案會以獨佔方式建立；絕對不會覆寫既有檔案。在確認發布成功之前，檔案內容與其所在目錄都會先同步至磁碟。若無法確認發布或索引建立成功，系統會保留完整的目標檔案，並在錯誤訊息中指出該檔案與不確定狀態。請先檢查該路徑與備份索引，再重複執行作業。

歷史 `.meta.json` 記錄僅會在 SQLite 索引耐久地確認相同的身分識別與中繼資料後才會移除。資料庫錯誤、記錄衝突或檔案移除失敗時，會保留來源檔案以便日後重試。此機制旨在保護索引；並不會驗證封存檔是否能還原其應用程式資料。

失敗的請求、部分擷取與空的擷取作業皆會傳回非零的 CLI 結束狀態碼。還原與排程變更作業需要正向確認回應。讀取指令會區分缺少診斷資料與空索引的情況，且即使沒有任何備份或排程存在，仍會顯示未涵蓋的堆疊。先前的排程作業若曾失敗，在原本成功的狀態查詢中仍會保留為警告。

`omnitron backup schedules` 會在排程與其最後執行結果旁回報實際生效的資料庫傳輸預算；`--json` 則會傳回相同的診斷資料。超過預算時間即視為作業失敗，絕不會視為成功的部分備份。PostgreSQL 還原作業會忽略個人的 `psql` 啟動檔案，並在遇到第一個 SQL 錯誤時停止。無論是 SQL 錯誤或逾時，都不會復原（roll back）已套用至目標的陳述式：還原並非單一交易。請維持寫入端停止並檢查目標狀態，再決定要重新還原或以其他方式復原。

本機 Docker 用戶端結束執行，並不代表其容器內指令已經停止。管線會回報未解決的清理狀態，而不會假稱已終止。資料庫預算適用於此守護行程上的每次 PostgreSQL 傾印或還原；S3 傳輸與 Tor 封存則有各自獨立的限制。目前尚未實作個別資料庫的覆寫設定，以及經驗證的容器內執行終止確認。

### 檢查並協調單一作業 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起提供。** 這些指令公開了既有的 `OmnitronBackups` 作業合約。它們使用與控制器相同的收據；CLI 並沒有獨立的工作登錄檔。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 會列出未完成的備份與還原嘗試。若提供完整的 UUID，則會讀取該次嘗試，包含其終止歷程。檢查作業為唯讀。取消與協調作業需要管理員權限，以及所檢查到的確切修訂版本。若修訂版本過時，指令會直接失敗，而不會擷取較新的版本並重複該動作。

`reconcile` 會觀察同一次執行；它絕不會重複執行傾印或還原。`cancel` 會要求擁有者停止該次嘗試，並等待其受限時間內的確認回應。成功的協調可能會傳回**失敗**的備份：這表示已確認其執行停止，而非已建立封存檔。未完成或未知的結果會傳回非零結束碼與 `BACKUP_OUTCOME_UNCONFIRMED`，並在 JSON 錯誤中包含完整收據。未經檢視的嘗試會保留其資源宣告。這兩個指令皆不會提升未完成的封存檔，也不會在建立未獲確認時憑空產生容器 ID。

在以 `982499fb` 建置的後端中，逾時的資料庫傳輸會帶有 `BACKUP_DEADLINE_EXCEEDED` 代碼。執行下一步之前，請先讀取其 `state`。`failed` 收據確認執行已結束。`unknown` 收據則表示期限已過，且該次執行仍需協調。作業 UUID 會將收據連結至包含傳輸階段與封存檔位元組數的守護行程診斷資訊。在較早的建置版本中，當收據僅回報 `BACKUP_FAILED` 時，請查詢相符的排程作業或守護行程錯誤。

### 檢視未知狀態的備份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起提供。** 當執行器協調無法確定資料庫備份的結果時，管理員可使用 `omnitron backup acknowledge` 在不宣稱舊備份已成功、失敗或停止的情況下，允許執行新的備份：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

該指令會在原始收據中記錄經過驗證的執行者、原因、時間戳記與已檢視的修訂版本。其狀態仍維持為 `unknown`；沒有完成證據或經過認證的封存檔。既有的封存檔與未解決的暫存檔案會保持原樣。舊的作業 ID 無法再次執行。**新的**備份 ID 可以宣告該資料庫，但在原生協調確認舊的執行已停止或不存在之前，該資源上的還原與其他操作仍會遭到封鎖。當控制器仍擁有該次嘗試或正在準備執行時期交接時，會拒絕檢視。`backup operations` 會繼續顯示已檢視的未知狀態嘗試。

結束狀態碼為零僅代表已提交該檢視決定。若回應中斷，請檢查原始收據，而不要以較新的修訂版本重複提交該決定。取消與協調仍保留各自獨立的結果檢查機制。

對於早於此 RPC 的控制器，`--offline` 會使用相同的作業日誌。這要求所有受管理的服務皆已透過正常生命週期停止、記錄的擁有者已乾淨關閉並具備原生處理程序證據，且選定的執行時期支援備份檢視。該指令本身**不會**停止服務。採用此途徑前請先準備好維護時段與回復方案；在具備能力的控制器上執行一般線上指令則無需停機。

一旦記錄了檢視決定，執行時期選取、後端替換與復原作業便會拒絕無法保留其歷程與還原限制的控制器。即使應用程式發行版本或執行擁有者退回至先前版本，回復仍必須保留相容的後端。這是一項准入決定，而非對遺失執行收據的修復。

排程會在守護行程重新啟動後持續保留；在守護行程停機期間不會執行。進行中的擷取、還原與排程保留作業會阻擋後端交接。準備作業會暫停排程准入，而中止的交接則會重新啟用已持久化的排程。

Omnitron 0.4.9 亦對明確的 `OmnitronBackups.deleteBackup` 作業進行隔離保護（fencing）。封存檔移除為非同步作業，因此大型檔案的刪除不會阻塞 RPC 或心跳檢查。單一封存檔的還原與刪除會序列化執行；獨立的封存檔則維持彼此獨立。只有在檔案與索引項目皆已移除後，刪除才會獲得確認。若發生失敗，請在重試前檢查回報的 ID：檔案可能已經不存在，而索引中仍保留未完成的清理狀態。列表查詢絕不會隱含完成該次刪除。

## Kubernetes {#kubernetes}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 調整部署的複本數量 |

## 節點（基礎設施主機） {#nodes-infrastructure-machines}

註冊實體主機或虛擬機器，用於機群（fleet）作業與遠端部署。與 `remote daemons` 不同——節點是 SSH 目標主機，可能執行也可能未執行 daemon。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | 列出已註冊的節點與最後觀測到的連線狀態。`--json` 會在 `data.nodes` 中傳回完整 ID。 |
| `omnitron node add ...` | 註冊節點（請參閱下方旗標） |
| `omnitron node update <id> ...` | 更新節點設定 |
| `omnitron node remove <id>` (alias `rm`) | 移除節點 |
| `omnitron node check [id]` | 連線檢查（若省略則檢查所有節點） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 金鑰 |
| `omnitron node reconcile <node>` | 檢查歷史未驗證的指標；僅限管理員 |
| `omnitron node alert-drill <node> [--reconnect]` | 從一個已納管的 worker 排程並驗證[標記測試事件](./observability.md#alert-drill)。需要管理員權限。 |

在機群自動化中使用 `omnitron --json node list`。每個節點皆包含其完整 ID、端點、執行時期、標籤與最新狀態。狀態為 null 表示控制器尚未有任何觀測紀錄。相同指令亦可對舊版控制器執行。

需要解讀原始節點檢查結果的瀏覽器與 CLI 工具，可以從 `@omnitron-dev/omnitron/node-check` 匯入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck` / `OmnitronFinding` 型別。它會將每筆觀測結果分類為 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，因此 SSH 逾時或格式錯誤的輸出絕不會被誤判為 `not-installed` 或 `not-running`。

針對 SSH 金鑰驗證，節點登錄庫會保存檔案參照或加密的私鑰。讀取或編輯含有內嵌金鑰的節點時，會顯示 **Keep stored key**（保留已儲存的金鑰）。變更節點的主機、連接埠或 SSH 帳號時，必須明確選擇憑證。既有的內嵌金鑰會在啟動期間移轉至保存庫（vault）。若保存庫無法使用，系統會保留原始憑證以供復原，並由控制器回報待處理的移轉。

除非提供 `--restore`，否則 `node reconcile` 為唯讀操作。它會使用原始時間戳記、數值與正規化後的標籤，將保留的來源樣本與 PostgreSQL 進行比對。相符的樣本會被重複使用；遺漏的樣本則會透過 Titan 的持久儲存交易進行還原。來源端僅會在該交易提交（commit）後才接受證明。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 預設為 `1`，可接受 `1..2000`；每一頁最多包含 256 筆項目與 2 MiB 資料。JSON 輸出包含計數、未解析的來源資料列，以及 `continuation` 物件。可使用 `--after`、`--through` 與 `--epoch` 來延續其中的 `after`、`through` 與 `epoch`。若確認（acknowledgement）失敗，請使用相同的游標重試。重複執行已完成的修復不會產生新樣本。

來源端必須支援對帳協定。沒有未驗證項目的舊版節點會以無操作（no-op）回應。針對存在缺口的舊版節點，請準備相容的更新或經審查的維護 worker；此指令不會靜默執行 SSH 程式碼。請參閱[歷史對帳](./cluster.md#reconcile-historical-metric-receipts)。

### `omnitron node add` 旗標 {#omnitron-node-add-flags}

| 旗標 | 必填 | 預設值 |
| ---- | -------- | ------- |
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

使用 `--ssh-secret-stdin` 時，互動式終端機將顯示遮罩提示：按下 **Enter** 送出密碼或金鑰密碼片語（passphrase），按下 **Ctrl+C** 則取消且不變更節點。若從管線讀取，會持續讀取至 EOF；結尾的單一 LF/CRLF 會被移除，空白字元則會保留。輸入大小限制為 64 KiB。密鑰絕不會作為命令列引數傳遞。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

執行 `node update` 時，除非 `--ssh-auth` 明確變更驗證方式，否則密鑰會套用至該節點已註冊的驗證方法。因此，既有的金鑰驗證節點可直接接收金鑰密碼片語，無須重複指定 `--ssh-auth key`。

## Webapp（Console UI） {#webapp-console-ui}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron webapp build` | 建置 React + Vite 套件組合（bundle） |
| `omnitron webapp start [-f]` | 啟動 Console 並啟用自動啟動；`-f, --force` 會明確取代此執行個體所擁有的容器 |
| `omnitron webapp stop` | 停止此執行個體的 Console 並停用自動啟動 |
| `omnitron webapp status` | 讀取容器狀態與發布位址 |
| `omnitron webapp open` | 開啟 Console，必要時會暫時啟動它，但不會變更自動啟動設定 |

Omnitron 0.4.13 為 CLI 與 daemon 提供單一的 Console 生命週期管理。啟動時會使用提供服務的 daemon 本機管理員 socket 及其設定的連接埠與發布原則。狀態查詢與停止操作會獨立檢查 Docker，因此即使後端發生故障，也不會妨礙停止其 Console。若有進行中且經審查的執行時期更新，系統會保留 Console 變更權限，直到其收據進入終止狀態（terminal state）。這些本機生命週期操作皆採用原生的 macOS/Linux 鎖定機制。

這五個指令皆支援全域 `--json` 旗標。建置輸出包含 `distPath` 與 `durationMs`，且會擷取建置器的子程序輸出。啟動會回報觀測到的 `running`、`healthy`、`port`、`url` 與 `autoStart`；停止則會回報 `stopped` 與 `autoStart`。若 `autoStart` 為 null，表示不存在可供更新的已儲存 daemon 設定。開啟操作會等待系統瀏覽器啟動器，並回報 `browserOpened` 以及是否先行啟動了 Console。

生命週期錯誤會區分 `outcome: "not-started"`（例如 daemon 不存在）、`"unknown"`（容器操作失敗，且可能已造成部分變更），以及 `"applied"`（Console 操作已完成，但後續步驟失敗，例如開啟系統瀏覽器失敗）。`applied` 結果不會進行回滾。重試前請先執行 `omnitron --json webapp status` 進行檢查。


## 知識庫（MCP） {#knowledge-base-mcp}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron kb mcp` | 為 AI 助理啟動 MCP stdio 伺服器 |
| `omnitron kb index [--full] [--watch]` | 重建知識庫索引 |
| `omnitron kb status` | 知識庫索引健康狀態與統計資訊 |
| `omnitron kb query <question>` | 對知識庫測試查詢 |

## 結束代碼 {#exit-codes}

| 代碼 | 意義 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般失敗（RPC 錯誤、設定錯誤等） |
| `2`  | 無法連線至 Daemon |
| `3`  | 授權失敗 |

搭配 `--json` 輸出，這些結束代碼已足以驅動任何 CI 或代理程式管線。

## 實用技巧 {#tips}

- **`omnitron --json status | jq ...`** — 透過管線導向 jq，進行任何可腳本化的檢查。
- **`omnitron logs my-app -f --grep error`** — 針對高頻模式縮小即時追蹤範圍。
- **`omnitron exec my-app users findById '"u_42"'`** — 請注意引數須使用加引號的 JSON 字串。
- **在 `up` 之前先執行 `omnitron status`** — 檢查目前已執行的項目，避免意外重複啟動。
- **在代理程式工作流程中使用 `omnitron --json`** — 切勿剖析樣式化輸出；該格式並不穩定。

## 版本發布 {#releases}

`omnitron release` 會從專案與執行時期提交（commit）建置並驗證產物（artifact）。如需建置、證明（attestation）、產物存放區傳輸與保留指令，請參閱[版本發布與驗證](./releases.md)。

使用 `omnitron release status <project>` 可檢視目前的堆疊狀態、節點可達性、應用程式數量以及其最後記錄的部署資訊。`--json` 會攜帶相同佐證。結束代碼 `2` 代表回答不完整，包含未回報的目前發布身分；絕不應將其視為「尚未部署任何內容」。`release list` 與 `show` 描述的是控制器產物與稽核歷史記錄，而非宣稱這些產物目前正在執行中。

`omnitron release status <project> --inspect-installed` 會對每個堆疊保留的封存檔、bootstrap 與回報的架構建置版本進行明確的唯讀檢查。此操作不會重新啟動應用程式，也不會變更其啟動佐證。封存檔的 SHA-256 與位元組數會識別每個相符的目錄（catalog）發布版本；任何修改、模糊比對與無法使用的節點後端皆會保持可見。JSON 會將這些結果保留在 `installed` 中，與已驗證的啟動收據和稽核歷史記錄分開。相符的 bootstrap 僅為部分檢查，不足以證明所有已安裝或載入的程式碼皆正確。此操作可供檢視者（viewer）執行，並受限於節點、封存檔與時間限制。

## 其他維運指令 {#additional-operational-commands}

| 指令 | 行為與重要選項 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在遠端堆疊上執行專案的帳號工具。`--username` 會建立帳號並將產生的密碼儲存於保存庫；`--show` 與 `--census` 用於檢查。`--remove` 需要指定帳號 ID。專案本身需提供其角色模型與工具實作。 |
| `omnitron stack maintenance <project> <stack> [action]` | 預設讀取閘道維護鎖定狀態。`on --minutes 15` 設定有時限的鎖定；`off` 則解除鎖定。 |
| `omnitron remote restart <alias> <app>` | 在已註冊的遠端 daemon 上重新啟動指定的應用程式。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器帳號下納入已封裝的 Linux 建置版本。完全相同的匯入會重複使用不可變的目錄項目。 |
| `omnitron fleet rollout builds` | 列出目錄提交、架構、Node 版本與摘要（digest）。支援 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 儲存批次並啟動資格驗證（qualification）。`--stage` 會分發相符的目錄建置版本。`--apply` 會在所有節點通過驗證後提交計畫。`--wait` 會追蹤驗證或啟用進度。使用 `--request-id <uuid>` 可進行冪等提交。 |
| `omnitron fleet rollout apply <id>` | 依規劃順序啟動經審查的受管後端更新。 |
| `omnitron fleet rollout status [id]` | 讀取已儲存的計畫與各伺服器的結果。使用 `--wait` 追蹤進度。 |
| `omnitron fleet rollout reconcile <id>` | 針對不確定的結果，核對目前的節點佐證。 |
| `omnitron fleet upgrade [nodes...]` | 在已註冊的節點上建置並安裝 Omnitron。請先使用 `--dry-run`；`--keep` 控制保留的版本數量。若工作樹有未提交的變更（dirty working tree），則須加上 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 產生保存庫密鑰且不印出其數值。`--bytes` 可接受 16–1024，預設為 32；`--encoding` 可接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在保存庫金鑰之間複製數值且不印出內容。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 產生配對的 RPC 密碼與 bitcoind 驗證值。需要 `--user-key` 與 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 在不變更設定的情況下檢查遠端主機服務。可重複使用的選用選擇器：`--unit`、`--path`、`--snap`、`--config`。系統會拒絕憑證設定金鑰。 |
| `omnitron audit` | 列出控制平面變更記錄，依最新時間排序。可使用 `--action`、`--resource`、`--actor` 與 `--before` 進行篩選。使用 `--before-id <entry-id>` 繼續分頁；請勿混用這兩種游標選項。`--limit` 可接受 1–500，預設為 50。 |

帳號清理模式屬於專案工具的職責：`--leftovers` 執行普查（census），`--leftovers rehearse` 在可回滾的交易中預覽移除結果，而 `--leftovers apply` 則請求提交移除。套用清理前，請先檢查普查結果與專案原則。

機群計畫收據會揭露每個目標的 `backupOperations`。CLI 與 Console 會在套用計畫前顯示其 ID、修訂版本與資源。已完成的封存檔仍可繼續使用。已結束的嘗試無須取消；已變更或新增的作用中嘗試則需要重新審查。自動回滾無權取消在規劃後才啟動的備份。

## 機群復原與主機 Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 會要求選定的節點根據其收據（receipt）復原套件組合（bundle）的啟用狀態。請使用相關操作所產生的收據；復原並非全新發行，也不是用來部署任意檔案的指令。

`omnitron infra ingress` 會獨立於應用程式堆疊之外管理主機擁有的 Ingress。`status` 會讀取已設定與觀測到的世代（generation）；`recover` 則會復原中斷的發佈作業。以資訊清單（manifest）驅動的操作會使用預期的世代進行比較並交換（compare-and-swap）檢查，因此過時的計畫無法覆寫較新的擁有者狀態。請參閱 `omnitron infra ingress --help` 以瞭解可用的操作，並提供屬於目標主機與擁有者的 JSON 資訊清單。

若要進行受控的維護時段，請保留擁有者的網域、TLS 與保留連接埠，並為每個路由的 locations 使用 `[{ "path": "/", "deny": 503 }]`。在變更其服務或靜態掛載之前先驗證並套用。HTTPS 會回傳 `503`、`Retry-After: 60` 與 `Cache-Control: no-store`；其他擁有者則會保留其路由。請保留先前的世代與維護擁有者修訂版本，以供 `infra ingress restore` 使用。僅在私有就緒檢查（readiness checks）通過後才開放流量。還原 Ingress 只會變更路由，不會變更應用程式處理程序或資料。維護狀態會在背景服務（daemon）重新啟動後持續保留，直到明確執行發佈或還原為止。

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

如需密碼輸入、帳號分頁與不可分割（atomic）的角色變更，請參閱 [Console 存取](./access.md)。如需獨立驗證的主機指紋釘選（host pins）、工作階段擁有權與 `Ctrl+]` 中斷連線說明，請參閱 [SSH 工作區](./terminal.md)。

| 指令 | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在離線佈建主機（offline commissioning host）上簽署已審核的註冊資料。提供 `--key-file` 與 `--output` 以寫入公開的已簽署註冊資料。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 來自執行中背景服務的有效 RPC 權限 |
| `omnitron access users` | 安全的帳號目錄，附帶接續游標（continuation cursor） |
| `omnitron access create` | 建立帳號，並從隱藏提示字元或標準輸入讀取密碼 |
| `omnitron access role` | 比較並交換（compare-and-swap）角色變更與工作階段撤銷 |
| `omnitron access revoke` | 撤銷帳號的工作階段 |
| `omnitron node ssh-key` | 檢查或明確信任主機指紋 |
| `omnitron node ssh` | 透過 Xec 開啟互動式 Shell |
| `omnitron terminal list` | 列出由目前呼叫端擁有的工作階段 |
| `omnitron terminal close` | 關閉擁有的終端機 |

## 檔案工作區 {#file-workspace}

`omnitron files` 共用經過稽核的 Console 檔案服務。指令包含 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 與 `upload-abort`。所有指令皆支援 `--json`；受檢查的變更操作會使用觀測到的 `--version`。針對單一目錄，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 會明確選擇封存檔或還原後的資料夾；`archive-formats --node <source> --to-node <destination>` 則會探測節點配對。如需旗標、範例、擁有權、限制與復原說明，請參閱 [檔案工作區](./files.md)。

堆疊停止／狀態 JSON 會包含具備逐節點確認機制的持久性 `stopOperation`。遺失的回覆會被視為未確認，在每個必要節點皆確認停止之前，CLI 會以失敗狀態結束。如需重試、現有配置繫結（allocation bindings）與升級先決條件的詳細資訊，請參閱 [已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md) — 各元件的功能說明
- [背景服務（Daemon）](./daemon.md) — `up` / `down` 實際執行的動作
- [服務參考](./services-reference.md) — 每個 CLI 指令對應的 RPC 介面
- [Console](./console.md) — 對應的圖形化使用者介面
