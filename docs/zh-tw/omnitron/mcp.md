---
sidebar_position: 15
id: "zh-tw/omnitron/mcp"
slug: "/zh-tw/docs/omnitron/mcp"
title: "MCP + 知識庫"
description: "透過 Model Context Protocol 整合 AI 代理 — 知識庫與管理工具。"
locale: "zh-tw"
canonicalId: "omnitron/mcp"
canonicalSha256: "e4752ccec6822a5d"
---

# MCP + 知識庫 {#mcp-knowledge-base}

Omnitron 內建 Model Context Protocol 伺服器，向 AI 代理（Claude、IDE 助理、CI 機器人、程式碼審查代理）公開**兩個介面**：

1. **知識庫（Knowledge base）** — 跨程式碼庫的語意與全文搜尋，加上對 API 介面、模組、模式與常見陷阱的結構化存取。
2. **管理平面（Management plane）** — 透過已實作的 MCP 工具目錄存取應用程式、基礎設施、監控、密鑰、備份、部署與管線。僅限 CLI 的操作仍保持僅限 CLI。

已針對 `apps/omnitron/src/mcp/` 與 `apps/omnitron/src/commands/kb.ts` 進行驗證。

目前的 stdio 管理伺服器是透過常駐程式擁有者的管理員 Unix socket 進行連線，僅適用於受信任的本機代理主機。在該主機中篩選可見工具並不構成伺服器端委派。在將代理嵌入多使用者 Console 之前，請先參閱[代理與委派操作](./agents.md)。

## 啟動伺服器 {#starting-the-server}

```bash
omnitron kb mcp
```

就是這麼簡單。伺服器會在 stdio（MCP 傳輸格式）上執行，並持續運作直到用戶端關閉串流為止。代理主機的組態通常會將其設定為：

```jsonc
{
  "mcpServers": {
    "omnitron": {
      "command": "omnitron",
      "args":    ["kb", "mcp"]
    }
  }
}
```

確切的組態會因主機而異（Claude Desktop、IDE 外掛程式、自訂代理）。

## 代理會看到什麼 {#what-the-agent-sees}

兩個介面會根據目前可用的項目有條件地註冊：

| 工具群組 | 前置條件 | 無法使用時 |
| ---------- | -------- | ---------------- |
| `kb.*` | 已建立知識庫索引（`omnitron kb index`） | 「請先執行 `omnitron kb index`」 |
| `apps.*` | 常駐程式執行中 | 「請執行 `omnitron up` 以啟動常駐程式」 |
| `infra.*` | 常駐程式執行中 | （同上） |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | 常駐程式執行中 | （同上） |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | 常駐程式執行中 | （同上） |

當相依項目無法使用時，對應的工具名稱仍會以 **UNAVAILABLE** 虛設常式（stub）的形式顯示。呼叫該工具會傳回錯誤，說明如何啟動常駐程式或為知識庫建立索引。缺少資料不會被偽裝成成功的空結果。

## 知識庫工具 {#kb-tools}

| 工具 | 用途 |
| ---- | ------- |
| `kb.query` | 對程式碼知識進行語意與全文混合搜尋。適合開放式問題。 |
| `kb.get_api` | 取得類別 / 介面 / 型別的 API 介面 — 簽章、裝飾器、成員與繼承關係 |
| `kb.get_module` | 模組資訊：概觀、規格、相依項目、被相依項目與常見陷阱 |
| `kb.repo_map` | 壓縮後的架構地圖（2-5K tokens）。**請從這裡開始掌握全貌。** |
| `kb.get_pattern` | 取得單一具名開發模式及其程式碼 |
| `kb.list_patterns` | 列出所有可用的開發模式 |
| `kb.get_gotchas` | 已知陷阱與重要警告（修改不熟悉的程式碼前必看） |
| `kb.search_symbols` | 依名稱或種類搜尋類別 / 介面 / 型別 |
| `kb.dependencies` | 模組的相依性圖譜 — 所相依項目與被相依項目 |
| `kb.index` | 從代理端觸發（增量或完整）重新建立索引 |
| `kb.status` | 索引健康狀態、項目數量與上次建立索引的時間戳記 |

在進行變更之前，代理通常會先使用 `kb.repo_map`（掌握全貌），接著使用 `kb.query`（尋找相關內容），然後透過 `kb.get_api`（驗證簽章）。

## 管理工具 — 應用程式 {#management-tools--apps}

