---
sidebar_position: 15
id: "zh-tw/omnitron/mcp"
slug: "/zh-tw/docs/omnitron/mcp"
title: "MCP + 知識庫"
description: "透過 Model Context Protocol 進行 AI 代理整合 — 知識庫與管理工具。"
locale: "zh-tw"
canonicalId: "omnitron/mcp"
canonicalSha256: "9ae9bdbb8291a087"
---

# MCP + 知識庫 {#mcp-knowledge-base}

Omnitron 隨附一個 Model Context Protocol 伺服器，向 AI 代理（Claude、IDE 助理、CI 機器人、程式碼審查代理）公開**兩個介面層**：

1. **知識庫** — 跨整個程式碼庫的語意與全文搜尋，加上對 API 介面、模組、模式與常見陷阱的結構化存取。
2. **管理平面** — 透過已實作的 MCP 工具目錄操作應用程式、基礎架構、監控、密鑰、備份、部署與管線。僅限 CLI 的操作仍保持僅限 CLI。

已針對 `apps/omnitron/src/mcp/` 與 `apps/omnitron/src/commands/kb.ts` 進行驗證。

目前的 stdio 管理伺服器是透過守護行程擁有者的管理用 Unix socket 進行連線。它僅適用於受信任的本機代理主機。在該主機中篩選可見工具並不構成伺服器端委派。在多使用者 Console 中嵌入代理之前，請先參閱[代理與委派操作](./agents.md)。

## 啟動伺服器 {#starting-the-server}

```bash
omnitron kb mcp
```

就是這麼簡單。伺服器在 stdio（MCP 傳輸格式）上執行，並持續執行直到用戶端關閉串流。代理主機設定通常會將其連接如下：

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

確切設定會依主機（Claude Desktop、IDE 外掛程式、自訂代理）而有所不同。

## 代理會看到的內容 {#what-the-agent-sees}

兩個介面層會依據目前可用狀態有條件地註冊：

