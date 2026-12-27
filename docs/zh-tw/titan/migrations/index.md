---
sidebar_position: 1
id: "zh-tw/titan/migrations/index"
slug: "/zh-tw/docs/titan/migrations"
title: "遷移指南"
description: "將現有服務遷移至 Titan——一次處理一個關注點。"
locale: "zh-tw"
canonicalId: "titan/migrations/index"
canonicalSha256: "088d37878bc1b182"
---

# 遷移指南 {#migration-guides}

剛從其他框架或自行建置的 Node 技術堆疊轉過來嗎？這些指南涵蓋最常見的起始點，並說明對應的元件在 Titan 中的寫法。

所有指南的核心建議都是：**一次遷移一個關注點**。請不要試圖在單一 PR 中將整個程式碼庫切換至 Titan。您可以從以下任一項開始：

- 一個新的功能模組——以 Titan 風格撰寫；其他所有部分維持原樣。
- 一個既有的關注點（身分驗證、指標、排程）——只替換該部分，保留商業邏輯不動。
- 啟動引導層——將應用程式進入點移入 Titan 的 `Application.create`；將現有服務保留為 `@Injectable` 提供者。

## 指南 {#guides}

| 來源                                          | 您保留的部分與替換的部分                                       |
| --------------------------------------------- | -------------------------------------------------------------- |
| [從 NestJS 遷移](./from-nestjs.md)            | 大多數概念為 1:1 對應；差異在於裝飾器名稱、用於 RPC 的 `Netron` 以及生命週期 |
| [從純 Express / Fastify 遷移](./from-express.md) | 補上結構：模組系統、DI 容器、生命週期、具型別 RPC |
| [從 prom-client 遷移](./from-prom-client.md)  | 僅替換指標層——保留其餘所有程式碼                               |

## 無論來源為何的常見模式 {#common-patterns-regardless-of-source}

### 絞殺者無花果模式——逐個模組遷移 {#strangler-fig--module-by-module}

最安全的遷移策略是**絞殺者無花果（strangler fig）**模式：

```mermaid
flowchart LR
  subgraph T0["Today"]
    Old1[Legacy: auth]
    Old2[Legacy: orders]
    Old3[Legacy: payments]
    Old4[Legacy: notifications]
  end

  subgraph W1["Week 1"]
    New1[Titan: auth]
    Old2b[Legacy: orders]
    Old3b[Legacy: payments]
    Old4b[Legacy: notifications]
  end

  subgraph W4["Week 4"]
    New1c[Titan: auth]
    New2c[Titan: orders]
    Old3c[Legacy: payments]
    Old4c[Legacy: notifications]
  end

  subgraph W12["Week 12"]
    New1d[Titan: auth]
    New2d[Titan: orders]
    New3d[Titan: payments]
    New4d[Titan: notifications]
  end

  T0 --> W1 --> W4 --> W12
```

在每個檢查點，應用程式都能正常啟動、測試皆可通過，且正式環境持續穩定運作。

### 啟動時橋接 {#boot-time-bridging}

如果您的舊版應用程式有自己的啟動引導流程，可使用 Titan 的 `Application.create({ providers: [...] })` 將其包裝起來：

```typescript
import { Application } from '@omnitron-dev/titan';
import { existingService } from './legacy/services.js';

const app = await Application.create({
  providers: [
    [EXISTING_SERVICE_TOKEN, { useValue: existingService }],
  ],
  modules: [
    NewFeatureModule,                          // new code lives here
  ],
});

await app.start();
```

舊版程式碼可繼續運作；新的 Titan 模組也能透過 `@Inject` 注入其中；您可以依照自己的步調進行遷移。

### 雙向橋接 {#two-way-bridges}

Titan 服務可以呼叫舊版函式；舊版函式也可以透過容器呼叫 Titan 服務。利用這個方式就能漸進式遷移，無須複製重複的邏輯。

```typescript
// In a Titan service:
constructor(@Inject(LEGACY_PAYMENT_TOKEN) private readonly pay: any) {}

// Or from legacy code:
const titanService = container.resolve(NewService);
await titanService.doSomething();
```

## 遷移期間的測試 {#testing-during-migration}

使用與舊版程式碼相同的整合測試來執行新程式碼。如果您能在 DI 中替換實作，就可以做到：

1. 針對舊版實作執行測試——通過（綠燈）。
2. 將 DI 繫結切換為 Titan 實作——重新執行測試——通過（綠燈）。
3. 刪除舊版程式碼。

這能立即捕捉到任何行為偏移。

## 延伸閱讀 {#see-also}

- [最佳實務 / 服務結構設計](../best-practices/structuring-services.md) — Titan 風格服務的落腳處
- [模組系統 / 定義模組](../modules-system/defining-modules.md) — 全新的組合單元
- [測試](../testing/overview.md) — 如何驗證遷移結果
