---
id: "zh-tw/omnitron/automation"
slug: "/zh-tw/docs/omnitron/automation"
title: "Xec 自動化"
description: "透過 Console 與 CLI 撰寫、審查、執行與檢視具邊界控制的 Xec 管線。"
locale: "zh-tw"
canonicalId: "omnitron/automation"
canonicalSha256: "441c5a8af56832b5"
---

# Xec 自動化 {#xec-automation}

在 Console 中使用 **Pipelines** 來建立自動化流程、檢視其來源與目標、帶入參數執行，以及檢查每個步驟。定義歸屬於守護程序（daemon）。自 0.4.13 起，選取專案或堆疊（stack）會顯示其發佈或部署步驟以該專案或堆疊為目標的定義。執行作業會使用在准入（admission）時擷取的目標。Omnitron 工作區包含僅限 shell 的定義，以及未記錄目標的較早執行紀錄。後端會在每次操作時檢查操作員授權。CLI 會呼叫相同的 `OmnitronPipelines` 服務。Omnitron 負責權限控管、持久化執行狀態與呈現；`@xec-sh/ops` 負責執行圖（execution graph）、重試與取消；`@xec-sh/core` 負責本機與 SSH 處理程序執行。

此執行器僅供受信任的管理員使用。獨立的子處理程序可防止腳本阻塞守護程序的 JavaScript 事件迴圈，但**並不會**對其檔案系統、網路或作業系統權限進行沙盒隔離。切勿將本機守護程序 socket 或此執行器提供給不受信任的代理程式。請參閱[代理程式整合設計](./agents.md)。

在 Omnitron 0.4.15 中，Console 相依性編輯器可讓您連接管線步驟並透過鍵盤檢視其前置步驟。它會儲存與 CLI 所讀取相同的 `dependsOn` 邊（edge），且伺服器會在儲存前檢查該圖表。其他工作流程操作與持久等待的驗收標準，請參閱[工作流程執行時期合約](./workflow-runtime.md)。

若要處理磁碟空間事件、閾值、本機通知及將任務指派給 Studio 成員，請開啟 **Flows**。流程可請求審查或啟動已核准的僅限發佈管線。[事件流程](./flows.md)

