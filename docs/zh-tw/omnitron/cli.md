---
sidebar_position: 3
id: "zh-tw/omnitron/cli"
slug: "/zh-tw/docs/omnitron/cli"
title: "CLI 參考"
description: "依任務查詢命令、檢視審查所授權的範圍，並找到對應的維運指南。"
locale: "zh-tw"
canonicalId: "omnitron/cli"
canonicalSha256: "4b96cc98377b8b22"
---

# CLI 參考 {#cli-reference}

`omnitron <command>` 是單一執行檔。管理命令會透過 `~/.omnitron/daemon.sock` 使用 Netron RPC。本機建置、設定與遷移命令則在 CLI 處理程序中執行；應用程式遷移可在沒有執行中常駐程式的情況下執行。

請使用 `omnitron <group> <command> --help` 檢查您安裝環境中的選項。本頁面依據 [API 索引中的原始碼修訂版本](../reference/api-index.mdx) 撰寫。部分命令可能需要比已發佈套件更新的控制器。

## 檢查執行中的節點 {#check-a-running-node}

先從唯讀檢查開始。請將 `edge` 替換為清單中的名稱。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 您想了解什麼 | 該看哪裡 |
| --- | --- |
| 是哪份程式碼發出請求的？ | CLI 版本屬於執行命令的機器，即使是遠端請求也一樣。 |
| 整個節點是否都已更新？ | 比較每個後端、擁有者與守護者列中的套件與 Git 提交紀錄。後端交接可能會讓其他角色停留在較早的建置版本。 |
| 觀測結果是否為最新？ | 在解讀處理程序狀態之前，請先檢查 **Owner RPC**、觀測經過時間與擁有者世代（owner epoch）。 |
| 為什麼執行中的應用程式沒有 PID？ | 一個群組可能包含多個處理程序。展開您的終端機並閱讀縮排的處理程序列，查看其名稱、狀態與 PID。破折號表示該列未提供 PID。 |
| 應用程式是否已準備好提供請求服務？ | 使用 `omnitron stack status <project> <stack>` 確認健康狀態與發佈版本。處於線上狀態的處理程序仍可能正在等待相依項目。 |

較舊的對等節點可能會省略版本或子處理程序。請將 `not reported` 視為缺少證據。若用於自動化流程，請請求 `omnitron --json remote status edge`，並檢查回傳的角色與應用程式世代。

## 檢查單一 Stack {#inspect-one-stack}

選擇一個問題並輸入來自 `omnitron stack list` 的名稱。此建構器僅會格式化唯讀命令，名稱會保留在您的瀏覽器中。請自行針對目標控制器執行產生的命令。

<StackInspection hydrate="visible" locale="zh-tw" />

舉例來說，可以先取得一份快照，接著等待同一個處理程序的兩次健康觀測結果。請將 `reports` 與 `dev` 改為您的專案與 stack。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**為什麼要等待兩次？** 在兩次觀測之間，可能有替換處理程序上線。CLI 會檢查每個處理程序的世代、PID 與重新啟動次數，以及發佈版本、啟動與基礎設施證據。身分一旦變更，就會重新開始一對觀測。逾時則會讓 stack 保持原狀。

