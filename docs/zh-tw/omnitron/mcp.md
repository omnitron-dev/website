---
sidebar_position: 15
id: "zh-tw/omnitron/mcp"
slug: "/zh-tw/docs/omnitron/mcp"
title: "MCP + 知識庫"
description: "透過 Model Context Protocol 整合 AI 代理 — 知識庫 + 管理工具。"
locale: "zh-tw"
canonicalId: "omnitron/mcp"
canonicalSha256: "b52a8eb557c65cff"
---

# MCP + 知識庫 {#mcp-knowledge-base}

Omnitron 內建 Model Context Protocol 伺服器，向 AI 代理（Claude、IDE 助理、CI 機器人、程式碼審查代理）公開**兩個介面**：

1. **知識庫（Knowledge base）** — 跨程式碼庫的語意 + 全文檢索，以及對 API 介面、模組、模式與常見陷阱的結構化存取。
2. **管理平面（Management plane）** — 透過已實作的 MCP 工具目錄存取應用程式、基礎設施、監控、密鑰、備份、部署與管線。僅限 CLI 的操作仍維持僅限 CLI。

已針對 `apps/omnitron/src/mcp/` 與 `apps/omnitron/src/commands/kb.ts` 驗證。

目前的 stdio 管理伺服器是透過常駐程式擁有者的系統管理 Unix Socket 連線。它僅適用於受信任的本機代理主機。在該主機中篩選可見工具並不屬於伺服器端委派。在將代理嵌入多使用者 Console 之前，請先參閱[代理與委派操作](./agents.md)。

## 啟動伺服器 {#starting-the-server}

```bash
omnitron kb mcp
```

就是這麼簡單。伺服器會在 stdio（MCP 通訊格式）上執行，並持續運作直到用戶端關閉串流為止。代理主機的設定通常會依下列方式連接：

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

實際設定會因主機而異（Claude Desktop、IDE 外掛程式、自訂代理）。

## 代理可看見的內容 {#what-the-agent-sees}

兩個介面會依可用狀態有條件地註冊：

