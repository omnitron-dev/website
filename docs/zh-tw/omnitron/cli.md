---
sidebar_position: 3
id: "zh-tw/omnitron/cli"
slug: "/zh-tw/docs/omnitron/cli"
title: "CLI 參考"
description: "依任務查詢命令、檢視審查所授權的項目，並尋找對應的操作指南。"
locale: "zh-tw"
canonicalId: "omnitron/cli"
canonicalSha256: "39aace3766add286"
---

# CLI 參考 {#cli-reference}

`omnitron <command>` 是單一可執行二進位檔案。管理命令會透過
`~/.omnitron/daemon.sock` 使用 Netron RPC。本機建置、設定與遷移命令則在
CLI 程序中執行；應用程式遷移可在沒有執行中的常駐程式時進行。

使用 `omnitron <group> <command> --help` 可查看您目前安裝版本中的選項。本頁面依據 [API 索引中的原始碼修訂版本](../reference/api-index.mdx) 撰寫。部分命令需要比已發布套件更新的控制端版本。

## 檢查執行中的節點 {#check-a-running-node}

先從唯讀檢查開始。請將 `edge` 替換為清單中的名稱。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 您想了解什麼 | 應查看的位置 |
| --- | --- |
| 是哪份程式碼發出請求？ | 即使是遠端請求，CLI 版本仍屬於執行該命令的機器。 |
| 整個節點是否都已更新？ | 比較每個 backend、owner 與 guardian 列中的套件與 Git commit。backend 交接可能會讓其他角色仍停留在較早的建置版本。 |
| 觀測資料是否為最新？ | 在解讀程序狀態前，請先檢查 **Owner RPC**、觀測資料的經過時間以及 owner epoch。 |
| 為什麼執行中的應用程式沒有 PID？ | 一個群組可能包含多個程序。請展開終端機視窗，檢視縮排的程序列以確認其名稱、狀態與 PID。破折號表示該列未提供 PID。 |
| 應用程式是否已準備好處理請求？ | 請使用 `omnitron stack status <project> <stack>` 確認健康狀態與發行版本。處於線上狀態的程序仍可能正在等待相依項目就緒。 |

較舊的對等節點可能會省略版本或子程序資訊。請將 `not reported` 視為缺乏佐證資料。若要進行自動化處理，請請求 `omnitron --json remote status edge`，並檢查回傳的角色與應用程式世代。

## 檢查單一堆疊 {#inspect-one-stack}

選擇一個問題並輸入來自 `omnitron stack list` 的名稱。此建構器僅會格式化唯讀命令，名稱只會保留在您的瀏覽器中。請自行針對目標控制端執行產生的命令。

<StackInspection hydrate="visible" locale="zh-tw" />

例如，先擷取快照，然後等待相同程序連續出現兩次健康觀測結果。請將 `reports` 與 `dev` 替換為您的專案與堆疊名稱。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**為什麼要等待兩次？** 在兩次觀測之間，替換程序可能會上線。CLI 會檢查每個程序的世代、PID 與重新啟動次數，以及發行版本、啟動與基礎設施佐證資料。一旦識別資訊發生變更，就會重新開始新一輪的兩次觀測。若發生逾時，堆疊將保持原狀不受影響。

