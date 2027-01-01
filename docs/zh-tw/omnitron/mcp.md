---
sidebar_position: 15
id: "zh-tw/omnitron/mcp"
slug: "/zh-tw/docs/omnitron/mcp"
title: "MCP + 知識庫"
description: "透過 Model Context Protocol 整合 AI 代理 — 知識庫與管理工具。"
locale: "zh-tw"
canonicalId: "omnitron/mcp"
canonicalSha256: "7a96ace1f055a34c"
---

# MCP + 知識庫 {#mcp-knowledge-base}

Omnitron 內建 Model Context Protocol 伺服器，向 AI 代理（Claude、IDE 助理、CI 機器人、程式碼審查代理）提供**兩個操作介面**：

1. **知識庫（Knowledge base）** — 跨程式碼庫的語意與全文搜尋，並提供 API 介面、模組、模式及常見陷阱的結構化存取。
2. **管理平面（Management plane）** — 透過已實作的 MCP 工具目錄操作應用程式、基礎架構、監控、機密、備份、部署與管線。僅限 CLI 的操作仍維持僅限 CLI。

已依據 `apps/omnitron/src/mcp/` 與 `apps/omnitron/src/commands/kb.ts` 驗證。

目前的 stdio 管理伺服器透過守護行程擁有者的管理用 Unix socket 連線，僅適用於受信任的本機代理主機。在該主機中過濾可見工具並非伺服器端委派。在將代理嵌入多使用者 Console 之前，請先參閱[代理與委派操作](./agents.md)。

## 啟動伺服器 {#starting-the-server}

```bash
omnitron kb mcp
```

就是這麼簡單。伺服器會在 stdio（MCP 傳輸格式）上執行，並持續運作直到用戶端關閉串流。代理主機的設定通常會依以下方式串接：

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

實際設定會依主機而異（Claude Desktop、IDE 外掛程式、自訂代理）。

## 代理可見的內容 {#what-the-agent-sees}

這兩個操作介面會根據目前可用的項目有條件地註冊：

| 工具群組 | 必要條件 | 無法使用時 |
| ---------- | -------- | ---------------- |
| `kb.*` | 已建立知識庫索引（`omnitron kb index`） | 「請先執行 `omnitron kb index`」 |
| `apps.*` | 守護行程執行中 | 「請執行 `omnitron up` 啟動守護行程」 |
| `infra.*` | 守護行程執行中 | （同上） |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | 守護行程執行中 | （同上） |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | 守護行程執行中 | （同上） |

當相依項目無法使用時，對應的工具名稱仍會以 **UNAVAILABLE** 虛設常式（stub）的形式顯示。呼叫該工具會回傳錯誤，說明如何啟動守護行程或為知識庫建立索引。缺少的資料不會被呈現為成功的空結果。

## 知識庫工具 {#kb-tools}

| 工具 | 用途 |
| ---- | ------- |
| `kb.query` | 針對程式碼知識進行語意與全文混合搜尋。適合開放式問題。 |
| `kb.get_api` | 類別／介面／型別的 API 介面 — 簽章、裝飾器、成員、繼承關係 |
| `kb.get_module` | 模組資訊：概觀、規格、相依項目、被相依項目、常見陷阱 |
| `kb.repo_map` | 壓縮版架構地圖（2-5K token）。**建議從此處開始掌握專案全貌。** |
| `kb.get_pattern` | 取得單一具名開發模式及其程式碼 |
| `kb.list_patterns` | 所有可用的開發模式 |
| `kb.get_gotchas` | 已知陷阱與重要警告（修改不熟悉的程式碼前必看） |
| `kb.search_symbols` | 依名稱或種類搜尋類別／介面／型別 |
| `kb.dependencies` | 模組的相依性圖表 — 相依對象與被相依對象 |
| `kb.index` | 從代理觸發（增量或完整）重新建立索引 |
| `kb.status` | 索引健康狀態與條目數量 |

代理通常會先使用 `kb.repo_map`（掌握全貌），接著使用 `kb.query`（尋找目標），然後使用 `kb.get_api`（驗證簽章），最後才進行修改。

## 管理工具 — 應用程式 {#management-tools--apps}

