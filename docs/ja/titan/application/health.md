---
sidebar_position: 4
id: "ja/titan/application/health"
slug: "/ja/docs/titan/application/health"
title: "ヘルスチェック"
description: "Liveness（生存確認）、Readiness（準備完了確認）、およびインジケーターベースの集約について解説します。"
locale: "ja"
canonicalId: "titan/application/health"
canonicalSha256: "9c70ad52ba92683a"
---

# ヘルスチェック {#health}

Titan アプリケーションは、3 つの独立したシグナルを報告します。

| シグナル | 確認する内容 | 失敗が意味すること |
| ------------ | ----------------------------------------------------------- | ------------------------------------------ |
| **Liveness** | プロセスが生存しており応答可能か | 再起動してください |
| **Readiness**| ロードバランサーは今すぐトラフィックを送信すべきか | ローテーションから外し、実行自体は継続してください |
| **Healthy**  | 依存しているすべてのコンポーネントが現在動作しているか | 調査が必要です（サービスが低下している可能性があります） |

カーネルは集約されたロールアップを直接公開しています。`app.health()` は登録されているすべてのモジュールのヘルス状態を統合した `IHealthStatus` を返し、`app.checkHealth(moduleName)` は単一モジュールのステータスを返します。より充実したインジケーター登録や HTTP プローブ機能は、[`titan-health`](../modules/health) エコシステムモジュールから提供されます。

## アプリケーション内部からのヘルス状態の読み取り {#reading-health-from-inside-the-app}

`titan-health` は `HealthService` を提供し、アプリケーションにインジケーターを登録します。集約されたヘルス状態を読み取る必要がある場所にインジェクトしてください。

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

戻り値の正確な構造やトークン名は `titan-health` パッケージ内で定義されています。正規の API についてはパッケージのソースを参照してください。

## インジケーター {#indicators}

*インジケーター*は「この依存先は正常か？」という問いに答えます。アグリゲーターは登録されたソースからインジケーターを収集し、最悪ステータス優先（worst-status-wins）のルールでそれらを統合します。

| 構成 | 結果 |
| ------------------------------ | ------------- |
| すべて `healthy` | `healthy` |
| いずれかが `degraded`、`unhealthy` はなし | `degraded` |
| いずれかが `unhealthy` | `unhealthy` |

`degraded` は警告を報告し、`unhealthy` はチェックの失敗を報告します。Readiness は、アプリケーションが特定のワークロードを処理できるかどうかを決定します。他のチェックが通っているからといって運用上の障害が警告に格下げされてはならず、また Readiness がトラフィックを許可している場合でも警告は可視化されたまま維持されなければなりません。

## インジケーターの追加 {#adding-an-indicator}

インジケーターのインターフェースおよび登録ヘルパーは `titan-health` に含まれています。通常は次のように記述します。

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

次にそれを登録します。登録には 2 つの方法がありますが、両者は等価ではありません。

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

`indicators` 配列は**引数なし**（`new IndicatorClass()`）でインスタンス化を行います。そのため、`StripeHealth` をこの方法で登録すると `stripe === undefined` となり、登録時ではなく初回のチェック時に失敗してしまいます。引数を必要としないインジケーターにはこの配列を使用し、それ以外は DI から解決してインスタンスを渡してください。

## Liveness と Readiness の違い {#liveness-vs-readiness}

カーネルはこれらを意図的に分離しています。この区別が重要になる 2 つのシナリオがあります。

- **スロースタートアップ** — アプリケーションは生存している（Liveness ✓）ものの、キャッシュのウォームアップや依存先への接続をまだ行っている状態（Readiness ✗）です。オーケストレーターはプロセスを実行したまま維持し、まだトラフィックを送らないようにする必要があります。
- **一時的な依存先の障害** — アプリケーションは生存しており（Liveness ✓）、キャッシュされたレスポンスを返すことができる（Readiness ✓）ものの、Stripe がダウンしている状態（Healthy ✗）です。オーケストレーターはトラフィックを流し続け、監視システムがアラートを発報する必要があります。

