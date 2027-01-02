---
id: "zh-tw/omnitron/automation"
slug: "/zh-tw/docs/omnitron/automation"
title: "Xec 自動化"
description: "透過 Console 與 CLI 撰寫、審查、執行並檢視受邊界約束的 Xec 管線。"
locale: "zh-tw"
canonicalId: "omnitron/automation"
canonicalSha256: "680332c5fa682141"
---

# Xec 自動化 {#xec-automation}

在 Console 中使用 **Pipelines** 來建立自動化、檢視其來源與目標、帶入參數執行，並檢視每個步驟。定義歸屬於守護行程（daemon）。自 0.4.13 起，選取專案或堆疊會顯示以其為釋出或部署步驟目標的定義。每次執行皆使用在核准進入（admission）時擷取的目標。Omnitron 工作區包含純 Shell 定義以及未記錄目標的較早執行紀錄。後端會在每項操作上檢查操作人員的授權。CLI 呼叫相同的 `OmnitronPipelines` 服務。Omnitron 負責權限控管、持久化執行狀態與呈現；`@xec-sh/ops` 負責執行圖（execution graph）、重試與取消；`@xec-sh/core` 負責本機與 SSH 處理程序執行。

此執行器僅供受信任的管理員使用。獨立的子處理程序可防止指令碼阻塞守護行程的 JavaScript 事件迴圈，但**並不會**對其檔案系統、網路或作業系統權限進行沙箱隔離。請勿將本機守護行程 Socket 或此執行器提供給不受信任的代理程式。請參閱[代理程式整合設計](./agents.md)。

在 Omnitron 0.4.15 中，Console 相依性編輯器可讓您使用鍵盤連接管線步驟並檢視其前置步驟。它會儲存與 CLI 所讀取相同的 `dependsOn` 邊緣，且伺服器會在儲存前檢查該圖形。其他工作流程操作與持久等待的驗收標準列於[工作流程執行時期合約](./workflow-runtime.md)。

若需處理磁碟空間事件、閾值、本機通知及將任務指派給 Studio 成員，請開啟 **Flows**。流程（flow）可請求審查或啟動已核准的僅限釋出管線。[事件流程](./flows.md)

## 第一個自動化 {#first-automation}

將以下內容儲存為 `inspect.json`，並將工作目錄替換為現有的專案目錄：

```json
{
  "name": "inspect-runtime",
  "description": "Inspect a runtime before planning a change",
  "steps": [
    {
      "name": "runtime",
      "kind": "xec",
      "cwd": "/srv/projects/example",
      "timeout": 30000,
      "run": "const label: string = String(params.label ?? 'runtime'); console.log(label); await $target`node --version`;"
    }
  ]
}
```

```bash
omnitron pipeline check inspect.json
omnitron pipeline save inspect.json
omnitron pipeline list
omnitron pipeline show <pipeline-id>
omnitron pipeline run <pipeline-id> --params-file parameters.json
omnitron pipeline status <run-id> --output
omnitron pipeline status <run-id> --json [--shell-receipt [sha256]]
omnitron pipeline cancel <run-id>
```

