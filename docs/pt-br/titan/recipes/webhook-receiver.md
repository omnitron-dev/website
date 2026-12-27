---
sidebar_position: 7
id: "pt-br/titan/recipes/webhook-receiver"
slug: "/pt-br/docs/titan/recipes/webhook-receiver"
title: "Receptor de webhooks"
description: "Valide assinaturas, garanta idempotência, roteie para handlers e isole o trabalho downstream instável."
locale: "pt-br"
canonicalId: "titan/recipes/webhook-receiver"
canonicalSha256: "db3468cde0984ad8"
---

# Receptor de webhooks {#webhook-receiver}

Receber webhooks de terceiros (Stripe, GitHub, processadores de pagamento, etc.) parece trivial — mas envolve requisitos sutis que costumam dar errado em produção: assinaturas, proteção contra replay, idempotência e isolamento do trabalho downstream lento em relação à janela de confirmação.

## Estrutura {#shape}

- **Verificação de assinatura.** Rejeite qualquer requisição que não esteja assinada pelo remetente esperado — geralmente HMAC com um segredo compartilhado.
- **Idempotência.** Os remetentes de webhooks fazem retentativas em caso de timeout. Processe cada ID de evento no máximo uma vez.
- **Resposta 2xx rápida.** Os remetentes tratam uma confirmação lenta como falha e tentam novamente. Confirme rapidamente; processe de forma assíncrona.
- **Dead-letter em caso de falha.** As falhas persistem em algum lugar para inspeção / retentativa manual — não são perdidas.

## Arquitetura {#architecture}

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

## Configuração {#setup}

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

## Handler — verificar, deduplicar, enfileirar {#handler--verify-deduplicate-enqueue}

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

> **Sempre faça a verificação no corpo BRUTO (RAW)**, antes de qualquer parse de JSON. A serialização JSON não é estável em nível de bytes; mesmo uma conversão de ida e volta `JSON.parse → JSON.stringify` pode alterar um único byte e quebrar o HMAC.

## Handler — processamento assíncrono {#handler--async-processing}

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

## Notas de integração entre módulos {#cross-module-wiring-notes}

| Preocupação                  | Detalhe de integração                                                                                       |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Assinatura no corpo bruto    | Leia o corpo bruto da requisição *antes* do parse de JSON — `@Validate({ input: schema })` executa após a desserialização |
| TTL da chave de deduplicação | Iguale ou supere a janela máxima de retentativas do remetente (ex.: Stripe = 3 dias, GitHub = 8 horas)       |
| Rate limit por remetente     | Use uma chave que inclua o ID do remetente — caso contrário, um remetente satura o bucket para todos os outros |
| Idempotência nas gravações   | Os handlers downstream também devem ser idempotentes — webhooks têm garantia at-least-once mesmo com deduplicação |
| Barramento de eventos vs. fila | O `EventsService` em processo é suficiente para um único pod; para múltiplos pods use [`titan-notifications`](../modules/notifications.mdx) sobre o Rotif |
| DLQ                          | Se estiver usando o modo worker do `titan-notifications`, entregas com falha são roteadas automaticamente para a DLQ do Rotif |
| Métrica por tipo de evento   | `metrics.recordTyped('counter', 'webhook.received.total', { type: eventType, status }, 1)`                  |

## Checklist de produção {#production-checklist}

- [ ] **Corpo bruto** capturado antes do parse de JSON — obrigatório para HMAC
- [ ] **Comparação de assinatura em tempo constante** (`timingSafeEqual`) — nunca use `===` em segredos
- [ ] **TTL de deduplicação** ≥ janela máxima de retentativas do remetente
- [ ] **Deduplicação usa `SET NX EX`** — verificação e definição atômicas (check-and-set)
- [ ] **Confirmação rápida** — retorne 2xx dentro do timeout do remetente (normalmente 5–10 s)
- [ ] **Processamento assíncrono** via barramento de eventos ou fila — nunca bloqueie a confirmação
- [ ] **`@Retry` no handler** para falhas transitórias
- [ ] **DLQ para falhas não retentáveis** — inspecionável e passível de reprocessamento
- [ ] **Rate limit por remetente** se você recebe de muitas fontes
- [ ] **Métricas em cada etapa**: recebido, deduplicado, aceito, processado, com falha
- [ ] **Teste de replay em staging** — reenvie o mesmo evento e valide que ele é deduplicado

## Veja também {#see-also}

- [`titan-events`](../modules/events.mdx) — despacho assíncrono
- [`titan-notifications`](../modules/notifications.mdx) — para enfileiramento entre pods + DLQ
- [`titan-ratelimit`](../modules/ratelimit.mdx) — limitação por remetente
- [Resiliência / Retry](../resilience/retry.md) — tratamento de falhas transitórias
