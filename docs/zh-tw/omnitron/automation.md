---
id: "zh-tw/omnitron/automation"
slug: "/zh-tw/docs/omnitron/automation"
title: "Xec 自動化"
description: "透過 Console 與 CLI 撰寫、審查、執行與檢視受控的 Xec 管線。"
locale: "zh-tw"
canonicalId: "omnitron/automation"
canonicalSha256: "78ded28e7c82ea8e"
---

# Xec 自動化 {#xec-automation}

在 Console 中使用 **Pipelines** 來建立自動化、檢視其來源與目標、使用參數執行它，並檢查每個步驟。定義屬於常駐程式（daemon）。自 0.4.13 版起，選取專案或堆疊時會顯示發佈或部署步驟以該專案或堆疊為目標的定義。執行會使用準入時擷取的目標。Omnitron 工作區包含僅限 shell 的定義與未記錄目標的舊版執行紀錄。後端會在每次操作時檢查操作員授權。CLI 會呼叫相同的 `OmnitronPipelines` 服務。Omnitron 負責權限控管、持久執行狀態與呈現；`@xec-sh/ops` 負責執行圖、重試與取消；`@xec-sh/core` 負責本機與 SSH 程序執行。

此執行器僅供受信任的管理員使用。獨立的子程序可防止腳本阻塞常駐程式的 JavaScript 事件迴圈，但**不會**對其檔案系統、網路或作業系統權限進行沙箱隔離。請勿將本機常駐程式 socket 或此執行器提供給不受信任的代理。請參閱[代理整合設計](./agents.md)。

在 Omnitron 0.4.15 中，Console 相依性編輯器可讓您連接管線步驟，並透過鍵盤檢視其前置步驟。它會儲存與 CLI 讀取相同的 `dependsOn` 邊緣，且伺服器會在儲存前檢查該圖形。其他工作流程操作與持久等待的驗收標準，請參閱[工作流程執行時期合約](./workflow-runtime.md)。

如需處理磁碟空間事件、臨界值、本機通知及將工作指派給 Studio 成員，請開啟 **Flows**。Flow 可以請求審查或啟動已核准的僅限發佈管線。[事件 Flow](./flows.md)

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

