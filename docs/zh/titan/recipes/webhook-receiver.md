---
sidebar_position: 7
id: "zh/titan/recipes/webhook-receiver"
slug: "/zh/docs/titan/recipes/webhook-receiver"
title: "Webhook 接收器"
description: "校验签名、强制幂等性、路由至处理程序并隔离不稳定的下游任务。"
locale: "zh"
canonicalId: "titan/recipes/webhook-receiver"
canonicalSha256: "7c87c629cddece03"
---

# Webhook 接收器 {#webhook-receiver}

接收来自第三方（Stripe、GitHub、支付处理商等）的 Webhook 看似简单——但在生产环境中存在许多容易出错的细节要求：签名校验、重放防护、幂等性，以及将耗时的下游任务与响应确认窗口隔离开来。

## 设计形态 {#shape}

- **签名校验。** 拒绝任何未经预期发送方签名的请求——通常采用基于共享密钥的 HMAC 算法。
- **幂等性。** Webhook 发送方在超时后会重试。每个事件 ID 最多处理一次。
- **快速返回 2xx 响应。** 发送方会将确认过慢视为失败并触发重试。请快速确认接收，然后异步处理业务逻辑。
- **失败进入死信队列。** 失败的事件需持久化保存以便排查或人工重试，而不能直接丢弃。

## 架构 {#architecture}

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

## 环境配置 {#setup}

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

## 处理程序——校验、去重与入队 {#handler--verify-deduplicate-enqueue}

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

> **务必基于原始请求体（RAW body）进行校验**，且应在任何 JSON
> 解析之前执行。JSON 序列化并不具备字节级稳定性；即便是
> `JSON.parse → JSON.stringify` 的往返转换，也可能改变某个字节并导致
> HMAC 校验失败。

## 处理程序——异步处理 {#handler--async-processing}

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

## 跨模块集成说明 {#cross-module-wiring-notes}

| 关注点 | 集成细节 |
| ------------------------ | --------------------------------------------------------------------------------------------------- |
| 基于原始请求体的签名校验 | 必须在 JSON 解析*之前*读取原始请求体——`@Validate({ input: schema })` 会在反序列化之后运行 |
| 去重键 TTL | 需匹配或长于发送方的最大重试窗口（例如 Stripe 为 3 天，GitHub 为 8 小时） |
| 按发送方限流 | 使用包含发送方 ID 的键——否则单个发送方会耗尽所有发送方共享的令牌桶 |
| 写入操作的幂等性 | 下游处理程序同样应具备幂等性——即便做了去重，Webhook 仍可能呈现至少一次（at-least-once）投递语义 |
| 事件总线 vs 队列 | 单 Pod 部署使用进程内 `EventsService` 即可；多 Pod 部署请使用基于 Rotif 的 [`titan-notifications`](../modules/notifications.mdx) |
| 死信队列（DLQ） | 在 `titan-notifications` worker 模式下，`NotificationWorkerService` 会在达到 `maxDeliveries` 后确认并丢弃毒丸消息（Rotif 不会自动路由到死信队列） |
| 按事件类型统计指标 | `metrics.recordTyped('counter', 'webhook_received_total', { type: eventType, status }, 1)` |

## 生产环境检查清单 {#production-checklist}

- [ ] **原始请求体**：在 JSON 解析前捕获——HMAC 校验必需
- [ ] **恒定时间签名比对**（`timingSafeEqual`）——切勿对密钥使用 `===` 直接比较
- [ ] **去重 TTL** ≥ 发送方的最大重试窗口
- [ ] **使用 `SET NX EX` 进行去重**——保证检查并设置的原子性
- [ ] **快速确认**——在发送方超时时间内（通常为 5-10 秒）返回 2xx 状态码
- [ ] **异步处理**：通过事件总线或队列执行——切勿阻塞确认响应
- [ ] **处理程序使用 `@Retry`** 应对瞬态故障
- [ ] **不可重试失败接入死信队列（DLQ）**——确保可排查、可重放
- [ ] **按发送方限流**（若接收来自多个来源的请求）
- [ ] **全链路指标埋点**：已接收、已去重、已受理、已处理、已失败
- [ ] **在预发布环境进行重放测试**——重复发送同一事件，验证其能够正确去重

## 另请参阅 {#see-also}

- [`titan-events`](../modules/events.mdx) — 异步分发
- [`titan-notifications`](../modules/notifications.mdx) — 跨 Pod 队列与死信队列（DLQ）
- [`titan-ratelimit`](../modules/ratelimit.mdx) — 按发送方限流
- [弹性容错 / 重试](../resilience/retry.md) — 瞬态故障处理