其他專用管線指令包括用於備份驗證與遷移復原資格認證的 `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 與 `omnitron pipeline qualify-recovery <verifier> <input>`。

`parameters.json` 包含一個 JSON 物件，例如 `{"label":"candidate"}`。請將私密參數檔案保留在版本控制之外。參數值會以資料形式傳遞，並在執行紀錄中顯示為 `[provided]`。這並不會使刻意列印或複製機密資訊變得安全。

每個管線指令皆支援全域 `--json` 旗標或 `OMNITRON_OUTPUT=json`。成功的請求會在 stdout 輸出一個 `{ok: true, data: ...}` 物件；請求失敗則會在 stderr 輸出 `{ok: false, error: ...}`。針對失敗、已取消或中斷之執行的狀態查詢仍會傳回其紀錄，並搭配結束代碼 1。

若要在不取代現有自動化身分識別或執行紀錄的情況下進行更新，請先在 `omnitron --json pipeline list` 中檢視其定義與 `revision`，然後執行：

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

此更新會在資料庫交易中比對該 `revision`。若有其他編輯者變更了定義，儲存將會失敗且不會覆寫對方的修改。Console 會傳送編輯器開啟時載入的 `revision`，並在發生衝突時保留您的草稿。請重新開啟目前定義並協調雙方編輯後再儲存。當名稱有歧義時，請優先使用 ID。

## 持久請求 {#durable-requests}

**自 Omnitron 0.4.13 起提供。**
使用這些指令前，請一併更新控制器及其用戶端。新用戶端需要 `prepareRun` 與 `startRun`；它們不會靜默退回至舊版守護行程的非冪等執行端點。

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

使用 `omnitron pipeline start` 核准進入已儲存的請求。請在分派前產生並保留 UUID。準備作業（preparation）會將一筆請求儲存為 `awaiting-review` 狀態，並繫結至該定義修訂版本（revision）及對其參數的私密金鑰承諾（keyed commitment）。此階段不會執行任何指令，也不會佔用任何工作處理程序（worker）。請從該紀錄讀取 `review.digest`，審查定義後，再使用該摘要與相同參數啟動同一個 ID。參數值需重新提供；它們不會被複製進核准進入紀錄中。其他管理員亦可進行核准；回執（receipt）會區分 `triggeredBy` 與 `startedBy`。

Console 採用相同的操作順序：**Run → Prepare request → Run automation**（執行 → 準備請求 → 執行自動化）。關閉對話框會將待處理請求保留在紀錄中。您可透過 **Review request** 重新開啟它，或在不啟動工作的情況下將其取消。MCP 公開相同的 `pipeline.prepare`、`pipeline.start` 與 `pipeline.status` 操作。這些仍是管理工具，而非供不受信任代理程式使用的沙箱。

條件式資料庫更新只會認領一次請求。若回覆遺失，請查詢其 ID 或使用相同的摘要與參數重複執行 `start`。已完成的回執在守護行程重新啟動後仍可恢復。若使用不同的管線、修訂版本或參數集重複請求，將會遭到拒絕。已編輯的定義會使尚未啟動的審查失效；請針對新定義準備新的請求。

已註冊的釋出專案在守護行程的八個執行上限內，各自擁有兩個執行的限制。未限定範圍的 Shell 與 TypeScript 管線則共用另一組兩個執行的額度。等待審查的請求不會佔用執行槽位，因此其他專案可以獨立完成。容量拒絕會使原始請求維持在等待審查狀態；它不會建立替代指令，也不會靜默排入無界限的佇列任務。

## 繼續中斷的執行圖 {#continue-an-interrupted-graph}

Omnitron 會私密保留核准進入時的確切定義。變更可編輯的自動化並不會改變既有的執行。在中斷發生後：

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` 會檢視接收端證據；`omnitron pipeline resume` 則會從已審查的檢查點繼續執行。`recovery` 會列出 `completed`、`pending` 與 `blocked` 步驟。恢復執行前請先讀取其目前的 `digest`。已確認的步驟絕對不會再次執行。沒有持久化分派紀錄的步驟會在現有的 Xec 圖形中繼續執行。已啟動但影響未知的 Shell、TypeScript 與已編譯進入點操作會阻斷繼續執行；系統不提供不安全的「強制成功」操作。協調（reconciliation）在接收端為唯讀操作，僅會更新本機證據。請提供原始參數；已儲存的私密承諾會拒絕不同的值。重複執行相同的恢復指令會傳回其既有的回執。過時的檢查點會遭到拒絕。

Console 在執行詳細資料中提供 **Inspect remote receipts**（檢視遠端回執）與 **Continue remaining steps**（繼續執行剩餘步驟）。MCP 使用 `pipeline.reconcile` 與 `pipeline.resume`，並套用相同的審查與權限檢查。這屬於步驟邊界復原，而非從 JavaScript 呼叫堆疊或任意指令碼中途恢復。定義歷史紀錄不會凍結任意的工作目錄。已封裝的釋出步驟仍保留其獨立的酬載驗證。當終端歷史紀錄遭刪除時，去重機制隨即結束。

