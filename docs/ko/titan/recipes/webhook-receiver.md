---
sidebar_position: 7
id: "ko/titan/recipes/webhook-receiver"
slug: "/ko/docs/titan/recipes/webhook-receiver"
title: "웹훅 수신기"
description: "서명 검증, 멱등성 보장, 핸들러 라우팅 및 불안정한 다운스트림 작업의 격리를 구현합니다."
locale: "ko"
canonicalId: "titan/recipes/webhook-receiver"
canonicalSha256: "db3468cde0984ad8"
---

# 웹훅 수신기 {#webhook-receiver}

서드파티(Stripe, GitHub, 결제 대행사 등)로부터 웹훅을 수신하는 것은 단순해 보이지만, 프로덕션 환경에서는 서명 검증, 재전송(replay) 방지, 멱등성, 그리고 응답 확인(acknowledgement) 시간제한으로부터 느린 다운스트림 작업을 격리하는 등 까다로운 요구사항에서 문제가 발생하기 쉽습니다.

## 구성 형태 {#shape}

- **서명 검증.** 예상된 발신자가 서명하지 않은 요청은 모두 거부합니다(보통 공유 비밀 키를 사용한 HMAC 사용).
- **멱등성.** 웹훅 발신자는 타임아웃 발생 시 재시도합니다. 각 이벤트 ID는 최대 한 번만 처리해야 합니다.
- **빠른 2xx 응답.** 발신자는 느린 응답 확인을 실패로 간주하고 재시도합니다. 빠르게 응답 확인을 반환하고 처리는 비동기로 수행합니다.
- **실패 시 데드 레터(Dead-letter) 처리.** 실패한 요청은 유실되지 않고 조사 및 수동 재시도를 위해 별도 저장소에 보존합니다.

## 아키텍처 {#architecture}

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

## 설정 {#setup}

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

## 핸들러 — 검증, 중복 제거, 큐 적재 {#handler--verify-deduplicate-enqueue}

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

> **항상 JSON 파싱 전에 RAW 본문을 기준으로 검증하세요.** JSON 직렬화는 바이트 단위로 동일하게 유지되지 않으므로, `JSON.parse → JSON.stringify` 왕복 변환만으로도 단 1바이트가 달라져 HMAC 검증이 실패할 수 있습니다.

## 핸들러 — 비동기 처리 {#handler--async-processing}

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

## 모듈 간 연결 시 유의사항 {#cross-module-wiring-notes}

| 고려 사항                | 연결 세부 사항                                                                                      |
| ------------------------ | --------------------------------------------------------------------------------------------------- |
| 원시(raw) 본문 서명 검증 | JSON 파싱 *이전에* 원시 요청 본문을 읽으세요 — `@Validate({ input: schema })`는 역직렬화 이후에 실행됩니다 |
| 중복 제거 키 TTL         | 발신자의 최대 재시도 기간과 일치하거나 더 길게 설정하세요 (예: Stripe = 3일, GitHub = 8시간)          |
| 발신자별 속도 제한       | 발신자 ID를 포함한 키를 사용하세요 — 그렇지 않으면 한 발신자가 모든 발신자의 버킷을 소진시킬 수 있습니다 |
| 쓰기 작업의 멱등성       | 다운스트림 핸들러 역시 멱등성을 갖춰야 합니다 — 중복 제거를 적용하더라도 웹훅은 최소 한 번(at-least-once) 전달됩니다 |
| 이벤트 버스 vs 큐        | 단일 파드(single-pod)에서는 인프로세스 `EventsService`로 충분하며, 다중 파드(multi-pod) 환경에서는 Rotif 기반의 [`titan-notifications`](../modules/notifications.mdx)를 사용하세요 |
| DLQ                      | `titan-notifications` 워커 모드를 사용하면 전달에 실패한 메시지가 Rotif DLQ로 자동 라우팅됩니다     |
| 이벤트 유형별 메트릭     | `metrics.recordTyped('counter', 'webhook.received.total', { type: eventType, status }, 1)`         |

## 프로덕션 체크리스트 {#production-checklist}

- [ ] JSON 파싱 전에 **원시(raw) 본문** 확보 — HMAC 검증에 필수
- [ ] **상수 시간(constant-time) 서명 비교** (`timingSafeEqual`) 사용 — 비밀 값 비교에 `===` 절대 사용 금지
- [ ] **중복 제거 TTL** ≥ 발신자의 최대 재시도 기간
- [ ] **중복 제거에 `SET NX EX` 사용** — 원자적 확인 및 설정(check-and-set)
- [ ] **빠른 응답 확인** — 발신자의 타임아웃(일반적으로 5~10초) 이내에 2xx 반환
- [ ] 이벤트 버스 또는 큐를 통한 **비동기 처리** — 응답 확인을 절대 블로킹하지 않음
- [ ] 일시적 실패에 대비한 **핸들러 `@Retry`** 적용
- [ ] **재시도 불가능한 실패를 위한 DLQ** — 조회 및 재실행(replay) 가능해야 함
- [ ] 여러 소스에서 수신하는 경우 **발신자별 속도 제한** 적용
- [ ] **모든 단계에 대한 메트릭 수집**: received, deduplicated, accepted, processed, failed
- [ ] **스테이징 환경에서 재전송(replay) 테스트** — 동일한 이벤트를 다시 전송하여 중복 제거되는지 확인

## 참고 항목 {#see-also}

- [`titan-events`](../modules/events.mdx) — 비동기 디스패치
- [`titan-notifications`](../modules/notifications.mdx) — 크로스 파드 큐잉 및 DLQ
- [`titan-ratelimit`](../modules/ratelimit.mdx) — 발신자별 요청 제한(throttling)
- [복원력 / 재시도](../resilience/retry.md) — 일시적 실패 처리
