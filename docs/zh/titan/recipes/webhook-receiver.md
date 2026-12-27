---
sidebar_position: 7
id: "zh/titan/recipes/webhook-receiver"
slug: "/zh/docs/titan/recipes/webhook-receiver"
title: "Webhook 接收器"
description: "验证签名、强制保证幂等性、路由至处理程序，并隔离不稳定的下游任务。"
locale: "zh"
canonicalId: "titan/recipes/webhook-receiver"
canonicalSha256: "db3468cde0984ad8"
---

# Webhook 接收器 {#webhook-receiver}

接收来自第三方（如 Stripe、GitHub、支付处理商等）的 Webhook 看似简单——但在生产环境中存在许多容易出错的细微要求：签名验证、防重放保护、幂等性，以及将耗时的下游处理与响应确认窗口隔离开来。

## 基本形态 {#shape}

- **签名验证。** 拒绝任何未经预期发送方签名的请求——通常使用基于共享密钥的 HMAC。
- **幂等性。** Webhook 发送方在超时后会进行重试。每个事件 ID 最多只处理一次。
- **快速返回 2xx 响应。** 发送方会将响应确认过慢视为失败并触发重试。请快速返回确认，采用异步处理。
- **失败进入死信队列。** 失败的事件会被持久化存储以便排查或手动重试——不会丢失。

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

## 配置准备 {#setup}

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

## 处理程序 — 验证、去重、入队 {#handler--verify-deduplicate-enqueue}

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

> **务必对原始请求体（RAW body）进行验证**，且应在任何 JSON 解析之前完成。JSON 序列化并不具备字节稳定性；哪怕只是经过一次 `JSON.parse → JSON.stringify` 往返转换，也可能改变单个字节并导致 HMAC 校验失败。

## 处理程序 — 异步处理 {#handler--async-processing}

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

## 跨模块集成注意事项 {#cross-module-wiring-notes}

| 关注点 | 集成细节 |
| --- | --- |
| 基于原始请求体校验签名 | 在 JSON 解析*之前*读取原始请求体——`@Validate({ input: schema })` 会在反序列化之后运行 |
| 去重键 TTL | 应大于或等于发送方的最大重试窗口（例如 Stripe 为 3 天，GitHub 为 8 小时） |
| 按发送方限流 | 使用包含发送方 ID 的限流键——否则单个发送方会耗尽所有发送方共享的令牌桶额度 |
| 写入操作的幂等性 | 下游处理程序也应保持幂等——即使做了去重，Webhook 仍属于至少一次（at-least-once）投递 |
| 事件总线与队列的选择 | 单实例（single-pod）场景下进程内 `EventsService` 即可满足需求；多实例（multi-pod）请使用基于 Rotif 的 [`titan-notifications`](../modules/notifications.mdx) |
| 死信队列（DLQ） | 如果使用 `titan-notifications` 的 worker 模式，投递失败的消息会自动路由至 Rotif 死信队列 |
| 按事件类型采集指标 | `metrics.recordTyped('counter', 'webhook.received.total', { type: eventType, status }, 1)` |

## 生产环境检查清单 {#production-checklist}

- [ ] 在 JSON 解析前捕获**原始请求体**——这是 HMAC 校验的必要条件
- [ ] 使用**恒定时间签名比较**（`timingSafeEqual`）——切勿对密钥使用 `===` 进行比较
- [ ] **去重 TTL** ≥ 发送方的最大重试窗口
- [ ] **去重使用 `SET NX EX`**——实现原子的检查并设置（check-and-set）
- [ ] **快速确认**——在发送方超时时间内（通常为 5-10 秒）返回 2xx 响应
- [ ] 通过事件总线或队列进行**异步处理**——切勿阻塞确认响应
- [ ] 为**处理程序配置 `@Retry`** 以应对瞬时故障
- [ ] **为不可重试的失败配置死信队列（DLQ）**——支持检查与重放
- [ ] 如果接收来自多个来源的请求，配置**按发送方限流**
- [ ] **为每个步骤采集监控指标**：已接收（received）、已去重（deduplicated）、已受理（accepted）、已处理（processed）、已失败（failed）
- [ ] **在预发布环境执行重放测试**——重新发送同一事件，断言其被正确去重

## 另请参阅 {#see-also}

- [`titan-events`](../modules/events.mdx) — 异步分发
- [`titan-notifications`](../modules/notifications.mdx) — 跨实例队列与死信队列（DLQ）
- [`titan-ratelimit`](../modules/ratelimit.mdx) — 按发送方限流
- [弹性 / 重试](../resilience/retry.md) — 瞬时故障处理
