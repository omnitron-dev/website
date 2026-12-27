---
sidebar_position: 3
id: "zh-tw/foundations/monorepo"
slug: "/zh-tw/docs/foundations/monorepo"
title: "Monorepo 目錄結構"
description: "在 Omnitron 原始碼儲存庫中定位監控程式、公開套件、建置工作與測試。"
locale: "zh-tw"
canonicalId: "foundations/monorepo"
canonicalSha256: "465ea11dada4d0c3"
---

# Monorepo 目錄結構 {#monorepo-layout}

位於 <https://github.com/omnitron-dev/omni> 的 Omnitron 原始碼目錄樹。

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — 監控程式、CLI 與控制平面
    - `webapp/` — Console，註冊為獨立的 workspace
- `packages/`
  - `titan/` — 應用程式生命週期、相依性注入與 Netron 核心
  - `titan-auth/` — 身分驗證
  - `titan-cache/` — 快取
  - `titan-database/` — Kysely 整合與資料庫遷移
  - `titan-discovery/` — 服務探索
  - `titan-events/` — 事件匯流排
  - `titan-health/` — 健康狀態指標
  - `titan-lock/` — 分散式鎖定
  - `titan-lumen/` — 授權文件服務與持久性編寫
  - `titan-mailer/` — 電子郵件傳送
  - `titan-metrics/` — 指標收集與持久化
  - `titan-notifications/` — 通知管道
  - `titan-pm/` — 程序管理
  - `titan-ratelimit/` — 速率限制
  - `titan-redis/` — Redis 整合
  - `titan-scheduler/` — 排程工作
  - `titan-storage/` — 儲存空間契約與配接器
  - `titan-telemetry-relay/` — 持久性遙測傳送
  - `prism/` — 共用 React 元件與設計系統
  - `lumen/` — 文件建置、CLI 與靜態網站產生
  - `lumen-ast/` — 文件編譯器與 HTML、Markdown 及 Typst 輸出
  - `lumen-ui/` — 文件導覽與互動式元件
  - `lumen-migrate/` — 文件遷移工具
  - `netron-browser/` — 瀏覽器端 RPC 用戶端
  - `netron-http-core/` — 共用 HTTP 傳輸契約
  - `netron-protocol/` — 共用傳輸協定
  - `netron-react/` — React RPC 整合
  - `access/` — 共用存取控制基礎元件
  - `common/` — 共用工具函式庫
  - `cuid/` — 唯一識別碼
  - `eventemitter/` — 同步與非同步事件
  - `msgpack/` — MessagePack 序列化
  - `testing/` — 測試輔助工具與執行時期配接器
  - `kb/` — 知識庫工具
- `.xec/` — 儲存庫與發布命令
- `pnpm-workspace.yaml` — Workspace 與相依性原則
- `turbo.json` — 工作相依圖與快取組態
- `package.json` — 儲存庫進入點
:::

## Workspace 邊界 {#workspace-boundaries}

`pnpm-workspace.yaml` 宣告了三個 workspace glob 模式：

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
```

Web Console 必須明確註冊，因為它位於 `omnitron` 應用程式的目錄樹中，但本身是一個獨立的 workspace。

## 建置編排 {#build-orchestration}

Xec 負責編排儲存庫的驗證與發布作業。Turbo 則提供宣告於 `turbo.json` 中的套件工作相依圖與建置快取。各套件的指令碼仍可單獨使用，以支援特定開發工作：

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## 套件獨立性 {#package-independence}

`packages/` 中的每個套件皆獨立發布。取用端只需引入所需的部分；`@omnitron-dev/titan` 中不會匯入 `@omnitron-dev/prism`，反之亦然。

Titan 模組會自行宣告相依套件與 peer 相依性需求。請依應用程式需求選擇所需的整合項目；例如，`titan-cache` 並不需要 `titan-database`。確切的規格契約請參閱各套件的清單檔案（manifest）。
