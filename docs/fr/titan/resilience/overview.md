---
sidebar_position: 1
id: "fr/titan/resilience/overview"
slug: "/fr/docs/titan/resilience/overview"
title: "Résilience"
description: "Se prémunir contre les défaillances partielles — nouvelle tentative, disjoncteur, délai d'expiration, backoff."
locale: "fr"
canonicalId: "titan/resilience/overview"
canonicalSha256: "eefc46a29748e286"
---

# Résilience {#resilience}

Titan fournit un ensemble restreint de primitives de résilience dans
`@omnitron-dev/titan/utils`. Ce sont des **fonctions et des classes**, pas des
décorateurs — conçues pour être composées directement dans vos méthodes de
service à la frontière d'appel.

| Primitive | Rôle | Page |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Calcule le délai entre les tentatives | partagé dans [Nouvelle tentative](./retry.md) |
| `retry()` | Retente une opération ayant échoué | [Nouvelle tentative](./retry.md) |
| Classe `CircuitBreaker` | Cesse d'appeler un backend après des échecs | [Disjoncteur](./circuit-breaker.md) |
| `withTimeout()` | Abandonne un appel trop long (`raceWithDeadline` pour les courses à échéance) | [Délai d'expiration](./timeout.md) |
| `FailureTracker` | Automate d'état de séries d'échecs consécutifs pour supprimer le spam de journaux (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | source : `utils/failure-tracker.ts` |
| `PeriodicProbe` | Sonde planifiée d'état ou de santé en arrière-plan avec cycle de vie borné | source : `utils/periodic-probe.ts` |
| `ResilientHandle` | Descripteur en cache auto-réparateur vers une ressource externe instable (recréation automatique en cas d'erreur fatale) | source : `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` exporte également deux décorateurs de méthode :
`@Retry` pour des nouvelles tentatives simples à délai fixe, et
`@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` pour un backoff
exponentiel avec un classificateur d'erreurs. Pour des chaînes composables
nouvelle tentative + disjoncteur + délai d'expiration, utilisez les primitives de
`@omnitron-dev/titan/utils`.

## Quand utiliser chaque primitive {#when-you-need-each}

- **Nouvelle tentative (Retry)** — pour les défaillances transitoires : erreurs
  réseau, 503, délais d'expiration. Utilisez `isOperationalError(e)` pour
  classifier.
- **Disjoncteur (Circuit breaker)** — lorsque retenter une dépendance défaillante
  aggrave le problème. Ouvrez le circuit ; laissez-le refroidir.
- **Délai d'expiration (Timeout)** — pour tout appel externe. Un appel sans délai
  d'expiration peut rester bloqué indéfiniment, immobilisant un emplacement de
  requête avec lui.
- **FailureTracker** — lorsqu'une opération récurrente en arrière-plan peut
  échouer à répétition et que vous souhaitez des transitions de série
  structurées (`first`, `continuing`, `persistent`, `suppress`, `recovery`) pour
  éviter le spam de journaux.

Ces primitives se composent. Un modèle classique d'« appel sortant » :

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

- Délai d'expiration à l'extérieur — même les nouvelles tentatives ne doivent pas
  prolonger l'échéance.
- Disjoncteur ensuite — s'il est ouvert, échouer rapidement (aucune nouvelle
  tentative).
- Nouvelle tentative — réessayer en cas de défaillance transitoire.

Composez les primitives directement (comme dans l'exemple ci-dessous). Notez que
`ResilientHandle` n'est **pas** un ensemble tout-en-un nouvelle
tentative+disjoncteur+délai d'expiration — c'est un cache auto-réparateur pour
une ressource externe unique (un client Redis, le sidecar esbuild, un canal
gRPC) qui recrée l'instance via une `factory` lorsqu'un appel lève une erreur
fatale. Consultez `utils/resilience.ts` pour son API.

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

- [Nouvelle tentative](./retry.md) — stratégies de backoff, la fonction `retry()`,
  le décorateur `@Retry`.
- [Disjoncteur](./circuit-breaker.md) — sémantique de la classe `CircuitBreaker`.
- [Délai d'expiration](./timeout.md) — `withTimeout()`, signaux d'abandon.