## 第一個自動化流程 {#first-automation}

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
omnitron pipeline save inspect.json
omnitron pipeline list
omnitron pipeline run <pipeline-id> --params-file parameters.json
omnitron pipeline status <run-id> --output
omnitron pipeline status <run-id> --json
omnitron pipeline cancel <run-id>
```

`parameters.json` 包含一個 JSON 物件，例如 `{"label":"candidate"}`。請將私密參數檔案保留在版本控制之外。參數值會以資料形式傳遞，並在執行歷史紀錄中顯示為 `[provided]`。這並不代表刻意列印或複製機密資料就是安全的。

每個管線指令皆支援全域 `--json` 旗標或 `OMNITRON_OUTPUT=json`。成功的請求會在 stdout 輸出一個 `{ok: true, data: ...}` 物件；失敗的請求則會在 stderr 輸出 `{ok: false, error: ...}`。查詢失敗、已取消或已中斷執行的狀態時，仍會傳回其紀錄，且結束代碼為 1。

若要更新現有的自動化流程而不取代其身分識別或執行歷史紀錄，請先在 `omnitron --json pipeline list` 中檢視其定義與 `revision`，然後執行：

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

更新作業會在資料庫交易中比對該修訂版本。若有其他編輯者變更了定義，儲存將會失敗而不會覆寫對方的修改。Console 會傳送開啟編輯器時載入的修訂版本，並在發生衝突時保留您的草稿。請重新開啟目前的定義，協調雙方的編輯內容後再重新儲存。當名稱有歧義時，請優先使用 ID。

## 持久請求 {#durable-requests}

**自 Omnitron 0.4.13 起提供。**
使用這些指令前，請一併更新控制器及其用戶端。
新版用戶端需要 `prepareRun` 與 `startRun`；它們不會在背景靜默退回使用較舊守護程序的非冪等執行端點。

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

使用 `omnitron pipeline start` 來准入已儲存的請求。請在派送前產生並保留 UUID。準備階段會將一筆請求儲存為 `awaiting-review` 狀態，並繫結至定義修訂版本及對其參數的私密金鑰承諾（private keyed commitment）。此階段不會執行任何指令，也不會佔用任何工作執行緒。從該紀錄讀取 `review.digest`，審查定義後，再使用該摘要與相同的參數啟動相同的 ID。參數值需要再次提供，它們不會被複製到准入紀錄中。其他管理員也可以核准該請求；收據會區分 `triggeredBy` 與 `startedBy`。

Console 採用相同的操作順序：**Run → Prepare request → Run automation**。關閉對話方塊會將待處理請求保留在歷史紀錄中。您可以使用 **Review request** 重新開啟它，或在不啟動工作的情況下取消。MCP 提供相同的 `pipeline.prepare`、`pipeline.start` 與 `pipeline.status` 操作。這些仍屬於管理工具，而非供不受信任代理程式使用的沙盒。

條件式資料庫更新只會認領（claim）一次請求。如果回應遺失，請查詢其 ID 或使用相同的摘要與參數重複執行 `start`。已完成的收據在守護程序重新啟動後仍可復原。使用其他管線、修訂版本或參數組重複請求將會遭到拒絕。編輯定義會使尚未啟動的審查失效；請為新定義準備新的請求。

已註冊的發佈專案在守護程序最多同時執行八項的限制內，各自擁有最多兩項執行的上限。未限定範圍的 shell 與 TypeScript 管線則共用另外的兩項執行額度。等待審查的請求不會佔用執行槽位，因此其他專案可以獨立完成。容量不足的拒絕會讓原請求維持在等待審查狀態；系統不會建立替代指令，也不會在背景將無界限的任務排入佇列。

## 接續中斷的圖表執行 {#continue-an-interrupted-graph}

開發分支 `main` 會私密保留准入當下的確切定義。變更可編輯的自動化流程不會影響現有的執行作業。發生中斷後：

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` 會檢視接收端證據；`omnitron pipeline resume` 則會接續已審查的檢查點。`recovery` 會列出 `completed`、`pending` 與 `blocked` 步驟。在接續執行前請先讀取其目前的 `digest`。已確認完成的步驟絕不會重新執行。沒有持久化派送紀錄的步驟會在現有的 Xec 圖表中繼續執行。已啟動但影響未知的 shell、TypeScript 與已編譯進入點（compiled-entry）操作將會阻擋接續執行；系統不提供不安全的「強制成功」操作。協調（reconciliation）在接收端為唯讀操作，僅會更新本機證據。請提供原始參數；已儲存的私密承諾會拒絕不同的值。重複相同的接續請求會傳回其現有收據。過時的檢查點則會遭到拒絕。

Console 在執行詳細資料中提供 **Inspect remote receipts** 與 **Continue remaining steps**。MCP 則使用具有相同審查與權限檢查的 `pipeline.reconcile` 與 `pipeline.resume`。這是以步驟邊界為單位的復原機制，而非從中途恢復 JavaScript 堆疊或任意腳本。定義歷史紀錄不會凍結任意的工作目錄。已封裝的發佈步驟仍保有其獨立的酬載驗證。當終端歷史紀錄被刪除時，重複消除機制即告終止。

## 協調遠端部署 {#reconcile-a-remote-deployment}

部署步驟會叫用一般的 ProjectService 堆疊生命週期，包括其發佈檢查、鎖定與節點傳輸。在儲存此步驟之前，請先從標準堆疊工作流程取得發佈資訊清單（manifest）摘要與保留審查：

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

請將兩個摘要預留位置替換為已審查的值。目標必須為遠端或叢集堆疊。禁止覆寫 shell、環境變數、工作目錄與重試設定：這些機制由原生部署全權控管。請使用 Advanced JSON 編輯器或 `pipeline save`；視覺化編輯器會保留該目標設定。

在派送之前，執行作業會持久化其預期的節點／應用程式／構件（artifact）集合。在回應遺失後，協調程序會從每個預期的複本讀取最新的 **verified-launch** 收據。它會檢查生產者與消費者發佈版本、資訊清單、構件、已安裝目錄樹證據及即時應用程式狀態。遺失的複本、變更的配置位置、遭修改的酬載與無法連線的節點都會維持未確認狀態。僅憑所選發佈版本與磁碟上的檔案無法確認部署正在運行。

