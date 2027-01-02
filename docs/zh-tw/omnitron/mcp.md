---
sidebar_position: 15
id: "zh-tw/omnitron/mcp"
slug: "/zh-tw/docs/omnitron/mcp"
title: "MCP + 知識庫"
description: "透過 Model Context Protocol 整合 AI 代理 —— 知識庫與管理工具。"
locale: "zh-tw"
canonicalId: "omnitron/mcp"
canonicalSha256: "5171d08a67d3d47d"
---

# MCP + 知識庫 {#mcp-knowledge-base}

Omnitron 內建一個 Model Context Protocol 伺服器，可向 AI 代理（Claude、IDE 助理、CI 機器人、程式碼審查代理）公開**兩個介面**：

1. **知識庫（Knowledge base）** —— 跨程式碼庫的語意與全文搜尋，以及 API 介面、模組、模式與常見陷阱的結構化存取。
2. **管理平面（Management plane）** —— 透過已實作的 MCP 工具目錄操作應用程式、基礎架構、監控、密鑰、備份、部署與管線。僅限 CLI 的操作仍維持僅限 CLI。

已針對 `apps/omnitron/src/mcp/` 與 `apps/omnitron/src/commands/kb.ts` 進行驗證。

目前的 stdio 管理伺服器是透過常駐程式（daemon）擁有者的管理用 Unix socket 進行連線。它僅適用於受信任的本機代理主機。在該主機中篩選可見工具並不構成伺服器端委派（delegation）。在多使用者 Console 中嵌入代理之前，請參閱[代理與委派操作](./agents.md)。

## 啟動伺服器 {#starting-the-server}

```bash
omnitron kb mcp
```

就是這麼簡單。伺服器會在 stdio（MCP 傳輸格式）上執行，並持續運作直到用戶端關閉串流。代理主機的設定通常會如下配置：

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

確切設定會依主機（Claude Desktop、IDE 外掛程式、自訂代理）而異。

## 代理能看到的內容 {#what-the-agent-sees}

兩個介面會根據目前可用的狀態進行條件式註冊：

| 工具群組 | 必要條件 | 無法使用時 |
| ---------- | -------- | ---------------- |
| `kb.*` | 已建立 KB 索引（`omnitron kb index`） | "Run `omnitron kb index` first"（請先執行 `omnitron kb index`） |
| `apps.*` | 常駐程式運作中 | "Run `omnitron up` to start the daemon"（請執行 `omnitron up` 以啟動常駐程式） |
| `infra.*` | 常駐程式運作中 | （同上） |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | 常駐程式運作中 | （同上） |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | 常駐程式運作中 | （同上） |

當某項相依性無法使用時，對應的工具名稱仍會以 **UNAVAILABLE** 虛設常式（stub）的形式保持可見。呼叫其中一個工具時，會傳回錯誤並說明如何啟動常駐程式或建立 KB 索引。缺少的資料不會被呈現為成功的空結果。

## KB 工具 {#kb-tools}

| 工具 | 用途 |
| ---- | ------- |
| `kb.query` | 針對程式碼知識進行語意與全文混合搜尋。適合開放式問題。 |
| `kb.get_api` | 類別 / 介面 / 型別的 API 介面 —— 簽章、裝飾器、成員與繼承關係 |
| `kb.get_module` | 模組資訊：概觀、規格、相依性、相依於此模組的項目、常見陷阱 |
| `kb.repo_map` | 壓縮的架構圖（2–5K tokens）。**建議從這裡開始了解全貌。** |
| `kb.get_pattern` | 單一具名開發模式及其程式碼 |
| `kb.list_patterns` | 所有可用的開發模式 |
| `kb.get_gotchas` | 已知陷阱與重要警告（修改不熟悉的程式碼前務必查看） |
| `kb.search_symbols` | 依名稱或種類搜尋類別 / 介面 / 型別 |
| `kb.dependencies` | 模組的相依性圖表 —— 相依項目與被相依項目 |
| `kb.index` | 從代理觸發（增量或完整）重新建立索引 |
| `kb.status` | 索引健康狀態與項目數量 |

代理在進行變更前，通常會先以 `kb.repo_map`（掌握全貌）開頭，接著使用 `kb.query`（尋找目標），然後透過 `kb.get_api`（驗證簽章）。

## 管理工具 —— 應用程式 {#management-tools--apps}