其他專用管線命令包含用於備份驗證與遷移復原資格審查的
`omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 與
`omnitron pipeline qualify-recovery <verifier> <input>`。

`parameters.json` 包含一個 JSON 物件，例如 `{"label":"candidate"}`。請將私密參數檔案保存在版本控制之外。參數值會作為資料傳遞，並在執行紀錄中以 `[provided]` 表示。這並不能使刻意印出或複製密鑰的行為變得安全。

每個管線命令皆支援全域 `--json` 旗標或 `OMNITRON_OUTPUT=json`。成功的請求會在 stdout 輸出一個 `{ok: true, data: ...}` 物件；請求失敗則會在 stderr 輸出 `{ok: false, error: ...}`。查詢失敗、已取消或中斷的執行狀態時，仍會傳回其紀錄，且結束代碼為 1。

若要更新現有自動化而不取代其識別身分或執行紀錄，請先在 `omnitron --json pipeline list` 中檢視其定義與 `revision`，然後執行：

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

此更新會在資料庫交易內比對該修訂版本（revision）。若其他編輯者已變更該定義，儲存將會失敗，不會覆寫對方的修改。Console 會傳送編輯器開啟時載入的修訂版本，並在發生衝突時保留您的草稿。請重新開啟目前的定義，協調雙方的編輯內容後再重新儲存。當名稱有歧義時，建議優先使用 ID。

## 持久請求 {#durable-requests}

**自 Omnitron 0.4.13 起提供。**
使用這些命令前，請一併更新控制器與其用戶端。新用戶端需要 `prepareRun` 與 `startRun`；它們不會靜默回退至舊版常駐程式的非冪等執行端點。

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

使用 `omnitron pipeline start` 來準入已儲存的請求。請在派發前產生並保留該 UUID。準備階段會將一筆請求儲存為 `awaiting-review` 狀態，並繫結至該定義的修訂版本與參數的私密金鑰承諾（keyed commitment）。此階段不會執行任何命令，也不會佔用任何工作程序。請從該紀錄中讀取 `review.digest`，審查該定義，然後使用該摘要與相同的參數啟動相同的 ID。參數值需再次提供；它們不會被複製到準入紀錄中。另一位管理員也可以核准該請求；收據會區分 `triggeredBy` 與 `startedBy`。

Console 使用相同的順序：**Run → Prepare request → Run automation**（執行 → 準備請求 → 執行自動化）。關閉對話方塊會將待處理請求保留在歷史紀錄中。您可以透過 **Review request** 重新開啟它，或在不啟動工作的情況下取消它。MCP 公開相同的 `pipeline.prepare`、`pipeline.start` 與 `pipeline.status` 操作。這些仍屬於管理工具，而非供不受信任代理使用的沙箱。

條件式資料庫更新只會認領一次請求。若回覆遺失，請查詢其 ID，或使用相同的摘要與參數重複執行 `start`。常駐程式重新啟動後，已完成的收據仍可復原。使用不同管線、修訂版本或參數集重複請求將會遭到拒絕。編輯定義會使尚未啟動的審查失效；請為新定義準備新的請求。

已註冊的發佈專案在常駐程式的八次執行上限內，各自擁有兩次執行的限制。未限定範圍的 shell 與 TypeScript 管線則共用另一個兩次執行的配額。等待審查中的請求不會佔用執行槽位，因此其他專案可以獨立完成。容量拒絕會使原始請求維持在等待審查狀態；它不會建立替代命令，也不會靜默將無上限的工作加入佇列。

## 繼續已中斷的圖形 {#continue-an-interrupted-graph}

Omnitron 會私密保留準入當下的確切定義。變更可編輯的自動化並不會改變既有的執行。在中斷之後：

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` 會檢查接收端證據；`omnitron pipeline resume` 則會從已審查的檢查點繼續執行。`recovery` 會列出 `completed`、`pending` 與 `blocked` 步驟。繼續執行前請讀取其目前的 `digest`。已確認的步驟絕不會再次執行。沒有持久化派發紀錄的步驟會在現有的 Xec 圖形中繼續執行。已啟動但影響未知的 shell、TypeScript 與已編譯進入點操作將會阻塞接續執行；系統不提供不安全的「強制成功（force success）」操作。協調在接收端為唯讀操作，僅更新本機證據。請提供原始參數；已儲存的私密承諾會拒絕不同的值。重複相同的復原操作會傳回其既有的收據。過時的檢查點則會遭到拒絕。

Console 在執行詳細資料中提供 **Inspect remote receipts** 與 **Continue remaining steps** 功能。MCP 使用 `pipeline.reconcile` 與 `pipeline.resume`，並套用相同的審查與權限檢查。這是步驟邊界層級的復原，而非從 JavaScript 堆疊或任意腳本的中途恢復執行。定義歷史紀錄不會凍結任意的工作目錄。已封裝的發佈步驟仍保留其獨立的酬載驗證。當終端歷史紀錄被刪除時，去重機制隨即結束。

## 協調遠端部署 {#reconcile-a-remote-deployment}

部署步驟會呼叫標準的 ProjectService 堆疊生命週期，包含其發佈檢查、鎖定與節點傳輸。在儲存此步驟前，請先從標準堆疊工作流程取得發佈資訊清單摘要（manifest digest）與保留審查（preservation review）：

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

將兩個摘要預留位置替換為已審查的值。目標必須是遠端或叢集堆疊。禁止覆寫 shell、環境變數、工作目錄與重試設定：這些機制由原生部署全權負責。請使用進階 JSON 編輯器或 `pipeline save`；視覺化編輯器會保留該目標設定。

在派發前，該次執行會持久化其預期的節點／應用程式／構件集合。在回應遺失後，協調機制會從每個預期的複本讀取最新的 **verified-launch** 收據，並檢查生產者與消費者發佈、資訊清單、構件、已安裝目錄樹證據及即時應用程式狀態。遺失的複本、變更的配置位置、遭修改的酬載與無法連線的節點將維持未確認狀態。僅憑選取的發佈與磁碟上的檔案，無法確認部署正在執行。

