---
sidebar_position: 1
id: "fr/titan/resilience/overview"
slug: "/fr/docs/titan/resilience/overview"
title: "Résilience"
description: "Se prémunir contre les défaillances partielles — nouvelles tentatives, disjoncteur, délai d'expiration et temporisation (backoff)."
locale: "fr"
canonicalId: "titan/resilience/overview"
canonicalSha256: "71115f2637b13ed6"
---

# Résilience {#resilience}

Titan fournit un ensemble concis de primitives de résilience dans
`@omnitron-dev/titan/utils`. Ce sont des **fonctions et des classes**, et non
des décorateurs — conçues pour être composées à l'intérieur des méthodes de vos services, à
la frontière de l'appel.

| Primitive       | Rôle                                                  | Page                              |
| --------------- | ----------------------------------------------------- | --------------------------------- |
| `computeBackoff` | Calculer le délai entre les tentatives               | partagé dans [Nouvelles tentatives](./retry.md) |
| `retry()`       | Relancer une opération ayant échoué                   | [Nouvelles tentatives](./retry.md) |
| Classe `CircuitBreaker` | Cesser d'appeler un backend après des échecs  | [Disjoncteur](./circuit-breaker.md) |
| `withTimeout()` | Abandonner un appel qui prend trop de temps | [Délai d'expiration](./timeout.md) |
| `FailureTracker` | Machine à états de séries d'échecs consécutifs pour supprimer le spam de journaux (`first` / `continuing` / `persistent` / `suppress` / `recovery`) | source : `utils/failure-tracker.ts` |
| `PeriodicProbe` | Sonde planifiée d'état ou de santé en arrière-plan à cycle de vie borné | source : `utils/periodic-probe.ts` |
| `ResilientHandle` | Descripteur mis en cache auto-réparateur vers une ressource externe instable (recréation automatique en cas d'erreur fatale) | source : `utils/resilience.ts` |

`@omnitron-dev/titan/decorators` exporte également deux décorateurs de méthode : `@Retry`
pour de simples nouvelles tentatives à délai fixe, et `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`
pour une temporisation exponentielle (backoff) avec un classificateur d'erreurs. Pour des chaînes composables
de nouvelles tentatives + disjoncteur + délai d'expiration, utilisez les primitives de `@omnitron-dev/titan/utils`.

> **Autres exports de `@omnitron-dev/titan/utils` :** Au-delà des primitives de résilience,
> le même sous-chemin exporte `LRUCache`, `WheelTimer` / `HierarchicalWheelTimer` /
> `createCacheWheelTimer`, `dependencyBatches` / `DependencyGraphError`,
> `getAvailablePort` / `isPortAvailable` / `waitForPort`, `safeJsonParse*` /
> `tryJsonParse` / `safeJsonStringify*`, `isProcessAlive` et `fallbackLog`.

## Quand utiliser chaque primitive {#when-you-need-each}

- **Nouvelles tentatives (Retry)** — pour les défaillances transitoires : erreurs réseau, codes 503,
  délais d'expiration. Utilisez `isOperationalError(e)` pour les classifier.
- **Disjoncteur (Circuit breaker)** — lorsque réessayer une dépendance défaillante aggrave
  le problème. Ouvrez le circuit ; laissez-le refroidir.
- **Délai d'expiration (Timeout)** — pour tout appel externe. Un appel sans délai d'expiration peut
  rester bloqué indéfiniment, immobilisant avec lui un emplacement de requête.
- **FailureTracker** — lorsqu'une opération récurrente en arrière-plan peut échouer
  à répétition et que vous souhaitez des transitions de série structurées (`first`, `continuing`,
  `persistent`, `suppress`, `recovery`) afin d'éviter le spam de journaux.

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

- Délai d'expiration à l'extérieur — même les nouvelles tentatives ne doivent pas dépasser l'échéance.
- Disjoncteur ensuite — s'il est ouvert, échouer rapidement (sans nouvelles tentatives).
- Nouvelles tentatives — réessayer en cas de défaillance transitoire.

Composez les primitives directement (comme dans l'exemple ci-dessous). Notez
que `ResilientHandle` n'est **pas** un assemblage retry+disjoncteur+timeout —
il s'agit d'un cache auto-réparateur pour une ressource externe unique (un client Redis,
le sidecar esbuild, un canal gRPC) qui recrée l'instance via une `factory`
lorsqu'un appel lève une erreur fatale. Consultez `utils/resilience.ts` pour son API.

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

- [Nouvelles tentatives](./retry.md) — stratégies de backoff, la fonction `retry()`,
  le décorateur `@Retry`.
- [Disjoncteur](./circuit-breaker.md) — sémantique de la classe
  `CircuitBreaker`.
- [Délai d'expiration](./timeout.md) — `withTimeout()`, signaux d'abandon.
