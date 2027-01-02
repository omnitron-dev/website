---
sidebar_position: 2
id: "ja/titan/recipes/api-service"
slug: "/ja/docs/titan/recipes/api-service"
title: "APIサービススタック"
description: "認証、キャッシュ、ヘルスチェック、計装の明確な境界を備えたAPIインフラストラクチャを構成します。"
locale: "ja"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "b357f04172e32e06"
---

# APIサービススタック {#api-service-stack}

このレシピでは、APIアプリケーション向けのプロバイダーを構成します。モジュールをインポートしただけでは、HTTPサーバーの公開、リクエストの認可、またはすべてのメソッドの計装は行われません。アプリケーション側で、これらのプロバイダーをサービスおよびトランスポートの経路に接続する必要があります。

## 構成概要 {#shape}

| 要件 | 実装の境界 |
| --- | --- |
| 認証 | Netron認証とアプリケーション認可を設定します。`titan-auth` が検証プリミティブを提供します |
| データベース | 接続、スキーマ、およびリポジトリポリシーを提供します |
| キャッシュ | ローカルキャッシュから開始します。共有L2キャッシュには `IL2CacheAdapter` が必要です |
| レート制限 | 検証済みの呼び出し元IDから派生したキーを確認します。共有ストレージが実際に接続されている必要があります |
| ヘルスチェック | 依存関係のインジケーターを登録し、HTTPプローブルートを明示的に公開します |
| メトリクス | アプリケーションの観測値を記録し、履歴ストレージを選択します。オプションのテキスト出力は別個に扱います |

## アーキテクチャ {#architecture}

```mermaid
flowchart LR
  Client[Client] --> Boundary[Configured Netron authentication]
  Boundary --> API[Application authorization and service methods]
  API --> Limit[RateLimitService]
  API --> Cache[Local cache]
  API --> DB[DatabaseManager and repositories]
  API --> Metrics[MetricsService]
  Limit --> Redis[(Configured Redis client)]
  DB --> PG[(PostgreSQL)]
  Metrics --> History[(Selected metric history store)]
  Probe[Application HTTP probe route] --> Health[HealthService indicators]
```

アプリケーションは、リクエスト処理からレート制限、キャッシュ、メトリクスへの矢印の部分を実装します。Readinessポリシーで必要となる依存関係に対してヘルスインジケーターを設定してください。モジュールのインポートだけでは、すべての依存関係が自動的に登録されるわけではありません。

## `AppModule` {#appmodule}