これらを単一のシグナルにまとめてしまうと、依存先に一時的な問題が発生しただけで、オーケストレーターがアプリケーションを再起動してしまいます（良い状態から悪い状態への悪化）。

## 開発時のデータ出所（オリジン） {#data-origin-during-development}

作業ツリーでの実行とインストール済みのイミュータブルなリリースとでは、提供されるデータ出所の証跡（origin evidence）が異なります。プロセスが稼働していることやヘルスプローブが成功したことは、データが検証済みアーティファクトに由来することの証明にはなりません。データ出所は、データベース、トランスポート、およびワーカーの可用性とは切り離して報告してください。

アプリケーションの Readiness ポリシーは明示的に定義してください。検証済みプロデューサーを必要とするワークロードでは、出所証跡が欠落している場合にデフォルトで拒否する必要があります。ローカル開発スタックでは、出所に関する警告を保持したまま運用上の Readiness を明示的に許可することができます。ただし、その選択によって永続化された来歴（プロヴェナンス）が変更されたり、古いレコードのラベルが書き換えられたり、検証済みデータを要求するコンシューマーに未検証の観測データが受け入れられたりしてはなりません。また、単にプロジェクト名や環境変数の欠落だけからこの例外を推測しないでください。

すべてのアダプターを通じてチェックの重要度を保持してください。プロセスヘルス、CLI、および Console のいずれにおいても、警告は警告のまま、実際に失敗した依存先は失敗のまま維持されます。オペレーターが現在何を利用できるか、どの証跡が欠落しているか、そして何があれば警告が解消されるかをドキュメント化してください。また、実際の設定ローダーおよび共有プロセスヘルスアダプターを通じて、両方のポリシーをテストしてください。

## プローブルート {#probe-routes}

`@omnitron-dev/titan-health` 自体は HTTP の `/healthz` や `/readyz` ルートをマウント**しません**。代わりに `Health@1.0.0` Netron RPC サービス（`live()`、`ready()`、`check()` など）を公開します。Netron の HTTP トランスポートは、これとは別に組み込みの `GET /health` エンドポイントを公開しています。Kubernetes の HTTP プローブを `/healthz` と `/readyz` で公開するには、ホスト側が所有する HTTP ルートをマウントして `HealthService`（`healthService.live()` および `healthService.ready()`）へ委譲し、そのステータスを HTTP `200` / `503` にマッピングしてください。

Kubernetes 向けの設定例（ホスト側でそれらのルートを公開した場合の例）：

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

`app.health()` は集約された `IHealthStatus`（`{ status, message?, modules?, details? }`）を返し、`app.checkHealth(name)` は単一モジュールのステータスを返します。なお、`HealthCheck`（`'health:check'`）はカーネルが自発的に送出しない予約済みイベントである点に注意してください。ヘルスチェックはイベントを購読するのではなく、（たとえば Readiness プローブや定期実行インターバルから）`app.health()` を呼び出して駆動してください。このパターンは稀であり、通常は Readiness プローブに透過的に処理させるのが望ましいですが、必要な場合に利用できます。

## アンチパターン {#anti-patterns}

- **インジケーター内での重い処理。** インジケーターは頻繁に（Readiness プローブでは数秒ごとに）呼び出されます。完全な統合テストではなく、負荷の低い疎通確認（ping）に留めるべきです。
- **すべての依存先をクリティカルとして扱うこと。** ほとんどの依存先は、失敗（fail）ではなく縮退（degrade）させるべきです。キャッシュがダウンしていてもリクエストを処理できなくなるわけではなく、応答が遅くなるだけです。
- **Liveness を軽視すること。** デッドロックしているにもかかわらず Liveness に応答し続けるプロセスは再起動されません。Liveness は、イベントループの停滞を検出できる程度にはリクエストパスを実行するべきです。
