---
sidebar_position: 7
id: "es/titan/recipes/webhook-receiver"
slug: "/es/docs/titan/recipes/webhook-receiver"
title: "Receptor de webhooks"
description: "Valida firmas, garantiza idempotencia, enruta a manejadores y aísla el trabajo posterior inestable."
locale: "es"
canonicalId: "titan/recipes/webhook-receiver"
canonicalSha256: "7c87c629cddece03"
---

# Receptor de webhooks {#webhook-receiver}

Recibir webhooks de un tercero (Stripe, GitHub, un procesador de
pagos, etc.) parece trivial, pero conlleva requisitos sutiles que
suelen fallar en producción: firmas, protección contra repeticiones,
idempotencia y aislamiento del trabajo posterior lento respecto a la
ventana de confirmación.

## Estructura {#shape}

- **Verificación de firma.** Rechaza cualquier petición que no esté
  firmada por el remitente esperado; normalmente mediante HMAC con un
  secreto compartido.
- **Idempotencia.** Los remitentes de webhooks reintentan cuando se
  agota el tiempo de espera. Procesa cada ID de evento como máximo una
  vez.
- **Respuesta 2xx rápida.** Los remitentes tratan una confirmación
  lenta como un fallo y reintentan. Confirma rápidamente y procesa de
  forma asíncrona.
- **Cola de mensajes fallidos (dead-letter) ante errores.** Los fallos
  persisten en algún lugar para su inspección o reintento manual, sin
  perderse.

## Arquitectura {#architecture}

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

## Configuración {#setup}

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

## Manejador: verificar, deduplicar y encolar {#handler--verify-deduplicate-enqueue}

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

> **Verifica siempre sobre el cuerpo SIN PROCESAR (RAW)**, antes de
> analizar el JSON. La serialización JSON no es estable a nivel de
> bytes; incluso una conversión de ida y vuelta
> `JSON.parse → JSON.stringify` puede cambiar un solo byte y romper el
> HMAC.

## Manejador: procesamiento asíncrono {#handler--async-processing}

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

## Notas de cableado entre módulos {#cross-module-wiring-notes}

| Aspecto                            | Detalle de cableado                                                                                 |
| ---------------------------------- | --------------------------------------------------------------------------------------------------- |
| Firma sobre el cuerpo sin procesar | Lee el cuerpo sin procesar de la petición *antes* de analizar el JSON: `@Validate({ input: schema })` se ejecuta después de deserializar |
| TTL de la clave de deduplicación   | Iguala o supera la ventana máxima de reintentos del remitente (p. ej., Stripe = 3 días, GitHub = 8 horas) |
| Límite de tasa por remitente       | Usa una clave que incluya el ID del remitente; de lo contrario, un remitente satura el cupo para todos los demás |
| Idempotencia en escrituras         | Los manejadores posteriores también deben ser idempotentes: los webhooks son *at-least-once* incluso con deduplicación |
| Bus de eventos frente a cola       | `EventsService` en proceso basta para un solo pod; para múltiples pods usa [`titan-notifications`](../modules/notifications.mdx) sobre Rotif |
| DLQ                                | En modo worker de `titan-notifications`, `NotificationWorkerService` confirma (ACK) y descarta mensajes venenosos tras `maxDeliveries` (no hay enrutamiento automático a DLQ en Rotif) |
| Métrica por tipo de evento         | `metrics.recordTyped('counter', 'webhook_received_total', { type: eventType, status }, 1)`         |

## Lista de verificación para producción {#production-checklist}

- [ ] **Cuerpo sin procesar (raw body)** capturado antes del análisis JSON — obligatorio para HMAC
- [ ] **Comparación de firmas en tiempo constante** (`timingSafeEqual`) — nunca uses `===` con secretos
- [ ] **TTL de deduplicación** ≥ ventana máxima de reintentos del remitente
- [ ] **La deduplicación usa `SET NX EX`** — verificación y asignación atómicas
- [ ] **Confirmación rápida** — devuelve 2xx dentro del tiempo de espera del remitente (normalmente 5-10 s)
- [ ] **Procesamiento asíncrono** mediante bus de eventos o cola — nunca bloquees la confirmación
- [ ] **`@Retry` en el manejador** para fallos transitorios
- [ ] **DLQ para fallos no reintentables** — inspeccionable y reproducible
- [ ] **Límite de tasa por remitente** si recibes eventos desde muchas fuentes
- [ ] **Métricas en cada paso**: recibido, deduplicado, aceptado, procesado, fallido
- [ ] **Prueba de repetición en staging** — vuelve a enviar el mismo evento y comprueba que se deduplica

## Véase también {#see-also}

- [`titan-events`](../modules/events.mdx) — despacho asíncrono
- [`titan-notifications`](../modules/notifications.mdx) — para colas entre pods + DLQ
- [`titan-ratelimit`](../modules/ratelimit.mdx) — limitación de tasa por remitente
- [Resiliencia / Reintentos](../resilience/retry.md) — manejo de fallos transitorios
