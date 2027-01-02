---
sidebar_position: 3
id: "zh-tw/omnitron/cli"
slug: "/zh-tw/docs/omnitron/cli"
title: "CLI 參考手冊"
description: "依任務查詢指令、檢視審核所授權的項目，並找出對應的維運人員指南。"
locale: "zh-tw"
canonicalId: "omnitron/cli"
canonicalSha256: "0751851854fd2d77"
---

# CLI 參考手冊 {#cli-reference}

`omnitron <command>` 是單一執行檔。管理指令會透過 `~/.omnitron/daemon.sock`
使用 Netron RPC。本機建置、組態設定與遷移指令會在 CLI 處理程序中執行；
應用程式遷移無需執行中的背景服務即可執行。

請使用 `omnitron <group> <command> --help` 來查看您目前安裝版本中的選項。本頁面遵循 [API 索引中的來源修訂版](../reference/api-index.mdx)。部分指令需要比已發佈套件中更新的控制器版本。

## 檢查執行中的節點 {#check-a-running-node}

請先從唯讀檢查開始。將 `edge` 替換為清單中的節點名稱。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 您想知道什麼 | 查看位置 |
| --- | --- |
| 是哪份程式碼發出的請求？ | 即使是遠端請求，CLI 版本仍屬於執行該指令的機器。 |
| 整個節點都更新了嗎？ | 比對每個後端（backend）、擁有者（owner）與守護者（guardian）資料列中的套件與 Git 提交版本。後端交接可能會讓其他角色仍停留在較早的建置版本。 |
| 觀測資料是否為最新？ | 在解讀處理程序狀態前，請先檢查 **Owner RPC**、觀測資料的存留時間（age）以及擁有者時期（owner epoch）。 |
| 為什麼執行中的應用程式沒有 PID？ | 一個群組可能包含多個處理程序。請展開終端機視窗並查看縮排的處理程序資料列，以取得其名稱、狀態與 PID。破折號表示該資料列未提供 PID。 |
| 應用程式是否已準備好處理請求？ | 請使用 `omnitron stack status <project> <stack>` 來確認健康狀態與發佈版本。處於線上狀態的處理程序仍可能在等待相依項目就緒。 |

較舊的對等節點可能會省略版本或子處理程序資訊。請將 `not reported` 視為缺乏佐證資料。若要進行自動化操作，請執行 `omnitron --json remote status edge` 並檢視回傳的角色與應用程式世代（generation）。

## 檢查單一堆疊 {#inspect-one-stack}

選擇一個問題，並輸入從 `omnitron stack list` 取得的名稱。此建構工具僅會格式化唯讀指令，且輸入的名稱只會保留在您的瀏覽器中。請自行對目標控制器執行產生的指令。

<StackInspection hydrate="visible" locale="zh-tw" />

例如，先從快照開始，接著等待同一批處理程序連續兩次呈現健康觀測狀態。請將 `reports` 與 `dev` 替換為您的專案與堆疊名稱。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**為什麼要等待兩次？** 在兩次觀測之間，可能有替換的處理程序上線。CLI 會檢查每個處理程序的世代、PID 與重新啟動次數，以及發佈、啟動與基礎設施佐證資料。一旦識別資訊發生變更，就會重新開始一組新的兩次觀測。若發生逾時，堆疊將保持原狀不受影響。

