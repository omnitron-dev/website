---
sidebar_position: 1
id: "fr/titan/resilience/overview"
slug: "/fr/docs/titan/resilience/overview"
title: "Résilience"
description: "Se prémunir contre les défaillances partielles — nouvelles tentatives, disjoncteur, délai d'expiration, temporisation."
locale: "fr"
canonicalId: "titan/resilience/overview"
canonicalSha256: "69f3c095ba27c78f"
---

# Résilience {#resilience}

Titan fournit un petit ensemble de primitives de résilience dans
`@omnitron-dev/titan/utils`. Ce sont des **fonctions et des classes**, et non
des décorateurs — conçues pour être composées à l'intérieur de vos méthodes de
service, à la frontière de l'appel.

| Primitive               | Rôle                                                                                                              | Page                                            |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `computeBackoff`        | Calculer le délai entre les tentatives                                                                            | partagé dans [Nouvelles tentatives](./retry.md) |
| `retry()`               | Réessayer une opération ayant échoué                                                                              | [Nouvelles tentatives](./retry.md)              |
| Classe `CircuitBreaker` | Cesser d'appeler un backend après des échecs                                                                      | [Disjoncteur](./circuit-breaker.md)             |
| `withTimeout()`         | Abandonner un appel qui prend trop de temps                                                                       | [Délai d'expiration](./timeout.md)              |
| `FailureTracker`        | Comptage des erreurs sur fenêtre glissante                                                                        | source : `utils/failure-tracker.ts`             |
| `ResilientHandle`       | Handle en cache auto-réparateur vers une ressource externe instable (recréation automatique en cas d'erreur fatale) | source : `utils/resilience.ts`                  |

Il existe également un décorateur `@Retry` dans
`@omnitron-dev/titan/decorators` pour les nouvelles tentatives simples à délai
fixe sur une méthode — mais il est volontairement minimal (pas de temporisation
exponentielle, pas de classificateur). Pour une résilience avancée, utilisez
les primitives de `utils/`.

## Quand utiliser chaque primitive {#when-you-need-each}

- **Nouvelles tentatives (`retry`)** — pour les erreurs transitoires : erreurs réseau,
  codes 503, délais dépassés. Utilisez `isOperationalError(e)` pour les classifier.
- **Disjoncteur (`CircuitBreaker`)** — lorsque réessayer d'appeler une dépendance
  défaillante aggrave le problème. Ouvrez le circuit et laissez-le refroidir.
- **Délai d'expiration (`withTimeout`)** — pour tout appel externe. Un appel sans délai
  d'expiration peut rester bloqué indéfiniment, monopolisant un créneau de requête.
- **FailureTracker** — lorsque vous avez besoin d'un décompte d'erreurs sur fenêtre
  glissante pour une logique personnalisée (par exemple, une limitation dynamique
  basée sur le taux d'erreurs récent).

Ces primitives se composent. Un schéma typique d'« appel sortant » :

```mermaid
flowchart LR
  Call[Outbound call]
  Call --> T{withTimeout}
  T --> CB{CircuitBreaker}
  CB -- closed --> R{retry}
  R --> Op[the actual operation]
  CB -- open --> Fail1[fail fast]
  T -. deadline elapsed .-> Fail2[TimeoutError]
  Op -- success --> Result[result]
  Op -- transient err --> R
  R -- exhausted --> Fail3[last error]
```

- Délai d'expiration à l'extérieur — même les nouvelles tentatives ne doivent pas prolonger l'échéance.
- Disjoncteur ensuite — s'il est ouvert, échouer rapidement (pas de nouvelles tentatives).
- Nouvelles tentatives — réessayer en cas d'erreurs transitoires.

Composez directement les primitives (comme dans l'exemple ci-dessous). Notez
que `ResilientHandle` n'est **pas** un assemblage retry + disjoncteur + délai
d'expiration — c'est un cache auto-réparateur pour une ressource externe unique
(un client Redis, le sidecar esbuild, un canal gRPC) qui recrée l'instance via
une `factory` lorsqu'un appel lève une erreur fatale. Consultez
`utils/resilience.ts` pour son API.

## L'exemple minimal {#the-minimal-example}

```typescript
import { retry, withTimeout, CircuitBreaker } from '@omnitron-dev/titan/utils';

@Service({ name: 'Payments' })
class PaymentsService {
  private readonly stripeBreaker = new CircuitBreaker({
    failureThreshold: 5,
    resetTimeout:     60_000,   // ms in Open before a probe
  });

  @Public()
  async charge(req: ChargeRequest) {
    // withTimeout takes a Promise (not a thunk) and a number of ms
    // (or { timeout, errorMessage }).
    return withTimeout(
      this.stripeBreaker.execute(() =>
        retry(() => this.stripe.charge(req), { maxRetries: 3 })
      ),
      5_000,
    );
  }
}
```

## Pour aller plus loin {#read-on}

- [Nouvelles tentatives](./retry.md) — stratégies de temporisation, la fonction
  `retry()`, le décorateur `@Retry`.
- [Disjoncteur](./circuit-breaker.md) — sémantique de la classe
  `CircuitBreaker`.
- [Délai d'expiration](./timeout.md) — `withTimeout()`, signaux d'abandon.