相符的觀察結果具有 `observed-target` 依據：目標發佈目前已正在執行，但這並不能證明是哪個請求觸發了啟動，也不能證明任意業務影響皆已成功。協調機制絕不會重新部署。當所有收據皆相符後，請審查新的復原摘要並繼續相依步驟。取消操作會停止後續步驟，並等待已派發的原生操作完成穩定；它不會復原該部署。跨控制器 outbox 派發、任意連接器協調與精確一次（exactly-once）業務影響仍不在此範圍內。

## 步驟與目標 {#steps-and-targets}

| 欄位 | 說明 |
| --- | --- |
| `name` | 唯一的圖形鍵值，1–80 個字元，可使用字母、數字、`_`、`.` 或 `-` |
| `kind` | 預設為 `shell`；`xec` 用於 TypeScript；`release` 用於釘選的已編譯進入點；`deploy` 用於已審查的遠端堆疊；`build-issuer` 作為釘選建置工作流程的第 0 步（其後接著無重試的相依本機 `xec` 步驟） |
| `run` | Shell 原始碼或 TypeScript 腳本；release/deploy 步驟無此欄位 |
| `target` | release：專案、堆疊、應用程式、構件與進入點；deploy：專案、堆疊、發佈 ID、資訊清單與保留審查 |
| `args` | 僅限 release 步驟：字面引數字串 |
| `cwd` | 現有的工作目錄；模組匯入會相對於此目錄解析 |
| `nodeId` | 已註冊的節點 ID；省略或設為 `local` 會選取本機機器 |
| `dependsOn` | 必須先完成的步驟名稱 |
| `timeout` | 步驟期限（毫秒）；預設為 5 分鐘，最長 24 小時 |
| `retries` | 額外嘗試次數，0–5 次；僅應搭配可重複執行的操作使用 |
| `env` | 明確的環境變數項目 |
| `condition` | 小型參數運算式，例如 `params.enabled` 或 `params.stage == 'test'` |

Xec 腳本會接收 `params`、用於本機命令的 `$` 以及用於所選目標的 `$target`。TypeScript 會在一個本機子程序中執行；選取遠端節點並不會將該直譯器移至該節點上。請使用 `$target` 執行遠端命令。伺服器會從節點登錄與保存庫（vault）解析 SSH 憑證，並要求受信任的主機金鑰。瀏覽器絕不會收到任何憑證。

Shell 步驟會以 `OMNITRON_PARAMS` JSON 格式接收參數。系統會拒絕 `{{parameter}}` 原始碼替換。不支援的條件與 cron／webhook 觸發器將會被拒絕，而非靜默忽略；此版本僅支援手動觸發。Xec 會在任何步驟執行前驗證完整的相依性圖形。

自 Omnitron 0.3.5 與 Xec Ops 0.11.4 起，SSH shell 步驟會接收其宣告的環境變數與 `OMNITRON_PARAMS`。本機回呼仍可讀取控制器環境。請在擁有憑證與路徑的節點上進行設定。

## 執行釘選的發行版本 {#execute-a-pinned-release}

當操作必須執行已安裝應用程式發行版本的編譯成員時，請使用 `kind: 'release'`。定義會釘選產出端構件（producer artifact）及相對於套件的進入點。Omnitron 會驗證所選安裝，並透過現有的 Xec 執行器使用常駐執行擁有者的 Node。定義中不包含任何實體安裝路徑或直譯器路徑。

在其已註冊編譯啟動進入點執行的呼叫端，可以透過公開的執行時期 API 取得產出端身分：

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

`artifact` 會記錄 `releaseId`、`manifestSha256`、`artifactSha256`、`producerApp`、`projectCommit` 與 `frameworkCommit`。匯入的構件會保留其產出端；該次執行則會分開記錄所選的取用端發行版本。進入點必須是同一個已驗證閉包（verified closure）中的實體已編譯 JavaScript 成員。引數為字面陣列元素；參數則保留為 `OMNITRON_PARAMS` 中的 JSON。

在准許管線執行之前，請先透過一般堆疊生命週期準備並選取發行版本。准許檢查會在每次嘗試之前再次驗證安裝、來源身分、所選發行版本、宣告、環境與原生擁有者繫結。它不會安裝或準備缺少的構件、佈建基礎架構、變更發行版本選取或啟動應用程式。此契約支援獨立擁有的本機堆疊；遠端發行版本目標會遭到拒絕。它在執行期間會保留已准許的擁有者。對於大型閉包而言，重複進行完整驗證可能會消耗較高成本。