相符的觀測結果其依據（basis）為 `observed-target`：預期的發佈版本目前正在運行，但這並不能證明是哪一個請求觸發其啟動，也不代表任意業務副作用均已成功。協調程序絕不會重新部署。當所有收據皆相符後，請檢視新的復原摘要並接續相依步驟。取消操作會停止後續步驟，並等待已派送的原生操作完成穩定；它不會復原該次部署。跨控制器 outbox 派送、任意連接器協調與恰好一次（exactly-once）的業務副作用仍不在支援範圍內。

## 步驟與目標 {#steps-and-targets}

| 欄位 | 說明 |
| --- | --- |
| `name` | 唯一的圖表鍵值，1–80 個字元，可使用字母、數字、`_`、`.` 或 `-` |
| `kind` | 預設為 `shell`；`xec` 用於 TypeScript；`release` 用於釘選的已編譯進入點；`deploy` 用於已審查的遠端堆疊 |
| `run` | Shell 原始碼或 TypeScript 腳本；release/deploy 步驟則無此欄位 |
| `target` | Release：專案、堆疊、應用程式、構件與進入點；deploy：專案、堆疊、發佈 ID、資訊清單與保留審查 |
| `args` | 僅限 release 步驟：字面引數字串 |
| `cwd` | 現有的工作目錄；模組匯入會相對於此目錄進行解析 |
| `nodeId` | 已註冊的節點 ID；省略或設為 `local` 時選取本機電腦 |
| `dependsOn` | 必須先完成的前置步驟名稱 |
| `timeout` | 步驟逾時時間（毫秒）；預設為 5 分鐘，最長 24 小時 |
| `retries` | 額外重試次數，0–5；僅限搭配可重複執行的操作使用 |
| `env` | 明確指定的環境變數項目 |
| `condition` | 簡短的參數運算式，例如 `params.enabled` 或 `params.stage == 'test'` |

Xec 腳本會接收 `params`、用於本機指令的 `$`，以及用於所選目標的 `$target`。TypeScript 是在本機子處理程序中執行；選取遠端節點並不會將該直譯器移至節點上執行。請使用 `$target` 來執行遠端指令。伺服器會從節點登錄庫（node registry）與保存庫（vault）解析 SSH 憑證，且需要受信任的主機金鑰。瀏覽器絕不會收到任何憑證。

Shell 步驟會以 `OMNITRON_PARAMS` JSON 的形式接收參數。系統會拒絕 `{{parameter}}` 原始碼替換語法。不支援的條件與 cron/webhook 觸發器會直接遭到拒絕，而非在背景靜默忽略；此版本僅支援手動觸發。Xec 會在執行任何步驟前驗證完整的相依性圖表。

自 Omnitron 0.3.5 搭配 Xec Ops 0.11.4 起，SSH shell 步驟會接收其宣告的環境變數與 `OMNITRON_PARAMS`。本機回呼仍可讀取控制器的環境變數。請在擁有憑證與路徑的節點上進行設定。

## 執行釘選的版本 {#execute-a-pinned-release}

當操作必須執行已安裝應用程式版本中已編譯的成員時，請使用 `kind: 'release'`。該定義會釘選一個產生器構件（producer artifact）與相對於套件的進入點。Omnitron 會驗證所選取的安裝，並透過既有的 Xec 執行器使用常駐執行擁有者（execution owner）的 Node。該定義不包含任何實體安裝路徑或直譯器路徑。

在已註冊之已編譯啟動進入點執行的呼叫端，可以透過公開執行時期 API 取得產生器識別資訊：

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

`artifact` 會記錄 `releaseId`、`manifestSha256`、`artifactSha256`、`producerApp`、`projectCommit` 與 `frameworkCommit`。匯入的構件會保留其產生器；該次執行則會另外記錄所選取的取用端版本。進入點必須是同一已驗證閉包內的實體已編譯 JavaScript 成員。引數為字面陣列元素；參數則維持以 JSON 格式置於 `OMNITRON_PARAMS` 中。

在准許管線執行之前，請先透過一般堆疊生命週期準備並選取版本。准許檢查會在每次嘗試之前再次驗證安裝、來源識別、所選取的版本、宣告、環境與原生擁有者繫結。它不會安裝或準備缺少的構件、佈建基礎架構、變更版本選取，或啟動應用程式。此合約支援各自獨立擁有的本機堆疊；遠端版本目標將會被拒絕。在執行期間會維持已准許的擁有者。對於大型閉包而言，重複進行完整驗證可能會耗費較高成本。

