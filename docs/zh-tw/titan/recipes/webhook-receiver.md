---
sidebar_position: 7
id: "zh-tw/titan/recipes/webhook-receiver"
slug: "/zh-tw/docs/titan/recipes/webhook-receiver"
title: "Webhook 接收器"
description: "驗證簽章、強制執行冪等性、路由至處理函式，並隔離不穩定的下游工作。"
locale: "zh-tw"
canonicalId: "titan/recipes/webhook-receiver"
canonicalSha256: "7c87c629cddece03"
---

# Webhook 接收器 {#webhook-receiver}

接收來自第三方（Stripe、GitHub、金流服務商等）的 Webhook 看似微不足道，但在正式環境中有許多容易出錯的細節要求：簽章驗證、重放防護、冪等性，以及將緩慢的下游工作與確認回應視窗隔離開來。

## 設計輪廓 {#shape}

- **簽章驗證。** 拒絕任何非預期傳送方簽署的請求 — 通常使用帶有共用密鑰的 HMAC。
- **冪等性。** Webhook 傳送方會在逾時時重試。每個事件 ID 最多只處理一次。
- **快速回應 2xx。** 傳送方會將緩慢的確認視為失敗並進行重試。應快速回應確認，並採非同步方式處理。
- **失敗時送入死信佇列。** 失敗的事件應持久化保存以便檢視或手動重試，而非直接遺失。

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

## 處理函式 — 驗證、去重、入列 {#handler--verify-deduplicate-enqueue}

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

> **請務必針對原始（RAW）本文進行驗證**，且必須在任何 JSON 解析之前執行。JSON
> 序列化並不具備位元組層級的穩定性；即使是透過
> `JSON.parse → JSON.stringify` 來回轉換，也可能改變單一位元組進而破壞
> HMAC 驗證。

## 處理函式 — 非同步處理 {#handler--async-processing}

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

## 跨模組串接注意事項 {#cross-module-wiring-notes}

| 考量項目 | 串接細節 |
| -------- | -------- |
| 針對原始本文進行簽章驗證 | 必須在 JSON 解析*之前*讀取原始請求本文 — `@Validate({ input: schema })` 會在反序列化之後執行 |
| 去重鍵值 TTL | 應符合或超過傳送方的最大重試時間窗（例如 Stripe = 3 天、GitHub = 8 小時） |
| 依傳送方進行速率限制 | 使用包含傳送方 ID 的鍵值 — 否則單一傳送方會耗盡所有傳送方的配額桶 |
| 寫入作業的冪等性 | 下游處理函式也應該具備冪等性 — 即使有去重機制，Webhook 仍屬於至少一次（at-least-once）傳遞 |
| 事件匯流排與佇列選擇 | 單一 Pod 使用處理程序內的 `EventsService` 即已足夠；跨多 Pod 時請使用基於 Rotif 的 [`titan-notifications`](../modules/notifications.mdx) |
| DLQ | 在 `titan-notifications` 的 Worker 模式下，`NotificationWorkerService` 會在達到 `maxDeliveries` 後確認並捨棄有毒訊息（沒有自動的 Rotif DLQ 路由） |
| 依事件類型記錄指標 | `metrics.recordTyped('counter', 'webhook_received_total', { type: eventType, status }, 1)` |

## 正式環境檢查清單 {#production-checklist}

- [ ] **在 JSON 解析前擷取原始本文** — HMAC 驗證的必要條件
- [ ] **常數時間簽章比對**（`timingSafeEqual`） — 絕對不要對密鑰使用 `===`
- [ ] **去重 TTL** ≥ 傳送方的最大重試時間窗
- [ ] **去重使用 `SET NX EX`** — 不可分割的檢查並設定（check-and-set）操作
- [ ] **快速確認回應** — 在傳送方的逾時時間內（通常為 5-10 秒）回傳 2xx
- [ ] **非同步處理** — 透過事件匯流排或佇列執行，絕對不要阻塞確認回應
- [ ] **處理函式加上 `@Retry`** 以應對暫時性失敗
- [ ] **針對不可重試的失敗設置 DLQ** — 可檢視且可重放
- [ ] **依傳送方設定速率限制**（若您會從多個來源接收 Webhook）
- [ ] **在每個步驟記錄指標**：已接收、已去重、已接受、已處理、已失敗
- [ ] **在預備環境進行重放測試** — 重新傳送相同的事件，斷言其已正確去重

## 延伸閱讀 {#see-also}

- [`titan-events`](../modules/events.mdx) — 非同步派發
- [`titan-notifications`](../modules/notifications.mdx) — 用於跨 Pod 佇列與 DLQ
- [`titan-ratelimit`](../modules/ratelimit.mdx) — 依傳送方進行節流限制
- [韌性 / 重試](../resilience/retry.md) — 暫時性失敗處理