## 協調遠端部署 {#reconcile-a-remote-deployment}

部署步驟會叫用一般的 ProjectService 堆疊生命週期，包括其釋出檢查、鎖定與節點傳輸。請在儲存此步驟之前，從正常的堆疊工作流程取得釋出資訊清單摘要（release manifest digest）與保留審查（preservation review）：

```json
{
  "name": "deploy-test",
  "kind": "deploy",
  "target": {
    "project": "sample",
    "stack": "test",
    "releaseId": "candidate",
    "manifestSha256": "<64-character-manifest-sha256>",
    "review": "<64-character-stack-preservation-review>"
  }
}
```

請將兩個摘要預留位置替換為經審查的值。目標必須為遠端或叢集堆疊。禁止覆寫 Shell、環境變數、工作目錄與重試設定：原生部署全權負責這些機制。請使用進階 JSON 編輯器（Advanced JSON editor）或 `pipeline save`；視覺化編輯器會保留該目標。

在分派前，該執行會持久化其預期的節點/應用程式/構件（artifact）集合。在回應遺失後，協調程序會從每個預期複本讀取最新的 **verified-launch** 回執。它會檢查生產者與消費者釋出版本、資訊清單、構件、已安裝目錄樹證據以及即時應用程式狀態。遺失的複本、變更的放置位置、遭修改的酬載與無法連線的節點將維持未確認狀態。僅憑選定的釋出版本與磁碟上的檔案無法確認部署正在運行。

相符的觀測結果具有 `observed-target` 依據：期望的釋出版本目前正在執行，但這並不能證明是哪一個請求觸發了它的啟動，也不能證明任意的業務效果已成功。協調永遠不會重新部署。一旦每個回執皆相符，請檢視新的復原摘要並繼續執行相依步驟。取消作業會停止後續步驟並等待已分派的原生操作完成穩定；它不會復原該部署。跨控制器發件匣（outbox）分派、任意連接器協調與恰好一次（exactly-once）業務效果仍不在支援範圍內。

## 步驟與目標 {#steps-and-targets}

| 欄位 | 說明 |
| --- | --- |
| `name` | 唯一的圖形索引鍵，1–80 個字元，可使用字母、數字、`_`、`.` 或 `-` |
| `kind` | 預設為 `shell`；`xec` 用於 TypeScript；`release` 用於釘選的已編譯進入點；`deploy` 用於經審查的遠端堆疊；`build-issuer` 用作釘選建置工作流程的第 0 步（其後接著不重試的相依本機 `xec` 步驟） |
| `run` | Shell 原始碼或 TypeScript 指令碼；在 release/deploy 步驟中省略 |
| `target` | Release：專案、堆疊、應用程式、構件與進入點；deploy：專案、堆疊、釋出 ID、資訊清單與保留審查 |
| `args` | 僅限 release 步驟：常值引數字串 |
| `cwd` | 現有的工作目錄；模組匯入會相對於此目錄進行解析 |
| `nodeId` | 已註冊的節點 ID；省略或設為 `local` 時選取本機機器 |
| `dependsOn` | 必須先完成的步驟名稱 |
| `timeout` | 步驟期限（毫秒）；預設為五分鐘，最長為 24 小時 |
| `retries` | 額外嘗試次數，0–5；僅可搭配可重複執行的操作使用 |
| `env` | 明確指定的環境變數項目 |
| `condition` | 簡短的參數運算式，例如 `params.enabled` 或 `params.stage == 'test'` |

Xec 指令碼會接收 `params`、用於本機指令的 `$` 以及用於所選目標的 `$target`。TypeScript 會在本機子處理程序中執行；選取遠端節點並不會將該直譯器移至該節點。遠端指令請使用 `$target`。伺服器會從節點登錄庫（node registry）與保存庫（vault）解析 SSH 憑證，並要求受信任的主機金鑰。瀏覽器絕不會收到任何憑證。

Shell 步驟會以 `OMNITRON_PARAMS` JSON 的形式接收參數。`{{parameter}}` 原始碼替換會遭到拒絕。不支援的條件與 cron/webhook 觸發器會遭到拒絕，而非靜默忽略；此版本僅支援手動觸發。Xec 會在任何步驟執行前驗證完整的相依性圖形。