このプロバイダー構成は、PostgreSQLとRedisが利用可能であることを前提としています。インメモリキャッシュとメトリクス履歴を使用しているため、それらのライフタイムは明示的です。

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanCacheModule } from '@omnitron-dev/titan-cache';
import { TitanRateLimitModule } from '@omnitron-dev/titan-ratelimit';
import { TitanHealthModule } from '@omnitron-dev/titan-health';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanRedisModule.forRoot({
      config: { host: 'localhost', port: 6379, db: 0 },
    }),
    TitanDatabaseModule.forRoot({
      connection: {
        dialect: 'postgres',
        connection: process.env.DATABASE_URL!,
      },
    }),
    TitanCacheModule.forRoot({ maxSize: 5_000, defaultTtl: 60, evictionPolicy: 'lru' }),
    TitanRateLimitModule.forRoot({
      storageType: 'redis',
      strategy: 'sliding-window',
      defaultLimit: 100,
      defaultWindowMs: 60_000,
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
    }),
    TitanMetricsModule.forRoot({
      appName: 'my-api',
      collection: { process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
    }),
  ],
})
export class AppModule {}
```

起動前に必須の設定を検証してください。リスナーを公開する前に、アプリケーションのサービスプロバイダーを登録し、[Netron認証](../netron/authentication.md)を設定してください。検証設定については[認証](../modules/auth.mdx)を参照してください。そのモジュールをインポートするだけでは、Netron呼び出しは認証されません。

レート制限ファクトリーは、`storageType: 'redis'` が設定されている場合、デフォルトのRedisサービスを使用します。デフォルトのTitan Redisクライアントが登録されていない場合、ファクトリーは例外をスローします（メモリへのフォールバックは**行われません**）。そのため、Redisバックエンドのレート制限を使用する前に `TitanRedisModule` を登録してください。Redisの名前によって他のモジュールにクライアントが暗黙的に割り当てられることはありません。SQLメトリクス永続化を追加するには、[ストレージアダプターの契約](../modules/metrics.mdx#storage-and-commit-boundaries)を使用してください。

## 一般的な `@Service` {#a-typical-service}

サービスはこのリーダーを一度作成し、認可およびレート制限の後に呼び出すことができます。呼び出し元がキャッシュ、メトリクスプロバイダー、およびリポジトリルックアップを提供します。このヘルパーはアプリケーションコードであり、Titanのエクスポートではありません。

```typescript
import { createCacheGetOrSet, type ICache } from '@omnitron-dev/titan-cache';
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export function createCachedReader<T>(
  cache: ICache<T>,
  metrics: IMetricsService,
  load: (id: string) => Promise<T>,
) {
  const getOrSet = createCacheGetOrSet(cache);
  return async (id: string): Promise<T> => {
    const started = performance.now();
    const labels = { app: 'my-api', operation: 'read' };
    try {
      return await getOrSet(`record:${id}`, () => load(id), { ttl: 60 });
    } finally {
      metrics.recordTyped('histogram', 'api_read_duration_seconds', labels,
        (performance.now() - started) / 1000);
    }
  };
}
```

テナントに依存する結果については、検証済みのテナントをキーに含め、データを返す前にリポジトリのアクセスポリシーを強制してください。可視性の異なる呼び出し元間で共有されるキーの下に結果をキャッシュしないでください。書き込みが成功した後は、影響を受けるキーを無効化してください。このヘルパーは、そのヘルパーインスタンス内でのみ同時読み込みを統合します。分散トランザクションやべき等性台帳ではありません。

`recordTyped` はレジストリを更新し、履歴サンプルをキューに入れます。一方、`@Metrics` は `attachMetricsService(instance, service)` を必要とし、レジストリのみを更新します。どちらのパスも `collection.rpc` によって自動的にインストールされることはありません。

## モジュール間の連携に関する注意点 {#cross-module-wiring-notes}

| 関心事 | 必要な連携設定 |
| --- | --- |
| 共有キャッシュ | `IL2CacheAdapter` を実装または提供してください。生の `ioredis` クライアントはキャッシュアダプターの契約を満たしません |
| データベースヘルス | アダプター経由で `execute`、`raw`、または `query` を提供してください。Kyselyオブジェクトを直接渡すことはできません |
| Redisヘルス | 選択したクライアントをインジケーターに明示的に渡してください |
| JWT失効 | 検証キャッシュの有効期限切れはトークンの失効ではありません。必要な失効・セッションポリシーを別途実装してください |
| メソッド認証デコレーター | `@RequireAuth` には `__authMiddleware__` とヘッダーを持つリクエストライクな引数が必要です。任意のRPC引数ではそのコンテキストは提供されません |
| レート制限デコレーター | `__rateLimitService__` または周囲に設定されたサービスを解決します。サービスが存在しない場合は呼び出しが許可されます。キーには検証済みIDを使用してください |
| ヘルスエンドポイント | `HealthService` が結果を提供します。HTTPステータス、アクセス制御、Liveness/Readinessポリシーはアプリケーションルート側で選択します |
| クリーンアップ | プロデューサーを停止し、永続化の完了を待機します。[ライフサイクル契約](../modules/lifecycle-reference.mdx)で要求されるクリーンアップを明示的に呼び出してください |

## 本番環境チェックリスト {#production-checklist}

- 認証済みクライアントのパスと、未認可操作の拒否を検証します。
- サービスを通じてキャッシュミス、書き込み、無効化、およびテナント分離をテストします。
- 実際の共有バックエンドを使用して、アプリケーションインスタンス間でのレート制限を検証します。
- 依存関係のヘルスインジケーターを登録してテストします。メモリチェックのみに基づいてReadinessを判定しないでください。
- 既知のメトリクスを記録、フラッシュ、およびクエリします。メモリ履歴は再起動時に消滅します。
- 選択したストレージおよび接続の所有者を使用して、シャットダウンとリカバリをテストします。

これらのモジュールには組み込みの `/metrics`、`/healthz`、または `/readyz` HTTPリスナーは含まれていません。デプロイメントで実際に必要なルートを公開し、保護してください。

## 関連項目 {#see-also}

- [ワーカーフリート](./worker-fleet.md) — ワークロードがリクエストハンドラーではなく非同期ジョブである場合
- [可観測性スタック](./observability-stack.md) — メトリクスを超えた機能：Pod間のデータ送信のためのトレースと telemetry-relay
- [マルチテナントSaaS](./multi-tenant-saas.md) — RLS主導のテナント分離によってこのスタックを拡張します
