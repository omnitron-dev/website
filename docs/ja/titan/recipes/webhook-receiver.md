---
sidebar_position: 7
id: "ja/titan/recipes/webhook-receiver"
slug: "/ja/docs/titan/recipes/webhook-receiver"
title: "Webhook レシーバー"
description: "署名の検証、冪等性の適用、ハンドラーへのルーティング、および不安定なダウンストリーム処理の分離を行います。"
locale: "ja"
canonicalId: "titan/recipes/webhook-receiver"
canonicalSha256: "7c87c629cddece03"
---

# Webhook レシーバー {#webhook-receiver}

サードパーティ（Stripe、GitHub、決済プロバイダーなど）からの Webhook 受信は一見単純に思えますが、署名検証、リプレイ保護、冪等性、そして時間のかかるダウンストリーム処理を確認応答（ACK）ウィンドウから分離することなど、本番環境で問題になりやすい繊細な要件が存在します。

## 基本構成 {#shape}

- **署名検証。** 想定された送信元によって署名されていないリクエストはすべて拒否します（通常は共有シークレットを用いた HMAC を使用します）。
- **冪等性。** Webhook 送信元はタイムアウト時にリトライを行います。各イベント ID は最大でも 1 回のみ処理されるようにします。
- **高速な 2xx レスポンス。** 送信元は確認応答（ACK）の遅延を失敗とみなし、リトライを実行します。確認応答は迅速に返し、処理は非同期で行います。
- **失敗時のデッドレター化。** 失敗したイベントを失わないよう、調査や手動リトライができる場所に永続化します。

## アーキテクチャ {#architecture}

```mermaid
flowchart LR
  Sender[Webhook sender]
  Sender -->|POST /webhooks/...| Edge[HTTP handler]
  Edge --> Verify{Signature valid?}
  Verify -- no --> R401[401]
  Verify -- yes --> Dedup{Event ID seen?}
  Dedup -- yes --> R200a[200 — already processed]
  Dedup -- no --> Mark[Mark seen<br/>Redis SETEX]
  Mark --> Enqueue[Emit event for worker]
  Enqueue --> R200b[200]
  Enqueue --> Q[(Queue / event bus)]
  Q --> Worker[Worker]
  Worker --> Handler[Domain handler]
  Worker -- failure --> DLQ[(DLQ)]
```

## セットアップ {#setup}

```typescript
import { Module } from '@omnitron-dev/titan';
import { ConfigModule } from '@omnitron-dev/titan/module/config';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';

import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanRateLimitModule } from '@omnitron-dev/titan-ratelimit';
import { EventsModule } from '@omnitron-dev/titan-events';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    ConfigModule.forRoot({/* … */}),
    LoggerModule.forRoot({ level: 'info' }),
    TitanRedisModule.forRoot({ config: { url: env.REDIS_URL } }),
    TitanRateLimitModule.forRoot({
      enabled:         true,
      storageType:     'redis',
      strategy:        'sliding-window',
      defaultLimit:    500,
      defaultWindowMs: 60_000,
    }),
    EventsModule.forRoot({ wildcard: true, maxListeners: 50 }),
    TitanMetricsModule.forRoot({ appName: 'webhooks' }),
    WebhooksModule,                          // your handlers
  ],
})
export class AppModule {}
```

## ハンドラー — 検証・重複排除・キュー投入 {#handler--verify-deduplicate-enqueue}

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/netron';
import { Errors } from '@omnitron-dev/titan/errors';
import { InjectRedis, type IRedisClient } from '@omnitron-dev/titan-redis';
import { RateLimit, RATE_LIMIT_SERVICE_TOKEN, type IRateLimitService } from '@omnitron-dev/titan-ratelimit';
import { EVENTS_SERVICE_TOKEN, type EventsService }
  from '@omnitron-dev/titan-events';
import { LOGGER_SERVICE_TOKEN, type ILoggerModule } from '@omnitron-dev/titan/module/logger';
import { createHmac, timingSafeEqual } from 'node:crypto';

const SIGNING_SECRET = process.env.WEBHOOK_SIGNING_SECRET!;
const DEDUP_TTL_S    = 7 * 24 * 60 * 60;     // 7 days

@Service({ name: 'webhooks' })
class WebhooksService {
  // ILoggerModule exposes create(); the child ILogger is what has
  // .info/.warn/.error.
  //
  // A GETTER, not a field initializer. `private readonly logger =
  // this.loggerModule.create(…)` looks equivalent and crashes: field
  // initializers run BEFORE constructor parameter properties are assigned, so
  // `this.loggerModule` is still undefined and construction throws
  // "Cannot read properties of undefined". A getter defers the read to first
  // use, by which time the constructor has run.
  private get logger() {
    return this.loggerModule.create('webhooks');
  }

  constructor(
    @InjectRedis() private readonly redis: IRedisClient,
    @Inject(EVENTS_SERVICE_TOKEN) private readonly events: EventsService,
    @Inject(LOGGER_SERVICE_TOKEN) private readonly loggerModule: ILoggerModule,
    // @RateLimit reads the limiter off this exact property name.
    @Inject(RATE_LIMIT_SERVICE_TOKEN) private readonly __rateLimitService__: IRateLimitService,
  ) {}