自搭配 Xec Ops 0.11.4 的 Omnitron 0.3.5 起，SSH Shell 步驟會接收其宣告的環境變數與 `OMNITRON_PARAMS`。本機回呼（callback）仍可讀取控制器環境。請在擁有憑證與路徑的節點上進行設定。

## 執行釘選的發行版本 {#execute-a-pinned-release}

當操作必須執行已安裝應用程式發行版本中經編譯的成員時，請使用 `kind: 'release'`。該定義會釘選一個產生者構件（producer artifact）與相對於套件的進入點。Omnitron 會驗證所選的安裝，並透過現有的 Xec 執行器使用常駐執行擁有者的 Node。該定義不包含任何實體安裝路徑或直譯器路徑。

在其已註冊的編譯啟動進入點上執行的呼叫端，可透過公開執行時期 API 取得產生者身分：

```ts
import { verifyInstalledRuntime } from '@omnitron-dev/omnitron/runtime';
import type { PipelineDef } from '@omnitron-dev/omnitron/dto/services';

const runtime = await verifyInstalledRuntime(new URL(import.meta.url));
if (runtime.state !== 'verified') throw Error(runtime.reason);
const definition: PipelineDef = {
  name: 'publish-results',
  steps: [{
    name: 'publish',
    kind: 'release',
    target: {
      project: 'sample', stack: 'tools', app: 'publisher',
      artifact: runtime.producer,
      entry: 'dist/publish.js',
    },
    cwd: '/srv/sample-output',
    args: ['--checked'],
    timeout: 180000,
    retries: 0,
  }],
};
```

`artifact` 會記錄 `releaseId`、`manifestSha256`、`artifactSha256`、`producerApp`、`projectCommit` 與 `frameworkCommit`。匯入的構件會保留其產生者；該次執行則會另外記錄所選的使用者發行版本。該進入點必須是同一個已驗證閉包（closure）中的實體編譯 JavaScript 成員。引數為字面陣列元素；參數則以 JSON 形式保留在 `OMNITRON_PARAMS` 中。

在准許 pipeline 之前，請先透過一般堆疊生命週期準備並選取該發行版本。准許程序會在每次嘗試之前再次檢查安裝、來源身分、所選發行版本、宣告、環境與原生擁有者繫結。它不會安裝或準備缺少的構件、佈建基礎設施、變更發行版本選取或啟動應用程式。此合約支援獨立擁有的本地堆疊；遠端發行目標會遭到拒絕。在執行期間，它會保留已准許的擁有者。對於大型閉包而言，重複進行完整驗證可能會消耗較高成本。

請使用一般的 pipeline 儲存／執行指令或 Console 的進階 JSON 編輯器。儲存時會保留目標與引數。變更擁有者可能會改變已驗證的實體安裝，而不會改變邏輯定義、ID 或歷史紀錄；選取不同的產生者則需要明確的審查更新。執行詳細資訊會顯示每次嘗試的構件、已安裝目錄樹、執行檔、目標、原生擁有者生命週期、處理程序 ID 與環境指紋。環境變數值不會複製到該證據中。

發行步驟無法設定 `PATH`、`NODE_OPTIONS` 或 `NODE_PATH`。已驗證的應用程式會提供其僅限資源的 Node 選項。繼承或宣告的 `LD_*` 與 `DYLD_*` 載入器控制項目會遭到拒絕；Linux 函式庫路徑僅會從已驗證的閉包衍生。`cwd` 必須是絕對實體目錄，且應用程式輸出應置於不可變安裝目錄之外。

## 審查與權限 {#review-and-authority}

每個公開的 pipeline 方法都需要 `admin` 權限。呼叫時會重新驗證人類工作階段，包含其目前的帳號角色。敏感的變更作業在生效前必須寫入稽核意圖；若稽核寫入失敗，則會拒絕該操作。僅限擁有者使用的 Unix socket 仍維持為作業系統授權的管理介面。

執行審查會顯示來源、目標名稱與 ID、工作目錄、相依性、重試次數、條件與環境。在准許執行前，請先展開檢視每個步驟。