請使用一般的管線儲存／執行指令，或 Console 的進階 JSON 編輯器。儲存時會保留目標與引數。變更擁有者可能會改變已驗證的實體安裝，而不會變更邏輯定義、ID 或歷史記錄；若要選取不同的產出端，則需要進行明確的審核更新。執行詳細資訊會顯示每次嘗試的構件、已安裝目錄樹、執行檔、目標、原生擁有者生命週期、處理程序 ID 與環境指紋。環境變數值不會複製到該佐證資料中。

發行版本步驟無法設定 `PATH`、`NODE_OPTIONS` 或 `NODE_PATH`。已驗證的應用程式會提供其僅限資源的 Node 選項。繼承或宣告的 `LD_*` 與 `DYLD_*` 載入器控制項目會遭到拒絕；Linux 函式庫路徑僅從已驗證的閉包推導而來。`cwd` 必須是絕對實體目錄，且應用程式輸出應放在不可變的安裝目錄之外。

## 審核與權限 {#review-and-authority}

每個公開的管線方法都需要 `admin` 權限。叫用時會重新驗證使用者工作階段，包括其目前的帳號角色。敏感變更在生效前必須寫入稽核意圖；若稽核寫入失敗，則會拒絕該操作。僅限擁有者存取的 Unix socket 仍屬於作業系統授權的管理介面。

執行審核畫面會顯示來源、目標名稱與 ID、工作目錄、相依性、重試設定、條件與環境。在准許執行前，請展開每個步驟進行檢視。

定義帶有 SHA-256 `revision`。Console 會提交顯示供審核的版本；CLI 則會在准許前立即擷取所選定義。直接的 RPC 與 MCP 呼叫端在執行與更新時都必須提供 `expectedRevision`。如果來源、目標、環境或其他已儲存的定義欄位有所變更，准許檢查會在插入執行記錄之前失敗。這是樂觀並行控制（optimistic concurrency control），而非獨立的多人簽核工作流程。

各步驟的歷史記錄會記載已准許定義的摘要、目標 ID、執行者、嘗試次數、時間、結果與有限大小的 stdout/stderr。新的准許執行會私密保留序列化定義，以供步驟邊界復原使用。它們不會封存任意工作目錄，也不會解析未知的外部影響。

## 升級現有整合 {#upgrading-existing-integrations}

升級管線契約時，請檢視已儲存的定義及其呼叫端：

- 步驟名稱是長度為 1–80 個字母、數字、底線、句點或連字號的穩定識別碼。重新命名步驟時，請一併更新相依性參照。
- 直接的 RPC 呼叫端會擷取定義，並將其 `revision` 作為 `expectedRevision` 提交。更新前，請要求該回應包含 `conditionalUpdates: true`；舊版背景服務（daemon）會忽略額外的請求欄位，且無法強制執行更新前置條件。週期性操作應釘選已審核的修訂版本，並在發生衝突後停止派送，直到操作人員審核該變更為止；絕不可自動接受較新的定義。
- 將來源插值取代為資料參數，並移除不受支援的觸發描述元。現有的外部排程器仍可繼續派送手動執行。
- 新建的發行版本繫結整合會使用 `kind: 'release'` 與產出端構件身分。擁有者會解析實體執行檔。對於會比對絕對路徑或產生之 `PATH` 值的現有 shell 定義，則需要另行審核呼叫端並進行明確的條件式定義更新；此框架契約不會自動重寫它們。

在啟用週期性派送前，請先驗證更新後的定義。重新註冊定義與執行其部署或發佈步驟是分開的。

已釘選的週期性應用程式不會自動釘選由 shell 步驟啟動的程式。請將一次性進入點隨應用程式一同封裝，並對這些編譯成員使用發行版本目標。請將可變資料目錄分開存放。派送器必須要求經過審核的目標、引數、環境與修訂版本。移轉至另一個產出端需要明確的條件式定義更新；在正式環境執行期間，絕不可靜默接受已變更的管線，或從開發簽出目錄編譯輔助工具。