| 工具 | 作用 |
| ---- | ------ |
| `apps.list` | 列出受管理的應用程式清冊 |
| `apps.start` | 依名稱啟動應用程式 |
| `apps.stop` | 停止應用程式（正常關閉 + 可選的強制停止） |
| `apps.restart` | 停止後再啟動 |
| `apps.status` | 整個常駐程式的狀態概觀 |
| `apps.logs` | 追蹤最新日誌（行數 + 等級 + grep 篩選） |
| `apps.scale` | 將 `name` 中指定的 `process` 集區調整為 `count` 個執行個體，直到重新啟動為止 |
| `apps.inspect` | 對應用程式進行深度診斷 |

`apps.scale` 需要全部三個欄位：`name`、`process` 以及正整數 `count`。它只會變更既有的已宣告集區；傳統應用程式與單例（singleton）會拒絕此操作。傳回的 `ProcessInfoDto.processes` 包含所選集區觀測到的大小。組態會保持不變，重新啟動後會恢復其初始大小，且自動擴展機制後續仍可調整它。目前的擁有者（owner）必須支援 `processPoolResize@1`；僅更新後端並不會升級該擁有者。若 RPC 結果不明，請在重試前先檢查該程序。

## 管理工具 — 基礎設施 {#management-tools--infra}

| 工具 | 作用 |
| ---- | ------ |
| `infra.status` | 完整基礎設施狀態：容器、映像檔、連接埠、健康狀況 |
| `infra.containers` | 受管理容器清冊 |
| `infra.connection` | 邏輯服務解析後的主機 / 連接埠 / 憑證 |
| `infra.start` / `infra.stop` | 啟動或停止單一受管理容器 |
| `infra.logs` | 追蹤單一容器的最新日誌 |
| `infra.log_stats` | 日誌擷取計數器（已儲存、已捨棄、已緩衝） |

> 目前沒有 `infra.psql` 或 `infra.redis`。這兩者先前曾列於此處，但它們呼叫的 RPC 並不存在；系統中並沒有執行任意 SQL 陳述式或 Redis 命令的服務，是否要新增一個可由代理對話對象觸及的此類服務，應由維運人員決定，而非視為需要填補的缺口。請直接在主機上使用 `omnitron infra psql`，讓影響範圍僅限於輸入該指令的操作者本身。
>
> 資源佈建（`infra.up` / `infra.down`）同樣僅限 CLI 使用：它會啟動與停止整個堆疊（stack）的容器，這不適合在預設情況下交由代理執行。

## 管理工具 — 監控 {#management-tools--monitoring}

| 工具 | 作用 |
| ---- | ------ |
| `monitoring.snapshot` | 有界限的指標、警示摘要與擷取遺失證據；部分資料來源會明確標示 |
| `metrics.series` | 明確指定的應用程式 / 指標名稱與有界限的歷史時間視窗 |
| `alerts.active` | 讀取最多 100 筆觸發中的警示，而不將其標記為已確認 |
| `health.check` | 對單一應用程式執行主動探測；若省略 `app` 則探測整個平台 |
| `metrics.get` | 彙總指標快照 |
| `metrics.app` | 各別應用程式指標 |
| `logs.query` | 查詢已儲存的日誌。全文篩選參數為 `search`；使用 `limit` / `offset` 進行分頁 |
| `logs.tail` | 最新的日誌項目（由舊到新排序）— 可輪詢以實現近即時監看 |
| `logs.stats` | 精確的已儲存記錄數量；可能會掃描大型封存資料，請避免頻繁輪詢 |

## 管理工具 — 控制平面 {#management-tools--control-plane}

| 工具 | 作用 |
| ---- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | 堆疊生命週期管理 |
| `project.list` / `project.scan` / `project.apps` | 專案登錄表管理 |
| `secret.list` / `secret.get` / `secret.set` | 密鑰管理 |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | 資料庫備份 |
| `deploy.history` | 保留的舊版應用程式操作記錄；請透過 `stack.start` 搭配明確的 `release` 進行部署 |
| `fleet.status` / `fleet.summary` | 機群節點與數量統計 |
| `k8s.pods` / `k8s.scale` | Kubernetes Pod 查詢與擴縮容 |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | 管理員 Xec 自動化作業；`pipeline.run` 與 `pipeline.prepare` 需要來自經審查定義的 `expectedRevision` |