  @Public()
  @RateLimit({ limit: 1_000, windowMs: 60_000 })   // options object only; no string key
  async receive(
    body:      string,                       // raw body for signature verification
    signature: string,
    eventId:   string,
    eventType: string,
  ) {
    // 1. Verify signature — constant-time comparison
    const expected = createHmac('sha256', SIGNING_SECRET).update(body).digest('hex');
    const ok = signature.length === expected.length &&
               timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
    if (!ok) throw Errors.unauthorized('invalid webhook signature');

    // 2. Deduplicate — SETEX returns OK on first set, nil on existing key
    const key = `webhook:seen:${eventId}`;
    const wasSet = await this.redis.set(key, '1', 'EX', DEDUP_TTL_S, 'NX');
    if (wasSet === null) {
      this.logger.info({ eventId, eventType }, 'webhook duplicate');
      return { status: 'duplicate' };          // 200 — already processed
    }

    // 3. Enqueue for async processing — acknowledge fast
    await this.events.emitAsync(`webhook.${eventType}`, { eventId, body: JSON.parse(body) });

    return { status: 'accepted', eventId };
  }
}
```

> JSON のパースを行う前に、**必ず生の（RAW）ボディに対して検証してください**。JSON のシリアライズはバイト単位で安定しているわけではなく、`JSON.parse → JSON.stringify` の往復処理だけでも 1 バイト変化して HMAC 検証が失敗する可能性があります。

## ハンドラー — 非同期処理 {#handler--async-processing}

```typescript
import { Inject, Injectable } from '@omnitron-dev/titan';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { OnEvent } from '@omnitron-dev/titan-events';
import { Retry } from '@omnitron-dev/titan/decorators';

@Injectable()
class StripePaymentHandler {
  constructor(@Inject(LOGGER_TOKEN) private readonly logger: ILogger) {}

  @OnEvent({ event: 'webhook.charge.succeeded', async: true })
  @Retry({ attempts: 3, delay: 500 })
  async onChargeSucceeded(payload: { eventId: string; body: any }) {
    try {
      await this.applyPayment(payload.body);
    } catch (e) {
      this.logger.error({ eventId: payload.eventId, error: e }, 'payment processing failed');
      throw e;
    }
  }
}
```

## モジュール間連携の注意点 {#cross-module-wiring-notes}

| 観点 | 連携の詳細 |
| --- | --- |
| 生ボディに対する署名検証 | JSON パースの*前*に生の（raw）リクエストボディを読み取ります — `@Validate({ input: schema })` はデシリアライズ後に実行されます |
| 重複排除キーの TTL | 送信元の最大リトライ期間以上に設定します（例: Stripe = 3 日、GitHub = 8 時間） |
| 送信元ごとのレート制限 | 送信元 ID を含むキーを使用します — そうしないと、1 つの送信元がすべての送信元のバケットを使い切ってしまいます |
| 書き込みの冪等性 | ダウンストリームのハンドラーも冪等である必要があります — 重複排除を行っても Webhook は少なくとも 1 回（at-least-once）配信されます |
| イベントバス vs キュー | 単一 Pod 構成ではインプロセスの `EventsService` で十分です。複数 Pod 構成では Rotif 上の [`titan-notifications`](../modules/notifications.mdx) を使用してください |
| DLQ | `titan-notifications` のワーカーモードでは、`NotificationWorkerService` が `maxDeliveries` 超過後にポイズンメッセージを ACK して破棄します（自動的な Rotif DLQ ルーティングはありません） |
| イベントタイプごとのメトリクス | `metrics.recordTyped('counter', 'webhook_received_total', { type: eventType, status }, 1)` |

## 本番環境向けチェックリスト {#production-checklist}

- [ ] JSON パース前に**生ボディ（raw body）**を取得する — HMAC に必須
- [ ] **定数時間の署名比較**（`timingSafeEqual`）— シークレットの比較に `===` は絶対に使用しない
- [ ] **重複排除の TTL** ≥ 送信元の最大リトライ期間
- [ ] **重複排除に `SET NX EX` を使用** — アトミックな check-and-set
- [ ] **高速な ACK** — 送信元のタイムアウト（通常 5〜10 秒）以内に 2xx を返す
- [ ] イベントバスまたはキューによる**非同期処理** — ACK を絶対にブロックしない
- [ ] 一時的な失敗に対する**ハンドラーの `@Retry`**
- [ ] **リトライ不可能な失敗向けの DLQ** — 調査および再実行（リプレイ）が可能な構成にする
- [ ] 多数の送信元から受信する場合は**送信元ごとのレート制限**を設定する
- [ ] **すべてのステップでのメトリクス計測**: 受信（received）、重複排除（deduplicated）、受理（accepted）、処理完了（processed）、失敗（failed）
- [ ] **ステージング環境でのリプレイテスト** — 同じイベントを再送信し、重複排除されることを検証する

## 関連項目 {#see-also}

- [`titan-events`](../modules/events.mdx) — 非同期ディスパッチ
- [`titan-notifications`](../modules/notifications.mdx) — Pod 間キューイング + DLQ 用
- [`titan-ratelimit`](../modules/ratelimit.mdx) — 送信元ごとのスロットリング
- [レジリエンス / リトライ](../resilience/retry.md) — 一時的な失敗の処理
