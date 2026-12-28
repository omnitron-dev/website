---
sidebar_position: 3
id: "zh-tw/foundations/monorepo"
slug: "/zh-tw/docs/foundations/monorepo"
title: "Monorepo 結構"
description: "在 Omnitron 原始碼儲存庫中定位監控程式、公開套件、建置工作與測試。"
locale: "zh-tw"
canonicalId: "foundations/monorepo"
canonicalSha256: "cc18448e529d02ce"
---

# Monorepo 結構 {#monorepo-layout}

Omnitron 原始碼樹位於 <https://github.com/omnitron-dev/omni>。

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — 監控程式、CLI 與控制平面
    - `webapp/` — Console 主控台，註冊為獨立的工作區
- `packages/`
  - `titan/` — 應用程式生命週期、相依性注入與 Netron 核心
  - `titan-auth/` — 驗證
  - `titan-cache/` — 快取
  - `titan-database/` — Kysely 整合與資料庫遷移
  - `titan-discovery/` — 服務探索
  - `titan-events/` — 事件匯流排
  - `titan-health/` — 健康檢查指標
  - `titan-lock/` — 分散式鎖定
  - `titan-lumen/` — 授權文件服務與持久性編寫
  - `titan-mailer/` — 電子郵件傳送
  - `titan-metrics/` — 指標收集與持久化
  - `titan-notifications/` — 通知管道
  - `titan-pm/` — 行程管理
  - `titan-ratelimit/` — 速率限制
  - `titan-redis/` — Redis 整合
  - `titan-scheduler/` — 排程工作
  - `titan-storage/` — 儲存契約與配接器
  - `titan-telemetry-relay/` — 持久性遙測傳送
  - `prism/` — 共用 React 元件與設計系統
  - `lumen/` — 文件建置、CLI 與靜態網站產生
  - `lumen-ast/` — 文件編譯器與 HTML、Markdown 及 Typst 輸出
  - `lumen-ui/` — 文件導覽與互動式元件
  - `lumen-migrate/` — 文件遷移工具
  - `netron-browser/` — 瀏覽器 RPC 用戶端
  - `netron-http-core/` — 共用 HTTP 傳輸契約
  - `netron-protocol/` — 共用通訊協定
  - `netron-react/` — React RPC 整合
  - `access/` — 共用存取控制基本元件
  - `common/` — 共用公用程式
  - `cuid/` — 唯一識別碼
  - `eventemitter/` — 同步與非同步事件
  - `msgpack/` — MessagePack 序列化
  - `testing/` — 測試輔助工具與執行時期配接器
  - `kb/` — 知識庫工具
- `tools/` — 內部儲存庫工具（例如 `tools/lint`）
- `.xec/` — 儲存庫與發布命令
- `pnpm-workspace.yaml` — 工作區與相依性原則
- `turbo.json` — 工作圖與快取設定
- `package.json` — 儲存庫進入點
:::

## 工作區邊界 {#workspace-boundaries}

`pnpm-workspace.yaml` 宣告了四個工作區 glob 模式：

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
  - tools/*
```

Web 主控台是明確註冊的，因為它位於 `omnitron` 應用程式的目錄樹內，但本身是獨立的工作區。

## 建置編排 {#build-orchestration}

Xec 負責編排儲存庫的資格驗證與發布。Turbo 則提供在 `turbo.json` 中宣告的套件工作圖與建置快取。各套件的 scripts 仍可供專注開發時使用：

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## 套件獨立性 {#package-independence}

`packages/` 中的每個套件皆可獨立發布。取用端僅需引入其所需的套件；`@omnitron-dev/titan` 內沒有任何程式碼會匯入 `@omnitron-dev/prism`，反之亦然。

Titan 模組會自行宣告其相依性與同儕套件（peer）需求。請依需求選擇應用程式所需的整合模組；例如，`titan-cache` 並不需要 `titan-database`。請參閱各套件的資訊清單以取得其確切契約。
