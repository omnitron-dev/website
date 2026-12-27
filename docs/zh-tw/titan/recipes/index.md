---
sidebar_position: 1
id: "zh-tw/titan/recipes/index"
slug: "/zh-tw/docs/titan/recipes"
title: "實戰範本"
description: "針對常見後端架構的端到端多模組組合方案。"
locale: "zh-tw"
canonicalId: "titan/recipes/index"
canonicalSha256: "b202da88fce0e083"
---

# 實戰範本 {#recipes}

各別模組頁面介紹了每個模組的功能。本節則展示如何將它們**組合**起來 — 針對最常見的後端架構型態提供實際技術堆疊，包含完整的 `forRoot` 設定以及使各模組協同運作的跨模組接線方式。

每份實戰範本皆可由上到下依序閱讀：挑選符合你工作負載的範本、複製 `AppModule`、替換環境變數值，即可部署上線。

## 實戰範本一覽 {#recipes-1}

| 實戰範本 | 使用情境 |
| --- | --- |
| [API 服務堆疊](./api-service.md) | 公開 HTTP / WS API：身分驗證、資料庫、快取、速率限制、健康檢查、指標 |
| [Worker 叢集](./worker-fleet.md) | 跨 Pod 的背景工作：行程管理員、分散式鎖、排程器、指標 |
| [可觀測性堆疊](./observability-stack.md) | 透過中繼站傳送日誌 / 指標 / 追蹤 / 健康狀態 |
| [通知管線](./notifications-pipeline.md) | 生產者 → 佇列 → Worker → 通知管道，包含速率限制與偏好設定 |
| [多租戶 SaaS](./multi-tenant-saas.md) | RLS 隔離資料庫、上下文注入、租戶層級的速率限制 |

## 如何閱讀實戰範本 {#how-to-read-a-recipe}

每份實戰範本都採用相同的結構：

1. **架構型態** — 這是哪一種後端架構，以及何時應該選用它。
2. **架構圖** — 涉及的模組以及它們之間如何傳遞資料。
3. **`AppModule`** — 標準根模組，包含所需的所有 `forRoot` 設定。
4. **跨模組接線說明** — 較不明顯的關鍵細節：模組 A 的哪個 token 會被模組 B 使用、哪些順序至關重要，以及哪些設定值必須保持一致。
5. **正式環境檢查清單** — 上線前必須驗證的項目。

## 模組相依圖 {#module-dependency-map}

```mermaid
flowchart LR
  subgraph Foundation
    Redis[titan-redis]
    Logger[LoggerModule built-in]
    Config[ConfigModule built-in]
  end

  subgraph Storage
    DB[titan-database]
    Cache[titan-cache]
  end

  subgraph Coordination
    Lock[titan-lock]
    Discovery[titan-discovery]
    Scheduler[titan-scheduler]
  end

  subgraph Edge
    Auth[titan-auth]
    RateLimit[titan-ratelimit]
  end

  subgraph Workflows
    Events[titan-events]
    Notify[titan-notifications]
    PM[titan-pm]
  end

  subgraph Observability
    Health[titan-health]
    Metrics[titan-metrics]
    Relay[titan-telemetry-relay]
  end

  Cache -.L2.-> Redis
  Lock --> Redis
  Discovery --> Redis
  RateLimit -.optional.-> Redis
  Notify --> Redis
  Notify --> Events
  Scheduler -.distributed.-> Lock
  Health -.indicator.-> DB
  Health -.indicator.-> Redis
  Metrics -.ships via.-> Relay
```

請使用此圖來規劃你的技術堆疊：從你的工作負載（API / Worker / 通知）出發，並沿線追蹤其相依項目。