| 工具 | 作用 |
| ---- | ------ |
| `apps.list` | 受管應用程式清單 |
| `apps.start` | 依名稱啟動應用程式 |
| `apps.stop` | 停止應用程式（正常停止與可選的強制停止） |
| `apps.restart` | 停止後重新啟動 |
| `apps.status` | 整個守護行程的狀態概觀 |
| `apps.logs` | 追蹤即時日誌（行數 + 等級 + grep 篩選） |
| `apps.scale` | 將 `name` 中明確指定的 `process` 集區調整為 `count` 個執行個體，直到重新啟動為止 |
| `apps.inspect` | 應用程式的深度診斷 |

`apps.scale` 需要提供全部三個欄位：`name`、`process`，以及正整數 `count`。它僅會變更現有的已宣告集區；傳統應用程式與單例（singleton）將會拒絕此操作。回傳的 `ProcessInfoDto.processes` 會包含所選集區實際觀察到的大小。設定檔保持不變，重新啟動後會恢復初始大小，且自動擴縮之後仍可調整該大小。目前的擁有者必須支援 `processPoolResize@1`；僅更新後端並不會升級該擁有者。若 RPC 結果不明，請先檢查處理程序再重試。

## 管理工具 — 基礎架構 {#management-tools--infra}

| 工具 | 作用 |
| ---- | ------ |
| `infra.status` | 完整基礎架構狀態：容器、映像檔、連接埠、健康狀態 |
| `infra.containers` | 受管容器清單 |
| `infra.connection` | 邏輯服務解析後的主機／連接埠／憑證 |
| `infra.start` / `infra.stop` | 啟動或停止單一受管容器 |
| `infra.logs` | 追蹤單一容器的日誌 |
| `infra.log_stats` | 日誌擷取計數器（已儲存、已捨棄、已緩衝） |

> 系統中沒有 `infra.psql` 或 `infra.redis`。這兩者先前曾列於此處，且兩者呼叫的 RPC 皆不存在；並沒有任何服務會執行任意 SQL 陳述式或 Redis 命令，而是否要新增一個可由代理通訊對象存取的這類服務，應由維運人員決定，而非待補齊的缺口。請在主機上使用 `omnitron infra psql`，讓影響範圍僅限於實際輸入指令的人員。
>
> 佈建功能（`infra.up`／`infra.down`）同樣僅限 CLI：它會啟動及停止整個堆疊的容器，預設不應交由代理執行。

## 管理工具 — 監控 {#management-tools--monitoring}

| 工具 | 作用 |
| ---- | ------ |
| `monitoring.snapshot` | 受限範圍內的指標、警示摘要與擷取遺失證據；部分來源會明確標示 |
| `metrics.series` | 明確指定應用程式／指標名稱與受限的歷史時間視窗 |
| `alerts.active` | 讀取最多 100 筆觸發中的警示，且不會予以確認（acknowledge） |
| `health.check` | 對單一應用程式執行主動探測；若省略 `app` 則探測整個平台 |
| `metrics.get` | 彙總指標快照 |
| `metrics.app` | 個別應用程式指標 |
| `logs.query` | 查詢已儲存的日誌。全文篩選參數為 `search`；以 `limit` / `offset` 分頁 |
| `logs.tail` | 取得最新的日誌條目，由舊到新排序 — 適合輪詢以接近即時檢視 |
| `logs.stats` | 精確的已儲存紀錄數量；可能會掃描大型封存檔，請避免頻繁輪詢 |

## 管理工具 — 控制平面 {#management-tools--control-plane}

| 工具 | 作用 |
| ---- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | 堆疊生命週期管理 |
| `project.list` / `project.scan` / `project.apps` | 專案登錄表 |
| `secret.list` / `secret.get` / `secret.set` | 機密管理 |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | 資料庫備份 |
| `deploy.history` | 保留的舊版應用程式操作紀錄；請透過 `stack.start` 搭配明確的 `release` 進行部署 |
| `fleet.status` / `fleet.summary` | 機群節點與數量 |
| `k8s.pods` / `k8s.scale` | Kubernetes Pod 與擴縮 |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | 管理員 Xec 自動化；`pipeline.run` 與 `pipeline.prepare` 需要來自已檢視定義的 `expectedRevision` |