請使用一般的管線儲存／執行指令，或 Console 的進階 JSON 編輯器。儲存時會保留目標與引數。變更擁有者可能會改變已驗證的實體安裝，而不會變更邏輯定義、ID 或歷史記錄；選取不同的產生器則需要明確且經過審查的更新。執行詳細資訊會顯示每次嘗試的構件、已安裝目錄樹、可執行檔、目標、原生擁有者生命週期、處理程序 ID 與環境指紋。環境變數值不會被複製到該證據中。

版本步驟無法設定 `PATH`、`NODE_OPTIONS` 或 `NODE_PATH`。已驗證的應用程式會提供其僅限資源相關的 Node 選項。繼承或宣告的 `LD_*` 與 `DYLD_*` 載入器控制項目都會被拒絕；Linux 函式庫路徑僅從已驗證的閉包推導而來。`cwd` 必須是絕對實體目錄，且應用程式輸出應存放於不可變安裝目錄之外。

## 審查與權限 {#review-and-authority}

每個公開的管線方法都需要 `admin` 權限。呼叫時會重新驗證使用者工作階段，包括其目前的帳號角色。敏感的變更操作必須在生效前寫入稽核意圖；若稽核寫入失敗，則會拒絕該操作。僅限擁有者存取的 Unix Socket 仍維持為作業系統授權的管理介面。

執行審查畫面會顯示程式碼來源、目標名稱與 ID、工作目錄、相依性、重試設定、條件與環境。在准許執行前，請展開檢視每個步驟。

該定義帶有一個 SHA-256 `revision`。Console 會提交審查畫面中所顯示的修訂版本；CLI 則會在准許前立即擷取所選取的定義。直接的 RPC 與 MCP 呼叫端在執行與更新時都必須提供 `expectedRevision`。若程式碼來源、目標、環境或其他已儲存的定義欄位有所變更，准許檢查會在插入執行記錄前失敗。這是樂觀並行控制（optimistic concurrency control），而非獨立的多人簽核工作流程。

每個步驟的歷史記錄會記載已准許定義的摘要、目標 ID、執行者、嘗試次數、時間、結果以及有上限的 stdout/stderr。新的准許記錄會私下保留序列化定義以供步驟邊界復原使用，但不會封存任意工作目錄，也不會解析未知的外部影響。

## 升級既有整合 {#upgrading-existing-integrations}

升級管線合約時，請檢視已儲存的定義及其呼叫端：

- 步驟名稱為 1–80 個字元的穩定識別碼，可包含字母、數字、底線、點號或連字號。重新命名步驟時，請一併更新相依性參照。
- 直接的 RPC 呼叫端會擷取定義並將其 `revision` 作為 `expectedRevision` 提交。在更新之前，請確認該回應中包含 `conditionalUpdates: true`；較舊的背景服務（daemon）會忽略額外的請求欄位，且無法強制執行更新前置條件。週期性執行者應釘選經過審查的修訂版本，並在發生衝突後停止派送，直到操作人員審查變更為止；絕對不應自動接受較新的定義。
- 請以資料參數取代程式碼來源字串插值，並移除不支援的觸發器描述子。既有的外部排程器仍可繼續派送手動執行。
- 新的版本繫結整合會使用 `kind: 'release'` 與產生器構件識別資訊，並由擁有者解析實體可執行檔。若既有的 Shell 定義會比對絕對路徑或產生的 `PATH` 值，則需要另行審查呼叫端並執行明確的條件式定義更新；此框架合約不會自動改寫它們。

在啟用週期性派送之前，請先驗證已更新的定義。重新註冊定義與執行其部署或發佈步驟是分開的動作。

釘選的週期性應用程式不會自動釘選由 Shell 步驟所啟動的程式。請將一次性進入點與應用程式一同封裝，並對這些已編譯成員使用版本目標。請將可變資料目錄分開存放。派送器必須要求經過審查的目標、引數、環境與修訂版本。切換至另一個產生器需要明確的條件式定義更新；在正式環境執行期間，絕不可靜默接受已變更的管線，或從開發簽出目錄編譯輔助程式。

