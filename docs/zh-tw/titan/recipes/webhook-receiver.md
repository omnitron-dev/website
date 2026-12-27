---
sidebar_position: 7
id: "zh-tw/titan/recipes/webhook-receiver"
slug: "/zh-tw/docs/titan/recipes/webhook-receiver"
title: "Webhook 接收器"
description: "驗證簽章、強制執行冪等性、路由至處理常式，並隔離不穩定的下游工作。"
locale: "zh-tw"
canonicalId: "titan/recipes/webhook-receiver"
canonicalSha256: "db3468cde0984ad8"
---

# Webhook 接收器 {#webhook-receiver}

從第三方（例如 Stripe、GitHub、金流處理商等）接收 Webhook 看似微不足道，但在正式環境中卻有許多容易出錯的細微需求：簽章驗證、重放保護、冪等性，以及將耗時的下游工作與確認回應時間視窗隔離。

## 架構形態 {#shape}

- **簽章驗證。** 拒絕任何未由預期發送端簽署的請求——通常使用搭配共享密鑰的 HMAC。
- **冪等性。** Webhook 發送端會在逾時時重試。每個事件 ID 最多只能處理一次。
- **快速 2xx 回應。** 發送端會將緩慢的確認回應視為失敗並進行重試。應快速回應確認，並改以非同步方式處理。
- **失敗時送入死信佇列。** 失敗的項目必須持久化儲存於某處以便檢視或手動重試，而不會遺失。

## 架構 {#architecture}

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

## 設定 {#setup}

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

## 處理常式 — 驗證、去重、入列 {#handler--verify-deduplicate-enqueue}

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

> **務必在進行任何 JSON 解析之前，針對原始本文進行驗證**。JSON
> 序列化並非位元組穩定；即使是來回執行
> `JSON.parse → JSON.stringify` 也可能改變單一位元組並導致
> HMAC 驗證失敗。

## 處理常式 — 非同步處理 {#handler--async-processing}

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

## 跨模組接線注意事項 {#cross-module-wiring-notes}

| 關注點 | 接線細節 |
| ------ | -------- |
| 針對原始本文進行簽章驗證 | 在 JSON 解析*之前*讀取原始請求本文——`@Validate({ input: schema })` 會在反序列化之後執行 |
| 去重鍵值的 TTL | 符合或超過發送端的最大重試時間視窗（例如 Stripe = 3 天、GitHub = 8 小時） |
| 依發送端設定速率限制 | 使用包含發送端 ID 的鍵值——否則單一發送端會耗盡所有發送端共用的配額桶 |
| 寫入操作的冪等性 | 下游處理常式也應具備冪等性——即使有去重機制，Webhook 仍屬於至少一次（at-least-once）投遞 |
| 事件匯流排 vs 佇列 | 單一 Pod 環境使用處理程序內的 `EventsService` 即可；多 Pod 環境請透過 Rotif 使用 [`titan-notifications`](../modules/notifications.mdx) |
| DLQ | 若使用 `titan-notifications` 的 Worker 模式，失敗的投遞會自動路由至 Rotif DLQ |
| 依事件類型記錄指標 | `metrics.recordTyped('counter', 'webhook.received.total', { type: eventType, status }, 1)` |

## 正式環境檢查清單 {#production-checklist}

- [ ] 在 JSON 解析前擷取**原始本文**——HMAC 驗證的必要條件
- [ ] **常數時間簽章比對**（`timingSafeEqual`）——切勿對密鑰使用 `===`
- [ ] **去重 TTL** ≥ 發送端的最大重試時間視窗
- [ ] **去重機制使用 `SET NX EX`**——原子性的檢查並設定
- [ ] **快速確認回應**——在發送端的逾時限制內（通常為 5–10 秒）回傳 2xx
- [ ] 透過事件匯流排或佇列進行**非同步處理**——切勿阻塞確認回應
- [ ] 為處理常式加上 **`@Retry`** 以因應暫時性失敗
- [ ] **為不可重試的失敗設定 DLQ**——可檢視且可重放
- [ ] 若從多個來源接收請求，請設定**依發送端區分的速率限制**
- [ ] **在每個步驟記錄指標**：已接收、已去重、已接受、已處理、已失敗
- [ ] **在預備環境進行重放測試**——重新發送相同事件，斷言該事件已被去重

## 延伸閱讀 {#see-also}

- [`titan-events`](../modules/events.mdx) — 非同步分派
- [`titan-notifications`](../modules/notifications.mdx) — 跨 Pod 佇列與 DLQ
- [`titan-ratelimit`](../modules/ratelimit.mdx) — 依發送端進行節流控制
- [韌性 / 重試](../resilience/retry.md) — 暫時性失敗處理
