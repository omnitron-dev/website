---
sidebar_position: 3
id: "zh-tw/getting-started/project-structure"
slug: "/zh-tw/docs/getting-started/project-structure"
title: "專案結構"
description: "在專案工作區中組織 Titan 應用程式、其服務合約、用戶端與測試。"
locale: "zh-tw"
canonicalId: "getting-started/project-structure"
canonicalSha256: "67b8b9d66bdf7c27"
---

# 專案結構 {#project-structure}

以 Titan 為基礎的專案參考版面配置。Omnitron monorepo 本身即採用此架構；使用端專案不需是 monorepo 也能沿用相同的慣例。

## 單一應用程式版面配置 {#single-app-layout}

:::filetree{title="my-app/"}
- `src/`
  - `modules/`
    - `users/`
      - `users.service.ts`
      - `users.module.ts`
      - `users.types.ts`
    - `orders/`
  - `app.module.ts` — 匯入其餘模組的根模組
  - `main.ts` — Application.create + 啟動
- `tsconfig.json`
- `package.json`
:::

## Monorepo 版面配置 {#monorepo-layout}

針對多服務專案，可比照 Omnitron monorepo 的架構：

:::filetree{title="my-monorepo/"}
- `apps/`
  - `api/` — 透過 HTTP/WS 公開的 Titan 服務
  - `worker/` — 僅透過 TCP 公開的 Titan 服務
  - `web/` — React 前端（Prism + netron-react）
- `packages/`
  - `shared-types/` — 所有應用程式共用的服務介面
  - `shared-modules/` — 可重複使用的 Titan 模組
- `pnpm-workspace.yaml`
- `turbo.json`
:::

### `pnpm-workspace.yaml` {#pnpm-workspaceyaml}

```yaml
packages:
  - apps/*
  - packages/*
```

### 共用服務型別 {#sharing-service-types}

服務介面應放在共用套件中，讓伺服器實作與用戶端的 `queryInterface<T>()` 呼叫都能參照到相同的型別：

:::filetree{title="packages/shared-types/"}
- `src/`
  - `users.contract.ts` — `interface UsersContract { … }`
  - `orders.contract.ts`
- `package.json`
:::

伺服器類別會實作該合約；用戶端則以它作為型別參數來呼叫 `queryInterface<UsersContract>()`。

## 組態設定 {#configuration}

Titan 的 `ConfigModule` 可從檔案、環境變數與通過結構描述驗證的覆寫值之任意組合中讀取設定。典型專案結構如下：

:::filetree{title="my-app/"}
- `config/`
  - `default.yaml` — 適用於所有環境的預設值
  - `development.yaml` — 本機開發覆寫設定
  - `production.yaml` — 正式環境覆寫設定
- `src/`
  - `app.module.ts` — 根模組與組態註冊
:::

有關組態來源、驗證與優先順序，請參閱 [ConfigModule](../titan/modules/config.mdx)。

## 慣例 {#conventions}

- **每個限界上下文一個模組。** 依據領域而非技術分層來分組服務、存放庫與結構描述。
- **將合約放在共用套件中。** 確保 `*.contract.ts` 檔案不包含執行時期匯入，以免瀏覽器套件打包時把伺服器程式碼一併引入。
- **每個應用程式一個 `main.ts`。** 根檔案負責啟動 `Application.create`；它應該是唯一在匯入時產生副作用的進入點。