如果缺少前置條件，請在決定啟動前先[檢視規劃中的變更](#stack-management)。若是遠端傳輸，請將該操作與[部署紀錄](#trace-a-deployment)進行比對。您也可以[在 Console 中檢查相同範圍](./console.md#workspace-and-stack-scope)。

## 全域選項 {#global-options}

| 選項 / 環境變數 | 作用 |
| --- | --- |
| `--json` / `OMNITRON_OUTPUT=json` | 輸出機器可讀的 JSON；停用載入動畫與樣式 |
| `--version` | 印出 CLI 版本 |
| `--help` | 顯示個別指令的說明 |

支援 `--json` 的指令會在 stdout 回傳一筆 `{ "ok": true, "data": ... }` 結果；錯誤則會在 stderr 使用 `{ "ok": false, "error": ... }` 格式。機器輸出是一項明確的動作合約。不支援的指令會在**載入或執行其動作前**拒絕該旗標，並以結束代碼 `2`、錯誤碼 `JSON_OUTPUT_UNSUPPORTED` 與 `outcome: "not-started"` 結束；不會先執行操作後才回報輸出格式不支援。這項規則同樣適用於 `OMNITRON_OUTPUT=json`、巢狀指令與別名。

若已宣告支援 JSON 的指令在回傳時未產生結果，則會回報 `JSON_OUTPUT_CONTRACT_VIOLATION` 與 `outcome: "unknown"`。其操作可能已經完成：重試前請先檢查狀態。有限執行的指令會在結束前驗證其輸出並清空 stdout 與 stderr 緩衝區，因此在透過管線（pipe）傳遞給其他處理程序時，大型日誌匯出仍能保持完整。請同時檢查 JSON 結果與結束狀態碼。

## 指令索引 {#command-index}

| 群組 | 指令 |
| ----- | -------- |
| **背景服務生命週期** | `up`, `down`, `ping`, `kill` |
| **後端安裝與替換** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **本機執行時期更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **作業系統監管** | `service install`, `service uninstall`, `service status`, `service initialize-system-slave`, `service publish-initial-system-plan`, `service system-pair-initial`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service system-revalidate`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service user-pair-retention`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **控制器建置與發佈** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **發佈准入** | `stack check-release <project> <stack> <id>` |
| **開發 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **專案** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **拓樸** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **堆疊** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **應用程式生命週期與監看** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **資訊與系統** | `list`（別名 `ls`）, `status`, `config`, `init`, `system`, `audit` |
| **監控** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **擴展** | `scale` |
| **診斷與儲存** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **資料庫結構描述** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **遠端** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **機群（Fleet）** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout system-revalidate`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [Linux 系統交付](./cluster.md#linux-system-delivery), [閘道預備](./releases.md#prepare-gateway) |
| **叢集** | `cluster status`, `cluster step-down` |
| **機密資訊** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **部署** | `deploy [project]`, `deploy build` |
| **基礎設施與連入（Ingress）** | `infra up`, `infra down`, `infra status`（`ps`）, `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **管線（Pipelines）** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`（`--prepare`）, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **備份** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **節點** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **存取與檔案** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH 與 Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知識庫** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓樸工作區 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 會在不啟動應用程式的情況下，明確地於私有 SQLite 中擷取啟動相依性宣告。此操作需要管理員權限，會使用受限的獨立讀取處理程序，並在保留上次成功的中繼資料同時回傳各應用程式的失敗資訊。檢視者仍可讀取相依圖。請在重建應用程式或相依項目後重新整理；並使用 `project topology` 或 `topology show` 檢查來源時間、擷取時間與涵蓋率警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 來讀取獨立擁有之本機堆疊已備妥候選版本的宣告。管理員可在前一發佈版本仍處於執行狀態時進行擷取。請參閱[本機發佈準備](./releases.md#pin-a-local-stack)。

`omnitron topology capacity <project> <stack> [--draft]` 會將堆疊宣告的 `capacity` 原則與已設定、已就緒及規劃中的複本數量進行比較，並可選擇性地將符合資格的新增項目暫存至拓樸草稿中。

`omnitron topology show <project> <stack>` 會讀取已設定、預期與實際觀測到的配置。`export` 會寫出可攜式 JSON；`draft <project> <stack> <file>` 會儲存受修訂版本保護的草稿；`plan` 會驗證該草稿；`apply <project> <stack> <plan-id>` 則會接受該目標。接受目標並不會變更可執行組態或執行遷移。請參閱[拓樸審核、權限與限制](./topology.md)。

## 資料庫遷移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 預設會使用 `omnitron.migrations.ts`。`--config` 用於選擇組態檔；`--daemon` 則會明確選擇背景服務資料庫。`up --dry-run` 可預覽變更，`up --to NAME` 可指定前綴目標，而 `down --steps N` 則會回復後綴步驟。當完整性未知或不符時，`verify` 會以結束代碼 2 退出。直接執行 `up` 與 `down` 需要獨立安裝環境。若要變更叢集式控制器的資料庫結構描述，請使用經過審核的後端結構描述工作流程。請參閱[遷移組態設定與復原](./migrations.md)。

## 後端替換 {#backend-replacement}

`backend status --json` 會回報正在執行的常駐程式是否支援常駐（resident）執行模式。`backend upgrade <sealed-dist> [--from-check <file>] --check` 會驗證候選版本與回復（rollback）產物。若未加上 `--check`，它只會替換處於常駐模式的後端。`backend abort <checkpoint>` 會在汰換前取消準備工作；`backend recover <checkpoint>` 會拒絕搶佔不相關的運作中後端；當啟動選取（startup-selection）發佈中斷時，它能協調並確認已驗證的接續版本。當公開後端 API 無法使用時，可傳入 `--check`（`omnitron --json backend recover <checkpoint> --check`）對中斷的啟用作業進行唯讀檢查；`--check` 絕不會授予控制權、寫入收據或啟動後端。執行經過審查的復原（`--review <sha256>`）需要明確指定模式：`--certified-source`（不帶檢查點；適用於受管理的 macOS 使用者安裝，其還原後的已準備來源已發佈就緒憑證，隨後在 `unconfirmed` 暫停狀態下結束）、`--current-state`（不帶檢查點），或 `--certified-candidate`（必須同時提供位置參數 `<checkpoint>` 以及 `--check` 或 `--review <sha256>`）。若在未指定 `--certified-candidate` 的情況下同時傳入 `--review` 與單純的位置參數 `<checkpoint>`，系統將會拒絕，以免檢查操作意外執行復原。

`omnitron backend install <sealed-runtime>` 會將已驗證的發行版本複製到永久儲存空間而不予啟用（針對管理接收端安裝會輸出 `receiverRetentionProtocol: 1`，若複製前的保留空間檢查在複製前即拒絕，則會輸出帶有 `kind: 'runtime-copy-refused'` 的 `RuntimeCopyRefused` JSON）。`omnitron backend installation [--recovery] --json` 會回報其啟動選取、未完成的啟用作業，以及（搭配 `--recovery` 時）復原紀錄。`omnitron backend select <sha256>` 僅能在後端與執行擁有者皆已停止時選取已安裝的發行版本。正在執行的安裝請使用 `backend upgrade`；它會在就緒後認可選取並保留回復版本。穩定的啟動器位於 `$OMNITRON_HOME/runtime/bin/omnitron`。

啟動器會跟隨所選的 CLI，同時保留獨立的管理啟動引導程式（bootstrap）以供復原使用。若先前的更新使啟動器停留在較舊的發行版本，請使用目前的 CLI 執行 `omnitron backend launcher --json`。這會在安裝鎖定（installation lock）下驗證所選的已安裝執行時期並以不可分割的方式重新整理啟動器。此操作不會選取不同的後端或重新啟動服務與應用程式，且會拒絕處於未完成啟用狀態的環境。例行的說明與版本呼叫會讀取私密選取狀態，而不會重複完整的後端產物准許驗證；後端啟動與轉換仍會驗證完整的密封執行時期（sealed runtime）。

在排程擁有者重新啟動之前，請先安裝候選版本，然後針對該執行個體執行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

結果會識別目前與擬議的發行版本以及遷移範圍；傳入 `--check-return <selected-sha256>`（與 `--schema-plan` 不相容）可在單一唯讀檢查（`returnCheck`）中同時驗證部署與返回執行時期、雙向遷移以及即時冷啟動基礎設施預覽。當支援直接冷啟動 A→C 替換時，其 JSON 也會回報 `directPairRestartProtocol: 1`，並為在使用者服務控制器受管、且在切換擁有者前需要重新派送或檢查收據的應用程式回報 `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）。您可以在應用程式上線期間執行此檢查。在後端與擁有者停止後，選取作業會在安裝鎖定下重複執行這些檢查。停用叢集協調的獨立受監督工作者（worker）會比對兩個發行版本中完整的 SQLite 遷移登錄檔。控制器、已納管的工作者以及缺乏已驗證受管角色的安裝則會比對兩者的登錄檔。工作者遷移若有所變更，則需要另行執行資料轉換。冷選取檢查通過並不代表具備即時擁有者相容性。請使用 `backend upgrade --check` 來做該項判斷。

溫後端（warm backend）審查要求控制器與守護程式（guardian）皆具備 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 會回報受審查的控制器、組態摘要（digest）與確切的備份嘗試。套用時僅能透過其日誌修訂版取消那些屬於自身的嘗試。候選版本在汰換前仍會驗證凍結的檢查點；審查不會發佈復原憑證。未知的結果與新的備份嘗試會阻擋轉換。獨立的升級作業會在該指令中取得新的准許驗證；單獨執行的 `--check` 僅為檢查，並非持久性核准。Fleet 與 local-sync 計畫則會在多次呼叫之間保留其經審查的授權。

針對支援的獨立服務，`omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` 會記錄一份私密轉換計畫。`omnitron backend guardian apply <plan> [--check]` 會在保留執行擁有者與應用程式行程的同時，驗證或套用／繼續執行該計畫。現有的後端發行版本會在已更新的守護程式下還原。

`omnitron backend schema prepare <sealed-runtime>` 會讀取主資料庫並儲存一份計畫，用於明確經過審查的相容新增項目。`omnitron backend schema apply <plan>` 會在共用遷移鎖定下套用或繼續執行該計畫。在回復之後，`prepare <sealed-runtime> --from-plan <applied-plan>` 會將同一項已套用的擴充綁定至修正後的候選版本，並檢查原始執行時期與確切的資料庫歷史紀錄。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 在其兩個密封發行版本之間進行升級或回復時，必須使用該確切的已套用計畫。舊版橋接、已變更的定義、外部資料庫與本地節點結構描述（schema）轉換皆會遭到拒絕。

**自 Omnitron 0.4.13 起：** `backend select <installed-sha256> --schema-plan <applied-plan>` 允許在已套用主資料庫擴充後進行冷選取。它會檢查私密發佈的收據、原始密封發行版本、實際資料庫以及完整的遷移歷史紀錄。後續候選版本必須具備與計畫目標完全相同的主資料庫與節點遷移樹。此指令僅會檢查資料庫；既不會套用遷移，也不會核准新的擴充。實際選取仍需在後端與擁有者皆停止的情況下進行。`--check` 亦會執行一般基礎設施審查，且當仍有其他未解決的操作時可能會拒絕執行。

請使用候選版本的 CLI 執行 `backend upgrade --check`。它會在排空（draining）或委派之前檢查擁有者宣告的生命週期合約；不相容的擁有者需要進行已規劃的擁有者轉換。當後端回報執行能力時，`backend status --json` 會包含 `execution.ownerCapabilities`。

### 在執行擁有者崩潰後復原 {#recover-after-an-execution-owner-crash}

擁有者的非正常結束可能會讓應用程式行程繼續存活。新的擁有者無法接管它們的原生行程控制代碼（handle），且一般啟動程序會拒絕同一開機週期（same-boot）的非正常收據。在停止存活的應用程式之前，請先保留崩潰證據，並準備節點專屬的排空與回復計畫。

在搭載 launchd 的 macOS 或採用 systemd 系統服務的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 會密封一份私密復原計畫。請以逗號分隔的清單提供所有已記錄的崩潰前應用程式、工作者及子孫 PID，包括非 Node 行程。該計畫會綁定行程生命週期、主機開機狀態、已組態的服務、控制器日誌以及非正常擁有者收據。Linux 亦會記錄已組態的 cgroups；macOS 則會記錄 launchd 網域、原生開機工作階段（boot session）、觀察到的子孫行程及其保留的行程群組。此指令僅寫入私密計畫／密封紀錄；不會開啟 SQLite、停止服務或向應用程式發送訊號。已變更或舊版的未密封計畫需要重新準備。

在經過單獨核准的排空作業後，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 會要求舊擁有者身分皆已終止、兩項已組態服務皆已停止、觀察到的擁有權群組為空、所有已記錄的生命週期皆已結束，且核心中已不存在執行通訊端（socket）。若觀察結果未知或不完整，或組態、日誌、開機工作階段或計畫有所變更，復原將遭拒絕。只有經證實為過時（stale）的擁有者通訊端才可移除。原始的非正常收據會被封存；絕不會被竄改以宣稱正常關機。

在 macOS 上，此證明涵蓋所提供的身分、觀察到的子孫行程與保留的行程群組。一般的 launchd 使用者沒有相當於 cgroup 的隔離機制：先前已分離並重新指定父行程（reparented）、且從未在該群組中記錄過的行程，無法被可靠地探索到。請將獨立記錄的子孫行程一併納入並稽核排空過程；切勿將空的行程名稱搜尋結果當作證據。原生的 `ps`、`launchctl`、`sysctl` 與 `lsof` 觀察作業皆必須成功執行。

macOS 的開機圍籬（boot fence）使用與行程生命週期檢查共用的 `kern.bootsessionuuid`。歷史上的 `kern.boottime` 文字在同一個核心持續運作期間可能會發生漂移；時間戳記變更絕不能證明系統已重新開機。即使文字有所不同，髒的（dirty）舊版收據仍需要明確的協調作業。新的計畫會綁定目前的 UUID，同時保留完整的原始收據及其雜湊值。基於開機時間文字的舊計畫必須重新準備。真正正常的舊版收據仍符合一般啟動的資格。當舊版或格式錯誤的日誌寫入程式身分其 PID 仍存活時，會維持未確認狀態；診斷資訊會說明此不確定性，且只有在原生系統確認該行程已終止後，復原才會繼續進行。

相容的替換擁有者在啟動應用程式之前，會在核心鎖定下一次性地消耗（consume）該確認紀錄。Linux 使用 `flock`；macOS 使用其原生的 `lockf`。在輔助程式結束後，Node 會保留已鎖定的檔案描述子；行程終止會釋放該鎖定，而無需刪除鎖定檔或信任過時的 PID。持久性的消耗紀錄亦可在最終確認發佈失敗時防止重播（replay）。這些私密紀錄旨在防範意外競爭與中斷的復原作業；它們並非針對同一檔案系統 UID 下其他行程的證明（attestation）。

失敗的啟動需要全新的計畫與全新的原生證據。不具備此復原合約的較舊執行時期，只有在替換版本完成真正正常的關機後才能還原。在另一次擁有者崩潰後，切勿承諾無條件回復至舊版二進位檔。系統並未實作自動接管孤兒行程的功能。

請參閱[需求、首次轉換與復原](./backend-handoff.md)。

## 本機執行時期更新 {#local-runtime-updates}

`omnitron runtime` 負責原生構件驗證。`omnitron runtime update` 則負責本機監管程序、Console 與已記錄堆疊的經審核轉換流程。

| 指令 | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不執行候選版本的情況下，驗證已封裝的檔案、連結、可執行位元與主機相容性 |
| `omnitron runtime update prepare <runtime>` | 安裝已驗證的候選版本，並記錄目前的安裝狀態、堆疊選擇、基礎設施與復原計畫 |
| `omnitron runtime update apply <digest>` | 重新檢查並單次套用該確切的 SHA-256 計畫 |
| `omnitron runtime update status [digest]` | 離線讀取持久性回執。若提供摘要（digest），亦會檢查已安裝的候選版本。 |
| `omnitron runtime update reconcile <digest>` | 接受已完整觀測到正在提供服務的候選版本，而不停止、啟動或重播操作 |
| `omnitron runtime update recover <digest>` | 在關機前釋放中斷的准入狀態，或在程序轉換後還原並檢查先前的安裝 |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | 依據已記錄的計畫摘要，預覽或恢復在執行時期更新後延後啟動的應用程式 |
| `omnitron runtime update reserve <directory>` | 在不停止執行中服務的情況下，預先配置候選 Console 容器 |
| `omnitron runtime update discard <directory>` | 釋放由此執行個體記錄的未使用 Console 容器保留資源 |

設定 `OMNITRON_UPDATE_PROGRESS=1` 可在執行 `omnitron --json runtime update` 期間，於 stderr 輸出以換行分隔的進度事件。對於乾淨 Omnitron 簽出（checkout）中未變更的開發範圍，`pnpm exec xec update local-auto --status` 會檢查目前的回執，而 `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` 則會透過 `local-sync` 預覽或套用下一個符合資格的提交（在準備釘選的本機啟動前，會等待已註冊且存在未提交變更的取用端工作樹恢復乾淨，並在沒有任何變更時重複使用先前 `--dry-run` 所驗證的已安裝執行時期與相符的已準備計畫）。設定 `OMNITRON_DEV_BUILD_ENV` 可將額外的編譯器環境變數加入可重複使用本機建置的允許清單。

若要查看本機更新期間的進度，請執行 `omnitron runtime update status`。代理程式可使用 `omnitron --json runtime update status --journal`，即使常駐程式已停止或候選版本無法使用，仍可讀取回執。`receipt.phaseEnteredAt` 會記錄更新程式首次進入各階段的時間。若要取得已驗證的可執行檔路徑，請執行 `omnitron --json runtime update status <digest>`。

從乾淨的 Omnitron 簽出執行 Xec 以準備更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在套用前，請先審核回傳的範圍、就緒條件與復原限制。`pnpm exec xec update local-sync --review <digest>` 會執行轉換，且可能會重新啟動列出的應用程式。若遇到中斷的回應，請檢查 `pnpm exec xec update local-sync --status`；切勿重複執行不確定的操作。若候選版本已提供經審核的狀態服務，請使用 `pnpm exec xec update local-sync --review <digest> --reconcile`。還原則使用 `pnpm exec xec update local-sync --review <digest> --rollback`。快取目錄必須為目前使用者的私人目錄。針對相同的提交與原生 Node 建置器，Xec 會重複使用已驗證的執行時期；若簽出內容有變更，則需要重新準備。在開發簽出中，它也會探索符合該確切提交、平台、架構與 Node 版本的已完成本機發行建置。這些位元組會在使用前於本機驗證，無需再次建置、複製封存檔或發出 CI 請求。無效的選定構件會使驗證失敗，而不會靜默退回其他建置。準備階段並不會啟用執行時期。

**自 Omnitron 0.4.13 起：** 主機準備會保留已驗證目標的程序本機檔案系統證明。重複使用時會檢查每個項目的識別身分、權限、擁有權與變更時間，而不會重新讀取相同內容。任何檔案、連結或資訊清單的變更都會使該證明失效；即使還原舊的位元組也無法使其重新生效。新程序或獨立副本會進行獨立驗證。序列化的路徑與 SHA-256 絕對不會授權跳過驗證。

封裝作業最多會同時複製四個獨立套件。安裝作業最多會同時排清（flush）16 個一般檔案，並在處理完子項目後再處理目錄。每個階段都會等待已准入的 I/O 完成後才回傳失敗，且僅在驗證與持久性均成功後才會發布安裝。這些上限可在不變更備份、線上狀態或復原准入機制的情況下減少序列作業。

在包含 `1ffcb13c` 的 Omnitron 存放庫建置中，`local-stage` 會在封裝的執行時期安裝完成後立即回傳安裝回執。`local-sync` 會回傳已準備的計畫以供審核。另會有獨立程序回收暫存建置目錄。檢查清理狀態時，請保持使用相同的 `OMNITRON_DEV_CACHE`。

執行 `pnpm exec xec update local-cleanup --status` 可檢視每個已註冊的工作區、其上次移除嘗試、任何錯誤，以及來自 `$OMNITRON_HOME/runtime/accepted-cleanup.json` 的 `automatic` 驗收後清理背景工作狀態（`queued | started | deferred | complete`，亦會以 `cleanup` 欄位顯示於 `xec update local-sync --status` 與 `xec update local-auto --status` 中；自動汰除作業僅會在未中斷的已驗收擁有者交接鏈上，釋放 `runtime/local-updates/` 中過時的角色參考）；或執行 `pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`，以檢查並汰除 `$OMNITRON_HOME/runtime/releases/` 下未被參考的已安裝執行時期（會保護最新的 5 個版本、近期存取過的目錄樹，以及使用中／復原／Docker 參考，在 `policy` / `reasons` 下回報結構化的保留原因，並在驗證後汰除已被取代的 Console 參考）。發生中斷後，可執行 `pnpm exec xec update local-cleanup` 恢復清理作業。乾淨的本機提交會在 `.runtime-build.lock` 下重複使用已驗證的凍結 `node_modules` 目錄樹（可跨獨立的 `pnpm exec` 簽出運作、在不進行完整重新安裝的情況下重新整理已驗證工作區相依套件的修補版本、與驗證分開回報安裝耗時及變更的快取輸入群組、在嚴格巢狀 `verifyDepsBeforeRun=error` 條件下為單一新增子路徑匯出重複使用已封裝的工作區連結、在缺少連結或出現外部硬連結時於讀取酬載前快速失敗，以及在 macOS 上依照儲存區寫入順序讀取 APFS 複本），而建置空間檢查則會自動偵測 macOS 磁碟映像檔支援磁碟區（可使用 `OMNITRON_DEV_CACHE_RESERVE_MIB` 提高 1/64 容量下限，範圍限制為 1–8 GiB）。支援的 Xec 更新子指令亦包括 `xec update revalidate`、`xec update reattest`、`xec update deploy`（同時支援 Linux systemd 與使用者管理員 `kind: 'user'` 原則）、`xec update host-auto`、`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`（透過獨立的已驗證操作端封裝未確認的直接準備作業）、`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run] [--review <digest>] [--observe]`（透過獨立的續期操作端單次續期已封裝的保留堆疊啟動選擇）、`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`（在已驗收的直接安裝或已驗證的歷史遷移後，汰除過時的 `pending: 'prepare'` 日誌項目；絕不適用於不確定的套用作業）、`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`（將封存檔下載與讀取鎖定分離，並在傳輸失敗後重複使用私人的已驗證 GitHub Actions ZIP 檔）、`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`（產生唯讀 Pipeline 以測量已配置的 Linux 磁碟使用量；`capacity` 會針對 `/` 與 `/home` 發出唯讀 `df` 容量與 inode 報告，而不掃描檔案樹）、`xec host-operator <commit> ... [--user-pair] [--native-archive <file>]`（在 `$OMNITRON_HOME/user-pair-operators/<review>` 下註冊已驗證的使用者管理員封存檔，並可選擇重複使用本機 ZIP 檔），以及 `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`（以受限範圍下載恢復中斷的 GitHub 發行準備作業）。背景工作會在移除前檢查目錄識別身分與建置鎖定。在整個清理過程中，已安裝的執行時期與更新回執皆保持可用。

對於執行中的工作而言，準備作業是唯讀的。其計畫會明確列出套用更新時可能會取消的本機擁有備份嘗試。還原作業、未知結果以及未確認本機擁有權的操作仍會阻擋准入；這些項目絕對不會被視為成功取消。

在整個最終驗證期間，已準備應用程式的健康狀態會維持作為驗收底線。在執行 `apply` 時，若健康狀態惡化，系統會在准入或程序變更前予以拒絕；已審核的計畫不會被替換為較弱的基準線。僅有健康狀態改善時會保留原有摘要。其他變更（包含應用程式世代、組態、角色與基礎設施）仍須通過現有檢查。冷啟動基礎設施預覽會驗證保留的專案簽出閘道世代，並以具型別的 `issue` 代碼（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`probe-unverified`、`probe-pending`、`peer-unverified`、`peer-unhealthy`）標記拒絕原因，因此狀態不佳或未驗證的對等服務會與閘道本身區分回報（且未變更的線上配置上的 `probe-pending` 可於啟動後觀測期限內穩定完成）。這並不會使背景工作輪替與較早的計畫相容。請參閱[實作與啟用邊界](./backend-handoff.md#choose-the-update-mechanism)。

私人重新啟動快照會保留其完整的完整性摘要。比較其重新啟動意圖時，僅會排除專案的 `loadedAt` 時間戳記，因此重新載入相同的定義不會使計畫失效。組態、啟動順序、環境、發行版本選擇以及擁有者／清冊身分均維持繫結狀態。

最終驗收會在單一 15 分鐘的期限內觀察角色、應用程式、健康狀態、來源監看、保留的啟動定義、Console 與原生容器。明確處於擱置狀態的啟動或就緒觀察可以在該時限內完成收斂。若意圖變更或出現外部所有權，則會立即拒絕。讀取遺失或觀察逾時會記錄 `recovery-required`，而不會自動汰除可能健康的候選項目。請檢查收據並對帳完整的服務狀態，或請求復原；這兩項操作都不會重複執行不確定的啟動。

使用 `af43c7e3` 建置的 CLI 會在 `details.timeoutMs` 中回報逾時的時限。當子系統提供擱置中的觀察結果時，`details.lastObservation` 會識別其階段、原因以及任何回報的 PID。當您離線檢查更新時，相同的原因也會出現在 `receipt.error` 中。`console` 觀察結果可以識別擱置中的 Console 發布。`applications` 觀察結果則可指出正在等待新處理程序世代的應用程式名稱。

套用已審查的摘要時，首先會記錄 `draining`。在包含 `d52ccdde` 的建置中，帶有 `consolePublication` 的計畫會在目前的 Console 與應用程式仍在提供服務時，先行配置新的 nginx 容器。其原生 ID、連接埠、組態與掛載的建置內容必須與計畫相符。收據會在 `consoleAllocation.target` 中記錄配置開始與完成的時間。一旦舊的 Console 釋放其位址，控制器便會啟動該同一容器並透過 HTTP 讀取其建置戳記。遺失的 Docker 回應會依據已記錄的 ID 進行對帳。

在執行 `d52ccdde` 的 macOS 執行個體上，launchd 可能會在其原始 nginx 容器仍佔用 Console 名稱與連接埠時就完成停止服務。在此情況下，更新會回報 `The canonical Console belongs to another allocation` 並暫停應用程式啟動。相同的錯誤也可能在此建置上阻擋復原。在排程由操作人員協助的復原之前，請先檢查 `plan.consolePublication.containerId` 中的原始 ID、配置收據以及透過 HTTP 提供服務的建置內容。在確立服務身分之前，請保留現有容器及其組態。

使用 `d1068168` 建置的協調器會在受監督關閉後驗證哪個容器持有公開名稱。在啟動選定的控制器之前，它會依據完整的 Docker ID 釋放已審查的前代容器。如果 Docker 遺失回應，復原程序會使用相同的汰除收據來觀察該 ID。若公開名稱對應到不同的容器，則會阻擋該操作。重新檢查已就緒的配置時，會保留其首次就緒的時間。

在準入時，控制器會暫停新的備份，並可取消計畫中列出的未完成嘗試。已經完成的嘗試會被直接觀察而不重播。接著，控制器在停止任何處理程序之前，會要求全新的復原憑證與未變更的重新啟動意圖。新的備份嘗試或已變更的作用中修訂版均需要重新審查。提供服務的控制器會針對此準入合約宣告 `runtimeRestartAdmissionProtocol: 1`。

此暫停狀態會在後端替換後繼續保留：新的控制器會在還原排程與準許備份效果之前，先讀取相同的原生更新收據。一旦持久化寫入 `accepted`、`rolled-back` 或 `aborted`，已儲存的排程便會恢復執行，即使 CLI 回應遺失亦然。在暫停維持期間，單一作用域觀察器會在一秒後重新檢查收據。它絕不會清除未知的備份宣告或重寫操作人員的排程。`omnitron backup schedules` 會回報此暫停狀態；其 JSON `admission` 欄位會包含更新摘要／階段，或在證據遺失或無效時包含 `unconfirmed` 原因。

若準入在關閉前失敗，更新會釋放自身的暫停並記錄 `aborted`；應用程式會繼續執行而不會進行復原重新啟動。遺失釋放確認會使收據中保留 `draining`。復原該階段僅會釋放同一計畫的準入，不會停止或還原應用程式。`omnitron backend status` 會持續回報所有活動與復原阻礙項目。

復原用的後端也必須支援經審查的堆疊啟動，除非每個堆疊都已具備完全相符且已儲存的基礎設施保留審查紀錄。安裝新的候選版本不會為先前的執行時期新增此能力。對於較舊的安裝版本，請先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 檢查僅限後端的轉換。在審查並啟用該轉換後，再重新準備 `local-sync`。僅限後端的步驟會保留擁有者與應用程式；後續的本機計畫則涵蓋其重新啟動，並保留已升級的後端以供擁有者復原之用。關於其範圍與復原合約，請參閱[後端交接](./backend-handoff.md)。

程式化驗證器會從 `@omnitron-dev/omnitron/runtime-artifact` 匯入 `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest` 或 `runtimeDigestRecord`。`inspectRuntimeArtifact` 會針對已驗證的檔案系統快照（`RuntimeArtifact`）傳回 `assertUnchanged()` 檢查函式，並接受一個選用的 `readDetails` 回呼，該回呼會在摘要驗證與最終單次新鮮度檢查之間執行。快照若有變更就會使該證明失效；它並非可持久使用的執行或啟用授權。

## 追蹤部署 {#trace-a-deployment}

開啟 **Projects → Deployments** 並選取目標堆疊。將發行版本 ID 與接收者比對至您正在追蹤的操作。完成的傳輸僅代表已確認送達。在關閉視窗之前，請檢查每個世代的啟動與健康狀態。

| 階段 | 命令與證據 |
| --- | --- |
| 建置 | `omnitron release plan-build <project> <stack>` 會為選定的發行者以及釘選的專案與架構提交記錄寫入 Pipeline 定義。儲存前請先檢閱其輸出檔案。 |
| 檢查 | `omnitron pipeline show <id>` 會讀取已儲存的定義（包含環境變數值）。請妥善保密其輸出內容。若要查看執行狀態，請使用 `omnitron pipeline status <runId>`。 |
| 驗證復原複本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 會在已註冊的節點上驗證已停止的 PostgreSQL 與 MinIO 複本。 |
| 演練移轉 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 會使用實體驗證執行紀錄。接著 `omnitron stack rehearse-migrations <project> <stack> <release>` 會在該私人複本上執行已審查的應用程式登錄檔。 |
| 測試寫入後的退回 | `omnitron stack plan-recovery <project> <stack> <release>` 會產生繫結至退回發行版本、探測提交記錄與 QA 節點的定義。其 QA 步驟會使用釘選的驗證器與輸入執行 `omnitron pipeline qualify-recovery`。 |
| 檢查準入 | `omnitron stack check-release <project> <stack> <release>` 會回報目標是否接受此發行版本。在停止任何項目之前，請先檢閱其阻礙項目。 |

### 復原遺失的回應 {#recover-a-lost-reply}

請先使用 `omnitron pipeline reconcile <runId>` 檢查原始執行紀錄。對帳會讀取收據。僅憑遺失回應本身，無法判斷接收者是否已經採取行動。

- 針對選定的發行版本，請使用 `omnitron stack confirm-start <project> <stack>` **確認執行中的世代**。提供原始的 `--release`、`--manifest` 摘要與 `--node-id`。這會檢查執行中的應用程式，而不會啟動另一個複本。
- 針對完全停止，請使用 `omnitron stack confirm-stop <project> <stack>` **確認原始操作**。將 `--operation`、`--source-node` 與 `--source-host` 比對至已審查的停止操作。
- 針對中斷的本機更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 會預覽在先決條件失敗後被略過的應用程式。在提供 `--review` 之前，請先驗證建議的清單。

### 檢查中斷的安裝 {#inspect-an-interrupted-installation}

針對中斷的被動階段，請搭配合格的檢查器使用 `omnitron fleet rollout inspect-stage-fence <node>`。對應的 Linux 管理員命令為 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本機對應命令 `omnitron service recover-stage-fence` 之前，請保留觀察紀錄並驗證主機與重新開機證據。

`omnitron service recover-installation` 會審查已停止運作的安裝程式及其租約。僅汰除已納管執行個體上經審查的租約。內部的 `omnitron fleet retain-bundles` 步驟屬於受管理的工作流程。請將其收據與該次執行紀錄一併保留。

## 常駐程式生命週期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在背景啟動常駐程式。會自動偵測目前工作目錄或任何上層目錄中的 `omnitron.config.ts`。

| 選項                         | 效果                                                   |
| ---------------------------- | ------------------------------------------------------ |
| `-c, --config <path>`        | 明確指定 `omnitron.config.ts` 的路徑                   |
| `-p, --project <name>`       | 初始專案名稱（預設：從目前工作目錄自動偵測）           |
| `-f, --foreground`           | 將常駐程式附加至終端機或監管程式執行                   |
| `--no-infra`                 | 略過 Docker 基礎設施佈建                               |
| `--no-watch`                 | 在整個常駐程式範圍內停用檔案監看                       |
| `--master`                   | 首次執行：設定為叢集中的主節點（master）               |
| `--slave [host:port]`        | 首次執行：設定為從屬節點（slave）；可選填主節點位址     |
| `--webapp` / `--no-webapp`   | 切換是否自動啟動主控台 UI                              |

前景啟動會將控制權交給常駐程式生命週期，而非 CLI 結束處理常式。該程序在初始化後會持續提供 RPC 服務；關閉則由 Titan 負責處理。如果常駐程式已在執行中，再次執行 `up --foreground` 會回報該狀態並直接返回，不會啟動第二個控制器。

### `omnitron down` {#omnitron-down}

停止常駐程式——優雅停止此獨立安裝環境所擁有的每一個受管專案、堆疊與基礎設施容器。僅輸出純文字（在啟動前就會拒絕 `--json` 與 `OMNITRON_OUTPUT=json`，並以結束代碼 `2` 結束）；若關閉失敗或無法連線至常駐程式，則以非零結束代碼結束。

### `omnitron release preflight` {#omnitron-release-preflight}

檢查建置工具的可用性、已設定的建置器容量、執行中與佇列中的工作，以及共享存放區發佈的支援情況。支援 `--json`，適用於 CI 或管線閘門。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器建置工作，也可選擇限制為單一已註冊的 `[project]`。支援 `--json`，適用於代理程式或 CI 用戶端。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

依 ID 讀取單一建置工作，包含其閘門、進度與最後一次錯誤。傳入 `--follow` 可持續觀察階段轉換，直到工作底定；支援 `--json`。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

依 ID 取消一個佇列中或執行中的建置工作，且不影響其他專案所佔用的插槽。支援 `--json`。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用與主控台部署對話方塊相同的唯讀方法，讀取本機或遠端堆疊的部署准入決策。支援 `--json`，且在遭到拒絕時以非零結束代碼結束。

| 選項 | 效果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：審查在相同擁有者與保留容器上的應用程式重新啟動 |
| `--add-application <name>` | 搭配 `--infrastructure preserve`，在支援 `stoppedStackReconciliation` 的接收端上審查新增單一獨立應用程式（無啟動相依性或遷移） |
| `--return-expansion <digest>` | 搭配 `--infrastructure preserve`，審查從單一應用程式擴展返回（請將產生的審查結果傳遞給 `stack start --deployment-review <digest>`） |
| `--prepared <digest>` | 重新檢查確切的已備妥替換來源 |
| `--recovery-release <id>` | 審查已取得資格可在已遷移結構描述上進行寫入的返回發行版本 |
| `--recovery-run <uuid>` | 復原發行版本的原生資格驗證執行 ID |
| `--recovery-probe <commit>` | 已取得資格的應用程式復原探測的完整 Git commit |
| `--first-write` | 檢查受監管的應用程式以及附加式遷移的首次寫入准入條件 |
| `--verify-run <uuid>` | 在首次寫入檢查期間重新讀取原生的已關閉實體複本 |

### `omnitron ping` {#omnitron-ping}

探測常駐程式是否在其通訊端上回應。結束代碼 `0` 表示可連線；非零表示常駐程式已停止或無法連線。僅輸出純文字（會拒絕 `--json` 與 `OMNITRON_OUTPUT=json`，並以結束代碼 `2` 結束；如需結構化的存活性檢查，請使用 `omnitron --json status` 或 `omnitron --json health`）。

### `omnitron kill` {#omnitron-kill}

當 `omnitron down` 沒有回應時，強制終止本機常駐程式程序。此操作不會執行應用程式的優雅排空；事後請檢查執行中的程序與擁有者回執。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向作業系統註冊平台的程序。在常駐模式下，擁有者會維持應用程式執行，同時由獨立的守護程式監管後端。在耦合模式下，常駐程式同時擁有應用程式程序，因此其故障可能會中斷這些應用程式。作業系統監管與應用程式監管各自承擔不同的職責。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron service install` | 註冊作業系統監管；常駐模式要求後端與擁有者處於已停止狀態 |
| `omnitron service install --prepare` | 備妥獨立的擁有者／後端服務定義，而不停止執行中的程序 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 將已安裝的擁有者版本與所選的守護程式／後端分開備妥 |
| `omnitron service initialize-system-slave [review] [--check]` | 當系統層級與使用者層級的 systemd 管理員皆回報兩個角色均不存在時，在空白的 Linux 安裝環境中檢查（`--check`）或僅初始化常駐從屬節點原則（包含 `executionHost.enabled: true` 的 `config.json`） |
| `omnitron service publish-initial-system-plan [review] [--check]` | 在空白的 Linux 安裝環境上執行 `service install --scope system --prepare` 之後，檢查（`--check`）或發佈第一筆私密常駐監管記錄（`supervision.json` 與 `execution/`） |
| `omnitron service system-pair-initial <review\|install\|observe> --publication <base64url> [--review <digest>]` | Root 操作員命令（需在不含 `OMNITRON_HOME`、`NODE_OPTIONS` 或 `NODE_PATH` 的乾淨環境中執行），用於審查、安裝或觀察第一組已停止的 `/etc/systemd/system` unit 配對；若為 `partial` 則以 `1` 結束 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 專用的 Linux 服務帳戶發佈其經過檢查的監管記錄，並保留前一筆記錄。 |
| `omnitron service system-pair <action>` | 主機管理員審查、安裝或啟動專用的 systemd 配對。安裝與啟動皆需要確切的審查結果。 |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 在專用的 Linux 服務身分下讀取兩個保留的執行時期預覽。 |
| `omnitron service system-transition <operation>` | 監管經過審查的 systemd 配對轉換（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`、`retire`）；當替換不相容且被拒絕的直接操作員時，`--recovery-review` 接受先前 `prepared.json` 的 SHA-256，而 `--retention <hex>` 則會在確認冷更新後驅動 `retire` 以移除已被取代的執行時期（隱藏命令 `omnitron service system-seal` 用於封存未確認的直接備妥；隱藏命令 `omnitron service system-revalidate` 用於更新或觀察一次已封存的保留堆疊啟動選項）。 |
| `omnitron service receiver-completion --request <base64url>` | 透過獨立檢查器從保留的已驗證來源完成未解決的被動接收端安裝，無需重播上傳。 |
| `omnitron service receiver-retention --request <base64url>` | 在一般後續安裝完成後，僅汰除來自先前被動接收端暫存階段的已驗證重複 `source/` 與 `runtime.tgz`。 |
| `omnitron service user-enrollment --request <input>` | 唯讀的 Linux 使用者管理員註冊檢查（必須搭配 `--json`；不會發出租約挑戰或任何變更）。 |
| `omnitron service user-operator <operation> --review <digest>` | 在作用中的 Fleet 租約下接收或檢查已取得資格但未啟用的 Linux 使用者管理員操作員（`inbox`、`place`、`inspect`）。 |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | 在作用中的 Fleet 租約下備妥 Linux 使用者管理員提案，且不發出任何變更。 |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | 在已註冊的主機上繫結已驗證的操作員與 Fleet 使用者計畫（或檢查保留的核准記錄）。 |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | 在作用中的 Fleet 租約下執行一次（`execute`）或觀察（`observe`）確切核准的使用者管理員命令（隱藏命令 `omnitron service user-pair-maintenance --selector <hex>` 用於處理經過審查的閘道暫停；隱藏命令 `omnitron service user-pair-retention --request <hex>` 用於在確認冷更新後汰除已被取代的 Linux 使用者範圍執行時期）。 |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | 在 Linux 系統交付轉換期間檢查或復原舊版被動暫存圍籬 |
| `omnitron service recover-installation` | 檢查或復原遭到中斷的作業系統服務安裝 |
| `omnitron service uninstall` | 停止受監管的常駐程式並移除服務 |
| `omnitron service status` | 檢查作業系統是否正在進行監管及其回報內容 |

備妥作業預設會將兩個角色都設為所選的已封存執行時期。`--owner-runtime` 則會透過完整的 SHA-256 雜湊值選取另一個已安裝且經過驗證的擁有者。其原生可執行檔與宣告的功能必須滿足所選後端的需求。請在經過審查的關閉程序之後，使用相同的擁有者雜湊值、所選後端雜湊值與服務範圍進行安裝。在停止狀態下重複執行 `service install --prepare`，即可審查不同的已安裝角色。已儲存的計畫仍必須屬於相同的執行個體、執行目錄、範圍與原生服務；其經過驗證的私密環境會被完全保留，包括目前 shell 中不存在的密鑰。無效的已儲存記錄會拒絕進行備妥。安裝作業會在執行時期操作鎖定下維持嚴格的角色比對，並要求所有程序皆已停止且原生服務處於靜止狀態；僅憑缺少 PID 並不足以構成條件。安裝作業不會自動停止服務、選擇備援方案或升級舊擁有者的功能。僅限後端的更新請使用 `backend upgrade` 並保留目前的擁有者。

| 平台 | 範圍（`--scope user\|system`） | 寫入的檔案 |
| -------- | ------------------------------ | --------------- |
| macOS | `user`（主節點預設值） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（在常駐模式下另加 `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（在常駐模式下另加 `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（在常駐模式下另加 `omnitron-owner.service`） |
| Linux | `system`（從屬節點預設值） | `/etc/systemd/system/omnitron-daemon.service`（在常駐模式下另加 `omnitron-owner.service`） |

**重新啟動僅限於當機情況**，因此 `up` 和 `down` 仍保有原本的意義。優雅的 `omnitron down` 會以 0 結束並保持停止狀態；發生當機或收到 `SIGKILL` 則會異常結束並由系統重新啟動（在 launchd 上為 `KeepAlive={SuccessfulExit:false}`，在 systemd 上為 `Restart=on-failure`）。安裝服務並不會讓您失去使用 `down` 的控制權。

在耦合模式下，監管程式會執行與 `omnitron up` 所分岔（fork）相同的 `daemon-entry.js`——單一常駐程式程式碼路徑搭配兩個啟動器——且該進入點具備單一執行個體 PID 防護機制，因此兩者絕不可能同時繫結。

## 開發 SDK {#development-sdk}

自 Omnitron 0.4.9 起，啟動或重新啟動原始碼應用程式會先重新整理其現有的 esbuild context 再行啟動。即使應用程式原始碼檔案未曾變更，已修復的套件安裝仍會重新解析。CLI 與 RPC 僅在應用程式確認上線後才會回報成功；重試前請先檢查失敗或進行中的啟動。

| 指令 | 結果 |
| --- | --- |
| `omnitron sdk init` | 準備取用端工作區 pnpm hook 與散布鎖定檔案 |
| `omnitron sdk dev [checkout]` | 選取本機 SDK 並進行監看；`--stack <name>` 會啟用已監看本機應用程式的重新整理；`--reuse-only <digest>` 會直接重複使用已驗證的建置而不重新建置 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 建置 SDK、在已檢閱的基礎設施上啟動已停止的本機工作樹並持續監看。加上 `--no-watch` 則僅執行單次。 |
| `omnitron sdk status [--stack <name>] [--explain]` | 驗證匯入並顯示作用中來源。針對堆疊，會將其 SDK 輸出與目前的擁有者世代和已記錄的重新整理回條進行比對。`--explain` 會對本機登錄檔中繼資料、檢出修訂版／樹、鎖定檔案／輸入、解析後的 SDK 版本與 `previous.identity`（`device-changed-without-uuid`；新版 macOS 回條會繫結 APFS 卷宗 UUID 與 inode）執行離線診斷，而不聯繫擁有者（`admission: "not-checked"`）。支援全域 `--json`。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 在未變更的已接受登錄檔 SDK 上確認一次全新的 `preserve` 啟動（或僅限於已宣告 `staticCheckoutFiles` 的變更），而不影響其他堆疊。接受符合儲存庫物件格式的完整小寫 SHA-1（40 個十六進位字元）或 SHA-256（64 個十六進位字元）取用端提交 ID。 |
| `omnitron sdk prepare [checkout] --check` | 查明下一次開發選取是否需要復原快照。省略 `--check` 會在取用端仍提供服務時保留該快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 依據擁有者檢查已記錄的 SDK 啟動。省略 `--check` 會確認已認可的啟動。 |
| `omnitron sdk adopt --stack <name> --check` | 在取用端停止的情況下檢閱目前檔案。`--review <digest>` 會接受已檢閱的狀態，並將先前不確定的嘗試保留在歷史記錄中。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 透過明確的回復構件還原或準備已檢閱的凍結登錄檔 SDK 轉換（驗證完整的 SHA-1/SHA-256 取用端物件 ID；在沒有先前 SDK 回條的首次轉換中，可於 `plan.before.rollbackPatch` 下保留一個確切的已提交 `@omnitron-dev/prism` 修補程式供回復使用；在檢查釘選不同 pnpm 版本的對等本機專案時，請將 `OMNITRON_SDK_INSPECTION_PNPM` 設定為絕對 pnpm 二進位檔路徑） |
| `omnitron sdk vendored` | 還原已提交的 SDK 封存檔，並驗證其鎖定檔案完整性、已安裝檔案及傳遞性套件 |
| `omnitron sdk recover [--stack <name>]` | 在不重新建置或重新安裝的情況下還原保留的 SDK 位元組與相依性繫結 |

每個指令皆接受 `--project-dir <path>`。開發者選取範圍僅限本機。監看程式會在 `sdk dev` 的前景執行；儲存選取設定並不會建立背景監看程式。請保持該指令執行，或在結束後重新啟動它。

`recover` 需要具備已驗證檔案擁有權的保留轉換，以及已停止的原始碼應用程式。搭配 `--stack` 時，它也會檢查指定的本機堆疊。若在建置或安裝中斷前未記錄檔案或輸出的擁有權，它會拒絕覆寫無關的編輯或輸出。復原僅會還原位元組與繫結，並不會重新啟動應用程式或認證其就緒狀態。在繼續作業前，請先檢查 `sdk status` 與已檢閱的堆疊狀態。

自 Omnitron 0.4.9 起，`sdk status` 也會驗證目前的 Turbo 建置輸入、原生 Node 產生器與輸出摘要。僅當它們與已儲存的建置檢查點相符時，才會回報為最新建置。若原始碼或相依性已變更、建置未完成或檢查點過舊，則必須使用 `sdk dev` 重新建置；檢查作業絕不會安裝、建置或重新啟動應用程式。

針對執行已確認登錄檔 SDK 安裝的堆疊，`sdk status --stack` 也會驗證由一連串已接受的 `local-sync` 執行時期更新所產生的新應用程式世代（使用當已連結的 `registeredPath` 解析至其實體 `root`，且服務中世代、擁有者 ID、保留的停止 ID 與清冊在準備、准入、還原與接受階段皆相符時，由 `runtime update prepare` 附加的唯讀 `registrySdk` 基準）。`registrySdk` 僅作為 `sdk status --stack` 的基準證據——它絕不會變更安裝回條，也不會授權 SDK 選取、復原、對帳或遷移，且無法由已中止的計畫、回復、單純的停止／啟動、`preservationRenewal` 或已變更的檢出簽發。在 SDK 保留期間，進度列最多每 2 秒（以及在 `verify` 時一次）回報已完成的一般檔案、符號連結與邏輯 MiB 數量。

SDK 監看使用 Xec Loader 進行檔案系統觀測。自 Omnitron 0.4.9 起，受監看的目錄與共用檔案會遵循 Turbo 任務圖；變更是否需要建置取決於 Turbo 輸入。請在 Turbo 中宣告建置輸入，包含產生器與共用設定。不支援或無邊界的監看根目錄會產生明確的錯誤。系統會偵測原子性儲存、合併變更，並在建置完成後處理建置期間所做的編輯。產生的輸出與已安裝的相依性不會觸發重新建置迴圈。取消操作會關閉監看程式，並等待作用中的建置完成。
參閱[本機 SDK 開發與登錄檔部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 專案管理 {#project-management}

「專案」（*project*）是指包含多個具名堆疊的單一儲存庫。僅需註冊儲存庫一次；子目錄設定會將堆疊貢獻給該擁有者。關於組合方式與安全整合，請參閱[專案與堆疊](./projects.md)。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 註冊儲存庫一次 |
| `omnitron project configuration list <project>` | 列出擁有的設定來源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 匯入所有來源堆疊；選用的 `--registration` 會保留較舊的命名空間 |
| `omnitron project configuration detach <project> <name>` | 將已匯入的來源還原為獨立註冊，而不重新啟動應用程式 |
| `omnitron project topology`（選填專案，`--stack <name>`） | 已設定的相依性與涵蓋範圍警告；支援全域 `--json` |
| `omnitron project list`（別名 `proj list`） | 列出已註冊的專案 |
| `omnitron project remove <name>` | 取消註冊（不會刪除檔案） |
| `omnitron project scan` | 掃描應用程式啟動程序並回報其基礎設施需求 |

別名：`omnitron proj` 的運作方式與 `omnitron project` 相同。

## 堆疊管理 {#stack-management}

*堆疊*（stack）是專案內的具名環境（常見值：`dev`、`staging`、`prod`）。堆疊會將部署與基礎設施的範圍限定在專案應用程式的子集中。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（別名 `stacks list`） | 所有專案的所有堆疊（可使用 `-p, --project` 篩選） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 建立新堆疊（`-t, --type local\|remote\|cluster`，預設為 `local`；`-a, --apps` 為以逗號分隔的名稱或 `all`，預設為 `all`） |
| `omnitron stack delete <project> <stack>` | 刪除堆疊 |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | 堆疊內每個應用程式的狀態（以及可選的遠端部署確認等待） |
| `omnitron stack progress <project> [stack]` | 每個堆疊、節點與應用程式的最新遠端傳輸觀測結果，包含其操作 ID 與任何版本 ID |
| `omnitron stack diagnose <project> <stack>` | 啟動前的唯讀先決條件檢查與預計變更 |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | 管理員預覽或確認[保留容器觀測結果](#revalidate-local)（`--checkout-restart` 可橋接早於 checkout 閘道重新啟動復原機制的先前本機後端）。應用程式將維持原本的停止或執行中狀態。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 管理員在具保留容器的執行中本機工作樹堆疊上，預覽或確認[本機閘道 Lua 重新載入](#reload-local-gateway)（`--revalidate` 用於在 Docker 重新啟動後進行檢查）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [在冷啟動後審查本機閘道變更，而不啟動應用程式。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 從已設定的儲存區擷取缺少的版本、檢查目標准入，並在本機或遠端堆疊上暫存封存檔 |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | 啟動堆疊。明確指定的版本會成為持久的本機選擇，後續啟動將重複使用該版本。搭配 `--infrastructure preserve` 時，`--add-application` / `--return-expansion` 會套用或復原單一應用程式擴展。 |
| `omnitron stack start <project> <stack> --working-tree` | 從已註冊的原始碼啟動已停止的本機堆疊，並清除其版本選擇。僅限版本的堆疊會拒絕此選項。 |
| `omnitron stack resume <project> <stack>` | 在已確認的叢集停止中，於節點上恢復保留的版本。部分完成與未確認的結果會以非零狀態碼結束。請在 `--json` 輸出中檢查每個節點。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 檢查每個目標。預設行為會停止應用程式與容器，並保留磁碟區。加上 `--keep-infrastructure` 則會在保留容器與擁有權的情況下僅停止應用程式。執行時請使用相同的模式與摘要。 |
| `omnitron stack runtime <project> <stack>` | 顯示執行時期詳細資訊（容器、連接埠） |

僅停止應用程式的維護性停止也會停用自動應用程式恢復，並保留所選版本。後端或擁有者重新啟動時不會再次啟動該應用程式；請明確執行 `stack start`。兩種停止模式共用相同的權限、審查、執行隔離機制與逐節點回執。無法確認保留狀態的舊版遠端節點會阻擋準備流程，而不會收到具破壞性的備援處理。請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

### 在本機 Docker 重新啟動之後 {#revalidate-local}

如果相同的容器已恢復健康狀態，但其觀測到的世代有所變更，管理員可以在執行中的後端上審查證據。這需要一個擁有自身基礎設施的已註冊本機堆疊、保留的配置，以及現有的保留啟動核准。

```bash
omnitron --json stack revalidate sample dev
```

比對預覽中的專案、堆疊、容器 ID 與變更內容。在決定是否確認前，請先檢查 `data.launch`。

| 變更內容為何？ | `data.launch` | 確認後的效果 |
| --- | --- | --- |
| 核准內容仍然相符 | `unchanged` | 已儲存的啟動核准保持為最新狀態。 |
| 僅原生觀測結果不同 | `renew` | Omnitron 會使用該觀測結果續訂核准。 |
| 無法從新證據重現先前的啟動 | `separate-review-required` | 監控系統會收到新的觀測結果。已儲存的啟動狀態保持不變。 |

如果啟動需要單獨審查，請使用 `omnitron stack start sample dev --infrastructure preserve --dry-run` 進行檢查。

若要確認，請將確切的 `data.digest` 傳遞給 `omnitron stack revalidate sample dev --review <digest>`。這會再次檢查容器。替換過的容器或已變更的擁有者、設定或輸入繫結將會阻擋確認。這兩個步驟都不會啟動應用程式、佈建容器、選擇版本或執行遷移。

### 重新載入本機閘道 Lua 模組 {#reload-local-gateway}

在具保留閘道容器、執行中且獨立擁有的本機工作樹堆疊上，管理員可以在兩個不同的 40 字元 Git 提交之間，審查並重新載入單一現有且已變更的 `lua/*.lua` 檔案（權限模式 `0644`），而無需停止應用程式或替換容器。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

預覽會從本機 Git 物件讀取這兩個提交，驗證 HEAD、Git 索引與即時掛載的檔案是否符合 `--to`，驗證四個唯讀閘道掛載點（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），並傳回 `operation: "reload"`（或當先前已確認的重新載入僅在等待監控協調時為 `"adopt"`）以及 64 字元的 SHA-256 `digest`。使用 `--review <digest>` 進行確認：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重新載入會測試 OpenResty 設定、在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下記錄私密意圖回執、傳送一個 `HUP` 訊號、等待同一主程序下的替換工作程序就緒，並僅在 `launch` 為 `renew` 時續訂已儲存的啟動核准。如果確認期間 RPC 確認訊息遺失，CLI 會以非零狀態碼結束並回報 `outcome: "unknown"`，且不會自動重試；請先檢查堆疊並再次預覽，再採取其他行動。

對於已停用的本機堆疊，請將 `--retained-stop <uuid>` 與目前已完成之 `--keep-infrastructure` 停止搭配使用（在沒有作用中基礎設施監控器執行的冷閘道停止情況下，`stack stop --keep-infrastructure --dry-run` 會設定 `coldGateway: true`，且需要獨立的清冊確認與明確的 `--review <digest>`，並記錄 `retainedGatewaySha256`）。`--revalidate` 與 `--retained-stop` 互斥，且 `--retained-stop` 必須是小寫 v4 UUID。請檢查每個保留容器 ID、啟動時間與 Lua 雜湊值。加入 `--review <digest>` 時，請維持相同的提交與停止 UUID。預覽與確認皆會回報 `savedStart: null` 與 `launch: "separate-review-required"`。應用程式會保持停止狀態。閘道回執不會授權 SDK、備份或資料庫遷移。

### 使用保留的基礎設施重新啟動 {#restart-with-preserved-infrastructure}

對於保留的版本，請在執行前先檢查保留啟動：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在經過審查的停止之後，請使用傳回的摘要來執行該確切的啟動：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留啟動會重新檢查版本准入與原生基礎設施證據。它會略過佈建、安裝設定、遷移、靜態資源上傳與環境佈建；若有任何不相符之處，將會拒絕啟動。執行時期或安裝路徑的變更可能會使先前的摘要失效，而需要重新審查。

`stack stop --keep-infrastructure` 會持久選擇保留原則。一般的啟動或自動啟動無法在背後將其替換為協調。明確的 `--infrastructure reconcile` 是一項需要單獨審查的佈建、安裝設定與遷移操作。關於責任邊界，請參閱[基礎設施擁有權](./infrastructure.md#infrastructure-ownership)。

在首次啟動前或變更環境之後：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Console 中的 **Stacks → Diagnose** 下也會顯示相同的報告。JSON 包含 `checkedAt`、`durationMs`、`status`、結構化的 `checks` 以及明確的 `deferred` 涵蓋範圍。結束代碼 `0` 表示已通過先決條件檢查（可能包含預計的建立／下載項目）；`1` 表示發現阻礙項目；`2` 表示證據不完整或請求失敗。通過先決條件檢查並不保證資料庫遷移或應用程式啟動一定會成功。此操作不會執行任何佈建或遷移。

本機 Docker 檢查包含已宣告的容器擁有權、規格變更、健康狀態、映像檔與具名磁碟區可用性、繫結掛載以及主機連接埠衝突。遠端目標主機檢查仍會明確標示為不完整；`infra inspect` 與 `node check` 可提供互補證據。專案組態為守護程式已載入的組態；編輯專案組態檔案後請重新載入。

### 將已停止的堆疊移至經過審查的節點 {#move-a-stopped-stack}

| 指令 | 確立項目 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在合格的建置機器上擷取可攜式部署宣告。 |
| `omnitron stack review-host-bindings <project> <stack>` | 讀取版本與接收端的公開主機組態及單元摘要。 |
| `omnitron host-config attest <profile>` 與 `omnitron host-config receive <ticket>` | 證明已安裝的私密組態，並授權在 Linux 接收端上進行短期被動安裝。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收端的票證安裝經過審查的主機組態。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用從標準輸入讀取的加鹽指紋，針對錢包檢查已發出的 Monero 主網子地址。 |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 審查已停止堆疊的版本與接收端。將傳回的摘要傳遞給 `--review` 即可記錄該配置位置（透過 `stack confirm-start --journal-run <ids...>` 確認啟動）。 |

配置位置決策會識別目標位置。啟動後請驗證執行時期健康狀態與應用程式資料。[版本生命週期](./releases.md)

## 應用程式生命週期 {#app-lifecycle}

`omnitron watch` 用於控制單一應用程式的原始碼監看。使用 `omnitron watch status <app>` 檢查其註冊狀態（若存在則會印出 `Source build <state> · attempt <N> · accepted <N|none>`），使用 `omnitron watch suspend <app>` 在程序執行期間暫停監看，並使用 `omnitron watch resume <app> <receipt>` 恢復該註冊以監聽後續變更。

這些指令接受 `[app]` 引數。若未指定應用程式，則會對**所有**受管理的應用程式執行操作。

`start`、`stop` 與 `restart` 僅會輸出純文字，且在開始執行動作前即會拒絕 `--json` 與 `OMNITRON_OUTPUT=json`。若要取得操作後應用程式狀態的結構化觀測結果，請使用 `omnitron list --json`。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron start [app]` | 透過執行中的常駐程式啟動指定的應用程式。全域啟動亦可啟動已停止的常駐程式。 |
| `omnitron stop [app] [-f]` | 停止選取的應用程式。傳入 `--force` 可要求強制停止。 |
| `omnitron restart [app]` | 停止後重新啟動 |
| `omnitron reload [app]` | 針對指定的 bootstrap 應用程式依序重新載入受監管的子程序，並在第一個子程序失敗、身分變更或超過 30 秒健康狀態逾時時停止。傳統應用程式則會重新啟動。目前的批次指令會觸發完整重新啟動。 |

使用完整的應用程式名稱（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`）可將請求限制在單一程序群組。現有的應用程式會使用其已註冊的啟動定義，包括在專案重新載入之後亦同。若兩個堆疊共用同一個簡稱，操作人員必須選擇完整名稱。當缺少已註冊的控點（handle）時，`start` 與 `restart` 會接受來自其相符專案與堆疊的宣告。若指定名稱的啟動無法連線至常駐程式，將會以錯誤結束。使用 `omnitron up` 啟動常駐程式時，亦可一併啟動其設定的堆疊。使用 `omnitron stop all` 可指定所有受管理的應用程式。這些操作皆需要常駐程式處於可回應狀態。在收到常駐程式無法使用訊息或連線中斷後，請務必使用 `omnitron list --json` 確認觀測到的應用程式狀態，切勿盲目重試。若要明確關閉常駐程式，請使用 `omnitron down`。

指定名稱的 `stop` 僅控制目前的程序群組；它**不會**在已啟用的堆疊中持久化排除該應用程式。後續的堆疊啟動或開機復原仍可能再次啟動該應用程式。請勿將成功的停止回執（receipt）視為連接埠或工作負載身分會持續保留給替代項目的保證。`stack stop` 會針對**整個堆疊**記錄持久性意圖；它無法用來在同層級應用程式保持運作的情況下單獨排除某個應用程式。[scoped owner 合約](./backend-handoff.md#owner-compatibility)提供了較底層的隔離防護，但公開的單一應用程式生命週期介面尚未開放該項保證。

## 資訊查詢 {#information}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron list`（別名 `ls`） | 每個應用程式一列，其後為每個拓撲程序各一列 |
| `omnitron status` | 常駐程式整體概覽（應用程式、執行時間、Leader、基礎設施） |
| `omnitron config [--json]` | 印出解析後的生態系設定 |
| `omnitron init [--force]` | 在目前目錄寫入入門範本。覆寫現有設定需要確認或明確指定 `--force`。 |
| `omnitron init --existing --check` | 預覽現有套件或工作區的框架宣告與設定。 |
| `omnitron init --existing` | 寫入空白的應用程式與堆疊設定以供註冊。 |

使用 Ctrl+C 取消覆寫提示會保留現有設定，並以狀態碼 `130` 結束。非互動式取代需要使用 `--force`。自 Omnitron 0.4.15 起，`--automation`、`--database` 與 `--service` 可為新的[專案入門範本](./projects.md#choose-a-project)選擇獨立功能。對於現有工作區，請參閱[註冊逐步指南](./projects.md#bring-an-existing-project)。

**判讀 `omnitron list` 的子列。** 每個縮排的資料列代表應用程式程序拓撲中的一個項目，其中有兩個欄位傳達了單一數字無法表達的資訊。

集區（pool）項目——即宣告 `instances > 1` 的項目——會執行多個程序，而該資料列僅會印出其中一個 PID，因此同時會印出其即時工作程序數量：`transform (worker) ×2`。當該數量偏離拓撲宣告的數量時，會以黃色顯示為 `×1/2`；`doctor` 也會將相同的偏移回報為一項診斷發現。

當沒有任何機制統計該資料列的重新啟動次數時，`RST` 會顯示 `-` 而非 `0`。監管器（supervisor）會為每個子程序保留重新啟動次數，但集區並非監管器子程序，因此對集區資料列而言，如實呈現的結果就是未追蹤。若顯示 `0`，會讓「從未重新啟動」與「未計數」看起來完全相同。

`UPTIME` 是該資料列所印出 PID 對應程序的執行時間，而非整個應用程式的執行時間。在一個已執行一週的應用程式底下，一小時前重新啟動的子程序會顯示為一小時。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

此指令使用與 Console **System** 相同的受限收集器（bounded collectors）。指定名稱的節點會透過已驗證的網狀網路（mesh）進行查詢。JSON 輸出包含目標、收集時間、完整性以及完整快照。可檢查 `snapshot.unanswered` 以了解個別收集器的失敗狀況。結束代碼 `1` 表示讀數無法取得、已過時、不完整，或主機時鐘超前過多。即便如此，JSON 仍會包含所有成功取得的量測值。

堆疊啟動亦會在 JSON 中公開其結果。`outcome: "confirmed"` 要求堆疊處於執行中狀態、所有回報的應用程式皆已上線，且沒有遺失任何基礎設施或節點。部分回覆會包含受影響的資源並設定結束代碼 `1`。傳輸逾時會使結果處於未確認狀態。在重複送出請求前，請先檢查堆疊與部署歷史記錄。

## 監控 {#monitoring}

常駐模式（Resident mode）使用獨立的 owner 與後端 guardian 服務。關於準備工作、當機復原、系統範圍與 owner 失敗邊界，請參閱[後端替換](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

追蹤並檢視日誌尾端。省略 `[app]` 可讀取常駐程式自身的日誌。

| 選項 | 效果 |
| ------ | ------ |
| `-f, --follow` | 串流輸出新的日誌項目 |
| `-n, --lines <N>` | 顯示最後 N 筆項目（預設為 `50`） |
| `-l, --level <lvl>` | 針對 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 指定最低嚴重程度。使用 `unknown` 或應用程式自訂層級時則進行精確比對。 |
| `-g, --grep <pattern>` | 依訊息正規表示式篩選 |
| `--file` | 從日誌檔案讀取（當常駐程式離線時會自動備援切換） |
| `--status` | 顯示本機擷取、持久性佇列與資料庫提交狀態 |
| `--node <name-or-id>` | 從單一已註冊的遠端節點讀取複寫紀錄；絕不會備援切換至本機檔案 |

進行正式環境診斷時，請使用完整的應用程式控點：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 會透過註冊表解析節點名稱或唯一 ID 前綴，並使用與 Console 相同的 `OmnitronLogs.streamLogs` 合約。`--node` 與 `--file` 互斥。若要查詢本機，請省略 `--node`。JSON 輸出會記錄來源與節點；空結果並不代表未發生過請求。

### `omnitron monit` {#omnitron-monit}

互動式終端機儀表板，顯示即時的個別程序狀態、CPU、RSS 記憶體與重新啟動次數。按 `q` 即可離開；不接受 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

彙整自 `titan-health` 指標的常駐程式與應用程式健康狀態報告。省略 `[app]` 可檢視完整的常駐程式摘要；支援 `--json`，且當整體狀態為降級（degraded）或不健康（unhealthy）時會以非零結束碼退出。

### `omnitron metrics [app]` {#omnitron-metrics-app}

目前 CPU、記憶體、延遲、RPC 計數器以及指標儲存確認狀態（`storage.status`）的快照。支援 `--json`。

| 選項 | 效果 |
| --- | --- |
| `--local-postgres-waits` | 使用本機控制平面 PostgreSQL 設定檔檢查彙總等待事件、資料表計數器、整個資料庫的 `databaseBytes`、關聯表大小（`metrics_samples`、`logs`、`sync_ingested`）以及 `metrics_samples` 索引大小與掃描次數 |

### `omnitron telemetry reset` {#telemetry-reset}

管理員可以在 CLI 或 Console 中分別重設指標與維運日誌。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理員可以使用 `--dry-run`（預設行為）預覽所選歷史紀錄的大小。`--scope` 接受 `metrics`、`logs` 或 `both`。`--review` 與 `--receipt` 需要小寫的 v4 UUID，且彼此之間或與 `--dry-run` 皆不可同時使用；重複的 `--scope`、`--review` 或 `--receipt` 旗標以及多餘的位置引數均會被拒絕。重設操作會永久刪除控制器 PostgreSQL 資料庫（`public.metrics_samples` 與／或 `public.logs`）中所有應用程式的該項歷史紀錄，包括已同步的複本。稽核紀錄、同步回執、日誌檔案、備份與遠端資料庫則會保持完整無缺。重設後，佇列中的項目或新產生的項目仍可能會出現。

請在兩分鐘內於相同的工作階段與範圍中使用 `--review <uuid>` 進行一次確認。啟動前驗證失敗會回報 `outcome: "not-started"`。若確認回應遺失，CLI 會以狀態碼 `1` 結束並回傳 `{ scope, outcome: "unknown", receiptCommand }`；此時請使用相同範圍搭配 `--receipt <uuid>` 進行檢查，切勿重複執行重設。

### `omnitron health-check [app]` {#omnitron-health-check-app}

檢查應用程式回報的健康狀態、宣告的就緒狀態（readiness）以及 HTTP/TCP 可用性。存活中的程序或 HTTP 200 回應無法覆寫失敗的應用程式檢查。若未指定應用程式名稱，則會涵蓋所有本機應用程式與已宣告的堆疊基礎設施。

使用 `omnitron --json health-check [app]` 可取得相同的結構化報告。當任何檢查結果為降級或不健康時，人類可讀模式與 JSON 模式皆會以狀態碼 `1` 結束；JSON 輸出會保留各項獨立檢查及其原因。

### `omnitron discover` {#omnitron-discover}

透過 `OmnitronDiscovery.scanAll` 掃描本機 Docker 容器與已註冊的 SSH 主機，以找出尚未納入註冊表追蹤的 Omnitron 受管程序與容器。在納管現有叢集（fleet）時相當實用。

## 擴展規模 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

調整執行中的 bootstrap 應用程式內某個已宣告程序集區的大小。必須指定程序名稱；傳統應用程式與單例（singleton）程序無法調整大小。數量必須為正的安全整數（positive safe integer）。固定集區接受從 1 到其設定的 `maxInstances`（若未設定最大值，則為宣告的大小）。自動集區會保留其宣告的初始大小作為最小值，並使用其設定的最大值；若未設定最大值，則為其初始大小的四倍。

這項變更僅影響執行時期的成員數量，直到重新啟動為止。它不會改寫應用程式設定；重新啟動後會恢復為宣告的大小，且自動擴展機制仍保持啟用。結果會回報所選集區的觀測數量。針對代理程式（agents），`omnitron --json scale <app> <count> --process <name>` 會回傳請求、觀測結果以及 `lifetime: "until-restart"`。若已派送的請求逾時或其結果未知，請在重試前先檢查該集區狀態。

Owner 必須宣告支援 `processPoolResize@1`。較舊版本的 owner 會拒絕此請求而不對應用程式進行任何變更。僅更新後端並不會為執行中的 owner 新增此能力。

## 診斷 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

一次掃描整個安裝環境，回報問題並附上識別問題的證據與修復指令。

它會直接讀取資料庫而非透過 daemon，因為即使結構描述（schema）已遺失的 daemon 仍能正常回應 RPC。

**檢查項目。** 每項發現的 `id` 都會以其所屬區域開頭，因此下表與輸出所使用的清單一致：

| 區域 | 檢查內容 |
| ---- | ---------------- |
| `daemon` | 是否回應、回應速度、近期是否重啟，以及是否正在彙總指標 |
| `app` | 受管理的應用程式及其子程序，以及它們宣告的連接埠與實際回應的連接埠 |
| `disk` | 執行個體檔案系統上的可用空間，以及 Linux RAID 或 NVMe 健康狀態。[檢視儲存體警示](./diagnostics.md#host-storage-health)。 |
| `infra` | 基礎架構容器、其原生探測新鮮度（`infra.health-probe`）、儲存空間／MinIO 容量餘裕與工作原則涵蓋範圍（`infra.minio-capacity`、`infra.storage-reserve`、`infra.storage-job`、`infra.volume-capacity`、`infra.volume-comparison`）、已發佈的連接埠，以及從堆疊分離的容器 |
| `db` | 可連線性、daemon 所需的資料表、待執行的遷移，以及 `public.logs` 與 `public.metrics_samples` 的資料表大小／膨脹情況（包含最舊資料列時間，以及預覽 `omnitron telemetry reset --scope <metrics\|logs> --dry-run` 的指引） |
| `build` | 原始碼比建置輸出更新、從未建置過的原始碼，以及 daemon 版本舊於其正在執行的建置版本 |
| `webapp` | 主控台是否正在提供服務，以及其代理伺服器是否能連線至 daemon |
| `logs` | 單一訊息佔據當日大部分錯誤；沒有單一訊息佔主導但出現大量重複；資料行被重複儲存兩次；操作被無限制重試 |
| `alerts` | 已啟用但運算式永遠無法觸發的警示規則 |
| `metrics` | 是否有任何 CPU 或記憶體讀數傳入 |
| `project` | 每個已註冊專案的設定，直接從檔案讀取而非向 daemon 查詢 |
| `auth` | 哪些 RPC 方法無需憑證即可回應，以及 daemon 是否可從此主機外部連線 |
| `doctor` | 檢查本身執行失敗的情況，確保不會無聲遺漏任何項目 |

| 選項 | 效果 |
| ------ | ------ |
| `--json` | 機器可讀的輸出（見下文） |
| `--volumes-only` | 依需求檢查已掛載的磁碟區（依 socket 指紋、裝置與檔案系統 ID 分組，並偵測 `capacityVaries`） |
| `--compare-volumes <file>` | 將目前的已掛載磁碟區觀測結果與已儲存的 `--volumes-only` JSON 快照進行比較 |
| `--storage-job <file>` | 針對 `OmnitronInfra.observeStorage()` 檢查本機 `StorageJobPolicy` JSON（`<= 128 KiB`、由呼叫端擁有、無連結／群組／全域寫入權限；與 `--compare-volumes` 互斥），且不保留空間或驗證寫入（`data.jobCoverage`、`writeVerified: false`，涵蓋不完整時會回報 `infra.storage-job`） |

當任何發現項目的嚴重性為 `error` 時，結束代碼為 `1`，因此可作為 CI 閘門使用。

**「找不到問題」的意義。** 無法執行的檢查會與已執行且未發現問題的檢查分開回報：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

無法連線的資料庫會連帶使五項檢查無法執行，而未回應的 daemon 則會使七項檢查無法執行。若沒有該區段，無聲遺漏的檢查與正常通過的結果在輸出上會完全相同，進而將維運人員引導至完全相反的判斷方向。

在 `--json` 輸出中，此區分以兩個欄位呈現：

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

`ok` 表示「未發現任何問題」；`complete` 表示「所有項目皆已檢查」。僅讀取 `ok` 的閘門無法區分健康的安裝環境與未經檢查的環境。

發現項目會帶有穩定的 `id` —— 例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 項目會列出該檢查原本會回報的 ID，若單一檢查可能回報多個項目，則會標示為 `prefix.*`。

`project.config-unloadable` 值得在實際遇到前先了解：daemon 遇到無法載入的設定時會拒絕啟動，而不是在沒有任何應用程式的情況下啟動，因此此發現項目所顯示的內容，正是您在該專案目錄執行 `omnitron up` 失敗時會看到的訊息。此檢查會直接讀取檔案而非向 daemon 查詢，因為 daemon 持有的是數小時前載入的設定，無法得知檔案之後是否已被編輯。

### `omnitron storage roots` {#omnitron-storage-roots}

預覽或儲存執行個體本機的檔案系統識別資訊（`device` + `inode`），用於選用的控制器儲存體批次保留（可透過 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 與 `OMNITRON_STORAGE_SCRATCH_ROOT` 植入初始值）：

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

加上 `--native` 可直接針對原生本機主機操作。在已設定虛擬根目錄的受管主要 daemon 上，這些根目錄也會啟用[控制器指標保留保護](./observability.md#virtual-host-reserve-protection)。請參閱[儲存體根目錄與批次保留](./infrastructure.md#storage-roots-and-batch-reservations)。

### `omnitron inspect <app>` {#omnitron-inspect-app}

對應用程式進行深入診斷 —— 包含公開的服務、記憶體分佈與待處理請求。

| 選項 | 效果 |
| ------ | ------ |
| `--graph` | 轉譯即時 DI 相依性圖表，而非記憶體／服務資訊 |
| `--format <mermaid\|dot\|json>` | 圖表格式（預設為 `mermaid`） |
| `--focus <token>` | 將圖表限制為單一權杖（token）及其閉包（closure） |
| `--direction <ancestors\|descendants\|both>` | 閉包方向（預設為 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

呼叫受管應用程式上的 RPC 方法：

```bash
omnitron exec api users findById u_42
```

參數若看起來像 JSON 則會以 JSON 解析，否則視為字串處理。

### `omnitron env <app>` {#omnitron-env-app}

顯示應用程式經解析後的環境變數（已合併專案、堆疊與個別應用程式覆寫設定），預設會遮罩機密值。支援 `--json`。

| 選項 | 效果 |
| --- | --- |
| `--reveal` | 以明文顯示機密值（僅限 `admin`；會呼叫 `OmnitronDaemon.revealEnv` 並在稽核軌跡中記錄一筆項目） |

## 遠端 daemon {#remote-daemons}

對本機與遠端節點使用相同的[角色與程序檢查](#check-a-running-node)。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 註冊遠端節點（預設連接埠 `9700`） |
| `omnitron remote remove <alias>` | 取消註冊 |
| `omnitron remote list` | 列出已註冊的遠端節點 |
| `omnitron remote status <alias\|uuid> [--health]` | 依別名或確切的已註冊節點 UUID 檢查執行中的角色、擁有者觀測結果與應用程式程序（傳入 `--health` 可一併取得包含有限失敗代碼的目前 daemon／應用程式健康狀態） |

## 機群操作 {#fleet-operations}

彙總所有遠端節點（以及本機 daemon）的資料。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron fleet status` | 整個機群的狀態 |
| `omnitron fleet health` | 整個機群的健康狀態 |
| `omnitron fleet metrics` | 整個機群的彙總指標 |
| `omnitron fleet list` | 列出機群成員及其心跳新鮮度與作用中的配置保留（placement-hold）修訂版本 |
| `omnitron fleet drain <member-id> [--apply]` | 預覽（預設）或套用確切端點的配置保留；執行中的程序會維持運作 |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | 當成員具備新鮮心跳（`<= 30s`）且修訂版本相符時，預覽或清除配置保留 |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | 預覽或清除離線成員的配置保留並將其標記為離線（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | 根據指定的請求與收據位元組，驗證先前發佈的本機靜態資產集區 |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | 在不停止工作負載的情況下，觀測直接 Linux 系統轉換與已儲存的復原開機預覽 |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | 驅動或檢查 Linux 系統轉換（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`observe-external`、`status`）；`observe-external` 需要來自主機已接受的 `runtime update status --journal` 收據摘要之 `--review <sha256>`，以調節未嘗試的 schema-5 計畫上獨立完成的直接安裝 |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | 在不啟動替代項目的情況下，透過經獨立驗證的操作者封存未確認的直接 Linux 準備作業 |
| `omnitron fleet rollout system-revalidate <review\|apply\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> --seal-review <sha256> --renewal-inbox <uuid> --renewal-manifest <sha256> --renewal-recipient <sha256> [--revalidation-review <sha256>]` | 透過獨立的續期操作者，檢閱、單次套用或觀測已封存且保留堆疊之啟動選項的單次續期 |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | 使用獨立安裝的檢查器完成或檢查尚未解決的被動接收器安裝 |
| `omnitron fleet rollout user-enrollment <file>` | 在建構 `userDeploymentPolicy` 之前，以唯讀方式檢查已登錄的 Linux 使用者管理員 |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | 放置或檢查經檢閱的 Linux 使用者管理員操作封存檔，但不予以啟用 |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | 觀測已註冊的 Linux 使用者管理員，並傳回計畫以供獨立核准 |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | 將經檢閱的使用者管理員計畫傳遞至其已註冊的接收者，但不予套用 |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | 執行一次（`execute`）或觀測（`observe`）完全相符的已核准使用者管理員指令 |

對於已註冊的 Linux 系統，請遵循[傳遞與轉換](./cluster.md#linux-system-delivery)。
對於應用程式資產，請參閱[閘道器暫存與發佈](./releases.md#prepare-gateway)。

## 叢集（領導者選舉） {#cluster-leader-election}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron cluster status` | 已確認的權限、原因、租約新鮮度、epoch 與接收者隔離操作。支援 `--json` |
| `omnitron cluster step-down` | 以管理員身分釋放目前的租約 |

叢集操作需要在 daemon 設定中啟用 `cluster.enabled: true`。

## 密鑰（靜態加密） {#secrets-encrypted-at-rest}

| 指令 | 效果 |
| ---- | ---- |
| `omnitron secret set <key>` | 使用隱藏的終端機輸入或 stdin 儲存密鑰 |
| `omnitron secret set <key> --stdin` | 用於自動化的明確 stdin 輸入 |
| `omnitron secret get <key>` | 讀取已解密的密鑰 |
| `omnitron secret list` | 列出所有金鑰（隱藏值） |
| `omnitron secret delete <key>` | 刪除密鑰 |
| `omnitron secret sync-probe-netrc <name> --key <key>` | 從單一保存庫 JSON 密鑰 `{ "user", "password" }` 以原子方式具現化或輪替 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（於 `0700` 目錄內權限為 `0600`），供[受限 JSON-RPC 健康檢查](./infrastructure.md#bounded-jsonrpc-probes)使用 |

`secret sync-probe-netrc` 會連線至已選取的使用中本機控制器、執行一次保存庫讀取、驗證 `<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）與可列印的 ASCII 憑證權杖（拒絕在 `user` 中出現 `"`、`#`、`\` 與 `:`）、透過權限為 `0700` 的 `.{name}.pending` 暫存目錄將並行寫入作業序列化、對檔案與父目錄執行 `fsync`，並以原子方式將 `health.netrc` 重新命名至目標位置。它會拒絕符號連結、硬連結、未受管理的檔案、錯誤的權限模式或 UID，以及大小超過 4096 位元組的檔案；中斷的寫入作業會留下 `.{name}.pending` 並阻擋後續新的同步作業，直到操作人員確認程序已結束並清除暫存區為止。請將父目錄以唯讀方式掛載至容器內，而不要直接綁定該檔案。

常駐程式（daemon）會在其 SQLite 狀態存放區中儲存加密封套（encrypted envelope）；先前的 `~/.omnitron/secrets.enc` 則作為舊版遷移來源。執行中的常駐程式擁有保存庫的寫入權。被拒絕的 RPC 寫入絕不會退回為直接修改其檔案。

省略值即可在終端機中以不回顯的方式輸入，或透過 stdin 從安全來源輸入。輸入大小限制為 64 KiB；結尾的一個 LF 或 CRLF 會被移除。空輸入以及位置參數與 `--stdin` 來源衝突的情況均會被拒絕。位置值仍維持相容，但會發出警告，因為 Shell 歷史紀錄與處理程序引數可能會將其暴露。`secret get` 會刻意印出該值；請僅在確實需要該輸出時使用。

請將參照保留在專案設定中，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。參照可限制哪個應用程式能接收該值。切勿將憑證放入原始碼檔案、前端套件或指令引數中。靜態加密並不能免除保護保存庫密碼片語、狀態備份與主機帳號的責任。

遠端部署會透過 Xec 的 SSH stdin 通道傳送已解析的設定與遷移環境，而非將憑證嵌入指令引數中。既有的部署租約（deployment lease）仍會對這些操作進行隔離防護。節點設定會具現化於私有檔案（0600）中，讓應用程式能獨立於控制器重新啟動；該主機的管理員可以讀取這些檔案。遷移輸出會使用共用的診斷遮罩器（diagnostic redactor），但應用程式本身仍必須避免印出密鑰值。失敗或中斷的遷移不會自動重試：請先檢查其帳本（ledger），再決定是否重新執行。

## 部署 {#deployment}

### 專案部署 — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` 會執行已註冊的單步驟部署管線（會依據 `OMNITRON_DEPLOYMENT_TARGET` 進行檢查——請參閱[驗證部署收據](./releases.md#deployment-target)），或執行原生、經審查的不可變版本替換：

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

你也可以透過 `omnitron stack start <project> <stack> --release <id>` 直接部署或回滾已建置的版本。回到先前的版本時，只需使用相同的審查工作流程並指定先前的 ID 即可。關於本機堆疊，請參閱[釘選本機堆疊](./releases.md#pin-a-local-stack)。

`omnitron deploy app` 與 `omnitron rollback` 屬於保留的拒絕指令：它們會以非零狀態碼結束且不會變更應用程式，因為它們先前的逐應用程式路徑既無法安裝指定的版本，也無法還原較早的產物。對應的 RPC 變更操作同樣會在修改資料庫或處理程序之前予以拒絕。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

建置應用程式產物而不進行傳送或啟動。若要建置包含原始碼提交、資訊清單與閘門的版本，請使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

顯示此機器上每個 Tor 容器的 Tor 隱藏服務 onion 位址，或縮小範圍至單一 `[project]` 與 `[stack]`。支援全域 `--json`。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## 基礎設施 {#infrastructure}

管理依據各應用程式之 `omnitronConfig.infrastructure` 所佈建的基礎設施容器（Postgres / Redis / MinIO / 自訂項目）。

| 指令 | 效果 |
| ---- | ---- |
| `omnitron infra up` | 佈建並啟動所有基礎設施服務 |
| `omnitron infra down` | 移除由目前獨立設定所擁有的容器並保留其磁碟區。舊版 `--volumes` 選項會被拒絕。 |
| `omnitron infra status [--stack <project>/<stack>]`（別名 `infra ps`） | 檢查此主機，或解析已註冊的堆疊並顯示其本機容器或遠端逐節點觀測結果。[讀取清冊](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 檢視單一或所有基礎設施服務的日誌 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 開啟本機堆疊的 PostgreSQL Shell 或執行一次 SQL。該指令會回傳用戶端的結束狀態碼。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 開啟本機堆疊的 Redis Shell，或在選取的資料庫中執行 Redis 指令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 搭配 `--stack` 時，透過已註冊的堆疊擁有者（`OmnitronProject`）審查（`--dry-run`）、執行（在使用 `--keep-infrastructure` 停止應用程式後，搭配 `--review` + `--request-id`）或檢查（`--status`）遷移；加上 `--release <id> --ledger <file>` 可搭配逐程式帳本執行已備妥的本機版本遷移。若在獨立生態系統中未使用 `--stack`，則會依相依順序執行工作區的 `pnpm run migrate` 指令碼。請參閱[資料庫遷移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用既有的磁碟區重建擁有的容器。 |

直接變更基礎設施需要獨立安裝。對於宣告具名堆疊的專案，請使用專案與堆疊生命週期來佈建或移除容器。已納入的節點必須透過叢集生命週期協定進行准入。直接容器操作會在移除前驗證擁有權並使用觀測到的 Docker ID。

## 管線（Xec 自動化） {#pipelines-xec-automation}

| 指令 | 效果 |
| ---- | ---- |
| `omnitron pipeline check <file>` | 離線驗證 JSON 定義及其相依圖 |
| `omnitron pipeline list` | 列出所有管線 |
| `omnitron pipeline show <id>` | 檢查單一定義及其目前修訂版 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 建立 JSON 定義，或在不覆寫並行編輯的情況下替換其經審查的修訂版 |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 持久化保存穩定的已審查請求但不立即執行 |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 認領並單次啟動已備妥的請求 |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 從經審查的檢查點繼續執行，而不重播已完成的工作 |
| `omnitron pipeline reconcile <runId>` | 檢查遠端啟動收據而不派發新工作 |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 讀取目前修訂版並提交執行 |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | 檢查步驟、嘗試次數、狀態、逐步驟 `· remote command <unconfirmed\|completed>` 結果、`cancelling`/`cancelled`/`interrupted` 執行作業上的遠端工作警告、保留的輸出以及選用的 Shell 收據驗證 |
| `omnitron pipeline cancel <runId>` | 請求取消並等待其所屬的執行作業（會發出警告要求在重試前驗證遠端工作；印出 `status` 並針對 `unconfirmed` 步驟發出警告；若 RPC 回覆遺失或失敗，則會讀取 `getRunStatus` 並輸出 `{ runId, outcome: 'unconfirmed', observedStatus }`，同時以結束碼 `1` 結束） |

所有管線 RPC 方法皆需要 `admin` 權限。參數屬於資料而非原始碼替換。失敗、已取消與已中斷的執行作業都會產生非零的狀態指令結束碼。關於定義、限制與復原行為，請參閱 [Xec 自動化](./automation.md)。

## 備份 {#backups}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron backup create [database]` | 備份單一資料庫，或在不指定引數時備份本機上每一個已佈建的堆疊資料庫 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 擷取單一儲存貯體目前的物件內容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 擷取單一堆疊的洋蔥身分識別 |
| `omnitron backup full` | 走訪此主機上的堆疊資料庫、已宣告的 MinIO 儲存貯體、Tor 金鑰與常駐程式狀態 |
| `omnitron backup list` | 列出備份及其 ID、堆疊、目標與儲存貯體 |
| `omnitron backup restore <id>` | 還原至記錄的來源 |
| `omnitron backup schedule <target> <cron>` | 排程單一資料庫、`all` 資料庫或一次 `full` 掃描 |
| `omnitron backup schedules` | 顯示已設定的排程、其最新結果與下次執行時間 |
| `omnitron backup unschedule <target>` | 移除排程 |

若要將單一本機資料庫從週期性的 `all` 或 `full` 掃描中省略，請在擁有該排程的常駐程式上設定[排程資料庫排除項目](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 會識別僅供手動備份的資料庫。其 JSON 輸出包含已載入的 `scheduledDatabaseExclusions` 以及每次掃描的 `excludedDatabases`。手動執行 `omnitron backup create catalog/dev/cache` 仍會擷取所選取的資料庫。

資源備份請使用明確的專案與堆疊。當應用程式寫入端停止時所保留的基礎設施仍可定址。常駐程式會驗證容器擁有權並使用其不可變 ID。封存索引會記錄專案、堆疊與儲存貯體；若來源不可用，還原作業會直接拒絕，而不會改選另一個堆疊。缺少來源中繼資料的舊版封存檔需要本機上恰好只有一個符合條件的目標。舊版物件封存檔則參照 `storage` 儲存貯體。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

建立與還原作業需要管理員權限。CLI 與 Console 用戶端共用 `OmnitronBackups` Netron 合約；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 掃描會獨立回報每一個目標，包括未宣告的儲存貯體清冊與失敗項目。它涵蓋接收端常駐程式上已佈建的資源；不會自動聯繫遠端常駐程式。MinIO 儲存貯體清冊來自該堆疊已宣告的 `buckets`。明確的成品擷取則可指定同一已佈建服務上的另一個儲存貯體。

物件內容會透過共用的備份管線以受限並行度進行串流傳輸。每項操作皆擁有私有的憑證目錄；憑證不會出現在主機指令引數中。只有在傳輸與封存驗證完成後，才會發佈快照。複製期間的清冊變更、不支援的物件名稱，以及在可攜式檔案系統上發生衝突的名稱，都會導致明確的失敗。

這些物件封存檔保留的是目前的位元組，而非 S3 版本歷史、原則、物件中繼資料或標籤。完整掃描並非跨服務的原子快照。當需要應用程式層級的一致性時，請先靜止寫入端。還原作業會覆寫已封存的鍵、保留其他鍵不變，且需要已存在的儲存貯體。若還原中斷，請在恢復寫入端之前先調解目的地狀態。

資料庫傾印會使用私有的暫存檔案，並為本機程序、壓縮、檔案寫入與發佈作業套用單一期限。每次傾印或還原的預設資料庫傳輸預算為 30 分鐘。請在每個常駐程式上進行設定，詳情請參閱[資料庫備份原則](./configuration.md#database-backup-policy)。目的地檔案是以獨佔方式建立；既有的檔案絕不會被覆寫。在確認發佈成功之前，會先同步檔案內容與所在目錄。若無法確認發佈或建立索引，則會保留完整的目的地檔案，並在錯誤訊息中指出該檔案及不確定性。請在重複執行該操作前，先檢查該路徑與備份索引。

只有在 SQLite 索引持久確認相同的身分識別與中繼資料後，才會移除歷史的 `.meta.json` 記錄。資料庫錯誤、衝突的記錄或檔案移除失敗，都會保留來源以便日後重試。這項機制是用於保護索引；它並不會驗證封存檔是否能還原其應用程式的資料。

失敗的請求、部分擷取以及空的擷取掃描，都會回傳非零的 CLI 結束狀態。還原與排程的異動需要明確的確認回應。讀取指令會區分遺漏的診斷資料與空白的索引，並且即使在沒有任何備份或排程時，仍會顯示未被涵蓋的堆疊。先前失敗的排程掃描在原本成功的狀態查詢中仍會保持為警告。

`omnitron backup schedules` 會在排程及其上次結果旁，回報有效的資料庫傳輸預算與 `databaseFreshness`（`source: 'postgres-index'`，將清冊中的本機 PostgreSQL 資料庫劃分為 `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed`，以及同樣包含於 `omnitron backup list` 中的 `unreachableStacks` 與 `inventoryIncomplete`）；`--json` 會回傳相同的診斷資料。預算逾時屬於操作失敗，絕不會視為成功的部分備份。PostgreSQL 還原會忽略個人的 `psql` 啟動檔案，並在遇到第一個 SQL 錯誤時停止。無論是 SQL 錯誤或逾時，都不會復原已經套用至目標的陳述式：還原並非單一交易。在決定是否再次還原或以其他方式復原之前，請讓寫入端保持停止狀態並檢查目的地。

本機 Docker 用戶端結束執行，並不代表其容器內的指令已經停止。管線會回報未解決的清理狀態，而不會宣稱已終止。資料庫預算適用於此常駐程式上的每次 PostgreSQL 傾印或還原；S3 傳輸與 Tor 封存則有各自獨立的限制。目前尚未實作個別資料庫的覆寫設定，以及經過驗證的容器內 exec 終止機制。

### 檢查與調解單一操作 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起提供。** 這些指令會公開既有的 `OmnitronBackups` 操作合約。它們使用與控制器相同的收據；沒有獨立的 CLI 工作登錄檔。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 會列出尚未完成的備份與還原嘗試。若指定完整的 UUID，則會讀取該次嘗試，包括其終止歷史。檢查屬於唯讀操作。取消與調解需要管理員權限，以及與檢查時完全相符的修訂版。過時的修訂版會直接失敗，而不會擷取較新的版本並重複該動作。

`reconcile` 會觀察同一筆執行作業；它絕不會重複傾印或還原。`cancel` 會要求擁有者停止該次嘗試，並等待其受限的確認回應。成功的調解可能會回報一筆**失敗**的備份：這表示已確認其執行已停止，而非代表已建立封存檔。未完成或未知的結果會回傳非零結束碼與 `BACKUP_OUTCOME_UNCONFIRMED`，並在 JSON 錯誤中附上完整的收據。未經審查的嘗試會保留其資源宣告。當建立作業未獲確認時，這兩個指令都不會升格不完整的封存檔或憑空捏造容器 ID。

在以 `982499fb` 建置的後端中，逾時的資料庫傳輸會帶有 `BACKUP_DEADLINE_EXCEEDED` 代碼。執行後續動作前請先讀取其 `state`。`failed` 收據確認執行已結束。`unknown` 收據則表示期限已過，且執行作業仍需要進行調解。操作 UUID 會將收據連結至包含傳輸階段與封存位元組數的常駐程式診斷資訊。在較早的建置版本中，當收據僅回報 `BACKUP_FAILED` 時，請查詢對應的排程掃描或常駐程式錯誤。

### 審查未知的備份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起提供。** 當執行器調解無法確定資料庫備份的結果時，管理員可以使用 `omnitron backup acknowledge` 來允許新的備份，而不必宣稱舊的備份已成功、失敗或停止：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

該指令會在原始收據中記錄已驗證的操作者、原因、時間戳記與已審查的修訂版。其狀態仍保持為 `unknown`；沒有完成證據或經過認證的封存檔。既有的封存檔與未解決的暫存檔案會保持完整。舊的操作 ID 無法再次執行。**新的**備份 ID 可以宣告該資料庫，但在原生調解確認舊的執行作業已停止或不存在之前，該資源上的還原與其他影響仍會維持封鎖狀態。當控制器仍擁有該次嘗試或正在準備執行時期交接時，將會拒絕審查。`backup operations` 會繼續顯示已審查的未知嘗試。

結束狀態為零僅確認該審查已提交。在回應中斷之後，請檢查原始收據，而不要以較新的修訂版重複相同的決定。取消與調解仍保留各自獨立的結果檢查。

對於早於此 RPC 的控制器，`--offline` 會使用相同的操作日誌。它需要所有受控服務皆已透過正常生命週期停止、已記錄擁有者的乾淨關閉與原生程序證據，以及支援備份審查的所選執行時期。此指令本身**不會**停止服務。採用此路徑前請先準備好維護時段與回復方案；在具備對應能力的控制器上，正常的線上指令並不需要停機。

一旦記錄了審查，執行時期選取、後端替換與復原作業都會拒絕無法保留其歷史與還原限制的控制器。即使應用程式發行版本或執行擁有者退回至先前版本，回復作業仍必須保留相容的後端。這是一項准入決定，而非修復遺漏的執行收據。

排程在常駐程式重新啟動後仍會持續保留；常駐程式停機期間排程不會執行。進行中的擷取、還原與排程保留會阻擋後端交接。準備階段會暫停排程准入，而中止的交接則會重新啟用已保存的排程。

Omnitron 0.4.9 亦會對明確的 `OmnitronBackups.deleteBackup` 操作進行圍籬保護。封存檔移除屬於非同步作業，因此大型檔案刪除不會阻斷 RPC 或心跳訊號。單一封存檔的還原與刪除會序列化執行；彼此獨立的封存檔則維持獨立。只有在檔案與索引項目皆已移除後，才會確認刪除成功。若發生失敗，請在重試前先檢查回報的 ID：檔案可能已經消失，而索引仍保留著未完成的清理狀態。列出清單絕不會隱含完成該刪除作業。

## Kubernetes {#kubernetes}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 擴縮 Deployment |

## 節點（基礎設施機器） {#nodes-infrastructure-machines}

註冊實體／虛擬機器，以用於叢集（fleet）維運與遠端部署。與 `remote daemons` 不同，節點是指可能運行、也可能未運行背景服務的 SSH 目標主機。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron node list`（別名 `ls`） | 已註冊的節點及最後觀測到的連線狀態。`--json` 會在 `data.nodes` 中回傳完整 ID。 |
| `omnitron node add ...` | 註冊節點（旗標請見下方） |
| `omnitron node update <id> ...` | 更新節點 |
| `omnitron node remove <id>`（別名 `rm`） | 移除節點 |
| `omnitron node check [id]` | 連線檢查（若省略則檢查所有節點） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 金鑰 |
| `omnitron node reconcile <node>` | 檢查歷史未驗證指標；僅限管理員使用 |
| `omnitron node alert-drill <node> [--reconnect]` | 從一個已納管的工作節點佇列並驗證[已標記的測試事件](./observability.md#alert-drill)。需要管理員權限。 |

使用 `omnitron --json node list` 進行叢集自動化作業。每個節點都包含其完整 ID、端點、執行時期、標籤與最新狀態。若狀態為 null，表示控制器尚未有觀測紀錄。相同的指令也適用於較舊版本的控制器。

解讀原始節點檢查結果的瀏覽器與 CLI 工具，可以從 `@omnitron-dev/omnitron/node-check` 匯入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck` / `OmnitronFinding` 型別。它會將每筆觀測結果分類為 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，確保 SSH 逾時或格式錯誤的輸出絕對不會被誤判為 `not-installed` 或 `not-running`。

針對 SSH 金鑰驗證，節點註冊表會保存檔案參照或經加密的私鑰。讀取或編輯節點時，內嵌金鑰會顯示 **Keep stored key**。變更節點的主機、連接埠或 SSH 帳號時，必須明確選擇憑證。既有的內嵌金鑰會在啟動期間移轉至保存庫（vault）。若保存庫無法使用，系統會保留原始憑證以便復原，並由控制器回報待處理的移轉項目。

除非提供 `--restore`，否則 `node reconcile` 為唯讀操作。它會使用原始時間戳記、數值與正規化標籤，將保留的來源取樣與 PostgreSQL 進行比對。相符的取樣會被重複使用；遺失的取樣則會透過 Titan 的持久儲存交易進行還原。來源端只有在該筆交易提交後才會接受證明。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 預設為 `1`，接受 `1..2000`；每一頁最多包含 256 筆項目與 2 MiB。JSON 輸出包含計數、未解析的來源資料列與一個 `continuation` 物件。請使用 `--after`、`--through` 與 `--epoch` 來接續其 `after`、`through` 與 `epoch`。在確認失敗後，請重試相同的游標。重複執行已完成的修復不會產生新的取樣。

來源端必須支援對帳協定。沒有未驗證項目的較舊節點會回應為無操作（no-op）。針對存在資料缺口的較舊節點，請準備相容的更新或經審核的維護工作程式；此指令不會在背景悄悄執行 SSH 程式碼。請參閱[歷史對帳](./cluster.md#reconcile-historical-metric-receipts)。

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

使用 `--ssh-secret-stdin` 時，互動式終端機會顯示遮罩提示：按 **Enter** 提交密碼或金鑰密碼片語，按 **Ctrl+C** 則取消而不變更節點。透過管線讀取時會讀取至 EOF；系統會移除結尾的一個 LF/CRLF，同時保留空白字元。輸入上限為 64 KiB。密鑰絕不會作為命令列引數傳遞。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

在執行 `node update` 時，除非 `--ssh-auth` 明確變更驗證方式，否則密鑰會套用至該節點已註冊的驗證方式。因此，既有的金鑰驗證節點可直接接收金鑰密碼片語，無需重複指定 `--ssh-auth key`。

## Webapp（主控台 UI） {#webapp-console-ui}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron webapp build` | 建置 React + Vite 套件組合 |
| `omnitron webapp start [-f]` | 啟動 Console 並啟用自動啟動；`-f, --force` 會明確取代此執行個體所擁有的容器 |
| `omnitron webapp stop` | 停止此執行個體的 Console 並停用自動啟動 |
| `omnitron webapp status` | 讀取容器狀態與發布的位址 |
| `omnitron webapp open` | 開啟 Console，必要時會暫時啟動它而不變更自動啟動設定 |

Omnitron 0.4.13 為 CLI 與背景服務提供了單一的 Console 生命週期。啟動時會使用提供服務之背景服務的本機管理員 Socket 及其設定的連接埠與發布原則。狀態查詢與停止操作會獨立檢查 Docker，因此即使後端發生故障，也不會妨礙停止其 Console。進行中的已審核執行時期更新會保留 Console 變更，直到其收據進入終止狀態為止。這些本機生命週期操作皆使用原生的 macOS/Linux 鎖定機制。

這五個指令皆支援全域 `--json`。建置輸出包含 `distPath` 與 `durationMs`；建置工具的子行程輸出會被擷取。啟動會回報觀測到的 `running`、`healthy`、`port`、`url` 與 `autoStart`；停止則會回報 `stopped` 與 `autoStart`。若 `autoStart` 為 null，表示沒有可更新的已儲存背景服務設定。開啟會等待系統瀏覽器啟動器，並回報 `browserOpened` 以及是否先啟動了 Console。

生命週期錯誤會區分 `outcome: "not-started"`（例如背景服務不存在）、`"unknown"`（容器操作失敗且可能已造成部分變更）以及 `"applied"`（Console 操作已完成，但後續步驟（例如開啟系統瀏覽器）失敗）。已套用的結果並非回復。重試前請先檢查 `omnitron --json webapp status`。


## 知識庫（MCP） {#knowledge-base-mcp}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron kb mcp` | 為 AI 助理啟動 MCP stdio 伺服器 |
| `omnitron kb index [--full]` | 重新為知識庫建立索引（在 `v0.4.49` 中解析器接受 `--watch`，但只會執行單次重建索引並結束） |
| `omnitron kb status` | 知識庫索引健康狀態與統計資訊 |
| `omnitron kb query <question>` | 對知識庫測試查詢 |

## 結束代碼 {#exit-codes}

| 代碼 | 含義 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般失敗（背景服務無法連線、授權／RPC 錯誤、設定錯誤、未通過的閘道檢查或阻礙項目） |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`、`migrate verify` 校驗碼不符、`cluster status` 上的 `OmnitronCluster` 無法使用，或 `stack diagnose`／`release status` 證據不完整 |
| `130` | 由 `Ctrl+C`（`SIGINT`）中斷 |

搭配 `--json` 輸出，這已足以驅動任何 CI 或代理程式管線。

## 提示 {#tips}

- **`omnitron --json status | jq ...`** — 透過管線傳送至 jq，進行任何可編寫腳本的檢查。
- **`omnitron logs my-app -f --grep error`** — 針對熱門模式縮小即時追蹤範圍。
- **`omnitron exec my-app users findById '"u_42"'`** — 請注意引數須使用加上引號的 JSON 字串。
- **執行 `up` 前先執行 `omnitron status`** — 檢查已在運行的項目可避免意外重複啟動。
- **在代理程式工作流程中使用 `omnitron --json`** — 切勿剖析帶有樣式的輸出；其格式並不穩定。

## 發行版本 {#releases}

`omnitron release` 會從專案與執行時期提交建置並驗證構件。呼叫 `omnitron release build <project> --issuer <node> --run-id <id>` 時，系統會在解析測試基準線之前先驗證 `--run-id`（無效或空白的 ID 會立即失敗，回傳 `outcome: 'not-started'` 與結束代碼 `1`）。有關建置、證明、構件儲存庫傳輸與保留指令，請參閱[發行版本與驗證](./releases.md)。

使用 `omnitron release status <project>` 來查看目前的堆疊狀態、節點可連線性與應用程式數量，以及其最後記錄的部署資訊。`--json` 會攜帶相同的證據。結束代碼 `2` 表示回應不完整，包括未回報的目前發行版本身分；不應將其視為「尚未部署任何項目」。`release list` 與 `show` 描述的是控制器構件與稽核歷史記錄，並不代表這些構件目前正在運行。

`omnitron release status <project> --inspect-installed` 會對每個堆疊保留的封存檔、啟動引導與回報的框架建置版本進行明確的唯讀檢查。它不會重新啟動應用程式或變更其啟動證據。封存檔 SHA-256 與位元組數會識別每個相符的目錄發行版本；任何修改、模糊比對與無法使用的節點後端皆會保持可見。JSON 會將這些結果保存在 `installed` 中，與已驗證的啟動收據及稽核歷史記錄分開存放。相符的啟動引導僅屬於部分檢查，不能證明所有已安裝或已載入的程式碼皆相符。此操作可供檢視者使用，並受節點、封存檔與時間限制約束。

## 其他維運指令 {#additional-operational-commands}

| 指令 | 行為與重要選項 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在遠端堆疊上執行專案的帳號工具。`--username` 會建立帳號並將產生的密碼儲存至保存庫；`--show` 與 `--census` 用於檢視帳號。`--remove` 需要提供帳號 ID。專案會自行提供其角色模型與工具實作。 |
| `omnitron stack maintenance <project> <stack> [action]` | 預設直接查詢閘道維護鎖定（在不讀取容器環境變數的情況下區分傳輸、資料通道、指令與 JSON 錯誤）。`on --minutes 15` 設定有時限的鎖定，而 `off` 則解除鎖定（將已停止的閘道與失敗的容器檢查分開處理）。搭配 `--json` 傳入 `--user-hold <hex>`（禁止使用 `--minutes`，且嚴格鎖定至堆疊所選定的遠端發行版本與已註冊的接收端），可執行經過審查的使用者配對維護動作 `review`、`hold`、`verify` 與 `release`。 |
| `omnitron remote restart <alias> <app>` | 在已註冊的遠端常駐程式上重新啟動指定的應用程式。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器帳號下納管已封存的 Linux 建置版本。相同的匯入會重複使用不可變的目錄項目。 |
| `omnitron fleet rollout builds` | 列出目錄中的提交（commit）、架構、Node 版本與摘要（digest）。支援 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 儲存批次並開始資格驗證。`--stage` 會分發相符的目錄建置版本。`--apply` 會在所有節點通過資格驗證後提交計畫。`--wait` 會追蹤資格驗證或啟用進度。使用 `--request-id <uuid>` 進行冪等提交。 |
| `omnitron fleet rollout apply <id>` | 依計畫順序啟動已審查的受管後端更新。 |
| `omnitron fleet rollout status [id]` | 讀取已儲存的計畫（包含 `Selection revision at preflight <N>` / `preflightSelectionRevision`）以及每台伺服器的結果。使用 `--wait` 以持續追蹤。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 根據目前的節點佐證檢查不確定的結果（針對較新的已封存提交進行對帳協調時，請使用 `--superseded-by`）。 |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|system-revalidate\|inspect-stage-fence\|recover-stage-fence` | 已註冊 Linux 系統交付、接收端納管／完成、準備封存、單次啟動選擇重新驗證以及被動暫存圍籬（stage-fence）復原指令。請參閱 [Linux 系統交付](./cluster.md#linux-system-delivery)。 |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Linux 使用者管理員唯讀註冊、配對交付、計畫繫結與單次常駐交接指令。請參閱 [Linux 系統交付](./cluster.md#linux-system-delivery)。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | 在遠端節點或本機（`--local`）跨發行版本保留不可變的靜態資源池。請參閱 [不可變靜態資源池](./releases.md#immutable-static-asset-pools)。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | 用於對舊版基礎設施繫結進行雙向 Ed25519 + X25519 核准的本機 Unix-socket 託管工作流程。請參閱 [保留的基礎設施繫結](./infrastructure.md#retained-infrastructure-bindings)。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | 檢查本機已安裝的 Agent Studio 提供者 CLI 與配接器就緒狀態。 |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | 將本機訂閱配接器連線至專案工作區或規劃室。請參閱 [Agent Studio](./studio.md)。 |
| `omnitron fleet upgrade [nodes...]` | 在已註冊的節點上建置並安裝 Omnitron。請先使用 `--dry-run`；`--keep` 可控制保留的版本數量。若工作樹有未提交的變更，則需要使用 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 產生保存庫機密但不輸出其值。`--bytes` 接受 16–1024，預設為 32；`--encoding` 接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在保存庫金鑰之間複製值但不輸出其內容。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 產生配對的 RPC 密碼與 bitcoind 驗證值。需要 `--user-key` 與 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 在不變更遠端主機服務的情況下進行檢查。可選且可重複指定的選取器：`--unit`、`--path`、`--snap`、`--config`。系統會拒絕存取憑證組態金鑰。 |
| `omnitron audit` | 由新到舊列出控制平面變更。可使用 `--action`、`--resource`、`--actor` 與 `--before` 進行篩選。使用 `--before-id <entry-id>` 繼續讀取下一頁；請勿同時混用這兩個游標選項。`--limit` 接受 1–500，預設為 50。 |

帳號清理模式屬於專案工具的範疇：`--leftovers` 會執行清查、`--leftovers rehearse` 會在已回滾的交易中預覽移除結果，而 `--leftovers apply` 則會請求提交移除。套用清理前，請先檢視清查結果與專案政策。

機群計畫收據會公開每個目標的 `backupOperations`。在套用計畫之前，CLI 與 Console 會顯示其 ID、修訂版本與資源。已完成的封存檔仍可存取。已結束的嘗試不需取消；已變更或新的進行中嘗試則需要重新審查。自動回滾沒有權限取消在規劃之後才啟動的備份。

## 機群復原與主機 Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 會要求選定的節點根據其收據復原套件組（bundle）啟用狀態。請使用由相關操作產生的收據；復原並非全新發行，也不是用來部署任意檔案的指令。

`omnitron infra ingress` 獨立於應用程式堆疊管理主機擁有的 Ingress。由資訊清單驅動的操作會使用 `expectedGeneration` 進行比較並交換（compare-and-swap）檢查，因此過時的計畫無法覆寫較新的擁有者狀態：

- `omnitron --json infra ingress configure <host.json>` — 一次性不可變主機代理設定
- `omnitron --json infra ingress status` — 讀取已設定與觀察到的世代、`ownerRevisions` 與 `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — 唯讀納管檢查（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不可變暫存搭配實際 `nginx -t`（`nativeConfigValidated: true`，並回傳 `ownerRevision`）
- `omnitron --json infra ingress apply <manifest.json>` — 不可分割（atomic）符號連結發布搭配迴路（loopback）確認（支援 `preparedOwnerRevision` 與初始舊版 `takeover`）
- `omnitron --json infra ingress remove <manifest.json>` — 移除單一 `(project, stack, app)` 擁有者
- `omnitron --json infra ingress restore <manifest.json>` — 使用 `fromGeneration`、`expectedGeneration` 與 `expectedOwnerRevision` 回滾單一擁有者
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 在其他租戶加入前，回滾初始序號 1 的舊版來源交接
- `omnitron --json infra ingress recover` — 協調中斷的發布或接管日誌

有關資訊清單結構描述與接管先決條件，請參閱 [主機擁有的公開 Ingress](./infrastructure.md#host-owned-public-ingress)。

若要進行受控的維護時段，請保留擁有者的網域、TLS 與保留連接埠，並為每個路由的位置使用 `[{ "path": "/", "deny": 503 }]`。在變更其服務或靜態掛載前，請先進行驗證並套用。HTTPS 會回傳 `503`、`Retry-After: 60` 與 `Cache-Control: no-store`；其他擁有者仍會保留其路由。請保留先前的世代與維護擁有者修訂版本，以供 `infra ingress restore` 使用。僅在私有就緒檢查通過後才開放流量。還原 Ingress 只會變更路由，不會影響應用程式程序或資料。維護狀態會在常駐程式重新啟動後持續保留，直到明確執行發布或還原為止。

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

有關密碼輸入、帳號分頁與不可分割的角色變更，請參閱 [Console 存取](./access.md)。有關獨立驗證的主機憑證釘選（host pin）、工作階段擁有權與 `Ctrl+]` 中斷連線，請參閱 [SSH 工作區](./terminal.md)。

| 指令 | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在離線啟用主機上簽署已審查的註冊。提供 `--key-file` 與 `--output` 以寫入公開已簽署的註冊檔。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 來自執行中常駐程式的有效 RPC 權限 |
| `omnitron access users` | 安全的帳號目錄，附帶接續游標 |
| `omnitron access create` | 建立帳號，透過隱藏提示或 stdin 讀取密碼 |
| `omnitron access role` | 比較並交換（compare-and-swap）角色變更與工作階段撤銷 |
| `omnitron access revoke` | 撤銷帳號的工作階段 |
| `omnitron node ssh-key` | 檢查或明確信任主機指紋 |
| `omnitron node ssh` | 透過 Xec 的互動式 Shell |
| `omnitron terminal list` | 列出此呼叫端擁有的工作階段 |
| `omnitron terminal close` | 關閉擁有的終端機 |

## 檔案工作區 {#file-workspace}

`omnitron files` 共用經稽核的 Console 檔案服務。指令包含 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 與 `upload-abort`。所有指令均支援 `--json`；經檢查的變更操作會使用觀察到的 `--version`。針對單一目錄，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 可明確選擇封存檔或還原的資料夾；`archive-formats --node <source> --to-node <destination>` 則會探測節點配對。有關旗標、範例、擁有權、限制與復原，請參閱 [檔案工作區](./files.md)。

堆疊停止／狀態 JSON 包含一個具持久性的 `stopOperation`，其中附帶每個節點的確認狀態。遺失的回覆會視為未確認，且在每個必要節點皆確認停止前，CLI 會以失敗狀態結束。有關重試、現有配置繫結與升級先決條件，請參閱 [已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md) — 說明每個元件的功能
- [常駐程式](./daemon.md) — 說明 `up` / `down` 實際執行的操作
- [服務參考](./services-reference.md) — 每個 CLI 指令所針對的 RPC 介面
- [Console](./console.md) — 對應的圖形化使用者介面