定義中帶有一個 SHA-256 `revision`。Console 會提交畫面顯示供審查的修訂版；CLI 則會在准許前立即擷取所選的定義。直接呼叫 RPC 與 MCP 的呼叫端在執行與更新時都必須提供 `expectedRevision`。如果來源、目標、環境或其他已儲存的定義欄位有所變更，准許作業會在插入執行紀錄前失敗。這是樂觀並行控制，而非獨立的多人核准工作流程。

每個步驟的歷史紀錄會記錄已准許定義的摘要、目標 ID、執行者、嘗試次數、時間、結果以及有上限限制的 stdout/stderr。新的准許作業會在內部保留序列化定義，以用於步驟邊界復原。它們不會封存任意工作目錄，也不會解析未知的外部影響。

## 升級現有整合 {#upgrading-existing-integrations}

在升級 pipeline 合約時，請審查已儲存的定義及其呼叫端：

- 步驟名稱為 1 至 80 個字元的穩定識別碼，可包含字母、數字、底線、點號或連字號。重新命名步驟時，請一併更新相依性參照。
- 直接呼叫 RPC 的呼叫端會擷取定義，並將其 `revision` 作為 `expectedRevision` 提交。在更新之前，請確認該回應中包含 `conditionalUpdates: true`；較舊的常駐程式會忽略額外的請求欄位，且無法強制執行更新前置條件。週期性操作員應釘選已審查的修訂版，並在發生衝突後停止派送，直到操作員審查變更為止；絕不可自動接受較新的定義。
- 請以資料參數取代來源字串插值，並移除不支援的觸發描述子。現有的外部排程器仍可繼續派送手動執行。
- 新的發行版本繫結整合會使用 `kind: 'release'` 與產生者構件身分。擁有者會解析實體執行檔。若現有的 shell 定義有比對絕對路徑或產生的 `PATH` 值，則需要另外審查的呼叫端與明確的條件式定義更新；此框架合約不會自動重寫它們。

在啟用週期性派送前，請先驗證已更新的定義。重新註冊定義與執行其部署或發佈步驟是分開的。

釘選的週期性應用程式不會自動釘選由 shell 步驟啟動的程式。請將一次性進入點隨應用程式一起封裝，並對這些編譯後的成員使用發行目標。請將可變資料目錄分開存放。派送端必須要求經過審查的目標、引數、環境與修訂版。切換至另一個產生者需要明確的條件式定義更新；在正式環境執行期間，絕不可默默接受已變更的 pipeline 或從開發簽出目錄編譯輔助程式。

## 進度與失敗處理 {#progress-and-failure}

Console 會顯示個別步驟的狀態、經過時間、嘗試次數、結束代碼與輸出。開啟任一執行即可查看詳細資訊；歷史紀錄表格只會擷取摘要，而不會下載每次執行的輸出。若重新整理失敗，資料會顯示為過時資料。在較窄的視窗中，詳細資訊會使用完整檢視區，而較長的程式碼／輸出仍會保持在其捲動區域內。

`omnitron pipeline cancel <run-id>` 會先記錄 `cancelling`，向進行中的工作發送訊號，並等待執行器終止後再回傳 `{ success, status?, unconfirmed? }`。取消作業不會復原遠端寫入，也無法證明已分離的遠端處理程序已經停止；取消後，相依步驟將不會啟動。如果取消 RPC 的回應遺失或失敗，CLI 與 Console 會透過 `getRunStatus` 讀取原始執行狀態來進行核對，而不會自動重試（`pipeline cancel` 會輸出 `{ runId, outcome: 'unconfirmed', observedStatus }` 並以結束代碼 `1` 結束）。對於處於 `cancelling`、`cancelled` 與 `interrupted` 狀態的執行，`pipeline status` 與 Console 的執行歷史紀錄／詳細資訊會警告操作員務必驗證遠端工作。常駐程式重新啟動時會將未完成的執行標記為 `interrupted`；它絕不會自動重播操作。在重試中斷的執行之前，請先檢查外部影響。

