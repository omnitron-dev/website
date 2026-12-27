---
sidebar_position: 3
id: "ja/titan/recipes/worker-fleet"
slug: "/ja/docs/titan/recipes/worker-fleet"
title: "ワーカーフリート"
description: "Pod間でのバックグラウンドジョブ処理 — プロセスマネージャー、分散ロック、スケジューラー、メトリクス。"
locale: "ja"
canonicalId: "titan/recipes/worker-fleet"
canonicalSha256: "dccf9408940b1294"
---

# ワーカーフリート {#worker-fleet}

バックグラウンド処理には、スケジューラーのディスパッチ、Redis リース、および監視付きワーカーを使用します。リースは時間枠を調整するものであり、業務上の副作用を正確に1回限り（exactly-once）にするものではありません。べき等性と完了状態は、その操作を所有するストアに永続化してください。

## 構成概要 {#shape}

- `titan-scheduler` は cron、interval、および timeout ハンドラーを登録して呼び出します。
- `titan-lock` は、スケジューラーの実行トリガーごとの調整用リースを提供できます。
- `titan-pm` は、明示的な API 呼び出しを通じて監視付きワーカーまたはプールを作成します。
- `titan-metrics` は、明示的に計装された処理を記録し、コミット済みの履歴をクエリします。

起動のたびにハンドラーを登録してください。シリアライズされたスケジューラーの状態から任意の関数クロージャーを再構築することはできません。また、プロセスの再起動により、受け付け済みのジョブが中断される可能性があります。

## アーキテクチャ {#architecture}

```mermaid
flowchart TB
  subgraph "Pod A"
    SchedA[titan-scheduler<br/>cron tick]
    SchedA --> WL_A{distributed lock?}
    WL_A -- acquired --> RunA[run job]
    WL_A -- held --> SkipA[skip]
    RunA --> PoolA[titan-pm worker pool]
    PoolA --> WorkerA1[Worker]
    PoolA --> WorkerA2[Worker]
  end

  subgraph "Pod B"
    SchedB[titan-scheduler<br/>cron tick]
    SchedB --> WL_B{distributed lock?}
    WL_B -- held --> SkipB[skip]
  end

  WL_A -.atomic.-> Redis[(Redis)]
  WL_B -.atomic.-> Redis
  RunA --> Metrics[titan-metrics]
  Health[titan-health] -.indicators.-> Redis
```

## `AppModule` {#appmodule}

```typescript
import { Module } from '@omnitron-dev/titan';
import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanLockModule, LOCK_SERVICE_TOKEN, type IDistributedLockService }
  from '@omnitron-dev/titan-lock';
import { SchedulerModule } from '@omnitron-dev/titan-scheduler';
import { ProcessManagerModule } from '@omnitron-dev/titan-pm';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    TitanRedisModule.forRoot({ config: { url: process.env.REDIS_URL } }),
    TitanLockModule.forRoot({ keyPrefix: 'worker-locks', defaultTtl: 60_000 }),
    SchedulerModule.forRootAsync({
      inject: [LOCK_SERVICE_TOKEN],
      useFactory: (lockProvider: IDistributedLockService) => ({
        enabled: true,
        timezone: 'UTC',
        distributed: { enabled: true, lockTTL: 60_000 },
        lockProvider,
        shutdownTimeout: 30_000,
      }),
    }),
    ProcessManagerModule.forRoot({ isolation: 'worker', handleSignals: false }),
    TitanMetricsModule.forRoot({ appName: 'worker-fleet', storage: { type: 'memory' } }),
  ],
})
export class AppModule {}
```

ジョブプロバイダーを機能モジュール、または `SchedulerModule.forFeature([...])` に追加してください。この例では意図的に揮発性のメトリクス履歴を使用しています（SQL を使用するには明示的なアダプター／接続／スキーマが必要です）。Redis によるスケジューラーの永続化にも明示的に構築されたプロバイダーが必要であり、永続化によってハンドラーが耐久性のあるワークフローになるわけではありません。

## 調整されたスケジュールタスク {#a-scheduled-task-exactly-once}

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { Schedulable, Cron, CronExpression } from '@omnitron-dev/titan-scheduler';