| 工具 | 效果 |
| ---- | ------ |
| `apps.list` | 受管應用程式清單 |
| `apps.start` | 依名稱啟動應用程式 |
| `apps.stop` | 停止應用程式（優雅停止 + 選用的強制停止） |
| `apps.restart` | 停止後再啟動 |
| `apps.status` | 整個常駐程式的狀態概觀 |
| `apps.logs` | 即時追蹤日誌（行數 + 等級 + grep 篩選） |
| `apps.scale` | 將 `name` 中明確定義的 `process` 集區調整為 `count` 個執行個體，直到重新啟動為止 |
| `apps.inspect` | 應用程式的深度診斷資訊 |

`apps.scale` 需要提供全部三個欄位：`name`、`process` 與正整數 `count`。它只會變更既有的已宣告集區；傳統應用程式與單例（singleton）將會拒絕此操作。傳回的 `ProcessInfoDto.processes` 會包含所選集區的實際觀測大小。組態設定本身保持不變，重新啟動後會恢復為初始大小，且後續仍可由自動擴縮進行調整。目前的擁有者必須支援 `processPoolResize@1`；僅更新後端並不會升級該擁有者。若 RPC 結果不明，請先檢查程序狀態再重試。

## 管理工具 —— 基礎架構 {#management-tools--infra}

| 工具 | 效果 |
| ---- | ------ |
| `infra.status` | 完整基礎架構狀態：容器、映像檔、連接埠、健康狀態 |
| `infra.containers` | 受管容器清單 |
| `infra.connection` | 邏輯服務解析後的主機 / 連接埠 / 憑證 |
| `infra.start` / `infra.stop` | 啟動或停止單一受管容器 |
| `infra.logs` | 即時追蹤單一容器的日誌 |
| `infra.log_stats` | 日誌擷取計數器（已儲存、已捨棄、已緩衝） |

> 目前沒有 `infra.psql` 或 `infra.redis`。這兩者過去曾列於此處，且原本呼叫的 RPC 並不存在；目前並沒有任何服務會執行任意 SQL 陳述式或 Redis 命令，而新增一個能讓代理對話對象觸及的此類服務，是維運人員需要做的架構決策，而非單純待補齊的缺口。請在主機上使用 `omnitron infra psql`，讓影響範圍僅限於正在輸入指令的操作者本人。
>
> 佈建操作（`infra.up` / `infra.down`）同樣僅限 CLI：它會為整個堆疊啟動與停止容器，預設情況下不適合交由代理直接執行。

## 管理工具 —— 監控 {#management-tools--monitoring}

| 工具 | 效果 |
| ---- | ------ |
| `monitoring.snapshot` | 受限的指標、警示摘要與擷取遺失證據；部分來源會明確標示 |
| `metrics.series` | 明確指定的應用程式/指標名稱與受限的歷史時間視窗 |
| `alerts.active` | 讀取最多 100 筆觸發中的警示，且不會予以確認（acknowledge） |
| `health.check` | 針對單一應用程式執行主動探測；若省略 `app` 則針對整個平台執行 |
| `metrics.get` | 彙總指標快照 |
| `metrics.app` | 單一應用程式指標 |
| `logs.query` | 已儲存的日誌。全文篩選參數為 `search`；使用 `limit` / `offset` 分頁 |
| `logs.tail` | 最新的日誌項目，依最舊到最新排序 —— 可透過輪詢實現近即時追蹤 |
| `logs.stats` | 精確的已儲存記錄數量；可能會掃描大型封存檔，請避免頻繁輪詢 |

## 管理工具 —— 控制平面 {#management-tools--control-plane}

| 工具 | 效果 |
| ---- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | 堆疊生命週期管理 |
| `project.list` / `project.scan` / `project.apps` | 專案登錄表 |
| `secret.list` / `secret.get` / `secret.set` | 密鑰管理 |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | 資料庫備份 |
| `deploy.history` | 保留的舊版應用程式操作記錄；請透過帶有明確 `release` 的 `stack.start` 進行部署 |
| `fleet.status` / `fleet.summary` | 機群節點與數量統計 |
| `k8s.pods` / `k8s.scale` | Kubernetes Pods 與擴縮 |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | 管理員 Xec 自動化；`pipeline.run` 與 `pipeline.prepare` 需要來自已審查定義的 `expectedRevision` |

以下工具刻意不予提供：`stack.create`（建立堆疊請使用 `omnitron stack create`，一旦出錯會導致基礎架構陷入孤立狀態）、`deploy.build`、`cluster.status`、`fleet.health`，以及兩個 `webapp.*` 工具 —— Console 是由在本機執行 Docker 的 CLI 命令所管理，背後並沒有對應的常駐服務。