以下工具刻意不予提供：`stack.create`（建立堆疊需使用 `omnitron stack create`，一旦出錯會導致基礎架構卡死）、`deploy.build`、`cluster.status`、`fleet.health`，以及兩個 `webapp.*` 工具 — 由於 Console 是由在本機執行 Docker 的 CLI 命令所管理，背後並沒有對應的服務。

請將已註冊的 `tools/list` 回應作為即時目錄。它取決於此處理程序可用的守護行程與知識庫服務。具型別的處理常式會呼叫現有的 RPC 方法，而不會假設每個 CLI 命令都有對應的服務端點。

關於限制、權限與取消行為，請參閱[受限監控證據](./observability.md#bounded-queries-and-agent-evidence)與 [Xec 自動化](./automation.md)。

## 知識庫索引生命週期 {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health and entry counts
omnitron kb query "<question>" # one-shot query (test the index)
```

索引存放於 `~/.omnitron/kb.db`（SurrealKV）。結構定義如下：

- **Symbols** — 類別、介面、型別、函式、列舉
- **Modules** — 包含概觀、相依項目與常見陷阱的套件
- **Patterns** — 標準開發範本
- **Gotchas** — 每個模組的已知陷阱
- **Docs** — 與符號一同建立索引的長篇 Markdown 文件

混合搜尋結合了以下兩者：
- 針對名稱與文件的全文 BM25 搜尋
- 語意嵌入（當可用時），用於處理「開放式問題」類型的查詢

兩組索引皆會在執行 `omnitron kb index` 時同步更新。

## Monorepo 的索引建立策略 {#indexing-strategy-for-a-monorepo}

重新建立索引預設為增量式（透過資訊清單快取），因此在一批修改後直接執行 `omnitron kb index` 的成本很低 — 您可將其串接至 pre-commit 勾點，或在變更公開介面後手動執行。若用於 CI 或正式環境讀取：

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

完整重新建立索引具冪等性且時間受限 — 即使在大型程式碼庫中通常也只需數分鐘。

`OMNITRON_ROOT` 環境變數可指定建立索引的根目錄（預設為 `cwd`）。從專案目錄外部執行 MCP 伺服器時相當實用。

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

接著在 `kb mcp` 命令（`apps/omnitron/src/commands/kb.ts`）中註冊：

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

工具定義介面為 `IMcpToolDef`（位於 `apps/omnitron/src/mcp/types.ts`）；現有的群組工廠（`createKbTools`、`createAppsTools` 等）皆以寬鬆型別 `any` 接收相關的用戶端／服務。處理常式會回傳原始物件或字串 — `McpBridge` 會對其執行 `JSON.stringify` 並包裝進 `{ content: [...] }` 封套（envelope）；請勿自行建構該封套，否則會導致重複編碼。

`description` 欄位是**代理用來決定是否呼叫該工具的依據**。請務必撰寫得具體明確。

## 供代理呼叫的工具最佳實務 {#best-practices-for-agent-callable-tools}

- **原子性操作。** 一個工具只負責一個結果 — 不要將「部署 + 擴縮 + 重啟」綁在同一個工具中。
- **盡可能具備冪等性。** 代理會在暫時性失敗時重試；非冪等工具會導致重複執行的錯誤。
- **嚴格的輸入結構定義。** 使用帶有 `required` 與 `enum` 條件約束的 JSON schema，以縮減代理發生錯誤的可能。
- **具描述性的錯誤訊息。** 當工具失敗時，回傳清楚的訊息讓代理能夠恢復（例如：「App not found. Available: api, worker, scheduler.」）。
- **先讀後寫模式。** 為每個 `do` 操作提供對應的 `list`／`status` — 讓代理在行動前先檢查狀態。
- **限制危險的副作用。** 會修改或覆寫持久性資料的工具（`backup.restore`、`stack.stop`）應要求明確的確認旗標或經過審查的摘要（digest）。

## 驗證模型 {#auth-model}

MCP 伺服器**繼承本機 Unix socket 的信任模型**。`kb mcp` 命令不接受連線旗標 — 它一律會建立與 `~/.omnitron/daemon.sock` 通訊的本機守護行程用戶端（`createDaemonClient()`）。只要代理處理程序能夠存取該 socket，它就會以管理員身分執行（與 CLI 採用相同模型）。若以不同的作業系統使用者執行不同處理程序 → 對應不同守護行程 → 對應不同權限範圍。

> **目前不支援遠端／TCP MCP 傳輸。** `kb mcp` 沒有 `--daemon-url` 或 `--token` 選項，因此伺服器無法指向遠端守護行程。若要操作遠端主機，請**在該主機上**執行 MCP 伺服器（透過 SSH 工作階段或在其容器內部），使其存取該處的本機 socket，並相應地限制代理的作業系統層級存取權限。

請讓代理的能力符合其預期的權限範圍。由於本機 socket 的存取權限實質上等同於管理員，最有效的控管方式是決定**在何處**執行 MCP 伺服器，以及它能存取**哪部主機**的守護行程。

## 常見代理工作流程 {#common-agent-workflows}

### 「X 的作用是什麼？」 {#what-does-x-do}

1. `kb.repo_map` → 掌握整體結構
2. `kb.query "X"` → 尋找相關條目
3. `kb.get_api "X"` 或 `kb.get_module "X"` → 取得詳細資訊
4. 代理根據結果作答

### 「平台目前健康嗎？」 {#is-the-platform-healthy}

1. `apps.status` → 守護行程概覽
2. `health.check` → 綜合健康狀態
3. `metrics.get` → CPU／記憶體彙總
4. `apps.logs` → 篩選近期錯誤
5. 代理彙整摘要

### 「修復這次失敗的部署」 {#fix-this-failing-deploy}

1. `pipeline.status <runId>`（以及用 `stack.status` 查看即時堆疊狀態）→ 確認失敗項目
2. `apps.logs <appName> --level error --grep deploy` → 取得前後文
3. `kb.get_gotchas <appName>` → 查看已知問題
4. `apps.inspect <appName>` → 檢查即時狀態
5. 代理提出修復方案；操作人員確認

### 「建立新應用程式骨架」 {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → 取得標準骨架
2. `kb.get_module "<related-app>"` → 參考相似範例
3. 代理產生檔案；操作人員審查

## 成本與延遲 {#cost-and-latency}

- **對守護行程的工具呼叫**幾乎沒有額外開銷（Unix socket RPC）。
- **使用語意搜尋的知識庫查詢**會載入嵌入模型（embedding model）——冷啟動會增加 1–2 秒；後續查詢皆在亞秒級內完成。
- **MCP 伺服器本身**相當輕量（常駐記憶體約 50–100 MB）。

建議將其作為代理工作階段的常駐輔助程序運行；每次提示詞都重新啟動會帶來明顯的延遲。

## 反模式 {#anti-patterns}

- **未經思考就將 MCP 伺服器執行在正式環境守護行程 socket 旁。** 本機 socket 存取具有管理員權限——請將伺服器保留在開發或預備（staging）主機上，或是將破壞性工具置於操作人員確認閘道之後，因為目前 MCP 介面尚未提供針對個別權杖（token）的角色權限範圍控管。
- **在進行基於 MCP 的程式碼審查前，於 CI 中略過 `kb index`。** 過時的知識庫會讓代理在錯誤的資訊下表現得自信滿滿。
- **以單一工具執行多項原子性操作。** 代理無法針對部分成功的結果進行重試；守護行程最終會停留在套用一半的狀態。
- **未先列出狀態就直接進行變更的工具。** 當代理能在執行動作前先看到目前狀態時，表現會更好。
- **泛用的「執行 SQL」／「執行指令」工具。** 影響範圍過大、難以稽核，且代理難以正確使用。範圍明確的領域專用工具更為理想。

## 延伸閱讀 {#see-also}

- [CLI / 知識庫](./cli.md#knowledge-base-mcp)
- [設定](./configuration.md) — 守護行程設定
- [守護行程 / 驗證流程](./daemon.md#auth-flow) — 本機 Unix-socket 信任模型
- [最佳實踐](./best-practices.md)