@Injectable()
@Schedulable()
class CleanupTasks {
  @Cron(CronExpression.EVERY_HOUR, { name: 'cleanup:hourly', timezone: 'UTC' })
  async hourlyCleanup() {
    await deleteExpiredRecords(); // application operation with idempotent effects
  }
}
```

上記のように `distributed.enabled` と `lockProvider` を設定すると、スケジュールされた実行トリガーはジョブと時間枠から導出されたキーを巡って競合します。スケジューラーは、短時間で終わるハンドラーの完了後にリースを解放するのではなく、TTL に達するまでそのリースを保持します。通常の `@WithDistributedLock` は関数の return 時にロックを解放するため、後続の Pod がロックを取得して同じ時間帯内に再実行してしまう可能性があります。どちらのアプローチも正確に1回限り（exactly-once）の実行を保証するものではなく、処理の一時停止、TTL の期限切れ、副作用の失敗、ロック獲得側のクラッシュに備えたリカバリーロジックが引き続き必要です。なお、手動の `triggerJob` はスケジュール実行トリガーの調整をバイパスします。

## CPU バウンドなワーカープール {#a-cpu-bound-worker-pool}

プールは一度だけ作成し、リクエスト間で再利用してください。プール自体がサービスプロキシとなるため、そのプロキシ上でワーカーのパブリックメソッドを呼び出します。

```typescript
import { Process, Public, ProcessManager } from '@omnitron-dev/titan-pm';

@Process({ name: 'calculation-worker' })
export class CalculationWorker {
  @Public()
  sumSquares(limit: number): number {
    if (!Number.isInteger(limit) || limit < 0 || limit > 100_000) {
      throw new RangeError('limit must be an integer from 0 to 100000');
    }
    let total = 0;
    for (let i = 0; i < limit; i++) total += i * i;
    return total;
  }
}

export async function createCalculationPool(pm: ProcessManager) {
  return pm.pool(CalculationWorker, { size: 2 });
}
```

[PM エントリーポイント要件](../modules/pm.mdx)に従って、ワーカークラスはインポート可能なモジュール内に配置してください。ホストは新規受付を停止し、依存関係がまだ利用可能な状態で `pm.shutdown()` を待機します。`ProcessManagerModule` はこのシャットダウンブリッジを自動では組み込まず、`handleSignals: true` は個別のオプトイン設定となっています。リクエストごとに新しいプールを作成しないでください。

## モジュール間連携の注意点 {#cross-module-wiring-notes}

| 項目 | 必要な動作 |
| --- | --- |
| スケジューラーの調整 | ロックプロバイダーを指定して分散モードを有効にする必要があります（Redis 接続のみでは不十分です） |
| ハンドラーの復旧 | 起動のたびに呼び出し可能なハンドラーを登録してください（永続化ではクロージャーを復元できません） |
| 業務上の副作用 | べき等性／完了状態をトランザクション内で保存してください（リースの所有は完了の証明ではありません） |
| PM のシャットダウン | ホストが `shutdown` を待機します（シグナルハンドラーはオプトインです） |
| リソース制限 | 選択したスポナーによる強制適用を確認してください（`resources.maxCpu` は CPU クォータの実装ではありません） |
| メトリクス | カスタムの `app` ラベルと明示的な計装を提供し、永続化には SQL アダプターを設定してください |

## 本番運用チェックリスト {#production-checklist}

- リース保持側が停止したケースを含め、競合するノード間でスケジュール実行パスをテストする。
- 業務処理そのものについて、再起動時のリカバリーとべき等性を検証する。
- 起動時にハンドラーを再登録し、期待されるジョブが検出されたことを確認する。
- プールを再利用し、新規受付を停止して PM のシャットダウン完了を待ってから、共有接続を閉じる。
- 記録、フラッシュ、クエリの一連の流れを通じてメトリクス履歴を検証し、ストレージのエラーやデータ欠損がないか確認する。
- OS レベルのクォータが必要な場合は、ホストまたはコンテナーのリソース制限を設定する。

## 関連項目 {#see-also}

- [`titan-scheduler`](../modules/scheduler.mdx) — スケジューラーの完全なリファレンス
- [`titan-lock`](../modules/lock.mdx) — 分散ロックのセマンティクス
- [`titan-pm`](../modules/pm.mdx) — プロセスマネージャーの完全なリファレンス
- [レジリエンス / リトライ](../resilience/retry.md) — 一時的な障害に対するリトライとの併用