請以已註冊的 `tools/list` 回應作為即時工具目錄。它會依據此程序可用的常駐程式與 KB 服務而定。具型別的處理常式會呼叫現有的 RPC 方法，而不會假設每個 CLI 命令都有對應的服務端點。

有關限制、權限與取消行為，請參閱[受限的監控證據](./observability.md#bounded-queries-and-agent-evidence)與 [Xec 自動化](./automation.md)。

## KB 索引生命週期 {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health and entry counts
omnitron kb query "<question>" # one-shot query (test the index)
```

索引位於 `~/.omnitron/kb.db`（SurrealKV）。結構定義（Schema）包含：

- **Symbols** —— 類別、介面、型別、函式、列舉
- **Modules** —— 包含概觀、相依性與常見陷阱的套件
- **Patterns** —— 標準開發實作配方
- **Gotchas** —— 每個模組的已知陷阱
- **Docs** —— 與符號一同建立索引的長篇 Markdown 文件

混合搜尋結合了：
- 針對名稱與文件的全文 BM25 搜尋
- 語意嵌入向量（若可用），用於處理「開放式問題」類型的查詢

兩個索引都會在執行 `omnitron kb index` 時一併更新。

## Monorepo 的索引策略 {#indexing-strategy-for-a-monorepo}

重新建立索引預設為增量式（以 manifest 快取），因此在完成一批編輯後執行一般的 `omnitron kb index` 成本極低 —— 您可以將它掛載到 pre-commit hook 中，或在變更公開介面後手動執行。針對 CI 或正式環境讀取：

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

完整重建索引具備等冪性（idempotent）且執行時間受控 —— 即使在大型程式碼庫上通常也只需數分鐘。

`OMNITRON_ROOT` 環境變數可指定要建立索引的根目錄（預設為 `cwd`）。當從專案目錄外部執行 MCP 伺服器時非常實用。

## 撰寫工具（擴充 MCP） {#tool-authoring-extend-mcp}

工具位於 `apps/omnitron/src/mcp/tool-groups/` 目錄下。每個群組都會匯出一個工廠函式：

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { DaemonClient } from '../../daemon/daemon-client.js';
import type { IMcpToolDef } from '../types.js';

interface IMyService {
  someMethod(input: { target: string }): Promise<unknown>;
}

export function createMyTools(client: DaemonClient): IMcpToolDef[] {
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
      const svc = await client.service<IMyService>('OmnitronMyService');
      return svc.someMethod({ target: String(target) });
    },
  }];
}
```

在 `kb mcp` 命令中進行註冊（`apps/omnitron/src/commands/kb.ts`）：

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

工具定義介面為 `IMcpToolDef`（位於 `apps/omnitron/src/mcp/types.ts`）。常駐程式工具群組工廠函式（`createAppsTools`、`createInfraTools`、`createMonitoringTools`、`createManagementTools`）會接收具型別的 `DaemonClient`，並透過 `await client.service<T>(serviceName)` 解析目標 RPC 服務（只有 `createKbTools` 接收鬆散型別的 `kbService: any`）。處理常式會傳回原始物件或字串 —— `McpBridge` 會對其執行 `JSON.stringify` 並包裝在 `{ content: [...] }` 外殼中；請勿自行組裝該外殼，否則會造成雙重編碼（double-encode）。

`description` 欄位是**代理用來決定是否呼叫該工具的依據**。請務必撰寫得具體明確。

## 供代理呼叫之工具的最佳實務 {#best-practices-for-agent-callable-tools}

- **原子化操作。** 一個工具只對應一種結果 —— 不要把「部署 + 擴縮 + 重新啟動」打包進單一工具中。
- **盡可能具備等冪性。** 代理在遇到暫時性失敗時會重試；非等冪的工具會導致重複執行（double-spend）類型的錯誤。
- **嚴格的輸入結構定義。** 使用帶有 `required` 與 `enum` 限制條件的 JSON Schema —— 這能縮小代理發生錯誤的範圍。
- **具描述性的錯誤訊息。** 當工具失敗時，傳回清楚的訊息讓代理能夠恢復操作（例如："App not found. Available: api, worker, scheduler."）。
- **先讀後寫模式。** 為每個 `do` 操作提供對應的 `list` / `status` 工具 —— 代理會在採取行動前先進行檢查。
- **限制危險的副作用。** 會變更或覆寫持續性資料的工具（例如 `backup.restore`、`stack.stop`）應要求明確的確認旗標或經過審查的摘要（digest）。

## 驗證模型 {#auth-model}

MCP 伺服器會**繼承本機 Unix socket 的信任機制**。`kb mcp` 命令不接受任何連線旗標 —— 它一律會建立本機常駐程式用戶端（`createDaemonClient()`）並與 `~/.omnitron/daemon.sock` 通訊。只要代理程序能夠存取該 socket，它就會以管理員身分執行（與 CLI 採用相同模型）。若另一個程序以不同的作業系統使用者身分執行 → 對應不同的常駐程式 → 具備不同的權限範圍。

> **目前不支援遠端 / TCP 的 MCP 傳輸。** `kb mcp` 沒有 `--daemon-url` 或 `--token` 選項；伺服器無法指向遠端常駐程式。若要操作遠端主機，請**在該主機上**執行 MCP 伺服器（透過 SSH 工作階段或在其容器內部），使其能存取該處的本機 socket，並據此限制代理的作業系統層級存取權限。

請讓代理的權限與其預期範疇相符。由於存取本機 socket 實質上等同於擁有管理員權限，最有力的控制手段在於決定**在何處**執行 MCP 伺服器，以及它能觸及**哪一台主機**的常駐程式。

## 常見代理程式工作流程 {#common-agent-workflows}

### 「X 的作用是什麼？」 {#what-does-x-do}

1. `kb.repo_map` → 掌握整體架構
2. `kb.query "X"` → 尋找相關項目
3. `kb.get_api "X"` 或 `kb.get_module "X"` → 取得詳細資訊
4. 代理程式根據結果作答

### 「平台目前是否健康？」 {#is-the-platform-healthy}

1. `apps.status` → 守護程式概覽
2. `health.check` → 綜合健康檢查
3. `metrics.get` → CPU／記憶體彙整指標
4. `apps.logs` → 篩選近期錯誤
5. 代理程式彙整摘要

### 「修復這個失敗的部署」 {#fix-this-failing-deploy}

1. `pipeline.status <runId>`（以及用 `stack.status` 檢視即時堆疊狀態）→ 找出失敗項目
2. `apps.logs <appName> --level error --grep deploy` → 取得錯誤脈絡
3. `kb.get_gotchas <appName>` → 查詢已知問題
4. `apps.inspect <appName>` → 檢視即時狀態
5. 代理程式提出修復方案；由維運人員確認

### 「建立新應用程式骨架」 {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → 標準應用程式骨架範本
2. `kb.get_module "<related-app>"` → 參考相似範例
3. 代理程式產生檔案；由維運人員檢閱

## 成本與延遲 {#cost-and-latency}

- 對守護程式進行的**工具呼叫**幾乎沒有額外成本（Unix socket
  RPC）。
- 使用語意搜尋的 **KB 查詢**會載入嵌入模型——冷啟動會增加
  1-2 秒；後續查詢則在 1 秒內完成。
- **MCP 伺服器本身**非常輕量（常駐記憶體約 50-100 MB）。

請將它作為代理程式工作階段的常駐輔助程式執行；
每次提示詞都重新啟動會帶來明顯的延遲。

## 反模式 {#anti-patterns}

- **未經考量便將 MCP 伺服器與正式環境守護程式 socket 並排執行。**
  本機 socket 存取等同於管理員權限——請將伺服器保留在開發／預備（dev/staging）主機上，
  或將破壞性工具設為需經維運人員確認才能執行，因為目前 MCP 介面尚未提供依權杖區分的角色權限範圍。
- **在基於 MCP 的程式碼審查之前，於 CI 中略過 `kb index`。**
  過時的 KB 會讓代理程式自信地給出錯誤答案。
- **以單一原子操作執行多項動作的工具。**
  代理程式無法重試部分成功的項目，最終會導致守護程式處於套用到一半的狀態。
- **未先列出狀態便直接變更的工具。**
  代理程式在行動前若能先看到目前狀態，運作效果會更好。
- **通用的「執行 SQL」／「執行指令」工具。**
  影響範圍過大、難以稽核，且代理程式難以正確使用。
  聚焦於特定領域的專用工具才是更佳選擇。

## 延伸閱讀 {#see-also}

- [CLI／知識庫](./cli.md#knowledge-base-mcp)
- [設定](./configuration.md) — 守護程式設定
- [守護程式／驗證流程](./daemon.md#auth-flow) — 本機 Unix-socket 信任模型
- [最佳實務](./best-practices.md)
