---
sidebar_position: 7
id: "ja/titan/recipes/webhook-receiver"
slug: "/ja/docs/titan/recipes/webhook-receiver"
title: "Webhook レシーバー"
description: "署名の検証、べき等性の強制、ハンドラーへのルーティング、不安定なダウンストリーム処理の分離を行います。"
locale: "ja"
canonicalId: "titan/recipes/webhook-receiver"
canonicalSha256: "db3468cde0984ad8"
---

# Webhook レシーバー {#webhook-receiver}

サードパーティ（Stripe、GitHub、決済代行サービスなど）からの Webhook の受信は単純に見えますが、本番環境で問題になりやすい微妙な要件があります。署名、リプレイ攻撃の防止、べき等性、そして低速なダウンストリーム処理と応答（ACK）ウィンドウの分離です。

## 全体像 {#shape}

- **署名検証。** 想定された送信元によって署名されていないリクエストはすべて拒否します（通常は共有シークレットを用いた HMAC を使用します）。
- **べき等性。** Webhook 送信元はタイムアウト時にリトライを行います。各イベント ID は最大でも 1 回のみ処理されるようにします。
- **高速な 2xx レスポンス。** 送信元は遅延した応答（ACK）を失敗とみなしてリトライします。迅速に応答を返し、処理は非同期で行います。
- **失敗時のデッドレター化。** 失敗したイベントを失わないよう、調査および手動リトライのためにどこかに永続化します。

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

## ハンドラー — 検証、重複排除、エンキュー {#handler--verify-deduplicate-enqueue}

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
      this.logger.info('webhook duplicate', { eventId, eventType });
      return { status: 'duplicate' };          // 200 — already processed
    }

    // 3. Enqueue for async processing — acknowledge fast
    await this.events.emitAsync(`webhook.${eventType}`, { eventId, body: JSON.parse(body) });

    return { status: 'accepted', eventId };
  }
}
```

> **JSON パースの前に、必ず生の（RAW）ボディで検証してください。** JSON のシリアライズはバイト単位で安定しているわけではありません。`JSON.parse → JSON.stringify` の往復変換だけでも 1 バイト変化し、HMAC が破損する可能性があります。

## ハンドラー — 非同期処理 {#handler--async-processing}

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { OnEvent } from '@omnitron-dev/titan-events';
import { Retry } from '@omnitron-dev/titan/decorators';

@Injectable()
class StripePaymentHandler {
  @OnEvent({ event: 'webhook.charge.succeeded', async: true })
  @Retry({ attempts: 3, delay: 500 })
  async onChargeSucceeded(payload: { eventId: string; body: any }) {
    try {
      await this.applyPayment(payload.body);
    } catch (e) {
      // Failure persisted to DLQ by the metrics + logger combo
      this.logger.error('payment processing failed', { eventId: payload.eventId, error: e });
      throw e;
    }
  }
}
```

## モジュール間の連携に関する注意点 {#cross-module-wiring-notes}

| 考慮事項 | 連携の詳細 |
| --- | --- |
| 生のボディに対する署名 | JSON パースの*前*にリクエストの生のボディを読み取ります（`@Validate({ input: schema })` はデシリアライズ後に実行されます） |
| 重複排除キーの TTL | 送信元の最大リトライ期間と一致させるか、それ以上に設定します（例：Stripe = 3 日、GitHub = 8 時間） |
| 送信元ごとのレート制限 | 送信元 ID を含むキーを使用します。そうしないと、1 つの送信元がすべての送信元のバケットを飽和させてしまいます |
| 書き込みにおけるべき等性 | ダウンストリームハンドラーもべき等である必要があります（重複排除を行っても Webhook は at-least-once になります） |
| イベントバスとキューの使い分け | 単一 Pod の場合はインプロセスの `EventsService` で十分です。複数 Pod の場合は Rotif 上の [`titan-notifications`](../modules/notifications.mdx) を使用します |
| DLQ | `titan-notifications` のワーカーモードを使用している場合、失敗した配信は自動的に Rotif DLQ へルーティングされます |
| イベント種別ごとのメトリクス | `metrics.recordTyped('counter', 'webhook.received.total', { type: eventType, status }, 1)` |

## 本番環境チェックリスト {#production-checklist}

- [ ] JSON パース前に**生のボディ**を取得している（HMAC に必須）
- [ ] **定数時間の署名比較**（`timingSafeEqual`）を使用している（シークレットに対して `===` を決して使わない）
- [ ] **重複排除 TTL** ≥ 送信元の最大リトライ期間
- [ ] **重複排除に `SET NX EX` を使用している**（アトミックな check-and-set）
- [ ] **高速な応答（ACK）** — 送信元のタイムアウト（通常 5〜10 秒）以内に 2xx を返す
- [ ] イベントバスまたはキューを介した**非同期処理** — ACK を決してブロックしない
- [ ] 一時的な失敗に対する**ハンドラーの `@Retry`**
- [ ] **リトライ不可能な失敗に対する DLQ** — 調査および再実行（リプレイ）が可能
- [ ] 多くのソースから受信する場合は**送信元ごとのレート制限**を設定している
- [ ] **各ステップでのメトリクス記録**：受信（received）、重複排除（deduplicated）、受理（accepted）、処理完了（processed）、失敗（failed）
- [ ] **ステージング環境でのリプレイテスト** — 同じイベントを再送信し、重複排除されることを検証する

## 関連項目 {#see-also}

- [`titan-events`](../modules/events.mdx) — 非同期ディスパッチ
- [`titan-notifications`](../modules/notifications.mdx) — 複数 Pod 間のキューイング + DLQ
- [`titan-ratelimit`](../modules/ratelimit.mdx) — 送信元ごとのスロットリング
- [レジリエンス / リトライ](../resilience/retry.md) — 一時的な失敗のハンドリング