以下工具刻意不予提供：`stack.create`（建立堆疊請使用 `omnitron stack create`，一旦出錯會導致基礎設施陷入孤立狀態）、`deploy.build`、`cluster.status`、`fleet.health`，以及兩個 `webapp.*` 工具 — Console 是由在本機執行 Docker 的 CLI 命令所管理，背後並沒有對應的服務。

請以已註冊的 `tools/list` 回應作為即時工具目錄，其內容取決於此程序可存取的常駐程式與知識庫服務。具型別的處理常式會呼叫現有的 RPC 方法，而非假設每個 CLI 命令都有對應的服務端點。

關於限制、權限與取消行為，請參閱[有界限的監控證據](./observability.md#bounded-queries-and-agent-evidence)與 [Xec 自動化](./automation.md)。

## 知識庫索引生命週期 {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

索引儲存於 `~/.omnitron/kb.db`（SurrealKV）。結構描述如下：

- **Symbols（符號）** — 類別、介面、型別、函式、列舉
- **Modules（模組）** — 包含概觀、相依性與常見陷阱的套件
- **Patterns（模式）** — 標準開發範式
- **Gotchas（陷阱）** — 每個模組的已知陷阱
- **Docs（文件）** — 與符號一併建立索引的長篇 Markdown 文件

混合搜尋結合了：
- 針對名稱與文件的全文 BM25 搜尋
- 語意嵌入（於可用時啟用），用於「開放式問題」類型的查詢

兩套索引皆會在執行 `omnitron kb index` 時一併更新。

## Monorepo 的索引策略 {#indexing-strategy-for-a-monorepo}

重新建立索引在預設情況下為增量式（透過資訊清單快取），因此在一批編輯後直接執行 `omnitron kb index` 的成本很低 — 您可以將其接進 pre-commit hook，或在變更公開介面後手動執行。對於 CI / 正式環境讀取：

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

完整重新建立索引具備冪等性且執行時間有界限 — 即使在大型程式碼庫上，通常也只需要幾分鐘。

`OMNITRON_ROOT` 環境變數用於指定要建立索引的根目錄（預設為 `cwd`）。當從專案目錄外部執行 MCP 伺服器時相當實用。

## 工具撰寫（擴充 MCP） {#tool-authoring-extend-mcp}

工具位於 `apps/omnitron/src/mcp/tool-groups/` 目錄下。每個群組都會匯出一個工廠函式：

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { IMcpToolDef } from '../types.js';

export function createMyTools(daemonClient: any): IMcpToolDef[] {
  return [{
    name: 'mything.do',
    description: 'Do the thing. Use when X.',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'What to target' },
      },
      required: ['target'],
    },
    // Return a raw value — the bridge wraps it into the
    // MCP { content: [{ type: 'text', text }] } envelope for you.
    handler: async ({ target }) => {
      return daemonClient.someService.someMethod({ target });
    },
  }];
}
```

在 `kb mcp` 命令中進行註冊（`apps/omnitron/src/commands/kb.ts`）：

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

工具定義介面為 `IMcpToolDef`（位於 `apps/omnitron/src/mcp/types.ts`）；現有的群組工廠函式（`createKbTools`、`createAppsTools` 等）皆以寬鬆型別的 `any` 接收相關的用戶端或服務。處理常式會傳回原始物件或字串 — `McpBridge` 會對其執行 `JSON.stringify`，並將其包裝在 `{ content: [...] }` 信封格式中；請勿自行組裝該信封，否則會導致重複編碼。

`description` 欄位是**代理用來決定是否呼叫該工具的依據**，請務必撰寫得具體明確。

## 可供代理呼叫工具的最佳實務 {#best-practices-for-agent-callable-tools}

- **原子性操作。** 一個工具對應單一結果 — 不要將「部署 + 擴展 + 重新啟動」打包進同一個工具中。
- **盡可能具備冪等性。** 代理在遇到暫時性失敗時會進行重試；不具冪等性的工具可能會導致重複執行的錯誤。
- **嚴格的輸入結構描述。** 使用帶有 `required` 與 `enum` 限制的 JSON schema — 可縮減代理的錯誤範圍。
- **具描述性的錯誤訊息。** 當工具失敗時，傳回清楚的訊息以便代理能自行恢復（例如：「找不到應用程式。可用的應用程式：api、worker、scheduler。」）。
- **先讀取再寫入的模式。** 為每個執行動作的工具提供對應的 `list` / `status` 工具 — 代理會在行動前先檢查狀態。
- **限制危險的副作用。** 會變動或覆寫持續性資料的工具（`backup.restore`、`stack.stop`）應要求明確的確認旗標或經審查的摘要（digest）。

## 驗證模型 {#auth-model}

MCP 伺服器**繼承本機 Unix socket 的信任機制**。`kb mcp` 命令不接受任何連線旗標 — 它一律會建立一個與 `~/.omnitron/daemon.sock` 通訊的本機常駐程式用戶端（`createDaemonClient()`）。只要代理程序能夠存取該 socket，就會以管理員身分執行（與 CLI 採用相同的模型）。以不同作業系統使用者身分執行的不同程序 → 對應不同的常駐程式 → 擁有不同的權限範圍。

> **目前不支援遠端／TCP 的 MCP 傳輸方式。** `kb mcp` 沒有 `--daemon-url` 或 `--token` 選項；伺服器無法指向遠端常駐程式。若要操作遠端主機，請**在該主機上**執行 MCP 伺服器（透過 SSH 工作階段或在其容器內部），使其能存取該處的本機 socket，並相應地限制代理在作業系統層級的存取權限。

請確保代理的能力與其預期權限範圍相符。由於存取本機 socket 實質上即等同於擁有管理員權限，最強而有力的控制機制在於您*在何處*執行 MCP 伺服器，以及它能存取*哪一部*主機的常駐程式。

## 常見代理工作流程 {#common-agent-workflows}

### 「X 的作用是什麼？」 {#what-does-x-do}

1. `kb.repo_map` → 掌握整體結構
2. `kb.query "X"` → 尋找相關項目
3. `kb.get_api "X"` 或 `kb.get_module "X"` → 查看詳細資訊
4. 代理根據結果回答

### 「平台目前運作健康嗎？」 {#is-the-platform-healthy}

1. `apps.status` → 守護行程概覽
2. `health.check` → 綜合健康檢查
3. `metrics.get` → CPU／記憶體彙總數據
4. `apps.logs` → 篩選近期錯誤
5. 代理彙整摘要

### 「修復這次失敗的部署」 {#fix-this-failing-deploy}

1. `pipeline.status <runId>`（以及使用 `stack.status` 查看即時堆疊狀態）→ 確認失敗項目
2. `apps.logs <appName> --level error --grep deploy` → 取得上下文日誌
3. `kb.get_gotchas <appName>` → 查詢已知問題
4. `apps.inspect <appName>` → 檢視即時狀態
5. 代理提出修復方案；由操作人員確認

### 「建立新應用程式的鷹架」 {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → 標準鷹架模式
2. `kb.get_module "<related-app>"` → 參考相似範例
3. 代理產生檔案；由操作人員檢閱

## 成本與延遲 {#cost-and-latency}

- 呼叫守護行程的**工具呼叫**幾乎沒有額外開銷（透過 Unix socket RPC 進行）。
- 啟用語意搜尋的 **KB 查詢**會載入嵌入模型——冷啟動會增加 1–2 秒；後續查詢則在一秒內完成。
- **MCP 伺服器本身**相當輕量（常駐記憶體約 50–100 MB）。

請將它作為代理工作階段的常駐伴隨程序執行；每次提示都重新啟動會帶來明顯的延遲。

## 反模式 {#anti-patterns}

- **未經評估就將 MCP 伺服器執行在正式環境守護行程的 socket 旁。**
  本機 socket 存取具有管理員權限——由於目前 MCP 介面尚未支援依權杖劃分角色範圍，請將伺服器保留在開發或預備主機上，或是將具破壞性的工具置於操作人員確認機制之後。
- **在基於 MCP 的程式碼審查之前，於 CI 中略過 `kb index`。**
  過時的知識庫會讓代理自信滿滿地給出錯誤答案。
- **以原子方式一次執行多個動作的工具。** 代理無法針對部分成功的結果進行重試，最後會導致守護行程處於套用到一半的狀態。
- **未先列出狀態就直接變更的工具。** 若代理在採取行動前能先看見目前狀態，表現會更穩定可靠。
- **泛用的「執行 SQL」／「執行指令」工具。** 影響範圍過大、難以稽核，且代理也很難正確使用。精準且聚焦特定領域的工具才是更佳選擇。

## 延伸閱讀 {#see-also}

- [CLI / 知識庫](./cli.md#knowledge-base-mcp)
- [設定](./configuration.md) — 守護行程設定
- [守護行程 / 驗證流程](./daemon.md#auth-flow) — 本機 Unix socket 信任模型
- [最佳實務](./best-practices.md)
