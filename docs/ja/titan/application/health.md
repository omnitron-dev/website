---
sidebar_position: 4
id: "ja/titan/application/health"
slug: "/ja/docs/titan/application/health"
title: "ヘルスチェック"
description: "ライブネス、レディネス、インジケーターベースの集約。"
locale: "ja"
canonicalId: "titan/application/health"
canonicalSha256: "c5d16fd9d6df0f12"
---

# ヘルスチェック {#health}

Titan アプリケーションは、3つの独立したシグナルを報告します：

| シグナル     | 答えるべき問い                                                 | 失敗時の意味                                     |
| ------------ | -------------------------------------------------------------- | ------------------------------------------------ |
| **Liveness** | プロセスは生存しており、応答可能か？                           | プロセスを再起動する                             |
| **Readiness**| ロードバランサーは今すぐトラフィックを送信すべきか？           | ローテーションから外し、実行状態は維持する       |
| **Healthy**  | 依存しているすべてのコンポーネントが現在正常に動作しているか？ | 調査する（サービスが縮退している可能性がある）   |

カーネルは集約されたロールアップを直接公開しています。`app.health()` は登録されたすべてのモジュールのヘルスを組み合わせた `IHealthStatus` を返し、`app.checkHealth(moduleName)` は単一モジュールのステータスを返します。より高度なインジケーター登録や HTTP プローブは、[`titan-health`](../modules/health) エコシステムモジュールから提供されます。

## アプリケーション内部からのヘルス状態の読み取り {#reading-health-from-inside-the-app}

`titan-health` は `HealthService` を同梱しており、アプリケーションにインジケーターを登録します。集約されたヘルス状態を読み取る必要がある箇所にインジェクトしてください：

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HEALTH_SERVICE_TOKEN, type HealthService }
  from '@omnitron-dev/titan-health';

@Service({ name: 'Admin' })
class AdminService {
  constructor(@Inject(HEALTH_SERVICE_TOKEN) private readonly health: HealthService) {}

  @Public()
  async status() {
    return this.health.check();
  }
}
```

戻り値の正確な構造とトークン名は `titan-health` パッケージ内に定義されています。正式な API については、パッケージのソースコードを参照してください。

## インジケーター {#indicators}

*インジケーター*は「この依存先は正常か？」という問いに答えます。アグリゲーターは登録されたソースからインジケーターを収集し、最悪ステータス優先（worst-status-wins）のルールでそれらを統合します：

| 構成                                     | 結果        |
| ---------------------------------------- | ----------- |
| すべて `healthy`                         | `healthy`   |
| `degraded` があり、`unhealthy` がない    | `degraded`  |
| `unhealthy` がある                       | `unhealthy` |

`degraded` は警告を報告し、`unhealthy` はチェックの失敗を報告します。Readiness は、アプリケーションが特定のワークロードを処理できるかどうかを判断します。他のチェックが合格したからといって運用上の障害が警告に格下げされてはならず、Readiness がトラフィックを許可する場合でも警告は可視化されたままでなければなりません。

## インジケーターの追加 {#adding-an-indicator}

インジケーターのインターフェースと登録ヘルパーは `titan-health` にあります。通常は次のようになります：

```typescript
import { Injectable } from '@omnitron-dev/titan';
import type { IHealthIndicator } from '@omnitron-dev/titan-health';

@Injectable()
export class StripeHealth implements IHealthIndicator {
  // Required. `registerIndicator` throws BadRequest without it —
  // it is also the key the indicator is reported under.
  readonly name = 'stripe';

  constructor(private readonly stripe: Stripe) {}