| 工具群組 | 必要條件 | 不可用時 |
| ---------- | -------- | ---------------- |
| `kb.*` | 知識庫已建立索引（`omnitron kb index`） | 「請先執行 `omnitron kb index`」 |
| `apps.*` | 守護行程執行中 | 「請執行 `omnitron up` 以啟動守護行程」 |
| `infra.*` | 守護行程執行中 | （同上） |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | 守護行程執行中 | （同上） |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `cluster.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | 守護行程執行中 | （同上） |

當相依項目不可用時，對應的工具名稱仍會以 **UNAVAILABLE** 虛設常式（stub）的形式顯示。呼叫該工具會回傳錯誤，說明如何啟動守護行程或為知識庫建立索引。缺少的資料不會被當成成功的空結果呈現。

## 知識庫工具 {#kb-tools}

| 工具 | 用途 |
| ---- | ---- |
| `kb.query` | 針對程式碼知識進行語意與全文混合搜尋。適用於開放式問題。 |
| `kb.get_api` | 類別 / 介面 / 型別的 API 介面 — 簽章、裝飾子、成員、繼承關係 |
| `kb.get_module` | 模組資訊：概觀、規格、相依項目、被相依項目、常見陷阱 |
| `kb.repo_map` | 壓縮後的架構地圖（2–5K tokens）。**從這裡開始掌握專案全貌。** |
| `kb.get_pattern` | 附帶程式碼的單一具名開發模式 |
| `kb.list_patterns` | 所有可用的模式 |
| `kb.get_gotchas` | 已知陷阱與重要警告（修改不熟悉的程式碼前必備） |
| `kb.search_symbols` | 依名稱或種類搜尋類別 / 介面 / 型別 |
| `kb.dependencies` | 模組的相依關係圖 — 相依於 + 被相依於 |
| `kb.index` | 從代理觸發（增量或完整）重新建立索引 |
| `kb.status` | 索引健康狀態、項目數量、最後建立索引的時間戳記 |

代理在進行變更前，通常會先使用 `kb.repo_map`（掌握全貌），接著使用 `kb.query`（尋找相關項目），再使用 `kb.get_api`（驗證簽章）。

## 管理工具 — 應用程式 {#management-tools--apps}

| 工具 | 效果 |
| ---- | ---- |
| `apps.list` | 受管應用程式清單 |
| `apps.start` | 依名稱啟動應用程式 |
| `apps.stop` | 停止應用程式（正常關閉 + 選擇性強制停止） |
| `apps.restart` | 停止 + 啟動 |
| `apps.status` | 守護行程整體概觀 |
| `apps.logs` | 追蹤最新日誌（行數 + 等級 + grep） |
| `apps.scale` | 在下次重新啟動前，將 `name` 中明確的 `process` 集區調整為 `count` 個執行個體 |
| `apps.inspect` | 應用程式的深度診斷 |

`apps.scale` 需要全部三個欄位：`name`、`process` 與正整數 `count`。它只會變更已宣告的現有集區；傳統應用程式與單例（singleton）會拒絕此操作。回傳的 `ProcessInfoDto.processes` 包含所選集區觀察到的大小。組態設定維持不變，重新啟動會還原為初始大小，且後續仍可由自動擴縮進行調整。目前的擁有者必須支援 `processPoolResize@1`；僅更新後端並不會升級該擁有者。若 RPC 結果不明，請先檢查程序再重試。

## 管理工具 — 基礎架構 {#management-tools--infra}

| 工具 | 效果 |
| ---- | ---- |
| `infra.status` | 完整基礎架構狀態：容器、映像檔、連接埠、健康狀態 |
| `infra.containers` | 受管容器清單 |
| `infra.connection` | 邏輯服務解析後的主機 / 連接埠 / 憑證 |
| `infra.start` / `infra.stop` | 啟動或停止單一受管容器 |
| `infra.logs` | 追蹤單一容器的最新日誌 |
| `infra.log_stats` | 日誌擷取計數器（已儲存、已捨棄、已緩衝） |

> 並沒有 `infra.psql` 或 `infra.redis`。這兩者過去曾列於此處，且都呼叫了不存在的 RPC；目前並沒有可執行任意 SQL 陳述式或 Redis 命令的服務，而且是否新增一個讓代理對話對象都能觸及的服務，是維運人員的決策，而非待填補的缺口。請在主機上使用 `omnitron infra psql`，讓影響範圍僅限於輸入指令的人員。
>
> 佈建（`infra.up` / `infra.down`）同樣僅限 CLI：它會啟動或停止整個 stack 的容器，這預設不應該交由代理執行。

## 管理工具 — 監控 {#management-tools--monitoring}

| 工具 | 效果 |
| ---- | ---- |
| `monitoring.snapshot` | 受限指標、警示摘要與擷取遺失證據；部分來源會明確標示 |
| `metrics.series` | 明確的應用程式 / 指標名稱與受限的歷史時間視窗 |
| `alerts.active` | 讀取最多 100 筆觸發中的警示但不進行確認 |
| `health.check` | 對單一應用程式執行主動探針；省略 `app` 時則檢查整個平台 |
| `metrics.get` | 彙總指標快照 |
| `metrics.app` | 個別應用程式指標 |
| `logs.query` | 已儲存的日誌。全文篩選參數為 `search`；使用 `limit` / `offset` 分頁 |
| `logs.tail` | 最新的日誌項目，依最舊到最新排序 — 可輪詢以取得近即時日誌 |
| `logs.stats` | 精確的已儲存記錄數量；可能會掃描大型封存，請避免頻繁輪詢 |

## 管理工具 — 控制平面 {#management-tools--control-plane}

| 工具 | 效果 |
| ---- | ---- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Stack 生命週期 |
| `project.list` / `project.scan` / `project.apps` | 專案登錄檔 |
| `secret.list` / `secret.get` / `secret.set` | 密鑰管理 |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | 資料庫備份 |
| `deploy.history` | 保留的舊版應用程式操作記錄；請透過帶有明確 `release` 的 `stack.start` 進行部署 |
| `fleet.status` / `fleet.summary` | Fleet 節點與計數 |
| `k8s.pods` / `k8s.scale` | Kubernetes Pod 與擴縮 |
| `pipeline.list` / `pipeline.run` / `pipeline.status` | 管理員 Xec 自動化；執行時需要來自已檢閱定義的 `expectedRevision` |

以下工具刻意不予提供：`stack.create`（建立 stack 應使用 `omnitron stack create`，操作失誤會導致基礎架構卡在異常狀態）、`deploy.build`、`cluster.status`、`fleet.health`，以及兩個 `webapp.*` 工具 — Console 是透過在本機執行 Docker 的 CLI 命令進行管理，背後並沒有對應的服務。

請以已註冊的 `tools/list` 回應作為即時目錄。它取決於此程序可用的守護行程與知識庫服務。強型別處理常式會呼叫現有的 RPC 方法，而不會假設每個 CLI 命令都有對應的服務端點。

關於限制、權限與取消行為，請參閱[受限監控證據](./observability.md#bounded-queries-and-agent-evidence)與[Xec 自動化](./automation.md)。

## 知識庫索引生命週期 {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

索引儲存於 `~/.omnitron/kb.db`（SurrealKV）。結構定義如下：

- **Symbols** — 類別、介面、型別、函式、列舉
- **Modules** — 包含概觀、相依項目與常見陷阱的套件
- **Patterns** — 標準開發範例
- **Gotchas** — 每個模組的已知陷阱
- **Docs** — 與符號一併建立索引的長篇 Markdown 文件

混合搜尋結合了：
- 針對名稱與文件的全文 BM25 搜尋
- （可用時）針對「開放式問題」類型的語意嵌入向量（embeddings）

這兩種索引都會在執行 `omnitron kb index` 時一併更新。

## Monorepo 的索引策略 {#indexing-strategy-for-a-monorepo}

重新建立索引預設為增量式（透過 manifest 快取），因此在完成一批編輯後執行單純的 `omnitron kb index` 成本很低 — 可將其接入 pre-commit hook，或在變更公開介面後手動執行。針對 CI / 正式環境讀取：

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

完整重建索引具備冪等性且時間受限 — 即使在大型程式碼庫上，通常也只需數分鐘。

`OMNITRON_ROOT` 環境變數決定要建立索引的根目錄（預設為 `cwd`）。當您從專案目錄外部執行 MCP 伺服器時特別有用。

## 工具撰寫（擴充 MCP） {#tool-authoring-extend-mcp}

工具位於 `apps/omnitron/src/mcp/tool-groups/` 目錄下。每個群組會匯出一個工廠函式：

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

工具定義介面為 `IMcpToolDef`（位於 `apps/omnitron/src/mcp/types.ts`）；現有的群組工廠函式（`createKbTools`、`createAppsTools` 等）皆以鬆散型別 `any` 接收相關的用戶端或服務。處理常式回傳原始物件或字串 — `McpBridge` 會對其執行 `JSON.stringify` 並包裝為 `{ content: [...] }` 外殼（envelope）；請勿自行建構該外殼，否則會造成雙重編碼。

`description` 欄位是**代理用來決定是否呼叫該工具的依據**。請務必撰寫具體明確的說明。

## 代理可呼叫工具的最佳實務 {#best-practices-for-agent-callable-tools}

- **原子化操作。** 一個工具只負責一個結果 — 不要把「部署 + 擴縮 + 重啟」綁在同一個工具中。
- **盡可能保持冪等性。** 代理會在暫時性失敗時重試；非冪等工具會造成重複執行的錯誤。
- **嚴格的輸入結構定義。** 使用帶有 `required` 與 `enum` 限制的 JSON schema — 可縮小代理發生失敗的範圍。
- **具描述性的錯誤訊息。** 當工具失敗時，回傳清楚的訊息讓代理能自行恢復（例如：「找不到應用程式。可用項目：api、worker、scheduler。」）。
- **先讀後寫模式。** 為每個 `do` 操作提供對應的 `list` / `status` — 代理會在採取行動前先行檢查。
- **限制危險的副作用。** 會銷毀資料的工具（`infra.down --volumes`、`backup.restore`）應該要求明確的確認旗標。

## 驗證模型 {#auth-model}

MCP 伺服器**繼承本機 Unix socket 的信任模型**。`kb mcp` 命令不接受任何連線旗標 — 它總是建立一個本機守護行程用戶端（`createDaemonClient()`），與 `~/.omnitron/daemon.sock` 通訊。只要代理程序能存取該 socket，就會以管理員身分執行（與 CLI 相同模型）。以不同作業系統使用者身分執行的不同程序 → 對應不同守護行程 → 擁有不同權限範圍。

> **目前不支援遠端 / TCP MCP 傳輸。** `kb mcp` 沒有 `--daemon-url` 或 `--token` 選項；伺服器無法指向遠端守護行程。若要操作遠端主機，請**在該主機上**執行 MCP 伺服器（透過 SSH 工作階段或在其容器內執行），使其存取該處的本機 socket，並相應地限制代理的作業系統層級存取權限。

請讓代理的權限符合其預期的操作範圍。由於本機 socket 存取權實際上等同於管理員權限，最強力的控制手段在於**您在何處**執行 MCP 伺服器，以及它能存取**哪台主機**的守護行程。

## 常見代理工作流程 {#common-agent-workflows}

### 「X 的用途是什麼？」 {#what-does-x-do}

1. `kb.repo_map` → 掌握全貌
2. `kb.query "X"` → 尋找相關項目
3. `kb.get_api "X"` 或 `kb.get_module "X"` → 查看詳細資訊
4. 代理依據結果作答

### 「平台目前健康嗎？」 {#is-the-platform-healthy}

1. `apps.status` → 守護行程概觀
2. `health.check` → 綜合健康檢查
3. `metrics.get` → CPU / 記憶體彙總指標
4. `apps.logs` → 篩選近期錯誤
5. 代理彙整摘要

### 「修復這次失敗的部署」 {#fix-this-failing-deploy}

1. `deploy.status <runId>` → 查看失敗原因
2. `apps.logs <appName> --level error --grep deploy` → 查看上下文日誌
3. `kb.get_gotchas <appName>` → 檢查已知問題
4. `apps.inspect <appName>` → 檢視即時狀態
5. 代理提出修復建議；維運人員確認

### 「建立新應用程式骨架」 {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → 取得標準骨架範本
2. `kb.get_module "<related-app>"` → 查看類似範例
3. 代理產生檔案；維運人員審查

## 成本與延遲 {#cost-and-latency}

- **工具呼叫**至背景服務基本上是零成本的（透過 Unix socket RPC）。
- **知識庫查詢**若啟用語意搜尋會載入嵌入模型——冷啟動會增加 1-2 秒；後續查詢則在 1 秒內完成。
- **MCP 伺服器本身**相當輕量（常駐記憶體約 50-100 MB）。

請將其作為代理程式工作階段的長駐伴隨程序執行；每次提示都重新啟動會帶來明顯的延遲。

## 反模式 {#anti-patterns}

- **未經思考就將 MCP 伺服器執行在正式環境背景服務 socket 旁。** 本機 socket 存取具有管理員權限——請將伺服器保留在開發或預備主機上，或為具破壞性的工具加上操作人員確認機制，因為目前 MCP 介面的權杖尚不支援逐一限定角色範圍。
- **在執行基於 MCP 的程式碼審查前，於 CI 中略過 `kb index`。** 過時的知識庫會讓代理程式自信地做出錯誤判斷。
- **單次原子性地執行多個動作的工具。** 代理程式無法針對部分成功進行重試；背景服務最終會停留在套用一半的狀態。
- **未先列出狀態就直接進行變更的工具。** 代理程式在執行動作前若能先檢視目前狀態，運作效果會更好。
- **通用的「執行 SQL」／「執行指令」工具。** 影響範圍過大、難以稽核，也讓代理程式難以正確使用。範圍明確的領域專用工具才是更好的選擇。

## 延伸閱讀 {#see-also}

- [CLI / 知識庫](./cli.md#knowledge-base-mcp)
- [設定](./configuration.md) — 背景服務設定
- [背景服務 / 驗證流程](./daemon.md#auth-flow) — 本機 Unix-socket 信任模型
- [最佳實務](./best-practices.md)
