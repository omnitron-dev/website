---
sidebar_position: 1
id: "ja/titan/migrations/index"
slug: "/ja/docs/titan/migrations"
title: "移行ガイド"
description: "既存のサービスを Titan へ、関心事ごとに段階的に移行します。"
locale: "ja"
canonicalId: "titan/migrations/index"
canonicalSha256: "088d37878bc1b182"
---

# 移行ガイド {#migration-guides}

他のフレームワークや独自の Node スタックから移行される場合は、これらのガイドをご参照ください。最も一般的な出発点を網羅しており、同等の実装が Titan でどのようになるかを示しています。

すべてのガイドに共通する方針は、**関心事ごとに 1 つずつ移行する**ことです。コードベース全体を 1 つの PR で一気に Titan へ切り替えようとしないでください。次のいずれかから始めましょう。

- 新しい機能モジュール — Titan スタイルで作成し、それ以外の既存部分はそのまま残します。
- 既存の 1 つの関心事（認証、メトリクス、スケジューリングなど） — その部分だけを置き換え、ビジネスロジックには手を付けません。
- ブートストラップ層 — アプリケーションのエントリポイントを Titan の `Application.create` に移し、既存のサービスは `@Injectable` プロバイダーとして維持します。

## ガイド一覧 {#guides}

| 移行元 | 維持するものと置き換えるもの |
| --------------------------------------------- | -------------------------------------------------------------- |
| [NestJS から](./from-nestjs.md) | ほとんどの概念が 1 対 1 で対応します。主な差分はデコレーター名、RPC 用の `Netron`、およびライフサイクルです |
| [素の Express / Fastify から](./from-express.md) | モジュールシステム、DI コンテナ、ライフサイクル、型付き RPC といった構造を追加します |
| [prom-client から](./from-prom-client.md) | メトリクスレイヤーのみを置き換え、その他はすべて維持します |

## 移行元に依存しない共通パターン {#common-patterns-regardless-of-source}

### ストラングラーフィグ — モジュール単位での段階的置換 {#strangler-fig--module-by-module}

最も安全な移行戦略は、**ストラングラーフィグ（Strangler Fig）**パターンです。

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

すべてのチェックポイントでアプリケーションは正常に起動し、テストはパスし、本番環境も稼働し続けます。

### ブート時のブリッジ {#boot-time-bridging}

レガシーアプリケーションに独自のブートストラップ処理がある場合は、Titan の `Application.create({ providers: [...] })` でラップします。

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

レガシーコードはそのまま動作し続け、新しい Titan モジュールはそこに `@Inject` できるため、ご自身のペースで移行を進められます。

### 双方向ブリッジ {#two-way-bridges}

Titan サービスはレガシー関数を呼び出すことができ、レガシー関数もコンテナ経由で Titan サービスを呼び出すことができます。ロジックを重複させることなく段階的に移行するために活用してください。

```typescript
// In a Titan service:
constructor(@Inject(LEGACY_PAYMENT_TOKEN) private readonly pay: any) {}

// Or from legacy code:
const titanService = container.resolve(NewService);
await titanService.doSomething();
```

## 移行中のテスト {#testing-during-migration}

新しいコードは、レガシーコードと同じ結合テストのもとで実行してください。DI で実装を差し替えられる場合は、次の手順で進められます。

1. レガシー実装に対してテストを実行し、成功を確認します。
2. DI バインディングを Titan 実装に切り替え、テストを再実行して成功を確認します。
3. レガシーコードを削除します。

これにより、振る舞いの乖離を即座に検知できます。

## 関連項目 {#see-also}

- [ベストプラクティス / サービスの構造化](../best-practices/structuring-services.md) — Titan スタイルのサービスの配置先
- [モジュールシステム / モジュールの定義](../modules-system/defining-modules.md) — 新しい構成単位
- [テスト](../testing/overview.md) — 移行の検証方法