如果缺少先決條件，請在決定啟動之前先[檢查計畫中的變更](#stack-management)。若是遠端傳輸，請將該操作與[部署紀錄](#trace-a-deployment)進行比對。您也可以[在 Console 中檢查相同範圍](./console.md#workspace-and-stack-scope)。

## 全域選項 {#global-options}

| 選項 / 環境變數                           | 效果                                                   |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | 機器可讀的 JSON；停用旋轉動畫與樣式                    |
| `--version`                               | 輸出 CLI 版本                                          |
| `--help`                                  | 個別命令的說明                                         |

支援 `--json` 的命令會在 stdout 上回傳單一 `{ "ok": true, "data": ... }` 結果；錯誤則在 stderr 上使用 `{ "ok": false, "error": ... }`。機器輸出是一項明確的動作契約。不支援的命令會**在載入或執行其動作之前**拒絕該旗標，並以結束碼 `2`、錯誤碼 `JSON_OUTPUT_UNSUPPORTED` 與 `outcome: "not-started"` 結束；它們不會先執行操作才抱怨輸出格式。這同樣適用於 `OMNITRON_OUTPUT=json`、巢狀命令與別名。

已宣告支援 JSON 的命令若在沒有結果的情況下返回，會回報 `JSON_OUTPUT_CONTRACT_VIOLATION` 與 `outcome: "unknown"`。其操作可能已完成：請在重試前先檢查狀態。有限命令會在結束前驗證其輸出並清空 stdout 與 stderr，因此大型日誌匯出在透過管線（pipe）傳遞給其他處理程序時仍會保持完整。請同時檢查 JSON 結果與結束狀態。

## 命令索引 {#command-index}

| 群組 | 命令 |
| ----- | -------- |
| **常駐程式生命週期** | `up`, `down`, `ping`, `kill` |
| **後端安裝與替換** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **控制器建置** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **發佈准許** | `stack check-release <project> <stack> <id>` |
| **開發 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **專案** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **拓撲** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **應用程式生命週期** | `start`, `stop`, `restart`, `reload` |
| **資訊** | `list`（別名 `ls`）, `status`, `config`, `init` |
| **監控** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **擴縮** | `scale` |
| **診斷** | `doctor`, `inspect`, `exec`, `env` |
| **資料庫結構描述** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **遠端** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **機群** | `fleet status`, `fleet health`, `fleet metrics`, [Linux 系統傳遞](./cluster.md#linux-system-delivery), [閘道器暫存](./releases.md#prepare-gateway) |
| **叢集** | `cluster status`, `cluster step-down` |
| **密鑰** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **部署** | `deploy app`, `deploy build`, `rollback` |
| **基礎設施** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **管線** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **備份** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **節點** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **存取權限** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Web 應用程式** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知識庫** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓撲工作區 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 會在不啟動應用程式的情況下，明確擷取私有 SQLite 中的啟動相依性宣告。它需要管理員權限，會使用受限的獨立讀取處理程序，並在保留上一次成功的中繼資料同時回傳各應用程式的失敗資訊。檢視者仍可讀取圖表。請在應用程式或相依項目重新建置後執行重新整理；使用 `project topology` 或 `topology show` 檢查來源／擷取時間與涵蓋範圍警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 可讀取獨立擁有之本機 stack 所準備候選版本的宣告。管理員可以在先前的發佈版本仍在執行時進行擷取。請參閱[本機發佈準備](./releases.md#pin-a-local-stack)。

`omnitron topology show <project> <stack>` 會讀取已設定、預期與實際觀測到的配置。`export` 會寫出可攜式 JSON；`draft <project> <stack> <file>` 會儲存受修訂版本保護的草稿；`plan` 會驗證草稿；`apply <project> <stack> <plan-id>` 則會接受該目標。接受變更不會修改可執行設定或執行遷移。請參閱[拓撲審查、權限與限制](./topology.md)。

## 資料庫遷移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 預設使用 `omnitron.migrations.ts`。`--config` 用於選擇設定檔；`--daemon` 明確選擇常駐程式資料庫。`up --dry-run` 會預覽變更，`up --to NAME` 會選擇前綴，而 `down --steps N` 則會回溯後綴。當完整性未知或不相符時，`verify` 會以結束碼 2 結束。直接執行 `up` 與 `down` 需要獨立安裝環境。對於叢集式控制器的結構描述變更，請使用經過審查的後端結構描述工作流程。請參閱[遷移設定與復原](./migrations.md)。

## 後端替換 {#backend-replacement}

`backend status --json` 會回報執行中的背景服務（daemon）是否支援常駐執行。`backend upgrade <sealed-dist> --check` 會驗證候選成品與回滾成品。若未加上 `--check`，該指令僅會替換常駐模式的後端。`backend abort <checkpoint>` 會在舊版退役前取消準備作業；`backend recover <checkpoint>` 會拒絕搶佔無關的執行中後端，但當啟動選擇發佈作業遭到中斷時，它可以協調並接續已驗證的後繼版本。當公開後端 API 無法使用時，可傳入 `--check`（`omnitron --json backend recover <checkpoint> --check`）對中斷的啟用作業執行唯讀檢查；`--check` 絕不會授予控制權、寫入收據或啟動後端。對於受管理的 macOS 使用者安裝，若其還原的已準備來源已發佈就緒憑證，隨後卻在 `unconfirmed` 保留狀態下結束執行，請執行 `omnitron --json backend recover --certified-source --check` 來檢查已認證記錄，並執行 `omnitron --json backend recover --certified-source --review <sha256>` 以授權相同版本的延續執行，且不可將其與檢查點引數或其他復原旗標合併使用。同時傳入 `--review` 與位置參數檢查點將會被拒絕，以避免檢查作業意外執行復原。

`omnitron backend install <sealed-runtime>` 會將已驗證的發行版本複製到永久儲存空間，但不進行啟用。`omnitron backend installation --json` 會回報其啟動選擇與未完成的啟用作業。`omnitron backend select <sha256>` 僅能在後端與執行擁有者皆停止時選擇已安裝的發行版本。執行中的安裝應使用 `backend upgrade`；它會在就緒後提交選擇並保留回滾版本。穩定的啟動器位於 `$OMNITRON_HOME/runtime/bin/omnitron`。

啟動器會跟隨所選的 CLI，同時保留獨立的管理啟動程式（bootstrap）以供復原使用。如果先前的更新導致啟動器停留在較舊的版本，請使用目前的 CLI 執行 `omnitron backend launcher --json`。此指令會驗證已選取的已安裝執行時期，並在安裝鎖定下以不可分割（atomic）的方式重新整理啟動器。它不會選擇不同的後端，也不會重新啟動服務或應用程式，且會拒絕處理未完成的啟用作業。一般的說明與版本查詢呼叫會直接讀取私密選擇項目，而不會重複執行完整的後端成品准入檢查；後端啟動與轉換仍會驗證完整的密封執行時期。

在排程重新啟動擁有者之前，請先安裝候選版本，然後針對該執行個體執行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check
```

結果會識別目前與擬議的發行版本以及遷移範圍。您可以在應用程式線上運作時執行此檢查。在後端與擁有者停止後，選擇作業會在安裝鎖定下重複執行這些檢查。停用叢集協調的獨立受監督工作者，會比較兩個發行版本中完整的 SQLite 遷移登錄檔。控制器、已註冊的工作者，以及沒有經證實受管角色的安裝，則會同時比較兩個登錄檔。若工作者遷移有所變更，就需要進行額外的資料轉換。冷選擇檢查成功並不代表與即時執行中的擁有者相容；請使用 `backend upgrade --check` 來進行該項判斷。

熱後端審查需要控制器與守護程式（guardian）皆具備 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 會回報受審查的控制器、組態摘要以及確切的備份嘗試記錄。套用作業僅能透過其日誌修訂版來取消這些自身擁有的嘗試。候選版本在舊版退役前仍會驗證已凍結的檢查點；審查不會發佈復原憑證。未知的結果與新的備份嘗試會阻擋轉換。獨立的升級指令會在該指令中進行全新的准入審查；單獨的 `--check` 僅為檢查，並非永久性的核准。Fleet 與 local-sync 計畫則會在多次呼叫之間保留其已審查的授權。

對於支援的獨立服務，`omnitron backend guardian prepare <sealed-runtime>` 會記錄一份私密轉換計畫。`omnitron backend guardian apply <plan>` 會套用或恢復該計畫，同時保留執行擁有者與應用程式處理程序。現有的後端發行版本會在更新後的守護程式下還原。

`omnitron backend schema prepare <sealed-runtime>` 會讀取主資料庫，並為明確審查過的相容新增項目儲存一份計畫。`omnitron backend schema apply <plan>` 會在共用的遷移鎖定下套用或恢復該計畫。在回滾之後，`prepare <sealed-runtime> --from-plan <applied-plan>` 會將同一份已套用的擴充計畫繫結到修正後的候選版本，並檢查原始執行時期與確切的資料庫歷史記錄。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 在這兩個密封發行版本之間進行升級或回滾時，必須指定該份確切的已套用計畫。舊版橋接、變更的定義、外部資料庫與本機節點結構描述（schema）轉換都會遭到拒絕。

**自 Omnitron 0.4.13 起：**在主資料庫擴充已套用之後，`backend select <installed-sha256> --schema-plan <applied-plan>` 允許進行冷選擇。它會檢查私密發佈的收據、原始密封發行版本、實際資料庫以及完整的遷移歷史記錄。後續的候選版本必須具備與該計畫目標完全相同的主資料庫與節點遷移樹。此指令僅會檢查資料庫，既不會套用遷移，也不會核准新的擴充。實際進行選擇時，仍需確保後端與擁有者已停止。`--check` 同時也會執行一般的基礎設施審查，並可能在有其他操作尚未解決時拒絕執行。

請使用候選版本的 CLI 執行 `backend upgrade --check`。它會在清空負載或委派作業前檢查擁有者宣告的生命週期合約；不相容的擁有者需要進行有計畫的擁有者轉換。當後端回報相關資訊時，`backend status --json` 會包含 `execution.ownerCapabilities`。

### 在執行擁有者當機後復原 {#recover-after-an-execution-owner-crash}

執行擁有者異常結束時，可能會讓應用程式處理程序繼續處於執行狀態。新的擁有者無法接管這些處理程序的原生控制代碼，而且一般啟動程序會拒絕相同開機工作階段中的異常結束收據。在停止仍存活的應用程式之前，請先保留當機證據，並準備節點專屬的清空負載與回滾作業。

在採用 launchd 的 macOS 或採用 systemd 系統服務的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 會密封一份私密復原計畫。請以逗號分隔的清單提供所有已記錄的當機前應用程式、工作者與子代處理程序 PID，包含非 Node 處理程序。此計畫會繫結處理程序生命週期、主機開機狀態、已設定的服務、控制器日誌以及異常擁有者收據。Linux 還會記錄已設定的 cgroups；macOS 則會記錄 launchd 網域、原生開機工作階段、觀察到的子代處理程序及其保留的處理程序群組。此指令只會寫入私密的計畫／密封記錄；它不會開啟 SQLite、停止服務或向應用程式發送訊號。已變更或舊版的未密封計畫必須重新準備。

在分別核准的清空負載作業之後，執行 `omnitron backend owner-reconcile acknowledge <absolute-plan>` 時，必須確認舊擁有者身分皆已終止、兩個已設定的服務皆已停止、觀察到的擁有權群組為空、每個已記錄的生命週期均已結束，且執行 socket 不再存在於核心中。若觀察結果未知或不完整，或組態、日誌、開機工作階段或計畫有所變更，復原將會遭到拒絕。只有經證實已過時的擁有者 socket 才可被移除。原始的異常結束收據會被封存，絕不會被修改以宣稱正常關機。

在 macOS 上，此證明涵蓋所提供的身分、觀察到的子代處理程序與保留的處理程序群組。一般 launchd 使用者沒有等同於 cgroup 的隔離機制：若一個已經分離並重新指定父處理程序的處理程序從未記錄在該群組中，便無法可靠地被發現。請納入獨立記錄的子代處理程序並稽核清空負載過程；切勿將空的處理程序名稱搜尋結果當作證據。原生的 `ps`、`launchctl`、`sysctl` 與 `lsof` 觀察結果必須全部成功。

macOS 的開機圍籬（boot fence）使用 `kern.bootsessionuuid`，並與處理程序生命週期檢查共用。當同一個核心持續運作時，歷史 `kern.boottime` 文字可能會發生偏移；時間戳記的變更絕不能證明系統已重新開機。即使文字不同，未正常關機的舊版收據仍需要明確進行協調。新的計畫會繫結目前的 UUID，同時保留完整的原始收據及其雜湊值。基於開機時間文字的舊計畫必須重新準備。真正正常關機的舊版收據仍符合正常啟動的資格。當舊版或格式錯誤的日誌寫入器身分其 PID 仍存活時，會維持未確認狀態；診斷資訊會說明此不確定性，且只有在確認其原生處理程序已終止後，復原才會繼續進行。

相容的替換擁有者在啟動應用程式之前，會在核心鎖定下一次性取用該確認記錄。Linux 使用 `flock`；macOS 則使用其原生的 `lockf`。在輔助程式結束後，Node 會保留已鎖定的檔案描述子；當處理程序終止時，系統會釋放該鎖定，而無需刪除鎖定檔案或依賴過時的 PID。持久性的取用記錄也能在最終確認發佈失敗時防止重放。這些私密記錄旨在防範意外的競爭條件與中斷的復原作業；它們並非用來防禦具有相同檔案系統 UID 的其他處理程序的證明。

啟動失敗時，必須準備全新的計畫與全新的原生證據。沒有此復原合約的較舊執行時期，只有在替換版本完成真正的正常關機後才能還原。切勿在另一次擁有者當機後承諾無條件回滾至舊版二進位檔。系統並未實作孤立處理程序的自動接管機制。

請參閱[需求、首次轉換與復原](./backend-handoff.md)。

## 本機執行時期更新 {#local-runtime-updates}

`omnitron runtime` 負責原生構件驗證。`omnitron runtime update` 則負責對本機監管程序、Console 與已記錄的堆疊執行經審查的轉換作業。

| 指令 | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不執行候選版本的情況下，驗證密封檔案、連結、可執行位元與主機相容性 |
| `omnitron runtime update prepare <runtime>` | 安裝已驗證的候選版本，並記錄目前的安裝、堆疊選擇、基礎架構與復原計畫 |
| `omnitron runtime update apply <digest>` | 重新檢查並套用該確切的 SHA-256 計畫一次 |
| `omnitron runtime update status [digest]` | 離線讀取持久性回執。若提供摘要值，也會一併檢查已安裝的候選版本。 |
| `omnitron runtime update reconcile <digest>` | 在不停止、啟動或重播操作的情況下，接受已完整觀測到正在提供服務的候選版本 |
| `omnitron runtime update recover <digest>` | 在關閉前釋放中斷的准入控制，或在處理程序轉換後還原並檢查先前的安裝 |

若要查看本機更新期間的進度，請執行 `omnitron runtime update status`。代理程式即使在守護程序停止運作或候選版本無法使用時，仍可使用 `omnitron --json runtime update status --journal` 來讀取回執。`receipt.phaseEnteredAt` 會記錄更新程式首次進入各個階段的時間。若要取得已驗證的可執行檔路徑，請執行 `omnitron --json runtime update status <digest>`。

從乾淨的 Omnitron 簽出目錄中執行 Xec 以準備更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在套用之前，請先檢閱回傳的範圍、就緒條件與復原限制。`pnpm exec xec update local-sync --review <digest>` 會執行轉換，並可能重新啟動所列的應用程式。若回應中斷，請檢查 `pnpm exec xec update local-sync --status`；切勿重複執行不確定的操作。如果候選版本已經在提供經審查的狀態，請使用 `pnpm exec xec update local-sync --review <digest> --reconcile`。還原則使用 `pnpm exec xec update local-sync --review <digest> --rollback`。快取目錄必須為目前使用者私人擁有。針對相同的提交與原生 Node 建置來源，Xec 會重複使用已驗證的執行時期；若簽出內容有所變更，則需要重新準備。在開發簽出目錄中，它也會探索符合該確切提交、平台、架構與 Node 版本的已完成本機發行版本建置。位元組會在使用前於本機進行驗證，無需再次建置、複製封存檔或發出 CI 請求。若選取的構件無效，驗證將會失敗，而不會靜默退回至其他建置版本。準備作業不會啟用該執行時期。

**自 Omnitron 0.4.13 起：**主機準備作業會保留已驗證目標的處理程序本機檔案系統證明。重複使用時會檢查每個項目的識別身分、權限、擁有權與變更時間，而無需重新讀取相同的內容。任何檔案、連結或資訊清單的變更都會使該證明失效；即使還原舊的位元組也無法使其恢復有效。新的處理程序或獨立複本會各自獨立進行驗證。序列化的路徑與 SHA-256 絕不足以授權略過驗證。

封裝作業最多會同時複製四個獨立套件。安裝作業最多會同時將 16 個一般檔案排清寫入磁碟，接著在其子系之後處理目錄。每個階段都會等待其已准許的 I/O 完成後才回傳失敗，且安裝僅在驗證與持久性寫入皆成功後才會發佈。這些上限可在不改變備份、即時狀態或回復准入機制的情況下減少循序作業負荷。

在包含 `1ffcb13c` 的 Omnitron 儲存庫建置中，`local-stage` 會在密封執行時期安裝完成後立即回傳安裝回執。`local-sync` 則會回傳已準備的計畫以供檢閱。另有獨立的處理程序會回收暫存建置目錄。檢查清理狀態時，請保持使用相同的 `OMNITRON_DEV_CACHE`。

執行 `pnpm exec xec update local-cleanup --status` 可查看每個已註冊的工作區、其最後一次移除嘗試以及任何錯誤。發生中斷後，請執行 `pnpm exec xec update local-cleanup` 以繼續作業。工作程序在移除前會檢查目錄的識別身分與建置鎖定。在整個清理過程中，已安裝的執行時期與更新回執仍會維持可用。

準備作業相對於執行中的工作屬於唯讀操作。其計畫會明確列出套用更新時可能會取消的、由本機擁有的備份嘗試。還原作業、結果不明的操作以及未確認由本機擁有的操作仍會阻擋准入；這些項目絕不會被視為成功取消。

已準備應用程式的健康狀態在整個最終驗證期間都會作為驗收底線。執行 `apply` 時，若健康狀態惡化，系統會在准入或任何處理程序變更前予以拒絕；已審查的計畫不會被替換為較弱的基準線。僅有健康狀態改善時會保留原有摘要值。其他變更（包含應用程式世代、組態、角色與基礎架構）仍需通過現有檢查。這並不代表工作程序輪替會與較早的計畫相容。請參閱[實作與啟用邊界](./backend-handoff.md#choose-the-update-mechanism)。

私有重新啟動快照會保留其完整的完整性摘要。比較其重新啟動意圖時僅排除專案的 `loadedAt` 時間戳記，因此重新載入相同的定義不會使計畫失效。組態、啟動順序、環境、發行版本選擇以及擁有者/清冊識別身分仍維持繫結。

最終驗收會在單一 15 分鐘的期限內觀測角色、應用程式、健康狀態、原始碼監看、保留的啟動定義、Console 與原生容器。明確處於待決狀態的啟動或就緒觀測可在該時間預算內完成穩定。若意圖變更或存在外部擁有權，系統會立即拒絕。讀取遺失或觀測逾時會記錄 `recovery-required`，而不會自動汰除可能健康的候選版本。請檢查回執並協調完整的服務狀態，或請求復原；這兩項操作都不會重複執行不確定的啟動程序。

使用 `af43c7e3` 建置的 CLI 會在 `details.timeoutMs` 中回報已逾時的時間預算。當子系統提供了待決觀測結果時，`details.lastObservation` 會識別其階段、原因與任何回報的 PID。當您離線檢查更新時，相同的原因也會出現在 `receipt.error` 中。`console` 觀測可識別待決的 Console 發佈；`applications` 觀測則可指明正在等待新處理程序世代的應用程式。

套用已審查的摘要時，會先記錄 `draining`。在包含 `d52ccdde` 的建置中，含有 `consolePublication` 的計畫會在目前的 Console 與應用程式仍在提供服務時配置新的 nginx 容器。該容器的原生 ID、連接埠、組態與掛載的建置內容必須符合計畫。回執會在 `consoleAllocation.target` 中記錄配置的開始與完成時間。一旦舊的 Console 釋放其位址，控制器就會啟動同一個容器並透過 HTTP 讀取其建置戳記。遺失的 Docker 回應會依據已記錄的 ID 進行協調。

在執行 `d52ccdde` 的 macOS 執行個體上，launchd 可能在原始 nginx 容器仍佔有 Console 名稱與連接埠時就已完成停止服務。在該情況下，更新程序會回報 `The canonical Console belongs to another allocation` 並暫緩應用程式啟動。相同的錯誤在此建置上也可能阻擋復原。在排程由操作人員協助的復原前，請先檢查 `plan.consolePublication.containerId` 中的原始 ID、配置回執以及透過 HTTP 提供的建置內容。在確定提供服務的身分之前，請保留現有容器及其組態。

使用 `d1068168` 建置的協調器會在受監管關閉完成後，驗證哪個容器持有公開名稱。它會在啟動選定的控制器前，依據完整的 Docker ID 釋放已審查的前代容器。若 Docker 遺失回應，復原程序會使用相同的汰除回執來觀測該 ID。若公開名稱被不同的容器佔用，則會阻擋該操作。重新檢查已就緒的配置時，會保留其最初就緒的時間。

在准入階段，控制器會暫停新的備份，並可取消計畫中列出的未完成嘗試。已經完成的嘗試只會被觀測而不會重播。接著控制器在停止任何處理程序前，會要求全新的復原憑證與未變更的重新啟動意圖。若有新的備份嘗試或作用中修訂版變更，則需要重新審查。提供服務的控制器會宣告 `runtimeRestartAdmissionProtocol: 1` 以表示支援此准入合約。

此暫停狀態在後端替換後依然維持有效：新的控制器在還原排程與允許備份效果之前，會讀取相同的原生更新回執。即使 CLI 回應遺失，已儲存的排程仍會在 `accepted`、`rolled-back` 或 `aborted` 寫入持久化儲存後恢復執行。在暫停期間，單一限定範圍的觀測器會在一秒後重新檢查回執。它絕不會清除未知的備份宣告或重寫操作人員的排程。`omnitron backup schedules` 會回報此暫停狀態；其 JSON 的 `admission` 欄位會包含更新摘要/階段，或在證據遺失或無效時顯示 `unconfirmed` 原因。

若准入在關閉前失敗，更新程序會釋放自身的暫停狀態並記錄 `aborted`；應用程式會繼續執行而不會進行回復重啟。若釋放確認遺失，回執中會保留 `draining`。復原該階段只會釋放同一計畫的准入狀態，而不會停止或還原應用程式。`omnitron backend status` 會持續回報所有活動與復原阻礙項目。

回復後端也必須支援經審查的堆疊啟動，除非每個堆疊都已具備完全相符的已儲存基礎架構保留審查。安裝新的候選版本並不會為先前的執行時期新增此能力。針對較舊的安裝，請先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 檢查僅限後端的轉換。在該轉換經過審查並啟用後，再重新準備 `local-sync`。僅限後端的步驟會保留擁有者與應用程式；後續的本機計畫則涵蓋它們的重新啟動，並保留已升級的後端以供擁有者回復使用。有關其範圍與復原合約，請參閱[後端交接](./backend-handoff.md)。

程式化驗證器會從 `@omnitron-dev/omnitron/runtime-artifact` 匯入 `verifyRuntimeArtifact` 或 `inspectRuntimeArtifact`。後者會針對已驗證的檔案系統快照回傳一個 `assertUnchanged()` 檢查函式。變更後的快照會使該證明失效；它並非用於執行或啟用的持久性授權。

## 追蹤部署 {#trace-a-deployment}

開啟 **Projects → Deployments**（專案 → 部署）並選取目標堆疊。將版本 ID 與接收者對應到您正在追蹤的操作。傳輸完成僅代表確認送達；在關閉視窗前，請檢查每個世代的啟動狀態與健康狀況。

| 階段 | 指令與佐證 |
| --- | --- |
| 建置 | `omnitron release plan-build <project> <stack>` 會針對選定的發行者以及鎖定的專案與框架提交（commit）寫入一份 Pipeline 定義。請在儲存前檢視其輸出檔案。 |
| 檢查 | `omnitron pipeline show <id>` 會讀取已儲存的定義，包含環境變數值。請妥善保管輸出內容勿外洩。若要查看執行狀態，請使用 `omnitron pipeline status <runId>`。 |
| 驗證復原複本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 會驗證已註冊節點上處於停止狀態的 PostgreSQL 與 MinIO 複本。 |
| 演練遷移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 會使用實體驗證執行結果。接著 `omnitron stack rehearse-migrations <project> <stack> <release>` 會在該私有複本上執行經過審查的應用程式登錄（app registry）。 |
| 測試寫入後的回退 | `omnitron stack plan-recovery <project> <stack> <release>` 會產生一份綁定至回退版本、探測提交（probe commit）與 QA 節點的定義。其 QA 步驟會搭配鎖定的驗證器與輸入執行 `omnitron pipeline qualify-recovery`。 |
| 檢查准入 | `omnitron stack check-release <project> <stack> <release>` 會回報目標是否接受此版本。請在停止任何服務前先檢視其阻礙項目。 |

### 復原遺失的回覆 {#recover-a-lost-reply}

請先使用 `omnitron pipeline reconcile <runId>` 檢查原始執行記錄。對帳（reconciliation）會讀取收據；僅憑遺失的回覆無法判斷接收者是否已經採取行動。

- 針對選定的版本，使用 `omnitron stack confirm-start <project> <stack>` **確認執行中的世代**。請提供原始的 `--release`、`--manifest` 摘要與 `--node-id`。這會檢查執行中的應用程式，而不會啟動另一個複本。
- 針對完整停止操作，使用 `omnitron stack confirm-stop <project> <stack>` **確認原始操作**。請將 `--operation`、`--source-node` 與 `--source-host` 對應至已審查的停止記錄。
- 針對中斷的本機更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 會預覽因先決條件失敗而被略過的應用程式。請先驗證建議清單，再提供 `--review`。

### 檢查中斷的安裝 {#inspect-an-interrupted-installation}

針對中斷的被動階段，請搭配合格的檢查人員使用 `omnitron fleet rollout inspect-stage-fence <node>`。對應的 Linux 管理員指令為 `omnitron service inspect-stage-fence`。請保留觀察記錄並驗證主機與重新開機佐證後，再使用 `omnitron fleet rollout recover-stage-fence` 或其本機對應指令 `omnitron service recover-stage-fence`。

`omnitron service recover-installation` 會審查已中止的安裝程式及其租約（lease）。請僅在已註冊的執行個體上淘汰經過審查的租約。內部的 `omnitron fleet retain-bundles` 步驟屬於受管工作流程的一部分，請將其收據與執行記錄一併保存。

## 守護程式生命週期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在背景啟動守護程式。會自動偵測目前工作目錄或任何上層目錄中的 `omnitron.config.ts`。

| 選項 | 效果 |
| --- | --- |
| `-c, --config <path>` | 明確指定 `omnitron.config.ts` 的路徑 |
| `-p, --project <name>` | 初始專案名稱（預設：從目前工作目錄自動偵測） |
| `-f, --foreground` | 讓守護程式附加在終端機或監管程式上於前景執行 |
| `--no-infra` | 略過 Docker 基礎設施佈建 |
| `--no-watch` | 在整個守護程式範圍內停用檔案監看 |
| `--master` | 首次執行：在叢集中設定為主節點（master） |
| `--slave [host:port]` | 首次執行：設定為從屬節點（slave）；可選擇提供主節點位址 |
| `--webapp` / `--no-webapp` | 切換是否自動啟動主控台 UI |

前景啟動會將控制權交還給守護程式生命週期，而非 CLI 結束處理常式。該行程在初始化後會繼續提供 RPC 服務；其關閉作業由 Titan 負責處理。如果守護程式已在執行中，再次執行 `up --foreground` 會回報該狀態並直接返回，不會啟動第二個控制器。

### `omnitron down` {#omnitron-down}

停止守護程式——優雅地停止所有專案、堆疊與基礎設施容器。

### `omnitron release preflight` {#omnitron-release-preflight}

檢查工具可用性、已設定的建置器容量、執行中與排隊中的工作，以及共用存放區發佈的支援狀態。在管線（pipeline）中請使用 `--json`。

### `omnitron release builds` {#omnitron-release-builds}

列出控制器工作，可選擇僅限於單一專案。在代理程式或 CI 用戶端中請使用 `--json`。

### `omnitron release job` {#omnitron-release-job}

依 ID 讀取單一工作。使用 `--follow` 可持續觀察各階段，直到作業底定為止。

### `omnitron release stop-build` {#omnitron-release-stop-build}

取消指定的排隊中或執行中工作。其他專案會保留各自的插槽。

### `omnitron stack check-release` {#omnitron-stack-check-release}

檢查指定專案、堆疊與版本 ID 的准入狀態。此指令使用與 Console 部署對話框相同的唯讀方法。若遭拒絕，結束狀態碼將為非零值。

### `omnitron ping` {#omnitron-ping}

探測守護程式是否仍在運作。結束代碼 `0` 表示運作中，非零值表示已停止。

### `omnitron kill` {#omnitron-kill}

強制終止守護程式行程。僅在 `down` 無回應時使用。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向作業系統註冊平台的行程。在常駐模式（resident mode）下，擁有者（owner）會保持應用程式運作，而獨立的監護程式（guardian）則負責監管後端。在耦合模式（coupled mode）下，守護程式同時擁有應用程式行程，因此守護程式故障可能會中斷這些應用程式。作業系統監管與應用程式監管各自承擔獨立的職責。

| 指令 | 效果 |
| --- | --- |
| `omnitron service install` | 註冊作業系統監管；常駐模式要求後端與擁有者處於停止狀態 |
| `omnitron service install --prepare` | 在不停止行程的情況下準備獨立的擁有者/後端服務定義 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 獨立於選定的監護程式/後端之外，另外準備一個已安裝的擁有者版本 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 專用的 Linux 服務帳戶發佈其經過檢查的監管記錄並保留前一個版本。 |
| `omnitron service system-pair <action>` | 主機管理員審查、安裝或啟動專用的 systemd 配對。安裝與啟動都需要完全相符的審查記錄。 |
| `omnitron service uninstall` | 停止受監管的守護程式並移除服務 |
| `omnitron service status` | 檢查作業系統是否正在監管，以及系統回報的狀態 |

準備作業預設會將兩個角色都設為選定的密封執行時期（sealed runtime）。`--owner-runtime` 可透過完整的 SHA-256 雜湊值選取另一個已安裝且經過驗證的擁有者。其原生執行檔與宣告的功能必須滿足選定的後端需求。在經過審查的關機程序後，請使用相同的擁有者雜湊值、選定後端雜湊值與服務範圍進行安裝。處於停止狀態時，可重複執行 `service install --prepare` 來審查不同的已安裝角色。已儲存的計畫必須仍屬於相同的執行個體、執行目錄、範圍與原生服務；其經過驗證的私有環境會完整保留，包括目前殼層中不存在的密鑰。無效的已儲存記錄將會拒絕準備作業。安裝程序會在執行時期操作鎖定下維持嚴格的角色比對，並要求行程已停止且原生服務處於靜止狀態；僅憑缺少 PID 並不足夠。它不會自動停止服務、選擇備援版本或升級舊版擁有者的功能。僅更新後端時請使用 `backend upgrade` 並保留目前的擁有者。

| 平台 | 寫入內容 |
| --- | --- |
| macOS | 位於 `~/Library/LaunchAgents/dev.omnitron.daemon.plist` 的 LaunchAgent |
| Linux | 位於 `~/.config/systemd/user/omnitron-daemon.service` 的 systemd 使用者單元 |

**重新啟動僅限於當機情況**，因此 `up` 與 `down` 仍維持原有的語意。優雅執行 `omnitron down` 會以結束代碼 0 結束並保持停止狀態；發生當機或收到 `SIGKILL` 則會異常結束並被重新啟動（在 launchd 上為 `KeepAlive={SuccessfulExit:false}`，在 systemd 上為 `Restart=on-failure`）。安裝服務並不會讓您無法使用 `down`。

在耦合模式下，監管程式會執行與 `omnitron up` 所分支（fork）相同的 `daemon-entry.js`——即單一守護程式程式碼路徑搭配兩種啟動器——且該進入點持有單一執行個體 PID 防護鎖，因此兩者永遠不會同時繫結。

## 開發 SDK {#development-sdk}

自 Omnitron 0.4.9 起，啟動或重新啟動原始碼應用程式時，會在啟動前重新整理其現有的 esbuild context。即使應用程式原始碼檔案未變更，已修復的套件安裝仍會重新解析。CLI 與 RPC 僅在應用程式確認上線時才回報成功；在重試之前，請先檢查失敗或進行中的啟動狀態。

| 指令 | 結果 |
| --- | --- |
| `omnitron sdk init` | 準備消費端工作區的 pnpm hook 與發佈 lockfile |
| `omnitron sdk dev [checkout]` | 選取本機 SDK 並監看其變更；`--stack <name>` 會啟用已監看本機應用程式的重新整理 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 建置 SDK、在經過審查的基礎設施上啟動已停止的本機工作樹，並持續監看。加上 `--no-watch` 可僅執行單次。 |
| `omnitron sdk status [--stack <name>]` | 驗證匯入項目並顯示作用中的來源。針對 stack，將其 SDK 輸出與目前的 owner 世代與已記錄的重新整理收據進行比對。支援全域 `--json`。 |
| `omnitron sdk prepare [checkout] --check` | 確認下一個開發選擇是否需要復原快照。省略 `--check` 則會在消費端提供服務時保留該快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 比對 owner 檢查已記錄的 SDK 啟動狀態。省略 `--check` 可確認已認可的啟動。 |
| `omnitron sdk adopt --stack <name> --check` | 在消費端停止的狀態下，檢視目前的檔案。`--review <digest>` 會接受經過審查的狀態，並將先前不確定的嘗試保留在歷史記錄中。 |
| `omnitron sdk registry` | 還原鎖定的 registry 安裝 |
| `omnitron sdk vendored` | 還原已提交的 SDK 封存檔，並驗證其 lockfile 完整性、已安裝檔案與遞移套件 |
| `omnitron sdk recover [--stack <name>]` | 在不重新建置或安裝的情況下，還原保留的 SDK 位元組與相依性繫結 |

每個指令皆支援 `--project-dir <path>`。開發者的選擇僅限於本機。
監看器會在 `sdk dev` 的前景執行；儲存選擇並不會建立背景監看器。請保持該指令執行，或在結束後重新啟動。

`recover` 需要具備已驗證檔案所有權的保留轉換，且原始碼應用程式必須處於停止狀態。若指定 `--stack`，它也會檢查指定的本機 stack。如果檔案或輸出的所有權未在建置或安裝中斷前記錄，它會拒絕覆寫無關的編輯或輸出。復原僅會還原位元組與繫結，不會重新啟動應用程式或證明其就緒狀態。在恢復工作前，請先檢查 `sdk status` 與經過審查的 stack 狀態。

自 Omnitron 0.4.9 起，`sdk status` 也會驗證目前的 Turbo 建置輸入、原生 Node producer 以及輸出摘要。只有當這些項目與已儲存的建置檢查點相符時，才會回報為目前最新建置。已變更的原始碼或相依性、未完成的建置或較舊的檢查點，都需要透過 `sdk dev` 重新建置；檢查指令永遠不會安裝、建置或重新啟動應用程式。

SDK 監看功能使用 Xec Loader 進行檔案系統觀察。自 Omnitron 0.4.9 起，受監看的目錄與共用檔案會遵循 Turbo 任務圖；由 Turbo 輸入決定變更是否需要建置。請在 Turbo 中宣告建置輸入，包含產生器與共用組態。不支援或未限定邊界的監看根目錄會產生明確錯誤。系統會偵測原子儲存、合併變更，並在建置完成後處理建置期間所做的編輯。產生的輸出與已安裝的相依性不會觸發重新建置迴圈。取消操作會關閉監看器，並等待進行中的建置穩定完成。
請參閱[本機 SDK 開發與 registry 部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 專案管理 {#project-management}

*專案（project）*是指包含多個具名 stack 的單一儲存庫。只需註冊該儲存庫一次；子目錄組態會將 stack 貢獻給該 owner。關於組合與安全整合的說明，請參閱[專案與 stack](./projects.md)。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 註冊儲存庫一次 |
| `omnitron project configuration list <project>` | 列出擁有的組態來源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 匯入所有來源 stack；選用的 `--registration` 可保留較舊的命名空間 |
| `omnitron project configuration detach <project> <name>` | 將已匯入的來源還原為獨立註冊，且不重新啟動應用程式 |
| `omnitron project topology`（可選專案、`--stack <name>`） | 已組態的相依性與涵蓋範圍警告；支援全域 `--json` |
| `omnitron project list`（別名 `proj list`） | 列出已註冊的專案 |
| `omnitron project remove <name>` | 取消註冊（不會刪除檔案） |
| `omnitron project scan` | 掃描應用程式啟動設定並回報其基礎設施需求 |

別名：`omnitron proj` 的作用與 `omnitron project` 相同。

## 堆疊管理 {#stack-management}

「堆疊」（*stack*）是專案內的具名環境（常見值：`dev`、`staging`、`prod`）。堆疊會將部署與基礎設施的範圍限定在專案中的一部分應用程式。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（別名 `stacks list`） | 列出所有專案中的所有堆疊（使用 `-p, --project` 篩選） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 建立新的堆疊（`-t, --type local\|remote\|cluster`，預設為 `local`；`-a, --apps` 以逗號分隔的名稱或 `all`，預設為 `all`） |
| `omnitron stack delete <project> <stack>` | 刪除堆疊 |
| `omnitron stack status <project> <stack>` | 顯示堆疊內各個應用程式的狀態 |
| `omnitron stack progress <project> [stack]` | 顯示每個堆疊、節點與應用程式的最新遠端傳輸觀測結果，包含其操作 ID 與任何發行版本 ID |
| `omnitron stack diagnose <project> <stack>` | 啟動前的唯讀先決條件檢查與規劃變更 |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | 針對[已保留容器的觀測結果](#revalidate-local)進行管理員預覽或確認。維持應用程式原本的停止或執行狀態。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--review <digest>]` | 針對執行中且保留容器的本機工作樹（working-tree）堆疊，進行[本機閘道 Lua 重新載入](#reload-local-gateway)的管理員預覽或確認。 |
| `omnitron stack prepare-release <project> <stack> <release>` | 從已設定的儲存庫擷取遺失的發行版本、檢查目標准入（admission），並在本機堆疊上暫存封存檔 |
| `omnitron stack start <project> <stack> [--release <id>]` | 啟動堆疊。明確指定的發行版本會成為持久化的本機選擇，後續啟動將會重複使用該版本。 |
| `omnitron stack start <project> <stack> --working-tree` | 從已註冊的原始碼啟動已停止的本機堆疊，並清除其發行版本選擇。僅限發行版本的堆疊會拒絕此選項。 |
| `omnitron stack resume <project> <stack>` | 在已確認的叢集停止後，於各節點上恢復先前保留的發行版本。部分完成或未確認的結果將以非零結束碼退出。請透過 `--json` 輸出檢視每個節點。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 檢視每個目標。預設會停止應用程式與容器並保留磁碟區。加入 `--keep-infrastructure` 可僅停止應用程式，同時保留容器與所有權。執行時請使用相同的模式與摘要。 |
| `omnitron stack runtime <project> <stack>` | 顯示執行時期詳細資訊（容器、連接埠） |

僅停止應用程式的維護性停止同時也會停用應用程式自動恢復，並保留所選的發行版本。後端或擁有者（owner）重新啟動時不會再次啟動它；請明確執行 `stack start`。兩種停止模式共用相同的權限、審核、執行圍欄（execution fence）與逐節點收據。無法確認保留狀態的舊版遠端節點會阻擋準備作業，而不會採取破壞性的備援做法。請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

### 本機 Docker 重新啟動後 {#revalidate-local}

如果相同的容器恢復健康，但其觀測到的世代（generation）已變更，管理員可以在執行中的後端上檢視相關證據。這需要一個已註冊且擁有自身基礎設施的本機堆疊、一個已保留的配置（allocation），以及現有的保留啟動核准（preserve startup approval）。

```bash
omnitron --json stack revalidate sample dev
```

在預覽中比對專案、堆疊、容器 ID 與變更內容。請先檢視 `data.launch`，再決定是否確認。

| 變更了什麼？ | `data.launch` | 確認的效果 |
| --- | --- | --- |
| 核准仍然相符 | `unchanged` | 已儲存的啟動核准保持為最新狀態。 |
| 僅原生觀測結果不同 | `renew` | Omnitron 會使用該觀測結果續訂核准。 |
| 無法從新證據重現先前的啟動 | `separate-review-required` | 監控系統會收到新的觀測結果。已儲存的啟動保持不變。 |

如果啟動本身需要獨立審核，請使用 `omnitron stack start sample dev --infrastructure preserve --dry-run` 進行檢視。

若要確認，請將確切的 `data.digest` 傳遞給 `omnitron stack revalidate sample dev --review <digest>`。這會再次檢視容器。若出現替換的容器或變更的擁有者、組態或 ingress 繫結，將會阻擋確認。這兩個步驟都不會啟動應用程式、佈建容器、選擇發行版本或執行遷移。

### 重新載入本機閘道 Lua 模組 {#reload-local-gateway}

在執行中、獨立擁有且保留閘道容器的本機工作樹堆疊上，管理員可以審核並重新載入兩個不同的 40 字元 Git 提交之間所變更的單一現有 `lua/*.lua` 檔案（權限模式 `0644`），而無需停止應用程式或替換容器。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

預覽會從本機 Git 物件讀取這兩個提交，驗證 HEAD、Git 索引與即時掛載的檔案皆符合 `--to`，驗證四個唯讀閘道掛載（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），並回傳 `operation: "reload"`（或當先前已確認的重新載入僅等待監控系統協調時回傳 `"adopt"`）以及 64 字元的 SHA-256 `digest`。請使用 `--review <digest>` 進行確認：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重新載入會測試 OpenResty 組態、在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下記錄私密意圖收據、傳送一次 `HUP` 訊號、等待同一個主程序（master）底下的替換工作程序就緒，並僅在 `launch` 為 `renew` 時續訂已儲存的啟動核准。如果確認期間遺失 RPC 確認回應（acknowledgement），CLI 會以非零結束碼退出並回傳 `outcome: "unknown"`，且不會自動重試；採取其他動作前，請先檢視堆疊並重新預覽。

### 使用保留的基礎設施重新啟動 {#restart-with-preserved-infrastructure}

對於已保留的發行版本，請在執行前檢視保留啟動：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在經過審核的停止之後，將回傳的摘要用於該次精確的啟動：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留啟動會重新檢查發行版本准入與原生基礎設施證據。它會略過佈建、設定、遷移、靜態資源上傳與環境佈建；若有任何不相符之處，將會拒絕啟動。執行時期或已安裝路徑的變更可能會使先前的摘要失效，進而需要重新審核。

`stack stop --keep-infrastructure` 會持久化選擇保留政策。一般啟動或自動啟動無法暗中以協調（reconciliation）取代它。明確的 `--infrastructure reconcile` 屬於需另外審核的佈建、設定與遷移操作。關於責任邊界，請參閱[基礎設施所有權](./infrastructure.md#infrastructure-ownership)。

在首次啟動前或變更環境後：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

相同的報告會顯示在 Console 的 **Stacks → Diagnose** 下方。JSON 輸出包含 `checkedAt`、`durationMs`、`status`、結構化的 `checks` 以及明確的 `deferred` 涵蓋範圍。結束碼 `0` 表示先決條件檢查通過，可能包含規劃中的建立或下載項目；`1` 表示發現阻擋因素；`2` 表示證據不完整或請求失敗。先決條件檢查通過並不保證資料庫遷移或應用程式啟動一定會成功。此操作不會執行任何佈建或遷移。

本機 Docker 檢查包含已宣告的容器所有權、規格變更、健康狀態、映像檔與具名磁碟區可用性、繫結掛載（bind mount）以及主機連接埠衝突。遠端目標主機檢查仍明確標示為不完整；`infra inspect` 與 `node check` 可提供互補的證據。專案組態指的是守護程式目前載入的組態；編輯專案組態檔後請重新載入它。

### 將已停止的堆疊移至已審核的節點 {#move-a-stopped-stack}

| 指令 | 建立的項目或作用 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在合格的建置機器上擷取可攜式部署宣告。 |
| `omnitron stack review-host-bindings <project> <stack>` | 讀取發行版本與接收端的公開主機組態及單元摘要。 |
| `omnitron host-config attest <profile>` 與 `omnitron host-config receive <ticket>` | 證明已安裝的私密組態，並授權在 Linux 接收端上進行短期被動安裝。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收端的票證（ticket）安裝已審核的主機組態。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用從標準輸入讀取的加鹽指紋（salted fingerprints），比對錢包檢查已發出的 Monero 主網子位址。 |
| `omnitron stack select-placement <project> <stack>` | 審核已停止堆疊的發行版本與接收端。將回傳的摘要傳遞給 `--review` 即可記錄該配置位置。 |

配置決策會識別目的地。啟動後請驗證執行時期健康狀態與應用程式資料。[發行版本生命週期](./releases.md)

## 應用程式生命週期 {#app-lifecycle}

`omnitron watch` 用於控制單一應用程式的原始碼觀測。使用 `omnitron watch status <app>` 檢視其註冊狀態、使用 `omnitron watch suspend <app>` 在程序執行期間暫停觀測，並使用 `omnitron watch resume <app> <receipt>` 恢復該註冊狀態以利後續變更。

這些指令接受 `[app]` 引數。若未指定應用程式，則會對**所有**受管理的應用程式進行操作。

在 0.4.9 版本中，`start`、`stop` 與 `restart` 採用文字輸出。它們會在開始動作前拒絕 `--json` 與 `OMNITRON_OUTPUT=json`。請使用 `omnitron list --json` 來取得結果應用程式狀態的結構化觀測。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron start [app]` | 透過執行中的守護程式啟動指定的應用程式。全域啟動（fleet-wide start）也可以啟動已停止的守護程式。 |
| `omnitron stop [app] [-f]` | 停止所選的應用程式。傳入 `--force` 可要求強制停止。 |
| `omnitron restart [app]` | 停止 + 啟動 |
| `omnitron reload [app]` | 一次一個子程序地重新載入指定的受監管應用程式。傳統（Classic）應用程式會重新啟動。目前的批次指令會觸發完整重新啟動。 |

使用完整的應用程式名稱（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`）可將請求限制在單一程序群組。現有的應用程式會使用其已註冊的啟動定義，即使在專案重新載入後亦同。若兩個堆疊共用同一個簡稱，操作人員必須選擇完整名稱。當找不到已註冊的控制代碼（handle）時，`start` 與 `restart` 會接受來自其相符專案與堆疊的宣告。若具名啟動無法連線到守護程式，它會以錯誤退出。使用 `omnitron up` 啟動守護程式時，也可以同時啟動其已設定的堆疊。使用 `omnitron stop all` 可指定每一個受管理的應用程式。這些操作需要有回應的守護程式。`start` 與 `stop` 發生連線失敗時會回傳非零結束碼。在 0.4.9 版本中，`restart` 在回報守護程式無法使用後仍可能回傳結束碼 0；請確認觀測到的應用程式狀態，切勿僅依賴該結束碼。若在傳送請求後連線中斷，請先檢視 `omnitron list` 再重試。使用 `omnitron down` 可明確關閉守護程式。

具名的 `stop` 僅控制目前的程序群組；它**不會**在已啟用的堆疊中持久化應用程式排除設定。後續的堆疊啟動或開機復原仍可能會再次啟動該應用程式。請勿將成功的停止收據視為連接埠或工作負載識別碼會持續保留給替代項目使用的保證。`stack stop` 會針對**整個堆疊**記錄持久化意圖；它不能用來替代在同層應用程式維持作用中的情況下排除單一應用程式。[限定範圍擁有者合約](./backend-handoff.md#owner-compatibility)提供了底層圍欄，但公開的逐應用程式生命週期尚未開放該保證。

## 資訊 {#information}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron list` (alias `ls`) | 每個應用程式佔一列，接著每個拓撲程序各佔一列 |
| `omnitron status` | 整個常駐程式的總覽（應用程式、運作時間、主節點、基礎設施） |
| `omnitron config [--json]` | 輸出解析後的生態系設定 |
| `omnitron init [--force]` | 在目前目錄寫入範本設定。覆寫現有設定需要確認或明確加上 `--force`。 |
| `omnitron init --existing --check` | 預覽現有套件或工作區的框架宣告與設定。 |
| `omnitron init --existing` | 寫入用於註冊的空白應用程式與堆疊設定。 |

使用 Ctrl+C 取消覆寫提示會保留現有設定，並以狀態碼 `130` 結束。非互動式替換則需要 `--force`。從 Omnitron 0.4.15 起，`--automation`、`--database` 與 `--service` 可為新的[專案範本](./projects.md#choose-a-project)選擇獨立功能。對於現有工作區，請參閱[註冊操作指南](./projects.md#bring-an-existing-project)。

**判讀 `omnitron list` 的子列。** 每個縮排的列代表應用程式程序拓撲中的一個項目，其中兩個欄位傳達了單一數字無法表達的資訊。

集區項目（宣告 `instances > 1` 的項目）會執行多個程序，該列只會印出其中一個程序的 PID，因此同時也會印出即時運作中的 worker 數量：`transform (worker) ×2`。當該數量與拓撲宣告的數量出現落差時，會以黃色顯示為 `×1/2`；`doctor` 也會將相同的落差回報為診斷發現項目。

當沒有項目統計該列的重啟次數時，`RST` 會顯示 `-` 而非 `0`。監管程式會為每個子程序保留重啟次數，而集區並非監管程式的單一子程序，因此對於集區列而言，最準確的回應是「未追蹤」。顯示 `0` 會讓「從未重啟」與「未計數」看起來完全相同。

`UPTIME` 是該列所印出之 PID 對應程序的運作時間，而非應用程式的整體運作時間。如果應用程式已運作一週，但其中一個子程序在一小時前重啟，該子列就會顯示一小時。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

此指令使用與 Console **System** 相同的有界收集器（bounded collectors）。具名節點會透過已驗證的網狀網路（mesh）進行查詢。JSON 輸出包含目標、收集耗時、完整性以及完整快照。檢查 `snapshot.unanswered` 可查看各收集器的失敗情況。結束碼 `1` 代表讀數不可用、過期、不完整，或主機時鐘超前過多。即使如此，JSON 仍會包含所有成功取得的量測結果。

堆疊啟動也會在 JSON 中揭露其結果。`outcome: "confirmed"` 要求堆疊正在執行、所有回報的應用程式皆處於上線狀態，且沒有遺失的基礎設施或節點。部分回覆會列出受影響的資源並將結束碼設為 `1`。傳輸逾時則會讓結果處於未確認狀態；請在重試請求前先檢查堆疊與部署歷史記錄。

## 監控 {#monitoring}

常駐模式使用獨立的擁有者與後端守護程式服務。關於準備作業、當機復原、系統範圍與擁有者失效邊界，請參閱[後端替換](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

即時追蹤日誌。省略 `[app]` 可讀取常駐程式本身的日誌。

| 選項 | 效果 |
| ------ | ------ |
| `-f, --follow` | 串流輸出新日誌項目 |
| `-n, --lines <N>` | 顯示最後 N 筆項目（預設 `50`） |
| `-l, --level <lvl>` | `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 的最低嚴重等級。若需精確比對，請使用 `unknown` 或應用程式自訂等級。 |
| `-g, --grep <pattern>` | 依訊息正規表示式過濾 |
| `--file` | 從日誌檔案讀取（常駐程式離線時自動退回此方式） |
| `--node <name-or-id>` | 從一個已註冊的遠端節點讀取複寫的記錄；絕不會退回讀取本機檔案 |

在正式環境診斷時，請使用完整的應用程式控制代碼：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 會透過註冊表解析節點名稱或唯一 ID 前綴，並使用與 Console 相同的 `OmnitronLogs.streamLogs` 合約。`--node` 與 `--file` 互斥。省略 `--node` 即表示查詢本機。JSON 輸出會記錄來源與節點；空結果並不代表沒有發生過任何請求。

### `omnitron monit` {#omnitron-monit}

即時 TUI 儀表板——在終端機應用程式中即時顯示各程序的 CPU / RSS / 重啟次數。按 `q` 離開。

### `omnitron health [app]` {#omnitron-health-app}

來自 `titan-health` 指標的綜合健康度報告。

### `omnitron metrics [app]` {#omnitron-metrics-app}

目前 CPU / 記憶體 / 延遲 / RPC 計數器的快照。

### `omnitron health-check [app]` {#omnitron-health-check-app}

檢查應用程式回報的健康狀態、宣告的就緒狀態（readiness）以及 HTTP/TCP 可用性。運作中的程序或 HTTP 200 無法覆蓋失敗的應用程式檢查。未指定應用程式名稱時，會包含每個本機應用程式及已宣告的堆疊基礎設施。

使用 `omnitron --json health-check [app]` 可取得相同的結構化報告。當任何檢查處於降級或不健康狀態時，人類可讀模式與 JSON 模式皆會以狀態碼 `1` 結束；JSON 輸出會保留個別檢查項目及其原因。

### `omnitron discover` {#omnitron-discover}

透過 Docker + SSH 掃描已知主機，尋找尚未登錄於註冊表且由 Omnitron 管理的程序。在匯入現有主機群進行遷移時非常有用。

## 擴縮容 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

調整執行中引導式應用程式（bootstrap application）內單一已宣告程序集區的大小。必須指定程序名稱；傳統應用程式與單例程序無法調整大小。數量必須為正的安全整數。固定集區可接受 `1` 至其設定的 `maxInstances`（未設定上限時則為宣告的大小）。自動集區會保留其宣告的初始大小作為下限，並使用其設定的上限，若未設定上限則為初始大小的四倍。

此操作會變更執行時期的成員數量直到重啟為止，但不會改寫應用程式設定；重啟後會恢復為宣告的大小，且自動擴縮仍會維持啟用。結果會回報所選集區觀測到的數量。對於代理程式（agent），`omnitron --json scale <app> <count> --process <name>` 會傳回請求內容、觀測結果與 `lifetime: "until-restart"`。若已派送的請求逾時或結果不明，請在重試前先檢查該集區。

擁有者必須公告支援 `processPoolResize@1`。較舊版本的擁有者會拒絕此請求且不會變更應用程式。僅更新後端並不會為執行中的擁有者新增此功能。

## 診斷 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

單次掃描整個安裝環境，並回報問題、識別問題的證據以及修復指令。

它會直接讀取資料庫而非透過常駐程式，因為結構描述遺失的常駐程式依然能正常回應 RPC。

**檢查範圍。** 每項發現的 `id` 都以其所屬區域開頭，因此下表與輸出所使用的清單完全對應：

| 區域 | 檢查項目 |
| ---- | ---------------- |
| `daemon` | 是否回應、回應速度、近期是否重啟過，以及是否正在彙總指標 |
| `app` | 受管理的應用程式及其子程序，以及它們宣告的連接埠與實際回應的連接埠是否一致 |
| `disk` | 執行個體檔案系統的可用空間，以及 Linux RAID 或 NVMe 健康狀況。[檢查儲存裝置警示](./diagnostics.md#host-storage-health)。 |
| `infra` | 基礎設施容器、其健康狀態、發佈的連接埠，以及已脫離堆疊的容器 |
| `db` | 可連線性、常駐程式所需的資料表、待執行的遷移，以及異常膨脹而非單純資料量大的資料表 |
| `build` | 比建置輸出更新的原始碼、從未建置過的原始碼，以及比目前執行建置更舊的常駐程式 |
| `webapp` | Console 是否正常提供服務，以及其代理是否能連上常駐程式 |
| `logs` | 單一訊息主導當日錯誤；雖然沒有單一訊息主導但重複訊息佔據大多數；日誌行被重複儲存兩次；某項操作無限制地重試 |
| `alerts` | 已啟用但運算式永遠無法觸發的警示規則 |
| `metrics` | 是否有收到任何 CPU 或記憶體讀數 |
| `project` | 每個已註冊專案的設定，直接從檔案讀取而非向常駐程式查詢 |
| `auth` | 哪些 RPC 方法無須憑證即可回應，以及常駐程式是否可從此主機以外連線 |
| `doctor` | 因自身原因失敗的檢查項目，確保任何檢查缺口都不會被靜默忽略 |

| 選項 | 效果 |
| ------ | ------ |
| `--json` | 機器可讀的輸出（見下方說明） |

當任何發現項目的嚴重等級為 `error` 時，結束碼為 `1`，因此可作為 CI 閘道使用。

**「未發現問題」的真正含義。** 無法執行的檢查會與已執行且未發現問題的檢查分開回報：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

無法連線的資料庫會連帶導致五項檢查無法執行，而無回應的常駐程式則會導致七項檢查無法執行。如果沒有這個區塊，靜默的檢查缺口與乾淨通過的結果印起來會一模一樣，進而把維運人員引導到完全相反的方向。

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

`ok` 代表「未發現任何問題」；`complete` 代表「所有項目皆已檢查」。只檢查 `ok` 的閘道無法區分健康的安裝環境與未經檢查的安裝環境。

每項發現都帶有穩定的 `id`——例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等等。`skipped` 項目會列出該檢查原本應回報的 ID，若該檢查涵蓋多個項目則會列出 `prefix.*`。

`project.config-unloadable` 值得在遇到前預先了解：當設定無法載入時，常駐程式會拒絕啟動，而不是在沒有任何應用程式的狀態下啟動，因此這項發現反映的正是你在該專案目錄執行 `omnitron up` 時會看到的失敗訊息。此檢查會直接讀取檔案而非詢問常駐程式，因為持有數小時前載入之設定的常駐程式無法得知檔案之後是否曾被編輯過。

### `omnitron inspect <app>` {#omnitron-inspect-app}

針對應用程式進行深度診斷——包含公開的服務、記憶體分佈與待處理請求。

| 選項 | 效果 |
| ------ | ------ |
| `--graph` | 繪製即時 DI 相依性圖譜，而非記憶體/服務資訊 |
| `--format <mermaid|dot|json>` | 圖譜格式（預設 `mermaid`） |
| `--focus <token>` | 將圖譜限制於單一權杖（token）及其遞移閉包（closure） |
| `--direction <ancestors|descendants|both>` | 閉包方向（預設 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在受管理的應用程式上呼叫 RPC 方法：

```bash
omnitron exec api users findById u_42
```

引數若看起來像 JSON 就會解析為 JSON，否則視為字串。

### `omnitron env <app>` {#omnitron-env-app}

顯示應用程式解析後的環境變數（套用專案 / 堆疊 / 個別應用程式覆寫設定後的結果）。

## 遠端常駐程式 {#remote-daemons}

對本機與遠端節點使用相同的[角色與程序檢查](#check-a-running-node)。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 註冊遠端節點（預設連接埠 `9700`） |
| `omnitron remote remove <alias>` | 取消註冊 |
| `omnitron remote list` | 列出已註冊的遠端節點 |
| `omnitron remote status <alias>` | 檢查執行中的角色、擁有者觀測結果與應用程式程序 |

## 機群操作 {#fleet-operations}

跨所有遠端節點（以及本機常駐程式）彙總資料。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron fleet status` | 整個機群的狀態 |
| `omnitron fleet health` | 整個機群的健康狀態 |
| `omnitron fleet metrics` | 整個機群的彙總指標 |

針對已註冊的 Linux 系統，請參閱[交付與轉換](./cluster.md#linux-system-delivery)。
關於應用程式資產，請參閱[閘道預備與發佈](./releases.md#prepare-gateway)。

## 叢集（主節點選舉） {#cluster-leader-election}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron cluster status` | 已確認的授權、原因、租約新鮮度、紀元（epoch）以及接收端圍欄隔離（recipient-fenced）操作。支援 `--json` |
| `omnitron cluster step-down` | 以管理員身分釋放目前的租約 |

叢集操作需要在常駐程式設定中設定 `cluster.enabled: true`。

## 機密資訊（靜態加密） {#secrets-encrypted-at-rest}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron secret set <key>` | 透過隱藏輸入的終端機或 stdin 儲存機密資訊 |
| `omnitron secret set <key> --stdin` | 明確指定以 stdin 輸入，適用於自動化流程 |
| `omnitron secret get <key>` | 讀取已解密的機密資訊 |
| `omnitron secret list` | 列出所有金鑰名稱（隱藏實際值） |
| `omnitron secret delete <key>` | 刪除機密資訊 |

背景服務（daemon）會將加密信封（encrypted envelope）儲存在其 SQLite 狀態存放區中；先前的 `~/.omnitron/secrets.enc` 僅作為舊版資料遷移來源。執行中的背景服務擁有對保管庫的寫入權限。遭到拒絕的 RPC 寫入請求絕不會退回為直接修改其檔案。

省略值參數即可在終端機中以不回顯的方式輸入，或是透過 stdin 從安全來源傳入。輸入上限為 64 KiB；結尾的一個 LF 或 CRLF 會被移除。空輸入以及位置參數與 `--stdin` 來源衝突的情況都會遭到拒絕。位置參數傳值仍維持相容性，但會發出警告，因為 Shell 歷史紀錄與處理程序引數可能會將其暴露。`secret get` 會刻意輸出實際值；請僅在確實需要該輸出時使用。

請將參照保留在專案設定中，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。透過參照可限制哪個應用程式能取得該機密值。切勿將憑證放入原始碼檔案、前端打包產物或指令引數中。靜態加密並不能取代對保管庫密碼片語、狀態備份與主機帳號的保護。

遠端部署會透過 Xec 的 SSH stdin 通道傳送解析後的設定與遷移環境變數，而非將憑證嵌入指令引數中。現有的部署租約仍會對這些操作進行隔離保護（fence）。節點設定會具體化為私人檔案（權限 0600），讓應用程式能獨立於控制器重新啟動；該主機的管理員可以讀取這些檔案。遷移輸出會使用共用的診斷遮罩器（redactor），但應用程式本身仍須避免自行印出機密值。失敗或中斷的遷移不會自動重試：請先檢查其帳本（ledger）紀錄，再決定是否重新執行。

## 部署 {#deployment}

### 堆疊部署與回滾 {#stack-deployment-and-rollback}

使用 `omnitron stack start <project> <stack> --release <id>` 來部署已建置的發行版本（release）。要回復至先前版本，請使用相同的工作流程並帶入經檢視的先前版本 ID。准入（admission）驗證、適用的傳輸檢查與就緒度驗證依然適用。針對本機堆疊，請參閱[釘選本機堆疊](./releases.md#pin-a-local-stack)以了解前置準備、受控切換與回滾作法。

`omnitron deploy app` 與 `omnitron rollback` 是保留的拒絕指令：它們會在不更動應用程式的情況下以非零狀態碼結束。先前的單一應用程式路徑只能重新啟動目前的程式碼，無法安裝指定版本或還原早期產物。對應的 RPC 變更操作也會在修改資料庫或處理程序之前予以拒絕。歷史紀錄中若接受策略標籤，並不代表系統支援滾動（rolling）、藍綠（blue-green）或金絲雀（canary）發布。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

僅建置應用程式產物，而不進行分發或啟動。若要連同原始碼提交、資訊清單（manifest）與閘門（gate）一併建置發行版本，請使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

顯示執行中堆疊的 Tor 隱藏服務（hidden-service）onion 位址。此為頂層指令；無任何旗標參數。

## 基礎架構 {#infrastructure}

管理依據各應用程式的 `omnitronConfig.infrastructure` 所佈建的基礎架構容器（Postgres / Redis / MinIO / 自訂）。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 佈建並啟動所有基礎架構服務 |
| `omnitron infra down` | 移除目前獨立（standalone）設定所擁有的容器並保留其資料卷（volume）。舊版 `--volumes` 選項會被拒絕。 |
| `omnitron infra status [--stack <project>/<stack>]`（別名 `infra ps`） | 檢查目前主機，或解析已註冊的堆疊並顯示其本機容器或遠端逐節點觀測狀態。[讀取清冊資訊](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 檢視單一或所有基礎架構服務的日誌 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 開啟本機堆疊的 PostgreSQL Shell，或執行單次 SQL 查詢。該指令會回傳用戶端的結束狀態碼。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 開啟本機堆疊的 Redis Shell，或在指定的資料庫中執行 Redis 指令。 |
| `omnitron infra migrate [app] [--dry-run]` | 在獨立生態系中，將所選應用程式解析為套件遷移指令碼，並依相依性順序對每個套件執行一次。可使用 `--dry-run` 預覽套件清單。執行失敗的指令碼會中止後續流程並指出對應的應用程式。 |
| `omnitron infra reset --yes` | 使用現有的資料卷重新建立所擁有的容器。 |

直接變更基礎架構需要獨立（standalone）安裝環境。對於宣告了具名堆疊的專案，請使用專案與堆疊生命週期來佈建或移除容器。已納入（enrolled）的節點必須透過叢集生命週期協定取得准入。直接操作容器時，會在移除前驗證所有權並使用觀測到的 Docker ID。

## 管線（Xec 自動化） {#pipelines-xec-automation}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | 離線驗證 JSON 定義檔及其相依性圖表。 |
| `omnitron pipeline list` | 列出所有管線 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 建立 JSON 定義檔，或在不覆寫並行編輯的前提下替換經檢視的修訂版本 |
| `omnitron pipeline run <id> [--params-file <file>]` | 讀取目前的修訂版本並送出執行 |
| `omnitron pipeline status <runId> [--json] [--output]` | 檢視步驟、嘗試次數、狀態，以及選擇性保留的輸出內容 |
| `omnitron pipeline cancel <runId>` | 請求取消並等待所屬執行作業結束 |

所有管線 RPC 方法皆需要 `admin` 權限。參數僅作為資料傳遞，而非原始碼替換。失敗、已取消與中斷的執行會使狀態指令回傳非零的結束狀態碼。有關定義、限制與復原行為的詳細資訊，請參閱 [Xec 自動化](./automation.md)。

## 備份 {#backups}

| 指令 | 效果 |
| ---- | ---- |
| `omnitron backup create [database]` | 備份單一資料庫；若未指定引數，則備份所有在本機佈建的堆疊資料庫 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 擷取單一儲存貯體目前的物件內容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 擷取單一堆疊的洋蔥（onion）身分識別資訊 |
| `omnitron backup full` | 走訪此主機上的堆疊資料庫、宣告的 MinIO 儲存貯體、Tor 金鑰與常駐程式狀態 |
| `omnitron backup list` | 列出備份及其 ID、堆疊、目標與儲存貯體 |
| `omnitron backup restore <id>` | 還原至已記錄的來源位置 |
| `omnitron backup schedule <target> <cron>` | 排程單一資料庫、`all` 資料庫或 `full` 完整備份輪次 |
| `omnitron backup schedules` | 顯示已設定的排程、最新執行結果與下次執行時間 |
| `omnitron backup unschedule <target>` | 移除排程 |

若要在定期執行的 `all` 或 `full` 輪次中略過某個本機資料庫，請在擁有該排程的常駐程式上設定[排程資料庫排除項目](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 會標示僅供手動備份的資料庫。其 JSON 輸出包含已載入的 `scheduledDatabaseExclusions` 以及每個輪次的 `excludedDatabases`。手動執行 `omnitron backup create catalog/dev/cache` 仍會擷取所選的資料庫。

資源備份請明確指定專案與堆疊。當應用程式寫入端停止時所保留的基礎設施仍可定址。常駐程式會驗證容器擁有權並使用其不可變 ID。封存索引會記錄專案、堆疊與儲存貯體；還原作業會拒絕無法使用的來源，而不會改選其他堆疊。不含來源中繼資料的舊版封存檔需要剛好只有一個符合條件的本機目標。舊版物件封存檔則對應至 `storage` 儲存貯體。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

建立與還原備份皆需要管理員權限。CLI 與 Console 用戶端共用 `OmnitronBackups` Netron 合約；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 輪次會獨立回報每個目標，包含未宣告的儲存貯體清冊與失敗項目。其範圍涵蓋接收請求之常駐程式上已佈建的資源，不會自動聯繫遠端常駐程式。MinIO 儲存貯體清冊來自堆疊宣告的 `buckets`。明確的成品（artifact）擷取可指定同一個已佈建服務上的其他儲存貯體。

物件內容會以受限的並行度透過共用備份管線進行串流傳輸。每次操作皆擁有私有的憑證目錄；憑證不會出現在主機指令引數中。只有在傳輸與封存驗證完成後，才會發佈快照。複製期間若清冊發生變更、遇到不支援的物件名稱，或名稱在可攜式檔案系統上發生衝突，都會明確觸發失敗。

這些物件封存檔僅保留目前的位元組資料，不包含 S3 版本歷史記錄、原則、物件中繼資料或標籤。完整輪次並非跨服務的不可分割（atomic）快照。當需要應用程式層級的一致性時，請先靜止寫入端。還原會覆寫已封存的鍵值、保留其他鍵值不動，且需要目標儲存貯體已存在。如果還原過程中斷，請先協調目標端再恢復寫入端運作。

資料庫傾印使用私有暫存檔案，並為本機處理程序、壓縮、檔案寫入與發佈作業共用單一期限。預設的資料庫傳輸預算時間為每次傾印或還原 30 分鐘。請依據[資料庫備份原則](./configuration.md#database-backup-policy)在每個常駐程式上進行設定。目標檔案會以獨佔方式建立，絕不會覆寫既有的檔案。在確認發佈成功之前，會先將檔案內容與所屬目錄同步至磁碟。若無法確認發佈或建立索引，系統會保留完整的目標檔案，並在錯誤訊息中指出該檔案名稱與不確定狀態。請先檢查該路徑與備份索引，再重複執行操作。

歷史 `.meta.json` 記錄只會在 SQLite 索引耐久確認相同的身分與中繼資料後才會移除。發生資料庫錯誤、記錄衝突或檔案移除失敗時，會保留來源檔案以供後續重試。這能保護索引完整性，但並不驗證封存檔是否能還原其應用程式資料。

失敗的請求、部分擷取以及空的擷取輪次都會回傳非零的 CLI 結束狀態碼。還原與排程變更操作需要明確的確認回應。讀取指令會區分缺少診斷資料與空索引的情況，且在沒有任何備份或排程時，仍會顯示未受涵蓋的堆疊。先前失敗的排程輪次在原本成功的狀態查詢中仍會保留為警告訊息。

`omnitron backup schedules` 會在排程與其最近執行結果旁回報有效的資料庫傳輸預算時間；`--json` 則會回傳相同的診斷資料。超出預算時間視為操作失敗，絕不會成為成功的部分備份。PostgreSQL 還原作業會忽略個人的 `psql` 啟動檔案，並在遇到第一個 SQL 錯誤時停止。無論是 SQL 錯誤或逾時，都不會復原已套用至目標的陳述式：還原並非單一交易（transaction）。請保持寫入端停止並檢查目標狀態，再決定要重新還原或採用其他復原方式。

本機 Docker 用戶端結束執行，並不代表其容器內的指令已經停止。管線會回報未解決的清理狀態，而不會斷言程序已終止。資料庫預算時間適用於此常駐程式上的每次 PostgreSQL 傾印或還原；S3 傳輸與 Tor 封存檔則各有獨立限制。目前尚未實作個別資料庫的覆寫設定，以及經過驗證的容器內 exec 終止機制。

### 檢查並協調單一操作 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起提供。**這些指令公開了既有的 `OmnitronBackups` 操作合約。它們使用與控制器相同的回執（receipt）；沒有獨立的 CLI 工作登錄表。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 會列出尚未完成的備份與還原嘗試。若提供完整的 UUID，則會讀取該次嘗試，包含其終止歷史記錄。檢查作業為唯讀操作。取消與協調需要管理員權限，且必須提供所檢查的精確修訂版本（revision）。過時的修訂版本會直接失敗，而不會擷取較新的版本並重複執行該動作。

`reconcile` 會觀察同一次執行；它絕不會重複執行傾印或還原。`cancel` 會要求擁有者停止該次嘗試並等待其有限時間內的確認。成功的協調可能會回傳一個**失敗（failed）**的備份：這表示已確認該次執行停止，而非已建立封存檔。未完成或未知的結果會回傳非零結束碼與 `BACKUP_OUTCOME_UNCONFIRMED`，並在 JSON 錯誤中包含完整回執。未經審查的嘗試會保留其資源宣告（resource claim）。當封存檔建立未獲確認時，這兩個指令都不會升級不完整的封存檔，也不會憑空建立容器 ID。

在包含 `982499fb` 建置版本的後端中，逾時的資料庫傳輸會帶有代碼 `BACKUP_DEADLINE_EXCEEDED`。在採取行動前請先讀取其 `state`。`failed` 回執確認執行已經結束；`unknown` 回執表示已超過期限且執行仍需要協調。操作 UUID 會將該回執連結至包含傳輸階段與封存位元組數的常駐程式診斷資訊。在較早的建置版本上，當回執僅回報 `BACKUP_FAILED` 時，請查詢對應的排程輪次或常駐程式錯誤記錄。

### 審查未知狀態的備份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起提供。**當執行器協調無法確定資料庫備份的結果時，管理員可以使用 `omnitron backup acknowledge` 來允許新的備份，而不需斷言舊的備份是否成功、失敗或已停止：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

此指令會在原始回執中記錄已驗證的執行者、原因、時間戳記與審查的修訂版本。其狀態仍維持 `unknown`；沒有完成證據或經過認證的封存檔。既有的封存檔與未解決的暫存檔案會保持完整。舊的操作 ID 無法再次執行。**新的**備份 ID 可以宣告該資料庫，但對該資源的還原及其他影響操作仍會被封鎖，直到原生協調確認舊的執行已停止或不存在為止。當控制器仍擁有該次嘗試或正在準備執行時期交接時，會拒絕此審查操作。`backup operations` 會繼續顯示已審查的未知嘗試。

零結束狀態碼僅確認該審查已提交。若回應遭到中斷，請檢查原始回執，而非使用較新的修訂版本重複提交相同的決定。取消與協調仍保留各自的結果檢查機制。

對於早於此 RPC 版本的控制器，`--offline` 會使用相同的操作日誌。這需要所有受管理的服務都已透過正常生命週期停止、具備已記錄擁有者的正常關機與原生處理程序證據，以及所選執行時期支援備份審查。此指令本身**不會**停止服務。在執行此路徑前，請先準備好維護時段與回滾（rollback）方案；在支援此功能的控制器上，正常的線上指令不需要關機。

一旦記錄了審查，執行時期選擇、後端替換與復原作業都會拒絕無法保留其歷史記錄與還原限制的控制器。即使應用程式發行版本或執行擁有者退回先前版本，回滾仍必須保留相容的後端。這是一項准入（admission）決策，而非修復遺失的執行回執。

排程會在常駐程式重啟後保留；常駐程式停止期間不會執行排程。進行中的擷取、還原與排程保留作業會阻擋後端交接。準備交接階段會暫停排程准入，而中止的交接則會重新啟用已保存的排程。

Omnitron 0.4.9 也對明確的 `OmnitronBackups.deleteBackup` 操作加上了隔離防護。封存檔移除為非同步執行，因此刪除大型檔案不會阻斷 RPC 或心跳（heartbeat）。單一封存檔的還原與刪除會依序序列化執行；彼此獨立的封存檔則維持獨立。刪除操作只會在檔案與索引項目都移除後才會獲得確認。若發生失敗，請在重試前檢查回報的 ID：檔案可能已經不存在，而索引則保留了尚未完成的清理狀態。列出備份清單絕不會隱含完成該次刪除作業。

## Kubernetes {#kubernetes}

| 指令 | 效果 |
| ---- | ---- |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 調整 Deployment 的副本規模 |

## 節點（基礎設施機器） {#nodes-infrastructure-machines}

註冊實體／虛擬機器以用於機群維運與遠端部署。與 `remote daemons` 不同，節點是 SSH 目標，不一定會執行守護行程。

| 指令 | 效果 |
| ------- | ------ |
| `omnitron node list`（別名 `ls`） | 已註冊的節點與最後觀測到的連線狀態。`--json` 會在 `data.nodes` 中回傳完整 ID。 |
| `omnitron node add ...` | 註冊節點（請參閱下方旗標） |
| `omnitron node update <id> ...` | 更新節點 |
| `omnitron node remove <id>`（別名 `rm`） | 移除節點 |
| `omnitron node check [id]` | 連線檢查（若省略則檢查所有節點） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 金鑰 |
| `omnitron node reconcile <node>` | 檢查歷史未驗證指標；僅限管理員 |
| `omnitron node alert-drill <node> [--reconnect]` | 從一個已納管的工作者排程並驗證[標記測試事件](./observability.md#alert-drill)。需要管理員權限。 |

使用 `omnitron --json node list` 進行機群自動化作業。每個節點都會包含其完整 ID、端點、執行時期、標籤與最新狀態。若狀態為 null，代表控制器尚未有任何觀測結果。此指令同樣適用於較舊版本的控制器。

在 SSH 金鑰驗證方面，節點登錄庫會保存檔案參照或已加密的私鑰。讀取或編輯節點時，內嵌金鑰會顯示為 **Keep stored key**。變更節點的主機、連接埠或 SSH 帳號時，必須明確選擇憑證。既有的內嵌金鑰會在啟動期間移至保險庫（vault）。若保險庫無法使用，系統會保留原始憑證以供復原，並由控制器回報待處理的遷移項目。

除非提供 `--restore`，否則 `node reconcile` 為唯讀操作。它會使用原始時間戳記、數值與正規化標籤，將保留的來源取樣與 PostgreSQL 進行比對。相符的取樣會重複使用；遺失的取樣則會透過 Titan 的持久性儲存交易進行還原。來源端只有在該交易提交後才會接受證明。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 預設為 `1`，接受範圍為 `1..2000`；單頁最多包含 256 筆項目與 2 MiB。JSON 輸出會包含計數、未解析的來源資料列與 `continuation` 物件。可使用 `--after`、`--through` 與 `--epoch` 接續其 `after`、`through` 與 `epoch`。確認失敗後，請重試相同的游標。重複執行已完成的修復不會產生新的取樣。

來源端必須支援對帳協定。沒有未驗證項目的較舊節點會以無操作（no-op）回應。對於存在資料缺口的較舊節點，請準備相容的更新或經過審查的維護工作者；此指令不會在背景靜默執行 SSH 程式碼。請參閱[歷史指標對帳](./cluster.md#reconcile-historical-metric-receipts)。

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

搭配 `--ssh-secret-stdin` 時，互動式終端機會顯示遮罩提示：按下 **Enter** 會送出密碼或金鑰密語，按下 **Ctrl+C** 則會取消而不變更節點。透過管線輸入時會讀取至 EOF；結尾的單一 LF/CRLF 會被移除，但空白字元會予以保留。輸入上限為 64 KiB。機密資訊絕不會作為命令列引數傳遞。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

在執行 `node update` 時，除非 `--ssh-auth` 明確變更驗證方式，否則機密資訊屬於該節點已註冊的驗證方法。因此，既有的金鑰驗證節點可直接接收金鑰密語，無須重複指定 `--ssh-auth key`。

## Webapp（Console UI） {#webapp-console-ui}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron webapp build` | 建置 React + Vite 套件組合 |
| `omnitron webapp start [-f]` | 啟動 Console 並啟用自動啟動；`-f, --force` 會明確取代此執行個體所擁有的容器 |
| `omnitron webapp stop` | 停止此執行個體的 Console 並停用自動啟動 |
| `omnitron webapp status` | 讀取容器的狀態與發布位址 |
| `omnitron webapp open` | 開啟 Console，必要時會暫時啟動它而不變更自動啟動設定 |

Omnitron 0.4.13 為 CLI 與守護行程提供統一的 Console 生命週期。啟動時會使用提供服務的守護行程本機管理員 Socket，及其已設定的連接埠與發布原則。Status 與 stop 會獨立檢查 Docker，因此後端失敗並不會妨礙停止其 Console。進行中且經審查的執行時期更新會保留 Console 變更權限，直到其收據達到終止狀態為止。這些本機生命週期操作皆使用原生 macOS/Linux 鎖定機制。

這五個指令皆支援全域 `--json`。建置輸出包含 `distPath` 與 `durationMs`；建置器的子程序輸出會被擷取。Start 會回報觀測到的 `running`、`healthy`、`port`、`url` 與 `autoStart`；stop 會回報 `stopped` 與 `autoStart`。若 `autoStart` 為 null，表示不存在可供更新的已儲存守護行程設定。Open 會等待系統瀏覽器啟動器，並回報 `browserOpened` 以及是否先啟動了 Console。

生命週期錯誤會區分 `outcome: "not-started"`（例如守護行程不存在）、`"unknown"`（容器操作失敗且可能已造成部分變更），以及 `"applied"`（Console 動作已完成，但後續步驟如開啟系統瀏覽器失敗）。已套用的結果不會進行復原（rollback）。重試前請先檢查 `omnitron --json webapp status`。


## 知識庫（MCP） {#knowledge-base-mcp}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron kb mcp` | 為 AI 助理啟動 MCP stdio 伺服器 |
| `omnitron kb index [--full] [--watch]` | 重新為知識庫建立索引 |
| `omnitron kb status` | 知識庫索引健康狀態與統計資訊 |
| `omnitron kb query <question>` | 針對知識庫測試查詢 |

## 結束代碼 {#exit-codes}

| 代碼 | 意義 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般失敗（RPC 錯誤、設定錯誤等） |
| `2`  | 無法連線至守護行程 |
| `3`  | 授權失敗 |

搭配 `--json` 輸出使用，即足以驅動任何 CI 或代理程式管線。

## 使用技巧 {#tips}

- **`omnitron --json status | jq ...`** — 透過管線傳送至 jq，以進行任何可編寫腳本的檢查。
- **`omnitron logs my-app -f --grep error`** — 針對熱門模式縮小追蹤範圍。
- **`omnitron exec my-app users findById '"u_42"'`** — 注意引數需要加上引號的 JSON 字串。
- **在執行 `up` 前先執行 `omnitron status`** — 檢查目前已執行的項目可避免意外重複啟動。
- **`omnitron --json`** 在代理程式工作流程中使用 — 切勿剖析樣式化輸出，其格式並不穩定。

## 發行版本 {#releases}

`omnitron release` 會根據專案與執行時期提交建置並驗證構件。有關建置、認證、構件儲存傳輸與保留指令，請參閱[發行版本與驗證](./releases.md)。

使用 `omnitron release status <project>` 可查看目前的堆疊狀態、節點可達性與應用程式數量，以及其最後記錄的部署資訊。`--json` 會包含相同的證據。結束代碼 `2` 表示回應不完整，包含未回報的目前發行版本識別；切勿將其視為「未部署任何內容」。`release list` 與 `show` 描述的是控制器構件與稽核歷程記錄，並不代表這些構件目前正在執行。

`omnitron release status <project> --inspect-installed` 會對每個堆疊所保留的封存檔、啟動引導程式（bootstrap）及回報的框架建置進行明確的唯讀檢查。它不會重新啟動應用程式或變更其啟動證據。封存檔 SHA-256 與位元組數會識別每一個相符的型錄發行版本；任何修改、模糊比對與無法使用的節點後端皆會保持可見。JSON 會將這些結果保留在 `installed` 中，與已驗證的啟動收據及稽核歷程分開。相符的啟動引導程式僅為部分檢查，並非所有已安裝或已載入程式碼的證明。此操作開放檢視者（viewer）執行，並受節點、封存檔與時間上限的限制。

## 其他維運指令 {#additional-operational-commands}

| 指令 | 行為與重要選項 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在遠端堆疊上執行專案的帳號工具。`--username` 會建立帳號並將產生的密碼儲存於保險庫中；`--show` 與 `--census` 用於檢視。`--remove` 需要指定帳號 ID。角色模型與工具實作由專案自行提供。 |
| `omnitron stack maintenance <project> <stack> [action]` | 預設會讀取閘道器維護鎖定狀態。`on --minutes 15` 設定有時限的鎖定；`off` 則解除鎖定。 |
| `omnitron remote restart <alias> <app>` | 重新啟動已註冊遠端守護行程上的指定應用程式。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器帳號下納管已封裝的 Linux 建置。相同的匯入會重複使用不可變的型錄項目。 |
| `omnitron fleet rollout builds` | 列出型錄提交、架構、Node 版本與摘要。支援 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 儲存批次並開始資格驗證。`--stage` 會分發相符的型錄建置。`--apply` 會在所有節點通過資格驗證後提交計畫。`--wait` 會追蹤資格驗證或啟用進度。使用 `--request-id <uuid>` 進行冪等提交。 |
| `omnitron fleet rollout apply <id>` | 依計畫順序啟動經審查的受管後端更新。 |
| `omnitron fleet rollout status [id]` | 讀取已儲存的計畫與每台伺服器的結果。使用 `--wait` 進行追蹤。 |
| `omnitron fleet rollout reconcile <id>` | 根據目前的節點證據檢查不確定的結果。 |
| `omnitron fleet upgrade [nodes...]` | 在已註冊的節點上建置並安裝 Omnitron。請先從 `--dry-run` 開始；`--keep` 控制保留的版本數量。若工作樹有未提交的變更，則需要 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 產生保險庫機密且不印出其值。`--bytes` 接受 16–1024，預設為 32；`--encoding` 接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在保險庫金鑰之間複製值且不印出內容。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 產生配對的 RPC 密碼與 bitcoind 驗證值。需要 `--user-key` 與 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 檢查遠端主機服務而不進行變更。可重複使用的選取器：`--unit`、`--path`、`--snap`、`--config`。會拒絕存取憑證設定金鑰。 |
| `omnitron audit` | 依最新優先順序列出控制平面變更。可使用 `--action`、`--resource`、`--actor` 與 `--before` 進行篩選。使用 `--before-id <entry-id>` 接續分頁；切勿同時混用這兩個游標選項。`--limit` 接受 1–500，預設為 50。 |

帳號清理模式屬於專案工具的範疇：`--leftovers` 會執行清查（census），`--leftovers rehearse` 會在回滾的交易中預覽移除結果，而 `--leftovers apply` 則會請求已提交的移除操作。套用清理前，請先檢視清查結果與專案原則。

機群計畫收據會公開每個目標的 `backupOperations`。在套用計畫前，CLI 與 Console 會顯示其 ID、修訂版與資源。已完成的封存檔仍可使用。已結束的嘗試無須取消；已變更或新增的進行中嘗試則需要重新審查。自動復原不具備取消計畫後才啟動之備份的權限。

## 機群復原與主機入口 {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 會要求選定的節點根據其收據復原套件包啟用狀態。請使用相關操作產生的收據；復原並非全新發佈，也不是用來部署任意檔案的指令。

`omnitron infra ingress` 會獨立於應用程式堆疊之外，管理由主機擁有的入口（ingress）。`status` 會讀取已設定與觀察到的世代（generation）；`recover` 會復原中斷的發佈作業。以資訊清單（manifest）驅動的操作會使用預期的世代來進行比較並交換（compare-and-swap）檢查，因此過時的計畫無法覆寫較新的擁有者狀態。請查閱 `omnitron infra ingress --help` 以瞭解可用的操作，並提供屬於目標主機與擁有者的 JSON 資訊清單。

在進行受控維護時段時，請保留擁有者的網域、TLS 與保留連接埠，並為每個路由的 locations 使用 `[{ "path": "/", "deny": 503 }]`。在變更其服務或靜態掛載之前，請先進行驗證並套用。HTTPS 會傳回 `503`、`Retry-After: 60` 與 `Cache-Control: no-store`；其他擁有者則會保留其路由。請保留先前的世代與維護擁有者修訂版本，以供 `infra ingress restore` 使用。僅在私人就緒檢查通過後才開放流量。還原入口只會變更路由，不會影響應用程式處理程序或資料。維護狀態會在背景程式重新啟動後持續保留，直到明確執行發佈或還原為止。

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

請參閱 [Console 存取](./access.md) 以瞭解密碼輸入、帳號分頁與原子性角色變更。請參閱 [SSH 工作區](./terminal.md) 以瞭解獨立驗證的主機金鑰釘選（host pins）、工作階段擁有權與 `Ctrl+]` 斷線操作。

| 指令 | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在離線啟用（commissioning）主機上簽署已檢閱的註冊資訊。請提供 `--key-file` 與 `--output` 以寫入公開的已簽署註冊資訊。[擁有者復原](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 來自執行中背景程式的有效 RPC 權限 |
| `omnitron access users` | 安全的帳號目錄，附帶接續游標（continuation cursor） |
| `omnitron access create` | 建立帳號，並從隱藏提示或標準輸入（stdin）讀取密碼 |
| `omnitron access role` | 比較並交換角色變更與工作階段撤銷 |
| `omnitron access revoke` | 撤銷帳號的工作階段 |
| `omnitron node ssh-key` | 檢查或明確信任主機指紋 |
| `omnitron node ssh` | 透過 Xec 的互動式殼層 |
| `omnitron terminal list` | 列出此呼叫端擁有的工作階段 |
| `omnitron terminal close` | 關閉擁有的終端機 |

## 檔案工作區 {#file-workspace}

`omnitron files` 共用經過稽核的 Console 檔案服務。指令包含 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 與 `upload-abort`。所有指令皆支援 `--json`；受檢查的變更操作會使用觀察到的 `--version`。針對單一目錄，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 可明確選擇封存檔案或還原後的資料夾；`archive-formats --node <source> --to-node <destination>` 會探測該對節點。請參閱 [檔案工作區](./files.md) 以瞭解旗標、範例、擁有權、限制與復原機制。

堆疊停止／狀態的 JSON 包含具持久性的 `stopOperation`，其中附帶每個節點的確認狀態。遺失的回覆屬於未確認狀態，CLI 會以失敗狀態結束，直到所有必要節點皆確認停止為止。請參閱 [已確認的堆疊停止](./projects.md#confirmed-stack-stops) 以瞭解重試、現有配置繫結與升級先決條件。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md) — 各元件的職責
- [背景程式](./daemon.md) — `up` / `down` 實際執行的操作
- [服務參考](./services-reference.md) — 每個 CLI 指令對應的 RPC 介面
- [Console](./console.md) — 對應的圖形化使用者介面（GUI）