## 進度與失敗 {#progress-and-failure}

Console 會顯示個別步驟的狀態、經過時間、嘗試次數、結束代碼與輸出。開啟執行記錄即可檢視詳細資訊；歷史記錄表格只會擷取摘要，而不會下載每次執行的輸出。重新整理失敗時，畫面會將其顯示為過期資料（stale data）。在較窄的視窗上，詳細資訊會使用完整檢視區，而過長的程式碼／輸出則會保留在捲動區域內。

`omnitron pipeline cancel <run-id>` 會先記錄 `cancelling`，向進行中的作業發送訊號，並等待執行器終止後才傳回終止狀態。取消後，相依步驟將不會啟動。背景服務重新啟動時會將未完成的執行標記為 `interrupted`；它絕不會自動重播操作。重新嘗試已中斷的執行前，請先檢查外部影響。

發行版本嘗試會保留 `prepared`、`started`、`completed` 或 `unconfirmed` 執行佐證。如果執行已經開始，但無法確認其繫結或持久性完成狀態，該次嘗試會標記為 `unconfirmed` 並拒絕自動重試。復原程序會將未完成的 prepared/started 嘗試標記為未確認，同時保留已完成的嘗試。缺少產生確認（spawn acknowledgement）並不代表未產生任何影響。在明確重新執行之前，請先檢查產生的影響。擁有者證明僅是一項觀察結果，並非作業系統處理程序租約（process lease）或精確一次（exactly-once）執行的保證。

本機處理程序群組與 Xec SSH 通道都會參與取消流程。刻意將遠端處理程序分離（detach）的指令可能會在 SSH 通道關閉後繼續存活；通道關閉並不代表所有遠端副作用都已停止。對於長期執行的服務，請使用受管理的 Omnitron 工作或明確可逆的劇本（playbook）。

## SSH 擁有權與不確定的影響 {#ssh-ownership-and-uncertain-effects}

Omnitron 負責授權、受信任節點身分、持久性操作狀態、稽核與呈現。Xec 負責 SSH 驗證、主機驗證、連線重複使用、通道、SFTP、轉發與取消。應用程式必須使用 Xec API 與公開型別，而非匯入其傳輸函式庫或新增平行的連線集區。

Xec 0.12 會區分 `outcome-unknown` 與已知的指令失敗：派送後遺失回覆並不能證明操作是否已執行。執行邊界會拒絕自動重播並公開 `recoverable: false`。在明確重試之前，請先檢查遠端影響或核對操作回執。SFTP 中斷可能會留下不完整的目的地檔案；上傳／下載輔助函式並非不可分割的部署交易。Omnitron 的持久性操作模型必須透過 CLI 與 Console 同時保留此區分。

[發行檢查清單](./release-readiness.md)區分了此已驗證的來源候選版本與已安裝叢集（fleet）的行為。相依性發佈與協調啟用仍是分開的步驟。現有應用程式不需要直接的 SSH 傳輸相依性。

## 資源上限 {#resource-bounds}

| 資源 | 上限 |
| --- | --- |
| 每個定義的步驟數 | 32 |
| 每個背景服務的進行中執行數 | 8 |
| 每次執行的並行步驟數 | 4 |
| 每個步驟的來源大小 | 128 KiB |
| 參數 | 64 個純量 JSON 值，總計 16 KiB |
| 保留的 stdout/stderr | 每個串流與步驟 32 KiB |
| 歷史記錄請求 | 最多 200 筆摘要 |

輸出持久化會受到節流並等待完成，透過施加背壓（backpressure）而非啟動無限制的資料庫寫入。Xec 的 SSH 串流會遵循可寫入背壓，並避免第二次無限制的擷取。歷史記錄會明確回報截斷狀況。已知的參數／憑證值與私密金鑰區塊會經過遮罩處理；遮罩屬於盡力而為（best effort）機制，無法取代機密隔離。

背景服務會透過現有的 Titan 指標路徑公開受限標籤的執行計數器與持續時間直方圖。程式碼、使用者參數與執行 ID 不會作為指標標籤。請參閱[可觀測性](./observability.md)以了解查詢訊號，並參閱[Console 存取權限](./access.md)以了解有效授權。