| 工具群組 | 必要條件 | 不可用時 |
| ---------- | -------- | ---------------- |
| `kb.*` | KB 已建立索引（`omnitron kb index`） | 「請先執行 `omnitron kb index`」 |
| `apps.*` | 常駐程式執行中 | 「請執行 `omnitron up` 以啟動常駐程式」 |
| `infra.*` | 常駐程式執行中 | （同上） |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | 常駐程式執行中 | （同上） |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `cluster.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | 常駐程式執行中 | （同上） |

當相依項目不可用時，對應的工具名稱仍會以 **UNAVAILABLE** 虛設常式（stub）的形式保持可見。呼叫其中一個會傳回錯誤，說明如何啟動常駐程式或為 KB 建立索引。缺少資料時不會以成功的空結果來呈現。

## KB 工具 {#kb-tools}

| 工具 | 用途 |
| ---- | ------- |
| `kb.query` | 針對程式碼知識進行語意 + 全文混合搜尋。適合開放式問題。 |
| `kb.get_api` | 類別 / 介面 / 型別的 API 介面 — 簽章、裝飾器、成員、繼承關係 |
| `kb.get_module` | 模組資訊：概觀、規格、相依性、受相依項目、常見陷阱 |
| `kb.repo_map` | 壓縮後的架構地圖（2-5K 個 token）。**建議從這裡開始掌握全貌。** |
| `kb.get_pattern` | 單一具名開發模式及其程式碼 |
| `kb.list_patterns` | 所有可用的模式 |
| `kb.get_gotchas` | 已知陷阱與重要警告（修改不熟悉的程式碼前必看） |
| `kb.search_symbols` | 依名稱或種類搜尋類別 / 介面 / 型別 |
| `kb.dependencies` | 模組的相依性圖表 — 相依於哪些模組 + 被哪些模組相依 |
| `kb.index` | 從代理觸發（增量或完整）重新建立索引 |
| `kb.status` | 索引健康狀態、項目數量、上次建立索引的時間戳記 |

代理通常會在進行變更前，先以 `kb.repo_map`（掌握方向）起手，接著使用 `kb.query`（尋找），再用 `kb.get_api`（驗證簽章）。

## 管理工具 — 應用程式 {#management-tools--apps}

| 工具 | 效果 |
| ---- | ------ |
| `apps.list` | 受管理應用程式的清冊 |
| `apps.start` | 依名稱啟動應用程式 |
| `apps.stop` | 停止應用程式（正常停止 + 選擇性強制停止） |
| `apps.restart` | 停止 + 啟動 |
| `apps.status` | 全常駐程式概觀 |
| `apps.logs` | 追蹤尾端日誌（行數 + 等級 + grep 篩選） |
| `apps.scale` | 將 `name` 中明確定義的 `process` 集區調整為 `count` 個執行個體，直到重新啟動為止 |
| `apps.inspect` | 應用程式的深度診斷資訊 |

`apps.scale` 需要全部三個欄位：`name`、`process`，以及正整數 `count`。它只會變更既有的已宣告集區；傳統應用程式與單例（singleton）會拒絕此操作。傳回的 `ProcessInfoDto.processes` 包含所選集區觀測到的大小。組態保持不變，重新啟動會還原其初始大小，且自動擴縮後續仍可調整它。目前的擁有者必須支援 `processPoolResize@1`；僅更新後端並不會升級該擁有者。如果 RPC 結果不明，請先檢查程序再重試。

## 管理工具 — 基礎設施 {#management-tools--infra}

| 工具 | 效果 |
| ---- | ------ |
| `infra.status` | 完整基礎設施狀態：容器、映像檔、連接埠、健康狀態 |
| `infra.containers` | 受管理容器清冊 |
| `infra.connection` | 邏輯服務解析後的主機 / 連接埠 / 憑證 |
| `infra.start` / `infra.stop` | 啟動或停止單一受管理容器 |
| `infra.logs` | 追蹤單一容器的尾端日誌 |
| `infra.log_stats` | 日誌擷取計數器（已儲存、已捨棄、已緩衝） |

> 並沒有 `infra.psql` 或 `infra.redis`。這兩者曾列於此處，且都呼叫了不存在的 RPC；目前沒有任何服務能執行任意 SQL 陳述式或 Redis 命令，而要新增一個能讓代理對話對象觸及的這類服務，應是營運人員的決策，而非需要填補的缺口。請在主機上使用 `omnitron infra psql`，讓影響範圍僅限於輸入命令的人員本身。
>
> 佈建（`infra.up` / `infra.down`）同樣僅限 CLI：它會啟動並停止整個堆疊的容器，這不適合預設交給代理執行。

## 管理工具 — 監控 {#management-tools--monitoring}

| 工具 | 效果 |
| ---- | ------ |
| `monitoring.snapshot` | 有界限的指標、警示摘要與擷取遺失證據；部分來源會明確標示 |
| `metrics.series` | 明確的應用程式 / 指標名稱與有界限的歷史視窗 |
| `alerts.active` | 讀取最多 100 則觸發中的警示，且不會予以確認（acknowledge） |
| `health.check` | 針對單一應用程式執行主動探針；若省略 `app` 則檢查整個平台 |
| `metrics.get` | 彙總指標快照 |
| `metrics.app` | 個別應用程式指標 |
| `logs.query` | 已儲存的日誌。全文篩選參數為 `search`；以 `limit` / `offset` 分頁 |
| `logs.tail` | 依由舊到新排序的最新項目 — 用於輪詢以達成近即時追蹤 |
| `logs.stats` | 精確的已儲存記錄數量；可能會掃描大型封存檔，請避免頻繁輪詢 |

## 管理工具 — 控制平面 {#management-tools--control-plane}

| 工具 | 效果 |
| ---- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | 堆疊生命週期 |
| `project.list` / `project.scan` / `project.apps` | 專案登錄表 |
| `secret.list` / `secret.get` / `secret.set` | 密鑰管理 |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | 資料庫備份 |
| `deploy.history` | 保留的舊版應用程式操作記錄；請透過帶明確 `release` 的 `stack.start` 進行部署 |
| `fleet.status` / `fleet.summary` | 機群節點與數量 |
| `k8s.pods` / `k8s.scale` | Kubernetes Pod + 擴縮 |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | 系統管理員 Xec 自動化；`pipeline.run` 與 `pipeline.prepare` 需要來自已審查定義的 `expectedRevision` |

未提供且刻意排除的工具包括：`stack.create`（建立堆疊須透過 `omnitron stack create`，操作失誤會讓基礎設施陷入孤立狀態）、`deploy.build`、`cluster.status`、`fleet.health`，以及兩個 `webapp.*` 工具 — Console 是由在本機執行 Docker 的 CLI 命令所管理，背後並沒有對應的服務。

請以已註冊的 `tools/list` 回應作為即時目錄。它取決於此程序可用的常駐程式與 KB 服務。具型別的處理常式會呼叫現有的 RPC 方法，而非假設每個 CLI 命令都有服務端點。

關於限制、授權與取消行為，請參閱[有限界監控證據](./observability.md#bounded-queries-and-agent-evidence)與[Xec 自動化](./automation.md)。

## KB 索引生命週期 {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

索引位於 `~/.omnitron/kb.db`（SurrealKV）。結構描述（Schema）包含：

- **符號（Symbols）** — 類別、介面、型別、函式、列舉
- **模組（Modules）** — 套件及其概觀、相依性與常見陷阱
- **模式（Patterns）** — 標準開發實作配方
- **常見陷阱（Gotchas）** — 各模組的已知問題與雷區
- **文件（Docs）** — 與符號一併建立索引的長篇 Markdown 文件

混合搜尋結合了：
- 針對名稱 + 文件的全文 BM25 檢索
- 語意嵌入向量（若可用），用於處理「開放式問題」型態的查詢

兩種索引都會在執行 `omnitron kb index` 時更新。

## Monorepo 的索引策略 {#indexing-strategy-for-a-monorepo}

重新建立索引預設為增量式（透過資訊清單快取），因此在完成一批編輯後執行普通的 `omnitron kb index` 成本很低 — 可將其串接到 pre-commit hook，或在變更公開介面時手動執行。針對 CI / 正式環境讀取：

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

完整重建索引具備等冪性且時間有界限 — 即使在大型程式碼庫上通常也只需數分鐘。

`OMNITRON_ROOT` 環境變數可指定要建立索引的根目錄（預設為 `cwd`）。當從專案目錄外部執行 MCP 伺服器時特別實用。

## 工具開發（擴充 MCP） {#tool-authoring-extend-mcp}

工具位於 `apps/omnitron/src/mcp/tool-groups/` 下。每個群組會匯出一個工廠函式：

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

在 `kb mcp` 命令（`apps/omnitron/src/commands/kb.ts`）中進行註冊：

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

工具定義介面為 `IMcpToolDef`（位於 `apps/omnitron/src/mcp/types.ts`）；既有的群組工廠函式（`createKbTools`、`createAppsTools` 等）皆以鬆散型別的 `any` 接收相關的用戶端或服務。處理常式會傳回原始物件或字串 — `McpBridge` 會對其執行 `JSON.stringify` 並包裝進 `{ content: [...] }` 信封中；請勿自行建構該信封，否則會造成雙重編碼。

`description` 欄位是**代理用來決定是否呼叫該工具的依據**，請務必撰寫得具體明確。

## 代理可呼叫工具的最佳實務 {#best-practices-for-agent-callable-tools}

- **原子化操作。** 一個工具只對應一個結果 — 不要將「部署 + 擴縮 + 重新啟動」打包成單一工具。
- **盡可能保持等冪性。** 代理會在暫時性失敗時重試；非等冪的工具會導致重複執行（double-spend）錯誤。
- **嚴格的輸入結構描述。** 使用帶有 `required` 與 `enum` 約束的 JSON Schema，縮小代理發生錯誤的空間。
- **具描述性的錯誤訊息。** 當工具失敗時，傳回清楚的訊息讓代理能夠恢復（例如：「App not found. Available: api, worker, scheduler.」）。
- **先讀後寫模式。** 為每個 `do` 操作提供對應的 `list` / `status` 工具 — 代理會在行動前先行檢查。
- **限制危險的副作用。** 會變動或覆寫持續性資料的工具（`backup.restore`、`stack.stop`）應要求明確的確認旗標或經過審查的摘要（digest）。

## 驗證模型 {#auth-model}

MCP 伺服器會**繼承本機 Unix Socket 的信任模型**。`kb mcp` 命令不接受連線旗標 — 它永遠會建立一個本機常駐程式用戶端（`createDaemonClient()`），並與 `~/.omnitron/daemon.sock` 通訊。只要代理程序能存取該 Socket，它就會以系統管理員身分執行（與 CLI 相同的模型）。以不同作業系統使用者身分執行的不同程序 → 對應不同的常駐程式 → 對應不同的權限範圍。

> **目前沒有遠端 / TCP 的 MCP 傳輸方式。** `kb mcp` 沒有 `--daemon-url` 或 `--token` 選項；伺服器無法指向遠端常駐程式。若要操作遠端主機，請**在該主機上**執行 MCP 伺服器（透過 SSH 工作階段或在其容器內），使其能連線至當地的本機 Socket，並據此限制該代理在作業系統層級的存取權限。

請讓代理的權限符合其預期範圍。由於本機 Socket 存取權實質上等同於系統管理員權限，最強而有力的控管方式就是決定*在何處*執行 MCP 伺服器，以及它能連線到*哪一部*主機的常駐程式。

## 常見代理工作流程 {#common-agent-workflows}

### 「X 的作用是什麼？」 {#what-does-x-do}

1. `kb.repo_map` → 掌握全貌
2. `kb.query "X"` → 找出相關項目
3. `kb.get_api "X"` 或 `kb.get_module "X"` → 詳細資訊
4. 代理根據結果回答

### 「平台目前健康嗎？」 {#is-the-platform-healthy}

1. `apps.status` → 守護程序概觀
2. `health.check` → 綜合健康檢查
3. `metrics.get` → CPU／記憶體彙整
4. `apps.logs` → 近期錯誤篩選
5. 代理彙整摘要

### 「修復這次失敗的部署」 {#fix-this-failing-deploy}

1. `pipeline.status <runId>`（以及用 `stack.status` 查看即時堆疊狀態）→ 找出失敗項目
2. `apps.logs <appName> --level error --grep deploy` → 上下文
3. `kb.get_gotchas <appName>` → 已知問題
4. `apps.inspect <appName>` → 即時狀態
5. 代理提出修復方案；操作人員確認

### 「建立新應用程式鷹架」 {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → 標準鷹架範本
2. `kb.get_module "<related-app>"` → 類似範例
3. 代理產生檔案；操作人員檢閱

## 成本與延遲 {#cost-and-latency}

- 向守護程序發出的**工具呼叫**基本上沒有成本（Unix Socket RPC）。
- 使用語意搜尋進行 **KB 查詢**會載入嵌入模型——冷啟動會增加 1–2 秒；後續查詢則在一秒內完成。
- **MCP 伺服器本身**相當輕量（常駐記憶體約 50–100 MB）。

建議將它作為代理工作階段的常駐輔助程序執行；每次提示都重新啟動會帶來明顯的延遲。

## 反模式 {#anti-patterns}

- 未經審慎評估就**在正式環境守護程序 Socket 旁執行 MCP 伺服器**。本機 Socket 存取即具備管理員權限——請將伺服器保留在開發／預備環境主機上，或將具破壞性的工具置於操作人員確認機制之後，因為目前的 MCP 介面尚不支援個別權杖的角色範圍控管。
- 在進行基於 MCP 的程式碼審查前，於 CI 中**略過 `kb index`**。過時的 KB 會讓代理自信地給出錯誤答案。
- **以原子方式執行多項動作的工具。**代理無法重試部分成功的步驟；守護程序最終會陷入半套用的狀態。
- **未先列出狀態就直接進行變更的工具。**代理在行動前若能先看到目前的狀態，表現會更好。
- **通用的「執行 SQL」／「執行指令」工具。**影響範圍過廣、難以稽核，且代理也難以正確使用。範圍明確的領域專用工具更為理想。

## 延伸閱讀 {#see-also}

- [CLI／知識庫](./cli.md#knowledge-base-mcp)
- [設定](./configuration.md) — 守護程序設定
- [守護程序／驗證流程](./daemon.md#auth-flow) — 本機 Unix Socket 信任模型
- [最佳實務](./best-practices.md)