## 進度與失敗處理 {#progress-and-failure}

Console 會顯示個別步驟狀態、經過時間、嘗試次數、結束代碼與輸出內容。開啟某次執行即可檢視詳細資訊；歷史記錄表格僅會擷取摘要，而不會下載每次執行的輸出。重新整理失敗時，畫面會顯示為過期資料（stale data）。在較窄的視窗中，詳細資訊會使用完整檢視區，而較長的程式碼或輸出內容則會保留在各自的捲動區域內。

`omnitron pipeline cancel <run-id>` 會先記錄 `cancelling`，向進行中的工作發送訊號並等待執行器終止，接著才回傳終止狀態。取消後，相依的步驟不會啟動。背景服務重新啟動時會將未完成的執行標記為 `interrupted`；它永遠不會自動重播操作。在重試遭中斷的執行之前，請先檢查外部影響。

版本嘗試會保留 `prepared`、`started`、`completed` 或 `unconfirmed` 執行證據。若執行已開始但無法確認其繫結或持久化完成狀態，該次嘗試就會成為 `unconfirmed`，且系統會拒絕自動重試。復原程序會將未完成的 prepared/started 嘗試標記為 unconfirmed，同時保留已完成的嘗試。缺少生成確認（spawn acknowledgement）並不代表沒有產生任何影響。在明確重新執行之前，請先檢查實際影響。擁有者證明僅屬於一種觀測結果，並非作業系統層級的處理程序租約，也不保證恰執行一次（exactly-once execution）。

本機處理程序群組與 Xec SSH 通道都會參與取消流程。刻意分離遠端處理程序的指令可能會比其 SSH 通道存活更久；通道關閉並不代表所有遠端副作用都已停止。對於長時間執行的服務，請使用受管理的 Omnitron 工作（jobs）或明確可復原的劇本（playbook）。

## SSH 擁有權與不確定影響 {#ssh-ownership-and-uncertain-effects}

Omnitron 負責授權、受信任的節點識別、持久化操作狀態、稽核與呈現。Xec 負責 SSH 驗證、主機驗證、連線重複使用、通道、SFTP、轉發與取消。應用程式必須使用 Xec API 與公開型別，而非直接匯入其傳輸函式庫或自行新增平行的連線集區。

Xec 0.12 會將 `outcome-unknown` 與已知的指令失敗區分開來：在派送後遺失回應並不能證明操作是否已執行。執行邊界會拒絕自動重播，並公開 `recoverable: false`。在明確重試之前，請先檢查遠端影響或核對操作回執（operation receipt）。SFTP 中斷可能會在目的端留下不完整的檔案；上傳／下載輔助工具並非不可分割（atomic）的部署交易。Omnitron 的持久化操作模型必須透過 CLI 與 Console 完整保留此區分。

[版本發佈檢查清單](./release-readiness.md)會將此已驗證的原始碼候選版本與已安裝叢集（fleet）行為區分開來。相依項目發佈與協調啟用仍為獨立的步驟。既有的應用程式不需要直接相依於 SSH 傳輸層。

## 資源上限 {#resource-bounds}

| 資源 | 上限 |
| --- | --- |
| 每個定義的步驟數 | 32 |
| 每個背景服務的作用中執行數 | 8 |
| 每次執行的並行步驟數 | 4 |
| 每個步驟的程式碼大小 | 128 KiB |
| 參數 | 64 個純量 JSON 值，總計 16 KiB |
| 保留的 stdout/stderr | 每個串流與步驟 32 KiB |
| 歷史記錄請求 | 最多 200 筆摘要 |

輸出持久化會進行節流並等待完成，藉此施加背壓（backpressure）而非啟動無上限的資料庫寫入。Xec 的 SSH 串流會遵循可寫入背壓，避免產生第二份無上限的擷取資料。歷史記錄會明確回報截斷情形。已知的參數／憑證值與私鑰區塊會進行遮罩處理；遮罩為盡力而為機制，無法取代機密隔離。

背景服務會透過既有的 Titan 指標路徑公開帶有有限標籤的執行計數器與持續時間直方圖。程式碼、使用者參數與執行 ID 不會作為指標標籤。請參閱[可觀測性](./observability.md)以了解如何查詢訊號，並參閱[Console 存取](./access.md)以了解有效授權。