如果缺少前置條件，請先[檢查規劃的變更](#stack-management)，再決定是否啟動。若是遠端傳輸，請將該操作與[部署紀錄](#trace-a-deployment)進行比對。您也可以[在 Console 中檢查相同範圍](./console.md#workspace-and-stack-scope)。

## 全域選項 {#global-options}

| 選項 / 環境變數                           | 作用                                                   |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | 機器可讀的 JSON；停用旋轉載入動畫與樣式                |
| `--version`                               | 輸出 CLI 版本                                          |
| `--help`                                  | 顯示各命令的說明                                       |

支援 `--json` 的命令會在 stdout 回傳一筆 `{ "ok": true, "data": ... }` 結果；錯誤則透過 stderr 輸出 `{ "ok": false, "error": ... }`。機器輸出是一項明確的動作契約。不支援的命令會**在載入或執行其動作之前**拒絕該旗標，並以結束代碼 `2`、錯誤碼 `JSON_OUTPUT_UNSUPPORTED` 及 `outcome: "not-started"` 結束；它們不會先執行操作後才回報輸出格式問題。這項規則同樣適用於 `OMNITRON_OUTPUT=json`、巢狀命令與別名。

已宣告支援 JSON 的命令若在未回傳結果的情況下結束，會回報 `JSON_OUTPUT_CONTRACT_VIOLATION` 與 `outcome: "unknown"`。其操作可能已經完成：請在重試前先檢查狀態。有限命令在結束前會驗證其輸出並清空 stdout 與 stderr，因此將大型日誌匯出管線傳輸至另一個程序時，內容仍能保持完整。請同時檢查 JSON 結果與結束狀態。

## 命令索引 {#command-index}

| 群組 | 命令 |
| ----- | -------- |
| **常駐程式生命週期** | `up`, `down`, `ping`, `kill` |
| **後端安裝與替換** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **本機執行時期更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **作業系統監管** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **控制端建置與發行** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **發行准許檢查** | `stack check-release <project> <stack> <id>` |
| **開發 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **專案** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **拓樸** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **堆疊** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **應用程式生命週期與監看** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **資訊與系統** | `list`（別名 `ls`）, `status`, `config`, `init`, `system`, `audit` |
| **監控** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **擴展** | `scale` |
| **診斷** | `doctor`, `inspect`, `exec`, `env` |
| **資料庫結構描述** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **遠端** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **機群（Fleet）** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [Linux 系統傳遞](./cluster.md#linux-system-delivery), [閘道暫存](./releases.md#prepare-gateway) |
| **叢集** | `cluster status`, `cluster step-down` |
| **密鑰** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **部署** | `deploy [project]`, `deploy build` |
| **基礎設施與入口（Ingress）** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **管線** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **備份** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **節點** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **存取與檔案** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH 與 Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知識庫** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓樸工作區 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 會在不啟動應用程式的情況下，明確將啟動相依性宣告擷取至私有的 SQLite 資料庫中。此操作需要管理員權限，會使用受限的獨立讀取程序，並在保留上一次成功中繼資料的同時，回傳個別應用程式的失敗資訊。檢視者仍可讀取圖表資料。請在重建應用程式或相依套件後重新整理；並使用 `project topology` 或 `topology show` 檢查來源時間、擷取時間及涵蓋率警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 可讀取獨立擁有之本機堆疊中已準備候選版本的宣告。管理員可在前一發行版本仍在執行時進行擷取。請參閱[本機發行準備](./releases.md#pin-a-local-stack)。

`omnitron topology show <project> <stack>` 會讀取已設定、預期及觀測到的配置。`export` 會寫出可攜式 JSON；`draft <project> <stack> <file>` 會儲存受修訂版本保護的草稿；`plan` 會進行驗證；`apply <project> <stack> <plan-id>` 則會接受該目標配置。接受配置並不會變更可執行設定或執行遷移。請參閱[拓樸審查、權限與限制](./topology.md)。

## 資料庫遷移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 預設使用 `omnitron.migrations.ts`。`--config` 用於選擇設定檔；`--daemon` 則明確選擇常駐程式資料庫。`up --dry-run` 可進行預覽，`up --to NAME` 會選取前置集合，而 `down --steps N` 會回滾後置步驟。當完整性未知或不相符時，`verify` 會以結束代碼 2 結束。直接執行 `up` 與 `down` 需要獨立安裝。若是叢集化控制端的資料庫結構變更，請使用經過審查的後端結構工作流程。請參閱[遷移設定與復原](./migrations.md)。

## 後端替換 {#backend-replacement}

`backend status --json` 會回報執行中的背景程式是否支援常駐執行。`backend upgrade <sealed-dist> --check` 會驗證候選版本與回滾構件。若未加上 `--check`，它只會替換常駐模式的後端。`backend abort <checkpoint>` 會在汰換前取消準備作業；`backend recover <checkpoint>` 會拒絕搶佔無關的線上後端，並在啟動選擇發佈中斷時協調已驗證的接任者。當公開後端 API 無法使用時，可傳入 `--check`（`omnitron --json backend recover <checkpoint> --check`）對中斷的啟用進行唯讀檢查；`--check` 絕不會授予控制權、寫入收據或啟動後端。對於受管理的 macOS 使用者安裝，若其還原的已準備來源已發佈就緒憑證，隨後卻在 `unconfirmed` 保留狀態下結束，請執行 `omnitron --json backend recover --certified-source --check` 來檢查已認證的紀錄，並執行 `omnitron --json backend recover --certified-source --review <sha256>` 來授權同版本繼續執行，且不可將其與檢查點引數或其他復原旗標混用。同時傳入 `--review` 與位置檢查點將會遭到拒絕，以防止檢查作業意外執行復原。

`omnitron backend install <sealed-runtime>` 會將已驗證的發行版本複製到永久儲存空間而不啟用。`omnitron backend installation --json` 會回報其啟動選擇與未完成的啟用作業。`omnitron backend select <sha256>` 僅能在後端與執行擁有者都已停止時選擇已安裝的發行版本。執行中的安裝應使用 `backend upgrade`；它會在就緒後提交選擇並保留回滾版本。穩定的啟動器位於 `$OMNITRON_HOME/runtime/bin/omnitron`。

啟動器會跟隨所選的 CLI，同時保留用於復原的獨立管理引導程式。若先前的更新使啟動器停留在較舊的發行版本，請使用目前的 CLI 執行 `omnitron backend launcher --json`。這會驗證已選擇的安裝執行時期，並在安裝鎖定保護下以不可分割方式重新整理啟動器。此操作不會選擇不同的後端，也不會重新啟動服務或應用程式，且會拒絕未完成的啟用作業。日常的說明與版本呼叫會直接讀取私有選擇，而不會重複完整的後端構件準入檢查；後端啟動與轉換仍會驗證完整的密封執行時期。

在排程擁有者重新啟動之前，請先安裝候選版本，然後針對該執行個體執行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check
```

結果會識別目前與擬議的發行版本以及遷移範圍。您可以在應用程式線上運作時執行此檢查。選擇作業會在後端與擁有者停止後，於安裝鎖定保護下重複進行檢查。已停用叢集協調的獨立受監督工作者會在兩個發行版本中比對其完整的 SQLite 遷移登錄檔。控制器、已納管工作者以及沒有經證實受管角色的安裝則會比對兩者的登錄檔。變更的工作者遷移需要另外進行資料轉換。冷選擇檢查成功並不代表與線上擁有者相容；該項判斷請使用 `backend upgrade --check`。

熱後端審查需要控制器與守護程式皆具備 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 會回報受審查的控制器、組態摘要以及確切的備份嘗試。套用時僅能透過其日誌修訂版取消這些擁有的嘗試。候選版本在汰換前仍會驗證凍結的檢查點；審查不會發佈復原憑證。未知的結果與新的備份嘗試會阻擋轉換。獨立升級會在該指令中進行全新的準入檢查；單獨的 `--check` 僅為檢查，而非持久核准。Fleet 與 local-sync 計畫則會在多次呼叫之間保留其已審查的授權。

對於受支援的獨立服務，`omnitron backend guardian prepare <sealed-runtime>` 會記錄私有的轉換計畫。`omnitron backend guardian apply <plan>` 會在保留執行擁有者與應用程式程序的同時套用或繼續該計畫。現有的後端發行版本會在更新後的守護程式下還原。

`omnitron backend schema prepare <sealed-runtime>` 會讀取主資料庫，並為明確審查過的相容新增項目儲存計畫。`omnitron backend schema apply <plan>` 會在共用遷移鎖定保護下套用或繼續該計畫。回滾之後，`prepare <sealed-runtime> --from-plan <applied-plan>` 會將相同的已套用擴充綁定至修正後的候選版本，並檢查原始執行時期與確切的資料庫歷史紀錄。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 在其兩個密封發行版本之間進行升級或回滾時，必須使用該確切的已套用計畫。舊版橋接、變更的定義、外部資料庫與本地節點結構描述轉換都會遭到拒絕。

**自 Omnitron 0.4.13 起：** `backend select <installed-sha256> --schema-plan <applied-plan>` 允許在已套用主資料庫擴充之後進行冷選擇。它會檢查私有的已發佈收據、原始密封發行版本、實際資料庫以及完整的遷移歷史紀錄。較新的候選版本必須具備與該計畫目標完全相同的主節點與一般節點遷移樹。此指令僅會檢查資料庫；既不會套用遷移，也不會核准新的擴充。實際選擇仍需要後端與擁有者處於停止狀態。`--check` 同時會執行常規的基礎設施審查，且在仍有其他操作未解決時可能會拒絕執行。

請使用候選版本的 CLI 執行 `backend upgrade --check`。它會在排空或委派之前檢查擁有者所宣告的生命週期合約；不相容的擁有者需要經過規劃的擁有者轉換。當後端回報相關資訊時，`backend status --json` 會包含 `execution.ownerCapabilities`。

### 在執行擁有者當機後復原 {#recover-after-an-execution-owner-crash}

擁有者異常結束可能會留下仍在執行的應用程式程序。新的擁有者無法接管其原生程序控制代碼，且一般啟動會拒絕同一次開機下的異常結束收據。在停止存活的應用程式之前，請先保留當機證據，並準備節點專屬的排空與回滾計畫。

在使用 launchd 的 macOS 或使用 systemd 系統服務的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 會密封一份私有復原計畫。請以逗號分隔清單提供每一個記錄到的當機前應用程式、工作者與衍生 PID（包含非 Node 程序）。該計畫會綁定程序生命週期、主機開機狀態、已設定的服務、控制器日誌以及異常擁有者收據。Linux 還會記錄已設定的 cgroup；macOS 則會記錄 launchd 網域、原生開機工作階段、觀察到的衍生程序及其保留的程序群組。此指令僅寫入私有的計畫與密封紀錄；不會開啟 SQLite、停止服務或向應用程式發送訊號。已變更或舊版未密封的計畫需要重新準備。

在完成另行核准的排空作業後，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 會要求舊擁有者識別身分均已終止、兩個已設定的服務皆已停止、觀察到的擁有權群組為空、所有記錄到的生命週期均已結束，且核心中不存在執行通訊端。未知或不完整的觀察結果，以及組態、日誌、開機工作階段或計畫的變更，都會導致復原遭到拒絕。只有經證實已過時的擁有者通訊端才可予以移除。原始的異常結束收據會被封存，絕不會被修改為宣稱正常關機。

在 macOS 上，此證明涵蓋所提供的識別身分、觀察到的衍生程序以及保留的程序群組。一般的 launchd 使用者沒有相當於 cgroup 的隔離機制：若程序已分離並重新歸屬於其他父程序且從未記錄在該群組中，便無法可靠地發現它。請納入獨立記錄的衍生程序並稽核排空過程；切勿將空的程序名稱搜尋結果視為證據。原生的 `ps`、`launchctl`、`sysctl` 與 `lsof` 觀察指令都必須全數成功。

macOS 開機圍欄使用與程序生命週期檢查共用的 `kern.bootsessionuuid`。歷史 `kern.boottime` 文字可能會在同一個核心持續運作期間發生漂移；變動的時間戳記絕無法證明曾經重新開機。即使文字不同，髒舊版收據仍需要明確進行協調。新的計畫會綁定目前的 UUID，同時保留完整的原始收據及其雜湊值。基於開機時間文字的舊計畫必須重新準備。真正乾淨的舊版收據仍符合正常啟動條件。舊版或格式錯誤的日誌寫入者識別身分在其 PID 仍存活時會保持未確認狀態；診斷資訊會說明該不確定性，且僅在確認原生程序已終止後才會繼續復原。

相容的替代擁有者會在啟動應用程式之前，於核心鎖定保護下消耗一次該確認紀錄。Linux 使用 `flock`；macOS 使用其原生的 `lockf`。Node 會在輔助程式結束後保留已鎖定的檔案描述子；程序終止時會釋放該鎖定，而無須刪除鎖定檔案或信任過時的 PID。持久化的消耗紀錄也能在最終確認發佈失敗時防止重放。這些私有紀錄旨在防範意外競爭條件與中斷的復原流程；它們並非針對同檔案系統 UID 之其他程序的認證。

啟動失敗需要新的計畫與新的原生證據。沒有此復原合約的較舊執行時期，只能在替代版本完成真正乾淨的關機後才能還原。請勿在發生另一次擁有者當機後承諾無條件回滾至舊二進位檔。系統尚未實作自動接管孤兒程序的功能。

請參閱[需求、首次轉換與復原](./backend-handoff.md)。

## 本機執行時期更新 {#local-runtime-updates}

`omnitron runtime` 負責原生構件驗證。`omnitron runtime update`
負責對本機監管、Console 及已記錄的堆疊進行經審查的轉換。

| 指令 | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 驗證已封存的檔案、連結、可執行位元與主機相容性，而不執行候選版本 |
| `omnitron runtime update prepare <runtime>` | 安裝已驗證的候選版本，並記錄目前的安裝、堆疊選取項目、基礎設施與復原計畫 |
| `omnitron runtime update apply <digest>` | 重新檢查並一次性套用該確切的 SHA-256 計畫 |
| `omnitron runtime update status [digest]` | 離線讀取持久化的回執。提供摘要時亦會檢查已安裝的候選版本。 |
| `omnitron runtime update reconcile <digest>` | 接受已完整觀測到的服務中候選版本，而不停止、啟動或重播操作 |
| `omnitron runtime update recover <digest>` | 在關閉前釋放中斷的准入，或在程序轉換後還原並檢查先前的安裝 |
| `omnitron runtime update reserve <directory>` | 在建置前於本機清理鎖定下註冊暫存建置工作區 |
| `omnitron runtime update discard <directory>` | 在不再需要時釋放並移除已註冊的暫存建置工作區 |

設定 `OMNITRON_UPDATE_PROGRESS=1`，即可在執行 `omnitron --json runtime update`
期間於 stderr 上發出以換行符分隔的進度事件。對於乾淨 Omnitron 簽出（checkout）中未變更的開發範圍，
`pnpm exec xec update local-auto --status` 會檢查目前的回執，而
`pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
則會透過 `local-sync` 預覽或套用下一個符合資格的提交（commit）。

若要檢視本機更新期間的進度，請執行 `omnitron runtime update status`。
代理程式（Agents）即使在常駐程式停止或候選版本無法使用時，
仍可使用 `omnitron --json runtime update status --journal` 讀取回執。
`receipt.phaseEnteredAt` 會記錄更新程式首次進入每個階段的時間。
若要取得已驗證的可執行檔路徑，請請求 `omnitron --json runtime update status <digest>`。

從乾淨的 Omnitron 簽出執行 Xec 以準備更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在套用前，請先檢閱回傳的範圍、就緒條件與復原限制。
`pnpm exec xec update local-sync --review <digest>` 會執行轉換，
並可能重新啟動列出的應用程式。收到中斷的回應後，請檢查
`pnpm exec xec update local-sync --status`；切勿重複執行不確定的操作。
若候選版本已提供經審查的狀態，請使用
`pnpm exec xec update local-sync --review <digest> --reconcile`。
還原請使用 `pnpm exec xec update local-sync --review <digest> --rollback`。
快取目錄必須為目前使用者私人擁有。對於相同的提交與原生 Node 產生器，
Xec 會重複使用已驗證的執行時期；若簽出內容有變更，則需要重新準備。
在開發簽出中，它還會探索符合該確切提交、平台、架構與 Node 版本的已完成本機發行建置。
在使用前，系統會於本機驗證位元組，而無需另行建置、複製封存檔或發出 CI 請求。
無效的選取構件會導致驗證失敗，而不會靜默退回至其他建置。準備作業不會啟用執行時期。

**自 Omnitron 0.4.13 起：**主機準備會保留其已驗證目標之程序本機檔案系統證明。
重複使用時會檢查每個項目的識別身分、權限、擁有權與變更時間，而無需重新讀取相同內容。
任何變更的檔案、連結或資訊清單（manifest）都會使該證明失效；即使還原舊位元組也無法使其恢復有效。
新的程序或不同的複本會獨立進行驗證。序列化的路徑與 SHA-256 絕不授權跳過驗證。

封裝作業最多會同時複製四個獨立套件。安裝作業最多會同時將 16 個一般檔案排清（flush）至磁碟，
並在所有子項完成後再排清目錄。每個階段都會等待其已准入的 I/O 完成後才回傳失敗，
且安裝僅會在驗證與持久性皆成功後才發布。這些上限可減少序列工作，
同時不改變備份、即時狀態或復原的准入機制。

在包含 `1ffcb13c` 的 Omnitron 儲存庫建置中，只要已封存的執行時期安裝完成，
`local-stage` 便會立即回傳安裝回執。`local-sync` 會回傳已準備的計畫以供審查。
暫存建置目錄會由獨立的程序回收。檢查清理狀態時，請保持使用相同的 `OMNITRON_DEV_CACHE`。

執行 `pnpm exec xec update local-cleanup --status` 以檢視每個已註冊的工作區、
其上次移除嘗試及任何錯誤。若發生中斷，請執行
`pnpm exec xec update local-cleanup` 以繼續執行。背景工作程序在移除前會檢查目錄的識別身分與建置鎖定。
在整個清理過程中，已安裝的執行時期與更新回執皆保持可用。

準備作業相對於執行中的工作屬於唯讀操作。其計畫會明確列出套用更新時可能會取消的本機擁有之備份嘗試。
還原作業、未知結果以及未確認本機擁有權的操作仍會阻擋准入；
它們絕不會被視為已成功取消。

在整個最終驗證期間，已準備應用程式的健康狀態會作為驗收基準下限。
執行 `apply` 時，若健康狀態惡化，系統會在准入或程序變更前予以拒絕；
經審查的計畫不會被替換為較弱的基準。單純的健康狀態改善會保留原摘要。
其他變更（包含應用程式世代、設定、角色與基礎設施）仍須通過現有檢查。
冷啟動基礎設施預覽會驗證保留的專案簽出閘道（gateway）世代，
並以具型別的 `issue` 代碼標記拒絕原因
（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、
`peer-unverified`、`peer-unhealthy`），藉此將不健康或未驗證的對等服務與閘道本身明確區分回報。
這並不會使背景工作程序輪替與較早的計畫相容。請參閱
[實作與啟用邊界](./backend-handoff.md#choose-the-update-mechanism)。

私人重新啟動快照會保留其完整的完整性摘要。比較其重新啟動意圖時，
僅排除專案的 `loadedAt` 時間戳記，因此重新載入相同的定義不會使計畫失效。
設定、啟動順序、環境、發行版本選取項目以及擁有者／清冊識別身分仍維持綁定。

最終驗收會在單一 15 分鐘的期限內，觀測角色、應用程式、健康狀態、原始碼監看、
保留的啟動定義、Console 與原生容器。明確處於待決狀態的啟動或就緒觀測可在該時限內完成收斂。
意圖變更或外部擁有權會立即遭到拒絕。讀取遺失或觀測逾時會記錄 `recovery-required`，
而不會自動汰除可能健康的候選版本。請檢查回執並調解完整的服務狀態，
或請求復原；這兩項操作皆不會重複執行不確定的啟動。

使用 `af43c7e3` 建置的 CLI 會在 `details.timeoutMs` 中回報逾時的時限預算。
當子系統提供待決觀測時，`details.lastObservation` 會識別其階段、原因及任何回報的 PID。
當您離線檢查更新時，相同的原因會出現在 `receipt.error` 中。`console` 觀測可識別待決的 Console 發布作業。
`applications` 觀測可指出正在等待新程序世代的應用程式名稱。

套用經審查的摘要時，會先記錄 `draining`。在包含 `d52ccdde` 的建置中，
含有 `consolePublication` 的計畫會在目前的 Console 與應用程式仍在提供服務時，配置新的 nginx 容器。
其原生 ID、連接埠、設定與掛載的建置必須與計畫相符。回執會在
`consoleAllocation.target` 中記錄配置開始與完成的時間。一旦舊 Console 釋放其位址，
控制器便會啟動該同一容器，並透過 HTTP 讀取其建置戳記。遺失的 Docker 回應會依據已記錄的 ID 進行調解。

在執行 `d52ccdde` 的 macOS 執行個體上，launchd 可能會在原始 nginx 容器仍擁有 Console 名稱與連接埠的情況下完成停止服務。
在此情況下，更新會回報 `The canonical Console belongs to another allocation`
並暫緩應用程式啟動。相同的錯誤也可能會阻擋此建置上的復原作業。
在排程由操作人員協助的復原前，請先檢查 `plan.consolePublication.containerId` 中的原始 ID、
配置回執以及透過 HTTP 提供的建置版本。在確立服務識別身分前，請保留現有容器及其設定。

使用 `d1068168` 建置的協調器會在受監管的關閉完成後，驗證哪個容器持有公開名稱。
它會在啟動所選控制器前，依據完整 Docker ID 釋放經審查的前代容器。
若 Docker 遺失回應，復原作業會使用相同的汰除回執觀測該 ID。
公開名稱下若出現不同的容器，將會阻擋該操作。重新檢查已就緒的配置時，會保留其首次就緒的時間。

在准入時，控制器會暫停新的備份，並可取消計畫中列出的未完成嘗試。
已完成的嘗試僅會進行觀測而不會重播。接著，控制器在停止任何程序前，
必須取得新的復原憑證與未變更的重新啟動意圖。新的備份嘗試或變更的作用中修訂版本都需要重新審查。
服務中的控制器會宣告 `runtimeRestartAdmissionProtocol: 1` 以表示支援此准入合約。

此暫停狀態可在後端替換後繼續保留：新控制器在還原排程與准入備份效果前，
會讀取相同的原生更新回執。即使 CLI 回應遺失，已儲存的排程仍會在
`accepted`、`rolled-back` 或 `aborted` 寫入保存後恢復運作。
在暫停期間，單一限定範圍的觀測器會在經過一秒後重新檢查回執。
它絕不會清除未知的備份宣告，也不會改寫操作人員的排程。
`omnitron backup schedules` 會回報該暫停狀態；其 JSON 的 `admission` 欄位會包含更新摘要／階段，
或在證據遺失或無效時包含 `unconfirmed` 原因。

若准入在關閉前失敗，更新程式會釋放其自身的暫停並記錄 `aborted`；
應用程式會繼續執行而不會進行復原重新啟動。釋放確認訊息若遺失，回執中會保留 `draining`。
復原該階段僅會釋放同一計畫的准入，而不會停止或還原應用程式。
`omnitron backend status` 會持續回報所有活動與復原阻礙項目。

除非每個堆疊皆已具備完全相符的已儲存基礎設施保留審查，否則復原後端也必須支援經審查的堆疊啟動。
安裝新的候選版本並不會為先前的執行時期新增此能力。對於較舊的安裝，請先使用
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 檢查僅限後端的轉換。
在審查並啟用該轉換後，再重新準備 `local-sync`。僅限後端的步驟會保留擁有者與應用程式；
後續的本機計畫會涵蓋它們的重新啟動，並保留升級後的後端以供擁有者復原使用。
有關其範圍與復原合約，請參閱[後端交接](./backend-handoff.md)。

程式化驗證器會從 `@omnitron-dev/omnitron/runtime-artifact` 匯入
`verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、
`readRuntimeManifest`、`runtimeArtifactDigest` 或 `runtimeDigestRecord`。
`inspectRuntimeArtifact` 會為已驗證的檔案系統快照（`RuntimeArtifact`）回傳
`assertUnchanged()` 檢查函式。變更過的快照會使該證明失效；它並非可持久授權執行或啟用的憑證。

## 追蹤部署 {#trace-a-deployment}

開啟 **Projects → Deployments** 並選取目標堆疊。將發行 ID 與接收端對應至您正在追蹤的操作。完成的傳輸僅能確認已送達；在關閉視窗前，請檢查每個世代的啟動狀態與健康狀態。

| 階段 | 指令與佐證 |
| --- | --- |
| 建置 | `omnitron release plan-build <project> <stack>` 會為選定的發行者以及鎖定的專案與框架提交（commit）寫入 Pipeline 定義。儲存前請先檢視其輸出檔案。 |
| 檢視 | `omnitron pipeline show <id>` 會讀取已儲存的定義，其中包含環境變數值。請妥善保密輸出內容。若要檢視執行狀態，請使用 `omnitron pipeline status <runId>`。 |
| 驗證復原複本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 會驗證已註冊節點上處於停止狀態的 PostgreSQL 與 MinIO 複本。 |
| 演練遷移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 會使用實體（physical）驗證執行紀錄。接著 `omnitron stack rehearse-migrations <project> <stack> <release>` 會在該私有複本上執行經過審核的應用程式登錄檔。 |
| 測試寫入後的回退 | `omnitron stack plan-recovery <project> <stack> <release>` 會產生繫結至回退發行版本、探測提交與 QA 節點的定義。其 QA 步驟會使用鎖定的驗證程式與輸入執行 `omnitron pipeline qualify-recovery`。 |
| 檢查准入 | `omnitron stack check-release <project> <stack> <release>` 會回報目標是否接受此發行版本。在停止任何項目之前，請先檢視其阻擋條件。 |

### 復原遺失的回覆 {#recover-a-lost-reply}

請先使用 `omnitron pipeline reconcile <runId>` 檢視原始執行紀錄。協調（reconciliation）程序會讀取回執（receipt）。僅憑遺失的回覆無法判斷接收端是否已經執行動作。

- 針對選定的發行版本，請使用 `omnitron stack confirm-start <project> <stack>` **確認執行中的世代**。請提供原始的 `--release`、`--manifest` 摘要與 `--node-id`。這會檢查執行中的應用程式，而不會另外啟動複本。
- 針對完整停止操作，請使用 `omnitron stack confirm-stop <project> <stack>` **確認原始操作**。將 `--operation`、`--source-node` 與 `--source-host` 對應至經審核的停止操作。
- 針對中斷的本機更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 會預覽因前置條件失敗而略過的應用程式。在提供 `--review` 之前，請先驗證建議的清單。

### 檢視中斷的安裝 {#inspect-an-interrupted-installation}

針對中斷的被動階段，請使用具備合格資格的檢查者執行 `omnitron fleet rollout inspect-stage-fence <node>`。對應的 Linux 管理員指令為 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本機對應指令 `omnitron service recover-stage-fence` 之前，請保留觀察結果並驗證主機與重新開機佐證。

`omnitron service recover-installation` 會檢視已失效的安裝程式及其租約（lease）。僅在已納管的執行個體上淘汰經審核的租約。內部的 `omnitron fleet retain-bundles` 步驟屬於受管工作流程的一部分；請將其回執與執行紀錄一併保留。

## 常駐程式生命週期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在背景啟動常駐程式。會自動偵測目前工作目錄或任何上層目錄中的 `omnitron.config.ts`。

| 選項 | 效果 |
| --- | --- |
| `-c, --config <path>` | 明確指定 `omnitron.config.ts` 的路徑 |
| `-p, --project <name>` | 初始專案名稱（預設：從目前工作目錄自動偵測） |
| `-f, --foreground` | 將常駐程式附加至終端機或監控程式（supervisor）執行 |
| `--no-infra` | 略過 Docker 基礎架構佈建 |
| `--no-watch` | 在整個常駐程式範圍內停用檔案監看 |
| `--master` | 首次執行：設定為叢集中的 master 節點 |
| `--slave [host:port]` | 首次執行：設定為 slave 節點；可選擇指定 master 位址 |
| `--webapp` / `--no-webapp` | 切換是否自動啟動主控台 UI |

前景啟動會將控制權交還給常駐程式生命週期，而非 CLI 結束處理常式。初始化完成後，該程序會持續提供 RPC 服務；其關閉作業由 Titan 處理。若常駐程式已在執行中，再次執行 `up --foreground` 會回報該狀態並直接返回，不會啟動第二個控制器。

### `omnitron down` {#omnitron-down}

停止常駐程式 — 優雅地停止此獨立安裝所擁有的每個受管專案、堆疊與基礎架構容器。支援全域 `--json` 選項，若關閉失敗或無法連線至常駐程式，則以非零結束碼結束。

### `omnitron release preflight` {#omnitron-release-preflight}

檢視建置工具可用性、已設定的建置器（builder）容量、進行中與佇列中的工作，以及共用儲存區發佈支援狀態。支援 `--json` 以供 CI 或管線閘道（pipeline gate）使用。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器的建置工作，可選擇性地限定為單一已註冊的 `[project]`。支援 `--json` 以供代理程式或 CI 用戶端使用。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

依據 ID 讀取單一建置工作，包含其閘道、進度與最後一次錯誤。傳入 `--follow` 可持續觀察階段轉換直到工作完成；支援 `--json`。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

依據 ID 取消單一佇列中或執行中的建置工作，且不影響其他專案佔用的插槽（slot）。支援 `--json`。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用與 Console 部署對話方塊相同的唯讀方法，讀取本機或遠端堆疊的部署准入決定。支援 `--json`，並在拒絕時以非零結束碼結束。

| 選項 | 效果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：檢視在相同擁有者（owner）與保留容器上的應用程式重新啟動 |
| `--prepared <digest>` | 重新檢查確切的已備妥替換來源 |
| `--recovery-release <id>` | 檢視具備在已遷移結構描述（schema）上寫入資格的回退發行版本 |
| `--recovery-run <uuid>` | 該復原發行版本的原生驗證執行 ID |
| `--recovery-probe <commit>` | 合格應用程式復原探測的完整 Git 提交雜湊 |
| `--first-write` | 檢視受監管的應用程式以及累加式遷移（additive migration）的首次寫入准入 |
| `--verify-run <uuid>` | 在首次寫入檢視期間重新讀取原生已關閉的實體複本 |

### `omnitron ping` {#omnitron-ping}

探測常駐程式是否在其 Socket 上回應。結束碼 `0` 表示可連線；非零則表示常駐程式已停止或無法連線。支援 `--json`。

### `omnitron kill` {#omnitron-kill}

當 `omnitron down` 沒有回應時，強制終止本機常駐程式程序。此操作不會執行優雅的應用程式排空（draining）；事後請檢查執行中的程序與擁有者（owner）回執。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向作業系統註冊平台的程序。在常駐（resident）模式下，擁有者（owner）會保持應用程式持續執行，同時由獨立的 guardian 監控後端。在耦合（coupled）模式下，常駐程式同時擁有應用程式程序，因此常駐程式故障可能會中斷這些應用程式。作業系統層級監控與應用程式層級監控各自承擔獨立的職責。

| 指令 | 效果 |
| --- | --- |
| `omnitron service install` | 註冊作業系統監控；常駐模式要求後端與擁有者皆處於停止狀態 |
| `omnitron service install --prepare` | 在不停止程序的情況下準備獨立的擁有者／後端服務定義 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 將已安裝的擁有者版本與選定的 guardian／後端分開準備 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 專用的 Linux 服務帳戶發佈其經檢查的監控紀錄並保留前一個版本。 |
| `omnitron service system-pair <action>` | 主機管理員審核、安裝或啟動專用的 systemd 配對。安裝與啟動均需通過確切的審核。 |
| `omnitron service uninstall` | 停止受監控的常駐程式並移除服務 |
| `omnitron service status` | 檢查作業系統是否正在監控及其回報狀態 |

準備階段預設會將兩個角色皆指向選定的密封執行時期（sealed runtime）。`--owner-runtime` 則透過完整的 SHA-256 雜湊值選取另一個已安裝且經過驗證的擁有者。其原生執行檔與宣告的功能必須符合選定的後端需求。在經過審核的關閉程序之後，請使用相同的擁有者雜湊、選定的後端雜湊與服務範圍（scope）進行安裝。在停止狀態下可重複執行 `service install --prepare` 以審核不同的已安裝角色。已儲存的計畫必須仍屬於相同的執行個體、執行目錄、服務範圍與原生服務；其經過驗證的私有環境會完整保留，包含目前 Shell 中不存在的密鑰。無效的已儲存紀錄將被拒絕準備。安裝作業會在執行時期操作鎖定下維持嚴格的角色比對，並要求程序已停止且原生服務處於靜止狀態；僅憑找不到 PID 並不足夠。安裝作業不會自動停止服務、選擇備援版本或升級舊擁有者的功能。僅更新後端時請使用 `backend upgrade` 並保留目前的擁有者。

| 平台 | 範圍（`--scope user\|system`） | 寫入的檔案 |
| --- | --- | --- |
| macOS | `user`（master 的預設值） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（在常駐模式下另含 `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（在常駐模式下另含 `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（在常駐模式下另含 `omnitron-owner.service`） |
| Linux | `system`（slave 的預設值） | `/etc/systemd/system/omnitron-daemon.service`（在常駐模式下另含 `omnitron-owner.service`） |

**重新啟動僅限當機復原（crash-only）**，因此 `up` 與 `down` 仍保有原本的語意。優雅的 `omnitron down` 會以結束碼 0 結束並保持停止狀態；發生當機或收到 `SIGKILL` 時則會異常結束並重新啟動（在 launchd 上為 `KeepAlive={SuccessfulExit:false}`，在 systemd 上為 `Restart=on-failure`）。安裝服務並不會讓 `down` 失效。

在耦合模式下，監控程式會執行與 `omnitron up` 所分支（fork）相同的 `daemon-entry.js` —— 單一常駐程式程式碼路徑搭配兩個啟動器 —— 且該進入點具備單一執行個體 PID 防護機制，因此兩者永遠不會同時繫結。

## 開發 SDK {#development-sdk}

自 Omnitron 0.4.9 起，啟動或重新啟動原始碼應用程式會在啟動前重新整理其現有的 esbuild context。即使應用程式原始碼檔案未曾變更，修復後的套件安裝仍會重新解析。CLI 與 RPC 僅在確認應用程式上線後才回報成功；在重試之前，請先檢查失敗或進行中的啟動作業。

| 指令 | 結果 |
| --- | --- |
| `omnitron sdk init` | 準備取用端工作區的 pnpm hook 與發行 lockfile |
| `omnitron sdk dev [checkout]` | 選取本機 SDK 並監看其變更；`--stack <name>` 可啟用受監看本機應用程式的重新整理；`--reuse-only <digest>` 可重複使用已驗證的建置而無須重新建置 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 建置 SDK、在經審查的基礎設施上啟動已停止的本機工作樹並持續監看。加上 `--no-watch` 可僅執行單次。 |
| `omnitron sdk status [--stack <name>]` | 驗證匯入並顯示使用中的來源。針對堆疊，會將其 SDK 輸出與目前的擁有者世代與已記錄的重新整理回執進行比對。支援全域 `--json`。 |
| `omnitron sdk prepare [checkout] --check` | 檢查下一個開發選取項目是否需要復原快照。省略 `--check` 可在取用端服務期間保留該快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 依據擁有者檢查已記錄的 SDK 啟動狀態。省略 `--check` 可確認已認可的啟動。 |
| `omnitron sdk adopt --stack <name> --check` | 在取用端停止的狀態下審查目前檔案。`--review <digest>` 會接受經審查的狀態，並將先前不確定的嘗試保留在歷史紀錄中。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 使用明確的回滾產物還原或準備經審查的凍結登錄檔 SDK 轉換 |
| `omnitron sdk vendored` | 還原已提交的 SDK 封存檔，並驗證其 lockfile 完整性、已安裝檔案及間接相依套件 |
| `omnitron sdk recover [--stack <name>]` | 在不重新建置或安裝的情況下還原保留的 SDK 位元組與相依性繫結 |

每個指令皆接受 `--project-dir <path>`。開發者選取項目僅限於本機。監看程式會在 `sdk dev` 的前景執行；儲存選取項目並不會建立背景監看程式。請保持該指令持續執行，或在結束後重新啟動。

`recover` 需要具備已驗證檔案所有權的保留轉換，且原始碼應用程式必須處於停止狀態。搭配 `--stack` 時，它也會檢查指定的本機堆疊。若在建置或安裝中斷前未記錄檔案或輸出的所有權，它會拒絕覆寫不相關的編輯或輸出。復原僅會還原位元組與繫結；不會重新啟動應用程式或驗證其就緒狀態。在恢復工作前，請先檢查 `sdk status` 與經審查的堆疊狀態。

自 Omnitron 0.4.9 起，`sdk status` 亦會驗證目前的 Turbo 建置輸入、原生 Node 產生器與輸出摘要。唯有當這些項目與已儲存的建置檢查點相符時，才會回報為最新建置。若原始碼或相依套件已變更、建置未完成或檢查點較舊，則需透過 `sdk dev` 重新建置；檢查作業絕不會進行安裝、建置或重新啟動應用程式。

針對執行已確認登錄檔 SDK 安裝的堆疊，`sdk status --stack` 也會驗證由一連串已接受的 `local-sync` 執行時期更新所產生的新應用程式世代（使用由 `runtime update prepare` 所附加的唯讀 `registrySdk` 基準，前提是連結的 `registeredPath` 能解析至其實體 `root`，且服務中的世代、擁有者 ID、保留的停止 ID 與清冊在準備、准許、還原與接受各階段皆一致）。`registrySdk` 僅作為 `sdk status --stack` 的基準佐證——它絕不會變更安裝回執或授權 SDK 選取、復原、對帳或移轉，也無法由已中止的計畫、回滾、單純的停止／啟動、`preservationRenewal` 或已變更的簽出產生。在 SDK 保留期間，進度列最多每 2 秒回報一次已完成的一般檔案、符號連結與邏輯 MiB 數量（並在 `verify` 階段回報一次）。

SDK 監看使用 Xec Loader 進行檔案系統觀察。自 Omnitron 0.4.9 起，受監看的目錄與共用檔案皆遵循 Turbo 工作圖；由 Turbo 輸入決定變更是否需要建置。請在 Turbo 中宣告建置輸入，包含產生器與共用設定。不支援或無界限的監看根目錄會產生明確錯誤。系統可偵測不可分割的儲存作業、合併變更，並在建置期間所做的編輯會於之後處理。產生的輸出與已安裝的相依套件不會觸發重建迴圈。取消操作會關閉監看程式並等待進行中的建置完成。
請參閱[本機 SDK 開發與登錄檔部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 專案管理 {#project-management}

*專案*是指包含多個具名堆疊的單一儲存庫。只需註冊該儲存庫一次；子目錄設定會將堆疊歸屬於該擁有者。關於組合與安全整合，請參閱[專案與堆疊](./projects.md)。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 註冊儲存庫（僅需一次） |
| `omnitron project configuration list <project>` | 列出擁有的設定來源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 匯入所有來源堆疊；選用的 `--registration` 可保留舊版命名空間 |
| `omnitron project configuration detach <project> <name>` | 在不重新啟動應用程式的情況下，將已匯入的來源還原為獨立註冊 |
| `omnitron project topology`（可選專案名稱、`--stack <name>`） | 顯示已設定的相依性與涵蓋範圍警告；支援全域 `--json` |
| `omnitron project list`（別名 `proj list`） | 列出已註冊的專案 |
| `omnitron project remove <name>` | 取消註冊（不會刪除檔案） |
| `omnitron project scan` | 掃描應用程式啟動引導並回報其基礎設施需求 |

別名：`omnitron proj` 的作用與 `omnitron project` 相同。

## 堆疊管理 {#stack-management}

*堆疊*（stack）是專案內的具名環境（常見值：`dev`、`staging`、`prod`）。堆疊會將部署與基礎架構的範圍限定在專案中一部分的應用程式。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（別名 `stacks list`） | 列出所有專案中的所有堆疊（可使用 `-p, --project` 篩選） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 建立新堆疊（`-t, --type local\|remote\|cluster`，預設為 `local`；`-a, --apps` 為以逗號分隔的名稱或 `all`，預設為 `all`） |
| `omnitron stack delete <project> <stack>` | 刪除堆疊 |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | 堆疊內每個應用程式的狀態（以及可選的遠端部署確認等待） |
| `omnitron stack progress <project> [stack]` | 每個堆疊、節點與應用程式的最新遠端傳輸觀測結果，包含其操作 ID 與任何版本 ID |
| `omnitron stack diagnose <project> <stack>` | 啟動前的唯讀先決條件檢查與規劃變更 |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | 管理員預覽或確認[保留的容器觀測結果](#revalidate-local)。會維持應用程式原本的停止或執行狀態。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 管理員在具有保留容器且執行中的本機工作樹堆疊上，預覽或確認[本機閘道 Lua 重新載入](#reload-local-gateway)（`--revalidate` 會在 Docker 重新啟動後進行檢查）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [在冷啟動後檢視本機閘道變更，而不啟動應用程式。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 從已設定的儲存區擷取缺少的版本、檢查目標准入，並在本機或遠端堆疊上暫存封存檔 |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | 啟動堆疊。明確指定的版本會成為持久的本機選擇，後續啟動將會重複使用該版本。 |
| `omnitron stack start <project> <stack> --working-tree` | 從已註冊的原始碼啟動已停止的本機堆疊，並清除其版本選擇。僅限版本的堆疊會拒絕此選項。 |
| `omnitron stack resume <project> <stack>` | 在已確認的叢集停止後，於各節點上恢復保留的版本。部分或未確認的結果會以非零結束碼退出。請在 `--json` 輸出中檢視每個節點。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 檢視每個目標。預設會停止應用程式與容器，並保留磁碟區。加上 `--keep-infrastructure` 則會停止應用程式，同時保留容器與擁有權。執行時請使用相同的模式與摘要。 |
| `omnitron stack runtime <project> <stack>` | 顯示執行時期詳細資訊（容器、連接埠） |

僅停止應用程式的維護停止也會停用應用程式的自動恢復，並保留所選取的版本。後端或擁有者重新啟動時不會再次啟動它；請明確使用 `stack start`。兩種停止模式共用相同的權限、檢視、執行圍籬與每節點收據。無法確認保留狀態的舊版遠端節點會阻斷準備作業，而不會收到具破壞性的備援方案。請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

### 在本機 Docker 重新啟動之後 {#revalidate-local}

如果相同的容器再次恢復健康，但其觀測到的世代（generation）已變更，管理員可以在執行中的後端上檢視相關證據。這需要一個擁有其基礎架構的已註冊本機堆疊、一個保留的配置，以及現有的保留啟動核准。

```bash
omnitron --json stack revalidate sample dev
```

比對預覽中的專案、堆疊、容器 ID 與變更。在決定是否確認前，請先檢視 `data.launch`。

| 變更內容 | `data.launch` | 確認效果 |
| --- | --- | --- |
| 核准仍然相符 | `unchanged` | 已儲存的啟動核准保持為最新狀態。 |
| 僅原生觀測結果不同 | `renew` | Omnitron 會使用該觀測結果續訂核准。 |
| 無法從新證據重現先前的啟動 | `separate-review-required` | 監控系統會接收新的觀測結果。已儲存的啟動保持不變。 |

如果啟動需要個別檢視，請使用
`omnitron stack start sample dev --infrastructure preserve --dry-run` 進行檢查。

若要確認，請將確切的 `data.digest` 傳遞給
`omnitron stack revalidate sample dev --review <digest>`。這會再次檢查容器。替換容器，或變更擁有者、設定或輸入（ingress）繫結皆會阻斷確認。這兩個步驟都不會啟動應用程式、佈建容器、選取版本或執行遷移。

### 重新載入本機閘道 Lua 模組 {#reload-local-gateway}

在具有保留閘道容器、獨立擁有且執行中的本機工作樹堆疊上，管理員可以在兩個不同的 40 字元 Git 提交之間，檢視並重新載入單一既有的 `lua/*.lua` 檔案（模式 `0644`）變更，而無需停止應用程式或替換容器。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

預覽會從本機 Git 物件讀取兩個提交，驗證 HEAD、Git 索引與即時掛載的檔案皆符合 `--to`，驗證四個唯讀閘道掛載（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），並傳回 `operation: "reload"`（或當先前已確認的重新載入僅等待監控協調時為 `"adopt"`）以及一個 64 字元的 SHA-256 `digest`。使用 `--review <digest>` 進行確認：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重新載入會測試 OpenResty 設定、在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下寫入私密意圖收據、傳送一次 `HUP` 訊號、等待同一主程序（master）下的替換工作程序，並僅在 `launch` 為 `renew` 時續訂已儲存的啟動核准。如果在確認期間遺失 RPC 確認回應，CLI 會以非零結束碼退出並顯示 `outcome: "unknown"`，且不會自動重試；在採取其他動作之前，請先檢查堆疊並重新預覽。

對於已停用的本機堆疊，請搭配目前已完成之 `--keep-infrastructure` 停止的 `--retained-stop <uuid>`（在沒有作用中基礎架構監控程式執行時的冷閘道停止，會在 `stack stop --keep-infrastructure --dry-run` 中設定 `coldGateway: true`，並需要獨立的清冊確認加上明確的 `--review <digest>`，同時記錄 `retainedGatewaySha256`）。`--revalidate` 與 `--retained-stop` 互斥，且 `--retained-stop` 必須為小寫 v4 UUID。請檢查每個保留的容器 ID、啟動時間與 Lua 雜湊值。加上 `--review <digest>` 時請維持相同的提交與停止 UUID。預覽與確認皆會回報 `savedStart: null` 及 `launch: "separate-review-required"`。應用程式會保持停止狀態。閘道收據不授權進行 SDK、備份或資料庫遷移。

### 使用保留的基礎架構重新啟動 {#restart-with-preserved-infrastructure}

對於保留的版本，請在執行前檢視保留啟動：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在經過檢視的停止之後，將傳回的摘要用於該確切的啟動：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留啟動會重新檢查版本准入與原生基礎架構證據。它會略過佈建、設定、遷移、靜態上傳與環境佈建；若有不相符的情況則會拒絕啟動。執行時期或安裝路徑的變更可能會使先前的摘要失效，進而需要重新檢視。

`stack stop --keep-infrastructure` 會持久性地選取保留原則。一般的啟動或自動啟動無法在無聲無息中以協調（reconciliation）取代它。明確指定的 `--infrastructure reconcile` 是一項需單獨檢視的佈建、設定與遷移操作。有關責任邊界，請參閱[基礎架構擁有權](./infrastructure.md#infrastructure-ownership)。

在首次啟動前或變更環境後：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

相同的報告會顯示在 Console 的 **Stacks → Diagnose** 下。JSON 包含 `checkedAt`、`durationMs`、`status`、結構化的 `checks` 以及明確的 `deferred` 涵蓋範圍。結束碼 `0` 表示先決條件檢查已通過，可能包含規劃中的建立或下載；`1` 表示發現阻斷項目；`2` 表示證據不完整或請求失敗。先決條件檢查成功並不代表保證資料庫遷移或應用程式啟動成功。此作業不會執行任何佈建或遷移。

本機 Docker 檢查包含已宣告的容器擁有權、規格變更、健康狀態、映像檔與具名磁碟區可用性、繫結掛載（bind mounts）以及主機連接埠衝突。遠端目標主機檢查仍明確標示為不完整；`infra inspect` 與 `node check` 可提供互補的證據。專案設定為背景服務（daemon）所載入的設定；編輯專案設定檔後請重新載入。

### 將已停止的堆疊移至已檢視的節點 {#move-a-stopped-stack}

| 指令 | 建立項目 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在符合資格的建置機器上擷取可攜式部署宣告。 |
| `omnitron stack review-host-bindings <project> <stack>` | 讀取該版本與接收端的公開主機設定與單元摘要。 |
| `omnitron host-config attest <profile>` 與 `omnitron host-config receive <ticket>` | 證明（attest）已安裝的私密設定，並授權在 Linux 接收端上進行短期被動安裝。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收端的憑證（ticket）安裝已檢視的主機設定。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用從標準輸入讀取的加鹽指紋，比對錢包檢查已核發的 Monero 主網子地址。 |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 檢視已停止堆疊的版本與接收端。將傳回的摘要傳遞給 `--review` 可記錄該配置（使用 `stack confirm-start --journal-run <ids...>` 確認啟動）。 |

配置決定（placement decision）會識別目的地。請於啟動後驗證執行時期健康狀態與應用程式資料。[版本生命週期](./releases.md)

## 應用程式生命週期 {#app-lifecycle}

`omnitron watch` 控制單一應用程式的原始碼監看。使用 `omnitron watch status <app>` 檢視其註冊狀態，使用 `omnitron watch suspend <app>` 在程序執行期間暫停監看，並使用 `omnitron watch resume <app> <receipt>` 恢復該註冊以監看後續變更。

這些指令接受一個 `[app]` 引數。若未指定應用程式，則會對**所有**受管理的應用程式執行操作。

`start`、`stop` 與 `restart` 僅會輸出純文字，且在開始執行動作前便會拒絕 `--json` 與 `OMNITRON_OUTPUT=json`。若要以結構化方式檢視操作後的應用程式狀態，請使用 `omnitron list --json`。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron start [app]` | 透過執行中的常駐程式啟動指定應用程式。全域啟動亦可同時啟動已停止的常駐程式。 |
| `omnitron stop [app] [-f]` | 停止所選的應用程式。傳入 `--force` 可請求強制停止。 |
| `omnitron restart [app]` | 停止並重新啟動 |
| `omnitron reload [app]` | 逐一重新載入指定受監管應用程式的子程序。傳統應用程式會進行重新啟動。目前的批次指令會觸發完整重新啟動。 |

使用完整的應用程式名稱（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`）可將請求限制在單一程序群組。現有應用程式會使用其已註冊的啟動定義，在專案重新載入後亦同。若兩個堆疊共用了相同的簡稱，操作人員就必須選擇完整名稱。當找不到已註冊的控制代碼時，`start` 與 `restart` 會接受來自其對應專案與堆疊的宣告。若指定名稱的啟動操作無法連線至常駐程式，將會以錯誤結束。使用 `omnitron up` 啟動常駐程式時，亦可同時啟動其已設定的堆疊。使用 `omnitron stop all` 可一次套用至所有受管理的應用程式。這些操作皆需要常駐程式處於可回應狀態。在收到常駐程式無法使用訊息或發生連線中斷後，請務必使用 `omnitron list --json` 確認觀測到的應用程式狀態，切勿盲目重試。若要明確關閉常駐程式，請使用 `omnitron down`。

指定名稱的 `stop` 僅控制目前的程序群組；它**不會**在已啟用的堆疊中永久排除該應用程式。後續的堆疊啟動或開機復原仍可能再次啟動該應用程式。請勿將成功的停止回執視為連接埠或工作負載識別身分將持續保留給替代服務使用的保證。`stack stop` 會針對**整個堆疊**記錄持久性意圖；它無法替代在同層應用程式維持執行時單獨排除某個應用程式的機制。[限定範圍擁有者合約](./backend-handoff.md#owner-compatibility)提供了底層的隔離保護，但公開的單一應用程式生命週期介面目前尚未開放該項保證。

## 資訊 {#information}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron list`（別名 `ls`） | 每個應用程式佔一列，其後為每個拓撲程序各佔一列 |
| `omnitron status` | 常駐程式全域總覽（應用程式、執行時間、領導者、基礎設施） |
| `omnitron config [--json]` | 輸出解析後的生態系統設定 |
| `omnitron init [--force]` | 在目前目錄寫入起始設定。覆寫現有設定需要確認或明確加上 `--force`。 |
| `omnitron init --existing --check` | 預覽現有套件或工作區的框架宣告與設定。 |
| `omnitron init --existing` | 寫入用於註冊的空白應用程式與堆疊設定。 |

使用 Ctrl+C 取消覆寫提示會保留現有設定並以狀態碼 `130` 結束。非互動式的覆寫則需要 `--force`。從 Omnitron 0.4.15 起，`--automation`、`--database` 與 `--service` 可為新的[專案起始範本](./projects.md#choose-a-project)選擇獨立的功能。針對現有工作區，請參閱[註冊逐步指南](./projects.md#bring-an-existing-project)。

**判讀 `omnitron list` 的子列。** 每個縮排的資料列都代表應用程式程序拓撲中的一個項目，其中兩個欄位傳達了單一數字無法表達的資訊。

集區項目（即宣告 `instances > 1` 的項目）會執行多個程序，且該資料列只會顯示其中一個 PID，因此同時也會顯示目前的即時工作程序數量：`transform (worker) ×2`。當實際數量偏離拓撲宣告值時，會以黃色顯示為 `×1/2`；`doctor` 也會將相同的偏移回報為一項診斷結果。

當沒有任何機制統計該資料列的重啟次數時，`RST` 會顯示 `-` 而非 `0`。監管器會針對每個子程序維護重啟次數，而集區並非監管器的單一子程序，因此對於集區資料列而言，最準確的呈現方式就是標示為未追蹤。若顯示 `0`，會讓「從未重啟」與「未納入統計」看起來完全相同。

`UPTIME` 代表該資料列所顯示 PID 對應程序的執行時間，而非整個應用程式的執行時間。在一個已運行一週的應用程式底下，若某個子程序在一小時前重啟過，其顯示就會是一小時。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

此指令使用與 Console **System** 相同的有界收集器。指定名稱的節點會透過已驗證的網狀網路進行查詢。JSON 輸出包含目標、收集計時、完整性以及完整快照。可檢視 `snapshot.unanswered` 以確認個別收集器的失敗情況。結束代碼 `1` 表示無法取得、過期或不完整的讀數，或是主機時鐘超前過多。即便如此，JSON 中仍會包含所有成功收集到的量測資料。

堆疊啟動亦會在 JSON 中公開其執行結果。`outcome: "confirmed"` 要求堆疊處於執行中、所有回報的應用程式皆已上線，且沒有遺失任何基礎設施或節點。部分回覆會包含受影響的資源並將結束代碼設為 `1`。傳輸逾時會使結果處於未確認狀態。在重試請求前，請先檢視堆疊與部署歷史紀錄。

## 監控 {#monitoring}

常駐模式使用獨立的擁有者與後端守護服務。關於事前準備、當機復原、系統範圍及擁有者故障邊界，請參閱[後端替換](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

即時追蹤日誌。省略 `[app]` 可讀取常駐程式自身的日誌。

| 選項 | 效果 |
| ------ | ------ |
| `-f, --follow` | 串流輸出新日誌項目 |
| `-n, --lines <N>` | 顯示最後 N 筆項目（預設 `50`） |
| `-l, --level <lvl>` | 設定 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 的最低嚴重性層級。使用 `unknown` 或應用程式自訂層級時則進行精確比對。 |
| `-g, --grep <pattern>` | 依訊息正規表示式篩選 |
| `--file` | 從日誌檔案讀取（常駐程式離線時自動退回此模式） |
| `--node <name-or-id>` | 從已註冊的遠端節點讀取複寫紀錄；絕不會退回讀取本機檔案 |

在正式環境進行診斷時，請使用完整的應用程式控制代碼：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 會透過註冊表解析節點名稱或唯一 ID 前綴，並使用與 Console 相同的 `OmnitronLogs.streamLogs` 合約。`--node` 與 `--file` 互斥。若要查詢本機，請省略 `--node`。JSON 輸出會記錄來源與節點；空的結果並不代表沒有發生過請求。

### `omnitron monit` {#omnitron-monit}

互動式終端機儀表板，顯示即時的個別程序狀態、CPU、RSS 記憶體及重啟次數。按 `q` 離開；不支援 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

彙整來自 `titan-health` 指標的常駐程式與應用程式健康狀態報告。省略 `[app]` 可檢視完整的常駐程式摘要；支援 `--json`，且當整體狀態為降級或不健康時會以非零狀態碼結束。

### `omnitron metrics [app]` {#omnitron-metrics-app}

目前 CPU、記憶體、延遲、RPC 計數器以及指標儲存確認狀態（`storage.status`）的快照。支援 `--json`。

| 選項 | 效果 |
| --- | --- |
| `--local-postgres-waits` | 使用本機控制平面 PostgreSQL 設定檔檢視彙總等待事件與資料表計數器 |

### `omnitron telemetry reset` {#telemetry-reset}

管理員可以在 CLI 或 Console 中分別重設指標與營運日誌。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理員可以使用 `--dry-run`（預設行為）預覽所選歷史資料的大小。`--scope` 接受 `metrics`、`logs` 或 `both`。`--review` 與 `--receipt` 需要小寫的 v4 UUID，且彼此之間以及與 `--dry-run` 皆不可同時使用；重複的 `--scope`、`--review` 或 `--receipt` 旗標以及多餘的位置引數都會被拒絕。重設作業會永久刪除控制器 PostgreSQL 資料庫（`public.metrics_samples` 與／或 `public.logs`）中所有應用程式的該項歷史資料，包含已同步的複本。稽核紀錄、同步回執、日誌檔案、備份與遠端資料庫則會維持完整。重設完成後，佇列中的項目或新產生的項目仍可能陸續出現。

請在兩分鐘內於相同工作階段與範圍中使用 `--review <uuid>` 進行一次確認。啟動前的驗證失敗會回報 `outcome: "not-started"`。若確認回應遺失，CLI 會以狀態碼 `1` 結束並回傳 `{ scope, outcome: "unknown", receiptCommand }`；此時請使用相同範圍查詢 `--receipt <uuid>`，切勿重複執行重設。

### `omnitron health-check [app]` {#omnitron-health-check-app}

檢查應用程式回報的健康狀態、宣告的就緒狀態以及 HTTP/TCP 可用性。執行中的程序或 HTTP 200 無法覆寫失敗的應用程式健康檢查結果。若未指定應用程式名稱，則會涵蓋所有本機應用程式及已宣告的堆疊基礎設施。

使用 `omnitron --json health-check [app]` 可取得相同的結構化報告。當任何檢查結果為降級或不健康時，純文字與 JSON 模式皆會以狀態碼 `1` 結束；JSON 輸出會保留各項個別檢查結果及其原因。

### `omnitron discover` {#omnitron-discover}

透過 `OmnitronDiscovery.scanAll` 掃描本機 Docker 容器與已註冊的 SSH 主機，以找出尚未納入註冊表追蹤、但由 Omnitron 管理的程序與容器。在納管現有叢集時非常實用。

## 擴縮容 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

調整執行中引導式應用程式內某個已宣告程序集區的大小。必須指定程序名稱；傳統應用程式與單例程序無法調整大小。數量必須為正安全整數。固定集區接受從 1 到其設定 `maxInstances` 之間的數值（若未設定上限，則為所宣告的大小）。自動集區會保留其宣告的初始大小作為下限，並使用所設定的上限；若未設定上限，則為初始大小的四倍。

此操作僅會變更執行時期的成員數量，直到下次重新啟動為止。它不會改寫應用程式設定；重新啟動後將會恢復為宣告的大小，且自動擴縮容仍會維持啟用。結果會回報所選集區的觀測數量。針對代理程式，`omnitron --json scale <app> <count> --process <name>` 會回傳請求內容、觀測結果以及 `lifetime: "until-restart"`。若已派送的請求發生逾時或結果不明，請先檢視該集區狀態再進行重試。

擁有者必須宣告支援 `processPoolResize@1`。較舊版本的擁有者會拒絕該請求，且不會變更應用程式。僅更新後端並不會為執行中的擁有者新增此項能力。

## 診斷 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

對整個安裝環境執行一次全面掃描，回報問題並附上識別該問題的依據以及修復用的指令。

它會直接讀取資料庫，而不是透過常駐程式，因為即使資料庫結構描述遺失，常駐程式仍然能正常回應 RPC 請求。

**檢查項目。** 每項檢查結果的 `id` 都會以其來源區域開頭，因此下表與實際輸出所使用的清單完全一致：

| 區域 | 檢查內容 |
| ---- | -------- |
| `daemon` | 是否回應、回應速度、近期是否曾重新啟動、是否正在彙總指標 |
| `app` | 受管應用程式及其子程序，以及它們宣告的連接埠與實際回應的連接埠是否相符 |
| `disk` | 執行個體檔案系統上的可用空間，以及 Linux RAID 或 NVMe 健康狀態。[檢查儲存空間警示](./diagnostics.md#host-storage-health)。 |
| `infra` | 基礎設施容器、其健康狀態、發佈的連接埠，以及已從堆疊分離的容器 |
| `db` | 可連線性、常駐程式所需的資料表、待執行的遷移，以及 `public.logs` 和 `public.metrics_samples` 的資料表大小／膨脹情況（包含最舊資料列存在時間，以及引導先預覽執行 `omnitron telemetry reset --scope <metrics\|logs> --dry-run`） |
| `build` | 比建置輸出更新的原始碼、從未建置的原始碼，以及比目前執行中建置更舊的常駐程式 |
| `webapp` | 主控台是否正常提供服務，以及其代理是否能連上常駐程式 |
| `logs` | 是否有單一訊息主導當天的錯誤；在沒有單一訊息主導時是否出現大量重複；是否有紀錄被重複儲存兩次；是否有某項作業正無限重試 |
| `alerts` | 其運算式永遠無法觸發的已啟用警示規則 |
| `metrics` | 是否有任何 CPU 或記憶體讀數傳入 |
| `project` | 每個已註冊專案的組態，直接從檔案讀取而非向常駐程式查詢 |
| `auth` | 哪些 RPC 方法無須憑證即可回應，以及常駐程式是否可從本機以外的主機連線 |
| `doctor` | 因自身原因失敗的檢查，確保任何檢查缺口都不會被靜默忽略 |

| 選項 | 作用 |
| ---- | ---- |
| `--json` | 機器可讀的輸出（見下文） |

當任何檢查結果的嚴重程度為 `error` 時，結束代碼為 `1`，因此適合作為 CI 閘道使用。

**「未發現問題」代表什麼。** 無法執行的檢查會與已執行且未發現問題的檢查分開回報：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

無法連線的資料庫會連帶導致五項檢查無法進行，而無回應的常駐程式則會導致七項檢查無法進行。如果沒有該區段，靜默略過的檢查缺口與真正乾淨的結果在輸出上會完全相同，進而將維運人員導向截然相反的判斷方向。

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

`ok` 代表「未發現任何問題」；`complete` 代表「所有項目皆已檢查」。只讀取 `ok` 的閘道無法區分健康的安裝環境與未經檢查的環境。

每項檢查結果都帶有穩定的 `id`——例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 項目會列出該檢查原本會回報的 `id`，若該檢查涵蓋多項結果，則以 `prefix.*` 表示。

`project.config-unloadable` 特別值得在實際遇到問題前先了解：當常駐程式無法載入某個組態時，它會拒絕啟動，而不是在沒有任何應用程式的情況下啟動；因此這項結果所回報的，正是您在該專案目錄執行 `omnitron up` 失敗時會看到的訊息。這項檢查會直接讀取檔案而非詢問常駐程式，因為常駐程式所持有的可能是數小時前載入的組態，無法得知檔案之後是否已被修改。

### `omnitron inspect <app>` {#omnitron-inspect-app}

針對單一應用程式進行深度診斷——包含公開的服務、記憶體分佈與待處理的請求。

| 選項 | 作用 |
| ---- | ---- |
| `--graph` | 改為繪製即時 DI 相依性圖表，而非記憶體／服務資訊 |
| `--format <mermaid|dot|json>` | 圖表格式（預設為 `mermaid`） |
| `--focus <token>` | 將圖表限制為單一權杖及其封閉集合 |
| `--direction <ancestors|descendants|both>` | 封閉集合的方向（預設為 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在受管應用程式上呼叫 RPC 方法：

```bash
omnitron exec api users findById u_42
```

當引數外觀符合 JSON 格式時會以 JSON 解析，否則視為字串。

### `omnitron env <app>` {#omnitron-env-app}

顯示應用程式解析後的環境變數（合併專案、堆疊與個別應用程式覆寫設定之後），預設會遮蔽機密值。支援 `--json`。

| 選項 | 作用 |
| --- | --- |
| `--reveal` | 以明文顯示機密值（僅限 `admin`；會呼叫 `OmnitronDaemon.revealEnv` 並在稽核軌跡中寫入一筆紀錄） |

## 遠端常駐程式 {#remote-daemons}

本機與遠端節點皆使用相同的[角色與程序檢查](#check-a-running-node)。

| 指令 | 作用 |
| ---- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 註冊遠端節點（預設連接埠為 `9700`） |
| `omnitron remote remove <alias>` | 取消註冊 |
| `omnitron remote list` | 列出已註冊的遠端節點 |
| `omnitron remote status <alias>` | 檢查執行中的角色、擁有者觀測狀態與應用程式程序 |

## 機群作業 {#fleet-operations}

彙總所有遠端節點（以及本機常駐程式）的狀態。

| 指令 | 作用 |
| ---- | ---- |
| `omnitron fleet status` | 檢視整個機群的狀態 |
| `omnitron fleet health` | 檢視整個機群的健康狀態 |
| `omnitron fleet metrics` | 檢視整個機群的彙總指標 |

針對已註冊的 Linux 系統，請遵循[傳遞與轉換](./cluster.md#linux-system-delivery)。
關於應用程式資產，請參閱[閘道暫存與發佈](./releases.md#prepare-gateway)。

## 叢集（領導者選舉） {#cluster-leader-election}

| 指令 | 作用 |
| ---- | ---- |
| `omnitron cluster status` | 顯示已確認的授權狀態、原因、租約新鮮度、世代與受收件者隔離保護的作業。支援 `--json` |
| `omnitron cluster step-down` | 以管理員身分釋放目前的租約 |

叢集作業需要在常駐程式組態中設定 `cluster.enabled: true`。

## 機密（靜態加密） {#secrets-encrypted-at-rest}

| 指令 | 作用 |
| ---- | ---- |
| `omnitron secret set <key>` | 透過隱藏字元的終端機輸入或 stdin 儲存機密 |
| `omnitron secret set <key> --stdin` | 用於自動化的明確 stdin 輸入 |
| `omnitron secret get <key>` | 讀取解密後的機密 |
| `omnitron secret list` | 列出所有鍵名（隱藏機密值） |
| `omnitron secret delete <key>` | 刪除機密 |
| `omnitron secret sync-probe-netrc <name> --key <key>` | 從單一保存庫 JSON 機密 `{ "user", "password" }` 不可分割地具現化或輪替 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（位於 `0700` 目錄內，權限 `0600`），供[有界 JSON-RPC 健康檢查](./infrastructure.md#bounded-jsonrpc-probes)使用 |

`secret sync-probe-netrc` 會連線至所選的作用中本機控制器，執行一次保存庫讀取，驗證 `<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）與可列印 ASCII 憑證權杖（拒絕 `user` 中包含 `"`、`#`、`\` 與 `:`），透過權限 `0700` 的 `.{name}.pending` 暫存目錄序列化並行寫入者，對檔案及上層目錄執行 `fsync`，並以不可分割的方式將 `health.netrc` 重新命名至目標位置。它會拒絕符號連結、硬連結、未受管檔案、錯誤的權限模式／UID，或大於 4096 位元組的檔案；若寫入者中途異常中斷，殘留的 `.{name}.pending` 會阻擋後續同步，直到維運人員確認程序已結束並清除暫存目錄為止。請將上層目錄以唯讀方式掛載進容器，而非直接繫結該檔案本身。

常駐程式會在 SQLite 狀態儲存區中存放加密信封；先前的 `~/.omnitron/secrets.enc` 則作為舊版遷移來源。執行中的常駐程式擁有對保存庫的寫入權。遭到拒絕的 RPC 寫入絕不會退回改寫其檔案。

省略機密值即可在終端機中以無回顯方式輸入，或透過安全的來源從 stdin 送入。輸入上限為 64 KiB；結尾的一個 LF 或 CRLF 會被移除。空輸入以及同時指定位置參數與 `--stdin` 的衝突來源都會遭到拒絕。位置參數形式仍保有相容性，但由於殼層歷史紀錄與程序引數可能會洩漏機密，系統會發出警告。`secret get` 會刻意將機密值印出；請僅在確實需要該輸出時使用。

請將參照保留在專案組態中，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。透過參照可限制哪些應用程式能夠取得該機密值。切勿將憑證放入原始碼檔案、前端套件或指令引數中。靜態加密並不能免除保護保存庫密碼片語、狀態備份與主機帳號的責任。

遠端部署會透過 Xec 的 SSH stdin 通道傳送解析後的組態與遷移環境，而不是將憑證嵌入指令引數中。既有的部署租約仍會對這些作業進行隔離保護。節點組態會具現化於私有檔案（0600）中，使應用程式能獨立於控制器重新啟動；該主機的管理員可讀取這些檔案。遷移輸出會使用通用的診斷遮蔽器，但應用程式本身仍應避免直接印出機密值。失敗或中斷的遷移不會自動重試：請先檢查其帳本，再決定是否重新執行。

## 部署 {#deployment}

### 專案部署 — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` 會執行已註冊的單步驟部署管線（依據 `OMNITRON_DEPLOYMENT_TARGET` 檢查——請參閱[驗證部署回條](./releases.md#deployment-target)），或執行原生經審查的不可變發行版替換：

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

您也可以直接透過 `omnitron stack start <project> <stack> --release <id>` 部署或回復已建置的發行版。若要回到先前的發行版，只需使用先前的 ID 執行相同的審查工作流程即可。針對本機堆疊，請參閱[釘選本機堆疊](./releases.md#pin-a-local-stack)。

`omnitron deploy app` 與 `omnitron rollback` 為保留的拒絕指令：它們會在不更動任何應用程式的情況下以非零結束代碼退出，因為其舊有的單一應用程式路徑既無法安裝指定的版本，也無法還原先前的成品。對應的 RPC 異動操作同樣會在更動資料庫或程序之前直接拒絕。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

建置應用程式成品，但不進行發佈或啟動。若要建置包含原始碼提交紀錄、資訊清單與閘道的發行版，請使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

顯示此機器上每個 Tor 容器的 Tor 隱藏服務洋蔥位址，或縮小範圍至單一 `[project]` 與 `[stack]`。支援全域 `--json` 選項。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## 基礎設施 {#infrastructure}

管理依據各應用程式的 `omnitronConfig.infrastructure` 所佈建的基礎設施容器（Postgres / Redis / MinIO / 自訂）。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 佈建並啟動所有基礎設施服務 |
| `omnitron infra down` | 移除目前獨立設定所擁有的容器並保留其磁碟區。舊有的 `--volumes` 選項會被拒絕。 |
| `omnitron infra status [--stack <project>/<stack>]`（別名 `infra ps`） | 檢查此主機，或解析已註冊的堆疊並顯示其本機容器或遠端逐節點觀測結果。[讀取清查清單](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 檢視單一或所有基礎設施服務的日誌 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 開啟本機堆疊的 PostgreSQL shell 或執行一次 SQL。該指令會回傳用戶端結束狀態碼。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 開啟本機堆疊的 Redis shell，或在選定的資料庫中執行 Redis 指令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 搭配 `--stack` 時，透過已註冊的堆疊擁有者（`OmnitronProject`）檢閱（`--dry-run`）、執行（以 `--keep-infrastructure` 停止應用程式後使用 `--review` + `--request-id`）或檢查（`--status`）遷移。在獨立生態系統上未指定 `--stack` 時，依相依性順序執行工作區的 `pnpm run migrate` 指令碼。請參閱[資料庫遷移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用現有的磁碟區重新建立所擁有的容器。 |

直接變更基礎設施需要獨立安裝。對於宣告具名堆疊的專案，請使用專案與堆疊生命週期來佈建或移除容器。已納入管理的節點需要透過叢集生命週期協定進行准入。直接容器操作會在移除前驗證擁有權並使用觀測到的 Docker ID。

## 管線（Xec 自動化） {#pipelines-xec-automation}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | 離線驗證 JSON 定義及其相依圖 |
| `omnitron pipeline list` | 列出所有管線 |
| `omnitron pipeline show <id>` | 檢查單一定義及其目前修訂版本 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 建立 JSON 定義，或在未覆寫並行編輯的情況下取代其已檢閱的修訂版本 |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | 持久化穩定的已檢閱請求但不執行它 |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 認領並執行一次已準備好的請求 |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 從已檢閱的檢查點繼續執行，而不重播已完成的工作 |
| `omnitron pipeline reconcile <runId>` | 檢查遠端啟動回條而不分派新工作 |
| `omnitron pipeline run <id> [--params-file <file>]` | 讀取目前修訂版本並送交執行 |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | 檢查步驟、嘗試次數、狀態、保留的輸出以及選用的 shell 回條驗證 |
| `omnitron pipeline cancel <runId>` | 請求取消並等待其擁有的執行結束 |

所有管線 RPC 方法皆需要 `admin` 權限。參數僅作為資料處理，而非原始碼替換。失敗、已取消與中斷的執行會使狀態指令產生非零的結束碼。請參閱 [Xec 自動化](./automation.md) 以瞭解定義、限制與復原行為。

## 備份 {#backups}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron backup create [database]` | 備份單一資料庫；若不帶參數，則備份本機所有已佈建的堆疊資料庫 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 擷取單一儲存貯體目前的物件內容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 擷取單一堆疊的洋蔥（onion）識別身分 |
| `omnitron backup full` | 走訪此主機上的堆疊資料庫、已宣告的 MinIO 儲存貯體、Tor 金鑰與守護行程狀態 |
| `omnitron backup list` | 列出備份及其 ID、堆疊、目標與儲存貯體 |
| `omnitron backup restore <id>` | 還原至所記錄的來源 |
| `omnitron backup schedule <target> <cron>` | 排程單一資料庫、`all`（全部）資料庫或執行 `full`（完整）遍歷 |
| `omnitron backup schedules` | 顯示已設定的排程、其最新執行結果與下次執行時間 |
| `omnitron backup unschedule <target>` | 移除排程 |

若要從定期執行的 `all` 或 `full` 遍歷中省略單一本機資料庫，請在擁有該排程的守護行程上設定[排程資料庫排除項目](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 會識別僅供手動備份使用的資料庫。其 JSON 輸出包含已載入的 `scheduledDatabaseExclusions` 以及每次遍歷的 `excludedDatabases`。手動執行 `omnitron backup create catalog/dev/cache` 仍會擷取所選的資料庫。

請為資源備份指定明確的專案與堆疊。當應用程式寫入端停止時仍保留的基礎設施依然可被定址。守護行程會驗證容器擁有權並使用其不可變的 ID。封存索引會記錄專案、堆疊與儲存貯體；若來源無法使用，還原作業將會拒絕執行，而不會自行選擇其他堆疊。沒有來源中繼資料的舊版封存檔需要恰好一個符合資格的本機目標。舊版物件封存檔會指向 `storage` 儲存貯體。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

建立與還原操作均需要管理員權限。CLI 與 Console 用戶端共用 `OmnitronBackups` Netron 合約；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 遍歷會獨立回報每個目標，包括未宣告的儲存貯體清冊與失敗狀況。它涵蓋接收端守護行程上已佈建的資源；不會自動聯繫遠端守護行程。MinIO 儲存貯體清冊來自該堆疊已宣告的 `buckets`。明確的構件擷取可指定同一已佈建服務上的另一個儲存貯體。

物件內容會透過受限並行度串流經由共用備份管線進行處理。每次操作都擁有私有的憑證目錄；憑證不會出現在主機指令參數中。只有在傳輸與封存驗證完成後，快照才會被發佈。在複製期間清冊發生變更、不支援的物件名稱，以及在可攜式檔案系統上發生衝突的名稱，都會導致明確的失敗。

這些物件封存檔只保留目前的位元組內容，而不包含 S3 版本歷史、原則、物件中繼資料或標籤。完整遍歷並非跨服務的不可分割（atomic）快照。當需要應用程式一致性時，請先靜止寫入端。還原作業會覆寫已封存的鍵、保持其他鍵不變，且需要一個現存的儲存貯體。若還原作業中斷，請先協調目標端狀態，再恢復寫入端。

資料庫傾印會使用私有暫存檔案，並為本機程序、壓縮、檔案寫入與發佈設定單一期限。每次傾印或還原的預設資料庫傳輸預算為 30 分鐘。請依照[資料庫備份原則](./configuration.md#database-backup-policy)所述，在每個守護行程上進行設定。目標檔案會以獨佔方式建立；絕不會覆寫現有檔案。在確認發佈成功之前，會先同步檔案內容與所在的目錄。若無法確認發佈或建立索引，系統會保留完整的目標檔案，並在錯誤訊息中指出該檔案與不確定狀態。請在重複執行操作前，先檢查該路徑與備份索引。

只有在 SQLite 索引耐久地確認相同的識別身分與中繼資料後，才會移除歷史的 `.meta.json` 記錄。資料庫錯誤、記錄衝突或檔案移除失敗時，會保留來源檔案以供後續重試。這能保護索引；但不會驗證封存檔是否能還原其應用程式的資料。

失敗的請求、部分擷取以及空的擷取遍歷都會傳回非零的 CLI 結束狀態碼。還原與排程變更則需要正向確認。讀取指令能區分缺少診斷資料與空索引，且即使在沒有備份或排程的情況下，仍會顯示未被涵蓋的堆疊。先前失敗的排程遍歷，在其他方面成功的狀態查詢中仍會以警告形式保留。

`omnitron backup schedules` 會在排程與其上次執行結果旁回報有效的資料庫傳輸預算；`--json` 會傳回相同的診斷資料。超過預算的操作即為失敗的操作，絕不會被視為成功的部分備份。PostgreSQL 還原作業會忽略個人的 `psql` 啟動檔案，並在遇到第一個 SQL 錯誤時停止。無論是 SQL 錯誤或逾時，都不會回復已套用至目標的陳述式：還原作業並非單一交易。請維持寫入端停止並檢查目標端，再決定是否重新還原或以其他方式復原。

本機 Docker 用戶端結束並不能證明其容器內指令已經停止。管線會回報未解決的清理狀態，而不會宣稱程序已終止。資料庫預算套用於此守護行程上的每次 PostgreSQL 傾印或還原；S3 傳輸與 Tor 封存檔則各有獨立的限制。目前尚未實作個別資料庫的覆寫設定與經驗證的容器內 exec 終止確認。

### 檢查並協調單一操作 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起提供。** 這些指令公開了現有的 `OmnitronBackups` 操作合約。它們使用與控制器相同的回執；並沒有獨立的 CLI 作業登錄檔。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 會列出尚未完成的備份與還原嘗試。若提供完整的 UUID，則會讀取該次嘗試，包括其終止歷史。檢查操作為唯讀。取消與協調均需要管理員權限以及所檢查的確切修訂版本。過時的修訂版本將會失敗，而不會擷取較新的修訂版本並重複該動作。

`reconcile` 會觀察同一次執行；它絕不會重複執行傾印或還原。`cancel` 會要求擁有者停止該次嘗試，並等待其受限的確認回應。成功的協調可能會傳回 **failed**（失敗）的備份：這表示已確認該次執行已停止，而非已建立封存檔。未完成或未知的結果會傳回非零的結束碼與 `BACKUP_OUTCOME_UNCONFIRMED`，並在 JSON 錯誤中包含完整回執。未經審核的嘗試會保留其資源鎖定（resource claim）。當建立未被確認時，這兩個指令都不會升格不完整的封存檔或捏造容器 ID。

在以 `982499fb` 建置的後端中，逾時的資料庫傳輸會帶有 `BACKUP_DEADLINE_EXCEEDED` 代碼。採取行動前請先讀取其 `state`。`failed` 回執確認執行已結束。`unknown` 回執表示已超過期限且該次執行仍需要進行協調。操作 UUID 會將回執連結至包含傳輸階段與封存位元組數的守護行程診斷資訊。在較早的建置版本上，當回執僅回報 `BACKUP_FAILED` 時，請查詢相符的排程遍歷或守護行程錯誤。

### 審核未知狀態的備份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起提供。** 當執行器協調無法確定某次資料庫備份的結果時，管理員可以使用 `omnitron backup acknowledge` 來允許新的備份，同時不宣稱舊的備份已成功、失敗或停止：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

該指令會在原始回執中記錄經過驗證的執行者、原因、時間戳記與已審核的修訂版本。其狀態仍維持為 `unknown`；沒有任何完成證據或經認證的封存檔。現有的封存檔與未解決的暫存檔案會保持完整。舊的操作 ID 無法再次執行。**新的**備份 ID 可以佔用該資料庫，而在原生協調確認舊的執行已停止或不存在之前，該資源上的還原與其他影響操作仍會遭到封鎖。當控制器仍擁有該次嘗試或正在準備執行時期交接時，會拒絕審核。`backup operations` 會繼續顯示已審核的未知嘗試。

結束狀態碼為零僅確認審核已提交。若回應遭到中斷，請檢查原始回執，而不要使用較新的修訂版本重複該決定。取消與協調仍保留各自的結果檢查機制。

對於早於此 RPC 的控制器，`--offline` 會使用相同的操作日誌。它需要透過正常生命週期停止所有受管服務、確認所記錄擁有者的乾淨關機與原生程序證據，以及選擇一個支援備份審核的執行時期。該指令本身**不會**停止服務。走這條路徑前，請先準備好維護視窗與回復方案；在具備此能力的控制器上，正常的線上指令並不需要關機。

一旦記錄了審核，執行時期選擇、後端取代與復原作業都會拒絕無法保留其歷史與還原限制的控制器。即使應用程式發行版本或執行擁有者退回至先前的版本，回復作業仍必須保留相容的後端。這是一項准許決定，而非對遺失執行回執的修復。

排程會在守護行程重新啟動後持續保留；在守護行程停機期間不會執行。進行中的擷取、還原與排程保留都會封鎖後端交接。準備作業會暫停排程准許，而中止的交接則會重新啟用已持久化的排程。

Omnitron 0.4.9 也為明確的 `OmnitronBackups.deleteBackup` 操作加上了隔離防護。封存檔移除為非同步作業，因此刪除大型檔案不會阻斷 RPC 或心跳訊號。單一封存檔的還原與刪除會序列化執行；彼此獨立的封存檔則維持獨立。只有在檔案與索引項目都移除之後，才會確認刪除完成。發生失敗時，請先檢查所回報的 ID 再重試：檔案可能已經不存在，而索引仍保留未完成的清理狀態。列出清單絕不會隱含地完成該刪除作業。

## Kubernetes {#kubernetes}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 調整 Deployment 的複本數量 |

## 節點（基礎設施機器） {#nodes-infrastructure-machines}

註冊用於機群操作與遠端部署的實體或虛擬機器。這與 `remote daemons` 不同——節點是透過 SSH 連線的目標機器，其上未必有執行守護行程。

| 指令 | 效果 |
| ---- | ---- |
| `omnitron node list`（別名 `ls`） | 列出已註冊的節點與最後觀測到的連線狀態。`--json` 會在 `data.nodes` 中回傳完整 ID。 |
| `omnitron node add ...` | 註冊節點（請參閱下方旗標） |
| `omnitron node update <id> ...` | 更新節點 |
| `omnitron node remove <id>`（別名 `rm`） | 移除節點 |
| `omnitron node check [id]` | 連線檢查（若省略則檢查所有節點） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 金鑰 |
| `omnitron node reconcile <node>` | 檢查歷史未驗證指標；僅限管理員 |
| `omnitron node alert-drill <node> [--reconnect]` | 從單一已納管的 worker 排入並驗證[標記測試事件](./observability.md#alert-drill)。需要管理員權限。 |

使用 `omnitron --json node list` 進行機群自動化。每個節點都會包含其完整 ID、端點、執行時期、標籤與最新狀態。狀態為 null 表示控制器尚未有任何觀測結果。此指令同樣適用於較舊版本的控制器。

解析原始節點檢查結果的瀏覽器與 CLI 工具，可從 `@omnitron-dev/omnitron/node-check` 匯入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck` / `OmnitronFinding` 型別。它會將每項觀測結果分類為 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，因此 SSH 逾時或格式錯誤的輸出絕不會被誤判為 `not-installed` 或 `not-running`。

針對 SSH 金鑰驗證，節點登錄檔會保留檔案參照或經加密的私鑰。讀取或編輯節點時，內嵌金鑰會顯示為 **Keep stored key**（保留已儲存的金鑰）。變更節點的主機、連接埠或 SSH 帳號時，必須明確選擇憑證。既有的內嵌金鑰會在啟動期間移至保存庫（vault）。若保存庫無法使用，系統會保留原始憑證以供復原，並由控制器回報待處理的遷移作業。

除非提供 `--restore`，否則 `node reconcile` 為唯讀操作。它會使用原始時間戳記、數值與正規化標籤，將保留的來源取樣與 PostgreSQL 進行比對。相符的取樣會重複使用；遺漏的取樣則透過 Titan 的耐久儲存交易進行還原。來源端僅會在該交易提交完成後才接受證明。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 預設為 `1`，可接受範圍為 `1..2000`；每一頁最多包含 256 筆項目與 2 MiB 資料。JSON 輸出包含計數、未解決的來源列以及 `continuation` 物件。請使用 `--after`、`--through` 與 `--epoch` 接續其 `after`、`through` 與 `epoch`。在確認失敗後，請重試相同的游標。重複執行已完成的修復作業不會產生新的取樣。

來源端必須支援對帳協定（reconciliation protocol）。沒有未驗證項目的較舊節點會回應為空操作（no-op）。針對存在缺口的較舊節點，請準備相容的更新或經審核的維護 worker；此指令不會在背景靜默執行 SSH 程式碼。請參閱[歷史指標對帳](./cluster.md#reconcile-historical-metric-receipts)。

### `omnitron node add` 旗標 {#omnitron-node-add-flags}

| 旗標 | 必填 | 預設值 |
| ---- | ---- | ------ |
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

使用 `--ssh-secret-stdin` 時，互動式終端機將會顯示遮罩提示：按下 **Enter** 送出密碼或金鑰密碼片語（passphrase），按下 **Ctrl+C** 則取消且不變更節點。透過管線輸入時會讀取至 EOF 為止；結尾的單一 LF/CRLF 會被移除，而空白字元則會保留。輸入上限為 64 KiB。密鑰絕不會作為命令列引數傳遞。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

執行 `node update` 時，除非透過 `--ssh-auth` 明確變更，否則該密鑰會套用於節點已註冊的驗證方式。因此，既有的金鑰驗證節點在接收金鑰密碼片語時，無須重複指定 `--ssh-auth key`。

## Webapp（Console UI） {#webapp-console-ui}

| 指令 | 效果 |
| ---- | ---- |
| `omnitron webapp build` | 建置 React + Vite 套件組合（bundle） |
| `omnitron webapp start [-f]` | 啟動 Console 並啟用自動啟動；`-f, --force` 會明確取代此執行個體所擁有的容器 |
| `omnitron webapp stop` | 停止此執行個體的 Console 並停用自動啟動 |
| `omnitron webapp status` | 讀取容器的狀態與發佈位址 |
| `omnitron webapp open` | 開啟 Console，必要時會暫時啟動它而不變更自動啟動設定 |

Omnitron 0.4.13 為 CLI 與守護行程（daemon）提供單一 Console 生命週期。啟動操作會使用提供服務之守護行程的本機管理員 socket，以及其設定的連接埠與發佈原則。狀態查詢與停止操作會獨立檢查 Docker，因此失敗的後端並不會妨礙停止其 Console。進行中且經審核的執行時期更新會保留 Console 變更，直到其收據進入最終狀態為止。這些本機生命週期操作皆採用原生 macOS/Linux 鎖定機制。

這五個指令皆支援全域 `--json`。建置輸出包含 `distPath` 與 `durationMs`；建置器子程序的輸出也會一併擷取。啟動會回報觀測到的 `running`、`healthy`、`port`、`url` 與 `autoStart`；停止則回報 `stopped` 與 `autoStart`。`autoStart` 為 null 表示沒有已儲存的守護行程設定可供更新。開啟操作會等待系統瀏覽器啟動程式完成，並回報 `browserOpened` 以及是否先行啟動了 Console。

生命週期錯誤會區分 `outcome: "not-started"`（例如守護行程不存在）、`"unknown"`（容器操作失敗且可能已造成部分變更），以及 `"applied"`（Console 操作已完成，但後續步驟（例如開啟系統瀏覽器）失敗）。`applied` 結果並不代表會進行回復（rollback）。重試前請先透過 `omnitron --json webapp status` 檢查狀態。


## 知識庫（MCP） {#knowledge-base-mcp}

| 指令 | 效果 |
| ---- | ---- |
| `omnitron kb mcp` | 為 AI 助理啟動 MCP stdio 伺服器 |
| `omnitron kb index [--full] [--watch]` | 重新為知識庫建立索引 |
| `omnitron kb status` | 知識庫（KB）索引健康狀態與統計資訊 |
| `omnitron kb query <question>` | 針對知識庫（KB）測試查詢 |

## 結束代碼 {#exit-codes}

| 代碼 | 意義 |
| ---- | ---- |
| `0`  | 成功 |
| `1`  | 一般失敗（RPC 錯誤、設定錯誤、未通過閘門檢查或遭遇阻礙項目） |
| `2`  | 無法連線至守護行程、`JSON_OUTPUT_UNSUPPORTED`、`migrate verify` 總和檢查碼（checksum）不符，或 `stack diagnose` / `release status` 證據不完整 |
| `3`  | 授權失敗 |
| `130` | 由 `Ctrl+C`（`SIGINT`）中斷 |

搭配 `--json` 輸出使用，已足以驅動任何 CI 或代理程式（agent）管線。

## 實用技巧 {#tips}

- **`omnitron --json status | jq ...`** — 透過管線傳遞給 jq，進行任何可腳本化的檢查。
- **`omnitron logs my-app -f --grep error`** — 針對熱門關注模式縮小即時追蹤範圍。
- **`omnitron exec my-app users findById '"u_42"'`** — 請注意引數需使用帶引號的 JSON 字串。
- **`up` 之前先執行 `omnitron status`** — 檢查目前正在執行的項目，可避免意外重複啟動。
- **`omnitron --json`** 在代理程式工作流程中使用 — 切勿剖析帶有樣式的輸出；其格式並不保證穩定。

## 版本發佈 {#releases}

`omnitron release` 會依據專案與執行時期的提交（commit）建置並驗證構件（artifact）。關於建置、證明（attestation）、構件存放區傳輸與保留相關指令，請參閱[版本發佈與驗證](./releases.md)。

使用 `omnitron release status <project>` 可檢視目前的堆疊狀態、節點可達性與應用程式數量，以及其最後一次記錄的部署資訊。`--json` 會攜帶相同的證據資訊。結束代碼 `2` 表示回應不完整（包含未回報目前的版本發佈識別資訊），絕不應將其視為「尚未部署任何內容」。`release list` 與 `show` 所描述的是控制器構件與稽核歷史記錄，並不代表這些構件目前正在執行中。

`omnitron release status <project> --inspect-installed` 會新增一項明確的唯讀檢查，針對每個堆疊所保留的封存檔、啟動引導程式（bootstrap）及回報的框架建置進行檢視。此操作不會重新啟動應用程式，也不會變更其啟動證據。系統會透過封存檔的 SHA-256 與位元組數識別每一個相符的目錄版本發佈；任何修改、模糊比對結果與無法使用的節點後端皆會清楚顯示。JSON 輸出會將這些結果保留在 `installed` 欄位中，與已驗證的啟動收據及稽核歷史記錄分開存放。相符的啟動引導程式僅為部分檢查，並不代表所有已安裝或載入的程式碼皆通過驗證。此操作開放檢視者（viewer）執行，並受限於節點、封存檔與時間上限。

## 其他維運指令 {#additional-operational-commands}

| 指令 | 行為與重要選項 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在遠端堆疊上執行專案的帳號工具。`--username` 會建立帳號並將產生的密碼儲存在保險庫中；`--show` 與 `--census` 用於檢視。`--remove` 需要帳號 ID。專案負責提供其角色模型與工具實作。 |
| `omnitron stack maintenance <project> <stack> [action]` | 預設讀取閘道維護鎖定狀態。`on --minutes 15` 設定有時限的鎖定；`off` 解除鎖定。 |
| `omnitron remote restart <alias> <app>` | 重新啟動已註冊遠端守護程式上的指定應用程式。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器帳號下納管密封的 Linux 建置產物。相同的匯入會重複使用不可變的目錄項目。 |
| `omnitron fleet rollout builds` | 列出目錄認可（commit）、架構、Node 版本與摘要（digest）。支援 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 儲存批次並開始資格驗證（qualification）。`--stage` 分發符合的目錄建置產物。`--apply` 會在每個節點通過資格驗證後提交計畫。`--wait` 追蹤資格驗證或啟用流程。使用 `--request-id <uuid>` 進行冪等提交。 |
| `omnitron fleet rollout apply <id>` | 依計畫順序啟動已審查的受管後端更新。 |
| `omnitron fleet rollout status [id]` | 讀取已儲存的計畫與每台伺服器的結果。使用 `--wait` 進行追蹤。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 根據目前節點證據檢查不確定的結果（針對較新的密封認可進行協調時請使用 `--superseded-by`）。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | 在遠端節點或本機（`--local`）跨版本保留不可變的靜態資產池。請參閱[不可變靜態資產池](./releases.md#immutable-static-asset-pools)。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | 用於對舊版基礎設施繫結進行雙邊 Ed25519 + X25519 核准的本機 Unix socket 保管人工作流程。請參閱[保留的基礎設施繫結](./infrastructure.md#retained-infrastructure-bindings)。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | 檢查本機已安裝的 Agent Studio 提供者 CLI 與配接器就緒狀態。 |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | 將本機訂閱配接器連線至專案工作區或規劃室。請參閱 [Agent Studio](./studio.md)。 |
| `omnitron fleet upgrade [nodes...]` | 在已註冊的節點上建置並安裝 Omnitron。建議先使用 `--dry-run`；`--keep` 控制保留的版本數量。若工作樹有未提交變更，則需要 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 產生保險庫密鑰但不印出其值。`--bytes` 接受 16–1024，預設為 32；`--encoding` 接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在保險庫鍵之間複製值但不印出其內容。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 產生配對的 RPC 密碼與 bitcoind 驗證值。需要 `--user-key` 與 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 檢視遠端主機服務但不做任何變更。選用的可重複選取器：`--unit`、`--path`、`--snap`、`--config`。憑證組態鍵會被拒絕存取。 |
| `omnitron audit` | 列出控制平面的變更，由最新到最舊排列。可使用 `--action`、`--resource`、`--actor` 與 `--before` 篩選。使用 `--before-id <entry-id>` 繼續下一頁；請勿同時混用兩個游標選項。`--limit` 接受 1–500，預設為 50。 |

帳號清理模式屬於專案工具的功能：`--leftovers` 執行清查（census），`--leftovers rehearse` 在會復原的交易中預覽移除結果，而 `--leftovers apply` 則要求提交並執行移除。在套用清理之前，請先檢視清查結果與專案原則。

機群計畫收據會揭露每個目標的 `backupOperations`。CLI 與 Console 會在套用計畫前顯示其 ID、修訂版本（revision）與資源。已完成的封存仍可存取。已結束的嘗試不需要取消；變更過的新增或進行中嘗試則需要重新審查。自動復原不具備取消在規劃之後才啟動的備份的權限。

## 機群復原與主機 Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 會要求選定的節點根據其收據復原套件組（bundle）的啟用狀態。請使用相關操作所產生的收據；復原並非全新發行，也不是用來部署任意檔案的指令。

`omnitron infra ingress` 會獨立於應用程式堆疊管理主機擁有的 Ingress。由資訊清單驅動的操作會使用 `expectedGeneration` 進行比較並交換（compare-and-swap）檢查，因此過時的計畫無法覆寫較新的擁有者狀態：

- `omnitron --json infra ingress configure <host.json>` — 一次性不可變的主機代理程式設定
- `omnitron --json infra ingress status` — 讀取已設定與觀察到的世代、`ownerRevisions` 與 `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — 唯讀納管檢查（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不可變暫存加上真實的 `nginx -t` 驗證（`nativeConfigValidated: true`，回傳 `ownerRevision`）
- `omnitron --json infra ingress apply <manifest.json>` — 不可分割的符號連結發佈加上迴圈（loopback）確認（支援 `preparedOwnerRevision` 與初始舊版 `takeover`）
- `omnitron --json infra ingress remove <manifest.json>` — 移除一個 `(project, stack, app)` 擁有者
- `omnitron --json infra ingress restore <manifest.json>` — 使用 `fromGeneration`、`expectedGeneration` 與 `expectedOwnerRevision` 復原一個擁有者
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 在其他租戶加入前，復原初始序列 1 的舊版來源交接
- `omnitron --json infra ingress recover` — 協調中斷的發佈或接管日誌

請參閱[主機擁有的公開 Ingress](./infrastructure.md#host-owned-public-ingress)，以取得資訊清單結構描述與接管先決條件。

若要進行受控維護時段，請保留擁有者的網域、TLS 與保留連接埠，並為每個路由的 location 使用 `[{ "path": "/", "deny": 503 }]`。在變更其服務或靜態掛載之前，請先進行驗證並套用。HTTPS 會回傳 `503`、`Retry-After: 60` 與 `Cache-Control: no-store`；其他擁有者則會保留其路由。請保留先前的世代與維護擁有者修訂版本以供 `infra ingress restore` 使用。僅在私人就緒檢查通過後再開放流量。復原 Ingress 只會變更路由，不會影響應用程式處理程序或資料。維護狀態會在守護程式重新啟動後持續保留，直到明確執行發佈或復原為止。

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

請參閱 [Console 存取](./access.md) 以了解密碼輸入、帳號分頁與不可分割的角色變更。請參閱 [SSH 工作區](./terminal.md) 以了解獨立驗證的主機釘選（pin）、工作階段擁有權以及 `Ctrl+]` 斷線。

| 指令 | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在離線啟用主機上簽署已審查的註冊（enrollment）。提供 `--key-file` 與 `--output` 以寫入公開的已簽署註冊檔。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 來自執行中守護程式的有效 RPC 權限 |
| `omnitron access users` | 安全的帳號目錄，附帶接續游標（continuation cursor） |
| `omnitron access create` | 建立帳號，並從隱藏提示或 stdin 讀取密碼 |
| `omnitron access role` | 比較並交換角色變更與工作階段撤銷 |
| `omnitron access revoke` | 撤銷帳號的工作階段 |
| `omnitron node ssh-key` | 檢視或明確信任主機指紋 |
| `omnitron node ssh` | 透過 Xec 執行互動式 Shell |
| `omnitron terminal list` | 列出此呼叫者所擁有的工作階段 |
| `omnitron terminal close` | 關閉所擁有的終端機 |

## 檔案工作區 {#file-workspace}

`omnitron files` 共用經過稽核的 Console 檔案服務。指令包含 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 與 `upload-abort`。所有指令均支援 `--json`；受檢查的變更會使用觀察到的 `--version`。針對單一目錄，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 可明確選擇封存檔案或還原的資料夾；`archive-formats --node <source> --to-node <destination>` 會探測節點對。請參閱[檔案工作區](./files.md)以了解旗標、範例、擁有權、限制與復原機制。

堆疊停止／狀態的 JSON 包含一個持久的 `stopOperation`，其中附帶每個節點的確認資訊。遺失的回覆視為未確認，且 CLI 會以失敗狀態結束，直到每個必要節點皆確認停止為止。請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)以了解重試、現有配置繫結與升級先決條件。

## 參閱 {#see-also}

- [架構](./architecture.md) — 每個元件的功能說明
- [守護程式](./daemon.md) — `up` / `down` 實際執行的作業
- [服務參考](./services-reference.md) — 每個 CLI 指令所對應的 RPC 介面
- [Console](./console.md) — 圖形介面（GUI）對應項目
