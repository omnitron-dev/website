---
sidebar_position: 7
id: "fr/titan/recipes/webhook-receiver"
slug: "/fr/docs/titan/recipes/webhook-receiver"
title: "Récepteur de webhooks"
description: "Valider les signatures, garantir l'idempotence, router vers les gestionnaires et isoler les traitements en aval instables."
locale: "fr"
canonicalId: "titan/recipes/webhook-receiver"
canonicalSha256: "7c87c629cddece03"
---

# Récepteur de webhooks {#webhook-receiver}

Recevoir des webhooks d'un tiers (Stripe, GitHub, prestataire de paiement, etc.) semble trivial — mais cela implique des exigences subtiles qui posent problème en production : signatures, protection contre le rejeu, idempotence et isolation des traitements en aval lents par rapport à la fenêtre d'acquittement.

## Structure {#shape}

- **Vérification de signature.** Rejetez tout message qui n'est pas signé par l'émetteur attendu — généralement via HMAC avec un secret partagé.
- **Idempotence.** Les émetteurs de webhooks réessaient en cas d'expiration de délai. Traitez chaque identifiant d'événement au plus une fois.
- **Réponse 2xx rapide.** Les émetteurs considèrent un acquittement lent comme un échec et réessaient. Acquittez rapidement ; traitez de manière asynchrone.
- **File de lettres mortes en cas d'échec.** Les échecs sont conservés quelque part pour inspection / relance manuelle — ils ne sont jamais perdus.

## Architecture {#architecture}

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

## Configuration {#setup}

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

## Gestionnaire — vérifier, dédupliquer, mettre en file {#handler--verify-deduplicate-enqueue}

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

> **Vérifiez toujours sur le corps BRUT**, avant toute analyse JSON. La
> sérialisation JSON n'est pas stable au niveau des octets ; même un
> aller-retour `JSON.parse → JSON.stringify` peut modifier un seul octet
> et invalider le HMAC.

## Gestionnaire — traitement asynchrone {#handler--async-processing}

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

## Notes de raccordement inter-modules {#cross-module-wiring-notes}

| Aspect                       | Détail de raccordement                                                                                                                 |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Signature sur le corps brut  | Lisez le corps brut de la requête *avant* l'analyse JSON — `@Validate({ input: schema })` s'exécute après la désérialisation            |
| TTL de la clé de déduplication | Égalez ou dépassez la fenêtre maximale de nouvelle tentative de l'émetteur (par ex. Stripe = 3 jours, GitHub = 8 heures)             |
| Limite de débit par émetteur | Utilisez une clé incluant l'identifiant de l'émetteur — sinon un seul émetteur sature le quota pour tous les autres                    |
| Idempotence en écriture      | Les gestionnaires en aval doivent aussi être idempotents — les webhooks restent garantis « au moins une fois » même avec déduplication |
| Bus d'événements vs file d'attente | Le service en mémoire `EventsService` suffit pour un seul pod ; en multi-pod, utilisez [`titan-notifications`](../modules/notifications.mdx) sur Rotif |
| DLQ                          | En mode worker de `titan-notifications`, `NotificationWorkerService` acquitte et abandonne les messages empoisonnés après `maxDeliveries` (il n'existe pas de routage DLQ automatique dans Rotif) |
| Métrique par type d'événement | `metrics.recordTyped('counter', 'webhook_received_total', { type: eventType, status }, 1)`                                            |

## Liste de contrôle pour la production {#production-checklist}

- [ ] **Corps brut** capturé avant l'analyse JSON — requis pour le HMAC
- [ ] **Comparaison de signature en temps constant** (`timingSafeEqual`) — jamais `===` sur des secrets
- [ ] **TTL de déduplication** ≥ à la fenêtre maximale de nouvelle tentative de l'émetteur
- [ ] **La déduplication utilise `SET NX EX`** — vérification et écriture atomiques
- [ ] **Acquittement rapide** — renvoyez un code 2xx dans le délai imparti par l'émetteur (généralement 5 à 10 s)
- [ ] **Traitement asynchrone** via bus d'événements ou file d'attente — ne bloquez jamais l'acquittement
- [ ] **`@Retry` sur le gestionnaire** pour les défaillances transitoires
- [ ] **DLQ pour les échecs non réessayables** — consultable, rejouable
- [ ] **Limite de débit par émetteur** si vous recevez depuis de nombreuses sources
- [ ] **Métriques à chaque étape** : reçu, dédupliqué, accepté, traité, échoué
- [ ] **Test de rejeu en préproduction** — renvoyez le même événement et vérifiez qu'il est dédupliqué

## Voir aussi {#see-also}

- [`titan-events`](../modules/events.mdx) — distribution asynchrone
- [`titan-notifications`](../modules/notifications.mdx) — mise en file inter-pods et DLQ
- [`titan-ratelimit`](../modules/ratelimit.mdx) — limitation de débit par émetteur
- [Résilience / Nouvelles tentatives](../resilience/retry.md) — gestion des défaillances transitoires