  async check() {
    try {
      await this.stripe.balance.retrieve();
      return { status: 'healthy' as const };
    } catch (e) {
      return {
        status:  'degraded' as const,
        details: { error: String(e) },
      };
    }
  }
}
```

次に、それを登録します。登録には2つの方法があり、これらは同等ではありません：

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

`indicators` 配列は**引数なし**（`new IndicatorClass()`）でインスタンスを構築するため、この方法で `StripeHealth` を登録すると `stripe === undefined` となり、登録時ではなく最初のチェック時に失敗してしまいます。引数を必要としないインジケーターには配列を使用し、それ以外のものは DI から解決してインスタンスを渡してください。

## Liveness と Readiness の違い {#liveness-vs-readiness}

カーネルはこれらを意図的に分離しています。次の2つのシナリオによって、この区別の重要性がわかります：

- **起動の遅延（Slow startup）** — アプリケーションは生存していますが（liveness ✓）、キャッシュのウォームアップや依存先への接続がまだ完了していません（readiness ✗）。オーケストレーターはプロセスを実行し続けつつ、まだトラフィックを送信すべきではありません。
- **一時的な依存先の障害（Transient dependency failure）** — アプリケーションは生存しており（liveness ✓）、キャッシュ済みのレスポンスを返すことができますが（readiness ✓）、Stripe がダウンしています（healthy ✗）。オーケストレーターはトラフィックを流し続け、監視システムがアラートを発報すべきです。

これらを単一のシグナルに統合してしまうと、依存先で一時的な障害が発生した際に、オーケストレーターがアプリケーションを再起動してしまいます（良い状況から悪い状況への悪化）。

## 開発中のデータオリジン（出所） {#data-origin-during-development}

ワーキングツリーでの実行と、インストール済みのイミュータブルなリリースとでは、提供されるオリジン（出所）の証跡が異なります。プロセスが稼働していることやヘルスプローブが成功したことは、データが検証済みのアーティファクトに由来することを証明するものではありません。オリジンは、データベース、トランスポート、およびワーカーの可用性とは切り離して報告してください。

アプリケーションの Readiness ポリシーは明示的に定義してください。検証済みプロデューサーを必要とするワークロードでは、オリジン証跡が欠落している場合はデフォルトで拒否すべきです。ローカル開発スタックでは、オリジンの警告を維持したまま運用上の Readiness を明示的に許可できます。ただし、この選択によって永続化された来歴（provenance）を変更したり、古いレコードにラベルを付け直したり、検証済みデータを要求するコンシューマーに未検証の観測データを受け入れたりしてはなりません。プロジェクト名や環境変数の欠落だけからこの例外を推測しないでください。

すべてのアダプターを通じてチェックの重要度を維持してください。警告はプロセスヘルス、CLI、および Console でも警告のまま維持され、実際に失敗した依存先は失敗のまま維持されます。オペレーターが現在使用できるもの、不足している証跡、および警告を解消するために必要な条件を文書化してください。また、実際の設定ローダーと共有プロセスヘルスアダプターの両方を通じて、両方のポリシーをテストしてください。

## プローブルート {#probe-routes}

HTTP プローブサポート付きで `titan-health` を読み込むと、3つのシグナルに対応するルート（通常は `/healthz`、`/readyz`、および詳細な JSON バリアント）が公開されます。正確なパス名とステータスコードはプロジェクトごとに設定されます — 詳細は `titan-health` を参照してください。

Kubernetes の場合（例）：

```yaml
livenessProbe:
  httpGet: { path: /healthz, port: 3000 }
  initialDelaySeconds: 5
  periodSeconds: 10

readinessProbe:
  httpGet: { path: /readyz, port: 3000 }
  initialDelaySeconds: 0
  periodSeconds: 3
```

## unhealthy 時のプログラムによるシャットダウン {#programmatic-shutdown-on-unhealthy}

```typescript
const status = await app.health();   // aggregate IHealthStatus
if (status.status === 'unhealthy' && status.modules?.['database']?.status === 'unhealthy') {
  void app.stop();   // graceful stop; supervisor restarts the process
}
```

`app.health()` は集約された `IHealthStatus`（`{ status, message?, modules?, details? }`）を返し、`app.checkHealth(name)` は単一モジュールのステータスを返します。なお、`HealthCheck`（`'health:check'`）はカーネルが自発的には発行しない予約済みイベントです。このイベントを購読するのではなく、（Readiness プローブや定期実行などから）`app.health()` を呼び出してヘルスチェックを実行してください。このパターンはまれであり、通常は Readiness プローブに透過的に処理させるのが望ましいですが、必要な場合に利用できます。

## アンチパターン {#anti-patterns}

- **インジケーター内での重い処理。** インジケーターは頻繁に（Readiness プローブでは数秒ごとに）呼び出されます。完全な統合テストではなく、低コストな ping であるべきです。
- **すべての依存先をクリティカルとして扱うこと。** ほとんどの依存先は失敗ではなく縮退（degrade）させるべきです。キャッシュがダウンしていても、リクエストを処理できないわけではありません。応答が遅くなるだけです。
- **Liveness を軽視すること。** デッドロックしているにもかかわらず Liveness に応答し続けるプロセスは、再起動されません。Liveness は、イベントループの停止を検出できるよう、リクエストパスを十分に検証するものでなければなりません。