每個遠端步驟在派送前都會持久化記錄 `remoteOutcome: 'unconfirmed'`，在發生不確定性或失敗時中止重試，並且僅在確認結束時（`exitCode >= 0`、`xec` 為 `exitCode === 0`、未遭中止且未收到終止訊號）才會轉換為 `remoteOutcome: 'completed'`。`pipeline status` 會針對每個步驟印出 `· remote command <unconfirmed|completed>`。包含任何 `remoteOutcome === 'unconfirmed'` 步驟的執行會在簽發建置（issuer builds）上強制設為 `interrupted` 狀態、阻擋步驟接續與復原（`completedStep`/`recoverableStep`），並在 CLI、Console（部署活動中的 `Unconfirmed`）、`preparationFromRun` 與 `deploymentConfirmed` 中扣留 `releaseBuild` 與部署確認收據。

發行嘗試會保留 `prepared`、`started`、`completed` 或 `unconfirmed` 執行證據。若執行已開始但無法確認其繫結或持久化完成狀態，該次嘗試就會成為 `unconfirmed`，並拒絕自動重試。復原程序會將未完成的 prepared/started 嘗試標記為未確認，同時保留已完成的嘗試。缺少產生確認並不代表沒有發生任何影響。在明確重新執行之前，請先檢查相關影響。擁有者證明僅為一項觀測結果，而非作業系統處理程序租約，也不保證精確一次（exactly-once）執行。

本地處理程序群組與 Xec SSH 通道都會參與取消流程。刻意分離遠端處理程序的指令可能會在其 SSH 通道關閉後繼續存活；通道關閉並不能證明所有遠端副作用皆已停止。對於長時間執行的服務，請使用受管的 Omnitron 工作或明確可逆的操作手冊。

## SSH 擁有權與不確定影響 {#ssh-ownership-and-uncertain-effects}

Omnitron 負責授權、受信任的節點身分、持久化操作狀態、稽核與呈現。Xec 則負責 SSH 驗證、主機驗證、連線重複使用、通道、SFTP、轉發與取消。應用程式必須使用 Xec API 與公開型別，而非直接匯入其傳輸函式庫或新增平行的連線集區。

Xec 0.12 會區分 `outcome-unknown` 與已知的指令失敗：派送後遺失回應並不能證明操作是否已經執行。執行邊界會拒絕自動重播，並公開 `recoverable: false`。在明確重試之前，請先檢查遠端影響或核對操作收據。SFTP 中斷可能會在目標位置留下不完整的檔案；上傳／下載輔助程式並非不可分割的部署交易。Omnitron 的持久化操作模型必須透過 CLI 與 Console 完整保留這項區別。

[發行檢查清單](./release-readiness.md)會將此已驗證的來源候選版本與已安裝機群的行為區分開來。相依性發佈與協調啟用仍是獨立的步驟。現有應用程式不需要直接依賴 SSH 傳輸層。

## 資源上限 {#resource-bounds}

| 資源 | 上限 |
| --- | --- |
| 每個定義的步驟數 | 32 |
| 每個常駐程式的作用中執行數 | 8 |
| 每次執行的並行步驟數 | 4 |
| 每個步驟的原始碼大小 | 128 KiB |
| 參數 | 64 個純量 JSON 值，總計 16 KiB |
| 保留的 stdout/stderr | 每個串流與步驟 32 KiB |
| 歷史紀錄請求 | 最多 200 筆摘要 |

輸出持久化會進行節流並等待完成，透過施加背壓來避免啟動無上限的資料庫寫入。Xec 的 SSH 串流支援可寫入背壓，並避免第二次無上限的擷取。歷史紀錄會明確回報截斷情形。已知的參數／憑證值與私鑰區塊會經過遮罩處理；遮罩僅為盡力而為的防護機制，無法取代機密隔離。

常駐程式會透過現有的 Titan 指標路徑公開具上限標籤的執行計數器與持續時間直方圖。程式碼、使用者參數與執行 ID 不會作為指標標籤。如需查詢訊號的說明，請參閱[可觀測性](./observability.md)；如需了解有效權限授與，請參閱 [Console 存取](./access.md)。
